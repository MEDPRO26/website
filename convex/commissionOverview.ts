import { v } from "convex/values";
import { query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireAdminPermission } from "./lib/authz";
import { getQuotePricing } from "./lib/quotePricing";
import { commissionPaymentLabel } from "../lib/crm/commission-payment";
import { isLocationOrderType } from "../lib/crm/order-scheduling";
import { resolveSupplierPartnerKind } from "../lib/supplier-activity-types";
import { monthlyFeeState, summarizeCommissions, summarizeMonthlyFees } from "../lib/crm/commission-summary";

const MAX_QUOTES = 3000;
const MAX_ACTIVE_SUPPLIERS = 1000;
const rowValidator = v.object({
  quoteId: v.id("orderSupplierQuotes"), orderId: v.id("orders"), orderRef: v.string(),
  supplierName: v.string(), finalPrice: v.number(), commissionAmount: v.number(),
  commissionPaid: v.boolean(), commissionPaymentLabel: v.string(), hasReceipt: v.boolean(),
  historicalRental: v.boolean(), submittedAt: v.number(),
});

/** One on-demand report for both the dashboard and commission detail page. No writes. */
export const get = query({
  args: { asOf: v.number() },
  returns: v.object({
    totalCommission: v.number(), paidCommission: v.number(), unpaidCommission: v.number(),
    quoteCount: v.number(), historicalRentalCommission: v.number(), perOrderCommission: v.number(),
    monthly: v.object({
      totalMonthlyFee: v.number(), dueMonthlyFee: v.number(), coveredMonthlyFee: v.number(),
      configuredSupplierCount: v.number(), unconfiguredSupplierCount: v.number(), dueSupplierCount: v.number(),
    }),
    monthlySuppliers: v.array(v.object({
      supplierId: v.id("suppliers"), name: v.string(), monthlyFeeMad: v.union(v.number(), v.null()),
      paidUntil: v.union(v.number(), v.null()),
      state: v.union(v.literal("unconfigured"), v.literal("paid"), v.literal("due")),
    })),
    rows: v.array(rowValidator),
  }),
  handler: async (ctx, args) => {
    await requireAdminPermission(ctx, "commissions.view");
    const [quotes, activeSuppliers] = await Promise.all([
      ctx.db.query("orderSupplierQuotes").withIndex("by_status", (q) => q.eq("status", "submitted")).take(MAX_QUOTES + 1),
      ctx.db.query("suppliers").withIndex("by_status", (q) => q.eq("status", "actif")).take(MAX_ACTIVE_SUPPLIERS + 1),
    ]);
    // Fail visibly instead of displaying a silently truncated financial total.
    if (quotes.length > MAX_QUOTES || activeSuppliers.length > MAX_ACTIVE_SUPPLIERS) {
      throw new Error("Le rapport dépasse sa capacité. Contactez l'administrateur pour un rapport paginé.");
    }
    const orderIds = [...new Set(quotes.map((quote) => quote.orderId))];
    const orders = await Promise.all(orderIds.map((id) => ctx.db.get(id)));
    const orderById = new Map(orders.filter((order) => order !== null).map((order) => [order._id, order]));
    const eligible = quotes.filter((quote) => orderById.get(quote.orderId)?.status === "terminee" && getQuotePricing(quote).commissionAmount > 0);
    const supplierById = new Map<Id<"suppliers">, Doc<"suppliers">>(activeSuppliers.map((supplier) => [supplier._id, supplier]));
    const missingSupplierIds = [...new Set(eligible.map((quote) => quote.supplierId))].filter((id) => !supplierById.has(id));
    const missingSuppliers = await Promise.all(missingSupplierIds.map((id) => ctx.db.get(id)));
    for (const supplier of missingSuppliers) if (supplier) supplierById.set(supplier._id, supplier);
    const rows = await Promise.all(eligible.map(async (quote) => {
      const order = orderById.get(quote.orderId)!;
      const pricing = getQuotePricing(quote);
      const latestOffer = await ctx.db.query("clientOffers")
        .withIndex("by_orderId_updatedAt", (q) => q.eq("orderId", quote.orderId))
        .order("desc").first();
      return {
        quoteId: quote._id, orderId: order._id, orderRef: order.ref,
        supplierName: supplierById.get(quote.supplierId)?.name ?? "Fournisseur supprimé",
        finalPrice: latestOffer?.finalPrice ?? pricing.finalPrice,
        // Use the same saved quote amount for the table and its financial totals.
        commissionAmount: pricing.commissionAmount,
        commissionPaid: Boolean(quote.commissionPaidAt),
        commissionPaymentLabel: commissionPaymentLabel(quote.commissionPaymentMethod),
        hasReceipt: Boolean(quote.commissionReceiptStorageId),
        historicalRental: isLocationOrderType(order.type),
        submittedAt: quote.submittedAt ?? quote.createdAt,
      };
    }));
    const now = args.asOf;
    // Same legacy fallback as the existing supplier monthly-fee portal.
    const monthlySuppliers = activeSuppliers.filter((supplier) => (resolveSupplierPartnerKind(supplier) ?? "materiel") === "materiel");
    return {
      ...summarizeCommissions(rows),
      monthly: summarizeMonthlyFees(monthlySuppliers, now),
      monthlySuppliers: monthlySuppliers.map((supplier) => ({
        supplierId: supplier._id, name: supplier.name,
        monthlyFeeMad: supplier.monthlyFeeMad ?? null, paidUntil: supplier.monthlyFeePaidUntil ?? null,
        state: monthlyFeeState(supplier.monthlyFeeMad, supplier.monthlyFeePaidUntil, now),
      })).sort((a, b) => a.name.localeCompare(b.name)),
      rows: rows.sort((a, b) => b.submittedAt - a.submittedAt),
    };
  },
});
