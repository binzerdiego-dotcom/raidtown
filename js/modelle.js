// Alle Modelle aus einfachen Formen. Jedes Modell wird zu einer einzigen Geometrie mit Farben
// zusammengefügt, damit es nur einen Draw Call braucht.
import * as THREE from 'three';

export const MAT = {
  vertex: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  geistGruen: new THREE.MeshBasicMaterial({ color: 0x3cff6a, transparent: true, opacity: 0.45, depthWrite: false }),
  geistRot: new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.45, depthWrite: false }),
};

export const F = {
  holz: 0x9b6a3c, holzDunkel: 0x6b4526, holzHell: 0xc89a62, stroh: 0xe2c15a,
  stein: 0xa2a6aa, steinHell: 0xcfd2d4, steinDunkel: 0x6e7378, fels: 0x8c8f92,
  rot: 0xc8473a, blau: 0x3a6fc0, dunkelblau: 0x2a3f8a, gold: 0xf2c230, weiss: 0xf3efe6,
  gruen: 0x4fa83d, gruenDunkel: 0x2f7d32, gruenHell: 0x7cc95a, tanne: 0x2e6b3a, tanneHell: 0x3b8247,
  erde: 0x8a6a45, dunkel: 0x2a2420, haut: 0xf0c39a, stahl: 0xc7ccd2, eisen: 0x55595e,
  weizen: 0xe8c95a, feld: 0x7a5a32, beere: 0xd02a4a, feuer: 0xff8a2a, feuerGelb: 0xffd24a,
  stoff: 0xe8e0cc, fenster: 0x3d5f80, spieler: 0x2f6fd6, spielerDunkel: 0x1f4a99,
  feind: 0xc0392b, feindDunkel: 0x7d241b, bandit: 0x6d5a3a, banditDunkel: 0x4a3c26,
};

// Gebäude, Burgen und Lager: Fenster leuchten nachts, Feuer glüht immer. Erkannt werden sie an ihrer Farbe,
// so bleibt jedes Modell bei einem einzigen Draw Call.
export const nachtUniform = { value: 0 };
MAT.leucht = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
MAT.leucht.onBeforeCompile = (sh) => {
  sh.uniforms.uNacht = nachtUniform;
  sh.uniforms.uFenster = { value: new THREE.Color(F.fenster) };
  sh.uniforms.uFeuer = { value: new THREE.Color(F.feuer) };
  sh.uniforms.uFeuerGelb = { value: new THREE.Color(F.feuerGelb) };
  sh.fragmentShader = 'uniform float uNacht;\nuniform vec3 uFenster;\nuniform vec3 uFeuer;\nuniform vec3 uFeuerGelb;\n' + sh.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
    float istFenster = 1.0 - step(0.02, distance(vColor.rgb, uFenster));
    float istFeuer = 1.0 - step(0.02, min(distance(vColor.rgb, uFeuer), distance(vColor.rgb, uFeuerGelb)));
    totalEmissiveRadiance += istFenster * uNacht * vec3(1.0, 0.55, 0.16) + istFeuer * vColor.rgb * (0.35 + 0.55 * uNacht);`
  );
};

const geoCache = new Map();
function prim(key, fn) {
  let g = geoCache.get(key);
  if (!g) {
    g = fn();
    if (g.index) g = g.toNonIndexed();
    geoCache.set(key, g);
  }
  return g;
}

function dachGeo() {
  const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], C = [0.5, 0, 0.5], D = [-0.5, 0, 0.5];
  const E = [-0.5, 1, 0], Fp = [0.5, 1, 0];
  const tris = [A, D, E, B, Fp, C, A, E, Fp, A, Fp, B, D, C, Fp, D, Fp, E, A, B, C, A, C, D];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();
const ACHSE_Y = new THREE.Vector3(0, 1, 0);

export class ModellBauer {
  constructor() {
    this.p = [];
    this.c = [];
    this.basis = null;
  }

  teil(geo, farbe, x, y, z, rx, ry, rz, sx, sy, sz) {
    _e.set(rx, ry, rz, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    if (this.basis) _m.premultiply(this.basis);
    _c.set(farbe);
    const a = geo.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      _v.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(_m);
      this.p.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b);
    }
    return this;
  }

  mitBasis(x, y, z, ry, fn, s = 1) {
    const alt = this.basis;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(ACHSE_Y, ry),
      new THREE.Vector3(s, s, s)
    );
    this.basis = alt ? alt.clone().multiply(m) : m;
    fn();
    this.basis = alt;
    return this;
  }

  // Quader, y = Unterkante
  box(w, h, d, x, y, z, f, ry = 0) {
    return this.teil(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), f, x, y + h / 2, z, 0, ry, 0, w, h, d);
  }
  // Quader um seine Mitte gedreht
  boxR(w, h, d, x, y, z, f, rx = 0, ry = 0, rz = 0) {
    return this.teil(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), f, x, y, z, rx, ry, rz, w, h, d);
  }
  // Zylinder, y = Unterkante, oben = Verhältnis oberer Radius
  zyl(r, h, x, y, z, f, seg = 8, oben = 1) {
    const g = prim(`z${seg}_${oben}`, () => new THREE.CylinderGeometry(oben, 1, 1, seg));
    return this.teil(g, f, x, y + h / 2, z, 0, 0, 0, r, h, r);
  }
  // Zylinder um seine Mitte gedreht (für liegende Stämme)
  zylR(r, l, x, y, z, f, rx = 0, ry = 0, rz = 0, seg = 7) {
    const g = prim(`z${seg}_1`, () => new THREE.CylinderGeometry(1, 1, 1, seg));
    return this.teil(g, f, x, y, z, rx, ry, rz, r, l, r);
  }
  kegel(r, h, x, y, z, f, seg = 8, ry = 0) {
    const g = prim(`k${seg}`, () => new THREE.ConeGeometry(1, 1, seg));
    return this.teil(g, f, x, y + h / 2, z, 0, ry, 0, r, h, r);
  }
  kegelR(r, h, x, y, z, f, rx = 0, ry = 0, rz = 0, seg = 5) {
    const g = prim(`k${seg}`, () => new THREE.ConeGeometry(1, 1, seg));
    return this.teil(g, f, x, y, z, rx, ry, rz, r, h, r);
  }
  kugel(r, x, y, z, f, sy = 1, detail = 0) {
    const g = prim(`i${detail}`, () => new THREE.IcosahedronGeometry(1, detail));
    return this.teil(g, f, x, y, z, 0, 0, 0, r, r * sy, r);
  }
  fels(r, x, y, z, f, sy = 1, ry = 0) {
    const g = prim('dode', () => new THREE.DodecahedronGeometry(1, 0));
    return this.teil(g, f, x, y, z, 0.3, ry, 0.2, r, r * sy, r);
  }
  okta(r, x, y, z, f, ry = 0) {
    const g = prim('okta', () => new THREE.OctahedronGeometry(1, 0));
    return this.teil(g, f, x, y, z, 0, ry, 0, r, r * 1.2, r);
  }
  // Satteldach: First entlang x, y = Unterkante
  dach(l, h, b, x, y, z, f, ry = 0) {
    return this.teil(prim('dach', dachGeo), f, x, y, z, 0, ry, 0, l, h, b);
  }
  // Pyramidendach mit quadratischer Grundfläche s
  pyr(s, h, x, y, z, f, ry = 0) {
    const g = prim('pyr', () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0));
    return this.teil(g, f, x, y, z, 0, ry, 0, s, h, s);
  }

  fertig() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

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

function kiste(mb, x, y, z, g, ry = 0) {
  mb.mitBasis(x, y, z, ry, () => {
    mb.box(g, g, g, 0, 0, 0, F.holzHell);
    mb.box(g + 0.04, 0.08, g + 0.04, 0, g * 0.15, 0, F.holzDunkel);
    mb.box(g + 0.04, 0.08, g + 0.04, 0, g * 0.8, 0, F.holzDunkel);
  });
}

function fass(mb, x, y, z) {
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

  // Durchgang entlang z, die Mauer schliesst links und rechts (x) an
  tor(mb, s) {
    if (s <= 2) {
      const h = 3.0 + s * 0.3;
      for (const sx of [-1, 1]) {
        mb.box(0.36, h, 0.36, sx * 1.3, 0, 0, F.holzDunkel);
        mb.kegel(0.26, 0.4, sx * 1.3, h, 0, F.holzHell, 6);
        mb.boxR(0.1, 2.0, 1.05, sx * 1.05, 1.05, 0.62, F.holz, 0, sx * 0.25, 0);
      }
      mb.box(3.0, 0.3, 0.4, 0, h - 0.6, 0, F.holz);
      if (s === 2) {
        mb.dach(3.2, 0.7, 1.4, 0, h - 0.1, 0, 0xa0522d);
        mb.box(0.7, 0.7, 0.06, 0, h - 1.2, 0.24, F.spieler);
      }
    } else {
      const h = s === 5 ? 4.4 : 3.6;
      const stein = s >= 5 ? F.steinHell : F.stein;
      for (const sx of [-1, 1]) {
        mb.box(0.55, h, 1.4, sx * 1.22, 0, 0, stein);
        mb.box(0.65, 0.25, 1.5, sx * 1.22, 0, 0, F.steinDunkel);
        mb.boxR(0.12, 2.2, 0.95, sx * 0.9, 1.15, 0.95, F.holzDunkel, 0, sx * 0.25, 0);
      }
      mb.box(3.0, 0.8, 1.4, 0, h - 0.8, 0, stein);
      mb.box(3.04, 0.16, 1.44, 0, h - 0.86, 0, F.steinDunkel);
      if (s >= 4) {
        for (let i = 0; i < 3; i++) mb.box(0.6, 0.5, 1.4, -1.1 + i * 1.1, h, 0, stein);
        for (const sz of [-1, 1]) mb.box(0.7, 0.9, 0.05, 0, h - 1.2, sz * 0.74, F.spieler);
      }
      if (s >= 5) {
        for (const sx of [-1, 1]) flagge(mb, sx * 1.3, h, 0, 2, F.gold);
        for (const sz of [-1, 1]) mb.box(0.7, 0.12, 0.06, 0, h - 0.3, sz * 0.75, F.gold);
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

// ---------------------------------------------------------------- Figuren

// Liefert Geometrien für Körper, ein Bein und den rechten Arm (mit Waffe).
// Beine und Arm haben ihren Drehpunkt oben (Hüfte bzw. Schulter).
const figurCache = new Map();
export function figurModell(typ, team) {
  const key = `${typ}_${team}`;
  let erg = figurCache.get(key);
  if (erg) return erg;

  const farben = {
    spieler: [F.spieler, F.spielerDunkel],
    feind: [F.feind, F.feindDunkel],
    bandit: [F.bandit, F.banditDunkel],
    held: [0x2e9a5a, 0x1e6a3e],
    dorf0: [0xb8763a, 0x7a4a20],
    dorf1: [0x7a6ab0, 0x4e4080],
    dorf2: [0x4f8f8a, 0x2f5f5c],
  }[team];
  const [haupt, dunkel] = farben;

  if (typ === 'ramme') {
    const mb = new ModellBauer();
    mb.box(1.6, 0.3, 3.2, 0, 0.45, 0, F.holzDunkel);
    for (const sx of [-0.85, 0.85]) for (const sz of [-1.0, 1.0]) mb.zylR(0.45, 0.25, sx, 0.45, sz, F.holz, 0, 0, Math.PI / 2, 8);
    for (const sx of [-0.7, 0.7]) for (const sz of [-1.3, 1.3]) mb.box(0.14, 1.5, 0.14, sx, 0.75, sz, F.holz);
    mb.dach(3.2, 0.9, 1.9, 0, 2.2, 0, haupt, Math.PI / 2);
    mb.zylR(0.24, 3.8, 0, 1.25, 0.4, F.holzHell, Math.PI / 2, 0, 0);
    mb.box(0.62, 0.62, 0.5, 0, 0.94, 2.3, F.eisen);
    mb.box(0.03, 0.8, 0.03, 0, 1.4, -0.2, F.dunkel);
    erg = { koerper: mb.fertig(), bein: null, arm: null, hoehe: 3.1 };
    figurCache.set(key, erg);
    return erg;
  }

  const koerper = new ModellBauer();
  koerper.box(0.64, 0.72, 0.38, 0, 0.85, 0, haupt);
  koerper.box(0.66, 0.12, 0.4, 0, 0.88, 0, F.holzDunkel);
  koerper.box(0.42, 0.42, 0.42, 0, 1.57, 0, F.haut);
  koerper.box(0.07, 0.07, 0.02, -0.1, 1.73, 0.21, F.dunkel);
  koerper.box(0.07, 0.07, 0.02, 0.1, 1.73, 0.21, F.dunkel);
  koerper.box(0.2, 0.64, 0.22, -0.42, 0.93, 0, haupt);
  koerper.box(0.18, 0.16, 0.18, -0.42, 0.78, 0, F.haut);

  const arm = new ModellBauer();
  arm.box(0.2, 0.64, 0.22, 0, -0.64, 0, haupt);
  arm.box(0.18, 0.16, 0.18, 0, -0.78, 0, F.haut);

  if (typ === 'schwert' || typ === 'bandit' || typ === 'hauptmann' || typ === 'held') {
    arm.boxR(0.07, 0.07, 1.0, 0, -0.72, 0.52, typ === 'held' ? 0xe0e6ee : F.stahl);
    arm.boxR(0.36, 0.09, 0.09, 0, -0.72, 0.05, typ === 'held' ? F.gold : F.holzDunkel);
  }
  if (typ === 'schwert') {
    koerper.box(0.48, 0.2, 0.48, 0, 1.92, 0, F.stahl);
    koerper.box(0.08, 0.18, 0.06, 0, 1.68, 0.23, F.stahl);
    koerper.mitBasis(-0.58, 0.95, 0.1, 0, () => koerper.zylR(0.32, 0.08, 0, 0, 0, dunkel, 0, 0, Math.PI / 2, 8));
  }
  if (typ === 'bogen' || typ === 'turm' || typ === 'banditBogen') {
    koerper.kegel(0.32, 0.45, 0, 1.75, 0, dunkel, 6);
    koerper.zyl(0.12, 0.7, 0.12, 1.0, -0.27, F.holz, 6);
    for (let i = 0; i < 3; i++) koerper.box(0.04, 0.2, 0.04, 0.06 + i * 0.06, 1.7, -0.27, F.weiss);
    arm.boxR(0.06, 1.2, 0.06, 0, -0.75, 0.2, F.holzDunkel, 0.0, 0, 0);
    arm.boxR(0.02, 1.15, 0.02, 0, -0.75, 0.05, F.weiss);
  }
  if (typ === 'schild') {
    koerper.box(0.5, 0.26, 0.5, 0, 1.9, 0, F.stahl);
    koerper.kegel(0.12, 0.2, 0, 2.15, 0, haupt, 5);
    koerper.box(0.12, 1.1, 0.8, -0.6, 0.45, 0.15, haupt);
    koerper.box(0.14, 0.14, 0.84, -0.6, 0.95, 0.15, F.stahl);
    koerper.box(0.14, 0.9, 0.14, -0.6, 0.55, 0.15, F.stahl);
    arm.boxR(0.06, 0.06, 0.6, 0, -0.72, 0.3, F.stahl);
    arm.boxR(0.2, 0.16, 0.16, 0, -0.72, 0.6, F.eisen);
  }
  if (typ === 'boss') {
    koerper.box(0.5, 0.12, 0.5, 0, 1.78, 0, F.gold);
    for (const [cx, cz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2], [0, 0.22]]) koerper.box(0.1, 0.22, 0.1, cx, 1.88, cz, F.gold);
    koerper.box(0.8, 1.2, 0.08, 0, 0.6, -0.26, dunkel);
    koerper.box(0.76, 0.2, 0.44, 0, 1.4, 0, F.eisen);
    arm.boxR(0.08, 0.08, 1.2, 0, -0.72, 0.62, F.holzDunkel);
    arm.boxR(0.12, 0.6, 0.4, 0, -0.72, 1.15, F.stahl);
  }
  if (typ === 'bewohner') {
    koerper.zyl(0.36, 0.06, 0, 1.76, 0, F.stroh, 8);
    koerper.kegel(0.24, 0.24, 0, 1.8, 0, F.stroh, 8);
    koerper.box(0.5, 0.5, 0.05, 0, 0.88, 0.2, F.stoff);
    arm.boxR(0.06, 0.06, 0.7, 0, -0.72, 0.3, F.holzHell);
    arm.boxR(0.12, 0.3, 0.14, 0, -0.72, 0.62, F.eisen);
  }
  if (typ === 'hauptmann') {
    koerper.kegel(0.42, 0.3, 0, 1.76, 0, 0x5a1a1a, 6);
    koerper.box(0.7, 1.1, 0.07, 0, 0.65, -0.24, 0x8a1f1f);
    koerper.box(0.74, 0.16, 0.44, 0, 1.42, 0, F.gold);
  }
  if (typ === 'bandit' || typ === 'banditBogen') {
    koerper.box(0.46, 0.12, 0.46, 0, 1.68, 0, 0x8a2a2a);
    koerper.box(0.44, 0.14, 0.1, 0, 1.47, 0.18, 0x3a3a3a);
  }
  if (typ === 'held') {
    koerper.box(0.46, 0.14, 0.46, 0, 1.78, 0, 0x6b3e1e);
    koerper.box(0.46, 0.3, 0.1, 0, 1.55, -0.2, 0x6b3e1e);
    koerper.box(0.66, 1.0, 0.06, 0, 0.75, -0.24, 0xb83232);
    koerper.mitBasis(-0.58, 0.95, 0.1, 0, () => koerper.zylR(0.3, 0.08, 0, 0, 0, 0x8a5a2a, 0, 0, Math.PI / 2, 8));
  }

  const bein = new ModellBauer();
  bein.box(0.24, 0.85, 0.28, 0, -0.85, 0, team === 'held' ? 0x5a4632 : 0x4a4038);
  bein.box(0.26, 0.2, 0.34, 0, -0.85, 0.03, F.holzDunkel);

  erg = { koerper: koerper.fertig(), bein: bein.fertig(), arm: arm.fertig(), hoehe: 2.0 };
  figurCache.set(key, erg);
  return erg;
}

// Baut eine animierbare Figur als Gruppe
export function erstelleFigur(typ, team) {
  const m = figurModell(typ, team);
  const gruppe = new THREE.Group();
  const koerper = new THREE.Mesh(m.koerper, MAT.vertex);
  koerper.castShadow = true;
  gruppe.add(koerper);
  const teile = { gruppe, koerper, beinL: null, beinR: null, arm: null, hoehe: m.hoehe };
  if (m.bein) {
    teile.beinL = new THREE.Mesh(m.bein, MAT.vertex);
    teile.beinL.position.set(-0.15, 0.85, 0);
    teile.beinR = new THREE.Mesh(m.bein, MAT.vertex);
    teile.beinR.position.set(0.15, 0.85, 0);
    teile.arm = new THREE.Mesh(m.arm, MAT.vertex);
    teile.arm.position.set(0.42, 1.5, 0);
    teile.arm.castShadow = true;
    gruppe.add(teile.beinL, teile.beinR, teile.arm);
  }
  return teile;
}

// ---------------------------------------------------------------- Burg

// Lokale Koordinaten, Tor auf der +z-Seite
export function burgModell(stufe, hs) {
  const H = 5 + stufe * 0.5;
  const T = 1.6;
  const G = 5;
  const turmH = H + 2.5;
  const stein = [0x9e9890, 0x948e86, 0x8a847c, 0x7f7a73, 0x716c66][stufe - 1];
  const steinD = 0x5f5a55;
  const dach = [0xb04a3a, 0xa0402f, 0x8e3a2a, 0x6a2a4a, 0x3a2a5a][stufe - 1];

  const mb = new ModellBauer();
  mb.box(2 * hs - 1, 0.08, 2 * hs - 1, 0, 0, 0, 0xa89070);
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
  mb.box(8, kh, 7, 0, 0, kz, 0xb0aaa2);
  mb.box(8.3, 0.5, 7.3, 0, kh, kz, steinD);
  for (let i = 0; i < 4; i++) mb.box(0.8, 0.7, 7.3, -3.6 + i * 2.4, kh + 0.5, kz, 0xb0aaa2);
  mb.box(1.8, 2.6, 0.1, 0, 0, kz + 3.52, 0x3a2a1a);
  for (const fx of [-2.4, 2.4]) for (const fy of [2.6, kh - 2.5]) mb.box(0.5, 0.9, 0.1, fx, fy, kz + 3.52, 0x2a2420);
  if (stufe >= 3) {
    for (const sx of [-1, 1]) {
      mb.zyl(1.1, kh + 3, sx * 4, 0, kz + 3.4, 0xb0aaa2, 8);
      mb.kegel(1.4, 2.2, sx * 4, kh + 3, kz + 3.4, dach, 8);
    }
  }
  if (stufe >= 5) mb.pyr(5.5, 3, 0, kh + 0.5, kz, 0x3a2a5a);
  // Fahnenmast
  mb.zyl(0.1, 4.5, 2.8, kh + 0.5, kz - 2.5, F.holzDunkel, 5);
  // Fackeln
  for (const sx of [-1, 1]) {
    mb.box(0.12, 0.8, 0.12, sx * 3.6, 2.2, hs + 1.0, F.holzDunkel);
    mb.box(0.25, 0.3, 0.25, sx * 3.6, 3.0, hs + 1.0, F.feuer);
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

export function pfeilModell() {
  const mb = new ModellBauer();
  mb.boxR(0.04, 0.04, 0.9, 0, 0, 0, F.holzHell);
  mb.boxR(0.08, 0.08, 0.14, 0, 0, 0.48, F.stahl);
  mb.boxR(0.14, 0.02, 0.16, 0, 0, -0.4, F.weiss);
  return mb.fertig();
}

// Ring am Boden mit Radius 1, zeigt an, wo ein Wuchtschlag landet
export function zielRingModell() {
  const g = new THREE.RingGeometry(0.88, 1, 32);
  g.rotateX(-Math.PI / 2);
  return g;
}
