// Alle Modelle aus einfachen Formen. Hier stehen Pflanzen, Burgen und Kleinkram.
// Das Werkzeug liegt in modellbau.js, Gebäude in gebaeudemodelle.js, Figuren in figuren.js.
// Wer ein Modell braucht, importiert es weiter von hier.
import * as THREE from 'three';
import { F, ModellBauer } from './modellbau.js';
import { kiste, fass } from './gebaeudemodelle.js';

export { MAT, F, LEUCHTEN, ModellBauer } from './modellbau.js';
export { gebaeudeModell, geruestModell } from './gebaeudemodelle.js';
export { figurModell, erstelleFigur } from './figuren.js';

// ---------------------------------------------------------------- Pflanzen und Rohstoffe

const VEG = {
  laubbaum(mb) {
    mb.zyl(0.3, 2.3, 0, 0, 0, F.holz, 6, 0.65);
    mb.kugel(1.55, 0, 3.0, 0, F.gruen);
    mb.kugel(1.1, 0.7, 3.8, 0.3, F.gruenHell);
    mb.kugel(1.0, -0.75, 3.4, -0.3, F.gruenDunkel);
  },
  tanne(mb) {
    mb.zyl(0.25, 1.3, 0, 0, 0, F.holzDunkel, 5);
    mb.kegel(1.7, 2.3, 0, 1.0, 0, F.tanne, 7);
    mb.kegel(1.3, 2.0, 0, 2.3, 0, F.tanneHell, 7);
    mb.kegel(0.85, 1.7, 0, 3.5, 0, F.tanne, 7);
  },
  palme(mb) {
    let x = 0, y = 0;
    for (let i = 0; i < 5; i++) {
      const nx = x + 0.12 + i * 0.05, ny = y + 0.95;
      mb.zylR(0.2 - i * 0.02, 1.0, (x + nx) / 2, (y + ny) / 2, 0, i % 2 ? 0xa0784c : 0x8a6440, 0, 0, -Math.atan2(nx - x, 0.95), 6);
      x = nx; y = ny;
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      mb.mitBasis(x, y + 0.1, 0, a, () => {
        mb.boxR(0.5, 0.06, 1.9, 0, -0.25, 0.85, i % 2 ? F.gruen : F.gruenDunkel, 0.35, 0, 0);
      });
    }
    for (let i = 0; i < 3; i++) mb.kugel(0.16, x + Math.sin(i * 2.1) * 0.22, y - 0.15, Math.cos(i * 2.1) * 0.22, 0x6b4a2a);
  },
  stein(mb) {
    mb.fels(0.95, 0, 0.45, 0, F.fels, 0.7);
    mb.fels(0.5, 0.75, 0.25, 0.3, F.stein, 0.8, 1);
  },
  goldader(mb) {
    mb.fels(1.0, 0, 0.5, 0, F.steinDunkel, 0.75);
    mb.okta(0.24, 0.55, 0.75, 0.45, F.gold, 0.3);
    mb.okta(0.2, -0.5, 0.9, 0.3, F.gold, 1.1);
    mb.okta(0.18, 0.1, 1.15, -0.5, F.gold, 2.0);
    mb.okta(0.15, 0.7, 0.35, -0.45, F.gold, 0.7);
  },
  beerenbusch(mb) {
    mb.kugel(0.75, 0, 0.55, 0, F.gruenDunkel, 0.8);
    mb.kugel(0.5, 0.45, 0.5, 0.3, F.gruen, 0.8);
    const beeren = [[0.5, 0.75, 0.45], [-0.4, 0.8, 0.5], [0.1, 1.05, 0.4], [0.6, 0.5, -0.3], [-0.55, 0.55, -0.35], [0.0, 0.7, -0.65]];
    for (const [bx, by, bz] of beeren) mb.kugel(0.12, bx, by, bz, F.beere);
  },
  gras(mb) {
    mb.kegelR(0.1, 0.7, 0, 0.3, 0, 0x6fbf4a, 0.2, 0, 0.15, 3);
    mb.kegelR(0.09, 0.55, 0.15, 0.25, 0.1, 0x5aa83c, -0.25, 0, -0.2, 3);
    mb.kegelR(0.08, 0.6, -0.12, 0.28, -0.05, 0x82cc5a, 0.1, 0, -0.3, 3);
  },
  duerrgras(mb) {
    mb.kegelR(0.09, 0.75, 0, 0.32, 0, 0xc9a34e, 0.25, 0, 0.2, 3);
    mb.kegelR(0.08, 0.6, 0.15, 0.26, 0.1, 0xb38c3e, -0.3, 0, -0.3, 3);
    mb.kegelR(0.08, 0.65, -0.12, 0.28, -0.05, 0xddbd6a, 0.1, 0, -0.35, 3);
  },
  schneetanne(mb) {
    mb.zyl(0.25, 1.3, 0, 0, 0, F.holzDunkel, 5);
    // Unter jeder weissen Haube schaut ein dunkler Zweigrand hervor
    for (const [r, h, y] of [[1.7, 2.3, 1.0], [1.3, 2.0, 2.3], [0.85, 1.7, 3.5]]) {
      mb.kegel(r, h, 0, y, 0, 0x2f6257, 7);
      mb.kegel(r * 0.86, h * 0.9, 0, y + h * 0.17, 0, y > 2 && y < 3 ? F.schneeBlau : F.schnee, 7, 0.2);
    }
  },
  eiskristall(mb) {
    mb.fels(0.7, 0, 0.12, 0, F.schneeBlau, 0.4);
    mb.kegelR(0.42, 2.3, 0, 1.1, 0, F.eis, 0.08, 0.3, 0.1, 5);
    mb.kegelR(0.3, 1.6, 0.5, 0.7, 0.2, F.eisHell, 0.2, 0, -0.45, 5);
    mb.kegelR(0.28, 1.4, -0.45, 0.6, 0.25, F.eisDunkel, 0.3, 0, 0.5, 5);
    mb.kegelR(0.24, 1.2, 0.05, 0.5, -0.5, F.eisHell, -0.55, 0, 0.05, 5);
  },
  frostbeere(mb) {
    mb.kugel(0.7, 0, 0.5, 0, 0x4a7a72, 0.8);
    mb.kugel(0.55, 0.1, 0.85, 0, F.schnee, 0.55);
    for (const [bx, by, bz] of [[0.55, 0.6, 0.35], [-0.5, 0.6, 0.4], [0.05, 0.55, 0.72], [0.5, 0.45, -0.4], [-0.55, 0.5, -0.35]]) mb.kugel(0.13, bx, by, bz, 0x4a7af0);
  },
  kaktus(mb) {
    mb.zyl(0.42, 2.7, 0, 0, 0, F.kaktus, 7, 0.85);
    mb.kugel(0.37, 0, 2.7, 0, F.kaktus, 0.8);
    for (const [seite, y, h] of [[1, 1.0, 1.1], [-1, 1.4, 0.8]]) {
      mb.zylR(0.22, 0.8, seite * 0.65, y, 0, F.kaktusDunkel, 0, 0, Math.PI / 2, 6);
      mb.zyl(0.23, h, seite * 1.0, y - 0.1, 0, F.kaktus, 6, 0.9);
      mb.kugel(0.21, seite * 1.0, y - 0.1 + h, 0, F.kaktus, 0.8);
      mb.kugel(0.13, seite * 1.0, y + 0.12 + h, 0.05, 0xe0446a);
    }
    mb.kugel(0.15, 0.12, 3.05, 0.05, 0xe0446a);
    mb.kugel(0.13, -0.18, 2.95, 0.12, 0xf08a4a);
  },
  sandstein(mb) {
    mb.zyl(1.15, 0.5, 0, 0, 0, F.sandDunkel, 7, 0.92);
    mb.zyl(0.98, 0.45, 0.08, 0.5, 0.02, F.sand, 7, 0.95);
    mb.zyl(1.02, 0.35, 0.1, 0.95, 0, F.sandHell, 7, 0.85);
    mb.fels(0.42, 1.15, 0.2, 0.55, F.sand, 0.7, 0.8);
  },
  aschebaum(mb) {
    mb.zyl(0.3, 2.6, 0, 0, 0, F.kohle, 6, 0.55);
    mb.kegelR(0.14, 1.7, 0.5, 2.9, 0.1, F.kohleHell, 0.1, 0, -0.75, 5);
    mb.kegelR(0.13, 1.5, -0.45, 2.7, -0.15, F.kohle, -0.2, 0, 0.8, 5);
    mb.kegelR(0.13, 1.6, 0.02, 3.2, -0.1, F.kohleHell, -0.15, 0, 0.1, 5);
    mb.kegelR(0.1, 1.0, 0.1, 2.2, 0.45, F.kohle, 0.95, 0, 0, 5);
    // Glut in den Rissen
    mb.box(0.1, 0.5, 0.06, 0.05, 0.5, 0.27, F.glut, 0.1);
    mb.box(0.08, 0.35, 0.06, -0.12, 1.3, 0.22, F.glutHell, -0.2);
  },
  obsidian(mb) {
    mb.fels(0.85, 0, 0.3, 0, 0x2a2430, 0.55);
    mb.okta(0.75, 0.1, 0.95, 0, 0x3a3346, 0.4);
    mb.okta(0.5, 0.75, 0.55, 0.25, 0x1f1a26, 1.0);
    mb.okta(0.45, -0.65, 0.6, 0.2, 0x4b4260, 1.8);
    mb.okta(0.36, -0.1, 0.55, -0.7, 0x2f2938, 0.9);
  },
  glutbeere(mb) {
    mb.kugel(0.7, 0, 0.5, 0, 0x4b3a35, 0.8);
    mb.kugel(0.48, 0.42, 0.45, 0.3, 0x5e463c, 0.8);
    for (const [bx, by, bz] of [[0.5, 0.75, 0.45], [-0.4, 0.8, 0.45], [0.1, 1.05, 0.35], [0.6, 0.5, -0.3], [-0.55, 0.5, -0.35], [0, 0.7, -0.62]]) mb.kugel(0.13, bx, by, bz, F.glutHell);
  },
};

const vegCache = new Map();
export function vegetationsModell(art) {
  let g = vegCache.get(art);
  if (!g) {
    const mb = new ModellBauer();
    VEG[art](mb);
    g = mb.fertig();
    vegCache.set(art, g);
  }
  return g;
}

// ---------------------------------------------------------------- Burg

// Lokale Koordinaten, Tor auf der +z-Seite. farben: optional aus "burgFarben" des Gebiets
export function burgModell(stufe, hs, farben = {}) {
  const H = 5 + stufe * 0.5;
  const T = 1.6;
  const G = 5;
  const turmH = H + 2.5;
  const stein = farben.stein ?? [0x9e9890, 0x948e86, 0x8a847c, 0x7f7a73, 0x716c66][stufe - 1];
  const steinD = farben.steinDunkel ?? 0x5f5a55;
  const steinH = farben.bergfried ?? 0xb0aaa2;
  const dach = farben.dach ?? [0xb04a3a, 0xa0402f, 0x8e3a2a, 0x6a2a4a, 0x3a2a5a][stufe - 1];

  const mb = new ModellBauer();
  mb.box(2 * hs - 1, 0.08, 2 * hs - 1, 0, 0, 0, farben.hof ?? 0xa89070);
  mb.box(2 * hs, H, T, 0, 0, -hs, stein);
  mb.box(T, H, 2 * hs, -hs, 0, 0, stein);
  mb.box(T, H, 2 * hs, hs, 0, 0, stein);
  const seg = hs - G / 2;
  mb.box(seg, H, T, -(G / 2 + seg / 2), 0, hs, stein);
  mb.box(seg, H, T, G / 2 + seg / 2, 0, hs, stein);
  mb.box(G + 0.4, 1.5, T + 0.2, 0, H - 1.5, hs, steinD);
  // Zinnen
  const zinnen = (x1, z1, x2, z2) => {
    const l = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.floor(l / 2);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      mb.box(0.9, 0.7, T + 0.1, x1 + (x2 - x1) * t, H, z1 + (z2 - z1) * t, stein, Math.abs(x2 - x1) > 0.1 ? 0 : Math.PI / 2);
    }
  };
  zinnen(-hs, -hs, hs, -hs);
  zinnen(-hs, -hs, -hs, hs);
  zinnen(hs, -hs, hs, hs);
  zinnen(-hs, hs, -G / 2 - 0.5, hs);
  zinnen(G / 2 + 0.5, hs, hs, hs);
  // Ecktürme
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    mb.zyl(2.4, turmH, sx * hs, 0, sz * hs, stein, 8);
    mb.zyl(2.75, 0.7, sx * hs, turmH, sz * hs, steinD, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      mb.box(0.7, 0.7, 0.5, sx * hs + Math.sin(a) * 2.45, turmH + 0.7, sz * hs + Math.cos(a) * 2.45, stein, a);
    }
    for (let i = 0; i < 3; i++) mb.box(0.3, 0.6, 0.1, sx * hs, 1.5 + i * 1.6, sz * hs + sz * 2.38, 0x2a2420);
  }
  // Torhäuser
  for (const sx of [-1, 1]) {
    mb.zyl(1.5, H + 1.6, sx * (G / 2 + 1.3), 0, hs + 0.2, stein, 8);
    mb.kegel(1.8, 1.8, sx * (G / 2 + 1.3), H + 1.6, hs + 0.2, dach, 8);
  }
  // Bergfried
  const kz = -hs + 6;
  const kh = 7 + stufe;
  mb.box(8, kh, 7, 0, 0, kz, steinH);
  mb.box(8.3, 0.5, 7.3, 0, kh, kz, steinD);
  for (let i = 0; i < 4; i++) mb.box(0.8, 0.7, 7.3, -3.6 + i * 2.4, kh + 0.5, kz, steinH);
  mb.box(1.8, 2.6, 0.1, 0, 0, kz + 3.52, 0x3a2a1a);
  for (const fx of [-2.4, 2.4]) for (const fy of [2.6, kh - 2.5]) mb.box(0.5, 0.9, 0.1, fx, fy, kz + 3.52, 0x2a2420);
  if (stufe >= 3) {
    for (const sx of [-1, 1]) {
      mb.zyl(1.1, kh + 3, sx * 4, 0, kz + 3.4, steinH, 8);
      mb.kegel(1.4, 2.2, sx * 4, kh + 3, kz + 3.4, dach, 8);
    }
  }
  if (stufe >= 5) mb.pyr(5.5, 3, 0, kh + 0.5, kz, farben.dach ?? 0x3a2a5a);
  // Fahnenmast
  mb.zyl(0.1, 4.5, 2.8, kh + 0.5, kz - 2.5, F.holzDunkel, 5);
  // Fackeln
  for (const sx of [-1, 1]) {
    mb.box(0.12, 0.8, 0.12, sx * 3.6, 2.2, hs + 1.0, F.holzDunkel);
    mb.box(0.25, 0.3, 0.25, sx * 3.6, 3.0, hs + 1.0, F.feuer);
  }
  if (farben.schnee) {
    // Schnee auf Mauern, Türmen und Dächern
    const w = F.schnee;
    mb.box(2 * hs, 0.16, T + 0.25, 0, H, -hs, w);
    for (const sx of [-1, 1]) {
      mb.box(T + 0.25, 0.16, 2 * hs, sx * hs, H, 0, w);
      mb.box(seg, 0.16, T + 0.25, sx * (G / 2 + seg / 2), H, hs, w);
      for (const sz of [-1, 1]) mb.zyl(2.6, 0.14, sx * hs, turmH + 0.7, sz * hs, w, 8);
      mb.kegel(1.35, 1.36, sx * (G / 2 + 1.3), H + 2.12, hs + 0.2, w, 8);
      if (stufe >= 3) mb.kegel(1.0, 1.6, sx * 4, kh + 3.68, kz + 3.4, w, 8);
    }
    mb.box(8.1, 0.16, 7.1, 0, kh + 0.5, kz, w);
    if (stufe >= 5) mb.pyr(4.1, 2.25, 0, kh + 1.32, kz, w);
  }
  const mauern = mb.fertig();

  const tor = new ModellBauer();
  tor.box(G, H - 1.5, 0.9, 0, 0, hs, 0x5e3c20);
  for (let i = 0; i < 3; i++) tor.box(G + 0.05, 0.22, 0.95, 0, 0.8 + i * ((H - 2.6) / 2), hs, F.eisen);
  for (let i = 0; i < 5; i++) tor.box(0.1, H - 1.5, 0.95, -2 + i, 0, hs, 0x4a2e18);

  const tuch = new ModellBauer();
  tuch.box(1.8, 1.1, 0.06, 2.8 + 0.95, kh + 0.5 + 3.2, kz - 2.5, 0xffffff);

  return {
    mauern, tor: tor.fertig(), flagge: tuch.fertig(),
    mauerHoehe: H, turmHoehe: turmH + 0.7, dicke: T, torBreite: G, bergfriedZ: kz,
  };
}

// ---------------------------------------------------------------- Kleinkram

export function truheModell(offen) {
  const mb = new ModellBauer();
  mb.box(1.1, 0.55, 0.7, 0, 0, 0, F.holz);
  mb.box(1.14, 0.08, 0.74, 0, 0.1, 0, F.gold);
  if (offen) {
    mb.boxR(1.1, 0.25, 0.7, 0, 0.85, -0.45, F.holzHell, -1.3, 0, 0);
  } else {
    mb.box(1.12, 0.3, 0.72, 0, 0.55, 0, F.holzHell);
    mb.box(1.14, 0.08, 0.74, 0, 0.7, 0, F.gold);
    mb.box(0.18, 0.22, 0.05, 0, 0.45, 0.37, F.gold);
  }
  return mb.fertig();
}

export function lagerModell() {
  const mb = new ModellBauer();
  mb.pyr(2.6, 2.4, -2.6, 0, -1.2, 0x8a6a4a, 0.3);
  mb.pyr(2.2, 2.0, 2.4, 0, -1.8, 0x7a5a3e, -0.4);
  mb.box(0.6, 1.3, 0.05, -2.2, 0, 0.0, 0x3a2a1a, 0.3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    mb.fels(0.25, Math.sin(a) * 0.7, 0.1, Math.cos(a) * 0.7 + 1.2, F.steinDunkel);
  }
  mb.zylR(0.1, 1.1, 0, 0.15, 1.2, F.holzDunkel, 0, 0.5, Math.PI / 2);
  mb.zylR(0.1, 1.1, 0, 0.15, 1.2, F.holzDunkel, 0, -0.6, Math.PI / 2);
  mb.kegel(0.35, 0.8, 0, 0.1, 1.2, F.feuer, 5);
  mb.kegel(0.2, 0.55, 0, 0.15, 1.2, F.feuerGelb, 5);
  kiste(mb, 2.6, 0, 1.0, 0.7, 0.4);
  fass(mb, 3.3, 0, 0.2);
  mb.box(0.15, 2.4, 0.15, -3.6, 0, 1.4, F.holzDunkel);
  mb.box(0.8, 0.12, 0.12, -3.6, 2.1, 1.4, F.holzDunkel);
  mb.box(0.6, 0.6, 0.05, -3.4, 1.4, 1.4, 0x5a1a1a);
  return mb.fertig();
}

// Grosse Wahrzeichen der Gebiete. kreise: Hindernisse [x, z, Radius] um die Mitte, freiraum: ohne Pflanzen
const WAHRZEICHEN = {
  // Ring aus riesigen Eiszacken mit Öffnung nach vorn
  eisring(mb, kreise) {
    mb.zyl(6.2, 0.3, 0, -0.15, 0, F.eisHell, 12, 0.95);
    mb.zyl(1.6, 0.3, 0, 0.1, 0, F.schnee, 8, 0.9);
    const n = 9;
    for (let i = 1; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.sin(a) * 7, z = Math.cos(a) * 7;
      const h = 6.5 + 3.5 * Math.abs(Math.cos(a / 2 + Math.PI / 2)) + (i % 2) * 1.6;
      mb.mitBasis(x, 0, z, a, () => {
        mb.kegelR(1.25, h, 0, h / 2 - 0.4, -0.5, i % 2 ? F.eis : F.eisDunkel, -0.16, 0.4, 0, 5);
        mb.kegelR(0.7, h * 0.55, 1.0, h * 0.26 - 0.3, 0.1, F.eisHell, 0.1, 0, -0.28, 5);
        mb.kegelR(0.6, h * 0.42, -0.95, h * 0.2 - 0.3, 0.2, F.eisHell, 0.12, 0, 0.32, 5);
      });
      kreise.push([x, z, 1.5]);
    }
  },
  // Zerbrochene Säulen um einen Obelisken
  saeulenruine(mb, kreise) {
    mb.zyl(8.2, 0.5, 0, -0.35, 0, F.sandDunkel, 10, 0.97);
    mb.zyl(6.2, 0.35, 0, 0.1, 0, F.sand, 10, 0.97);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2, x = Math.sin(a) * 6.8, z = Math.cos(a) * 6.8;
      const h = [5.2, 2.1, 5.2, 5.2, 1.3, 3.6, 5.2, 2.8][i];
      mb.box(1.5, 0.45, 1.5, x, 0, z, F.sandDunkel, a);
      for (let k = 0; k * 1.3 < h; k++) {
        const t = Math.min(1.3, h - k * 1.3);
        mb.zyl(0.52, t - 0.05, x, 0.45 + k * 1.3, z, k % 2 ? F.sandHell : F.sand, 8);
      }
      if (h > 5) mb.box(1.5, 0.4, 1.5, x, 0.45 + h, z, F.sandHell, a);
      kreise.push([x, z, 0.95]);
    }
    // Querbalken über zwei ganzen Säulen
    const m = (3 / n) * Math.PI * 2;
    mb.box(6.4, 0.7, 1.1, Math.sin(m) * 6.3, 6.05, Math.cos(m) * 6.3, F.sand, m);
    // Umgestürzte Säule
    mb.zylR(0.5, 3.6, -3.6, 0.8, 1.2, F.sandHell, Math.PI / 2, 0.8, 0, 8);
    kreise.push([-3.6, 1.2, 1.1]);
    // Obelisk hinter der Mitte
    mb.box(2.4, 0.6, 2.4, 0, 0.4, -3.2, F.sandDunkel);
    mb.zyl(0.95, 7.2, 0, 1.0, -3.2, F.sandHell, 4, 0.62);
    mb.kegel(0.62, 0.95, 0, 8.2, -3.2, F.gold, 4);
    for (let i = 0; i < 3; i++) mb.box(0.36, 0.4, 0.1, 0, 2.4 + i * 1.5, -3.2 + 0.62 - i * 0.05, 0x2f8f8a);
    kreise.push([0, -3.2, 1.5]);
  },
};
export function wahrzeichenModell(art) {
  const mb = new ModellBauer(), kreise = [];
  WAHRZEICHEN[art](mb, kreise);
  return { geo: mb.fertig(), kreise, freiraum: 11 };
}

export function pfeilModell() {
  const mb = new ModellBauer();
  mb.boxR(0.04, 0.04, 0.9, 0, 0, 0, F.holzHell);
  mb.boxR(0.08, 0.08, 0.14, 0, 0, 0.48, F.stahl);
  mb.boxR(0.14, 0.02, 0.16, 0, 0, -0.4, F.weiss);
  return mb.fertig();
}

export function zielRingModell() {
  const g = new THREE.RingGeometry(0.9, 1.1, 24);
  g.rotateX(-Math.PI / 2);
  return g;
}
