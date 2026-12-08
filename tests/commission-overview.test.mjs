import test from "node:test";
import assert from "node:assert/strict";
import { get } from "../convex/commissionOverview.ts";
import { summarizeCommissions, summarizeMonthlyFees, monthlyFeeState } from "../lib/crm/commission-summary.ts";

function fixture(initial) {
  const rows = structuredClone(initial);
  const reads = [];
  const db = {
    query(table) {
      reads.push(table);
      const filters = [];
      let descending = false;
      const index = { eq(field, value) { filters.push(row => row[field] === value); return index; } };
      const matches = () => {
        let items = (rows[table] ?? []).filter(row => filters.every(filter => filter(row)));
        if (descending) items = [...items].sort((a,b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
        return items;
      };
      const query = {
        withIndex(name, callback) { reads.push(`${table}:${name}`); callback(index); return query; },
        order(direction) { descending = direction === "desc"; return query; },
        async take(n) { return matches().slice(0,n); },
        async first() { return matches()[0] ?? null; },
        async unique() { return matches()[0] ?? null; },
      };
      return query;
    },
    async get(id) { return Object.values(rows).flat().find(row => row._id === id) ?? null; },
    async insert() { throw Error("Financial overview must not write"); },
    async patch() { throw Error("Financial overview must not write"); },
    async delete() { throw Error("Financial overview must not write"); },
  };
  return { ctx: { db, auth: { getUserIdentity: async () => ({ subject: "admin|session" }) } }, rows, reads };
}
const admin = { _id: "staff", userId: "admin", name: "Admin", status: "actif", role: "super_admin" };
function quote(id, orderId, commissionAmount, overrides = {}) {
  return { _id:id, orderId, supplierId:"equipment", status:"submitted", basePrice:1000, deliveryFee:0, installFee:0, otherFee:0, commissionPct:0, commissionAmount, createdAt:100, ...overrides };
}

test("historic rental amounts remain in the total, without becoming recurring monthly fees", () => {
  assert.deepEqual(summarizeCommissions([
    { commissionAmount:3505, commissionPaid:true, historicalRental:false },
    { commissionAmount:3060, commissionPaid:false, historicalRental:true },
  ]), { totalCommission:6565, paidCommission:3505, unpaidCommission:3060, quoteCount:2, historicalRentalCommission:3060, perOrderCommission:3505 });
});

test("monthly forecast and current coverage use configured fees, not order count or historical commissions", () => {
  const result = summarizeMonthlyFees([
    {monthlyFeeMad:200,monthlyFeePaidUntil:999},
    {monthlyFeeMad:500,monthlyFeePaidUntil:1000},
    {monthlyFeeMad:300}, {}, {monthlyFeeMad:0},
  ],1000);
  assert.deepEqual(result,{totalMonthlyFee:1000,dueMonthlyFee:500,coveredMonthlyFee:500,configuredSupplierCount:3,unconfiguredSupplierCount:2,dueSupplierCount:2});
  assert.equal(monthlyFeeState(200,1000,1000),"paid");
  assert.equal(monthlyFeeState(200,1000,1001),"due");
});

test("report preserves historical commissions, excludes cancelled/draft/zero quotes and counts monthly suppliers once", async () => {
  const f = fixture({staff:[admin], orders:[
    {_id:"sale",ref:"SALE",type:"Vente matériel médical",status:"terminee"},
    {_id:"rental",ref:"RENTAL",type:"Location matériel médical",status:"terminee"},
    {_id:"cancelled",ref:"CANCEL",type:"Soins",status:"annulee"},
  ], suppliers:[
    {_id:"equipment",name:"Equipment",status:"actif",type:"Matériel médical",partnerKind:"materiel",monthlyFeeMad:500},
    {_id:"unconfigured",name:"Missing fee",status:"actif",type:"Matériel médical",partnerKind:"materiel"},
    {_id:"care",name:"Care",status:"actif",type:"Soins",partnerKind:"soins",monthlyFeeMad:999},
    {_id:"inactive",name:"Inactive",status:"inactif",type:"Matériel médical",partnerKind:"materiel",monthlyFeeMad:999},
  ],orderSupplierQuotes:[quote("q1","sale",100,{commissionPaidAt:50}),quote("q2","rental",200),quote("q3","rental",0),quote("q4","cancelled",800),quote("q5","sale",800,{status:"draft"})],clientOffers:[{orderId:"sale",finalPrice:900,commissionAmount:999,updatedAt:100}]});
  const before=JSON.stringify(f.rows);
  const report=await get._handler(f.ctx,{asOf:1000});
  assert.equal(report.totalCommission,300);
  assert.equal(report.rows.reduce((sum,row)=>sum+row.commissionAmount,0),report.totalCommission);
  assert.equal(report.paidCommission,100);
  assert.equal(report.historicalRentalCommission,200);
  assert.equal(report.rows.find(row=>row.orderRef==="SALE").finalPrice,900);
  assert.equal(report.monthly.totalMonthlyFee,500);
  assert.equal(report.monthly.dueMonthlyFee,500);
  assert.equal(report.monthly.unconfiguredSupplierCount,1);
  assert.equal(report.monthlySuppliers.length,2);
  assert.equal(JSON.stringify(f.rows),before);
  assert.ok(f.reads.includes("orderSupplierQuotes:by_status"));
});

test("unauthenticated users cannot read financial data",async()=>{
  const f=fixture({});f.ctx.auth.getUserIdentity=async()=>null;
  await assert.rejects(get._handler(f.ctx,{asOf:1000}),/Accès refusé/);
  assert.deepEqual(f.reads,[]);
});

test("a report over capacity fails instead of displaying a partial total",async()=>{
  const f=fixture({staff:[admin],orderSupplierQuotes:Array.from({length:3001},(_,i)=>quote(`q${i}`,"order",10))});
  await assert.rejects(get._handler(f.ctx,{asOf:1000}),/rapport dépasse sa capacité/);
});
