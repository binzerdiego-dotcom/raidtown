// Alle Gebiete der Insel.
//
// Ein neues Gebiet (zum Beispiel Schnee, Wüste, Vulkan) kommt nur durch einen neuen Eintrag hier dazu.
// Regeln, damit alte Spielstände heil bleiben:
//  - Die "id" eines Gebiets und die "id" seiner Burgen nie mehr ändern, sie stehen im Spielstand.
//  - Das neue Gebiet darf das Dorf (Radius 100 um 0,0) nicht überdecken.
//  - Die Mitte plus Radius muss innerhalb von CONFIG.welt.halbeGroesse (320) bleiben.
//  - Burgen weiter weg vom Dorf bekommen eine höhere Stufe (1 bis 5).
//
// Felder:
//  x, z, radius      Lage und Grösse (Insel wächst automatisch mit)
//  gelaende          basis = Grundhöhe, hoehe = Hügelhöhe, skala = Hügelbreite, form = Spitzigkeit
//  farben            boden, boden2 (Abwechslung), fels (steile Hänge)
//  ressourcen        Pflanzen und Rohstoffe: art aus CONFIG.sammeln (oder "gras"), anzahl, hoehe [min, max]
//  gegner            lager = Anzahl Gegnerlager, typen = Gegnerarten aus CONFIG.gegner, anzahl = [min, max] pro Lager
//  burgen            id, name, x, z, stufe
//  truhen            Anzahl Schatztruhen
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
];

// Alle Burgen aller Gebiete als flache Liste
export function alleBurgen() {
  const liste = [];
  for (const r of REGIONS) for (const b of r.burgen) liste.push({ ...b, region: r.id });
  return liste;
}
