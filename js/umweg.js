// Umwege für Truppen und Gegner: aussen um Burgen herum und im Dorf zwischen den Gebäuden durch.
// Liefert immer den nächsten Punkt, auf den eine Einheit geradeaus zulaufen kann.
import { wegfeld, zelleVon, zellenMitte, imRaster, RASTER_HALB } from './wege.js';
import { CONFIG } from './config.js';
import { clamp } from './hilfe.js';

// So weit ragen die Ecktürme über die Mauerlinie hinaus (siehe Kollisionsboxen in kampf.js)
const TURM = 2.3;

// Läuft die Strecke von a nach b durch das Rechteck?
export function streckeTrifft(ax, az, bx, bz, minX, maxX, minZ, maxZ) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, d, min, max] of [[ax, dx, minX, maxX], [az, dz, minZ, maxZ]]) {
    if (Math.abs(d) < 1e-9) {
      if (p <= min || p >= max) return false;
      continue;
    }
    const u = (min - p) / d, v = (max - p) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1;
}

// ------------------------------------------------------------ Aussen um eine Burg herum
// von und nach liegen beide ausserhalb der Mauern. Gerechnet wird in den Koordinaten der Burg (Tor bei +z).
export function umBurg(b, von, nach, radius) {
  const a = b.lokal(von), z = b.lokal(nach);
  const R = b.hs + TURM + radius + 0.15; // näher als das ist eine Mauer oder ein Turm im Weg
  const K = R + 0.6; // hier geht es um die Ecken
  const frei = (p, q) => !streckeTrifft(p.lx, p.lz, q.lx, q.lz, -R, R, -R, R);
  if (frei(a, z)) return nach;

  const breit = b.hs - TURM - radius; // Platz zwischen den Ecktürmen einer Seite
  const welt = (p) => b.welt(p.lx, p.lz);
  // Nische = der Streifen direkt an der Mauer zwischen zwei Türmen, zum Beispiel vor dem Tor
  const nische = (p) => {
    if (Math.max(Math.abs(p.lx), Math.abs(p.lz)) >= R) return null;
    return Math.abs(p.lz) >= Math.abs(p.lx) ? { quer: false, v: Math.sign(p.lz) || 1 } : { quer: true, v: Math.sign(p.lx) || 1 };
  };
  const hinaus = (p, n) => (n.quer
    ? { lx: n.v * K, lz: clamp(p.lz, -breit, breit) }
    : { lx: clamp(p.lx, -breit, breit), lz: n.v * K });
  // Kommt man auf der Seite der Nische geradeaus hinein oder heraus, ohne einen Turm zu streifen?
  const gerade = (drin, n, draussen) => {
    const [d1, s1] = n.quer ? [drin.lx * n.v, drin.lz] : [drin.lz * n.v, drin.lx];
    const [d2, s2] = n.quer ? [draussen.lx * n.v, draussen.lz] : [draussen.lz * n.v, draussen.lx];
    if (d2 < R) return false;
    return Math.abs(s1 + ((s2 - s1) * (R - d1)) / (d2 - d1)) <= breit + 0.3;
  };

  const an = nische(a), zn = nische(z);
  if (an) {
    if (zn ? an.quer === zn.quer && an.v === zn.v : gerade(a, an, z)) return nach;
    return welt(hinaus(a, an));
  }
  let ziel = z;
  if (zn) {
    if (gerade(z, zn, a)) return nach;
    ziel = hinaus(z, zn);
  }
  if (frei(a, ziel)) return welt(ziel);

  // Über die Ecken: rest = Weg von der Ecke bis zum Ziel
  const ecken = [{ lx: K, lz: K }, { lx: K, lz: -K }, { lx: -K, lz: -K }, { lx: -K, lz: K }];
  const weit = (p, q) => Math.hypot(p.lx - q.lx, p.lz - q.lz);
  const rest = ecken.map((e) => (frei(e, ziel) ? weit(e, ziel) : Infinity));
  for (let runde = 0; runde < 2; runde++) {
    for (let i = 0; i < 4; i++) rest[i] = Math.min(rest[i], rest[(i + 1) % 4] + 2 * K, rest[(i + 3) % 4] + 2 * K);
  }
  let best = null, bw = Infinity;
  ecken.forEach((e, i) => {
    if (!frei(a, e)) return;
    // Bei Gleichstand gewinnt die weiter vorn liegende Ecke, sonst bliebe man an der eben erreichten stehen
    const w = weit(a, e) + rest[i] * 1.001;
    if (w < bw) { bw = w; best = e; }
  });
  return best ? welt(best) : nach;
}

// ------------------------------------------------------------ Durch das Dorf
export function erstelleDorfwege(G) {
  const felder = new Map(); // Zielfeld -> Wegfeld, gilt bis sich ein Gebäude ändert
  const MAX_FELDER = 40; // reicht für die Plätze eines grossen Trupps
  let version = -1;
  let belegung = null;
  const grenze = (RASTER_HALB + 1) * 3;

  function feldFuer(z) {
    if (version !== G.dorf.version) {
      version = G.dorf.version;
      belegung = G.dorf.belegung();
      felder.clear();
    }
    const key = `${z.gx},${z.gz}`;
    let f = felder.get(key);
    if (f) {
      // Zuletzt gebrauchte Felder nach hinten, vorne fallen die ältesten heraus
      felder.delete(key);
      felder.set(key, f);
    } else {
      if (felder.size >= MAX_FELDER) felder.delete(felder.keys().next().value);
      // Über die eigenen Mauern klettern Truppen, durch Tore gehen sie, alle anderen Gebäude sind im Weg
      f = wegfeld([z], belegung, (b) => (CONFIG.gebaeude[b.typ].sperre ? 1 : Infinity));
      felder.set(key, f);
    }
    return f;
  }

  const insRaster = (p) => {
    const z = zelleVon(p);
    return { gx: clamp(z.gx, -RASTER_HALB, RASTER_HALB), gz: clamp(z.gz, -RASTER_HALB, RASTER_HALB) };
  };

  function freiesFeldNeben(feld, z, pos) {
    let best = null, bd = Infinity;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const gx = z.gx + dx, gz = z.gz + dz;
        if (!imRaster(gx, gz) || !feld.erreichbar(gx, gz)) continue;
        const m = zellenMitte(gx, gz), d = Math.hypot(m.x - pos.x, m.z - pos.z);
        if (d < bd) { bd = d; best = { gx, gz }; }
      }
    }
    return best;
  }

  // Nächster Punkt auf dem Weg durchs Dorf oder null, wenn der direkte Weg frei ist
  return function durchsDorf(von, nach, radius) {
    if (Math.max(Math.abs(von.x), Math.abs(von.z)) > grenze + 20 || Math.max(Math.abs(nach.x), Math.abs(nach.z)) > grenze + 20) return null;
    const r = Math.min(radius, 0.5) * 0.8;
    if (G.dorf.linieFrei(von, nach, r)) return null;
    const start = insRaster(von);
    const feld = feldFuer(insRaster(nach));
    let z = feld.erreichbar(start.gx, start.gz) ? start : freiesFeldNeben(feld, start, von);
    if (!z) return null;
    // So weit vorausgehen, wie der direkte Weg frei ist: ergibt gerade Linien statt Treppen
    let punkt = z === start ? null : zellenMitte(z.gx, z.gz);
    for (let i = 0; i < 8; i++) {
      const n = feld.weiter(z.gx, z.gz);
      if (!n) break;
      const m = zellenMitte(n.gx, n.gz);
      if (punkt && !G.dorf.linieFrei(von, m, r)) break;
      punkt = m;
      z = n;
    }
    return punkt;
  };
}
