// Kleine Hilfsfunktionen: Zufall mit Startwert, Rauschen, Mathe, Texte.
import { ROHSTOFF_NAME, ROHSTOFF_SYMBOL } from './config.js';

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function wertRauschen(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

export function fbm(x, z, oktaven, seed) {
  let summe = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < oktaven; i++) {
    summe += amp * wertRauschen(x * freq, z * freq, seed + i * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return summe / norm;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function winkelDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Himmelsrichtung eines Vektors auf der Karte (Norden = -z)
const RICHTUNGEN = ['Süden', 'Südosten', 'Osten', 'Nordosten', 'Norden', 'Nordwesten', 'Westen', 'Südwesten'];
export function himmelsrichtung(dx, dz) {
  return RICHTUNGEN[((Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) % 8) + 8) % 8];
}

export function zahl(n) {
  return Math.floor(n).toLocaleString('de-DE');
}

export function kostenText(kosten) {
  const teile = [];
  for (const k of Object.keys(kosten)) {
    if (kosten[k] > 0) teile.push(`${ROHSTOFF_SYMBOL[k]} ${zahl(kosten[k])}`);
  }
  return teile.join('  ');
}

export function kostenTextLang(kosten) {
  const teile = [];
  for (const k of Object.keys(kosten)) {
    if (kosten[k] > 0) teile.push(`${zahl(kosten[k])} ${ROHSTOFF_NAME[k]}`);
  }
  return teile.join(', ');
}

export function zeitText(sek) {
  sek = Math.max(0, Math.ceil(sek));
  if (sek < 60) return `${sek} s`;
  const m = Math.floor(sek / 60), s = sek % 60;
  if (m < 60) return s ? `${m} min ${s} s` : `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}

export function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  return e;
}
