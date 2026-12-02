import {inArea} from './city-area.mjs';
import {estimateRoadExposure} from './road-proximity.mjs?v=quiet-detours';

const sampleSpacing = 20;
const windowHalfSamples = 4;
const endClearanceSamples = 6;
const minimumBusyMeters = 90;
const lateralOffset = 100;
const minimumStopSeparation = 75;
const detourSearchCutoff = 65;
const maxTrials = 2;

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
  const blocked = locations.map(({lat,lon}) => index.project([lat,lon]));
  const trials = [];
  for (const {leg,midpoint,normal} of corridors) {
    for (const side of [1,-1]) {
      const anchor = midpoint.map((value,axis) => value + side * lateralOffset * normal[axis]);
      const point = index.unproject(anchor);
      if (!inArea(point) || blocked.some(other => distance(anchor,other) < minimumStopSeparation)) continue;
      blocked.push(anchor);
      trials.push({leg,point:{lat:point[0],lng:point[1],searchCutoff:detourSearchCutoff}});
      if (trials.length === maxTrials) return trials;
    }
  }
  return trials;
}
