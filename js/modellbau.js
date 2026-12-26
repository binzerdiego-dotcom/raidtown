// Werkzeug für alle Modelle: Farben, Material und der ModellBauer, der einfache Formen
// zu einer einzigen Geometrie mit Farben zusammenfügt (ein Draw Call pro Modell).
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
  // Schnee ist heller als reines Weiss, sonst wirkt er im weichen Licht grau
  schnee: new THREE.Color(0xf2f7ff).multiplyScalar(1.3), schneeBlau: new THREE.Color(0xd6e6f5).multiplyScalar(1.25), eis: 0x8fd0ee, eisHell: 0xc8ecfa, eisDunkel: 0x4f9cc8,
  sand: 0xdcae72, sandHell: 0xf0cd96, sandDunkel: 0xb07c48, kaktus: 0x5b9a4a, kaktusDunkel: 0x3f7a3a,
  kohle: 0x2c2628, kohleHell: 0x4a4042, glut: 0xff6a1e, glutHell: 0xffb43a,
};

// Nachts leuchten Fenster und Feuer: der Shader erkennt sie an ihrer Farbe, das kostet keine Lichtquelle.
// Der Wert steht in LEUCHTEN.value (0 = Tag, 1 = Nacht) und wird in welt.js gesetzt.
export const LEUCHTEN = { value: 0 };
MAT.vertex.onBeforeCompile = (sh) => {
  sh.uniforms.uLeuchten = LEUCHTEN;
  sh.uniforms.uFenster = { value: new THREE.Color(F.fenster) };
  sh.uniforms.uFeuer = { value: new THREE.Color(F.feuer) };
  sh.uniforms.uFeuerGelb = { value: new THREE.Color(F.feuerGelb) };
  sh.fragmentShader = 'uniform float uLeuchten;\nuniform vec3 uFenster;\nuniform vec3 uFeuer;\nuniform vec3 uFeuerGelb;\n' + sh.fragmentShader.replace(
    '#include <color_fragment>',
    `#include <color_fragment>
    if (distance(vColor.rgb, uFenster) < 0.012) totalEmissiveRadiance += vec3(1.0, 0.62, 0.22) * uLeuchten;
    else if (distance(vColor.rgb, uFeuer) < 0.02 || distance(vColor.rgb, uFeuerGelb) < 0.02) totalEmissiveRadiance += vColor.rgb * (0.35 + 0.9 * uLeuchten);`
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
