// Ausbildung in der Kaserne: Warteschlange, Abbrechen, Entlassen und das Fenster dazu.
import { CONFIG } from './config.js';
import { kostenText, zeitText, el } from './hilfe.js';

// spawneTruppe(typ, x, z) stellt eine fertige Truppe in die Welt. Zurück kommt die Funktion,
// die einmal pro Bild fertige Truppen aus der Warteschlange holt.
export function erstelleAusbildung(G, kampf, spawneTruppe) {
  kampf.belegt = () => {
    let n = 0;
    for (const typ of Object.keys(CONFIG.truppen)) n += (G.state.armee[typ] || 0) * CONFIG.truppen[typ].platz;
    for (const a of G.state.ausbildung) n += CONFIG.truppen[a.typ]?.platz || 0;
    return n;
  };

  kampf.kannAusbilden = (typ) => {
    const t = CONFIG.truppen[typ];
    const ks = G.dorf.kaserneStufe();
    if (ks <= 0) return { ok: false, grund: 'Erst eine Kaserne fertig bauen' };
    if (ks < t.kaserne) return { ok: false, grund: `Kaserne Stufe ${t.kaserne} nötig` };
    if (kampf.belegt() + t.platz > G.dorf.einwohner()) return { ok: false, grund: 'Kein Platz: baue Häuser' };
    if (G.state.ausbildung.length >= CONFIG.ausbildung.schlange) return { ok: false, grund: 'Warteschlange voll' };
    if (!G.kannBezahlen(t.kosten)) return { ok: false, grund: 'Zu wenig Rohstoffe' };
    return { ok: true };
  };

  const ausbildungszeit = (typ) => CONFIG.truppen[typ].zeit / Math.max(1, G.dorf.kaserneTempo());

  // Bildet bis zu "anzahl" Truppen aus, so viele wie Platz und Rohstoffe erlauben
  kampf.ausbilden = (typ, anzahl = 1) => {
    const k = kampf.kannAusbilden(typ);
    if (!k.ok) { G.ui.toast(k.grund); G.sound.spiele('fehler'); return; }
    const schlange = G.state.ausbildung;
    for (let i = 0; i < anzahl && kampf.kannAusbilden(typ).ok; i++) {
      G.bezahle(CONFIG.truppen[typ].kosten);
      const jetzt = Date.now();
      const letzte = schlange.length ? schlange[schlange.length - 1].ende : jetzt;
      schlange.push({ typ, ende: Math.max(jetzt, letzte) + ausbildungszeit(typ) * 1000 });
    }
    G.sound.spiele('klick');
    G.speichern();
  };

  // Nimmt eine Truppe aus der Warteschlange. Die Kosten kommen ganz zurück, die folgenden rücken auf.
  kampf.ausbildungAbbrechen = (a) => {
    const schlange = G.state.ausbildung, i = schlange.indexOf(a);
    if (i < 0) return;
    const beginn = i > 0 ? schlange[i - 1].ende : Date.now();
    const gespart = Math.max(0, a.ende - beginn);
    schlange.splice(i, 1);
    for (let j = i; j < schlange.length; j++) schlange[j].ende -= gespart;
    G.rohstoffHinzu(CONFIG.truppen[a.typ].kosten, undefined, undefined, undefined, true);
    G.speichern();
  };

  // Schickt eine Truppe nach Hause, damit Platz für eine andere frei wird
  kampf.entlassen = (typ) => {
    if (kampf.imKampf()) { G.ui.toast('Nicht während eines Kampfes'); G.sound.spiele('fehler'); return; }
    // Zuerst die am stärksten verletzte
    const t = kampf.truppen.filter((x) => x.typ === typ && !x.tot).sort((x, y) => x.leben - y.leben)[0];
    if (!t) return;
    t.entfernen();
    kampf.truppen.splice(kampf.truppen.indexOf(t), 1);
    G.state.armee[typ] = Math.max(0, (G.state.armee[typ] || 0) - 1);
    const zurueck = {};
    const kosten = CONFIG.truppen[typ].kosten;
    for (const r of Object.keys(kosten)) zurueck[r] = Math.floor(kosten[r] * CONFIG.ausbildung.entlassen);
    G.rohstoffHinzu(zurueck, undefined, undefined, undefined, true);
    G.speichern();
  };

  kampf.ausbildungPanel = (box) => {
    const abschnitt = el('div', 'abschnitt');
    abschnitt.append(el('h3', '', 'Truppen ausbilden'));
    const info = el('p', '', '');
    abschnitt.append(info);
    const liste = el('div', 'truppenListe');
    for (const typ of Object.keys(CONFIG.truppen)) {
      const t = CONFIG.truppen[typ];
      const k = kampf.kannAusbilden(typ);
      const karte = el('div', 'truppenKarte' + (k.ok ? '' : ' gesperrt'));
      karte.append(el('div', 'symbol', t.symbol));
      const mitte = el('div', 'mitte');
      mitte.append(el('div', 'name', `${t.name}  ·  ${G.state.armee[typ] || 0} im Trupp`));
      const wirkung = t.heilt ? `💚 heilt ${t.heilt}` : `🗡️ ${t.schaden}  🎯 ${t.reichweite > 5 ? 'Fernkampf' : 'Nahkampf'}`;
      mitte.append(el('div', 'klein', `❤️ ${t.leben}  ${wirkung}  👥 ${t.platz}`));
      mitte.append(el('div', 'klein gut', `+ ${t.staerke}`));
      mitte.append(el('div', 'klein schlecht', `− ${t.schwaeche}`));
      karte.append(mitte);
      const knoepfe = el('div', 'truppenKnoepfe');
      const knopf = el('button', '', `${kostenText(t.kosten)}\n⏱ ${zeitText(ausbildungszeit(typ))}`);
      knopf.disabled = !k.ok;
      knopf.title = `${t.name} ausbilden`;
      knopf.addEventListener('click', () => { kampf.ausbilden(typ); G.ui.panelNeu(); });
      const reihe = el('div', 'reihe');
      const mehr = el('button', '', `${CONFIG.ausbildung.aufEinmal}×`);
      mehr.disabled = !k.ok;
      mehr.title = `Bis zu ${CONFIG.ausbildung.aufEinmal} auf einmal ausbilden`;
      mehr.addEventListener('click', () => { kampf.ausbilden(typ, CONFIG.ausbildung.aufEinmal); G.ui.panelNeu(); });
      const weg = el('button', '', '−1');
      weg.disabled = !(G.state.armee[typ] > 0);
      weg.title = 'Eine Truppe entlassen, die Hälfte der Kosten kommt zurück';
      weg.addEventListener('click', () => { kampf.entlassen(typ); G.ui.panelNeu(); });
      reihe.append(mehr, weg);
      knoepfe.append(knopf, reihe);
      karte.append(knoepfe);
      if (!k.ok) karte.append(el('div', 'grund', k.grund));
      liste.append(karte);
    }
    abschnitt.append(liste);
    abschnitt.append(el('p', 'klein', '−1 entlässt eine Truppe und macht Platz für eine andere. Die Hälfte der Kosten kommt zurück.'));
    const schlange = el('div', 'schlange');
    const warten = G.state.ausbildung.map((a) => {
      const zeit = el('span');
      const k = el('button', '', `${CONFIG.truppen[a.typ].symbol} `);
      k.title = 'Ausbildung abbrechen, die Kosten kommen ganz zurück';
      k.append(zeit, ' ✕');
      k.addEventListener('click', () => { kampf.ausbildungAbbrechen(a); G.ui.panelNeu(); });
      return { a, k, zeit };
    });
    schlange.append(el('div', '', warten.length ? 'In Ausbildung (antippen bricht ab):' : 'Keine Ausbildung läuft.'), ...warten.map((w) => w.k));
    abschnitt.append(schlange);
    box.append(abschnitt);
    const tick = () => {
      info.textContent = `👥 Einwohner belegt: ${kampf.belegt()} / ${G.dorf.einwohner()}`;
      const jetzt = Date.now();
      for (const w of warten) w.zeit.textContent = zeitText((w.a.ende - jetzt) / 1000);
    };
    tick();
    return tick;
  };

  return function aktualisiereAusbildung() {
    const jetzt = Date.now();
    let geaendert = false;
    while (G.state.ausbildung.length && G.state.ausbildung[0].ende <= jetzt) {
      const a = G.state.ausbildung.shift();
      if (!CONFIG.truppen[a.typ]) continue;
      G.state.armee[a.typ] = (G.state.armee[a.typ] || 0) + 1;
      const p = G.dorf.kasernePos();
      spawneTruppe(a.typ, p.x + (Math.random() - 0.5) * 2, p.z + Math.random() * 2);
      G.ui.toast(`${CONFIG.truppen[a.typ].symbol} ${CONFIG.truppen[a.typ].name} ist bereit und folgt dir!`, 3);
      G.sound.spiele('truppe');
      geaendert = true;
    }
    if (geaendert) {
      G.pruefeTutorial();
      G.ui.panelNeu();
      G.speichern();
    }
  };
}
