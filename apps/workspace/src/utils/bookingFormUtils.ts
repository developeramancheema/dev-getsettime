import type { Department, EventType } from '@/src/types/bookingForm';
import { userActsAsServiceProviderFromMetadata } from '@/lib/service_provider_role';

/** Minimal team row for bookable-department resolution. */
export type booking_team_member_for_departments = {
  deactivated?: boolean;
  role?: string | null;
  is_workspace_owner?: boolean;
  additional_roles?: string[];
  departments?: number[];
};

/** Department ids that have at least one active service provider assigned. */
export function departmentIdsWithActiveServiceProviders(
  members: booking_team_member_for_departments[]
): Set<number> {
  const ids = new Set<number>();
  for (const m of members) {
    if (m.deactivated) continue;
    if (
      !userActsAsServiceProviderFromMetadata({
        role: m.role ?? null,
        is_workspace_owner: m.is_workspace_owner === true,
        additional_roles: m.additional_roles,
      })
    ) {
      continue;
    }
    for (const raw of m.departments ?? []) {
      const n = Number(raw);
      if (Number.isInteger(n) && n > 0) ids.add(n);
    }
  }
  return ids;
}

/** Departments bookable in public/multi-step flows: active status + active provider. */
export function filterBookableDepartments(
  departments: Department[],
  members: booking_team_member_for_departments[]
): Department[] {
  const withProvider = departmentIdsWithActiveServiceProviders(members);
  return departments.filter(
    (d) => d.status !== 'inactive' && withProvider.has(Number(d.id))
  );
}

/** Match team member department ids to a department row (coerces string/number). */
export function memberActsInDepartment(
  memberDepartmentIds: number[] | undefined,
  departmentId: number
): boolean {
  if (!Array.isArray(memberDepartmentIds)) return false;
  const did = Number(departmentId);
  return memberDepartmentIds.some((id) => Number(id) === did);
}

export function sortEventTypesByDuration(eventTypes: EventType[]): EventType[] {
  return [...eventTypes].sort(
    (a, b) => (a.duration_minutes ?? Infinity) - (b.duration_minutes ?? Infinity)
  );
}

export function filterEventTypesBySlug(eventTypes: EventType[], slug: string): EventType[] {
  if (!slug) return eventTypes;
  return eventTypes.filter((t) => t.slug === slug);
}

export function filterEventTypesByDuration(eventTypes: EventType[], duration: number): EventType[] {
  return eventTypes.filter((t) => t.duration_minutes === duration);
}

/**
 * Parse event type duration from URL param (e.g. "15mins" -> 15, "30min" -> 30).
 * Returns null if not a valid duration string.
 */
export function parseEventTypeDurationParam(eventType: string | undefined): number | null {
  if (!eventType) return null;
  const match = eventType.match(/^(\d+)(?:min|mins|minute|minutes)?$/i);
  return match ? parseInt(match[1], 10) : null;
}

/**
 * Filter by slug or duration, then sort. For embed eventType/eventTypeSlug URL params.
 */
export function getSortedFilteredEventTypes(
  eventTypes: EventType[],
  opts: { slug?: string; duration?: number | null }
): EventType[] {
  let filtered = eventTypes;
  if (opts.slug) filtered = filterEventTypesBySlug(filtered, opts.slug);
  else if (opts.duration != null) filtered = filterEventTypesByDuration(filtered, opts.duration);
  return sortEventTypesByDuration(filtered);
}

/**
 * Event types owned by this service provider (their personal catalog).
 * Used for SP booking links / SP create-booking — not admin types they only host.
 */
export function filterEventTypesOwnedByServiceProvider<
  T extends { owner_id?: string | null },
>(eventTypes: T[], serviceProviderId: string | null | undefined): T[] {
  if (!serviceProviderId) return eventTypes;
  const id = String(serviceProviderId);
  return eventTypes.filter((et) => String(et.owner_id ?? '') === id);
}

/**
 * Event types this provider can host on a workspace/admin form:
 * explicit `service_provider_ids` when set, else the owner.
 */
export function filterEventTypesForServiceProvider<
  T extends event_type_assignment_fields,
>(eventTypes: T[], serviceProviderId: string | null | undefined): T[] {
  if (!serviceProviderId) return eventTypes;
  return eventTypes.filter((et) =>
    isProviderAssignedToEventType(serviceProviderId, et)
  );
}

export function filterBookableEventTypes<T extends { status?: unknown }>(
  eventTypes: T[]
): T[] {
  return eventTypes.filter(
    (et) => et.status == null || et.status === 'active'
  );
}

/** Event type fields that constrain booking department and provider. */
export type event_type_assignment_fields = {
  department_id?: string | number | null;
  department_ids?: unknown;
  service_id?: string | number | null;
  service_ids?: unknown;
  service_provider_ids?: unknown;
  owner_id?: string | null;
};

function parsePositiveIntIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const item of raw) {
    const n = typeof item === 'number' ? item : Number(item);
    if (!Number.isInteger(n) || n <= 0 || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

function parseUuidOrStringIds(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((value) => String(value).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map((value) => String(value).trim()).filter(Boolean);
      }
    } catch {
      return raw.split(',').map((part) => part.trim()).filter(Boolean);
    }
  }
  return [];
}

/** Assigned department ids: prefer `department_ids`, fall back to singular `department_id`. */
export function eventTypeAssignedDepartmentIds(
  eventType: event_type_assignment_fields | null | undefined
): string[] {
  if (!eventType) return [];
  const from_list = parsePositiveIntIds(eventType.department_ids).map(String);
  if (from_list.length > 0) return from_list;
  if (eventType.department_id == null || eventType.department_id === '') return [];
  return [String(eventType.department_id)];
}

/** First assigned department id (legacy helpers / dual-write). */
export function eventTypeAssignedDepartmentId(
  eventType: event_type_assignment_fields | null | undefined
): string | null {
  const ids = eventTypeAssignedDepartmentIds(eventType);
  return ids[0] ?? null;
}

/** Assigned service ids: prefer `service_ids`, fall back to singular `service_id`. */
export function eventTypeAssignedServiceIds(
  eventType: event_type_assignment_fields | null | undefined
): string[] {
  if (!eventType) return [];
  const from_list = parseUuidOrStringIds(eventType.service_ids);
  if (from_list.length > 0) return from_list;
  if (eventType.service_id == null || eventType.service_id === '') return [];
  return [String(eventType.service_id)];
}

export function parseEventTypeProviderIds(raw: unknown): string[] {
  return parseUuidOrStringIds(raw);
}

/**
 * Explicit hosts listed on the event type (`service_provider_ids` only).
 * Empty means no explicit host restriction for booking provider pickers.
 */
export function eventTypeExplicitProviderIds(
  eventType: event_type_assignment_fields | null | undefined
): string[] {
  if (!eventType) return [];
  return parseEventTypeProviderIds(eventType.service_provider_ids);
}

/**
 * Display / ownership hosts: `service_provider_ids` when set, otherwise `owner_id`.
 * Used for event-type list badges and SP catalog visibility.
 */
export function eventTypeAssignedProviderIds(
  eventType: event_type_assignment_fields | null | undefined
): string[] {
  if (!eventType) return [];
  const from_list = eventTypeExplicitProviderIds(eventType);
  if (from_list.length > 0) return from_list;
  const owner = eventType.owner_id?.trim();
  return owner ? [owner] : [];
}

export function isDepartmentAssignedToEventType(
  departmentId: string,
  eventType: event_type_assignment_fields | null | undefined
): boolean {
  if (!departmentId) return true;
  const assigned = eventTypeAssignedDepartmentIds(eventType);
  if (assigned.length === 0) return true;
  return assigned.includes(String(departmentId));
}

export function isProviderAssignedToEventType(
  providerId: string,
  eventType: event_type_assignment_fields | null | undefined
): boolean {
  if (!providerId) return true;
  const assigned = eventTypeAssignedProviderIds(eventType);
  if (assigned.length === 0) return true;
  return assigned.includes(providerId);
}

/** Departments bookable for the selected event type; an unassigned type allows all. */
export function filterDepartmentsForEventType(
  departments: Department[],
  eventType: event_type_assignment_fields | null | undefined
): Department[] {
  const assigned = eventTypeAssignedDepartmentIds(eventType);
  if (assigned.length === 0) return departments;
  const allowed = new Set(assigned);
  return departments.filter((d) => allowed.has(String(d.id)));
}

/**
 * Providers bookable for the selected event type on workspace/admin booking forms.
 * Explicit `service_provider_ids` restrict the list; empty means all department members
 * (does not fall back to owner_id).
 */
export function filterProvidersForEventType<T extends { id: string }>(
  providers: T[],
  eventType: event_type_assignment_fields | null | undefined
): T[] {
  const explicit = eventTypeExplicitProviderIds(eventType);
  if (explicit.length === 0) return providers;
  const allowed = new Set(explicit);
  return providers.filter((p) => allowed.has(p.id));
}

/** Workspace owners with no department list act in every department (booking edit). */
export function providerAssignedToDepartment(
  provider: {
    departments?: number[];
    is_workspace_owner?: boolean;
  },
  departmentId: string
): boolean {
  if (!departmentId) return true;
  const ids = provider.departments ?? [];
  if (provider.is_workspace_owner === true && ids.length === 0) return true;
  const department_number = Number(departmentId);
  if (!Number.isFinite(department_number)) return false;
  return memberActsInDepartment(ids, department_number);
}
