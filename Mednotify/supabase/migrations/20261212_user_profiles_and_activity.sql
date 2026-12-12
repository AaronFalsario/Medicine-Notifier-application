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
