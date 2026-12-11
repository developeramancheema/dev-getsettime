"use client";

import type { Dispatch, MouseEvent, SetStateAction } from "react";
import {
  LuCalendarDays as CalendarDays,
  LuCheck as Check,
  LuClock3 as Clock3,
  LuCopy as Copy,
  LuLink2 as Link2,
  LuSquarePen as SquarePen,
  LuTrash2 as Trash2,
} from "react-icons/lu";
import { parse_event_type_format } from "@/src/features/event-types/event_type_format";
import type {
  event_type_format,
  event_type_status,
} from "@/src/types/event_types";
import { EventTypeAssignedProviders } from "@/src/features/event-types/EventTypeAssignedProviders";
import { useServiceProviders } from "@/src/hooks/useBookingLookups";
import ScreenGate from "@/src/components/ScreenGate";
import type { event_type_assignment_fields } from "@/src/utils/bookingFormUtils";
import { EventTypeActionsMenu } from "@/src/features/event-types/EventTypeActionsMenu";

export type event_type_list_item = event_type_assignment_fields & {
  id: number;
  title: string;
  slug: string;
  duration_minutes: number | null;
  location_type: string | null;
  settings: unknown;
  status?: string | null;
  event_type_format?: string | null;
};

type EventTypeListMobileCardsProps = {
  items: event_type_list_item[];
  format_duration_label: (minutes: number | null) => string;
  get_status: (status: unknown) => event_type_status;
  get_status_label: (status: event_type_status) => string;
  owner_names_by_id?: Record<string, string>;
  show_owner_labels?: boolean;
  on_row_click: (item: event_type_list_item) => void;
  selected_ids?: Set<number>;
  on_toggle_select?: (id: number) => void;
  show_actions?: boolean;
  open_menu_id?: number | null;
  set_open_menu_id?: Dispatch<SetStateAction<number | null>>;
  copy_loading?: boolean;
  copied_id?: number | null;
  on_copy_link?: (item: event_type_list_item) => void;
  on_duplicate?: (item: event_type_list_item) => void;
  on_delete?: (item: event_type_list_item) => void;
  on_edit?: (item: event_type_list_item) => void;
};

const CARD_GRADIENTS = [
  "from-rose-500 to-pink-500",
  "from-indigo-500 to-violet-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-sky-500 to-blue-500",
] as const;

function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

function format_short_label(format: event_type_format): string {
  if (format === "group_class") return "Group";
  if (format === "recurring") return "Recurring";
  return "One-on-one";
}

function format_badge_class(format: event_type_format): string {
  if (format === "group_class") {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  if (format === "recurring") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-indigo-50 text-indigo-700 border-indigo-200";
}

function card_gradient(id: number): string {
  return CARD_GRADIENTS[Math.abs(id) % CARD_GRADIENTS.length];
}

export function EventTypeListMobileCards({
  items,
  format_duration_label,
  get_status,
  get_status_label,
  owner_names_by_id,
  show_owner_labels = false,
  on_row_click,
  selected_ids,
  on_toggle_select,
  show_actions = true,
  open_menu_id = null,
  set_open_menu_id,
  copy_loading = false,
  copied_id = null,
  on_copy_link,
  on_duplicate,
  on_delete,
  on_edit,
}: EventTypeListMobileCardsProps) {
  const { data: serviceProviders } = useServiceProviders();

  const provider_row = (item: event_type_list_item) => (
    <EventTypeAssignedProviders
      eventType={item}
      serviceProviders={serviceProviders}
      owner_names_by_id={owner_names_by_id}
      show_owner_labels={show_owner_labels}
      size="sm"
      compact
    />
  );

  const stop = (e: MouseEvent) => e.stopPropagation();

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const status = get_status(item.status);
        const status_label = get_status_label(status);
        const format = parse_event_type_format(item.event_type_format);
        const duration_label = format_duration_label(item.duration_minutes);
        const selected = selected_ids?.has(item.id) ?? false;
        const copy_disabled = copy_loading || !item.slug;
        const copy_copied = copied_id === item.id;

        return (
          <div key={item.id}>
            {/* Mobile view */}
            <ScreenGate maxWidth={639}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => on_row_click(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    on_row_click(item);
                  }
                }}
                className="w-full cursor-pointer rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition active:bg-slate-50"
              >
                <div className="flex items-center gap-2.5">
                  {on_toggle_select ? (
                    <input
                      type="checkbox"
                      checked={selected}
                      onClick={stop}
                      onChange={() => on_toggle_select(item.id)}
                      className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      aria-label={`Select ${item.title}`}
                    />
                  ) : null}

                  <div
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white",
                      card_gradient(item.id)
                    )}
                  >
                    <CalendarDays className="h-5 w-5" />
                  </div>

                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
                    {item.title}
                  </p>

                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold",
                      status === "active"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    )}
                  >
                    {status_label}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold",
                        format_badge_class(format)
                      )}
                    >
                      {format_short_label(format)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm text-slate-600">
                      <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                      {duration_label}
                    </span>
                  </div>
                  <div className="min-w-0">{provider_row(item)}</div>
                </div>

                {show_actions ? (
                  <div
                    className="mt-3 flex items-center gap-2"
                    onClick={stop}
                  >
                    <button
                      type="button"
                      disabled={copy_disabled || copy_copied}
                      onClick={() => on_copy_link?.(item)}
                      className={cn(
                        "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition",
                        copy_copied
                          ? "cursor-default border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      )}
                    >
                      {copy_copied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      {copy_copied ? "Copied!" : "Copy"}
                    </button>

                    <button
                      type="button"
                      onClick={() => on_edit?.(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <SquarePen className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => on_duplicate?.(item)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                      aria-label={`Duplicate ${item.title}`}
                    >
                      <Copy className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => on_delete?.(item)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            </ScreenGate>

            {/* Tablet view */}
            <ScreenGate minWidth={640} maxWidth={1300}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => on_row_click(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    on_row_click(item);
                  }
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left shadow-sm transition hover:bg-slate-50/60"
              >
                {on_toggle_select ? (
                  <input
                    type="checkbox"
                    checked={selected}
                    onClick={stop}
                    onChange={() => on_toggle_select(item.id)}
                    className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    aria-label={`Select ${item.title}`}
                  />
                ) : null}

                <div
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white",
                    card_gradient(item.id)
                  )}
                >
                  <CalendarDays className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {item.title}
                  </p>
                  <span
                    className={cn(
                      "mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                      format_badge_class(format)
                    )}
                  >
                    {format_short_label(format)}
                  </span>
                </div>

                <div className="hidden min-w-[140px] shrink-0 sm:block">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-700">
                      {duration_label}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                        status === "active"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      )}
                    >
                      {status_label}
                    </span>
                  </div>
                  <div className="mt-1.5">{provider_row(item)}</div>
                </div>

                {show_actions ? (
                  <div
                    className="flex shrink-0 items-center gap-2"
                    onClick={stop}
                  >
                    <button
                      type="button"
                      disabled={copy_disabled || copy_copied}
                      onClick={() => on_copy_link?.(item)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition",
                        copy_copied
                          ? "cursor-default border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      )}
                    >
                      {copy_copied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      {copy_copied ? "Copied!" : "Copy"}
                    </button>

                    <button
                      type="button"
                      onClick={() => on_edit?.(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <SquarePen className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {set_open_menu_id ? (
                      <EventTypeActionsMenu
                        open={open_menu_id === item.id}
                        copy_disabled={copy_disabled}
                        copy_copied={copy_copied}
                        on_toggle={() =>
                          set_open_menu_id((prev) =>
                            prev === item.id ? null : item.id
                          )
                        }
                        on_edit={() => {
                          set_open_menu_id(null);
                          on_edit?.(item);
                        }}
                        on_copy_link={() => {
                          void on_copy_link?.(item);
                        }}
                        on_duplicate={() => {
                          set_open_menu_id(null);
                          on_duplicate?.(item);
                        }}
                        on_delete={() => {
                          set_open_menu_id(null);
                          on_delete?.(item);
                        }}
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            </ScreenGate>
          </div>
        );
      })}
    </div>
  );
}
