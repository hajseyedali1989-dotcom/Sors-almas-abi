import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIranianPhone } from '../src/phone.js';

test('normalizes Iranian mobile numbers', () => {
  assert.equal(normalizeIranianPhone('09123456789'), '09123456789');
  assert.equal(normalizeIranianPhone('+989123456789'), '09123456789');
  assert.equal(normalizeIranianPhone('00989123456789'), '09123456789');
  assert.equal(normalizeIranianPhone(' +98 (912) 345-6789 '), '09123456789');
});

test('rejects invalid mobile numbers', () => {
  for (const value of ['', null, '02123456789', '0912345678', '091234567890', '+44123456789']) {
    assert.equal(normalizeIranianPhone(value), null);
  }
});
