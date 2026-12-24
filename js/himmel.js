// Himmel mit Farbverlauf, Sonne und Mond, dazu die Farbstimmung des ganzen Bildes.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { GLANZ } from './meer.js';
import { clamp, smoothstep } from './hilfe.js';

// Hellt das Bild auf und lässt helle Stellen weich auslaufen, statt sie hart abzuschneiden.
// Muss vor dem ersten Bild laufen. Rechnet für jeden Bildpunkt, deshalb nur einfache Rechenschritte.
export function stelleFarbenEin(renderer) {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
      color *= toneMappingExposure;
      vec3 hell = max( color - 0.6, vec3( 0.0 ) );
      return min( color, vec3( 0.6 ) ) + 0.4 * hell / ( hell + 0.4 );
    }`
  );
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = CONFIG.himmel.helligkeit;
}

// Farbe ganz oben am Himmel im Tageslauf. Am Horizont gilt die Nebelfarbe, damit Land und Himmel verschmelzen.
const ZENIT = [
  [0.0, 0x060c22], [0.18, 0x0d1840], [0.24, 0x5c6cb0], [0.31, 0x3f8fe0], [0.5, 0x2a7fdc],
  [0.69, 0x3f8fe0], [0.76, 0x4d4a90], [0.82, 0x0d1840], [1.0, 0x060c22],
].map(([t, f]) => [t, new THREE.Color(f)]);

export function erstelleHimmel(G) {
  const u = {
    uHorizont: { value: new THREE.Color() },
    uZenit: { value: new THREE.Color() },
    uSonne: { value: new THREE.Vector3(0, 1, 0) },
    uMond: { value: new THREE.Vector3(0, 1, 0) },
    uSchatten: { value: new THREE.Vector3(0, 1, 0) }, // Mitte des Erdschattens auf dem Mond
    uSonneFarbe: { value: new THREE.Color() },
    uSonneAn: { value: 0 },
    uMondAn: { value: 0 },
  };
  // Ringe in Grad über dem Horizont, unten dicht, weil sich die Farbe dort am schnellsten ändert
  const ringe = [-90, -4, 0, 1.5, 4, 7, 11, 16, 22, 29, 38, 50, 66, 90].map((g) => {
    const w = (g * Math.PI) / 180;
    return new THREE.Vector2(Math.max(Math.cos(w), 0), Math.sin(w));
  });
  const kuppel = new THREE.Mesh(
    new THREE.LatheGeometry(ringe, 40),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: u,
      // Die Kuppel dreht sich nur mit der Kamera und liegt immer ganz hinten (Tiefe 1).
      // Verlauf und Schein werden pro Eckpunkt gerechnet, pro Bildpunkt bleiben nur die beiden Scheiben.
      vertexShader: `
        uniform vec3 uHorizont, uZenit, uSonne, uMond, uSonneFarbe;
        uniform float uSonneAn, uMondAn;
        varying vec3 vRichtung, vFarbe;
        vec3 zuBildschirm(vec3 c) {
          return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
        }
        void main() {
          vRichtung = position;
          float frei = smoothstep(0.0, 0.12, position.y);
          vec3 f = mix(uHorizont, uZenit, smoothstep(0.02, 0.62, position.y));
          f += uSonneFarbe * uSonneAn * frei * 0.24 * pow(max(dot(position, uSonne), 0.0), 9.0);
          f += vec3(0.05, 0.068, 0.112) * uMondAn * frei * pow(max(dot(position, uMond), 0.0), 14.0);
          vFarbe = zuBildschirm(f);
          vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: `
        uniform vec3 uSonne, uMond, uSonneFarbe, uSchatten;
        uniform float uSonneAn, uMondAn;
        varying vec3 vRichtung, vFarbe;
        void main() {
          vec3 f = vFarbe;
          if (vRichtung.y > 0.0) {
            vec3 r = normalize(vRichtung);
            float s = dot(r, uSonne), m = dot(r, uMond);
            float frei = min(r.y * 9.0, 1.0);
            if (s > 0.97) {
              float hof = (s - 0.97) / 0.03;
              f += uSonneFarbe * (uSonneAn * frei * 0.4 * hof * hof * hof);
              f = mix(f, vec3(1.0, 0.985, 0.92), uSonneAn * frei * smoothstep(0.99885, 0.9992, s));
            }
            if (m > 0.98) {
              float hof = (m - 0.98) / 0.02;
              f += vec3(0.22, 0.27, 0.4) * (uMondAn * frei * 0.7 * hof * hof * hof);
              // Sichel: heller Kreis, aus dem ein versetzter Kreis ausgeschnitten ist
              float sichel = smoothstep(0.99915, 0.99935, m) * (1.0 - smoothstep(0.99925, 0.99945, dot(r, uSchatten)));
              f = mix(f, vec3(0.97, 0.98, 1.0), uMondAn * frei * sichel);
            }
          }
          // Feines Rauschen gegen sichtbare Farbstufen
          f += (fract(dot(gl_FragCoord.xy, vec2(0.7548776, 0.5698403))) - 0.5) / 255.0;
          gl_FragColor = vec4(f, 1.0);
        }`,
    })
  );
  kuppel.frustumCulled = false;
  kuppel.renderOrder = 50; // nach allen festen Dingen, so werden verdeckte Stellen gar nicht erst berechnet
  G.scene.add(kuppel);

  function zenitBei(t, out) {
    for (let i = 0; i < ZENIT.length - 1; i++) {
      if (t <= ZENIT[i + 1][0]) return out.copy(ZENIT[i][1]).lerp(ZENIT[i + 1][1], (t - ZENIT[i][0]) / (ZENIT[i + 1][0] - ZENIT[i][0]));
    }
    return out.copy(ZENIT[0][1]);
  }

  const flach = new THREE.Vector2(), _seite = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);
  // Stellt eine Scheibe auf die Himmelsrichtung des Lichts und die gewünschte Höhe
  function stelle(out, hoehe) {
    const c = Math.cos(hoehe);
    out.set(flach.x * c, Math.sin(hoehe), flach.y * c);
  }
  const SONNE_HOCH = new THREE.Color(0xfff0c8), SONNE_TIEF = new THREE.Color(0xff9048), MOND_GLANZ = new THREE.Color(0x8fa8e8);

  return {
    // Läuft als Letztes vor dem Zeichnen: Nebelfarbe und Licht stehen dann für dieses Bild fest
    update() {
      const t = G.welt.zeit, tag = G.welt.tageslicht;
      u.uHorizont.value.copy(G.scene.fog.color);
      zenitBei(t, u.uZenit.value);
      // Bei dichtem Nebel verschwindet auch das Blau oben
      const klar = clamp((G.scene.fog.far / (CONFIG.welt.sichtweite[G.einstellungen.qualitaet] ?? 210) - 0.65) / 0.35, 0, 1);
      u.uZenit.value.lerp(u.uHorizont.value, 1 - klar);

      const licht = G.welt.sonne;
      flach.set(licht.position.x - licht.target.position.x, licht.position.z - licht.target.position.z).normalize();
      const sonnenHoehe = Math.sin(((t - 0.21) / 0.58) * Math.PI) * 0.95;
      const nachtLauf = ((t + 0.22) % 1) / 0.44; // 0 = Mondaufgang, 1 = Monduntergang
      stelle(u.uSonne.value, sonnenHoehe);
      stelle(u.uMond.value, 0.16 + Math.sin(clamp(nachtLauf, 0, 1) * Math.PI) * 0.5);
      _seite.crossVectors(u.uMond.value, OBEN).normalize();
      u.uSchatten.value.copy(u.uMond.value).addScaledVector(_seite, 0.021).addScaledVector(OBEN, 0.012).normalize();
      u.uSonneFarbe.value.copy(SONNE_TIEF).lerp(SONNE_HOCH, smoothstep(0.12, 0.55, sonnenHoehe));
      u.uSonneAn.value = smoothstep(-0.02, 0.1, sonnenHoehe) * klar;
      u.uMondAn.value = (1 - tag) * klar;

      GLANZ.himmel.value.copy(G.scene.fog.color);
      // Glitzern auf dem Meer: tagsüber von der Sonne, nachts vom Mond
      GLANZ.richtung.value.copy(tag > 0.5 ? u.uSonne.value : u.uMond.value);
      GLANZ.farbe.value.copy(tag > 0.5 ? u.uSonneFarbe.value : MOND_GLANZ).multiplyScalar(Math.abs(tag - 0.5) * 2 * klar);
    },
  };
}
