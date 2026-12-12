create table if not exists public.medication_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  dose text not null check (char_length(trim(dose)) > 0),
  reminder_time time without time zone not null,
  repeat_daily boolean not null default true,
  last_taken_on date,
  instructions text,
  stock_remaining integer check (stock_remaining is null or stock_remaining >= 0),
  stock_unit text not null default 'tablets/capsules' check (char_length(trim(stock_unit)) > 0),
  units_per_dose integer not null default 1 check (units_per_dose > 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  created_at timestamptz not null default now()
);

alter table public.medication_reminders
  add column if not exists instructions text,
  add column if not exists repeat_daily boolean not null default true,
  add column if not exists stock_remaining integer check (stock_remaining is null or stock_remaining >= 0),
  add column if not exists stock_unit text not null default 'tablets/capsules' check (char_length(trim(stock_unit)) > 0),
  add column if not exists units_per_dose integer not null default 1 check (units_per_dose > 0),
  add column if not exists low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0);

create index if not exists medication_reminders_user_time_idx
  on public.medication_reminders (user_id, reminder_time);

create table if not exists public.medication_dose_logs (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid references public.medication_reminders (id) on delete set null,
  user_id uuid not null references auth.users (id) on delete cascade,
  dose_date date not null,
  taken_at timestamptz not null default now(),
  medicine_name text not null,
  dose text not null,
  reminder_time time without time zone not null,
  constraint medication_dose_logs_reminder_date_key unique (reminder_id, dose_date)
);

create index if not exists medication_dose_logs_user_date_idx
  on public.medication_dose_logs (user_id, dose_date desc);

alter table public.medication_reminders enable row level security;
alter table public.medication_dose_logs enable row level security;

grant select, insert, update, delete
  on public.medication_reminders to authenticated;
grant select, insert, delete
  on public.medication_dose_logs to authenticated;

drop policy if exists "Users can read their own medication reminders"
  on public.medication_reminders;
drop policy if exists "Users can create their own medication reminders"
  on public.medication_reminders;
drop policy if exists "Users can update their own medication reminders"
  on public.medication_reminders;
drop policy if exists "Users can delete their own medication reminders"
  on public.medication_reminders;

create policy "Users can read their own medication reminders"
  on public.medication_reminders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own medication reminders"
  on public.medication_reminders
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own medication reminders"
  on public.medication_reminders
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own medication reminders"
  on public.medication_reminders
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can read their own medication dose logs"
  on public.medication_dose_logs;
drop policy if exists "Users can create their own medication dose logs"
  on public.medication_dose_logs;
drop policy if exists "Users can delete their own medication dose logs"
  on public.medication_dose_logs;

create policy "Users can read their own medication dose logs"
  on public.medication_dose_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own medication dose logs"
  on public.medication_dose_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own medication dose logs"
  on public.medication_dose_logs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_medication_dose_taken(
  p_reminder_id uuid,
  p_taken boolean,
  p_dose_date date
)
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_reminder public.medication_reminders%rowtype;
  v_stock integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in before updating a medicine.'
      using errcode = '42501';
  end if;

  if p_taken is null or p_dose_date is null then
    raise exception 'A taken status and dose date are required.'
      using errcode = '22004';
  end if;

  select *
    into v_reminder
    from public.medication_reminders
   where id = p_reminder_id
     and user_id = auth.uid()
   for update;

  if not found then
    raise exception 'Medicine reminder was not found.'
      using errcode = 'P0002';
  end if;

  if p_taken then
    if v_reminder.last_taken_on is not distinct from p_dose_date then
      return v_reminder.stock_remaining;
    end if;

    if v_reminder.stock_remaining is not null then
      if v_reminder.stock_remaining < v_reminder.units_per_dose then
        raise exception 'Not enough units remain. Update the medicine stock before marking it taken.'
          using errcode = '23514';
      end if;
      v_stock := v_reminder.stock_remaining - v_reminder.units_per_dose;
    end if;

    update public.medication_reminders
       set last_taken_on = p_dose_date,
           stock_remaining = v_stock
     where id = p_reminder_id
       and user_id = auth.uid();

    insert into public.medication_dose_logs (
      reminder_id,
      user_id,
      dose_date,
      medicine_name,
      dose,
      reminder_time
    )
    values (
      v_reminder.id,
      auth.uid(),
      p_dose_date,
      v_reminder.name,
      v_reminder.dose,
      v_reminder.reminder_time
    )
    on conflict (reminder_id, dose_date) do nothing;
  else
    if v_reminder.last_taken_on is distinct from p_dose_date then
      return v_reminder.stock_remaining;
    end if;

    if v_reminder.stock_remaining is not null then
      v_stock := v_reminder.stock_remaining + v_reminder.units_per_dose;
    end if;

    update public.medication_reminders
       set last_taken_on = null,
           stock_remaining = v_stock
     where id = p_reminder_id
       and user_id = auth.uid();

    delete from public.medication_dose_logs
     where reminder_id = p_reminder_id
       and user_id = auth.uid()
       and dose_date = p_dose_date;
  end if;

  return v_stock;
end;
$$;

revoke all on function public.set_medication_dose_taken(uuid, boolean, date)
  from public;
grant execute on function public.set_medication_dose_taken(uuid, boolean, date)
  to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length
    check (display_name is null or char_length(display_name) <= 100)
);

alter table public.profiles enable row level security;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_profile_updated_at() from public, anon, authenticated;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_profile_updated_at();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

insert into public.profiles (id, display_name)
select id, nullif(raw_user_meta_data ->> 'full_name', '')
from auth.users
on conflict (id) do nothing;

create table if not exists public.user_activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  action_type text not null check (action_type in (
    'reminder_created',
    'reminder_updated',
    'reminder_deleted',
    'stock_adjusted',
    'dose_marked_taken',
    'dose_marked_not_taken'
  )),
  target_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists user_activity_log_user_created_idx
  on public.user_activity_log (user_id, created_at desc);

alter table public.user_activity_log enable row level security;

revoke all on public.user_activity_log from anon, authenticated;
grant select on public.user_activity_log to authenticated;

drop policy if exists "Users can read their own activity"
  on public.user_activity_log;
create policy "Users can read their own activity"
  on public.user_activity_log
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.log_medication_reminder_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action_type text;
begin
  if tg_op = 'INSERT' then
    insert into public.user_activity_log (user_id, action_type, target_id)
    values (new.user_id, 'reminder_created', new.id);
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.user_activity_log (user_id, action_type, target_id)
    values (old.user_id, 'reminder_deleted', old.id);
    return old;
  end if;

  if old.last_taken_on is distinct from new.last_taken_on then
    v_action_type := case
      when new.last_taken_on is null then 'dose_marked_not_taken'
      else 'dose_marked_taken'
    end;
    insert into public.user_activity_log (user_id, action_type, target_id)
    values (new.user_id, v_action_type, new.id);
  end if;

  if (to_jsonb(old) -> 'stock_remaining')
       is distinct from
     (to_jsonb(new) -> 'stock_remaining')
     and old.last_taken_on is not distinct from new.last_taken_on then
    insert into public.user_activity_log (user_id, action_type, target_id)
    values (new.user_id, 'stock_adjusted', new.id);
  end if;

  if (to_jsonb(old) - 'last_taken_on' - 'created_at' - 'stock_remaining')
     is distinct from
     (to_jsonb(new) - 'last_taken_on' - 'created_at' - 'stock_remaining') then
    insert into public.user_activity_log (user_id, action_type, target_id)
    values (new.user_id, 'reminder_updated', new.id);
  end if;

  return new;
end;
$$;

revoke all on function public.log_medication_reminder_activity() from public, anon, authenticated;

drop trigger if exists medication_reminders_activity_log
  on public.medication_reminders;
create trigger medication_reminders_activity_log
  after insert or update or delete on public.medication_reminders
  for each row execute function public.log_medication_reminder_activity();
