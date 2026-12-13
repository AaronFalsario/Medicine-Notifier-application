import { getCountryCode, timeZonesNames } from '@vvo/tzdb';

export const DEFAULT_TIME_ZONE = 'Asia/Manila';

export interface TimeZoneInfo {
  id: string;
  country: string;
  label: string;
  /** Offset at module load, for display only; clock conversion uses the date-specific offset. */
  offsetMinutes: number;
}

/** Dynamic IANA zone data means the full set cannot be represented as a literal union. */
export type TimeZoneId = string;

const fallbackTimeZones = [
  { id: 'Asia/Manila', country: 'Philippines', label: 'Philippines (UTC+8)', offsetMinutes: 480 },
  { id: 'Asia/Dubai', country: 'United Arab Emirates · Dubai', label: 'Dubai (UTC+4)', offsetMinutes: 240 },
] as const satisfies readonly TimeZoneInfo[];

const cityName = (timeZone: string) => timeZone.split('/').pop()?.replaceAll('_', ' ') ?? timeZone;

const formatUtcOffset = (offsetMinutes: number) => {
  const sign = offsetMinutes < 0 ? '-' : '+';
  const absoluteMinutes = Math.abs(offsetMinutes);
  const hours = Math.floor(absoluteMinutes / 60);
  const minutes = absoluteMinutes % 60;
  return `UTC${sign}${hours}${minutes === 0 ? '' : `:${String(minutes).padStart(2, '0')}`}`;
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

const offsetAt = (date: Date, timeZone: TimeZoneId) => {
  const roundedDate = new Date(Math.floor(date.getTime() / 1000) * 1000);
  const { year, month, day, hour, minute, second } = dateParts(roundedDate, timeZone);
  return (Date.UTC(year, month - 1, day, hour, minute, second) - roundedDate.getTime()) / 60_000;
};

const regionName = (countryCode: string) => {
  if (typeof Intl.DisplayNames !== 'function') return countryCode;
  return new Intl.DisplayNames(['en'], { type: 'region' }).of(countryCode) ?? countryCode;
};

export const isTimeZoneId = (value: string | null | undefined): value is TimeZoneId => {
  if (typeof value !== 'string' || value.length === 0) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const getRuntimeTimeZoneIds = () => {
  try {
    const runtimeIds = typeof Intl.supportedValuesOf === 'function'
      ? Intl.supportedValuesOf('timeZone')
      : [];
    return [...new Set([...runtimeIds, ...timeZonesNames, 'UTC', 'Etc/UTC'])].filter(isTimeZoneId);
  } catch {
    return [...new Set([...timeZonesNames, 'UTC', 'Etc/UTC'])].filter(isTimeZoneId);
  }
};

const runtimeTimeZoneIds = getRuntimeTimeZoneIds();

/** Computed once at module load from the maintained IANA timezone dataset. */
export const supportedTimeZones = (runtimeTimeZoneIds.length > 0
  ? runtimeTimeZoneIds.map((id): TimeZoneInfo => {
    const countryCode = getCountryCode(id);
    const country = countryCode ? regionName(countryCode) : 'UTC';
    const offsetMinutes = offsetAt(new Date(), id);
    return {
      id,
      country,
      label: `${country} · ${cityName(id)} (${formatUtcOffset(offsetMinutes)})`,
      offsetMinutes,
    };
  })
  : [...fallbackTimeZones]
).sort((left, right) => left.country.localeCompare(right.country) || left.label.localeCompare(right.label));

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

export const getTimeZoneInfo = (timeZone: TimeZoneId): TimeZoneInfo => {
  const zone = supportedTimeZones.find((item) => item.id === timeZone);
  if (zone) return zone;
  if (!isTimeZoneId(timeZone)) return supportedTimeZones.find((item) => item.id === DEFAULT_TIME_ZONE) ?? fallbackTimeZones[0];

  const countryCode = getCountryCode(timeZone);
  const country = countryCode ? regionName(countryCode) : 'UTC';
  const offsetMinutes = offsetAt(new Date(), timeZone);
  return {
    id: timeZone,
    country,
    label: `${country} · ${cityName(timeZone)} (${formatUtcOffset(offsetMinutes)})`,
    offsetMinutes,
  };
};

export const convertClockTime = (
  clockTime: string,
  from: TimeZoneId,
  to: TimeZoneId,
  date = new Date(),
): string => {
  const [hours, minutes] = clockTime.slice(0, 5).split(':').map(Number);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
    throw new Error(`The saved reminder time "${clockTime}" is invalid.`);
  }
  if (!isTimeZoneId(from) || !isTimeZoneId(to)) {
    throw new Error(`The timezone "${!isTimeZoneId(from) ? from : to}" is invalid.`);
  }

  const dateKey = dateKeyInTimeZone(date, from);
  const instant = dateAtTimeInTimeZone(dateKey, clockTime, from);
  const { hour, minute } = timePartsInTimeZone(instant, to);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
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
