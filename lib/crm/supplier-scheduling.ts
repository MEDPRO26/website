import { formatDesiredDateRange, formatDurationFromDateRange, isLocationOrderType, normalizeServiceSchedule, orderShowsSchedulingFields, parseDesiredDateRangeToIso } from "./order-scheduling";
import { commissionFrequency, recurringSchedule, type RecurringOrder, type RecurringQuote } from "./recurring-commissions";
import type { RentalCommissionQuote } from "./rental-commission";

export const UNCONFIRMED_RENTAL_SLOT = "À confirmer avec le client";

/** Delivery confirmation closes the order, but an equipment rental can still be running. */
export function canSupplierEditScheduling(order: RecurringOrder, quote: (RecurringQuote & RentalCommissionQuote) | null | undefined, today: string) {
  if (!orderShowsSchedulingFields(order.type)) return false;
  const rental = isLocationOrderType(order.type);
  const open = ["envoyee_fournisseur", "vue_fournisseur", "en_contact_client", "prix_recu", "offre_envoyee", "acceptee", "planifiee", "en_cours", ...(rental ? ["location_active"] : [])].includes(order.status);
  if (!open && !(rental && order.status === "terminee" && quote?.status === "submitted")) return false;
  if (rental && quote?.status === "submitted") {
    const end = recurringSchedule(order, quote).endDate;
    // Daily end dates are inclusive; recurring monthly stops remain exclusive.
    if (end && (commissionFrequency(order.type, quote) === "daily" ? end < today : end <= today)) return false;
  }
  return true;
}

/** Rentals may keep an unconfirmed delivery time; prestations still require precise hours. */
export function normalizeRentalSchedule(desiredDate: string, slot: string) {
  if (slot.trim() && slot.trim() !== UNCONFIRMED_RENTAL_SLOT) return normalizeServiceSchedule(desiredDate, slot);
  const { from, to } = parseDesiredDateRangeToIso(desiredDate);
  const duration = formatDurationFromDateRange(from, to);
  if (!duration) throw new Error("Indiquez une période valide confirmée avec le client.");
  return { desiredDate: formatDesiredDateRange(from, to)!, duration, slot: UNCONFIRMED_RENTAL_SLOT };
}
