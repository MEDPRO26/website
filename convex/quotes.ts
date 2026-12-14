import { mutation, query, action, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { requireAdminPermission, requireAdminStaff } from "./lib/authz";
import { appendOrderEvent } from "./lib/orderEvents";
import { formatStatusChange } from "./lib/orderStatus";
import { notifyStaff } from "./lib/notifications";
import { logAudit } from "./lib/auditLog";
import { buildDefaultOfferMessage } from "./lib/pricing";
import { getQuotePricing } from "./lib/quotePricing";
import { findOrCreateOutboundConversation } from "./lib/whatsappOutboundConversation";
import { normalizePhone } from "./lib/refs";
import { send360Message } from "./lib/messenger360";
import { closeConversationForOrder } from "./lib/whatsappConversationRouting";
import { resolveOrderClientFirstName, resolveOrderClientName } from "./lib/orderClient";
import { isLocationOrderType, isServiceOrderType, estimatePrestationTotalHours, parseDurationDays, resolveOrderDuration } from "../lib/crm/order-scheduling";
import { defaultRentalCommissionFrequency, declaredCommissionTotal, rentalBillingQuantityForOrder, rentalBillingPeriod, rentalRateTotal } from "../lib/crm/rental-commission";
import { ensureDraftClientOffer } from "./lib/clientOffer";
import { billingDate } from "../lib/crm/recurring-commissions";

async function deliverOfferViaWhatsApp(
  ctx: MutationCtx,
  order: Doc<"orders">,
  message: string
) {
  const customer = await ctx.db.get(order.customerId);
  if (!customer) {
    throw new Error("Client introuvable pour cette commande.");
  }

  const clientName = resolveOrderClientName(order, customer);
  const phone = normalizePhone(customer.phone);
  const { conversationId } = await findOrCreateOutboundConversation(ctx, {
    phone,
    name: clientName,
    customerId: customer._id,
    customerCity: customer.city,
    orderSource: order.source,
    orderId: order._id,
    orderRef: order.ref,
    source: "Offre commande",
    status: "en_cours",
    staffMessage: message,
  });

  return conversationId;
}

async function recordSendClientOffer(
  ctx: MutationCtx,
  args: { orderId: Id<"orders">; message?: string }
) {
  const staff = await requireAdminPermission(ctx, "quotes.send_to_client");
  const order = await ctx.db.get(args.orderId);
  if (!order) {
    throw new Error("Commande introuvable.");
  }

  const offers = await ctx.db
    .query("clientOffers")
    .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
    .collect();

  const sortedOffers = [...offers].sort((a, b) => b.updatedAt - a.updatedAt);
  let offer =
    sortedOffers.find((item) => item.status === "draft") ??
    sortedOffers.find((item) => item.status === "sent") ??
    null;

  if (!offer) {
    const quote = order.supplierId
      ? await ctx.db
          .query("orderSupplierQuotes")
          .withIndex("by_orderId_supplierId", (q) =>
            q.eq("orderId", args.orderId).eq("supplierId", order.supplierId!)
          )
          .unique()
      : null;

    if (!quote) {
      throw new Error("Aucune offre à envoyer. Enregistrez le prix fournisseur.");
    }

    const customer = await ctx.db.get(order.customerId);
    const pricing = getQuotePricing(quote);
    const now = Date.now();

    const message =
      args.message?.trim() ??
      buildDefaultOfferMessage({
        clientFirstName: resolveOrderClientFirstName(order, customer),
        requestType: order.type,
        item: order.item,
        duration: order.duration,
        finalPrice: pricing.finalPrice,
        desiredDate: order.desiredDate,
        slot: order.slot,
      });

    const offerId = await ctx.db.insert("clientOffers", {
      orderId: args.orderId,
      quoteId: quote._id,
      supplierTotal: pricing.supplierTotal,
      commissionPct: pricing.commissionPct,
      commissionAmount: pricing.commissionForPeriod,
      finalPrice: pricing.finalPrice,
      message,
      status: "sent",
      createdByStaffId: staff._id,
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    });
    offer = (await ctx.db.get(offerId))!;
  } else if (offer.status === "draft") {
    const now = Date.now();
    await ctx.db.patch(offer._id, {
      message: args.message?.trim() ?? offer.message,
      status: "sent",
      sentAt: now,
      updatedAt: now,
    });
    offer = (await ctx.db.get(offer._id))!;
  } else if (args.message?.trim() && args.message.trim() !== offer.message) {
    const now = Date.now();
    await ctx.db.patch(offer._id, {
      message: args.message.trim(),
      updatedAt: now,
    });
    offer = (await ctx.db.get(offer._id))!;
  }

  const now = Date.now();
  if (order.status !== "offre_envoyee" && order.status !== "acceptee") {
    await ctx.db.patch(args.orderId, {
      status: "offre_envoyee",
      updatedAt: now,
    });
    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "status_change",
      label: formatStatusChange(order.status, "offre_envoyee"),
      fromStatus: order.status,
      toStatus: "offre_envoyee",
      actorStaffId: staff._id,
    });
  }

  await appendOrderEvent(ctx, {
    orderId: args.orderId,
    type: "offer",
    label: `Offre client envoyée · ${offer.finalPrice.toLocaleString("fr-FR")} MAD`,
    actorStaffId: staff._id,
  });

  await logAudit(ctx, {
    actorStaffId: staff._id,
    actorName: staff.name,
    action: "update",
    entityType: "client_offer",
    entityId: offer._id,
    entityLabel: order.ref,
    toValue: "sent",
  });

  return { offer, order };
}

export const getForOrder = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    await requireAdminStaff(ctx);

    const order = await ctx.db.get(args.orderId);
    if (!order) {
      return null;
    }

    const quotes = await ctx.db
      .query("orderSupplierQuotes")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .collect();

    const offers = await ctx.db
      .query("clientOffers")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .collect();

    const activeQuote =
      (order.supplierId
        ? quotes.find((quote) => quote.supplierId === order.supplierId)
        : null) ??
      quotes
        .filter((quote) => quote.status === "submitted")
        .sort((a, b) => b.updatedAt - a.updatedAt)[0] ??
      null;

    const declinedQuote =
      quotes
        .filter((quote) => quote.status === "rejected")
        .sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;

    const activeOffer =
      offers.sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;

    let supplier = order.supplierId ? await ctx.db.get(order.supplierId) : null;
    if (activeQuote && !supplier) {
      supplier = await ctx.db.get(activeQuote.supplierId);
    }
    const declinedSupplier = declinedQuote
      ? await ctx.db.get(declinedQuote.supplierId)
      : null;

    const missedRows = await ctx.db
      .query("supplierMissedOrders")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .collect();
    const unavailableSupplierIds = [
      ...new Set(
        missedRows
          .filter((row) => row.reason === "unavailable")
          .map((row) => row.supplierId)
      ),
    ];
    const unavailableSuppliers = (
      await Promise.all(
        unavailableSupplierIds.map(async (id) => {
          const row = await ctx.db.get(id);
          return row
            ? {
                _id: row._id,
                name: row.name,
              }
            : null;
        })
      )
    ).filter((row): row is { _id: typeof unavailableSupplierIds[number]; name: string } =>
      Boolean(row)
    );

    const pricing = activeQuote ? getQuotePricing(activeQuote) : null;
    const customer = await ctx.db.get(order.customerId);
    const suggestedMessage =
      activeQuote?.status === "submitted" && pricing && customer
        ? buildDefaultOfferMessage({
            clientFirstName: resolveOrderClientFirstName(order, customer),
            requestType: order.type,
            item: order.item,
            duration: order.duration,
            finalPrice: pricing.finalPrice,
            desiredDate: order.desiredDate,
            slot: order.slot,
          })
        : null;

    return {
      activeQuote,
      isRental: isLocationOrderType(order.type),
      isService: isServiceOrderType(order.type),
      serviceEstimatedHours: estimatePrestationTotalHours(order.duration, order.desiredDate, order.slot),
      rentalCommissionFrequency: defaultRentalCommissionFrequency(resolveOrderDuration(order.duration, order.desiredDate), activeQuote, order.rentalCommissionFrequency),
      rentalCommissionDays: parseDurationDays(order.duration, order.desiredDate),
      rentalMonthlyQuantity: rentalBillingQuantityForOrder("monthly", order.duration, order.desiredDate, billingDate(order.rentalStartAt ?? order.createdAt)),
      activeOffer,
      supplier,
      declinedQuote,
      declinedSupplier,
      unavailableSuppliers,
      suggestedMessage,
      pricing: pricing
        ? {
            ...pricing,
            usesDeclaredCommission: pricing.usesDeclaredCommission,
          }
        : null,
    };
  },
});

export const prepareClientOffer = mutation({
  args: {
    orderId: v.id("orders"),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "quotes.validate_final_price");
    const order = await ctx.db.get(args.orderId);
    if (!order) {
      throw new Error("Commande introuvable.");
    }

    const customer = await ctx.db.get(order.customerId);
    const quote = order.supplierId
      ? await ctx.db
          .query("orderSupplierQuotes")
          .withIndex("by_orderId_supplierId", (q) =>
            q.eq("orderId", args.orderId).eq("supplierId", order.supplierId!)
          )
          .unique()
      : null;

    if (!quote || quote.status !== "submitted") {
      throw new Error("Enregistrez d'abord le prix fournisseur.");
    }

    const pricing = getQuotePricing(quote);
    const clientFirstName = resolveOrderClientFirstName(order, customer);

    const message =
      args.message?.trim() ??
      buildDefaultOfferMessage({
        clientFirstName,
        requestType: order.type,
        item: order.item,
        duration: order.duration,
        finalPrice: pricing.finalPrice,
        desiredDate: order.desiredDate,
        slot: order.slot,
      });

    const now = Date.now();
    const existingOffer = await ctx.db
      .query("clientOffers")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .collect();

    const draft = existingOffer.find((offer) => offer.status === "draft");

    if (draft) {
      await ctx.db.patch(draft._id, {
        quoteId: quote._id,
        supplierTotal: pricing.supplierTotal,
        commissionPct: pricing.commissionPct,
        commissionAmount: pricing.commissionForPeriod,
        finalPrice: pricing.finalPrice,
        message,
        updatedAt: now,
      });
      return draft._id;
    }

    const offerId = await ctx.db.insert("clientOffers", {
      orderId: args.orderId,
      quoteId: quote._id,
      supplierTotal: pricing.supplierTotal,
      commissionPct: pricing.commissionPct,
      commissionAmount: pricing.commissionForPeriod,
      finalPrice: pricing.finalPrice,
      message,
      status: "draft",
      createdByStaffId: staff._id,
      createdAt: now,
      updatedAt: now,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "create",
      entityType: "client_offer",
      entityId: offerId,
      entityLabel: order.ref,
      toValue: "draft",
    });

    return offerId;
  },
});

export const sendClientOffer = mutation({
  args: {
    orderId: v.id("orders"),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { offer } = await recordSendClientOffer(ctx, args);
    return offer._id;
  },
});

export const sendClientOfferForWhatsApp = mutation({
  args: {
    orderId: v.id("orders"),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const settings = await ctx.db
      .query("platformSettings")
      .withIndex("by_key", (q) => q.eq("key", "global"))
      .unique();
    if (settings?.whatsappProvider !== "360messenger") {
      throw new Error(
        "360Messenger n'est pas connecté. Activez-le dans Paramètres."
      );
    }

    const { offer, order } = await recordSendClientOffer(ctx, args);
    const conversationId = await deliverOfferViaWhatsApp(ctx, order, offer.message);
    return {
      offerId: offer._id,
      conversationId,
      message: offer.message,
    };
  },
});

export const sendClientOfferWithWhatsApp = action({
  args: {
    orderId: v.id("orders"),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result: {
      offerId: Id<"clientOffers">;
      conversationId: Id<"conversations">;
      message: string;
    } = await ctx.runMutation(api.quotes.sendClientOfferForWhatsApp, {
      orderId: args.orderId,
      message: args.message,
    });

    const context = await ctx.runQuery(internal.whatsappMessenger.getReplyContext, {
      conversationId: result.conversationId,
      text: result.message,
    });

    if (!context || context.provider !== "360messenger") {
      throw new Error(
        "Impossible d'envoyer via 360Messenger : ligne WhatsApp non connectée."
      );
    }

    await send360Message(context.apiKey, context.phone, context.text);

    return result.offerId;
  },
});

export const acceptClientOffer = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "orders.validate_quote");
    const order = await ctx.db.get(args.orderId);
    if (!order) {
      throw new Error("Commande introuvable.");
    }

    const offers = await ctx.db
      .query("clientOffers")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .collect();

    const offer = offers.sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!offer || offer.status !== "sent") {
      throw new Error("Marquez d'abord l'offre comme envoyée.");
    }

    const now = Date.now();
    await ctx.db.patch(offer._id, {
      status: "accepted",
      updatedAt: now,
    });

    if (order.status !== "acceptee") {
      await ctx.db.patch(args.orderId, {
        status: "acceptee",
        updatedAt: now,
      });
      await appendOrderEvent(ctx, {
        orderId: args.orderId,
        type: "status_change",
        label: formatStatusChange(order.status, "acceptee"),
        fromStatus: order.status,
        toStatus: "acceptee",
        actorStaffId: staff._id,
      });
    }

    await appendOrderEvent(ctx, {
      orderId: args.orderId,
      type: "system",
      label: "Client a accepté l'offre",
      actorStaffId: staff._id,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "status_change",
      entityType: "order",
      entityId: args.orderId,
      entityLabel: order.ref,
      fromValue: order.status,
      toValue: "acceptee",
    });

    await notifyStaff(ctx, "client_accepted", {
      type: "order",
      title: "Client a accepté l'offre",
      description: order.ref,
      link: `/admin/orders/${args.orderId}`,
      entityId: args.orderId,
    });

    await closeConversationForOrder(ctx, args.orderId);

    return offer._id;
  },
});

/** Confirm daily/monthly billing and the corresponding price before changing an unpaid quote. */
export const setRentalCommissionFrequency = mutation({
  args: {orderId: v.id("orders"), frequency: v.union(v.literal("daily"), v.literal("monthly"), v.literal("hourly"), v.literal("flat")), rentalUnitPrice: v.optional(v.number()), unitPrice: v.optional(v.number())},
  returns: v.null(),
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "quotes.modify_commission");
    const order = await ctx.db.get(args.orderId);
    const isRental = order && isLocationOrderType(order.type);
    const isService = order && isServiceOrderType(order.type);
    if (!order || !isRental && !isService) throw new Error("Commande de location ou prestation introuvable.");
    if (order.status === "annulee") throw new Error("Cette commande est annulée.");
    if (args.frequency === "flat" && !isService) throw new Error("Le forfait unique est réservé aux prestations.");
    if (args.frequency === "hourly" && !isService) throw new Error("Le tarif horaire est réservé aux prestations.");
    const days = parseDurationDays(order.duration, order.desiredDate);
    if (args.frequency === "daily" && (!days || !Number.isSafeInteger(days))) throw new Error("Indiquez une durée valide avant de choisir l’honoraire journalier.");
    const quote = order.supplierId ? await ctx.db.query("orderSupplierQuotes")
      .withIndex("by_orderId_supplierId", q => q.eq("orderId", order._id).eq("supplierId", order.supplierId!)).unique() : null;
    const now = Date.now();
    if (quote) {
      const frequency = quote.commissionFrequency ?? "monthly";
      const dailyDays = args.frequency === "daily" ? days! : undefined;
      const unitPrice = isService ? args.unitPrice ?? quote.unitPrice : args.rentalUnitPrice ?? quote.rentalUnitPrice;
      const billingStart = billingDate(order.rentalStartAt ?? order.createdAt ?? now);
      const hourlyHours = args.frequency === "hourly" ? quote.pricingMode === "hour" ? quote.quantity : (estimatePrestationTotalHours(order.duration, order.desiredDate, order.slot) ?? undefined) : undefined;
      if (args.frequency === "hourly" && (!hourlyHours || !Number.isFinite(hourlyHours) || hourlyHours <= 0)) throw new Error("Indiquez un nombre d’heures confirmé valide avant de choisir la facturation horaire.");
      const periods = args.frequency === "flat" ? 1 : args.frequency === "hourly" ? hourlyHours! : rentalBillingQuantityForOrder(args.frequency, order.duration, order.desiredDate, billingStart);
      const mode: Doc<"orderSupplierQuotes">["pricingMode"] = isService ? args.frequency === "flat" ? "flat" : args.frequency === "hourly" ? "hour" : quote.pricingMode === "hour" ? quote.pricingMode : args.frequency === "daily" ? "day" : "month" : undefined;
      const quantity = args.frequency === "flat" ? 1 : args.frequency === "hourly" ? hourlyHours! : mode === "hour" ? quote.quantity ?? 0 : mode === "flat" ? 1 : periods;
      const monthlyPeriods = args.frequency === "monthly" ? rentalBillingQuantityForOrder("monthly", order.duration, order.desiredDate, billingStart) : undefined;
      const billingPeriod = args.frequency === "monthly" ? rentalBillingPeriod(order.duration, order.desiredDate, billingStart) : null;
      const price = unitPrice !== undefined ? rentalRateTotal(unitPrice, quantity) : quote.basePrice;
      if (frequency !== args.frequency || quote.commissionDailyDays !== dailyDays || quote.commissionHourlyHours !== hourlyHours || (isService ? quote.unitPrice : quote.rentalUnitPrice) !== unitPrice || quote.basePrice !== price ||
          unitPrice !== undefined && (isService ? quote.quantity : quote.rentalBillingQuantity) !== quantity) {
        const payment = await ctx.db.query("orderCommissionPayments").withIndex("by_quoteId_periodDate", q => q.eq("quoteId", quote._id)).first();
        if (quote.commissionPaidAt || payment) throw new Error("Un règlement existe déjà. L’honoraire ne peut plus être changé depuis ce formulaire.");
        if ((args.frequency === "daily" || args.frequency === "hourly") && quote.commissionAmount === undefined) throw new Error("Le partenaire doit déclarer son honoraire avant de choisir le tarif journalier.");
        if (unitPrice === undefined || !Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error("Indiquez le tarif fournisseur ou prestataire avant de confirmer la facturation.");
        const fields = {
          basePrice: price, commissionFrequency: args.frequency, commissionDailyDays: dailyDays, commissionHourlyHours: hourlyHours, commissionMonthlyPeriods: monthlyPeriods,
          ...(isService ? {unitPrice, quantity, pricingMode: mode} : {rentalUnitPrice: unitPrice, rentalBillingQuantity: quantity}),
          commissionRecurringStartDate: billingPeriod?.startDate, commissionRecurringEndDate: billingPeriod?.endDate,
          updatedAt: now,
        };
        const changed = {...quote, ...fields};
        const amount = declaredCommissionTotal(changed);
        if (!Number.isFinite(amount) || amount < 0) throw new Error("Honoraire invalide.");
        await ctx.db.patch(quote._id, fields);
        await ensureDraftClientOffer(ctx, {orderId: order._id, quoteId: quote._id, quote: changed, order, actorStaffId: staff._id});
      }
    }
    await ctx.db.patch(order._id, {rentalCommissionFrequency: args.frequency, updatedAt: now});
    await logAudit(ctx, {actorStaffId: staff._id, actorName: staff.name, action: "update", entityType: "order_billing_frequency", entityId: order._id, entityLabel: order.ref,
      fromValue: quote?.commissionFrequency ?? order.rentalCommissionFrequency ?? "monthly", toValue: JSON.stringify({frequency: args.frequency, days: args.frequency === "daily" ? days : null, unitPrice: args.unitPrice ?? args.rentalUnitPrice ?? null})});
    return null;
  },
});
