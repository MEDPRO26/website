import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Hosted development copies used to run production housekeeping all month.
// Set ENABLE_BACKGROUND_JOBS=false on development; production stays enabled by default.
const runBackgroundJobs = process.env.ENABLE_BACKGROUND_JOBS !== "false";

if (runBackgroundJobs) {
crons.daily(
  "rental ending reminders",
  { hourUTC: 8, minuteUTC: 0 },
  internal.rentalReminders.checkEndingRentals
);

crons.interval(
  "expire stale supplier assignments",
  { minutes: 1 },
  internal.supplierTimeouts.expireStaleAssignments
);

crons.interval(
  "cleanup stale presence sessions",
  { hours: 1 },
  internal.presence.cleanupStaleSessions
);

}

// Opt-in separately from existing housekeeping. Never enable on a copy with real contacts.
if (runBackgroundJobs && process.env.ENABLE_COMMISSION_REMINDERS === "true") {
  crons.daily("monthly commission due reminders", { hourUTC: 8, minuteUTC: 0 }, internal.commissionReminders.checkDue);
  crons.interval("recover commission reminder deliveries", { minutes: 15 }, internal.commissionReminders.recover);
}

export default crons;
