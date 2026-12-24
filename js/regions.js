// Alle Gebiete der Insel.
//
// Ein neues Gebiet (zum Beispiel Schnee, Wüste, Vulkan) kommt nur durch einen neuen Eintrag hier dazu.
// Regeln, damit alte Spielstände heil bleiben:
//  - Die "id" eines Gebiets und die "id" seiner Burgen nie mehr ändern, sie stehen im Spielstand.
//  - Das neue Gebiet darf das Dorf (Radius 100 um 0,0) nicht überdecken.
//  - Die Mitte plus Radius muss innerhalb von CONFIG.welt.halbeGroesse (320) bleiben.
//  - Neue Gebiete unten anhängen, nie umsortieren.
//  - Burgen weiter weg vom Dorf bekommen eine höhere Stufe (1 bis 5).
//
// Felder:
//  x, z, radius      Lage und Grösse (Insel wächst automatisch mit)
//  gelaende          basis = Grundhöhe, hoehe = Hügelhöhe, skala = Hügelbreite, form = Spitzigkeit
//                    optional duenen = { hoehe, laenge } für lange Sandwellen
//                    optional vulkan = { x, z, radius, hoehe, krater, tiefe } für einen Kegel mit Krater
//  farben            boden, boden2 (Abwechslung), fels (steile Hänge)
//                    optional kueste (Strand), gipfel (ab Höhe 28), schnee (ab Höhe 38),
//                    helligkeit (Faktor für den Boden, über 1 für leuchtenden Schnee)
//  ressourcen        Pflanzen und Rohstoffe: art aus CONFIG.sammeln oder reine Deko ("gras", "duerrgras"),
//                    anzahl, hoehe [min, max]
//  gegner            lager = Anzahl Gegnerlager, typen = Gegnerarten aus CONFIG.gegner, anzahl = [min, max] pro Lager
//  burgen            id, name, x, z, stufe
//  burgFarben        optional: stein, steinDunkel, bergfried, hof, dach, schnee (weisse Mauerkronen)
//  truhen            Anzahl Schatztruhen
//  schaetze          optional: besondere Truhen an festen Orten: id, x, z, wert (wie schwierigkeit, aber höher)
//  wahrzeichen       optional: grosse Modelle zum Wiedererkennen: art aus WAHRZEICHEN in js/modelle.js, x, z
//  lava              optional: Lavaseen: x, z, radius. Im Krater mit krater: true. Niemand kann hineinlaufen,
//                    am Rand verbrennt sich der Spieler.
//  wetter            optional: Eintrag aus CONFIG.wetter ("schnee", "sand", "asche")
//  schwierigkeit     1 bis 5, stärkt Gegnerlager und Truhenbeute

export const DORF = {
  id: 'dorf',
  name: 'Dorf',
  x: 0,
  z: 0,
  radius: 95,
  farben: { boden: 0x7cc45a, boden2: 0x6db54e, fels: 0x8a8f7a },
  ressourcen: [
    { art: 'laubbaum', anzahl: 45, ring: [56, 88] },
    { art: 'stein', anzahl: 16, ring: [58, 88] },
    { art: 'beerenbusch', anzahl: 16, ring: [56, 85] },
    { art: 'gras', anzahl: 500, ring: [20, 90] },
  ],
};

export const REGIONS = [
  {
    id: 'wald',
    name: 'Wald',
    x: -140, z: -120, radius: 130,
    gelaende: { basis: 3, hoehe: 11, skala: 0.018, form: 1.2 },
    farben: { boden: 0x4f9a3a, boden2: 0x3e8a30, fels: 0x76806a },
    ressourcen: [
      { art: 'laubbaum', anzahl: 520, hoehe: [1.2, 30] },
      { art: 'tanne', anzahl: 110, hoehe: [4, 30] },
      { art: 'beerenbusch', anzahl: 70, hoehe: [1.2, 25] },
      { art: 'stein', anzahl: 45, hoehe: [1.2, 30] },
      { art: 'gras', anzahl: 1600, hoehe: [1.2, 30] },
    ],
    gegner: { lager: 3, typen: ['bandit', 'bandit', 'banditBogen'], anzahl: [2, 3] },
    burgen: [
      { id: 'moosburg', name: 'Moosburg', x: -78, z: -72, stufe: 1 },
      { id: 'eichenwacht', name: 'Eichenwacht', x: -180, z: -150, stufe: 4 },
    ],
    truhen: 5,
    schwierigkeit: 1,
  },
  {
    id: 'strand',
    name: 'Strand',
    x: 30, z: 165, radius: 125,
    gelaende: { basis: 1.5, hoehe: 3.5, skala: 0.02, form: 1 },
    farben: { boden: 0xe3cf92, boden2: 0xd6c07e, fels: 0xb9a57a },
    ressourcen: [
      { art: 'palme', anzahl: 190, hoehe: [0.9, 8] },
      { art: 'stein', anzahl: 55, hoehe: [0.9, 10] },
      { art: 'beerenbusch', anzahl: 45, hoehe: [1.2, 10] },
      { art: 'gras', anzahl: 500, hoehe: [1.6, 10] },
    ],
    gegner: { lager: 3, typen: ['bandit', 'banditBogen'], anzahl: [2, 4] },
    burgen: [
      { id: 'duenenfeste', name: 'Dünenfeste', x: 50, z: 150, stufe: 2 },
    ],
    truhen: 5,
    schwierigkeit: 2,
  },
  {
    id: 'berge',
    name: 'Berge',
    x: 175, z: -30, radius: 130,
    gelaende: { basis: 7, hoehe: 44, skala: 0.014, form: 1.8 },
    farben: { boden: 0x7f9a5a, boden2: 0x6c8a4c, fels: 0x8b8b88 },
    ressourcen: [
      { art: 'tanne', anzahl: 300, hoehe: [3, 34] },
      { art: 'stein', anzahl: 130, hoehe: [2, 50] },
      { art: 'goldader', anzahl: 70, hoehe: [6, 50] },
      { art: 'gras', anzahl: 600, hoehe: [2, 30] },
    ],
    gegner: { lager: 4, typen: ['bandit', 'bandit', 'banditBogen'], anzahl: [3, 4] },
    burgen: [
      { id: 'felsenhorn', name: 'Felsenhorn', x: 165, z: -10, stufe: 3 },
      { id: 'gipfelthron', name: 'Gipfelthron', x: 240, z: -100, stufe: 5 },
    ],
    truhen: 6,
    schwierigkeit: 3,
  },
  {
    id: 'frostland',
    name: 'Frostland',
    x: 40, z: -205, radius: 110,
    gelaende: { basis: 4, hoehe: 19, skala: 0.02, form: 1.4 },
    farben: { boden: 0xeef5ff, boden2: 0xd8e7f7, helligkeit: 1.25, fels: 0x8b9cad, kueste: 0xc9d8e2, gipfel: 0xe4ecf3 },
    ressourcen: [
      { art: 'schneetanne', anzahl: 250, hoehe: [1.4, 26] },
      { art: 'eiskristall', anzahl: 60, hoehe: [1.0, 30] },
      { art: 'stein', anzahl: 40, hoehe: [1.2, 30] },
      { art: 'frostbeere', anzahl: 35, hoehe: [1.4, 20] },
    ],
    gegner: { lager: 3, typen: ['frostwolf', 'bandit', 'frostwolf', 'banditBogen'], anzahl: [3, 4] },
    burgen: [
      { id: 'frostwacht', name: 'Frostwacht', x: -12, z: -172, stufe: 3 },
      { id: 'eiskrone', name: 'Eiskrone', x: 92, z: -238, stufe: 4 },
    ],
    burgFarben: { stein: 0xb4c8dc, steinDunkel: 0x6f88a4, bergfried: 0xcfdeec, hof: 0xdfe8ef, dach: 0x3f6f9e, schnee: true },
    truhen: 4,
    schaetze: [{ id: 'frostland_schatz', x: 48, z: -188, wert: 6 }],
    wahrzeichen: [{ art: 'eisring', x: 48, z: -188 }],
    schwierigkeit: 3,
    wetter: 'schnee',
  },
  {
    id: 'wueste',
    name: 'Wüste',
    x: -160, z: 142, radius: 110,
    gelaende: { basis: 3.5, hoehe: 5, skala: 0.015, form: 1, duenen: { hoehe: 5, laenge: 34 } },
    farben: { boden: 0xe0a860, boden2: 0xd0924c, fels: 0xb06a3a, kueste: 0xe8c98a },
    ressourcen: [
      { art: 'kaktus', anzahl: 130, hoehe: [1.4, 18] },
      { art: 'sandstein', anzahl: 80, hoehe: [1.2, 20] },
      { art: 'goldader', anzahl: 22, hoehe: [2, 20] },
      { art: 'palme', anzahl: 40, hoehe: [0.9, 3.4] },
      { art: 'duerrgras', anzahl: 420, hoehe: [1.6, 18] },
    ],
    gegner: { lager: 3, typen: ['skorpion', 'bandit', 'banditBogen', 'skorpion'], anzahl: [3, 4] },
    burgen: [
      { id: 'sonnentor', name: 'Sonnentor', x: -114, z: 100, stufe: 3 },
      { id: 'skorpionfels', name: 'Skorpionfels', x: -196, z: 182, stufe: 4 },
    ],
    burgFarben: { stein: 0xd8ae74, steinDunkel: 0xa87843, bergfried: 0xe6c48e, hof: 0xd9b27a, dach: 0x2f8f8a },
    truhen: 4,
    schaetze: [{ id: 'wueste_schatz', x: -196, z: 112, wert: 6 }],
    wahrzeichen: [{ art: 'saeulenruine', x: -196, z: 112 }],
    schwierigkeit: 3,
    wetter: 'sand',
  },
  {
    id: 'vulkan',
    name: 'Vulkan',
    x: 205, z: 190, radius: 110,
    gelaende: { basis: 3.5, hoehe: 9, skala: 0.022, form: 1.4, vulkan: { x: 236, z: 164, radius: 50, hoehe: 34, krater: 14, tiefe: 11 } },
    farben: { boden: 0x5c5250, boden2: 0x474040, fels: 0x352f31, kueste: 0x4a4446, gipfel: 0x332c2c, schnee: 0x3c3030 },
    ressourcen: [
      { art: 'aschebaum', anzahl: 120, hoehe: [1.4, 20] },
      { art: 'obsidian', anzahl: 80, hoehe: [1.2, 36] },
      { art: 'goldader', anzahl: 45, hoehe: [2, 36] },
      { art: 'glutbeere', anzahl: 30, hoehe: [1.4, 18] },
    ],
    gegner: { lager: 3, typen: ['glutgolem', 'bandit', 'banditBogen', 'bandit'], anzahl: [3, 4] },
    burgen: [
      { id: 'glutzitadelle', name: 'Glutzitadelle', x: 170, z: 228, stufe: 5 },
    ],
    burgFarben: { stein: 0x575055, steinDunkel: 0x2e2a2e, bergfried: 0x6a6167, hof: 0x3d3638, dach: 0xa8341c },
    truhen: 4,
    schaetze: [{ id: 'vulkan_schatz', x: 224, z: 156, wert: 8 }],
    lava: [
      { x: 236, z: 164, radius: 7, krater: true },
      { x: 192, z: 150, radius: 7 },
      { x: 166, z: 178, radius: 6 },
      { x: 222, z: 226, radius: 7 },
    ],
    schwierigkeit: 4,
    wetter: 'asche',
  },
];

// Alle Burgen aller Gebiete als flache Liste
export function alleBurgen() {
  const liste = [];
  for (const r of REGIONS) for (const b of r.burgen) liste.push({ ...b, region: r.id, farben: r.burgFarben });
  return liste;
}
