import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getStaffProfile, requireSupplierOnboarding, requireSupplierStaff } from "./lib/authz";
import { isSupplierProfileComplete } from "./lib/supplierProfile";
import { normalizePhone } from "./lib/refs";
import { appendOrderEvent } from "./lib/orderEvents";
import { formatStatusChange, supplierCanSeeClientContact } from "./lib/orderStatus";
import { resolveOrderClientName } from "./lib/orderClient";
import { getQuotePricing } from "./lib/quotePricing";
import { upsertSupplierQuote } from "./lib/submitSupplierQuote";
import { serviceQuoteForSchedule } from "./lib/rescheduleServiceQuote";
import { rentalQuoteForSchedule } from "./lib/rescheduleRentalQuote";
import { canSupplierEditScheduling, normalizeRentalSchedule } from "../lib/crm/supplier-scheduling";
import { ensureDraftClientOffer } from "./lib/clientOffer";
import { notifyStaff } from "./lib/notifications";
import { logAudit } from "./lib/auditLog";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { commissionPaymentMethodValidator } from "./validators";
import { commissionPaymentLabel } from "../lib/crm/commission-payment";
import { billingDate, commissionFrequency, validBillingDate } from "../lib/crm/recurring-commissions";
import {
  isLocationOrderType,
  isServiceOrderType,
  parseDesiredDateRangeToIso,
  normalizeServiceSchedule,
} from "../lib/crm/order-scheduling";
import {
  resolveSupplierPartnerKind,
  isAideSoignantSupplierType,
  type SupplierPartnerKind,
} from "../lib/supplier-activity-types";

const DELIVERABLE_STATUSES = new Set([
  "envoyee_fournisseur",
  "vue_fournisseur",
  "en_contact_client",
  "prix_recu",
  "offre_envoyee",
  "acceptee",
  "planifiee",
  "en_cours",
  "location_active",
]);

async function markOrderDeliveredBySupplier(
  ctx: MutationCtx,
  args: {
    order: Doc<"orders">;
    orderId: Id<"orders">;
    staff: Doc<"staff">;
    supplier: Doc<"suppliers">;
  }
) {
  if (args.order.status === "terminee") {
    return { alreadyDelivered: true as const };
  }

  if (!DELIVERABLE_STATUSES.has(args.order.status)) {
    throw new Error("Cette commande ne peut pas encore être confirmée.");
  }

  const now = Date.now();
  const fromStatus = args.order.status;
  const isService = isServiceOrderType(args.order.type);
  const completionLabel = isService ? "prestation confirmée" : "commande livrée";
  await ctx.db.patch(args.orderId, {
    status: "terminee",
    updatedAt: now,
  });

  await appendOrderEvent(ctx, {
    orderId: args.orderId,
    type: "status_change",
    label: `${args.supplier.name} - ${completionLabel}`,
    fromStatus,
    toStatus: "terminee",
    actorStaffId: args.staff._id,
  });

  await notifyStaff(ctx, "order_delivered", {
    type: "order",
    title: `${args.supplier.name} - ${completionLabel}`,
    description: `${args.order.ref} · ${isService ? "prestation" : "livraison"} confirmée au client`,
    link: `/admin/orders/${args.orderId}`,
    entityId: args.orderId,
  });

  await logAudit(ctx, {
    actorStaffId: args.staff._id,
    actorName: args.staff.name,
    action: "update",
    entityType: "order",
    entityId: args.orderId,
    entityLabel: args.order.ref,
    fromValue: fromStatus,
    toValue: "terminee",
  });

  return { alreadyDelivered: false as const };
}

export const current = query({
  args: {},
  handler: async (ctx) => {
    const staff = await getStaffProfile(ctx);
    if (!staff || staff.role !== "supplier" || !staff.supplierId) {
      return null;
    }

    const supplier = await ctx.db.get(staff.supplierId);
    if (!supplier) {
      return null;
    }

    const photoUrl = supplier.photoStorageId
      ? await ctx.storage.getUrl(supplier.photoStorageId)
      : null;
    const cinMeta = supplier.cinStorageId
      ? await ctx.storage.getMetadata(supplier.cinStorageId)
      : null;
    const diplomaMeta = supplier.diplomaStorageId
      ? await ctx.storage.getMetadata(supplier.diplomaStorageId)
      : null;
    const contractMeta = supplier.contractStorageId
      ? await ctx.storage.getMetadata(supplier.contractStorageId)
      : null;
    const cinUrl = supplier.cinStorageId
      ? await ctx.storage.getUrl(supplier.cinStorageId)
      : null;
    const diplomaUrl = supplier.diplomaStorageId
      ? await ctx.storage.getUrl(supplier.diplomaStorageId)
      : null;
    const contractUrl = supplier.contractStorageId
      ? await ctx.storage.getUrl(supplier.contractStorageId)
      : null;

    return {
      staff,
      supplier,
      photoUrl,
      cinUrl,
      diplomaUrl,
      contractUrl,
      cinContentType: cinMeta?.contentType ?? null,
      diplomaContentType: diplomaMeta?.contentType ?? null,
      contractContentType: contractMeta?.contentType ?? null,
      profileComplete: isSupplierProfileComplete(supplier),
    };
  },
});

export const listOrders = query({
  args: {},
  handler: async (ctx) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    if (!isSupplierProfileComplete(supplier)) {
      return [];
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", staff.supplierId!))
      .collect();

    const uniqueCustomerIds = [...new Set(orders.map((order) => order.customerId))];
    const ordersPerCustomer = new Map<string, number>();
    await Promise.all(
      uniqueCustomerIds.map(async (customerId) => {
        const siblings = await ctx.db
          .query("orders")
          .withIndex("by_customerId", (q) => q.eq("customerId", customerId))
          .collect();
        ordersPerCustomer.set(customerId, siblings.length);
      })
    );

    const enriched = await Promise.all(
      orders.map(async (order) => {
        const customer = await ctx.db.get(order.customerId);
        const quote = await ctx.db
          .query("orderSupplierQuotes")
          .withIndex("by_orderId_supplierId", (q) =>
            q.eq("orderId", order._id).eq("supplierId", staff.supplierId!)
          )
          .unique();

        const clientContactVisible = supplierCanSeeClientContact(order.status);
        const quoteStatus = quote?.status;

        const events = await ctx.db
          .query("orderEvents")
          .withIndex("by_orderId", (q) => q.eq("orderId", order._id))
          .collect();
        const supplierAssignedAt =
          events
            .filter((event) => event.toStatus === "envoyee_fournisseur")
            .sort((a, b) => b.createdAt - a.createdAt)[0]?.createdAt ?? order.updatedAt;

        const customerOrderCount = ordersPerCustomer.get(order.customerId) ?? 1;

        return {
          ...order,
          city: customer?.city ?? "—",
          district: customer?.district ?? "",
          hasQuote: quoteStatus === "submitted",
          clientContactVisible,
          supplierAssignedAt,
          isReturningCustomer: customerOrderCount > 1,
          priorOrdersCount: Math.max(0, customerOrderCount - 1),
          clientName: clientContactVisible
            ? resolveOrderClientName(order, customer)
            : undefined,
          clientPhone: clientContactVisible ? customer?.phone : undefined,
        };
      })
    );

    return enriched.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const listMissedOrders = query({
  args: {},
  handler: async (ctx) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    if (!isSupplierProfileComplete(supplier)) {
      return [];
    }

    const rows = await ctx.db
      .query("supplierMissedOrders")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", staff.supplierId!))
      .collect();

    return rows
      .sort((a, b) => b.missedAt - a.missedAt)
      .map((row) => {
        const reason = row.reason ?? "timeout";
        return {
          _id: row._id,
          orderId: row.orderId,
          ref: row.orderRef,
          type: row.orderType,
          item: row.orderItem,
          city: row.city,
          district: row.district ?? "",
          assignedAt: row.assignedAt,
          missedAt: row.missedAt,
          reason,
          status: reason === "unavailable" ? ("unavailable" as const) : ("missed" as const),
          isMissed: true as const,
          hasQuote: false,
          createdAt: row.missedAt,
        };
      });
  },
});

export const getOrder = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);

    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== staff.supplierId) {
      return null;
    }

    const customer = await ctx.db.get(order.customerId);
    const quote = await ctx.db
      .query("orderSupplierQuotes")
      .withIndex("by_orderId_supplierId", (q) =>
        q.eq("orderId", order._id).eq("supplierId", staff.supplierId!)
      )
      .unique();

    const clientContactVisible = supplierCanSeeClientContact(order.status);

    const siblingOrders = await ctx.db
      .query("orders")
      .withIndex("by_customerId", (q) => q.eq("customerId", order.customerId))
      .collect();
    const priorOrdersCount = Math.max(0, siblingOrders.length - 1);

    return {
      order,
      clientContactVisible,
      isReturningCustomer: priorOrdersCount > 0,
      priorOrdersCount,
      customer: customer
        ? {
            city: customer.city,
            district: customer.district ?? "",
            ...(clientContactVisible
              ? {
                  name: resolveOrderClientName(order, customer),
                  phone: customer.phone,
                }
              : {}),
          }
        : null,
      supplier,
      quote,
      pricing: quote ? getQuotePricing(quote) : null,
    };
  },
});

export const markViewed = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const { staff } = await requireSupplierStaff(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== staff.supplierId) {
      throw new Error("Commande introuvable.");
    }

    if (order.status !== "envoyee_fournisseur") {
      return { alreadyClaimed: true as const };
    }

    const now = Date.now();
    await ctx.db.patch(args.orderId, {
      status: "vue_fournisseur",
      updatedAt: now,
    });

    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "status_change",
      label: formatStatusChange("envoyee_fournisseur", "vue_fournisseur"),
      fromStatus: "envoyee_fournisseur",
      toStatus: "vue_fournisseur",
      actorStaffId: staff._id,
    });

    return { alreadyClaimed: false as const };
  },
});

export const claimOrder = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== supplier._id) {
      throw new Error("Commande introuvable.");
    }

    if (order.status === "vue_fournisseur") {
      return { alreadyClaimed: true as const };
    }

    if (order.status !== "envoyee_fournisseur") {
      throw new Error("Cette commande ne peut plus être réclamée.");
    }

    const now = Date.now();
    await ctx.db.patch(args.orderId, {
      status: "vue_fournisseur",
      updatedAt: now,
    });

    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "status_change",
      label: `${supplier.name} a réclamé la commande`,
      fromStatus: "envoyee_fournisseur",
      toStatus: "vue_fournisseur",
      actorStaffId: staff._id,
    });

    await notifyStaff(ctx, "supplier_response", {
      type: "supplier",
      title: `${supplier.name} a réclamé la commande`,
      description: `${order.ref} · le fournisseur prend en charge la demande`,
      link: `/admin/orders/${args.orderId}`,
      entityId: args.orderId,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "status_change",
      entityType: "order",
      entityId: args.orderId,
      entityLabel: order.ref,
      fromValue: "envoyee_fournisseur",
      toValue: "vue_fournisseur",
    });

    return { alreadyClaimed: false as const };
  },
});

export const markInContactWithClient = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== supplier._id) {
      throw new Error("Commande introuvable.");
    }

    if (order.status === "en_contact_client") {
      return { alreadyInContact: true as const };
    }

    const allowed = new Set([
      "envoyee_fournisseur",
      "vue_fournisseur",
      "prix_recu",
      "offre_envoyee",
    ]);
    if (!allowed.has(order.status)) {
      throw new Error(
        "Cette commande ne peut plus passer en contact avec le client."
      );
    }

    const now = Date.now();
    const fromStatus = order.status;
    await ctx.db.patch(args.orderId, {
      status: "en_contact_client",
      updatedAt: now,
    });

    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "status_change",
      label: `${supplier.name} — en contact avec le client`,
      fromStatus,
      toStatus: "en_contact_client",
      actorStaffId: staff._id,
    });

    await notifyStaff(ctx, "supplier_response", {
      type: "order",
      title: `${supplier.name} — en contact avec le client`,
      description: `${order.ref} · le fournisseur a contacté le client`,
      link: `/admin/orders/${args.orderId}`,
      entityId: args.orderId,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "status_change",
      entityType: "order",
      entityId: args.orderId,
      entityLabel: order.ref,
      fromValue: fromStatus,
      toValue: "en_contact_client",
    });

    return { alreadyInContact: false as const };
  },
});

export const updateOrderScheduling = mutation({
  args: {orderId: v.id("orders"), desiredDate: v.string(), duration: v.string(), slot: v.string()},
  returns: v.object({ok: v.literal(true)}),
  handler: async (ctx, args) => {
    const {staff, supplier} = await requireSupplierStaff(ctx);
    if (!isSupplierProfileComplete(supplier)) throw new Error("Complétez votre profil fournisseur.");
    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== supplier._id) throw new Error("Commande introuvable.");
    const rental = isLocationOrderType(order.type);
    if (!rental && !isServiceOrderType(order.type)) throw new Error("Le planning concerne uniquement une location ou un service à domicile.");
    const quote = await ctx.db.query("orderSupplierQuotes")
      .withIndex("by_orderId_supplierId", q => q.eq("orderId", order._id).eq("supplierId", supplier._id)).unique();
    const now = Date.now();
    if (!canSupplierEditScheduling(order, quote, billingDate(now))) {
      throw new Error("Cette commande est clôturée, annulée ou sa période est terminée. Contactez l’administrateur pour modifier son planning.");
    }
    // Derive duration from the dates; never trust a submitted duration to determine the bill.
    const schedule = rental ? normalizeRentalSchedule(args.desiredDate, args.slot) : normalizeServiceSchedule(args.desiredDate, args.slot);
    if (schedule.desiredDate === order.desiredDate && schedule.slot === order.slot && schedule.duration === order.duration) return {ok: true as const};
    const beforeDates = parseDesiredDateRangeToIso(order.desiredDate), afterDates = parseDesiredDateRangeToIso(schedule.desiredDate);
    const datesChanged = beforeDates.from !== afterDates.from || beforeDates.to !== afterDates.to;
    if (rental && !datesChanged && schedule.slot === order.slot) return {ok: true as const};
    const payment = quote ? await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodDate", q => q.eq("quoteId", quote._id)).first() : null;
    const hasPayment = Boolean(quote?.commissionPaidAt || payment);
    // A rental delivery-time change has no effect on its daily/monthly charges or paid periods.
    if (hasPayment && !rental) throw new Error("Un règlement existe déjà. Contactez l’administrateur pour modifier le planning et ses montants.");
    if (hasPayment && datesChanged) throw new Error("Un règlement existe déjà. Vous pouvez modifier l’horaire de livraison ; contactez l’administrateur pour modifier les dates et les montants.");
    const previousSchedule = JSON.stringify({desiredDate: order.desiredDate, slot: order.slot, duration: order.duration});
    const orderPatch = rental && !datesChanged ? {slot: schedule.slot, updatedAt: now} : {...schedule, updatedAt: now};
    const updatedOrder = {...order, ...orderPatch};
    if (rental && datesChanged) {
      // Noon UTC preserves the selected calendar dates in both Casablanca and Convex runtimes.
      updatedOrder.rentalStartAt = Date.parse(`${afterDates.from}T12:00:00Z`);
      updatedOrder.rentalEndAt = Date.parse(`${afterDates.to}T12:00:00Z`);
      updatedOrder.rentalEndingNotifiedAt = undefined;
    }
    if (quote?.status === "submitted") {
      if (!rental || datesChanged) {
        const updated = rental ? rentalQuoteForSchedule(quote, updatedOrder) : serviceQuoteForSchedule(quote, updatedOrder);
        const fields = {basePrice: updated.basePrice,
          ...(rental ? {rentalBillingQuantity: updated.rentalBillingQuantity} : {quantity: updated.quantity}),
          commissionDailyDays: updated.commissionDailyDays, commissionHourlyHours: updated.commissionHourlyHours,
          commissionMonthlyPeriods: updated.commissionMonthlyPeriods, commissionRecurringStartDate: updated.commissionRecurringStartDate,
          commissionRecurringEndDate: updated.commissionRecurringEndDate, updatedAt: now};
        await ctx.db.patch(quote._id, fields);
        await ensureDraftClientOffer(ctx, {orderId: order._id, quoteId: quote._id, quote: {...updated, updatedAt: now}, order: updatedOrder, actorStaffId: staff._id});
      } else {
        // Legacy and paid rental totals are preserved when only the delivery time changes.
        await ensureDraftClientOffer(ctx, {orderId: order._id, quoteId: quote._id, quote, order: updatedOrder, actorStaffId: staff._id});
      }
    } else if (quote) {
      await ctx.db.patch(quote._id, {quantity: undefined, rentalBillingQuantity: undefined, commissionDailyDays: undefined,
        commissionHourlyHours: undefined, commissionMonthlyPeriods: undefined, updatedAt: now});
    }
    await ctx.db.patch(order._id, {...orderPatch, ...(rental && datesChanged ? {
      rentalStartAt: updatedOrder.rentalStartAt, rentalEndAt: updatedOrder.rentalEndAt, rentalEndingNotifiedAt: undefined,
    } : {})});
    await appendOrderEvent(ctx, {orderId: order._id, type: "note",
      label: `${supplier.name} — planning confirmé avec le client : ${updatedOrder.desiredDate} · ${updatedOrder.slot}`, actorStaffId: staff._id});
    await logAudit(ctx, {actorStaffId: staff._id, actorName: staff.name, action: "update", entityType: "order", entityId: order._id, entityLabel: order.ref,
      fromValue: previousSchedule, toValue: JSON.stringify({desiredDate: updatedOrder.desiredDate, duration: updatedOrder.duration, slot: updatedOrder.slot})});
    return {ok: true as const};
  },
});

export const markInDelivery = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== supplier._id) {
      throw new Error("Commande introuvable.");
    }

    if (order.status === "en_cours") {
      return { alreadyInDelivery: true as const };
    }

    const allowed = new Set([
      "envoyee_fournisseur",
      "vue_fournisseur",
      "en_contact_client",
      "prix_recu",
      "offre_envoyee",
      "acceptee",
      "planifiee",
    ]);
    if (!allowed.has(order.status)) {
      throw new Error(
        "Cette commande ne peut plus passer en cours de livraison."
      );
    }

    const now = Date.now();
    const fromStatus = order.status;
    await ctx.db.patch(args.orderId, {
      status: "en_cours",
      updatedAt: now,
    });

    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "status_change",
      label: `${supplier.name} — en cours de livraison`,
      fromStatus,
      toStatus: "en_cours",
      actorStaffId: staff._id,
    });

    await notifyStaff(ctx, "supplier_response", {
      type: "order",
      title: `${supplier.name} — en cours de livraison`,
      description: `${order.ref} · livraison en cours`,
      link: `/admin/orders/${args.orderId}`,
      entityId: args.orderId,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "status_change",
      entityType: "order",
      entityId: args.orderId,
      entityLabel: order.ref,
      fromValue: fromStatus,
      toValue: "en_cours",
    });

    return { alreadyInDelivery: false as const };
  },
});

export const submitQuote = mutation({
  args: {
    orderId: v.id("orders"),
    basePrice: v.number(),
    rentalUnitPrice: v.optional(v.number()),
    deliveryFee: v.optional(v.number()),
    installFee: v.optional(v.number()),
    otherFee: v.optional(v.number()),
    commissionAmount: v.optional(v.number()),
    commissionFrequency: v.optional(v.union(v.literal("daily"), v.literal("monthly"), v.literal("hourly"), v.literal("flat"))),
    pricingMode: v.optional(
      v.union(v.literal("hour"), v.literal("day"), v.literal("month"), v.literal("flat"))
    ),
    unitPrice: v.optional(v.number()),
    quantity: v.optional(v.number()),
    serviceInclusions: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  returns: v.object({alreadyDelivered: v.boolean()}),
  handler: async (ctx, args) => {
    return await confirmDeliveryHandler(ctx, {
      orderId: args.orderId,
      basePrice: args.basePrice,
      rentalUnitPrice: args.rentalUnitPrice,
      deliveryFee: args.deliveryFee,
      installFee: args.installFee,
      otherFee: args.otherFee,
      commissionAmount: args.commissionAmount,
      commissionFrequency: args.commissionFrequency,
      pricingMode: args.pricingMode,
      unitPrice: args.unitPrice,
      quantity: args.quantity,
      serviceInclusions: args.serviceInclusions,
      notes: args.notes,
    });
  },
});

async function confirmDeliveryHandler(
  ctx: MutationCtx,
  args: {
    orderId: Id<"orders">;
    basePrice?: number;
    rentalUnitPrice?: number;
    deliveryFee?: number;
    installFee?: number;
    otherFee?: number;
    commissionAmount?: number;
    commissionFrequency?: "daily" | "monthly" | "hourly" | "flat";
    pricingMode?: "hour" | "day" | "month" | "flat";
    unitPrice?: number;
    quantity?: number;
    serviceInclusions?: string;
    notes?: string;
  }
) {
  const { staff, supplier } = await requireSupplierStaff(ctx);
  if (!isSupplierProfileComplete(supplier)) {
    throw new Error("Complétez votre profil fournisseur avant de répondre.");
  }

  const order = await ctx.db.get(args.orderId);
  if (!order || order.supplierId !== supplier._id) {
    throw new Error("Commande introuvable.");
  }

  if (order.status === "annulee") {
    throw new Error("Cette commande est annulée.");
  }

  if (isServiceOrderType(order.type)) {
    const desiredDate = order.desiredDate?.trim();
    const slot = order.slot?.trim();
    const range = parseDesiredDateRangeToIso(desiredDate);
    if (!desiredDate || !slot || !validBillingDate(range.from) || !validBillingDate(range.to) || range.to < range.from) {
      throw new Error(
        "Indiquez la période et le créneau confirmés avec le client avant de confirmer la prestation."
      );
    }
  }

  const existingQuote = await ctx.db
    .query("orderSupplierQuotes")
    .withIndex("by_orderId_supplierId", (q) =>
      q.eq("orderId", args.orderId).eq("supplierId", supplier._id)
    )
    .unique();

  const hasPriceInput = args.basePrice !== undefined && args.basePrice > 0;
  if (order.status === "terminee") {
    if (!existingQuote || existingQuote.status !== "submitted") throw new Error("Cette commande est déjà clôturée sans devis fournisseur confirmé.");
    const unchanged = !hasPriceInput || args.basePrice === existingQuote.basePrice &&
      (args.deliveryFee ?? 0) === existingQuote.deliveryFee && (args.installFee ?? 0) === existingQuote.installFee &&
      (args.otherFee ?? 0) === existingQuote.otherFee && args.commissionAmount === existingQuote.commissionAmount &&
      (args.commissionFrequency === undefined || args.commissionFrequency === existingQuote.commissionFrequency) &&
      (args.rentalUnitPrice === undefined || args.rentalUnitPrice === existingQuote.rentalUnitPrice) &&
      (args.pricingMode === undefined || args.pricingMode === existingQuote.pricingMode) &&
      (args.unitPrice === undefined || args.unitPrice === existingQuote.unitPrice) &&
      (args.quantity === undefined || args.quantity === existingQuote.quantity);
    if (!unchanged) throw new Error("Cette commande est déjà confirmée. Contactez l’administrateur pour corriger son devis.");
    return {alreadyDelivered: true};
  }
  const isLocation = isLocationOrderType(order.type);

  if (hasPriceInput) {
    const basePrice = args.basePrice!;
    const commissionAmount = args.commissionAmount ?? 0;
    if (!commissionAmount || commissionAmount <= 0) {
      throw new Error(
        isLocation
          ? "Indiquez l'honoraire S2MBO et choisissez journalier ou mensuel."
          : "La commission S2MBO est obligatoire. Indiquez le montant en MAD."
      );
    }

    // Keep the rental rate and its daily/monthly basis on this order, never on the supplier profile.
    await upsertSupplierQuote(ctx, {
      orderId: args.orderId,
      supplierId: supplier._id,
      basePrice,
      rentalUnitPrice: args.rentalUnitPrice,
      deliveryFee: args.deliveryFee ?? 0,
      installFee: args.installFee ?? 0,
      otherFee: args.otherFee ?? 0,
      commissionPct: 0,
      commissionAmount,
      commissionFrequency: args.commissionFrequency,
      pricingMode: args.pricingMode,
      unitPrice: args.unitPrice,
      quantity: args.quantity,
      serviceInclusions: args.serviceInclusions?.trim() || undefined,
      notes: args.notes?.trim() || undefined,
      actorStaffId: staff._id,
      submittedBySupplier: true,
    });
  } else if (!existingQuote || existingQuote.status !== "submitted") {
    throw new Error(
      isLocation
        ? "Indiquez le prix et l'honoraire S2MBO avant de confirmer la livraison."
        : "Indiquez le prix et la commission dans le formulaire avant de confirmer la livraison."
    );
  }

  return await markOrderDeliveredBySupplier(ctx, {
    order,
    orderId: args.orderId,
    staff,
    supplier,
  });
}

export const confirmDelivery = mutation({
  args: {
    orderId: v.id("orders"),
    basePrice: v.optional(v.number()),
    rentalUnitPrice: v.optional(v.number()),
    deliveryFee: v.optional(v.number()),
    installFee: v.optional(v.number()),
    otherFee: v.optional(v.number()),
    commissionAmount: v.optional(v.number()),
    commissionFrequency: v.optional(v.union(v.literal("daily"), v.literal("monthly"), v.literal("hourly"), v.literal("flat"))),
    notes: v.optional(v.string()),
  },
  returns: v.object({alreadyDelivered: v.boolean()}),
  handler: async (ctx, args) => confirmDeliveryHandler(ctx, args),
});

export const markUnavailable = mutation({
  args: {
    orderId: v.id("orders"),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== supplier._id) {
      throw new Error("Commande introuvable.");
    }

    if (
      ![
        "envoyee_fournisseur",
        "vue_fournisseur",
        "en_contact_client",
        "en_cours",
        "prix_recu",
        "offre_envoyee",
        "acceptee",
        "planifiee",
      ].includes(order.status)
    ) {
      throw new Error("Cette commande ne peut plus être déclinée.");
    }

    const existing = await ctx.db
      .query("orderSupplierQuotes")
      .withIndex("by_orderId_supplierId", (q) =>
        q.eq("orderId", args.orderId).eq("supplierId", supplier._id)
      )
      .unique();

    if (existing?.status === "submitted") {
      throw new Error("Impossible après avoir soumis un prix.");
    }

    const now = Date.now();
    const declineNote = args.notes?.trim() || "Non disponible";

    if (existing) {
      await ctx.db.patch(existing._id, {
        status: "rejected",
        notes: declineNote,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("orderSupplierQuotes", {
        orderId: args.orderId,
        supplierId: supplier._id,
        basePrice: 0,
        deliveryFee: 0,
        installFee: 0,
        otherFee: 0,
        commissionPct: 0,
        notes: declineNote,
        status: "rejected",
        createdAt: now,
        updatedAt: now,
      });
    }

    const previousStatus = order.status;
    const customer = await ctx.db.get(order.customerId);
    const events = await ctx.db
      .query("orderEvents")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .collect();
    const assignedAt =
      events
        .filter((event) => event.toStatus === "envoyee_fournisseur")
        .sort((a, b) => b.createdAt - a.createdAt)[0]?.createdAt ??
      order.updatedAt;

    const existingHistory = await ctx.db
      .query("supplierMissedOrders")
      .withIndex("by_orderId_supplierId", (q) =>
        q.eq("orderId", args.orderId).eq("supplierId", supplier._id)
      )
      .unique();

    if (!existingHistory) {
      await ctx.db.insert("supplierMissedOrders", {
        supplierId: supplier._id,
        orderId: args.orderId,
        orderRef: order.ref,
        orderType: order.type,
        orderItem: order.item,
        city: customer?.city ?? "—",
        district: customer?.district,
        assignedAt,
        missedAt: now,
        createdAt: now,
        reason: "unavailable",
      });
    } else if (existingHistory.reason !== "unavailable") {
      await ctx.db.patch(existingHistory._id, {
        reason: "unavailable",
        missedAt: now,
      });
    }

    await ctx.db.patch(args.orderId, {
      supplierId: undefined,
      status: "non_disponible",
      updatedAt: now,
    });

    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "quote",
      label: `${supplier.name} — non disponible`,
      actorStaffId: staff._id,
    });

    if (previousStatus !== "non_disponible") {
      await appendOrderEvent(ctx, {
        orderId: args.orderId,
        type: "status_change",
        label: "Statut : non disponible (fournisseur)",
        fromStatus: previousStatus,
        toStatus: "non_disponible",
        actorStaffId: staff._id,
      });
    }

    await notifyStaff(ctx, "supplier_response", {
      type: "supplier",
      title: `${supplier.name} — non disponible`,
      description: `${order.ref} · commande placée en Non disponible`,
      link: `/admin/orders/${args.orderId}`,
      entityId: args.orderId,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "update",
      entityType: "supplier_quote",
      entityId: args.orderId,
      entityLabel: order.ref,
      toValue: "unavailable",
    });
  },
});

export const markAsDelivered = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => confirmDeliveryHandler(ctx, { orderId: args.orderId }),
});

export const cancelByClient = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.supplierId !== supplier._id) {
      throw new Error("Commande introuvable.");
    }

    if (order.status === "annulee") {
      return { alreadyCancelled: true as const };
    }

    const now = Date.now();
    const fromStatus = order.status;
    await ctx.db.patch(args.orderId, {
      status: "annulee",
      updatedAt: now,
    });

    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "status_change",
      label:
        fromStatus === "terminee"
          ? `${supplier.name} — livraison annulée par le client (après livraison)`
          : `${supplier.name} — commande annulée par le client`,
      fromStatus,
      toStatus: "annulee",
      actorStaffId: staff._id,
    });

    await notifyStaff(ctx, "supplier_response", {
      type: "order",
      title: `${supplier.name} — commande annulée par le client`,
      description:
        fromStatus === "terminee"
          ? `${order.ref} · annulée après livraison (retirée des honoraires)`
          : `${order.ref} · annulation signalée par le fournisseur`,
      link: `/admin/orders/${args.orderId}`,
      entityId: args.orderId,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "status_change",
      entityType: "order",
      entityId: args.orderId,
      entityLabel: order.ref,
      fromValue: fromStatus,
      toValue: "annulee",
    });

    return { alreadyCancelled: false as const };
  },
});

export const dashboardStats = query({
  args: {
    range: v.optional(
      v.union(v.literal("7d"), v.literal("30d"), v.literal("90d"), v.literal("all"))
    ),
  },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    if (!isSupplierProfileComplete(supplier)) {
      return {
        total: 0,
        newRequests: 0,
        pendingResponse: 0,
        pendingOffers: 0,
        awaitingDelivery: 0,
        activeOrders: 0,
        confirmed: 0,
        completed: 0,
        delivered: 0,
        missedOrders: 0,
        monthlyRevenue: 0,
      };
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", staff.supplierId!))
      .collect();

    const range = args.range ?? "30d";
    const now = Date.now();
    const since =
      range === "7d"
        ? now - 7 * 24 * 60 * 60 * 1000
        : range === "30d"
          ? now - 30 * 24 * 60 * 60 * 1000
          : range === "90d"
            ? now - 90 * 24 * 60 * 60 * 1000
            : null;

    let monthlyRevenue = 0;

    const missedOrders = await ctx.db
      .query("supplierMissedOrders")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", staff.supplierId!))
      .collect();
    const missedInRange =
      since === null
        ? missedOrders.length
        : missedOrders.filter((row) => row.missedAt >= since).length;

    for (const order of orders) {
      if (order.status !== "terminee") {
        continue;
      }
      if (since !== null && order.updatedAt < since) {
        continue;
      }
      const quote = await ctx.db
        .query("orderSupplierQuotes")
        .withIndex("by_orderId_supplierId", (q) =>
          q.eq("orderId", order._id).eq("supplierId", staff.supplierId!)
        )
        .unique();
      if (quote?.status === "submitted") {
        monthlyRevenue += getQuotePricing(quote).supplierTotal;
      }
    }

    return {
      total: orders.length,
      newRequests: orders.filter((o) => o.status === "envoyee_fournisseur").length,
      pendingResponse: orders.filter((o) =>
        ["envoyee_fournisseur", "vue_fournisseur"].includes(o.status)
      ).length,
      pendingOffers: orders.filter((o) =>
        ["prix_recu", "offre_envoyee"].includes(o.status)
      ).length,
      /** Accepted / in progress — waiting for supplier delivery. */
      awaitingDelivery: orders.filter((o) =>
        ["acceptee", "planifiee", "en_cours", "location_active"].includes(o.status)
      ).length,
      activeOrders: orders.filter((o) =>
        ["acceptee", "planifiee", "en_cours", "location_active"].includes(o.status)
      ).length,
      confirmed: orders.filter((o) =>
        ["acceptee", "planifiee", "location_active"].includes(o.status)
      ).length,
      completed: orders.filter((o) => o.status === "terminee").length,
      /** Delivered in the selected period. */
      delivered: orders.filter((o) => {
        if (o.status !== "terminee") return false;
        if (since === null) return true;
        return o.updatedAt >= since;
      }).length,
      missedOrders: missedInRange,
      monthlyRevenue,
    };
  },
});

export const completeProfile = mutation({
  args: {
    name: v.string(),
    types: v.array(v.string()),
    city: v.string(),
    zones: v.array(v.string()),
    phone: v.string(),
    whatsapp: v.string(),
    items: v.array(v.string()),
    services: v.array(v.string()),
    cinNumber: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierOnboarding(ctx);

    const name = args.name.trim();
    const types = args.types.map((item) => item.trim()).filter(Boolean);
    const city = args.city.trim();
    const phone = normalizePhone(args.phone);
    const whatsapp = normalizePhone(args.whatsapp.trim());
    const zones = args.zones.filter(Boolean);
    const items = args.items.filter(Boolean);
    const services = args.services.filter(Boolean);
    const cinNumber = (args.cinNumber ?? "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "");

    if (!name || !city || !phone) {
      throw new Error("Nom, ville et téléphone sont obligatoires.");
    }
    if (types.length === 0) {
      throw new Error("Sélectionnez au moins un type d'activité.");
    }
    if (!whatsapp) {
      throw new Error("WhatsApp est obligatoire.");
    }

    const isAideSoignant = types.some(isAideSoignantSupplierType);
    if (isAideSoignant) {
      if (!cinNumber || cinNumber.length < 5) {
        throw new Error(
          "Pour les aide-soignants, le numéro de CIN est obligatoire."
        );
      }
      if (!supplier.cinStorageId) {
        throw new Error(
          "Pour les aide-soignants, la photo/scan de la CIN est obligatoire avant de créer l'espace."
        );
      }
    }
    if (name.length < 3 || name.includes("@")) {
      throw new Error("Indiquez un nom complet valide (pas un email).");
    }

    const now = Date.now();
    const partnerKind: SupplierPartnerKind =
      resolveSupplierPartnerKind({
        type: types.join(", "),
        types,
        partnerKind: supplier.partnerKind,
      }) ??
      supplier.partnerKind ??
      "materiel";

    await ctx.db.patch(supplier._id, {
      name,
      type: types.join(", "),
      types,
      partnerKind,
      city,
      zones,
      phone,
      whatsapp,
      items,
      services,
      ...(cinNumber ? { cinNumber } : {}),
      status: "actif",
      profileComplete: true,
      updatedAt: now,
    });

    await ctx.db.patch(staff._id, {
      name,
      updatedAt: now,
    });

    return supplier._id;
  },
});

export const updateProfile = mutation({
  args: {
    name: v.string(),
    types: v.array(v.string()),
    city: v.string(),
    zones: v.array(v.string()),
    phone: v.string(),
    whatsapp: v.string(),
    items: v.array(v.string()),
    services: v.array(v.string()),
    cinNumber: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierOnboarding(ctx);

    const name = args.name.trim();
    const types = args.types.map((item) => item.trim()).filter(Boolean);
    const city = args.city.trim();
    const phone = normalizePhone(args.phone);
    const whatsapp = normalizePhone(args.whatsapp.trim());
    const zones = args.zones.filter(Boolean);
    const items = args.items.filter(Boolean);
    const services = args.services.filter(Boolean);
    const cinNumber = (args.cinNumber ?? "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "");

    if (!name || !city || !phone || !whatsapp) {
      throw new Error("Nom, ville, téléphone et WhatsApp sont obligatoires.");
    }
    if (types.length === 0) {
      throw new Error("Sélectionnez au moins un type d'activité.");
    }
    if (name.length < 3 || name.includes("@")) {
      throw new Error("Indiquez un nom complet valide (pas un email).");
    }
    const isAideSoignant = types.some(isAideSoignantSupplierType);
    if (isAideSoignant) {
      const resolvedCin = cinNumber || supplier.cinNumber?.trim() || "";
      if (!resolvedCin || resolvedCin.length < 5) {
        throw new Error(
          "Pour les aide-soignants, le numéro de CIN est obligatoire."
        );
      }
      if (!supplier.cinStorageId) {
        throw new Error(
          "Pour les aide-soignants, la CIN est obligatoire. Ajoutez-la dans Documents professionnels."
        );
      }
    }

    const now = Date.now();
    const partnerKind: SupplierPartnerKind =
      resolveSupplierPartnerKind({
        type: types.join(", "),
        types,
        partnerKind: supplier.partnerKind,
      }) ??
      supplier.partnerKind ??
      "materiel";

    await ctx.db.patch(supplier._id, {
      name,
      type: types.join(", "),
      types,
      partnerKind,
      city,
      zones,
      phone,
      whatsapp,
      items,
      services,
      ...(args.cinNumber !== undefined
        ? { cinNumber: cinNumber || undefined }
        : {}),
      profileComplete: true,
      updatedAt: now,
    });

    await ctx.db.patch(staff._id, {
      name,
      updatedAt: now,
    });

    return supplier._id;
  },
});

export const dismissPwaInstallPrompt = mutation({
  args: {},
  handler: async (ctx) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);

    // If the supplier profile is not active anymore, ignore gracefully.
    if (!supplier || supplier.status !== "actif") {
      return { dismissed: true as const };
    }

    const now = Date.now();
    await ctx.db.patch(supplier._id, {
      pwaInstallPromptDismissed: true,
      pwaInstallPromptDismissedAt: now,
      updatedAt: now,
    });

    return { dismissed: true as const };
  },
});

export const listCommissions = query({
  args: {},
  handler: async (ctx) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    if (!isSupplierProfileComplete(supplier)) {
      return [];
    }

    const quotes = await ctx.db
      .query("orderSupplierQuotes")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", staff.supplierId!))
      .collect();

    const rows = await Promise.all(
      quotes
        .filter((quote) => quote.status === "submitted")
        .map(async (quote) => {
          const order = await ctx.db.get(quote.orderId);
          if (!order || order.status !== "terminee") {
            return null;
          }
          // Monthly rentals have recurring settlements; daily rentals use the full agreed period total.
          if (isLocationOrderType(order.type) && commissionFrequency(order.type, quote) === "monthly") {
            return null;
          }
          const pricing = getQuotePricing(quote);
          if (pricing.commissionAmount <= 0) {
            return null;
          }
          return {
            quoteId: quote._id,
            orderId: quote.orderId,
            orderRef: order.ref,
            commissionAmount: pricing.commissionAmount,
            finalPrice: pricing.finalPrice,
            commissionPaid: Boolean(quote.commissionPaidAt),
            commissionPaidAt: quote.commissionPaidAt,
            commissionPaymentMethod: quote.commissionPaymentMethod ?? null,
            commissionPaymentLabel: commissionPaymentLabel(quote.commissionPaymentMethod),
            hasReceipt: Boolean(quote.commissionReceiptStorageId),
            deliveredAt: order.updatedAt,
          };
        })
    );

    return rows
      .filter((row) => row !== null)
      .sort((a, b) => b.deliveredAt - a.deliveredAt);
  },
});

/** Count of unpaid S2MBO fees (per-order commissions + overdue monthly abonnement). */
export const unpaidCommissionCount = query({
  args: {},
  handler: async (ctx) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);
    if (!isSupplierProfileComplete(supplier)) {
      return 0;
    }

    const partnerKind = resolveSupplierPartnerKind(supplier) ?? "materiel";
    if (partnerKind === "materiel") {
      const amount = supplier.monthlyFeeMad ?? 0;
      if (amount > 0) {
        const paidUntil = supplier.monthlyFeePaidUntil ?? 0;
        if (paidUntil < Date.now()) {
          return 1;
        }
      }
      return 0;
    }

    const quotes = await ctx.db
      .query("orderSupplierQuotes")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", staff.supplierId!))
      .collect();

    let count = 0;
    for (const quote of quotes) {
      if (quote.status !== "submitted" || quote.commissionPaidAt) {
        continue;
      }
      const order = await ctx.db.get(quote.orderId);
      if (!order || order.status !== "terminee") {
        continue;
      }
      if (isLocationOrderType(order.type) && commissionFrequency(order.type, quote) === "monthly") {
        continue;
      }
      const pricing = getQuotePricing(quote);
      if (pricing.commissionAmount <= 0) {
        continue;
      }
      count += 1;
    }
    return count;
  },
});

/** Monthly S2MBO fee status for location matériel fournisseurs. */
export const monthlyFeeStatus = query({
  args: {},
  handler: async (ctx) => {
    const { supplier } = await requireSupplierStaff(ctx);
    const partnerKind = resolveSupplierPartnerKind(supplier) ?? "materiel";
    if (partnerKind !== "materiel") {
      return null;
    }

    const amount = supplier.monthlyFeeMad ?? 0;
    const paidUntil = supplier.monthlyFeePaidUntil ?? null;
    const now = Date.now();
    const isPaid = paidUntil != null && paidUntil >= now;

    const payments = await ctx.db
      .query("supplierMonthlyFeePayments")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", supplier._id))
      .collect();

    return {
      amount,
      paidUntil,
      isPaid,
      isConfigured: amount > 0,
      recentPayments: payments
        .sort((a, b) => b.paidAt - a.paidAt)
        .slice(0, 12)
        .map((payment) => ({
          id: payment._id,
          amount: payment.amount,
          periodStart: payment.periodStart,
          periodEnd: payment.periodEnd,
          paidAt: payment.paidAt,
          paymentMethod: payment.paymentMethod,
          paymentLabel: commissionPaymentLabel(payment.paymentMethod),
        })),
    };
  },
});

export const generateProfilePhotoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireSupplierStaff(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const updateProfilePhoto = mutation({
  args: {
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const { supplier } = await requireSupplierStaff(ctx);
    const meta = await ctx.storage.getMetadata(args.storageId);
    if (!meta) {
      throw new Error("Fichier introuvable.");
    }
    if (!meta.contentType?.startsWith("image/")) {
      throw new Error("Le fichier doit être une image.");
    }
    if (meta.size > 5 * 1024 * 1024) {
      throw new Error("L'image ne doit pas dépasser 5 Mo.");
    }

    const previous = supplier.photoStorageId;
    await ctx.db.patch(supplier._id, {
      photoStorageId: args.storageId,
      updatedAt: Date.now(),
    });

    if (previous && previous !== args.storageId) {
      try {
        await ctx.storage.delete(previous);
      } catch {
        // Ignore cleanup failures for replaced photos.
      }
    }

    return await ctx.storage.getUrl(args.storageId);
  },
});

export const removeProfilePhoto = mutation({
  args: {},
  handler: async (ctx) => {
    const { supplier } = await requireSupplierStaff(ctx);
    const previous = supplier.photoStorageId;
    await ctx.db.patch(supplier._id, {
      photoStorageId: undefined,
      updatedAt: Date.now(),
    });
    if (previous) {
      try {
        await ctx.storage.delete(previous);
      } catch {
        // Ignore cleanup failures.
      }
    }
  },
});

const PRESTATAIRE_DOC_MAX_BYTES = 8 * 1024 * 1024;

function isAllowedPrestataireDocument(contentType: string | null | undefined) {
  if (!contentType) return false;
  return contentType.startsWith("image/") || contentType === "application/pdf";
}

async function assertPrestataireDocument(
  ctx: MutationCtx,
  storageId: Id<"_storage">
) {
  const meta = await ctx.storage.getMetadata(storageId);
  if (!meta) {
    throw new Error("Fichier introuvable.");
  }
  if (!isAllowedPrestataireDocument(meta.contentType)) {
    throw new Error("Le fichier doit être une image (JPG, PNG, WebP) ou un PDF.");
  }
  if (meta.size > PRESTATAIRE_DOC_MAX_BYTES) {
    throw new Error("Le fichier ne doit pas dépasser 8 Mo.");
  }
}

function assertSoinsPrestataire(supplier: Doc<"suppliers">) {
  const kind =
    resolveSupplierPartnerKind(supplier) ?? supplier.partnerKind ?? null;
  if (kind !== "soins") {
    throw new Error(
      "Les documents CIN et diplôme sont réservés aux prestataires de soins."
    );
  }
}

export const generatePrestataireDocumentUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const { supplier } = await requireSupplierOnboarding(ctx);
    assertSoinsPrestataire(supplier);
    return await ctx.storage.generateUploadUrl();
  },
});

function prestataireDocumentField(
  kind: "cin" | "diploma" | "contract"
): "cinStorageId" | "diplomaStorageId" | "contractStorageId" {
  if (kind === "cin") return "cinStorageId";
  if (kind === "diploma") return "diplomaStorageId";
  return "contractStorageId";
}

export const updatePrestataireDocument = mutation({
  args: {
    kind: v.union(v.literal("cin"), v.literal("diploma"), v.literal("contract")),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const { supplier } = await requireSupplierOnboarding(ctx);
    assertSoinsPrestataire(supplier);
    await assertPrestataireDocument(ctx, args.storageId);

    const field = prestataireDocumentField(args.kind);
    const previous = supplier[field];
    await ctx.db.patch(supplier._id, {
      [field]: args.storageId,
      updatedAt: Date.now(),
    });

    if (previous && previous !== args.storageId) {
      try {
        await ctx.storage.delete(previous);
      } catch {
        // Ignore cleanup failures.
      }
    }

    return await ctx.storage.getUrl(args.storageId);
  },
});

export const removePrestataireDocument = mutation({
  args: {
    kind: v.union(v.literal("cin"), v.literal("diploma"), v.literal("contract")),
  },
  handler: async (ctx, args) => {
    const { supplier } = await requireSupplierOnboarding(ctx);
    assertSoinsPrestataire(supplier);
    if (args.kind === "cin") {
      if (
        [supplier.type, ...(supplier.types ?? [])]
          .flatMap((value) => value.split(","))
          .some(isAideSoignantSupplierType)
      ) {
        throw new Error(
          "La CIN est obligatoire pour les aide-soignants et ne peut pas être supprimée."
        );
      }
    }
    const field = prestataireDocumentField(args.kind);
    const previous = supplier[field];
    await ctx.db.patch(supplier._id, {
      [field]: undefined,
      updatedAt: Date.now(),
    });
    if (previous) {
      try {
        await ctx.storage.delete(previous);
      } catch {
        // Ignore cleanup failures.
      }
    }
  },
});

export const generateCommissionReceiptUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireSupplierStaff(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const getCommissionReceiptUrl = query({
  args: { quoteId: v.id("orderSupplierQuotes") },
  handler: async (ctx, args) => {
    const quote = await ctx.db.get(args.quoteId);
    if (!quote?.commissionReceiptStorageId) {
      return null;
    }

    const staff = await getStaffProfile(ctx);
    if (!staff || staff.status !== "actif") {
      return null;
    }

    const isAdmin = ["super_admin", "admin", "assistant"].includes(staff.role);
    const isOwner =
      staff.role === "supplier" &&
      staff.supplierId === quote.supplierId;

    if (!isAdmin && !isOwner) {
      return null;
    }

    return await ctx.storage.getUrl(quote.commissionReceiptStorageId);
  },
});

export const markCommissionSettled = mutation({
  args: {
    quoteIds: v.array(v.id("orderSupplierQuotes")),
    paymentMethod: commissionPaymentMethodValidator,
    receiptStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const { staff, supplier } = await requireSupplierStaff(ctx);

    if (args.quoteIds.length === 0) {
      throw new Error("Sélectionnez au moins une commission.");
    }

    const uniqueIds = [...new Set(args.quoteIds)];
    const requiresReceipt =
      args.paymentMethod === "versement_bancaire" ||
      args.paymentMethod === "virement_bancaire";

    if (requiresReceipt && !args.receiptStorageId) {
      throw new Error("Une photo du reçu est obligatoire pour ce mode de règlement.");
    }

    const now = Date.now();
    let settled = 0;
    let alreadySettled = 0;
    const refs: string[] = [];

    for (const quoteId of uniqueIds) {
      const quote = await ctx.db.get(quoteId);
      if (!quote || quote.supplierId !== supplier._id) {
        throw new Error("Commission introuvable.");
      }
      if (quote.status !== "submitted") {
        throw new Error("Cette commission n'est pas confirmée.");
      }

      const order = await ctx.db.get(quote.orderId);
      if (!order || order.status !== "terminee") {
        throw new Error("La commande doit être livrée avant de régler la commission.");
      }

      refs.push(order.ref);

      if (quote.commissionPaidAt) {
        alreadySettled += 1;
        continue;
      }

      await ctx.db.patch(quoteId, {
        commissionPaidAt: now,
        commissionPaymentMethod: args.paymentMethod,
        commissionReceiptStorageId: requiresReceipt
          ? args.receiptStorageId
          : undefined,
        updatedAt: now,
      });

      settled += 1;
    }

    if (settled > 0) {
      await logAudit(ctx, {
        actorStaffId: staff._id,
        actorName: staff.name,
        action: "update",
        entityType: "commission",
        entityId: uniqueIds[0]!,
        entityLabel:
          uniqueIds.length === 1
            ? refs[0]!
            : `${uniqueIds.length} commandes (${refs.join(", ")})`,
        toValue: `paid:${args.paymentMethod}${uniqueIds.length > 1 ? ":bulk" : ""}`,
      });
    }

    return { settled, alreadySettled };
  },
});
