import type {Doc} from "../_generated/dataModel";
import {commissionFrequency} from "../../lib/crm/recurring-commissions";
import {isLocationOrderType, isServiceOrderType} from "../../lib/crm/order-scheduling";
import {rentalBillingQuantityForOrder, rentalRateTotal} from "../../lib/crm/rental-commission";
import {getQuotePricing} from "./quotePricing";

export function quoteCorrectionModel(quote: Doc<"orderSupplierQuotes">, order: Doc<"orders">) {
  const frequency = commissionFrequency(order.type, quote);
  const rentalRate = isLocationOrderType(order.type) && quote.rentalUnitPrice !== undefined;
  const serviceRate = isServiceOrderType(order.type) && quote.unitPrice !== undefined && quote.pricingMode;
  const price = rentalRate ? quote.rentalUnitPrice! : serviceRate ? quote.unitPrice! : quote.basePrice;
  const priceQuantity = rentalRate
    ? quote.rentalBillingQuantity ?? rentalBillingQuantityForOrder(frequency === "daily" ? "daily" : "monthly", order.duration, order.desiredDate)
    : serviceRate ? quote.pricingMode === "flat" ? 1 : quote.quantity ?? 0 : 1;
  const priceLabel = rentalRate ? `Tarif client / ${frequency === "daily" ? "jour" : "mois"}`
    : serviceRate ? quote.pricingMode === "hour" ? "Tarif client / heure" : quote.pricingMode === "day" ? "Tarif client / jour" : quote.pricingMode === "month" ? "Tarif client / mois" : "Prix client forfaitaire"
      : "Prix client du produit / total de la période";
  const feeQuantity = frequency === "daily" ? quote.commissionDailyDays ?? 0 : frequency === "hourly" ? quote.commissionHourlyHours ?? 0
    : frequency === "monthly" && quote.commissionFrequency === "monthly" ? quote.commissionMonthlyPeriods ?? quote.rentalBillingQuantity ?? 1 : 1;
  if (!Number.isFinite(priceQuantity) || priceQuantity <= 0 || !Number.isFinite(feeQuantity) || feeQuantity <= 0) {
    throw new Error("Les quantités de ce devis nécessitent une correction par S2MBO.");
  }
  const feeLabel = frequency === "daily" ? "Honoraire S2MBO / jour" : frequency === "hourly" ? "Honoraire S2MBO / heure"
    : frequency === "monthly" ? "Honoraire S2MBO / mois" : "Honoraire S2MBO (unique)";
  const pricing = getQuotePricing(quote);
  return {price, priceQuantity, priceLabel, feeLabel, feeQuantity, feeRate: quote.commissionAmount ?? pricing.commissionAmount,
    feesEditable: !isServiceOrderType(order.type), rentalRate: Boolean(rentalRate), serviceRate: Boolean(serviceRate),
    revision: JSON.stringify([quote.updatedAt, quote.basePrice, quote.rentalUnitPrice, quote.rentalBillingQuantity, quote.unitPrice, quote.quantity,
      quote.pricingMode, quote.commissionAmount, quote.commissionPct, quote.commissionFrequency, quote.commissionDailyDays,
      quote.commissionHourlyHours, quote.commissionMonthlyPeriods, quote.deliveryFee, quote.installFee, quote.otherFee]),
  };
}

export type QuoteCorrectionAmounts = {price: number; feeRate: number; deliveryFee: number; installFee: number; otherFee: number};

export function correctedQuoteFields(quote: Doc<"orderSupplierQuotes">, order: Doc<"orders">, args: QuoteCorrectionAmounts) {
  const model = quoteCorrectionModel(quote, order);
  for (const [key, value] of Object.entries(args)) {
    if (!Number.isFinite(value) || value < 0 || (key === "price" || key === "feeRate") && value <= 0) throw new Error("Indiquez des montants positifs et valides.");
    if (Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) throw new Error("Les montants acceptent deux décimales maximum.");
  }
  if (!model.feesEditable && (args.deliveryFee !== quote.deliveryFee || args.installFee !== quote.installFee || args.otherFee !== quote.otherFee)) {
    throw new Error("Les frais de la prestation sont inclus dans son tarif.");
  }
  const fields = {basePrice: rentalRateTotal(args.price, model.priceQuantity), commissionAmount: args.feeRate, commissionPct: 0,
    deliveryFee: args.deliveryFee, installFee: args.installFee, otherFee: args.otherFee,
    ...(model.rentalRate ? {rentalUnitPrice: args.price} : {}), ...(model.serviceRate ? {unitPrice: args.price} : {}),
  };
  const pricing = getQuotePricing({...quote, ...fields});
  if (!Number.isFinite(pricing.finalPrice) || pricing.commissionForPeriod > pricing.finalPrice) throw new Error("L’honoraire S2MBO sur la période dépasse le prix client. Vérifiez les tarifs saisis.");
  return fields;
}
