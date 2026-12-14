import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { billingDate, commissionFrequency, monthlyPaymentState, monthlyPeriod, recurringSchedule, validBillingDate } from "../lib/crm/recurring-commissions";
import { isCurrentCommissionPeriod } from "../lib/crm/commission-reporting";
import { resolveSupplierPartnerKind } from "../lib/supplier-activity-types";
import { getQuotePricing } from "./lib/quotePricing";
import { isSupplierProfileComplete } from "./lib/supplierProfile";
import { siteUrl } from "./lib/siteUrl";
import { commissionReminderLinks, commissionReminderText } from "./lib/commissionReminderMessage";

const BATCH = 50;
const LEASE_MS = 5 * 60_000;
const MAX_ATTEMPTS = 4;
// Opt-in protects hosted development copies from notifying real partner contacts.
function enabled() { return process.env.ENABLE_BACKGROUND_JOBS !== "false" && process.env.ENABLE_COMMISSION_REMINDERS === "true"; }
function todayAt(asOf: number) {
  if (!Number.isFinite(asOf) || !Number.isFinite(new Date(asOf).getTime())) throw new Error("Date invalide.");
  const today = billingDate(asOf);
  if (!validBillingDate(today)) throw new Error("Date invalide.");
  return today;
}

/** Same anniversary/payment rules as the reports; never backfill historical months. */
export async function dueCommission(ctx: Pick<QueryCtx, "db">, quote: Doc<"orderSupplierQuotes">, today: string) {
  if (quote.status !== "submitted" || quote.commissionFrequency && quote.commissionFrequency !== "monthly") return null;
  const order = await ctx.db.get(quote.orderId);
  if (!order || order.status !== "terminee" || order.supplierId !== quote.supplierId || commissionFrequency(order.type, quote) !== "monthly") return null;
  const schedule = recurringSchedule(order, quote);
  if (schedule.endDate && schedule.endDate <= today) return null;
  const periodDate = monthlyPeriod(schedule.startDate, schedule.endDate, today.slice(0, 7));
  if (!periodDate || periodDate > today || !isCurrentCommissionPeriod(periodDate, quote.createdAt)) return null;
  const payment = await ctx.db.query("orderCommissionPayments")
    .withIndex("by_quoteId_periodMonth", q => q.eq("quoteId", quote._id).eq("periodMonth", periodDate.slice(0, 7))).unique();
  if (monthlyPaymentState(periodDate, schedule.startDate, quote.commissionPaidAt, payment ?? undefined, today) !== "due") return null;
  const amount = getQuotePricing(quote).commissionAmount;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const supplier = await ctx.db.get(quote.supplierId);
  if (!supplier || supplier.status !== "actif" || !isSupplierProfileComplete(supplier)) return null;
  const kind = resolveSupplierPartnerKind(supplier) ?? "materiel";
  return { order, supplier, periodDate, amount, kind };
}

const pageArgs = { cursor: v.union(v.string(), v.null()), asOf: v.number() };
const pageResult = v.object({ checked: v.number(), eligible: v.number(), queued: v.number(), cursor: v.union(v.string(), v.null()) });

/** Read-only CLI smoke check; no notifications, scheduling, or partner details. */
export const preview = internalQuery({
  args: pageArgs, returns: pageResult,
  handler: async (ctx, args) => {
    const today = todayAt(args.asOf);
    const page = await ctx.db.query("orderSupplierQuotes").withIndex("by_status", q => q.eq("status", "submitted"))
      .paginate({ cursor: args.cursor, numItems: BATCH });
    let eligible = 0;
    for (const quote of page.page) if (await dueCommission(ctx, quote, today)) eligible++;
    return { checked: page.page.length, eligible, queued: 0, cursor: page.isDone ? null : page.continueCursor };
  },
});

export const checkDue = internalMutation({
  args: {}, returns: v.null(),
  handler: async ctx => {
    if (enabled()) await ctx.scheduler.runAfter(0, internal.commissionReminders.scan, { cursor: null, asOf: Date.now() });
    return null;
  },
});

export const scan = internalMutation({
  args: pageArgs, returns: pageResult,
  handler: async (ctx, args) => {
    if (!enabled()) return { checked: 0, eligible: 0, queued: 0, cursor: null };
    const today = todayAt(args.asOf);
    const page = await ctx.db.query("orderSupplierQuotes").withIndex("by_status", q => q.eq("status", "submitted"))
      .paginate({ cursor: args.cursor, numItems: BATCH });
    let eligible = 0, queued = 0;
    for (const quote of page.page) {
      const due = await dueCommission(ctx, quote, today);
      if (!due) continue;
      eligible++;
      const existing = await ctx.db.query("commissionReminders")
        .withIndex("by_quoteId_periodDate", q => q.eq("quoteId", quote._id).eq("periodDate", due.periodDate)).unique();
      if (existing) continue;
      const now = Date.now();
      const id = await ctx.db.insert("commissionReminders", {
        quoteId: quote._id, orderId: due.order._id, supplierId: due.supplier._id,
        periodDate: due.periodDate, amount: due.amount, state: "pending", emailState: "pending", pushState: "pending",
        attempts: 0, nextAttemptAt: now, createdAt: now, updatedAt: now,
      });
      await ctx.scheduler.runAfter(queued++ * 1000, internal.commissionReminders.deliver, { id });
    }
    const cursor = page.isDone ? null : page.continueCursor;
    // Space pages to avoid a burst of messages against provider rate limits.
    if (cursor) await ctx.scheduler.runAfter(Math.max(1000, queued * 1000), internal.commissionReminders.scan, { cursor, asOf: args.asOf });
    return { checked: page.page.length, eligible, queued, cursor };
  },
});

const claimResult = v.object({
  attempt: v.number(), supplierId: v.id("suppliers"), periodDate: v.string(), amount: v.number(),
  supplierName: v.string(), orderRef: v.string(), email: v.union(v.string(), v.null()), loginUrl: v.string(),
  emailPending: v.boolean(), pushPending: v.boolean(),
});

export const claim = internalMutation({
  args: { id: v.id("commissionReminders") }, returns: v.union(claimResult, v.null()),
  handler: async (ctx, { id }) => {
    if (!enabled()) return null;
    const job = await ctx.db.get(id), now = Date.now();
    if (!job || !["pending", "processing"].includes(job.state) || job.nextAttemptAt > now) return null;
    // Resend retains idempotency keys for 24 hours. Never retry ambiguous sends after that window.
    if (job.attempts >= MAX_ATTEMPTS || job.firstAttemptAt !== undefined && now - job.firstAttemptAt >= 23 * 3600_000) {
      await ctx.db.patch(id, { state: "failed", updatedAt: now });
      return null;
    }
    const quote = await ctx.db.get(job.quoteId);
    const due = quote ? await dueCommission(ctx, quote, todayAt(now)) : null;
    if (!due || due.periodDate !== job.periodDate || due.supplier._id !== job.supplierId || due.order._id !== job.orderId || due.amount !== job.amount) {
      await ctx.db.patch(id, { state: "cancelled", updatedAt: now });
      return null;
    }
    const links = commissionReminderLinks(due.kind, job.periodDate, siteUrl());
    // Freeze email payload across retries: same idempotency key must have the same body.
    const payload = job.payload ?? {
      supplierName: due.supplier.name, orderRef: due.order.ref,
      ...(due.supplier.email?.trim() ? { email: due.supplier.email.trim() } : {}), loginUrl: links.loginUrl,
    };
    if (job.payload && job.payload.email !== (due.supplier.email?.trim() || undefined)) {
      await ctx.db.patch(id, { state: "cancelled", updatedAt: now });
      return null;
    }
    let notificationId = job.notificationId;
    if (!notificationId) {
      const text = commissionReminderText(due.order.ref, job.periodDate, due.amount);
      notificationId = await ctx.db.insert("supplierNotifications", {
        supplierId: job.supplierId, ...text, read: false, link: links.path, orderId: job.orderId, createdAt: now,
      });
    }
    const attempt = job.attempts + 1;
    await ctx.db.patch(id, {
      state: "processing", attempts: attempt, nextAttemptAt: now + LEASE_MS,
      firstAttemptAt: job.firstAttemptAt ?? now, payload, notificationId, updatedAt: now,
      ...(payload.email ? {} : { emailState: "skipped" as const }),
    });
    return { ...payload, email: payload.email ?? null, supplierId: job.supplierId, periodDate: job.periodDate, amount: job.amount,
      attempt, emailPending: Boolean(payload.email) && job.emailState === "pending", pushPending: job.pushState === "pending" };
  },
});

export const recordChannel = internalMutation({
  args: { id: v.id("commissionReminders"), attempt: v.number(), channel: v.union(v.literal("email"), v.literal("push")), state: v.union(v.literal("sent"), v.literal("skipped")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.id);
    if (job?.state === "processing" && job.attempts === args.attempt) {
      await ctx.db.patch(args.id, { [args.channel === "email" ? "emailState" : "pushState"]: args.state, updatedAt: Date.now() });
    }
    return null;
  },
});

export const finish = internalMutation({
  args: { id: v.id("commissionReminders"), attempt: v.number() }, returns: v.null(),
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.id);
    if (!job || job.state !== "processing" || job.attempts !== args.attempt) return null;
    const now = Date.now();
    const complete = job.emailState !== "pending" && job.pushState !== "pending";
    const failed = job.attempts >= MAX_ATTEMPTS;
    const delay = [5 * 60_000, 30 * 60_000, 2 * 3600_000][job.attempts - 1] ?? 2 * 3600_000;
    await ctx.db.patch(args.id, { state: complete ? "complete" : failed ? "failed" : "pending", nextAttemptAt: now + delay, updatedAt: now });
    if (!complete && !failed) await ctx.scheduler.runAfter(delay, internal.commissionReminders.deliver, { id: args.id });
    return null;
  },
});

/** Recover failed scheduled actions / expired leases. Indexed bounded reads only. */
export const recover = internalMutation({
  args: {}, returns: v.null(),
  handler: async ctx => {
    if (!enabled()) return null;
    let n = 0;
    for (const state of ["pending", "processing"] as const) {
      const jobs = await ctx.db.query("commissionReminders").withIndex("by_state_nextAttemptAt", q => q.eq("state", state).lte("nextAttemptAt", Date.now())).take(BATCH);
      for (const job of jobs) await ctx.scheduler.runAfter(n++ * 1000, internal.commissionReminders.deliver, { id: job._id });
    }
    return null;
  },
});

export const deliver = internalAction({
  args: { id: v.id("commissionReminders") }, returns: v.null(),
  handler: async (ctx, { id }) => {
    const job = await ctx.runMutation(internal.commissionReminders.claim, { id });
    if (!job) return null;
    if (job.emailPending && job.email) {
      try {
        const result = await ctx.runAction(internal.email.sendCommissionReminder, {
          to: job.email, supplierName: job.supplierName, orderRef: job.orderRef,
          periodDate: job.periodDate, amount: job.amount, loginUrl: job.loginUrl, idempotencyKey: `commission-reminder/${id}`,
        });
        if (result.sent) await ctx.runMutation(internal.commissionReminders.recordChannel, { id, attempt: job.attempt, channel: "email", state: "sent" });
      } catch { console.warn("Commission reminder email attempt failed", id); }
    }
    if (job.pushPending) {
      try {
        const text = commissionReminderText(job.orderRef, job.periodDate, job.amount);
        const result = await ctx.runAction(internal.webPush.sendToSupplier, {
          supplierId: job.supplierId, title: text.title, body: text.description, url: job.loginUrl, tag: `cr-${id}`,
        });
        if (result.sent > 0 || result.total === 0) await ctx.runMutation(internal.commissionReminders.recordChannel, {
          id, attempt: job.attempt, channel: "push", state: result.sent > 0 ? "sent" : "skipped",
        });
      } catch { console.warn("Commission reminder push attempt failed", id); }
    }
    await ctx.runMutation(internal.commissionReminders.finish, { id, attempt: job.attempt });
    return null;
  },
});
