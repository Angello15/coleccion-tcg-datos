# Colección TCG · datos

Copia reducida del catálogo de cartas Pokémon de [TCGCSV](https://tcgcsv.com) (que a su vez
exporta el catálogo de TCGplayer), para la app Colección TCG.

La app no consulta TCGCSV directamente (sus [reglas de uso](https://tcgcsv.com/docs#usage-guidelines)
piden no hacerlo desde apps de usuario). Lee esta copia, que un workflow de GitHub Actions
actualiza dos veces por semana.

## Archivos

- `tcgcsv/groups.json` → `{ stamp, updated: "AAAA-MM-DD", groups: [[groupId, nombre, abreviatura], …] }`
- `tcgcsv/<groupId>.json` → `[[productId, nombre, número, { normal: 1.2, reverseHolofoil: 3.4, … }], …]`
  (solo cartas; precios de mercado de TCGplayer en USD)

Imágenes: `https://tcgplayer-cdn.tcgplayer.com/product/<productId>_400w.jpg`

## Actualizar a mano

Actions ▸ **Actualizar catálogo** ▸ Run workflow, o en la PC:

```
node scripts/sync-tcgcsv.mjs tcgcsv
```
