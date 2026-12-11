import {makeRouteLink,readRouteLink} from './route-link.mjs';
import {placePhotos} from './place-photos.mjs?v=catalog-52';
import {area, inArea, segmentInArea} from './city-area.mjs?v=route-stages';
import {routingParameters, collectRoutes, eligibleRoutes, compareRoutes, durationMinutes, improvesExposure, metersBetween, collectBackupRoute} from './route-model.mjs?v=route-interface';
import {createRoadIndex, estimateRoadExposure} from './road-proximity.mjs?v=share-route';
import {findQuietDetours, detourParameters} from './quiet-detours.mjs?v=route-backup';

const paths = {
  waves:'<path d="M2 7c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 12c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 17c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  heart:'<path d="M20.8 4.7a5.4 5.4 0 0 0-7.6 0L12 5.9l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.5 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  sort:'<path d="M4 7h16M7 12h10m-7 5h4"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 4.2 1.8c-1.1.9-1.7 1.4-1.7 2.7m0 3h.01"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  park:'<path d="M12 22v-6m-7 0 4-5H7l5-8 5 8h-2l4 5H5Z"/>',
  library:'<path d="M12 6v15M3 4c4 0 7 0 9 2 2-2 5-2 9-2v15c-4 0-7 0-9 2-2-2-5-2-9-2V4Z"/>',
  forest:'<path d="m2 20 7-13 4 7 3-5 6 11H2Zm4-8 3 2 2-2"/>',
  cafe:'<path d="M4 7h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V7Zm13 1h2a2 2 0 1 1 0 4h-2M3 21h16"/>',
  star:'<path fill="currentColor" d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>'
};
const svg = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
const icon = name => '<span data-icon="' + name + '">' + svg(name) + '</span>';
const el = id => document.getElementById(id);
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = svg(node.dataset.icon); });
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);

const categories = {
  all: {label:'Все места', icon:'layers'},
  park: {label:'Парки', name:'Парк'},
  library: {label:'Библиотеки', name:'Библиотека'},
  forest: {label:'Природа', name:'Природа'},
  cafe: {label:'Кафе', name:'Кафе'},
  walk: {label:'Прогулки', name:'Прогулка', icon:'map'},
  pin: {label:'Мои метки', name:'Моя метка', icon:'pin'}
};
const center = [45.052,39.006];
const outsideArea = 'Выберите точку в пределах Краснодара.';
const routingApi = 'https://valhalla1.openstreetmap.de/';
let seed = [];
const themeSelect = el('theme-select');
function applyTheme(theme) {
  const valid = Array.from(themeSelect.options).some(option => option.value === theme);
  document.documentElement.dataset.theme = valid ? theme : 'atlas';
  themeSelect.value = document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.documentElement).getPropertyValue('--top').trim();
}
try {
  applyTheme(localStorage.getItem('quietmap.theme'));
} catch {
  applyTheme('atlas');
}
themeSelect.addEventListener('change', () => {
  applyTheme(themeSelect.value);
  requestAnimationFrame(() => map.invalidateSize());
  try { localStorage.setItem('quietmap.theme',themeSelect.value); } catch { /* The theme still applies for this visit. */ }
});

function load(key) {
  try {
    const value = JSON.parse(localStorage.getItem('quietmap.' + key));
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function persist(key, value) {
  try {
    localStorage.setItem('quietmap.' + key, JSON.stringify(value));
    return true;
  } catch {
    notify('Хранилище браузера недоступно. Изменения не сохранены.');
    return false;
  }
}
let custom = load('places').filter(place => inArea([place.lat, place.lng]));
let favorites = load('favorites');
let activeCategory = 'all';
let savedOnly = false;
let selectedId;
let showPlaces = false;
let picking = false;
let pinPicking = false;
let pinDraft;
let routePicking;
let routeStart;
let routeDestination;
let routeWaypoints = [];
let routeRequest;
let routeLayer;
let routeFrame;
let routeSummary = '';
let stepHighlight;
let comparisonOverlay;
let exposureOverlay;
let displayedSections;
let shareMode = 'quiet';
let showingDemo = false;
let roadIndexRequest;
let addressRequest;
let startMarker;
let destinationMarker;
let waypointMarkers;
let locationAttempt = 0;
let toastTimer;
let userMarker;

const mapArea = document.querySelector('.map-area');
const mobile = matchMedia('(max-width: 680px)');
const bounds = L.latLngBounds([area.south,area.west],[area.north,area.east]);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const map = L.map('map', {zoomControl:false, minZoom:10, maxZoom:19, maxBounds:bounds, maxBoundsViscosity:1}).setView(center,12);
// The overview uses the same Web Mercator projection as the detailed tiles.
const overviewPane = map.createPane('overview');
overviewPane.style.zIndex = '190';
overviewPane.style.pointerEvents = 'none';
overviewPane.style.filter = 'var(--tile-filter)';
L.imageOverlay('assets/krasnodar-overview.webp', [
  [44.93369639,38.71582031], [45.18203684,39.19921875]
], {pane:'overview', interactive:false}).addTo(map);

const tileRequests = new WeakMap();
const StreetLayer = L.GridLayer.extend({
  createTile(coords, done) {
    const tile = document.createElement('div');
    const path = `/${coords.z}/${coords.x}/${coords.y}.png`;
    const pending = new Set();
    let triedBackup = false;
    let timer;
    function cleanup() {
      clearTimeout(timer);
      for (const image of pending) {
        image.onload = image.onerror = null;
        image.removeAttribute('src');
      }
      pending.clear();
      tileRequests.delete(tile);
    }
    function backup() {
      if (triedBackup) return;
      triedBackup = true;
      request('https://tile.openstreetmap.de');
    }
    function request(origin) {
      const image = new Image();
      image.alt = '';
      image.style.cssText = 'display:block;width:100%;height:100%';
      pending.add(image);
      image.onload = () => {
        pending.delete(image);
        cleanup();
        tile.append(image);
        done(null, tile);
      };
      image.onerror = () => {
        pending.delete(image);
        if (!triedBackup) backup();
        else if (!pending.size) {
          cleanup();
          done(new Error('Street tile unavailable'), tile);
        }
      };
      image.src = origin + path;
    }
    tileRequests.set(tile, cleanup);
    timer = setTimeout(backup, 8000);
    request('https://tile.openstreetmap.org');
    return tile;
  }
});
const tiles = new StreetLayer({
  attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://tile.openstreetmap.de/">OpenStreetMap.de</a>',
  maxZoom:19, noWrap:true, updateWhenIdle:true
});
tiles.on('tileunload', ({tile}) => tileRequests.get(tile)?.());
tiles.addTo(map);
const markers = L.layerGroup().addTo(map);
map.attributionControl.setPrefix('<a href="https://leafletjs.com/" aria-label="Библиотека карт Leaflet">Leaflet</a>');
map.attributionControl.addAttribution('Данные о дорогах: <a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a>');

let tileWarning = false;
tiles.on('tileerror', () => {
  if (!picking && !pinPicking && !routePicking && !tileWarning && el('route-panel').hidden) {
    tileWarning = true;
    el('map-message').textContent = 'Часть карты не загрузилась. Список мест по-прежнему доступен.';
    el('map-message').hidden = false;
  }
});
tiles.on('tileload', () => {
  if (tileWarning && !picking && !pinPicking && !routePicking) {
    tileWarning = false;
    el('map-message').hidden = true;
  }
});

function notify(message) {
  clearTimeout(toastTimer);
  const toast = el('toast');
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3300);
}
function catalogScore(place) {
  return Number.isFinite(place.score) ? place.score : null;
}
function scoreText(score) {
  return Number(score).toFixed(1).replace('.', ',');
}
function scoreClass(score) {
  if (score === null) return 'unverified';
  if (score >= 4.6) return 'very';
  if (score >= 4) return 'quiet';
  return 'moderate';
}
function normalize(text) {
  return text.toLowerCase().replaceAll('ё', 'е').trim();
}
function visiblePlaces() {
  const query = normalize(el('query').value);
  return [...custom, ...seed].filter(place =>
    (!savedOnly || favorites.includes(place.id)) &&
    (activeCategory === 'all' || activeCategory === place.category) &&
    normalize(place.name + ' ' + place.address).includes(query)
  ).sort((first, second) => {
    if (el('sort').value === 'quiet') return (catalogScore(second) ?? -1) - (catalogScore(first) ?? -1);
    if (el('sort').value === 'new') return (second.created || 0) - (first.created || 0);
    return 0;
  });
}
function renderCategories() {
  for (const button of el('categories').children) {
    button.classList.toggle('active', button.dataset.category === activeCategory);
    button.setAttribute('aria-pressed', String(button.dataset.category === activeCategory));
  }
}
function favoriteLabel(place) {
  return favorites.includes(place.id) ? 'Убрать из избранного' : 'Добавить в избранное';
}
function toggleFavorite(place) {
  const isSaved = favorites.includes(place.id);
  const next = isSaved ? favorites.filter(id => id !== place.id) : [...favorites, place.id];
  if (!persist('favorites', next)) return;
  favorites = next;
  render();
  if (el('details').open) {
    const button = el('detail-favorite');
    button.innerHTML = icon('heart') + ' ' + favoriteLabel(place);
    button.setAttribute('aria-pressed', String(!isSaved));
  }
  notify(isSaved ? 'Место убрано из избранного' : 'Место добавлено в избранное');
}
function photoFor(place) {
  return place.created || place.category === 'pin' ? undefined : placePhotos.get(place.id);
}
function thumbnailFor(place) {
  return '<div class="pin-thumbnail" aria-hidden="true">' + icon(categories[place.category].icon || place.category) + '</div>';
}
function setPlacePhoto(container, photo, alt, onError) {
  const image = container.querySelector('img[data-place-photo]');
  image.addEventListener('error', onError, {once:true});
  image.alt = photo.aerial && alt ? photo.caption + ' · ' + alt : alt;
  image.src = photo.url;
}
function render() {
  const places = visiblePlaces();
  el('explore').classList.toggle('active', !savedOnly);
  el('saved').classList.toggle('active', savedOnly);
  el('explore').setAttribute('aria-pressed', String(!savedOnly));
  el('saved').setAttribute('aria-pressed', String(savedOnly));
  const savedCount = [...custom, ...seed].filter(place => favorites.includes(place.id)).length;
  el('saved-count').hidden = !savedCount;
  el('saved-count').textContent = savedCount;
  el('list-title').textContent = savedOnly ? 'Избранное' : activeCategory === 'pin' ? 'Мои метки' : 'Места на карте';
  el('count').textContent = places.length;
  renderCategories();
  markers.clearLayers();
  el('places').replaceChildren();
  if (!places.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = savedOnly && !savedCount ? 'Здесь появятся места, которые вы отметите сердцем.' : 'Места не найдены. Измените запрос или выберите другую категорию.';
    el('places').append(empty);
  }
  for (const place of places) {
    const article = document.createElement('article');
    const chosen = place.id === selectedId;
    article.className = 'place' + (chosen ? ' selected' : '');
    const name = escapeText(place.name);
    const score = catalogScore(place);
    const pin = place.category === 'pin';
    const photo = photoFor(place);
    const thumbnail = photo ? '<img data-place-photo loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="">' : thumbnailFor(place);
    const viewLabel = photo?.aerial ? '<span>Вид сверху</span><span>·</span>' : '';
    const scoreBadge = score === null ? '<span>Требует проверки</span>' : '<span class="score">' + icon('star') + ' ' + scoreText(score) + '</span>';
    article.innerHTML = `${thumbnail}<div><div class="meta">${viewLabel}${pin ? '' : scoreBadge + '<span>·</span>'}<span>${categories[place.category].name}</span></div><h3>${name}</h3><p>${escapeText(place.address)}</p></div><button class="heart" aria-label="${favoriteLabel(place)}: ${name}" aria-pressed="${favorites.includes(place.id)}">${icon('heart')}</button>`;
    if (photo) setPlacePhoto(article, photo, '', event => {
      event.currentTarget.outerHTML = thumbnailFor(place);
    });
    article.tabIndex = 0;
    article.setAttribute('aria-label', name);
    article.addEventListener('click', () => openDetails(place));
    article.addEventListener('keydown', event => {
      if (event.target === article && ['Enter',' '].includes(event.key)) {
        event.preventDefault();
        openDetails(place);
      }
    });
    article.querySelector('button').addEventListener('click', event => {
      event.stopPropagation();
      toggleFavorite(place);
      const replacement = [...el('places').querySelectorAll('button')].find(button => button.getAttribute('aria-label') === favoriteLabel(place) + ': ' + place.name);
      replacement?.focus({preventScroll:true});
    });
    el('places').append(article);
    if (!showPlaces && !chosen && !pin) continue;

    const marker = L.marker([place.lat,place.lng], {
      riseOnHover:true,
      icon:L.divIcon({className:'quiet-marker', html:`<div class="pin ${pin ? 'personal-pin' : scoreClass(score)} ${chosen ? 'selected' : ''}">${svg(categories[place.category].icon || place.category)} ${score === null ? '' : scoreText(score)}</div>`, iconSize:[60,34],iconAnchor:[30,17]}),
      title:place.name, alt:place.name, zIndexOffset:chosen ? 800 : 0
    }).addTo(markers);
    const pinElement = marker.getElement().firstElementChild;
    const preview = active => {
      article.classList.toggle('place-preview',active);
      pinElement.classList.toggle('pin-preview',active);
    };
    article.addEventListener('pointerenter', () => preview(true));
    article.addEventListener('pointerleave', () => preview(false));
    article.addEventListener('focusin', () => preview(true));
    article.addEventListener('focusout', event => {
      if (!article.contains(event.relatedTarget)) preview(false);
    });
    marker.on('mouseover', () => preview(true));
    marker.on('mouseout', () => preview(false));
    marker.on('click', event => { if (!handleMapPoint(event.latlng,place)) openDetails(place); });
  }
}
function placePhotoMarkup(photo) {
  const credit = photo.source || photo.author + ' / Викисклад';
  const license = photo.licenseUrl ? ` · <a class="source-link" href="${escapeText(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeText(photo.license)}</a> · Размер уменьшен` : '';
  return `<figure class="detail-photo"><img class="detail-image" data-place-photo decoding="async" referrerpolicy="no-referrer" alt=""><figcaption>${escapeText(photo.caption || 'Фото')} · <a class="source-link" href="${escapeText(photo.page)}" target="_blank" rel="noopener noreferrer">${escapeText(credit)}</a>${license}</figcaption></figure>`;
}
function openDetails(place) {
  selectedId = place.id;
  render();
  if (mobile.matches) setExpanded(true);
  const score = catalogScore(place);
  const pin = place.category === 'pin';
  const photo = photoFor(place);
  const thumbnail = photo ? placePhotoMarkup(photo) : '';
  const mapsQuery = encodeURIComponent([place.name, place.address].filter(Boolean).join(', '));
  const mapsLink = pin ? '' : '<p><a class="source-link" href="https://www.google.com/maps/search/?api=1&amp;query=' + escapeText(mapsQuery) + '" target="_blank" rel="noopener noreferrer">Открыть в Картах Google</a></p>';
  const pinActions = pin ? '<div class="detail-actions pin-actions"><button type="button" class="secondary" id="edit-pin">Переименовать</button><button type="button" class="secondary" id="delete-pin">Удалить метку</button></div>' : '';
  const rating = score === null ? 'Тишина пока не проверена' : '<span class="score">' + icon('star') + ' ' + scoreText(score) + ' / 5</span> · ' + (place.created ? 'Ваша оценка' : 'Проверенных наблюдений: ' + escapeText(place.observation_count));
  const source = /^https:\/\/(?:www\.)?openstreetmap\.org\//i.test(place.source_url) ? '<p><a class="source-link" href="' + escapeText(place.source_url) + '" target="_blank" rel="noopener noreferrer">Источник · OpenStreetMap</a></p>' : '';
  el('details-body').innerHTML = `${thumbnail}<div class="details-content"><div class="dialog-head"><h2>${escapeText(place.name)}</h2><button class="close" type="button" aria-label="Закрыть" data-close>${icon('x')}</button></div><p>${escapeText(place.address)}</p>${pin ? '' : '<p>' + rating + ' · ' + categories[place.category].name + '</p>'}<p>${escapeText(place.description)}</p>${source}${!pin && !photo ? '<p>Фото места пока нет.</p>' : ''}${mapsLink}<div class="detail-actions"><button class="primary" type="button" id="detail-route">${icon('map')} Построить маршрут</button><button type="button" class="secondary" id="detail-favorite" aria-pressed="${favorites.includes(place.id)}">${icon('heart')} ${favoriteLabel(place)}</button></div>${pinActions}</div>`;
  if (photo) setPlacePhoto(el('details-body'), photo, 'Фото места: ' + place.name, event => {
    event.currentTarget.closest('figure')?.remove();
  });
  el('detail-route').onclick = () => beginRoute(place);
  el('detail-favorite').onclick = () => toggleFavorite(place);
  if (pin) {
    el('edit-pin').onclick = () => {
      el('details').close();
      editPin(place);
    };
    el('delete-pin').onclick = () => deletePin(place);
  }
  const dialog = el('details');
  dialog.showModal();
  requestAnimationFrame(() => {
    if (!dialog.open || selectedId !== place.id) return;
    map.invalidateSize();
    const zoom = Math.max(map.getZoom(), 16);
    const size = map.getSize();
    const rect = map.getContainer().getBoundingClientRect();
    const card = dialog.getBoundingClientRect();
    const visibleCenter = mobile.matches
      ? L.point(size.x / 2, Math.max(0, card.top - rect.top) / 2)
      : L.point(Math.max(0, card.left - rect.left) / 2, size.y / 2);
    const target = map.project([place.lat, place.lng], zoom)
      .add(size.divideBy(2)).subtract(visibleCenter);
    map.stop().flyTo(map.unproject(target, zoom), zoom, {animate: !reducedMotion.matches, duration: 0.65});
  });
}
function syncBuildButton() {
  el('route-build').disabled = !routeStart || !routeDestination || Boolean(routeRequest || routePicking) || el('route-location').disabled;
}
function setRoutePicking(mode) {
  const wasPicking = routePicking;
  routePicking = mode;
  for (const [type,id,label] of [['start','route-pick','Старт на карте'], ['destination','route-pick-destination','Финиш на карте']]) {
    const active = mode === type;
    el(id).setAttribute('aria-pressed', String(active));
    el(id).textContent = active ? 'Отменить выбор' : label;
  }
  el('map').style.cursor = mode || pinPicking || picking ? 'crosshair' : '';
  if (mode) {
    el('route-status').classList.remove('route-metrics');
    el('route-status').textContent = mode === 'start'
      ? 'Нажмите на карту, чтобы выбрать старт.'
      : 'Нажмите на карту, чтобы выбрать финиш.';
  } else if (wasPicking) restoreRouteStatus();
  syncBuildButton();
}
function handleMapPoint(point, place) {
  if (pinPicking) placePin(point);
  else if (picking) finishPicking(point);
  else if (routePicking) {
    const {lat,lng} = point;
    if (!inArea([lat,lng])) notify(outsideArea);
    else if (routePicking === 'start') chooseStart([lat,lng],place?.name || 'Точка на карте');
    else chooseDestination(place || {lat,lng,name:'Точка на карте'});
  } else return false;
  return true;
}
function clearAddressSearch() {
  addressRequest?.abort();
  addressRequest = undefined;
  el('address-status').hidden = true;
  el('address-results').hidden = true;
  el('address-results').replaceChildren();
}
function showAddressSearch(show) {
  el('route-address-search').hidden = !show;
  el('route-change-address').setAttribute('aria-expanded', String(show));
  if (!show) clearAddressSearch();
}
function cancelRouteAttempt() {
  const request = routeRequest;
  routeRequest = undefined;
  if (request) {
    request.abort();
    setRouteNote('');
  }
  locationAttempt++;
  el('route-location').disabled = false;
  syncBuildButton();
}
function restoreRouteStatus() {
  el('route-status').classList.toggle('route-metrics', Boolean(routeSummary));
  el('route-status').textContent = routeSummary;
}
function reportRouteFailure(message) {
  if (routeSummary) {
    setRouteNote('Не удалось завершить проверку вариантов. Показан найденный пеший путь.');
  } else {
    el('route-status').textContent = message;
  }
}
function setRouteNote(message) {
  const note = el('route-note');
  note.textContent = message;
  note.hidden = !message;
}
function resetRouteDisplay() {
  showingDemo = false;
  displayedSections = undefined;
  exposureOverlay?.remove();
  el('route-section-legend').hidden = true;
  el('route-share').hidden = true;
  el('route-share-url').hidden = true;
  routeSummary = '';
  el('route-status').classList.remove('route-metrics');
  el('route-source').hidden = true;
  setRouteNote('');
  comparisonOverlay?.remove();
  stepHighlight?.remove();
  el('route-directions').hidden = true;
  el('route-directions').open = false;
  el('route-destination-photo').replaceChildren();
  el('route-explanation').hidden = true;
  el('route-explanation').open = false;
  el('route-explanation').ontoggle = null;
  cancelAnimationFrame(routeFrame);
  routeLayer?.remove();
  routeLayer = undefined;
  startMarker?.setStyle({opacity:1,fillOpacity:1});
  el('route-options').hidden = true;
  el('route-comparison').hidden = true;
  el('route-fast').onclick = null;
  el('route-quiet').onclick = null;
  el('route-editor').open = true;
  el('route-edit').hidden = true;
}
function renderWaypoints() {
  const available = custom.filter(place => place.category === 'pin' && place.id !== routeDestination?.id && !routeWaypoints.some(stop => stop.id === place.id));
  const select = el('waypoint-select');
  select.replaceChildren(new Option('Выбрать метку',''), ...available.map(place => new Option(place.name,place.id)));
  select.disabled = !available.length || routeWaypoints.length >= 5;
  el('route-via').hidden = !routeDestination || (!routeWaypoints.length && !available.length);
  const items = el('route-stops');
  items.replaceChildren();
  waypointMarkers?.remove();
  waypointMarkers = L.layerGroup().addTo(map);
  routeWaypoints.forEach((place, index) => {
    const row = document.createElement('li');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Убрать остановку ' + place.name);
    remove.onclick = () => {
      routeWaypoints = routeWaypoints.filter(stop => stop.id !== place.id);
      updateWaypoints();
      select.focus();
    };
    row.append(place.name, remove);
    items.append(row);
    L.marker([place.lat,place.lng], {
      interactive:false, keyboard:false, zIndexOffset:1000,
      icon:L.divIcon({className:'waypoint-number',html:String(index + 1),iconSize:[25,25],iconAnchor:[12,12]})
    }).addTo(waypointMarkers);
  });
}
function editRoutePoints() {
  setPinPicking(false);
  setRoutePicking();
  cancelRouteAttempt();
  resetRouteDisplay();
  restoreRouteStatus();
}
function updateWaypoints() {
  editRoutePoints();
  renderWaypoints();
}
el('waypoint-select').onchange = event => {
  const place = custom.find(pin => pin.category === 'pin' && pin.id === event.target.value);
  if (!place || routeWaypoints.length >= 5) return;
  routeWaypoints = [...routeWaypoints,place];
  updateWaypoints();
};
function clearRoute() {
  showAddressSearch(false);
  setRoutePicking();
  routeStart = undefined;
  routeDestination = undefined;
  cancelRouteAttempt();
  routeWaypoints = [];
  renderWaypoints();
  startMarker?.remove();
  startMarker = undefined;
  destinationMarker?.remove();
  destinationMarker = undefined;
  resetRouteDisplay();
  el('route-panel').hidden = true;
  mapArea.classList.remove('route-active');
  requestAnimationFrame(() => map.invalidateSize());
}
function openRoutePanel() {
  setPinPicking(false);
  clearRoute();
  el('map-message').hidden = true;
  tileWarning = false;
  el('route-address').value = '';
  el('route-start-name').textContent = 'Выберите старт';
  el('route-destination-name').textContent = 'Выберите назначение';
  el('route-via').open = false;
  restoreRouteStatus();
  el('route-panel').hidden = false;
  mapArea.classList.add('route-active');
  if (mobile.matches) setExpanded(true);
  map.invalidateSize();
  el('route-title').focus({preventScroll:true});
}
function chooseStart(point,name,fromLocation = false) {
  editRoutePoints();
  routeStart = point;
  el('route-start-name').textContent = name;
  startMarker?.remove();
  startMarker = L.circleMarker(point,{radius:7,color:'#fff',weight:2,fillColor:'#356343',fillOpacity:1,interactive:false,className:fromLocation ? 'route-point-pulse route-gps-start' : 'route-point-pulse route-dot route-quiet-color'}).addTo(map);
  syncBuildButton();
}
function chooseDestination(place) {
  showAddressSearch(false);
  editRoutePoints();
  destinationMarker?.remove();
  routeDestination = place;
  routeWaypoints = routeWaypoints.filter(stop => stop.id !== place.id);
  renderWaypoints();
  el('route-destination-name').textContent = place.name;
  destinationMarker = L.circleMarker([place.lat,place.lng], {radius:9,color:'#fff',weight:3,fillColor:'#356343',fillOpacity:1,interactive:false,className:'route-point-pulse route-destination-dot'}).addTo(map);
  fitRouteView(L.latLngBounds([place.lat,place.lng],[place.lat,place.lng]),map.getZoom());
  syncBuildButton();
}
function beginRoute(place) {
  el('details').close();
  openRoutePanel();
  chooseDestination(place);
}
const roadWeights = {motorway:5,trunk:5,primary:4,secondary:3,tertiary:1.5};
const separatePaths = new Set(['footway','path','pedestrian','steps','cycleway','living_street']);
function roadExposure(edges) {
  return edges.reduce((total, edge) => {
    const weight = !separatePaths.has(edge.use) && Object.hasOwn(roadWeights,edge.road_class) ? roadWeights[edge.road_class] : 0;
    return {weighted:total.weighted + edge.length * weight * 1000, nearby:total.nearby + (weight >= 3 ? edge.length * 1000 : 0)};
  }, {weighted:0,nearby:0});
}
async function valhalla(action, parameters, signal) {
  const json = JSON.stringify(parameters);
  const response = action === 'trace_attributes'
    ? await fetch(routingApi + action, {method:'POST',headers:{'Content-Type':'application/json'},body:json,signal})
    : await fetch(routingApi + action + '?' + new URLSearchParams({json}), {signal});
  const result = await response.json();
  if (!response.ok && !(action === 'route' && [442,171].includes(result?.error_code))) {
    throw new Error('Valhalla request failed');
  }
  return result;
}
const maxFallbackTraces = 8;
async function scoreFromRoadClasses(routes, signal) {
  const traces = new Map();
  const scored = [];
  for (const route of routes) {
    const missing = new Set(route.shapes.filter(shape => !traces.has(shape)));
    if (signal.aborted || traces.size + missing.size > maxFallbackTraces) {
      scored.push({...route,exposure:null});
      continue;
    }
    for (const encoded of missing) {
      if (signal.aborted) break;
      try {
        const {edges} = await valhalla('trace_attributes', {
          costing:'pedestrian', shape_match:'edge_walk', encoded_polyline:encoded,
          filters:{action:'include',attributes:['edge.length','edge.road_class','edge.use']}
        }, signal);
        const valid = Array.isArray(edges) && edges.length > 0 && edges.every(edge =>
          edge && Number.isFinite(edge.length) && edge.length >= 0 &&
          typeof edge.road_class === 'string' && typeof edge.use === 'string');
        traces.set(encoded,valid ? roadExposure(edges) : null);
      } catch {
        traces.set(encoded,null);
      }
    }
    const parts = route.shapes.map(shape => traces.get(shape));
    const exposure = parts.every(Boolean) ? parts.reduce((sum,part) => ({
      nearby:sum.nearby + part.nearby, weighted:sum.weighted + part.weighted
    }), {nearby:0,weighted:0}) : null;
    scored.push({...route,exposure});
  }
  return scored;
}
function loadRoadIndex() {
  if (!roadIndexRequest) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    roadIndexRequest = fetch(new URL('./major-roads.json?v=20261122', import.meta.url), {signal:controller.signal})
      .then(response => {
        if (!response.ok) throw new Error('Road data unavailable');
        return response.json();
      })
      .then(createRoadIndex)
      .catch(() => {
        roadIndexRequest = undefined;
        return null;
      })
      .finally(() => clearTimeout(timeout));
  }
  return roadIndexRequest;
}
function formatDistance(kilometers) {
  return kilometers >= 1 ? kilometers.toLocaleString('ru-RU', {maximumFractionDigits:1}) + ' км' : Math.round(kilometers * 1000) + ' м';
}
function formatExposure(meters) {
  return formatDistance(Math.round(meters / 10) / 100);
}
function fitRouteView(bounds, maxZoom) {
  const panel = el('route-panel');
  const size = map.getSize();
  const bottom = mobile.matches ? Math.min(panel.offsetHeight + 44,size.y * 0.6) : 48;
  const left = mobile.matches ? 24 : Math.min(panel.offsetWidth + 42,size.x * 0.55);
  map.fitBounds(bounds,{paddingTopLeft:[left,76],paddingBottomRight:[64,bottom],maxZoom,animate:!reducedMotion.matches});
}
function showDirections(steps,end,gap) {
  stepHighlight?.remove();
  el('route-directions').hidden = false;
  const list = el('route-steps');
  list.replaceChildren();
  list.hidden = !steps.length;
  el('route-no-steps').hidden = Boolean(steps.length);
  for (const step of steps) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = step.instruction;
    const street = step.street && !normalize(step.instruction).includes(normalize(step.street)) ? step.street : '';
    const detail = [street, step.distance ? formatDistance(step.distance) : ''].filter(Boolean).join(' · ');
    if (detail) {
      const metadata = document.createElement('span');
      metadata.textContent = detail;
      button.append(metadata);
    }
    button.setAttribute('aria-pressed','false');
    button.onclick = () => {
      highlightRouteSegment(step.line,Math.max(map.getZoom(),16),button);
    };
    row.append(button);
    list.append(row);
  }
  const arrival = el('route-arrival');
  arrival.textContent = gap >= 25
    ? 'Пеший путь заканчивается примерно в ' + formatExposure(gap) + ' от точки'
    : 'Финиш: ' + routeDestination.name;
  arrival.onclick = () => highlightRouteSegment([end],17);
  const photo = photoFor(routeDestination);
  const preview = el('route-destination-photo');
  preview.innerHTML = photo ? placePhotoMarkup(photo) : '';
  if (photo) setPlacePhoto(preview, photo, 'Фото места: ' + routeDestination.name, event => {
    event.currentTarget.closest('figure')?.remove();
  });
}
el('route-directions').addEventListener('toggle', event => {
  if (event.currentTarget.open) return;
  stepHighlight?.remove();
  for (const button of el('route-steps').querySelectorAll('button')) button.setAttribute('aria-pressed','false');
});
function highlightRouteSegment(line,zoom,selectedStep) {
  stepHighlight?.remove();
  for (const button of el('route-steps').querySelectorAll('button')) {
    button.setAttribute('aria-pressed',String(button === selectedStep));
  }
  const style = {color:'#d6983c',className:'route-segment-highlight',interactive:false};
  stepHighlight = (line.length > 1
    ? L.polyline(line,{...style,weight:8})
    : L.circleMarker(line[0],{...style,radius:10,weight:4,fill:false})).addTo(map);
  fitRouteView(L.latLngBounds(line),zoom);
}
function interpolatePoint(from,to,fraction) {
  return [from[0] + (to[0] - from[0]) * fraction,from[1] + (to[1] - from[1]) * fraction];
}
function revealRoute(line,outline,path) {
  if (reducedMotion.matches) return;
  const distances = [0];
  for (let i = 1; i < line.length; i++) {
    distances.push(distances[i - 1] + metersBetween(line[i - 1],line[i]));
  }
  const total = distances.at(-1);
  if (!total) return;
  function show(points) {
    outline.setLatLngs(points);
    path.setLatLngs(points);
  }
  show([line[0]]);
  const started = performance.now();
  let end = 1;
  function reveal(now) {
    const fraction = Math.min(1,(now - started) / 950);
    if (reducedMotion.matches || fraction >= 1) {
      show(line);
      return;
    }
    const distance = total * fraction;
    while (end < line.length - 1 && distances[end] <= distance) end++;
    const ratio = (distance - distances[end - 1]) / (distances[end] - distances[end - 1]);
    show([...line.slice(0,end),interpolatePoint(line[end - 1],line[end],ratio)]);
    routeFrame = requestAnimationFrame(reveal);
  }
  routeFrame = requestAnimationFrame(reveal);
}
function drawRoute(route, mode, nearbyMode) {
  setRoutePicking();
  cancelAnimationFrame(routeFrame);
  routeLayer?.remove();
  const color = mode === 'fast' ? '#3d6087' : '#356343';
  const outline = L.polyline(route.line, {color:'#fff', weight:9, interactive:false,smoothFactor:0,className:'route-outline'});
  const modeClass = mode === 'fast' ? 'route-fast-color' : 'route-quiet-color';
  const path = L.polyline(route.line, {color, weight:5, interactive:false,smoothFactor:0,className:'route-path ' + modeClass});
  const gpsStart = startMarker?.options.className.includes('route-gps-start');
  const startGap = routeStart ? metersBetween(routeStart,route.line[0]) : 0;
  startMarker?.setStyle(gpsStart && startGap >= 12 ? {opacity:1,fillOpacity:0.65} : {opacity:0,fillOpacity:0});
  const startClass = gpsStart && startGap < 12 ? 'route-gps-start' : 'route-dot ' + modeClass;
  const start = L.circleMarker(route.line[0], {radius:7,color:'#fff',weight:2,fillColor:color,fillOpacity:1,interactive:false,className:startClass});
  const end = route.line.at(-1);
  const gap = metersBetween(end,[routeDestination.lat,routeDestination.lng]);
  const finish = L.circleMarker(end,{radius:6,color,weight:3,fillColor:'#fff',fillOpacity:1,interactive:false,className:'route-arrival-dot ' + modeClass});
  routeLayer = L.featureGroup([outline, path, start, finish]).addTo(map);
  shareMode = mode === 'fast' ? 'fast' : 'quiet';
  el('route-share').hidden = false;
  el('route-share-url').hidden = true;
  routeSummary = durationMinutes(route) + ' мин · ' + formatDistance(route.distance);
  describeExposure(route,nearbyMode);
  el('route-editor').open = false;
  el('route-edit').hidden = false;
  showDirections(route.steps,end,gap);
  restoreRouteStatus();
  fitRouteView(path.getBounds(),17);
  revealRoute(route.line,outline,path);
}
function renderExposureOverlay() {
  exposureOverlay?.remove();
  exposureOverlay = undefined;
  const detail = el('route-explanation');
  const legend = el('route-section-legend');
  legend.hidden = !detail.open || detail.hidden;
  if (legend.hidden) return;
  if (!displayedSections) {
    legend.textContent = 'Для этой оценки подсветка участков недоступна.';
    return;
  }
  if (!displayedSections.length) {
    legend.textContent = 'Участков рядом с крупными дорогами по этой оценке нет.';
    return;
  }
  legend.textContent = 'Оранжевым выделен путь рядом с крупными дорогами.';
  exposureOverlay = L.polyline(displayedSections,{color:'#bb5416',weight:6,opacity:1,
    smoothFactor:0,interactive:false,className:'exposure-section'}).addTo(map);
  if (stepHighlight && map.hasLayer(stepHighlight)) stepHighlight.bringToFront();
}
el('route-explanation').addEventListener('toggle',renderExposureOverlay);
function describeExposure(route,nearbyMode) {
  displayedSections = route.exposure?.sections;
  el('route-exposure').textContent = route.exposure
    ? 'Оценка по карте: ' + formatExposure(route.exposure.nearby) + (nearbyMode ? ' рядом с крупными дорогами.' : ' вдоль крупных дорог.')
    : '';
  el('route-explanation').hidden = !route.exposure;
  renderExposureOverlay();
}

function showRouteComparison({fastest,quieter}, nearbyMode, firstRoute, preferredMode) {
  el('route-options').hidden = !quieter;
  el('route-comparison').hidden = !quieter;
  const explanation = el('route-explanation');
  const legend = el('route-overlay-legend');
  explanation.ontoggle = () => {
    comparisonOverlay?.remove();
    const show = explanation.open && quieter && el('route-quiet').getAttribute('aria-pressed') === 'true';
    legend.hidden = !show;
    if (show) {
      comparisonOverlay = L.polyline(fastest.line,{color:'#3d6087',weight:4,dashArray:'6 6',interactive:false,opacity:0.85,className:'route-reference route-fast-color'}).addTo(map);
      comparisonOverlay.bringToBack();
    }
  };
  if (!quieter) legend.hidden = true;
  const keepPanel = firstRoute?.encoded;
  const apply = (route,mode) => {
    if (keepPanel === route.encoded && routeSummary && routeLayer) {
      if (mode === 'fast') {
        routeLayer.eachLayer(layer => {
          const classes = layer.getElement()?.classList;
          if (classes?.contains('route-quiet-color')) classes.replace('route-quiet-color','route-fast-color');
        });
      }
      describeExposure(route,nearbyMode);
      return;
    }
    drawRoute(route,mode,nearbyMode);
  };
  if (!quieter) {
    apply(fastest,'single');
    return;
  }
  const fast = el('route-fast');
  const quiet = el('route-quiet');
  const comparison = el('route-comparison');
  const extra = durationMinutes(quieter) - durationMinutes(fastest);
  const saved = formatExposure(fastest.exposure.nearby - quieter.exposure.nearby);
  comparison.textContent = '«Тише» по оценке карты: ' + (extra ? '+' + extra + ' мин, ' : '') + 'на ' + saved + ' меньше ' + (nearbyMode ? 'рядом с крупными дорогами.' : 'вдоль крупных дорог.');
  comparison.hidden = false;
  el('route-options').hidden = false;
  fast.textContent = 'Быстрее · ' + durationMinutes(fastest) + ' мин';
  quiet.textContent = 'Тише · ' + durationMinutes(quieter) + ' мин';
  function select(mode,keep = false) {
    fast.setAttribute('aria-pressed', String(mode === 'fast'));
    quiet.setAttribute('aria-pressed', String(mode === 'quiet'));
    const route = mode === 'fast' ? fastest : quieter;
    shareMode = mode;
    if (keep) apply(route,mode);
    else drawRoute(route,mode,nearbyMode);
    explanation.ontoggle();
  }
  fast.onclick = () => {
    if (fast.getAttribute('aria-pressed') === 'true') return;
    cancelRouteAttempt();
    select('fast');
  };
  quiet.onclick = () => {
    if (quiet.getAttribute('aria-pressed') === 'true') return;
    cancelRouteAttempt();
    select('quiet');
  };
  select(preferredMode ?? (firstRoute?.encoded === fastest.encoded ? 'fast' : 'quiet'),true);
}
async function searchQuietDetours(start,destination,waypoints,locations,fastest,index,signal) {
  const trials = findQuietDetours(fastest,index,locations);
  if (!trials.length || signal.aborted) return [];
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const timeout = setTimeout(cancel,3000);
  try {
    const results = await Promise.allSettled(trials.map(async trial => {
      const request = detourParameters(start,destination,waypoints,trial);
      const response = await valhalla('route',request,controller.signal);
      return collectRoutes([response],request.locations);
    }));
    return results.flatMap(result => result.status === 'fulfilled' ? result.value : [])
      .map(route => ({...route,exposure:estimateRoadExposure(route.line,index,true)}))
      .filter(route => improvesExposure(route,fastest));
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort',cancel);
  }
}
let lastBackupRequest = -Infinity;
async function fetchBackupRoute(locations,signal) {
  const wait = 1000 - (performance.now() - lastBackupRequest);
  if (wait > 0) await new Promise(resolve => setTimeout(resolve,wait));
  if (signal.aborted) return null;
  lastBackupRequest = performance.now();
  const coordinates = locations.map(({lat,lon}) => lon + ',' + lat).join(';');
  const response = await fetch('https://routing.openstreetmap.de/routed-foot/route/v1/driving/' + coordinates +
    '?overview=full&geometries=geojson&steps=true', {signal});
  return response.ok ? collectBackupRoute(await response.json(),locations) : null;
}

function routeSource(label,backup = false) {
  const source = el('route-source');
  source.textContent = label;
  if (backup) {
    for (const [name,href] of [
      ['OSRM / FOSSGIS','https://routing.openstreetmap.de/about.html'],
      ['Исправить карту','https://www.openstreetmap.org/fixthemap']
    ]) {
      const link = document.createElement('a');
      link.textContent = name;
      link.className = 'route-link';
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      source.append(' · ',link);
    }
  }
  source.hidden = false;
}

async function buildRoute(start,preferredMode) {
  const destination = routeDestination;
  if (!destination) return;
  editRoutePoints();
  if (!routeWaypoints.length && metersBetween(start,[destination.lat,destination.lng]) < 5) {
    el('route-status').textContent = 'Старт рядом с назначением. Выберите более дальнюю точку.';
    return;
  }
  const controller = new AbortController();
  routeRequest = controller;
  syncBuildButton();
  const timeout = setTimeout(() => controller.abort(), 14000);
  el('route-status').textContent = 'Строим маршрут…';
  const roadIndex = loadRoadIndex();
  let backupTimer;
  try {
    const waypoints = routeWaypoints;
    const parameters = ['fast','quiet'].map(profile => routingParameters(start,destination,profile,waypoints));
    let firstRoute;
    let backupRoute;
    let backupAttempt;
    const startBackup = () => {
      if (firstRoute || routeRequest !== controller || controller.signal.aborted) return;
      backupAttempt ??= fetchBackupRoute(parameters[0].locations,controller.signal).then(route => {
        if (!route || firstRoute || routeRequest !== controller) return;
        backupRoute = route;
        resetRouteDisplay();
        drawRoute(route,'single',false);
        routeSource('Резервный пеший маршрут',true);
        setRouteNote('Оценка тишины для резервного маршрута недоступна.');
        controller.abort();
      }).catch(() => {});
    };
    backupTimer = setTimeout(startBackup,3500);
    const responses = (await Promise.allSettled(parameters.map(async parameter => {
      const response = await valhalla('route',parameter,controller.signal);
      if (!firstRoute && !backupRoute && routeRequest === controller && response) {
        const [candidate] = collectRoutes([response],parameter.locations);
        if (candidate) {
          firstRoute = candidate;
          clearTimeout(backupTimer);
          resetRouteDisplay();
          drawRoute(candidate,'single',false);
          setRouteNote('Ищем более тихий вариант…');
        }
      }
      return response;
    }))).flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : []);
    if (routeRequest !== controller || backupRoute) return;
    const candidates = collectRoutes(responses, parameters[0].locations);
    if (!candidates.length) {
      startBackup();
      await backupAttempt;
      if (routeRequest !== controller || backupRoute) return;
      if (responses.some(response => response.trip)) {
        reportRouteFailure('Маршрут по всем точкам в пределах Краснодара не найден. Проверьте старт и остановки.');
      } else if (responses.some(response => [442,171].includes(response.error_code))) {
        reportRouteFailure('Пеший маршрут не найден. Попробуйте выбрать старт ближе к дороге.');
      } else {
        reportRouteFailure('Сервис маршрутов недоступен. Попробуйте ещё раз.');
      }
      return;
    }
    const index = await roadIndex;
    if (routeRequest !== controller) return;
    const eligible = eligibleRoutes(candidates);
    const scored = index ? eligible.map(route => ({...route, exposure:estimateRoadExposure(route.line,index,true)})) :
      await scoreFromRoadClasses(eligible,controller.signal);
    if (routeRequest !== controller) return;
    const baseline = compareRoutes(scored);
    let comparison = baseline;
    if (index && !baseline.quieter && baseline.fastest === scored[0]) {
      const detours = await searchQuietDetours(start,destination,waypoints,parameters[0].locations,scored[0],index,controller.signal)
        .catch(() => []);
      if (routeRequest !== controller) return;
      if (detours.length) {
        const expanded = [...scored,...detours].sort((a,b) => a.duration - b.duration || a.distance - b.distance);
        comparison = compareRoutes(eligibleRoutes(expanded));
      }
    }
    const firstScored = scored.find(route => route.encoded === firstRoute?.encoded);
    if (!comparison.quieter && firstScored && comparison.fastest.duration >= firstScored.duration &&
        improvesExposure(comparison.fastest,firstScored)) {
      comparison = {fastest:firstScored,quieter:comparison.fastest};
    }
    showRouteComparison(comparison,Boolean(index),firstRoute,preferredMode);
    if (comparison.quieter) setRouteNote('');
    else if (!comparison.fastest.exposure) setRouteNote('Данные для оценки тишины недоступны.');
    else if (comparison.fastest !== scored[0]) setRouteNote('Выбран путь дальше от крупных дорог при том же времени пешком.');
    else if (scored.length === 1) setRouteNote('Найден один вариант пешего маршрута.');
    else if (scored.some(route => !route.exposure)) setRouteNote('Оценка тишины доступна для части вариантов.');
    else setRouteNote('По данным карты более тихий обход не найден.');
  } catch {
    if (routeRequest === controller) reportRouteFailure('Сервис маршрутов недоступен. Попробуйте ещё раз.');
  } finally {
    clearTimeout(timeout);
    clearTimeout(backupTimer);
    controller.abort();
    if (routeRequest === controller) {
      routeRequest = undefined;
      syncBuildButton();
    }
  }
}
el('open-route').onclick = openRoutePanel;
el('route-address').addEventListener('input', clearAddressSearch);
el('address-form').addEventListener('submit', async event => {
  event.preventDefault();
  clearAddressSearch();
  const query = el('route-address').value.trim();
  if (query.length < 3) return;
  const status = el('address-status');
  const results = el('address-results');
  status.textContent = 'Ищем адрес…';
  status.hidden = false;
  const controller = new AbortController();
  addressRequest = controller;
  const timeout = setTimeout(() => controller.abort(), 9000);
  const parameters = new URLSearchParams({
    q:query, bbox:[area.west,area.south,area.east,area.north].join(','),
    lat:String(center[0]), lon:String(center[1]), limit:'8', lang:'default',
    layer:'street'
  });
  parameters.append('layer','house');
  parameters.append('layer','locality');
  parameters.append('layer','city');
  try {
    let features;
    let catalogFallback = false;
    try {
      const response = await fetch('https://photon.komoot.io/api/?' + parameters, {signal:controller.signal});
      if (!response.ok) throw new Error('Address lookup failed');
      features = (await response.json()).features;
    } catch {
      if (addressRequest !== controller) return;
      catalogFallback = true;
      const words = value => normalize(value).match(/[а-яёa-z0-9]+/gi) || [];
      const required = words(query);
      features = required.length ? seed.filter(place => {
        const available = words(place.address + ' ' + place.name);
        return required.every(word => available.includes(word));
      }).slice(0,8).map(place => ({
        geometry:{coordinates:[place.lng,place.lat]},
        properties:{name:place.name + ' · ' + place.address}
      })) : [];
    }
    if (addressRequest !== controller) return;
    const labels = new Set();
    for (const feature of features) {
      const [lng, lat] = feature.geometry.coordinates;
      if (!inArea([lat,lng])) continue;
      const properties = feature.properties;
      if (properties.city && !['Краснодар','Krasnodar'].includes(properties.city)) continue;
      const street = [properties.street, properties.name].find(value => /[а-яё]/i.test(value || ''));
      if (!street) continue;
      const stop = ['tram_stop','bus_stop'].includes(properties.osm_value) && /[а-яё]/i.test(properties.name || '')
        ? 'Остановка «' + properties.name + '»' : '';
      const address = [street,properties.housenumber].filter(Boolean).join(', ');
      const district = [properties.locality, properties.district].find(value => /[а-яё]/i.test(value || ''));
      const parts = [stop,address,catalogFallback ? '' : 'Краснодар',district].filter(Boolean);
      const name = [...new Set(parts)].join(' · ');
      if (labels.has(name)) continue;
      labels.add(name);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'address-option';
      button.textContent = name;
      button.onclick = () => {
        chooseDestination({name,lat,lng});
        el(routeStart ? 'route-build' : 'route-pick').focus({preventScroll:true});
      };
      results.append(button);
    }
    results.hidden = !labels.size;
    status.hidden = !!labels.size && !catalogFallback;
    status.textContent = catalogFallback
      ? (labels.size ? 'Совпадения из каталога QuietMap' : 'Поиск адресов недоступен. Выберите финиш на карте.')
      : 'Адрес в Краснодаре не найден. Проверьте улицу и номер дома.';
  } catch {
    if (addressRequest === controller) status.textContent = 'Поиск адресов недоступен. Попробуйте ещё раз.';
  } finally {
    clearTimeout(timeout);
    if (addressRequest === controller) addressRequest = undefined;
  }
});
el('clear-route').onclick = () => {
  clearRoute();
  (mobile.matches && mapArea.classList.contains('expanded') ? el('toggle-view') : el('open-route')).focus();
};
el('route-change-address').onclick = () => {
  if (routeRequest) {
    cancelRouteAttempt();
    restoreRouteStatus();
  }
  setRoutePicking();
  const show = el('route-address-search').hidden;
  showAddressSearch(show);
  if (show) el('route-address').focus({preventScroll:true});
};
for (const [mode,id] of [['start','route-pick'],['destination','route-pick-destination']]) {
  el(id).onclick = () => {
    setPinPicking(false);
    if (mode === 'destination') showAddressSearch(false);
    if (routeRequest || el('route-location').disabled) cancelRouteAttempt();
    setRoutePicking(routePicking === mode ? undefined : mode);
  };
}
el('route-build').onclick = () => {
  if (routeStart && routeDestination) buildRoute(routeStart);
};
el('route-location').onclick = () => {
  setPinPicking(false);
  if (!navigator.geolocation) { notify('Геолокация недоступна в этом браузере'); return; }
  setRoutePicking();
  cancelRouteAttempt();
  const attempt = locationAttempt;
  el('route-location').disabled = true;
  syncBuildButton();
  if (routeSummary) setRouteNote('Определяем местоположение…');
  else el('route-status').textContent = 'Определяем местоположение…';
  const locationError = message => {
    el('route-location').disabled = false;
    syncBuildButton();
    if (routeSummary) setRouteNote(message);
    else el('route-status').textContent = message;
  };
  navigator.geolocation.getCurrentPosition(({coords}) => {
    if (attempt !== locationAttempt) return;
    const point = [coords.latitude, coords.longitude];
    if (inArea(point)) chooseStart(point,'Моё местоположение',true);
    else locationError('Ваше местоположение за пределами карты. Выберите старт на карте.');
  }, () => {
    if (attempt !== locationAttempt) return;
    locationError('Не удалось определить местоположение. Выберите старт на карте.');
  }, {timeout:8000, maximumAge:60000});
};
function setExpanded(expanded) {
  mapArea.classList.toggle('expanded', expanded);
  el('toggle-view').setAttribute('aria-pressed', String(expanded));
  el('toggle-view').innerHTML = expanded ? icon('list') + ' Список' : icon('map') + ' Карта';
  requestAnimationFrame(() => map.invalidateSize());
}
function switchSection(onlySaved) {
  setPinPicking(false);
  if (!mobile.matches && !el('route-panel').hidden) clearRoute();
  if (onlySaved !== savedOnly) {
    el('query').value = '';
    activeCategory = 'all';
    savedOnly = onlySaved;
  }
  if (onlySaved) setExpanded(false);
  render();
  if (onlySaved && mobile.matches) document.getElementById('list-title').scrollIntoView();
}
el('categories').innerHTML = Object.entries(categories).map(([key, category]) => `<button class="chip" data-category="${key}">${icon(category.icon || key)}${category.label}</button>`).join('');
el('categories').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  activeCategory = button.dataset.category;
  render();
});
el('query').addEventListener('input', render);
el('sort').addEventListener('change', render);
el('explore').onclick = () => {
  switchSection(false);
  if (mobile.matches) setExpanded(true);
};
el('saved').onclick = () => switchSection(true);
el('toggle-view').onclick = () => {
  setPinPicking(false);
  if (picking) {
    finishPicking();
    return;
  }
  if (mapArea.classList.contains('expanded')) setRoutePicking();
  setExpanded(!mapArea.classList.contains('expanded'));
};
const placesToggle = el('toggle-places');
placesToggle.onclick = () => {
  showPlaces = !showPlaces;
  if (!showPlaces) selectedId = undefined;
  placesToggle.textContent = showPlaces ? 'Скрыть места' : 'Показать места';
  render();
};
el('zoom-in').onclick = () => map.zoomIn();
el('zoom-out').onclick = () => map.zoomOut();
el('reset').onclick = () => {
  const places = visiblePlaces();
  if (!places.length) { map.setView(center,12); return; }
  map.fitBounds(places.map(place => [place.lat,place.lng]), {padding:[55,55],maxZoom:13});
};
const locateButton = el('locate');
let locationWatch;
let accuracyCircle;
let locationFrame;
function clearLocationMarker() {
  cancelAnimationFrame(locationFrame);
  userMarker?.remove();
  accuracyCircle?.remove();
  userMarker = undefined;
  accuracyCircle = undefined;
}
function stopLocationWatch() {
  const watch = locationWatch;
  locationWatch = undefined;
  if (watch?.id !== undefined) navigator.geolocation.clearWatch(watch.id);
  clearLocationMarker();
  locateButton.setAttribute('aria-pressed','false');
  locateButton.title = 'Моё местоположение';
}
function moveLocationMarker(point) {
  cancelAnimationFrame(locationFrame);
  const position = userMarker.getLatLng();
  const from = [position.lat,position.lng];
  const distance = metersBetween(from,point);
  const move = next => {
    userMarker.setLatLng(next);
    accuracyCircle?.setLatLng(next);
  };
  if (reducedMotion.matches || distance < 1 || distance > 300 || !segmentInArea(from,point)) {
    move(point);
    return;
  }
  const started = performance.now();
  function animate(now) {
    const progress = reducedMotion.matches ? 1 : Math.min(1,(now - started) / 280);
    move(interpolatePoint(from,point,1 - (1 - progress) ** 2));
    if (progress < 1) locationFrame = requestAnimationFrame(animate);
  }
  locationFrame = requestAnimationFrame(animate);
}
locateButton.onclick = () => {
  if (locationWatch) {
    stopLocationWatch();
    notify('Отслеживание остановлено.');
    return;
  }
  if (!navigator.geolocation?.watchPosition) {
    notify('Геолокация недоступна в этом браузере.');
    return;
  }

  const watch = {centered:false, status:'waiting'};
  locationWatch = watch;
  locateButton.setAttribute('aria-pressed','true');
  locateButton.title = 'Остановить отслеживание';
  notify('Определяем местоположение…');
  watch.id = navigator.geolocation.watchPosition(({coords}) => {
    if (locationWatch !== watch) return;
    const point = [coords.latitude, coords.longitude];
    if (!inArea(point)) {
      clearLocationMarker();
      if (watch.status !== 'outside') notify('Вы за пределами карты Краснодара.');
      watch.status = 'outside';
      return;
    }
    const {accuracy} = coords;
    const hasAccuracy = Number.isFinite(accuracy) && accuracy > 0;
    if (hasAccuracy) {
      accuracyCircle ??= L.circle(userMarker?.getLatLng() ?? point,{
        radius:accuracy,weight:1,color:'#317ac2',fillOpacity:0.11,opacity:0.45,interactive:false,className:'live-accuracy'
      }).addTo(map).bringToBack();
      accuracyCircle.setRadius(accuracy);
      accuracyCircle.getElement()?.classList.remove('location-stale');
    } else {
      accuracyCircle?.remove();
      accuracyCircle = undefined;
    }
    if (!userMarker) {
      userMarker = L.circleMarker(point, {
        radius:8,color:'#fff',weight:3,fillColor:'#317ac2',fillOpacity:1,className:'live-location'
      }).addTo(map);
    } else {
      if (watch.status === 'unavailable') userMarker.unbindTooltip();
      moveLocationMarker(point);
    }
    userMarker.getElement()?.classList.remove('location-stale');
    if (!userMarker.getTooltip()) userMarker.bindTooltip('Вы здесь');
    watch.point = point;
    watch.status = 'active';
    if (!watch.centered) {
      watch.centered = true;
      map.setView(point,Math.max(map.getZoom(),14),{reset:true,animate:false});
      notify('Метка будет двигаться вместе с вами. Чтобы остановить, нажмите на прицел ещё раз.');
    }
  }, error => {
    if (locationWatch !== watch) return;
    if (error.code === 1) {
      stopLocationWatch();
      notify('Разрешите сайту доступ к местоположению в настройках браузера.');
    } else if (watch.status !== 'unavailable') {
      watch.status = 'unavailable';
      cancelAnimationFrame(locationFrame);
      if (userMarker) {
        userMarker.setLatLng(watch.point);
        accuracyCircle?.setLatLng(watch.point);
        userMarker.getElement()?.classList.add('location-stale');
        accuracyCircle?.getElement()?.classList.add('location-stale');
        userMarker.unbindTooltip().bindTooltip('Последняя известная позиция',{permanent:true,direction:'top',className:'location-caption'});
      }
      notify('Сигнал местоположения потерян. Ожидаем обновления.');
    }
  }, {enableHighAccuracy:true,timeout:12000,maximumAge:0});
};
window.addEventListener('pagehide',stopLocationWatch);
document.addEventListener('click', event => {
  const close = event.target.closest('[data-close]');
  if (close) close.closest('dialog').close();
});
const form = el('place-form');
form.elements.lat.min = area.south;
form.elements.lat.max = area.north;
form.elements.lng.min = area.west;
form.elements.lng.max = area.east;
el('add').onclick = () => {
  setPinPicking(false);
  cancelRouteAttempt();
  setRoutePicking();
  restoreRouteStatus();
  form.reset();
  el('place-dialog').showModal();
};
function finishPicking(point) {
  if (point && !inArea([point.lat, point.lng])) { notify(outsideArea); return; }
  if (point) {
    form.elements.lat.value = point.lat.toFixed(5);
    form.elements.lng.value = L.Util.wrapNum(point.lng, [-180,180], true).toFixed(5);
  }
  picking = false;
  el('map-message').hidden = true;
  el('map').style.cursor = '';
  setExpanded(false);
  el('place-dialog').showModal();
}
el('pick').onclick = () => {
  picking = true;
  el('place-dialog').close();
  el('map-message').textContent = 'Нажмите на карту, чтобы поставить точку';
  el('map-message').hidden = false;
  el('map').style.cursor = 'crosshair';
  if (mobile.matches) setExpanded(true);
};
map.on('click', event => handleMapPoint(event.latlng));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || el('help-dialog').open) return;
  if (pinPicking) setPinPicking(false);
  else if (picking) finishPicking();
  else if (routePicking) setRoutePicking();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  for (const key of ['name','address']) {
    data[key] = data[key].trim();
    if (!data[key]) {
      notify('Укажите название и адрес');
      form.elements[key].focus();
      return;
    }
  }
  const place = {...data, id:crypto.randomUUID?.() || String(Date.now()), created:Date.now(), lat:Number(data.lat), lng:Number(data.lng), score:Number(data.score)};
  if (!inArea([place.lat, place.lng])) { notify(outsideArea); return; }
  if (!saveCustom([place,...custom])) return;
  el('place-dialog').close();
  savedOnly = false;
  activeCategory = 'all';
  el('query').value = '';
  el('sort').value = 'popular';
  openDetails(place);
  notify('Место добавлено на карту');
});
function setPinPicking(enabled) {
  if (pinPicking === enabled) return;
  pinPicking = enabled;
  const button = el('add-pin');
  const label = enabled ? 'Отменить установку метки' : 'Поставить метку';
  button.setAttribute('aria-pressed', String(enabled));
  button.setAttribute('aria-label', label);
  button.title = label;
  const message = el('map-message');
  if (enabled) message.textContent = 'Выберите точку для метки на карте.';
  message.hidden = !enabled;
  el('map').style.cursor = enabled || routePicking || picking ? 'crosshair' : '';
}
el('add-pin').onclick = () => {
  if (pinPicking) { setPinPicking(false); return; }
  cancelRouteAttempt();
  setRoutePicking();
  restoreRouteStatus();
  setPinPicking(true);
};
function placePin(point) {
  if (!inArea([point.lat,point.lng])) { notify(outsideArea); return; }
  setPinPicking(false);
  editPin({
    id:crypto.randomUUID?.() || String(Date.now()), created:Date.now(), name:'Новая метка',
    category:'pin', lat:point.lat, lng:point.lng,
    address:point.lat.toFixed(5) + ', ' + point.lng.toFixed(5), description:''
  });
}
function editPin(place) {
  pinDraft = place;
  const input = el('pin-form').elements.name;
  input.value = place.name;
  el('pin-dialog').showModal();
  input.select();
}
function saveCustom(next) {
  const hidden = load('places').filter(place => !inArea([place.lat,place.lng]));
  if (!persist('places', [...next,...hidden])) return false;
  custom = next;
  return true;
}
el('pin-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = event.currentTarget.elements.name;
  const name = input.value.trim();
  if (!name) { input.focus(); return; }
  const pin = {...pinDraft,name};
  if (!saveCustom([pin,...custom.filter(place => place.id !== pin.id)])) return;
  if (routeDestination?.id === pin.id) {
    routeDestination = pin;
    el('route-destination-name').textContent = pin.name;
  }
  routeWaypoints = routeWaypoints.map(place => place.id === pin.id ? pin : place);
  renderWaypoints();
  el('pin-dialog').close();
  savedOnly = false;
  activeCategory = 'pin';
  el('query').value = '';
  openDetails(pin);
  notify('Метка сохранена');
});
function deletePin(place) {
  if (!saveCustom(custom.filter(pin => pin.id !== place.id))) return;
  if (routeDestination?.id === place.id || routeWaypoints.some(pin => pin.id === place.id)) clearRoute();
  else renderWaypoints();
  el('details').close();
  render();
  notify('Метка удалена');
}
setExpanded(false);
render();

async function loadCatalog() {
  for (const url of ['api/places','catalog.json']) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      const places = await response.json();
      if (!Array.isArray(places)) continue;
      seed = places.filter(place => place.locality === 'Краснодар' && inArea([place.lat,place.lng]));
      render();
      return;
    } catch { /* Continue with the packaged catalog if the live database is unavailable. */ }
  }
  notify('Каталог мест пока недоступен. Попробуйте перезагрузить страницу.');
}
loadCatalog();

async function openDemoRoute(mode) {
  openRoutePanel();
  const controller = new AbortController();
  routeRequest = controller;
  const timeout = setTimeout(() => controller.abort(),8000);
  el('route-status').textContent = 'Загружаем пример маршрута…';
  try {
    const response = await fetch('demo-route.json',{signal:controller.signal});
    if (!response.ok) throw new Error('Demo unavailable');
    const demo = await response.json();
    const index = await loadRoadIndex();
    if (routeRequest !== controller) return;
    const locations = routingParameters([demo.start.lat,demo.start.lng],demo.destination,'fast').locations;
    const routes = collectRoutes(demo.routes,locations);
    if (!routes.length || !index) throw new Error('Demo unavailable');
    const scored = eligibleRoutes(routes).map(route => ({...route,exposure:estimateRoadExposure(route.line,index,true)}));
    chooseStart([demo.start.lat,demo.start.lng],demo.start.name);
    chooseDestination(demo.destination);
    showingDemo = true;
    showRouteComparison(compareRoutes(scored),true,undefined,mode);
    routeSource('Демонстрационный маршрут · ' + demo.start.name);
  } catch {
    if (routeRequest === controller) reportRouteFailure('Не удалось загрузить пример маршрута.');
  } finally {
    clearTimeout(timeout);
    if (routeRequest === controller) routeRequest = undefined;
  }
}
const helpDialog = el('help-dialog');
const helpStorageKey = 'quietmap.help.seen';
function showHelp() {
  helpDialog.returnValue = '';
  helpDialog.showModal();
}
el('open-help').onclick = showHelp;
el('help-route').onclick = () => helpDialog.close('route');
helpDialog.addEventListener('close', () => {
  try { localStorage.setItem(helpStorageKey,'1'); } catch { /* The guide remains available in this tab. */ }
  if (helpDialog.returnValue === 'route') {
    if (el('route-panel').hidden) openRoutePanel();
    else {
      if (mobile.matches) setExpanded(true);
      el('route-title').focus({preventScroll:true});
    }
  } else {
    el('more-toggle').focus({preventScroll:true});
  }
});

function currentRouteLink() {
  const name = el('route-start-name').textContent;
  const start = {lat:routeStart[0],lng:routeStart[1],name:name === 'Моё местоположение' ? 'Старт' : name};
  return makeRouteLink(location.href,[start,...routeWaypoints,routeDestination],shareMode,showingDemo);
}
el('route-share').onclick = async () => {
  if (!showingDemo && !window.confirm('Получатель ссылки увидит координаты и названия старта, остановок и финиша. Поделиться?')) return;
  const link = currentRouteLink();
  try {
    if (navigator.share) await navigator.share({title:'Пеший маршрут QuietMap',url:link});
    else {
      await navigator.clipboard.writeText(link);
      notify('Ссылка на маршрут скопирована.');
    }
  } catch (error) {
    if (error.name === 'AbortError' || !routeSummary || currentRouteLink() !== link) return;
    const field = el('route-share-url');
    field.value = link;
    field.hidden = false;
    field.focus();
    field.select();
    notify('Скопируйте выделенную ссылку.');
  }
};

function openLinkedRoute() {
  const shared = readRouteLink(location.hash);
  if (!shared) {
    openRoutePanel();
    el('route-status').textContent = 'Не удалось прочитать маршрут. Выберите точки в Краснодаре.';
    return;
  }
  const {points,mode} = shared;
  openRoutePanel();
  chooseStart([points[0].lat,points[0].lng],points[0].name);
  const end = points.at(-1);
  chooseDestination(seed.find(place => place.name === end.name && place.lat === end.lat && place.lng === end.lng) || end);
  routeWaypoints = points.slice(1,-1).map((point,i) => ({...point,id:'shared-stop-' + i}));
  renderWaypoints();
  buildRoute(routeStart,mode);
}
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#route=')) {
    if (helpDialog.open) helpDialog.close();
    openLinkedRoute();
  }
});
const query = new URLSearchParams(location.search);
if (location.hash.startsWith('#route=')) openLinkedRoute();
else if (query.get('demo') === '1') openDemoRoute(query.get('mode') === 'fast' ? 'fast' : 'quiet');
else {
  let seen = false;
  try { seen = localStorage.getItem(helpStorageKey) === '1'; } catch { /* Show the guide when preferences are unavailable. */ }
  if (!seen) showHelp();
}
