// Das Meer: flaches Wasser ist türkis und durchsichtig, tiefes dunkelblau. Am Ufer laufen Schaumkronen auf.
import * as THREE from 'three';

// Licht auf dem Wasser, wird in himmel.js gesetzt
export const GLANZ = {
  richtung: { value: new THREE.Vector3(0, 1, 0) },
  farbe: { value: new THREE.Color(0) },
  himmel: { value: new THREE.Color(0) }, // Himmelsfarbe am Horizont, spiegelt sich im Wasser
};

// zeit: gemeinsamer Zeit-Uniform, hoehen: Höhenraster der Insel mit v * v Punkten im Abstand s
export function erstelleMeer({ zeit, hoehen, v, s, halbeGroesse }) {
  // Halbe Genauigkeit reicht und lässt sich auf jedem WebGL2-Gerät weich auslesen
  const daten = new Uint16Array(v * v);
  for (let i = 0; i < daten.length; i++) daten[i] = THREE.DataUtils.toHalfFloat(hoehen[i]);
  const tiefenBild = new THREE.DataTexture(daten, v, v, THREE.RedFormat, THREE.HalfFloatType);
  tiefenBild.minFilter = tiefenBild.magFilter = THREE.LinearFilter;
  tiefenBild.needsUpdate = true;

  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uZeit: zeit,
      uBoden: { value: tiefenBild },
      uRaster: { value: new THREE.Vector3(halbeGroesse, 1 / s, 1 / v) },
      uGlanzRichtung: GLANZ.richtung,
      uGlanzFarbe: GLANZ.farbe,
      uHimmel: GLANZ.himmel,
    });
    sh.vertexShader = 'uniform float uZeit;\nvarying vec3 vWelt;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wpW = modelMatrix * vec4(transformed, 1.0);
      transformed.y += 0.28 * sin(wpW.x * 0.16 + uZeit * 1.3) + 0.22 * sin(wpW.z * 0.21 + uZeit * 0.9)
                     + 0.12 * sin((wpW.x + wpW.z) * 0.37 + uZeit * 2.1);
      vWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
    sh.fragmentShader = `
      uniform float uZeit;
      uniform sampler2D uBoden;
      uniform vec3 uRaster, uGlanzRichtung, uGlanzFarbe, uHimmel;
      varying vec3 vWelt;
    ` + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 rasterOrt = ((vWelt.xz + uRaster.x) * uRaster.y + 0.5) * uRaster.z;
      float grund = any(greaterThan(abs(rasterOrt - 0.5), vec2(0.5))) ? -7.0 : texture2D(uBoden, rasterOrt).r;
      float tiefe = max(vWelt.y - grund, 0.0);
      float tief = smoothstep(0.2, 5.5, tiefe);
      diffuseColor.rgb = mix(vec3(0.16, 0.66, 0.66), vec3(0.035, 0.22, 0.46), tief);
      diffuseColor.a = mix(0.5, 0.9, smoothstep(0.0, 3.0, tiefe));
      // Schaum: ein fester Saum am Ufer und Wellen, die langsam auf den Strand zulaufen. Nur im Flachen.
      float schaum = 0.0;
      if (tiefe < 2.7) {
        float unruhe = sin(vWelt.x * 0.55 + sin(vWelt.z * 0.31) * 2.0) * 0.5 + sin(vWelt.z * 0.63 + sin(vWelt.x * 0.27) * 2.0) * 0.5;
        float saum = 1.0 - smoothstep(0.16, 0.24, tiefe + unruhe * 0.07);
        float welle = fract(tiefe * 0.62 + uZeit * 0.13 + unruhe * 0.13);
        float krone = smoothstep(0.80, 0.84, welle) * (1.0 - smoothstep(0.9, 0.96, welle)) * (1.0 - smoothstep(0.7, 2.6, tiefe));
        schaum = max(saum, krone * 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), schaum);
        diffuseColor.a = mix(diffuseColor.a, 0.92, schaum);
      }`
    ).replace(
      '#include <opaque_fragment>',
      `vec3 blick = normalize(cameraPosition - vWelt);
      vec3 flaeche = cross(dFdx(vWelt), dFdy(vWelt));
      flaeche /= flaeche.y;
      // Kleine Kräusel, damit die Sonnenstrasse in viele Funken zerfällt
      flaeche.xz += 0.05 * vec2(sin(vWelt.x * 2.3 + vWelt.z * 1.1 + uZeit * 1.9), sin(vWelt.z * 2.1 - vWelt.x * 0.9 - uZeit * 1.6));
      flaeche = normalize(flaeche);
      float funke = max(dot(flaeche, normalize(blick + uGlanzRichtung)), 0.0);
      funke *= funke; funke *= funke; funke *= funke; funke *= funke; funke *= funke; funke *= funke; funke *= funke; // hoch 128
      outgoingLight += uGlanzFarbe * (funke * 1.3 * (1.0 - schaum));
      // Flach angeschaut spiegelt das Wasser den Himmel
      float streif = 1.0 - max(dot(flaeche, blick), 0.0);
      streif *= streif;
      outgoingLight = mix(outgoingLight, uHimmel, 0.35 * streif * streif * (1.0 - schaum));
      #include <opaque_fragment>`
    );
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 90, 90).rotateX(-Math.PI / 2), mat);
  mesh.position.y = -0.15;
  return mesh;
}
