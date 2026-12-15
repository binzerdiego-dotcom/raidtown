// Insel, Meer, Pflanzen, Himmel sowie Tag und Nacht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from './config.js';
import { REGIONS } from './regions.js';

const W = CONFIG.welt;
const SEED = W.seed;
const SCHRITT = W.chunkGroesse / W.chunkSegmente;
const WELT_MIN = -(W.chunksProSeite * W.chunkGroesse) / 2;

// ---------------------------------------------------------------------------
// Rauschen und Hilfsfunktionen (fester Startwert, damit die Insel immer gleich ist)
// ---------------------------------------------------------------------------

function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function rausch(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, z, oktaven, seed) {
  let summe = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oktaven; i++) {
    // leicht gedrehte Koordinaten je Oktave gegen sichtbare Rasterkanten
    const rx = x * 0.8 - z * 0.6;
    const rz = x * 0.6 + z * 0.8;
    summe += amp * rausch(rx * f + i * 31.7, rz * f - i * 17.3, seed + i * 101);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return summe / norm;
}

function grat(x, z, oktaven, seed) {
  let summe = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oktaven; i++) {
    let n = rausch(x * f + i * 13.1, z * f + i * 7.9, seed + i * 211);
    n = 1 - Math.abs(n * 2 - 1);
    summe += amp * n * n;
    norm += amp;
    amp *= 0.5;
    f *= 2.1;
  }
  return summe / norm;
}

function glatt(a, b, x) {
  let t = (x - a) / (b - a);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}

function zufallsGenerator(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Gelände
// ---------------------------------------------------------------------------

const gewichtPuffer = new Float32Array(REGIONS.length);

// Anteil jedes Gebiets an einem Punkt (0 bis 1). Rest ist Grünland.
function gebietsGewichte(x, z, aus) {
  let summe = 0;
  for (let i = 0; i < REGIONS.length; i++) {
    const r = REGIONS[i];
    const d = Math.hypot(x - r.position.x, z - r.position.z) / r.radius
      + (fbm(x * 0.01, z * 0.01, 2, SEED + 100 + i) - 0.5) * 0.35;
    const w = 1 - glatt(0.5, 1.0, d);
    aus[i] = w;
    summe += w;
  }
  if (summe > 1) {
    for (let i = 0; i < REGIONS.length; i++) aus[i] /= summe;
    summe = 1;
  }
  return summe;
}

function staerkstesGebiet(gew) {
  let best = -1;
  let bestW = 0;
  for (let i = 0; i < gew.length; i++) {
    if (gew[i] > bestW) {
      bestW = gew[i];
      best = i;
    }
  }
  return { index: best, gewicht: bestW };
}

// Ebene Plätze für die Burgen aller Gebiete (Höhe wird einmal aus dem Gelände bestimmt)
const BURG_RADIUS = 22;
const BURG_UEBERGANG = 26;
let burgPlaetze = null;
function holeBurgPlaetze() {
  if (!burgPlaetze) {
    burgPlaetze = [];
    for (const r of REGIONS) {
      for (const b of r.burgen) burgPlaetze.push({ x: b.x, z: b.z, h: Math.max(3, grundHoehe(b.x, b.z)) });
    }
  }
  return burgPlaetze;
}

// Höhe des Geländes direkt aus der Formel
export function rohHoehe(x, z) {
  let h = grundHoehe(x, z);
  for (const b of holeBurgPlaetze()) {
    const dx = x - b.x;
    const dz = z - b.z;
    if (dx * dx + dz * dz > (BURG_RADIUS + BURG_UEBERGANG) ** 2) continue;
    const t = glatt(BURG_RADIUS, BURG_RADIUS + BURG_UEBERGANG, Math.sqrt(dx * dx + dz * dz));
    h = b.h + (h - b.h) * t;
  }
  return h;
}

function naheBurg(x, z, abstand) {
  return holeBurgPlaetze().some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < abstand * abstand);
}

function grundHoehe(x, z) {
  const d = Math.hypot(x, z);
  const kueste = W.inselRadius * (0.9 + (fbm(x * 0.005 + 50, z * 0.005 + 50, 3, SEED + 1) - 0.5) * 0.45);
  const maske = 1 - glatt(kueste * 0.7, kueste, d);

  let land = 1.5 + fbm(x * 0.02, z * 0.02, 4, SEED + 2) * 6;
  gebietsGewichte(x, z, gewichtPuffer);
  for (let i = 0; i < REGIONS.length; i++) {
    const w = gewichtPuffer[i];
    if (w <= 0) continue;
    const g = REGIONS[i].gelaende;
    let h = g.grund + fbm(x * g.frequenz, z * g.frequenz, 3, SEED + 30 + i) * g.huegel;
    if (g.grate > 0) h += grat(x * g.frequenz, z * g.frequenz, 4, SEED + 60 + i) * g.grate;
    land += w * h;
  }

  // Dorfplatz einebnen
  const t = glatt(W.dorfRadius, W.dorfRadius + 30, d);
  land = W.dorfHoehe + (land - W.dorfHoehe) * t;

  return W.meeresTiefe + (land - W.meeresTiefe) * maske;
}

// ---------------------------------------------------------------------------
// Modelle für Pflanzen und Steine (aus einfachen Formen)
// ---------------------------------------------------------------------------

function teil(geo, farbe) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(farbe);
  const n = g.attributes.position.count;
  const farben = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    farben[i * 3] = c.r;
    farben[i * 3 + 1] = c.g;
    farben[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(farben, 3));
  return g;
}

function zusammen(teile) {
  const g = mergeGeometries(teile, false);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function baueModelle() {
  const laub = zusammen([
    teil(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 6).translate(0, 0.9, 0), 0x7a5232),
    teil(new THREE.IcosahedronGeometry(1.45, 0).translate(0, 2.9, 0), 0x4caf50),
    teil(new THREE.IcosahedronGeometry(1.0, 0).translate(0.45, 3.8, 0.2), 0x63c25a),
  ]);

  const nadel = zusammen([
    teil(new THREE.CylinderGeometry(0.15, 0.25, 1.4, 6).translate(0, 0.7, 0), 0x6b4a2e),
    teil(new THREE.ConeGeometry(1.5, 2.2, 7).translate(0, 2.2, 0), 0x2f7a43),
    teil(new THREE.ConeGeometry(1.15, 1.9, 7).translate(0, 3.4, 0), 0x358a4a),
    teil(new THREE.ConeGeometry(0.75, 1.6, 7).translate(0, 4.5, 0), 0x3f9a54),
  ]);

  const palmTeile = [];
  let px = 0;
  let py = 0;
  for (let k = 0; k < 4; k++) {
    const laenge = 1.5;
    const neigung = 0.08 + k * 0.06;
    const seg = new THREE.CylinderGeometry(0.15 - k * 0.015, 0.2 - k * 0.015, laenge, 6);
    seg.rotateZ(-neigung);
    seg.translate(px + Math.sin(neigung) * laenge / 2, py + Math.cos(neigung) * laenge / 2, 0);
    palmTeile.push(teil(seg, k % 2 ? 0x9c7a4c : 0x8a6a40));
    px += Math.sin(neigung) * laenge;
    py += Math.cos(neigung) * laenge;
  }
  for (let k = 0; k < 7; k++) {
    const blatt = new THREE.BoxGeometry(2.4, 0.08, 0.6);
    blatt.translate(1.15, 0, 0);
    blatt.rotateZ(-0.4 - (k % 2) * 0.15);
    blatt.rotateY((k / 7) * Math.PI * 2);
    blatt.translate(px, py, 0);
    palmTeile.push(teil(blatt, k % 2 ? 0x4fae3c : 0x5fbe48));
  }
  for (let k = 0; k < 3; k++) {
    const nuss = new THREE.IcosahedronGeometry(0.17, 0);
    nuss.translate(px + Math.cos(k * 2.1) * 0.25, py - 0.25, Math.sin(k * 2.1) * 0.25);
    palmTeile.push(teil(nuss, 0x6a4a28));
  }
  const palme = zusammen(palmTeile);

  const busch = zusammen([
    teil(new THREE.IcosahedronGeometry(0.8, 0).scale(1, 0.7, 1).translate(0, 0.45, 0), 0x4a9a3e),
    teil(new THREE.IcosahedronGeometry(0.55, 0).translate(0.5, 0.55, 0.25), 0x58ab48),
  ]);

  // Stein: Ecken leicht verschoben, gleiche Ecken bekommen die gleiche Verschiebung
  const steinGeo = new THREE.IcosahedronGeometry(1, 1);
  const pos = steinGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 0.78 + hash2(Math.round(x * 100), Math.round(y * 100) + Math.round(z * 1000), SEED) * 0.4;
    pos.setXYZ(i, x * k, y * k * 0.65 + 0.25, z * k);
  }
  const stein = zusammen([teil(steinGeo, 0xffffff)]);

  const grasTeile = [];
  for (let k = 0; k < 4; k++) {
    const halm = new THREE.ConeGeometry(0.08, 0.6 + (k % 2) * 0.2, 3);
    halm.translate(0, 0.3, 0);
    halm.rotateZ((k - 1.5) * 0.18);
    halm.translate(Math.cos(k * 1.7) * 0.15, 0, Math.sin(k * 1.7) * 0.15);
    grasTeile.push(teil(halm, k % 2 ? 0x74c24c : 0x62b043));
  }
  const gras = zusammen(grasTeile);

  return { laub, nadel, palme, busch, stein, gras };
}

// ---------------------------------------------------------------------------
// Himmel
// ---------------------------------------------------------------------------

const himmelShader = {
  vertexShader: `
    varying vec3 vRichtung;
    void main() {
      vRichtung = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 uOben;
    uniform vec3 uHorizont;
    uniform vec3 uSonnenRichtung;
    uniform vec3 uSonnenFarbe;
    uniform float uSonne;
    varying vec3 vRichtung;
    void main() {
      vec3 r = normalize(vRichtung);
      float h = clamp(r.y, 0.0, 1.0);
      vec3 farbe = mix(uHorizont, uOben, pow(h, 0.55));
      if (r.y < 0.0) farbe = uHorizont;
      float s = max(dot(r, uSonnenRichtung), 0.0);
      farbe += uSonnenFarbe * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.25) * uSonne;
      gl_FragColor = vec4(farbe, 1.0);
    }`,
};

function mischFarbe(ziel, a, b, t) {
  return ziel.copy(a).lerp(b, t);
}

const FARBE = {
  obenTag: new THREE.Color(0x3d8de0),
  obenNacht: new THREE.Color(0x0a1230),
  horizontTag: new THREE.Color(0xbfe3f5),
  horizontNacht: new THREE.Color(0x18223d),
  daemmerung: new THREE.Color(0xf29a5a),
  sonneTag: new THREE.Color(0xfff2d8),
  sonneDaemmerung: new THREE.Color(0xffa060),
  mond: new THREE.Color(0x9fb4ff),
  bodenLicht: new THREE.Color(0x5a6a3a),
  wasserTag: new THREE.Color(CONFIG.farben.wasser),
  wasserNacht: new THREE.Color(0x0c2a45),
  glanz: new THREE.Color(0x99ccee),
};

// ---------------------------------------------------------------------------
// Welt
// ---------------------------------------------------------------------------

export class Welt {
  constructor(szene, qualitaet) {
    this.szene = szene;
    this.q = qualitaet;
    this.chunks = [];
    this.hindernisse = new Map(); // Raster mit Baumstämmen und Steinen für Kollisionen
    this.zeit = CONFIG.tagNacht.startZeit;
    this.tag = 1;
    this.wasserZeit = { value: 0 };
    this.sichtTimer = 0;
    this.tmpFarbe = new THREE.Color();
    this.tmpFarbe2 = new THREE.Color();
    this.steinFarben = REGIONS.map((r) => new THREE.Color(r.farben.stein));

    this.bodenMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.pflanzenMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.modelle = baueModelle();

    this.baueLicht();
    this.baueHimmel();
    this.baueMeer();
  }

  // ---------- Licht, Himmel, Meer ----------

  baueLicht() {
    this.hemi = new THREE.HemisphereLight(0xbfe3f5, 0x5a6a3a, 1.0);
    this.szene.add(this.hemi);

    this.sonne = new THREE.DirectionalLight(0xfff2d8, 2.4);
    this.sonne.castShadow = true;
    const s = this.sonne.shadow;
    s.mapSize.set(this.q.schattenGroesse, this.q.schattenGroesse);
    const b = this.q.schattenBereich;
    s.camera.left = -b;
    s.camera.right = b;
    s.camera.top = b;
    s.camera.bottom = -b;
    s.camera.near = 1;
    s.camera.far = 400;
    s.bias = -0.0006;
    s.normalBias = 0.04;
    this.szene.add(this.sonne);
    this.szene.add(this.sonne.target);

    this.szene.fog = new THREE.Fog(0xbfe3f5, this.q.sichtweite * 0.45, this.q.sichtweite);
  }

  baueHimmel() {
    this.himmelUniforms = {
      uOben: { value: new THREE.Color() },
      uHorizont: { value: new THREE.Color() },
      uSonnenRichtung: { value: new THREE.Vector3(0, 1, 0) },
      uSonnenFarbe: { value: new THREE.Color(0xfff2d8) },
      uSonne: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.himmelUniforms,
      vertexShader: himmelShader.vertexShader,
      fragmentShader: himmelShader.fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(950, 24, 12), mat);
    this.himmel.renderOrder = -10;
    this.himmel.frustumCulled = false;
    this.szene.add(this.himmel);

    // Sterne
    const zufall = zufallsGenerator(SEED + 5);
    const anzahl = 700;
    const punkte = new Float32Array(anzahl * 3);
    for (let i = 0; i < anzahl; i++) {
      const u = zufall() * Math.PI * 2;
      const v = Math.acos(zufall() * 0.95);
      punkte[i * 3] = Math.sin(v) * Math.cos(u) * 900;
      punkte[i * 3 + 1] = Math.cos(v) * 900;
      punkte[i * 3 + 2] = Math.sin(v) * Math.sin(u) * 900;
    }
    const sternGeo = new THREE.BufferGeometry();
    sternGeo.setAttribute('position', new THREE.BufferAttribute(punkte, 3));
    this.sterne = new THREE.Points(sternGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false,
    }));
    this.sterne.renderOrder = -9;
    this.sterne.frustumCulled = false;
    this.szene.add(this.sterne);
  }

  baueMeer() {
    const groesse = this.q.sichtweite * 2.4;
    const segmente = this.q === CONFIG.grafik.hoch ? 110 : 70;
    this.meerRaster = groesse / segmente;
    const geo = new THREE.PlaneGeometry(groesse, groesse, segmente, segmente);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshPhongMaterial({
      color: CONFIG.farben.wasser,
      shininess: 80,
      specular: 0x99ccee,
      flatShading: true,
      transparent: true,
      opacity: 0.84,
    });
    const zeit = this.wasserZeit;
    const hoehe = W.wellenHoehe.toFixed(3);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uZeit = zeit;
      shader.vertexShader = 'uniform float uZeit;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
        vec4 wPos = modelMatrix * vec4(position, 1.0);
        float welle = sin(wPos.x * 0.08 + uZeit * 1.1) * 0.5
          + sin(wPos.z * 0.11 + uZeit * 0.9) * 0.35
          + sin((wPos.x + wPos.z) * 0.23 + uZeit * 1.7) * 0.2;
        transformed.y += welle * ${hoehe};`,
      );
    };
    this.meer = new THREE.Mesh(geo, mat);
    this.meer.position.y = W.wasserHoehe;
    this.meer.receiveShadow = true;
    this.meer.renderOrder = 1;
    this.szene.add(this.meer);

    const boden = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: CONFIG.farben.meeresboden }),
    );
    boden.position.y = W.meeresTiefe - 0.5;
    this.szene.add(boden);
  }

  // ---------- Erzeugen ----------

  async erzeugen(fortschritt) {
    const n = W.chunksProSeite;
    let fertig = 0;
    for (let cz = 0; cz < n; cz++) {
      for (let cx = 0; cx < n; cx++) {
        this.baueChunk(cx, cz);
        fertig++;
      }
      if (fortschritt) fortschritt(fertig / (n * n));
      await new Promise((ok) => setTimeout(ok, 0));
    }
  }

  baueChunk(cx, cz) {
    const G = W.chunkGroesse;
    const S = W.chunkSegmente;
    const x0 = WELT_MIN + cx * G;
    const z0 = WELT_MIN + cz * G;

    // Höhen der Rasterpunkte
    const h = new Float32Array((S + 1) * (S + 1));
    let maxH = -Infinity;
    for (let j = 0; j <= S; j++) {
      for (let i = 0; i <= S; i++) {
        const v = rohHoehe(x0 + i * SCHRITT, z0 + j * SCHRITT);
        h[j * (S + 1) + i] = v;
        if (v > maxH) maxH = v;
      }
    }

    const chunk = {
      cx, cz,
      mitteX: x0 + G / 2,
      mitteZ: z0 + G / 2,
      boden: null,
      objekte: [],
      gras: [],
    };
    this.chunks.push(chunk);

    // Komplett tiefes Meer: kein Gelände nötig, der Meeresboden liegt darunter
    if (maxH < W.meeresTiefe + 1.5) return;

    const pos = new Float32Array(S * S * 18);
    const col = new Float32Array(S * S * 18);
    const farbe = this.tmpFarbe;
    let p = 0;
    const ecke = (i, j) => [x0 + i * SCHRITT, h[j * (S + 1) + i], z0 + j * SCHRITT];
    const dreieck = (a, b, c) => {
      pos.set(a, p);
      pos.set(b, p + 3);
      pos.set(c, p + 6);
      // Flächennormale (nur y-Anteil für die Steilheit)
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const ly = Math.abs(ny) / Math.hypot(nx, ny, nz);
      this.flaechenFarbe((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3, ly, farbe);
      for (let k = 0; k < 3; k++) {
        col[p + k * 3] = farbe.r;
        col[p + k * 3 + 1] = farbe.g;
        col[p + k * 3 + 2] = farbe.b;
      }
      p += 9;
    };
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const a = ecke(i, j);
        const b = ecke(i + 1, j);
        const c = ecke(i, j + 1);
        const d = ecke(i + 1, j + 1);
        dreieck(a, c, b);
        dreieck(b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.bodenMaterial);
    mesh.receiveShadow = true;
    this.szene.add(mesh);
    chunk.boden = mesh;

    if (maxH > 0.5) this.pflanzeChunk(chunk, x0, z0);
  }

  flaechenFarbe(x, y, z, normaleY, aus) {
    const F = CONFIG.farben;
    const gew = gewichtPuffer;
    gebietsGewichte(x, z, gew);
    aus.setHex(F.wiese);
    const tmp = this.tmpFarbe2;
    for (let i = 0; i < REGIONS.length; i++) {
      if (gew[i] > 0) aus.lerp(tmp.setHex(REGIONS[i].farben.boden), gew[i]);
    }

    const d = Math.hypot(x, z);
    const platz = 1 - glatt(W.dorfRadius - 10, W.dorfRadius + 2, d + (rausch(x * 0.2, z * 0.2, SEED + 9) - 0.5) * 8);
    if (platz > 0) aus.lerp(tmp.setHex(F.dorfplatz), platz * 0.4);

    // steile Hänge werden zu Fels
    const fels = glatt(0.86, 0.68, normaleY);
    if (fels > 0) {
      const st = staerkstesGebiet(gew);
      tmp.setHex(F.fels);
      if (st.index >= 0) tmp.lerp(this.steinFarben[st.index], st.gewicht);
      aus.lerp(tmp, fels);
    }

    // Schnee auf hohen Gipfeln
    const schnee = glatt(40, 50, y + (rausch(x * 0.15, z * 0.15, SEED + 8) - 0.5) * 6);
    if (schnee > 0) aus.lerp(tmp.setHex(F.schnee), schnee * (0.4 + normaleY * 0.6));

    // Strand und Meeresboden
    const zitter = (rausch(x * 0.3, z * 0.3, SEED + 7) - 0.5) * 0.8;
    const sand = 1 - glatt(1.3, 2.3, y + zitter);
    if (sand > 0) aus.lerp(tmp.setHex(F.sand), sand);
    if (y < -0.2) aus.lerp(tmp.setHex(F.nasserSand), glatt(-0.2, -1.5, y));
    if (y < -4) aus.lerp(tmp.setHex(F.meeresboden), glatt(-4, -9, y));

    // leichte Helligkeitsunterschiede für den Low-Poly-Look
    const k = 0.94 + hash2(Math.floor(x * 3), Math.floor(z * 3), SEED + 3) * 0.12;
    aus.r *= k;
    aus.g *= k;
    aus.b *= k;
  }

  pflanzeChunk(chunk, x0, z0) {
    const G = W.chunkGroesse;
    const flaeche = (G * G) / 100;
    const grund = CONFIG.pflanzen.grund;
    const faktor = this.q.pflanzenFaktor;
    const gew = new Float32Array(REGIONS.length);
    const sammler = { laub: [], nadel: [], palme: [], busch: [], stein: [], gras: [] };
    const m = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const achseY = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3();
    const sk = new THREE.Vector3();
    const farbe = new THREE.Color();

    const dichte = (art, w, summe) => {
      let d = grund[art] * (1 - summe);
      for (let i = 0; i < REGIONS.length; i++) d += w[i] * REGIONS[i].pflanzen[art];
      return d;
    };
    const maxDichte = (art) => Math.max(grund[art], ...REGIONS.map((r) => r.pflanzen[art]));
    const ablegen = (liste, x, y, z, drehung, skalaXZ, skalaY, hell, tint) => {
      quat.setFromAxisAngle(achseY, drehung);
      m.compose(v.set(x, y, z), quat, sk.set(skalaXZ, skalaY, skalaXZ));
      farbe.setRGB(hell, hell, hell);
      if (tint) farbe.multiply(tint);
      liste.push(m.clone(), farbe.clone());
    };

    const arten = [
      ['baeume', 1],
      ['steine', 1],
      ['buesche', faktor],
      ['gras', faktor],
    ];
    arten.forEach(([art, f], artIndex) => {
      const zufall = zufallsGenerator(SEED ^ Math.imul(chunk.cx + 1, 73856093) ^ Math.imul(chunk.cz + 1, 19349663) ^ Math.imul(artIndex + 1, 83492791));
      const maxD = maxDichte(art) * f;
      const versuche = Math.round(maxD * flaeche);
      for (let k = 0; k < versuche; k++) {
        const x = x0 + zufall() * G;
        const z = z0 + zufall() * G;
        const r1 = zufall();
        const r2 = zufall();
        const r3 = zufall();
        const r4 = zufall();
        const summe = gebietsGewichte(x, z, gew);
        if (r1 * maxD > dichte(art, gew, summe) * f) continue;
        if (naheBurg(x, z, BURG_RADIUS + 2)) continue;
        const dorfAbstand = Math.hypot(x, z);
        const y = this.hoeheAm(x, z);
        const neigung = this.neigungAm(x, z);
        const st = staerkstesGebiet(gew);
        const gebiet = st.gewicht > 0.35 ? REGIONS[st.index] : null;
        const pf = gebiet ? gebiet.pflanzen : grund;

        if (art === 'baeume') {
          if (dorfAbstand < W.dorfRadius + 6 || neigung > 0.75 || y > 34) continue;
          const sorte = pf.baumarten[Math.floor(r2 * pf.baumarten.length)];
          if (sorte === 'palme') {
            if (y < 0.5) continue;
          } else if (y < 1.9) continue;
          const s = 0.75 + r3 * 0.6;
          ablegen(sammler[sorte], x, y - 0.1, z, r4 * Math.PI * 2, s, s * (0.9 + r2 * 0.25), 0.85 + r4 * 0.25);
          this.hindernis(x, z, (sorte === 'palme' ? 0.3 : 0.4) * s);
        } else if (art === 'steine') {
          if (dorfAbstand < W.dorfRadius || y < -1) continue;
          const s = (0.45 + r3 * r3 * 1.4) * (pf.steinGroesse || 1);
          const tint = this.tmpFarbe.setHex(gebiet ? gebiet.farben.stein : CONFIG.farben.fels);
          ablegen(sammler.stein, x, y - 0.15 * s, z, r4 * Math.PI * 2, s, s * (0.7 + r2 * 0.5), 0.9 + r2 * 0.2, tint);
          if (s > 0.6) this.hindernis(x, z, 0.85 * s);
        } else if (art === 'buesche') {
          if (dorfAbstand < W.dorfRadius + 3 || y < 1.6 || y > 30 || neigung > 0.8) continue;
          const s = 0.6 + r3 * 0.7;
          ablegen(sammler.busch, x, y - 0.05, z, r4 * Math.PI * 2, s, s, 0.85 + r2 * 0.25);
        } else {
          if (dorfAbstand < W.dorfRadius - 6 || y < 1.7 || y > 32 || neigung > 0.7) continue;
          const s = 0.7 + r3 * 0.7;
          ablegen(sammler.gras, x, y - 0.05, z, r4 * Math.PI * 2, s, s, 0.8 + r2 * 0.35);
        }
      }
    });

    for (const [name, liste] of Object.entries(sammler)) {
      const anzahl = liste.length / 2;
      if (!anzahl) continue;
      const mesh = new THREE.InstancedMesh(this.modelle[name], this.pflanzenMaterial, anzahl);
      for (let i = 0; i < anzahl; i++) {
        mesh.setMatrixAt(i, liste[i * 2]);
        mesh.setColorAt(i, liste[i * 2 + 1]);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      mesh.castShadow = name !== 'gras';
      this.szene.add(mesh);
      if (name === 'gras') chunk.gras.push(mesh);
      else chunk.objekte.push(mesh);
    }
  }

  // ---------- Abfragen ----------

  // Höhe genau so, wie das Gelände-Mesh sie zeigt (Dreiecke des Rasters)
  hoeheAm(x, z) {
    const gx = (x - WELT_MIN) / SCHRITT;
    const gz = (z - WELT_MIN) / SCHRITT;
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const x0 = WELT_MIN + i * SCHRITT;
    const z0 = WELT_MIN + j * SCHRITT;
    const hb = rohHoehe(x0 + SCHRITT, z0);
    const hc = rohHoehe(x0, z0 + SCHRITT);
    if (fx + fz <= 1) {
      const ha = rohHoehe(x0, z0);
      return ha + (hb - ha) * fx + (hc - ha) * fz;
    }
    const hd = rohHoehe(x0 + SCHRITT, z0 + SCHRITT);
    return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
  }

  neigungAm(x, z) {
    const e = 1.5;
    const dx = this.hoeheAm(x + e, z) - this.hoeheAm(x - e, z);
    const dz = this.hoeheAm(x, z + e) - this.hoeheAm(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }

  gebietAm(x, z) {
    const d = Math.hypot(x, z);
    if (d < W.dorfRadius + 8) return { id: 'dorf', name: 'Dorfplatz' };
    if (this.hoeheAm(x, z) < -1.5) return { id: 'meer', name: 'Offenes Meer' };
    gebietsGewichte(x, z, gewichtPuffer);
    const st = staerkstesGebiet(gewichtPuffer);
    if (st.gewicht > 0.45) return { id: REGIONS[st.index].id, name: REGIONS[st.index].name };
    return { id: 'gruenland', name: 'Grünland' };
  }

  hindernis(x, z, r) {
    const key = `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
    let liste = this.hindernisse.get(key);
    if (!liste) this.hindernisse.set(key, (liste = []));
    liste.push(x, z, r);
  }

  // Schiebt einen Kreis (Spieler) aus Baumstämmen und Steinen heraus
  loeseKollision(pos, radius) {
    const ix = Math.floor(pos.x / 8);
    const iz = Math.floor(pos.z / 8);
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const liste = this.hindernisse.get(`${ix + a},${iz + b}`);
        if (!liste) continue;
        for (let k = 0; k < liste.length; k += 3) {
          const dx = pos.x - liste[k];
          const dz = pos.z - liste[k + 1];
          const min = radius + liste[k + 2];
          const d2 = dx * dx + dz * dz;
          if (d2 < min * min && d2 > 1e-8) {
            const d = Math.sqrt(d2);
            pos.x += (dx / d) * (min - d);
            pos.z += (dz / d) * (min - d);
          }
        }
      }
    }
  }

  uhrzeit() {
    const minuten = Math.floor(this.zeit * 24 * 60);
    const hh = String(Math.floor(minuten / 60)).padStart(2, '0');
    const mm = String(minuten % 60).padStart(2, '0');
    return `Tag ${this.tag} · ${hh}:${mm}`;
  }

  // ---------- Jedes Bild ----------

  update(dt, spielerPos, kamera) {
    this.wasserZeit.value += dt;

    // Tageszeit
    this.zeit += dt / CONFIG.tagNacht.tagLaenge;
    if (this.zeit >= 1) {
      this.zeit -= 1;
      this.tag++;
    }
    this.aktualisiereHimmel(spielerPos);

    // Himmel und Meer folgen der Kamera bzw. dem Spieler
    this.himmel.position.copy(kamera.position);
    this.sterne.position.copy(kamera.position);
    const r = this.meerRaster;
    this.meer.position.x = Math.round(spielerPos.x / r) * r;
    this.meer.position.z = Math.round(spielerPos.z / r) * r;

    // Entfernte Felder ausblenden
    this.sichtTimer -= dt;
    if (this.sichtTimer <= 0) {
      this.sichtTimer = 0.25;
      const rand = W.chunkGroesse * 0.71;
      for (const c of this.chunks) {
        const d = Math.hypot(c.mitteX - spielerPos.x, c.mitteZ - spielerPos.z) - rand;
        if (c.boden) c.boden.visible = d < this.q.sichtweite;
        const objekteSichtbar = d < this.q.objektSichtweite;
        for (const o of c.objekte) o.visible = objekteSichtbar;
        const grasSichtbar = d < this.q.grasSichtweite;
        for (const g of c.gras) g.visible = grasSichtbar;
      }
    }
  }

  aktualisiereHimmel(spielerPos) {
    const winkel = (this.zeit - 0.25) * Math.PI * 2;
    const richtung = new THREE.Vector3(Math.cos(winkel), Math.sin(winkel), 0.35).normalize();
    const e = richtung.y;
    const tag = glatt(-0.12, 0.25, e);
    const daemmerung = 1 - glatt(0.0, 0.35, Math.abs(e + 0.03));

    const u = this.himmelUniforms;
    mischFarbe(u.uOben.value, FARBE.obenNacht, FARBE.obenTag, tag);
    mischFarbe(u.uHorizont.value, FARBE.horizontNacht, FARBE.horizontTag, tag);
    u.uHorizont.value.lerp(FARBE.daemmerung, daemmerung * 0.65);
    u.uSonnenRichtung.value.copy(richtung);
    mischFarbe(u.uSonnenFarbe.value, FARBE.sonneTag, FARBE.sonneDaemmerung, daemmerung);
    u.uSonne.value = glatt(-0.1, 0.05, e);

    this.szene.fog.color.copy(u.uHorizont.value);
    this.sterne.material.opacity = 1 - glatt(-0.15, 0.1, e);

    // Sonne am Tag, Mond in der Nacht (gleiche Lichtquelle, damit nur ein Schatten berechnet wird)
    const sonnenKraft = glatt(-0.02, 0.2, e);
    const mondKraft = glatt(0.02, 0.25, -e);
    let lichtRichtung = richtung;
    if (sonnenKraft >= mondKraft) {
      this.sonne.color.copy(u.uSonnenFarbe.value);
      this.sonne.intensity = 2.6 * sonnenKraft;
    } else {
      lichtRichtung = richtung.clone().negate();
      this.sonne.color.copy(FARBE.mond);
      this.sonne.intensity = 0.45 * mondKraft;
    }
    this.sonne.target.position.copy(spielerPos);
    this.sonne.position.copy(spielerPos).addScaledVector(lichtRichtung, 150);

    this.hemi.color.copy(u.uHorizont.value);
    this.hemi.groundColor.copy(FARBE.bodenLicht).multiplyScalar(0.3 + tag * 0.7);
    this.hemi.intensity = 0.7 + tag * 0.5;

    this.meer.material.color.copy(FARBE.wasserNacht).lerp(FARBE.wasserTag, tag);
    this.meer.material.specular.copy(FARBE.glanz).multiplyScalar(0.1 + tag * 0.9);
  }
}
