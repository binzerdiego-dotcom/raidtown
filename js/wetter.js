// Wetter der Gebiete: Schneefall, Sandsturm, Ascheregen. Welches Gebiet welches Wetter hat, steht in REGIONS,
// wie es aussieht, in CONFIG.wetter. Die Teilchen bewegt allein die Grafikkarte, jede Schicht ist ein Draw Call.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { REGIONS } from './regions.js';
import { smoothstep, lerp } from './hilfe.js';

// Die Teilchen füllen einen Quader um die Figur. Wer an einer Seite hinausfliegt, kommt gegenüber wieder herein.
const KASTEN = new THREE.Vector3(56, 30, 56);

function erstelleSchicht(maxAnzahl) {
  const pos = new Float32Array(maxAnzahl * 3), zufall = new Float32Array(maxAnzahl);
  for (let i = 0; i < pos.length; i++) pos[i] = Math.random();
  for (let i = 0; i < maxAnzahl; i++) zufall[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('zufall', new THREE.BufferAttribute(zufall, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uVersatz: { value: new THREE.Vector3() },
      uMitte: { value: new THREE.Vector3() },
      uKasten: { value: KASTEN },
      uZeit: { value: 0 },
      uWirbel: { value: 1 },
      uGroesse: { value: 0.2 },
      uBildhoehe: { value: 700 },
      uFarbe: { value: new THREE.Color() },
      uDeckkraft: { value: 1 },
      uStreck: { value: 1 },
    },
    vertexShader: `
      attribute float zufall;
      uniform vec3 uVersatz, uMitte, uKasten;
      uniform float uZeit, uWirbel, uGroesse, uBildhoehe;
      varying float vAlpha;
      void main() {
        vec3 p = position * uKasten + uVersatz * (0.7 + 0.6 * zufall);
        p.x += sin(uZeit * (0.6 + zufall) + zufall * 40.0) * uWirbel;
        p.z += cos(uZeit * (0.5 + zufall * 0.8) + zufall * 70.0) * uWirbel;
        p = mod(p - uMitte + 0.5 * uKasten, uKasten) - 0.5 * uKasten;
        vec3 rand = abs(p) / (0.5 * uKasten);
        vAlpha = 1.0 - smoothstep(0.75, 1.0, max(rand.x, max(rand.y, rand.z)));
        vec4 mv = viewMatrix * vec4(p + uMitte, 1.0);
        vAlpha *= smoothstep(0.8, 2.5, -mv.z);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uGroesse * (0.6 + 0.8 * zufall) * uBildhoehe * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z), 1.0, 60.0);
      }`,
    fragmentShader: `
      uniform vec3 uFarbe;
      uniform float uDeckkraft, uStreck;
      varying float vAlpha;
      void main() {
        vec2 q = (gl_PointCoord - 0.5) * 2.0;
        q.y *= uStreck;
        float a = (1.0 - smoothstep(0.55, 1.0, length(q))) * vAlpha * uDeckkraft;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uFarbe, a);
        #include <colorspace_fragment>
      }`,
  });
  const punkte = new THREE.Points(geo, mat);
  punkte.frustumCulled = false;
  punkte.visible = false;
  punkte.renderOrder = 5;
  return { punkte, u: mat.uniforms };
}

export function erstelleWetter(G) {
  const cfg = CONFIG.wetter;
  const gebiete = REGIONS.filter((r) => cfg[r.wetter]);
  const maxAnzahl = Math.max(...Object.values(cfg.teilchen));
  const schichten = [];
  for (const r of gebiete) while (schichten.length < cfg[r.wetter].schichten.length) schichten.push(erstelleSchicht(maxAnzahl));
  for (const s of schichten) G.scene.add(s.punkte);

  const himmel = new THREE.Color();
  let art = null;
  let zeit = Math.random() * 100;

  return {
    get art() { return art; },
    staerke: 0,

    // Läuft nach welt.update(): dort werden Himmel und Nebel jedes Bild neu gesetzt, hier nur eingefärbt
    update(dt, ziel) {
      zeit += dt;
      let staerke = 0, neu = null;
      for (const r of gebiete) {
        const s = 1 - smoothstep(r.radius * 0.6, r.radius * 1.02, Math.hypot(ziel.x - r.x, ziel.z - r.z));
        if (s > staerke) { staerke = s; neu = r.wetter; }
      }
      if (neu !== art) {
        art = neu;
        for (const s of schichten) s.u.uVersatz.value.set(0, 0, 0);
      }
      const w = art && cfg[art];
      if (w) {
        const welle = 0.5 + 0.5 * Math.sin((zeit / w.boeen.dauer) * Math.PI * 2) * Math.cos((zeit / w.boeen.dauer) * 2.3);
        staerke *= 1 - w.boeen.stark * (1 - welle);
      }
      this.staerke = staerke;

      const q = G.einstellungen.qualitaet;
      const sicht = CONFIG.welt.sichtweite[q] ?? CONFIG.welt.sichtweite.mittel;
      const nebel = G.scene.fog;
      nebel.far = sicht * lerp(1, w ? w.sicht : 1, staerke);
      nebel.near = sicht * 0.42 * lerp(1, w ? w.sicht * 0.6 : 1, staerke);

      const tag = G.welt.tageslicht;
      if (w) {
        himmel.set(w.himmel).multiplyScalar(lerp(0.07, 1, tag));
        nebel.color.lerp(himmel, w.dunst * staerke);
        G.scene.background.copy(nebel.color);
      }

      const anzahl = cfg.teilchen[q] ?? cfg.teilchen.mittel;
      for (let i = 0; i < schichten.length; i++) {
        const { punkte, u } = schichten[i];
        const s = w && w.schichten[i];
        punkte.visible = !!s && staerke > 0.02;
        if (!punkte.visible) continue;
        punkte.geometry.setDrawRange(0, Math.ceil(anzahl * s.anteil * Math.min(1, staerke * 1.3)));
        u.uVersatz.value.x += s.wind[0] * dt * (0.5 + staerke * 0.7);
        u.uVersatz.value.y += s.wind[1] * dt;
        u.uVersatz.value.z += s.wind[2] * dt * (0.5 + staerke * 0.7);
        u.uMitte.value.set(ziel.x, ziel.y + 6, ziel.z);
        u.uZeit.value = zeit;
        u.uWirbel.value = s.wirbel;
        u.uGroesse.value = s.groesse;
        u.uStreck.value = s.streck || 1;
        u.uDeckkraft.value = s.deckkraft * Math.min(1, staerke * 1.6);
        u.uFarbe.value.set(s.farbe);
        if (!s.gluehen) u.uFarbe.value.multiplyScalar(lerp(0.22, 1, tag));
        u.uBildhoehe.value = G.renderer.domElement.height;
      }
    },
  };
}
