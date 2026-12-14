import { isLocationOrderType, isServiceOrderType, parseDesiredDateRangeToIso } from "./order-scheduling";

import type { RentalCommissionQuote } from "./rental-commission";

export function commissionFrequency(type: string, quote?: RentalCommissionQuote) {
  if (isServiceOrderType(type) && quote?.commissionFrequency === "flat") return "flat" as const;
  if (isServiceOrderType(type) && quote?.commissionFrequency === "hourly") return "hourly" as const;
  if ((isLocationOrderType(type) || isServiceOrderType(type)) && quote?.commissionFrequency === "daily") return "daily" as const;
  return isLocationOrderType(type) || isServiceOrderType(type) ? "monthly" as const : "once" as const;
}

export function billingDate(timestamp: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit" }).format(timestamp);
}

export function validBillingDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year,month,day] = value.split("-").map(Number);
  const d = new Date(Date.UTC(year,month-1,day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month-1 && d.getUTCDate() === day;
}

export function validBillingMonth(value: string) { return /^\d{4}-\d{2}$/.test(value) && validBillingDate(value+"-01"); }

export type RecurringOrder = { type: string; desiredDate?: string; rentalStartAt?: number; rentalEndAt?: number; status: string; updatedAt: number };
export type RecurringQuote = { commissionRecurringStartDate?: string; commissionRecurringEndDate?: string | null; submittedAt?: number; createdAt: number };

/** Dates explicitly confirmed on the order take precedence over the legacy quote date. */
export function recurringSchedule(order: RecurringOrder, quote: RecurringQuote) {
  const desired = parseDesiredDateRangeToIso(order.desiredDate);
  const explicitStart = quote.commissionRecurringStartDate ?? (order.rentalStartAt ? billingDate(order.rentalStartAt) : desired.from || null);
  const startDate = explicitStart ?? billingDate(quote.submittedAt ?? quote.createdAt);
  let endDate = quote.commissionRecurringEndDate !== undefined ? quote.commissionRecurringEndDate : (order.rentalEndAt ? billingDate(order.rentalEndAt) : desired.to && desired.to !== desired.from ? desired.to : null);
  if (order.status === "annulee") {
    const cancelled = billingDate(order.updatedAt);
    if (!endDate || cancelled < endDate) endDate = cancelled;
  }
  return { startDate, endDate, inferredStart: explicitStart === null };
}

/** One billing anniversary per calendar month, clamped for short months. End is exclusive. */
export function monthlyPeriod(startDate: string, endDate: string | null, month: string) {
  if (!validBillingDate(startDate) || !validBillingMonth(month) || month < startDate.slice(0,7)) return null;
  const [year,m] = month.split("-").map(Number);
  const day = Math.min(Number(startDate.slice(8)), new Date(Date.UTC(year,m,0)).getUTCDate());
  const periodDate = `${month}-${String(day).padStart(2,"0")}`;
  if (endDate && periodDate >= endDate) return null;
  return periodDate;
}

export function monthlyPaymentState(periodDate: string, startDate: string, paidAt: number | undefined, payment: { paidAt: number; voidedAt?: number } | undefined, today: string) {
  // The old paid flag proves the initial commission only; it never pays every future month.
  if (payment && !payment.voidedAt || periodDate === startDate && paidAt) return "paid" as const;
  return periodDate > today ? "upcoming" as const : "due" as const;
}


/** Count accrued monthly anniversaries through today, independently of the viewed month. */
export function monthlyPeriodsThrough(startDate: string, endDate: string | null, throughDate: string) {
  if (!validBillingDate(startDate) || !validBillingDate(throughDate) || endDate !== null && !validBillingDate(endDate)) return 0;
  let lastDate = throughDate;
  if (endDate !== null && endDate <= lastDate) {
    const [year, month, day] = endDate.split("-").map(Number);
    lastDate = new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
  }
  if (lastDate < startDate) return 0;
  const [startYear, startMonth] = startDate.split("-").map(Number);
  const [lastYear, lastMonth] = lastDate.split("-").map(Number);
  let elapsedMonths = (lastYear - startYear) * 12 + lastMonth - startMonth;
  const anniversary = monthlyPeriod(startDate, null, lastDate.slice(0, 7));
  if (anniversary !== null && anniversary > lastDate) elapsedMonths -= 1;
  return Math.max(0, elapsedMonths + 1);
}
