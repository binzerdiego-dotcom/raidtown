// Dorfbewohner: laufen tagsüber zwischen den Gebäuden umher, helfen auf Baustellen,
// gehen nachts nach Hause und verstecken sich bei Überfällen. Reine Zierde, ohne Einfluss auf das Spiel.
import { CONFIG } from './config.js';
import { erstelleFigur } from './modelle.js';
import { lerp, winkelDiff } from './hilfe.js';

export function erstelleBewohner(G) {
  const cfg = CONFIG.bewohner;
  const leute = [];
  let max = cfg.max.mittel;
  let zaehlTimer = 0;

  function neuerBewohner(i) {
    const figur = erstelleFigur('bewohner', `dorf${i % 3}`);
    figur.gruppe.scale.setScalar(0.92);
    G.scene.add(figur.gruppe);
    const p = G.dorf.vorDerTuer(G.dorf.rathaus());
    leute.push({ figur, pos: { x: p.x, z: p.z }, blick: Math.random() * 6, ziel: null, haus: null, warten: Math.random() * 3, schritt: Math.random() * 6, drin: false, arbeitet: false, weg: null, wegTimer: 0, tempo: cfg.tempo * (0.85 + Math.random() * 0.3) });
  }
  function entferne(b) {
    G.scene.remove(b.figur.gruppe);
  }

  // Tagsüber zu irgendeinem Gebäude (am liebsten zu einer Baustelle), sonst nach Hause
  function neuesZiel(b, nachHause) {
    const alle = G.state.gebaeude.filter((g) => g.typ !== 'mauer' && g.typ !== 'tor');
    let wahl;
    if (nachHause) {
      const haeuser = alle.filter((g) => (g.typ === 'haus' || g.typ === 'rathaus') && g.stufe > 0);
      wahl = haeuser[Math.floor(Math.random() * haeuser.length)];
    } else {
      const baustellen = alle.filter((g) => g.bauEnde);
      const l = baustellen.length && Math.random() < 0.6 ? baustellen : alle;
      wahl = l[Math.floor(Math.random() * l.length)];
    }
    if (!wahl) return;
    b.haus = wahl;
    b.ziel = G.dorf.vorDerTuer(wahl);
    b.weg = null;
    b.nachHause = nachHause;
  }

  function aktualisiere(b, dt, verstecken) {
    const g = b.figur.gruppe;
    if (b.drin) {
      if (verstecken) return;
      b.warten -= dt;
      if (b.warten > 0) return;
      b.drin = false;
      g.visible = true;
      neuesZiel(b, false);
    }
    if (verstecken && !b.nachHause) neuesZiel(b, true);

    let bewegt = false;
    b.arbeitet = false;
    const tempo = G.ueberfall.laeuft() ? cfg.tempoFlucht : b.tempo;
    if (b.ziel) {
      b.wegTimer -= dt;
      if (!b.weg || b.wegTimer <= 0 || Math.hypot(b.weg.x - b.pos.x, b.weg.z - b.pos.z) < 0.4) {
        b.weg = G.dorf.weg(b.pos, b.ziel, 'eigen');
        b.wegTimer = 0.8;
      }
      const dx = b.weg.x - b.pos.x, dz = b.weg.z - b.pos.z, d = Math.hypot(dx, dz);
      if (Math.hypot(b.ziel.x - b.pos.x, b.ziel.z - b.pos.z) < 0.5) {
        b.ziel = null;
        b.warten = 3 + Math.random() * 6;
        b.blick = Math.atan2(b.haus ? G.dorf.mitte(b.haus).x - b.pos.x : dx, b.haus ? G.dorf.mitte(b.haus).z - b.pos.z : dz);
        if (b.nachHause) {
          b.nachHause = false;
          b.drin = true;
          b.warten = Math.random() * 5;
          g.visible = false;
          return;
        }
      } else if (d > 0.01) {
        const s = Math.min(d, tempo * dt);
        b.pos.x += (dx / d) * s;
        b.pos.z += (dz / d) * s;
        b.blick = Math.atan2(dx, dz);
        bewegt = true;
      }
    } else {
      b.warten -= dt;
      b.arbeitet = !!b.haus?.bauEnde;
      if (b.warten <= 0 && !b.arbeitet) neuesZiel(b, false);
      if (b.haus && !G.state.gebaeude.includes(b.haus)) { b.haus = null; b.warten = 0; }
    }

    const y = G.welt.hoehe(b.pos.x, b.pos.z);
    b.schritt += dt * (bewegt ? tempo * 3 : 7);
    g.position.set(b.pos.x, y, b.pos.z);
    g.rotation.y += winkelDiff(g.rotation.y, b.blick) * Math.min(1, dt * 8);
    const f = b.figur, k = Math.min(1, dt * 12);
    const bein = bewegt ? Math.sin(b.schritt) * 0.6 : 0;
    f.beinL.rotation.x = lerp(f.beinL.rotation.x, bein, k);
    f.beinR.rotation.x = lerp(f.beinR.rotation.x, -bein, k);
    f.arm.rotation.x = b.arbeitet ? -1.1 + Math.sin(b.schritt) * 0.9 : lerp(f.arm.rotation.x, -bein * 0.6, k);
    f.koerper.position.y = bewegt ? Math.abs(Math.sin(b.schritt)) * 0.05 : 0;
  }

  return {
    leute,
    setzeQualitaet(q) { max = cfg.max[q] ?? cfg.max.mittel; zaehlTimer = 0; },
    laden() {
      for (const b of leute) entferne(b);
      leute.length = 0;
      zaehlTimer = 0;
    },
    update(dt, mitte) {
      zaehlTimer -= dt;
      if (zaehlTimer <= 0) {
        zaehlTimer = 2;
        const soll = Math.min(max, Math.max(1, Math.floor(G.dorf.einwohner() * cfg.proEinwohner)));
        while (leute.length < soll) neuerBewohner(leute.length);
        while (leute.length > soll) entferne(leute.pop());
      }
      const nah = Math.hypot(mitte.x, mitte.z) < cfg.sichtweite;
      const verstecken = G.welt.tageslicht < 0.25 || G.ueberfall.laeuft();
      for (const b of leute) {
        if (!nah) { b.figur.gruppe.visible = false; continue; }
        if (!b.drin) b.figur.gruppe.visible = true;
        aktualisiere(b, dt, verstecken);
      }
    },
  };
}
