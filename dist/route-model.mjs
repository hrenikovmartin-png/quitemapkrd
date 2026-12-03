import {inArea, segmentInArea} from './city-area.mjs?v=route-stages';

export function routingParameters(start, destination, profile, waypoints = []) {
  return {
    locations:[{lat:start[0],lon:start[1]}, ...[...waypoints,destination].map(point => ({
      lat:point.lat, lon:point.lng, ...(point.searchCutoff && {search_cutoff:point.searchCutoff})
    }))],
    costing:'pedestrian',
    units:'kilometers',
    shape_format:'polyline6',
    language:'ru-RU',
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

export function metersBetween(a, b) {
  return Math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 78560);
}

function validatedLine(legs,locations) {
  if (!legs.length || legs.length !== locations.length - 1) return null;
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
  if (line.some((point,i) => i > 0 && !segmentInArea(line[i - 1],point))) return null;
  return line;
}

function routeCandidate(trip, locations) {
  const {length:distance, time:duration} = trip?.summary || {};
  if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(duration) || duration <= 0 ||
      !Array.isArray(trip.legs) || trip.legs.length === 0 || trip.legs.length !== locations.length - 1) return null;
  const shapes = trip.legs.map(leg => leg?.shape);
  if (!shapes.every(shape => typeof shape === 'string' && shape.length > 0)) return null;

  try {
    const legs = shapes.map(decodeShape);
    const line = validatedLine(legs,locations);
    if (!line) return null;
    const steps = trip.legs.flatMap((leg,i) => (Array.isArray(leg.maneuvers) ? leg.maneuvers : []).flatMap(maneuver => {
      // A probe added by the router is not a stop the user needs to visit.
      if (([1,2,3].includes(maneuver?.type) && locations[i].search_cutoff) ||
          ([4,5,6].includes(maneuver?.type) && locations[i + 1].search_cutoff)) return [];
      const begin = maneuver?.begin_shape_index;
      const end = maneuver?.end_shape_index;
      if (typeof maneuver?.instruction !== 'string' || !Number.isInteger(begin) || !Number.isInteger(end) ||
          begin < 0 || end < begin || end >= legs[i].length) return [];
      const {length, street_names:streetNames} = maneuver;
      const street = Array.isArray(streetNames) ? streetNames.find(name => typeof name === 'string' && name.trim())?.trim() : undefined;
      const distance = Number.isFinite(length) && length > 0 ? length : undefined;
      return [{instruction:maneuver.instruction,street,distance,line:legs[i].slice(begin,end + 1)}];
    }));
    return {encoded:JSON.stringify(shapes),shapes,legs,line,steps,distance,duration};
  } catch {
    return null;
  }
}

export function collectBackupRoute(response,locations) {
  if (response?.code !== 'Ok') return null;
  const route = Array.isArray(response.routes) && response.routes[0];
  if (!Number.isFinite(route?.distance) || route.distance <= 0 ||
      !Number.isFinite(route.duration) || route.duration <= 0 || !Array.isArray(route.legs) ||
      route.legs.length !== locations.length - 1) return null;
  const legs = [];
  for (const leg of route.legs) {
    if (!Array.isArray(leg?.steps) || !leg.steps.length) return null;
    const points = [];
    for (const step of leg.steps) {
      const coordinates = step?.geometry?.coordinates;
      if (step?.geometry?.type !== 'LineString' || !Array.isArray(coordinates) ||
          !coordinates.length || coordinates.some(pair => !Array.isArray(pair) ||
          pair.length !== 2 || !pair.every(Number.isFinite))) return null;
      const shape = coordinates.map(([lon,lat]) => [lat,lon]);
      if (points.length && metersBetween(points.at(-1),shape[0]) > maxLegGap) return null;
      points.push(...shape);
    }
    legs.push(points);
  }
  const line = validatedLine(legs,locations);
  if (!line) return null;
  return {line,legs,steps:[],distance:route.distance / 1000,duration:route.duration};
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
