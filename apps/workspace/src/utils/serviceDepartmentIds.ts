/** Service department assignment helpers: prefer `department_ids`, fall back to singular `department_id`. */

export type service_department_fields = {
  id?: string | null;
  name?: string | null;
  department_id?: number | string | null;
  department_ids?: unknown;
};

function parsePositiveIntId(raw: unknown): number | null {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function parsePositiveIntIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const item of raw) {
    const n = parsePositiveIntId(item);
    if (n == null || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

/** Assigned department ids: prefer `department_ids`, fall back to singular `department_id`. */
export function serviceAssignedDepartmentIds(
  service: service_department_fields | null | undefined
): number[] {
  if (!service) return [];
  const from_list = parsePositiveIntIds(service.department_ids);
  if (from_list.length > 0) return from_list;
  const singular = parsePositiveIntId(service.department_id);
  return singular != null ? [singular] : [];
}

export function serviceBelongsToDepartment(
  service: service_department_fields | null | undefined,
  departmentId: number | string | null | undefined
): boolean {
  const id = parsePositiveIntId(departmentId);
  if (id == null) return false;
  return serviceAssignedDepartmentIds(service).includes(id);
}

export function serviceOverlapsDepartments(
  service: service_department_fields | null | undefined,
  departmentIds: readonly (number | string)[]
): boolean {
  const assigned = new Set(serviceAssignedDepartmentIds(service));
  if (assigned.size === 0) return false;
  for (const raw of departmentIds) {
    const id = parsePositiveIntId(raw);
    if (id != null && assigned.has(id)) return true;
  }
  return false;
}

/** Dual-write payload: unique positive ids, primary is first element. */
export function dualWriteServiceDepartmentIds(ids: readonly number[]): {
  department_ids: number[];
  department_id: number | null;
} {
  const department_ids = parsePositiveIntIds([...ids]);
  return {
    department_ids,
    department_id: department_ids[0] ?? null,
  };
}

/**
 * Accept `department_ids` and/or legacy `department_id`.
 * Prefer a non-empty `department_ids` list.
 */
export function coalesceServiceDepartmentIdsInput(
  departmentIdsRaw: unknown,
  departmentIdRaw: unknown
): number[] {
  const fromList = parsePositiveIntIds(departmentIdsRaw);
  if (fromList.length > 0) return fromList;
  const singular = parsePositiveIntId(departmentIdRaw);
  return singular != null ? [singular] : [];
}

export type service_name_clash = {
  departmentId: number;
  existingId: string;
};

/**
 * Same name clashes if any selected department already has that name
 * on another service whose departments overlap.
 */
export function serviceNameClashesWithDepartments(
  name: string,
  departmentIds: readonly number[],
  existing: readonly service_department_fields[],
  excludeId?: string | null
): service_name_clash | null {
  const trimmed = name.trim().toLowerCase();
  if (!trimmed || departmentIds.length === 0) return null;
  const selected = new Set(departmentIds);
  const skipId = excludeId?.trim() || null;

  for (const item of existing) {
    const itemId = typeof item.id === 'string' ? item.id : String(item.id ?? '');
    if (skipId && itemId === skipId) continue;
    if ((item.name ?? '').trim().toLowerCase() !== trimmed) continue;
    const assigned = serviceAssignedDepartmentIds(item);
    const overlap = assigned.find((id) => selected.has(id));
    if (overlap != null) {
      return { departmentId: overlap, existingId: itemId };
    }
  }
  return null;
}
