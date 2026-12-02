const query = `
  SELECT places.*, ROUND(AVG(observations.score),1) AS score,
         COUNT(observations.id) AS observation_count
  FROM places LEFT JOIN observations ON observations.place_id = places.id
    AND observations.verified = 1
  WHERE places.locality = 'Краснодар'
  GROUP BY places.id ORDER BY places.sort_order, places.id
`;
const insert = `
  INSERT OR IGNORE INTO places
  (id,name,address,locality,category,lat,lng,description,source_url,sort_order)
  VALUES (?,?,?,?,?,?,?,?,?,?)
`;

function fileResponse(asset, method, headers = {}) {
  const [type, base64] = asset;
  return new Response(method === 'HEAD' ? null : Uint8Array.from(atob(base64), char => char.charCodeAt(0)), {
    headers:{'Content-Type':type, ...headers}
  });
}

async function listPlaces(db) {
  let {results} = await db.prepare(query).all();
  if (results.length) return results;
  const seed = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(assets['/catalog.json'][1]), char => char.charCodeAt(0))));
  await db.batch(seed.map(place => db.prepare(insert).bind(
    place.id,place.name,place.address,place.locality,place.category,place.lat,
    place.lng,place.description,place.source_url,place.sort_order
  )));
  ({results} = await db.prepare(query).all());
  return results;
}

export default {
  async fetch(request, env) {
    const {method} = request;
    if (method !== 'GET' && method !== 'HEAD') return new Response(null, {status:405,headers:{Allow:'GET, HEAD'}});
    const {pathname} = new URL(request.url);
    if (pathname === '/api/places') {
      try {
        const places = await listPlaces(env.DB);
        return new Response(method === 'HEAD' ? null : JSON.stringify(places), {
          headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-QuietMap-Storage':'d1'}
        });
      } catch (error) {
        console.warn('QuietMap D1 catalog unavailable', String(error));
        return fileResponse(assets['/catalog.json'], method, {'X-QuietMap-Storage':'snapshot','Cache-Control':'no-store'});
      }
    }
    const asset = assets[pathname === '/' ? '/index.html' : pathname];
    if (!Array.isArray(asset)) return new Response('Not found', {status:404});
    const headers = pathname.endsWith('.zip') || pathname.endsWith('.sqlite')
      ? {'Content-Disposition':'attachment; filename="' + pathname.slice(1) + '"'} : {};
    return fileResponse(asset, method, headers);
  }
};
