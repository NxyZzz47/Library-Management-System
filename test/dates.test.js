const { test } = require('node:test');
const assert = require('node:assert/strict');
const { today, isValidDate, addDays, daysBetween, daysLate } = require('../src/dates');
const { publishYear, toId, toIdList } = require('../src/validate');

test('today uses the given time zone', () => {
  const at = new Date('2026-01-09T18:30:00Z');
  assert.equal(today('Asia/Bangkok', at), '2026-01-10');
  assert.equal(today('UTC', at), '2026-01-09');
});

test('date helpers', () => {
  assert.ok(isValidDate('2024-02-29'));
  assert.ok(!isValidDate('2023-02-29'));
  assert.ok(!isValidDate('10/01/2026'));
  assert.equal(addDays('2026-01-25', 14), '2026-02-08');
  assert.equal(daysBetween('2026-01-24', '2026-01-27'), 3);
  assert.equal(daysLate('2026-01-24', '2026-01-20'), 0);
  assert.equal(daysLate('2026-01-24', '2026-01-27'), 3);
});

test('publish year accepts A.D. and Buddhist era', () => {
  assert.deepEqual(publishYear('2024'), { year: 2024 });
  assert.deepEqual(publishYear('2567'), { year: 2024 });
  assert.ok(publishYear('1500').error);
  assert.ok(publishYear('abc').error);
});

test('id parsing', () => {
  assert.equal(toId('12'), 12);
  assert.equal(toId('0'), null);
  assert.equal(toId('1; DROP'), null);
  assert.deepEqual(toIdList(['1', '2', '2', 'x']), [1, 2]);
  assert.deepEqual(toIdList(undefined), []);
  assert.deepEqual(toIdList('3'), [3]);
});
