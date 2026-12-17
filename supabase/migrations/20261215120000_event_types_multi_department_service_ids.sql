-- Event types: multi department/service assignment via arrays.
-- Singular department_id / service_id remain dual-written as the first element.

alter table public.event_types
  add column if not exists department_ids bigint[] not null default '{}'::bigint[];

alter table public.event_types
  add column if not exists service_ids uuid[] not null default '{}'::uuid[];

-- Backfill from singular columns.
update public.event_types
set department_ids = array[department_id]
where department_id is not null
  and (department_ids is null or cardinality(department_ids) = 0);

update public.event_types
set service_ids = array[service_id]
where service_id is not null
  and (service_ids is null or cardinality(service_ids) = 0);

create index if not exists idx_event_types_department_ids
  on public.event_types using gin (department_ids);

create index if not exists idx_event_types_service_ids
  on public.event_types using gin (service_ids);

comment on column public.event_types.department_ids is
  'Workspace departments this event type belongs to (source of truth; department_id is first element).';

comment on column public.event_types.service_ids is
  'Services assigned to this event type (source of truth; service_id is first element). Each must belong to one of department_ids.';
