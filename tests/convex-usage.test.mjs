import test from "node:test";
import assert from "node:assert/strict";
import { createLastGoodLoader } from "../lib/last-good-loader.ts";
import { missingVisitorMetadata, HEARTBEAT_INTERVAL_MS, ONLINE_THRESHOLD_MS } from "../lib/presence-policy.ts";
import { heartbeat } from "../convex/presence.ts";
import { livePresence } from "../convex/statistics.ts";
import { readLivePresence } from "../convex/lib/presenceStatistics.ts";
import { mergeBlogLists, convexToDisplay } from "../lib/blog-display.ts";
import { blogPosts } from "../lib/blog.ts";
import { publicBlogFingerprint } from "../lib/blog-publication.ts";
import backup from "../lib/blog-published-backup.json" with { type: "json" };
import publication from "../lib/blog-publication-snapshots.json" with { type: "json" };

function database(initial = {}) {
  const rows = structuredClone(initial);
  const writes = [];
  const reads = [];
  let nextId = 0;
  const db = {
    query(table) {
      reads.push(table);
      const filters = [];
      const index = { eq(field, value) { filters.push((row) => row[field] === value); return index; }, gt(field, value) { filters.push((row) => row[field] > value); return index; } };
      const matches = () => (rows[table] ?? []).filter((row) => filters.every((filter) => filter(row)));
      const query = { withIndex(_name, filter) { filter(index); return query; }, async unique() { return matches()[0] ?? null; }, async take(n) { return matches().slice(0, n); } };
      return query;
    },
    async get(id) { return Object.values(rows).flat().find((row) => row._id === id) ?? null; },
    async insert(table, value) { const _id = `${table}_${++nextId}`; (rows[table] ??= []).push({ ...value, _id }); writes.push({ table, type: "insert" }); return _id; },
    async patch(id, patch) { for (const [table, items] of Object.entries(rows)) { const row = items.find((item) => item._id === id); if (row) { Object.assign(row, patch); writes.push({ table, type: "patch", patch }); return; } } throw new Error("Missing row"); },
  };
  return { db, rows, reads, writes };
}

test("outage uses the complete recovery copy, coalesces requests and backs off", async () => {
  let calls = 0, clock = 100;
  const load = createLastGoodLoader(async () => { calls++; throw new Error("disabled"); }, ["article-1", "article-2"], 30_000, () => clock);
  assert.deepEqual(await Promise.all([load(), load(), load()]), Array(3).fill(["article-1", "article-2"]));
  assert.equal(calls, 1);
  await load(); assert.equal(calls, 1);
  clock += 30_001; await load(); assert.equal(calls, 2);
});

test("successful unpublishing is authoritative and is not undone during an outage", async () => {
  let fails = false;
  const load = createLastGoodLoader(async () => { if (fails) throw new Error("offline"); return []; }, ["old article"]);
  assert.deepEqual(await load(), []);
  fails = true; assert.deepEqual(await load(), []);
});

test("heartbeats update presence without repeatedly rewriting historical visits", async () => {
  const fixture = database();
  const ctx = { db: fixture.db, auth: { getUserIdentity: async () => null } };
  const args = { sessionKey: "same-visitor", deviceType: "mobile", city: "Agadir", countryCode: "MA" };
  for (let n = 0; n < 6; n++) await heartbeat._handler(ctx, args);
  assert.equal(fixture.rows.presenceSessions.length, 1);
  assert.equal(fixture.rows.visitorDailySessions.length, 1);
  assert.equal(fixture.writes.filter((write) => write.table === "visitorDailySessions").length, 1);
  await heartbeat._handler(ctx, { ...args, country: "Maroc" });
  assert.equal(fixture.writes.filter((write) => write.table === "visitorDailySessions" && write.type === "patch").length, 1);
  assert.equal(fixture.rows.visitorDailySessions[0].country, "Maroc");
  assert.deepEqual(missingVisitorMetadata({ city: "Agadir" }, { city: "Casablanca" }), {});
  assert.ok(ONLINE_THRESHOLD_MS > HEARTBEAT_INTERVAL_MS * 2);
});

test("live presence reads only active sessions and their suppliers", async () => {
  const fixture = database({ presenceSessions: [
    { _id: "v1", sessionKey: "visitor1", kind: "visitor", lastSeenAt: 990_000, path: "/blog", deviceType: "mobile", countryCode: "MA", city: "Agadir" },
    { _id: "old", sessionKey: "oldvisitor", kind: "visitor", lastSeenAt: 100, path: "/old" },
    { _id: "s1", sessionKey: "supplier1", kind: "supplier", supplierId: "supplier1", lastSeenAt: 999_000 },
  ], suppliers: [{ _id: "supplier1", name: "Supplier", city: "Agadir" }] });
  const result = await readLivePresence({ db: fixture.db }, 1_000_000);
  assert.deepEqual(result.online, { visitors: 1, suppliers: 1, staff: 0, mobile: 1, desktop: 0 });
  assert.deepEqual(result.topVisitorPages, [{ path: "/blog", count: 1 }]);
  assert.equal(result.onlineSuppliers[0].name, "Supplier");
  assert.ok(fixture.reads.every((table) => table === "presenceSessions"));
});

test("live-presence endpoint rejects unauthenticated access before reading presence", async () => {
  const fixture = database();
  await assert.rejects(livePresence._handler({ db: fixture.db, auth: { getUserIdentity: async () => null } }, { asOf: Date.now() }), /Accès refusé/);
  assert.deepEqual(fixture.reads, []);
});

test("recovery copy restores all 34 public guides with the released content", () => {
  const posts = mergeBlogLists(blogPosts, backup.map(convexToDisplay));
  assert.equal(posts.length, 34);
  for (const post of posts) {
    assert.equal(publicBlogFingerprint(post), publication[post.slug].fingerprint, post.slug);
  }
  for (const row of backup) {
    assert.ok(!("markdown" in row));
    assert.ok(!("secret" in row));
    assert.ok(!("status" in row));
  }
});
