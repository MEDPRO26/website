import { billingDate, monthlyPeriodsThrough } from "./recurring-commissions";

/** User-requested reporting restart. This never changes orders, quotes or payments. */
export const COMMISSION_REPORTING_RESET_AT = Date.parse("2026-12-06T14:16:06Z");
export const COMMISSION_REPORTING_RESET_DATE = billingDate(COMMISSION_REPORTING_RESET_AT);
export type CommissionReportingScope = "all" | "current" | "legacy";

export function isCurrentCommissionPeriod(periodDate: string, recordedAt: number) {
  // New quotes belong to the current report even when their confirmed start is backdated.
  // For older quotes, keep only anniversaries after the restart and retain old history.
  return recordedAt >= COMMISSION_REPORTING_RESET_AT || periodDate > COMMISSION_REPORTING_RESET_DATE;
}

export function monthlyPeriodsSinceReset(startDate: string, endDate: string | null, throughDate: string, recordedAt: number) {
  if (throughDate < COMMISSION_REPORTING_RESET_DATE) return 0;
  const total = monthlyPeriodsThrough(startDate, endDate, throughDate);
  if (recordedAt >= COMMISSION_REPORTING_RESET_AT) return total;
  const previous = monthlyPeriodsThrough(startDate, endDate, COMMISSION_REPORTING_RESET_DATE);
  return Math.max(0, total - previous);
}
