// Aufgaben nach dem Tutorial (mit Belohnung), Aufgabenbuch und Wegweiser zum aktuellen Ziel.
import { CONFIG, ROHSTOFF_SYMBOL } from './config.js';
import { alleBurgen, REGIONS } from './regions.js';
import { el, kostenText, zahl, zeitText } from './hilfe.js';

export function erstelleAufgaben(G) {
  const liste = CONFIG.aufgaben.map((a) => (a.ziel === 'alle' ? { ...a, ziel: alleBurgen().length } : a));
  const schaetze = REGIONS.flatMap((r) => r.schaetze || []);
  const erledigt = (a) => !!G.state.aufgaben[a.id];

  // Wie weit eine Aufgabe ist. Neue Arten von Aufgaben hier ergänzen.
  const MESSUNG = {
    gebaeude: (a) => G.state.gebaeude.filter((b) => b.typ === a.typ && b.stufe >= a.stufe).length,
    truhen: () => Object.keys(G.state.truhen).length,
    schaetze: () => schaetze.filter((t) => G.state.truhen[t.id]).length,
    lager: () => G.state.statistik.lager || 0,
    trupp: () => Object.values(G.state.armee).reduce((s, n) => s + n, 0),
    truppe: (a) => G.state.armee[a.typ] || 0,
    ueberfall: () => G.state.statistik.ueberfaelle || 0,
    burgen: () => G.kampf.burgen.filter((b) => b.erobert).length,
    karte: () => G.karte.prozent(),
    held: () => G.state.held.stufe,
    ruhm: () => G.kampf.ruhm(),
    burgausbau: () => G.kampf.burgen.reduce((s, b) => s + b.ausbau, 0),
  };
  const stand = (a) => Math.min(a.ziel, Math.floor(MESSUNG[a.art](a)));

  let prueft = false;
  function pruefe() {
    if (prueft || G.modus === 'laden' || G.modus === 'menue') return;
    prueft = true; // Belohnungen können selbst wieder eine Prüfung auslösen
    try {
      const fertig = liste.filter((a) => !erledigt(a) && stand(a) >= a.ziel);
      if (!fertig.length) return;
      const lohn = {};
      for (const a of fertig) {
        G.state.aufgaben[a.id] = true;
        for (const r of Object.keys(a.lohn)) lohn[r] = (lohn[r] || 0) + a.lohn[r];
      }
      const erhalten = G.rohstoffHinzu(lohn, undefined, undefined, undefined, true);
      const text = Object.keys(erhalten).map((r) => `${ROHSTOFF_SYMBOL[r]} +${zahl(erhalten[r])}`).join('  ');
      G.ui.toast(fertig.length === 1 ? `📜 Geschafft: ${fertig[0].text}  ·  ${text}` : `📜 ${fertig.length} Aufgaben geschafft  ·  ${text}`, 5);
      G.ui.aufgabeErledigt();
      G.sound.spiele('erfolg');
      G.ui.panelNeu();
      G.speichern();
    } finally {
      prueft = false;
    }
  }

  const aktuelle = () => liste.find((a) => !erledigt(a)) || null;

  // ------------------------------------------------------------ Wegweiser
  const dist = (a) => Math.hypot(a.x - G.spieler.pos.x, a.z - G.spieler.pos.z);
  const naechstes = (l) => l.reduce((best, x) => (!best || dist(x) < dist(best) ? x : best), null);
  const gebaeudeZiel = (typ) => {
    const b = G.state.gebaeude.find((g) => g.typ === typ && g.stufe > 0);
    return b ? { ...G.dorf.mitte(b), symbol: CONFIG.gebaeude[typ].symbol, name: CONFIG.gebaeude[typ].name } : null;
  };
  const burgZiel = (b) => ({ x: b.x, z: b.z, hoch: 14, symbol: '🏰', name: b.entdeckt ? b.name : 'Burg' });

  // Nächster Baum, am Anfang lieber einer im Blickfeld. Das Ziel wechselt nur, wenn ein anderer deutlich näher ist.
  let baum = null;
  function sucheBaum() {
    const sp = G.spieler;
    const vx = -Math.sin(sp.kameraYaw), vz = -Math.cos(sp.kameraYaw);
    const wert = (n) => dist(n) * ((n.x - sp.pos.x) * vx + (n.z - sp.pos.z) * vz < 0 ? 1.5 : 1);
    let best = null, bw = Infinity;
    for (const n of G.welt.knoten) {
      if (!n.aktiv || CONFIG.sammeln[n.art].rohstoff !== 'holz' || dist(n) > 90) continue;
      const w = wert(n);
      if (w < bw) { bw = w; best = n; }
    }
    if (!baum || !baum.aktiv || dist(baum) > 90 || (best && dist(best) < dist(baum) * 0.6)) baum = best;
    return baum;
  }

  function sucheZiel() {
    const st = G.state;
    if (st.wegpunkt) return { ...st.wegpunkt, symbol: '📍', name: 'Wegpunkt', eigen: true };
    if (G.kampf.aktiveBurg) return null;
    if (G.ueberfall.phase !== 'ruhe' && Math.hypot(G.spieler.pos.x, G.spieler.pos.z) > 60) return { x: 0, z: 0, hoch: 8, symbol: '🔥', name: 'Dorf verteidigen' };
    const frei = G.kampf.burgen.filter((b) => !b.erobert);
    // Immer die schwächste freie Burg, damit der Wegweiser niemanden zu einer viel zu starken schickt
    const naechste = frei.reduce((m, b) => (!m || b.stufe < m.stufe ? b : m), null);
    const bekannte = naechste && naechste.entdeckt ? burgZiel(naechste) : null;
    if (st.tutorial < CONFIG.tutorial.length) {
      const id = CONFIG.tutorial[st.tutorial].id;
      if (id === 'holz') {
        const k = sucheBaum();
        return k ? { x: k.x, z: k.z, hoch: 5, symbol: '🪓', name: 'Baum' } : null;
      }
      if (id === 'truppe') return gebaeudeZiel('kaserne');
      if (id === 'burg' || id === 'angriff') return naechste ? burgZiel(naechste) : null;
      return null;
    }
    const a = aktuelle();
    if (!a || a.art === 'burgen') return bekannte;
    if (a.art === 'lager') {
      const l = naechstes(G.kampf.lager.filter((x) => !x.besiegt && G.karte.aufgedeckt(x.x, x.z)));
      return l ? { x: l.x, z: l.z, hoch: 4, symbol: '⛺', name: 'Gegnerlager' } : null;
    }
    if (a.art === 'truhen') {
      const t = naechstes(G.karte.offeneTruhen());
      return t ? { x: t.x, z: t.z, hoch: 2.5, symbol: '🎁', name: 'Schatztruhe' } : null;
    }
    if (a.art === 'schaetze') {
      const t = naechstes(G.karte.offeneTruhen().filter((x) => schaetze.some((s) => s.id === x.id)));
      return t ? { x: t.x, z: t.z, hoch: 2.5, symbol: '💎', name: 'Grosser Schatz' } : null;
    }
    if (a.art === 'gebaeude' && a.stufe > 1) return gebaeudeZiel(a.typ);
    if (a.art === 'truppe' || a.art === 'trupp') return gebaeudeZiel('kaserne');
    return null;
  }

  let ziel = null;
  let zielTimer = 0;
  let pruefTimer = 0;

  // ------------------------------------------------------------ Bilanz und Spielende
  function bilanz() {
    const s = G.state.statistik;
    const n = (k) => zahl(Number(s[k]) || 0);
    const t = el('table', 'werteTabelle');
    const reihe = (a, w) => { const tr = el('tr'); tr.append(el('td', '', a), el('td', '', w)); t.append(tr); };
    const zeit = Number(s.spielzeit) || 0;
    reihe('Spielzeit', zeitText(zeit < 60 ? zeit : Math.floor(zeit / 60) * 60));
    reihe('Burgen erobert', `${MESSUNG.burgen()} von ${G.kampf.burgen.length}`);
    if (MESSUNG.ruhm()) reihe('Ruhm', `🏆 ${zahl(MESSUNG.ruhm())}`);
    reihe('Gegner besiegt', n('gegner'));
    reihe('Gegnerlager besiegt', n('lager'));
    reihe('Überfälle abgewehrt', n('ueberfaelle'));
    reihe('Truhen geöffnet', `${MESSUNG.truhen()} von ${G.welt.orte.truhen.length}`);
    reihe('Truppen verloren', n('gefallen'));
    reihe('Insel erkundet', `${Math.floor(G.karte.prozent())} %`);
    // Wann die wichtigsten Schritte geschafft waren (reine Spielzeit)
    const zeiten = s.zeiten || {};
    for (const [id, name] of MEILENSTEINE) if (zeiten[id] >= 0) reihe(name, `nach ${zeitText(Math.max(1, Math.round(zeiten[id])))}`);
    return t;
  }

  // Hält einmal fest, nach wie viel Spielzeit ein Schritt geschafft war. Damit lässt sich die Balance
  // ("erstes Gebäude nach 1 Minute, erste Burg nach 10 Minuten") an echten Spielständen nachmessen.
  const MEILENSTEINE = [['gebaeude', 'Erstes Gebäude'], ['truppe', 'Erste Truppe'], ['burg', 'Erste Burg'], ['rathaus3', 'Rathaus Stufe 3'], ['burgen5', 'Fünfte Burg'], ['alleBurgen', 'Alle Burgen']];
  function pruefeMeilensteine() {
    const st = G.state, s = st.statistik;
    const zeiten = (s.zeiten && typeof s.zeiten === 'object') ? s.zeiten : (s.zeiten = {});
    const n = MESSUNG.burgen();
    const erreicht = {
      gebaeude: st.gebaeude.some((b) => b.typ !== 'rathaus' && b.stufe > 0),
      truppe: MESSUNG.trupp() > 0,
      burg: n >= 1,
      rathaus3: G.dorf.rathausStufe() >= 3,
      burgen5: n >= 5,
      alleBurgen: n >= G.kampf.burgen.length,
    };
    // Alte Spielstände: was schon vor dieser Messung geschafft war, bekommt keine (falsche) Zeit
    const zeit = Number(s.spielzeit) || 0;
    const alt = !s.zeitenAb && zeit > 30;
    s.zeitenAb = true;
    for (const [id] of MEILENSTEINE) if (erreicht[id] && !(id in zeiten)) zeiten[id] = alt ? -1 : zeit;
  }

  // Alle Burgen erobert: einmal den Abschluss zeigen, sobald gerade nichts anderes im Bild ist
  function pruefeAbschluss() {
    const s = G.state.statistik;
    if (s.abschluss || G.spieler.tot || G.kampf.imKampf() || G.kampf.burgen.some((b) => !b.erobert)) return;
    if (G.ui.blockiert() || G.ui.meldungOffen() || G.dorf.bauModus) return;
    s.abschluss = true;
    G.ui.abschluss(bilanz());
    G.sound.spiele('sieg');
    G.speichern();
  }

  // ------------------------------------------------------------ Aufgabenbuch
  function buch() {
    G.ui.oeffnePanel('📜 Aufgaben', (box) => {
      if (G.state.tutorial < CONFIG.tutorial.length) {
        const s = CONFIG.tutorial[G.state.tutorial];
        const k = el('div', 'aufgabeKarte aktuell');
        k.append(el('div', 'name', `Einstieg: ${s.text}`), el('div', 'klein', G.istMobil ? s.textMobil : s.textPc));
        box.append(k);
      }
      const offen = liste.filter((a) => !erledigt(a));
      box.append(el('p', 'klein', `${liste.length - offen.length} von ${liste.length} geschafft · Belohnungen kommen automatisch, auch über das Lagerlimit hinaus.`));
      for (const a of offen) {
        const k = el('div', 'aufgabeKarte');
        const n = stand(a);
        k.append(el('div', 'name', `${a.text}${a.ziel > 1 ? `  (${n} / ${a.ziel})` : ''}`));
        k.append(el('div', 'klein', a.hinweis));
        if (a.ziel > 1) {
          const bar = el('div', 'balken');
          const f = el('div', 'fuell');
          f.style.width = `${(n / a.ziel) * 100}%`;
          bar.append(f);
          k.append(bar);
        }
        k.append(el('div', 'klein gut', `Belohnung: ${kostenText(a.lohn)}`));
        box.append(k);
      }
      if (!offen.length) box.append(el('p', 'wirkung', '⭐ Du hast alle Aufgaben geschafft!'));
      const fertig = liste.filter(erledigt);
      if (fertig.length) {
        const ab = el('div', 'abschnitt');
        ab.append(el('h3', '', 'Geschafft'));
        for (const a of fertig) ab.append(el('div', 'klein', `✅ ${a.text}`));
        box.append(ab);
      }
      const b = el('div', 'abschnitt');
      b.append(el('h3', '', 'Deine Bilanz'), bilanz());
      box.append(b);
      return null;
    });
  }

  return {
    pruefe,
    liste,
    aktuelle,
    stand,
    buch,
    ziel: () => ziel,
    neuesZiel: () => { zielTimer = 0; },
    setzeWegpunkt(p) {
      G.state.wegpunkt = p;
      zielTimer = 0;
    },
    laden() { ziel = null; baum = null; zielTimer = 0; pruefTimer = 1; },
    update(dt) {
      zielTimer -= dt;
      if (zielTimer <= 0) {
        zielTimer = 0.4;
        if (G.state.wegpunkt && dist(G.state.wegpunkt) < 7) {
          G.state.wegpunkt = null;
          G.ui.toast('📍 Wegpunkt erreicht', 1.5);
        }
        ziel = sucheZiel();
      }
      pruefTimer -= dt;
      if (pruefTimer <= 0) {
        pruefTimer = 1;
        pruefe();
        pruefeMeilensteine();
        pruefeAbschluss();
      }
    },
  };
}
