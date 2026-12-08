import { billingDate, monthlyPeriodsThrough } from "./recurring-commissions";

/** User-requested reporting restart. This never changes orders, quotes or payments. */
export const COMMISSION_REPORTING_RESET_AT = Date.parse("2026-12-06T14:16:06Z");
export const COMMISSION_REPORTING_RESET_DATE = billingDate(COMMISSION_REPORTING_RESET_AT);
export type CommissionReportingScope = "all" | "current" | "legacy";

export function isCurrentCommissionPeriod(periodDate: string, recordedAt: number) {
  // An existing order's anniversary on the restart day belongs to the old history.
  // A newly recorded order can earn its first commission later on that same day.
  return periodDate > COMMISSION_REPORTING_RESET_DATE ||
    periodDate === COMMISSION_REPORTING_RESET_DATE && recordedAt >= COMMISSION_REPORTING_RESET_AT;
}

export function monthlyPeriodsSinceReset(startDate: string, endDate: string | null, throughDate: string, recordedAt: number) {
  if (throughDate < COMMISSION_REPORTING_RESET_DATE) return 0;
  const total = monthlyPeriodsThrough(startDate, endDate, throughDate);
  let previous = monthlyPeriodsThrough(startDate, endDate, COMMISSION_REPORTING_RESET_DATE);
  if (startDate === COMMISSION_REPORTING_RESET_DATE && recordedAt >= COMMISSION_REPORTING_RESET_AT && previous > 0) previous -= 1;
  return Math.max(0, total - previous);
}
