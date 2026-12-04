const metersPerDegree = 111195;
const roadRadius = 35;
const cellSize = 100;
const sampleLength = 8;
const minimumRun = 28;
const parallelThreshold = 0.65;

export function createRoadIndex(data) {
  if (!Array.isArray(data.origin) || data.origin.length !== 2 || !data.origin.every(Number.isFinite) ||
      !Array.isArray(data.segments) || !data.segments.length) throw new Error('Invalid road data');
  const cells = new Map();
  for (const [x,y,endX,endY,weight] of data.segments) {
    const dx = endX - x;
    const dy = endY - y;
    const length = Math.hypot(dx,dy);
    if (!length || !Number.isFinite(weight)) continue;
    const road = {x,y,dx,dy,length,weight};
    for (let col = cell(Math.min(x,endX) - roadRadius); col <= cell(Math.max(x,endX) + roadRadius); col++) {
      for (let row = cell(Math.min(y,endY) - roadRadius); row <= cell(Math.max(y,endY) + roadRadius); row++) {
        const key = col + ',' + row;
        if (!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(road);
      }
    }
  }
  const [lat,lng] = data.origin;
  const longitudeScale = Math.cos(lat * Math.PI / 180) * metersPerDegree;
  return {
    cells,
    project:point => [(point[1] - lng) * longitudeScale,(point[0] - lat) * metersPerDegree],
    unproject:([x,y]) => [lat + y / metersPerDegree,lng + x / longitudeScale]
  };
}

function cell(value) {
  return Math.floor(value / cellSize);
}

function nearbyWeight(index, x, y, unitX, unitY) {
  const roads = index.cells.get(cell(x) + ',' + cell(y)) || [];
  let weight = 0;
  for (const road of roads) {
    if (Math.abs(unitX * road.dx + unitY * road.dy) < road.length * parallelThreshold) continue;
    const project = ((x - road.x) * road.dx + (y - road.y) * road.dy) / (road.length * road.length);
    const offset = Math.max(0, Math.min(1, project));
    const distance = Math.hypot(x - road.x - offset * road.dx, y - road.y - offset * road.dy);
    if (distance <= roadRadius) weight = Math.max(weight, road.weight * (1 - distance / (2 * roadRadius)));
  }
  return weight;
}

export function estimateRoadExposure(line, index, includeSections = false) {
  const sections = [];
  let section = [];
  let nearby = 0;
  let weighted = 0;
  let run = 0;
  let runWeighted = 0;
  function flush() {
    // Drop isolated short runs, such as a turn or a short intersection crossing.
    if (run >= minimumRun) {
      nearby += run;
      weighted += runWeighted;
      if (includeSections) sections.push(section);
    }
    if (includeSections && run > 0) section = [];
    run = 0;
    runWeighted = 0;
  }
  let [x,y] = index.project(line[0]);
  for (let i = 1; i < line.length; i++) {
    const [endX,endY] = index.project(line[i]);
    const dx = endX - x;
    const dy = endY - y;
    const length = Math.hypot(dx,dy);
    if (!length) continue;
    const steps = Math.ceil(length / sampleLength);
    const stepLength = length / steps;
    for (let step = 0; step < steps; step++) {
      const along = (step + 0.5) / steps;
      const weight = nearbyWeight(index, x + dx * along, y + dy * along, dx / length, dy / length);
      if (weight) {
        if (includeSections && !run) section.push(index.unproject([x + dx * step / steps,y + dy * step / steps]));
        if (includeSections && step === steps - 1) section.push(line[i]);
        run += stepLength;
        runWeighted += stepLength * weight;
      } else {
        if (includeSections && run && step > 0) section.push(index.unproject([x + dx * step / steps,y + dy * step / steps]));
        flush();
      }
    }
    [x,y] = [endX,endY];
  }
  flush();
  return includeSections ? {nearby,weighted,sections} : {nearby,weighted};
}
