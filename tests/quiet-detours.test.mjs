import assert from 'node:assert/strict';
import test from 'node:test';
import {findQuietDetours} from '../dist/quiet-detours.mjs';
import {createRoadIndex} from '../dist/road-proximity.mjs';
import {routingParameters} from '../dist/route-model.mjs';
import {inArea} from '../dist/city-area.mjs';

const index = createRoadIndex({origin:[45.046,38.983],segments:[[-1100,0,1100,0,4]]});
const fromMap = (x,y) => index.unproject([x,y]);
const location = ([lat,lon]) => ({lat,lon});
const place = ([lat,lng]) => ({lat,lng});

test('proposes two nearby anchors on different sides of a long busy corridor', () => {
  const line = [fromMap(-700,15),fromMap(700,15)];
  const trials = findQuietDetours({legs:[line]},index,line.map(location));
  assert.equal(trials.length,2);
  assert.ok(trials.every(({leg,point}) => leg === 0 && point.searchCutoff === 65 && inArea([point.lat,point.lng])));
  const [first,second] = trials.map(({point}) => index.project([point.lat,point.lng]));
  assert.ok(first[1] > 90 && second[1] < -70);
});

test('skips crossing or already quiet routes', () => {
  const crossing = [fromMap(0,-700),fromMap(0,700)];
  const quiet = [fromMap(-700,90),fromMap(700,90)];
  for (const line of [crossing,quiet]) {
    assert.deepEqual(findQuietDetours({legs:[line]},index,line.map(location)),[]);
  }
});

test('identifies the affected leg so a detour leaves requested stops in order', () => {
  const entrance = fromMap(-700,-500);
  const stop = fromMap(-700,15);
  const end = fromMap(700,15);
  const trials = findQuietDetours({legs:[[entrance,stop],[stop,end]]},index,[entrance,stop,end].map(location));
  assert.ok(trials.length > 0);
  assert.ok(trials.every(({leg}) => leg === 1));
  const waypoints = [place(stop)];
  const {leg,point} = trials[0];
  const request = routingParameters(entrance,place(end),'quiet',[...waypoints.slice(0,leg),point,...waypoints.slice(leg)]);
  assert.deepEqual(request.locations,[location(entrance),location(stop),{lat:point.lat,lon:point.lng,search_cutoff:65},location(end)]);
});
