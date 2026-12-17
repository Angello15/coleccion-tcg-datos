// Descarga el catálogo de Pokémon de TCGCSV (copia diaria del catálogo de TCGplayer) y lo guarda
// reducido en www/data/tcgcsv/ para que vaya DENTRO de la app. Se ejecuta al compilar el APK
// (GitHub Actions), nunca desde el celular, como piden las reglas de uso de TCGCSV:
//   https://tcgcsv.com/docs#usage-guidelines
//   - nada de pedirle datos directamente desde una app de usuario
//   - User-Agent que identifique la aplicación
//   - una pausa de 100 ms entre peticiones y solo una descarga por día
//
// Salida:
//   groups.json → { updated: 'AAAA-MM-DD', groups: [[groupId, nombre, abreviatura], …] }
//   <groupId>.json → [[productId, nombre, número, { normal: 1.2, reverseHolofoil: 3.4, … }], …]
//
// Uso: node scripts/sync-tcgcsv.mjs [carpeta]   (o npm run tcgcsv; sin carpeta: www/data/tcgcsv)
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://tcgcsv.com';
const CATEGORY = 3;                                    // Pokémon (en inglés)
const OUT = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'www', 'data', 'tcgcsv');
const HEADERS = { 'User-Agent': 'ColeccionTCG/1.0.0' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, type = 'json') {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: HEADERS });
    if (res.ok) return type === 'json' ? res.json() : res.text();
    if (attempt >= 3 || res.status < 500) throw new Error(`${res.status} ${url}`);
    await sleep(2000 * attempt);
  }
}

// "Reverse Holofoil" → reverseHolofoil, "1st Edition Holofoil" → 1stEditionHolofoil (como pokemontcg.io)
const variant = s => String(s || 'Normal').trim().split(/\s+/)
  .map((w, i) => i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join('');
// "007/165" → "7"; "TG01/TG30" → "tg1"; "SWSH001" → "swsh1"
const num = s => String(s ?? '').split('/')[0].trim().toLowerCase().replace(/^([a-z]*)0+(?=\d)/, '$1');

const stamp = (await get(`${BASE}/last-updated.txt`, 'text')).trim();
const updated = stamp.slice(0, 10);
try {
  const prev = JSON.parse(await fs.readFile(path.join(OUT, 'groups.json'), 'utf8'));
  if (prev.stamp === stamp) {
    console.log(`TCGCSV sin cambios desde ${stamp}: se usa la copia que ya está.`);
    process.exit(0);
  }
} catch {}

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
const groups = (await get(`${BASE}/tcgplayer/${CATEGORY}/groups`)).results || [];
let cards = 0, bytes = 0;
const kept = [];
for (const g of groups) {
  await sleep(100);
  const products = (await get(`${BASE}/tcgplayer/${CATEGORY}/${g.groupId}/products`)).results || [];
  await sleep(100);
  const prices = (await get(`${BASE}/tcgplayer/${CATEGORY}/${g.groupId}/prices`)).results || [];
  const byProduct = new Map();
  for (const p of prices) {
    const value = p.marketPrice || p.midPrice;
    if (!(value > 0)) continue;
    if (!byProduct.has(p.productId)) byProduct.set(p.productId, {});
    byProduct.get(p.productId)[variant(p.subTypeName)] = Math.round(value * 100) / 100;
  }
  // Solo cartas (las que tienen número); se omiten sobres, cajas y demás productos sellados
  const list = products.flatMap(p => {
    const n = (p.extendedData || []).find(e => e.name === 'Number')?.value;
    if (!n) return [];
    const row = [p.productId, String(p.name).split(' - ')[0].trim(), num(n)];
    if (byProduct.has(p.productId)) row.push(byProduct.get(p.productId));
    return [row];
  });
  if (!list.length) continue;
  const json = JSON.stringify(list);
  await fs.writeFile(path.join(OUT, `${g.groupId}.json`), json);
  kept.push([g.groupId, g.name, g.abbreviation || '']);
  cards += list.length; bytes += json.length;
}
await fs.writeFile(path.join(OUT, 'groups.json'), JSON.stringify({ stamp, updated, groups: kept }));
console.log(`TCGCSV ${stamp}: ${kept.length} expansiones, ${cards} cartas, ${(bytes / 1048576).toFixed(1)} MB.`);
