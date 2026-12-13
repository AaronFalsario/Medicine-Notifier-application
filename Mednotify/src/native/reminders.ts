import type { DoseLogRow, ReminderRow } from './supabase';
import {
  addDaysToDateKey,
  convertClockTime,
  dateKeyInTimeZone,
  DEFAULT_TIME_ZONE,
  type TimeZoneId,
} from '../timezones';

export type ReminderStatus = 'upcoming' | 'taken';

export type Reminder = {
  id: string;
  name: string;
  dose: string;
  time: string;
  repeatDaily: boolean;
  status: ReminderStatus;
  instructions: string | null;
  stockRemaining: number | null;
  stockUnit: string;
  unitsPerDose: number;
  lowStockThreshold: number;
  createdAt: string;
};

export type DoseLog = {
  id: string;
  reminderId: string | null;
  date: string;
  takenAt: string;
  medicineName: string;
  dose: string;
  time: string;
};

type OptionalReminderFields =
  | 'repeat_daily'
  | 'instructions'
  | 'stock_remaining'
  | 'stock_unit'
  | 'units_per_dose'
  | 'low_stock_threshold';

type ReminderRecord = Omit<ReminderRow, OptionalReminderFields>
  & Partial<Pick<ReminderRow, OptionalReminderFields>>;

export const isReminderRow = (value: unknown): value is ReminderRecord => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string'
    && typeof row.user_id === 'string'
    && typeof row.name === 'string'
    && typeof row.dose === 'string'
    && typeof row.reminder_time === 'string'
    && (row.repeat_daily === undefined || typeof row.repeat_daily === 'boolean')
    && (typeof row.last_taken_on === 'string' || row.last_taken_on === null)
    && (row.instructions === undefined || typeof row.instructions === 'string' || row.instructions === null)
    && (row.stock_remaining === undefined || typeof row.stock_remaining === 'number' || row.stock_remaining === null)
    && (row.stock_unit === undefined || typeof row.stock_unit === 'string')
    && (row.units_per_dose === undefined || typeof row.units_per_dose === 'number')
    && (row.low_stock_threshold === undefined || typeof row.low_stock_threshold === 'number')
    && typeof row.created_at === 'string';
};

export const isDoseLogRow = (value: unknown): value is DoseLogRow => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string'
    && (typeof row.reminder_id === 'string' || row.reminder_id === null)
    && typeof row.user_id === 'string'
    && typeof row.dose_date === 'string'
    && typeof row.taken_at === 'string'
    && typeof row.medicine_name === 'string'
    && typeof row.dose === 'string'
    && typeof row.reminder_time === 'string';
};

export const isReminder = (value: unknown): value is Reminder => {
  if (!value || typeof value !== 'object') return false;
  const reminder = value as Record<string, unknown>;
  return typeof reminder.id === 'string'
    && typeof reminder.name === 'string'
    && typeof reminder.dose === 'string'
    && typeof reminder.time === 'string'
    && typeof reminder.repeatDaily === 'boolean'
    && (reminder.status === 'upcoming' || reminder.status === 'taken')
    && (typeof reminder.instructions === 'string' || reminder.instructions === null)
    && (typeof reminder.stockRemaining === 'number' || reminder.stockRemaining === null)
    && typeof reminder.stockUnit === 'string'
    && typeof reminder.unitsPerDose === 'number'
    && typeof reminder.lowStockThreshold === 'number'
    && typeof reminder.createdAt === 'string';
};

export const localDateKey = (date = new Date(), timeZone: TimeZoneId = DEFAULT_TIME_ZONE) =>
  dateKeyInTimeZone(date, timeZone);

export const mapReminder = (row: ReminderRecord, timeZone: TimeZoneId = DEFAULT_TIME_ZONE): Reminder => ({
  id: row.id,
  name: row.name,
  dose: row.dose,
  time: convertClockTime(row.reminder_time, DEFAULT_TIME_ZONE, timeZone),
  repeatDaily: row.repeat_daily ?? true,
  status: row.last_taken_on === localDateKey(new Date(), timeZone) ? 'taken' : 'upcoming',
  instructions: row.instructions ?? null,
  stockRemaining: row.stock_remaining ?? null,
  stockUnit: row.stock_unit ?? 'tablets/capsules',
  unitsPerDose: row.units_per_dose ?? 1,
  lowStockThreshold: row.low_stock_threshold ?? 5,
  createdAt: row.created_at,
});

export const mapDoseLog = (row: DoseLogRow, timeZone: TimeZoneId = DEFAULT_TIME_ZONE): DoseLog => ({
  id: row.id,
  reminderId: row.reminder_id,
  date: row.dose_date,
  takenAt: row.taken_at,
  medicineName: row.medicine_name,
  dose: row.dose,
  time: convertClockTime(row.reminder_time, DEFAULT_TIME_ZONE, timeZone),
});

export const recentDateKeys = (
  count = 7,
  today = new Date(),
  timeZone: TimeZoneId = DEFAULT_TIME_ZONE,
) => {
  const todayKey = localDateKey(today, timeZone);
  return Array.from({ length: count }, (_, index) => addDaysToDateKey(todayKey, index - count + 1));
};

export const formatReminderTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  return `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
};
