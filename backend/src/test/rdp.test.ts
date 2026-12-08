import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simplifyRdp } from '../trips/rdp.js';

test('a straight line collapses to its endpoints', () => {
  const line = [
    { lat: 0, lng: 0 },
    { lat: 0, lng: 0.01 },
    { lat: 0, lng: 0.02 },
    { lat: 0, lng: 0.03 },
  ];
  const simplified = simplifyRdp(line, 25);
  assert.deepEqual(simplified, [line[0], line[3]]);
});

test('a real detour is kept when it exceeds epsilon', () => {
  const withDetour = [
    { lat: 0, lng: 0 },
    { lat: 0.01, lng: 0.01 }, // ~1.1 km off the straight line
    { lat: 0, lng: 0.02 },
  ];
  assert.equal(simplifyRdp(withDetour, 25).length, 3);
});

test('a tiny deviation is dropped', () => {
  const nearly = [
    { lat: 0, lng: 0 },
    { lat: 0.00005, lng: 0.01 }, // ~5 m off
    { lat: 0, lng: 0.02 },
  ];
  assert.equal(simplifyRdp(nearly, 25).length, 2);
});

test('zero and one point are returned unchanged', () => {
  assert.deepEqual(simplifyRdp([], 25), []);
  assert.deepEqual(simplifyRdp([{ lat: 1, lng: 2 }], 25), [{ lat: 1, lng: 2 }]);
});