import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { applyScrollBatch } from '../extension/totals.js';

function batch(screenfuls, day = '2027-01-01') {
  return { id: randomUUID(), day, screenfuls };
}

test('adds fractional measurements from separate batches on the same day', () => {
  const first = applyScrollBatch({}, batch(0.25));
  const second = applyScrollBatch(first, batch(1.5));
  assert.equal(second['2027-01-01'].screenfuls, 1.75);
  assert.equal(first['2027-01-01'].screenfuls, 0.25);
});

test('replaying a batch preserves the stored total', () => {
  const scroll = batch(2);
  const days = applyScrollBatch({}, scroll);
  assert.equal(applyScrollBatch(days, scroll), days);
});

test('keeps separate date totals and drops older history', () => {
  let days = {};
  for (let date = 1; date <= 8; date += 1) {
    days = applyScrollBatch(days, batch(date, `2027-01-0${date}`));
  }
  assert.equal(Object.keys(days).length, 7);
  assert.equal(days['2027-01-01'], undefined);
  assert.equal(days['2027-01-02'].screenfuls, 2);
  assert.equal(days['2027-01-08'].screenfuls, 8);
});

test('rejects invalid measurements before they can affect totals', () => {
  for (const invalid of [batch(Infinity), batch(-1), batch(0), batch(2, 'yesterday')]) {
    assert.throws(() => applyScrollBatch({}, invalid), TypeError);
  }
});
