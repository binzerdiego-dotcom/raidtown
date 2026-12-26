// Insel, Meer, Pflanzen, Rohstoffe in der Welt, Tag und Nacht.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { erstelleMeer } from './meer.js';
import { pflanzenMaterial } from './natur.js';
import { REGIONS, DORF, alleBurgen } from './regions.js';
import { MAT, LEUCHTEN, vegetationsModell, ModellBauer } from './modelle.js';
import { fbm, hashString, hash2, mulberry32, smoothstep, lerp, clamp } from './hilfe.js';
import { wahrzeichenModell } from './modelle.js';

const W = CONFIG.welt.halbeGroesse;
const S = CONFIG.welt.rasterSchritt;
const N = Math.round((2 * W) / S);
const V = N + 1;
const SEED = CONFIG.welt.seed;

// Burgen: halbe Seitenlänge je Stufe
export function burgHalbe(stufe) {
  return 13 + stufe;
}

export function erstelleWelt(G) {
  const scene = G.scene;

  // ------------------------------------------------------------ Gelände-Funktionen
  const regionSeeds = REGIONS.map((r) => hashString(r.id) % 100000);

  function regionHoehe(i, x, z) {
    const g = REGIONS[i].gelaende;
    let n = fbm(x * g.skala, z * g.skala, 4, regionSeeds[i]);
    n = Math.pow(n, g.form);
    let h = g.basis + n * g.hoehe;
    if (g.duenen) {
      // Lange, leicht geschwungene Kämme quer zum Wind
      const lage = (x * 0.42 + z * 0.91) / g.duenen.laenge + fbm(x * 0.012, z * 0.012, 2, regionSeeds[i] + 3) * 2.4;
      h += g.duenen.hoehe * (1 - Math.abs(Math.sin(lage * Math.PI))) ** 1.5 * (0.35 + n);
    }
    return h;
  }

  // Vulkankegel mit Krater, kommt auf das übrige Gelände obendrauf
  const vulkane = REGIONS.map((r) => r.gelaende.vulkan).filter(Boolean);
  function kegelHoehe(x, z) {
    let h = 0;
    for (const v of vulkane) {
      const d = Math.hypot(x - v.x, z - v.z);
      if (d >= v.radius) continue;
      if (d >= v.krater) h += v.hoehe * ((v.radius - d) / (v.radius - v.krater)) ** 1.45;
      else h += v.hoehe - v.tiefe * (1 - smoothstep(v.krater * 0.5, v.krater, d));
    }
    return h;
  }

  function landHoehe(x, z) {
    const rand = fbm(x * 0.008 + 50, z * 0.008 + 50, 3, SEED) - 0.5;
    const dv = Math.hypot(x - DORF.x, z - DORF.z);
    let maske = 1 - smoothstep(DORF.radius * 0.8, DORF.radius * 1.1, dv + rand * 30);
    const wv = Math.exp(-((dv / 80) ** 2) * 2) * 1.5;
    let sw = wv;
    let sh = wv * (CONFIG.welt.dorfNiveau + (fbm(x * 0.03, z * 0.03, 2, SEED + 5) - 0.5) * 2);
    for (let i = 0; i < REGIONS.length; i++) {
      const r = REGIONS[i];
      const d = Math.hypot(x - r.x, z - r.z);
      const m = 1 - smoothstep(r.radius * 0.75, r.radius * 1.05, d + rand * 40);
      if (m > maske) maske = m;
      const w = Math.exp(-((d / r.radius) ** 2) * 2.2);
      sw += w;
      sh += w * regionHoehe(i, x, z);
    }
    const hl = sh / Math.max(sw, 1e-4);
    return -7 + maske * (7 + hl + kegelHoehe(x, z));
  }

  // Gewicht je Gebiet für Farben und Zuordnung
  function gewichte(x, z) {
    const dv = Math.hypot(x - DORF.x, z - DORF.z);
    const erg = [Math.exp(-((dv / 70) ** 2) * 2) * 2.2];
    for (const r of REGIONS) {
      const d = Math.hypot(x - r.x, z - r.z);
      erg.push(Math.exp(-((d / r.radius) ** 2) * 2.2));
    }
    return erg;
  }

  function dominantesGebiet(x, z) {
    const w = gewichte(x, z);
    let best = 1, bw = -1;
    for (let i = 1; i < w.length; i++) if (w[i] > bw) { bw = w[i]; best = i; }
    return REGIONS[best - 1];
  }

  // ------------------------------------------------------------ Orte: Burgen, Lager, Truhen
  const burgen = alleBurgen();
  const orte = { burgen, lager: [], truhen: [], lava: [], wahrzeichen: [] };
  for (const r of REGIONS) {
    for (const l of r.lava || []) orte.lava.push({ ...l, region: r.id });
    for (const w of r.wahrzeichen || []) orte.wahrzeichen.push({ ...w, region: r.id, modell: wahrzeichenModell(w.art) });
  }

  function ortFrei(x, z, abstand) {
    if (Math.hypot(x, z) < 105) return false;
    for (const b of burgen) if (Math.hypot(x - b.x, z - b.z) < burgHalbe(b.stufe) + 25) return false;
    for (const l of orte.lager) if (Math.hypot(x - l.x, z - l.z) < abstand) return false;
    for (const t of orte.truhen) if (Math.hypot(x - t.x, z - t.z) < abstand) return false;
    for (const l of orte.lava) if (Math.hypot(x - l.x, z - l.z) < l.radius + 20) return false;
    for (const v of vulkane) if (Math.hypot(x - v.x, z - v.z) < v.radius * 0.9) return false;
    for (const w of orte.wahrzeichen) if (Math.hypot(x - w.x, z - w.z) < 24) return false;
    return true;
  }

  for (const r of REGIONS) {
    for (const t of r.schaetze || []) orte.truhen.push({ id: t.id, x: t.x, z: t.z, region: r.id, schwierigkeit: t.wert });
    const rngL = mulberry32(hashString(r.id + '_lager'));
    for (let i = 0; i < r.gegner.lager; i++) {
      for (let v = 0; v < 300; v++) {
        const a = rngL() * Math.PI * 2, d = Math.sqrt(rngL()) * r.radius * 0.85;
        const x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
        const h = landHoehe(x, z);
        if (h < 1.8 || h > 30) continue;
        if (dominantesGebiet(x, z) !== r) continue;
        if (!ortFrei(x, z, 35)) continue;
        const anz = r.gegner.anzahl[0] + Math.floor(rngL() * (r.gegner.anzahl[1] - r.gegner.anzahl[0] + 1));
        orte.lager.push({ id: `${r.id}_lager_${i}`, x, z, region: r.id, schwierigkeit: r.schwierigkeit, typen: r.gegner.typen, anzahl: anz });
        break;
      }
    }
    const rngT = mulberry32(hashString(r.id + '_truhen'));
    for (let i = 0; i < r.truhen; i++) {
      for (let v = 0; v < 300; v++) {
        const a = rngT() * Math.PI * 2, d = Math.sqrt(rngT()) * r.radius * 0.9;
        const x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
        const h = landHoehe(x, z);
        if (h < 1.0 || h > 36) continue;
        if (dominantesGebiet(x, z) !== r) continue;
        if (!ortFrei(x, z, 25)) continue;
        orte.truhen.push({ id: `${r.id}_truhe_${i}`, x, z, region: r.id, schwierigkeit: r.schwierigkeit });
        break;
      }
    }
  }

  // Abflachungen: Dorf, Burgen, Lager
  const flach = [{ x: DORF.x, z: DORF.z, r1: 66, r2: 84, h: CONFIG.welt.dorfNiveau }];
  for (const b of burgen) {
    const hs = burgHalbe(b.stufe);
    b.hoehe = Math.max(2, landHoehe(b.x, b.z));
    flach.push({ x: b.x, z: b.z, r1: hs * 1.45 + 4, r2: hs * 1.45 + 16, h: b.hoehe });
  }
  for (const l of orte.lager) {
    l.hoehe = Math.max(1.8, landHoehe(l.x, l.z));
    flach.push({ x: l.x, z: l.z, r1: 7, r2: 13, h: l.hoehe });
  }
  for (const w of orte.wahrzeichen) {
    w.hoehe = Math.max(2, landHoehe(w.x, w.z));
    flach.push({ x: w.x, z: w.z, r1: w.modell.freiraum, r2: w.modell.freiraum + 9, h: w.hoehe });
  }
  // Kleiner ebener Platz für besondere Truhen, zum Beispiel am Kraterrand
  for (const r of REGIONS) for (const t of r.schaetze || []) flach.push({ x: t.x, z: t.z, r1: 2.5, r2: 6, h: landHoehe(t.x, t.z) });
  // Lavabecken: erst die Umgebung ebnen, dann eine Mulde. Im Krater formt schon der Kegel das Becken.
  for (const l of orte.lava) {
    const boden = Math.max(2.2, landHoehe(l.x, l.z));
    if (l.krater) {
      l.hoehe = boden + 1.8;
    } else {
      l.hoehe = boden - 0.55;
      flach.push({ x: l.x, z: l.z, r1: l.radius + 5, r2: l.radius + 14, h: boden });
      flach.push({ x: l.x, z: l.z, r1: l.radius * 0.8, r2: l.radius + 5, h: boden - 1.8 });
    }
  }

  function rohHoehe(x, z) {
    let h = landHoehe(x, z);
    for (const f of flach) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.r2) h = lerp(h, f.h, 1 - smoothstep(f.r1, f.r2, d));
    }
    return h;
  }

  // ------------------------------------------------------------ Höhenraster
  const hoehen = new Float32Array(V * V);
  for (let j = 0; j < V; j++) {
    for (let i = 0; i < V; i++) {
      hoehen[j * V + i] = rohHoehe(-W + i * S, -W + j * S);
    }
  }

  function hoehe(x, z) {
    const gx = (x + W) / S, gz = (z + W) / S;
    if (gx < 0 || gz < 0 || gx >= N || gz >= N) return -7;
    const i = Math.floor(gx), j = Math.floor(gz);
    const fx = gx - i, fz = gz - j;
    const h00 = hoehen[j * V + i], h10 = hoehen[j * V + i + 1];
    const h01 = hoehen[(j + 1) * V + i], h11 = hoehen[(j + 1) * V + i + 1];
    if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  }

  // Ufer der Lavaseen: rand = so weit reicht die Lava im Mittel, flaeche = Grösse der Oberfläche (etwas darüber)
  for (const l of orte.lava) {
    let summe = 0, weit = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      let d = 1;
      while (d < l.radius + 14 && hoehe(l.x + Math.cos(a) * d, l.z + Math.sin(a) * d) < l.hoehe) d += 0.25;
      summe += d;
      weit = Math.max(weit, d);
    }
    l.rand = summe / 24;
    l.flaeche = weit + 0.6;
  }

  function steigung(x, z) {
    const d = 1.2;
    return Math.max(
      Math.abs(hoehe(x + d, z) - hoehe(x - d, z)),
      Math.abs(hoehe(x, z + d) - hoehe(x, z - d))
    ) / (2 * d);
  }

  // ------------------------------------------------------------ Farben
  const gebietFarben = [DORF, ...REGIONS].map((r) => ({
    boden: new THREE.Color(r.farben.boden).multiplyScalar(r.farben.helligkeit ?? 1),
    boden2: new THREE.Color(r.farben.boden2).multiplyScalar(r.farben.helligkeit ?? 1),
    fels: new THREE.Color(r.farben.fels),
    kueste: new THREE.Color(r.farben.kueste ?? 0xe6d49c),
    gipfel: new THREE.Color(r.farben.gipfel ?? 0x8d8d8a),
    schnee: new THREE.Color(r.farben.schnee ?? 0xf4f6f8),
  }));
  const SAND_NASS = new THREE.Color(0xb9a777);
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
  // Mischt eine Farbe aller Gebiete nach ihrem Gewicht am Ort
  function mische(feld, w, summe, out) {
    let r = 0, g = 0, b = 0;
    for (let k = 0; k < w.length; k++) {
      const f = gebietFarben[k][feld];
      r += f.r * w[k]; g += f.g * w[k]; b += f.b * w[k];
    }
    return out.setRGB(r / summe, g / summe, b / summe);
  }

  const vFarben = new Float32Array(V * V * 3);
  const vFels = new Float32Array(V * V * 3);
  for (let j = 0; j < V; j++) {
    for (let i = 0; i < V; i++) {
      const x = -W + i * S, z = -W + j * S;
      const h = hoehen[j * V + i];
      const w = gewichte(x, z);
      let sw = 0;
      let r = 0, g = 0, b = 0, fr = 0, fg = 0, fb = 0;
      const n = fbm(x * 0.05, z * 0.05, 2, SEED + 9);
      for (let k = 0; k < w.length; k++) {
        const gf = gebietFarben[k];
        tmpC.copy(gf.boden).lerp(gf.boden2, n);
        r += tmpC.r * w[k]; g += tmpC.g * w[k]; b += tmpC.b * w[k];
        fr += gf.fels.r * w[k]; fg += gf.fels.g * w[k]; fb += gf.fels.b * w[k];
        sw += w[k];
      }
      sw = Math.max(sw, 1e-5);
      tmpC.setRGB(r / sw, g / sw, b / sw);
      if (h < -1.2) tmpC.copy(SAND_NASS);
      else if (h < 0.7) mische('kueste', w, sw, tmpC);
      else if (h < 1.5) tmpC.lerp(mische('kueste', w, sw, tmpC2), 1 - (h - 0.7) / 0.8);
      if (h > 28) tmpC.lerp(mische('gipfel', w, sw, tmpC2), smoothstep(28, 34, h));
      if (h > 38) tmpC.lerp(mische('schnee', w, sw, tmpC2), smoothstep(38, 42, h));
      // Unter der Lava glüht der Boden, damit die Seen auch auf der Karte zu sehen sind
      for (const l of orte.lava) if (Math.hypot(x - l.x, z - l.z) < l.rand - 2.8) tmpC.set(0xe8480c);
      const o = (j * V + i) * 3;
      vFarben[o] = tmpC.r; vFarben[o + 1] = tmpC.g; vFarben[o + 2] = tmpC.b;
      vFels[o] = fr / sw; vFels[o + 1] = fg / sw; vFels[o + 2] = fb / sw;
    }
  }

  // ------------------------------------------------------------ Chunks
  const CZ = CONFIG.welt.chunkZellen;
  const chunkAnz = N / CZ;
  const chunks = [];
  const bodenMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const tmpC3 = new THREE.Color();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();

  for (let cj = 0; cj < chunkAnz; cj++) {
    for (let ci = 0; ci < chunkAnz; ci++) {
      let maxH = -99;
      for (let j = cj * CZ; j <= cj * CZ + CZ; j++) for (let i = ci * CZ; i <= ci * CZ + CZ; i++) maxH = Math.max(maxH, hoehen[j * V + i]);
      if (maxH < -3.2) continue;
      const pos = new Float32Array(CZ * CZ * 18);
      const col = new Float32Array(CZ * CZ * 18);
      let p = 0;
      const dreieck = (i0, j0, i1, j1, i2, j2) => {
        const ids = [[i0, j0], [i1, j1], [i2, j2]];
        let r = 0, g = 0, bb = 0, fr = 0, fg = 0, fb = 0, hs = 0;
        const vs = [a, b, c];
        for (let k = 0; k < 3; k++) {
          const [ii, jj] = ids[k];
          const idx = jj * V + ii;
          vs[k].set(-W + ii * S, hoehen[idx], -W + jj * S);
          r += vFarben[idx * 3]; g += vFarben[idx * 3 + 1]; bb += vFarben[idx * 3 + 2];
          fr += vFels[idx * 3]; fg += vFels[idx * 3 + 1]; fb += vFels[idx * 3 + 2];
          hs += hoehen[idx];
        }
        e1.subVectors(b, a); e2.subVectors(c, a);
        const ny = e1.cross(e2).normalize().y;
        tmpC.setRGB(r / 3, g / 3, bb / 3);
        const hm = hs / 3;
        if (hm > 1.4 && ny < 0.82) {
          tmpC2.setRGB(fr / 3, fg / 3, fb / 3);
          if (hm > 38) {
            const w = gewichte(a.x, a.z);
            tmpC2.lerp(mische('schnee', w, w.reduce((x, y) => x + y, 1e-5), tmpC3), 0.3);
          }
          tmpC.lerp(tmpC2, smoothstep(0.82, 0.62, ny));
        }
        const jit = 0.93 + hash2(i0 * 3 + i2, j0 * 7 + j1, 99) * 0.12;
        tmpC.multiplyScalar(jit);
        for (let k = 0; k < 3; k++) {
          pos[p] = vs[k].x; pos[p + 1] = vs[k].y; pos[p + 2] = vs[k].z;
          col[p] = tmpC.r; col[p + 1] = tmpC.g; col[p + 2] = tmpC.b;
          p += 3;
        }
      };
      for (let j = cj * CZ; j < cj * CZ + CZ; j++) {
        for (let i = ci * CZ; i < ci * CZ + CZ; i++) {
          dreieck(i, j, i, j + 1, i + 1, j);
          dreieck(i + 1, j + 1, i + 1, j, i, j + 1);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, bodenMat);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      scene.add(mesh);
      chunks.push({ mesh, x: -W + (ci + 0.5) * CZ * S, z: -W + (cj + 0.5) * CZ * S });
    }
  }

  // Meeresboden unter allem, damit tiefes Wasser dunkel wirkt
  const grund = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x1d4f73 })
  );
  grund.position.y = -6.5;
  scene.add(grund);

  // ------------------------------------------------------------ Meer
  const wasserUniform = { value: 0 };
  const wasser = erstelleMeer({ zeit: wasserUniform, hoehen, v: V, s: S, halbeGroesse: W });
  scene.add(wasser);

  // ------------------------------------------------------------ Licht und Himmel
  const himmelLicht = new THREE.HemisphereLight(0xcfe8ff, 0x5a7a3a, 0.9);
  scene.add(himmelLicht);
  const sonne = new THREE.DirectionalLight(0xfff1d6, 1.6);
  sonne.shadow.camera.left = -48;
  sonne.shadow.camera.right = 48;
  sonne.shadow.camera.top = 48;
  sonne.shadow.camera.bottom = -48;
  sonne.shadow.camera.near = 1;
  sonne.shadow.camera.far = 260;
  sonne.shadow.bias = -0.0006;
  sonne.shadow.normalBias = 0.04;
  scene.add(sonne);
  scene.add(sonne.target);
  scene.fog = new THREE.Fog(0x9fd3f5, 80, 210);
  scene.background = new THREE.Color(0x9fd3f5);

  const HIMMEL = [
    [0.0, 0x0e1a38], [0.18, 0x1c2b55], [0.24, 0xf0a374], [0.31, 0x9fd3f5], [0.5, 0x8ccff7],
    [0.69, 0x9fd3f5], [0.76, 0xf08a60], [0.82, 0x1c2b55], [1.0, 0x0e1a38],
  ].map(([t, f]) => [t, new THREE.Color(f)]);
  const SONNE_TAG = new THREE.Color(0xfff1d6), SONNE_ROT = new THREE.Color(0xffa060), MOND = new THREE.Color(0x9ab0ff);
  const himmelFarbe = new THREE.Color();

  function himmelBei(t) {
    for (let i = 0; i < HIMMEL.length - 1; i++) {
      if (t >= HIMMEL[i][0] && t <= HIMMEL[i + 1][0]) {
        const f = (t - HIMMEL[i][0]) / (HIMMEL[i + 1][0] - HIMMEL[i][0]);
        return himmelFarbe.copy(HIMMEL[i][1]).lerp(HIMMEL[i + 1][1], f);
      }
    }
    return himmelFarbe.copy(HIMMEL[0][1]);
  }

  // Sterne, nur nachts sichtbar
  const sterneMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const sterne = (() => {
    const rng = mulberry32(4711);
    const pos = [];
    for (let i = 0; i < 420; i++) {
      const w = rng() * Math.PI * 2, h = 0.06 + rng() * 0.94, r = Math.sqrt(1 - h * h);
      pos.push(Math.cos(w) * r * 420, h * 420, Math.sin(w) * r * 420);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const p = new THREE.Points(geo, sterneMat);
    p.frustumCulled = false;
    p.visible = false;
    scene.add(p);
    return p;
  })();

  // Laterne des Spielers in der Nacht (nicht bei niedriger Qualität)
  const laterne = new THREE.PointLight(0xffc27a, 0, 17, 1.6);
  scene.add(laterne);

  // Wolken
  const wolkenGeo = (() => {
    const mb = new ModellBauer();
    mb.kugel(4, 0, 0, 0, 0xffffff, 0.55);
    mb.kugel(3, 4, 0.5, 0.5, 0xffffff, 0.6);
    mb.kugel(3.2, -4, 0.3, -0.4, 0xffffff, 0.55);
    mb.kugel(2.4, 1.5, 1.6, -0.8, 0xffffff, 0.7);
    return mb.fertig();
  })();
  const wolkenMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x888888, transparent: true, opacity: 0.92, fog: false });
  const WOLKEN = 26;
  const wolken = new THREE.InstancedMesh(wolkenGeo, wolkenMat, WOLKEN);
  const wolkenDaten = [];
  const rngW = mulberry32(77);
  for (let i = 0; i < WOLKEN; i++) {
    wolkenDaten.push({ x: (rngW() - 0.5) * 700, z: (rngW() - 0.5) * 700, y: 70 + rngW() * 30, s: 1 + rngW() * 1.8, r: rngW() * 6 });
  }
  wolken.frustumCulled = false;
  const WEISS = new THREE.Color(0xffffff);
  scene.add(wolken);
  const _wm = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _wp = new THREE.Vector3(), _ws = new THREE.Vector3();
  const ACHSE_Y = new THREE.Vector3(0, 1, 0);

  // ------------------------------------------------------------ Pflanzen und Rohstoffe
  const VZ = CONFIG.welt.vegetationsZelle;
  const zellenAnz = Math.ceil((2 * W) / VZ);
  const knoten = [];
  const knotenHash = new Map();
  const zellen = new Map(); // key -> {x,z, gruppen: {art: [{...}]}, meshes: {art: InstancedMesh}}
  const hashKey = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;

  function zelleVon(x, z) {
    const cx = clamp(Math.floor((x + W) / VZ), 0, zellenAnz - 1);
    const cz = clamp(Math.floor((z + W) / VZ), 0, zellenAnz - 1);
    const key = cx * 1000 + cz;
    let zl = zellen.get(key);
    if (!zl) {
      zl = { x: -W + (cx + 0.5) * VZ, z: -W + (cz + 0.5) * VZ, gruppen: {}, meshes: {} };
      zellen.set(key, zl);
    }
    return zl;
  }

  function sperrbereich(x, z) {
    if (Math.abs(x) < 52 && Math.abs(z) < 52) return true;
    for (const bg of burgen) if (Math.hypot(x - bg.x, z - bg.z) < burgHalbe(bg.stufe) * 1.45 + 6) return true;
    for (const l of orte.lager) if (Math.hypot(x - l.x, z - l.z) < 10) return true;
    for (const t of orte.truhen) if (Math.hypot(x - t.x, z - t.z) < 3) return true;
    for (const l of orte.lava) if (Math.hypot(x - l.x, z - l.z) < l.flaeche + 2) return true;
    for (const w of orte.wahrzeichen) if (Math.hypot(x - w.x, z - w.z) < w.modell.freiraum) return true;
    return false;
  }

  // Alles, was man nicht sammeln kann, ist reine Deko ohne Kollision
  const istDeko = (art) => !CONFIG.sammeln[art];

  function platziere(art, x, z, rng) {
    const y = hoehe(x, z);
    const s = istDeko(art) ? 0.7 + rng() * 0.8 : 0.75 + rng() * 0.55;
    const rot = rng() * Math.PI * 2;
    const zl = zelleVon(x, z);
    (zl.gruppen[art] ||= []).push({ x, y, z, s, rot, hell: 0.85 + rng() * 0.3 });
  }

  const steilGrenze = {
    laubbaum: 0.75, tanne: 0.9, palme: 0.6, stein: 1.3, goldader: 1.4, beerenbusch: 0.7, gras: 0.6,
    schneetanne: 0.9, eiskristall: 1.2, frostbeere: 0.7, kaktus: 0.7, sandstein: 1.1, duerrgras: 0.7,
    aschebaum: 0.9, obsidian: 1.3, glutbeere: 0.7,
  };
  // Hohe Gewächse: [Höhe der Krone, Radius der Krone]. Sie werfen Schatten, sind weit sichtbar
  // und werden ausgeblendet, wenn sie zwischen Kamera und Figur stehen.
  const KRONE = {
    laubbaum: [3.2, 2.0], tanne: [2.7, 2.0], palme: [4.2, 2.2],
    schneetanne: [2.7, 2.0], kaktus: [1.7, 1.0], aschebaum: [2.6, 1.0],
  };

  // Stumpf eines ausgeblendeten Baums: [Breite, Höhe] als Anteil des ganzen Modells
  const STUMPF = { palme: [0.6, 0.12], kaktus: [0.8, 0.3], aschebaum: [0.7, 0.2] };

  for (const r of REGIONS) {
    for (const res of r.ressourcen) {
      const rng = mulberry32(hashString(`${r.id}_${res.art}`));
      let gesetzt = 0;
      for (let v = 0; v < res.anzahl * 5 && gesetzt < res.anzahl; v++) {
        const ang = rng() * Math.PI * 2, d = Math.sqrt(rng()) * r.radius * 1.05;
        const x = r.x + Math.cos(ang) * d, z = r.z + Math.sin(ang) * d;
        const h = hoehe(x, z);
        if (h < res.hoehe[0] || h > res.hoehe[1]) continue;
        if (dominantesGebiet(x, z) !== r) continue;
        if (Math.hypot(x, z) < 60 || sperrbereich(x, z)) continue;
        if (steigung(x, z) > (steilGrenze[res.art] ?? 0.8)) continue;
        platziere(res.art, x, z, rng);
        gesetzt++;
      }
    }
  }
  for (const res of DORF.ressourcen) {
    const rng = mulberry32(hashString(`dorf_${res.art}`));
    let gesetzt = 0;
    for (let v = 0; v < res.anzahl * 6 && gesetzt < res.anzahl; v++) {
      const ang = rng() * Math.PI * 2, d = res.ring[0] + rng() * (res.ring[1] - res.ring[0]);
      const x = Math.cos(ang) * d, z = Math.sin(ang) * d;
      if (res.art !== 'gras' && sperrbereich(x, z)) continue;
      if (res.art === 'gras' && Math.abs(x) < 47 && Math.abs(z) < 47 && Math.hypot(x, z) < 30) continue;
      if (hoehe(x, z) < 1.2) continue;
      platziere(res.art, x, z, rng);
      gesetzt++;
    }
  }

  const grasMeshes = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _farbe = new THREE.Color();
  for (const zl of zellen.values()) {
    for (const art of Object.keys(zl.gruppen)) {
      const liste = zl.gruppen[art];
      const mesh = new THREE.InstancedMesh(vegetationsModell(art), MAT.vertex, liste.length);
      const istBaum = !!KRONE[art];
      mesh.castShadow = istBaum || (!istDeko(art) && CONFIG.sammeln[art].radius > 0);
      mesh.receiveShadow = !istBaum;
      liste.forEach((d, idx) => {
        _q.setFromAxisAngle(ACHSE_Y, d.rot);
        _p.set(d.x, d.y - 0.1, d.z);
        _s.set(d.s, d.s, d.s);
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(idx, _m);
        _farbe.setScalar(d.hell);
        mesh.setColorAt(idx, _farbe);
        if (!istDeko(art)) {
          const cfg = CONFIG.sammeln[art];
          const k = { art, x: d.x, y: d.y, z: d.z, s: d.s, rot: d.rot, mesh, index: idx, aktiv: true, respawnUm: 0, radius: cfg.radius * d.s, matrix: _m.clone() };
          knoten.push(k);
          const key = hashKey(d.x, d.z);
          let l = knotenHash.get(key);
          if (!l) knotenHash.set(key, (l = []));
          l.push(k);
        }
      });
      mesh.material = pflanzenMaterial(art);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
      zl.meshes[art] = mesh;
      if (istDeko(art)) grasMeshes.push({ mesh, gesamt: liste.length });
    }
  }

  // ------------------------------------------------------------ Wahrzeichen
  const hindernisse = []; // feste Kreise, die alle aufhalten: Wahrzeichen und Lava
  for (const w of orte.wahrzeichen) {
    const mesh = new THREE.Mesh(w.modell.geo, MAT.vertex);
    mesh.position.set(w.x, w.hoehe, w.z);
    // Die offene Seite zeigt zum Dorf, von dort kommt der Spieler
    const ry = Math.atan2(-w.x, -w.z);
    mesh.rotation.y = ry;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    w.mesh = mesh;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (const [lx, lz, kr] of w.modell.kreise) hindernisse.push({ x: w.x + lx * cs + lz * sn, z: w.z - lx * sn + lz * cs, r: kr });
  }
  for (const l of orte.lava) hindernisse.push({ x: l.x, z: l.z, r: l.rand });

  function knotenNahe(x, z, r) {
    const erg = [];
    const x0 = Math.floor((x - r) / 8), x1 = Math.floor((x + r) / 8);
    const z0 = Math.floor((z - r) / 8), z1 = Math.floor((z + r) / 8);
    for (let i = x0; i <= x1; i++) {
      for (let j = z0; j <= z1; j++) {
        const l = knotenHash.get(`${i},${j}`);
        if (l) for (const k of l) if (k.aktiv) erg.push(k);
      }
    }
    return erg;
  }

  const abgebaut = [];
  const versteckt = new THREE.Matrix4().makeScale(0, 0, 0);

  function abbauen(k) {
    if (!k.aktiv) return null;
    k.aktiv = false;
    k.respawnUm = G.zeitGesamt + CONFIG.welt.respawnZeit * (0.8 + Math.random() * 0.4);
    k.mesh.setMatrixAt(k.index, versteckt);
    k.mesh.instanceMatrix.needsUpdate = true;
    abgebaut.push(k);
    const cfg = CONFIG.sammeln[k.art];
    return { rohstoff: cfg.rohstoff, menge: cfg.menge };
  }

  // ------------------------------------------------------------ Bäume vor der Kamera
  // Bäume, die zwischen Kamera und Figur stehen, schrumpfen kurz zu einem Stumpf.
  // So bleibt sichtbar, wo man anstösst: die Kollision gilt weiter.
  let ausgeblendet = new Set();
  const _stumpfQ = new THREE.Quaternion(), _stumpfP = new THREE.Vector3(), _stumpfS = new THREE.Vector3();
  function stumpf(k) {
    if (!k.stumpf) {
      const st = STUMPF[k.art] || [0.5, 0.16];
      _stumpfQ.setFromAxisAngle(ACHSE_Y, k.rot);
      _stumpfP.set(k.x, k.y - 0.1, k.z);
      _stumpfS.set(k.s * st[0], k.s * st[1], k.s * st[0]);
      k.stumpf = new THREE.Matrix4().compose(_stumpfP, _stumpfQ, _stumpfS);
    }
    return k.stumpf;
  }
  function blendeVerdeckendeAus(cam, ziel) {
    const ax = cam.x, ay = cam.y, az = cam.z;
    const bx = ziel.x, by = ziel.y + 1.4, bz = ziel.z;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const laenge2 = dx * dx + dy * dy + dz * dz || 1;
    const laenge = Math.sqrt(laenge2);
    // Das letzte Stück vor der Figur zählt nicht: der Baum, an dem man arbeitet, bleibt sichtbar
    const tMax = Math.max(0, 1 - 1.8 / laenge);
    const neu = new Set();
    const r = laenge / 2 + 3;
    for (const k of knotenNahe((ax + bx) / 2, (az + bz) / 2, r)) {
      const krone = KRONE[k.art];
      if (!krone) continue;
      const kx = k.x, ky = k.y + krone[0] * k.s, kz = k.z;
      const t = clamp(((kx - ax) * dx + (ky - ay) * dy + (kz - az) * dz) / laenge2, 0, tMax);
      const px = ax + dx * t - kx, py = ay + dy * t - ky, pz = az + dz * t - kz;
      const rr = krone[1] * k.s + 0.4;
      if (px * px + py * py + pz * pz < rr * rr) neu.add(k);
    }
    for (const k of ausgeblendet) {
      if (!neu.has(k) && k.aktiv) {
        k.mesh.setMatrixAt(k.index, k.matrix);
        k.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    for (const k of neu) {
      if (!ausgeblendet.has(k)) {
        k.mesh.setMatrixAt(k.index, stumpf(k));
        k.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    ausgeblendet = neu;
  }

  // ------------------------------------------------------------ Qualität und Sichtweite
  let sichtweite = 210;
  let grasAn = true;
  let grasDichte = 1;

  function setzeQualitaet(q) {
    sichtweite = CONFIG.welt.sichtweite[q] ?? 210;
    grasDichte = CONFIG.welt.grasDichte[q] ?? 0.5;
    grasAn = grasDichte > 0;
    for (const g of grasMeshes) g.mesh.count = Math.floor(g.gesamt * grasDichte);
    scene.fog.far = sichtweite;
    scene.fog.near = sichtweite * 0.42;
    const schatten = CONFIG.welt.schattenGroesse[q] ?? 1024;
    sonne.castShadow = schatten > 0;
    if (schatten > 0 && sonne.shadow.mapSize.x !== schatten) {
      sonne.shadow.mapSize.set(schatten, schatten);
      if (sonne.shadow.map) {
        sonne.shadow.map.dispose();
        sonne.shadow.map = null;
      }
    }
    laterne.visible = q !== 'niedrig';
    sichtTimer = 0;
  }

  let sichtTimer = 0;
  function aktualisiereSicht(px, pz) {
    // Was ganz im Nebel liegt, sieht man nicht und wird nicht gezeichnet. Gemessen wird bis zur nächsten Kante
    // des Feldes, dazu kommt der Abstand der Kamera zur Figur.
    const weite = scene.fog.far + CONFIG.spieler.kameraMax;
    const kante = (f, halb) => Math.hypot(Math.max(0, Math.abs(f.x - px) - halb), Math.max(0, Math.abs(f.z - pz) - halb));
    for (const ch of chunks) ch.mesh.visible = kante(ch, (CZ * S) / 2) < weite;
    for (const zl of zellen.values()) {
      const d = kante(zl, VZ / 2);
      for (const art of Object.keys(zl.meshes)) {
        const m = zl.meshes[art];
        if (istDeko(art)) m.visible = grasAn && d < CONFIG.welt.grasSichtweite;
        else if (KRONE[art]) m.visible = d < weite;
        else m.visible = d < Math.min(weite, 170);
      }
    }
    for (const w of orte.wahrzeichen) w.mesh.visible = Math.hypot(w.x - px, w.z - pz) < weite + 10;
  }

  // ------------------------------------------------------------ Tag und Nacht
  let zeit = CONFIG.welt.startZeit;
  const sonnenRichtung = new THREE.Vector3();

  function aktualisiereLicht(ziel) {
    const tag = smoothstep(0.18, 0.28, zeit) * (1 - smoothstep(0.72, 0.82, zeit));
    const azimut = zeit * Math.PI * 2;
    const elev = 0.45 + 0.55 * Math.sin(clamp((zeit - 0.2) / 0.6, 0, 1) * Math.PI) * tag + (1 - tag) * 0.25;
    sonnenRichtung.set(Math.cos(azimut) * 0.9, elev * 1.6, Math.sin(azimut) * 0.6 + 0.3).normalize();
    sonne.position.copy(ziel).addScaledVector(sonnenRichtung, 120);
    sonne.target.position.copy(ziel);
    const daemmerung = Math.max(0, 1 - Math.abs(zeit - 0.25) / 0.06) + Math.max(0, 1 - Math.abs(zeit - 0.76) / 0.06);
    sonne.color.copy(MOND).lerp(SONNE_TAG, tag).lerp(SONNE_ROT, Math.min(1, daemmerung) * 0.6);
    sonne.intensity = 0.55 + 1.15 * tag;
    himmelLicht.intensity = 0.72 + 0.23 * tag;
    himmelLicht.color.setRGB(lerp(0.45, 0.82, tag), lerp(0.55, 0.9, tag), lerp(0.9, 1.0, tag));
    const hf = himmelBei(zeit);
    scene.background.copy(hf);
    scene.fog.color.copy(hf);
    wolkenMat.emissive.setScalar(0.15 + 0.45 * tag);
    const nacht = 1 - tag;
    LEUCHTEN.value = nacht * (0.92 + 0.08 * Math.sin(wasserUniform.value * 7) * Math.sin(wasserUniform.value * 3.1));
    laterne.intensity = nacht * 14;
    laterne.position.set(ziel.x, ziel.y + 3, ziel.z);
    sterne.visible = nacht > 0.05;
    sterneMat.opacity = nacht * 0.9;
    sterne.position.set(ziel.x, 0, ziel.z);
    return tag;
  }

  // ------------------------------------------------------------ Gebiet am Ort
  function gebietAn(x, z) {
    if (hoehe(x, z) < -0.4) return { id: 'meer', name: 'Meer' };
    if (Math.hypot(x - DORF.x, z - DORF.z) < DORF.radius) return DORF;
    return dominantesGebiet(x, z);
  }

  // ------------------------------------------------------------ Update
  let respawnTimer = 0;
  const api = {
    hoehe,
    steigung,
    orte,
    knoten,
    gebietAn,
    abbauen,
    knotenNahe,
    hindernisse,
    setzeQualitaet,
    get zeit() { return zeit; },
    set zeit(v) { zeit = ((v % 1) + 1) % 1; },
    get tageslicht() { return smoothstep(0.18, 0.28, zeit) * (1 - smoothstep(0.72, 0.82, zeit)); },
    halbeGroesse: W,
    hoehenRaster: hoehen,
    rasterV: V,
    rasterS: S,
    sonne,
    farbeAn(x, z, out) {
      const i = clamp(Math.round((x + W) / S), 0, N), j = clamp(Math.round((z + W) / S), 0, N);
      const o = (j * V + i) * 3;
      return out.setRGB(vFarben[o], vFarben[o + 1], vFarben[o + 2]);
    },

    // Nächster sammelbarer Rohstoff in Reichweite
    interaktion(pos) {
      let best = null, bd = CONFIG.spieler.interaktionsReichweite + 1.2;
      for (const k of knotenNahe(pos.x, pos.z, bd)) {
        const d = Math.hypot(k.x - pos.x, k.z - pos.z) - k.radius;
        if (d < bd) { bd = d; best = k; }
      }
      if (!best || bd > CONFIG.spieler.interaktionsReichweite) return null;
      const cfg = CONFIG.sammeln[best.art];
      return {
        dist: bd,
        text: cfg.text,
        ziel: best,
        aktion: () => G.spieler.starteSammeln(best),
      };
    },

    // Schiebt einen Kreis aus Bäumen und Steinen heraus
    kollision(pos, r) {
      for (const k of knotenNahe(pos.x, pos.z, r + 2)) {
        if (k.radius <= 0) continue;
        const dx = pos.x - k.x, dz = pos.z - k.z;
        const d = Math.hypot(dx, dz), min = k.radius + r;
        if (d < min && d > 1e-4) {
          pos.x = k.x + (dx / d) * min;
          pos.z = k.z + (dz / d) * min;
        }
      }
    },

    // Wahrzeichen und Lava halten alle auf: Spieler, Truppen und Gegner
    festeKollision(pos, r) {
      for (const h of hindernisse) {
        const dx = pos.x - h.x, dz = pos.z - h.z, min = h.r + r;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz);
        if (d < min && d > 1e-4) {
          pos.x = h.x + (dx / d) * min;
          pos.z = h.z + (dz / d) * min;
        }
      }
    },

    update(dt, ziel) {
      zeit = (zeit + dt / CONFIG.welt.tagDauer) % 1;
      wasserUniform.value += dt;
      wasser.position.x = Math.round(ziel.x / 20) * 20;
      wasser.position.z = Math.round(ziel.z / 20) * 20;
      aktualisiereLicht(ziel);

      for (let i = 0; i < WOLKEN; i++) {
        const w = wolkenDaten[i];
        w.x += dt * 2.2;
        if (w.x - ziel.x > 380) w.x -= 760;
        if (w.x - ziel.x < -380) w.x += 760;
        if (w.z - ziel.z > 380) w.z -= 760;
        if (w.z - ziel.z < -380) w.z += 760;
        _wq.setFromAxisAngle(ACHSE_Y, w.r);
        _wp.set(w.x, w.y, w.z);
        _ws.set(w.s, w.s, w.s);
        _wm.compose(_wp, _wq, _ws);
        wolken.setMatrixAt(i, _wm);
      }
      wolken.instanceMatrix.needsUpdate = true;
      wolkenMat.color.setHex(0x3c4a78).lerp(WEISS, api.tageslicht);

      sichtTimer -= dt;
      if (sichtTimer <= 0) {
        sichtTimer = 0.3;
        aktualisiereSicht(ziel.x, ziel.z);
      }
      blendeVerdeckendeAus(G.camera.position, ziel);

      respawnTimer -= dt;
      if (respawnTimer <= 0) {
        respawnTimer = 1;
        for (let i = abgebaut.length - 1; i >= 0; i--) {
          const k = abgebaut[i];
          if (G.zeitGesamt >= k.respawnUm && Math.hypot(k.x - ziel.x, k.z - ziel.z) > 14 && !ausgeblendet.has(k)) {
            k.aktiv = true;
            k.mesh.setMatrixAt(k.index, k.matrix);
            k.mesh.instanceMatrix.needsUpdate = true;
            abgebaut.splice(i, 1);
          }
        }
      }
    },
  };
  return api;
}
