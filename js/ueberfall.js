// Nächtliche Überfälle: Banditen ziehen zum Rathaus, stehlen Rohstoffe und fliehen damit.
// Mauern halten sie auf, Wachtürme schiessen auf sie. Gebäude nehmen nie dauerhaft Schaden.
// Ein laufender Überfall steht im Spielstand (ueberfall.laufend) und geht nach dem Neuladen weiter.
import * as THREE from 'three';
import { CONFIG, ROHSTOFFE, ROHSTOFF_SYMBOL } from './config.js';
import { wegfeld, zelleVon, zellenMitte, imRaster } from './wege.js';
import { zahl, himmelsrichtung } from './hilfe.js';

export function erstelleUeberfall(G) {
  const c = CONFIG.ueberfall;
  const NIVEAU = CONFIG.welt.dorfNiveau;
  let phase = 'ruhe'; // ruhe, warnung, kampf
  let timer = 0;
  let letzteZeit = 0;
  let banditen = [];
  let nochZuKommen = [];
  let start = { x: 0, z: 0 };
  let herkunft = '';
  let gestohlen = 0;
  let entkommen = {};
  let feldHin = null, feldWeg = null, feldVersion = -1;
  const mauern = new Map(); // Gebäude-id -> Ziel-Objekt, auf das Banditen einschlagen
  const tuerme = new Map(); // Gebäude-id -> { cd }

  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const amDorf = (p, r) => Math.hypot(p.x, p.z) < r;
  const erobert = () => G.kampf.burgen.filter((b) => b.erobert).length;

  // ------------------------------------------------------------ Wege
  const istMauer = (b) => b.typ === 'mauer' && b.stufe > 0;
  function kosten(b) {
    if (!istMauer(b)) return Infinity;
    // So teuer, dass jeder Umweg um das Dorf günstiger ist: Mauern fallen nur, wenn es keine Lücke gibt
    return G.dorf.istGebrochen(b) ? 1 : 70 + b.stufe * 5;
  }
  function aktualisiereFelder() {
    if (feldVersion === G.dorf.version) return;
    feldVersion = G.dorf.version;
    const belegung = G.dorf.belegung();
    const rathaus = G.dorf.rathaus();
    feldHin = { feld: wegfeld(G.dorf.zellen(rathaus), belegung, (b) => (b === rathaus ? 1 : kosten(b))), belegung };
    const aus = zelleVon({ x: start.x * 0.72, z: start.z * 0.72 });
    const grenze = (CONFIG.dorf.grundstueck[CONFIG.dorf.grundstueck.length - 1] - 1) / 2 + 2;
    const ausgang = { gx: Math.max(-grenze, Math.min(grenze, aus.gx)), gz: Math.max(-grenze, Math.min(grenze, aus.gz)) };
    feldWeg = { feld: wegfeld([ausgang], belegung, kosten), belegung };
  }

  function freiesFeldNeben(feld, z, pos) {
    let best = null, bd = Infinity;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const f = { gx: z.gx + dx, gz: z.gz + dz };
        if (!feld.erreichbar(f.gx, f.gz)) continue;
        const d = dist(zellenMitte(f.gx, f.gz), pos);
        if (d < bd) { bd = d; best = f; }
      }
    }
    return best;
  }

  // Nächstes Feld auf dem Weg. Liefert auch die Mauer, die dort noch steht.
  function schritt(e) {
    aktualisiereFelder();
    const u = e.ueberfall;
    // Wer auf der Flucht den Dorfrand erreicht hat, läuft geradeaus weiter
    if (u.draussen) return { punkt: start };
    const { feld, belegung } = u.flieht ? feldWeg : feldHin;
    const z = zelleVon(e.pos);
    if (!imRaster(z.gx, z.gz)) {
      u.draussen = u.flieht;
      return { punkt: u.flieht ? start : { x: 0, z: 0 } };
    }
    // Steht er am Rand eines Gebäudefelds, geht es über das nächste freie Feld weiter
    const n = feld.erreichbar(z.gx, z.gz) ? feld.weiter(z.gx, z.gz) : freiesFeldNeben(feld, z, e.pos);
    if (!n) {
      u.draussen = u.flieht;
      return { punkt: u.flieht ? start : { x: 0, z: 0 } };
    }
    const b = belegung.get(`${n.gx},${n.gz}`);
    return { punkt: zellenMitte(n.gx, n.gz), mauer: b && istMauer(b) && !G.dorf.istGebrochen(b) ? b : null };
  }

  function mauerZiel(b) {
    let m = mauern.get(b.id);
    if (!m) {
      const p = G.dorf.mitte(b);
      const leben = c.mauerLeben[b.stufe - 1];
      m = {
        kategorie: 'mauer', radius: 1.5, istTor: true, id: b.id,
        pos: new THREE.Vector3(p.x, NIVEAU + 1.2, p.z), leben, maxLeben: leben,
        lebendig() { return this.leben > 0 && G.state.gebaeude.includes(b); },
        treffen(n) {
          if (this.leben <= 0) return;
          this.leben -= n;
          G.effekte.funken(this.pos.x, this.pos.y, this.pos.z, { farben: b.stufe >= 3 ? [0xa2a6aa, 0x6e7378] : [0x9b6a3c, 0xc89a62], anzahl: 4, tempo: 3, hoch: 2.5 });
          if (dist(this.pos, G.spieler.pos) < 45) G.sound.spiele('stein');
          if (this.leben > 0) return;
          this.leben = 0;
          G.dorf.brecheMauer(b);
          G.effekte.staub(this.pos.x, this.pos.z, 6, 0.8);
          if (dist(this.pos, G.spieler.pos) < 60) G.sound.spiele('torKaputt');
        },
      };
      mauern.set(b.id, m);
    }
    return m;
  }

  // ------------------------------------------------------------ Ablauf
  function waehleStart() {
    for (let v = 0; v < 40; v++) {
      const a = Math.random() * Math.PI * 2;
      const x = Math.sin(a) * c.startAbstand, z = Math.cos(a) * c.startAbstand;
      if (G.welt.hoehe(x, z) < 1) continue;
      start = { x, z };
      herkunft = himmelsrichtung(x, z);
      return;
    }
    start = { x: 0, z: c.startAbstand };
    herkunft = 'Süden';
  }

  function warne() {
    phase = 'warnung';
    timer = c.warnung;
    waehleStart();
    feldVersion = -1;
    G.ui.grosseMeldung('Überfall droht!', `Banditen nähern sich aus dem ${herkunft}. Sie wollen deine Vorräte stehlen.`);
    G.sound.spiele('horn');
  }

  function beginne() {
    phase = 'kampf';
    timer = c.hoechstdauer;
    gestohlen = 0;
    entkommen = {};
    const rs = G.dorf.rathausStufe();
    const n = Math.round(c.anzahl + c.anzahlProRathaus * (rs - 1) + c.anzahlProBurg * erobert() + CONFIG.herausforderung.banditenProRuhm * G.kampf.ruhm());
    nochZuKommen = [];
    for (let i = 0; i < n; i++) nochZuKommen.push({ typ: c.typen[i % c.typen.length], in: i * 0.7 });
    G.ui.toast('⚔️ Der Überfall hat begonnen!', 3);
    G.sound.spiele('horn');
  }

  function neuerBandit(typ, x, z, zustand) {
    const rs = G.dorf.rathausStufe();
    const e = G.kampf.neuerFeind(typ, x, z, {
      lebenFaktor: 1 + c.lebenProRathaus * (rs - 1),
      schadenFaktor: 1 + c.schadenProRathaus * (rs - 1),
      ueberfall: zustand,
      blick: Math.atan2(-start.x, -start.z),
    });
    banditen.push(e);
    return e;
  }

  function kommen(dt) {
    for (let i = nochZuKommen.length - 1; i >= 0; i--) {
      const k = nochZuKommen[i];
      k.in -= dt;
      if (k.in > 0) continue;
      nochZuKommen.splice(i, 1);
      neuerBandit(k.typ, start.x + (Math.random() - 0.5) * 6, start.z + (Math.random() - 0.5) * 6, { flieht: false, klau: 0, beute: null });
    }
  }

  // Stellt einen Überfall aus dem Spielstand wieder her: Banditen, ihre Beute und eingerissene Mauern
  function setzeFort(l) {
    phase = l.phase;
    timer = l.timer;
    start = { x: l.start.x, z: l.start.z };
    herkunft = himmelsrichtung(start.x, start.z);
    gestohlen = l.gestohlen;
    entkommen = { ...l.entkommen };
    nochZuKommen = l.kommen.map((k) => ({ typ: k.typ, in: k.in }));
    for (const m of l.mauern) {
      const b = G.state.gebaeude.find((g) => g.id === m.id && istMauer(g));
      if (!b) continue;
      const ziel = mauerZiel(b);
      ziel.leben = Math.min(ziel.maxLeben, m.leben);
      if (ziel.leben <= 0) G.dorf.brecheMauer(b);
    }
    for (const d of l.banditen) {
      const e = neuerBandit(d.typ, d.x, d.z, { flieht: d.flieht, klau: d.klau, beute: d.beute, draussen: d.draussen });
      e.leben = Math.max(1, Math.min(e.maxLeben, d.leben));
    }
    feldVersion = -1;
  }

  // Merkt im Spielstand, was gerade weggetragen wird. Wer die Seite neu lädt, bekommt es zurück.
  function verbuche(beute, richtung) {
    const u = G.state.ueberfall.unterwegs;
    for (const r of Object.keys(beute)) {
      u[r] = (u[r] || 0) + beute[r] * richtung;
      if (!(u[r] > 0)) delete u[r];
    }
  }

  function pluendere(e) {
    const u = e.ueberfall;
    u.beute = {};
    const anteil = Math.min(c.anteilProBandit, c.anteilHoechstens - gestohlen);
    if (anteil > 0) {
      gestohlen += anteil;
      for (const r of ROHSTOFFE) {
        const n = Math.floor(G.state.rohstoffe[r] * anteil);
        if (n > 0) { u.beute[r] = n; G.state.rohstoffe[r] -= n; }
      }
      verbuche(u.beute, 1);
    }
    u.flieht = true;
    e.suchTimer = 0;
    G.ui.toast('💰 Ein Bandit flieht mit Beute! Halte ihn auf.', 3);
    G.sound.spiele('fehler');
  }

  const beuteText = (b) => ROHSTOFFE.filter((r) => b[r] > 0).map((r) => `${ROHSTOFF_SYMBOL[r]} ${zahl(b[r])}`).join('  ');

  function beende() {
    phase = 'ruhe';
    const repariert = G.dorf.repariereMauern();
    mauern.clear();
    tuerme.clear();
    banditen = [];
    nochZuKommen = [];
    G.sound.kampfMusik(!!G.kampf.aktiveBurg);
    const verlust = beuteText(entkommen);
    const rs = G.dorf.rathausStufe();
    const lohn = {};
    for (const r of Object.keys(c.beute)) lohn[r] = Math.round(c.beute[r] * rs * (verlust ? 1 : c.bonusOhneVerlust));
    if (verlust) {
      G.ui.grosseMeldung('Überfall vorbei', `Die Banditen entkamen mit ${verlust}.${repariert ? ' Die Mauern stehen wieder.' : ''}`);
      G.sound.spiele('niederlage');
    } else {
      const erhalten = G.rohstoffHinzu(lohn, undefined, undefined, undefined, true);
      G.ui.grosseMeldung('Überfall abgewehrt!', `Nichts gestohlen! Zurückgelassen: ${beuteText(erhalten)}${repariert ? ' · Die Mauern stehen wieder.' : ''}`);
      G.sound.spiele('sieg');
      G.held.ep(c.ep * rs);
      G.state.statistik.ueberfaelle = (G.state.statistik.ueberfaelle || 0) + 1;
    }
    G.aufgaben.pruefe();
    G.speichern();
  }

  // ------------------------------------------------------------ Wachtürme
  function tuermeSchiessen(dt) {
    const t = c.turm;
    for (const b of G.state.gebaeude) {
      if (b.typ !== 'wachturm' || b.stufe < 1) continue;
      let st = tuerme.get(b.id);
      if (!st) tuerme.set(b.id, (st = { cd: Math.random() * t.pause }));
      st.cd -= dt;
      if (st.cd > 0) continue;
      const m = G.dorf.mitte(b);
      let ziel = null, bd = t.reichweite + t.reichweiteProStufe * b.stufe;
      for (const e of banditen) {
        if (e.tot) continue;
        const d = dist(m, e.pos);
        if (d < bd) { bd = d; ziel = e; }
      }
      if (!ziel) continue;
      st.cd = t.pause;
      G.kampf.schiesse({ pos: new THREE.Vector3(m.x, NIVEAU + t.hoehe[b.stufe - 1] - 1, m.z), typ: 'turm', angriffsKat: 'turm' }, ziel, t.schaden + t.schadenProStufe * b.stufe);
    }
  }

  const api = {
    get phase() { return phase; },
    get start() { return start; },
    get banditen() { return banditen; },
    spielerDabei: () => phase === 'kampf' && amDorf(G.spieler.pos, 100),
    starte: () => { if (phase === 'ruhe') { warne(); return true; } return false; },
    // Zum Testen: die Vorwarnung sofort beenden
    ueberspringeWarnung: () => { if (phase === 'warnung') timer = 0; },

    info() {
      if (phase === 'warnung') return `🔥 Überfall aus dem ${herkunft} in ${Math.ceil(timer)} s`;
      if (phase === 'kampf') {
        const n = banditen.filter((e) => !e.tot).length + nochZuKommen.length;
        const fliehend = banditen.filter((e) => !e.tot && e.ueberfall.flieht).length;
        return `🔥 Überfall · Banditen ${n}${fliehend ? ` · auf der Flucht ${fliehend}` : ''}`;
      }
      return null;
    },

    // Angriffsziel eines Banditen: Verteidiger in der Nähe, sonst die Mauer im Weg
    zielFuer(e) {
      if (e.ueberfall.flieht || !amDorf(e.pos, 95)) return null;
      const weite = e.fernkampf ? e.reichweite : c.sichtweite;
      let best = null, bs = Infinity;
      const pruefe = (k) => {
        if (!k.lebendig()) return;
        const d = dist(e.pos, k.pos);
        if (d > weite) return;
        const s = d - (k.lockt ? 5 : 0) + (k.istSpieler ? 2 : 0);
        if (s < bs) { bs = s; best = k; }
      };
      if (!G.spieler.tot) pruefe(G.spieler.ziel);
      for (const t of G.kampf.truppen) if (!t.tot) pruefe(t);
      if (best) return best;
      const s = schritt(e);
      return s.mauer && dist(e.pos, s.punkt) < 4.6 ? mauerZiel(s.mauer) : null;
    },

    // Am Rathaus angekommen bleibt der Bandit stehen und plündert
    wegpunkt: (e) => (!e.ueberfall.flieht && G.dorf.abstandZu(G.dorf.rathaus(), e.pos) < 1.4 ? e.pos : schritt(e).punkt),

    gefallen(e) {
      const beute = e.ueberfall.beute;
      if (!beute || !beuteText(beute)) return;
      verbuche(beute, -1);
      G.rohstoffHinzu(beute, e.pos.x, e.pos.y + 2, e.pos.z, true);
      G.ui.toast(`Beute zurückgeholt: ${beuteText(beute)}`, 3);
      e.ueberfall.beute = null;
    },

    balken() {
      if (phase !== 'kampf') return [];
      return [...mauern.values()].filter((m) => m.leben > 0 && m.leben < m.maxLeben)
        .map((m) => ({ x: m.pos.x, y: m.pos.y + 2.2, z: m.pos.z, f: m.leben / m.maxLeben, feind: false }));
    },

    laden() {
      phase = 'ruhe';
      banditen = [];
      nochZuKommen = [];
      mauern.clear();
      tuerme.clear();
      feldVersion = -1;
      letzteZeit = G.welt.zeit;
      // Hinter dem Startmenü läuft kein Überfall, der Spielstand bleibt dort unberührt
      if (G.modus !== 'spiel') return;
      const l = G.state.ueberfall.laufend;
      if (l) {
        setzeFort(l);
        G.ui.toast(phase === 'warnung' ? `🔥 Banditen nähern sich aus dem ${herkunft}!` : '🔥 Der Überfall geht weiter!', 4);
        return;
      }
      // Ohne laufenden Überfall kommt zurück, was noch unterwegs war (Spielstände aus älteren Versionen)
      const offen = G.state.ueberfall.unterwegs;
      if (Object.keys(offen).length) {
        for (const r of Object.keys(offen)) G.state.rohstoffe[r] += offen[r];
        G.ui.toast(`Die Banditen haben ihre Beute fallen lassen: ${beuteText(offen)}`, 5);
        G.state.ueberfall.unterwegs = {};
      }
    },

    speichern(st) {
      if (phase === 'ruhe') { delete st.ueberfall.laufend; return; }
      st.ueberfall.laufend = {
        phase, timer, start: { x: start.x, z: start.z }, gestohlen, entkommen: { ...entkommen },
        kommen: nochZuKommen.map((k) => ({ typ: k.typ, in: k.in })),
        banditen: banditen.filter((e) => !e.tot).map((e) => ({
          typ: e.typ, x: e.pos.x, z: e.pos.z, leben: e.leben,
          flieht: !!e.ueberfall.flieht, klau: e.ueberfall.klau || 0, draussen: !!e.ueberfall.draussen, beute: e.ueberfall.beute ? { ...e.ueberfall.beute } : null,
        })),
        mauern: [...mauern.values()].map((m) => ({ id: m.id, leben: m.leben })),
      };
    },

    update(dt) {
      const zeit = G.welt.zeit;
      if (letzteZeit < c.startZeit && zeit >= c.startZeit && zeit - letzteZeit < 0.5 && erobert() > 0) {
        const n = G.state.ueberfall.naechte++;
        if (phase === 'ruhe' && G.einstellungen.ueberfaelle !== false && n % c.jedeNacht === 0) warne();
      }
      letzteZeit = zeit;
      if (phase === 'ruhe') return;

      timer -= dt;
      if (phase === 'warnung') {
        // Während eines Burgangriffs warten die Banditen, damit man nicht an zwei Orten zugleich sein muss
        if (G.kampf.aktiveBurg) timer = Math.max(timer, c.warnung);
        if (timer <= 0) beginne();
        return;
      }

      G.sound.kampfMusik(!!G.kampf.aktiveBurg || api.spielerDabei());
      kommen(dt);
      tuermeSchiessen(dt);
      const rathaus = G.dorf.rathaus();
      for (let i = banditen.length - 1; i >= 0; i--) {
        const e = banditen[i];
        if (e.tot) continue;
        const u = e.ueberfall;
        if (timer <= 0) u.flieht = true;
        if (!u.flieht && !e.ziel && G.dorf.abstandZu(rathaus, e.pos) < 1.6) {
          u.klau += dt;
          e.blick = Math.atan2(-e.pos.x, -e.pos.z);
          if (u.klau >= c.pluendernDauer) pluendere(e);
        }
        // Eine Minute nach der Höchstdauer verschwindet auch, wer irgendwo hängen geblieben ist
        if (u.flieht && (dist(e.pos, start) < 5 || !amDorf(e.pos, c.startAbstand + 4) || timer < -60)) {
          for (const r of Object.keys(u.beute || {})) entkommen[r] = (entkommen[r] || 0) + u.beute[r];
          verbuche(u.beute || {}, -1);
          G.kampf.entferneFeind(e);
          banditen.splice(i, 1);
        }
      }
      if (!nochZuKommen.length && banditen.every((e) => e.tot)) beende();
    },
  };
  return api;
}
