import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectRoutes,compareRoutes,eligibleRoutes,metersBetween,routingParameters} from '../dist/route-model.mjs';
import {segmentInArea,inArea} from '../dist/city-area.mjs';
import {createRoadIndex,estimateRoadExposure} from '../dist/road-proximity.mjs';

const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url)));
const index = createRoadIndex(read('../dist/major-roads.json'));
const catalog = read('../dist/catalog.json');
const demo = read('../dist/demo-route.json');
const cases = read('./fixtures/krasnodar-routes.json').map(({id,places,trips}) => ({
  id, places:places.map(id => catalog.find(place => place.id === id)), replies:trips.map(trip => ({trip}))
}));
cases.push({id:'Демонстрационный маршрут',places:[demo.start,demo.destination],replies:demo.routes});
for (const {id,places,replies} of cases) {
  test('Краснодар — ' + id, () => {
    const start = [places[0].lat,places[0].lng];
    const {locations} = routingParameters(start,places.at(-1),'quiet',places.slice(1,-1));
    const routes = collectRoutes(replies,locations);
    assert.ok(routes.length > 0);
    for (const route of routes) {
      assert.equal(route.legs.length,locations.length - 1);
      route.legs.forEach((leg,i) => {
        for (const [stop,point] of [[locations[i],leg[0]],[locations[i+1],leg.at(-1)]]) {
          assert.ok(metersBetween(point,[stop.lat,stop.lon]) <= 120);
        }
      });
      assert.ok(route.line.every(inArea));
      assert.ok(route.line.every((point,i) => !i || segmentInArea(route.line[i-1],point)));
      route.exposure = estimateRoadExposure(route.line,index,true);
      let shown = 0;
      for (const run of route.exposure.sections) {
        const points = run.map(index.project);
        for (let i=1;i<points.length;i++) shown += Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
      }
      assert.ok(Math.abs(shown-route.exposure.nearby) < .01);
    }
    const {fastest,quieter} = compareRoutes(eligibleRoutes(routes));
    if (replies === demo.routes) assert.ok(quieter);
    if (quieter) {
      assert.ok(quieter.exposure.weighted < fastest.exposure.weighted);
      const requiredSaving = Math.max(50,Math.min(150,fastest.exposure.nearby * .2));
      assert.ok(fastest.exposure.nearby-quieter.exposure.nearby >= requiredSaving);
    }
  });
}
