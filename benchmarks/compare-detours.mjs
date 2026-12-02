import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import fs from 'node:fs/promises';
import {promisify} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {collectRoutes, compareRoutes, eligibleRoutes, improvesExposure, routingParameters} from '../dist/route-model.mjs';
import {createRoadIndex, estimateRoadExposure} from '../dist/road-proximity.mjs';
import {findQuietDetours} from '../dist/quiet-detours.mjs';

const exec = promisify(execFile);
const read = async url => JSON.parse(await fs.readFile(url,'utf8'));
const cases = await read(new URL('./krasnodar-cases.json',import.meta.url));
const catalog = new Map((await read(new URL('../dist/catalog.json',import.meta.url))).map(p => [p.id,p]));
const index = createRoadIndex(await read(new URL('../dist/major-roads.json',import.meta.url)));
const captureDir = process.env.QUIETMAP_BENCHMARK_CAPTURES;
const replay = process.argv.includes('--replay');
if (captureDir) await fs.mkdir(captureDir,{recursive:true});
if (replay && !captureDir) throw new Error('Set QUIETMAP_BENCHMARK_CAPTURES to the capture directory');

let lastRequestAt = 0;
async function request(parameters,timeout) {
  // Pace the benchmark against the shared public service. The browser requests both profiles in parallel.
  await delay(Math.max(0, 1100 - (performance.now() - lastRequestAt)));
  lastRequestAt = performance.now();
  const url = 'https://valhalla1.openstreetmap.de/route?' + new URLSearchParams({json:JSON.stringify(parameters)});
  try {
    const {stdout} = await exec('curl',['--silent','--show-error','--max-time',String(timeout),url],{maxBuffer:4 * 1024 * 1024});
    return JSON.parse(stdout);
  } catch (error) {
    return {benchmark_error:error.code === 28 ? 'timeout' : 'transport_or_invalid_json'};
  }
}

function distance(a,b) {
  return Math.hypot(a[0] - b[0],a[1] - b[1]);
}

function pointAlong(points, meters) {
  let remaining = meters;
  for (let i = 1; i < points.length; i++) {
    const length = distance(points[i - 1],points[i]);
    if (length >= remaining) return points[i - 1].map((p,axis) => p + (points[i][axis] - p) * remaining / length);
    remaining -= length;
  }
  return null;
}

function junctionReversals(route) {
  const legs = route.legs.map(leg => leg.map(index.project));
  let count = 0;
  for (let i = 1; i < legs.length; i++) {
    const before = [...legs[i - 1]].reverse();
    const after = legs[i];
    if ([12,25].every(meters => {
      const approach = pointAlong(before,meters);
      const departure = pointAlong(after,meters);
      return approach && departure && distance(approach,departure) < 6;
    })) count++;
  }
  return count;
}

const score = route => ({...route,exposure:estimateRoadExposure(route.line,index)});
const selected = comparison => comparison.quieter ?? comparison.fastest;
const seconds = route => Math.round(route.duration);
const meters = route => Math.round(route.distance * 1000);
const near = route => Math.round(route.exposure.nearby);
const order = (a,b) => a.duration - b.duration || a.distance - b.distance;
const csv = values => values.map(value => '"' + String(value ?? '').replaceAll('"','""') + '"').join(',');
console.log(csv(['id','group','places_in_order','status','baseline_seconds','detours_seconds','seconds_delta',
  'baseline_meters','detours_meters','meters_delta','baseline_near_major_m','detours_near_major_m','near_major_saved_m',
  'baseline_junction_reversals','detours_junction_reversals','trial_count','trial_valid_count',
  'trial_exposure_gain_count','trial_eligible_gain_count','trial_errors']));

for (const spec of cases) {
  const points = spec.places.map(id => catalog.get(id));
  assert.ok(points.every(Boolean),spec.id);
  const title = points.map(p => p.name).join(' → ');
  const [first,...rest] = points;
  const start = [first.lat,first.lng];
  const destination = rest.at(-1);
  const via = rest.slice(0,-1);
  const parameters = ['fast','quiet'].map(profile => routingParameters(start,destination,profile,via));
  const capturePath = captureDir && captureDir + '/' + spec.id + '.json';
  const receipts = replay ? await read(capturePath) : {base:[],trials:[]};
  if (!replay) for (const parameter of parameters) receipts.base.push(await request(parameter,14));
  const candidates = collectRoutes(receipts.base,parameters[0].locations);
  if (!candidates.length) {
    console.log(csv([spec.id,spec.group,title,'no_valid_route',...Array(11).fill(''),0,0,0,0,
      receipts.base.map(response => response?.benchmark_error ?? response?.error_code ?? 'rejected_geometry').join('|')]));
  } else {
    const scored = eligibleRoutes(candidates).map(score);
    const baseline = compareRoutes(scored);
    const fastest = scored[0];
    const baselineOffersQuieter = Boolean(baseline.quieter) || baseline.fastest !== fastest;
    const trials = baselineOffersQuieter ? [] : findQuietDetours(fastest,index,parameters[0].locations);
    const alternatives = [];
    let validTrials = 0;
    const trialErrors = [];
    for (const [i,{leg,point}] of trials.entries()) {
      const trial = routingParameters(start,destination,'quiet',[...via.slice(0,leg),point,...via.slice(leg)]);
      const response = replay ? receipts.trials[i] : await request(trial,3);
      if (!replay) receipts.trials.push(response);
      const routes = collectRoutes([response],trial.locations);
      if (routes.length) validTrials++;
      else trialErrors.push(response?.benchmark_error ?? response?.error_code ?? 'rejected_geometry');
      alternatives.push(...routes.map(score).filter(route => improvesExposure(route,fastest)));
    }
    const expanded = eligibleRoutes([...scored,...alternatives].sort(order));
    const eligibleGains = alternatives.filter(route => expanded.includes(route)).length;
    const proposed = alternatives.length ? compareRoutes(expanded) : baseline;
    const original = selected(baseline);
    const preview = selected(proposed);
    let status = baselineOffersQuieter ? 'base_has_quieter' : 'no_busy_corridor';
    if (trials.length) status = original.encoded === preview.encoded ? 'no_gain' : 'changed';
    console.log(csv([spec.id,spec.group,title,status,
      seconds(original),seconds(preview),seconds(preview) - seconds(original),
      meters(original),meters(preview),meters(preview) - meters(original),
      near(original),near(preview),near(original) - near(preview),
      junctionReversals(original),junctionReversals(preview),trials.length,validTrials,alternatives.length,eligibleGains,trialErrors.join('|')]));
  }
  if (capturePath && !replay) await fs.writeFile(capturePath,JSON.stringify(receipts));
}
