import { declaredCommissionTotal, rentalRateTotal, type RentalCommissionFrequency } from "../../lib/crm/rental-commission";
import { computeCommission, computeFinalPrice, supplierTotal } from "./pricing";

export type QuoteLike = {
  basePrice: number;
  deliveryFee: number;
  installFee: number;
  otherFee: number;
  commissionPct: number;
  commissionAmount?: number;
  commissionFrequency?: RentalCommissionFrequency;
  commissionDailyDays?: number;
  commissionHourlyHours?: number;
  rentalBillingQuantity?: number;
  commissionMonthlyPeriods?: number;
};

/** Client pays supplier line totals; commission is declared separately by supplier. */
export function getQuotePricing(quote: QuoteLike) {
  const supplierTotalAmount = supplierTotal(quote);
  const usesDeclaredCommission = quote.commissionAmount !== undefined;

  if (usesDeclaredCommission) {
    return {
      supplierTotal: supplierTotalAmount,
      commissionAmount: declaredCommissionTotal(quote),
      commissionForPeriod: quote.commissionFrequency === "monthly" && (quote.commissionMonthlyPeriods ?? quote.rentalBillingQuantity) !== undefined
        ? rentalRateTotal(quote.commissionAmount!, (quote.commissionMonthlyPeriods ?? quote.rentalBillingQuantity)!)
        : declaredCommissionTotal(quote),
      finalPrice: supplierTotalAmount,
      commissionPct: 0,
      usesDeclaredCommission: true as const,
    };
  }

  const commissionAmount = computeCommission(
    supplierTotalAmount,
    quote.commissionPct
  );
  return {
    supplierTotal: supplierTotalAmount,
    commissionAmount,
    commissionForPeriod: commissionAmount,
    finalPrice: computeFinalPrice(supplierTotalAmount, quote.commissionPct),
    commissionPct: quote.commissionPct,
    usesDeclaredCommission: false as const,
  };
}
