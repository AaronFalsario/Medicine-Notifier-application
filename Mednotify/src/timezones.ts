export const DEFAULT_TIME_ZONE = 'Asia/Manila';

export const supportedTimeZones = [
  { id: 'Asia/Manila', country: 'Philippines', label: 'Philippines (UTC+8)', offsetMinutes: 480 },
  { id: 'Asia/Dubai', country: 'United Arab Emirates · Dubai', label: 'Dubai (UTC+4)', offsetMinutes: 240 },
] as const;

export type TimeZoneId = (typeof supportedTimeZones)[number]['id'];

export const isTimeZoneId = (value: string | null | undefined): value is TimeZoneId =>
  supportedTimeZones.some((zone) => zone.id === value);

export const getTimeZoneInfo = (timeZone: TimeZoneId) =>
  supportedTimeZones.find((zone) => zone.id === timeZone) ?? supportedTimeZones[0];

export const convertClockTime = (clockTime: string, from: TimeZoneId, to: TimeZoneId): string => {
  const [hours, minutes] = clockTime.slice(0, 5).split(':').map(Number);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
    throw new Error(`The saved reminder time "${clockTime}" is invalid.`);
  }
  const offsetDelta = getTimeZoneInfo(to).offsetMinutes - getTimeZoneInfo(from).offsetMinutes;
  const convertedMinutes = (hours * 60 + minutes + offsetDelta + 1440) % 1440;
  return `${String(Math.floor(convertedMinutes / 60)).padStart(2, '0')}:${String(convertedMinutes % 60).padStart(2, '0')}`;
};

const dateParts = (date: Date, timeZone: TimeZoneId) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === type)?.value);
  return {
    year: part('year'),
    month: part('month'),
    day: part('day'),
    hour: part('hour'),
    minute: part('minute'),
    second: part('second'),
  };
};

export const dateKeyInTimeZone = (date = new Date(), timeZone: TimeZoneId = DEFAULT_TIME_ZONE) => {
  const { year, month, day } = dateParts(date, timeZone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

export const timePartsInTimeZone = (date = new Date(), timeZone: TimeZoneId = DEFAULT_TIME_ZONE) => {
  const { hour, minute } = dateParts(date, timeZone);
  return { hour, minute };
};

export const addDaysToDateKey = (dateKey: string, days: number) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};

const offsetAt = (date: Date, timeZone: TimeZoneId) => {
  const roundedDate = new Date(Math.floor(date.getTime() / 1000) * 1000);
  const { year, month, day, hour, minute, second } = dateParts(roundedDate, timeZone);
  return (Date.UTC(year, month - 1, day, hour, minute, second) - roundedDate.getTime()) / 60_000;
};

export const dateAtTimeInTimeZone = (dateKey: string, clockTime: string, timeZone: TimeZoneId) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hours, minutes] = clockTime.slice(0, 5).split(':').map(Number);
  if (
    !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)
    || !Number.isInteger(hours) || hours < 0 || hours > 23
    || !Number.isInteger(minutes) || minutes < 0 || minutes > 59
  ) {
    throw new Error(`The scheduled date or time "${dateKey} ${clockTime}" is invalid.`);
  }
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hours, minutes);
  let timestamp = wallClockAsUtc - offsetAt(new Date(wallClockAsUtc), timeZone) * 60_000;
  timestamp = wallClockAsUtc - offsetAt(new Date(timestamp), timeZone) * 60_000;
  return new Date(timestamp);
};

export const greetingForTimeZone = (date = new Date(), timeZone: TimeZoneId = DEFAULT_TIME_ZONE) => {
  const { hour } = timePartsInTimeZone(date, timeZone);
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
};

export const formatDateInTimeZone = (date = new Date(), timeZone: TimeZoneId = DEFAULT_TIME_ZONE) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date);
