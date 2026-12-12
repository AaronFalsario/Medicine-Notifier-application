alter table public.medication_reminders
  add column if not exists repeat_daily boolean not null default true;
