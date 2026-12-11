-- BC HR & Compliance portal: initial orientation checklist (run AFTER 010_employment_history.sql).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
--
-- * Orientation topics: a default list for every agency (company_id null, BC HR admins
--   manage it) plus each agency's own topics (that agency's managers manage them).
-- * Employees tick off each topic as it is covered and sign the orientation by typed name;
--   the trainer or manager then countersigns.

create table public.orientation_topics (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies (id) on delete cascade, -- null = every agency
  title text not null,
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- An agency can switch off a default topic that does not apply to it.
create table public.orientation_topic_exclusions (
  company_id uuid not null references public.companies (id) on delete cascade,
  topic_id uuid not null references public.orientation_topics (id) on delete cascade,
  primary key (company_id, topic_id)
);

create table public.orientation_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  company_id uuid references public.companies (id) on delete cascade,
  topic_id uuid references public.orientation_topics (id) on delete set null,
  topic_title text not null default '', -- kept even if the topic is later removed
  completed_at timestamptz not null default now(),
  unique (user_id, topic_id)
);

create table public.orientation_signoffs (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  company_id uuid references public.companies (id) on delete cascade,
  employee_typed_name text not null check (length(trim(employee_typed_name)) >= 2),
  employee_signed_at timestamptz not null default now(),
  topics_completed int,
  trainer_name text,
  trainer_title text,
  trainer_signed_at timestamptz,
  trainer_by uuid references public.profiles (id) on delete set null
);

create or replace function public.orientation_completions_stamp() returns trigger
language plpgsql set search_path = public as $$
declare
  t orientation_topics%rowtype;
begin
  select * into t from orientation_topics where id = new.topic_id;
  if not found or (t.company_id is not null and t.company_id is distinct from company_of(new.user_id)) then
    raise exception 'This orientation topic is not for your agency';
  end if;
  new.company_id := company_of(new.user_id);
  new.topic_title := t.title;
  new.completed_at := now();
  return new;
end;
$$;

create trigger orientation_completions_stamp
  before insert on public.orientation_completions
  for each row execute function public.orientation_completions_stamp();

-- The employee signs once; only staff add the trainer's countersignature.
create or replace function public.orientation_signoffs_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.company_id := company_of(new.user_id);
    new.employee_signed_at := now();
    new.topics_completed := (select count(*) from orientation_completions c where c.user_id = new.user_id);
    if not can_manage_company(new.company_id) then
      new.trainer_name := null;
      new.trainer_title := null;
      new.trainer_signed_at := null;
      new.trainer_by := null;
    end if;
    return new;
  end if;
  if (new.user_id, new.company_id, new.employee_typed_name, new.employee_signed_at, new.topics_completed)
     is distinct from (old.user_id, old.company_id, old.employee_typed_name, old.employee_signed_at, old.topics_completed) then
    raise exception 'A signed orientation cannot be changed';
  end if;
  if new.trainer_name is distinct from old.trainer_name then
    new.trainer_by := auth.uid();
    new.trainer_signed_at := case when new.trainer_name is null then null else now() end;
  else
    new.trainer_by := old.trainer_by;
    new.trainer_signed_at := old.trainer_signed_at;
  end if;
  return new;
end;
$$;

create trigger orientation_signoffs_guard
  before insert or update on public.orientation_signoffs
  for each row execute function public.orientation_signoffs_guard();

alter table public.orientation_topics enable row level security;
alter table public.orientation_topic_exclusions enable row level security;
alter table public.orientation_completions enable row level security;
alter table public.orientation_signoffs enable row level security;

create policy "people read orientation topics" on public.orientation_topics
  for select to authenticated using (company_id is null or company_id = my_company_id() or is_admin());
create policy "staff manage orientation topics" on public.orientation_topics
  for all to authenticated using (can_manage_training(company_id)) with check (can_manage_training(company_id));

create policy "people read topic exclusions" on public.orientation_topic_exclusions
  for select to authenticated using (company_id = my_company_id() or is_admin());
create policy "staff manage topic exclusions" on public.orientation_topic_exclusions
  for all to authenticated using (can_manage_company(company_id)) with check (can_manage_company(company_id));

create policy "employees read own orientation" on public.orientation_completions
  for select to authenticated using (user_id = auth.uid());
create policy "employees complete own orientation topics" on public.orientation_completions
  for insert to authenticated with check (user_id = auth.uid());
create policy "employees undo own orientation topics before signing" on public.orientation_completions
  for delete to authenticated
  using (user_id = auth.uid() and not exists (select 1 from public.orientation_signoffs s where s.user_id = auth.uid()));
create policy "staff manage company orientation" on public.orientation_completions
  for all to authenticated using (can_manage_company(company_id)) with check (can_manage_company(company_id));

create policy "employees read own orientation signoff" on public.orientation_signoffs
  for select to authenticated using (user_id = auth.uid());
create policy "employees sign own orientation" on public.orientation_signoffs
  for insert to authenticated with check (user_id = auth.uid());
create policy "staff read and countersign orientation" on public.orientation_signoffs
  for select to authenticated using (can_manage_company(company_id));
create policy "staff countersign orientation" on public.orientation_signoffs
  for update to authenticated using (can_manage_company(company_id)) with check (can_manage_company(company_id));
create policy "admins remove orientation signoffs" on public.orientation_signoffs
  for delete to authenticated using (is_admin());

grant select, insert, update, delete on public.orientation_topics, public.orientation_topic_exclusions,
  public.orientation_completions, public.orientation_signoffs to authenticated;

-- Default orientation topics for every agency (skipped if already loaded).
do $seed$
declare
  topics text[] := array[
    'Agency mission and services',
    'Organizational structure',
    'Employee''s job description',
    'Scope of responsibilities',
    'Chain of command',
    'Pain management',
    'Policies and procedures',
    'Patient rights',
    'Staff rights and responsibilities',
    'Confidentiality',
    'HIPAA',
    '42 CFR Part 2',
    'Conflict-of-interest requirements',
    'Professional ethics',
    'Cultural competency',
    'Cultural humility',
    'Emergency procedures',
    'Medical emergency procedures',
    'Fire and evacuation procedures',
    'Active shooter response',
    'Bomb threat procedures',
    'Infection prevention',
    'Standard precautions',
    'Incident reporting',
    'Child / elder abuse and neglect reporting (when applicable)',
    'Human trafficking (when applicable)',
    'Workplace safety',
    'Employee impairment / drug-free workplace policies',
    'Criminal history reporting obligations',
    'Patient grievance procedures',
    'Documentation standards',
    'QAPI: quality assurance responsibilities',
    'Appropriate professional boundaries',
    'Referral procedures',
    'Patient transfer procedures',
    'Continuity-of-care procedures',
    'Co-occurring disorder services',
    'Emergency contact procedures',
    'Use of facility equipment',
    'Electronic medical record use',
    'Lactation rooms',
    'Any other training necessary for the employee''s position'
  ];
  i int;
begin
  if exists (select 1 from public.orientation_topics where company_id is null) then
    return;
  end if;
  for i in 1 .. array_length(topics, 1) loop
    insert into public.orientation_topics (company_id, title, position) values (null, topics[i], i);
  end loop;
end;
$seed$;
