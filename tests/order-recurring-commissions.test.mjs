import test from "node:test";
import assert from "node:assert/strict";
import { commissionFrequency, billingDate, monthlyPeriod, monthlyPeriodsThrough, monthlyPaymentState, recurringSchedule } from "../lib/crm/recurring-commissions.ts";
import { submitQuote } from "../convex/supplierPortal.ts";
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
const initial=()=>({orders:[order],orderSupplierQuotes:[quote],suppliers:[{_id:"supplier",name:"Supplier"}]});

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
  let r=await get._handler(f.ctx,{asOf:now,month:"2026-12"});assert.equal(r.totalCommission,200);assert.equal(r.paidCommission,200);assert.equal(r.monthly.expectedAmount,200);assert.equal(r.monthly.unpaidAmount,200);assert.equal(r.monthlyRows[0].state,"due");assert.equal(f.writes.length,0);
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
