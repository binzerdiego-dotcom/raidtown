// Alle Gebiete der Insel.
// Ein neues Gebiet (z. B. Schnee, Wüste, Vulkan) entsteht nur durch einen neuen Eintrag hier.
// Jeder Eintrag braucht eine feste, eindeutige id. Bestehende ids nie ändern oder löschen,
// sonst passen alte Spielstände nicht mehr.
//
// Felder:
//   id, name           eindeutige Kennung und Anzeigename
//   position {x, z}    Mittelpunkt in Metern (Dorf liegt bei 0, 0)
//   radius             Grösse in Metern, die Ränder gehen weich ineinander über
//   farben             boden (Gras/Boden), stein (Felsen und steile Hänge)
//   gelaende           grund (Anhebung), huegel (weiche Hügel), grate (Bergkämme), frequenz
//   pflanzen           Dichte pro 100 m² und erlaubte Baumarten (laub, nadel, palme)
//   rohstoffe          welche Rohstoffe hier vorkommen
//   gegner             Gegnertypen in diesem Gebiet
//   burgen             Burgen mit fester id, Position und Stufe. Das Gelände wird dort
//                      automatisch eingeebnet. Die Position muss auf festem Land liegen.
//   schwierigkeit      1 (leicht) bis 5 (schwer)

export const REGIONS = [
  {
    id: 'wald',
    name: 'Flüsterwald',
    position: { x: -140, z: -40 },
    radius: 150,
    farben: { boden: 0x4f9a43, stein: 0x7d8077 },
    gelaende: { grund: 2, huegel: 9, grate: 0, frequenz: 0.018 },
    pflanzen: { baeume: 2.4, steine: 0.12, buesche: 0.9, gras: 4, baumarten: ['laub', 'nadel'], steinGroesse: 1 },
    rohstoffe: ['holz', 'nahrung'],
    gegner: ['wolf', 'raeuber'],
    burgen: [
      { id: 'burg_moosfels', name: 'Moosfels', x: -95, z: 40, stufe: 1 },
      { id: 'burg_dornwacht', name: 'Dornwacht', x: -165, z: -83, stufe: 3 },
    ],
    schwierigkeit: 1,
  },
  {
    id: 'strand',
    name: 'Sonnenküste',
    position: { x: 20, z: 165 },
    radius: 140,
    farben: { boden: 0xcfd27e, stein: 0xb3a58a },
    gelaende: { grund: -1.5, huegel: 3, grate: 0, frequenz: 0.03 },
    pflanzen: { baeume: 0.35, steine: 0.08, buesche: 0.3, gras: 2, baumarten: ['palme'], steinGroesse: 0.8 },
    rohstoffe: ['nahrung', 'gold'],
    gegner: ['krabbe', 'pirat'],
    burgen: [
      { id: 'burg_gischtturm', name: 'Gischtturm', x: 41, z: 170, stufe: 2 },
    ],
    schwierigkeit: 2,
  },
  {
    id: 'berge',
    name: 'Graukamm',
    position: { x: 140, z: -120 },
    radius: 140,
    farben: { boden: 0x8a9a62, stein: 0x8f8a82 },
    gelaende: { grund: 8, huegel: 10, grate: 48, frequenz: 0.014 },
    pflanzen: { baeume: 0.5, steine: 0.7, buesche: 0.2, gras: 1.2, baumarten: ['nadel'], steinGroesse: 1.6 },
    rohstoffe: ['stein', 'gold'],
    gegner: ['bergtroll', 'raeuber'],
    burgen: [
      { id: 'burg_eisenwall', name: 'Eisenwall', x: 99, z: -168, stufe: 4 },
      { id: 'burg_adlerhorst', name: 'Adlerhorst', x: 181, z: -94, stufe: 5 },
    ],
    schwierigkeit: 4,
  },
];

export function regionNachId(id) {
  return REGIONS.find((r) => r.id === id) || null;
}
