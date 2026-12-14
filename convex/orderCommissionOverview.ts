import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { requireAdminPermission } from "./lib/authz";
import { getQuotePricing } from "./lib/quotePricing";
import { logAudit } from "./lib/auditLog";
import { commissionPaymentLabel } from "../lib/crm/commission-payment";
import { billingDate, commissionFrequency, monthlyPeriod, monthlyPeriodsThrough, monthlyPaymentState, recurringSchedule, validBillingDate, validBillingMonth } from "../lib/crm/recurring-commissions";

import { COMMISSION_REPORTING_RESET_AT, COMMISSION_REPORTING_RESET_DATE, isCurrentCommissionPeriod, monthlyPeriodsSinceReset } from "../lib/crm/commission-reporting";

const reportingScopeValidator = v.union(v.literal("all"), v.literal("current"), v.literal("legacy"));
const LIMIT = 3000;
const historyValidator = v.object({
  quoteId:v.id("orderSupplierQuotes"), orderId:v.id("orders"), orderRef:v.string(), supplierName:v.string(),
  orderType:v.string(), frequency:v.union(v.literal("monthly"),v.literal("daily"), v.literal("hourly"), v.literal("flat"), v.literal("once")), finalPrice:v.number(),
  commissionAmount:v.number(), commissionPaid:v.boolean(), commissionPaymentLabel:v.string(), hasReceipt:v.boolean(), submittedAt:v.number(),
});
const monthlyValidator = v.object({
  quoteId:v.id("orderSupplierQuotes"), orderId:v.id("orders"), orderRef:v.string(), supplierName:v.string(), orderType:v.string(),
  finalPrice:v.number(), clientMonthlyPrice:v.union(v.number(),v.null()),
  commissionAmount:v.number(), amountForMonth:v.number(), startDate:v.string(), endDate:v.union(v.string(),v.null()), inferredStart:v.boolean(),
  periodDate:v.union(v.string(),v.null()), state:v.union(v.literal("paid"),v.literal("due"),v.literal("upcoming"),v.literal("inactive")),
  paidAt:v.union(v.number(),v.null()), commissionPaymentLabel:v.string(), hasReceipt:v.boolean(),
});

export const get = query({
  args:{asOf:v.number(),month:v.string(),scope:v.optional(reportingScopeValidator),revision:v.optional(v.string())},
  returns:v.object({
    scope:reportingScopeValidator, resetAt:v.number(),
    month:v.string(), totalCommission:v.number(), paidCommission:v.number(), unpaidCommission:v.number(), quoteCount:v.number(),
    saleCommission:v.number(), saleUnpaidCommission:v.number(), dailyCommission:v.number(), dailyUnpaidCommission:v.number(),
    asOfDate:v.string(), monthlyLifetimeCommission:v.number(), monthlyLifetimePeriodCount:v.number(), monthlyLifetimeInferredOrderCount:v.number(),
    monthly:v.object({expectedAmount:v.number(),paidAmount:v.number(),unpaidAmount:v.number(),dueNowAmount:v.number(),upcomingAmount:v.number(),orderCount:v.number(),inferredStartCount:v.number(),openEndCount:v.number()}),
    rows:v.array(historyValidator), monthlyRows:v.array(monthlyValidator),
  }),
  handler:async(ctx,args)=>{
    await requireAdminPermission(ctx,"commissions.view");
    if(!validBillingMonth(args.month)) throw new Error("Mois invalide.");
    const [quotes,payments]=await Promise.all([
      ctx.db.query("orderSupplierQuotes").withIndex("by_status",q=>q.eq("status","submitted")).take(LIMIT+1),
      ctx.db.query("orderCommissionPayments").withIndex("by_periodMonth",q=>q.eq("periodMonth",args.month)).take(LIMIT+1),
    ]);
    if(quotes.length>LIMIT || payments.length>LIMIT) throw new Error("Le rapport dépasse sa capacité. Contactez l’administrateur.");
    const orders=await Promise.all([...new Set(quotes.map(q=>q.orderId))].map(id=>ctx.db.get(id)));
    const orderById=new Map(orders.filter(o=>o!==null).map(o=>[o._id,o]));
    const eligible=quotes.filter(q=>{const o=orderById.get(q.orderId);return o && (o.status==="terminee" || o.status==="annulee" && commissionFrequency(o.type,q)==="monthly") && getQuotePricing(q).commissionAmount>0;});
    const suppliers=await Promise.all([...new Set(eligible.map(q=>q.supplierId))].map(id=>ctx.db.get(id)));
    const names=new Map(suppliers.filter(s=>s!==null).map(s=>[s._id,s.name]));
    const paymentByQuote=new Map(payments.filter(p=>!p.voidedAt).map(p=>[p.quoteId,p]));
    const rows=[];const monthlyRows=[];
    const summary={expectedAmount:0,paidAmount:0,unpaidAmount:0,dueNowAmount:0,upcomingAmount:0,orderCount:0,inferredStartCount:0,openEndCount:0};
    const asOfDate = billingDate(args.asOf);
    const scope = args.scope ?? "all";
    const throughDate = scope === "legacy" && asOfDate > COMMISSION_REPORTING_RESET_DATE ? COMMISSION_REPORTING_RESET_DATE : asOfDate;
    let monthlyLifetimeCommission = 0, monthlyLifetimePeriodCount = 0, monthlyLifetimeInferredOrderCount = 0;
    let totalCommission=0,paidCommission=0,saleCommission=0,saleUnpaidCommission=0,dailyCommission=0,dailyUnpaidCommission=0;
    for(const quote of eligible){
      const order=orderById.get(quote.orderId)!;const pricing=getQuotePricing(quote);const frequency=commissionFrequency(order.type,quote);
      const supplierName=names.get(quote.supplierId)??"Fournisseur supprimé";
      // Creation time is stable: editing an old quote must not turn it into a new sale.
      const recordedAt = quote.createdAt;
      const isNewCommission = recordedAt >= COMMISSION_REPORTING_RESET_AT;
      const includeInitial = scope === "all" || (scope === "current" ? isNewCommission : !isNewCommission);
      if(order.status==="terminee" && includeInitial){
        const offer=await ctx.db.query("clientOffers").withIndex("by_orderId_updatedAt",q=>q.eq("orderId",order._id)).order("desc").first();
        rows.push({quoteId:quote._id,orderId:order._id,orderRef:order.ref,supplierName,orderType:order.type,frequency,finalPrice:offer?.finalPrice??pricing.finalPrice,commissionAmount:pricing.commissionAmount,commissionPaid:Boolean(quote.commissionPaidAt),commissionPaymentLabel:commissionPaymentLabel(quote.commissionPaymentMethod),hasReceipt:Boolean(quote.commissionReceiptStorageId),submittedAt:quote.submittedAt??quote.createdAt});
        totalCommission+=pricing.commissionAmount;if(quote.commissionPaidAt)paidCommission+=pricing.commissionAmount;
        if(frequency==="daily" || frequency==="hourly" || frequency==="flat"){dailyCommission+=pricing.commissionAmount;if(!quote.commissionPaidAt)dailyUnpaidCommission+=pricing.commissionAmount;}
        if(frequency==="once" && order.type.toLowerCase().includes("vente")){saleCommission+=pricing.commissionAmount;if(!quote.commissionPaidAt)saleUnpaidCommission+=pricing.commissionAmount;}
      }
      if(frequency!=="monthly" || scope === "legacy" && isNewCommission)continue;
      const schedule=recurringSchedule(order,quote);const payment=paymentByQuote.get(quote._id);
      const accruedPeriods = scope === "current"
        ? monthlyPeriodsSinceReset(schedule.startDate, schedule.endDate, asOfDate, recordedAt)
        : monthlyPeriodsThrough(schedule.startDate, schedule.endDate, throughDate);
      monthlyLifetimeCommission += accruedPeriods * pricing.commissionAmount;
      monthlyLifetimePeriodCount += accruedPeriods;
      if (accruedPeriods > 0 && schedule.inferredStart) monthlyLifetimeInferredOrderCount += 1;
      // A recorded payment remains visible even if the schedule is corrected later.
      const periodDate=payment?.periodDate??monthlyPeriod(schedule.startDate,schedule.endDate,args.month);
      if (scope === "current" && (!periodDate || !isCurrentCommissionPeriod(periodDate, recordedAt))) continue;
      if (scope === "legacy" && periodDate && isCurrentCommissionPeriod(periodDate, recordedAt)) continue;
      const amount=periodDate ? payment?.amount??pricing.commissionAmount : 0;
      const state=periodDate ? monthlyPaymentState(periodDate,schedule.startDate,quote.commissionPaidAt,payment,asOfDate) : "inactive" as const;
      const initialPeriod = periodDate === schedule.startDate;
      monthlyRows.push({recordedAt:order.createdAt??quote.createdAt,commissionPaymentLabel:commissionPaymentLabel(payment?.paymentMethod ?? (initialPeriod ? quote.commissionPaymentMethod : undefined)),hasReceipt:Boolean(payment?.receiptStorageId ?? (initialPeriod ? quote.commissionReceiptStorageId : undefined)),quoteId:quote._id,orderId:order._id,orderRef:order.ref,supplierName,orderType:order.type,finalPrice:pricing.finalPrice,clientMonthlyPrice:quote.rentalUnitPrice ?? (quote.pricingMode === "month" ? quote.unitPrice ?? null : null),commissionAmount:pricing.commissionAmount,amountForMonth:amount,...schedule,periodDate,state,paidAt:state==="paid" ? payment?.paidAt??quote.commissionPaidAt??null : null});
      if(!periodDate)continue;
      summary.expectedAmount+=amount;summary.orderCount+=1;
      if(schedule.inferredStart)summary.inferredStartCount+=1;if(!schedule.endDate)summary.openEndCount+=1;
      if(state==="paid")summary.paidAmount+=amount;
      else if (state === "due") { summary.unpaidAmount += amount; summary.dueNowAmount += amount; }
      else { summary.upcomingAmount += amount; if (scope !== "current") summary.unpaidAmount += amount; }
    }
    const newestFirst = (a: {recordedAt?: number; orderRef: string}, b: {recordedAt?: number; orderRef: string}) =>
      (b.recordedAt ?? 0) - (a.recordedAt ?? 0) || b.orderRef.localeCompare(a.orderRef, "fr", {numeric: true});
    return {scope,resetAt:COMMISSION_REPORTING_RESET_AT,month:args.month,totalCommission,paidCommission,unpaidCommission:totalCommission-paidCommission,quoteCount:rows.length,saleCommission,saleUnpaidCommission,dailyCommission,dailyUnpaidCommission,asOfDate,monthlyLifetimeCommission,monthlyLifetimePeriodCount,monthlyLifetimeInferredOrderCount,monthly:summary,rows:rows.sort((a,b)=>b.submittedAt-a.submittedAt),monthlyRows:monthlyRows.sort(newestFirst).map(({recordedAt: _recordedAt, ...row}) => row)};
  },
});

export const setPeriod = mutation({
  args:{quoteId:v.id("orderSupplierQuotes"),startDate:v.string(),endDate:v.union(v.string(),v.null())},
  returns:v.null(),
  handler:async(ctx,args)=>{
    const staff=await requireAdminPermission(ctx,"commissions.manage");
    if(!validBillingDate(args.startDate) || args.endDate!==null && (!validBillingDate(args.endDate)||args.endDate<=args.startDate))throw new Error("Indiquez une période valide : l’arrêt doit être après le début.");
    const quote=await ctx.db.get(args.quoteId);if(!quote)throw new Error("Commission introuvable.");
    const order=await ctx.db.get(quote.orderId);if(!order || commissionFrequency(order.type,quote)!=="monthly")throw new Error("Cette commande n’a pas de commission mensuelle.");
    const before=recurringSchedule(order,quote);
    await ctx.db.patch(args.quoteId,{commissionRecurringStartDate:args.startDate,commissionRecurringEndDate:args.endDate,updatedAt:Date.now()});
    await logAudit(ctx,{actorStaffId:staff._id,actorName:staff.name,action:"update",entityType:"commission_period",entityId:args.quoteId,entityLabel:order.ref,fromValue:JSON.stringify(before),toValue:JSON.stringify({startDate:args.startDate,endDate:args.endDate})});
    return null;
  },
});

export const markMonthPaid = mutation({
  args:{quoteId:v.id("orderSupplierQuotes"),periodDate:v.string()},
  returns:v.null(),
  handler:async(ctx,args)=>{
    const staff=await requireAdminPermission(ctx,"commissions.manage");
    if(!validBillingDate(args.periodDate))throw new Error("Échéance invalide.");
    const quote=await ctx.db.get(args.quoteId);if(!quote || quote.status!=="submitted")throw new Error("Commission introuvable.");
    const order=await ctx.db.get(quote.orderId);if(!order || commissionFrequency(order.type,quote)!=="monthly")throw new Error("Cette commande n’a pas de commission mensuelle.");
    if(order.status!=="terminee" && order.status!=="annulee")throw new Error("La commande doit être confirmée avant le règlement.");
    const schedule=recurringSchedule(order,quote);const month=args.periodDate.slice(0,7);
    if(monthlyPeriod(schedule.startDate,schedule.endDate,month)!==args.periodDate)throw new Error("Cette échéance ne correspond pas à la période de la commande.");
    const amount=getQuotePricing(quote).commissionAmount;if(!Number.isFinite(amount)||amount<=0)throw new Error("Aucune commission enregistrée.");
    const existing=await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodMonth",q=>q.eq("quoteId",quote._id).eq("periodMonth",month)).unique();
    if(existing&&!existing.voidedAt || args.periodDate===schedule.startDate&&quote.commissionPaidAt)return null;
    const now=Date.now();const value={quoteId:quote._id,orderId:order._id,periodDate:args.periodDate,periodMonth:month,amount,paidAt:now,recordedByStaffId:staff._id,voidedAt:undefined};
    if(existing)await ctx.db.patch(existing._id,value);else await ctx.db.insert("orderCommissionPayments",{...value,createdAt:now});
    if(args.periodDate===schedule.startDate)await ctx.db.patch(quote._id,{commissionPaidAt:now,updatedAt:now});
    await logAudit(ctx,{actorStaffId:staff._id,actorName:staff.name,action:"update",entityType:"commission_monthly",entityId:quote._id,entityLabel:order.ref,toValue:`${args.periodDate}: ${amount} MAD réglés`});
    return null;
  },
});


/** A two-document subscription invalidates snapshots when a payment or quote changes. */
export const revision = query({
  args: {},
  returns: v.object({key:v.string(),changedAt:v.number()}),
  handler: async ctx => {
    await requireAdminPermission(ctx,"commissions.view");
    const [quote,payment] = await Promise.all([
      ctx.db.query("orderSupplierQuotes").withIndex("by_updatedAt").order("desc").first(),
      ctx.db.query("orderCommissionPayments").withIndex("by_paidAt").order("desc").first(),
    ]);
    return {key:`${quote?._id ?? ""}:${quote?.updatedAt ?? 0}|${payment?._id ?? ""}:${payment?.paidAt ?? 0}:${payment?.voidedAt ?? 0}`,changedAt:Math.max(quote?.updatedAt ?? 0,payment?.paidAt ?? 0)};
  },
});
