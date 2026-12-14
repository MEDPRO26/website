import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { logAudit } from "./auditLog";
import { appendOrderEvent } from "./orderEvents";
import { formatStatusChange } from "./orderStatus";
import { supplierTotal } from "./pricing";
import { billingDate } from "../../lib/crm/recurring-commissions";
import { notifyStaff } from "./notifications";
import { ensureDraftClientOffer } from "./clientOffer";
import { isLocationOrderType, isServiceOrderType, parseDurationDays, resolveOrderDuration } from "../../lib/crm/order-scheduling";
import { declaredCommissionTotal, rentalBillingQuantityForOrder, rentalBillingPeriod, rentalRateTotal, formatRentalCommissionRate, type RentalCommissionFrequency } from "../../lib/crm/rental-commission";

type SubmitQuoteInput = {
  orderId: Id<"orders">;
  supplierId: Id<"suppliers">;
  basePrice: number;
  rentalUnitPrice?: number;
  deliveryFee: number;
  installFee: number;
  otherFee: number;
  commissionPct: number;
  commissionAmount?: number;
  commissionFrequency?: RentalCommissionFrequency;
  pricingMode?: "hour" | "day" | "month" | "flat";
  unitPrice?: number;
  quantity?: number;
  serviceInclusions?: string;
  notes?: string;
  actorStaffId?: Id<"staff">;
  submittedBySupplier?: boolean;
};

export async function upsertSupplierQuote(ctx: MutationCtx, args: SubmitQuoteInput) {
  const order = await ctx.db.get(args.orderId);
  if (!order) {
    throw new Error("Commande introuvable.");
  }
  if (order.supplierId !== args.supplierId) {
    throw new Error("Cette commande n'est pas affectée à ce fournisseur.");
  }

  if (args.basePrice < 0) {
    throw new Error("Le prix doit être positif.");
  }

  if (args.submittedBySupplier) {
    if (args.commissionAmount === undefined || args.commissionAmount <= 0) {
      throw new Error(
        "La commission S2MBO est obligatoire. Indiquez le montant en MAD."
      );
    }
  }

  if (
    args.commissionAmount !== undefined &&
    args.commissionAmount < 0
  ) {
    throw new Error("La commission doit être positive.");
  }

  const now = Date.now();
  const existing = await ctx.db
    .query("orderSupplierQuotes")
    .withIndex("by_orderId_supplierId", (q) =>
      q.eq("orderId", args.orderId).eq("supplierId", args.supplierId)
    )
    .unique();

  if (args.commissionAmount !== undefined && !Number.isFinite(args.commissionAmount)) {
    throw new Error("Indiquez un honoraire valide.");
  }
  const isRental = isLocationOrderType(order.type);
  const isService = isServiceOrderType(order.type);
  const isPeriodic = isRental || isService;
  if (args.commissionFrequency && !isPeriodic) throw new Error("Le choix journalier / mensuel est réservé aux locations ou aux prestations.");
  const duration = resolveOrderDuration(order.duration, order.desiredDate);
  // Forfait is always one-off; other legacy clients that omit the frequency retain their monthly meaning.
  const commissionFrequency = isPeriodic
    ? isService && args.pricingMode === "flat" ? "flat" : args.commissionFrequency ?? existing?.commissionFrequency ?? (existing ? "monthly" : order.rentalCommissionFrequency ?? "monthly")
    : undefined;
  if (commissionFrequency === "flat" && !isService) throw new Error("Le forfait unique est réservé aux prestations.");
  if (commissionFrequency === "hourly" && !isService) throw new Error("Le tarif horaire est réservé aux prestations.");
  const commissionDailyDays = commissionFrequency === "daily" ? parseDurationDays(duration, order.desiredDate) ?? undefined : undefined;
  if (args.rentalUnitPrice !== undefined && !isRental) throw new Error("Le tarif de location est réservé aux locations.");
  const rentalUnitPrice = args.rentalUnitPrice ?? existing?.rentalUnitPrice;
  if (rentalUnitPrice !== undefined && (!Number.isFinite(rentalUnitPrice) || rentalUnitPrice <= 0)) throw new Error("Indiquez un tarif de location valide.");
  if (existing?.rentalUnitPrice !== undefined && args.rentalUnitPrice === undefined && args.basePrice !== existing.basePrice) {
    throw new Error("Actualisez le formulaire et indiquez le tarif unitaire de location.");
  }
  const billingStart = billingDate(order.rentalStartAt ?? order.createdAt ?? now);
  const rentalBillingQuantity = rentalUnitPrice !== undefined
    ? rentalBillingQuantityForOrder(commissionFrequency!, duration, order.desiredDate, billingStart)
    : undefined;
  const commissionMonthlyPeriods = commissionFrequency === "monthly" && (rentalUnitPrice !== undefined || isService)
    ? rentalBillingQuantityForOrder("monthly", duration, order.desiredDate, billingStart) : undefined;
  const billingPeriod = commissionMonthlyPeriods !== undefined
    ? rentalBillingPeriod(duration, order.desiredDate, billingStart) : null;
  let serviceQuantity = args.quantity;
  let resolvedBasePrice = rentalUnitPrice !== undefined
    ? rentalRateTotal(rentalUnitPrice, rentalBillingQuantity ?? 0)
    : args.basePrice;
  if (isService) {
    if (args.deliveryFee || args.installFee || args.otherFee) throw new Error("Intégrez les frais de la prestation dans son tarif et ses inclusions.");
    if (!args.pricingMode || !Number.isFinite(args.unitPrice) || args.unitPrice! <= 0) throw new Error("Indiquez le type de tarif et le tarif unitaire de la prestation.");
    if (!args.serviceInclusions?.trim()) throw new Error("Décrivez ce que comprend la prestation.");
    if (commissionFrequency === "flat" && args.pricingMode !== "flat") throw new Error("Un honoraire forfaitaire nécessite un tarif forfaitaire.");
    if (commissionFrequency === "hourly" && args.pricingMode !== "hour") throw new Error("La facturation horaire nécessite un tarif à l’heure.");
    if (args.pricingMode === "month" && commissionFrequency !== "monthly") throw new Error("Un tarif au mois nécessite une facturation mensuelle.");
    if (args.pricingMode === "day" || args.pricingMode === "month") {
      serviceQuantity = rentalBillingQuantityForOrder(args.pricingMode === "day" ? "daily" : "monthly", duration, order.desiredDate, billingStart);
      if (args.quantity !== undefined && args.quantity !== serviceQuantity) throw new Error("La quantité doit correspondre à la période confirmée de la prestation.");
    } else if (args.pricingMode === "flat") serviceQuantity = 1;
    if (!Number.isFinite(serviceQuantity) || serviceQuantity! <= 0) throw new Error("Indiquez une quantité de prestation valide.");
    resolvedBasePrice = rentalRateTotal(args.unitPrice!, serviceQuantity!);
  }
  for (const amount of [resolvedBasePrice, args.deliveryFee, args.installFee, args.otherFee]) {
    if (!Number.isFinite(amount) || amount < 0) throw new Error("Les montants doivent être positifs et valides.");
  }
  const commissionHourlyHours = commissionFrequency === "hourly" ? serviceQuantity : undefined;
  const agreed = {commissionAmount: args.commissionAmount, commissionFrequency, commissionDailyDays, commissionHourlyHours};
  if (commissionFrequency === "daily" || commissionFrequency === "hourly") declaredCommissionTotal(agreed);
  if (existing && (existing.commissionAmount !== args.commissionAmount ||
      existing.commissionPct !== (args.commissionAmount !== undefined ? 0 : args.commissionPct) ||
      (existing.commissionFrequency ?? (isPeriodic ? "monthly" : undefined)) !== commissionFrequency ||
      existing.commissionDailyDays !== commissionDailyDays || existing.commissionHourlyHours !== commissionHourlyHours ||
      existing.basePrice !== resolvedBasePrice || existing.rentalUnitPrice !== rentalUnitPrice ||
      isService && (existing.pricingMode !== args.pricingMode || existing.unitPrice !== args.unitPrice || existing.quantity !== serviceQuantity) ||
      existing.deliveryFee !== args.deliveryFee || existing.installFee !== args.installFee || existing.otherFee !== args.otherFee ||
      billingPeriod !== null && (existing.commissionRecurringStartDate !== billingPeriod.startDate || existing.commissionRecurringEndDate !== billingPeriod.endDate))) {
    const payment = await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodDate", q => q.eq("quoteId", existing._id)).first();
    if (existing.commissionPaidAt || payment) throw new Error("Un règlement existe déjà. Conservez l’honoraire enregistré et contactez l’administrateur pour une correction.");
  }

  const quoteFields = {
    basePrice: resolvedBasePrice,
    rentalUnitPrice,
    rentalBillingQuantity,
    commissionRecurringStartDate: billingPeriod?.startDate, commissionRecurringEndDate: billingPeriod?.endDate,
    deliveryFee: args.deliveryFee,
    installFee: args.installFee,
    otherFee: args.otherFee,
    commissionPct: args.commissionAmount !== undefined ? 0 : args.commissionPct,
    commissionAmount: args.commissionAmount,
    commissionFrequency,
    commissionDailyDays,
    commissionHourlyHours,
    commissionMonthlyPeriods,
    pricingMode: args.pricingMode,
    unitPrice: args.unitPrice,
    quantity: serviceQuantity,
    serviceInclusions: args.serviceInclusions,
    notes: args.notes,
    status: "submitted" as const,
    submittedAt: now,
    updatedAt: now,
  };

  let quoteId;
  if (existing) {
    await ctx.db.patch(existing._id, quoteFields);
    quoteId = existing._id;
  } else {
    quoteId = await ctx.db.insert("orderSupplierQuotes", {
      orderId: args.orderId,
      supplierId: args.supplierId,
      ...quoteFields,
      createdByStaffId: args.actorStaffId,
      createdAt: now,
    });
  }

  const quote = (await ctx.db.get(quoteId))!;

  await ensureDraftClientOffer(ctx, {
    orderId: args.orderId,
    quoteId,
    quote,
    order,
    actorStaffId: args.actorStaffId,
  });

  const total = supplierTotal({
    basePrice: resolvedBasePrice,
    deliveryFee: args.deliveryFee,
    installFee: args.installFee,
    otherFee: args.otherFee,
  });

  if (
    order.status !== "prix_recu" &&
    order.status !== "offre_envoyee" &&
    order.status !== "acceptee"
  ) {
    await ctx.db.patch(args.orderId, {
      status: "prix_recu",
      updatedAt: now,
    });
    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "status_change",
      label: formatStatusChange(order.status, "prix_recu"),
      fromStatus: order.status,
      toStatus: "prix_recu",
      actorStaffId: args.actorStaffId,
    });
  }

  const rentalLabel = rentalUnitPrice !== undefined && commissionFrequency
    ? ` · location ${formatRentalCommissionRate(rentalUnitPrice, commissionFrequency)} × ${rentalBillingQuantity} ${commissionFrequency === "daily" ? "jours" : "mois"}` : "";
  const commissionLabel =
    args.commissionAmount !== undefined
      ? ` · commission S2MBO ${commissionFrequency ? formatRentalCommissionRate(args.commissionAmount, commissionFrequency) : `${args.commissionAmount.toLocaleString("fr-FR")} MAD`}${commissionFrequency === "hourly" ? ` × ${commissionHourlyHours} heures = ${declaredCommissionTotal(agreed)} MAD` : commissionFrequency === "daily" ? ` × ${commissionDailyDays} jours = ${declaredCommissionTotal(agreed)} MAD` : ""}`
      : "";

  await appendOrderEvent(ctx, {
    orderId: args.orderId,
    type: "quote",
    label: args.submittedBySupplier
      ? `Prix confirmé par le fournisseur · ${total.toLocaleString("fr-FR")} MAD${rentalLabel}${commissionLabel}`
      : `Prix fournisseur enregistré · ${total.toLocaleString("fr-FR")} MAD${rentalLabel}${commissionLabel}`,
    actorStaffId: args.actorStaffId,
  });

  if (args.submittedBySupplier) {
    const orderRow = await ctx.db.get(args.orderId);
    const supplier = await ctx.db.get(args.supplierId);
    await notifyStaff(ctx, "supplier_response", {
      type: "supplier",
      title: `${supplier?.name ?? "Fournisseur"} a soumis un prix`,
      description: `${orderRow?.ref ?? "Commande"} · ${total.toLocaleString("fr-FR")} MAD`,
      link: `/admin/orders/${args.orderId}`,
      entityId: args.orderId,
    });
  }

  if (args.actorStaffId) {
    const actor = await ctx.db.get(args.actorStaffId);
    const orderRow = await ctx.db.get(args.orderId);
    if (actor) {
      await logAudit(ctx, {
        actorStaffId: args.actorStaffId,
        actorName: actor.name,
        action: "update",
        entityType: "supplier_quote",
        entityId: quoteId,
        entityLabel: orderRow?.ref ?? "Devis",
        toValue: "submitted",
      });
    }
  }

  return quoteId;
}
