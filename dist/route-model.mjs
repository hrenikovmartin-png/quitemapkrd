import {inArea} from './city-area.mjs';

export function routingParameters(start, destination, profile, waypoints = []) {
  return {
    locations:[{lat:start[0],lon:start[1]}, ...[...waypoints,destination].map(point => ({
      lat:point.lat, lon:point.lng, ...(point.searchCutoff && {search_cutoff:point.searchCutoff})
    }))],
    costing:'pedestrian',
    units:'kilometers',
    shape_format:'polyline6',
    ...(profile === 'quiet' && {
      ...(!waypoints.length && {alternates:2}),
      costing_options:{pedestrian:{walkway_factor:0.65,sidewalk_factor:0.95,use_living_streets:1}}
    })
  };
}

function decodeShape(encoded) {
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  function delta() {
    let value = 0;
    for (let shift = 0; index < encoded.length && shift < 35; shift += 5) {
      const chunk = encoded.charCodeAt(index++) - 63;
      if (chunk < 0 || chunk > 63) break;
      if (shift === 30 && chunk > 3) break;
      value += (chunk & 31) * 2 ** shift;
      if (chunk < 32) return value % 2 ? -(value + 1) / 2 : value / 2;
    }
    throw new Error('Invalid route geometry');
  }
  const points = [];
  while (index < encoded.length) {
    latitude += delta();
    longitude += delta();
    points.push([latitude / 1e6, longitude / 1e6]);
  }
  return points;
}

const maxSnapDistance = 120;
const maxLegGap = 2;

function metersBetween(a, b) {
  return Math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 78560);
}

function routeCandidate(trip, locations) {
  const {length:distance, time:duration} = trip?.summary || {};
  if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(duration) || duration <= 0 ||
      !Array.isArray(trip.legs) || trip.legs.length === 0 || trip.legs.length !== locations.length - 1) return null;
  const shapes = trip.legs.map(leg => leg?.shape);
  if (!shapes.every(shape => typeof shape === 'string' && shape.length > 0)) return null;

  try {
    const legs = shapes.map(decodeShape);
    const stops = locations.map(location => ({
      point:[location.lat,location.lon],
      snapDistance:Math.min(location.search_cutoff ?? maxSnapDistance,maxSnapDistance)
    }));
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      if (leg.length < 2 || metersBetween(leg[0],stops[i].point) > stops[i].snapDistance ||
          metersBetween(leg.at(-1),stops[i + 1].point) > stops[i + 1].snapDistance ||
          (i && metersBetween(legs[i - 1].at(-1),leg[0]) > maxLegGap)) return null;
    }
    const line = legs.flat();
    if (!line.every(inArea)) return null;
    // Some road edges have few geometry points. Check intermediate points near the city boundary too.
    for (let i = 1; i < line.length; i++) {
      const [lat,lng] = line[i - 1];
      const dLat = line[i][0] - lat;
      const dLng = line[i][1] - lng;
      const steps = Math.ceil(metersBetween(line[i - 1],line[i]) / 20);
      for (let step = 1; step < steps; step++) {
        if (!inArea([lat + dLat * step / steps, lng + dLng * step / steps])) return null;
      }
    }
    return {encoded:JSON.stringify(shapes),shapes,legs,line,distance,duration};
  } catch {
    return null;
  }
}

export function collectRoutes(responses, locations) {
  const routes = new Map();
  for (const response of responses) {
    const alternates = Array.isArray(response?.alternates) ? response.alternates : [];
    for (const trip of [response?.trip, ...alternates.map(alternate => alternate?.trip)]) {
      const route = routeCandidate(trip, locations);
      const previous = route && routes.get(route.encoded);
      if (route && (!previous || previous.duration > route.duration)) routes.set(route.encoded, route);
    }
  }
  return [...routes.values()].sort((a,b) => a.duration - b.duration || a.distance - b.distance);
}

export function eligibleRoutes(routes) {
  const fastest = routes[0];
  const detour = Math.min(480, Math.max(180, fastest.duration * 0.25));
  return routes.filter(route => route.duration <= fastest.duration + detour);
}

export function durationMinutes(route) {
  return Math.max(1, Math.round(route.duration / 60));
}

export function improvesExposure(route, reference) {
  if (!route.exposure || !reference.exposure) return false;
  const meaningful = Math.max(50, Math.min(150, reference.exposure.nearby * 0.2));
  return route.exposure.weighted < reference.exposure.weighted &&
    reference.exposure.nearby - route.exposure.nearby >= meaningful;
}

export function compareRoutes(routes) {
  const fastest = routes[0];
  const alternatives = routes.slice(1).filter(route => improvesExposure(route,fastest));
  alternatives.sort((a,b) => a.exposure.weighted - b.exposure.weighted || a.exposure.nearby - b.exposure.nearby || a.duration - b.duration);
  const quieter = alternatives[0];
  if (!quieter) return {fastest};
  if (durationMinutes(fastest) === durationMinutes(quieter)) return {fastest:quieter};
  return {fastest,quieter};
}
