import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRouteLink,readRouteLink} from '../dist/route-link.mjs';

const base = 'https://example.test/quitemapkrd/dist/?demo=1#old';
const points = [
  {lat:45.046,lng:38.983,name:'Старт'},
  {lat:45.038,lng:38.978,name:'Через & парк № 2'},
  {lat:45.0275,lng:38.9682,name:'Финиш'}
];
test('route links restore named stops in order and the selected mode', () => {
  const url = new URL(makeRouteLink(base,points,'fast'));
  assert.equal(url.pathname,'/quitemapkrd/dist/');
  assert.equal(url.search,'');
  assert.deepEqual(readRouteLink(url.hash),{points,mode:'fast'});
  assert.equal(makeRouteLink(base,points,'quiet',true),'https://example.test/quitemapkrd/dist/?demo=1&mode=quiet');
});
test('rejects invalid coordinates, too many stops or a missing destination', () => {
  for (const list of [[points[0]],Array(8).fill(points[0]),[points[0],{lat:55.75,lng:37.62,name:'Москва'}]]) {
    assert.equal(readRouteLink(new URL(makeRouteLink(base,list,'quiet')).hash),null);
  }
  assert.equal(readRouteLink('#route=1&mode=fast&p=,&n=A&p=45.04,38.98&n=B'),null);
});
