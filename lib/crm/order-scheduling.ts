/** Care / domicile prestation orders (not matériel vente/location). */
export function isServiceOrderType(type?: string | null) {
  const lower = (type ?? "").toLowerCase();
  return (
    lower.includes("service") ||
    lower.includes("soin") ||
    lower.includes("garde") ||
    lower.includes("aide") ||
    lower.includes("domicile")
  );
}

/** Rental of medical equipment (location matériel). */
export function isLocationOrderType(type?: string | null) {
  const lower = (type ?? "").toLowerCase();
  return lower.includes("location") && !isServiceOrderType(type);
}

/** Label stored on orders when the créneau is all-day availability. */
export const ALL_DAY_SLOT_LABEL = "24/24";

export function isAllDaySlotLabel(slot?: string | null) {
  const normalized = (slot ?? "").trim().toLowerCase().replace(/\s+/g, "");
  return (
    normalized === "24/24" ||
    normalized === "24h/24" ||
    normalized === "24h24" ||
    normalized === "24-24"
  );
}

/** Duration, desired date and time slot apply to rental and care services, not product sales. */
export function orderShowsSchedulingFields(type: string) {
  const lower = type.toLowerCase();
  if (lower.includes("vente")) {
    return false;
  }
  return (
    lower.includes("location") ||
    isServiceOrderType(type)
  );
}

export function formatIsoDateFr(iso: string) {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) {
    return iso;
  }
  return `${day}/${month}/${year}`;
}

export function formatDesiredDateRange(from: string, to: string) {
  const start = from.trim();
  const end = to.trim();
  if (!start && !end) {
    return undefined;
  }
  if (start && !end) {
    return formatIsoDateFr(start);
  }
  if (!start && end) {
    return formatIsoDateFr(end);
  }
  if (start === end) {
    return formatIsoDateFr(start);
  }
  return `${formatIsoDateFr(start)} — ${formatIsoDateFr(end)}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Inclusive calendar days between two ISO `YYYY-MM-DD` dates. */
export function inclusiveDayCount(fromIso: string, toIso: string): number | null {
  const start = fromIso.trim();
  const end = toIso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return null;
  }
  if (end < start) {
    return null;
  }
  const stamp = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    const result = Date.UTC(year, month - 1, day);
    return new Date(result).toISOString().slice(0, 10) === value ? result : NaN;
  };
  const startMs = stamp(start);
  const endMs = stamp(end);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;
  return Math.round((endMs - startMs) / DAY_MS) + 1;
}

export function formatDurationLabel(dayCount: number) {
  return dayCount === 1 ? "1 jour" : `${dayCount} jours`;
}

/** Persist duration from the admin date range (inclusive). */
export function formatDurationFromDateRange(from: string, to: string) {
  const days = inclusiveDayCount(from, to);
  if (days == null) {
    return undefined;
  }
  return formatDurationLabel(days);
}

function parseFrDateToIso(fr: string): string | null {
  const match = fr.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) {
    return null;
  }
  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  const year = match[3];
  return `${year}-${month}-${day}`;
}

/**
 * Prefer stored duration; otherwise derive it from a desired-date range
 * like `03/08/2026 — 17/08/2026`.
 */
export function resolveOrderDuration(
  duration?: string | null,
  desiredDate?: string | null
) {
  const stored = duration?.trim();
  if (stored) {
    return stored;
  }

  const range = desiredDate?.trim();
  if (!range) {
    return undefined;
  }

  const parts = range.split(/\s*[—–-]\s*/).map((part) => part.trim());
  if (parts.length === 1) {
    const single = parseFrDateToIso(parts[0]);
    return single ? formatDurationFromDateRange(single, single) : undefined;
  }
  if (parts.length !== 2) return undefined;

  const fromIso = parseFrDateToIso(parts[0]);
  const toIso = parseFrDateToIso(parts[1]);
  if (!fromIso || !toIso) {
    return undefined;
  }

  return formatDurationFromDateRange(fromIso, toIso);
}

/** Extract day count from labels like `15 jours` or a desired-date range. */
export function parseDurationDays(
  duration?: string | null,
  desiredDate?: string | null
): number | null {
  const label = resolveOrderDuration(duration, desiredDate);
  if (!label) {
    return null;
  }
  const match = label.match(/(\d+)\s*jou/i);
  if (!match) {
    return null;
  }
  const days = Number(match[1]);
  return Number.isFinite(days) && days > 0 ? days : null;
}

export type PrestationPricingMode = "hour" | "day" | "month" | "flat";

export function prestationModeLabel(mode: PrestationPricingMode) {
  if (mode === "hour") return "à l'heure";
  if (mode === "day") return "à la journée";
  if (mode === "month") return "au mois";
  return "forfait";
}

/** Parse `8h18`, `8:18`, `21h` → minutes from midnight. */
export function parseFrenchTimeToMinutes(value: string): number | null {
  const match = value.trim().match(/^(\d{1,2})(?:[h:](\d{1,2}))?$/i);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = match[2] !== undefined ? Number(match[2]) : 0;
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    hours > 23 ||
    minutes > 59
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

/**
 * Hours in one créneau, e.g. `de 8h18 à 21h18` → 13.
 * Multiple slots joined by `;` are summed.
 */
export function parseSlotHoursPerDay(slot?: string | null): number | null {
  if (!slot?.trim()) {
    return null;
  }

  if (isAllDaySlotLabel(slot)) {
    return 24;
  }

  let totalHours = 0;
  let matched = false;

  for (const part of slot.split(/\s*;\s*/)) {
    if (isAllDaySlotLabel(part)) {
      totalHours += 24;
      matched = true;
      continue;
    }
    const range = part.match(
      /(?:de\s+)?(\d{1,2}(?:[h:]\d{1,2})?)\s+(?:à|a|[-–—])\s+(\d{1,2}(?:[h:]\d{1,2})?)/i
    );
    if (!range) {
      continue;
    }
    const start = parseFrenchTimeToMinutes(range[1]);
    const end = parseFrenchTimeToMinutes(range[2]);
    if (start == null || end == null || end <= start) {
      continue;
    }
    totalHours += (end - start) / 60;
    matched = true;
  }

  if (!matched) {
    return null;
  }

  // Keep quarter-hour precision (e.g. 8h30 → 12.5 h).
  return Math.round(totalHours * 4) / 4;
}

/** Total hours for the prestation: hours/day × number of days. */
export function estimatePrestationTotalHours(
  duration?: string | null,
  desiredDate?: string | null,
  slot?: string | null
): number | null {
  const days = parseDurationDays(duration, desiredDate);
  const hoursPerDay = parseSlotHoursPerDay(slot);
  if (days == null || hoursPerDay == null || hoursPerDay <= 0) {
    return null;
  }
  return Math.round(days * hoursPerDay * 4) / 4;
}

export function validateDesiredDateRange(
  from: string,
  to: string,
  options?: { allowPartial?: boolean }
): string | null {
  const start = from.trim();
  const end = to.trim();
  if (!start && !end) {
    return null;
  }
  if (options?.allowPartial) {
    if (start && end && end < start) {
      return "La date de fin doit être après la date de début.";
    }
    return null;
  }
  if (start && !end) {
    return "Indiquez la date de fin.";
  }
  if (!start && end) {
    return "Indiquez la date de début.";
  }
  if (end < start) {
    return "La date de fin doit être après la date de début.";
  }
  return null;
}

/** Parse stored `03/08/2026 — 17/08/2026` back to ISO date inputs. */
export function parseDesiredDateRangeToIso(desiredDate?: string | null): {
  from: string;
  to: string;
} {
  const range = desiredDate?.trim();
  if (!range) {
    return { from: "", to: "" };
  }

  const parts = range.split(/\s*[—–-]\s*/).map((part) => part.trim());
  if (parts.length === 2) {
    return {
      from: parseFrDateToIso(parts[0]) ?? "",
      to: parseFrDateToIso(parts[1]) ?? "",
    };
  }

  const single = parseFrDateToIso(range);
  return { from: single ?? "", to: single ?? "" };
}

/** Parse `de 8h18 à 21h18` or `24/24` into time picker values. */
export function parseSlotToTimeSlotInput(slot?: string | null): TimeSlotInput {
  const empty = { from: "", to: "", allDay: false };
  if (!slot?.trim()) {
    return empty;
  }

  if (isAllDaySlotLabel(slot)) {
    return { from: "", to: "", allDay: true };
  }

  const range = slot.match(
    /(?:de\s+)?(\d{1,2}(?:[h:]\d{1,2})?)\s+(?:à|a|[-–—])\s+(\d{1,2}(?:[h:]\d{1,2})?)/i
  );
  if (!range) {
    return empty;
  }

  const fromMinutes = parseFrenchTimeToMinutes(range[1]);
  const toMinutes = parseFrenchTimeToMinutes(range[2]);
  if (fromMinutes == null || toMinutes == null) {
    return empty;
  }

  const toHhmm = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  };

  return {
    from: toHhmm(fromMinutes),
    to: toHhmm(toMinutes),
    allDay: false,
  };
}

export function serviceOrderSchedulingComplete(order: {
  desiredDate?: string | null;
  slot?: string | null;
}) {
  return Boolean(order.desiredDate?.trim() && order.slot?.trim());
}

export function formatTimeFr(hhmm: string) {
  const [hours, minutes] = hhmm.split(":");
  if (!hours) {
    return hhmm;
  }
  const hour = String(Number.parseInt(hours, 10));
  const minute = (minutes ?? "00").padStart(2, "0");
  return `${hour}h${minute}`;
}

export function formatTimeSlotRange(from: string, to: string) {
  const start = from.trim();
  const end = to.trim();
  if (!start && !end) {
    return undefined;
  }
  if (start && !end) {
    return `de ${formatTimeFr(start)}`;
  }
  if (!start && end) {
    return `jusqu'à ${formatTimeFr(end)}`;
  }
  if (start === end) {
    return formatTimeFr(start);
  }
  return `de ${formatTimeFr(start)} à ${formatTimeFr(end)}`;
}

export type TimeSlotInput = {
  from: string;
  to: string;
  /** When true, créneau is stored/displayed as 24/24. */
  allDay?: boolean;
};

export function formatTimeSlotInput(slot: TimeSlotInput) {
  if (slot.allDay) {
    return ALL_DAY_SLOT_LABEL;
  }
  return formatTimeSlotRange(slot.from, slot.to);
}

export function formatTimeSlots(slots: TimeSlotInput[]) {
  const parts = slots
    .map((slot) => formatTimeSlotInput(slot))
    .filter((part): part is string => Boolean(part));

  if (parts.length === 0) {
    return undefined;
  }

  return parts.join(" ; ");
}

export function validateTimeSlotRange(
  from: string,
  to: string,
  allDay = false
): string | null {
  if (allDay) {
    return null;
  }
  const start = from.trim();
  const end = to.trim();
  if (!start && !end) {
    return null;
  }
  if (start && !end) {
    return "Indiquez l'heure de fin.";
  }
  if (!start && end) {
    return "Indiquez l'heure de début.";
  }
  if (end <= start) {
    return "L'heure de fin doit être après l'heure de début.";
  }
  return null;
}

export function validateTimeSlots(slots: TimeSlotInput[]): string | null {
  for (let index = 0; index < slots.length; index += 1) {
    const error = validateTimeSlotRange(
      slots[index].from,
      slots[index].to,
      slots[index].allDay === true
    );
    if (error) {
      return slots.length > 1 ? `Créneau ${index + 1} : ${error}` : error;
    }
  }
  return null;
}

const SUPPLIER_CLIENT_ACTION_STATUSES = new Set([
  "envoyee_fournisseur",
  "vue_fournisseur",
  "en_contact_client",
  "prix_recu",
  "offre_envoyee",
  "acceptee",
  "planifiee",
  "en_cours",
  "location_active",
]);

/** Supplier may contact the client and use delivery actions once assigned. */
export function supplierShouldDeliverOrder(status: string) {
  return SUPPLIER_CLIENT_ACTION_STATUSES.has(status);
}

export function supplierIsEarlyClientContactPhase(status: string) {
  return (
    status === "envoyee_fournisseur" ||
    status === "vue_fournisseur" ||
    status === "en_contact_client" ||
    status === "prix_recu" ||
    status === "offre_envoyee"
  );
}


/** Validate and canonicalize a client-confirmed service period, including every daily time slot. */
export function normalizeServiceSchedule(desiredDate: string, slot: string) {
  const {from, to} = parseDesiredDateRangeToIso(desiredDate);
  const duration = formatDurationFromDateRange(from, to);
  if (!duration) throw new Error("Indiquez une période valide confirmée avec le client.");
  const parts = slot.split(/\s*;\s*/);
  if (parts.length > 8) throw new Error("Indiquez au maximum huit créneaux par jour.");
  const slots = parts.map(part => {
    const parsed = parseSlotToTimeSlotInput(part);
    if (!parsed.allDay && (!parsed.from || !parsed.to || validateTimeSlotRange(parsed.from, parsed.to))) {
      throw new Error("Indiquez un créneau valide : l’heure de fin doit être après le début.");
    }
    return parsed;
  });
  if (slots.length > 1 && slots.some(s => s.allDay)) throw new Error("Le créneau 24/24 doit être utilisé seul.");
  const ordered = slots.filter(s => !s.allDay).sort((a,b) => a.from.localeCompare(b.from));
  if (ordered.some((s,index) => index > 0 && s.from < ordered[index-1].to)) throw new Error("Les créneaux horaires ne doivent pas se chevaucher.");
  return {desiredDate: formatDesiredDateRange(from, to)!, duration, slot: formatTimeSlots(slots)!};
}
