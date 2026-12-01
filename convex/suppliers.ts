import { internalMutation, mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import { requireAdminPermission, requireAdminStaff } from "./lib/authz";
import { logAudit } from "./lib/auditLog";
import { normalizePhone } from "./lib/refs";
import { createSupplierInvite } from "./supplierInvitations";
import {
  commissionPaymentMethodValidator,
  supplierStatusValidator,
} from "./validators";
import {
  resolveSupplierPartnerKind,
  supplierMatchesPartnerKind,
  type SupplierPartnerKind,
} from "../lib/supplier-activity-types";

const partnerKindValidator = v.union(v.literal("materiel"), v.literal("soins"));

const supplierInput = {
  name: v.string(),
  type: v.string(),
  city: v.string(),
  zones: v.array(v.string()),
  phone: v.string(),
  whatsapp: v.optional(v.string()),
  email: v.optional(v.string()),
  commissionPct: v.number(),
  monthlyFeeMad: v.optional(v.number()),
  items: v.optional(v.array(v.string())),
  services: v.optional(v.array(v.string())),
  notes: v.optional(v.string()),
  verified: v.optional(v.boolean()),
  partnerKind: v.optional(partnerKindValidator),
};

export const list = query({
  args: {
    city: v.optional(v.string()),
    type: v.optional(v.string()),
    status: v.optional(supplierStatusValidator),
    search: v.optional(v.string()),
    partnerKind: v.optional(partnerKindValidator),
  },
  handler: async (ctx, args) => {
    await requireAdminPermission(ctx, "suppliers.view");

    let suppliers = await ctx.db.query("suppliers").collect();

    if (args.status) {
      suppliers = suppliers.filter((supplier) => supplier.status === args.status);
    }
    if (args.city) {
      suppliers = suppliers.filter(
        (supplier) => supplier.city.toLowerCase() === args.city!.toLowerCase()
      );
    }
    if (args.type) {
      suppliers = suppliers.filter((supplier) => {
        const types =
          supplier.types ??
          (supplier.type && supplier.type !== "—" ? [supplier.type] : []);
        return types.includes(args.type!) || supplier.type === args.type;
      });
    }
    if (args.partnerKind) {
      suppliers = suppliers.filter((supplier) =>
        supplierMatchesPartnerKind(supplier, args.partnerKind!)
      );
    }
    if (args.search?.trim()) {
      const q = args.search.trim().toLowerCase();
      suppliers = suppliers.filter(
        (supplier) =>
          supplier.name.toLowerCase().includes(q) ||
          supplier.phone.includes(q) ||
          supplier.email?.toLowerCase().includes(q)
      );
    }

    const enriched = await Promise.all(
      suppliers.map(async (supplier) => {
        const orders = await ctx.db
          .query("orders")
          .withIndex("by_supplierId", (q) => q.eq("supplierId", supplier._id))
          .collect();

        const photoUrl = supplier.photoStorageId
          ? await ctx.storage.getUrl(supplier.photoStorageId)
          : null;

        return {
          ...supplier,
          photoUrl,
          ordersCount: orders.length,
        };
      })
    );

    return enriched.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  },
});

export const get = query({
  args: { id: v.id("suppliers") },
  handler: async (ctx, args) => {
    await requireAdminPermission(ctx, "suppliers.view");

    const supplier = await ctx.db.get(args.id);
    if (!supplier) {
      return null;
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", supplier._id))
      .collect();

    const enrichedOrders = await Promise.all(
      orders.map(async (order) => {
        const customer = await ctx.db.get(order.customerId);
        return {
          ...order,
          customerName: customer?.name ?? "—",
        };
      })
    );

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
      supplier,
      ordersCount: orders.length,
      orders: enrichedOrders.sort((a, b) => b.createdAt - a.createdAt),
      cinUrl,
      diplomaUrl,
      contractUrl,
      cinContentType: cinMeta?.contentType ?? null,
      diplomaContentType: diplomaMeta?.contentType ?? null,
      contractContentType: contractMeta?.contentType ?? null,
    };
  },
});

export const create = mutation({
  args: supplierInput,
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "suppliers.create");

    const name = args.name.trim();
    const phone = normalizePhone(args.phone);

    if (!name || !phone || !args.city.trim() || !args.type.trim()) {
      throw new Error("Nom, type, ville et téléphone sont obligatoires.");
    }

    const now = Date.now();
    const type = args.type.trim();
    const partnerKind =
      args.partnerKind ??
      resolveSupplierPartnerKind({ type, partnerKind: args.partnerKind }) ??
      "materiel";

    const supplierId = await ctx.db.insert("suppliers", {
      name,
      type,
      partnerKind,
      city: args.city.trim(),
      zones: args.zones.filter(Boolean),
      phone,
      whatsapp: args.whatsapp?.trim()
        ? normalizePhone(args.whatsapp)
        : phone,
      email: args.email?.trim() || undefined,
      status: "actif",
      verified: args.verified ?? false,
      commissionPct: args.commissionPct,
      monthlyFeeMad:
        args.monthlyFeeMad !== undefined
          ? Math.max(0, args.monthlyFeeMad)
          : undefined,
      items: args.items ?? [],
      services: args.services ?? [],
      notes: args.notes?.trim() || undefined,
      profileComplete: true,
      createdAt: now,
      updatedAt: now,
    });

    if (args.email?.trim()) {
      await createSupplierInvite(ctx, {
        supplierId,
        email: args.email.trim(),
        invitedByStaffId: staff._id,
      });
    }

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "create",
      entityType: "supplier",
      entityId: supplierId,
      entityLabel: name,
    });

    return supplierId;
  },
});

/** Invite a supplier by email — they complete their profile after accepting. */
export const inviteByEmail = mutation({
  args: {
    email: v.string(),
    commissionPct: v.optional(v.number()),
    partnerKind: v.optional(partnerKindValidator),
  },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "suppliers.create");
    const email = args.email.trim().toLowerCase();

    if (!email || !email.includes("@")) {
      throw new Error("Email valide obligatoire.");
    }

    const commissionPct = args.commissionPct ?? 0;
    if (commissionPct < 0 || commissionPct > 100) {
      throw new Error("Commission invalide (0–100 %).");
    }

    const duplicate = (await ctx.db.query("suppliers").collect()).find(
      (row) => row.email?.toLowerCase() === email
    );
    if (duplicate) {
      throw new Error("Un fournisseur avec cet email existe déjà.");
    }

    const now = Date.now();
    const partnerKind: SupplierPartnerKind = args.partnerKind ?? "materiel";
    const placeholderName = email.split("@")[0] ?? "Fournisseur";

    const supplierId = await ctx.db.insert("suppliers", {
      name: placeholderName,
      type: "—",
      partnerKind,
      city: "—",
      zones: [],
      phone: "—",
      email,
      status: "en_attente",
      verified: false,
      commissionPct,
      items: [],
      services: [],
      profileComplete: false,
      createdAt: now,
      updatedAt: now,
    });

    await createSupplierInvite(ctx, {
      supplierId,
      email,
      invitedByStaffId: staff._id,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "create",
      entityType: "supplier",
      entityId: supplierId,
      entityLabel: email,
      toValue: "invited",
    });

    return supplierId;
  },
});

export const update = mutation({
  args: {
    id: v.id("suppliers"),
    ...supplierInput,
    status: v.optional(supplierStatusValidator),
  },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "suppliers.update");

    const supplier = await ctx.db.get(args.id);
    if (!supplier) {
      throw new Error("Fournisseur introuvable.");
    }

    const name = args.name.trim();
    const phone = normalizePhone(args.phone);
    const nextEmail = args.email?.trim() || undefined;

    if (!name || !phone || !args.city.trim() || !args.type.trim()) {
      throw new Error("Nom, type, ville et téléphone sont obligatoires.");
    }

    const type = args.type.trim();
    const partnerKind =
      args.partnerKind ??
      resolveSupplierPartnerKind({
        type,
        types: supplier.types,
        partnerKind: args.partnerKind ?? supplier.partnerKind,
      }) ??
      supplier.partnerKind ??
      "materiel";

    await ctx.db.patch(args.id, {
      name,
      type,
      partnerKind,
      city: args.city.trim(),
      zones: args.zones.filter(Boolean),
      phone,
      whatsapp: args.whatsapp?.trim()
        ? normalizePhone(args.whatsapp)
        : phone,
      email: nextEmail,
      status: args.status ?? supplier.status,
      verified: args.verified ?? supplier.verified,
      commissionPct: args.commissionPct,
      monthlyFeeMad:
        args.monthlyFeeMad !== undefined
          ? Math.max(0, args.monthlyFeeMad)
          : supplier.monthlyFeeMad,
      items: args.items ?? [],
      services: args.services ?? [],
      notes: args.notes?.trim() || undefined,
      updatedAt: Date.now(),
    });

    const emailChanged =
      nextEmail &&
      nextEmail.toLowerCase() !== (supplier.email?.toLowerCase() ?? "");

    if (emailChanged) {
      await createSupplierInvite(ctx, {
        supplierId: args.id,
        email: nextEmail,
        invitedByStaffId: staff._id,
      });
    }

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "update",
      entityType: "supplier",
      entityId: args.id,
      entityLabel: name,
    });
  },
});

export const updateStatus = mutation({
  args: {
    id: v.id("suppliers"),
    status: supplierStatusValidator,
  },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "suppliers.suspend");

    const supplier = await ctx.db.get(args.id);
    if (!supplier) {
      throw new Error("Fournisseur introuvable.");
    }

    await ctx.db.patch(args.id, {
      status: args.status,
      updatedAt: Date.now(),
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "status_change",
      entityType: "supplier",
      entityId: args.id,
      entityLabel: supplier.name,
      fromValue: supplier.status,
      toValue: args.status,
    });
  },
});

async function deleteSupplierRecord(ctx: MutationCtx, supplierId: Id<"suppliers">) {
  const supplier = await ctx.db.get(supplierId);
  if (!supplier) {
    throw new Error("Fournisseur introuvable.");
  }

  const invites = await ctx.db
    .query("supplierInvitations")
    .withIndex("by_supplierId", (q) => q.eq("supplierId", supplierId))
    .collect();
  for (const invite of invites) {
    await ctx.db.delete(invite._id);
  }

  const staffRows = await ctx.db
    .query("staff")
    .withIndex("by_supplierId", (q) => q.eq("supplierId", supplierId))
    .collect();
  for (const staff of staffRows) {
    await ctx.db.delete(staff._id);
  }

  const monthlyPayments = await ctx.db
    .query("supplierMonthlyFeePayments")
    .withIndex("by_supplierId", (q) => q.eq("supplierId", supplierId))
    .collect();
  for (const payment of monthlyPayments) {
    await ctx.db.delete(payment._id);
  }

  const quotes = await ctx.db
    .query("orderSupplierQuotes")
    .withIndex("by_supplierId", (q) => q.eq("supplierId", supplierId))
    .collect();
  const clientOffers = await ctx.db.query("clientOffers").collect();
  for (const quote of quotes) {
    for (const offer of clientOffers.filter((row) => row.quoteId === quote._id)) {
      await ctx.db.delete(offer._id);
    }
    await ctx.db.delete(quote._id);
  }

  const orders = await ctx.db
    .query("orders")
    .withIndex("by_supplierId", (q) => q.eq("supplierId", supplierId))
    .collect();
  for (const order of orders) {
    await ctx.db.patch(order._id, { supplierId: undefined });
  }

  const complaints = await ctx.db.query("complaints").collect();
  for (const complaint of complaints.filter((row) => row.supplierId === supplierId)) {
    await ctx.db.patch(complaint._id, {
      supplierId: undefined,
      supplierName: undefined,
    });
  }

  await ctx.db.delete(supplierId);

  return supplier;
}

export const remove = mutation({
  args: { id: v.id("suppliers") },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "suppliers.delete");
    const supplier = await deleteSupplierRecord(ctx, args.id);

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "delete",
      entityType: "supplier",
      entityId: args.id,
      entityLabel: supplier.name,
    });

    return { deleted: true as const, name: supplier.name };
  },
});

export const ensureDemoSuppliers = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdminStaff(ctx);
    if (process.env.DEMO_SUPPLIER_SEED !== "1") {
      return {
        seeded: false,
        count: (await ctx.db.query("suppliers").collect()).length,
        disabled: true as const,
      };
    }
    return await seedDemoSuppliersImpl(ctx);
  },
});

async function seedDemoSuppliersImpl(ctx: MutationCtx) {
  const existing = await ctx.db.query("suppliers").first();
  if (existing) {
    return {
      seeded: false,
      count: (await ctx.db.query("suppliers").collect()).length,
    };
  }

  const now = Date.now();
  const demoSuppliers = [
    {
      name: "Fournisseur Démo Agadir",
      type: "Matériel médical",
      partnerKind: "materiel" as const,
      city: "Agadir",
      zones: ["Agadir", "Inezgane", "Dcheira"],
      phone: "+212528221100",
      whatsapp: "+212600112233",
      email: "contact@demo-agadir.ma",
      status: "actif" as const,
      verified: true,
      commissionPct: 15,
      items: ["Lit médicalisé", "Fauteuil roulant", "Béquilles", "Déambulateur"],
      services: ["Livraison", "Installation"],
      responseAvg: "1h12",
    },
    {
      name: "MedAgadir Pro",
      type: "Matériel médical",
      partnerKind: "materiel" as const,
      city: "Agadir",
      zones: ["Agadir", "Aourir", "Taghazout"],
      phone: "+212528332211",
      whatsapp: "+212611223344",
      email: "pro@medagadir.ma",
      status: "actif" as const,
      verified: true,
      commissionPct: 12,
      items: ["Concentrateur d'oxygène", "Lit médicalisé", "Matelas anti-escarres"],
      services: ["Livraison", "Installation", "Maintenance"],
      responseAvg: "45min",
    },
    {
      name: "InfiSoins Agadir",
      type: "Soins à domicile",
      partnerKind: "soins" as const,
      city: "Agadir",
      zones: ["Agadir", "Inezgane"],
      phone: "+212528110099",
      whatsapp: "+212622334455",
      email: "infi@soins.ma",
      status: "actif" as const,
      verified: true,
      commissionPct: 18,
      items: [] as string[],
      services: ["Pansement", "Injection", "Prélèvement", "Suivi post-op"],
      responseAvg: "30min",
    },
    {
      name: "AideFamille Sud",
      type: "Aide à domicile",
      partnerKind: "soins" as const,
      city: "Inezgane",
      zones: ["Inezgane", "Dcheira", "Agadir"],
      phone: "+212528445566",
      whatsapp: "+212644556677",
      email: "contact@aidefamille.ma",
      status: "en_attente" as const,
      verified: false,
      commissionPct: 20,
      items: [] as string[],
      services: ["Aide ménagère", "Garde de jour", "Garde de nuit", "Accompagnement"],
      responseAvg: "3h",
    },
  ];

  for (const supplier of demoSuppliers) {
    await ctx.db.insert("suppliers", {
      ...supplier,
      createdAt: now,
      updatedAt: now,
    });
  }

  return { seeded: true, count: demoSuppliers.length };
}

export const seedDemo = internalMutation({
  args: {},
  handler: async (ctx) => seedDemoSuppliersImpl(ctx),
});

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Set the monthly S2MBO fee for a location matériel fournisseur. */
export const setMonthlyFee = mutation({
  args: {
    id: v.id("suppliers"),
    monthlyFeeMad: v.number(),
  },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "suppliers.update");
    const supplier = await ctx.db.get(args.id);
    if (!supplier) {
      throw new Error("Fournisseur introuvable.");
    }
    if (args.monthlyFeeMad < 0) {
      throw new Error("Le montant mensuel doit être positif.");
    }

    await ctx.db.patch(args.id, {
      monthlyFeeMad: args.monthlyFeeMad,
      updatedAt: Date.now(),
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "update",
      entityType: "supplier",
      entityId: args.id,
      entityLabel: supplier.name,
      toValue: `Abonnement mensuel S2MBO: ${args.monthlyFeeMad} MAD`,
    });
  },
});

/** Record a monthly S2MBO fee payment for a location matériel fournisseur. */
export const recordMonthlyFeePayment = mutation({
  args: {
    supplierId: v.id("suppliers"),
    amount: v.optional(v.number()),
    periodDays: v.optional(v.number()),
    paymentMethod: commissionPaymentMethodValidator,
    receiptStorageId: v.optional(v.id("_storage")),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const staff = await requireAdminPermission(ctx, "suppliers.update");
    const supplier = await ctx.db.get(args.supplierId);
    if (!supplier) {
      throw new Error("Fournisseur introuvable.");
    }

    const amount = args.amount ?? supplier.monthlyFeeMad ?? 0;
    if (amount <= 0) {
      throw new Error("Configurez d'abord le montant mensuel S2MBO.");
    }

    const periodDays = args.periodDays ?? 30;
    const now = Date.now();
    const base =
      supplier.monthlyFeePaidUntil && supplier.monthlyFeePaidUntil > now
        ? supplier.monthlyFeePaidUntil
        : now;
    const periodStart = base;
    const periodEnd = base + periodDays * MS_PER_DAY;

    await ctx.db.insert("supplierMonthlyFeePayments", {
      supplierId: args.supplierId,
      amount,
      periodStart,
      periodEnd,
      paidAt: now,
      paymentMethod: args.paymentMethod,
      receiptStorageId: args.receiptStorageId,
      note: args.note?.trim() || undefined,
      recordedByStaffId: staff._id,
      createdAt: now,
    });

    await ctx.db.patch(args.supplierId, {
      monthlyFeePaidUntil: periodEnd,
      updatedAt: now,
    });

    await logAudit(ctx, {
      actorStaffId: staff._id,
      actorName: staff.name,
      action: "update",
      entityType: "supplier",
      entityId: args.supplierId,
      entityLabel: supplier.name,
      toValue: `Paiement abonnement mensuel: ${amount} MAD jusqu'au ${new Date(periodEnd).toLocaleDateString("fr-MA")}`,
    });

    return { periodEnd };
  },
});

export const listMonthlyFeePayments = query({
  args: { supplierId: v.id("suppliers") },
  handler: async (ctx, args) => {
    await requireAdminPermission(ctx, "suppliers.view");
    const payments = await ctx.db
      .query("supplierMonthlyFeePayments")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", args.supplierId))
      .collect();
    return payments.sort((a, b) => b.paidAt - a.paidAt);
  },
});

/** Dev/admin cleanup — removes supplier and related records so email can be re-invited. */
export const purgeByEmail = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    const supplier = (await ctx.db.query("suppliers").collect()).find(
      (row) => row.email?.toLowerCase() === email
    );

    if (!supplier) {
      return { deleted: false, reason: "not_found" as const };
    }

    await deleteSupplierRecord(ctx, supplier._id);

    return {
      deleted: true as const,
      email,
      name: supplier.name,
    };
  },
});