export const BOOKING_EVENT_TYPE_REQUIRED_MESSAGE = 'Event type is required';

/** Blank values are missing. Emergency creates do not use this check. */
export function required_booking_event_type_id(value: unknown): string | null {
  if (value == null) return null;
  const id = String(value).trim();
  return id.length > 0 ? id : null;
}
