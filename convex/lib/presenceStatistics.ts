import { v } from "convex/values";
import type { QueryCtx } from "../_generated/server";
import { ONLINE_THRESHOLD_MS } from "../../lib/presence-policy";
import { formatVisitorLocation } from "../../lib/visitor-geo";
import { visitorDeviceLabel } from "../../lib/visitor-device";

export const livePresenceValidator = v.object({
  online: v.object({ suppliers: v.number(), visitors: v.number(), staff: v.number(), mobile: v.number(), desktop: v.number() }),
  onlineSupplierIds: v.array(v.id("suppliers")),
  onlineSuppliers: v.array(v.object({ sessionKey: v.string(), name: v.string(), city: v.string(), path: v.string(), lastSeenAt: v.number(), lastSeenLabel: v.string() })),
  onlineVisitors: v.array(v.object({ sessionKey: v.string(), path: v.string(), location: v.string(), city: v.union(v.string(), v.null()), country: v.union(v.string(), v.null()), countryCode: v.union(v.string(), v.null()), deviceType: v.union(v.literal("mobile"), v.literal("desktop"), v.null()), deviceLabel: v.string(), lastSeenAt: v.number(), lastSeenLabel: v.string() })),
  onlineStaff: v.array(v.object({ name: v.string(), path: v.string(), lastSeenAt: v.number(), lastSeenLabel: v.string() })),
  topVisitorPages: v.array(v.object({ path: v.string(), count: v.number() })),
});

/** Reads active sessions only. No historical visits, order events or commissions. */
export async function readLivePresence(ctx: QueryCtx, asOf: number) {
  const maxSessions = 1000;
  const kinds = ["supplier", "visitor", "staff"] as const;
  const [supplierSessions, visitorSessions, staffSessions] = await Promise.all(kinds.map(async (kind) => {
    const rows = await ctx.db.query("presenceSessions")
      .withIndex("by_kind_lastSeen", (q) => q.eq("kind", kind).gt("lastSeenAt", asOf - ONLINE_THRESHOLD_MS))
      .take(maxSessions + 1);
    if (rows.length > maxSessions) throw new Error("Trop de sessions actives pour afficher la présence. Réduisez la période de présence.");
    return rows;
  }));
  const supplierIds = [...new Set(supplierSessions.flatMap((row) => row.supplierId ? [row.supplierId] : []))];
  const suppliers = await Promise.all(supplierIds.map((id) => ctx.db.get(id)));
  const supplierById = new Map(suppliers.filter((row) => row !== null).map((row) => [row._id, row]));
  const lastSeenLabel = (timestamp: number) => asOf - timestamp < 60_000 ? "À l'instant" : `Il y a ${Math.max(1, Math.floor((asOf - timestamp) / 60_000))} min`;
  const pages = new Map<string, number>();
  for (const row of visitorSessions) pages.set(row.path ?? "/", (pages.get(row.path ?? "/") ?? 0) + 1);
  return {
    online: {
      suppliers: supplierSessions.length, visitors: visitorSessions.length, staff: staffSessions.length,
      mobile: visitorSessions.filter((row) => row.deviceType === "mobile").length,
      desktop: visitorSessions.filter((row) => row.deviceType === "desktop").length,
    },
    onlineSupplierIds: supplierIds,
    onlineSuppliers: supplierSessions.map((row) => ({
      sessionKey: row.sessionKey.slice(0, 8), name: row.label ?? (row.supplierId ? supplierById.get(row.supplierId)?.name : undefined) ?? "Fournisseur",
      city: (row.supplierId ? supplierById.get(row.supplierId)?.city : undefined) ?? "—",
      path: row.path ?? "—", lastSeenAt: row.lastSeenAt, lastSeenLabel: lastSeenLabel(row.lastSeenAt),
    })).sort((a, b) => b.lastSeenAt - a.lastSeenAt),
    onlineVisitors: visitorSessions.map((row) => ({
      sessionKey: row.sessionKey.slice(0, 8), path: row.path ?? "/", location: formatVisitorLocation(row),
      city: row.city ?? null, country: row.country ?? null, countryCode: row.countryCode ?? null,
      deviceType: row.deviceType ?? null, deviceLabel: visitorDeviceLabel(row.deviceType), lastSeenAt: row.lastSeenAt, lastSeenLabel: lastSeenLabel(row.lastSeenAt),
    })).sort((a, b) => b.lastSeenAt - a.lastSeenAt),
    onlineStaff: staffSessions.map((row) => ({ name: row.label ?? "Équipe CRM", path: row.path ?? "—", lastSeenAt: row.lastSeenAt, lastSeenLabel: lastSeenLabel(row.lastSeenAt) })).sort((a, b) => b.lastSeenAt - a.lastSeenAt),
    topVisitorPages: [...pages].map(([path, count]) => ({ path, count })).sort((a, b) => b.count - a.count).slice(0, 8),
  };
}
