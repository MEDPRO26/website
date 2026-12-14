import type { Doc } from "../_generated/dataModel";
import { commissionFrequency } from "../../lib/crm/recurring-commissions";
import { parseDurationDays } from "../../lib/crm/order-scheduling";
import { rentalBillingPeriod, rentalBillingQuantityForOrder, rentalRateTotal } from "../../lib/crm/rental-commission";

/** Refresh quantities, keeping the agreed unit rate and one-off delivery/installation fees. */
export function rentalQuoteForSchedule(quote: Doc<"orderSupplierQuotes">, order: Doc<"orders">) {
  if (quote.rentalUnitPrice === undefined || !Number.isFinite(quote.rentalUnitPrice) || quote.rentalUnitPrice <= 0) {
    throw new Error("Ce devis ancien nécessite une correction par l’administrateur avant de modifier les dates. Vous pouvez encore modifier l’horaire.");
  }
  const frequency = commissionFrequency(order.type, quote);
  if (frequency !== "daily" && frequency !== "monthly") throw new Error("Le mode de location doit être corrigé par l’administrateur.");
  const rentalBillingQuantity = rentalBillingQuantityForOrder(frequency, order.duration, order.desiredDate);
  const period = frequency === "monthly" ? rentalBillingPeriod(order.duration, order.desiredDate) : null;
  return { ...quote, basePrice: rentalRateTotal(quote.rentalUnitPrice, rentalBillingQuantity), rentalBillingQuantity,
    commissionDailyDays: frequency === "daily" ? parseDurationDays(order.duration, order.desiredDate)! : undefined,
    commissionMonthlyPeriods: frequency === "monthly" ? rentalBillingQuantityForOrder("monthly", order.duration, order.desiredDate) : undefined,
    commissionRecurringStartDate: period?.startDate, commissionRecurringEndDate: period?.endDate,
  };
}
