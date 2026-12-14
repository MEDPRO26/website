import { parseDurationDays, parseDesiredDateRangeToIso } from "./order-scheduling";
import { monthlyPeriodsThrough, validBillingDate } from "./recurring-commissions";

export type RentalCommissionFrequency = "daily" | "monthly" | "hourly" | "flat";
export type RentalCommissionQuote = {
  commissionAmount?: number;
  commissionFrequency?: RentalCommissionFrequency;
  commissionDailyDays?: number;
  commissionHourlyHours?: number;
  status?: string;
};

/** Only new quotes infer a daily default. Saved legacy quotes keep their monthly rate. */
export function defaultRentalCommissionFrequency(
  duration?: string,
  quote?: RentalCommissionQuote | null,
  preferred?: RentalCommissionFrequency,
): RentalCommissionFrequency {
  if (quote?.commissionFrequency) return quote.commissionFrequency;
  if (quote && (quote.status === "submitted" || quote.status === undefined)) return "monthly";
  if (preferred) return preferred;
  const days = parseDurationDays(duration);
  return days !== null && days < 30 ? "daily" : "monthly";
}

/** The saved day count fixes the agreed fee to this quote's confirmed rental period. */
export function declaredCommissionTotal(quote: RentalCommissionQuote) {
  const rate = quote.commissionAmount ?? 0;
  if (quote.commissionFrequency === "hourly") {
    const hours = quote.commissionHourlyHours;
    if (typeof hours !== "number" || !Number.isFinite(hours) || hours <= 0) throw new Error("Indiquez un nombre d’heures confirmé valide pour l’honoraire horaire.");
    return rentalRateTotal(rate, hours);
  }
  if (quote.commissionFrequency !== "daily") return rate;
  const days = quote.commissionDailyDays;
  if (typeof days !== "number" || !Number.isSafeInteger(days) || days <= 0) {
    throw new Error("Indiquez une durée de location valide pour l’honoraire journalier.");
  }
  const total = Math.round(rate * days * 100) / 100;
  if (!Number.isFinite(total) || total < 0) throw new Error("Indiquez un honoraire journalier valide.");
  return total;
}

export function formatRentalCommissionRate(amount: number, frequency: RentalCommissionFrequency) {
  if (frequency === "flat") return `${amount.toLocaleString("fr-FR")} DH (forfait unique)`;
  return `${amount.toLocaleString("fr-FR")} DH / ${frequency === "hourly" ? "heure" : frequency === "daily" ? "jour" : "mois"}`;
}


/** Both the rental line and S2MBO fee use the same confirmed quantity. */
export function rentalRateTotal(rate: number, quantity: number) {
  if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Indiquez un tarif et une durée de location valides.");
  }
  const total = Math.round(rate * quantity * 100) / 100;
  if (!Number.isFinite(total)) throw new Error("Le montant de la location est invalide.");
  return total;
}


/** Keep the existing monthly-anniversary rule: a recorded end date stops billing from that date. */
export function rentalBillingPeriod(duration?: string, desiredDate?: string, fallbackStart?: string) {
  const range = parseDesiredDateRangeToIso(desiredDate);
  const startDate = range.from || fallbackStart;
  if (!startDate || !validBillingDate(startDate)) return null;
  if (range.to && (!validBillingDate(range.to) || range.to < startDate)) throw new Error("La période de location est invalide.");
  const days = parseDurationDays(duration);
  const [year, month, day] = startDate.split("-").map(Number);
  const dayAfter = (count: number) => new Date(Date.UTC(year, month - 1, day + count)).toISOString().slice(0, 10);
  const endDate = range.to && range.to !== startDate ? range.to : days ? dayAfter(days) : range.to === startDate ? dayAfter(1) : null;
  return {startDate, endDate};
}

export function rentalBillingQuantityForOrder(frequency: RentalCommissionFrequency, duration?: string, desiredDate?: string, fallbackStart?: string) {
  if (frequency === "hourly" || frequency === "flat") throw new Error("Le tarif horaire est réservé aux prestations avec un nombre d’heures confirmé.");
  const days = parseDurationDays(duration, desiredDate);
  if (frequency === "daily") {
    if (!days || !Number.isSafeInteger(days)) throw new Error("Indiquez une durée de location valide pour le tarif journalier.");
    return days;
  }
  const period = rentalBillingPeriod(duration, desiredDate, fallbackStart);
  if (period?.endDate) return Math.max(1, monthlyPeriodsThrough(period.startDate, period.endDate, period.endDate));
  // A monthly rental without a confirmed end is quoted for its first month.
  return days ? Math.ceil(days / 30) : 1;
}
