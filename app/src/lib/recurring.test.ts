import assert from 'node:assert/strict';
import test from 'node:test';

import * as R from './recurring.ts';

const rule = (over: Partial<R.RecurringRule> = {}): R.RecurringRule => ({
  id: 'r', accountId: 'b', kind: 'gider', amountKurus: 15_000_00, category: 'kira', note: 'Kira', day: 5, startDate: '2026-10-05', lastDate: '2026-10-05', ...over,
});

test('catch-up: generates missed months up to today', () => {
  assert.deepEqual(R.dueDates(rule(), '2026-12-14'), ['2026-11-05', '2026-12-05']);
  assert.deepEqual(R.dueDates(rule({ lastDate: '2026-12-05' }), '2026-12-14'), []);
  assert.deepEqual(R.dueDates(rule({ lastDate: '2026-12-05' }), '2027-01-05'), ['2027-01-05']);
  // day 31 lands on the last day of short months
  assert.deepEqual(R.dueDates(rule({ day: 31, startDate: '2027-01-31', lastDate: '2027-01-31' }), '2027-04-30'), ['2027-02-28', '2027-03-31', '2027-04-30']);
  // long absence is capped
  assert.equal(R.dueDates(rule({ lastDate: '2020-01-05', startDate: '2020-01-05' }), '2026-12-14').length, R.MAX_CATCH_UP);
});

test('start date in the future: nothing due yet', () => {
  const r = rule({ startDate: '2027-01-05', lastDate: null });
  assert.deepEqual(R.dueDates(r, '2026-12-14'), []);
  assert.equal(R.nextDate(r, '2026-12-14'), '2027-01-05');
});

test('next date and upcoming in a month', () => {
  assert.equal(R.nextDate(rule({ lastDate: '2026-12-05' }), '2026-12-14'), '2027-01-05');
  assert.equal(R.nextDate(rule({ day: 20, lastDate: '2026-11-20' }), '2026-12-14'), '2026-12-20');
  const rules = [rule({ lastDate: '2026-12-05' }), rule({ id: 's', day: 20, lastDate: '2026-11-20' })];
  assert.deepEqual(R.upcomingInMonth(rules, '2026-12', '2026-12-14').map((x) => [x.date, x.rule.id]), [['2026-12-20', 's']]);
  assert.deepEqual(R.upcomingInMonth(rules, '2027-01', '2026-12-14').map((x) => [x.date, x.rule.id]), [['2027-01-05', 'r'], ['2027-01-20', 's']]);
});

test('Turkish ordinal day text', () => {
  assert.deepEqual([1, 2, 3, 5, 6, 9, 10, 15, 20, 28, 30, 31].map(R.dayText), [
    "her ayın 1'i", "her ayın 2'si", "her ayın 3'ü", "her ayın 5'i", "her ayın 6'sı", "her ayın 9'u",
    "her ayın 10'u", "her ayın 15'i", "her ayın 20'si", "her ayın 28'i", "her ayın 30'u", "her ayın 31'i",
  ]);
});
