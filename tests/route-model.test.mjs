import assert from 'node:assert/strict';
import test from 'node:test';
import {collectRoutes, compareRoutes, routingParameters} from '../dist/route-model.mjs';

const start = [45.046,38.983];
const stop = {lat:45.038,lng:38.978};
const destination = {lat:45.0275,lng:38.9682};
const {locations} = routingParameters(start,destination,'quiet',[stop]);

function encodeShape(points) {
  const previous = [0,0];
  let shape = '';
  for (const point of points) {
    for (let axis = 0; axis < 2; axis++) {
      const current = Math.round(point[axis] * 1e6);
      const delta = current - previous[axis];
      previous[axis] = current;
      let value = delta < 0 ? -delta * 2 - 1 : delta * 2;
      while (value >= 32) {
        shape += String.fromCharCode((value % 32 | 32) + 63);
        value = Math.floor(value / 32);
      }
      shape += String.fromCharCode(value + 63);
    }
  }
  return shape;
}

const points = locations.map(({lat,lon}) => [lat,lon]);
const trip = {
  legs:[{shape:encodeShape(points.slice(0,2))},{shape:encodeShape(points.slice(1))}],
  summary:{length:2,time:1500}
};

test('a malformed reply or alternate cannot discard a valid profile', () => {
  const result = collectRoutes([
    null,
    {trip:{...trip,legs:[null]}, alternates:[null,{trip:{...trip,summary:{length:-1,time:90}}}]},
    {trip,alternates:{}}
  ], locations);
  assert.equal(result.length, 1);
  assert.equal(result[0].shapes.length, 2);
});

test('missing legs, skipped stops and jumps between legs are rejected', () => {
  const shifted = [stop.lat + 0.00015,stop.lng];
  const disconnected = [trip.legs[0],{shape:encodeShape([shifted,points[2]])}];
  assert.equal(collectRoutes([{trip:{...trip,legs:trip.legs.slice(0,1)}}], locations).length, 0);
  assert.equal(collectRoutes([{trip:{...trip,legs:disconnected}}], locations).length, 0);
  const wrongStop = [{...locations[0]},{lat:45.05,lon:38.98},locations[2]];
  assert.equal(collectRoutes([{trip}], wrongStop).length, 0);
  assert.equal(collectRoutes([{trip}], [...locations].reverse()).length, 0);
});

const candidate = (duration,nearby,weighted) => ({duration,exposure:{nearby,weighted}});

test('a quieter label requires both less exposure distance and a lower weighted score', () => {
  const fastest = candidate(600,280,700);
  const besideHeavierRoads = candidate(680,100,900);
  const quieter = candidate(725,125,480);
  assert.deepEqual(compareRoutes([fastest,besideHeavierRoads]),{fastest});
  assert.equal(compareRoutes([fastest,besideHeavierRoads,quieter]).quieter,quieter);
});

test('routes shown with the same duration do not offer a zero-minute tradeoff', () => {
  const quieter = candidate(35,0,0);
  assert.deepEqual(compareRoutes([candidate(29,280,700),quieter]),{fastest:quieter});
});

test('an optional detour anchor is rejected when it snaps beyond its smaller search radius', () => {
  const shifted = {lat:stop.lat + 0.0008,lon:stop.lng};
  assert.equal(collectRoutes([{trip}], [locations[0],shifted,locations[2]]).length, 1);
  assert.equal(collectRoutes([{trip}], [locations[0],{...shifted,search_cutoff:65},locations[2]]).length, 0);
});

test('walking directions preserve distance and the first known street', () => {
  const maneuver = {instruction:'Поверните направо',begin_shape_index:0,end_shape_index:1,length:0.2,street_names:['', 'улица Красная']};
  const arrival = {instruction:'Вы на месте',begin_shape_index:1,end_shape_index:1,length:0};
  const legs = [{...trip.legs[0],maneuvers:[maneuver,arrival]},trip.legs[1]];
  const [route] = collectRoutes([{trip:{...trip,legs}}],locations);
  assert.deepEqual(route.steps.map(({distance,street}) => [distance,street]), [[0.2,'улица Красная'],[undefined,undefined]]);
});
