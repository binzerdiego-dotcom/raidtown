// Sichtbare Wirkung: Funken und Splitter, Rauch, Schwerthieb, Warnkreise, fallende Bäume, Feuerwerk und Kamerawackeln.
import * as THREE from 'three';
import { MAT, vegetationsModell } from './modelle.js';
import { clamp } from './hilfe.js';

const MAX_FUNKEN = 260;
const MAX_RAUCH = 70;
const LAUB = { schneetanne: [0xf2f7fb, 0xd5e4ee, 0x4f8a72], aschebaum: [0x3a3634, 0x5a524e, 0xff8a3a], palme: [0x6fae3e, 0x4f8f34], tanne: [0x2f6b3c, 0x3f7f48] };
const LAUB_SONST = [0x5fae3e, 0x4a9636, 0x7cc04e];
const FEUERWERK = [[0xffd24a, 0xfff3b0], [0xff5a4a, 0xffb0a0], [0x5fd068, 0xd0ffd4], [0x4f8ef0, 0xc4dcff], [0xd060c0, 0xffd0f4]];

export function erstelleEffekte(G) {
  const scene = G.scene;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _e = new THREE.Euler(), _c = new THREE.Color();

  // Ein Topf voller gleicher Teilchen, alle zusammen brauchen nur einen Draw Call
  function topf(geo, mat, max) {
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.setColorAt(0, _c.set(0xffffff));
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, max, liste: [] };
  }
  const funken = topf(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: 0x222222 }), MAX_FUNKEN);
  const rauch = topf(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.4, depthWrite: false, flatShading: true }), MAX_RAUCH);

  const nah = (x, z, r) => Math.hypot(x - G.camera.position.x, z - G.camera.position.z) < r;

  function aktualisiereTopf(t, dt) {
    const l = t.liste;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.t += dt;
      if (p.t >= p.dauer) { l[i] = l[l.length - 1]; l.pop(); continue; }
      p.vy -= p.schwerkraft * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.boden !== null && p.y < p.boden) { p.y = p.boden; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      p.r += p.dreh * dt;
    }
    t.mesh.visible = l.length > 0;
    t.mesh.count = l.length;
    if (!l.length) return;
    for (let i = 0; i < l.length; i++) {
      const p = l[i];
      const f = p.t / p.dauer;
      const g = p.groesse * (p.waechst ? (0.4 + f * 1.6) * Math.min(1, (1 - f) * 3) : 1 - f * f);
      _p.set(p.x, p.y, p.z);
      _q.setFromEuler(_e.set(p.r, p.r * 0.7, 0));
      _s.setScalar(Math.max(0.001, g));
      t.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      t.mesh.setColorAt(i, _c.setHex(p.farbe));
    }
    t.mesh.instanceMatrix.needsUpdate = true;
    t.mesh.instanceColor.needsUpdate = true;
  }

  // ------------------------------------------------------------ Schwerthieb (Bogen vor der Figur)
  const hiebe = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 1, 20, 1, 0, Math.PI).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    m.visible = false;
    scene.add(m);
    return { m, t: 1, stark: false };
  });
  let hiebNr = 0;

  // ------------------------------------------------------------ Warnkreis für den Wuchtschlag
  const kreise = [];
  function neuerKreis() {
    const gruppe = new THREE.Group();
    const mat = () => new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const rand = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 40).rotateX(-Math.PI / 2), mat());
    const flaeche = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), mat());
    rand.material.opacity = 0.95;
    gruppe.add(rand, flaeche);
    scene.add(gruppe);
    const k = { gruppe, rand, flaeche, t: 0, dauer: 0 };
    kreise.push(k);
    return k;
  }

  // ------------------------------------------------------------ Bäume, die beim Fällen umkippen
  const baeume = [];
  function aktualisiereBaeume(dt) {
    for (let i = baeume.length - 1; i >= 0; i--) {
      const b = baeume[i];
      b.t += dt;
      const f = Math.min(1, b.t / 0.75);
      b.mesh.quaternion.setFromAxisAngle(b.achse, f * f * Math.PI * 0.48).multiply(b.steht);
      if (f >= 1 && !b.liegt) {
        b.liegt = true;
        for (const weit of [1.6, 3.2]) {
          const x = b.k.x + b.rx * weit * b.k.s, z = b.k.z + b.rz * weit * b.k.s;
          effekte.funken(x, G.welt.hoehe(x, z) + 0.5, z, { farben: LAUB[b.k.art] || LAUB_SONST, anzahl: 9, tempo: 2.6, hoch: 3, groesse: 0.2, streuung: 1.2, dauer: 0.8 });
          effekte.staub(x, z, 2, 0.4);
        }
        G.sound.spiele('baumFaellt');
      }
      // Kurz liegen bleiben, dann schrumpfen
      if (b.t > 1) b.mesh.scale.setScalar(Math.max(0.001, b.k.s * (1 - (b.t - 1) / 0.3)));
      if (b.t >= 1.3) {
        scene.remove(b.mesh);
        baeume.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ Feuerwerk
  // Jede Rakete zündet im oberen Teil des Bildes und so nah, dass auch in einer Burg keine Mauer davor steht
  let raketen = 0, raketenTimer = 0;
  function aktualisiereFeuerwerk(dt) {
    if (raketen <= 0) return;
    raketenTimer -= dt;
    if (raketenTimer > 0) return;
    raketenTimer = 0.3 + Math.random() * 0.3;
    raketen--;
    const cam = G.camera;
    _p.set((Math.random() - 0.5) * 1.5, 0.3 + Math.random() * 0.5, 0.5).unproject(cam).sub(cam.position).setLength(9 + Math.random() * 4).add(cam.position);
    _p.y = Math.max(_p.y, G.welt.hoehe(_p.x, _p.z) + 3);
    effekte.funken(_p.x, _p.y, _p.z, {
      farben: FEUERWERK[raketen % FEUERWERK.length], anzahl: 46, tempo: 3.6, hoch: 2.4, groesse: 0.15, dauer: 1.5, schwerkraft: 2.5, streuung: 0.5, boden: null,
    });
    G.sound.spiele('feuerwerk');
  }

  let wackel = 0;

  const effekte = {
    funken(x, y, z, o = {}) {
      if (!nah(x, z, 90)) return;
      const farben = o.farben || [0xffffff];
      const tempo = o.tempo ?? 4;
      const boden = o.boden === undefined ? G.welt.hoehe(x, z) + 0.05 : o.boden;
      let n = o.anzahl ?? 8;
      if (G.einstellungen.qualitaet === 'niedrig') n = Math.ceil(n * 0.6);
      for (let i = 0; i < n; i++) {
        if (funken.liste.length >= MAX_FUNKEN) funken.liste.shift();
        const a = Math.random() * Math.PI * 2, v = tempo * (0.35 + Math.random() * 0.65);
        funken.liste.push({
          x: x + (Math.random() - 0.5) * (o.streuung ?? 0.3), y: y + (Math.random() - 0.5) * 0.3, z: z + (Math.random() - 0.5) * (o.streuung ?? 0.3),
          vx: Math.cos(a) * v, vy: (o.hoch ?? 3) * (0.4 + Math.random() * 0.8), vz: Math.sin(a) * v,
          t: 0, dauer: (o.dauer ?? 0.6) * (0.7 + Math.random() * 0.6), groesse: (o.groesse ?? 0.14) * (0.6 + Math.random() * 0.8),
          farbe: farben[Math.floor(Math.random() * farben.length)], schwerkraft: o.schwerkraft ?? 13, boden, r: Math.random() * 6, dreh: (Math.random() - 0.5) * 14, waechst: false,
        });
      }
    },
    rauch(x, y, z, o = {}) {
      if (rauch.liste.length >= MAX_RAUCH || !nah(x, z, 90)) return;
      rauch.liste.push({
        x, y, z, vx: 0.35 + Math.random() * 0.25, vy: o.hoch ?? 1.1, vz: (Math.random() - 0.5) * 0.3,
        t: 0, dauer: (o.dauer ?? 3.2) * (0.8 + Math.random() * 0.4), groesse: (o.groesse ?? 0.4) * (0.8 + Math.random() * 0.4),
        farbe: o.farbe ?? 0xd8d8d8, schwerkraft: 0, boden: null, r: Math.random() * 6, dreh: 0.4, waechst: true,
      });
    },
    staub(x, z, n = 5, groesse = 0.35) {
      const y = G.welt.hoehe(x, z) + 0.2;
      for (let i = 0; i < n; i++) {
        effekte.rauch(x + (Math.random() - 0.5) * 1.4, y, z + (Math.random() - 0.5) * 1.4, { farbe: 0xc9b48c, groesse, dauer: 0.7, hoch: 0.6 });
      }
    },
    hieb(pos, blick, reichweite, stark) {
      const h = hiebe[hiebNr++ % hiebe.length];
      h.t = 0;
      h.stark = stark;
      h.m.visible = true;
      h.m.position.set(pos.x, pos.y + 1.05, pos.z);
      h.m.rotation.y = blick + Math.PI;
      h.m.scale.setScalar(reichweite);
      h.m.material.color.setHex(stark ? 0xffd24a : 0xffffff);
    },
    warnkreis(x, z, radius, dauer) {
      const k = kreise.find((o) => o.t >= o.dauer) || neuerKreis();
      let y = G.welt.hoehe(x, z);
      for (let i = 0; i < 6; i++) y = Math.max(y, G.welt.hoehe(x + Math.cos(i * 1.05) * radius * 0.7, z + Math.sin(i * 1.05) * radius * 0.7));
      k.gruppe.position.set(x, y + 0.16, z);
      k.gruppe.scale.setScalar(radius);
      k.gruppe.visible = true;
      k.t = 0;
      k.dauer = dauer;
      return k;
    },
    loescheKreise() {
      for (const k of kreise) { k.t = k.dauer; k.gruppe.visible = false; }
    },
    // k: gefällter Baum, von: wo die Figur steht. Der Baum kippt von ihr weg.
    baumFaellt(k, von) {
      const d = Math.hypot(k.x - von.x, k.z - von.z) || 1;
      const rx = (k.x - von.x) / d, rz = (k.z - von.z) / d;
      const mesh = new THREE.Mesh(vegetationsModell(k.art), MAT.vertex);
      mesh.castShadow = true;
      mesh.position.set(k.x, k.y - 0.1, k.z);
      mesh.scale.setScalar(k.s);
      const steht = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), k.rot);
      mesh.quaternion.copy(steht);
      scene.add(mesh);
      baeume.push({ mesh, k, rx, rz, steht, achse: new THREE.Vector3(rz, 0, -rx), t: 0, liegt: false });
    },
    feuerwerk(anzahl) {
      raketen = anzahl;
      raketenTimer = 0.4;
    },
    wackeln(staerke) {
      if (G.einstellungen.wackeln === false) return;
      wackel = Math.max(wackel, staerke);
    },
    // Nach dem Ausrichten der Kamera aufrufen
    kamera(cam, dt) {
      if (wackel <= 0.001) return;
      cam.position.x += (Math.random() - 0.5) * wackel;
      cam.position.y += (Math.random() - 0.5) * wackel;
      cam.rotation.z += (Math.random() - 0.5) * wackel * 0.03;
      wackel *= Math.exp(-dt * 7);
    },
    update(dt) {
      aktualisiereBaeume(dt);
      aktualisiereFeuerwerk(dt);
      aktualisiereTopf(funken, dt);
      aktualisiereTopf(rauch, dt);
      for (const h of hiebe) {
        if (!h.m.visible) continue;
        h.t += dt / (h.stark ? 0.26 : 0.18);
        h.m.material.opacity = clamp((1 - h.t) * (h.stark ? 0.75 : 0.45), 0, 1);
        if (h.t >= 1) h.m.visible = false;
      }
      for (const k of kreise) {
        if (!k.gruppe.visible) continue;
        k.t += dt;
        const f = clamp(k.t / k.dauer, 0, 1);
        k.flaeche.scale.setScalar(Math.max(0.01, f));
        k.flaeche.material.opacity = 0.2 + f * 0.3;
        if (k.t >= k.dauer) k.gruppe.visible = false;
      }
    },
  };
  return effekte;
}
