// Kleine Effekte: Späne, Funken, Staub, Rauch, Feuerwerk und fallende Bäume.
// Alle Teilchen stecken in einem einzigen InstancedMesh und kosten zusammen nur einen Draw Call.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MAT, F, vegetationsModell } from './modelle.js';

// anzahl, farben, tempo (seitlich), hoch (nach oben), fall (Schwerkraft), groesse [min, max], dauer, wachsen (Rauch wird grösser)
const ARTEN = {
  holz: { anzahl: 5, farben: [F.holz, F.holzHell, F.holzDunkel], tempo: 2.6, hoch: 3, fall: 11, groesse: [0.07, 0.15], dauer: 0.6 },
  stein: { anzahl: 5, farben: [F.stein, F.steinHell, F.steinDunkel], tempo: 2.8, hoch: 3, fall: 12, groesse: [0.07, 0.15], dauer: 0.6 },
  gold: { anzahl: 6, farben: [F.gold, F.feuerGelb], tempo: 2.4, hoch: 3.6, fall: 10, groesse: [0.07, 0.14], dauer: 0.7 },
  nahrung: { anzahl: 5, farben: [F.beere, F.gruen, F.gruenHell], tempo: 1.8, hoch: 2.4, fall: 8, groesse: [0.06, 0.12], dauer: 0.6 },
  laub: { anzahl: 16, farben: [F.gruen, F.gruenHell, F.gruenDunkel], tempo: 3, hoch: 2.4, fall: 5, groesse: [0.12, 0.26], dauer: 0.9, streu: 1.2 },
  bruch: { anzahl: 14, farben: [F.stein, F.steinDunkel, F.steinHell], tempo: 3.6, hoch: 4, fall: 13, groesse: [0.12, 0.28], dauer: 0.8, streu: 0.5 },
  treffer: { anzahl: 6, farben: [0xfff0b0, 0xffd24a, 0xffffff], tempo: 3.4, hoch: 2.2, fall: 7, groesse: [0.06, 0.13], dauer: 0.35 },
  getroffen: { anzahl: 6, farben: [0xff7a5a, 0xffb08a, 0xffffff], tempo: 3, hoch: 2.2, fall: 7, groesse: [0.06, 0.12], dauer: 0.35 },
  puff: { anzahl: 9, farben: [0xe6e0d2, 0xcfc8b8], tempo: 1.6, hoch: 1.6, fall: -0.4, groesse: [0.2, 0.4], dauer: 0.7, streu: 0.3, wachsen: true },
  staub: { anzahl: 2, farben: [0xcdbb90, 0xbfae86], tempo: 0.6, hoch: 0.7, fall: -0.2, groesse: [0.1, 0.2], dauer: 0.45, wachsen: true },
  bauen: { anzahl: 16, farben: [0xd8c79c, 0xc7b68c, F.holzHell], tempo: 3, hoch: 1.8, fall: 0.6, groesse: [0.2, 0.42], dauer: 0.8, streu: 1.6, wachsen: true },
  fertig: { anzahl: 26, farben: [F.gold, 0xffffff, 0x7cc95a, 0x4f8ef0], tempo: 3.6, hoch: 6.5, fall: 9, groesse: [0.1, 0.2], dauer: 1.2, streu: 1.4 },
  torKaputt: { anzahl: 46, farben: [F.holz, F.holzDunkel, F.holzHell, F.eisen], tempo: 7, hoch: 6, fall: 13, groesse: [0.14, 0.42], dauer: 1.3, streu: 2 },
  wucht: { anzahl: 26, farben: [0xcdbb90, 0x9a8a6a, 0xe6d8b0], tempo: 6, hoch: 3, fall: 7, groesse: [0.14, 0.32], dauer: 0.7, streu: 1.2 },
  rauch: { anzahl: 1, farben: [0xd9d9d9, 0xc4c4c4, 0xb2b2b2], tempo: 0.25, hoch: 1.3, fall: -0.15, groesse: [0.16, 0.26], dauer: 2.4, wachsen: true },
  glut: { anzahl: 1, farben: [F.feuer, F.feuerGelb], tempo: 0.4, hoch: 1.8, fall: -0.5, groesse: [0.05, 0.1], dauer: 0.9 },
  feuerwerk: { anzahl: 42, farben: [F.gold, 0xff6b5a, 0x5fd068, 0x4f8ef0, 0xffffff, 0xd060c0], tempo: 9, hoch: 5, fall: 6, groesse: [0.14, 0.28], dauer: 1.4 },
};

export function erstelleEffekte(G) {
  const MAX = Math.max(...Object.values(CONFIG.effekte.max));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: 0x222222 }), MAX);
  mesh.frustumCulled = false;
  mesh.count = 0;
  G.scene.add(mesh);
  const weiss = new THREE.Color(0xffffff);
  mesh.setColorAt(0, weiss);

  let grenze = CONFIG.effekte.max.mittel;
  const teile = [];
  const farbe = new THREE.Color();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  const zufall = (a, b) => a + Math.random() * (b - a);

  // Lässt an einer Stelle Teilchen fliegen. faktor verändert nur die Anzahl.
  function stoss(art, x, y, z, faktor = 1) {
    const a = ARTEN[art];
    if (!a) return;
    const k = G.camera.position;
    if (Math.hypot(k.x - x, k.z - z) > CONFIG.effekte.sichtweite) return;
    const n = Math.max(1, Math.round(a.anzahl * faktor));
    for (let i = 0; i < n && teile.length < grenze; i++) {
      const w = Math.random() * Math.PI * 2, t = a.tempo * Math.sqrt(Math.random());
      const st = a.streu ? a.streu * Math.sqrt(Math.random()) : 0;
      teile.push({
        x: x + Math.cos(w) * st, y: y + (a.streu ? Math.random() * 0.4 : 0), z: z + Math.sin(w) * st,
        vx: Math.cos(w) * t, vy: a.hoch * zufall(0.5, 1), vz: Math.sin(w) * t,
        fall: a.fall, g: zufall(a.groesse[0], a.groesse[1]), t: 0, dauer: a.dauer * zufall(0.7, 1.15),
        wachsen: !!a.wachsen, rx: Math.random() * 6, ry: Math.random() * 6, dreh: zufall(-9, 9) * (a.wachsen ? 0.15 : 1),
        farbe: a.farben[Math.floor(Math.random() * a.farben.length)], boden: null,
      });
    }
  }

  function aktualisiereTeile(dt) {
    let n = 0;
    for (let i = teile.length - 1; i >= 0; i--) {
      const p = teile[i];
      p.t += dt;
      if (p.t >= p.dauer) {
        teile[i] = teile[teile.length - 1];
        teile.pop();
      }
    }
    for (const p of teile) {
      p.vy -= p.fall * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.fall > 0 && p.vy < 0) {
        if (p.boden === null) p.boden = G.welt.hoehe(p.x, p.z) + 0.05;
        // Auf erhöhten Böden (Burghof, Rathausplatz) fällt das Teilchen einfach weiter bis zum Gelände
        if (p.y < p.boden) { p.y = p.boden; p.vy = 0; p.vx *= 0.7; p.vz *= 0.7; p.dreh = 0; }
      }
      p.rx += p.dreh * dt; p.ry += p.dreh * 0.7 * dt;
      const f = p.t / p.dauer;
      const g = p.g * (p.wachsen ? (0.5 + f * 1.6) * Math.min(1, (1 - f) * 3) : Math.min(1, (1 - f) * 2.5));
      _q.setFromEuler(_e.set(p.rx, p.ry, 0));
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(g, g, g));
      mesh.setMatrixAt(n, _m);
      mesh.setColorAt(n, farbe.set(p.farbe));
      n++;
    }
    mesh.count = n;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------ Fallende Bäume
  const baeume = [];
  function baumFaellt(k, vonX, vonZ) {
    const m = new THREE.Mesh(vegetationsModell(k.art), MAT.vertex);
    m.castShadow = true;
    m.scale.setScalar(k.s);
    m.position.set(k.x, k.y - 0.1, k.z);
    G.scene.add(m);
    // Kippt vom Spieler weg: Drehachse steht quer zur Fallrichtung
    const w = Math.atan2(k.x - vonX, k.z - vonZ);
    const achse = new THREE.Vector3(Math.cos(w), 0, -Math.sin(w));
    baeume.push({ m, achse, start: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), k.rot), t: 0, w, k, gelandet: false });
  }
  function aktualisiereBaeume(dt) {
    for (let i = baeume.length - 1; i >= 0; i--) {
      const b = baeume[i];
      b.t += dt;
      const f = Math.min(1, b.t / 0.75);
      b.m.quaternion.setFromAxisAngle(b.achse, f * f * Math.PI * 0.49).multiply(b.start);
      if (f >= 1 && !b.gelandet) {
        b.gelandet = true;
        for (const l of [1.5, 3.2]) stoss('laub', b.k.x + Math.sin(b.w) * l * b.k.s, b.k.y + 0.6, b.k.z + Math.cos(b.w) * l * b.k.s, 0.6);
        G.sound.spiele('baumFaellt');
      }
      if (b.t > 1.0) b.m.scale.setScalar(Math.max(0.001, b.k.s * (1 - (b.t - 1.0) / 0.25)));
      if (b.t > 1.25) {
        G.scene.remove(b.m);
        baeume.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ Rauch und Glut an festen Stellen
  let quellenTimer = 0;
  function aktualisiereQuellen(dt) {
    quellenTimer -= dt;
    if (quellenTimer > 0) return;
    quellenTimer = 0.28;
    if (teile.length > grenze * 0.6) return;
    for (const q of G.dorf.rauchStellen()) if (Math.random() < 0.45) stoss('rauch', q.x, q.y, q.z);
    for (const l of G.kampf.lager) {
      if (l.besiegt) continue;
      const w = l.mesh.rotation.y;
      const x = l.x + Math.sin(w) * 1.2, z = l.z + Math.cos(w) * 1.2;
      stoss('glut', x, l.hoehe + 0.7, z);
      if (Math.random() < 0.4) stoss('rauch', x, l.hoehe + 1.1, z);
    }
  }

  // ------------------------------------------------------------ Feuerwerk
  let raketen = 0, raketenTimer = 0, raketenOrt = null;
  function aktualisiereFeuerwerk(dt) {
    if (raketen <= 0) return;
    raketenTimer -= dt;
    if (raketenTimer > 0) return;
    raketenTimer = 0.32 + Math.random() * 0.25;
    raketen--;
    stoss('feuerwerk', raketenOrt.x + zufall(-9, 9), raketenOrt.y + zufall(9, 15), raketenOrt.z + zufall(-9, 9));
    G.sound.spiele('feuerwerk');
  }

  return {
    stoss,
    baumFaellt,
    feuerwerk(x, y, z, anzahl = 7) {
      raketenOrt = { x, y, z };
      raketen = anzahl;
      raketenTimer = 0;
    },
    setzeQualitaet(q) { grenze = CONFIG.effekte.max[q] ?? CONFIG.effekte.max.mittel; },
    leeren() {
      teile.length = 0;
      raketen = 0;
      for (const b of baeume) G.scene.remove(b.m);
      baeume.length = 0;
      mesh.count = 0;
    },
    update(dt) {
      aktualisiereQuellen(dt);
      aktualisiereFeuerwerk(dt);
      aktualisiereBaeume(dt);
      aktualisiereTeile(dt);
    },
  };
}
