"use client";

import { useEffect, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { LuChevronDown } from "react-icons/lu";
import { DateTimePicker } from "@/src/components/molecules/DateTimePicker";
import {
  format_iso_date_long,
  now_datetime_local,
} from "@/src/features/event-types/event_type_availability";
import {
  EVENT_TYPE_RECURRENCE_FREQUENCY_OPTIONS,
  type recurrence_weekday_option,
} from "@/src/features/event-types/event_type_recurrence";
import type {
  event_type_recurrence_end_type,
  event_type_recurrence_frequency,
  event_type_recurrence_weekday,
} from "@/src/types/event_types";

const BOOKING_WEEKDAY_INDEX: Record<event_type_recurrence_weekday, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function iso_weekday_index(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

export type recurrence_series_schedule_field_error_key =
  | "recurrence_days"
  | "recurrence_start_date"
  | "recurrence_start_time"
  | "recurrence_end_date"
  | "recurrence_end_after_sessions"
  | "custom_availability_start";

export type recurrence_series_schedule_recurrence = {
  days_of_week: event_type_recurrence_weekday[];
  start_date: string;
  start_time: string;
  end_type: event_type_recurrence_end_type;
  end_date: string;
  end_after_sessions: string;
};

type EventTypeRecurrenceSeriesScheduleProps = {
  frequency: event_type_recurrence_frequency;
  on_frequency_change: (next: event_type_recurrence_frequency) => void;
  frequency_label: string;
  end_radio_name: string;
  recurrence: recurrence_series_schedule_recurrence;
  on_recurrence_patch: (changes: Partial<recurrence_series_schedule_recurrence>) => void;
  panel_select_class: (has_error?: boolean) => string;
  field_errors: Partial<Record<recurrence_series_schedule_field_error_key, string>>;
  clear_field_error: (key: recurrence_series_schedule_field_error_key) => void;
  field_error_message: (
    key: recurrence_series_schedule_field_error_key,
    id: string
  ) => ReactNode;
  /** Event start from Schedule & Availability. Booking cannot open after this date. */
  event_start_date: string;
  /** Custom availability keeps booking open on or before the event start. */
  limit_booking_start_to_event: boolean;
  booking_start_date: string;
  on_booking_start_change: (next: { date?: string }) => void;
  on_weekly_day_change: (day: event_type_recurrence_weekday) => void;
  ends_on_date: string | null;
  series_ready: boolean;
  digit_key_filter: (e: ReactKeyboardEvent<HTMLInputElement>) => void;
  show_heading?: boolean;
  /** Enabled Weekly Hours days, Monday–Sunday. */
  weekday_options: readonly recurrence_weekday_option[];
  /** Rendered inside the schedule card, after the sessions field. */
  footer?: ReactNode;
};

export function EventTypeRecurrenceSeriesSchedule({
  frequency,
  on_frequency_change,
  frequency_label,
  end_radio_name,
  recurrence,
  on_recurrence_patch,
  panel_select_class,
  field_errors,
  clear_field_error,
  field_error_message,
  event_start_date,
  limit_booking_start_to_event,
  booking_start_date,
  on_booking_start_change,
  on_weekly_day_change,
  ends_on_date,
  series_ready,
  digit_key_filter,
  show_heading = true,
  weekday_options,
  footer = null,
}: EventTypeRecurrenceSeriesScheduleProps) {
  const requested_sessions = parseInt(recurrence.end_after_sessions, 10);
  const sessions_unavailable =
    series_ready &&
    recurrence.end_type === "after" &&
    Number.isFinite(requested_sessions) &&
    requested_sessions >= 1 &&
    !ends_on_date;
  const sessions_error_id = "event-type-recurrence-sessions-error";
  const ends_on_label = ends_on_date ? format_iso_date_long(ends_on_date) : "";
  const selected_day = recurrence.days_of_week[0] ?? null;
  const selected_day_allowed =
    selected_day != null && weekday_options.some((day) => day.value === selected_day);

  useEffect(() => {
    if (frequency !== "weekly" || selected_day == null || selected_day_allowed) return;
    on_recurrence_patch({ days_of_week: [] });
  }, [frequency, on_recurrence_patch, selected_day, selected_day_allowed]);
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      {show_heading ? (
        <h5 className="text-sm font-bold text-slate-900">Series schedule</h5>
      ) : null}

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">
          {frequency_label}
          <span className="text-red-500">*</span>
        </span>
        <div className="relative">
          <select
            value={frequency}
            onChange={(e) =>
              on_frequency_change(e.target.value as event_type_recurrence_frequency)
            }
            className={panel_select_class()}
          >
            {EVENT_TYPE_RECURRENCE_FREQUENCY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <LuChevronDown
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden
          />
        </div>
      </label>

      {frequency === "weekly" ? (
        <div>
          <span className="mb-2 block text-sm font-medium text-slate-700">
            Day<span className="text-red-500">*</span>
          </span>
          <div
            tabIndex={-1}
            role="radiogroup"
            aria-label="Day of week"
            data-event-type-field="recurrence_days"
            className={`flex flex-wrap gap-2 rounded-xl p-1 outline-none ${
              field_errors.recurrence_days ? "ring-1 ring-red-400" : ""
            }`}
          >
            {weekday_options.length === 0 ? (
              <p className="px-2 py-2 text-sm text-slate-500">
                No days are turned on in Weekly Hours. Enable a day with working
                hours in Availability settings.
              </p>
            ) : (
              weekday_options.map((day) => {
                const selected = recurrence.days_of_week[0] === day.value;
                return (
                  <button
                    key={day.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      if (selected) return;
                      clear_field_error("recurrence_days");
                      on_weekly_day_change(day.value);
                    }}
                    className={`min-w-[3rem] rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      selected
                        ? "border-violet-600 bg-violet-600 text-white"
                        : field_errors.recurrence_days
                          ? "border-red-400 bg-white text-slate-800 hover:bg-slate-50"
                          : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })
            )}
          </div>
          {field_error_message("recurrence_days", "event-type-recurrence-days-error")}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">
            Booking start date<span className="text-red-500">*</span>
          </span>
          <DateTimePicker
            date
            time={false}
            value={booking_start_date}
            min={now_datetime_local().slice(0, 10)}
            max={
              limit_booking_start_to_event
                ? event_start_date || undefined
                : undefined
            }
            is_day_disabled={(iso) => {
              if (
                limit_booking_start_to_event &&
                event_start_date &&
                iso > event_start_date
              ) {
                return true;
              }
              if (frequency !== "weekly") return false;
              const selected = recurrence.days_of_week[0];
              if (!selected) return false;
              return iso_weekday_index(iso) !== BOOKING_WEEKDAY_INDEX[selected];
            }}
            onChange={(next_start) => {
              if (next_start.trim()) {
                clear_field_error("custom_availability_start");
              }
              on_booking_start_change({ date: next_start });
            }}
            invalid={!!field_errors.custom_availability_start}
            error_id="event-type-custom-availability-start-error"
            focus_key="custom_availability_start"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            {frequency === "weekly" && recurrence.days_of_week[0]
              ? limit_booking_start_to_event
                ? "Only the selected weekday, on or before the event start date."
                : "Only the selected weekday, from today onward."
              : limit_booking_start_to_event
                ? "On or before the event start date."
                : "Any date from today onward."}
          </p>
          {field_error_message(
            "custom_availability_start",
            "event-type-custom-availability-start-error"
          )}
        </label>
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium text-slate-700">End</span>
        <div className="space-y-3" role="radiogroup" aria-label="Recurrence end">
          <label className="flex items-center gap-3">
            <input
              type="radio"
              name={end_radio_name}
              className="h-4 w-4 border-slate-300 text-violet-600 focus:ring-violet-500"
              checked={recurrence.end_type === "never"}
              onChange={() => on_recurrence_patch({ end_type: "never" })}
            />
            <span className="text-sm font-medium text-slate-800">Never</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3">
              <input
                type="radio"
                name={end_radio_name}
                className="h-4 w-4 border-slate-300 text-violet-600 focus:ring-violet-500"
                checked={recurrence.end_type === "on_date"}
                onChange={() => on_recurrence_patch({ end_type: "on_date" })}
              />
              <span className="text-sm font-medium text-slate-800">On date</span>
            </label>
            <div className="min-w-[12rem] flex-1">
              <DateTimePicker
                date
                time={false}
                value={recurrence.end_date}
                min={
                  limit_booking_start_to_event && event_start_date
                    ? event_start_date
                    : now_datetime_local().slice(0, 10)
                }
                disabled={recurrence.end_type !== "on_date"}
                onChange={(next_end) => {
                  if (next_end.trim()) {
                    clear_field_error("recurrence_end_date");
                  }
                  on_recurrence_patch({
                    end_type: "on_date",
                    end_date: next_end,
                  });
                }}
                invalid={!!field_errors.recurrence_end_date}
                error_id="event-type-recurrence-end-date-error"
                focus_key="recurrence_end_date"
              />
            </div>
            {field_errors.recurrence_end_date ? (
              <p
                id="event-type-recurrence-end-date-error"
                className="basis-full text-sm text-red-600"
                role="alert"
              >
                {field_errors.recurrence_end_date}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3">
              <input
                type="radio"
                name={end_radio_name}
                className="h-4 w-4 border-slate-300 text-violet-600 focus:ring-violet-500"
                checked={recurrence.end_type === "after"}
                onChange={() => on_recurrence_patch({ end_type: "after" })}
              />
              <span className="text-sm font-medium text-slate-800">After</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={recurrence.end_after_sessions}
              disabled={recurrence.end_type !== "after"}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw !== "" && !/^\d+$/.test(raw)) return;
                const sessions = parseInt(raw, 10);
                if (raw !== "" && Number.isFinite(sessions) && sessions >= 1) {
                  clear_field_error("recurrence_end_after_sessions");
                }
                on_recurrence_patch({ end_type: "after", end_after_sessions: raw });
              }}
              onKeyDown={digit_key_filter}
              aria-invalid={
                !!field_errors.recurrence_end_after_sessions || sessions_unavailable
              }
              aria-describedby={
                field_errors.recurrence_end_after_sessions || sessions_unavailable
                  ? sessions_error_id
                  : ends_on_label && recurrence.end_type === "after"
                    ? "event-type-recurrence-ends-on"
                    : undefined
              }
              className={`w-16 rounded-xl border bg-slate-50 px-3 py-2.5 text-center text-sm text-slate-900 outline-none transition focus:bg-white disabled:cursor-not-allowed disabled:opacity-60 ${
                field_errors.recurrence_end_after_sessions || sessions_unavailable
                  ? "border-red-400 focus:border-red-400"
                  : "border-slate-200 focus:border-violet-400"
              }`}
              data-event-type-field="recurrence_end_after_sessions"
            />
            <span className="text-sm text-slate-600">sessions</span>
            {recurrence.end_type === "after" && ends_on_label ? (
              <span
                id="event-type-recurrence-ends-on"
                className="text-sm text-slate-600"
              >
                Ends on{" "}
                <span className="font-semibold text-slate-800">{ends_on_label}</span>
              </span>
            ) : null}
            {sessions_unavailable ? (
              <p
                id={sessions_error_id}
                className="basis-full text-sm text-red-600"
                role="alert"
              >
                No available dates were found for this recurrence. Check the
                provider&apos;s working hours and date exceptions.
              </p>
            ) : field_errors.recurrence_end_after_sessions ? (
              <p
                id={sessions_error_id}
                className="basis-full text-sm text-red-600"
                role="alert"
              >
                {field_errors.recurrence_end_after_sessions}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {footer}
    </div>
  );
}
