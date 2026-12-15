// Alle Werte des Spiels an einer Stelle.
// Kosten, Zeiten und Grössen werden nur hier geändert.

export const CONFIG = {
  version: 1,

  welt: {
    seed: 7331,              // fester Startwert: die Insel sieht immer gleich aus
    inselRadius: 290,        // ungefährer Radius der Insel in Metern
    chunkGroesse: 60,        // Kantenlänge eines Feldes (Chunk)
    chunkSegmente: 20,       // Rasterpunkte pro Feldkante (60 / 20 = 3 m Raster)
    chunksProSeite: 12,      // 12 x 12 Felder = 720 m Weltbreite
    meeresTiefe: -14,        // Höhe des Meeresbodens
    wasserHoehe: 0,          // Meeresspiegel
    wellenHoehe: 0.35,
    dorfRadius: 32,          // ebener Platz in der Mitte für das Dorf
    dorfHoehe: 3,
    weltRand: 340,           // weiter kann die Figur nicht laufen
  },

  pflanzen: {
    // Dichte pro 100 m² ausserhalb aller Gebiete (Wiese)
    grund: { baeume: 0.18, steine: 0.06, buesche: 0.25, gras: 3.0, baumarten: ['laub'] },
  },

  tagNacht: {
    tagLaenge: 480,          // Sekunden für einen ganzen Tag
    startZeit: 0.32,         // 0 = Mitternacht, 0.25 = Sonnenaufgang, 0.5 = Mittag
  },

  spieler: {
    gehen: 6,
    rennen: 11,
    sprungKraft: 8.5,
    schwerkraft: 26,
    beschleunigung: 12,
    drehTempo: 12,
    radius: 0.45,
    maxWasserTiefe: 1.1,     // so tief kann die Figur ins Wasser waten
    start: { x: 0, z: 14 },
  },

  kamera: {
    abstand: 9,
    minAbstand: 4,
    maxAbstand: 20,
    hoehe: 1.6,              // Blickpunkt über den Füssen
    empfindlichkeit: 0.0025, // Maus
    touchEmpfindlichkeit: 0.005,
    minNeigung: -0.15,
    maxNeigung: 1.25,
    startNeigung: 0.38,
    weichheit: 10,
    sichtfeld: 60,
  },

  grafik: {
    hoch: {
      pixelRatio: 2,
      schattenGroesse: 2048,
      schattenBereich: 55,
      sichtweite: 260,
      objektSichtweite: 170,
      grasSichtweite: 70,
      pflanzenFaktor: 1,
      antialias: true,
    },
    niedrig: {
      pixelRatio: 1.25,
      schattenGroesse: 1024,
      schattenBereich: 40,
      sichtweite: 180,
      objektSichtweite: 120,
      grasSichtweite: 40,
      pflanzenFaktor: 0.6,
      antialias: false,
    },
  },

  farben: {
    wiese: 0x7cc35a,
    sand: 0xe9d6a0,
    nasserSand: 0xc8b07a,
    meeresboden: 0x9c8a62,
    fels: 0x8e8a80,
    schnee: 0xf2f5f8,
    wasser: 0x2f9fd0,
    dorfplatz: 0xc9b07a,
  },
};
