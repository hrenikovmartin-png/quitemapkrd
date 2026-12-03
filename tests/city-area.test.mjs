import assert from 'node:assert/strict';
import test from 'node:test';
import {inArea,segmentInArea} from '../dist/city-area.mjs';

test('rejects a short border crossing even when both vertices are in Krasnodar', () => {
  const from = [45.05103842640687,38.8320084314575];
  const to = [45.05094056722805,38.83209561467459];
  assert.ok(inArea(from) && inArea(to));
  assert.equal(segmentInArea(from,to),false);
  assert.equal(segmentInArea(to,from),false);
});

test('accepts a segment wholly within the city', () => {
  assert.ok(segmentInArea([45.02,38.969],[45.0243,38.9715]));
});
