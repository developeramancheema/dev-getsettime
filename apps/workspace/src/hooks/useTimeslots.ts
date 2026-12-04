import { useMemo } from 'react';
import type {
  AvailabilitySettings,
  Booking,
  EventType,
  Timeslot,
} from '@/src/types/bookingForm';
import type { date_exception } from '@/src/types/date_exceptions';
import {
  resolveEffectiveBookingDurationMinutes,
  type ServiceDurationCatalogItem,
} from '@/src/utils/bookingDuration';
import { getBrowserTimezone } from '@app/location';
import { buildTimeslotsForDay } from '@/src/utils/bookingTime';
import { step3PerfSync } from '@/src/utils/bookingStep3Perf';
import {
  build_offered_schedule_timeslots,
  event_type_max_window_days,
  event_type_recurrence_of,
  event_type_session_duration_minutes,
  event_type_slot_capacity,
  scheduled_booking_window_days,
  uses_offered_schedule_slots,
} from '@/src/features/booking-flow';
import { advance_booking_window_end } from '@/src/features/availability/booking_rules';

export function useTimeslots(
  selectedType: EventType | null,
  selectedDate: Date | null,
  availabilitySettings: AvailabilitySettings | null,
  existingBookings: Booking[],
  minLeadTimeMinutes = 0,
  selectedServiceIds: string[] = [],
  serviceCatalog: ServiceDurationCatalogItem[] = [],
  providerTimezone?: string | null,
  viewerTimezone?: string | null,
  dateExceptions: date_exception[] = [],
  providerId?: string | null,
  bookingWindowDays?: number | null
): Timeslot[] {
  return useMemo(() => {
    if (!selectedType || !selectedDate) return [];
    const t0 = performance.now();
    const fallback = getBrowserTimezone();
    const providerTz = providerTimezone?.trim() || viewerTimezone?.trim() || fallback;
    const viewerTz = viewerTimezone?.trim() || providerTimezone?.trim() || fallback;
    const effectiveDuration = event_type_session_duration_minutes(
      selectedType,
      resolveEffectiveBookingDurationMinutes(
        selectedType,
        selectedServiceIds,
        serviceCatalog
      )
    );
    const notice = Math.max(0, minLeadTimeMinutes);
    const capacity = event_type_slot_capacity(selectedType);
    const occurrence_window = uses_offered_schedule_slots(selectedType)
      ? scheduled_booking_window_days(selectedType, providerTz, bookingWindowDays)
      : typeof bookingWindowDays === 'number' && bookingWindowDays >= 1
        ? bookingWindowDays
        : event_type_max_window_days(selectedType);
    const window_end =
      typeof bookingWindowDays === 'number' && bookingWindowDays >= 1
        ? advance_booking_window_end(bookingWindowDays).getTime()
        : null;
    const built = uses_offered_schedule_slots(selectedType)
      ? build_offered_schedule_timeslots({
          recurrence: event_type_recurrence_of(selectedType),
          timezone: providerTz,
          viewer_timezone: viewerTz,
          duration_minutes: effectiveDuration,
          selected_date: selectedDate,
          existing_bookings: existingBookings,
          capacity,
          event_type: selectedType,
          window_days: occurrence_window,
          min_lead_time_minutes: notice,
        })
      : buildTimeslotsForDay(
          selectedType,
          selectedDate,
          availabilitySettings,
          existingBookings,
          notice,
          effectiveDuration,
          providerTz,
          viewerTz,
          dateExceptions,
          providerId,
          capacity
        );
    const slots =
      window_end == null
        ? built
        : built.map((slot) => {
            if (new Date(slot.startUtc).getTime() <= window_end) return slot;
            return { ...slot, disabled: true, reason: slot.reason ?? 'window' };
          });
    const enabled = slots.filter((s) => !s.disabled).length;
    step3PerfSync('useTimeslots build', t0, {
      date: selectedDate.toDateString(),
      totalSlots: slots.length,
      enabledSlots: enabled,
      existingBookings: existingBookings.length,
    });
    return slots;
  }, [
    selectedType,
    selectedDate,
    availabilitySettings,
    existingBookings,
    minLeadTimeMinutes,
    selectedServiceIds,
    serviceCatalog,
    providerTimezone,
    viewerTimezone,
    dateExceptions,
    providerId,
    bookingWindowDays,
  ]);
}
