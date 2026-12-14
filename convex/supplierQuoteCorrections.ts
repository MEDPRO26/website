import {v} from "convex/values";
import {query, mutation, type QueryCtx, type MutationCtx} from "./_generated/server";
import type {Id} from "./_generated/dataModel";
import {requireSupplierStaff} from "./lib/authz";
import {isSupplierProfileComplete} from "./lib/supplierProfile";
import {quoteCorrectionModel, correctedQuoteFields} from "./lib/quoteCorrection";
import {ensureDraftClientOffer} from "./lib/clientOffer";
import {appendOrderEvent} from "./lib/orderEvents";
import {logAudit} from "./lib/auditLog";

async function ownedQuote(ctx: QueryCtx | MutationCtx, quoteId: Id<"orderSupplierQuotes">) {
  const {staff, supplier} = await requireSupplierStaff(ctx);
  const quote = await ctx.db.get(quoteId);
  if (!quote || quote.supplierId !== supplier._id || quote.status !== "submitted") return null;
  const order = await ctx.db.get(quote.orderId);
  if (!order || order.supplierId !== supplier._id) return null;
  const payment = await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodDate", q => q.eq("quoteId", quote._id)).first();
  const allowed = ["envoyee_fournisseur", "vue_fournisseur", "en_contact_client", "prix_recu", "offre_envoyee", "acceptee", "planifiee", "en_cours", "location_active", "terminee"].includes(order.status);
  const blockedReason = !isSupplierProfileComplete(supplier) ? "Complétez votre profil fournisseur."
    : !allowed ? "Cette commande est annulée ou indisponible. Contactez S2MBO pour une correction."
      : quote.commissionPaidAt || payment ? "Un règlement est déjà enregistré pour cette commande. Contactez S2MBO pour corriger les montants."
        : quote.commissionAmount === undefined && quote.commissionPct !== 0 ? "Ce devis ancien est calculé en pourcentage. Contactez S2MBO pour corriger ses montants." : null;
  return {staff, supplier, quote, order, blockedReason};
}

const correctionValidator = v.object({
  quoteId: v.id("orderSupplierQuotes"), orderRef: v.string(), price: v.number(), priceQuantity: v.number(), priceLabel: v.string(),
  feeRate: v.number(), feeQuantity: v.number(), feeLabel: v.string(), deliveryFee: v.number(), installFee: v.number(), otherFee: v.number(),
  feesEditable: v.boolean(), revision: v.string(), canEdit: v.boolean(), blockedReason: v.union(v.string(), v.null()),
});

export const get = query({
  args: {quoteId: v.id("orderSupplierQuotes")}, returns: v.union(correctionValidator, v.null()),
  handler: async (ctx, args) => {
    const target = await ownedQuote(ctx, args.quoteId);
    if (!target) return null;
    const {quote, order, blockedReason} = target;
    const model = quoteCorrectionModel(quote, order);
    return {quoteId: quote._id, orderRef: order.ref, price: model.price, priceQuantity: model.priceQuantity, priceLabel: model.priceLabel,
      feeRate: model.feeRate, feeQuantity: model.feeQuantity, feeLabel: model.feeLabel, feesEditable: model.feesEditable,
      deliveryFee: quote.deliveryFee, installFee: quote.installFee, otherFee: quote.otherFee,
      revision: model.revision, canEdit: !blockedReason, blockedReason};
  },
});

export const correct = mutation({
  args: {quoteId: v.id("orderSupplierQuotes"), expectedRevision: v.string(), price: v.number(), feeRate: v.number(),
    deliveryFee: v.number(), installFee: v.number(), otherFee: v.number(), reason: v.string()},
  returns: v.object({ok: v.literal(true)}),
  handler: async (ctx, args) => {
    const target = await ownedQuote(ctx, args.quoteId);
    if (!target) throw new Error("Devis introuvable ou non affecté à votre compte.");
    if (target.blockedReason) throw new Error(target.blockedReason);
    const {staff, supplier, quote, order} = target;
    const reason = args.reason.trim();
    if (!reason || reason.length > 500) throw new Error("Indiquez le motif de la correction (500 caractères maximum).");
    if (quoteCorrectionModel(quote, order).revision !== args.expectedRevision) throw new Error("Le devis a été modifié. Fermez puis rouvrez la correction pour reprendre les derniers montants.");
    const fields = correctedQuoteFields(quote, order, {price: args.price, feeRate: args.feeRate, deliveryFee: args.deliveryFee, installFee: args.installFee, otherFee: args.otherFee});
    if (Object.entries(fields).every(([key, value]) => quote[key as keyof typeof quote] === value)) return {ok: true as const};
    const now = Date.now();
    // Preserve confirmation dates, billing periods, quantities, delivery status and all payment records.
    await ctx.db.patch(quote._id, {...fields, updatedAt: now});
    await ensureDraftClientOffer(ctx, {orderId: order._id, quoteId: quote._id, quote: {...quote, ...fields, updatedAt: now}, order, actorStaffId: staff._id});
    await appendOrderEvent(ctx, {orderId: order._id, type: "note", label: `${supplier.name} — correction des montants : ${reason}`, actorStaffId: staff._id});
    const before = Object.fromEntries(Object.keys(fields).map(key => [key, quote[key as keyof typeof quote]]));
    await logAudit(ctx, {actorStaffId: staff._id, actorName: staff.name, action: "update", entityType: "supplier_quote", entityId: quote._id, entityLabel: order.ref,
      fromValue: JSON.stringify(before), toValue: JSON.stringify({...fields, reason})});
    return {ok: true as const};
  },
});
