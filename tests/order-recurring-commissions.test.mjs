import test from "node:test";
import assert from "node:assert/strict";
import { commissionFrequency, billingDate, monthlyPeriod, monthlyPeriodsThrough, monthlyPaymentState, recurringSchedule } from "../lib/crm/recurring-commissions.ts";
import { submitQuote, updateOrderScheduling } from "../convex/supplierPortal.ts";
import { normalizeServiceSchedule } from "../lib/crm/order-scheduling.ts";
import { COMMISSION_REPORTING_RESET_AT, monthlyPeriodsSinceReset } from "../lib/crm/commission-reporting.ts";
import { list as supplierCommissionList, settle as settleSupplierCommission, getReceipt as supplierCommissionReceipt } from "../convex/supplierOrderCommissions.ts";
import { get, setPeriod, markMonthPaid, revision } from "../convex/orderCommissionOverview.ts";

function fixture(initial, role="super_admin") {
  const rows=structuredClone(initial),writes=[],reads=[];
  rows.staff=[{_id:"staff",userId:"admin",name:"Admin",status:"actif",role}];
  const db={query(table){reads.push(table);const filters=[];let desc=false;let indexName="";const ix={eq(k,v){filters.push(r=>r[k]===v);return ix;}};const values=()=>{const a=(rows[table]??[]).filter(r=>filters.every(f=>f(r)));return desc?[...a].sort((a,b)=>(b[indexName==="by_paidAt"?"paidAt":"updatedAt"]??0)-(a[indexName==="by_paidAt"?"paidAt":"updatedAt"]??0)):a;};const q={withIndex(n,f){indexName=n;if(f)f(ix);return q;},order(d){desc=d==="desc";return q;},async take(n){return values().slice(0,n);},async collect(){return values();},async first(){return values()[0]??null;},async unique(){return values()[0]??null;}};return q;},async get(id){return Object.values(rows).flat().find(r=>r._id===id)??null;},async insert(table,value){const id=`${table}_${writes.length}`;(rows[table]??=[]).push({...value,_id:id});writes.push({table,value});return id;},async patch(id,value){const r=Object.values(rows).flat().find(r=>r._id===id);if(!r)throw Error("Missing row");Object.assign(r,value);writes.push({id,value});}};
  return {ctx:{db,auth:{getUserIdentity:async()=>({subject:"admin|session"})}},rows,writes,reads};
}
const now=Date.parse("2026-12-20T12:00:00Z"), start=Date.parse("2026-11-15T12:00:00Z");
const order={_id:"rental",ref:"RENTAL",type:"Location matériel médical",status:"terminee",updatedAt:start};
const quote={_id:"quote",orderId:"rental",supplierId:"supplier",basePrice:1000,deliveryFee:0,installFee:0,otherFee:0,commissionPct:0,commissionAmount:200,status:"submitted",createdAt:start,submittedAt:start};
const initial=()=>structuredClone({orders:[order],orderSupplierQuotes:[quote],suppliers:[{_id:"supplier",name:"Supplier"}]});

test("rentals and medical aid are monthly; sales are one-off",()=>{
  assert.equal(commissionFrequency("Location matériel médical"),"monthly");assert.equal(commissionFrequency("Service à domicile"),"monthly");assert.equal(commissionFrequency("Aide médicale"),"monthly");assert.equal(commissionFrequency("Vente matériel médical"),"once");
});
test("monthly anniversaries handle short months and stop future fees without erasing earlier periods",()=>{
  assert.equal(monthlyPeriod("2026-01-31",null,"2026-02"),"2026-02-28");assert.equal(monthlyPeriod("2026-01-31",null,"2026-03"),"2026-03-31");assert.equal(monthlyPeriod("2026-11-15","2026-12-10","2026-12"),null);assert.equal(monthlyPeriod("2026-11-15","2026-12-10","2026-11"),"2026-11-15");assert.equal(monthlyPeriod("2026-11-15","2026-12-15","2026-12"),null);
});
test("an old paid flag covers the first commission, not every later month",()=>{
  assert.equal(monthlyPaymentState("2026-11-15","2026-11-15",start,undefined,"2026-12-20"),"paid");assert.equal(monthlyPaymentState("2026-12-15","2026-11-15",start,undefined,"2026-12-20"),"due");assert.equal(monthlyPaymentState("2026-12-15","2026-11-15",start,{paidAt:now},"2026-12-20"),"paid");
});
test("care dates end the monthly commission and explicit end dates can be corrected",()=>{
  const schedule=recurringSchedule({...order,type:"Service à domicile",desiredDate:"19/10/2026 — 19/11/2026"},quote);assert.equal(schedule.startDate,"2026-10-19");assert.equal(schedule.endDate,"2026-11-19");assert.equal(monthlyPeriod(schedule.startDate,schedule.endDate,"2026-12"),null);assert.equal(recurringSchedule({...order,rentalEndAt:start}, {...quote,commissionRecurringEndDate:null}).endDate,null);assert.equal(billingDate(now),"2026-12-20");
});
test("report uses each order commission and independent monthly settlements, without financial writes",async()=>{
  const f=fixture(initial());f.rows.orderSupplierQuotes[0].commissionPaidAt=start;
  let r=await get._handler(f.ctx,{asOf:now,month:"2026-12"});assert.equal(r.totalCommission,200);assert.equal(r.paidCommission,200);assert.equal(r.monthly.expectedAmount,200);assert.equal(r.monthly.unpaidAmount,200);assert.equal(r.monthlyRows[0].state,"due");assert.equal(r.monthlyRows[0].finalPrice,1000);assert.equal(r.monthlyRows[0].clientMonthlyPrice,null);assert.equal(f.writes.length,0);
  f.rows.orderCommissionPayments=[{quoteId:"quote",orderId:"rental",periodDate:"2026-12-15",periodMonth:"2026-12",amount:200,paidAt:now}];r=await get._handler(f.ctx,{asOf:now,month:"2026-12"});assert.equal(r.monthly.paidAmount,200);assert.equal(r.monthly.unpaidAmount,0);assert.equal(f.writes.length,0);
});
test("stopping an order excludes future periods but retains previous unpaid periods and saved amount",async()=>{
  const f=fixture(initial());await setPeriod._handler(f.ctx,{quoteId:"quote",startDate:"2026-11-15",endDate:"2026-12-10"});assert.equal(f.rows.orderSupplierQuotes[0].commissionAmount,200);
  const december=await get._handler(f.ctx,{asOf:now,month:"2026-12"});const november=await get._handler(f.ctx,{asOf:now,month:"2026-11"});assert.equal(december.monthly.expectedAmount,0);assert.equal(november.monthly.unpaidAmount,200);
});
test("recording a monthly payment is idempotent and does not mark other months paid",async()=>{
  const f=fixture(initial());await markMonthPaid._handler(f.ctx,{quoteId:"quote",periodDate:"2026-12-15"});await markMonthPaid._handler(f.ctx,{quoteId:"quote",periodDate:"2026-12-15"});assert.equal(f.rows.orderCommissionPayments.length,1);assert.equal(f.rows.orderSupplierQuotes[0].commissionPaidAt,undefined);
  assert.equal((await get._handler(f.ctx,{asOf:now,month:"2026-12"})).monthly.paidAmount,200);assert.equal((await get._handler(f.ctx,{asOf:now,month:"2026-11"})).monthly.unpaidAmount,200);
});
test("sales cannot become recurring fees and unauthenticated users cannot read or change commissions",async()=>{
  const f=fixture(initial());f.rows.orders[0].type="Vente matériel médical";const r=await get._handler(f.ctx,{asOf:now,month:"2026-12"});assert.equal(r.saleCommission,200);assert.equal(r.monthly.expectedAmount,0);await assert.rejects(markMonthPaid._handler(f.ctx,{quoteId:"quote",periodDate:"2026-12-15"}),/pas de commission mensuelle/);
  f.ctx.auth.getUserIdentity=async()=>null;await assert.rejects(get._handler(f.ctx,{asOf:now,month:"2026-12"}),/Accès refusé/);await assert.rejects(setPeriod._handler(f.ctx,{quoteId:"quote",startDate:"2026-11-15",endDate:null}),/Accès refusé/);
});


test("confirming a rental saves its own monthly commission instead of overwriting the supplier fee or storing zero",async()=>{
  const f=fixture({orders:[{...order,status:"envoyee_fournisseur",supplierId:"supplier",customerId:"customer",item:"Lit médicalisé"}],suppliers:[{_id:"supplier",name:"Supplier",status:"actif",monthlyFeeMad:999}],customers:[{_id:"customer",name:"Test Customer"}]},"supplier");
  f.rows.staff[0].supplierId="supplier";f.ctx.scheduler={runAfter:async()=>{throw Error("Tests must not send notifications");}};
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:1000,commissionAmount:200});
  assert.equal(f.rows.orderSupplierQuotes[0].commissionAmount,200);
  assert.equal(f.rows.clientOffers[0].commissionAmount,200);
  assert.equal(f.rows.suppliers[0].monthlyFeeMad,999);
  assert.equal(f.rows.orders[0].status,"terminee");
});


test("lifetime monthly periods accrue from the beginning, stop at the end, and exclude future anniversaries",()=>{
  assert.equal(monthlyPeriodsThrough("2026-11-15",null,"2026-12-06"),1);
  assert.equal(monthlyPeriodsThrough("2026-11-15",null,"2026-12-20"),2);
  assert.equal(monthlyPeriodsThrough("2026-11-15","2026-12-10","2026-12-20"),1);
  assert.equal(monthlyPeriodsThrough("2026-10-19","2026-11-19","2026-12-20"),1);
  assert.equal(monthlyPeriodsThrough("2026-01-31",null,"2026-02-27"),1);
  assert.equal(monthlyPeriodsThrough("2026-01-31",null,"2026-02-28"),2);
  assert.equal(monthlyPeriodsThrough("2026-01-31",null,"2026-03-30"),2);
  assert.equal(monthlyPeriodsThrough("2026-12-25",null,"2026-12-20"),0);
});

test("sales total and lifetime recurring total are separate and do not follow the selected month",async()=>{
  const f=fixture(initial());
  f.rows.orders.push({...order,_id:"sale",ref:"SALE",type:"Vente matériel médical"},{...order,_id:"care",ref:"CARE",type:"Service à domicile",desiredDate:"19/10/2026 — 19/11/2026"});
  f.rows.orderSupplierQuotes[0].commissionPaidAt=start;
  f.rows.orderSupplierQuotes.push({...quote,_id:"salequote",orderId:"sale",commissionAmount:100,commissionPaidAt:start},{...quote,_id:"carequote",orderId:"care",commissionAmount:50});
  const december=await get._handler(f.ctx,{asOf:now,month:"2026-12"});
  const november=await get._handler(f.ctx,{asOf:now,month:"2026-11"});
  assert.equal(december.saleCommission,100);
  assert.equal(december.saleUnpaidCommission,0);
  assert.equal(december.monthlyLifetimeCommission,450);
  assert.equal(december.monthlyLifetimePeriodCount,3);
  assert.equal(november.monthlyLifetimeCommission,450);
  assert.equal(november.saleCommission,100);
  assert.equal(december.monthly.unpaidAmount,200);
  assert.equal(november.monthly.unpaidAmount,0);
  assert.equal(f.writes.length,0);
});


test("reporting restart keeps the old history intact and starts current earned and unpaid amounts at zero", async () => {
  const f = fixture(initial());
  const before = structuredClone(f.rows);
  const current = await get._handler(f.ctx, {asOf:COMMISSION_REPORTING_RESET_AT, month:"2026-12", scope:"current"});
  assert.equal(current.saleCommission, 0);
  assert.equal(current.monthlyLifetimeCommission, 0);
  assert.equal(current.monthly.unpaidAmount, 0);
  assert.equal(current.rows.length, 0);
  assert.equal(current.monthly.upcomingAmount, 200);
  assert.equal(current.monthlyRows[0].periodDate, "2026-12-15");
  assert.equal(current.monthlyRows[0].state, "upcoming");
  const legacy = await get._handler(f.ctx, {asOf:now, month:"2026-12", scope:"legacy"});
  assert.equal(legacy.totalCommission, 200);
  assert.equal(legacy.unpaidCommission, 200);
  assert.equal(legacy.rows.length, 1);
  assert.deepEqual(f.rows, before);
  assert.equal(f.writes.length, 0);
});

test("existing monthly orders resume on their original next anniversary after the restart, respecting stops and payments", async () => {
  const f = fixture(initial());
  const r = await get._handler(f.ctx, {asOf:now, month:"2026-12", scope:"current"});
  assert.equal(r.monthlyLifetimeCommission, 200);
  assert.equal(r.monthlyLifetimePeriodCount, 1);
  assert.equal(r.monthly.unpaidAmount, 200);
  assert.equal(r.monthlyRows[0].startDate, "2026-11-15");
  const oldMonth = await get._handler(f.ctx, {asOf:now, month:"2026-11", scope:"current"});
  assert.equal(oldMonth.monthly.unpaidAmount, 0);
  assert.equal(oldMonth.monthlyRows.length, 0);
  const futureMonth = await get._handler(f.ctx, {asOf:now, month:"2027-01", scope:"current"});
  assert.equal(futureMonth.monthly.unpaidAmount, 0);
  assert.equal(futureMonth.monthly.upcomingAmount, 200);
  f.rows.orderCommissionPayments=[{quoteId:"quote",orderId:"rental",periodDate:"2026-12-15",periodMonth:"2026-12",amount:200,paidAt:now}];
  const paid = await get._handler(f.ctx, {asOf:now, month:"2026-12", scope:"current"});
  assert.equal(paid.monthly.unpaidAmount, 0);
  assert.equal(paid.monthly.paidAmount, 200);
  f.rows.orderSupplierQuotes[0].commissionRecurringEndDate="2026-12-10";
  const stopped = await get._handler(f.ctx, {asOf:now, month:"2027-01", scope:"current"});
  assert.equal(stopped.monthlyLifetimeCommission, 0);
  assert.equal(stopped.monthlyRows.length, 0);
  assert.equal(f.writes.length, 0);
});

test("new sales and first monthly commissions can count after the restart on the same day without leaking into legacy", async () => {
  const f = fixture(initial());
  const after = COMMISSION_REPORTING_RESET_AT + 1;
  f.rows.orders.push({...order,_id:"sale",ref:"NEW-SALE",type:"Vente matériel médical"},{...order,_id:"new-rental",ref:"NEW-RENTAL"});
  f.rows.orderSupplierQuotes.push({...quote,_id:"new-sale-quote",orderId:"sale",submittedAt:after,createdAt:after,commissionAmount:100},{...quote,_id:"new-rental-quote",orderId:"new-rental",submittedAt:after,createdAt:after,commissionAmount:80});
  const current = await get._handler(f.ctx, {asOf:after,month:"2026-12",scope:"current"});
  assert.equal(current.saleCommission, 100);
  assert.equal(current.monthlyLifetimeCommission, 80);
  assert.equal(current.monthly.unpaidAmount, 80);
  const legacy = await get._handler(f.ctx, {asOf:after,month:"2026-12",scope:"legacy"});
  assert.equal(legacy.totalCommission, 200);
  assert.equal(legacy.rows.length, 1);
  assert.equal(legacy.saleCommission, 0);
  assert.equal(monthlyPeriodsSinceReset("2026-12-06",null,"2026-12-06",COMMISSION_REPORTING_RESET_AT-1),0);
  assert.equal(monthlyPeriodsSinceReset("2026-11-06",null,"2026-12-06",start),0);
  assert.equal(monthlyPeriodsSinceReset("2026-11-06",null,"2027-01-06",start),1);
  assert.equal(monthlyPeriodsSinceReset("2026-11-15",null,"2026-11-20",start),0);
  assert.equal(f.writes.length, 0);
});


test("editing an old quote after the restart never moves its original sale into the fresh history", async () => {
  const f = fixture(initial());
  f.rows.orders[0].type = "Vente matériel médical";
  f.rows.orderSupplierQuotes[0].submittedAt = now;
  const current = await get._handler(f.ctx, {asOf:now,month:"2026-12",scope:"current"});
  const legacy = await get._handler(f.ctx, {asOf:now,month:"2026-12",scope:"legacy"});
  assert.equal(current.saleCommission, 0);
  assert.equal(current.rows.length, 0);
  assert.equal(legacy.totalCommission, 200);
  assert.equal(legacy.rows.length, 1);
  assert.equal(f.writes.length, 0);
});


function supplierPaymentFixture() {
  const f=fixture(initial(),"supplier");
  f.rows.staff[0].supplierId="supplier";
  f.rows.suppliers[0].status="actif";
  f.ctx.storage={getMetadata:async()=>({contentType:"image/jpeg"}),getUrl:async id=>`https://storage.example/${id}`};
  return f;
}

test("a supplier monthly declaration appears as paid on both boards, only for the selected period", async()=>{
  const f=supplierPaymentFixture();
  f.rows.orderSupplierQuotes[0].commissionPaidAt=start;
  const before=await supplierCommissionList._handler(f.ctx,{month:"2026-12",today:"2026-12-20"});
  assert.equal(before[0].state,"due");
  assert.equal(before[0].periodDate,"2026-12-15");
  const args={items:[{quoteId:"quote",periodDate:"2026-12-15"}],paymentMethod:"especes_en_main"};
  assert.deepEqual(await settleSupplierCommission._handler(f.ctx,args),{settled:1,alreadySettled:0});
  assert.deepEqual(await settleSupplierCommission._handler(f.ctx,args),{settled:0,alreadySettled:1});
  assert.equal(f.rows.orderCommissionPayments.length,1);
  assert.equal(f.rows.orderSupplierQuotes[0].commissionPaidAt,start);
  const december=await supplierCommissionList._handler(f.ctx,{month:"2026-12",today:"2026-12-20"});
  const january=await supplierCommissionList._handler(f.ctx,{month:"2027-01",today:"2027-01-20"});
  assert.equal(december[0].commissionPaid,true);
  assert.equal(december[0].commissionPaymentLabel,"Espèces en main");
  assert.equal(january[0].commissionPaid,false);
  f.rows.staff[0].role="super_admin";
  const board=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(board.monthly.unpaidAmount,0);
  assert.equal(board.monthly.paidAmount,200);
  assert.equal(board.monthlyRows[0].state,"paid");
  assert.equal(board.monthlyRows[0].commissionPaymentLabel,"Espèces en main");
  assert.ok(board.monthlyRows[0].paidAt);
  assert.equal(f.rows.auditLogs.length,1);
  assert.match(f.rows.auditLogs[0].toValue,/2026-12-15/);
});

test("supplier settlement validates ownership, dates and bank receipts before writing", async()=>{
  const f=supplierPaymentFixture();
  const args={items:[{quoteId:"quote",periodDate:"2026-12-15"}],paymentMethod:"virement_bancaire"};
  await assert.rejects(settleSupplierCommission._handler(f.ctx,args),/reçu est obligatoire/);
  await assert.rejects(settleSupplierCommission._handler(f.ctx,{...args,paymentMethod:"especes_en_main",items:[{quoteId:"quote",periodDate:"2026-12-14"}]}),/échéance mensuelle valide/);
  f.rows.orderSupplierQuotes[0].supplierId="another-supplier";
  await assert.rejects(settleSupplierCommission._handler(f.ctx,{...args,paymentMethod:"especes_en_main"}),/introuvable/);
  await assert.rejects(supplierCommissionReceipt._handler(f.ctx,{quoteId:"quote",periodDate:"2026-12-15"}),/Accès refusé/);
  assert.equal(f.writes.length,0);
  f.ctx.auth.getUserIdentity=async()=>null;
  await assert.rejects(supplierCommissionList._handler(f.ctx,{month:"2026-12",today:"2026-12-20"}),/Accès refusé/);
});

test("monthly bank receipts belong to their period and are available to the owning supplier and admin", async()=>{
  const f=supplierPaymentFixture();
  await settleSupplierCommission._handler(f.ctx,{items:[{quoteId:"quote",periodDate:"2026-12-15"}],paymentMethod:"virement_bancaire",receiptStorageId:"receipt"});
  assert.equal(f.rows.orderCommissionPayments[0].receiptStorageId,"receipt");
  assert.equal(f.rows.orderSupplierQuotes[0].commissionReceiptStorageId,undefined);
  assert.equal(await supplierCommissionReceipt._handler(f.ctx,{quoteId:"quote",periodDate:"2026-12-15"}),"https://storage.example/receipt");
  assert.equal(await supplierCommissionReceipt._handler(f.ctx,{quoteId:"quote",periodDate:"2027-01-15"}),null);
  f.rows.staff[0].role="super_admin";
  const board=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(board.monthlyRows[0].hasReceipt,true);
  assert.equal(board.monthlyRows[0].commissionPaymentLabel,"Virement bancaire");
});

test("a first-period rental and a sale can be declared together without changing later monthly periods", async()=>{
  const f=supplierPaymentFixture();
  f.rows.orders.push({...order,_id:"sale",ref:"SALE",type:"Vente matériel médical"});
  f.rows.orderSupplierQuotes.push({...quote,_id:"sale-quote",orderId:"sale",commissionAmount:80});
  const args={items:[{quoteId:"quote",periodDate:"2026-11-15"},{quoteId:"sale-quote",periodDate:null}],paymentMethod:"especes_en_main"};
  assert.equal((await settleSupplierCommission._handler(f.ctx,args)).settled,2);
  assert.ok(f.rows.orderSupplierQuotes[0].commissionPaidAt);
  assert.ok(f.rows.orderSupplierQuotes[1].commissionPaidAt);
  assert.equal(f.rows.orderCommissionPayments.length,1);
  const rows=await supplierCommissionList._handler(f.ctx,{month:"2026-12",today:"2026-12-20"});
  assert.equal(rows.find(r=>r.orderRef==="SALE").commissionPaid,true);
  assert.equal(rows.find(r=>r.orderRef==="RENTAL").commissionPaid,false);
  await assert.rejects(settleSupplierCommission._handler(f.ctx,{items:[{quoteId:"sale-quote",periodDate:"2026-12-15"}],paymentMethod:"especes_en_main"}),/une seule fois/);
});

test("payment revision changes after a supplier settlement without subscribing to report history", async()=>{
  const f=supplierPaymentFixture();
  f.rows.staff[0].role="super_admin";
  const before=await revision._handler(f.ctx,{});
  f.rows.staff[0].role="supplier";
  await settleSupplierCommission._handler(f.ctx,{items:[{quoteId:"quote",periodDate:"2026-12-15"}],paymentMethod:"especes_en_main"});
  f.rows.staff[0].role="super_admin";
  const after=await revision._handler(f.ctx,{});
  assert.notEqual(after.key,before.key);
  assert.ok(after.changedAt>before.changedAt);
});


// Daily rental billing is an agreed total for the confirmed period, not a monthly renewal.
import { defaultRentalCommissionFrequency, declaredCommissionTotal } from "../lib/crm/rental-commission.ts";
import { getQuotePricing } from "../convex/lib/quotePricing.ts";
import { setRentalCommissionFrequency } from "../convex/quotes.ts";

test("new short rentals default to daily; existing quotes and explicit monthly choices are preserved", () => {
  assert.equal(defaultRentalCommissionFrequency("15 jours"), "daily");
  assert.equal(defaultRentalCommissionFrequency("30 jours"), "monthly");
  assert.equal(defaultRentalCommissionFrequency(undefined), "monthly");
  assert.equal(defaultRentalCommissionFrequency("15 jours", null, "monthly"), "monthly");
  assert.equal(defaultRentalCommissionFrequency("15 jours", quote), "monthly");
  assert.equal(defaultRentalCommissionFrequency("15 jours", {...quote, commissionFrequency: "daily"}), "daily");
});

test("saved legacy line totals are not reinterpreted when reading daily commission records", () => {
  const daily = {...quote, basePrice: 500, commissionAmount: 50, commissionFrequency: "daily", commissionDailyDays: 15};
  assert.equal(declaredCommissionTotal(daily), 750);
  assert.equal(getQuotePricing(daily).commissionAmount, 750);
  assert.equal(getQuotePricing(daily).finalPrice, 500);
  assert.equal(commissionFrequency(order.type, daily), "daily");
  assert.equal(declaredCommissionTotal({...daily, commissionAmount: 0.1, commissionDailyDays: 3}), 0.3);
  for (const days of [undefined, 0, -1, 1.5, NaN, Infinity]) {
    assert.throws(() => declaredCommissionTotal({...daily, commissionDailyDays: days}), /durée/);
  }
});

function supplierRentalFixture(duration = "15 jours") {
  const f=fixture({orders:[{...order,status:"envoyee_fournisseur",supplierId:"supplier",customerId:"customer",item:"Lit médicalisé",duration}],suppliers:[{_id:"supplier",name:"Supplier",status:"actif",monthlyFeeMad:999}],customers:[{_id:"customer",name:"Test Customer"}]},"supplier");
  f.rows.staff[0].supplierId="supplier";
  f.ctx.scheduler={runAfter:async()=>{throw Error("Tests must not send notifications");}};
  return f;
}

test("supplier saves a daily rate and authoritative duration; draft offer and both reports show the same total", async () => {
  const f=supplierRentalFixture();
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:7500,rentalUnitPrice:500,commissionAmount:50,commissionFrequency:"daily"});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.commissionFrequency,"daily");assert.equal(saved.commissionAmount,50);assert.equal(saved.commissionDailyDays,15);
  assert.equal(saved.basePrice,7500);assert.equal(saved.rentalUnitPrice,500);assert.equal(saved.rentalBillingQuantity,15);
  assert.equal(f.rows.clientOffers[0].commissionAmount,750);assert.equal(f.rows.clientOffers[0].finalPrice,7500);
  assert.equal(f.rows.suppliers[0].monthlyFeeMad,999);
  const supplier=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(supplier[0].frequency,"daily");assert.equal(supplier[0].commissionAmount,750);assert.equal(supplier[0].periodDate,null);assert.equal(supplier[0].finalPrice,7500);
  f.rows.staff[0].role="super_admin";
  const admin=await get._handler(f.ctx,{asOf:now,month:"2026-12"});
  assert.equal(admin.dailyCommission,750);assert.equal(admin.dailyUnpaidCommission,750);
  assert.equal(admin.totalCommission,750);assert.equal(admin.rows[0].finalPrice,7500);assert.equal(admin.monthly.expectedAmount,0);assert.equal(admin.monthlyLifetimeCommission,0);
});

test("supplier can explicitly choose monthly for a short rental and daily for a longer rental", async () => {
  const monthly=supplierRentalFixture();
  await submitQuote._handler(monthly.ctx,{orderId:"rental",basePrice:500,commissionAmount:50,commissionFrequency:"monthly"});
  assert.equal(monthly.rows.orderSupplierQuotes[0].commissionFrequency,"monthly");assert.equal(monthly.rows.orderSupplierQuotes[0].commissionDailyDays,undefined);assert.equal(monthly.rows.clientOffers[0].commissionAmount,50);
  const daily=supplierRentalFixture("45 jours");
  await submitQuote._handler(daily.ctx,{orderId:"rental",basePrice:2000,commissionAmount:10,commissionFrequency:"daily"});
  assert.equal(daily.rows.clientOffers[0].commissionAmount,450);
});

test("daily billing requires a confirmed number of days; supplier cannot pass a daily fee on a sale", async () => {
  const f=supplierRentalFixture("");
  await assert.rejects(submitQuote._handler(f.ctx,{orderId:"rental",basePrice:500,commissionAmount:50,commissionFrequency:"daily"}),/durée/);
  assert.equal(f.writes.length,0);
  const sale=supplierRentalFixture();sale.rows.orders[0].type="Vente matériel médical";
  await assert.rejects(submitQuote._handler(sale.ctx,{orderId:"rental",basePrice:500,commissionAmount:50,commissionFrequency:"daily"}),/réservé aux locations/);
  assert.equal(sale.writes.length,0);
});

test("admin can set the choice before a quote; supplier inherits it without overriding their explicit choice", async () => {
  const f=supplierRentalFixture();f.rows.staff[0].role="super_admin";
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"monthly"});
  f.rows.staff[0].role="supplier";
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:500,commissionAmount:50});
  assert.equal(f.rows.orderSupplierQuotes[0].commissionFrequency,"monthly");
  assert.equal(f.rows.clientOffers[0].commissionAmount,50);
});

test("admin explicitly changing an unpaid quote recalculates its total and records the new basis", async () => {
  const data=initial();data.orders[0]={...order,supplierId:"supplier",duration:"15 jours"};data.orderSupplierQuotes[0].commissionAmount=50;
  const f=fixture(data);
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily",rentalUnitPrice:500});
  assert.equal(f.rows.orderSupplierQuotes[0].basePrice,7500);
  assert.equal(f.rows.orderSupplierQuotes[0].commissionDailyDays,15);
  assert.equal(getQuotePricing(f.rows.orderSupplierQuotes[0]).commissionAmount,750);
  assert.equal((await get._handler(f.ctx,{asOf:now,month:"2026-12"})).monthly.expectedAmount,0);
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"monthly"});
  assert.equal(f.rows.orderSupplierQuotes[0].commissionDailyDays,undefined);
  assert.equal(getQuotePricing(f.rows.orderSupplierQuotes[0]).commissionAmount,50);
});

test("paid legacy monthly quotes cannot be reinterpreted as daily, by admin or supplier", async () => {
  const data=initial();data.orders[0]={...order,supplierId:"supplier",duration:"15 jours"};data.orderSupplierQuotes[0].commissionPaidAt=now;
  const f=fixture(data);
  await assert.rejects(setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily"}),/règlement existe/);
  assert.equal(f.writes.length,0);assert.equal(f.rows.orderSupplierQuotes[0].commissionFrequency,undefined);
  f.rows.staff[0].role="supplier";f.rows.staff[0].supplierId="supplier";f.rows.suppliers[0].status="actif";
  await assert.rejects(submitQuote._handler(f.ctx,{orderId:"rental",basePrice:1000,commissionAmount:200,commissionFrequency:"daily"}),/règlement existe|déjà confirmée/);
  assert.equal(f.writes.length,0);
});

test("daily settlement pays the full saved total once and never creates monthly payments", async () => {
  const f=fixture(initial(),"supplier");f.rows.staff[0].supplierId="supplier";f.rows.suppliers[0].status="actif";
  Object.assign(f.rows.orderSupplierQuotes[0],{commissionFrequency:"daily",commissionDailyDays:15,commissionAmount:50});
  const args={items:[{quoteId:"quote",periodDate:null}],paymentMethod:"especes_en_main"};
  assert.deepEqual(await settleSupplierCommission._handler(f.ctx,args),{settled:1,alreadySettled:0});
  assert.deepEqual(await settleSupplierCommission._handler(f.ctx,args),{settled:0,alreadySettled:1});
  assert.equal((f.rows.orderCommissionPayments??[]).length,0);
  const supplier=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});assert.equal(supplier[0].commissionAmount,750);assert.equal(supplier[0].commissionPaid,true);
  f.rows.staff[0].role="super_admin";
  const admin=await get._handler(f.ctx,{asOf:now,month:"2026-12"});assert.equal(admin.dailyUnpaidCommission,0);assert.equal(admin.paidCommission,750);
  await assert.rejects(markMonthPaid._handler(f.ctx,{quoteId:"quote",periodDate:"2026-12-15"}),/pas de commission mensuelle/);
});

test("admin billing choice requires commission permission and rejects non-rental orders", async () => {
  const f=fixture(initial(),"supplier");
  await assert.rejects(setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily"}),/Accès/);
  f.rows.staff[0].role="super_admin";f.rows.orders[0].type="Vente matériel médical";
  await assert.rejects(setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily"}),/introuvable/);
  assert.equal(f.writes.length,0);
});


test("an older supplier client omitting the billing choice keeps monthly meaning on a short rental", async () => {
  const f=supplierRentalFixture();
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:500,commissionAmount:50});
  assert.equal(f.rows.orderSupplierQuotes[0].commissionFrequency,"monthly");
  assert.equal(f.rows.clientOffers[0].commissionAmount,50);
});


test("daily rental subtotal is rate times days and delivery/installation are added once", async () => {
  const f=supplierRentalFixture();
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:1,rentalUnitPrice:500,deliveryFee:100,installFee:50,otherFee:25,commissionAmount:50,commissionFrequency:"daily"});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.basePrice,7500);
  const pricing=getQuotePricing(saved);
  assert.equal(pricing.finalPrice,7675);assert.equal(pricing.commissionForPeriod,750);
  assert.equal(pricing.finalPrice-pricing.commissionForPeriod,6925);
  assert.equal(f.rows.clientOffers[0].finalPrice,7675);
  assert.match(f.rows.clientOffers[0].message,/7[\s\u202f]675/);
});

test("reopening a saved daily quote never multiplies an already-totalled line again", async () => {
  const f=supplierRentalFixture();
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:7500,rentalUnitPrice:500,commissionAmount:50,commissionFrequency:"daily"});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(getQuotePricing(saved).finalPrice,7500);
  assert.equal(getQuotePricing(saved).finalPrice,7500);
  assert.equal(saved.rentalUnitPrice,500);assert.equal(saved.rentalBillingQuantity,15);
});

test("monthly quote offers can show full-period fees while settlement reports keep the monthly rate", () => {
  const q={...quote,basePrice:1000,commissionAmount:50,commissionFrequency:"monthly",rentalUnitPrice:500,rentalBillingQuantity:2};
  const pricing=getQuotePricing(q);
  assert.equal(pricing.finalPrice,1000);assert.equal(pricing.commissionAmount,50);assert.equal(pricing.commissionForPeriod,100);
});

test("invalid unit rates and one-time charges are rejected before any financial write", async () => {
  for(const value of [-1,0,NaN,Infinity]) {
    const f=supplierRentalFixture();
    await assert.rejects(submitQuote._handler(f.ctx,{orderId:"rental",basePrice:7500,rentalUnitPrice:value,commissionAmount:50,commissionFrequency:"daily"}),/tarif/);
    assert.equal(f.writes.length,0);
  }
  const f=supplierRentalFixture();
  await assert.rejects(submitQuote._handler(f.ctx,{orderId:"rental",basePrice:7500,rentalUnitPrice:500,deliveryFee:-5,commissionAmount:50,commissionFrequency:"daily"}),/montants/);
  assert.equal(f.writes.length,0);
});


test("admin cannot silently reinterpret a legacy total as a daily unit rate", async () => {
  const data=initial();data.orders[0]={...order,supplierId:"supplier",duration:"15 jours"};
  const f=fixture(data);
  await assert.rejects(setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily"}),/tarif fournisseur/);
  assert.equal(f.writes.length,0);
});

test("changed rental pricing preserves a sent offer and creates a matching unsent draft", async () => {
  const data=initial();data.orders[0]={...order,supplierId:"supplier",duration:"15 jours"};data.orderSupplierQuotes[0].commissionAmount=50;
  const sent={_id:"sent",orderId:"rental",quoteId:"quote",finalPrice:500,commissionAmount:50,status:"sent",updatedAt:start,createdAt:start};
  data.clientOffers=[sent];
  const f=fixture(data);
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily",rentalUnitPrice:500});
  assert.deepEqual(f.rows.clientOffers[0],sent);
  const draft=f.rows.clientOffers.find(offer=>offer.status === "draft");
  assert.equal(draft.finalPrice,7500);assert.equal(draft.commissionAmount,750);
  assert.equal(f.rows.orders[0].status,"terminee");
});


import {rentalBillingQuantityForOrder} from "../lib/crm/rental-commission.ts";

test("monthly rental quantity follows the same full started billing months as commissions", () => {
  assert.equal(rentalBillingQuantityForOrder("monthly","15 jours","01/12/2026 — 15/12/2026"),1);
  assert.equal(rentalBillingQuantityForOrder("monthly",undefined,"01/12/2026 — 01/02/2027"),2);
  assert.equal(rentalBillingQuantityForOrder("monthly",undefined,"31/01/2028 — 29/02/2028"),1);
  assert.equal(rentalBillingQuantityForOrder("monthly",undefined,"31/01/2028 — 01/03/2028"),2);
  assert.equal(rentalBillingQuantityForOrder("monthly","60 jours",undefined,"2026-11-15"),2);
  assert.equal(rentalBillingQuantityForOrder("monthly",undefined,undefined,"2026-11-15"),1);
  assert.equal(rentalBillingQuantityForOrder("daily","15 jours","01/12/2026 — 15/12/2026"),15);
});

test("monthly rental multiplies price and full-period fees by months; reports settle each month separately", async () => {
  const f=supplierRentalFixture("62 jours");
  f.rows.orders[0].desiredDate="01/12/2026 — 01/02/2027";
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:500,rentalUnitPrice:500,deliveryFee:100,installFee:50,commissionAmount:50,commissionFrequency:"monthly"});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.rentalBillingQuantity,2);assert.equal(saved.basePrice,1000);
  assert.equal(f.rows.clientOffers[0].finalPrice,1150);assert.equal(f.rows.clientOffers[0].commissionAmount,100);
  assert.equal(getQuotePricing(saved).commissionForPeriod,100);
  assert.equal(getQuotePricing(saved).finalPrice-getQuotePricing(saved).commissionForPeriod,1050);
  const supplier=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2027-01"});
  assert.equal(supplier[0].commissionAmount,50);assert.equal(supplier[0].periodDate,"2027-01-01");assert.equal(supplier[0].finalPrice,1150);
  assert.deepEqual(await supplierCommissionList._handler(f.ctx,{today:"2027-02-20",month:"2027-02"}),[]);
  f.rows.staff[0].role="super_admin";
  const january=await get._handler(f.ctx,{asOf:Date.parse("2027-01-20T12:00:00Z"),month:"2027-01"});
  assert.equal(january.monthlyLifetimeCommission,100);assert.equal(january.monthly.expectedAmount,50);
  assert.equal(january.rows[0].finalPrice,1150);
});

test("monthly duration without a date range uses one shared saved schedule for price and commissions", async () => {
  const f=supplierRentalFixture("60 jours");
  f.rows.orders[0].createdAt=start;
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:500,rentalUnitPrice:500,commissionAmount:50,commissionFrequency:"monthly"});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.rentalBillingQuantity,2);assert.equal(saved.basePrice,1000);
  const schedule=recurringSchedule(f.rows.orders[0],saved);
  assert.equal(monthlyPeriodsThrough(schedule.startDate,schedule.endDate,schedule.endDate),2);
});

test("admin switching between daily and monthly updates rental subtotal, fee basis and draft together", async () => {
  const data=initial();data.orders[0]={...order,supplierId:"supplier",duration:"15 jours",desiredDate:"01/12/2026 — 15/12/2026"};
  data.orderSupplierQuotes[0].commissionAmount=50;
  const f=fixture(data);
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily",rentalUnitPrice:500});
  assert.equal(f.rows.orderSupplierQuotes[0].basePrice,7500);
  assert.equal(f.rows.clientOffers[0].finalPrice,7500);assert.equal(f.rows.clientOffers[0].commissionAmount,750);
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"monthly",rentalUnitPrice:500});
  assert.equal(f.rows.orderSupplierQuotes[0].basePrice,500);
  assert.equal(f.rows.orderSupplierQuotes[0].rentalBillingQuantity,1);
  assert.equal(f.rows.clientOffers[0].finalPrice,500);assert.equal(f.rows.clientOffers[0].commissionAmount,50);
});

test("a recorded payment blocks changing a rental unit price, quantity or billing basis", async () => {
  const data=initial();data.orders[0]={...order,supplierId:"supplier",duration:"15 jours"};
  Object.assign(data.orderSupplierQuotes[0],{basePrice:7500,rentalUnitPrice:500,rentalBillingQuantity:15,commissionFrequency:"daily",commissionDailyDays:15,commissionAmount:50,commissionPaidAt:now});
  const f=fixture(data);
  await assert.rejects(setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"daily",rentalUnitPrice:600}),/règlement existe/);
  assert.equal(f.writes.length,0);assert.equal(f.rows.orderSupplierQuotes[0].basePrice,7500);
});


test("a newly entered monthly order with a backdated start appears on both boards in its first month", async () => {
  const created=Date.parse("2026-12-13T22:41:00Z");
  const f=fixture(initial());
  Object.assign(f.rows.orders[0],{createdAt:created,desiredDate:"01/12/2026 — 28/02/2027",duration:"90 jours"});
  Object.assign(f.rows.orderSupplierQuotes[0],{createdAt:created,submittedAt:created,commissionAmount:200,commissionFrequency:"monthly",commissionRecurringStartDate:"2026-12-01",commissionRecurringEndDate:"2027-02-28",basePrice:4500,rentalUnitPrice:1500,rentalBillingQuantity:3});
  const before=structuredClone(f.rows);
  const current=await get._handler(f.ctx,{asOf:created,month:"2026-12",scope:"current"});
  assert.equal(current.monthlyRows.length,1);
  assert.equal(current.monthlyRows[0].periodDate,"2026-12-01");
  assert.equal(current.monthlyRows[0].state,"due");
  assert.equal(current.monthly.unpaidAmount,200);
  assert.equal(current.monthlyLifetimeCommission,200);
  assert.equal(current.monthlyLifetimePeriodCount,1);
  const next=await get._handler(f.ctx,{asOf:created,month:"2027-01",scope:"current"});
  assert.equal(next.monthlyRows[0].state,"upcoming");assert.equal(next.monthly.upcomingAmount,200);assert.equal(next.monthly.unpaidAmount,0);
  assert.equal((await get._handler(f.ctx,{asOf:created,month:"2027-03",scope:"current"})).monthlyRows.length,0);
  const legacy=await get._handler(f.ctx,{asOf:created,month:"2026-12",scope:"legacy"});
  assert.equal(legacy.monthlyRows.length,0);assert.equal(legacy.totalCommission,0);
  f.rows.staff[0].role="supplier";f.rows.staff[0].supplierId="supplier";f.rows.suppliers[0].status="actif";
  const supplier=await supplierCommissionList._handler(f.ctx,{today:"2026-12-13",month:"2026-12"});
  assert.equal(supplier[0].commissionAmount,current.monthlyRows[0].amountForMonth);
  assert.equal(supplier[0].periodDate,current.monthlyRows[0].periodDate);
  assert.deepEqual(f.rows.orders,before.orders);assert.deepEqual(f.rows.orderSupplierQuotes,before.orderSupplierQuotes);assert.equal(f.writes.length,0);
});

test("the reporting restart still excludes pre-restart periods on old orders even after quote edits", async () => {
  const f=fixture(initial());
  Object.assign(f.rows.orderSupplierQuotes[0],{commissionRecurringStartDate:"2026-12-01",commissionRecurringEndDate:"2027-02-28",submittedAt:now,updatedAt:now});
  const december=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(december.monthlyRows.length,0);assert.equal(december.monthlyLifetimeCommission,0);
  const january=await get._handler(f.ctx,{asOf:Date.parse("2027-01-20T12:00:00Z"),month:"2027-01",scope:"current"});
  assert.equal(january.monthly.unpaidAmount,200);assert.equal(january.monthlyLifetimeCommission,200);
  assert.equal(f.writes.length,0);
});

test("a newly recorded backdated contract keeps its accrued months in current history without duplicating legacy", () => {
  const created=Date.parse("2026-12-13T22:41:00Z");
  assert.equal(monthlyPeriodsSinceReset("2026-11-01","2027-02-28","2026-12-13",created),2);
  assert.equal(monthlyPeriodsSinceReset("2026-11-01","2027-02-28","2026-12-13",start),0);
});


import {markPaid as markOrderCommissionPaid} from "../convex/commissions.ts";

test("admin declares the daily period total paid once and both reports agree", async () => {
  const f=fixture(initial());
  Object.assign(f.rows.orderSupplierQuotes[0],{commissionFrequency:"daily",commissionDailyDays:15,commissionAmount:50,basePrice:7500});
  await markOrderCommissionPaid._handler(f.ctx,{quoteId:"quote"});
  const paidAt=f.rows.orderSupplierQuotes[0].commissionPaidAt;
  const writeCount=f.writes.length;
  assert.ok(paidAt);
  await markOrderCommissionPaid._handler(f.ctx,{quoteId:"quote"});
  assert.equal(f.writes.length,writeCount);assert.equal(f.rows.orderSupplierQuotes[0].commissionPaidAt,paidAt);
  const admin=await get._handler(f.ctx,{asOf:now,month:"2026-12"});
  assert.equal(admin.dailyCommission,750);assert.equal(admin.dailyUnpaidCommission,0);assert.equal(admin.paidCommission,750);
  assert.equal(admin.monthlyRows.length,0);assert.equal((f.rows.orderCommissionPayments??[]).length,0);
  f.rows.staff[0].role="supplier";f.rows.staff[0].supplierId="supplier";f.rows.suppliers[0].status="actif";
  const supplier=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(supplier[0].commissionPaid,true);assert.equal(supplier[0].commissionAmount,750);
});

test("admin one-off payment cannot bypass monthly settlement or record an unconfirmed order", async () => {
  const monthly=fixture(initial());
  await assert.rejects(markOrderCommissionPaid._handler(monthly.ctx,{quoteId:"quote"}),/échéance mensuelle/);
  assert.equal(monthly.writes.length,0);
  const daily=fixture(initial());Object.assign(daily.rows.orderSupplierQuotes[0],{commissionFrequency:"daily",commissionDailyDays:15});
  daily.rows.orders[0].status="en_cours";
  await assert.rejects(markOrderCommissionPaid._handler(daily.ctx,{quoteId:"quote"}),/confirmée/);
  assert.equal(daily.writes.length,0);
});

test("admin payment requires permission, a valid positive fee and a submitted quote", async () => {
  const f=fixture(initial(),"supplier");
  await assert.rejects(markOrderCommissionPaid._handler(f.ctx,{quoteId:"quote"}),/Accès/);
  assert.equal(f.writes.length,0);
  f.rows.staff[0].role="super_admin";
  Object.assign(f.rows.orderSupplierQuotes[0],{commissionFrequency:"daily",commissionDailyDays:15,commissionAmount:0});
  await assert.rejects(markOrderCommissionPaid._handler(f.ctx,{quoteId:"quote"}),/Aucune commission/);
  f.rows.orderSupplierQuotes[0].commissionAmount=50;f.rows.orderSupplierQuotes[0].status="draft";
  await assert.rejects(markOrderCommissionPaid._handler(f.ctx,{quoteId:"quote"}),/confirmée/);
  assert.equal(f.writes.length,0);
});


import {parseDurationDays, inclusiveDayCount} from "../lib/crm/order-scheduling.ts";
import {confirmDelivery} from "../convex/supplierPortal.ts";

function careFixture(duration="15 jours", desiredDate="01/12/2026 — 15/12/2026") {
  const f=supplierRentalFixture(duration);
  Object.assign(f.rows.orders[0],{type:"Aide à domicile",desiredDate,slot:"08:00 — 16:00"});
  Object.assign(f.rows.suppliers[0],{partnerKind:"soins",type:"Aide-soignant"});
  return f;
}
const careInput={orderId:"rental",basePrice:1,unitPrice:150.5,quantity:15,pricingMode:"day",commissionAmount:10,commissionFrequency:"daily",serviceInclusions:"Présence et aide aux activités quotidiennes"};

test("prestataire daily service price and fee use the confirmed days, with exact centimes", async () => {
  const f=careFixture();
  await submitQuote._handler(f.ctx,careInput);
  const saved=f.rows.orderSupplierQuotes[0],pricing=getQuotePricing(saved);
  assert.equal(saved.basePrice,2257.5);assert.equal(saved.quantity,15);assert.equal(saved.unitPrice,150.5);
  assert.equal(pricing.commissionAmount,150);assert.equal(pricing.finalPrice,2257.5);assert.equal(pricing.finalPrice-pricing.commissionForPeriod,2107.5);
  assert.equal(commissionFrequency("Aide à domicile",saved),"daily");
  assert.equal(f.rows.orders[0].status,"terminee");assert.equal(f.rows.clientOffers[0].commissionAmount,150);
  const provider=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(provider[0].frequency,"daily");assert.equal(provider[0].commissionAmount,150);
  f.rows.staff[0].role="super_admin";
  const admin=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(admin.dailyCommission,150);assert.equal(admin.monthlyRows.length,0);
  await markOrderCommissionPaid._handler(f.ctx,{quoteId:saved._id});
  assert.equal((await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"})).dailyUnpaidCommission,0);
  f.rows.staff[0].role="supplier";
  assert.equal((await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"}))[0].commissionPaid,true);
});

test("prestataire monthly service price, planned fee and monthly settlements agree for three months", async () => {
  const f=careFixture("90 jours","01/12/2026 — 28/02/2027");
  await submitQuote._handler(f.ctx,{...careInput,pricingMode:"month",quantity:3,unitPrice:3000,commissionAmount:200,commissionFrequency:"monthly"});
  const saved=f.rows.orderSupplierQuotes[0],pricing=getQuotePricing(saved);
  assert.equal(saved.basePrice,9000);assert.equal(saved.quantity,3);assert.equal(saved.commissionMonthlyPeriods,3);
  assert.equal(pricing.commissionAmount,200);assert.equal(pricing.commissionForPeriod,600);assert.equal(pricing.finalPrice-pricing.commissionForPeriod,8400);
  assert.equal(f.rows.clientOffers[0].finalPrice,9000);assert.equal(f.rows.clientOffers[0].commissionAmount,600);
  await settleSupplierCommission._handler(f.ctx,{items:[{quoteId:saved._id,periodDate:"2026-12-01"}],paymentMethod:"especes_en_main"});
  f.rows.staff[0].role="super_admin";
  const december=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(december.monthly.paidAmount,200);assert.equal(december.monthly.unpaidAmount,0);
  const january=await get._handler(f.ctx,{asOf:now,month:"2027-01",scope:"current"});
  assert.equal(january.monthly.upcomingAmount,200);assert.equal(january.monthlyRows[0].state,"upcoming");
});

test("hourly and fixed service tariffs remain available with the selected fee basis", async () => {
  const hourly=careFixture();
  await submitQuote._handler(hourly.ctx,{...careInput,pricingMode:"hour",quantity:120,unitPrice:80});
  assert.equal(hourly.rows.orderSupplierQuotes[0].basePrice,9600);assert.equal(hourly.rows.clientOffers[0].commissionAmount,150);
  const flat=careFixture();
  await submitQuote._handler(flat.ctx,{...careInput,pricingMode:"flat",quantity:1,unitPrice:5000,commissionFrequency:"monthly",commissionAmount:100});
  assert.equal(flat.rows.orderSupplierQuotes[0].basePrice,5000);assert.equal(flat.rows.clientOffers[0].commissionAmount,100);
});

test("one-day services work and impossible calendar dates cannot be confirmed", async () => {
  assert.equal(parseDurationDays(undefined,"14/12/2026"),1);
  assert.equal(inclusiveDayCount("2026-02-30","2026-03-01"),null);
  const f=careFixture("","14/12/2026");
  await submitQuote._handler(f.ctx,{...careInput,quantity:1});
  assert.equal(f.rows.orderSupplierQuotes[0].basePrice,150.5);assert.equal(f.rows.clientOffers[0].commissionAmount,10);
  const bad=careFixture("1 jour","31/02/2026");
  await assert.rejects(submitQuote._handler(bad.ctx,{...careInput,quantity:1}),/période/);assert.equal(bad.writes.length,0);
});

test("service API rejects mismatched days, missing inclusions and hidden delivery charges", async () => {
  for (const changed of [{quantity:10},{serviceInclusions:""},{deliveryFee:100},{unitPrice:Infinity}]) {
    const f=careFixture();
    await assert.rejects(submitQuote._handler(f.ctx,{...careInput,...changed}),/quantité|prestation|tarif/);
    assert.equal(f.writes.length,0);
  }
});

test("repeating a confirmation never reopens the order or duplicates its quote and offer", async () => {
  const f=careFixture();
  const args={...careInput,basePrice:2257.5};
  await submitQuote._handler(f.ctx,args);
  const writes=f.writes.length;
  assert.deepEqual(await submitQuote._handler(f.ctx,args),{alreadyDelivered:true});
  assert.deepEqual(await confirmDelivery._handler(f.ctx,{orderId:"rental"}),{alreadyDelivered:true});
  assert.equal(f.writes.length,writes);assert.equal(f.rows.orders[0].status,"terminee");
  assert.equal(f.rows.clientOffers.length,1);assert.equal(f.rows.orderSupplierQuotes.length,1);
  await assert.rejects(submitQuote._handler(f.ctx,{...args,basePrice:9999,unitPrice:999}),/déjà confirmée/);
  assert.equal(f.writes.length,writes);
});

test("sales stay one-off through supplier confirmation, admin payment and duplicate confirmation", async () => {
  const f=supplierRentalFixture();f.rows.orders[0].type="Vente matériel médical";
  const args={orderId:"rental",basePrice:7500,deliveryFee:100,commissionAmount:750};
  await submitQuote._handler(f.ctx,args);
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.commissionFrequency,undefined);assert.equal(f.rows.clientOffers[0].finalPrice,7600);
  assert.deepEqual(await submitQuote._handler(f.ctx,args),{alreadyDelivered:true});
  f.rows.staff[0].role="super_admin";
  let report=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(report.saleCommission,750);assert.equal(report.monthly.expectedAmount,0);assert.equal(report.dailyCommission,0);
  await markOrderCommissionPaid._handler(f.ctx,{quoteId:saved._id});
  report=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});assert.equal(report.saleUnpaidCommission,0);
  f.rows.staff[0].role="supplier";
  assert.equal((await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"}))[0].commissionPaid,true);
});

test("admin can switch an unpaid prestataire quote from daily to monthly with matching price and fees", async () => {
  const f=careFixture();await submitQuote._handler(f.ctx,careInput);
  f.rows.staff[0].role="super_admin";
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"monthly",unitPrice:3000});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.pricingMode,"month");assert.equal(saved.basePrice,3000);assert.equal(saved.quantity,1);
  assert.equal(saved.commissionFrequency,"monthly");assert.equal(getQuotePricing(saved).commissionForPeriod,10);
});

test("care providers cannot confirm or settle another partner's order", async () => {
  const f=careFixture();f.rows.orders[0].supplierId="another-supplier";
  await assert.rejects(submitQuote._handler(f.ctx,careInput),/introuvable/);assert.equal(f.writes.length,0);
  f.rows.orderSupplierQuotes=[{...quote,supplierId:"another-supplier",commissionFrequency:"daily",commissionDailyDays:15}];
  await assert.rejects(settleSupplierCommission._handler(f.ctx,{items:[{quoteId:"quote",periodDate:null}],paymentMethod:"especes_en_main"}),/introuvable/);
  assert.equal(f.writes.length,0);
});


test("care client-offer wording describes a service rather than equipment delivery", async () => {
  const f=careFixture();await submitQuote._handler(f.ctx,careInput);
  const message=f.rows.clientOffers[0].message;
  assert.match(message,/- Service :/);assert.match(message,/prestation pour la période indiquée/);
  assert.doesNotMatch(message,/livraison & installation/);
});


test("unconfirmed legacy quotes do not force new short rentals to a monthly default", () => {
  assert.equal(defaultRentalCommissionFrequency("15 jours",{status:"rejected",commissionAmount:200}),"daily");
  assert.equal(defaultRentalCommissionFrequency("15 jours",{status:"submitted",commissionAmount:200}),"monthly");
  assert.equal(defaultRentalCommissionFrequency("90 jours",{status:"draft"}),"monthly");
});


test("hourly prestataire price, full fee, reports and provider settlement agree", async () => {
  const f=careFixture();
  const input={...careInput,pricingMode:"hour",commissionFrequency:"hourly",unitPrice:80,quantity:120,basePrice:9600};
  await submitQuote._handler(f.ctx,input);
  const saved=f.rows.orderSupplierQuotes[0],pricing=getQuotePricing(saved);
  assert.equal(saved.commissionHourlyHours,120);assert.equal(saved.commissionDailyDays,undefined);
  assert.equal(saved.commissionMonthlyPeriods,undefined);assert.equal(saved.basePrice,9600);
  assert.equal(pricing.commissionAmount,1200);assert.equal(pricing.commissionForPeriod,1200);
  assert.equal(pricing.finalPrice-pricing.commissionForPeriod,8400);
  assert.equal(f.rows.clientOffers[0].commissionAmount,1200);
  assert.equal(commissionFrequency("Aide à domicile",saved),"hourly");
  let provider=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(provider[0].frequency,"hourly");assert.equal(provider[0].commissionAmount,1200);assert.equal(provider[0].periodDate,null);
  f.rows.staff[0].role="super_admin";
  let report=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(report.dailyCommission,1200);assert.equal(report.monthlyRows.length,0);assert.equal(report.saleCommission,0);
  const future=await get._handler(f.ctx,{asOf:now,month:"2027-01",scope:"current"});
  assert.equal(future.monthly.expectedAmount,0);
  f.rows.staff[0].role="supplier";
  const payment={items:[{quoteId:saved._id,periodDate:null}],paymentMethod:"especes_en_main"};
  assert.equal((await settleSupplierCommission._handler(f.ctx,payment)).settled,1);
  assert.equal((await settleSupplierCommission._handler(f.ctx,payment)).alreadySettled,1);
  provider=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(provider[0].commissionPaid,true);
  f.rows.staff[0].role="super_admin";
  report=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(report.dailyUnpaidCommission,0);
  await assert.rejects(setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"monthly",unitPrice:3000}),/règlement existe/);
});

test("fractional confirmed hours round consistently and admin can declare hourly fee paid once", async () => {
  const f=careFixture();
  await submitQuote._handler(f.ctx,{...careInput,pricingMode:"hour",commissionFrequency:"hourly",quantity:2.25,unitPrice:80.1,commissionAmount:10.1});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.basePrice,180.23);assert.equal(getQuotePricing(saved).commissionAmount,22.73);
  f.rows.staff[0].role="super_admin";
  await markOrderCommissionPaid._handler(f.ctx,{quoteId:saved._id});
  const writes=f.writes.length;
  await markOrderCommissionPaid._handler(f.ctx,{quoteId:saved._id});
  assert.equal(f.writes.length,writes);
  assert.equal((await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"})).dailyUnpaidCommission,0);
});

test("hourly billing rejects non-services, incompatible tariffs and invalid hours before writing", async () => {
  for (const changed of [{quantity:0},{quantity:-2},{quantity:Infinity},{pricingMode:"day"}]) {
    const f=careFixture();
    await assert.rejects(submitQuote._handler(f.ctx,{...careInput,pricingMode:"hour",commissionFrequency:"hourly",...changed}),/quantité|horaire/);
    assert.equal(f.writes.length,0);
  }
  const rental=supplierRentalFixture();
  await assert.rejects(submitQuote._handler(rental.ctx,{orderId:"rental",basePrice:1000,commissionAmount:10,commissionFrequency:"hourly"}),/réservé aux prestations/);
  assert.equal(rental.writes.length,0);
  rental.rows.staff[0].role="super_admin";
  await assert.rejects(setRentalCommissionFrequency._handler(rental.ctx,{orderId:"rental",frequency:"hourly"}),/réservé aux prestations/);
  assert.equal(rental.writes.length,0);
  for (const hours of [undefined,0,-1,NaN,Infinity]) assert.throws(()=>declaredCommissionTotal({commissionFrequency:"hourly",commissionAmount:10,commissionHourlyHours:hours}),/heures/);
});

test("admin hourly conversion uses confirmed service hours and can switch back to monthly", async () => {
  const f=careFixture();await submitQuote._handler(f.ctx,careInput);f.rows.staff[0].role="super_admin";
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"hourly",unitPrice:80});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.pricingMode,"hour");assert.equal(saved.quantity,120);assert.equal(saved.basePrice,9600);
  assert.equal(saved.commissionHourlyHours,120);assert.equal(getQuotePricing(saved).commissionAmount,1200);
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"monthly",unitPrice:80});
  assert.equal(saved.commissionHourlyHours,undefined);assert.equal(getQuotePricing(saved).commissionForPeriod,10);
});


test("prestataire can change an already complete active schedule and duration is derived from dates", async () => {
  const f=careFixture();
  const args={orderId:"rental",desiredDate:"16/12/2026 — 17/12/2026",duration:"999 jours",slot:"09:00 — 12:00 ; 14:00 — 16:00"};
  await updateOrderScheduling._handler(f.ctx,args);
  const order=f.rows.orders[0];
  assert.equal(order.desiredDate,"16/12/2026 — 17/12/2026");assert.equal(order.duration,"2 jours");
  assert.equal(order.slot,"de 9h00 à 12h00 ; de 14h00 à 16h00");
  assert.equal(order.status,"envoyee_fournisseur");assert.equal(f.rows.orderEvents.length,1);
  assert.match(f.rows.auditLogs.at(-1).fromValue,/08:00/);assert.match(f.rows.auditLogs.at(-1).toValue,/14h00/);
  const writes=f.writes.length;
  await updateOrderScheduling._handler(f.ctx,{...args,...order,orderId:"rental"});
  assert.equal(f.writes.length,writes);
});

test("rescheduling hourly service synchronizes hours, customer total, S2MBO fee and unsent offer", async () => {
  const f=careFixture();
  await submitQuote._handler(f.ctx,{...careInput,pricingMode:"hour",quantity:120,unitPrice:80,commissionFrequency:"hourly"});
  f.rows.orders[0].status="planifiee";
  const saved=f.rows.orderSupplierQuotes[0],createdAt=saved.createdAt,submittedAt=saved.submittedAt;
  await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"16/12/2026 — 17/12/2026",duration:"15 jours",slot:"09:00 — 12:00 ; 14:00 — 16:00"});
  assert.equal(saved.quantity,10);assert.equal(saved.commissionHourlyHours,10);assert.equal(saved.basePrice,800);
  assert.equal(getQuotePricing(saved).commissionAmount,100);assert.equal(f.rows.clientOffers[0].finalPrice,800);
  assert.equal(f.rows.clientOffers[0].commissionAmount,100);assert.equal(f.rows.orders[0].status,"planifiee");
  assert.equal(saved.createdAt,createdAt);assert.equal(saved.submittedAt,submittedAt);
});

test("daily, monthly and flat service schedules refresh matching quantities and recurring dates", async () => {
  for (const mode of ["day","month","flat"]) {
    const f=careFixture();
    await submitQuote._handler(f.ctx,{...careInput,pricingMode:mode,unitPrice:mode === "month" ? 3000 : mode === "flat" ? 5000 : 150.5,
      quantity:mode === "day" ? 15 : 1,commissionFrequency:mode === "day" ? "daily" : "monthly",commissionAmount:mode === "day" ? 10 : 200});
    f.rows.orders[0].status="en_cours";
    await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"16/12/2026 — 15/02/2027",duration:"1 jour",slot:"24/24"});
    const saved=f.rows.orderSupplierQuotes[0],pricing=getQuotePricing(saved);
    if(mode === "day") {assert.equal(saved.quantity,62);assert.equal(saved.basePrice,9331);assert.equal(pricing.commissionAmount,620);}
    else if(mode === "month") {assert.equal(saved.commissionMonthlyPeriods,2);assert.equal(saved.commissionRecurringStartDate,"2026-12-16");assert.equal(saved.commissionRecurringEndDate,"2027-02-15");assert.equal(pricing.commissionForPeriod,400);
      assert.equal(saved.basePrice,6000);assert.equal(saved.quantity,2);}
    else {assert.equal(saved.commissionFrequency,"flat");assert.equal(saved.commissionMonthlyPeriods,undefined);assert.equal(saved.basePrice,5000);assert.equal(saved.quantity,1);assert.equal(pricing.commissionForPeriod,200);}
  }
});

test("same-price date or time changes preserve the sent offer and create an updated draft", async () => {
  const f=careFixture();await submitQuote._handler(f.ctx,careInput);f.rows.orders[0].status="offre_envoyee";
  const sent=f.rows.clientOffers[0];sent.status="sent";const original=structuredClone(sent);
  await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"02/12/2026 — 16/12/2026",duration:"15 jours",slot:"09:00 — 17:00"});
  assert.deepEqual(sent,original);assert.equal(f.rows.clientOffers.length,2);
  const draft=f.rows.clientOffers.find(o=>o.status === "draft");
  assert.equal(draft.finalPrice,sent.finalPrice);assert.match(draft.message,/02\/12\/2026/);assert.match(draft.message,/9h00/);
});

test("schedule changes never modify completed, cancelled, paid or another partner's service", async () => {
  const args={orderId:"rental",desiredDate:"16/12/2026",duration:"1 jour",slot:"09:00 — 12:00"};
  for (const status of ["terminee","annulee"]) {
    const f=careFixture();f.rows.orders[0].status=status;
    await assert.rejects(updateOrderScheduling._handler(f.ctx,args),/clôturée|annulée/);assert.equal(f.writes.length,0);
  }
  for (const paid of ["flag","period"]) {
    const f=careFixture();await submitQuote._handler(f.ctx,careInput);f.rows.orders[0].status="planifiee";
    if(paid === "flag") f.rows.orderSupplierQuotes[0].commissionPaidAt=now;
    else f.rows.orderCommissionPayments=[{quoteId:f.rows.orderSupplierQuotes[0]._id,periodDate:"2026-12-01",paidAt:now}];
    const writes=f.writes.length;
    await assert.rejects(updateOrderScheduling._handler(f.ctx,args),/règlement existe/);assert.equal(f.writes.length,writes);
  }
  const f=careFixture();f.rows.orders[0].supplierId="another";
  await assert.rejects(updateOrderScheduling._handler(f.ctx,args),/introuvable/);assert.equal(f.writes.length,0);
  const sale=supplierRentalFixture();sale.rows.orders[0].type="Vente matériel médical";
  await assert.rejects(updateOrderScheduling._handler(sale.ctx,args),/location ou un service/);assert.equal(sale.writes.length,0);
});

test("invalid schedule dates, reversed times, overlap and mixed all-day slots are rejected without writes", async () => {
  for (const changed of [{desiredDate:"31/02/2026"},{desiredDate:"17/12/2026 — 16/12/2026"},{slot:"12:00 — 09:00"},{slot:"24:99 — 25:00"},{slot:""},{slot:"24/24 ; 09:00 — 12:00"},{slot:"09:00 — 12:00 ; 11:00 — 14:00"}]) {
    const f=careFixture();
    await assert.rejects(updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"16/12/2026",duration:"1 jour",slot:"09:00 — 12:00",...changed}),/période|créneau|heure|24\/24/);
    assert.equal(f.writes.length,0);
  }
  assert.equal(normalizeServiceSchedule("16/12/2026","24/24").duration,"1 jour");
});


test("forfait prestation is a single price and fee even across several months", async () => {
  const f=careFixture("90 jours","01/12/2026 — 28/02/2027");
  // Older forms may still send a monthly fee choice: forfait itself must remain one-off.
  await submitQuote._handler(f.ctx,{...careInput,pricingMode:"flat",quantity:90,unitPrice:5000,commissionAmount:200,commissionFrequency:"monthly"});
  const saved=f.rows.orderSupplierQuotes[0],pricing=getQuotePricing(saved);
  assert.equal(saved.commissionFrequency,"flat");assert.equal(saved.quantity,1);assert.equal(saved.basePrice,5000);
  assert.equal(saved.commissionMonthlyPeriods,undefined);assert.equal(saved.commissionRecurringStartDate,undefined);
  assert.equal(pricing.commissionAmount,200);assert.equal(pricing.commissionForPeriod,200);assert.equal(pricing.finalPrice-pricing.commissionForPeriod,4800);
  assert.equal(f.rows.clientOffers[0].finalPrice,5000);assert.equal(f.rows.clientOffers[0].commissionAmount,200);
  const provider=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(provider[0].frequency,"flat");assert.equal(provider[0].commissionAmount,200);assert.equal(provider[0].periodDate,null);
  f.rows.staff[0].role="super_admin";
  for(const month of ["2026-12","2027-01","2027-02"]) {
    const report=await get._handler(f.ctx,{asOf:now,month,scope:"current"});
    assert.equal(report.monthlyRows.length,0);assert.equal(report.monthly.expectedAmount,0);assert.equal(report.saleCommission,0);
    assert.equal(report.dailyCommission,200);assert.equal(report.rows[0].frequency,"flat");
  }
  await assert.rejects(markMonthPaid._handler(f.ctx,{quoteId:saved._id,periodDate:"2026-12-01"}),/pas de commission mensuelle/);
  await markOrderCommissionPaid._handler(f.ctx,{quoteId:saved._id});
  const writes=f.writes.length;await markOrderCommissionPaid._handler(f.ctx,{quoteId:saved._id});assert.equal(f.writes.length,writes);
  f.rows.staff[0].role="supplier";
  assert.equal((await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"}))[0].commissionPaid,true);
});

test("provider settles a forfait only once for the complete prestation", async () => {
  const f=careFixture();await submitQuote._handler(f.ctx,{...careInput,pricingMode:"flat",quantity:1,unitPrice:5000,commissionAmount:200,commissionFrequency:"flat"});
  const quoteId=f.rows.orderSupplierQuotes[0]._id;
  await assert.rejects(settleSupplierCommission._handler(f.ctx,{items:[{quoteId,periodDate:"2027-01-01"}],paymentMethod:"especes_en_main"}),/une seule fois/);
  const payment={items:[{quoteId,periodDate:null}],paymentMethod:"especes_en_main"};
  assert.equal((await settleSupplierCommission._handler(f.ctx,payment)).settled,1);
  assert.equal((await settleSupplierCommission._handler(f.ctx,payment)).alreadySettled,1);
  f.rows.staff[0].role="super_admin";
  const report=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(report.dailyUnpaidCommission,0);assert.equal(report.monthly.expectedAmount,0);
});

test("admin switches an unpaid monthly prestation to one forfait and clears its recurring schedule", async () => {
  const f=careFixture("90 jours","01/12/2026 — 28/02/2027");
  await submitQuote._handler(f.ctx,{...careInput,pricingMode:"month",unitPrice:3000,quantity:3,commissionAmount:200,commissionFrequency:"monthly"});
  f.rows.staff[0].role="super_admin";
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"flat",unitPrice:5000});
  const saved=f.rows.orderSupplierQuotes[0];
  assert.equal(saved.pricingMode,"flat");assert.equal(saved.quantity,1);assert.equal(saved.basePrice,5000);
  assert.equal(saved.commissionMonthlyPeriods,undefined);assert.equal(saved.commissionRecurringStartDate,undefined);assert.equal(saved.commissionRecurringEndDate,undefined);
  assert.equal(getQuotePricing(saved).commissionForPeriod,200);
  assert.equal((await get._handler(f.ctx,{asOf:now,month:"2027-01",scope:"current"})).monthlyRows.length,0);
  await setRentalCommissionFrequency._handler(f.ctx,{orderId:"rental",frequency:"monthly",unitPrice:3000});
  assert.equal(saved.pricingMode,"month");assert.equal(saved.quantity,3);assert.equal(saved.basePrice,9000);
  assert.equal(getQuotePricing(saved).commissionForPeriod,600);
});

test("forfait frequency cannot be applied to rentals or a non-forfait service tariff", async () => {
  const f=careFixture();
  await assert.rejects(submitQuote._handler(f.ctx,{...careInput,commissionFrequency:"flat"}),/forfaitaire/);assert.equal(f.writes.length,0);
  const rental=supplierRentalFixture();
  await assert.rejects(submitQuote._handler(rental.ctx,{orderId:"rental",basePrice:5000,commissionAmount:200,commissionFrequency:"flat"}),/réservé aux prestations/);assert.equal(rental.writes.length,0);
  rental.rows.staff[0].role="super_admin";
  await assert.rejects(setRentalCommissionFrequency._handler(rental.ctx,{orderId:"rental",frequency:"flat"}),/réservé aux prestations/);assert.equal(rental.writes.length,0);
});


import {canSupplierEditScheduling, normalizeRentalSchedule, UNCONFIRMED_RENTAL_SLOT} from "../lib/crm/supplier-scheduling.ts";

async function confirmedRentalScheduleFixture(t, frequency="daily") {
  t.mock.method(Date,"now",()=>Date.parse("2026-12-14T12:00:00Z"));
  const f=supplierRentalFixture(frequency === "daily" ? "16 jours" : "90 jours");
  Object.assign(f.rows.orders[0],{desiredDate:frequency === "daily" ? "01/12/2026 — 16/12/2026" : "01/12/2026 — 28/02/2027",slot:"À confirmer avec le client"});
  await submitQuote._handler(f.ctx,{orderId:"rental",basePrice:1,rentalUnitPrice:frequency === "daily" ? 500 : 1500,commissionAmount:frequency === "daily" ? 50 : 200,commissionFrequency:frequency,deliveryFee:100,installFee:50});
  assert.equal(f.rows.orders[0].status,"terminee");
  return f;
}

test("fournisseur can set rental dates and delivery hours before entering a quote",async t=>{
  t.mock.method(Date,"now",()=>Date.parse("2026-12-14T12:00:00Z"));
  const f=supplierRentalFixture();
  await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"15/12/2026 — 18/12/2026",duration:"999 jours",slot:"09:00 — 12:00"});
  const o=f.rows.orders[0];
  assert.equal(o.duration,"4 jours");assert.equal(o.slot,"de 9h00 à 12h00");
  assert.equal(o.status,"envoyee_fournisseur");assert.equal(billingDate(o.rentalStartAt),"2026-12-15");assert.equal(billingDate(o.rentalEndAt),"2026-12-18");
  assert.equal(f.rows.orderSupplierQuotes?.length??0,0);
  assert.equal(f.rows.orderEvents.length,1);assert.match(f.rows.auditLogs.at(-1).toValue,/4 jours/);
});

test("a confirmed daily rental updates days, quote, fees and both commission reports without reopening delivery",async t=>{
  const f=await confirmedRentalScheduleFixture(t);
  const q=f.rows.orderSupplierQuotes[0],createdAt=q.createdAt,submittedAt=q.submittedAt;
  await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"15/12/2026 — 24/12/2026",duration:"999 jours",slot:"10:00 — 13:00"});
  assert.equal(q.rentalUnitPrice,500);assert.equal(q.rentalBillingQuantity,10);assert.equal(q.basePrice,5000);
  assert.equal(q.commissionDailyDays,10);assert.equal(q.commissionAmount,50);assert.equal(q.commissionFrequency,"daily");
  assert.equal(q.deliveryFee,100);assert.equal(q.installFee,50);
  assert.equal(getQuotePricing(q).finalPrice,5150);assert.equal(getQuotePricing(q).commissionAmount,500);
  assert.equal(f.rows.clientOffers[0].finalPrice,5150);assert.equal(f.rows.clientOffers[0].commissionAmount,500);
  assert.equal(f.rows.orders[0].duration,"10 jours");assert.equal(f.rows.orders[0].status,"terminee");
  assert.equal(q.createdAt,createdAt);assert.equal(q.submittedAt,submittedAt);
  const partner=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(partner[0].commissionAmount,500);assert.equal(partner[0].finalPrice,5150);
  f.rows.staff[0].role="super_admin";
  const admin=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(admin.dailyCommission,500);assert.equal(admin.rows[0].finalPrice,5150);
});

test("monthly rental date changes synchronize anniversaries and stop dates while preserving the monthly rate",async t=>{
  const f=await confirmedRentalScheduleFixture(t,"monthly");
  await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"16/12/2026 — 15/02/2027",duration:"1 jour",slot:""});
  const q=f.rows.orderSupplierQuotes[0];
  assert.equal(q.rentalBillingQuantity,2);assert.equal(q.commissionMonthlyPeriods,2);assert.equal(q.basePrice,3000);
  assert.equal(q.commissionRecurringStartDate,"2026-12-16");assert.equal(q.commissionRecurringEndDate,"2027-02-15");
  assert.equal(q.commissionFrequency,"monthly");assert.equal(q.commissionAmount,200);
  assert.equal(getQuotePricing(q).commissionForPeriod,400);assert.equal(f.rows.clientOffers[0].finalPrice,3150);
  assert.equal(f.rows.orders[0].slot,UNCONFIRMED_RENTAL_SLOT);
  assert.equal(billingDate(f.rows.orders[0].rentalStartAt),"2026-12-16");assert.equal(billingDate(f.rows.orders[0].rentalEndAt),"2027-02-15");
  const january=await supplierCommissionList._handler(f.ctx,{today:"2027-01-20",month:"2027-01"});
  assert.equal(january[0].periodDate,"2027-01-16");assert.equal(january[0].commissionAmount,200);
  f.rows.staff[0].role="super_admin";
  const overview=await get._handler(f.ctx,{asOf:Date.parse("2027-01-20T12:00:00Z"),month:"2027-01",scope:"current"});
  assert.equal(overview.monthlyRows[0].clientMonthlyPrice,1500);
  assert.equal(overview.monthlyRows[0].finalPrice,3150); // Two months plus one-off delivery/install fees, commission remains separate.
  f.rows.staff[0].role="supplier";
  assert.equal((await supplierCommissionList._handler(f.ctx,{today:"2027-02-20",month:"2027-02"})).length,0);
});

test("rescheduling a confirmed rental preserves the previously sent client offer as history",async t=>{
  const f=await confirmedRentalScheduleFixture(t);
  const sent=f.rows.clientOffers[0];sent.status="sent";const before=structuredClone(sent);
  await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"15/12/2026 — 24/12/2026",duration:"10 jours",slot:"14:00 — 17:00"});
  assert.deepEqual(sent,before);assert.equal(f.rows.clientOffers.length,2);
  const draft=f.rows.clientOffers.find(x=>x.status === "draft");
  assert.equal(draft.finalPrice,5150);assert.match(draft.message,/15\/12\/2026/);assert.match(draft.message,/14h00/);
});

test("a delivery-time change preserves paid rental totals, date fields and individual payment records",async t=>{
  for (const frequency of ["daily","monthly"]) {
    const f=await confirmedRentalScheduleFixture(t,frequency),o=f.rows.orders[0],q=f.rows.orderSupplierQuotes[0];
    if(frequency === "daily") q.commissionPaidAt=Date.now();
    else f.rows.orderCommissionPayments=[{_id:"p1",quoteId:q._id,periodMonth:"2026-12",periodDate:"2026-12-01",paidAt:Date.now(),amount:200}];
    const quoteBefore=structuredClone(q),paymentsBefore=structuredClone(f.rows.orderCommissionPayments??[]),desiredDate=o.desiredDate,duration=o.duration;
    await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate,duration:"999 jours",slot:"09:00 — 12:00"});
    assert.deepEqual(q,quoteBefore);assert.deepEqual(f.rows.orderCommissionPayments??[],paymentsBefore);
    assert.equal(o.desiredDate,desiredDate);assert.equal(o.duration,duration);assert.equal(o.slot,"de 9h00 à 12h00");assert.equal(o.status,"terminee");
    const writes=f.writes.length;
    await assert.rejects(updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"15/12/2026 — 24/12/2026",duration:"10 jours",slot:"09:00 — 12:00"}),/règlement existe/);
    assert.equal(f.writes.length,writes);
  }
});

test("ended, stopped, cancelled and unassigned rentals cannot be rescheduled or restarted",async t=>{
  for (const change of [
    f=>{f.rows.orders[0].status="annulee";},
    f=>{f.rows.orderSupplierQuotes[0].commissionRecurringEndDate="2026-12-06";},
    f=>{f.rows.orders[0].desiredDate="01/11/2026 — 15/11/2026";},
    f=>{f.rows.orders[0].supplierId="other";},
  ]) {
    const f=await confirmedRentalScheduleFixture(t);change(f);const writes=f.writes.length;
    await assert.rejects(updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"15/12/2026 — 24/12/2026",duration:"10 jours",slot:"09:00 — 12:00"}),/clôturée|introuvable/);
    assert.equal(f.writes.length,writes);
  }
});

test("legacy rental line totals are never guessed as unit rates; time-only edits remain possible",async t=>{
  const f=await confirmedRentalScheduleFixture(t,"monthly"),q=f.rows.orderSupplierQuotes[0];
  delete q.rentalUnitPrice;delete q.rentalBillingQuantity;
  const before=structuredClone(q);
  await updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:f.rows.orders[0].desiredDate,duration:"90 jours",slot:"14:00 — 17:00"});
  assert.deepEqual(q,before);
  const writes=f.writes.length;
  await assert.rejects(updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"15/12/2026 — 24/12/2026",duration:"10 jours",slot:"14:00 — 17:00"}),/devis ancien/);
  assert.equal(f.writes.length,writes);
});

test("rental schedule validation rejects impossible periods and time ranges without financial writes",async t=>{
  const f=await confirmedRentalScheduleFixture(t),writes=f.writes.length;
  for(const value of [{desiredDate:"31/02/2027"},{desiredDate:"17/12/2026 — 16/12/2026"},{slot:"15:00 — 09:00"},{slot:"not a time"},{slot:"24/24 ; 09:00 — 12:00"},{slot:"09:00 — 12:00 ; 11:00 — 13:00"}]) {
    await assert.rejects(updateOrderScheduling._handler(f.ctx,{orderId:"rental",desiredDate:"15/12/2026 — 24/12/2026",duration:"10 jours",slot:"09:00 — 12:00",...value}),/période|créneau|heure|24\/24/);
    assert.equal(f.writes.length,writes);
  }
  assert.equal(normalizeRentalSchedule("15/12/2026","").duration,"1 jour");
});

test("rental scheduling permissions distinguish delivered-but-active rentals from finished care and sales",()=>{
  const o={...order,desiredDate:"01/12/2026 — 31/12/2026"},q={...quote,status:"submitted",commissionRecurringEndDate:"2026-12-31"};
  assert.equal(canSupplierEditScheduling(o,q,"2026-12-14"),true);
  assert.equal(canSupplierEditScheduling({...o,type:"Aide à domicile"},q,"2026-12-14"),false);
  assert.equal(canSupplierEditScheduling({...o,type:"Vente matériel médical"},q,"2026-12-14"),false);
  assert.equal(canSupplierEditScheduling({...o,status:"location_active"},q,"2026-12-14"),true);
  assert.equal(canSupplierEditScheduling(o,{...q,commissionRecurringEndDate:"2026-12-06"},"2026-12-14"),false);
  assert.equal(canSupplierEditScheduling({...o,status:"annulee"},q,"2026-12-14"),false);
});


import {get as getQuoteCorrection, correct as correctQuoteAmounts} from "../convex/supplierQuoteCorrections.ts";

async function correctionArgs(f, changed={}) {
  const q=f.rows.orderSupplierQuotes[0];
  const view=await getQuoteCorrection._handler(f.ctx,{quoteId:q._id});
  assert.ok(view);
  return {quoteId:q._id,expectedRevision:view.revision,price:view.price,feeRate:view.feeRate,
    deliveryFee:view.deliveryFee,installFee:view.installFee,otherFee:view.otherFee,reason:"Correction d’une erreur de saisie",...changed};
}

test("fournisseur corrects a confirmed daily quote from Honoraires and reports agree on updated prices and fees",async t=>{
  const f=await confirmedRentalScheduleFixture(t),q=f.rows.orderSupplierQuotes[0];
  const beforeOrder=structuredClone(f.rows.orders[0]),createdAt=q.createdAt,submittedAt=q.submittedAt;
  const view=await getQuoteCorrection._handler(f.ctx,{quoteId:q._id});
  assert.equal(view.canEdit,true);assert.equal(view.price,500);assert.equal(view.priceQuantity,16);
  assert.equal(view.feeRate,50);assert.equal(view.feeQuantity,16);assert.match(view.priceLabel,/jour/);
  await correctQuoteAmounts._handler(f.ctx,await correctionArgs(f,{price:450,feeRate:45}));
  assert.equal(q.basePrice,7200);assert.equal(q.rentalUnitPrice,450);assert.equal(q.commissionAmount,45);
  assert.equal(q.rentalBillingQuantity,16);assert.equal(q.commissionDailyDays,16);assert.equal(q.commissionFrequency,"daily");
  assert.equal(q.createdAt,createdAt);assert.equal(q.submittedAt,submittedAt);assert.deepEqual(f.rows.orders[0],beforeOrder);
  assert.equal(getQuotePricing(q).finalPrice,7350);assert.equal(getQuotePricing(q).commissionAmount,720);
  assert.equal(f.rows.clientOffers[0].finalPrice,7350);assert.equal(f.rows.clientOffers[0].commissionAmount,720);
  assert.match(f.rows.orderEvents.at(-1).label,/erreur de saisie/);assert.match(f.rows.auditLogs.at(-1).toValue,/450/);
  const partner=await supplierCommissionList._handler(f.ctx,{today:"2026-12-20",month:"2026-12"});
  assert.equal(partner[0].finalPrice,7350);assert.equal(partner[0].commissionAmount,720);
  f.rows.staff[0].role="super_admin";
  const admin=await get._handler(f.ctx,{asOf:now,month:"2026-12",scope:"current"});
  assert.equal(admin.dailyCommission,720);assert.equal(admin.rows[0].finalPrice,7350);
});

test("monthly price/fee corrections preserve the contract dates and initial confirmation without multiplying rates twice",async t=>{
  const f=await confirmedRentalScheduleFixture(t,"monthly"),q=f.rows.orderSupplierQuotes[0];
  const original={start:q.commissionRecurringStartDate,end:q.commissionRecurringEndDate,createdAt:q.createdAt,submittedAt:q.submittedAt};
  const args=await correctionArgs(f,{price:1300,feeRate:150});
  await correctQuoteAmounts._handler(f.ctx,args);
  assert.equal(q.basePrice,3900);assert.equal(q.rentalBillingQuantity,3);assert.equal(q.commissionMonthlyPeriods,3);
  assert.equal(getQuotePricing(q).finalPrice,4050);assert.equal(getQuotePricing(q).commissionForPeriod,450);
  assert.equal(q.commissionRecurringStartDate,original.start);assert.equal(q.commissionRecurringEndDate,original.end);
  assert.equal(q.createdAt,original.createdAt);assert.equal(q.submittedAt,original.submittedAt);
  f.rows.staff[0].role="super_admin";
  const admin=await get._handler(f.ctx,{asOf:Date.parse("2027-01-20T12:00:00Z"),month:"2027-01",scope:"current"});
  assert.equal(admin.monthlyRows[0].clientMonthlyPrice,1300);assert.equal(admin.monthlyRows[0].finalPrice,4050);
  assert.equal(admin.monthlyRows[0].amountForMonth,150);assert.equal(admin.monthlyRows[0].periodDate,"2027-01-01");
});

test("sale, hourly service and forfait corrections retain their one-off billing rules",async t=>{
  t.mock.method(Date,"now",()=>Date.parse("2026-12-14T12:00:00Z"));
  const sale=supplierRentalFixture();sale.rows.orders[0].type="Vente matériel médical";
  await submitQuote._handler(sale.ctx,{orderId:"rental",basePrice:1000,commissionAmount:100});
  await correctQuoteAmounts._handler(sale.ctx,await correctionArgs(sale,{price:1200,feeRate:90}));
  assert.equal(getQuotePricing(sale.rows.orderSupplierQuotes[0]).finalPrice,1200);
  assert.equal(getQuotePricing(sale.rows.orderSupplierQuotes[0]).commissionForPeriod,90);
  assert.equal(commissionFrequency(sale.rows.orders[0].type,sale.rows.orderSupplierQuotes[0]),"once");
  for(const mode of ["hour","flat"]) {
    const f=careFixture();
    await submitQuote._handler(f.ctx,{...careInput,pricingMode:mode,unitPrice:mode==="hour"?80:3000,quantity:mode==="hour"?120:1,commissionFrequency:mode==="hour"?"hourly":"flat"});
    const q=f.rows.orderSupplierQuotes[0],view=await getQuoteCorrection._handler(f.ctx,{quoteId:q._id});
    assert.equal(view.priceQuantity,mode==="hour"?120:1);assert.equal(view.feesEditable,false);
    await correctQuoteAmounts._handler(f.ctx,await correctionArgs(f,{price:mode==="hour"?90:3500,feeRate:mode==="hour"?12:250}));
    assert.equal(q.basePrice,mode==="hour"?10800:3500);
    assert.equal(getQuotePricing(q).commissionForPeriod,mode==="hour"?1440:250);
    assert.equal(q.commissionFrequency,mode==="hour"?"hourly":"flat");
    assert.equal(q.commissionMonthlyPeriods,undefined);
  }
});

test("recorded payments block corrections, including a payment saved after the correction form opened",async t=>{
  for(const kind of ["initial","monthly"]) {
    const f=await confirmedRentalScheduleFixture(t,"monthly"),q=f.rows.orderSupplierQuotes[0];
    const args=await correctionArgs(f,{price:1600,feeRate:210});
    if(kind==="initial") q.commissionPaidAt=Date.now();
    else f.rows.orderCommissionPayments=[{_id:"paid",quoteId:q._id,periodDate:"2026-12-01",paidAt:Date.now(),amount:200}];
    const snapshot=structuredClone(q),payments=structuredClone(f.rows.orderCommissionPayments??[]),writes=f.writes.length;
    assert.equal((await getQuoteCorrection._handler(f.ctx,{quoteId:q._id})).canEdit,false);
    await assert.rejects(correctQuoteAmounts._handler(f.ctx,args),/règlement est déjà enregistré/);
    assert.equal(f.writes.length,writes);assert.deepEqual(q,snapshot);assert.deepEqual(f.rows.orderCommissionPayments??[],payments);
  }
});

test("correction ownership, assignment, active account and cancelled-order guards protect other suppliers",async t=>{
  const f=await confirmedRentalScheduleFixture(t),args=await correctionArgs(f,{price:450}),writes=f.writes.length;
  f.rows.orders[0].supplierId="another";
  assert.equal(await getQuoteCorrection._handler(f.ctx,{quoteId:args.quoteId}),null);
  await assert.rejects(correctQuoteAmounts._handler(f.ctx,args),/introuvable/);
  f.rows.orders[0].supplierId="supplier";f.rows.orderSupplierQuotes[0].supplierId="another";
  assert.equal(await getQuoteCorrection._handler(f.ctx,{quoteId:args.quoteId}),null);
  await assert.rejects(correctQuoteAmounts._handler(f.ctx,args),/introuvable/);
  f.rows.orderSupplierQuotes[0].supplierId="supplier";f.rows.orders[0].status="annulee";
  assert.equal((await getQuoteCorrection._handler(f.ctx,{quoteId:args.quoteId})).canEdit,false);
  await assert.rejects(correctQuoteAmounts._handler(f.ctx,args),/annulée/);
  f.ctx.auth.getUserIdentity=async()=>null;
  await assert.rejects(correctQuoteAmounts._handler(f.ctx,args),/Accès refusé/);
  assert.equal(f.writes.length,writes);
});

test("invalid amounts, excessive commission, missing reasons and stale versions never overwrite a quote",async t=>{
  const f=await confirmedRentalScheduleFixture(t),args=await correctionArgs(f),writes=f.writes.length;
  for(const change of [{price:0},{price:-5},{price:NaN},{price:Infinity},{feeRate:0},{feeRate:5000},{deliveryFee:-1},{installFee:1.001},{reason:" "},{reason:"x".repeat(501)},{expectedRevision:"stale"}]) {
    await assert.rejects(correctQuoteAmounts._handler(f.ctx,{...args,...change}),/positifs|décimales|dépasse|motif|modifié/);
    assert.equal(f.writes.length,writes);
  }
  // A competing edit at the same timestamp is detected by the price fields in the revision.
  f.rows.orderSupplierQuotes[0].rentalUnitPrice=550;
  await assert.rejects(correctQuoteAmounts._handler(f.ctx,args),/modifié/);assert.equal(f.writes.length,writes);
});

test("correction keeps sent offers and stopped recurring periods, and does not move a legacy record into current reporting",async t=>{
  const f=await confirmedRentalScheduleFixture(t,"monthly"),q=f.rows.orderSupplierQuotes[0];
  q.createdAt=start;q.submittedAt=start;q.commissionRecurringEndDate="2026-12-06";
  const sent=f.rows.clientOffers[0];sent.status="sent";const original=structuredClone(sent);
  await correctQuoteAmounts._handler(f.ctx,await correctionArgs(f,{price:1400,feeRate:180}));
  assert.deepEqual(sent,original);assert.equal(f.rows.clientOffers.length,2);
  assert.equal(q.createdAt,start);assert.equal(q.submittedAt,start);assert.equal(q.commissionRecurringEndDate,"2026-12-06");
  assert.equal(f.rows.clientOffers.find(x=>x.status==="draft").finalPrice,4350);
  f.rows.staff[0].role="super_admin";
  const january=await get._handler(f.ctx,{asOf:Date.parse("2027-01-20T12:00:00Z"),month:"2027-01",scope:"current"});
  assert.equal(january.monthlyRows.length,0);assert.equal(january.quoteCount,0);
});

test("legacy declared line totals remain totals, while percentage-era quotes require an administrator",async t=>{
  const f=await confirmedRentalScheduleFixture(t,"monthly"),q=f.rows.orderSupplierQuotes[0];
  delete q.rentalUnitPrice;delete q.rentalBillingQuantity;
  const model=await getQuoteCorrection._handler(f.ctx,{quoteId:q._id});
  assert.equal(model.priceQuantity,1);assert.match(model.priceLabel,/total de la période/);
  await correctQuoteAmounts._handler(f.ctx,await correctionArgs(f,{price:4200,feeRate:180}));
  assert.equal(q.basePrice,4200);assert.equal(q.rentalUnitPrice,undefined);assert.equal(getQuotePricing(q).finalPrice,4350);
  delete q.commissionAmount;q.commissionPct=10;
  const writes=f.writes.length,args=await correctionArgs(f,{price:4100});
  assert.equal((await getQuoteCorrection._handler(f.ctx,{quoteId:q._id})).canEdit,false);
  await assert.rejects(correctQuoteAmounts._handler(f.ctx,args),/pourcentage/);assert.equal(f.writes.length,writes);
});
