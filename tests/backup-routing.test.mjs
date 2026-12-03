import assert from 'node:assert/strict';
import test from 'node:test';
import {collectBackupRoute} from '../dist/route-model.mjs';

const points = [[45.021,38.982],[45.023,38.986],[45.025,38.989]];
const locations = points.map(([lat,lon]) => ({lat,lon}));
const leg = line => ({
  steps:[{geometry:{type:'LineString',coordinates:line.map(([lat,lon]) => [lon,lat])}}]
});
const reply = legs => ({code:'Ok',routes:[{distance:1050,duration:810,legs}]});

test('accepts a backup route through every stop and converts metres to kilometres', () => {
  const result = collectBackupRoute(reply([leg(points.slice(0,2)),leg(points.slice(1))]),locations);
  assert.equal(result.legs.length,2);
  assert.equal(result.distance,1.05);
  assert.equal(result.duration,810);
});

test('rejects backup routes that miss a stop or jump between steps', () => {
  assert.equal(collectBackupRoute(reply([leg(points)]),locations),null);
  const a = leg([points[0],[45.022,38.984]]);
  const b = leg([[45.0222,38.984],points[1]]);
  assert.equal(collectBackupRoute(reply([{steps:[...a.steps,...b.steps]},leg(points.slice(1))]),locations),null);
});

test('rejects a backup route whose line crosses the city border', () => {
  const from = [45.05103842640687,38.8320084314575];
  const to = [45.05094056722805,38.83209561467459];
  assert.equal(collectBackupRoute(reply([leg([from,to])]),[from,to].map(([lat,lon]) => ({lat,lon}))),null);
});
