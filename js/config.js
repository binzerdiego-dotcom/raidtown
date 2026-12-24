// Alle Kosten, Zeiten und Werte des Spiels an einer Stelle.
// Zeiten in Sekunden, Produktion pro Minute, Entfernungen in Welteinheiten (1 Einheit = etwa 1 Meter).

export const CONFIG = {
  version: 2,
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
  },

  dorf: {
    zelle: 3,
    grundstueck: [15, 19, 23, 27, 31],
    grundstueckKosten: [0, 60, 150, 300, 600],
    abrissErstattung: 0.5,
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
      name: 'Kaserne', symbol: '⚔️', beschreibung: 'Bildet Truppen aus. Höhere Stufen schalten neue Truppen frei.',
      groesse: [3, 3], kosten: { holz: 60, stein: 30 }, kostenFaktor: 1.8,
      bauzeit: 8, bauzeitFaktor: 1.5, max: [1, 1, 1, 2, 2],
    },
    mauer: {
      name: 'Mauer', symbol: '🧱', beschreibung: 'Hält Banditen bei Überfällen auf, sie müssen darüberklettern. Jede Mauerstufe gibt deinen Truppen etwas mehr Leben (höchstens +25 %).',
      groesse: [1, 1], kosten: { holz: 6, stein: 2 }, kostenFaktor: 1.8,
      bauzeit: 1, bauzeitFaktor: 1.3, max: [20, 40, 60, 80, 100], lebenBonusProStufe: 0.004, lebenBonusMax: 0.25,
      kletterZeit: [2.5, 3.5, 5, 6.5, 8],
    },
    tor: {
      name: 'Dorftor', symbol: '🚪', beschreibung: 'Durchgang in der Mauer. Du, deine Truppen und die Bewohner gehen hindurch, Banditen müssen klettern.',
      groesse: [1, 1], kosten: { holz: 20, stein: 8 }, kostenFaktor: 1.8,
      bauzeit: 3, bauzeitFaktor: 1.4, max: [2, 3, 4, 5, 6],
    },
    wachturm: {
      name: 'Wachturm', symbol: '🗼', beschreibung: 'Schiesst bei Überfällen auf Banditen und deckt die Karte rund ums Dorf auf. Der höchste Turm gibt deinen Truppen mehr Schaden.',
      groesse: [1, 1], kosten: { holz: 40, stein: 30 }, kostenFaktor: 1.8,
      bauzeit: 5, bauzeitFaktor: 1.5, max: [1, 2, 3, 4, 5], schadenBonus: [0.05, 0.1, 0.15, 0.2, 0.3], sicht: [50, 65, 80, 95, 115],
      schuss: { schaden: [10, 12, 15, 19, 26], reichweite: [22, 24, 26, 29, 32], pause: 1.5, hoehe: [4.6, 5, 6.5, 8, 9.5] },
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
  },

  gegner: {
    schwert: { name: 'Wache', leben: 50, schaden: 7, reichweite: 1.9, tempo: 5.2, pause: 1.1 },
    bogen: { name: 'Schütze', leben: 30, schaden: 6, reichweite: 16, tempo: 5.2, pause: 1.7, fernkampf: true },
    schild: { name: 'Schildwache', leben: 110, schaden: 4, reichweite: 1.9, tempo: 4.4, pause: 1.2 },
    turm: { name: 'Turmschütze', leben: 40, schaden: 6, reichweite: 20, tempo: 0, pause: 1.9, fernkampf: true },
    // wucht: jeder n-te Schlag ist ein Wuchtschlag mit Ansage (roter Kreis), dem man ausweichen kann
    boss: { name: 'Burgherr', leben: 200, schaden: 11, reichweite: 2.6, tempo: 4.6, pause: 1.7, flaeche: 2.6, wucht: { jeder: 3, ansage: 1.1, radius: 3.4, faktor: 1.8, maxZiele: 4 } },
    bandit: { name: 'Bandit', leben: 40, schaden: 6, reichweite: 1.9, tempo: 5.5, pause: 1.1 },
    banditBogen: { name: 'Wegelagerer', leben: 28, schaden: 5, reichweite: 14, tempo: 5.5, pause: 1.8, fernkampf: true },
    hauptmann: { name: 'Banditenhauptmann', leben: 130, schaden: 10, reichweite: 2.2, tempo: 4.8, pause: 1.4 },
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
    angriffSuchradius: 32,
    pfeilTempo: 32,
  },

  burgen: {
    entdeckRadius: 55,
    angriffRadius: 42,
    abbruchRadius: 95,
    stufen: [
      { wachen: { schwert: 2, bogen: 1, schild: 0 }, turm: 0, torLeben: 160, faktor: 0.9, beute: { gold: 100, holz: 120, stein: 80, nahrung: 80 }, einkommen: 3 },
      { wachen: { schwert: 3, bogen: 2, schild: 1 }, turm: 2, torLeben: 320, faktor: 1.15, beute: { gold: 200, holz: 200, stein: 150, nahrung: 150 }, einkommen: 5 },
      { wachen: { schwert: 4, bogen: 3, schild: 2 }, turm: 2, torLeben: 520, faktor: 1.4, beute: { gold: 350, holz: 320, stein: 260, nahrung: 240 }, einkommen: 8 },
      { wachen: { schwert: 5, bogen: 4, schild: 3 }, turm: 4, torLeben: 800, faktor: 1.7, beute: { gold: 550, holz: 450, stein: 400, nahrung: 350 }, einkommen: 12 },
      { wachen: { schwert: 7, bogen: 5, schild: 4 }, turm: 4, torLeben: 1200, faktor: 2.0, beute: { gold: 900, holz: 700, stein: 600, nahrung: 500 }, einkommen: 18 },
    ],
  },

  lager: {
    aktivRadius: 16,
    leine: 26,
    respawnMinuten: 8,
    beute: { gold: 20, holz: 30, stein: 20, nahrung: 25 },
  },

  // Überfälle aufs Dorf. Sie beginnen erst nach der ersten eroberten Burg und nur, während gespielt wird.
  // Gebäude nehmen nie Schaden, die Banditen klauen nur Rohstoffe. Wer sie auf der Flucht erwischt, bekommt alles zurück.
  ueberfall: {
    ersterNach: 240,
    pause: [480, 720],
    pauseAuftrag: 60,
    pauseNachNiederlage: 240,
    warnung: 40,
    dauer: 150,
    startAbstand: 80,
    fluchtAbstand: 86,
    kampfRadius: 9,
    pluenderZeit: 5,
    raubAnteil: 0.05,
    raubMax: 120,
    schutzMenge: 50,
    anzahlBasis: 2,
    anzahlMax: 9,
    hauptmannAb: 3,
    lebenBasis: 0.85,
    lebenProStaerke: 0.15,
    lohnGold: 25,
    lohnGoldProStaerke: 15,
    typen: ['bandit', 'bandit', 'banditBogen'],
  },

  bewohner: {
    max: { niedrig: 3, mittel: 6, hoch: 9 },
    proEinwohner: 0.5,
    tempo: 2.4,
    tempoFlucht: 5.5,
    sichtweite: 120,
  },

  effekte: {
    max: { niedrig: 140, mittel: 320, hoch: 520 },
    sichtweite: 90,
  },

  truhen: {
    beute: { gold: [15, 40], holz: [10, 40], stein: [10, 30], nahrung: [10, 30] },
    reichweite: 3,
  },

  karte: {
    nebelZellen: 128,
    aufdeckRadius: 32,
    minikarteBereich: 170,
    zielErreicht: 9,
  },

  tutorial: [
    { id: 'holz', text: 'Sammle 30 Holz an Bäumen', textPc: 'Geh zu einem Baum und halte E gedrückt', textMobil: 'Geh zu einem Baum und halte ✋ gedrückt', ziel: 30 },
    { id: 'haus', text: 'Baue ein Haus', textPc: 'B öffnet das Baumenü', textMobil: '🔨 öffnet das Baumenü' },
    { id: 'truppe', text: 'Bilde eine Truppe aus', textPc: 'Baue eine Kaserne, geh hin und drücke E', textMobil: 'Baue eine Kaserne, geh hin und tippe auf ✋' },
    { id: 'burg', text: 'Finde eine Burg', textPc: 'M öffnet die Karte. Die Moosburg liegt im Nordwesten.', textMobil: '🗺️ öffnet die Karte. Die Moosburg liegt im Nordwesten.' },
    { id: 'angriff', text: 'Erobere eine Burg', textPc: 'Zerstöre das Tor und besiege den Burgherrn', textMobil: 'Zerstöre das Tor und besiege den Burgherrn' },
  ],

  // Aufträge nach dem Tutorial, einer nach dem anderen. Neue Aufträge nur hinten anhängen,
  // im Spielstand steht die Nummer des aktuellen Auftrags.
  //  art: 'gebaeude' (typ, stufe, ziel = Anzahl), 'truppen' (ziel = Anzahl, typ optional), 'truhen', 'lager',
  //       'ueberfall' (abgewehrte Überfälle), 'burgen' (eroberte Burgen, ziel 'alle' = jede Burg der Insel)
  auftraege: [
    { art: 'gebaeude', typ: 'holzfaeller', stufe: 1, ziel: 1, text: 'Baue einen Holzfäller', hinweis: 'Er liefert laufend Holz, auch wenn du nicht spielst.', lohn: { stein: 40 } },
    { art: 'gebaeude', typ: 'steinbruch', stufe: 1, ziel: 1, text: 'Baue einen Steinbruch', hinweis: 'Stein brauchst du für jeden Ausbau.', lohn: { holz: 60 } },
    { art: 'gebaeude', typ: 'bauernhof', stufe: 1, ziel: 1, text: 'Baue einen Bauernhof', hinweis: 'Truppen kosten Nahrung.', lohn: { gold: 30 } },
    { art: 'gebaeude', typ: 'wachturm', stufe: 1, ziel: 1, text: 'Baue einen Wachturm', hinweis: 'Er schiesst auf Banditen, wenn sie dein Dorf überfallen.', lohn: { gold: 40 } },
    { art: 'gebaeude', typ: 'rathaus', stufe: 2, ziel: 1, text: 'Baue das Rathaus auf Stufe 2 aus', hinweis: 'Erst dann lassen sich andere Gebäude weiter ausbauen.', lohn: { holz: 80, stein: 60 } },
    { art: 'ueberfall', ziel: 1, text: 'Wehre einen Überfall ab', hinweis: 'Banditen sind unterwegs! Bleib in der Nähe deines Dorfes.', lohn: { gold: 60 } },
    { art: 'truhen', ziel: 3, text: 'Öffne 3 Schatztruhen', hinweis: 'Aufgedeckte Truhen sind gelbe Punkte auf der Karte.', lohn: { gold: 40, nahrung: 60 } },
    { art: 'gebaeude', typ: 'kaserne', stufe: 2, ziel: 1, text: 'Baue die Kaserne auf Stufe 2 aus', hinweis: 'Schaltet Bogenschützen und Schildträger frei.', lohn: { nahrung: 80, gold: 40 } },
    { art: 'truppen', ziel: 6, text: 'Führe 6 Truppen an', hinweis: 'Häuser schaffen Platz für mehr Truppen.', lohn: { nahrung: 100 } },
    { art: 'burgen', ziel: 2, text: 'Erobere eine zweite Burg', lohn: { gold: 100 } },
    { art: 'lager', ziel: 2, text: 'Besiege 2 Gegnerlager', hinweis: 'Zelte ⛺ auf der Karte zeigen, wo die Banditen lagern.', lohn: { holz: 120, stein: 80 } },
    { art: 'gebaeude', typ: 'goldmine', stufe: 1, ziel: 1, text: 'Baue eine Goldmine', hinweis: 'Gold vergrössert dein Grundstück und bezahlt starke Truppen.', lohn: { gold: 80 } },
    { art: 'gebaeude', typ: 'mauer', stufe: 1, ziel: 12, text: 'Baue 12 Mauern', hinweis: 'Banditen müssen darüberklettern. Vergiss das Dorftor nicht.', lohn: { stein: 120 } },
    { art: 'gebaeude', typ: 'rathaus', stufe: 3, ziel: 1, text: 'Baue das Rathaus auf Stufe 3 aus', hinweis: 'Danach lässt sich die Kaserne für Rammböcke ausbauen.', lohn: { holz: 150, stein: 120 } },
    { art: 'truppen', typ: 'ramme', ziel: 1, text: 'Bilde einen Rammbock aus', hinweis: 'Die Kaserne braucht dafür Stufe 3.', lohn: { gold: 80 } },
    { art: 'burgen', ziel: 3, text: 'Erobere eine dritte Burg', lohn: { gold: 200 } },
    { art: 'gebaeude', typ: 'lager', stufe: 1, ziel: 1, text: 'Baue ein Lager', hinweis: 'Ohne Lager passt nicht genug Holz für die nächste Rathausstufe hinein.', lohn: { holz: 100, stein: 100 } },
    { art: 'gebaeude', typ: 'rathaus', stufe: 4, ziel: 1, text: 'Baue das Rathaus auf Stufe 4 aus', hinweis: 'Mehr Lager, mehr Truppen, mehr Leben für dich.', lohn: { holz: 300, stein: 250 } },
    { art: 'burgen', ziel: 4, text: 'Erobere eine vierte Burg', lohn: { gold: 300 } },
    { art: 'ueberfall', ziel: 5, text: 'Wehre 5 Überfälle ab', hinweis: 'Höhere Türme und Mauern halten auch grosse Banden auf.', lohn: { gold: 250 } },
    { art: 'gebaeude', typ: 'rathaus', stufe: 5, ziel: 1, text: 'Baue das Rathaus auf Stufe 5 aus', hinweis: 'Dafür brauchst du ein gut ausgebautes Lager.', lohn: { gold: 400 } },
    { art: 'burgen', ziel: 'alle', text: 'Erobere alle Burgen der Insel', lohn: { gold: 500 } },
  ],
};

export const ROHSTOFFE = ['holz', 'stein', 'nahrung', 'gold'];
export const ROHSTOFF_NAME = { holz: 'Holz', stein: 'Stein', nahrung: 'Nahrung', gold: 'Gold' };
export const ROHSTOFF_SYMBOL = { holz: '🪵', stein: '🪨', nahrung: '🍖', gold: '🪙' };
