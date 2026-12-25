// Wege im Dorf: ein Platz rund ums Rathaus und Pfade zu jeder Haustür. Sie entstehen von selbst und
// passen sich an, sobald gebaut, verschoben oder abgerissen wird. Reine Dekoration ohne Kollision.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { fbm, hash2, lerp } from './hilfe.js';

const Z = CONFIG.dorf.zelle;
const NIVEAU = CONFIG.welt.dorfNiveau;
const FEIN = 0.75; // Kantenlänge der kleinen Dreiecke, aus denen die Wege bestehen
const SAUM = 0.32; // Breite des Randes aus niedergetretenem Gras
const WEIT = 9; // so weit läuft die Dorfstrasse über das Grundstück hinaus

export function erstellePfade(G) {
  const cfg = CONFIG.pfade;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = -1; // vor dem Boden zeichnen, der verdeckte Boden wird dann übersprungen
  G.scene.add(mesh);

  let kennung = '';
  let wege = []; // Linienzüge [{x, z}, ...] vom Platz zur Haustür
  let feld = null; // Abstand zum nächsten Wegrand, negativ = auf dem Weg
  let punkte = 0, ecke = 0;
  let boxen = [];

  const masse = (b) => {
    const [w, d] = CONFIG.gebaeude[b.typ].groesse;
    return b.rot % 2 ? [d, w] : [w, d];
  };

  // ------------------------------------------------------------ Wegsuche auf dem Bauraster
  function sucheWege() {
    const n = G.dorf.grundstueckZellen(), h = (n - 1) / 2;
    const idx = (gx, gz) => (gz + h) * n + gx + h;
    const drin = (gx, gz) => gx >= -h && gz >= -h && gx <= h && gz <= h;
    const belegt = new Uint8Array(n * n);
    boxen = [];
    for (const b of G.state.gebaeude) {
      if (b.typ === 'tor') continue; // Wege führen durch Tore hindurch
      const [w, d] = masse(b);
      for (let x = b.gx; x < b.gx + w; x++) for (let z = b.gz; z < b.gz + d; z++) if (drin(x, z)) belegt[idx(x, z)] = 1;
      boxen.push({ minX: (b.gx - 0.5) * Z, maxX: (b.gx + w - 0.5) * Z, minZ: (b.gz - 0.5) * Z, maxZ: (b.gz + d - 0.5) * Z });
    }

    const rathaus = G.dorf.rathaus();
    const mitte = rathaus ? G.dorf.mitte(rathaus) : { x: 0, z: 0 };
    const netz = new Uint8Array(n * n); // schon vorhandene Wege, neue schliessen sich dort an
    for (let gz = -h; gz <= h; gz++) {
      for (let gx = -h; gx <= h; gx++) {
        const nah = Math.max(Math.abs(gx * Z - mitte.x), Math.abs(gz * Z - mitte.z)) <= 2.1 * Z;
        if (nah && !belegt[idx(gx, gz)]) netz[idx(gx, gz)] = 1;
      }
    }

    // Felder vor der Haustür, die Tür liegt auf der Seite, in die das Gebäude gedreht ist
    const ziele = [];
    for (const b of G.state.gebaeude) {
      if (b.typ === 'mauer' || b.typ === 'rathaus') continue;
      if (b.typ === 'tor') {
        // Der Weg führt durch das Tor und noch ein Stück nach draussen
        const m = G.dorf.mitte(b), quer = b.rot % 2 === 1;
        const v = Math.sign(quer ? m.x - mitte.x : m.z - mitte.z) || 1;
        ziele.push({ m, seiten: [quer ? [b.gx, b.gz, v * 3, 0] : [b.gx, b.gz, 0, v * 3]], breite: cfg.breite, weit: Math.hypot(m.x - mitte.x, m.z - mitte.z) });
        continue;
      }
      const [w, d] = masse(b);
      const mx = b.gx + Math.floor((w - 1) / 2), mz = b.gz + Math.floor((d - 1) / 2);
      const seiten = [[mx, b.gz + d, 0, -1], [b.gx + w, mz, -1, 0], [mx, b.gz - 1, 0, 1], [b.gx - 1, mz, 1, 0]];
      const m = G.dorf.mitte(b);
      ziele.push({ m, seiten: [0, 1, 3, 2].map((k) => seiten[(b.rot + k) % 4]), breite: b.typ === 'wachturm' ? cfg.breite * 0.85 : cfg.breite, weit: Math.hypot(m.x - mitte.x, m.z - mitte.z) });
    }
    ziele.sort((a, b) => a.weit - b.weit);

    // Dijkstra vom Zielfeld zum nächsten vorhandenen Weg. Kleine Raster, eine einfache Liste genügt.
    const kosten = new Float32Array(n * n), her = new Int32Array(n * n);
    function verbinde(gx, gz) {
      if (!drin(gx, gz) || belegt[idx(gx, gz)]) return null;
      kosten.fill(Infinity);
      her.fill(-1);
      kosten[idx(gx, gz)] = 0;
      const offen = [[gx, gz]];
      while (offen.length) {
        let bi = 0;
        for (let i = 1; i < offen.length; i++) if (kosten[idx(...offen[i])] < kosten[idx(...offen[bi])]) bi = i;
        const [x, z] = offen.splice(bi, 1)[0];
        const hier = idx(x, z);
        if (netz[hier]) {
          const zug = [];
          for (let k = hier; k >= 0; k = her[k]) zug.push({ gx: (k % n) - h, gz: Math.floor(k / n) - h });
          return zug;
        }
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((!dx && !dz) || !drin(x + dx, z + dz) || belegt[idx(x + dx, z + dz)]) continue;
            // Nicht schräg zwischen zwei Gebäuden durch
            if (dx && dz && (belegt[idx(x + dx, z)] || belegt[idx(x, z + dz)])) continue;
            const neu = idx(x + dx, z + dz);
            const k = kosten[hier] + (dx && dz ? 1.42 : 1) * (0.9 + hash2(x + dx, z + dz, 5) * 0.4);
            if (k < kosten[neu]) {
              if (kosten[neu] === Infinity) offen.push([x + dx, z + dz]);
              kosten[neu] = k;
              her[neu] = hier;
            }
          }
        }
      }
      return null;
    }

    wege = [];
    const uebernimm = (zug, breite, ende) => {
      for (const p of zug) netz[idx(p.gx, p.gz)] = 1;
      const linie = zug.map((p) => ({ x: p.gx * Z + (hash2(p.gx, p.gz, 11) - 0.5) * 0.9, z: p.gz * Z + (hash2(p.gx, p.gz, 12) - 0.5) * 0.9 }));
      if (ende) linie.push(ende);
      if (linie.length > 1) wege.push({ breite, linie: glaette(linie) });
    };
    // Dorfstrasse nach Süden, wo der Spieler startet
    const sued = verbinde(0, h);
    if (sued) uebernimm(sued, cfg.breite * 1.25, { x: 0.8, z: h * Z + WEIT });
    for (const ziel of ziele) {
      for (const [gx, gz, rx, rz] of ziel.seiten) {
        const zug = verbinde(gx, gz);
        if (!zug) continue;
        uebernimm(zug, ziel.breite, { x: gx * Z + rx * Z * 0.6, z: gz * Z + rz * Z * 0.6 });
        break;
      }
    }
    return { mitte, h };
  }

  // Rundet Ecken ab: jede Strecke wird durch zwei Punkte bei 1/4 und 3/4 ersetzt
  function glaette(l) {
    for (let runde = 0; runde < 2; runde++) {
      const neu = [l[0]];
      for (let i = 0; i < l.length - 1; i++) {
        const a = l[i], b = l[i + 1];
        neu.push({ x: lerp(a.x, b.x, 0.25), z: lerp(a.z, b.z, 0.25) }, { x: lerp(a.x, b.x, 0.75), z: lerp(a.z, b.z, 0.75) });
      }
      neu.push(l[l.length - 1]);
      l = neu;
    }
    return l;
  }

  // ------------------------------------------------------------ Aus Linien wird eine Fläche
  function baueFlaeche({ mitte, h }) {
    ecke = -(h + 0.5) * Z - WEIT - 3;
    punkte = Math.ceil((-2 * ecke) / FEIN) + 1;
    feld = new Float32Array(punkte * punkte).fill(99);
    const px = (i) => ecke + i * FEIN;
    const trage = (minX, maxX, minZ, maxZ, abstand) => {
      const i0 = Math.max(0, Math.floor((minX - ecke) / FEIN)), i1 = Math.min(punkte - 1, Math.ceil((maxX - ecke) / FEIN));
      const j0 = Math.max(0, Math.floor((minZ - ecke) / FEIN)), j1 = Math.min(punkte - 1, Math.ceil((maxZ - ecke) / FEIN));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const o = j * punkte + i;
          feld[o] = Math.min(feld[o], abstand(px(i), px(j)));
        }
      }
    };
    for (const { linie, breite } of wege) {
      const halb = breite / 2, r = halb + 1.8;
      for (let k = 0; k < linie.length - 1; k++) {
        const a = linie[k], b = linie[k + 1];
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
        trage(Math.min(a.x, b.x) - r, Math.max(a.x, b.x) + r, Math.min(a.z, b.z) - r, Math.max(a.z, b.z) + r, (x, z) => {
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
          return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - halb;
        });
      }
    }
    const platz = cfg.platzRadius;
    trage(mitte.x - platz - 2, mitte.x + platz + 2, mitte.z - platz - 2, mitte.z + platz + 2, (x, z) => Math.hypot(x - mitte.x, z - mitte.z) - platz);
    // Unruhiger Rand
    for (let j = 0; j < punkte; j++) {
      for (let i = 0; i < punkte; i++) {
        const o = j * punkte + i;
        if (feld[o] < 3) feld[o] += (fbm(px(i) * 0.35, px(j) * 0.35, 2, 321) - 0.5) * 1.3 + (hash2(i, j, 7) - 0.5) * 0.12;
      }
    }

    const farben = cfg.belag[Math.min(cfg.belag.length, G.dorf.rathausStufe()) - 1].map((f) => new THREE.Color(f));
    // Zuerst kommt der Belag, dann der Saum darunter: so muss auch der nicht doppelt gemalt werden
    const oben = { pos: [], col: [] }, unten = { pos: [], col: [] }, farbe = new THREE.Color();
    const eck = [{}, {}, {}];
    const setze = (k, i, j) => { eck[k].x = px(i); eck[k].z = px(j); eck[k].f = feld[j * punkte + i]; };
    // Zwei Lagen: unten ein breiter Saum aus niedergetretenem Gras, darüber der Belag in wechselnden Tönen
    const schneide = (saat) => {
      farbe.copy(farben[0]).multiplyScalar(0.96 + hash2(saat, 17, 4) * 0.08);
      lage(unten, 0, NIVEAU + 0.03);
      farbe.copy(farben[1]).lerp(farben[2], hash2(saat, saat >> 7, 3)).multiplyScalar(0.95 + hash2(saat, 17, 4) * 0.1);
      lage(oben, -SAUM, NIVEAU + 0.045);
    };
    // Schneidet das Dreieck dort ab, wo das Feld den Grenzwert erreicht. Übrig bleiben ein oder zwei Dreiecke.
    const lage = ({ pos, col }, grenze, y) => {
      const rest = [];
      for (let k = 0; k < 3; k++) {
        const a = eck[k], b = eck[(k + 1) % 3];
        const fa = a.f - grenze, fb = b.f - grenze;
        if (fa <= 0) rest.push([a.x, a.z]);
        if (fa <= 0 !== fb <= 0) {
          const t = fa / (fa - fb);
          rest.push([lerp(a.x, b.x, t), lerp(a.z, b.z, t)]);
        }
      }
      if (rest.length < 3) return;
      for (let k = 1; k < rest.length - 1; k++) {
        for (const p of [rest[0], rest[k], rest[k + 1]]) {
          pos.push(p[0], y, p[1]);
          col.push(farbe.r, farbe.g, farbe.b);
        }
      }
    };
    for (let j = 0; j < punkte - 1; j++) {
      for (let i = 0; i < punkte - 1; i++) {
        const o = j * punkte + i;
        if (feld[o] > 0 && feld[o + 1] > 0 && feld[o + punkte] > 0 && feld[o + punkte + 1] > 0) continue;
        setze(0, i, j); setze(1, i, j + 1); setze(2, i + 1, j); schneide(o * 2);
        setze(0, i + 1, j + 1); setze(1, i + 1, j); setze(2, i, j + 1); schneide(o * 2 + 1);
      }
    }
    const pos = oben.pos.concat(unten.pos), col = oben.col.concat(unten.col);
    mesh.geometry.dispose();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const normalen = new Float32Array(pos.length);
    for (let i = 1; i < normalen.length; i += 3) normalen[i] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(normalen, 3));
    geo.computeBoundingSphere();
    mesh.geometry = geo;
  }

  const api = {
    // Zählt bei jeder Änderung hoch, damit Laternen und Blumen nachziehen können
    stand: 0,

    // Abstand zum nächsten Wegrand, negativ = auf dem Weg
    abstand(x, z) {
      if (!feld) return 99;
      const i = Math.round((x - ecke) / FEIN), j = Math.round((z - ecke) / FEIN);
      return i < 0 || j < 0 || i >= punkte || j >= punkte ? 99 : feld[j * punkte + i];
    },
    // Steht hier ein Gebäude (mit Rand)?
    bebaut(x, z, rand = 0) {
      return boxen.some((b) => x > b.minX - rand && x < b.maxX + rand && z > b.minZ - rand && z < b.maxZ + rand);
    },

    // Plätze für Laternen: abwechselnd links und rechts am Weg, mit Mindestabstand
    laternenPlaetze() {
      const liste = [];
      const versuche = (x, z) => {
        if (api.bebaut(x, z, 0.5) || api.abstand(x, z) < 0.15) return;
        if (liste.some((l) => Math.hypot(l.x - x, l.z - z) < cfg.laternenAbstand)) return;
        liste.push({ x, z, y: NIVEAU });
      };
      const rathaus = G.dorf.rathaus();
      const m = rathaus ? G.dorf.mitte(rathaus) : { x: 0, z: 0 };
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        for (const r of [0.9, 1.6]) versuche(m.x + Math.cos(a) * (cfg.platzRadius + r), m.z + Math.sin(a) * (cfg.platzRadius + r));
      }
      let seite = 1;
      for (const { linie, breite } of wege) {
        for (let k = 1; k < linie.length; k++) {
          const a = linie[k - 1], b = linie[k];
          const l = Math.hypot(b.x - a.x, b.z - a.z);
          if (l < 0.2) continue;
          const vorher = liste.length, ab = breite / 2 + 0.8;
          versuche(b.x - ((b.z - a.z) / l) * ab * seite, b.z + ((b.x - a.x) / l) * ab * seite);
          if (liste.length > vorher) seite = -seite;
        }
      }
      return liste.slice(0, cfg.laternenMax);
    },

    update() {
      const neu = `${G.dorf.grundstueckZellen()};${G.dorf.rathausStufe()};` + G.state.gebaeude.map((b) => `${b.typ},${b.gx},${b.gz},${b.rot}`).join(';');
      if (neu === kennung) return;
      kennung = neu;
      baueFlaeche(sucheWege());
      api.stand++;
    },
  };
  return api;
}
