// Alle Kosten, Zeiten und Werte des Spiels an einer Stelle.
// Zeiten in Sekunden, Produktion pro Minute, Entfernungen in Welteinheiten (1 Einheit = etwa 1 Meter).

export const CONFIG = {
  version: 3,
  speicherSchluessel: 'raidtown_spielstand',
  einstellungenSchluessel: 'raidtown_einstellungen',
  autoSpeichernAlle: 15,
  offlineMaxStunden: 8,

  welt: {
    seed: 1337,
    halbeGroesse: 320,
    rasterSchritt: 2.5,
    chunkZellen: 16,
    vegetationsZelle: 64,
    dorfNiveau: 2.5,
    tagDauer: 480,
    startZeit: 0.3,
    respawnZeit: 90,
    sichtweite: { niedrig: 150, mittel: 210, hoch: 290 },
    grasDichte: { niedrig: 0, mittel: 0.55, hoch: 1 },
    grasSichtweite: 80,
    schattenGroesse: { niedrig: 0, mittel: 1024, hoch: 2048 },
    pixelRatio: { niedrig: 1, mittel: 1.5, hoch: 2 },
    // Automatische Auflösung: unter "langsam" Bildern pro Sekunde wird sie gesenkt, über "schnell" wieder erhöht
    autoAufloesung: { langsam: 27, schnell: 50, schritt: 0.15, min: 0.55, pruefenAlle: 3 },
  },

  spieler: {
    gehen: 7,
    rennen: 12.5,
    leben: 150,
    lebenProRathausStufe: 40,
    schaden: 16,
    angriffsReichweite: 2.8,
    angriffsWinkel: 1.4,
    angriffsPause: 0.55,
    regeneration: 4,
    regenerationsPause: 4,
    kameraAbstand: 10,
    kameraMin: 4.5,
    kameraMax: 18,
    radius: 0.45,
    interaktionsReichweite: 3.2,
    // Ausweichrolle: kurz schnell und unverwundbar
    rolle: { dauer: 0.38, tempo: 21, pause: 1.0, unverwundbar: 0.36 },
    // Drei Hiebe hintereinander: der dritte trifft härter, weiter und stösst zurück
    kombo: { fenster: 0.95, schaden: [1, 1, 1.8], reichweitePlus: [0, 0, 0.7], winkel: [1.4, 1.4, 2.6], rueckstoss: [3, 3, 8] },
    // Schlachtruf (Taste R): Truppen in der Nähe werden etwas geheilt und kämpfen kurz stärker und schneller
    ruf: { abStufe: 3, dauer: 8, pause: 45, schaden: 1.3, tempo: 1.25, heilung: 0.15, radius: 28 },
  },

  // Erfahrung (EP) gibt es für besiegte Gegner, Burgen, Truhen und abgewehrte Überfälle
  held: {
    maxStufe: 10,
    epBasis: 60,
    epFaktor: 1.45,
    schadenProStufe: 0.06,
    lebenProStufe: 12,
    epProGegnerLeben: 0.2,
    epProBurgstufe: 40,
    epTruhe: 10,
    epReichweite: 70,
  },

  start: { holz: 20, stein: 10, nahrung: 50, gold: 30 },

  // Was der Spieler mit E sammeln kann
  sammeln: {
    laubbaum: { rohstoff: 'holz', menge: 8, dauer: 1.1, text: 'Baum fällen', radius: 0.55 },
    tanne: { rohstoff: 'holz', menge: 8, dauer: 1.1, text: 'Tanne fällen', radius: 0.5 },
    palme: { rohstoff: 'holz', menge: 6, dauer: 0.9, text: 'Palme fällen', radius: 0.45 },
    stein: { rohstoff: 'stein', menge: 6, dauer: 1.2, text: 'Stein abbauen', radius: 1.0 },
    goldader: { rohstoff: 'gold', menge: 5, dauer: 1.5, text: 'Gold schürfen', radius: 1.0 },
    beerenbusch: { rohstoff: 'nahrung', menge: 7, dauer: 0.8, text: 'Beeren pflücken', radius: 0 },
    // Die ferneren Gebiete geben mehr pro Stück
    schneetanne: { rohstoff: 'holz', menge: 11, dauer: 1.2, text: 'Schneetanne fällen', radius: 0.5 },
    eiskristall: { rohstoff: 'stein', menge: 11, dauer: 1.3, text: 'Eiskristall brechen', radius: 1.0 },
    frostbeere: { rohstoff: 'nahrung', menge: 11, dauer: 0.9, text: 'Frostbeeren pflücken', radius: 0 },
    kaktus: { rohstoff: 'nahrung', menge: 10, dauer: 1.0, text: 'Kaktusfeigen pflücken', radius: 0.55 },
    sandstein: { rohstoff: 'stein', menge: 10, dauer: 1.2, text: 'Sandstein abbauen', radius: 1.1 },
    aschebaum: { rohstoff: 'holz', menge: 12, dauer: 1.1, text: 'Verkohlten Baum fällen', radius: 0.45 },
    obsidian: { rohstoff: 'stein', menge: 14, dauer: 1.4, text: 'Obsidian abbauen', radius: 1.0 },
    glutbeere: { rohstoff: 'nahrung', menge: 13, dauer: 0.9, text: 'Glutbeeren pflücken', radius: 0 },
  },

  dorf: {
    zelle: 3,
    grundstueck: [15, 19, 23, 27, 31],
    grundstueckKosten: [0, 60, 150, 300, 600],
    abrissErstattung: 0.5,
    abrissRueckgaengig: 12, // so viele Sekunden lässt sich ein Abriss zurücknehmen
  },

  // Helligkeit des ganzen Bildes (1 = unverändert)
  himmel: { helligkeit: 1.34 },

  // Wege im Dorf. belag: Farben je Rathausstufe (Rand, dunkler Ton, heller Ton)
  pfade: {
    breite: 2.3,
    platzRadius: 8.6,
    laternenAbstand: 9,
    laternenMax: 26,
    belag: [
      [0x8fa653, 0x9c7a4c, 0xb08d5c],
      [0x8fa653, 0xa5845a, 0xbb9b6b],
      [0x94a163, 0xa89a80, 0xc0b195],
      [0x94a163, 0x9d9a92, 0xb9b5aa],
      [0x9a9c78, 0xa9a7a6, 0xcbc7c0],
    ],
  },

  // Nur Dekoration: Wind (Biegung), Blumenwiese um den Spieler, Tiere
  natur: {
    wind: { baum: 0.0065, busch: 0.05, gras: 0.22 },
    wieseRadius: { niedrig: 20, mittel: 38, hoch: 52 },
    wieseMax: { niedrig: 60, mittel: 320, hoch: 620 },
    schmetterlinge: 9,
    voegel: 6,
    gluehwuermchen: 70,
  },

  // Dorf hinter dem Startmenü beim ersten Besuch: [typ, stufe, gx, gz, drehung]
  schaudorf: {
    grundstueck: 2,
    gebaeude: [
      ['rathaus', 4, -1, -1], ['kaserne', 3, -8, -7], ['bauernhof', 3, 5, 5], ['bauernhof', 4, 1, 6], ['haus', 3, -5, -6], ['haus', 4, 4, -5],
      ['haus', 2, 7, -2, 3], ['haus', 5, -7, 1, 1], ['haus', 3, -5, 5, 2], ['holzfaeller', 3, -9, -2, 1], ['steinbruch', 3, 8, -8],
      ['goldmine', 3, 8, 2, 3], ['lager', 4, 0, -8], ['wachturm', 4, -10, 10], ['wachturm', 4, 10, 10], ['wachturm', 4, -11, -11], ['wachturm', 4, 11, -11],
    ],
  },

  // Stufe 1 kostet "kosten", jede weitere Stufe kostet kosten * kostenFaktor^(stufe-1)
  // max: erlaubte Anzahl je Rathausstufe 1..5
  gebaeude: {
    rathaus: {
      name: 'Rathaus', symbol: '🏛️',
      beschreibung: 'Herz des Dorfes. Seine Stufe begrenzt alle anderen Gebäude und das Lager.',
      groesse: [3, 3], kosten: { holz: 120, stein: 90, gold: 40 }, kostenFaktor: 2.1,
      bauzeit: 12, bauzeitFaktor: 1.6, max: [1, 1, 1, 1, 1], baubar: false,
      lagerBasis: [300, 600, 1000, 1600, 2500], einwohner: [3, 4, 5, 6, 8],
    },
    haus: {
      name: 'Haus', symbol: '🏠', beschreibung: 'Bietet Einwohnern Platz. Mehr Einwohner = mehr Truppen.',
      groesse: [2, 2], kosten: { holz: 40, stein: 5 }, kostenFaktor: 1.7,
      bauzeit: 5, bauzeitFaktor: 1.5, max: [2, 4, 6, 8, 10], einwohner: [3, 5, 7, 10, 14],
    },
    holzfaeller: {
      name: 'Holzfäller', symbol: '🪓', beschreibung: 'Produziert laufend Holz.',
      groesse: [2, 2], kosten: { holz: 30, stein: 10 }, kostenFaktor: 1.7,
      bauzeit: 5, bauzeitFaktor: 1.5, max: [1, 2, 3, 3, 4], produktion: { holz: [8, 13, 19, 27, 36] },
    },
    steinbruch: {
      name: 'Steinbruch', symbol: '⛏️', beschreibung: 'Produziert laufend Stein.',
      groesse: [2, 2], kosten: { holz: 45 }, kostenFaktor: 1.7,
      bauzeit: 6, bauzeitFaktor: 1.5, max: [1, 2, 2, 3, 3], produktion: { stein: [5, 9, 14, 20, 27] },
    },
    bauernhof: {
      name: 'Bauernhof', symbol: '🌾', beschreibung: 'Produziert laufend Nahrung.',
      groesse: [3, 3], kosten: { holz: 40, stein: 10 }, kostenFaktor: 1.7,
      bauzeit: 6, bauzeitFaktor: 1.5, max: [1, 2, 3, 3, 4], produktion: { nahrung: [8, 13, 19, 27, 36] },
    },
    goldmine: {
      name: 'Goldmine', symbol: '🪙', beschreibung: 'Fördert laufend Gold.',
      groesse: [2, 2], kosten: { holz: 60, stein: 40 }, kostenFaktor: 1.75,
      bauzeit: 8, bauzeitFaktor: 1.5, max: [1, 1, 2, 2, 3], produktion: { gold: [3, 5, 8, 12, 16] },
    },
    lager: {
      name: 'Lager', symbol: '📦', beschreibung: 'Erhöht, wie viele Rohstoffe du lagern kannst.',
      groesse: [2, 2], kosten: { holz: 50, stein: 20 }, kostenFaktor: 1.7,
      bauzeit: 6, bauzeitFaktor: 1.5, max: [1, 1, 2, 2, 3], lager: [300, 600, 1000, 1500, 2200],
    },
    kaserne: {
      name: 'Kaserne', symbol: '⚔️', beschreibung: 'Bildet Truppen aus. Höhere Stufen schalten neue Truppen frei und bilden schneller aus. Zwei Kasernen arbeiten zusammen.',
      groesse: [3, 3], kosten: { holz: 60, stein: 30 }, kostenFaktor: 1.8,
      bauzeit: 8, bauzeitFaktor: 1.5, max: [1, 1, 1, 2, 2],
      tempo: [1, 1.2, 1.45, 1.75, 2.2], // so viel schneller geht die Ausbildung, mehrere Kasernen zählen zusammen
    },
    mauer: {
      name: 'Mauer', symbol: '🧱', beschreibung: 'Hält Banditen bei Überfällen auf. Lass eine Lücke, damit alle dort durch müssen. Jede Mauerstufe gibt deinen Truppen etwas mehr Leben (höchstens +25 %).',
      groesse: [1, 1], kosten: { holz: 6, stein: 2 }, kostenFaktor: 1.8,
      bauzeit: 1, bauzeitFaktor: 1.3, max: [20, 40, 60, 80, 100], lebenBonusProStufe: 0.004, lebenBonusMax: 0.25,
    },
    wachturm: {
      name: 'Wachturm', symbol: '🗼', beschreibung: 'Schiesst bei Überfällen auf Banditen und deckt die Karte rund ums Dorf auf. Der höchste Turm gibt deinen Truppen mehr Schaden.',
      groesse: [1, 1], kosten: { holz: 40, stein: 30 }, kostenFaktor: 1.8,
      bauzeit: 5, bauzeitFaktor: 1.5, max: [1, 2, 3, 4, 5], schadenBonus: [0.05, 0.1, 0.15, 0.2, 0.3], sicht: [50, 65, 80, 95, 115],
    },
  },

  truppen: {
    schwert: {
      name: 'Schwertkämpfer', symbol: '🗡️', leben: 70, schaden: 10, reichweite: 1.9, tempo: 6.2, pause: 1.0,
      kosten: { nahrung: 15, gold: 5 }, zeit: 6, kaserne: 1, platz: 1,
      staerke: 'Stark gegen Bogenschützen und Rammböcke', schwaeche: 'Schwach gegen Schildträger',
    },
    bogen: {
      name: 'Bogenschütze', symbol: '🏹', leben: 35, schaden: 9, reichweite: 15, tempo: 6.2, pause: 1.4, fernkampf: true,
      kosten: { holz: 10, nahrung: 15, gold: 8 }, zeit: 8, kaserne: 2, platz: 1,
      staerke: 'Schiesst über Mauern, trifft Turmschützen', schwaeche: 'Wenig Leben, schwach gegen Tore und Schilde',
    },
    schild: {
      name: 'Schildträger', symbol: '🛡️', leben: 150, schaden: 5, reichweite: 1.9, tempo: 4.8, pause: 1.1, lockt: true,
      kosten: { stein: 15, nahrung: 20, gold: 10 }, zeit: 10, kaserne: 2, platz: 1,
      staerke: 'Hält viel aus, zieht Angriffe auf sich, hält Pfeile ab', schwaeche: 'Langsam und wenig Schaden',
    },
    ramme: {
      name: 'Rammbock', symbol: '🪵', leben: 220, schaden: 45, reichweite: 3.2, tempo: 3.6, pause: 2.0, nurBauwerke: true,
      kosten: { holz: 60, stein: 20, gold: 20 }, zeit: 14, kaserne: 3, platz: 2,
      staerke: 'Bricht Burgtore in Sekunden auf', schwaeche: 'Greift keine Einheiten an, langsam',
    },
    // heilt: Leben pro Zauber für die am stärksten verletzte Truppe (oder den Helden) in Reichweite
    heiler: {
      name: 'Heilerin', symbol: '💚', leben: 45, schaden: 0, reichweite: 7, tempo: 6.0, pause: 1.5, heilt: 10,
      kosten: { nahrung: 25, gold: 20 }, zeit: 12, kaserne: 3, platz: 1,
      staerke: 'Heilt verletzte Truppen und den Helden', schwaeche: 'Greift nicht an, wenig Leben',
    },
  },

  // schlange: so viele Truppen warten höchstens, entlassen: Anteil der Kosten, der zurückkommt
  ausbildung: { schlange: 20, aufEinmal: 5, entlassen: 0.5 },

  gegner: {
    schwert: { name: 'Wache', leben: 50, schaden: 7, reichweite: 1.9, tempo: 5.2, pause: 1.1 },
    bogen: { name: 'Schütze', leben: 30, schaden: 6, reichweite: 16, tempo: 5.2, pause: 1.7, fernkampf: true },
    schild: { name: 'Schildwache', leben: 110, schaden: 4, reichweite: 1.9, tempo: 4.4, pause: 1.2 },
    turm: { name: 'Turmschütze', leben: 40, schaden: 6, reichweite: 20, tempo: 0, pause: 1.9, fernkampf: true },
    boss: {
      name: 'Burgherr', leben: 200, schaden: 11, reichweite: 2.6, tempo: 4.6, pause: 1.7, flaeche: 2.6,
      // Wuchtschlag mit rotem Warnkreis: wer rechtzeitig herausläuft oder ausweicht, bekommt nichts ab
      wucht: { alle: 8, warnung: 1.3, radius: 5.5, schadenSpieler: 2.4, schadenTruppen: 1.1 },
      // Ab dieser Burgstufe ruft er bei halbem Leben Wachen zu Hilfe (Burgstufe - 1 Stück) ...
      verstaerkung: { abStufe: 3, beiLeben: 0.5 },
      // ... und gerät kurz vor dem Ende in Raserei: schlägt schneller zu und läuft schneller
      raserei: { abStufe: 4, beiLeben: 0.3, pause: 0.6, tempo: 1.3 },
    },
    bandit: { name: 'Bandit', leben: 40, schaden: 6, reichweite: 1.9, tempo: 5.5, pause: 1.1 },
    banditBogen: { name: 'Wegelagerer', leben: 28, schaden: 5, reichweite: 14, tempo: 5.5, pause: 1.8, fernkampf: true },
    // Tiere und Wesen der ferneren Gebiete, sie leben in den Gegnerlagern.
    // angriffsKat, zielKat: welche Zeile und Spalte in kampf.bonus für sie gilt (schild = Panzer, Pfeile prallen ab)
    frostwolf: { name: 'Frostwolf', leben: 32, schaden: 4, reichweite: 1.7, tempo: 8.2, pause: 0.9, radius: 0.6, angriffsKat: 'bandit', zielKat: 'bogen' },
    skorpion: { name: 'Sandskorpion', leben: 60, schaden: 8, reichweite: 2.3, tempo: 4.0, pause: 1.7, radius: 0.8, angriffsKat: 'bandit', zielKat: 'schild' },
    glutgolem: { name: 'Glutgolem', leben: 105, schaden: 10, reichweite: 2.6, tempo: 3.0, pause: 2.3, flaeche: 2.2, radius: 0.95, angriffsKat: 'boss', zielKat: 'schild', lavafest: true },
  },

  // Schadensmultiplikator: bonus[Angreifer][Ziel], fehlende Einträge = 1
  kampf: {
    bonus: {
      schwert: { bogen: 1.6, schild: 0.6, ramme: 1.5, tor: 0.4, turm: 0 },
      bogen: { schild: 0.4, ramme: 0.5, tor: 0.1, turm: 1.6, boss: 0.8 },
      schild: { bogen: 1.2, tor: 0.3, turm: 0 },
      ramme: { tor: 1.0 },
      spieler: { tor: 0.45, turm: 0 },
      boss: { schild: 0.7, turm: 0 },
      bandit: { turm: 0 },
      turm: {},
    },
    // Burgwachen: Leben wächst mit dem Stufenfaktor, Schaden nur mit faktor^schadenExponent
    schadenExponent: 0.5,
    bossMaxZiele: 3,
    ruheRegeneration: 0.06,
    teleportAbstand: 70,
    folgenSuchradius: 12,
    gegenwehrRadius: 20, // wer schon auf Spieler oder Truppen zielt, wird auch beim Folgen so weit verfolgt
    angriffSuchradius: 32,
    pfeilTempo: 32,
  },

  burgen: {
    entdeckRadius: 55,
    angriffRadius: 42,
    abbruchRadius: 95,
    // faktor: Stärke der Wachen, boss: zusätzliches Leben des Burgherrn. Gemessen mit einem Roboter-Spieler,
    // die Heldenstufe ist dabei eingerechnet (Burg 5 mit Heldenstufe 6 bis 7).
    stufen: [
      { wachen: { schwert: 2, bogen: 1, schild: 0 }, turm: 0, torLeben: 160, faktor: 0.9, boss: 1, beute: { gold: 100, holz: 120, stein: 80, nahrung: 80 }, einkommen: 3 },
      { wachen: { schwert: 3, bogen: 2, schild: 1 }, turm: 2, torLeben: 340, faktor: 1.3, boss: 1.4, beute: { gold: 200, holz: 200, stein: 150, nahrung: 150 }, einkommen: 5 },
      { wachen: { schwert: 4, bogen: 3, schild: 2 }, turm: 2, torLeben: 650, faktor: 1.8, boss: 1.9, beute: { gold: 350, holz: 320, stein: 260, nahrung: 240 }, einkommen: 8 },
      { wachen: { schwert: 5, bogen: 4, schild: 3 }, turm: 4, torLeben: 1200, faktor: 2.4, boss: 2.5, beute: { gold: 550, holz: 450, stein: 400, nahrung: 350 }, einkommen: 12 },
      { wachen: { schwert: 7, bogen: 5, schild: 4 }, turm: 4, torLeben: 2200, faktor: 3.2, boss: 3.2, beute: { gold: 900, holz: 700, stein: 600, nahrung: 500 }, einkommen: 18 },
    ],
  },

  // Eigene Burgen ausbauen: jede Ausbaustufe bringt mehr Gold. Kosten = kosten * Burgstufe * nächste Ausbaustufe
  burgAusbau: { max: 3, einkommen: 0.5, kosten: { holz: 120, stein: 120, gold: 80 } },

  // Endlos-Modus: an einer eigenen Burg einen neuen Burgherrn herausfordern. Jeder Sieg bringt 1 Ruhm,
  // die nächste Herausforderung an dieser Burg ist stärker (Werte je Ruhmstufe). Wer verliert, behält die Burg.
  herausforderung: { staerke: 0.45, tor: 0.4, beute: 0.3, ep: 1.5, banditenProRuhm: 0.25 },

  lager: {
    aktivRadius: 16,
    leine: 26,
    respawnMinuten: 8,
    beute: { gold: 20, holz: 30, stein: 20, nahrung: 25 },
  },

  truhen: {
    beute: { gold: [15, 40], holz: [10, 40], stein: [10, 30], nahrung: [10, 30] },
    reichweite: 3,
  },

  // Nächtliche Überfälle auf das Dorf, sobald die erste Burg erobert ist.
  // Gebäude bleiben immer heil: Mauern halten nur auf und stehen danach wieder, Banditen stehlen Rohstoffe.
  ueberfall: {
    startZeit: 0.8,
    jedeNacht: 2,
    warnung: 35,
    hoechstdauer: 150,
    startAbstand: 70,
    anzahl: 3,
    anzahlProRathaus: 1,
    anzahlProBurg: 0.7,
    typen: ['bandit', 'bandit', 'banditBogen'],
    lebenProRathaus: 0.25,
    schadenProRathaus: 0.15,
    sichtweite: 10,
    pluendernDauer: 3,
    anteilProBandit: 0.025,
    anteilHoechstens: 0.15,
    mauerLeben: [60, 110, 170, 240, 320],
    turm: { reichweite: 20, reichweiteProStufe: 3, schaden: 6, schadenProStufe: 4, pause: 1.6, hoehe: [4.8, 5.2, 6.6, 8.1, 9.6] },
    beute: { gold: 25, holz: 30, stein: 20, nahrung: 30 },
    bonusOhneVerlust: 1.5,
    ep: 30,
  },

  // Bewohner, die im Dorf herumlaufen (nur Dekoration)
  leben: {
    bewohner: { niedrig: 3, mittel: 7, hoch: 10 },
    proEinwohner: 0.5,
    tempo: 2.1,
    tempoFlucht: 5.2,
    sichtweite: 110,
  },

  reise: { abstandVomDorf: 45 },

  karte: {
    nebelZellen: 128,
    aufdeckRadius: 32,
    minikarteBereich: 170,
  },

  // Lavaseen: am Rand verbrennt sich der Spieler alle "pause" Sekunden
  // Truppen und Gegner verbrennen sich auch (schadenEinheit), nur der Glutgolem nicht
  lava: { schaden: 9, pause: 0.7, hitze: 0.7, schadenEinheit: 6 },

  // Ausweichen im freien Gelände: so weit voraus schauen Truppen und Gegner nach Bäumen, Felsen und Lava
  ausweichen: { voraus: 14, vorausGross: 70, abstand: 0.35, abstandLava: 1.6, neuAlle: 0.12 },

  // Geräusch des Windes je Wetter: Tonhöhe des Rauschens, wie weit sie schwankt, Lautstärke
  windklang: {
    schnee: { freq: 480, schwankung: 0.45, laut: 0.16 },
    sand: { freq: 1100, schwankung: 0.3, laut: 0.1 },
    asche: { freq: 130, schwankung: 0.25, laut: 0.3 },
  },

  // Wetter der Gebiete. Es blendet zum Rand des Gebiets hin aus.
  //  himmel, dunst     Farbe und Stärke, mit der Himmel und Nebel eingefärbt werden
  //  sicht             Anteil der normalen Sichtweite bei voller Stärke
  //  boeen             Schwankung der Stärke, dauer = Sekunden pro Welle
  //  schichten         Teilchen: wind [x, y, z] in Einheiten pro Sekunde, streck > 1 = waagrechte Striche,
  //                    gluehen = leuchtet auch nachts
  wetter: {
    teilchen: { niedrig: 300, mittel: 1000, hoch: 1900 },
    schnee: {
      himmel: 0xdce8f3, dunst: 0.8, sicht: 0.8, boeen: { stark: 0.55, dauer: 47 },
      schichten: [{ anteil: 1, farbe: 0xffffff, groesse: 0.17, deckkraft: 0.95, wind: [1.6, -3.0, 0.7], wirbel: 0.9 }],
    },
    sand: {
      himmel: 0xe8c48a, dunst: 0.75, sicht: 0.72, boeen: { stark: 0.8, dauer: 71 },
      schichten: [{ anteil: 1, farbe: 0xf0cf98, groesse: 0.42, deckkraft: 0.6, wind: [13, -0.5, 5], wirbel: 0.6, streck: 5 }],
    },
    asche: {
      himmel: 0x8a6258, dunst: 0.95, sicht: 0.78, boeen: { stark: 0.35, dauer: 59 },
      schichten: [
        { anteil: 0.6, farbe: 0x8a8280, groesse: 0.15, deckkraft: 0.8, wind: [0.9, -1.4, 0.5], wirbel: 1.1 },
        { anteil: 0.3, farbe: 0xff9a3a, groesse: 0.13, deckkraft: 1, wind: [0.6, 1.9, 0.3], wirbel: 1.6, gluehen: true },
      ],
    },
  },

  tutorial: [
    { id: 'holz', text: 'Sammle 30 Holz an Bäumen', textPc: 'Geh zu einem Baum und drücke E', textMobil: 'Geh zu einem Baum und tippe auf ✋', ziel: 30 },
    { id: 'haus', text: 'Baue ein Haus', textPc: 'B öffnet das Baumenü', textMobil: '🔨 öffnet das Baumenü' },
    { id: 'truppe', text: 'Bilde eine Truppe aus', textPc: 'Baue eine Kaserne, geh hin und drücke E', textMobil: 'Baue eine Kaserne, geh hin und tippe auf ✋' },
    { id: 'burg', text: 'Finde eine Burg', textPc: 'M öffnet die Karte. Die Moosburg liegt im Nordwesten.', textMobil: '🗺️ öffnet die Karte. Die Moosburg liegt im Nordwesten.' },
    { id: 'angriff', text: 'Erobere eine Burg', textPc: 'Zerstöre das Tor und besiege den Burgherrn', textMobil: 'Zerstöre das Tor und besiege den Burgherrn' },
  ],

  // Aufgaben nach dem Tutorial. Alle laufen gleichzeitig, oben links steht die erste offene.
  // Die "id" steht im Spielstand und darf sich nicht ändern. Arten: siehe MESSUNG in js/aufgaben.js
  // ziel: Anzahl, bei Burgen auch 'alle' (zählt neue Gebiete von selbst mit)
  aufgaben: [
    { id: 'holzfaeller', art: 'gebaeude', typ: 'holzfaeller', stufe: 1, ziel: 1, text: 'Baue einen Holzfäller', hinweis: 'Er liefert laufend Holz, auch wenn du nicht spielst.', lohn: { stein: 20, nahrung: 20 } },
    { id: 'steinbruch', art: 'gebaeude', typ: 'steinbruch', stufe: 1, ziel: 1, text: 'Baue einen Steinbruch', hinweis: 'Stein brauchst du für fast jeden Ausbau.', lohn: { holz: 40, gold: 10 } },
    { id: 'bauernhof', art: 'gebaeude', typ: 'bauernhof', stufe: 1, ziel: 1, text: 'Baue einen Bauernhof', hinweis: 'Truppen kosten Nahrung.', lohn: { holz: 30, gold: 15 } },
    { id: 'truhen3', art: 'truhen', ziel: 3, text: 'Öffne 3 Schatztruhen', hinweis: 'Aufgedeckte Truhen sind goldene Punkte auf der Karte.', lohn: { gold: 40 } },
    { id: 'lager1', art: 'lager', ziel: 1, text: 'Besiege ein Gegnerlager', hinweis: 'Lager sind auf der Karte mit einem Zelt markiert. Nimm Truppen mit.', lohn: { gold: 30, nahrung: 40 } },
    { id: 'rathaus2', art: 'gebaeude', typ: 'rathaus', stufe: 2, ziel: 1, text: 'Baue das Rathaus auf Stufe 2 aus', hinweis: 'Danach kannst du alle Gebäude auf Stufe 2 bringen.', lohn: { holz: 80, stein: 60 } },
    { id: 'trupp6', art: 'trupp', ziel: 6, text: 'Führe 6 Truppen gleichzeitig', hinweis: 'Häuser schaffen Platz für mehr Truppen.', lohn: { nahrung: 80, gold: 30 } },
    { id: 'wachturm', art: 'gebaeude', typ: 'wachturm', stufe: 1, ziel: 1, text: 'Baue einen Wachturm', hinweis: 'Er schiesst bei Überfällen auf Banditen und stärkt deine Truppen.', lohn: { stein: 50, gold: 30 } },
    { id: 'ueberfall1', art: 'ueberfall', ziel: 1, text: 'Wehre einen Überfall auf dein Dorf ab', hinweis: 'Banditen kommen nachts, sobald du eine Burg erobert hast.', lohn: { gold: 60, holz: 80 } },
    { id: 'burgen2', art: 'burgen', ziel: 2, text: 'Erobere 2 Burgen', hinweis: 'Die Dünenfeste liegt im Süden am Strand.', lohn: { gold: 100, stein: 80 } },
    { id: 'karte50', art: 'karte', ziel: 35, text: 'Erkunde 35 % der Insel', hinweis: 'Wachtürme decken zusätzlich die Umgebung des Dorfes auf.', lohn: { gold: 60 } },
    { id: 'rathaus3', art: 'gebaeude', typ: 'rathaus', stufe: 3, ziel: 1, text: 'Baue das Rathaus auf Stufe 3 aus', hinweis: 'Mit einer Kaserne auf Stufe 3 gibt es Rammböcke.', lohn: { holz: 200, stein: 150 } },
    { id: 'ramme', art: 'truppe', typ: 'ramme', ziel: 1, text: 'Bilde einen Rammbock aus', hinweis: 'Er bricht Burgtore in Sekunden auf. Braucht eine Kaserne auf Stufe 3.', lohn: { gold: 80 } },
    { id: 'burgen3', art: 'burgen', ziel: 3, text: 'Erobere 3 Burgen', hinweis: 'Burgen der Stufe 3: Felsenhorn im Osten, Frostwacht im Norden, Sonnentor im Südwesten.', lohn: { gold: 180, nahrung: 150 } },
    { id: 'lager8', art: 'lager', ziel: 8, text: 'Besiege 8 Gegnerlager', hinweis: 'Besiegte Lager werden nach einer Weile neu besetzt.', lohn: { gold: 150, holz: 150 } },
    { id: 'held5', art: 'held', ziel: 5, text: 'Erreiche Heldenstufe 5', hinweis: 'Erfahrung gibt es für besiegte Gegner, Burgen und Truhen.', lohn: { gold: 150 } },
    { id: 'rathaus4', art: 'gebaeude', typ: 'rathaus', stufe: 4, ziel: 1, text: 'Baue das Rathaus auf Stufe 4 aus', hinweis: 'Mehr Lager schaffen Platz für die Kosten.', lohn: { holz: 400, stein: 300 } },
    { id: 'burgen4', art: 'burgen', ziel: 4, text: 'Erobere 4 Burgen', hinweis: 'Nimm dir die nächste Burg der Stufe 3 vor. Der Wegweiser zeigt zur schwächsten freien Burg, die du schon entdeckt hast.', lohn: { gold: 300, nahrung: 200 } },
    { id: 'ueberfall5', art: 'ueberfall', ziel: 5, text: 'Wehre 5 Überfälle ab', hinweis: 'Lass in der Mauer nur eine Lücke, dann kommen alle dort durch.', lohn: { gold: 250, stein: 250 } },
    { id: 'truhen14', art: 'truhen', ziel: 14, text: 'Öffne 14 Schatztruhen', hinweis: 'In jedem Gebiet sind mehrere versteckt.', lohn: { gold: 250 } },
    { id: 'rathaus5', art: 'gebaeude', typ: 'rathaus', stufe: 5, ziel: 1, text: 'Baue das Rathaus auf Stufe 5 aus', hinweis: 'Die höchste Stufe.', lohn: { gold: 500 } },
    { id: 'burgen5', art: 'burgen', ziel: 5, text: 'Erobere 5 Burgen', hinweis: 'Danach warten nur noch Burgen der Stufen 4 und 5. Baue vorher Kaserne, Häuser und Mauern aus.', lohn: { gold: 400, holz: 300, stein: 300 } },
    { id: 'schaetze3', art: 'schaetze', ziel: 3, text: 'Finde die 3 grossen Schätze', hinweis: 'Unter dem Eisring im Frostland, in der Ruine in der Wüste und oben am Krater des Vulkans.', lohn: { gold: 400 } },
    { id: 'burgen8', art: 'burgen', ziel: 8, text: 'Erobere 8 Burgen', hinweis: 'Burgen der Stufe 4: Eichenwacht im Nordwesten, Eiskrone im Nordosten, Skorpionfels im Südwesten.', lohn: { gold: 600, holz: 500, stein: 500 } },
    { id: 'karte75', art: 'karte', ziel: 75, text: 'Erkunde 75 % der Insel', hinweis: 'Sechs Gebiete liegen rund ums Dorf, dunkle Stellen auf der Karte kennst du noch nicht.', lohn: { gold: 300 } },
    { id: 'truhen25', art: 'truhen', ziel: 25, text: 'Öffne 25 Schatztruhen', hinweis: 'In den ferneren Gebieten liegt mehr darin.', lohn: { gold: 400 } },
    { id: 'burgen_alle', art: 'burgen', ziel: 'alle', text: 'Erobere alle Burgen der Insel', hinweis: 'Die stärksten sind der Gipfelthron im Osten und die Glutzitadelle im Südosten.', lohn: { gold: 1000, holz: 800, stein: 800 } },
    { id: 'held10', art: 'held', ziel: 10, text: 'Erreiche Heldenstufe 10', hinweis: 'Die höchste Stufe.', lohn: { gold: 500 } },
    { id: 'heiler', art: 'truppe', typ: 'heiler', ziel: 1, text: 'Bilde eine Heilerin aus', hinweis: 'Sie heilt deine Truppen und dich im Kampf. Braucht eine Kaserne auf Stufe 3.', lohn: { gold: 80, nahrung: 80 } },
    { id: 'ausbau1', art: 'burgausbau', ziel: 1, text: 'Baue eine eigene Burg aus', hinweis: 'Geh zu einer eroberten Burg. Jede Ausbaustufe bringt mehr Gold pro Minute.', lohn: { gold: 150 } },
    { id: 'ruhm1', art: 'ruhm', ziel: 1, text: 'Gewinne eine Herausforderung', hinweis: 'An jeder eigenen Burg kannst du einen neuen, stärkeren Burgherrn herausfordern. Verlierst du, bleibt die Burg trotzdem deine.', lohn: { gold: 300 } },
    { id: 'ruhm5', art: 'ruhm', ziel: 5, text: 'Sammle 5 Ruhm', hinweis: 'Jede gewonnene Herausforderung bringt 1 Ruhm. An derselben Burg wird es jedes Mal schwerer.', lohn: { gold: 600, holz: 400, stein: 400 } },
    { id: 'ruhm15', art: 'ruhm', ziel: 15, text: 'Sammle 15 Ruhm', hinweis: 'Mit dem Ruhm werden auch die Überfälle auf dein Dorf stärker.', lohn: { gold: 1500 } },
    { id: 'ruhm30', art: 'ruhm', ziel: 30, text: 'Sammle 30 Ruhm', hinweis: 'Für wahre Eroberer.', lohn: { gold: 3000 } },
  ],
};

export const ROHSTOFFE = ['holz', 'stein', 'nahrung', 'gold'];
export const ROHSTOFF_NAME = { holz: 'Holz', stein: 'Stein', nahrung: 'Nahrung', gold: 'Gold' };
export const ROHSTOFF_SYMBOL = { holz: '🪵', stein: '🪨', nahrung: '🍖', gold: '🪙' };
