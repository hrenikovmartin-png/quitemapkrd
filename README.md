# QuietMap

Пешеходные маршруты и каталог тихих мест в границах Краснодара. QuietMap сравнивает время в пути и расчётное расстояние рядом с крупными дорогами. Карта поддерживает личные метки и промежуточные остановки.

## Запуск

```sh
python3 -m http.server 3000 --directory dist
```

Открой http://localhost:3000. Интернет нужен для карты, поиска адресов и запросов к Valhalla. Локально каталог загружается из `dist/catalog.json`. Развёрнутая версия использует Cloudflare D1.

## Тесты

```sh
node --test tests/*.test.mjs
```

- `dist/route-model.mjs` проверяет геометрию маршрута, остановки и допустимое время обхода.
- `dist/road-proximity.mjs` оценивает путь рядом с крупными дорогами.
- `dist/quiet-detours.mjs` предлагает точки и зоны исключения для проверки обходов.
- `catalog/export.py` собирает SQLite и JSON из каталога, а `worker/build.py` собирает версию для Sites.

Данные карты и дорог предоставляют участники OpenStreetMap. [OpenStreetMap](https://www.openstreetmap.org/copyright) · [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://openmaptiles.org/)
