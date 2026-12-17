-- Services: multi department assignment via arrays.
-- Singular department_id remains dual-written as the first element.

alter table public.services
  add column if not exists department_ids bigint[] not null default '{}'::bigint[];

update public.services
set department_ids = array[department_id]
where department_id is not null
  and (department_ids is null or cardinality(department_ids) = 0);

create index if not exists idx_services_department_ids
  on public.services using gin (department_ids);

comment on column public.services.department_ids is
  'Workspace departments this service belongs to (source of truth; department_id is first element).';

-- Strip a hard-deleted department id from service arrays and rewrite the primary FK.
create or replace function public.services_remove_deleted_department()
returns trigger
language plpgsql
as $$
begin
  update public.services
  set
    department_ids = coalesce(
      array(
        select x
        from unnest(department_ids) as x
        where x is distinct from old.id
      ),
      '{}'::bigint[]
    ),
    department_id = (
      select x
      from unnest(
        coalesce(
          array(
            select y
            from unnest(department_ids) as y
            where y is distinct from old.id
          ),
          '{}'::bigint[]
        )
      ) as x
      limit 1
    )
  where department_id = old.id
     or old.id = any (department_ids);

  return old;
end;
$$;

drop trigger if exists trg_services_remove_deleted_department on public.departments;

create trigger trg_services_remove_deleted_department
  after delete on public.departments
  for each row
  execute function public.services_remove_deleted_department();
