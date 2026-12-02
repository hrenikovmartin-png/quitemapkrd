'use strict';

const paths = {
  waves:'<path d="M2 7c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 12c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 17c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  heart:'<path d="M20.8 4.7a5.4 5.4 0 0 0-7.6 0L12 5.9l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.5 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  sort:'<path d="M4 7h16M7 12h10m-7 5h4"/>',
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
  cafe: {label:'Кафе', name:'Кафе'}
};
const seed = [
  ['n8','Нескучный сад','Ленинский проспект, 30','park',4.8,55.7138,37.5849,'Старинный парк с тенистыми дорожками и спусками к Москве-реке. Для спокойной прогулки удобно свернуть с набережной на боковые тропы.'],
  ['t1','Библиотека Тургенева','Бобров переулок, 6, стр. 1','library',4.9,55.7655,37.6339,'Читальные залы в историческом здании рядом с Чистыми прудами. Проверьте расписание библиотеки перед визитом.'],
  ['s2','Серебряный бор','Таманская улица','forest',4.7,55.7902,37.4215,'Сосновый лес на берегу Москвы-реки. На тропах вдали от пляжей обычно меньше людей.'],
  ['a3','Аптекарский огород','Проспект Мира, 26, стр. 1','park',4.3,55.7789,37.6355,'Ботанический сад с прудами, оранжереями и скамейками. Вход по билетам.'],
  ['d4','Сад имени Баумана','Старая Басманная улица, 15','park',4.1,55.7673,37.662,'Небольшой сад в Басманном районе. Для чтения можно поискать скамейку подальше от сцены.'],
  ['l5','Российская государственная библиотека','Улица Воздвиженка, 3/5','library',4.9,55.7522,37.6092,'Читальные залы Ленинки. На сайте библиотеки можно уточнить правила оформления читательского билета.'],
  ['v6','Воробьёвы горы','Воробьёвская набережная','forest',4.5,55.7115,37.5519,'Лесные дорожки на склоне и виды на реку. На маршруте встречаются лестницы и крутые подъёмы.'],
  ['z7','Парк Зарядье','Улица Варварка, 6, стр. 1','park',3.3,55.7511,37.6288,'Городской парк рядом с Кремлём. В будни утром на дальних от Парящего моста дорожках обычно спокойнее.'],
  ['f9','Филёвский парк','Большая Филёвская улица, 22','forest',4.6,55.7478,37.4695,'Лесопарк с протяжёнными тропами и выходом к набережной Москвы-реки.'],
  ['g0','ГЭС-2, кафе','Болотная набережная, 15','cafe',3.7,55.7439,37.6119,'Кафе в Доме культуры ГЭС-2. Атмосфера зависит от мероприятий и времени визита.'],
  ['m1','Музеон','Крымский Вал, 2','park',4.0,55.7354,37.6053,'Парк искусств на Крымской набережной с открытыми скульптурами и местами для отдыха.'],
  ['i2','Измайловский лесопарк','Шоссе Энтузиастов, 31','forest',4.5,55.7769,37.7707,'Большой лесной массив с прудами. На прогулку по дальним тропам стоит заложить больше времени.']
].map(([id,name,address,category,score,lat,lng,description]) => ({id,name,address,category,score,lat,lng,description}));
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
let custom = load('places');
let favorites = load('favorites');
let activeCategory = 'all';
let savedOnly = false;
let selectedId;
let picking = false;
let toastTimer;
let userMarker;

const mapArea = document.querySelector('.map-area');
const mobile = matchMedia('(max-width: 680px)');
const map = L.map('map', {zoomControl:false, minZoom:3, maxZoom:19, scrollWheelZoom:true}).setView([55.755,37.602],11);
const tiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', {
  attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  subdomains:'abcd', maxZoom:19
}).addTo(map);
const markers = L.layerGroup().addTo(map);

let tileWarning = false;
tiles.on('tileerror', () => {
  if (!picking && !tileWarning) {
    tileWarning = true;
    el('map-message').textContent = 'Часть карты не загрузилась. Список мест по-прежнему доступен.';
    el('map-message').hidden = false;
  }
});
tiles.on('tileload', () => {
  if (tileWarning && !picking) {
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
function scoreText(score) {
  return Number(score).toFixed(1).replace('.', ',');
}
function scoreClass(score) {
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
    if (el('sort').value === 'quiet') return second.score - first.score;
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
function imagePath(place) {
  return 'assets/' + place.category + '.jpg';
}
function render() {
  const places = visiblePlaces();
  el('explore').classList.toggle('active', !savedOnly);
  el('saved').classList.toggle('active', savedOnly);
  el('explore').setAttribute('aria-pressed', String(!savedOnly));
  el('saved').setAttribute('aria-pressed', String(savedOnly));
  el('saved-count').hidden = !favorites.length;
  el('saved-count').textContent = favorites.length;
  el('list-title').textContent = savedOnly ? 'Избранное' : 'Места на карте';
  el('count').textContent = places.length;
  renderCategories();
  markers.clearLayers();
  el('places').replaceChildren();
  if (!places.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = savedOnly && !favorites.length ? 'Здесь появятся места, которые вы отметите сердцем.' : 'Места не найдены. Измените запрос или выберите другую категорию.';
    el('places').append(empty);
  }
  for (const place of places) {
    const article = document.createElement('article');
    const chosen = place.id === selectedId;
    article.className = 'place' + (chosen ? ' selected' : '');
    const name = escapeText(place.name);
    article.innerHTML = `<img src="${imagePath(place)}" alt=""><div><div class="meta"><span class="score">${icon('star')} ${scoreText(place.score)}</span><span>·</span><span>${categories[place.category].name}</span></div><h3>${name}</h3><p>${escapeText(place.address)}</p></div><button class="heart" aria-label="${favoriteLabel(place)}: ${name}" aria-pressed="${favorites.includes(place.id)}">${icon('heart')}</button>`;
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
    const marker = L.marker([place.lat,place.lng], {
      icon:L.divIcon({className:'quiet-marker', html:`<div class="pin ${scoreClass(place.score)} ${chosen ? 'selected' : ''}">${svg(place.category)} ${scoreText(place.score)}</div>`, iconSize:[60,34],iconAnchor:[30,17]}),
      title:place.name, alt:place.name, zIndexOffset:chosen ? 800 : 0
    }).addTo(markers);
    marker.on('click', event => { if (picking) finishPicking(event.latlng); else openDetails(place); });
  }
}
function openDetails(place) {
  selectedId = place.id;
  render();
  map.panTo([place.lat,place.lng]);
  const externalUrl = 'https://yandex.ru/maps/?rtext=~' + place.lat + ',' + place.lng + '&rtt=auto';
  el('details-body').innerHTML = `<img class="detail-image" src="${imagePath(place)}" alt=""><div class="details-content"><div class="dialog-head"><h2>${escapeText(place.name)}</h2><button class="close" type="button" aria-label="Закрыть" data-close>${icon('x')}</button></div><p>${escapeText(place.address)}</p><p><span class="score">${icon('star')} ${scoreText(place.score)} / 5</span> · ${categories[place.category].name} · ${place.created ? 'Ваша оценка' : 'Оценка для примера'}</p><p>${escapeText(place.description)}</p><div class="detail-actions"><a class="primary" href="${externalUrl}" target="_blank" rel="noopener noreferrer">${icon('map')} Маршрут</a><button type="button" class="secondary" id="detail-favorite" aria-pressed="${favorites.includes(place.id)}">${icon('heart')} ${favoriteLabel(place)}</button></div></div>`;
  el('detail-favorite').onclick = () => toggleFavorite(place);
  el('details').showModal();
}
function setExpanded(expanded) {
  mapArea.classList.toggle('expanded', expanded);
  el('toggle-view').setAttribute('aria-pressed', String(expanded));
  el('toggle-view').innerHTML = expanded ? icon('list') + ' Список' : icon('map') + ' На весь экран';
  requestAnimationFrame(() => map.invalidateSize());
}
function switchSection(onlySaved) {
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
  if (picking) {
    finishPicking();
    return;
  }
  setExpanded(!mapArea.classList.contains('expanded'));
};
el('zoom-in').onclick = () => map.zoomIn();
el('zoom-out').onclick = () => map.zoomOut();
el('reset').onclick = () => {
  const places = visiblePlaces();
  if (!places.length) { map.setView([55.755,37.602],11); return; }
  map.fitBounds(places.map(place => [place.lat,place.lng]), {padding:[55,55],maxZoom:13});
};
el('locate').onclick = () => {
  if (!navigator.geolocation) { notify('Геолокация недоступна в этом браузере'); return; }
  const button = el('locate');
  button.disabled = true;
  navigator.geolocation.getCurrentPosition(({coords}) => {
    button.disabled = false;
    const point = [coords.latitude, coords.longitude];
    userMarker?.remove();
    userMarker = L.circleMarker(point, {radius:8,color:'#fff',weight:3,fillColor:'#317ac2',fillOpacity:1}).addTo(map).bindTooltip('Вы здесь');
    map.setView(point, 14);
  }, () => {
    button.disabled = false;
    notify('Не удалось получить местоположение. Проверьте разрешение браузера.');
  }, {timeout:8000, maximumAge:60000});
};
document.addEventListener('click', event => {
  const close = event.target.closest('[data-close]');
  if (close) close.closest('dialog').close();
});
const form = el('place-form');
el('add').onclick = () => {
  form.reset();
  el('place-dialog').showModal();
};
function finishPicking(point) {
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
map.on('click', event => { if (picking) finishPicking(event.latlng); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && picking) finishPicking();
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
  const next = [place, ...custom];
  if (!persist('places', next)) return;
  custom = next;
  el('place-dialog').close();
  savedOnly = false;
  activeCategory = 'all';
  el('query').value = '';
  el('sort').value = 'popular';
  openDetails(place);
  notify('Место добавлено на карту');
});
setExpanded(false);
render();
