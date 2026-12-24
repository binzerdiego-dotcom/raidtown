// Schnellreise ins Dorf und zu eroberten Burgen. Der Trupp kommt mit.
import { CONFIG } from './config.js';
import { el } from './hilfe.js';

export function erstelleReise(G) {
  const blende = document.getElementById('blende');
  let unterwegs = false;

  const vorTor = (b) => b.welt(0, b.hs + 8);

  // ziel: null = Dorf, sonst eine eroberte Burg
  function pruefe(ziel) {
    const p = G.spieler.pos;
    if (G.spieler.tot) return 'Du bist gerade besiegt';
    if (ziel ? Math.hypot(p.x - ziel.x, p.z - ziel.z) < ziel.hs + 20 : Math.hypot(p.x, p.z) < CONFIG.reise.abstandVomDorf) return 'Du bist schon hier';
    if (G.kampf.imKampf()) return 'Nicht während eines Kampfes';
    if (ziel && !ziel.erobert) return 'Diese Burg gehört dir noch nicht';
    return null;
  }

  function los(ziel) {
    const grund = unterwegs ? 'Du bist schon unterwegs' : pruefe(ziel);
    if (grund) { G.ui.toast(grund); G.sound.spiele('fehler'); return false; }
    unterwegs = true;
    G.karte.schliesse();
    G.ui.schliessePanel();
    G.dorf.abbrechen();
    blende.classList.add('an');
    G.sound.spiele('reise');
    setTimeout(() => {
      unterwegs = false;
      blende.classList.remove('an');
      // In der Zwischenzeit kann das Spiel beendet oder die Figur besiegt worden sein
      if (G.modus !== 'spiel' || G.spieler.tot) return;
      const p = ziel ? vorTor(ziel) : { x: 1.5, z: 9 };
      G.spieler.teleport(p.x, p.z);
      G.kampf.truppenHolen();
      G.ui.toast(ziel ? `🏰 ${ziel.name}` : '🏘️ Zurück im Dorf', 2);
      G.speichern();
    }, 380);
    return true;
  }

  return {
    pruefe,
    los,
    // Hängt einen Reise-Knopf in ein Panel
    knopf(box, ziel) {
      const grund = pruefe(ziel);
      const k = el('button', 'gross', ziel ? '🐎 Hierher reisen' : '🐎 Ins Dorf reisen');
      k.disabled = !!grund;
      k.addEventListener('click', () => los(ziel));
      box.append(k);
      if (grund) box.append(el('div', 'grund', grund));
    },
    dorfPanel() {
      G.ui.oeffnePanel('🏘️ Dein Dorf', (box) => {
        box.append(el('p', '', `Rathaus Stufe ${G.dorf.rathausStufe()} · ${G.state.gebaeude.length} Gebäude`));
        box.append(el('p', 'klein', 'Die Reise geht sofort, dein Trupp kommt mit.'));
        G.reise.knopf(box, null);
        return null;
      });
    },
  };
}
