import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";
import {
  apportDemandeStatusValidator,
  clientOfferStatusValidator,
  cmsPageStatusValidator,
  cmsPageTypeValidator,
  complaintPriorityValidator,
  complaintStatusValidator,
  conversationStatusValidator,
  auditActionValidator,
  whatsappChannelStatusValidator,
  whatsappProviderValidator,
  customerStatusValidator,
  notificationTypeValidator,
  orderEventTypeValidator,
  orderStatusValidator,
  presenceKindValidator,
  roleValidator,
  visitorDeviceValidator,
  whatsappPlacementValidator,
  staffStatusValidator,
  supplierInvitationStatusValidator,
  supplierQuoteStatusValidator,
  supplierStatusValidator,
  commissionPaymentMethodValidator,
} from "./validators";

/**
 * SOS Santé CRM — core data model (Phase 1)
 *
 * customers ──< orders >── orderEvents
 * staff (CRM profile linked to Convex Auth user)
 */
export default defineSchema({
  ...authTables,

  staff: defineTable({
    userId: v.id("users"),
    name: v.string(),
    email: v.string(),
    role: roleValidator,
    status: staffStatusValidator,
    supplierId: v.optional(v.id("suppliers")),
    apporteurId: v.optional(v.id("apporteurs")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_email", ["email"])
    .index("by_role", ["role"])
    .index("by_supplierId", ["supplierId"])
    .index("by_apporteurId", ["apporteurId"]),

  customers: defineTable({
    name: v.string(),
    phone: v.string(),
    whatsapp: v.optional(v.string()),
    email: v.optional(v.string()),
    city: v.string(),
    district: v.optional(v.string()),
    address: v.optional(v.string()),
    status: customerStatusValidator,
    accentColor: v.optional(v.string()),
    source: v.string(),
    ordersCount: v.number(),
    lastOrderAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_phone", ["phone"])
    .index("by_email", ["email"])
    .index("by_city", ["city"]),

  orders: defineTable({
    ref: v.string(),
    customerId: v.id("customers"),
    clientName: v.optional(v.string()),
    status: orderStatusValidator,
    type: v.string(),
    item: v.string(),
    duration: v.optional(v.string()),
    desiredDate: v.optional(v.string()),
    slot: v.optional(v.string()),
    source: v.string(),
    pagePath: v.optional(v.string()),
    message: v.optional(v.string()),
    notes: v.optional(v.string()),
    assignedStaffId: v.optional(v.id("staff")),
    supplierId: v.optional(v.id("suppliers")),
    rentalCommissionFrequency: v.optional(v.union(v.literal("daily"), v.literal("monthly"), v.literal("hourly"), v.literal("flat"))),
    rentalStartAt: v.optional(v.number()),
    rentalEndAt: v.optional(v.number()),
    rentalEndingNotifiedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_ref", ["ref"])
    .index("by_status", ["status"])
    .index("by_customerId", ["customerId"])
    .index("by_createdAt", ["createdAt"])
    .index("by_assignedStaffId", ["assignedStaffId"])
    .index("by_supplierId", ["supplierId"]),

  suppliers: defineTable({
    name: v.string(),
    type: v.string(),
    types: v.optional(v.array(v.string())),
    /**
     * Admin CRM segment: matériel partners vs soins à domicile prestataires.
     * Optional for legacy rows — inferred from type/types when missing.
     */
    partnerKind: v.optional(
      v.union(v.literal("materiel"), v.literal("soins"))
    ),
    city: v.string(),
    zones: v.array(v.string()),
    phone: v.string(),
    whatsapp: v.optional(v.string()),
    email: v.optional(v.string()),
    status: supplierStatusValidator,
    verified: v.boolean(),
    commissionPct: v.number(),
    items: v.array(v.string()),
    services: v.array(v.string()),
    notes: v.optional(v.string()),
    responseAvg: v.optional(v.string()),
    profileComplete: v.optional(v.boolean()),
    /** Profile photo in Convex file storage (square-cropped on upload). */
    photoStorageId: v.optional(v.id("_storage")),
    /** Prestataire: Moroccan CIN (Carte nationale d'identité) image. */
    cinStorageId: v.optional(v.id("_storage")),
    /** Prestataire: CIN number typed at onboarding (e.g. AB123456). */
    cinNumber: v.optional(v.string()),
    /**
     * Prestataire: diplôme or certificat professionnel
     * (infirmier, kiné, aide-soignant, autorisation d'exercer…).
     */
    diplomaStorageId: v.optional(v.id("_storage")),
    /**
     * Prestataire: signed engagement de collaboration indépendante
     * (scanned PDF/image after handwritten signature).
     */
    contractStorageId: v.optional(v.id("_storage")),
    /**
     * When false/undefined, we show a one-time popup to invite suppliers
     * to install the web app icon on their phone.
     */
    pwaInstallPromptDismissed: v.optional(v.boolean()),
    pwaInstallPromptDismissedAt: v.optional(v.number()),
    /**
     * Location matériel: fixed monthly S2MBO fee (MAD) instead of per-order commission.
     */
    monthlyFeeMad: v.optional(v.number()),
    /** End of the last paid monthly period (timestamp). */
    monthlyFeePaidUntil: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_city", ["city"])
    .index("by_name", ["name"])
    .index("by_partnerKind", ["partnerKind"]),

  /** History of monthly S2MBO fee payments by matériel fournisseurs. */
  supplierMonthlyFeePayments: defineTable({
    supplierId: v.id("suppliers"),
    amount: v.number(),
    periodStart: v.number(),
    periodEnd: v.number(),
    paidAt: v.number(),
    paymentMethod: commissionPaymentMethodValidator,
    receiptStorageId: v.optional(v.id("_storage")),
    note: v.optional(v.string()),
    recordedByStaffId: v.optional(v.id("staff")),
    createdAt: v.number(),
  })
    .index("by_supplierId", ["supplierId"])
    .index("by_paidAt", ["paidAt"]),

  supplierInvitations: defineTable({
    token: v.string(),
    email: v.string(),
    supplierId: v.id("suppliers"),
    status: supplierInvitationStatusValidator,
    invitedByStaffId: v.optional(v.id("staff")),
    expiresAt: v.number(),
    acceptedAt: v.optional(v.number()),
    acceptedByUserId: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_email", ["email"])
    .index("by_supplierId", ["supplierId"]),

  staffInvitations: defineTable({
    token: v.string(),
    email: v.string(),
    role: roleValidator,
    status: supplierInvitationStatusValidator,
    invitedByStaffId: v.optional(v.id("staff")),
    expiresAt: v.number(),
    acceptedAt: v.optional(v.number()),
    acceptedByUserId: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_email", ["email"]),

  apporteurs: defineTable({
    name: v.string(),
    email: v.string(),
    status: staffStatusValidator,
    /**
     * Max unpaid opened demandes before the paywall blocks the next open.
     * Missing → default 2. Use a high value (e.g. 100) for effectively unlimited.
     */
    maxUnpaidOpened: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_status", ["status"]),

  apporteurInvitations: defineTable({
    token: v.string(),
    email: v.string(),
    apporteurId: v.id("apporteurs"),
    status: supplierInvitationStatusValidator,
    invitedByStaffId: v.optional(v.id("staff")),
    expiresAt: v.number(),
    acceptedAt: v.optional(v.number()),
    acceptedByUserId: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_email", ["email"])
    .index("by_apporteurId", ["apporteurId"]),

  orderEvents: defineTable({
    orderId: v.id("orders"),
    type: orderEventTypeValidator,
    label: v.string(),
    fromStatus: v.optional(orderStatusValidator),
    toStatus: v.optional(orderStatusValidator),
    actorStaffId: v.optional(v.id("staff")),
    createdAt: v.number(),
  }).index("by_orderId", ["orderId"]),

  orderSupplierQuotes: defineTable({
    orderId: v.id("orders"),
    supplierId: v.id("suppliers"),
    /** Agreed line total. The daily/monthly rate is stored separately to avoid double multiplication. */
    basePrice: v.number(),
    rentalUnitPrice: v.optional(v.number()),
    rentalBillingQuantity: v.optional(v.number()),
    deliveryFee: v.number(),
    installFee: v.number(),
    otherFee: v.number(),
    commissionPct: v.number(),
    commissionAmount: v.optional(v.number()),
    commissionFrequency: v.optional(v.union(v.literal("daily"), v.literal("monthly"), v.literal("hourly"), v.literal("flat"))),
    commissionDailyDays: v.optional(v.number()),
    commissionHourlyHours: v.optional(v.number()),
    commissionMonthlyPeriods: v.optional(v.number()),
    commissionPaidAt: v.optional(v.number()),
    commissionRecurringStartDate: v.optional(v.string()),
    commissionRecurringEndDate: v.optional(v.union(v.string(), v.null())),
    commissionPaymentMethod: v.optional(commissionPaymentMethodValidator),
    commissionReceiptStorageId: v.optional(v.id("_storage")),
    /** Prestation pricing: hour / day / flat forfait. */
    pricingMode: v.optional(
      v.union(v.literal("hour"), v.literal("day"), v.literal("month"), v.literal("flat"))
    ),
    unitPrice: v.optional(v.number()),
    quantity: v.optional(v.number()),
    /** What the care service includes (varies by prestataire). */
    serviceInclusions: v.optional(v.string()),
    notes: v.optional(v.string()),
    status: supplierQuoteStatusValidator,
    createdByStaffId: v.optional(v.id("staff")),
    submittedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orderId", ["orderId"])
    .index("by_supplierId", ["supplierId"])
    .index("by_orderId_supplierId", ["orderId", "supplierId"])
    .index("by_status", ["status"])
    .index("by_updatedAt", ["updatedAt"]),

  /** Durable outbox: one reminder per quote and monthly anniversary. Internal jobs only. */
  commissionReminders: defineTable({
    quoteId: v.id("orderSupplierQuotes"),
    orderId: v.id("orders"),
    supplierId: v.id("suppliers"),
    periodDate: v.string(),
    amount: v.number(),
    state: v.union(v.literal("pending"), v.literal("processing"), v.literal("complete"), v.literal("cancelled"), v.literal("failed")),
    emailState: v.union(v.literal("pending"), v.literal("sent"), v.literal("skipped")),
    pushState: v.union(v.literal("pending"), v.literal("sent"), v.literal("skipped")),
    attempts: v.number(),
    nextAttemptAt: v.number(),
    firstAttemptAt: v.optional(v.number()),
    notificationId: v.optional(v.id("supplierNotifications")),
    payload: v.optional(v.object({
      supplierName: v.string(), orderRef: v.string(), email: v.optional(v.string()),
      loginUrl: v.string(),
    })),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_quoteId_periodDate", ["quoteId", "periodDate"])
    .index("by_state_nextAttemptAt", ["state", "nextAttemptAt"]),

  /** One settlement per order and monthly billing anniversary. Legacy quote payments remain intact. */
  orderCommissionPayments: defineTable({
    quoteId: v.id("orderSupplierQuotes"),
    orderId: v.id("orders"),
    periodDate: v.string(),
    periodMonth: v.string(),
    amount: v.number(),
    paidAt: v.number(),
    recordedByStaffId: v.id("staff"),
    paymentMethod: v.optional(commissionPaymentMethodValidator),
    receiptStorageId: v.optional(v.id("_storage")),
    voidedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_quoteId_periodDate", ["quoteId", "periodDate"])
    .index("by_quoteId_periodMonth", ["quoteId", "periodMonth"])
    .index("by_periodMonth", ["periodMonth"])
    .index("by_paidAt", ["paidAt"]),

  supplierMissedOrders: defineTable({
    supplierId: v.id("suppliers"),
    orderId: v.id("orders"),
    orderRef: v.string(),
    orderType: v.string(),
    orderItem: v.string(),
    city: v.string(),
    district: v.optional(v.string()),
    assignedAt: v.number(),
    missedAt: v.number(),
    createdAt: v.number(),
    /** timeout = délai 30 min ; unavailable = fournisseur a cliqué Non disponible */
    reason: v.optional(
      v.union(v.literal("timeout"), v.literal("unavailable"))
    ),
  })
    .index("by_supplierId", ["supplierId"])
    .index("by_orderId", ["orderId"])
    .index("by_orderId_supplierId", ["orderId", "supplierId"]),

  clientOffers: defineTable({
    orderId: v.id("orders"),
    quoteId: v.id("orderSupplierQuotes"),
    supplierTotal: v.number(),
    commissionPct: v.number(),
    commissionAmount: v.number(),
    finalPrice: v.number(),
    message: v.string(),
    status: clientOfferStatusValidator,
    createdByStaffId: v.optional(v.id("staff")),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orderId", ["orderId"])
    .index("by_orderId_updatedAt", ["orderId", "updatedAt"]),

  complaints: defineTable({
    ref: v.string(),
    orderId: v.optional(v.id("orders")),
    orderRef: v.optional(v.string()),
    clientName: v.string(),
    supplierId: v.optional(v.id("suppliers")),
    supplierName: v.optional(v.string()),
    type: v.string(),
    status: complaintStatusValidator,
    priority: complaintPriorityValidator,
    assigneeStaffId: v.optional(v.id("staff")),
    notes: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_ref", ["ref"])
    .index("by_orderId", ["orderId"]),

  notifications: defineTable({
    type: notificationTypeValidator,
    title: v.string(),
    description: v.string(),
    read: v.boolean(),
    link: v.optional(v.string()),
    entityId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_read", ["read"])
    .index("by_createdAt", ["createdAt"]),

  /** Per-supplier in-app inbox (new assigned orders, etc.). */
  supplierNotifications: defineTable({
    supplierId: v.id("suppliers"),
    title: v.string(),
    description: v.string(),
    read: v.boolean(),
    link: v.optional(v.string()),
    orderId: v.optional(v.id("orders")),
    createdAt: v.number(),
  })
    .index("by_supplierId_createdAt", ["supplierId", "createdAt"])
    .index("by_supplierId_read", ["supplierId", "read"]),

  /** Web Push subscriptions for supplier / prestataire / apporteur PWAs. */
  pushSubscriptions: defineTable({
    supplierId: v.optional(v.id("suppliers")),
    apporteurId: v.optional(v.id("apporteurs")),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    userAgent: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_supplierId", ["supplierId"])
    .index("by_apporteurId", ["apporteurId"])
    .index("by_endpoint", ["endpoint"]),

  whatsappChannels: defineTable({
    slug: v.string(),
    label: v.string(),
    phone: v.string(),
    purpose: v.string(),
    city: v.optional(v.string()),
    sortOrder: v.number(),
    isDefault: v.boolean(),
    status: whatsappChannelStatusValidator,
    /** Meta Cloud API — filled when API is connected */
    metaPhoneNumberId: v.optional(v.string()),
    metaWabaId: v.optional(v.string()),
    /** 360Messenger API key (one key = one WhatsApp number) */
    messenger360ApiKey: v.optional(v.string()),
    messenger360ConnectedAt: v.optional(v.number()),
    accentColor: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_sortOrder", ["sortOrder"]),

  platformSettings: defineTable({
    key: v.literal("global"),
    whatsappProvider: whatsappProviderValidator,
    defaultCity: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    /** Inbox for staff alert emails (new order, delivery). Login emails stay on staff accounts. */
    staffAlertEmail: v.optional(v.string()),
    seoSiteTitle: v.optional(v.string()),
    seoSiteDescription: v.optional(v.string()),
    notifyNewOrderEmail: v.optional(v.boolean()),
    notifySupplierResponseEmail: v.optional(v.boolean()),
    notifyClientAcceptedEmail: v.optional(v.boolean()),
    notifyComplaintEmail: v.optional(v.boolean()),
    notifyRentalEndingEmail: v.optional(v.boolean()),
    auditLogsEnabled: v.optional(v.boolean()),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  auditLogs: defineTable({
    actorStaffId: v.optional(v.id("staff")),
    actorName: v.string(),
    action: auditActionValidator,
    entityType: v.string(),
    entityId: v.optional(v.string()),
    entityLabel: v.string(),
    fromValue: v.optional(v.string()),
    toValue: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),

  conversations: defineTable({
    name: v.string(),
    phone: v.string(),
    channelId: v.optional(v.id("whatsappChannels")),
    customerId: v.optional(v.id("customers")),
    orderId: v.optional(v.id("orders")),
    orderRef: v.optional(v.string()),
    status: conversationStatusValidator,
    lastMessage: v.string(),
    lastMessageAt: v.number(),
    unreadCount: v.number(),
    notes: v.optional(v.string()),
    clientAccentColor: v.optional(v.string()),
    source: v.string(),
    offerAnchorAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_phone", ["phone"])
    .index("by_channelId_phone", ["channelId", "phone"])
    .index("by_orderId", ["orderId"])
    .index("by_channelId", ["channelId"])
    .index("by_status", ["status"])
    .index("by_lastMessageAt", ["lastMessageAt"]),

  conversationMessages: defineTable({
    conversationId: v.id("conversations"),
    from: v.union(v.literal("client"), v.literal("staff")),
    text: v.string(),
    mediaUrl: v.optional(v.string()),
    mediaStorageId: v.optional(v.id("_storage")),
    mediaKind: v.optional(
      v.union(
        v.literal("audio"),
        v.literal("image"),
        v.literal("video"),
        v.literal("document")
      )
    ),
    externalId: v.optional(v.string()),
    ingestSource: v.optional(
      v.union(v.literal("crm"), v.literal("webhook"), v.literal("sync"))
    ),
    createdAt: v.number(),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_externalId", ["externalId"]),

  cmsPages: defineTable({
    title: v.string(),
    slug: v.string(),
    pageType: cmsPageTypeValidator,
    status: cmsPageStatusValidator,
    indexable: v.boolean(),
    h1: v.optional(v.string()),
    content: v.optional(v.string()),
    metaTitle: v.optional(v.string()),
    metaDescription: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  presenceSessions: defineTable({
    sessionKey: v.string(),
    kind: presenceKindValidator,
    lastSeenAt: v.number(),
    path: v.optional(v.string()),
    staffId: v.optional(v.id("staff")),
    supplierId: v.optional(v.id("suppliers")),
    label: v.optional(v.string()),
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    countryCode: v.optional(v.string()),
    deviceType: v.optional(visitorDeviceValidator),
    createdAt: v.number(),
  })
    .index("by_sessionKey", ["sessionKey"])
    .index("by_kind_lastSeen", ["kind", "lastSeenAt"])
    .index("by_staffId", ["staffId"]),

  visitorDailySessions: defineTable({
    dateKey: v.string(),
    sessionKey: v.string(),
    firstSeenAt: v.number(),
    lastSeenAt: v.number(),
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    countryCode: v.optional(v.string()),
    deviceType: v.optional(visitorDeviceValidator),
  })
    .index("by_dateKey", ["dateKey"])
    .index("by_dateKey_sessionKey", ["dateKey", "sessionKey"]),

  /** Public WhatsApp CTA clicks from the website. */
  whatsappClicks: defineTable({
    sessionKey: v.string(),
    clickedAt: v.number(),
    dateKey: v.string(),
    path: v.string(),
    placement: whatsappPlacementValidator,
    pageCitySlug: v.optional(v.string()),
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    countryCode: v.optional(v.string()),
    deviceType: v.optional(visitorDeviceValidator),
    line: v.optional(v.string()),
    label: v.optional(v.string()),
  })
    .index("by_clickedAt", ["clickedAt"])
    .index("by_dateKey", ["dateKey"])
    .index("by_placement", ["placement"])
    .index("by_pageCitySlug", ["pageCitySlug"]),

  apportDeals: defineTable({
    /** @deprecated unused — author shown via createdBy / apporteurId */
    entreprise: v.optional(v.string()),
    date: v.optional(v.string()),
    client: v.string(),
    phone: v.optional(v.string()),
    contractAmount: v.optional(v.number()),
    /** @deprecated legacy — use commissionDue */
    customRate: v.optional(v.number()),
    /** Montant de commission saisi directement. */
    commissionDue: v.optional(v.number()),
    /** Set when the row was created by an apporteur d’affaires. */
    apporteurId: v.optional(v.id("apporteurs")),
    /** Lien vers une demande CRM (sync depuis l’espace apporteur). */
    demandeId: v.optional(v.id("apportDemandes")),
    depositReceived: v.number(),
    observation: v.optional(v.string()),
    sortOrder: v.number(),
    createdBy: v.id("staff"),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_sortOrder", ["sortOrder"])
    .index("by_apporteurId", ["apporteurId"])
    .index("by_demandeId", ["demandeId"]),

  /** Demandes CRM / apporteurs — leads assignés à un apporteur. */
  apportDemandes: defineTable({
    apporteurId: v.id("apporteurs"),
    date: v.optional(v.string()),
    clientName: v.string(),
    projectType: v.string(),
    localisation: v.optional(v.string()),
    phone: v.optional(v.string()),
    note: v.string(),
    attachments: v.optional(
      v.array(
        v.object({
          storageId: v.id("_storage"),
          fileName: v.string(),
          contentType: v.string(),
        })
      )
    ),
    /** Rempli par l’apporteur (suivi commission). */
    contractAmount: v.optional(v.number()),
    customRate: v.optional(v.number()),
    /** Montant de commission saisi directement par l’apporteur. */
    commissionDue: v.optional(v.number()),
    observation: v.optional(v.string()),
    /** Devis envoyé au client par l’apporteur (contrôle S2MBO). */
    devisStorageId: v.optional(v.id("_storage")),
    devisFileName: v.optional(v.string()),
    devisContentType: v.optional(v.string()),
    devisUploadedAt: v.optional(v.number()),
    /** Première ouverture par l’apporteur. */
    openedAt: v.optional(v.number()),
    /** Paiement honoraire S2MBO : unpaid → pending_review (reçu envoyé) → paid (CRM confirme). */
    paymentStatus: v.optional(
      v.union(
        v.literal("unpaid"),
        v.literal("pending_review"),
        v.literal("paid")
      )
    ),
    paymentReceiptStorageId: v.optional(v.id("_storage")),
    paymentReceiptFileName: v.optional(v.string()),
    paymentReceiptContentType: v.optional(v.string()),
    /** Montant du virement déclaré par l’apporteur (→ Acompte reçu après confirmation). */
    paymentAmountSent: v.optional(v.number()),
    paidAt: v.optional(v.number()),
    /** Admin qui a confirmé le paiement après vérification bancaire. */
    paymentConfirmedBy: v.optional(v.id("staff")),
    paymentConfirmedAt: v.optional(v.number()),
    status: apportDemandeStatusValidator,
    createdBy: v.id("staff"),
    createdAt: v.number(),
    updatedAt: v.number(),
    treatedAt: v.optional(v.number()),
    treatedBy: v.optional(v.id("staff")),
    adminNote: v.optional(v.string()),
  })
    .index("by_apporteurId", ["apporteurId"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  apportDemandeEvents: defineTable({
    demandeId: v.id("apportDemandes"),
    type: v.union(
      v.literal("created"),
      v.literal("opened"),
      v.literal("commission_update"),
      v.literal("paid"),
      v.literal("payment_submitted"),
      v.literal("devis_uploaded"),
      v.literal("status_change"),
      v.literal("assigned"),
      v.literal("system")
    ),
    label: v.string(),
    actorStaffId: v.optional(v.id("staff")),
    createdAt: v.number(),
  }).index("by_demandeId", ["demandeId"]),

  apportSettings: defineTable({
    key: v.literal("default"),
    lowMax: v.number(),
    lowRate: v.optional(v.number()),
    midMax: v.number(),
    midRate: v.optional(v.number()),
    highRate: v.optional(v.number()),
    updatedAt: v.number(),
    updatedBy: v.id("staff"),
  }).index("by_key", ["key"]),

  /** Blog articles imported from SEO Nexus (or created in CRM). */
  blogArticles: defineTable({
    title: v.string(),
    slug: v.string(),
    language: v.string(),
    excerpt: v.string(),
    markdown: v.string(),
    html: v.string(),
    status: v.union(v.literal("draft"), v.literal("published")),
    metaTitle: v.optional(v.string()),
    metaDescription: v.optional(v.string()),
    metaKeywords: v.optional(v.string()),
    featuredImageUrl: v.optional(v.string()),
    featuredImageR2Key: v.optional(v.string()),
    featuredImageAlt: v.optional(v.string()),
    categories: v.array(v.string()),
    faqs: v.array(
      v.object({
        question: v.string(),
        answer: v.string(),
      })
    ),
    author: v.string(),
    readTime: v.string(),
    publishedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_status_updatedAt", ["status", "updatedAt"]),
});
