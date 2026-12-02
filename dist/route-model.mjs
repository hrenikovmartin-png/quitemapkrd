import {inArea} from './city-area.mjs';

export function routingParameters(start, destination, profile, waypoints = []) {
  return {
    locations:[{lat:start[0],lon:start[1]}, ...[...waypoints,destination].map(point => ({lat:point.lat,lon:point.lng}))],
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
      value |= (chunk & 31) << shift;
      if (chunk < 32) return value & 1 ? ~(value >>> 1) : value >>> 1;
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

export function routeCandidate(trip) {
  const shapes = trip?.legs?.map(leg => leg.shape);
  if (!shapes?.length || !shapes.every(shape => typeof shape === 'string') || !Number.isFinite(trip.summary?.length) || !Number.isFinite(trip.summary?.time)) return null;
  try {
    const line = shapes.flatMap(decodeShape);
    if (line.length < 2 || !line.every(inArea)) return null;
    // Some road edges have few geometry points. Check intermediate points near the city boundary too.
    for (let i = 1; i < line.length; i++) {
      const [lat,lng] = line[i - 1];
      const dLat = line[i][0] - lat;
      const dLng = line[i][1] - lng;
      const steps = Math.ceil(Math.hypot(dLat, dLng * 0.707) * 111195 / 20);
      for (let step = 1; step < steps; step++) {
        if (!inArea([lat + dLat * step / steps, lng + dLng * step / steps])) return null;
      }
    }
    return {encoded:shapes.join("|"),shapes,line,distance:trip.summary.length,duration:trip.summary.time};
  } catch {
    return null;
  }
}

export function collectRoutes(responses) {
  const routes = new Map();
  for (const response of responses) {
    for (const trip of [response.trip, ...(response.alternates || []).map(alternate => alternate.trip)]) {
      const route = routeCandidate(trip);
      if (route && (!routes.has(route.encoded) || routes.get(route.encoded).duration > route.duration)) {
        routes.set(route.encoded, route);
      }
    }
  }
  return [...routes.values()].sort((a,b) => a.duration - b.duration || a.distance - b.distance);
}

export function eligibleRoutes(routes) {
  const fastest = routes[0];
  const detour = Math.min(480, Math.max(180, fastest.duration * 0.25));
  return routes.filter(route => route.duration <= fastest.duration + detour);
}

export function compareRoutes(routes) {
  const fastest = routes[0];
  if (!fastest.exposure) return {fastest};
  const meaningful = Math.max(50, Math.min(150, fastest.exposure.nearby * 0.2));
  const alternatives = routes.slice(1).filter(route => route.exposure && fastest.exposure.nearby - route.exposure.nearby >= meaningful);
  alternatives.sort((a,b) => a.exposure.weighted - b.exposure.weighted || a.exposure.nearby - b.exposure.nearby || a.duration - b.duration);
  const quieter = alternatives[0];
  if (!quieter) return {fastest};
  if (Math.round(fastest.duration / 60) === Math.round(quieter.duration / 60)) return {fastest:quieter};
  return {fastest,quieter};
}
