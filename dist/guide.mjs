const controls = [
  ['#open-route','Построить маршрут','Откроет выбор старта и финиша для пешей прогулки.'],
  ['#query','Место или адрес','Ищет совпадения среди мест в каталоге Краснодара.'],
  ['#explore','Карта','Откроет карту и каталог. На телефоне развернёт карту.'],
  ['#saved','Избранное','Откроет список мест, отмеченных сердцем.'],
  ['.filter-options>summary','Категории мест','Откроет фильтры парков, библиотек и других мест.'],
  ['.chip','Категория','Покажет места выбранной категории.'],
  ['#sort','Сортировка','Изменит порядок мест в списке.'],
  ['.heart,#detail-favorite','Сердце','Добавляет место в избранное или убирает его при повторном нажатии.'],
  ['#more-toggle','Ещё','Здесь находятся оформление, добавление места и помощь.'],
  ['#theme-select','Вид карты','Меняет оформление сайта и запоминает выбор.'],
  ['#open-help','Помощь','Открывает обзор кнопок и инструкцию по маршруту.'],
  ['#add','Добавить место','Откроет форму для сохранения своего места в этом браузере.'],
  ['#pick','Выбрать точку на карте','Подставит координаты выбранной точки в форму места.'],
  ['#place-form [type=submit]','Сохранить место','Сохранит заполненную карточку места на этом устройстве.'],
  ['#toggle-view','Карта / Список','Переключает полноэкранную карту и список на телефоне.'],
  ['#toggle-places','Показать / скрыть места','Показывает или скрывает метки мест из текущего списка.'],
  ['#add-pin','Поставить метку','Включает выбор точки для личной метки. Повторное нажатие отменяет выбор.'],
  ['#pin-form [type=submit]','Сохранить метку','Запишет метку под указанным именем.'],
  ['#edit-pin','Переименовать','Позволит изменить название личной метки.'],
  ['#delete-pin','Удалить метку','Удалит выбранную личную метку из этого браузера.'],
  ['#locate','Моё местоположение на карте','Включает отслеживание вашей позиции. Повторное нажатие останавливает его.'],
  ['#zoom-in','Увеличить','Приближает карту на один уровень.'],
  ['#zoom-out','Уменьшить','Отдаляет карту на один уровень.'],
  ['#reset','Охватить места на карте','Подбирает масштаб карты под места текущего списка.'],
  ['#detail-route','Маршрут до места','Выберет это место финишем прогулки.'],
  ['#route-pick','Старт на карте','Нажмите здесь, затем на карту в точке отправления.'],
  ['#route-location','Моё местоположение в маршруте','Запросит координаты устройства и поставит здесь старт.'],
  ['#route-pick-destination','Финиш на карте','Нажмите здесь, затем укажите на карте, куда хотите прийти.'],
  ['#route-change-address','Найти адрес','Откроет поиск улицы и номера дома для финиша.'],
  ['#address-form button','Найти','Поищет введённый адрес в Краснодаре.'],
  ['.address-option','Результат поиска','Выберет этот адрес конечной точкой.'],
  ['#route-via>summary,#waypoint-select','Добавить остановку','Позволяет включить сохранённую метку между стартом и финишем.'],
  ['#route-stops button','Убрать остановку','Исключит эту точку из маршрута.'],
  ['#route-build','Построить выбранный маршрут','Рассчитает путь через выбранные точки. Сначала укажите старт и финиш.'],
  ['#route-quiet','Тише','Покажет вариант с меньшим расчётным расстоянием вдоль крупных дорог.'],
  ['#route-fast','Быстрее','Покажет самый быстрый из найденных вариантов.'],
  ['#route-directions>summary','Как идти','Раскроет последовательность поворотов.'],
  ['#route-steps button','Шаг маршрута','Выделит соответствующий участок пути на карте.'],
  ['#route-arrival','Финиш','Покажет, где заканчивается пеший путь.'],
  ['#route-explanation>summary','Оценка тишины','Покажет, какие участки рядом с дорогами учтены в сравнении.'],
  ['#route-share','Поделиться маршрутом','Подготовит ссылку со стартом, остановками, финишем и выбранным режимом.'],
  ['#route-edit','Изменить точки и остановки','Вернёт поля редактирования построенного пути.'],
  ['#clear-route','Закрыть маршрут','Закроет планировщик и уберёт маршрут с карты.'],
  ['[data-close]','Закрыть окно','Вернёт вас к предыдущему экрану.'],
  ['#help-route','К маршруту','Закроет помощь и откроет планировщик.']
];

const select = document.querySelector('#guide-select');
const previous = document.querySelector('#guide-prev');
const next = document.querySelector('#guide-next');
for (const [,name] of controls) select.add(new Option(name));
function showStep(index) {
  select.selectedIndex = index;
  const [selector,name,description] = controls[index];
  const example = document.querySelector('#guide-example');
  const icon = document.querySelector(selector)?.querySelector('[data-icon]');
  example.replaceChildren();
  if (icon) example.append(icon.cloneNode(true), ' ');
  example.append(name);
  document.querySelector('#guide-text').textContent = description;
  previous.disabled = index === 0;
  next.textContent = index === controls.length - 1 ? 'Готово' : 'Далее';
}
showStep(0);
select.onchange = () => showStep(select.selectedIndex);
previous.onclick = () => showStep(select.selectedIndex - 1);
next.onclick = () => select.selectedIndex === controls.length - 1
  ? document.querySelector('#help-dialog').close() : showStep(select.selectedIndex + 1);

const menu = document.querySelector('.more-menu');
document.addEventListener('click', event => {
  if (!menu.contains(event.target) || event.target.closest('#open-help,#add')) menu.open = false;
});
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    menu.open = false;
    menu.querySelector('summary').focus();
    event.stopPropagation();
  }
});
const tip = document.createElement('span');
tip.className = 'control-tip';
tip.id = 'control-tip';
tip.setAttribute('role','tooltip');
let owner;
function hideTip() {
  if (owner) owner.removeAttribute('aria-describedby');
  owner = null;
  tip.remove();
}
function showTip(event) {
  if (event.pointerType === 'touch') return;
  const button = event.target.closest('button,summary,select,#query');
  if (button === owner) return;
  hideTip();
  if (!button) return;
  const entry = controls.find(([selector]) => button.matches(selector));
  if (!entry) return;
  owner = button;
  tip.textContent = entry[2];
  button.setAttribute('aria-describedby',tip.id);
  (button.closest('dialog') || document.body).append(tip);
  const rect = button.getBoundingClientRect();
  tip.style.left = Math.max(4,Math.min(rect.left,innerWidth-tip.offsetWidth-4))+'px';
  tip.style.top = (rect.bottom+tip.offsetHeight+8 < innerHeight ? rect.bottom+4 : Math.max(4,rect.top-tip.offsetHeight-4))+'px';
}
document.addEventListener('pointerover',showTip);
document.addEventListener('focusin',event => { if (event.target.matches(':focus-visible')) showTip(event); });
document.addEventListener('pointerout',event => { if (!owner?.contains(event.relatedTarget)) hideTip(); });
document.addEventListener('focusout',hideTip);
document.addEventListener('click',hideTip);
document.addEventListener('scroll',hideTip,true);
document.addEventListener('keydown',event => { if (event.key === 'Escape') hideTip(); });
