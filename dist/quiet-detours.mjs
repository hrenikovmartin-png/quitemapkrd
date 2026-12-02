import {inArea} from './city-area.mjs';
import {estimateRoadExposure} from './road-proximity.mjs?v=quiet-detours';
import {routingParameters} from './route-model.mjs?v=quiet-detours';

const sampleSpacing = 20;
const windowHalfSamples = 4;
const endClearanceSamples = 6;
const minimumBusyMeters = 90;
const lateralOffset = 100;
const minimumStopSeparation = 75;
const detourSearchCutoff = 65;
const maxTrials = 2;
const separateCorridors = 260;
const areaHalfLength = 54;
const areaHalfWidth = 28;
const areaStopClearance = 80;

function distance(a,b) {
  return Math.hypot(a[0] - b[0],a[1] - b[1]);
}

function sampleLine(line, index) {
  const vertices = line.map(index.project);
  const samples = [vertices[0]];
  let remaining = sampleSpacing;
  for (let i = 1; i < vertices.length; i++) {
    const from = vertices[i - 1];
    const to = vertices[i];
    const length = distance(from,to);
    for (; remaining < length; remaining += sampleSpacing) {
      const ratio = remaining / length;
      samples.push([from[0] + (to[0] - from[0]) * ratio,from[1] + (to[1] - from[1]) * ratio]);
    }
    remaining -= length;
  }
  return samples;
}

export function findQuietDetours(route,index,locations) {
  const corridors = [];
  for (const [leg,line] of route.legs.entries()) {
    const samples = sampleLine(line,index);
    for (let middle = endClearanceSamples; middle < samples.length - endClearanceSamples; middle += 3) {
      const window = samples.slice(middle - windowHalfSamples, middle + windowHalfSamples + 1);
      const from = window[0];
      const to = window.at(-1);
      const length = distance(from,to);
      if (length < minimumBusyMeters) continue;
      const exposure = estimateRoadExposure(window.map(index.unproject),index);
      if (exposure.nearby < minimumBusyMeters) continue;
      const normal = [-(to[1] - from[1]) / length,(to[0] - from[0]) / length];
      corridors.push({leg,midpoint:samples[middle],normal,weight:exposure.weighted});
    }
  }
  corridors.sort((a,b) => b.weight - a.weight);
  const stops = locations.map(({lat,lon}) => index.project([lat,lon]));
  const trials = [];
  let firstCorridor;
  for (const corridor of corridors) {
    for (const anchor of sideAnchors(corridor,index,stops)) {
      if (trials.some(trial => distance(anchor,index.project([trial.point.lat,trial.point.lng])) < minimumStopSeparation)) continue;
      const [lat,lng] = index.unproject(anchor);
      firstCorridor ??= corridor;
      trials.push({leg:corridor.leg,point:{lat,lng,searchCutoff:detourSearchCutoff}});
      if (trials.length === maxTrials) {
        // Keep both sides for an isolated busy stretch. Otherwise test an explicit exclusion and keep the anchor on the opposite side.
        const firstArea = firstCorridor === corridor && exclusionArea(firstCorridor,index,stops);
        const distinctArea = firstArea && corridors.some(other =>
          distance(firstCorridor.midpoint,other.midpoint) >= separateCorridors &&
          sideAnchors(other,index,stops).length && exclusionArea(other,index,stops));
        return distinctArea ? [{polygon:firstArea},trials[1]] : trials;
      }
    }
  }
  return trials;
}

function sideAnchors({midpoint,normal},index,stops) {
  return [1,-1].map(side => midpoint.map((value,axis) => value + side * lateralOffset * normal[axis]))
    .filter(anchor => inArea(index.unproject(anchor)) && stops.every(stop => distance(anchor,stop) >= minimumStopSeparation));
}

function exclusionArea({midpoint,normal},index,stops) {
  if (stops.some(stop => distance(stop,midpoint) < areaStopClearance)) return null;
  const tangent = [normal[1],-normal[0]];
  const corners = [
    [-areaHalfLength,-areaHalfWidth],[areaHalfLength,-areaHalfWidth],
    [areaHalfLength,areaHalfWidth],[-areaHalfLength,areaHalfWidth]
  ].map(([along,across]) => index.unproject(midpoint.map((value,axis) => value + along * tangent[axis] + across * normal[axis])));
  if (!corners.every(inArea)) return null;
  const ring = corners.map(([lat,lng]) => [lng,lat]);
  return [...ring,ring[0]];
}

export function detourParameters(start,destination,waypoints,trial) {
  if (trial.polygon) {
    const {alternates,...base} = routingParameters(start,destination,'quiet',waypoints);
    return {...base,exclude_polygons:[trial.polygon]};
  }
  const {leg,point} = trial;
  return routingParameters(start,destination,'quiet',[...waypoints.slice(0,leg),point,...waypoints.slice(leg)]);
}
