// Wegfindung im Dorf: berechnet auf dem Bauraster für jedes Feld, wohin es als Nächstes geht.
// Banditen, Bewohner und Truppen (js/umweg.js) folgen diesem Feld und laufen so um Gebäude herum statt dagegen.
import { CONFIG } from './config.js';

const Z = CONFIG.dorf.zelle;
const RAND = 2;
const H = (CONFIG.dorf.grundstueck[CONFIG.dorf.grundstueck.length - 1] - 1) / 2 + RAND;
const B = 2 * H + 1;
export const RASTER_HALB = H; // Felder von der Mitte bis zum Rand des Rasters
const NACHBARN = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export const imRaster = (gx, gz) => gx >= -H && gx <= H && gz >= -H && gz <= H;
const index = (gx, gz) => (gz + H) * B + (gx + H);
export const zelleVon = (p) => ({ gx: Math.round(p.x / Z), gz: Math.round(p.z / Z) });
export const zellenMitte = (gx, gz) => ({ x: gx * Z, z: gz * Z });

// belegung: Map von "gx,gz" auf das Gebäude. kosten(gebaeude): Infinity = Hindernis, sonst Aufwand zum Durchkommen.
export function wegfeld(ziele, belegung, kosten) {
  const dist = new Float64Array(B * B).fill(Infinity);
  const nach = new Int32Array(B * B).fill(-1);
  const preis = new Float64Array(B * B).fill(1);
  for (const [key, b] of belegung) {
    const [gx, gz] = key.split(',').map(Number);
    if (imRaster(gx, gz)) preis[index(gx, gz)] = kosten(b);
  }
  // Kleiner Vorrang-Haufen: [Abstand, Feld]
  const haufen = [];
  const rein = (d, i) => {
    haufen.push([d, i]);
    let k = haufen.length - 1;
    while (k > 0) {
      const e = (k - 1) >> 1;
      if (haufen[e][0] <= haufen[k][0]) break;
      [haufen[e], haufen[k]] = [haufen[k], haufen[e]];
      k = e;
    }
  };
  const raus = () => {
    const erst = haufen[0], letzt = haufen.pop();
    if (haufen.length) {
      haufen[0] = letzt;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < haufen.length && haufen[l][0] < haufen[m][0]) m = l;
        if (r < haufen.length && haufen[r][0] < haufen[m][0]) m = r;
        if (m === k) break;
        [haufen[m], haufen[k]] = [haufen[k], haufen[m]];
        k = m;
      }
    }
    return erst;
  };
  for (const z of ziele) {
    if (!imRaster(z.gx, z.gz)) continue;
    const i = index(z.gx, z.gz);
    dist[i] = 0;
    rein(0, i);
  }
  while (haufen.length) {
    const [d, i] = raus();
    if (d > dist[i]) continue;
    const gx = (i % B) - H, gz = Math.floor(i / B) - H;
    for (const [dx, dz] of NACHBARN) {
      const nx = gx + dx, nz = gz + dz;
      if (!imRaster(nx, nz)) continue;
      const n = index(nx, nz);
      if (preis[n] === Infinity) continue;
      const schraeg = dx !== 0 && dz !== 0;
      // Schräg nur, wenn beide Felder daneben und beide Enden frei sind, sonst bleibt man an Ecken hängen
      if (schraeg && (preis[index(nx, gz)] > 1 || preis[index(gx, nz)] > 1 || preis[n] > 1 || preis[i] > 1)) continue;
      const neu = d + preis[n] * (schraeg ? 1.4142 : 1);
      if (neu < dist[n]) {
        dist[n] = neu;
        nach[n] = i;
        rein(neu, n);
      }
    }
  }
  return {
    erreichbar: (gx, gz) => imRaster(gx, gz) && dist[index(gx, gz)] < Infinity,
    // Nächstes Feld auf dem Weg zum Ziel, null am Ziel oder ohne Weg
    weiter(gx, gz) {
      if (!imRaster(gx, gz)) return null;
      const n = nach[index(gx, gz)];
      return n < 0 ? null : { gx: (n % B) - H, gz: Math.floor(n / B) - H };
    },
  };
}
