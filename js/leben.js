// Lebendiges Dorf: Bewohner gehen umher, arbeiten an Gebäuden und verstecken sich nachts oder bei Gefahr.
// Dazu Rauch aus Schornsteinen und Feuer in den Gegnerlagern. Alles nur Dekoration.
import { CONFIG } from './config.js';
import { erstelleFigur } from './modelle.js';
import { wegfeld, zelleVon, zellenMitte, imRaster } from './wege.js';
import { winkelDiff, lerp } from './hilfe.js';

const KLEIDER = ['dorf0', 'dorf1', 'dorf2', 'dorf3'];

export function erstelleLeben(G) {
  const c = CONFIG.leben;
  const NIVEAU = CONFIG.welt.dorfNiveau;
  const bewohner = [];
  let zaehlTimer = 0;
  let rauchTimer = 0;
  let belegung = null, belegungVersion = -1;

  function anzahl() {
    return Math.min(c.bewohner[G.einstellungen.qualitaet] ?? 5, Math.round(G.dorf.einwohner() * c.proEinwohner));
  }
  const gefahr = () => G.ueberfall.phase !== 'ruhe';
  const muedeOderGefahr = () => gefahr() || G.welt.tageslicht < 0.2;

  function neuerBewohner() {
    const figur = erstelleFigur('bewohner', KLEIDER[bewohner.length % KLEIDER.length]);
    figur.gruppe.scale.setScalar(0.88 + Math.random() * 0.12);
    G.scene.add(figur.gruppe);
    const b = { figur, pos: { x: 0, z: 0 }, blick: 0, zustand: 'drinnen', zeit: Math.random() * 6, ziel: null, feld: null, version: -1, schritt: Math.random() * 6, steht: 0 };
    figur.gruppe.visible = false;
    bewohner.push(b);
    return b;
  }

  // Sucht ein Gebäude und berechnet den Weg dorthin
  function waehleZiel(b) {
    if (belegungVersion !== G.dorf.version) {
      belegung = G.dorf.belegung();
      belegungVersion = G.dorf.version;
    }
    const heim = muedeOderGefahr();
    const kandidaten = G.state.gebaeude.filter((g) => g.stufe > 0 && !CONFIG.gebaeude[g.typ].sperre && g.typ !== 'wachturm' && (!heim || g.typ === 'haus' || g.typ === 'rathaus'));
    const ziel = kandidaten[Math.floor(Math.random() * kandidaten.length)];
    if (!ziel) return;
    b.ziel = ziel;
    b.version = G.dorf.version;
    b.feld = wegfeld(G.dorf.zellen(ziel), belegung, (g) => (g === ziel || g.typ === 'tor' ? 1 : Infinity));
    b.zustand = 'geht';
    b.steht = 0;
  }

  function komm(b) {
    // Aus einem zufälligen Haus oder dem Rathaus treten
    const tueren = G.state.gebaeude.filter((g) => g.stufe > 0 && (g.typ === 'haus' || g.typ === 'rathaus'));
    const g = tueren[Math.floor(Math.random() * tueren.length)];
    if (!g) return;
    const m = G.dorf.mitte(g);
    const tiefe = CONFIG.gebaeude[g.typ].groesse[1] * CONFIG.dorf.zelle / 2 + 0.3;
    const a = (g.rot * Math.PI) / 2;
    b.pos.x = m.x + Math.sin(a) * tiefe;
    b.pos.z = m.z + Math.cos(a) * tiefe;
    b.figur.gruppe.visible = true;
    waehleZiel(b);
  }

  function bewege(b, dt) {
    const g = b.figur.gruppe;
    let geht = false;
    if (b.zustand === 'geht') {
      const eilig = gefahr();
      if (b.version !== G.dorf.version || (muedeOderGefahr() && b.ziel.typ !== 'haus' && b.ziel.typ !== 'rathaus')) waehleZiel(b);
      const tempo = eilig ? c.tempoFlucht : c.tempo;
      if (G.dorf.abstandZu(b.ziel, b.pos) < 0.7) {
        if (muedeOderGefahr()) { b.zustand = 'drinnen'; b.zeit = 2 + Math.random() * 4; g.visible = false; return; }
        b.zustand = 'arbeitet';
        b.zeit = 4 + Math.random() * 7;
        const m = G.dorf.mitte(b.ziel);
        b.blick = Math.atan2(m.x - b.pos.x, m.z - b.pos.z);
      } else {
        const z = zelleVon(b.pos);
        const n = imRaster(z.gx, z.gz) ? b.feld.weiter(z.gx, z.gz) : null;
        const p = n ? zellenMitte(n.gx, n.gz) : G.dorf.mitte(b.ziel);
        const dx = p.x - b.pos.x, dz = p.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
        const vx = b.pos.x, vz = b.pos.z;
        b.pos.x += (dx / d) * tempo * dt;
        b.pos.z += (dz / d) * tempo * dt;
        G.dorf.kollision(b.pos, 0.35);
        b.blick = Math.atan2(dx, dz);
        geht = true;
        b.steht = Math.hypot(b.pos.x - vx, b.pos.z - vz) < tempo * dt * 0.3 ? b.steht + dt : 0;
        // Kein Durchkommen: anderes Ziel suchen, notfalls im nächsten Haus verschwinden
        if (b.steht > 1.5) { b.zustand = 'drinnen'; b.zeit = 1; g.visible = false; return; }
      }
      b.schritt += dt * tempo * 2.6;
    } else {
      b.zeit -= dt;
      if (b.zeit <= 0 || (gefahr() && b.zustand === 'arbeitet')) waehleZiel(b);
      b.schritt += dt * 5;
    }
    const f = b.figur;
    g.position.set(b.pos.x, G.welt.hoehe(b.pos.x, b.pos.z), b.pos.z);
    g.rotation.y += winkelDiff(g.rotation.y, b.blick) * Math.min(1, dt * 8);
    const bein = geht ? Math.sin(b.schritt) * 0.55 : 0;
    f.beinL.rotation.x = lerp(f.beinL.rotation.x, bein, Math.min(1, dt * 10));
    f.beinR.rotation.x = lerp(f.beinR.rotation.x, -bein, Math.min(1, dt * 10));
    f.arm.rotation.x = geht ? -bein * 0.8 : -0.8 - Math.max(0, Math.sin(b.schritt)) * 0.9;
  }

  function rauchen(p) {
    for (const g of G.state.gebaeude) {
      if (g.typ !== 'haus' || g.stufe < 2 || Math.random() < 0.45) continue;
      const m = G.dorf.mitte(g);
      if (Math.hypot(m.x - p.x, m.z - p.z) > 70) continue;
      // Lage des Schornsteins im Haus-Modell (siehe BAUER.haus in modelle.js)
      const w = 3.4 + g.stufe * 0.18, d = 3.0 + g.stufe * 0.12, h = g.stufe >= 3 ? 3.6 : 2.2;
      const lx = w * 0.28, lz = -0.3 - d * 0.2, a = (g.rot * Math.PI) / 2;
      G.effekte.rauch(m.x + lx * Math.cos(a) + lz * Math.sin(a), NIVEAU + h + 2.1, m.z - lx * Math.sin(a) + lz * Math.cos(a));
    }
    for (const l of G.kampf.lager) {
      if (l.besiegt || Math.hypot(l.x - p.x, l.z - p.z) > 60) continue;
      // Das Feuer liegt im Modell bei z = 1.2 und dreht sich mit dem Lager
      const a = l.mesh.rotation.y, x = l.x + Math.sin(a) * 1.2, z = l.z + Math.cos(a) * 1.2;
      G.effekte.rauch(x, l.hoehe + 1, z, { farbe: 0x9a9a9a, groesse: 0.35 });
      G.effekte.funken(x, l.hoehe + 0.8, z, { farben: [0xff8a2a, 0xffd24a], anzahl: 2, tempo: 0.7, hoch: 2.6, groesse: 0.09, dauer: 1, schwerkraft: 1 });
    }
  }

  return {
    bewohner,
    laden() {
      for (const b of bewohner) { b.zustand = 'drinnen'; b.zeit = Math.random() * 4; b.ziel = null; b.figur.gruppe.visible = false; }
      zaehlTimer = 0;
    },
    // p: Mittelpunkt, um den herum etwas zu sehen sein soll (Spieler oder Menükamera)
    update(dt, p) {
      rauchTimer -= dt;
      if (rauchTimer <= 0) {
        rauchTimer = 0.45;
        rauchen(p);
      }
      zaehlTimer -= dt;
      if (zaehlTimer <= 0) {
        zaehlTimer = 2;
        const n = anzahl();
        while (bewohner.length < n) neuerBewohner();
        while (bewohner.length > n) G.scene.remove(bewohner.pop().figur.gruppe);
      }
      const nah = Math.hypot(p.x, p.z) < c.sichtweite;
      for (const b of bewohner) {
        if (!nah) { b.figur.gruppe.visible = false; if (b.zustand !== 'drinnen') { b.zustand = 'drinnen'; b.zeit = Math.random() * 5; } continue; }
        if (b.zustand === 'drinnen') {
          b.zeit -= dt;
          if (b.zeit <= 0 && !muedeOderGefahr()) komm(b);
          continue;
        }
        bewege(b, dt);
      }
    },
  };
}
