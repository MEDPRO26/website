import { declaredCommissionTotal, type RentalCommissionFrequency } from "./rental-commission";
export function supplierTotal(args: {
  basePrice: number;
  deliveryFee: number;
  installFee: number;
  otherFee: number;
}) {
  return args.basePrice + args.deliveryFee + args.installFee + args.otherFee;
}

export function computeCommission(supplierTotalAmount: number, commissionPct: number) {
  return Math.round(supplierTotalAmount * commissionPct / 100);
}

export function computeFinalPrice(supplierTotalAmount: number, commissionPct: number) {
  return supplierTotalAmount + computeCommission(supplierTotalAmount, commissionPct);
}

export function clientPriceFromQuote(args: {
  basePrice: number;
  deliveryFee: number;
  installFee: number;
  otherFee: number;
  commissionAmount?: number;
  commissionFrequency?: RentalCommissionFrequency;
  commissionDailyDays?: number;
  commissionHourlyHours?: number;
  commissionPct: number;
}) {
  const total = supplierTotal(args);
  if (args.commissionAmount !== undefined) {
    return total;
  }
  return computeFinalPrice(total, args.commissionPct);
}

export function commissionFromQuote(args: {
  basePrice: number;
  deliveryFee: number;
  installFee: number;
  otherFee: number;
  commissionAmount?: number;
  commissionFrequency?: RentalCommissionFrequency;
  commissionDailyDays?: number;
  commissionHourlyHours?: number;
  commissionPct: number;
}) {
  const total = supplierTotal(args);
  if (args.commissionAmount !== undefined) {
    return declaredCommissionTotal(args);
  }
  return computeCommission(total, args.commissionPct);
}

export function formatMad(amount: number) {
  return `${amount.toLocaleString("fr-FR")} MAD`;
}

/** Monthly S2MBO fee for location matériel, e.g. "200 DH / mois". */
export function formatDhPerMonth(amount: number) {
  return `${amount.toLocaleString("fr-FR")} DH / mois`;
}
