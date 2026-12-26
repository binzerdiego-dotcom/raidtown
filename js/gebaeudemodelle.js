// Modelle der Dorfgebäude (jede Stufe sieht anders aus) und das Baugerüst.
import { F, ModellBauer } from './modellbau.js';

// ---------------------------------------------------------------- Gebäude

function stil(s) {
  return {
    wand: [0xb5855a, 0xcfae80, 0xe0d6c2, 0xe9e3d6, 0xf6f2ea][s - 1],
    balken: s <= 2 ? F.holzDunkel : 0x5a3a20,
    dach: [F.stroh, 0xa0522d, F.rot, F.blau, F.dunkelblau][s - 1],
    sockel: s >= 3 ? F.stein : F.holzDunkel,
    zier: s >= 5 ? F.gold : s >= 4 ? F.weiss : F.holzHell,
  };
}

// Haus mit Sockel, Wänden, Eckbalken, Satteldach, Tür und Fenstern. Vorderseite = +z
function huette(mb, x, z, w, d, h, s, ry = 0, opt = {}) {
  const st = stil(s);
  mb.mitBasis(x, opt.y || 0, z, ry, () => {
    mb.box(w + 0.25, 0.35, d + 0.25, 0, 0, 0, st.sockel);
    mb.box(w, h, d, 0, 0.35, 0, opt.wand ?? st.wand);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(0.22, h, 0.22, sx * w / 2, 0.35, sz * d / 2, st.balken);
    mb.box(w + 0.12, 0.18, d + 0.12, 0, 0.35 + h - 0.18, 0, st.balken);
    const dachH = opt.dachH ?? Math.min(w, d) * 0.55;
    mb.dach(w + 0.5, dachH, d + 0.7, 0, 0.35 + h, 0, opt.dach ?? st.dach);
    if (s >= 5) mb.box(w + 0.55, 0.12, 0.16, 0, 0.35 + h + dachH - 0.02, 0, F.gold);
    if (!opt.ohneTuer) {
      mb.box(0.85, 1.35, 0.08, opt.tuerX || 0, 0.35, d / 2 + 0.03, F.holzDunkel);
      mb.box(1.05, 0.12, 0.1, opt.tuerX || 0, 1.7, d / 2 + 0.04, st.zier);
    }
    const fy = 0.35 + Math.min(h * 0.5, 1.2);
    for (const fx of opt.fenster ?? [-w * 0.3, w * 0.3]) {
      mb.box(0.55, 0.55, 0.07, fx, fy, d / 2 + 0.03, F.fenster);
      mb.box(0.67, 0.08, 0.1, fx, fy - 0.06, d / 2 + 0.05, st.zier);
    }
  });
}

function flagge(mb, x, y, z, h, farbe, ry = 0) {
  mb.zyl(0.06, h, x, y, z, F.holzDunkel, 5);
  mb.mitBasis(x, y + h - 0.8, z, ry, () => mb.box(0.9, 0.6, 0.05, 0.47, 0, 0, farbe));
  mb.kugel(0.1, x, y + h + 0.05, z, F.gold);
}

function stammStapel(mb, x, z, reihen, ry = 0) {
  mb.mitBasis(x, 0, z, ry, () => {
    for (let r = 0; r < reihen; r++) {
      const n = reihen - r;
      for (let i = 0; i < n; i++) {
        mb.zylR(0.2, 1.8, 0, 0.2 + r * 0.36, (i - (n - 1) / 2) * 0.42, i % 2 ? F.holz : F.holzHell, 0, 0, Math.PI / 2);
      }
    }
  });
}

export function kiste(mb, x, y, z, g, ry = 0) {
  mb.mitBasis(x, y, z, ry, () => {
    mb.box(g, g, g, 0, 0, 0, F.holzHell);
    mb.box(g + 0.04, 0.08, g + 0.04, 0, g * 0.15, 0, F.holzDunkel);
    mb.box(g + 0.04, 0.08, g + 0.04, 0, g * 0.8, 0, F.holzDunkel);
  });
}

export function fass(mb, x, y, z) {
  mb.zyl(0.32, 0.8, x, y, z, F.holz, 8);
  mb.zyl(0.34, 0.07, x, y + 0.15, z, F.eisen, 8);
  mb.zyl(0.34, 0.07, x, y + 0.6, z, F.eisen, 8);
}

function zaun(mb, x1, z1, x2, z2, farbe = F.holzHell) {
  const l = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(2, Math.round(l / 0.9));
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    mb.box(0.12, 0.8, 0.12, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t, farbe);
  }
  mb.mitBasis((x1 + x2) / 2, 0, (z1 + z2) / 2, ry, () => {
    mb.box(l, 0.08, 0.06, 0, 0.55, 0, farbe);
    mb.box(l, 0.08, 0.06, 0, 0.3, 0, farbe);
  });
}

const BAUER = {
  rathaus(mb, s) {
    const st = stil(s);
    mb.box(8.4, 0.3, 8.4, 0, 0, 0, s >= 3 ? F.steinHell : 0xa08d6c);
    const hw = 4.8 + s * 0.2, hd = 4.2 + s * 0.15, hh = 2.8 + s * 0.25;
    mb.mitBasis(0, 0.3, -0.4, 0, () => {
      mb.box(hw + 0.3, 0.4, hd + 0.3, 0, 0, 0, st.sockel);
      mb.box(hw, hh, hd, 0, 0.4, 0, st.wand);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(0.3, hh, 0.3, sx * hw / 2, 0.4, sz * hd / 2, st.balken);
      let dachY = 0.4 + hh;
      if (s >= 3) {
        mb.box(hw + 0.2, 0.25, hd + 0.2, 0, dachY, 0, st.balken);
        mb.box(hw * 0.86, hh * 0.7, hd * 0.86, 0, dachY + 0.25, 0, st.wand);
        for (const fx of [-hw * 0.25, 0, hw * 0.25]) mb.box(0.5, 0.6, 0.07, fx, dachY + 0.7, hd * 0.43 + 0.03, F.fenster);
        dachY += 0.25 + hh * 0.7;
      }
      const dachH = 2 + 0.2 * s;
      mb.dach(hw + 0.7, dachH, hd + 0.9, 0, dachY, 0, st.dach);
      mb.box(1.3, 1.9, 0.1, 0, 0.4, hd / 2 + 0.04, F.holzDunkel);
      mb.box(1.5, 0.18, 0.14, 0, 2.3, hd / 2 + 0.05, st.zier);
      mb.box(2.2, 0.2, 1.0, 0, 0, hd / 2 + 0.5, st.sockel);
      for (const fx of [-hw * 0.32, hw * 0.32]) {
        mb.box(0.7, 0.8, 0.07, fx, 1.3, hd / 2 + 0.03, F.fenster);
        mb.box(0.85, 0.1, 0.12, fx, 1.22, hd / 2 + 0.05, st.zier);
      }
      if (s >= 2) {
        for (const sx of [-1, 1]) mb.zyl(0.14, 2.4, sx * 1.0, 0.4, hd / 2 + 0.9, st.zier, 6);
        mb.box(2.6, 0.2, 1.2, 0, 2.8, hd / 2 + 0.55, st.dach);
        const th = dachY + 1.5 + s * 0.5;
        mb.box(1.4, th, 1.4, -hw / 2 + 0.7, 0, -hd / 2 + 0.7, st.wand);
        mb.box(1.5, 0.2, 1.5, -hw / 2 + 0.7, th - 1.3, -hd / 2 + 0.7, st.balken);
        mb.box(0.7, 0.8, 1.45, -hw / 2 + 0.7, th - 1.1, -hd / 2 + 0.7, F.dunkel);
        mb.kugel(0.3, -hw / 2 + 0.7, th - 0.75, -hd / 2 + 0.7, F.gold);
        mb.pyr(1.9, 1.6 + s * 0.15, -hw / 2 + 0.7, th, -hd / 2 + 0.7, st.dach);
      }
      if (s >= 4) {
        for (const sx of [-1, 1]) {
          mb.box(1.4, hh * 0.8, hd * 0.8, sx * (hw / 2 + 0.7), 0.4, 0, st.wand);
          mb.dach(hd * 0.8 + 0.3, 0.9, 1.7, sx * (hw / 2 + 0.7), 0.4 + hh * 0.8, 0, st.dach, Math.PI / 2);
          mb.box(0.07, 0.6, 0.6, sx * (hw / 2 + 1.42), 1.3, 0, F.fenster);
          flagge(mb, sx * 3.7, 0.3, 3.7, 3.2 + s * 0.3, s >= 5 ? F.gold : F.blau);
        }
      }
      if (s >= 5) {
        mb.zyl(0.18, 1.2, 0, dachY + dachH - 0.2, 0, F.gold, 6);
        mb.kegel(0.45, 1.6, 0, dachY + dachH + 0.9, 0, F.gold, 6);
        mb.box(hw + 0.4, 0.14, 0.14, 0, 0.4 + hh - 0.1, hd / 2 + 0.16, F.gold);
      }
    });
    if (s >= 3) {
      mb.zyl(0.45, 0.5, 2.9, 0.3, 3.0, F.stein, 8);
      mb.zyl(0.35, 0.08, 2.9, 0.8, 3.0, 0x4fa3e0, 8);
    }
  },

  haus(mb, s) {
    const st = stil(s);
    const w = 3.4 + s * 0.18, d = 3.0 + s * 0.12;
    const h = s >= 3 ? 3.6 : 2.2;
    huette(mb, 0, -0.3, w, d, h, s);
    if (s >= 3) {
      mb.box(w + 0.15, 0.16, d + 0.15, 0, 0.35 + 1.8, -0.3, st.balken);
      for (const fx of [-w * 0.3, w * 0.3]) mb.box(0.5, 0.5, 0.07, fx, 2.6, -0.3 + d / 2 + 0.03, F.fenster);
    }
    if (s >= 2) {
      mb.box(0.5, h + 1.6, 0.5, w * 0.28, 0.35, -0.3 - d * 0.2, F.steinDunkel);
    }
    if (s >= 4) {
      zaun(mb, -2.6, 1.6, 2.6, 1.6, st.zier);
      for (const fx of [-1.6, 1.6]) {
        mb.box(0.8, 0.3, 0.4, fx, 0, 2.1, F.holz);
        for (let i = 0; i < 3; i++) mb.kugel(0.13, fx - 0.25 + i * 0.25, 0.4, 2.1, [F.beere, F.gold, 0xd060c0][i]);
      }
    }
    if (s >= 5) {
      mb.zyl(0.75, h + 2.2, -w / 2, 0, -0.3 - d / 2, st.wand, 8);
      mb.kegel(1.0, 1.6, -w / 2, h + 2.2, -0.3 - d / 2, st.dach, 8);
      mb.kugel(0.15, -w / 2, h + 3.9, -0.3 - d / 2, F.gold);
    }
  },

  holzfaeller(mb, s) {
    huette(mb, -0.9, -1.2, 2.8 + s * 0.1, 2.4, 2.0 + s * 0.15, s, 0, { fenster: [0.7] , tuerX: -0.5 });
    for (let i = 0; i < s; i++) {
      const px = [1.6, 1.6, -1.6, 0.2, -1.6][i], pz = [-1.0, 0.9, 1.4, 1.9, -0.2][i];
      stammStapel(mb, px, pz, 2 + (i % 2), i % 2 ? Math.PI / 2 : 0);
    }
    mb.zyl(0.35, 0.5, 0.2, 0, 0.6, F.holzHell, 8);
    mb.boxR(0.06, 0.7, 0.06, 0.2, 0.75, 0.6, F.holzDunkel, 0, 0, 0.4);
    mb.boxR(0.3, 0.2, 0.05, 0.05, 1.05, 0.6, s >= 5 ? F.gold : F.stahl, 0, 0, 0.4);
    if (s >= 3) {
      mb.box(2.0, 0.12, 0.6, -1.4, 0.75, 2.1, F.holz);
      for (const lx of [-2.2, -0.6]) mb.box(0.12, 0.75, 0.5, lx, 0, 2.1, F.holzDunkel);
      mb.boxR(0.04, 0.5, 0.8, -1.4, 1.0, 2.1, F.stahl, 0, 0, 0);
    }
    if (s >= 4) {
      mb.box(1.4, 0.4, 0.9, 1.4, 0.4, 2.3, F.holz);
      for (const wx of [0.8, 2.0]) mb.zylR(0.32, 0.12, wx, 0.32, 2.3, F.holzDunkel, 0, 0, Math.PI / 2, 8);
      mb.zylR(0.15, 1.3, 1.4, 0.95, 2.3, F.holzHell, 0, 0, Math.PI / 2);
    }
  },

  steinbruch(mb, s) {
    mb.fels(1.9, -0.8, 0.9, -1.3, F.fels, 0.75, 0.5);
    mb.fels(1.3, 1.0, 0.7, -1.8, F.steinDunkel, 0.8, 1.3);
    mb.fels(0.8, -2.0, 0.4, 0.2, F.stein, 0.7);
    for (let i = 0; i < s * 2; i++) {
      const px = 0.6 + (i % 3) * 0.7, pz = 0.6 + Math.floor(i / 3) * 0.7;
      const lage = i >= 6 ? 0.55 : 0;
      mb.box(0.6, 0.55, 0.6, px, lage, pz - (i >= 6 ? 1.4 : 0), s >= 5 && i % 3 === 0 ? 0xe8d9a0 : F.steinHell);
    }
    if (s >= 2) {
      mb.box(0.2, 3.4 + s * 0.2, 0.2, -2.2, 0, 1.8, F.holzDunkel);
      mb.boxR(2.4, 0.16, 0.16, -1.1, 3.3 + s * 0.2, 1.8, F.holzDunkel, 0, 0, -0.15);
      mb.box(0.04, 1.4, 0.04, -0.1, 2.0 + s * 0.2, 1.8, F.dunkel);
      mb.box(0.5, 0.45, 0.5, -0.1, 1.55 + s * 0.2, 1.8, F.steinHell);
    }
    if (s >= 3) {
      mb.box(1.2, 0.3, 0.8, -1.0, 0, 2.2, F.holz);
      for (let i = 0; i < 4; i++) mb.fels(0.18, -1.3 + i * 0.2, 0.45, 2.2, F.stein, 0.8);
    }
    if (s >= 4) huette(mb, 2.0, 2.0, 1.5, 1.4, 1.5, s, -Math.PI / 2, { fenster: [] });
    if (s >= 5) flagge(mb, -2.6, 0, -2.4, 3.5, F.gold);
  },

  bauernhof(mb, s) {
    const st = stil(s);
    huette(mb, -2.2, -2.3, 3.6, 3.0, 2.4, s, 0, { dach: s <= 2 ? 0xa0522d : st.dach, wand: s <= 2 ? 0xb24a3a : 0xc0584a, fenster: [-1.1] });
    const reihen = Math.min(7, 2 + s);
    for (let i = 0; i < reihen; i++) {
      const x = -3.3 + i * 0.95;
      mb.box(0.75, 0.2, 3.4, x, 0, 2.2, F.feld);
      const reif = (i + s) % 3 !== 0;
      mb.box(0.45, 0.35 + s * 0.05, 3.2, x, 0.2, 2.2, reif ? F.weizen : F.gruenHell);
    }
    if (s >= 3) {
      zaun(mb, -3.9, 0.3, 3.9, 0.3, st.zier);
      zaun(mb, -3.9, 0.3, -3.9, 4.1, st.zier);
      zaun(mb, 3.9, 0.3, 3.9, 4.1, st.zier);
    }
    if (s >= 4) {
      mb.zyl(0.9, 4.2, 2.4, 0, -2.4, st.wand, 8, 0.75);
      mb.kegel(0.95, 1.2, 2.4, 4.2, -2.4, st.dach, 8);
      mb.mitBasis(2.4, 3.6, -1.6, 0, () => {
        for (let i = 0; i < 4; i++) mb.boxR(0.35, 2.6, 0.06, 0, 0, 0, s >= 5 ? F.weiss : F.stoff, 0, 0, i * Math.PI / 2 + 0.4);
        mb.boxR(0.12, 0.12, 0.3, 0, 0, -0.1, F.holzDunkel);
      });
    } else {
      fass(mb, 2.6, 0, -2.6);
      kiste(mb, 1.6, 0, -2.8, 0.7);
    }
    if (s >= 5) {
      mb.zyl(0.8, 3.4, 0.6, 0, -3.0, F.steinHell, 8);
      mb.kegel(0.85, 0.9, 0.6, 3.4, -3.0, F.gold, 8);
    }
  },

  goldmine(mb, s) {
    mb.kegel(2.7, 2.6 + s * 0.3, 0, 0, -0.9, F.fels, 7);
    mb.fels(1.2, 1.8, 0.5, -1.5, F.steinDunkel, 0.7);
    mb.box(1.4, 1.6, 1.0, 0, 0, 1.0, F.dunkel);
    const rahmen = s >= 4 ? F.steinHell : F.holz;
    mb.box(0.22, 1.8, 0.25, -0.8, 0, 1.45, rahmen);
    mb.box(0.22, 1.8, 0.25, 0.8, 0, 1.45, rahmen);
    mb.box(1.9, 0.25, 0.3, 0, 1.8, 1.45, rahmen);
    for (const rx of [-0.35, 0.35]) mb.box(0.08, 0.06, 2.0, rx, 0, 2.3, F.eisen);
    for (let i = 0; i < 4; i++) mb.box(1.0, 0.05, 0.15, 0, 0, 1.6 + i * 0.4, F.holzDunkel);
    mb.box(0.9, 0.5, 0.7, 0, 0.18, 2.5, F.eisen);
    for (let i = 0; i < Math.min(5, s + 1); i++) mb.okta(0.17, -0.25 + (i % 3) * 0.25, 0.75, 2.4 + Math.floor(i / 3) * 0.25, F.gold, i);
    if (s >= 2) {
      mb.box(0.06, 0.9, 0.06, 1.0, 1.0, 1.6, F.holzDunkel);
      mb.box(0.25, 0.3, 0.25, 1.0, 1.9, 1.6, F.feuerGelb);
    }
    if (s >= 3) {
      for (let i = 0; i < s - 1; i++) mb.okta(0.25, -1.8 + i * 0.4, 0.3, 0.6 + (i % 2) * 0.5, F.gold, i * 0.7);
      kiste(mb, -1.8, 0, 2.2, 0.6);
    }
    if (s >= 5) {
      mb.box(1.4, 0.5, 0.1, 0, 2.15, 1.62, F.gold);
      flagge(mb, 2.2, 0, 1.6, 3.2, F.gold);
    }
  },

  lager(mb, s) {
    const st = stil(s);
    huette(mb, 0, -0.8, 4.4, 3.0, 2.4 + s * 0.15, s, 0, { fenster: [-1.5, 1.5], ohneTuer: true });
    mb.box(1.6, 1.8, 0.1, 0, 0.35, -0.8 + 1.53, F.holzDunkel);
    mb.boxR(1.6, 0.1, 0.05, 0, 1.2, -0.8 + 1.6, st.zier, 0, 0, 0.8);
    const n = s * 2;
    for (let i = 0; i < n; i++) {
      const seite = i % 2 ? 1 : -1;
      const k = Math.floor(i / 2);
      kiste(mb, seite * (1.4 + (k % 2) * 0.8), k >= 2 ? 0.7 : 0, 1.6 + (k >= 2 ? -0.0 : 0) + (k % 2) * 0.1, 0.7, k * 0.3);
    }
    if (s >= 2) { fass(mb, 2.5, 0, -2.5); fass(mb, -2.5, 0, -2.5); }
    if (s >= 4) { fass(mb, 2.5, 0, 0.2); kiste(mb, -2.5, 0, 0.0, 0.6); }
    if (s >= 5) mb.box(0.6, 0.6, 0.6, 0, 0, 2.5, F.gold);
  },

  kaserne(mb, s) {
    const st = stil(s);
    huette(mb, 0, -2.4, 6.4, 3.0, 2.5 + s * 0.15, s, 0, { fenster: [-2.2, -1.1, 1.1, 2.2], wand: s >= 3 ? F.steinHell : st.wand });
    mb.box(8.2, 0.08, 4.6, 0, 0, 1.8, 0xb89b6a);
    for (let i = 0; i < s; i++) {
      const x = -3.0 + i * 1.5;
      mb.box(0.15, 1.6, 0.15, x, 0, 2.6, F.holzDunkel);
      mb.box(0.9, 0.12, 0.12, x, 1.25, 2.6, F.holzDunkel);
      mb.kugel(0.32, x, 1.0, 2.6, F.stroh, 1.4);
      mb.kugel(0.2, x, 1.65, 2.6, F.stroh);
    }
    if (s >= 2) {
      mb.box(1.8, 0.1, 0.3, 3.0, 0.8, 0.6, F.holzDunkel);
      for (let i = 0; i < 4; i++) mb.boxR(0.05, 1.3, 0.05, 2.3 + i * 0.45, 0.85, 0.55, F.stahl, 0.2, 0, 0);
      flagge(mb, -3.9, 0, -0.4, 3.5, F.spieler);
      flagge(mb, 3.9, 0, -0.4, 3.5, F.spieler);
    }
    if (s >= 4) {
      mb.zyl(1.0, 5.2, -3.6, 0, -3.4, F.stein, 8);
      mb.zyl(1.15, 0.4, -3.6, 5.2, -3.4, F.steinDunkel, 8);
      mb.kegel(1.2, 1.5, -3.6, 5.6, -3.4, st.dach, 8);
    }
    if (s >= 5) {
      mb.box(2.5, 0.5, 0.1, 0, 3.0, -0.88, F.gold);
      mb.kugel(0.3, -3.6, 7.2, -3.4, F.gold);
    }
  },

  mauer(mb, s) {
    if (s <= 2) {
      const dicke = s === 1 ? 1 : 2;
      for (let r = 0; r < dicke; r++) {
        for (let i = 0; i < 6; i++) {
          const x = -1.25 + i * 0.5, z = (r - (dicke - 1) / 2) * 0.5;
          mb.zyl(0.24, 2.0 + (i % 2) * 0.2 + s * 0.2, x, 0, z, i % 2 ? F.holz : F.holzHell, 6);
          mb.kegel(0.24, 0.4, x, 2.0 + (i % 2) * 0.2 + s * 0.2, z, F.holzHell, 6);
        }
      }
      if (s === 2) mb.box(3.0, 0.12, 0.6, 0, 1.4, 0.65, F.holzDunkel);
    } else {
      const h = s === 5 ? 3.2 : 2.6;
      mb.box(3.0, h, 1.1, 0, 0, 0, s >= 5 ? F.steinHell : F.stein);
      mb.box(3.04, 0.2, 1.14, 0, 0.6, 0, F.steinDunkel);
      if (s >= 4) for (let i = 0; i < 3; i++) mb.box(0.6, 0.5, 1.1, -1.0 + i * 1.0, h, 0, s >= 5 ? F.steinHell : F.stein);
      if (s >= 5) {
        mb.box(0.6, 1.0, 0.04, 0, h - 1.4, 0.58, F.blau);
        mb.box(0.6, 0.12, 0.06, 0, h - 0.42, 0.59, F.gold);
      }
    }
  },

  wachturm(mb, s) {
    const st = stil(s);
    if (s <= 2) {
      const h = 4.2 + s * 0.4;
      for (const sx of [-0.9, 0.9]) for (const sz of [-0.9, 0.9]) mb.box(0.22, h, 0.22, sx, 0, sz, F.holz);
      mb.boxR(0.1, 2.6, 0.1, 0, h * 0.45, 0.9, F.holzDunkel, 0, 0, 0.6);
      mb.boxR(0.1, 2.6, 0.1, 0, h * 0.45, -0.9, F.holzDunkel, 0, 0, -0.6);
      mb.box(2.5, 0.22, 2.5, 0, h, 0, F.holzHell);
      for (const sx of [-1.2, 1.2]) mb.box(0.1, 0.8, 2.5, sx, h + 0.22, 0, F.holzDunkel);
      mb.box(2.5, 0.8, 0.1, 0, h + 0.22, -1.2, F.holzDunkel);
      if (s === 2) {
        for (const sx of [-1.1, 1.1]) for (const sz of [-1.1, 1.1]) mb.box(0.12, 1.6, 0.12, sx, h + 0.22, sz, F.holz);
        mb.pyr(3.0, 1.3, 0, h + 1.8, 0, st.dach);
      }
    } else {
      const h = [0, 0, 0, 6, 7.5, 9][s];
      mb.zyl(1.15, h, 0, 0, 0, s >= 5 ? F.steinHell : F.stein, 8, 0.9);
      mb.zyl(1.4, 0.5, 0, h, 0, F.steinDunkel, 8);
      mb.box(0.5, 0.8, 0.1, 0, 0, 1.06, F.holzDunkel);
      for (let i = 0; i < 3; i++) mb.box(0.3, 0.45, 0.1, 0, 1.8 + i * 1.6, 1.0, F.dunkel);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        mb.box(0.4, 0.5, 0.4, Math.sin(a) * 1.25, h + 0.5, Math.cos(a) * 1.25, F.stein, a);
      }
      for (const a of [0.4, 2.3, 4.2]) mb.box(0.12, 1.4, 0.12, Math.sin(a) * 1.0, h + 0.5, Math.cos(a) * 1.0, F.holzDunkel);
      mb.kegel(1.7, 1.8, 0, h + 1.9, 0, s >= 5 ? F.gold : st.dach, 8);
      if (s >= 4) flagge(mb, 0, h + 3.6, 0, 1.6, s >= 5 ? F.gold : F.spieler);
    }
  },
};

const gebaeudeCache = new Map();
export function gebaeudeModell(typ, stufe) {
  const key = `${typ}_${stufe}`;
  let g = gebaeudeCache.get(key);
  if (!g) {
    const mb = new ModellBauer();
    BAUER[typ](mb, stufe);
    g = mb.fertig();
    gebaeudeCache.set(key, g);
  }
  return g;
}

const geruestCache = new Map();
export function geruestModell(wZellen, dZellen) {
  const key = `${wZellen}x${dZellen}`;
  let g = geruestCache.get(key);
  if (!g) {
    const mb = new ModellBauer();
    const w = wZellen * 3 - 0.6, d = dZellen * 3 - 0.6, h = 3.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(0.14, h, 0.14, sx * w / 2, 0, sz * d / 2, F.holzHell);
    for (const y of [1.2, 2.6]) {
      mb.box(w, 0.1, 0.1, 0, y, d / 2, F.holzHell);
      mb.box(w, 0.1, 0.1, 0, y, -d / 2, F.holzHell);
      mb.box(0.1, 0.1, d, w / 2, y, 0, F.holzHell);
      mb.box(0.1, 0.1, d, -w / 2, y, 0, F.holzHell);
    }
    mb.boxR(0.08, Math.hypot(w, 2.6), 0.08, 0, 1.4, d / 2 + 0.05, F.holz, 0, 0, Math.atan2(w, 2.6));
    kiste(mb, w / 2 - 0.4, 0, d / 2 + 0.6, 0.5);
    stammStapel(mb, -w / 2 + 0.6, d / 2 + 0.7, 2);
    g = mb.fertig();
    geruestCache.set(key, g);
  }
  return g;
}
