import {createRoadIndex} from './road-proximity.mjs';

export async function showLocalRoads(map) {
  const response = await fetch('./major-roads.json');
  if (!response.ok) throw new Error('Встроенная схема недоступна');
  const data = await response.json();
  const {unproject} = createRoadIndex(data);
  const roads = data.segments.map(([x, y, endX, endY]) => [unproject([x,y]), unproject([endX,endY])]);
  const pane = map.createPane('desktopRoads');
  pane.style.zIndex = '190';
  pane.style.pointerEvents = 'none';
  const renderer = L.svg({pane:'desktopRoads'});
  L.polyline(roads, {
    renderer, interactive:false, weight:2.5, opacity:.75,
    color:'#718c78', className:'desktop-road-network'
  }).addTo(map);
}
