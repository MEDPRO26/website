import { v, type Infer } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getStaffProfile, requireAdminPermission, requireSupplierStaff } from "./lib/authz";
import { isSupplierProfileComplete } from "./lib/supplierProfile";
import { getQuotePricing } from "./lib/quotePricing";
import { logAudit } from "./lib/auditLog";
import { commissionPaymentMethodValidator } from "./validators";
import { commissionPaymentLabel, commissionPaymentRequiresReceipt } from "../lib/crm/commission-payment";
import { commissionFrequency, monthlyPaymentState, monthlyPeriod, recurringSchedule, validBillingDate, validBillingMonth } from "../lib/crm/recurring-commissions";

const LIMIT = 2000;
const rowValidator = v.object({
  quoteId: v.id("orderSupplierQuotes"), orderId: v.id("orders"), orderRef: v.string(), orderType: v.string(),
  frequency: v.union(v.literal("monthly"), v.literal("daily"), v.literal("hourly"), v.literal("flat"), v.literal("once")), periodDate: v.union(v.string(), v.null()),
  commissionAmount: v.number(), finalPrice: v.number(), commissionPaid: v.boolean(), commissionPaidAt: v.union(v.number(), v.null()),
  commissionPaymentLabel: v.string(), hasReceipt: v.boolean(), deliveredAt: v.number(),
  state: v.union(v.literal("paid"), v.literal("due"), v.literal("upcoming")),
});

/** The supplier and the admin board read the same per-order monthly settlements. */
export const list = query({
  args: { month: v.string(), today: v.string() },
  returns: v.array(rowValidator),
  handler: async (ctx, args) => {
    const { supplier } = await requireSupplierStaff(ctx);
    if (!validBillingMonth(args.month) || !validBillingDate(args.today)) throw new Error("Mois invalide.");
    if (!isSupplierProfileComplete(supplier)) return [];
    const quotes = await ctx.db.query("orderSupplierQuotes").withIndex("by_supplierId", q => q.eq("supplierId", supplier._id)).take(LIMIT + 1);
    if (quotes.length > LIMIT) throw new Error("Trop de commissions pour ce rapport. Contactez S2MBO.");
    const rows: Infer<typeof rowValidator>[] = [];
    for (const quote of quotes) {
      if (quote.status !== "submitted") continue;
      const order = await ctx.db.get(quote.orderId);
      if (!order) continue;
      const frequency = commissionFrequency(order.type,quote);
      if (order.status !== "terminee" && !(order.status === "annulee" && frequency === "monthly")) continue;
      const pricing = getQuotePricing(quote);
      if (pricing.commissionAmount <= 0) continue;
      if (frequency !== "monthly") {
        rows.push({quoteId: quote._id, orderId: order._id, orderRef: order.ref, orderType: order.type, frequency,
          periodDate: null, commissionAmount: pricing.commissionAmount, finalPrice: pricing.finalPrice,
          commissionPaid: Boolean(quote.commissionPaidAt), commissionPaidAt: quote.commissionPaidAt ?? null,
          commissionPaymentLabel: commissionPaymentLabel(quote.commissionPaymentMethod), hasReceipt: Boolean(quote.commissionReceiptStorageId),
          deliveredAt: order.updatedAt, state: quote.commissionPaidAt ? "paid" : "due"});
        continue;
      }
      const schedule = recurringSchedule(order, quote);
      const payment = await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodMonth", q => q.eq("quoteId", quote._id).eq("periodMonth", args.month)).unique();
      const activePayment = payment && !payment.voidedAt ? payment : undefined;
      const periodDate = activePayment?.periodDate ?? monthlyPeriod(schedule.startDate, schedule.endDate, args.month);
      if (!periodDate) continue;
      const state = monthlyPaymentState(periodDate, schedule.startDate, quote.commissionPaidAt, activePayment, args.today);
      const initial = periodDate === schedule.startDate;
      rows.push({quoteId: quote._id, orderId: order._id, orderRef: order.ref, orderType: order.type, frequency, periodDate,
        commissionAmount: activePayment?.amount ?? pricing.commissionAmount, finalPrice: pricing.finalPrice, commissionPaid: state === "paid",
        commissionPaidAt: state === "paid" ? activePayment?.paidAt ?? quote.commissionPaidAt ?? null : null,
        commissionPaymentLabel: commissionPaymentLabel(activePayment?.paymentMethod ?? (initial ? quote.commissionPaymentMethod : undefined)),
        hasReceipt: Boolean(activePayment?.receiptStorageId ?? (initial ? quote.commissionReceiptStorageId : undefined)),
        deliveredAt: order.updatedAt, state});
    }
    return rows.sort((a, b) => b.deliveredAt - a.deliveredAt);
  },
});

export const settle = mutation({
  args: {
    items: v.array(v.object({quoteId: v.id("orderSupplierQuotes"), periodDate: v.union(v.string(), v.null())})),
    paymentMethod: commissionPaymentMethodValidator, receiptStorageId: v.optional(v.id("_storage")),
  },
  returns: v.object({settled: v.number(), alreadySettled: v.number()}),
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    if (!isSupplierProfileComplete(supplier)) throw new Error("Complétez votre profil fournisseur.");
    if (args.items.length === 0 || args.items.length > 100) throw new Error("Sélectionnez entre 1 et 100 commissions.");
    const items = [...new Map(args.items.map(item => [`${item.quoteId}:${item.periodDate ?? "once"}`, item])).values()];
    const targets = await Promise.all(items.map(async item => {
      const quote = await ctx.db.get(item.quoteId);
      if (!quote || quote.supplierId !== supplier._id) throw new Error("Commission introuvable.");
      const order = await ctx.db.get(quote.orderId);
      const monthly = order && commissionFrequency(order.type,quote) === "monthly";
      if (!order || quote.status !== "submitted" || order.status !== "terminee" && !(order.status === "annulee" && monthly)) throw new Error("La commande doit être confirmée avant le règlement.");
      const amount = getQuotePricing(quote).commissionAmount;
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Aucune commission enregistrée.");
      const schedule = recurringSchedule(order, quote);
      if (monthly) {
        if (!item.periodDate || !validBillingDate(item.periodDate) || monthlyPeriod(schedule.startDate, schedule.endDate, item.periodDate.slice(0, 7)) !== item.periodDate) throw new Error("Choisissez une échéance mensuelle valide.");
      } else if (item.periodDate !== null) throw new Error("Cette commission se règle une seule fois pour la période confirmée.");
      return {item, quote, order, monthly, amount, schedule};
    }));
    const requiresReceipt = commissionPaymentRequiresReceipt(args.paymentMethod);
    if (requiresReceipt) {
      if (!args.receiptStorageId) throw new Error("Une photo du reçu est obligatoire pour ce mode de règlement.");
      const meta = await ctx.storage.getMetadata(args.receiptStorageId);
      if (!meta || !meta.contentType?.startsWith("image/")) throw new Error("Le reçu doit être une image valide.");
    }
    const now = Date.now();
    let settled = 0, alreadySettled = 0;
    for (const {item, quote, order, monthly, amount, schedule} of targets) {
      if (monthly && item.periodDate) {
        const periodMonth = item.periodDate.slice(0, 7);
        const existing = await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodMonth", q => q.eq("quoteId", quote._id).eq("periodMonth", periodMonth)).unique();
        if (existing && !existing.voidedAt || item.periodDate === schedule.startDate && quote.commissionPaidAt) { alreadySettled++; continue; }
        const value = {quoteId: quote._id, orderId: order._id, periodDate: item.periodDate, periodMonth, amount, paidAt: now,
          recordedByStaffId: staff._id, paymentMethod: args.paymentMethod, receiptStorageId: requiresReceipt ? args.receiptStorageId : undefined, voidedAt: undefined};
        if (existing) await ctx.db.patch(existing._id, value);
        else await ctx.db.insert("orderCommissionPayments", {...value, createdAt: now});
        if (item.periodDate === schedule.startDate) await ctx.db.patch(quote._id, {commissionPaidAt: now, commissionPaymentMethod: args.paymentMethod, commissionReceiptStorageId: requiresReceipt ? args.receiptStorageId : undefined, updatedAt: now});
      } else {
        if (quote.commissionPaidAt) { alreadySettled++; continue; }
        await ctx.db.patch(quote._id, {commissionPaidAt: now, commissionPaymentMethod: args.paymentMethod, commissionReceiptStorageId: requiresReceipt ? args.receiptStorageId : undefined, updatedAt: now});
      }
      await logAudit(ctx, {actorStaffId: staff._id, actorName: staff.name, action: "update", entityType: monthly ? "commission_monthly" : "commission", entityId: quote._id, entityLabel: order.ref,
        toValue: JSON.stringify({status: "paid", periodDate: item.periodDate, amount, paymentMethod: args.paymentMethod, source: "supplier"})});
      settled++;
    }
    return {settled, alreadySettled};
  },
});

export const getReceipt = query({
  args: {quoteId: v.id("orderSupplierQuotes"), periodDate: v.union(v.string(), v.null())},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const staff = await getStaffProfile(ctx);
    if (!staff || staff.status !== "actif") throw new Error("Accès refusé.");
    const quote = await ctx.db.get(args.quoteId);
    if (!quote) return null;
    if (staff.role === "supplier") {
      if (staff.supplierId !== quote.supplierId) throw new Error("Accès refusé.");
    } else await requireAdminPermission(ctx, "commissions.view");
    let storageId = args.periodDate === null ? quote.commissionReceiptStorageId : undefined;
    if (args.periodDate !== null) {
      if (!validBillingDate(args.periodDate)) throw new Error("Échéance invalide.");
      const payment = await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodDate", q => q.eq("quoteId", quote._id).eq("periodDate", args.periodDate!)).unique();
      if (payment && !payment.voidedAt) storageId = payment.receiptStorageId;
      if (!storageId) {
        const order = await ctx.db.get(quote.orderId);
        if (order && recurringSchedule(order, quote).startDate === args.periodDate) storageId = quote.commissionReceiptStorageId;
      }
    }
    return storageId ? ctx.storage.getUrl(storageId) : null;
  },
});
