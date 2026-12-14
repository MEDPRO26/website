import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { resolveSupplierPartnerKind } from "../lib/supplier-activity-types";

export const listSubscriptionsForSupplier = internalQuery({
  args: { supplierId: v.id("suppliers") },
  returns: v.array(v.object({
    _id: v.id("pushSubscriptions"), _creationTime: v.number(),
    supplierId: v.optional(v.id("suppliers")), apporteurId: v.optional(v.id("apporteurs")),
    endpoint: v.string(), p256dh: v.string(), auth: v.string(),
    userAgent: v.optional(v.string()), createdAt: v.number(), updatedAt: v.number(),
  })),
  handler: async (ctx, args) => {
    const subscriptions = await ctx.db
      .query("pushSubscriptions")
      .withIndex("by_supplierId", (q) => q.eq("supplierId", args.supplierId))
      .take(201);
    if (subscriptions.length > 200) throw new Error("Trop d’appareils pour ce partenaire.");
    return subscriptions;
  },
});

export const listSubscriptionsForApporteur = internalQuery({
  args: { apporteurId: v.id("apporteurs") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("pushSubscriptions")
      .withIndex("by_apporteurId", (q) => q.eq("apporteurId", args.apporteurId))
      .collect();
  },
});

export const listSubscriptionsForAudience = internalQuery({
  args: {
    audience: v.union(
      v.literal("all"),
      v.literal("materiel"),
      v.literal("soins"),
      v.literal("apporteurs")
    ),
    supplierId: v.optional(v.id("suppliers")),
    apporteurId: v.optional(v.id("apporteurs")),
  },
  handler: async (ctx, args) => {
    if (args.apporteurId) {
      return await ctx.db
        .query("pushSubscriptions")
        .withIndex("by_apporteurId", (q) =>
          q.eq("apporteurId", args.apporteurId!)
        )
        .collect();
    }

    if (args.supplierId) {
      return await ctx.db
        .query("pushSubscriptions")
        .withIndex("by_supplierId", (q) => q.eq("supplierId", args.supplierId!))
        .collect();
    }

    const subscriptions = await ctx.db.query("pushSubscriptions").collect();
    if (args.audience === "all") {
      return subscriptions;
    }

    if (args.audience === "apporteurs") {
      return subscriptions.filter((sub) => Boolean(sub.apporteurId));
    }

    const suppliers = await ctx.db.query("suppliers").collect();
    const byId = new Map(suppliers.map((s) => [s._id, s] as const));
    return subscriptions.filter((sub) => {
      if (!sub.supplierId || sub.apporteurId) return false;
      const supplier = byId.get(sub.supplierId);
      if (!supplier) return false;
      const kind =
        resolveSupplierPartnerKind(supplier) ??
        supplier.partnerKind ??
        "materiel";
      return kind === args.audience;
    });
  },
});

export const deleteSubscriptionById = internalMutation({
  args: { id: v.id("pushSubscriptions") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (existing) {
      await ctx.db.delete(args.id);
    }
    return null;
  },
});

export const getOrderPushTarget = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) return null;

    if (!order.supplierId) {
      return {
        status: order.status,
        supplierId: null as null,
        supplierName: null as null,
        partnerKind: "materiel" as const,
      };
    }

    const supplier = await ctx.db.get(order.supplierId);
    if (!supplier) {
      return {
        status: order.status,
        supplierId: null as null,
        supplierName: null as null,
        partnerKind: "materiel" as const,
      };
    }

    const partnerKind =
      resolveSupplierPartnerKind(supplier) ??
      supplier.partnerKind ??
      "materiel";

    return {
      status: order.status,
      supplierId: supplier._id,
      supplierName: supplier.name,
      partnerKind,
    };
  },
});
