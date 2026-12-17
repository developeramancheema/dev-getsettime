-- Track who created a workspace service so service providers can edit only their own rows.

alter table public.services
  add column if not exists created_by uuid null;

comment on column public.services.created_by is
  'Auth user who created this service. Existing rows backfill to the workspace owner.';

update public.services s
set created_by = w.user_id
from public.workspaces w
where s.workspace_id = w.id
  and s.created_by is null
  and w.user_id is not null;

create index if not exists idx_services_created_by
  on public.services (created_by);
