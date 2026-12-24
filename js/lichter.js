// Laternen an den Dorfwegen und Fackeln an den Burgtoren. Nachts leuchten sie.
// Der Schein ist nur gemalt (keine echten Lichtquellen), deshalb kostet er auch auf dem Handy fast nichts.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MAT, ModellBauer } from './modelle.js';

const HOEHE = 2.35; // Höhe der Flamme über dem Boden
const _m = new THREE.Matrix4();

function laterneModell() {
  const mb = new ModellBauer();
  mb.zyl(0.16, 0.18, 0, 0, 0, 0x6e7378, 6);
  mb.zyl(0.07, 2.1, 0, 0.1, 0, 0x4a3524, 5);
  mb.box(0.34, 0.06, 0.34, 0, 2.14, 0, 0x2f2a28);
  mb.box(0.24, 0.32, 0.24, 0, 2.2, 0, 0xffe2a0);
  mb.pyr(0.44, 0.24, 0, 2.52, 0, 0x2f2a28);
  return mb.fertig();
}

function fackelModell() {
  const mb = new ModellBauer();
  mb.zyl(0.09, 2.0, 0, 0, 0, 0x5a3f28, 5, 1.2);
  mb.zyl(0.17, 0.26, 0, 1.9, 0, 0x3a3a3e, 6, 1.35);
  mb.kegel(0.17, 0.5, 0, 2.1, 0, 0xffa040, 5);
  return mb.fertig();
}

export function erstelleLichter(G) {
  const max = CONFIG.pfade.laternenMax;
  const u = { uNacht: { value: 0 }, uZeit: { value: 0 }, uBildhoehe: { value: 700 } };

  const laternen = new THREE.InstancedMesh(laterneModell(), MAT.vertex, max);
  laternen.castShadow = true;
  laternen.count = 0;
  laternen.frustumCulled = false;
  G.scene.add(laternen);

  // Zwei Fackeln vor jedem Burgtor
  const fackelOrte = [];
  for (const b of G.kampf.burgen) {
    for (const s of [-1, 1]) {
      const p = b.welt(s * 5.4, b.hs + 2.6);
      fackelOrte.push({ x: p.x, z: p.z, y: G.welt.hoehe(p.x, p.z), burg: b });
    }
  }
  const fackeln = new THREE.InstancedMesh(fackelModell(), MAT.vertex, fackelOrte.length);
  fackelOrte.forEach((o, i) => fackeln.setMatrixAt(i, _m.makeTranslation(o.x, o.y, o.z)));
  fackeln.castShadow = true;
  fackeln.computeBoundingSphere();
  G.scene.add(fackeln);

  // Heller Punkt um die Flamme, immer zur Kamera gedreht
  const anzahl = max + fackelOrte.length;
  const orte = new Float32Array(anzahl * 3);
  const halo = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: u,
    vertexShader: `
      uniform float uZeit, uBildhoehe, uNacht;
      varying float vStark;
      void main() {
        vec4 mv = viewMatrix * vec4(position, 1.0);
        float weit = -mv.z;
        vStark = uNacht * (0.88 + 0.12 * sin(uZeit * 9.0 + position.x * 3.0) * sin(uZeit * 5.3 + position.z)) * (1.0 - smoothstep(110.0, 170.0, weit));
        mv.xyz *= 1.0 - 0.4 / max(weit, 0.8); // etwas vor die Laterne, sonst schneidet sie den Schein ab
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(2.6 * uBildhoehe * projectionMatrix[1][1] * 0.5 / max(weit, 0.5), 2.0, 260.0);
      }`,
    fragmentShader: `
      varying float vStark;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(1.0 - d, 0.0), 2.2) * 0.75 + (1.0 - smoothstep(0.0, 0.16, d)) * 0.6;
        gl_FragColor = vec4(vec3(1.0, 0.68, 0.32) * a * vStark, 1.0);
      }`,
  }));
  halo.geometry.setAttribute('position', new THREE.BufferAttribute(orte, 3));
  halo.frustumCulled = false;
  halo.renderOrder = 6;
  G.scene.add(halo);

  // Lichtkreis am Boden
  const schein = new THREE.InstancedMesh(
    new THREE.CircleGeometry(4.6, 20).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
      uniforms: u,
      vertexShader: `
        varying vec2 vOrt;
        varying float vWeit;
        void main() {
          vOrt = position.xz / 4.6;
          vec4 mv = viewMatrix * instanceMatrix * vec4(position, 1.0);
          vWeit = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uNacht;
        varying vec2 vOrt;
        varying float vWeit;
        void main() {
          float a = pow(max(1.0 - length(vOrt), 0.0), 1.6) * 0.42 * uNacht * (1.0 - smoothstep(70.0, 120.0, vWeit));
          gl_FragColor = vec4(vec3(1.0, 0.62, 0.26) * a, 1.0);
        }`,
    }),
    anzahl
  );
  schein.frustumCulled = false;
  schein.renderOrder = 4;
  G.scene.add(schein);

  let stand = -1;
  function verteile() {
    const plaetze = G.pfade.laternenPlaetze();
    plaetze.forEach((o, i) => laternen.setMatrixAt(i, _m.makeRotationY((o.x * 7 + o.z * 3) % 6).setPosition(o.x, o.y, o.z)));
    laternen.count = plaetze.length;
    laternen.instanceMatrix.needsUpdate = true;
    const alle = [...plaetze, ...fackelOrte];
    alle.forEach((o, i) => {
      orte.set([o.x, o.y + HOEHE, o.z], i * 3);
      schein.setMatrixAt(i, _m.makeTranslation(o.x, o.y + 0.07, o.z));
    });
    halo.geometry.attributes.position.needsUpdate = true;
    halo.geometry.setDrawRange(0, alle.length);
    schein.count = alle.length;
    schein.instanceMatrix.needsUpdate = true;
  }

  return {
    update(dt) {
      if (stand !== G.pfade.stand) {
        stand = G.pfade.stand;
        verteile();
      }
      u.uZeit.value += dt;
      u.uNacht.value = 1 - G.welt.tageslicht;
      u.uBildhoehe.value = G.renderer.domElement.height;
      halo.visible = schein.visible = u.uNacht.value > 0.03;
    },
  };
}
