import {
  parse_datetime_local_input,
  parse_time_input,
} from '@/src/features/event-types/event_type_availability';
import type {
  event_type_availability_mode,
  event_type_format,
  event_type_recurrence,
  event_type_recurrence_allowed_frequency,
  event_type_recurrence_audience,
  event_type_recurrence_frequency,
  event_type_recurrence_weekday,
} from '@/src/types/event_types';
import type { AvailabilitySettings, DayName } from '@/src/types/workspace';
import { resolveAvailabilityForServiceProvider } from '@/src/utils/availabilityResolution';

export type {
  event_type_recurrence,
  event_type_recurrence_allowed_frequency,
  event_type_recurrence_audience,
  event_type_recurrence_end_type,
  event_type_recurrence_frequency,
  event_type_recurrence_weekday,
} from '@/src/types/event_types';

export const EVENT_TYPE_RECURRENCE_AUDIENCE_OPTIONS: ReadonlyArray<{
  value: event_type_recurrence_audience;
  label: string;
  description: string;
}> = [
  {
    value: 'single',
    label: 'Single',
    description: 'One attendee per session.',
  },
  {
    value: 'group',
    label: 'Group',
    description: 'Multiple attendees per session.',
  },
];

export const EVENT_TYPE_RECURRENCE_FREQUENCY_OPTIONS: ReadonlyArray<{
  value: event_type_recurrence_frequency;
  label: string;
}> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

export const EVENT_TYPE_RECURRENCE_WEEKDAY_OPTIONS: ReadonlyArray<{
  value: event_type_recurrence_weekday;
  label: string;
}> = [
  { value: 'sun', label: 'Sun' },
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
];

export const EVENT_TYPE_SESSION_PRESET_OPTIONS: ReadonlyArray<number> = [
  4, 8, 12,
];

const WEEKDAY_SET = new Set<string>(
  EVENT_TYPE_RECURRENCE_WEEKDAY_OPTIONS.map((option) => option.value)
);

/** Same order as Availability → Weekly Hours. */
const AVAILABILITY_DAY_ORDER: readonly DayName[] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const DAY_NAME_TO_RECURRENCE_WEEKDAY: Record<DayName, event_type_recurrence_weekday> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
};

export type recurrence_weekday_option = {
  value: event_type_recurrence_weekday;
  label: string;
};

function timesheet_has_days(timesheet: AvailabilitySettings['timesheet']): boolean {
  return !!timesheet && Object.keys(timesheet).length > 0;
}

function minutes_from_hhmm(time: string): number | null {
  const normalized = parse_time_input(time);
  if (!normalized) return null;
  const [hours, minutes] = normalized.split(':').map((part) => parseInt(part, 10));
  return hours * 60 + minutes;
}

function weekday_option_label(
  value: event_type_recurrence_weekday,
  fallback: string
): string {
  return (
    EVENT_TYPE_RECURRENCE_WEEKDAY_OPTIONS.find((option) => option.value === value)?.label ??
    fallback
  );
}

/**
 * Weekdays a weekly series can use, taken from Weekly Hours.
 * Selected providers use their own timesheet, or the workspace general hours
 * when they have none. A day is listed only when every relevant schedule has
 * it enabled and those working hours overlap.
 */
export function recurrence_weekday_options_for_availability(
  availability: AvailabilitySettings | null | undefined,
  provider_ids: readonly string[]
): recurrence_weekday_option[] {
  const ids = provider_ids.map((id) => id.trim()).filter(Boolean);
  const resolved =
    ids.length > 0
      ? ids.map((id) => resolveAvailabilityForServiceProvider(availability, id))
      : [resolveAvailabilityForServiceProvider(availability, null)];
  const constrained = resolved.filter((entry) => timesheet_has_days(entry.timesheet));

  return AVAILABILITY_DAY_ORDER.flatMap((day) => {
    const value = DAY_NAME_TO_RECURRENCE_WEEKDAY[day];
    const label = weekday_option_label(value, day);
    if (constrained.length === 0) {
      return [{ value, label }];
    }

    let start_minutes = 0;
    let end_minutes = 24 * 60;
    for (const entry of constrained) {
      const schedule = entry.timesheet?.[day];
      if (!schedule?.enabled) return [];
      const start = minutes_from_hhmm(schedule.startTime);
      const end = minutes_from_hhmm(schedule.endTime);
      if (start == null || end == null || end <= start) return [];
      start_minutes = Math.max(start_minutes, start);
      end_minutes = Math.min(end_minutes, end);
      if (end_minutes <= start_minutes) return [];
    }

    return [{ value, label }];
  });
}

const RECURRENCE_WEEKDAY_INDEX: Record<event_type_recurrence_weekday, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function add_iso_days(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const next = new Date(year, month - 1, day + days);
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, '0');
  const d = String(next.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function add_iso_months(iso: string, months: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const last_of_target = new Date(year, month - 1 + months + 1, 0).getDate();
  const next = new Date(year, month - 1 + months, Math.min(day, last_of_target));
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, '0');
  const d = String(next.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** How many sessions run from the event start through an end date. */
export function count_sessions_through_end_date(params: {
  start_date: string;
  end_date: string;
  frequency: event_type_recurrence_frequency;
  days_of_week: event_type_recurrence_weekday[];
}): number | null {
  const start = params.start_date.trim();
  const end = params.end_date.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return null;
  }
  if (end < start) return null;
  if (params.frequency === 'weekly' && params.days_of_week.length === 0) return null;

  const wanted = new Set(
    params.days_of_week.map((day) => RECURRENCE_WEEKDAY_INDEX[day])
  );
  let current = start;
  if (params.frequency === 'weekly') {
    let matched = false;
    for (let i = 0; i < 7; i += 1) {
      const [year, month, day] = current.split('-').map(Number);
      if (wanted.has(new Date(year, month - 1, day).getDay())) {
        matched = true;
        break;
      }
      current = add_iso_days(current, 1);
    }
    if (!matched || current > end) return null;
  }

  let count = 0;
  for (let step = 0; step < 400; step += 1) {
    if (current > end) break;
    count += 1;
    current =
      params.frequency === 'monthly'
        ? add_iso_months(current, 1)
        : params.frequency === 'weekly'
          ? add_iso_days(current, 7)
          : add_iso_days(current, 1);
  }
  return count >= 1 ? count : null;
}

const PRESET_SET = new Set<number>(EVENT_TYPE_SESSION_PRESET_OPTIONS);

function parse_allowed_frequency(
  value: unknown,
  fallback: event_type_recurrence_allowed_frequency
): event_type_recurrence_allowed_frequency {
  const frequency = String(value ?? '').toLowerCase();
  if (frequency === 'biweekly') return 'weekly';
  if (frequency === 'daily' || frequency === 'monthly') return frequency;
  if (frequency === 'weekly') return 'weekly';
  return fallback;
}

function parse_session_preset(value: unknown): number | null {
  const preset =
    typeof value === 'number' && Number.isFinite(value)
      ? Math.trunc(value)
      : parseInt(String(value ?? '').trim(), 10);
  return Number.isFinite(preset) && PRESET_SET.has(preset) ? preset : null;
}

function parse_custom_session_count(value: unknown): number | null {
  const count =
    typeof value === 'number' && Number.isFinite(value)
      ? Math.trunc(value)
      : parseInt(String(value ?? '').trim(), 10);
  return Number.isFinite(count) && count >= 1 ? count : null;
}

function is_iso_date(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parse_audience(value: unknown): event_type_recurrence_audience {
  return value === 'group' ? 'group' : 'single';
}

export function default_event_type_recurrence(): event_type_recurrence {
  return {
    enabled: false,
    audience: 'single',
    frequency: 'weekly',
    days_of_week: [],
    start_date: null,
    start_time: null,
    end_type: 'never',
    end_date: null,
    end_after_sessions: 8,
    allowed_frequency: 'weekly',
    session_preset: EVENT_TYPE_SESSION_PRESET_OPTIONS[0],
    custom_session_count: null,
    custom_availability_start: null,
    custom_availability_end: null,
  };
}

/** A date with no time opens booking at the start of that day. */
function parse_booking_open_datetime(value: unknown): string | null {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return `${value.trim()}T00:00`;
  }
  return parse_datetime_local_input(value);
}

export function parse_event_type_recurrence(
  value: unknown
): event_type_recurrence {
  const defaults = default_event_type_recurrence();
  if (!value || typeof value !== 'object') return defaults;

  const raw = value as Record<string, unknown>;
  const frequency =
    raw.frequency === 'daily' || raw.frequency === 'monthly'
      ? raw.frequency
      : 'weekly';

  const days_raw = Array.isArray(raw.days_of_week) ? raw.days_of_week : [];
  const days_of_week = days_raw
    .map((day) => String(day).toLowerCase())
    .filter((day): day is event_type_recurrence_weekday => WEEKDAY_SET.has(day));

  const end_type =
    raw.end_type === 'on_date' || raw.end_type === 'after' ? raw.end_type : 'never';

  const start_date =
    typeof raw.start_date === 'string' && is_iso_date(raw.start_date)
      ? raw.start_date
      : null;
  const end_date =
    typeof raw.end_date === 'string' && is_iso_date(raw.end_date)
      ? raw.end_date
      : null;

  let end_after_sessions = defaults.end_after_sessions;
  if (typeof raw.end_after_sessions === 'number' && Number.isFinite(raw.end_after_sessions)) {
    end_after_sessions = Math.max(1, Math.trunc(raw.end_after_sessions));
  } else if (
    typeof raw.end_after_sessions === 'string' &&
    /^\d+$/.test(raw.end_after_sessions.trim())
  ) {
    end_after_sessions = Math.max(1, parseInt(raw.end_after_sessions.trim(), 10));
  }

  const custom_session_count = parse_custom_session_count(raw.custom_session_count);
  const session_preset =
    custom_session_count != null
      ? null
      : raw.session_preset === undefined
        ? defaults.session_preset
        : parse_session_preset(raw.session_preset);

  return {
    enabled: raw.enabled === true,
    audience: parse_audience(raw.audience),
    frequency,
    days_of_week,
    start_date,
    start_time: parse_time_input(raw.start_time),
    end_type,
    end_date,
    end_after_sessions,
    allowed_frequency: parse_allowed_frequency(
      raw.allowed_frequency,
      defaults.allowed_frequency
    ),
    session_preset,
    custom_session_count,
    custom_availability_start: parse_booking_open_datetime(
      raw.custom_availability_start
    ),
    custom_availability_end: parse_datetime_local_input(
      raw.custom_availability_end
    ),
  };
}

function validate_recurrence_schedule(
  parsed: event_type_recurrence,
  frequency: event_type_recurrence_frequency,
  require_event_start: boolean
): { ok: true } | { ok: false; message: string } {
  if (require_event_start && !parsed.start_date) {
    return { ok: false, message: 'Event start date is required.' };
  }

  if (require_event_start && !parsed.start_time) {
    return { ok: false, message: 'Event time is required.' };
  }

  if (frequency === 'weekly' && parsed.days_of_week.length === 0) {
    return {
      ok: false,
      message: 'Select at least one day for weekly recurrence.',
    };
  }

  const booking_open = parsed.custom_availability_start?.trim() ?? '';
  const booking_date = /^\d{4}-\d{2}-\d{2}/.test(booking_open)
    ? booking_open.slice(0, 10)
    : '';
  if (!booking_date) {
    return { ok: false, message: 'Booking start date is required.' };
  }
  if (require_event_start && parsed.start_date && booking_date > parsed.start_date) {
    return {
      ok: false,
      message: 'Booking start date must be on or before the event start date.',
    };
  }
  if (frequency === 'weekly' && parsed.days_of_week[0]) {
    const [year, month, day] = booking_date.split('-').map(Number);
    if (
      new Date(year, month - 1, day).getDay() !==
      RECURRENCE_WEEKDAY_INDEX[parsed.days_of_week[0]]
    ) {
      return {
        ok: false,
        message: 'Booking start date must fall on the selected day.',
      };
    }
  }

  if (parsed.end_type === 'on_date') {
    if (!parsed.end_date) {
      return { ok: false, message: 'Recurrence end date is required.' };
    }
    if (
      require_event_start &&
      parsed.start_date &&
      parsed.end_date < parsed.start_date
    ) {
      return {
        ok: false,
        message: 'End date must be on or after the event start date.',
      };
    }
  }

  if (parsed.end_type === 'after') {
    if (
      parsed.end_after_sessions == null ||
      !Number.isFinite(parsed.end_after_sessions) ||
      parsed.end_after_sessions < 1
    ) {
      return {
        ok: false,
        message: 'Recurrence session count must be at least 1.',
      };
    }
  }

  return { ok: true };
}

function validate_one_time_schedule(
  parsed: event_type_recurrence,
  require_event_start: boolean
): { ok: true } | { ok: false; message: string } {
  return validate_recurrence_schedule(
    parsed,
    parsed.frequency,
    require_event_start
  );
}

function validate_group_recurring_booking(
  parsed: event_type_recurrence,
  require_event_start: boolean
): { ok: true } | { ok: false; message: string } {
  const schedule = validate_recurrence_schedule(
    parsed,
    parsed.allowed_frequency,
    require_event_start
  );
  if (!schedule.ok) return schedule;

  const custom_session_selected = parsed.session_preset == null;
  if (custom_session_selected && parsed.custom_session_count == null) {
    return {
      ok: false,
      message: 'Custom number of sessions must be at least 1.',
    };
  }
  return { ok: true };
}

function normalize_one_time_recurrence(
  parsed: event_type_recurrence
): event_type_recurrence {
  return {
    ...parsed,
    enabled: false,
    audience: parsed.audience === 'group' ? 'group' : 'single',
    days_of_week: parsed.frequency === 'weekly' ? parsed.days_of_week : [],
    end_date: parsed.end_type === 'on_date' ? parsed.end_date : null,
    end_after_sessions:
      parsed.end_type === 'after' || parsed.end_type === 'on_date'
        ? parsed.end_after_sessions
        : null,
    session_preset: EVENT_TYPE_SESSION_PRESET_OPTIONS[0],
    custom_session_count: null,
  };
}

function normalize_group_recurring_booking(
  parsed: event_type_recurrence
): event_type_recurrence {
  const custom_session_selected = parsed.session_preset == null;
  return {
    ...parsed,
    enabled: true,
    audience: 'single',
    frequency: parsed.allowed_frequency,
    days_of_week:
      parsed.allowed_frequency === 'weekly' ? parsed.days_of_week : [],
    end_date: parsed.end_type === 'on_date' ? parsed.end_date : null,
    end_after_sessions:
      parsed.end_type === 'after' || parsed.end_type === 'on_date'
        ? parsed.end_after_sessions
        : null,
    session_preset: custom_session_selected ? null : parsed.session_preset,
    custom_session_count: custom_session_selected
      ? parsed.custom_session_count
      : null,
  };
}

export function resolve_event_type_recurrence_for_storage(
  value: unknown,
  format: event_type_format,
  availability_mode: event_type_availability_mode = 'provider'
): { ok: true; value: event_type_recurrence | null } | { ok: false; message: string } {
  const parsed = parse_event_type_recurrence(value);
  const require_event_start = availability_mode === 'custom';

  if (format === 'one_on_one') {
    return {
      ok: true,
      value: {
        ...parsed,
        enabled: false,
        audience: 'single',
      },
    };
  }

  if (format === 'recurring') {
    const schedule = validate_one_time_schedule(parsed, require_event_start);
    if (!schedule.ok) return schedule;
    return {
      ok: true,
      value: normalize_one_time_recurrence(parsed),
    };
  }

  if (!parsed.enabled) {
    return {
      ok: true,
      value: {
        ...parsed,
        enabled: false,
        audience: 'single',
      },
    };
  }

  const booking = validate_group_recurring_booking(parsed, require_event_start);
  if (!booking.ok) return booking;

  return {
    ok: true,
    value: normalize_group_recurring_booking(parsed),
  };
}
