import test from "node:test";
import assert from "node:assert/strict";
import { getFunctionName } from "convex/server";
import { preview, scan, claim, recordChannel, finish, recover, deliver, checkDue } from "../convex/commissionReminders.ts";
import { commissionReminderEmail, commissionReminderLinks } from "../convex/lib/commissionReminderMessage.ts";
import { sendCommissionReminder } from "../convex/email.ts";

const NOW = Date.parse("2026-12-14T08:00:00Z");
const START = Date.parse("2026-12-08T08:00:00Z");
const base = () => ({
  orders: [{ _id: "o1", supplierId: "s1", ref: "S2M-2026-0420", type: "Location matériel médical", status: "terminee", updatedAt: START }],
  orderSupplierQuotes: [{ _id: "q1", orderId: "o1", supplierId: "s1", status: "submitted", basePrice: 1500, deliveryFee: 0, installFee: 0, otherFee: 0, commissionPct: 0, commissionAmount: 150, commissionFrequency: "monthly", commissionMonthlyPeriods: 3, commissionRecurringStartDate: "2026-12-08", createdAt: START, submittedAt: START }],
  suppliers: [{ _id: "s1", name: "Partenaire test", type: "Location", partnerKind: "materiel", status: "actif", email: "partner@example.test" }],
  orderCommissionPayments: [], commissionReminders: [], supplierNotifications: [],
});

function fixture(t, rows = base()) {
  let now = NOW, serial = 0;
  t.mock.method(Date, "now", () => now);
  process.env.ENABLE_COMMISSION_REMINDERS = "true";
  process.env.ENABLE_BACKGROUND_JOBS = "true";
  const jobs = [], mutations = [], queries = [];
  const db = {
    query(table) {
      queries.push(table);
      const predicates = [];
      const index = {
        eq(k, v) { predicates.push(r => r[k] === v); return index; },
        lte(k, v) { predicates.push(r => r[k] <= v); return index; },
      };
      const values = () => (rows[table] ?? []).filter(r => predicates.every(p => p(r)));
      const query = {
        withIndex(_name, filter) { filter(index); return query; },
        async unique() { const r = values(); assert.ok(r.length <= 1); return r[0] ?? null; },
        async take(n) { return values().slice(0, n); },
        async paginate({ cursor, numItems }) {
          const start = cursor ? Number(cursor) : 0, all = values(), end = start + numItems;
          return { page: all.slice(start, end), isDone: end >= all.length, continueCursor: String(end) };
        },
      };
      return query;
    },
    async get(id) { return Object.values(rows).flat().find(r => r._id === id) ?? null; },
    async insert(table, data) { const id = `${table}-${++serial}`; (rows[table] ??= []).push({ ...data, _id: id }); mutations.push({ table, id }); return id; },
    async patch(id, data) { const r = await db.get(id); assert.ok(r); Object.assign(r, data); mutations.push({ id }); },
  };
  const ctx = { db, scheduler: { async runAfter(delay, fn, args) { jobs.push({ delay, name: getFunctionName(fn), args }); return `job-${jobs.length}`; } } };
  return { rows, ctx, jobs, mutations, queries, setNow(value) { now = value; } };
}

const scanArgs = { cursor: null, asOf: NOW };
async function queued(f) {
  await scan._handler(f.ctx, scanArgs);
  assert.equal(f.rows.commissionReminders.length, 1);
  return f.rows.commissionReminders[0];
}

test("one durable reminder and inbox entry per due installment, with correct monthly rate", async t => {
  const f = fixture(t), job = await queued(f);
  assert.equal(job.amount, 150); // Not 150 × 3 planned months.
  assert.equal((await scan._handler(f.ctx, scanArgs)).queued, 0);
  const first = await claim._handler(f.ctx, { id: job._id });
  assert.equal(first.periodDate, "2026-12-08");
  assert.equal(first.email, "partner@example.test");
  assert.equal(f.rows.supplierNotifications.length, 1);
  assert.match(first.loginUrl, /\/fournisseurs\?next=/);
  assert.equal(new URL(first.loginUrl).searchParams.get("next"), "/supplier/commissions?month=2026-12");
  assert.equal(await claim._handler(f.ctx, { id: job._id }), null); // Active lease.
  await recordChannel._handler(f.ctx, { id: job._id, attempt: 1, channel: "email", state: "sent" });
  await recordChannel._handler(f.ctx, { id: job._id, attempt: 1, channel: "push", state: "sent" });
  await finish._handler(f.ctx, { id: job._id, attempt: 1 });
  assert.equal(job.state, "complete");
  f.setNow(NOW + 86_400_000);
  assert.equal(await claim._handler(f.ctx, { id: job._id }), null);
  assert.equal(f.rows.supplierNotifications.length, 1);
  // Reminder creation never modifies the financial records.
  assert.ok(f.mutations.every(m => !["orders", "orderSupplierQuotes", "orderCommissionPayments"].includes(m.table)));
});

test("paid, future, stopped, ended, cancelled, inactive, unassigned and nonrecurring entries are excluded", async t => {
  const cases = [
    r => { r.orderSupplierQuotes[0].commissionPaidAt = NOW; },
    r => { r.orderCommissionPayments.push({ quoteId: "q1", periodMonth: "2026-12", paidAt: NOW }); },
    r => { r.orderSupplierQuotes[0].commissionRecurringStartDate = "2026-12-15"; },
    r => { r.orderSupplierQuotes[0].commissionRecurringEndDate = "2026-12-06"; },
    r => { r.orderSupplierQuotes[0].commissionRecurringEndDate = "2026-12-14"; },
    r => { r.orders[0].status = "annulee"; },
    r => { r.orders[0].status = "nouvelle"; },
    r => { r.orders[0].supplierId = "another-partner"; },
    r => { r.suppliers[0].status = "inactif"; },
    r => { r.suppliers[0].profileComplete = false; },
    r => { r.orderSupplierQuotes[0].status = "draft"; },
    r => { r.orderSupplierQuotes[0].commissionAmount = 0; },
    r => { r.orders[0].type = "Vente matériel médical"; },
    ...["daily", "hourly", "flat"].map(frequency => r => { r.orders[0].type = "Service à domicile"; r.orderSupplierQuotes[0].commissionFrequency = frequency; }),
  ];
  const f = fixture(t);
  for (const change of cases) {
    const rows = base(); change(rows);
    Object.assign(f.rows, rows);
    assert.equal((await scan._handler(f.ctx, scanArgs)).queued, 0);
    assert.equal(f.rows.commissionReminders.length, 0);
  }
});

test("legacy reset scope and initial paid flag never suppress later unpaid months", async t => {
  const rows = base(); rows.orderSupplierQuotes[0].createdAt = Date.parse("2026-11-06T08:00:00Z");
  rows.orderSupplierQuotes[0].submittedAt = NOW; // Resubmission must not reset historical scope.
  rows.orderSupplierQuotes[0].commissionRecurringStartDate = "2026-11-06";
  const f = fixture(t, rows);
  assert.equal((await preview._handler(f.ctx, scanArgs)).eligible, 0); // Dec 6 before reporting restart.
  rows.orderSupplierQuotes[0].commissionRecurringStartDate = "2026-11-08";
  rows.orderSupplierQuotes[0].commissionPaidAt = START;
  assert.equal((await preview._handler(f.ctx, scanArgs)).eligible, 1);
  assert.equal(f.mutations.length, 0);
  rows.orderCommissionPayments.push({ quoteId: "q1", periodMonth: "2026-12", paidAt: NOW, voidedAt: NOW });
  assert.equal((await preview._handler(f.ctx, scanArgs)).eligible, 1); // Voided payment is unpaid.
});

test("payments, stopped periods and changed assignment after enqueue cancel before sending", async t => {
  const f = fixture(t);
  for (const change of [
    r => r.orderCommissionPayments.push({ quoteId: "q1", periodMonth: "2026-12", paidAt: NOW }),
    r => { r.orderSupplierQuotes[0].commissionRecurringEndDate = "2026-12-10"; },
    r => { r.orders[0].supplierId = "someone-else"; },
    r => { r.orderSupplierQuotes[0].commissionAmount = 999; },
  ]) {
    Object.assign(f.rows, base());
    const job = await queued(f); change(f.rows);
    assert.equal(await claim._handler(f.ctx, { id: job._id }), null);
    assert.equal(job.state, "cancelled");
    assert.equal(f.rows.supplierNotifications.length, 0);
  }
});

test("prestataire reminders route to their portal; new month and short-month anniversaries remain independent", async t => {
  const f = fixture(t); f.rows.suppliers[0].partnerKind = "soins"; f.rows.orders[0].type = "Service à domicile";
  f.rows.orderSupplierQuotes[0].commissionRecurringStartDate = "2026-12-31";
  f.setNow(Date.parse("2027-02-28T08:00:00Z"));
  await scan._handler(f.ctx, { cursor: null, asOf: Date.now() });
  const first = f.rows.commissionReminders[0];
  const result = await claim._handler(f.ctx, { id: first._id });
  assert.equal(result.periodDate, "2027-02-28");
  assert.match(result.loginUrl, /\/prestataires\?next=/);
  assert.equal(new URL(result.loginUrl).searchParams.get("next"), "/prestataire/commissions?month=2027-02");
  f.setNow(Date.parse("2027-03-31T08:00:00Z"));
  await scan._handler(f.ctx, { cursor: null, asOf: Date.now() });
  assert.deepEqual(f.rows.commissionReminders.map(j => j.periodDate), ["2027-02-28", "2027-03-31"]);
});

test("bounded paginated scanning and opt-in prevent development sends", async t => {
  const f = fixture(t);
  f.rows.orderSupplierQuotes = Array.from({ length: 120 }, (_, i) => ({ ...f.rows.orderSupplierQuotes[0], _id: `q${i}` }));
  assert.deepEqual(await preview._handler(f.ctx, scanArgs), { checked: 50, eligible: 50, queued: 0, cursor: "50" });
  assert.equal(f.jobs.length, 0); assert.equal(f.mutations.length, 0);
  assert.equal((await scan._handler(f.ctx, scanArgs)).queued, 50);
  assert.ok(f.jobs.some(j => j.name === "commissionReminders:scan" && j.args.cursor === "50"));
  process.env.ENABLE_COMMISSION_REMINDERS = "false";
  const jobsBefore = f.jobs.length;
  await checkDue._handler(f.ctx, {}); await recover._handler(f.ctx, {});
  assert.equal((await scan._handler(f.ctx, { cursor: "50", asOf: NOW })).checked, 0);
  assert.equal(await claim._handler(f.ctx, { id: f.rows.commissionReminders[0]._id }), null);
  assert.equal(f.jobs.length, jobsBefore);
});

test("independent channel retries never resend a successful email or duplicate the inbox notification", async t => {
  const f = fixture(t), job = await queued(f), sends = [];
  let pushWorks = false;
  const handlers = { claim, recordChannel, finish };
  const actionCtx = {
    runMutation(fn, args) { return handlers[getFunctionName(fn).split(":")[1]]._handler(f.ctx, args); },
    async runAction(fn, args) {
      const name = getFunctionName(fn); sends.push({ name, args });
      return name === "email:sendCommissionReminder" ? { sent: true, dev: false } : { sent: pushWorks ? 1 : 0, failed: pushWorks ? 0 : 1, total: 1 };
    },
  };
  await deliver._handler(actionCtx, { id: job._id });
  assert.equal(job.emailState, "sent"); assert.equal(job.pushState, "pending"); assert.equal(job.state, "pending");
  assert.equal(f.rows.supplierNotifications.length, 1);
  assert.match(sends[0].args.idempotencyKey, /^commission-reminder\//);
  f.setNow(job.nextAttemptAt); pushWorks = true;
  await deliver._handler(actionCtx, { id: job._id });
  assert.equal(job.state, "complete");
  assert.equal(sends.filter(s => s.name.startsWith("email:")).length, 1);
  assert.equal(sends.filter(s => s.name.startsWith("webPush:")).length, 2);
  assert.equal(f.rows.supplierNotifications.length, 1);
});

test("no email or mobile subscription still produces an inbox reminder without falsely marking external delivery", async t => {
  const f = fixture(t); delete f.rows.suppliers[0].email;
  const job = await queued(f);
  const handlers = { claim, recordChannel, finish };
  let pushes = 0;
  await deliver._handler({
    runMutation(fn, args) { return handlers[getFunctionName(fn).split(":")[1]]._handler(f.ctx, args); },
    async runAction(fn) { assert.equal(getFunctionName(fn), "webPush:sendToSupplier"); pushes++; return { sent: 0, failed: 0, total: 0 }; },
  }, { id: job._id });
  assert.equal(pushes, 1); assert.equal(job.state, "complete");
  assert.equal(job.emailState, "skipped"); assert.equal(job.pushState, "skipped");
  assert.equal(f.rows.supplierNotifications.length, 1);
});

test("expired worker leases recover with frozen email data and bounded attempts", async t => {
  const f = fixture(t), job = await queued(f);
  const first = await claim._handler(f.ctx, { id: job._id });
  f.rows.suppliers[0].name = "Renamed partner";
  f.setNow(job.nextAttemptAt);
  await recover._handler(f.ctx, {});
  assert.ok(f.jobs.some(j => j.name === "commissionReminders:deliver" && j.args.id === job._id));
  const second = await claim._handler(f.ctx, { id: job._id });
  assert.equal(second.supplierName, first.supplierName);
  await recordChannel._handler(f.ctx, { id: job._id, attempt: 1, channel: "email", state: "sent" });
  assert.equal(job.emailState, "pending"); // Stale worker cannot overwrite new attempt state.
  for (let attempt = 2; attempt <= 4; attempt++) {
    await finish._handler(f.ctx, { id: job._id, attempt });
    if (attempt < 4) { f.setNow(job.nextAttemptAt); await claim._handler(f.ctx, { id: job._id }); }
  }
  assert.equal(job.state, "failed");
  assert.equal(f.rows.supplierNotifications.length, 1);
  assert.equal((await scan._handler(f.ctx, scanArgs)).queued, 0);
});

test("retry expires before provider's 24-hour idempotency window", async t => {
  const f = fixture(t), job = await queued(f);
  await claim._handler(f.ctx, { id: job._id });
  f.setNow(NOW + 23 * 3600_000);
  assert.equal(await claim._handler(f.ctx, { id: job._id }), null);
  assert.equal(job.state, "failed");
});

test("email escapes dynamic text/links and uses Resend idempotency on retries", async t => {
  fixture(t);
  const email = commissionReminderEmail({ supplierName: '<script>"x"</script>', orderRef: "A&B", periodDate: "2026-12-08", amount: 150, loginUrl: 'https://example.test/?a=1&b="x"' });
  assert.ok(!email.html.includes("<script>"));
  assert.match(email.html, /&lt;script&gt;/); assert.match(email.html, /A&amp;B/);
  assert.match(email.html, /a=1&amp;b=&quot;x&quot;/);
  const oldKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "test-key";
  t.after(() => { if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey; });
  let request;
  t.mock.method(globalThis, "fetch", async (url, options) => { request = { url, options }; return new Response(JSON.stringify({ id: "email1" }), { status: 200 }); });
  const args = { to: "partner@example.test", supplierName: "Test", orderRef: "REF", periodDate: "2026-12-08", amount: 150, loginUrl: commissionReminderLinks("soins", "2026-12-08", "https://www.s2mbo.com").loginUrl, idempotencyKey: "commission-reminder/job1" };
  assert.equal((await sendCommissionReminder._handler({}, args)).sent, true);
  assert.equal(request.options.headers["Idempotency-Key"], args.idempotencyKey);
  assert.equal(JSON.parse(request.options.body).to, args.to);
  t.mock.method(globalThis, "fetch", async () => new Response("rate limited", { status: 429 }));
  await assert.rejects(sendCommissionReminder._handler({}, args), /429/);
});


test("ambiguous email failures retry with the same key while successful push is not resent", async t => {
  const f = fixture(t), job = await queued(f), sends = [];
  let emailWorks = false;
  const handlers = { claim, recordChannel, finish };
  const actionCtx = {
    runMutation(fn, args) { return handlers[getFunctionName(fn).split(":")[1]]._handler(f.ctx, args); },
    async runAction(fn, args) {
      const name = getFunctionName(fn); sends.push({ name, args });
      if (name === "email:sendCommissionReminder") {
        if (!emailWorks) throw new Error("network timeout after provider accepted message");
        return { sent: true, dev: false };
      }
      return { sent: 1, failed: 0, total: 1 };
    },
  };
  t.mock.method(console, "warn", () => {});
  await deliver._handler(actionCtx, { id: job._id });
  assert.equal(job.emailState, "pending"); assert.equal(job.pushState, "sent");
  f.setNow(job.nextAttemptAt); emailWorks = true;
  await deliver._handler(actionCtx, { id: job._id });
  const emails = sends.filter(s => s.name.startsWith("email:"));
  assert.equal(emails.length, 2);
  assert.deepEqual(emails[0].args, emails[1].args);
  assert.equal(sends.filter(s => s.name.startsWith("webPush:")).length, 1);
  assert.equal(job.state, "complete");
});

test("a settlement during delivery retry cancels remaining channels; background-jobs off gates all sends", async t => {
  const f = fixture(t), job = await queued(f);
  await claim._handler(f.ctx, { id: job._id });
  await finish._handler(f.ctx, { id: job._id, attempt: 1 });
  f.rows.orderCommissionPayments.push({ quoteId: "q1", periodMonth: "2026-12", paidAt: NOW });
  f.setNow(job.nextAttemptAt);
  assert.equal(await claim._handler(f.ctx, { id: job._id }), null);
  assert.equal(job.state, "cancelled");
  process.env.ENABLE_BACKGROUND_JOBS = "false";
  const before = f.jobs.length;
  await checkDue._handler(f.ctx, {}); await recover._handler(f.ctx, {});
  assert.equal(f.jobs.length, before);
  assert.equal((await scan._handler(f.ctx, scanArgs)).queued, 0);
});
