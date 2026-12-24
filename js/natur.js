// Lebendige Natur: Wind in den Pflanzen, Blumenwiesen, Schmetterlinge, Vögel und Glühwürmchen.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MAT, ModellBauer, vegetationsModell } from './modelle.js';
import { fbm, hash2, smoothstep } from './hilfe.js';

// ---------------------------------------------------------------- Wind
const WIND = { value: 0 };
const windMaterial = new Map();

// Wie stark sich eine Pflanze biegt, ergibt sich aus dem, was sie ist. Steine und Erze stehen still.
function windStaerke(art) {
  const c = CONFIG.sammeln[art];
  if (!c) return CONFIG.natur.wind.gras;
  if (c.rohstoff === 'holz') return CONFIG.natur.wind.baum;
  if (c.rohstoff === 'nahrung' && !c.radius) return CONFIG.natur.wind.busch;
  return 0;
}

export function pflanzenMaterial(art) {
  const stark = windStaerke(art);
  if (!stark) return MAT.vertex;
  let mat = windMaterial.get(stark);
  if (!mat) {
    mat = MAT.vertex.clone();
    mat.onBeforeCompile = (sh, renderer) => {
      MAT.vertex.onBeforeCompile(sh, renderer);
      sh.uniforms.uWind = WIND;
      sh.uniforms.uBiegen = { value: stark };
      sh.vertexShader = 'uniform float uWind, uBiegen;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ort = instanceMatrix[3].xyz;
          float lauf = uWind * 1.5 - ort.x * 0.09 - ort.z * 0.06;
          float boe = 0.55 + 0.45 * sin(uWind * 0.35 - ort.x * 0.02);
          float weg = (sin(lauf) + 0.4 * sin(lauf * 2.7 + ort.z)) * boe * uBiegen * max(position.y, 0.0) * max(position.y, 0.0);
          // Windrichtung aus der Welt in die gedrehte und skalierte Pflanze umrechnen
          mat3 dreh = mat3(instanceMatrix);
          transformed += transpose(dreh) * vec3(weg, 0.0, weg * 0.6) / max(dot(dreh[0], dreh[0]), 0.0001);
        #endif`
      );
    };
    windMaterial.set(stark, mat);
  }
  return mat;
}

// ---------------------------------------------------------------- Modelle
// Büschel aus drei Blumen
function blumenModell(farbe, mitte) {
  const mb = new ModellBauer();
  for (const [x, z, h] of [[0, 0, 0.42], [0.34, 0.18, 0.3], [-0.2, 0.32, 0.34]]) {
    mb.teil(STIEL, 0x4c9a38, x, h / 2, z, 0, 0, 0, 0.035, h, 0.035);
    mb.teil(BLUETE, farbe, x, h, z, 0.25, x * 9, 0, 0.12, 0.05, 0.12);
    mb.teil(STAUB, mitte, x, h + 0.05, z, 0.25, 0, 0, 0.055, 0.06, 0.055);
  }
  return mb.fertig();
}
const BLUETE = new THREE.OctahedronGeometry(1, 0);
const STIEL = new THREE.ConeGeometry(1, 1, 3, 1, true).toNonIndexed();
const STAUB = new THREE.ConeGeometry(1, 1, 4, 1, true).toNonIndexed();

export function erstelleNatur(G) {
  const cfg = CONFIG.natur;
  const scene = G.scene;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _f = new THREE.Color();
  const ACHSE_Y = new THREE.Vector3(0, 1, 0);

  // ------------------------------------------------------------ Blumenwiese rund um den Spieler
  // Wo etwas wächst, ergibt sich aus dem Ort. Gespeichert wird nichts, gezeichnet nur die nahe Umgebung.
  const maxWiese = cfg.wieseMax.hoch;
  const sorten = [
    blumenModell(0xf4f1e6, 0xf2c230), blumenModell(0xf2c230, 0xd98a1a), blumenModell(0x8a6fe0, 0xf6e27a), blumenModell(0xe8574a, 0x3a2a20),
    vegetationsModell('gras'),
  ].map((geo) => {
    const m = new THREE.InstancedMesh(geo, pflanzenMaterial('gras'), maxWiese);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.count = 0;
    scene.add(m);
    return m;
  });

  // Wiese ist überall, wo der Boden grün ist. So passt es auch für neue Gebiete von selbst.
  function istWiese(x, z) {
    const h = G.welt.hoehe(x, z);
    if (h < 1.6 || h > 26) return false;
    G.welt.farbeAn(x, z, _f);
    return _f.g > _f.r * 1.25 && _f.g > _f.b * 1.6;
  }
  function gesperrt(x, z) {
    if (Math.abs(x) < 60 && Math.abs(z) < 60 && (G.pfade.bebaut(x, z, 0.3) || G.pfade.abstand(x, z) < 0.35)) return true;
    for (const b of G.kampf.burgen) if (Math.abs(x - b.x) < b.hs + 3 && Math.abs(z - b.z) < b.hs + 3) return true;
    for (const l of G.kampf.lager) if (Math.hypot(x - l.x, z - l.z) < 7) return true;
    return false;
  }

  const letzte = { x: Infinity, z: Infinity, stand: -1, qualitaet: '' };
  function pflanzeWiese(px, pz) {
    const q = G.einstellungen.qualitaet;
    if (Math.hypot(px - letzte.x, pz - letzte.z) < 5 && letzte.stand === G.pfade.stand && letzte.qualitaet === q) return;
    Object.assign(letzte, { x: px, z: pz, stand: G.pfade.stand, qualitaet: q });
    const R = cfg.wieseRadius[q] ?? 40, max = cfg.wieseMax[q] ?? 300;
    const zelle = 2.4;
    const orte = [];
    for (let i = Math.floor((px - R) / zelle); i <= (px + R) / zelle; i++) {
      for (let j = Math.floor((pz - R) / zelle); j <= (pz + R) / zelle; j++) {
        const x = (i + hash2(i, j, 41)) * zelle, z = (j + hash2(i, j, 42)) * zelle;
        const d = Math.hypot(x - px, z - pz);
        if (d > R) continue;
        // Blumen stehen in Flecken beisammen, dazwischen Grasbüschel
        const fleck = fbm(x * 0.045, z * 0.045, 2, 77);
        const los = hash2(i, j, 43);
        const blume = los < (fleck - 0.5) * 3;
        if (!blume && los > 0.42) continue;
        if (!istWiese(x, z) || gesperrt(x, z)) continue;
        orte.push({ x, z, d, sorte: blume ? Math.floor(fbm(x * 0.03 + 9, z * 0.03, 2, 78) * 9 + hash2(i, j, 44) * 1.6) % 4 : 4, i, j });
      }
    }
    if (orte.length > max) { orte.sort((a, b) => a.d - b.d); orte.length = max; }
    for (const m of sorten) m.count = 0;
    for (const o of orte) {
      const m = sorten[o.sorte];
      // Am Rand werden die Pflanzen kleiner, damit sie nicht aufploppen
      const s = (0.85 + hash2(o.i, o.j, 45) * 0.55) * (1 - smoothstep(R * 0.8, R, o.d)) * (o.sorte === 4 ? 0.9 : 0.8);
      _q.setFromAxisAngle(ACHSE_Y, hash2(o.i, o.j, 46) * 6.28);
      m.setMatrixAt(m.count++, _m.compose(_p.set(o.x, G.welt.hoehe(o.x, o.z) - 0.03, o.z), _q, _s.setScalar(s)));
    }
    for (const m of sorten) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }

  // ------------------------------------------------------------ Schmetterlinge und Vögel
  // Jedes Tier besteht aus zwei Flügeln, alle zusammen sind ein Zeichenaufruf
  const FALTER = cfg.schmetterlinge, VOEGEL = cfg.voegel;
  const fluegelGeo = new THREE.BufferGeometry();
  fluegelGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.32, 0, 0, -0.32, 1, 0, 0.1, 1, 0, 0.1, 0, 0, -0.32, 0.72, 0, -0.42], 3));
  fluegelGeo.computeVertexNormals();
  const fluegel = new THREE.InstancedMesh(fluegelGeo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x222222 }), (FALTER + VOEGEL) * 2);
  fluegel.frustumCulled = false;
  scene.add(fluegel);
  const tiere = [];
  const falterFarben = [0xffffff, 0xffd84a, 0x7fb8ff, 0xff9a5a, 0xf2a0d8];
  for (let i = 0; i < FALTER + VOEGEL; i++) {
    const vogel = i >= FALTER;
    tiere.push({ vogel, x: Infinity, z: 0, y: 0, phase: Math.random() * 100, blick: 0, tempo: vogel ? 6 + Math.random() * 2 : 1.4 + Math.random() });
    _f.set(vogel ? 0xf0f2f4 : falterFarben[i % falterFarben.length]);
    fluegel.setColorAt(i * 2, _f);
    fluegel.setColorAt(i * 2 + 1, _f);
  }
  const leer = new THREE.Matrix4().makeScale(0, 0, 0);

  function bewegeTiere(dt, ziel, zeit, tag) {
    fluegel.visible = tag > 0.25;
    if (!fluegel.visible) return;
    tiere.forEach((t, i) => {
      const weite = t.vogel ? 75 : 20;
      if (Math.hypot(t.x - ziel.x, t.z - ziel.z) > weite * 1.4) {
        // Ausserhalb der Sicht neu einsetzen, Schmetterlinge nur über Wiesen
        const a = Math.random() * 6.28, r = weite * (0.5 + Math.random() * 0.5);
        t.x = ziel.x + Math.cos(a) * r;
        t.z = ziel.z + Math.sin(a) * r;
        t.blick = Math.random() * 6.28;
        t.weg = !t.vogel && (!istWiese(t.x, t.z) || gesperrt(t.x, t.z));
        t.y = NaN;
      }
      if (t.weg) {
        fluegel.setMatrixAt(i * 2, leer);
        fluegel.setMatrixAt(i * 2 + 1, leer);
        if (Math.random() < dt * 0.3) t.x = Infinity;
        return;
      }
      const z = zeit + t.phase;
      t.blick += (t.vogel ? 0.16 + 0.1 * Math.sin(z * 0.2) : Math.sin(z * 1.3) * 2.2 + Math.sin(z * 3.1) * 1.5) * dt;
      t.x += Math.sin(t.blick) * t.tempo * dt;
      t.z += Math.cos(t.blick) * t.tempo * dt;
      const boden = Math.max(G.welt.hoehe(t.x, t.z), 0);
      const soll = boden + (t.vogel ? 19 + (t.phase % 9) + Math.sin(z * 0.3) * 2 : 0.9 + Math.sin(z * 2.3) * 0.35 + Math.sin(z * 0.7) * 0.3);
      t.y = Number.isNaN(t.y) ? soll : t.y + (soll - t.y) * Math.min(1, dt * 2);
      // Vögel gleiten zwischendurch, Schmetterlinge flattern ständig
      const schlag = t.vogel ? (Math.sin(z * 0.5) > 0.1 ? 0.12 : Math.sin(z * 9) * 0.55) : 0.35 + Math.sin(z * 17) * 0.85;
      const gross = t.vogel ? 0.85 : 0.17;
      for (const seite of [0, 1]) {
        _q.setFromEuler(_e.set(0, t.blick + (seite ? Math.PI : 0), 0));
        _q.multiply(_dreh.setFromAxisAngle(ACHSE_Z, schlag));
        // Die zweite Seite ist um 180 Grad gedreht, vorne und hinten werden deshalb gespiegelt
        fluegel.setMatrixAt(i * 2 + seite, _m.compose(_p.set(t.x, t.y, t.z), _q, _s.set(gross, gross, seite ? -gross : gross)));
      }
    });
    fluegel.instanceMatrix.needsUpdate = true;
  }
  const _dreh = new THREE.Quaternion(), ACHSE_Z = new THREE.Vector3(0, 0, 1);

  // ------------------------------------------------------------ Glühwürmchen
  const uG = { uZeit: { value: 0 }, uMitte: { value: new THREE.Vector3() }, uAn: { value: 0 }, uBildhoehe: { value: 700 } };
  const GLUEH = cfg.gluehwuermchen;
  const gPos = new Float32Array(GLUEH * 3);
  for (let i = 0; i < gPos.length; i++) gPos[i] = Math.random();
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  const gluehen = new THREE.Points(gGeo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: uG,
    vertexShader: `
      uniform float uZeit, uBildhoehe, uAn;
      uniform vec3 uMitte;
      varying float vHell;
      void main() {
        float p = position.x * 50.0 + position.z * 90.0;
        vec3 o = position * vec3(44.0, 2.2, 44.0);
        o.xz += vec2(sin(uZeit * 0.4 + p), cos(uZeit * 0.33 + p * 1.7)) * 1.8;
        // Die Schwärme bleiben in der Welt stehen und füllen immer die Umgebung des Spielers
        o.xz = mod(o.xz - uMitte.xz + 22.0, 44.0) - 22.0;
        float rand = 1.0 - smoothstep(15.0, 21.0, length(o.xz));
        o.xz += uMitte.xz;
        o.y += uMitte.y + 0.4 + sin(uZeit * 0.7 + p) * 0.5;
        vHell = uAn * rand * pow(0.5 + 0.5 * sin(uZeit * 1.6 + p * 3.0), 3.0);
        vec4 mv = viewMatrix * vec4(o, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(0.34 * uBildhoehe * projectionMatrix[1][1] * 0.5 / max(-mv.z, 0.5), 2.0, 40.0);
      }`,
    fragmentShader: `
      varying float vHell;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(1.0 - d, 0.0), 2.0) + (1.0 - smoothstep(0.1, 0.3, d)) * 0.7;
        gl_FragColor = vec4(vec3(0.78, 1.0, 0.36) * a * vHell, 1.0);
      }`,
  }));
  gluehen.frustumCulled = false;
  gluehen.visible = false;
  gluehen.renderOrder = 7;
  scene.add(gluehen);

  return {
    update(dt, ziel) {
      WIND.value += dt;
      pflanzeWiese(ziel.x, ziel.z);
      const tag = G.welt.tageslicht;
      bewegeTiere(dt, ziel, WIND.value, tag);
      const soll = istWiese(ziel.x, ziel.z) ? 1 - tag : 0;
      uG.uAn.value += (soll - uG.uAn.value) * Math.min(1, dt);
      gluehen.visible = uG.uAn.value > 0.03;
      uG.uZeit.value = WIND.value;
      uG.uMitte.value.set(ziel.x, G.welt.hoehe(ziel.x, ziel.z), ziel.z);
      uG.uBildhoehe.value = G.renderer.domElement.height;
    },
  };
}
