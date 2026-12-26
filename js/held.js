// Heldenstufe: Erfahrung sammeln, aufsteigen, mehr Schaden und Leben für die Spielfigur.
import { CONFIG } from './config.js';
import { epFuerStufe } from './speichern.js';

export function erstelleHeld(G) {
  const c = CONFIG.held;
  const stand = () => G.state.held;

  const held = {
    get stufe() { return stand().stufe; },
    schadenFaktor: () => 1 + c.schadenProStufe * (stand().stufe - 1),
    lebenBonus: () => c.lebenProStufe * (stand().stufe - 1),
    // Anteil bis zur nächsten Stufe (0 bis 1)
    fortschritt: () => (stand().stufe >= c.maxStufe ? 1 : Math.min(1, stand().ep / epFuerStufe(stand().stufe))),
    text: () => (stand().stufe >= c.maxStufe
      ? `⭐ Held Stufe ${stand().stufe} (höchste)`
      : `⭐ Held Stufe ${stand().stufe} · ${Math.floor(stand().ep)} / ${epFuerStufe(stand().stufe)} EP`) + (G.kampf.ruhm() ? ` · 🏆 ${G.kampf.ruhm()}` : ''),
    ep(n) {
      const h = stand();
      if (!(n > 0) || h.stufe >= c.maxStufe) return;
      h.ep += n;
      let auf = 0;
      while (h.stufe < c.maxStufe && h.ep >= epFuerStufe(h.stufe)) {
        h.ep -= epFuerStufe(h.stufe);
        h.stufe++;
        auf++;
      }
      if (h.stufe >= c.maxStufe) h.ep = 0;
      if (!auf) return;
      const sp = G.spieler;
      sp.maxLeben = sp.berechneMaxLeben();
      if (!sp.tot) sp.leben = sp.maxLeben;
      G.ui.toast(`⭐ Heldenstufe ${h.stufe}! +${Math.round(c.schadenProStufe * auf * 100)} % Schaden, +${c.lebenProStufe * auf} Leben`, 5);
      const ruf = CONFIG.spieler.ruf.abStufe;
      if (h.stufe >= ruf && h.stufe - auf < ruf) G.ui.toast(`📣 Neu: Schlachtruf! ${G.istMobil ? 'Tippe auf 📣' : 'Taste R'} stärkt deine Truppen für ${CONFIG.spieler.ruf.dauer} Sekunden.`, 7);
      G.effekte.funken(sp.pos.x, sp.pos.y + 1, sp.pos.z, { farben: [0xffd24a, 0xfff3b0, 0xf2c230], anzahl: 36, tempo: 6, hoch: 6, groesse: 0.2, dauer: 1.1 });
      G.sound.spiele('aufstieg');
      G.aufgaben.pruefe();
    },
  };
  return held;
}
