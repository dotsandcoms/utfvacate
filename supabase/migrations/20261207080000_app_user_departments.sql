-- Allow department managers to cover multiple departments.
alter table public.app_users
  add column if not exists departments text[] not null default '{}';

update public.app_users
set departments = array[btrim(department)]
where coalesce(cardinality(departments), 0) = 0
  and nullif(btrim(coalesce(department, '')), '') is not null;

alter table public.app_users
  drop constraint if exists department_manager_requires_department;

alter table public.app_users
  drop constraint if exists department_manager_requires_departments;

alter table public.app_users
  add constraint department_manager_requires_departments check (
    role <> 'department_manager' or cardinality(departments) > 0
  );

-- Keep the legacy single department column aligned for older readers.
update public.app_users
set department = case
  when cardinality(departments) > 0 then departments[1]
  else null
end;
