// Lavaseen und Rauch über dem Krater. Die Orte stehen im Feld "lava" in REGIONS, das Becken formt js/welt.js.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { smoothstep } from './hilfe.js';

const RAUCH = 16;

export function erstelleLava(G) {
  const seen = G.welt.orte.lava;
  const leer = { update() {} };
  if (!seen.length) return leer;

  // Dunkle Kruste mit glühenden Rissen, langsam fliessend
  const uZeit = { value: 0 };
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uZeit = uZeit;
    sh.vertexShader = 'varying vec2 vOrt;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvOrt = (modelMatrix * vec4(position, 1.0)).xz;'
    );
    sh.fragmentShader = `
      varying vec2 vOrt;
      uniform float uZeit;
      vec2 lavaZufall(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 4375.85);
      }
    ` + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 q = vOrt * 0.3 + vec2(sin(uZeit * 0.13), cos(uZeit * 0.11)) * 0.6;
      vec2 feld = floor(q), teil = fract(q);
      float d1 = 8.0, d2 = 8.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 n = vec2(float(i), float(j));
        vec2 o = lavaZufall(feld + n);
        o = 0.5 + 0.38 * sin(uZeit * 0.35 + 6.2831 * o);
        float d = length(n + o - teil);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      float riss = 1.0 - smoothstep(0.02, 0.34, d2 - d1);
      float puls = 0.85 + 0.15 * sin(uZeit * 1.7 + vOrt.x * 0.5 + vOrt.y * 0.3);
      vec3 kruste = vec3(0.13, 0.016, 0.008), glut = vec3(1.0, 0.17, 0.01), hell = vec3(1.0, 0.6, 0.12);
      diffuseColor.rgb = mix(mix(kruste, glut, smoothstep(0.0, 0.75, riss)), hell, smoothstep(0.8, 1.0, riss)) * puls;`
    );
  };
  const meshes = seen.map((l) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(l.flaeche, 28).rotateX(-Math.PI / 2), mat);
    m.position.set(l.x, l.hoehe, l.z);
    G.scene.add(m);
    return m;
  });

  // Lichtschein auf dem Boden ringsum: additiver Ring, viel billiger als echte Lichtquellen
  const scheinMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const scheine = seen.map((l) => {
    const geo = new THREE.RingGeometry(l.rand * 0.5, l.rand + 8, 40, 8).rotateX(-Math.PI / 2);
    const p = geo.attributes.position, farben = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getX(i), p.getZ(i));
      const s = d < l.rand ? smoothstep(l.rand * 0.5, l.rand, d) * 0.8 : (1 - Math.min(1, (d - l.rand) / 8)) ** 2 * 0.8;
      // Der Ring folgt dem Gelände, sonst schwebt er an Hängen
      const y = Math.max(l.hoehe, G.welt.hoehe(l.x + p.getX(i), l.z + p.getZ(i))) - l.hoehe;
      p.setY(i, y + 0.2);
      farben.set([s, s * 0.24, s * 0.03], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    const m = new THREE.Mesh(geo, scheinMat);
    m.position.set(l.x, l.hoehe, l.z);
    m.renderOrder = 1;
    G.scene.add(m);
    return m;
  });

  // Rauchsäule über jedem Krater
  const krater = seen.filter((l) => l.krater);
  const rauchMat = new THREE.MeshLambertMaterial({ color: 0x574c4d, flatShading: true, transparent: true, opacity: 0.88 });
  const rauch = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rauchMat, Math.max(1, krater.length * RAUCH));
  rauch.frustumCulled = false;
  rauch.visible = false;
  G.scene.add(rauch);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _achse = new THREE.Vector3(0.3, 1, 0.2).normalize();

  let brennPause = 0;

  return {
    update(dt, pos) {
      uZeit.value += dt;
      const t = uZeit.value;
      const sicht = (G.scene.fog.far || 200) + 20;
      seen.forEach((l, i) => { scheine[i].visible = meshes[i].visible = Math.hypot(l.x - pos.x, l.z - pos.z) < sicht; });
      scheinMat.opacity = (0.75 - 0.55 * G.welt.tageslicht) * (0.93 + 0.07 * Math.sin(t * 2.3));

      rauch.visible = krater.some((l) => Math.hypot(l.x - pos.x, l.z - pos.z) < sicht + 60);
      if (rauch.visible) {
        krater.forEach((l, k) => {
          for (let i = 0; i < RAUCH; i++) {
            const f = (t * 0.035 + i / RAUCH) % 1; // 0 = Krater, 1 = oben aufgelöst
            const w = i * 2.4 + t * 0.1;
            const gr = (2.2 + f * 8) * Math.min(1, f * 6) * Math.min(1, (1 - f) * 3.5);
            _p.set(l.x + Math.sin(w) * (1.5 + f * 4) + f * f * 26, l.hoehe + 1 + f * 58, l.z + Math.cos(w) * (1.5 + f * 4) + f * f * 9);
            _q.setFromAxisAngle(_achse, w);
            _s.setScalar(Math.max(0.001, gr));
            rauch.setMatrixAt(k * RAUCH + i, _m.compose(_p, _q, _s));
          }
        });
        rauch.instanceMatrix.needsUpdate = true;
      }

      // Zu nah am Ufer: Verbrennung
      brennPause -= dt;
      if (brennPause <= 0 && !G.spieler.tot) {
        for (const l of seen) {
          if (Math.hypot(l.x - pos.x, l.z - pos.z) > l.rand + CONFIG.spieler.radius + CONFIG.lava.hitze) continue;
          brennPause = CONFIG.lava.pause;
          G.ui.schwebeText(pos.x, pos.y + 3.1, pos.z, '🔥 Heiss!', '#ffb060');
          G.spieler.nimmSchaden(CONFIG.lava.schaden);
          break;
        }
      }
    },
  };
}
