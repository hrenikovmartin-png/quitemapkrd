import {inArea} from './city-area.mjs?v=route-stages';

export function makeRouteLink(base,points,mode,demo = false) {
  const url = new URL(base);
  url.hash = '';
  url.search = '';
  if (demo) {
    url.search = new URLSearchParams({demo:'1',mode});
  } else {
    const data = new URLSearchParams({route:'1',mode});
    for (const {lat,lng,name} of points) {
      data.append('p',lat + ',' + lng);
      data.append('n',[...name].slice(0,100).join(''));
    }
    url.hash = data.toString();
  }
  return url.href;
}

export function readRouteLink(hash) {
  if (!hash.startsWith('#route=') || hash.length > 12000) return null;
  const data = new URLSearchParams(hash.slice(1));
  const pairs = data.getAll('p');
  const names = data.getAll('n');
  const mode = data.get('mode');
  if (data.get('route') !== '1' || !['quiet','fast'].includes(mode) ||
      pairs.length < 2 || pairs.length > 7 || names.length !== pairs.length) return null;
  const points = [];
  for (const [i,pair] of pairs.entries()) {
    if (!/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(pair)) return null;
    const [lat,lng] = pair.split(',').map(Number);
    const name = names[i].trim();
    if (!inArea([lat,lng]) || !name || [...name].length > 100) return null;
    points.push({lat,lng,name});
  }
  return {points,mode};
}
