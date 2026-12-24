// Überfälle aufs Dorf: Banditen kommen, klettern über Mauern, plündern und fliehen mit der Beute.
// Gebäude nehmen nie Schaden. Wachtürme schiessen mit, und wer einen fliehenden Banditen erwischt, bekommt die Beute zurück.
import { CONFIG, ROHSTOFFE } from './config.js';
import { kostenText } from './hilfe.js';

export function erstelleUeberfall(G) {
  const c = CONFIG.ueberfall;
  let phase = 'ruhe'; // ruhe, warnung, aktiv
  let banditen = [];
  let timer = 0;
  let start = null; // Ort, an dem die Bande auftaucht
  let geraubt = {};
  let langsam = 0;
  const turmPause = new Map();
  const turmZiel = new Map();

  const erobert = () => G.kampf.burgen.filter((b) => b.erobert).length;
  const freigeschaltet = () => G.einstellungen.ueberfaelle && G.state.tutorial >= CONFIG.tutorial.length && erobert() > 0;
  const staerke = () => Math.max(1, erobert() + (G.dorf.rathausStufe() - 1) * 0.5);
  const uebrig = () => banditen.filter((e) => !e.tot && !e.weg_);
  const summe = (o) => Object.values(o).reduce((s, n) => s + n, 0);
  const mitteAbstand = (p) => Math.hypot(p.x, p.z);

  function sucheStart() {
    const w0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < 24; i++) {
      const w = w0 + (i / 24) * Math.PI * 2;
      const x = Math.sin(w) * c.startAbstand, z = Math.cos(w) * c.startAbstand;
      if (G.welt.hoehe(x, z) < 1 || G.welt.steigung(x, z) > 0.9) continue;
      if (G.kampf.burgen.some((b) => Math.hypot(b.x - x, b.z - z) < b.hs + 8)) continue;
      return { x, z };
    }
    return { x: 0, z: c.startAbstand };
  }

  function warnen() {
    phase = 'warnung';
    timer = c.warnung;
    start = sucheStart();
    G.ui.grosseMeldung('Überfall droht!', `Banditen sind in ${c.warnung} Sekunden bei deinem Dorf. Der rote Wegweiser zeigt, woher sie kommen.`);
    G.sound.spiele('horn');
  }

  // Sucht das Gebäude zum Plündern: Rathaus oder Lager, je nachdem was näher liegt
  function raubZiel(e) {
    let best = null, bd = Infinity;
    for (const b of G.state.gebaeude) {
      if ((b.typ !== 'rathaus' && b.typ !== 'lager') || b.stufe <= 0) continue;
      const d = G.dorf.abstandZu(b, e.pos);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  // Wird von kampf.js für jeden Räuber gefragt
  const steuerung = {
    ziel(e) {
      if (e.raub === 'flucht' || mitteAbstand(e.pos) > c.startAbstand + 10) return null;
      const r = e.fernkampf ? c.kampfRadius + 4 : c.kampfRadius;
      let best = null, bd = r;
      const pruefe = (k) => {
        if (!k.lebendig()) return;
        const d = Math.hypot(k.pos.x - e.pos.x, k.pos.z - e.pos.z) - (k.lockt ? 4 : 0);
        if (d < bd) { bd = d; best = k; }
      };
      pruefe(G.spieler.ziel);
      for (const t of G.kampf.truppen) if (!t.tot) pruefe(t);
      return best;
    },
    laufziel(e) {
      if (e.raub === 'flucht') return start; // zurück, woher sie kamen: dort steht sicher keine Burg im Weg
      if (e.raub === 'pluendern') return e.pos;
      return G.dorf.mitte(e.raubZiel);
    },
  };

  function losgehts() {
    phase = 'aktiv';
    timer = 0;
    geraubt = {};
    banditen = [];
    const s = staerke();
    const n = Math.min(c.anzahlMax, c.anzahlBasis + Math.round(s));
    const lf = c.lebenBasis + c.lebenProStaerke * s;
    for (let i = 0; i < n; i++) {
      const typ = i === 0 && s >= c.hauptmannAb ? 'hauptmann' : c.typen[i % c.typen.length];
      const w = i * 2.4, r = 1.2 + i * 0.5;
      const e = G.kampf.erzeugeRaeuber(typ, start.x + Math.sin(w) * r, start.z + Math.cos(w) * r, lf, Math.sqrt(lf), steuerung);
      e.raub = 'anmarsch';
      e.raubZiel = raubZiel(e);
      e.raubZeit = 0;
      banditen.push(e);
    }
    G.ui.toast('🔥 Die Banditen greifen dein Dorf an!', 4);
    G.sound.spiele('horn');
    G.sound.kampfMusik(true);
  }

  function pluendere(e) {
    const beute = {};
    for (const r of ROHSTOFFE) {
      const da = G.state.rohstoffe[r];
      const n = Math.floor(Math.min(c.raubMax, da * c.raubAnteil, Math.max(0, da - c.schutzMenge)));
      if (n > 0) {
        beute[r] = n;
        G.state.rohstoffe[r] = da - n;
      }
    }
    e.raub = 'flucht';
    e.beute = beute;
    e.ziel = null;
    if (summe(beute) > 0) {
      G.ui.toast(`💰 Ein Bandit flieht mit ${kostenText(beute)}! Halte ihn auf!`, 4);
      G.sound.spiele('fehler');
    }
  }

  function ende() {
    phase = 'ruhe';
    banditen = [];
    const st = G.state.ueberfall;
    if (!G.kampf.aktiveBurg) G.sound.kampfMusik(false);
    if (summe(geraubt) === 0) {
      st.abgewehrt++;
      const lohn = { gold: Math.round(c.lohnGold + c.lohnGoldProStaerke * staerke()) };
      const p = G.spieler.pos;
      G.rohstoffHinzu(lohn, p.x, p.y + 2.6, p.z, true);
      G.ui.grosseMeldung('Überfall abgewehrt!', `Dein Dorf ist sicher. Belohnung: ${kostenText(lohn)}`);
      G.sound.spiele('sieg');
      st.in = c.pause[0] + Math.random() * (c.pause[1] - c.pause[0]);
    } else {
      G.ui.grosseMeldung('Die Banditen sind entkommen', `Geraubt: ${kostenText(geraubt)}. Wachtürme und Mauern halten sie beim nächsten Mal auf.`);
      G.sound.spiele('niederlage');
      st.in = c.pauseNachNiederlage;
    }
    // Der laufende Auftrag soll nicht eine Viertelstunde blockieren
    if (G.auftraege.aktueller()?.art === 'ueberfall') st.in = Math.min(st.in, c.pauseNachNiederlage);
    G.pruefeTutorial();
    G.speichern();
  }

  function aktualisiereBanditen(dt) {
    for (const e of banditen) {
      if (e.tot || e.weg_) continue;
      if (timer > c.dauer && e.raub !== 'flucht') { e.raub = 'flucht'; e.ziel = null; }
      if (e.raub === 'flucht') {
        if (mitteAbstand(e.pos) > c.fluchtAbstand || Math.hypot(e.pos.x - start.x, e.pos.z - start.z) < 4) {
          for (const r of Object.keys(e.beute || {})) geraubt[r] = (geraubt[r] || 0) + e.beute[r];
          e.weg_ = true;
          G.kampf.entferneFeind(e);
        }
        continue;
      }
      // Ziel wurde inzwischen abgerissen
      if (!G.state.gebaeude.includes(e.raubZiel)) { e.raubZiel = raubZiel(e); e.raub = 'anmarsch'; }
      if (e.ziel) continue;
      const da = G.dorf.abstandZu(e.raubZiel, e.pos) < 1.4;
      e.raub = da ? 'pluendern' : 'anmarsch';
      if (da) {
        e.raubZeit += dt;
        if (e.raubZeit >= c.pluenderZeit) pluendere(e);
      }
    }
  }

  function aktualisiereTuerme(dt) {
    const s = CONFIG.gebaeude.wachturm.schuss;
    for (const b of G.state.gebaeude) {
      if (b.typ !== 'wachturm' || b.stufe <= 0) continue;
      const rest = (turmPause.get(b.id) ?? Math.random() * s.pause) - dt;
      turmPause.set(b.id, rest);
      if (rest > 0) continue;
      const m = G.dorf.mitte(b), i = b.stufe - 1;
      // Beim letzten Ziel bleiben, bis es fällt. Wer Beute trägt, geht vor.
      let best = null, bd = Infinity;
      const letztes = turmZiel.get(b.id);
      for (const e of banditen) {
        // Nicht auf jemanden schiessen, den die Pfeile in der Luft schon erledigen
        if (e.tot || e.weg_ || (e.unterBeschuss || 0) >= e.leben) continue;
        const d = Math.hypot(e.pos.x - m.x, e.pos.z - m.z);
        if (d > s.reichweite[i]) continue;
        const rang = d - (e === letztes ? 15 : 0) - (e.beute ? 30 : 0);
        if (rang < bd) { bd = rang; best = e; }
      }
      turmZiel.set(b.id, best);
      if (!best) continue;
      turmPause.set(b.id, s.pause * (0.9 + Math.random() * 0.2));
      G.kampf.turmSchuss(m.x, CONFIG.welt.dorfNiveau + s.hoehe[i], m.z, best, s.schaden[i]);
    }
  }

  return {
    laeuft: () => phase === 'aktiv',
    get phase() { return phase; },
    get banditen() { return banditen; },

    // Nächster Überfall kommt bald, zum Beispiel weil der Auftrag dazu gerade begonnen hat
    baldStarten() {
      if (phase === 'ruhe') G.state.ueberfall.in = Math.min(G.state.ueberfall.in, c.pauseAuftrag);
    },

    raeuberTot(e) {
      if (e.beute && summe(e.beute) > 0) {
        G.rohstoffHinzu(e.beute, e.pos.x, e.pos.y + 2, e.pos.z, true);
        G.ui.toast(`Beute zurückgeholt: ${kostenText(e.beute)}`, 3);
        e.beute = null;
      }
    },

    // Zeile oben im Bild, oder null
    text() {
      if (phase === 'warnung') return `⚠️ Überfall in ${Math.ceil(timer)} s`;
      if (phase !== 'aktiv') return null;
      const l = uebrig();
      const fliehend = l.filter((e) => e.raub === 'flucht' && e.beute && summe(e.beute) > 0).length;
      return `🔥 Überfall! Banditen: ${l.length}${fliehend ? ` · mit Beute auf der Flucht: ${fliehend}` : ''}`;
    },

    // Wegweiser zur Bande, oder null
    marker() {
      if (phase === 'warnung') return start;
      if (phase !== 'aktiv') return null;
      const l = uebrig();
      if (!l.length) return null;
      // Fliehende mit Beute zuerst, sonst der Bandit, der am nächsten ist
      const p = G.spieler.pos;
      const rang = (e) => Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - (e.beute ? 200 : 0);
      const e = l.reduce((a, b) => (rang(b) < rang(a) ? b : a));
      return { x: e.pos.x, z: e.pos.z };
    },

    // Ohne laufenden Überfall: Sekunden bis zur nächsten Warnung, sonst null
    naechsterIn: () => (freigeschaltet() && phase === 'ruhe' ? G.state.ueberfall.in : null),

    laden() {
      // Ein laufender Überfall wird nicht gespeichert. kampf.laden hat die Figuren schon entfernt.
      phase = 'ruhe';
      banditen = [];
      turmPause.clear();
      turmZiel.clear();
      G.state.ueberfall.in = Math.max(G.state.ueberfall.in, c.warnung + 20);
    },

    update(dt) {
      if (phase === 'ruhe') {
        if (!freigeschaltet()) return;
        const st = G.state.ueberfall;
        // Während einer Belagerung oder solange der Spieler besiegt ist, wartet die Bande
        if (st.in > 0 || G.kampf.aktiveBurg || G.spieler.tot) st.in = Math.max(0, st.in - dt);
        else warnen();
        return;
      }
      if (phase === 'warnung') {
        timer -= dt;
        if (!G.einstellungen.ueberfaelle) { phase = 'ruhe'; G.state.ueberfall.in = c.pause[0]; return; }
        if (timer <= 0) losgehts();
        return;
      }
      timer += dt;
      aktualisiereBanditen(dt);
      aktualisiereTuerme(dt);
      langsam -= dt;
      if (langsam <= 0) {
        langsam = 0.5;
        if (!uebrig().length) ende();
      }
    },
  };
}
