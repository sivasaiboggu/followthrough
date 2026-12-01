// Relative-date resolution: every case the extractor can meet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findDuePhrase, nextWeekday, endOfWeek, nextWeekMonday, formatDue, isValidISODate } from '../src/dates.js';

const FRI = '2026-11-20'; // Friday
const WED = '2026-11-18'; // Wednesday
const SUN = '2026-11-22'; // Sunday

test('nextWeekday: same weekday resolves to the same day', () => {
  assert.equal(nextWeekday(new Date('2026-11-20T00:00:00Z'), 5).toISOString().slice(0, 10), '2026-11-20');
  assert.equal(nextWeekday(new Date('2026-11-20T00:00:00Z'), 1).toISOString().slice(0, 10), '2026-11-23');
});

test('endOfWeek: Friday of the meeting week, next Friday after a Sunday', () => {
  assert.equal(endOfWeek(new Date('2026-11-20T00:00:00Z')).toISOString().slice(0, 10), '2026-11-20');
  assert.equal(endOfWeek(new Date('2026-11-18T00:00:00Z')).toISOString().slice(0, 10), '2026-11-20');
  assert.equal(endOfWeek(new Date('2026-11-22T00:00:00Z')).toISOString().slice(0, 10), '2026-11-27');
});

test('nextWeekMonday', () => {
  assert.equal(nextWeekMonday(new Date('2026-11-20T00:00:00Z')).toISOString().slice(0, 10), '2026-11-23');
  assert.equal(nextWeekMonday(new Date('2026-11-18T00:00:00Z')).toISOString().slice(0, 10), '2026-11-23');
});

test('findDuePhrase: weekday phrases', () => {
  assert.equal(findDuePhrase("I'll have it ready by Friday", FRI).date, '2026-11-20');
  assert.equal(findDuePhrase('Send it by Monday', FRI).date, '2026-11-23');
  assert.equal(findDuePhrase('Send it next Monday', FRI).date, '2026-11-30');
  assert.equal(findDuePhrase('Tell them on Monday', FRI).date, '2026-11-23');
  assert.equal(findDuePhrase('before Thursday', WED).date, '2026-11-19');
});

test('findDuePhrase: today / tomorrow / EOD / noon', () => {
  assert.equal(findDuePhrase('Pick this up today', FRI).date, '2026-11-20');
  assert.equal(findDuePhrase("I'll ship it by EOD tomorrow", FRI).date, '2026-11-21');
  assert.equal(findDuePhrase('EOD Friday works', FRI).date, '2026-11-20');
  assert.equal(findDuePhrase('I will post it by noon', FRI).date, '2026-11-20');
  assert.equal(findDuePhrase('by end of day', FRI).date, '2026-11-20');
});

test('findDuePhrase: explicit month/day', () => {
  assert.equal(findDuePhrase('Send the update by 25 Nov', FRI).date, '2026-11-25');
  assert.equal(findDuePhrase('Send the update by Nov 25', FRI).date, '2026-11-25');
  assert.equal(findDuePhrase('Due 15 December', FRI).date, '2026-12-15');
});

test('findDuePhrase: week phrases', () => {
  assert.equal(findDuePhrase('by end of week', FRI).date, '2026-11-20');
  assert.equal(findDuePhrase('by end of week', WED).date, '2026-11-20');
  assert.equal(findDuePhrase('next week', FRI).date, '2026-11-23');
  assert.equal(findDuePhrase('in two weeks', FRI).date, '2026-12-04');
  assert.equal(findDuePhrase('in a week', FRI).date, '2026-11-27');
});

test('findDuePhrase: no date phrase returns null (never guessed)', () => {
  assert.equal(findDuePhrase("I'll update the changelog once the fix ships", FRI), null);
  assert.equal(findDuePhrase('Same time tomorrow, and I will own the launch email', FRI).date, '2026-11-21');
});

test('findDuePhrase: span marks the phrase so the task can be cleaned', () => {
  const found = findDuePhrase("I'll send the mockups by Monday", FRI);
  assert.equal('I\'ll send the mockups by Monday'.slice(found.span[0], found.span[1]), 'by Monday');
});

test('formatDue', () => {
  assert.equal(formatDue('2026-11-20'), 'Fri 20 Nov');
  assert.equal(formatDue('2026-11-23'), 'Mon 23 Nov');
  assert.equal(formatDue('2026-11-25'), 'Wed 25 Nov');
});

test('findDuePhrase: month dates roll to next year when before the meeting', () => {
  assert.equal(findDuePhrase('by 5 Jan', '2026-12-15').date, '2027-01-05');
  assert.equal(findDuePhrase('by 25 Nov', '2026-12-15').date, '2027-11-25');
  assert.equal(findDuePhrase('by 15 Dec', '2026-12-15').date, '2026-12-15');
  assert.equal(findDuePhrase('by 20 Dec', '2026-12-15').date, '2026-12-20');
});

test('findDuePhrase: impossible dates are rejected, not normalised', () => {
  assert.equal(findDuePhrase('by 30 Feb', FRI), null);
  assert.equal(findDuePhrase('by 99 Nov', FRI), null);
  assert.equal(findDuePhrase('by 0 Nov', FRI), null);
  assert.equal(findDuePhrase('by 31 Apr', FRI), null);
  assert.equal(findDuePhrase('by 29 Feb', FRI), null);
  assert.equal(findDuePhrase('by 29 Feb', '2028-02-10').date, '2028-02-29');
  assert.equal(findDuePhrase('by 31 Jan', FRI).date, '2027-01-31');
});

test('findDuePhrase: a bare weekday is a due date, like bare today', () => {
  assert.equal(findDuePhrase("I'll send it Friday", FRI).date, '2026-11-20');
  assert.equal(findDuePhrase("I'll send it Monday", FRI).date, '2026-11-23');
  const found = findDuePhrase("I'll send it Friday", FRI);
  assert.equal("I'll send it Friday".slice(found.span[0], found.span[1]), 'Friday');
});

test('findDuePhrase: "in N weeks" accepts digits as well as words', () => {
  assert.equal(findDuePhrase('send it in 2 weeks', FRI).date, '2026-12-04');
  assert.equal(findDuePhrase('send it in 3 weeks', FRI).date, '2026-12-11');
  assert.equal(findDuePhrase('send it in 1 week', FRI).date, '2026-11-27');
});

test('isValidISODate: real dates only', () => {
  assert.equal(isValidISODate('2026-02-28'), true);
  assert.equal(isValidISODate('2028-02-29'), true);
  assert.equal(isValidISODate('2026-02-30'), false);
  assert.equal(isValidISODate('2026-13-01'), false);
  assert.equal(isValidISODate('2026-11-00'), false);
  assert.equal(isValidISODate('2026-11-5'), false);
  assert.equal(isValidISODate('not-a-date'), false);
});
