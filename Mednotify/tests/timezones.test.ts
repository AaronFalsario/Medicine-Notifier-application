import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TIME_ZONE,
  convertClockTime,
  getTimeZoneInfo,
  isTimeZoneId,
  supportedTimeZones,
} from '../src/timezones.ts';

test('supports runtime-valid IANA zones and sensible info for a valid alias', () => {
  assert.equal(isTimeZoneId('America/New_York'), true);
  assert.equal(isTimeZoneId('Not/A_Time_Zone'), false);
  assert.equal(isTimeZoneId(''), false);
  assert.ok(supportedTimeZones.some((zone) => zone.id === 'America/New_York'));
  assert.equal(getTimeZoneInfo('US/Eastern').id, 'US/Eastern');
  assert.equal(getTimeZoneInfo('Not/A_Time_Zone').id, DEFAULT_TIME_ZONE);
  assert.throws(() => convertClockTime('09:00', 'Not/A_Time_Zone', 'Asia/Manila'), /timezone.*invalid/i);
});

test('converts New York times using the offset on the requested date', () => {
  assert.equal(
    convertClockTime('01:30', 'America/New_York', 'Asia/Manila', new Date('2026-03-08T06:30:00Z')),
    '14:30',
  );
  assert.equal(
    convertClockTime('03:30', 'America/New_York', 'Asia/Manila', new Date('2026-03-08T07:30:00Z')),
    '15:30',
  );
  assert.equal(
    convertClockTime('01:30', 'America/New_York', 'Asia/Manila', new Date('2026-11-01T05:30:00Z')),
    '13:30',
  );
  assert.equal(
    convertClockTime('02:30', 'America/New_York', 'Asia/Manila', new Date('2026-11-01T07:30:00Z')),
    '15:30',
  );
});

test('converts non-DST and fractional-offset zones correctly', () => {
  const date = new Date('2026-01-15T12:00:00Z');
  assert.equal(convertClockTime('09:00', 'Asia/Manila', 'Asia/Dubai', date), '05:00');
  assert.equal(convertClockTime('09:00', 'Asia/Kolkata', 'Asia/Manila', date), '11:30');
  assert.equal(convertClockTime('09:00', 'Asia/Kathmandu', 'Asia/Manila', date), '11:15');
});

test('rejects invalid clock times', () => {
  assert.throws(() => convertClockTime('25:00', 'Asia/Manila', 'Asia/Dubai'), /saved reminder time.*invalid/i);
  assert.throws(() => convertClockTime('09:60', 'Asia/Manila', 'Asia/Dubai'), /saved reminder time.*invalid/i);
});
