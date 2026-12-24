// Aufträge nach dem Tutorial: Fortschritt zählen, Belohnung geben, Ziel für den Wegweiser nennen.
import { CONFIG, ROHSTOFF_SYMBOL } from './config.js';
import { zahl, kostenText, himmelsrichtung } from './hilfe.js';

export function erstelleAuftraege(G) {
  const liste = CONFIG.auftraege;

  // Schwächste Burg, die noch nicht erobert ist
  function naechsteBurg(nurEntdeckte) {
    let best = null;
    for (const b of G.kampf.burgen) {
      if (b.erobert || (nurEntdeckte && !b.entdeckt)) continue;
      if (!best || b.stufe < best.stufe) best = b;
    }
    return best;
  }

  const erobert = () => G.kampf.burgen.filter((b) => b.erobert).length;

  // [bisher, nötig]
  function fortschritt(a) {
    const st = G.state;
    if (a.art === 'gebaeude') return [st.gebaeude.filter((b) => b.typ === a.typ && b.stufe >= a.stufe).length, a.ziel];
    if (a.art === 'truppen') return [a.typ ? st.armee[a.typ] || 0 : Object.values(st.armee).reduce((s, n) => s + n, 0), a.ziel];
    if (a.art === 'truhen') return [Object.keys(st.truhen).length, a.ziel];
    if (a.art === 'lager') return [st.statistik.lager || 0, a.ziel];
    // Wer Überfälle abgeschaltet hat, darf hier nicht hängen bleiben
    if (a.art === 'ueberfall') return [G.einstellungen.ueberfaelle ? st.ueberfall.abgewehrt : a.ziel, a.ziel];
    if (a.art === 'burgen') return [erobert(), a.ziel === 'alle' ? G.kampf.burgen.length : a.ziel];
    return [1, 1];
  }

  const tutorialFertig = () => G.state.tutorial >= CONFIG.tutorial.length;
  const aktueller = () => (tutorialFertig() ? liste[G.state.auftrag] || null : null);

  return {
    aktueller,

    // Schliesst alle erfüllten Aufträge ab, auch mehrere auf einmal (z. B. bei älteren Spielständen)
    pruefe() {
      if (!tutorialFertig()) return;
      const lohn = {};
      const fertig = [];
      while (G.state.auftrag < liste.length) {
        const a = liste[G.state.auftrag];
        const [ist, soll] = fortschritt(a);
        if (ist < soll) break;
        fertig.push(a);
        for (const r of Object.keys(a.lohn)) lohn[r] = (lohn[r] || 0) + a.lohn[r];
        G.state.auftrag++;
      }
      if (!fertig.length) return;
      // Belohnungen dürfen wie Beute über das Lagerlimit gehen
      const p = G.spieler.pos;
      G.rohstoffHinzu(lohn, p.x, p.y + 2.6, p.z, true);
      G.ui.aufgabeErledigt();
      const name = fertig.length === 1 ? `Auftrag erledigt: ${fertig[0].text}` : `${fertig.length} Aufträge erledigt`;
      G.ui.toast(`✅ ${name}! Belohnung: ${kostenText(lohn)}`, 5);
      G.sound.spiele('erfolg');
      if (aktueller()?.art === 'ueberfall') G.ueberfall.baldStarten();
      G.speichern();
    },

    // Texte für die Aufgabenbox
    anzeige() {
      const a = aktueller();
      if (!a) return { titel: 'Freies Spiel', text: 'Alle Aufträge erledigt!', hinweis: 'Die Insel gehört dir. Baue dein Dorf aus und wehre Überfälle ab.' };
      const [ist, soll] = fortschritt(a);
      let hinweis = a.hinweis || '';
      if (a.art === 'burgen') {
        const b = naechsteBurg(false);
        if (b) hinweis = `Nächstes Ziel: ${b.name} (Stufe ${b.stufe}) im ${himmelsrichtung(b.x, b.z)}.`;
      }
      const lohn = Object.keys(a.lohn).map((r) => `${ROHSTOFF_SYMBOL[r]} ${zahl(a.lohn[r])}`).join('  ');
      return {
        titel: `Auftrag ${G.state.auftrag + 1} / ${liste.length}`,
        text: soll > 1 ? `${a.text} (${Math.min(ist, soll)} / ${soll})` : a.text,
        hinweis: `${hinweis} Belohnung: ${lohn}`.trim(),
      };
    },

    // Ort der aktuellen Aufgabe für den Wegweiser, oder null
    ziel() {
      const st = G.state;
      if (!tutorialFertig()) {
        const id = CONFIG.tutorial[st.tutorial].id;
        if (id === 'truppe' && G.dorf.kaserneStufe() > 0) {
          const p = G.dorf.kasernePos();
          return { x: p.x, z: p.z, name: 'Kaserne' };
        }
        if (id === 'burg' || id === 'angriff') {
          const b = naechsteBurg(id === 'angriff');
          return b && { x: b.x, z: b.z, name: b.name };
        }
        return null;
      }
      if (aktueller()?.art !== 'burgen') return null;
      // Unentdeckte Burgen verrät der Wegweiser nicht, nur die Himmelsrichtung im Text
      const b = naechsteBurg(false);
      return b && b.entdeckt ? { x: b.x, z: b.z, name: b.name } : null;
    },
  };
}
