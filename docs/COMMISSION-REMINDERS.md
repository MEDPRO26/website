# Monthly commission reminders

Fournisseurs and prestataires receive one reminder per unpaid monthly quote anniversary:
an in-app notification, email via the existing Resend sender, and Web Push to their subscribed devices.
No SMS or WhatsApp is sent. Mobile alerts require the partner to enable push notifications;
email uses the business contact stored on the supplier record. Missing email/subscription is recorded
as skipped, never as successfully delivered. The in-app notification is still available.

## Eligibility and timing

- Scan submitted quotes daily at **08:00 UTC** (09:00 Casablanca outside its seasonal clock change),
  in indexed pages of 50. Catch up only the current month's unpaid anniversary, never past months.
- Match the existing monthly schedule, exclusive end date, saved payments, initial legacy paid flag,
  monthly amount, and current reporting scope. The stable quote creation date defines reporting scope.
- Require a completed order still assigned to that active, onboarded partner. Skip cancelled, stopped,
  ended, future and paid periods, zero fees, daily/hourly/forfait fees and sales.
- Revalidate on every delivery attempt. Stopped legacy quotes ending 2026-12-06 stay excluded.
- Links go through the correct partner login and open Honoraires with `?month=YYYY-MM`.
  A reminder does not mark a commission paid and never initiates a debit.

## Enable / pause

`ENABLE_COMMISSION_REMINDERS=true` opts in on the intended **production Convex deployment**.
`ENABLE_BACKGROUND_JOBS=false` disables it along with existing background jobs.
Keep `ENABLE_COMMISSION_REMINDERS=false` on development copies with real contacts.

Deploy Convex after setting the flag so cron definitions are registered with the intended config.
Deploy the backend before the frontend. Verify `RESEND_API_KEY`, the existing verified `EMAIL_FROM`,
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and the production `SITE_URL` without logging their values.
Do not invoke `checkDue` to test against real partner contacts: it enqueues actual sends.

For a safe dry inspection, `commissionReminders:preview` is an **internal read-only query** taking
`{ "cursor": null, "asOf": <timestamp in milliseconds> }`. Follow its returned cursor to inspect all
pages. It returns only checked/eligible counts and a cursor; it never writes or sends.

## Delivery reliability

`commissionReminders` is an internal durable outbox indexed by quote + period date.
Convex transactions deduplicate concurrent scans and serialize delivery claims with a five-minute
lease. Email/push channel outcomes persist independently, preventing a successful channel from being
resent on the next attempt. The inbox notification is inserted once. Push retries use the same tag;
email retries use the same Resend idempotency key and frozen payload.

Failed channels retry after 5 minutes, 30 minutes and 2 hours, at most four attempts. A 15-minute
indexed recovery job recovers expired leases or failed scheduled actions. Network requests have a
20-second timeout. Retries stop before Resend's 24-hour key retention window (23-hour hard limit).
If an installment is paid/stopped/reassigned/repriced before a retry, the outbox record is cancelled.
No daily repeat reminder is created for a completed, cancelled or failed record for that installment.

Inspect `state=failed` and pending channel states in the Convex dashboard to diagnose provider
configuration or delivery issues. Preserve these rows for deduplication; blindly deleting/replaying
them can resend a reminder. A successful push result means acceptance by a push service, not proof
the partner saw it. Email provider acceptance likewise does not prove inbox delivery.

## Verification

Run `node --import ./tests/register-typescript.mjs --test tests/*.test.mjs`, `npx tsc --noEmit`,
`npm run build`, then `npx convex dev --once --typecheck enable` with development sending disabled.
Tests mock providers and exercise period boundaries, payment/end races, ownership, deduplication,
independent retries, recovery, missing channels, correct portal/month links, escaping and idempotency.
