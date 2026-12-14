import type {Doc} from "../_generated/dataModel";
import {estimatePrestationTotalHours, parseDurationDays} from "../../lib/crm/order-scheduling";
import {rentalBillingPeriod, rentalBillingQuantityForOrder, rentalRateTotal} from "../../lib/crm/rental-commission";

/** Keep the confirmed unit rates and refresh only the quantities of an unpaid active prestation. */
export function serviceQuoteForSchedule(quote: Doc<"orderSupplierQuotes">, order: Doc<"orders">) {
  const mode = quote.pricingMode;
  if (!mode || quote.unitPrice === undefined || !Number.isFinite(quote.unitPrice) || quote.unitPrice <= 0) {
    throw new Error("Ce devis ancien nécessite une correction par l’administrateur avant de modifier le planning.");
  }
  const frequency = quote.commissionFrequency ?? "monthly";
  const quantity = mode === "hour" ? estimatePrestationTotalHours(order.duration, order.desiredDate, order.slot)
    : mode === "flat" ? 1 : rentalBillingQuantityForOrder(mode === "day" ? "daily" : "monthly", order.duration, order.desiredDate);
  if (!quantity || !Number.isFinite(quantity) || quantity <= 0) throw new Error("Indiquez les heures confirmées de la prestation.");
  if (frequency === "hourly" && mode !== "hour") throw new Error("Le devis horaire doit être corrigé par l’administrateur.");
  const period = frequency === "monthly" ? rentalBillingPeriod(order.duration, order.desiredDate) : null;
  return {...quote, quantity, basePrice: rentalRateTotal(quote.unitPrice, quantity),
    commissionDailyDays: frequency === "daily" ? parseDurationDays(order.duration, order.desiredDate)! : undefined,
    commissionHourlyHours: frequency === "hourly" ? quantity : undefined,
    commissionMonthlyPeriods: frequency === "monthly" ? rentalBillingQuantityForOrder("monthly", order.duration, order.desiredDate) : undefined,
    commissionRecurringStartDate: period?.startDate,
    commissionRecurringEndDate: period?.endDate,
  };
}
