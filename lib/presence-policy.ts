/** Shared by visitor tracking and the online-presence display. */
export const HEARTBEAT_INTERVAL_MS = 60_000;
export const ONLINE_THRESHOLD_MS = 150_000;

type VisitorMetadata = {
  city?: string;
  country?: string;
  countryCode?: string;
  deviceType?: "mobile" | "desktop";
};

/** Historical visits change only when previously missing metadata arrives. */
export function missingVisitorMetadata(existing: VisitorMetadata, incoming?: VisitorMetadata) {
  const patch: VisitorMetadata = {};
  if (!existing.city && incoming?.city) patch.city = incoming.city;
  if (!existing.country && incoming?.country) patch.country = incoming.country;
  if (!existing.countryCode && incoming?.countryCode) patch.countryCode = incoming.countryCode;
  if (!existing.deviceType && incoming?.deviceType) patch.deviceType = incoming.deviceType;
  return patch;
}
