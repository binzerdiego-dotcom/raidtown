// Fasst alles zusammen, was nur fürs Auge da ist: Himmel, Wege, Lichter und Natur.
// Nichts davon ändert das Spiel oder steht im Spielstand.
import { CONFIG } from './config.js';
import { erstelleHimmel } from './himmel.js';
import { erstellePfade } from './pfade.js';
import { erstelleLichter } from './lichter.js';
import { erstelleNatur } from './natur.js';
import { standardZustand } from './speichern.js';

export function erstelleStimmung(G) {
  G.pfade = erstellePfade(G);
  const himmel = erstelleHimmel(G);
  const lichter = erstelleLichter(G);
  const natur = erstelleNatur(G);
  return {
    // Als Letztes vor dem Zeichnen aufrufen
    update(dt, ziel) {
      G.pfade.update();
      himmel.update();
      lichter.update(dt);
      natur.update(dt, ziel);
    },
  };
}

// Dorf hinter dem Startmenü, solange es noch keinen eigenen Spielstand gibt
export function schaudorf() {
  const z = standardZustand();
  z.grundstueck = CONFIG.schaudorf.grundstueck;
  z.gebaeude = CONFIG.schaudorf.gebaeude.map(([typ, stufe, gx, gz, rot = 0], i) => ({ id: i + 1, typ, stufe, zielStufe: stufe, gx, gz, rot, bauEnde: 0 }));
  return z;
}
