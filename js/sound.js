// Geräusche und Musik, komplett mit der Web Audio API erzeugt.
import { CONFIG } from './config.js';

export function erstelleSound(G) {
  let ctx = null;
  let master = null, sfx = null, musik = null;
  let rauschPuffer = null;
  let kampfModus = false;
  let musikTimer = null;
  let naechsteNote = 0;
  let schritt = 0;
  let melodieTon = 4;
  const letzteZeit = {};

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      sfx = ctx.createGain();
      musik = ctx.createGain();
      sfx.connect(master);
      musik.connect(master);
      master.connect(ctx.destination);
      rauschPuffer = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
      const d = rauschPuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setzeLautstaerke();
      starteMusik();
    } catch (e) {
      console.warn('Kein Ton verfügbar:', e);
      ctx = null;
    }
  }

  function setzeLautstaerke() {
    if (!ctx) return;
    const e = G.einstellungen;
    master.gain.value = e.lautstaerke ?? 0.8;
    musik.gain.value = (e.musik ?? 0.5) * 0.35;
    sfx.gain.value = 0.9;
  }

  function ton(freq, dauer, typ = 'sine', laut = 0.3, start = 0, freqEnde = null, ziel = sfx, attack = 0.005) {
    const t = ctx.currentTime + start;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = typ;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnde) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnde), t + dauer);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(laut, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    o.connect(g);
    g.connect(ziel);
    o.start(t);
    o.stop(t + dauer + 0.05);
  }

  function rauschen(dauer, laut, freq, typ = 'bandpass', start = 0, freqEnde = null, ziel = sfx) {
    const t = ctx.currentTime + start;
    const q = ctx.createBufferSource();
    q.buffer = rauschPuffer;
    const f = ctx.createBiquadFilter();
    f.type = typ;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnde) f.frequency.exponentialRampToValueAtTime(freqEnde, t + dauer);
    const g = ctx.createGain();
    g.gain.setValueAtTime(laut, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    q.connect(f);
    f.connect(g);
    g.connect(ziel);
    q.start(t, Math.random() * 0.5);
    q.stop(t + dauer + 0.05);
  }

  const arpeggio = (noten, abstand, typ = 'triangle', laut = 0.18, dauer = 0.25) =>
    noten.forEach((n, i) => ton(n, dauer, typ, laut, i * abstand));

  const KLAENGE = {
    klick: () => ton(720, 0.05, 'square', 0.05),
    schwung: () => rauschen(0.16, 0.18, 900, 'bandpass', 0, 2600),
    schwungStark: () => { rauschen(0.24, 0.26, 600, 'bandpass', 0, 3200); ton(150, 0.16, 'triangle', 0.12, 0, 320); },
    rolle: () => rauschen(0.26, 0.2, 500, 'bandpass', 0, 1400),
    warnung: () => { ton(330, 0.16, 'sawtooth', 0.1, 0, 440); ton(330, 0.16, 'sawtooth', 0.1, 0.2, 440); },
    wucht: () => { ton(70, 0.6, 'sine', 0.7, 0, 26); rauschen(0.5, 0.45, 700, 'lowpass', 0, 90); },
    aufstieg: () => arpeggio([523, 659, 784, 1047, 1319, 1568], 0.07, 'triangle', 0.18, 0.4),
    reise: () => rauschen(0.7, 0.16, 300, 'bandpass', 0, 1800),
    vogel: () => { const f = 2200 + Math.random() * 1400; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) ton(f, 0.07, 'sine', 0.035, i * 0.11, f * (1.1 + Math.random() * 0.3)); },
    grille: () => { for (let i = 0; i < 5; i++) ton(4300, 0.03, 'sine', 0.014, i * 0.055); },
    grollen: () => { ton(48, 2.2, 'sine', 0.22, 0, 30, sfx, 0.5); rauschen(0.98, 0.14, 130, 'lowpass', 0.2, 50); },
    welle: () => rauschen(0.98, 0.05, 420, 'lowpass', 0, 200),
    treffer: () => { ton(170, 0.12, 'square', 0.12, 0, 70); rauschen(0.07, 0.18, 2500, 'highpass'); },
    hacken: () => { ton(240, 0.09, 'triangle', 0.3, 0, 120); rauschen(0.06, 0.25, 1600); },
    stein: () => { ton(950, 0.06, 'square', 0.08, 0, 520); rauschen(0.08, 0.22, 3800, 'highpass'); },
    pfluecken: () => ton(620, 0.08, 'sine', 0.15, 0, 900),
    muenze: () => arpeggio([988, 1319], 0.07, 'square', 0.06, 0.15),
    bauen: () => { ton(120, 0.16, 'sine', 0.45, 0, 60); ton(120, 0.16, 'sine', 0.4, 0.16, 60); rauschen(0.1, 0.2, 700, 'lowpass', 0); },
    fertig: () => arpeggio([523, 659, 784, 1047], 0.08, 'triangle', 0.2, 0.3),
    fehler: () => { ton(200, 0.14, 'sawtooth', 0.08); ton(150, 0.2, 'sawtooth', 0.08, 0.12); },
    tor: () => { ton(85, 0.28, 'sine', 0.55, 0, 40); rauschen(0.22, 0.3, 500, 'lowpass'); },
    torKaputt: () => { rauschen(0.9, 0.55, 900, 'lowpass', 0, 120); ton(70, 0.7, 'sine', 0.6, 0, 30); },
    bogen: () => { rauschen(0.12, 0.1, 3200, 'bandpass', 0, 1500); ton(420, 0.05, 'triangle', 0.05); },
    horn: () => { ton(196, 0.7, 'sawtooth', 0.08, 0, null, sfx, 0.08); ton(294, 0.7, 'sawtooth', 0.06, 0.05, null, sfx, 0.08); },
    sieg: () => arpeggio([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 'square', 0.08, 0.35),
    niederlage: () => arpeggio([392, 349, 311, 262], 0.22, 'triangle', 0.2, 0.45),
    entdeckt: () => arpeggio([659, 880, 1175], 0.1, 'sine', 0.2, 0.5),
    truhe: () => arpeggio([784, 988, 1175, 1568, 1976], 0.06, 'triangle', 0.15, 0.25),
    truppe: () => arpeggio([392, 523], 0.1, 'square', 0.07, 0.2),
    feindTot: () => ton(320, 0.25, 'square', 0.07, 0, 90),
    truppeTot: () => ton(220, 0.35, 'triangle', 0.12, 0, 70),
    schlag: () => { ton(95, 0.35, 'sine', 0.55, 0, 35); rauschen(0.2, 0.25, 400, 'lowpass'); },
    baumFaellt: () => { ton(90, 0.3, 'sine', 0.4, 0, 45); rauschen(0.35, 0.22, 1400, 'lowpass', 0, 300); },
    feuerwerk: () => { rauschen(0.5, 0.2, 2600, 'bandpass', 0, 500); ton(180, 0.25, 'sine', 0.25, 0, 60); },
    abriss: () => rauschen(0.6, 0.4, 1200, 'lowpass', 0, 150),
    erfolg: () => arpeggio([587, 740, 880], 0.08, 'triangle', 0.18, 0.3),
  };

  // ------------------------------------------------------------ Musik
  const DUR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  const MOLL = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const FRIEDEN = [48, 43, 45, 41];
  const KAMPF = [45, 41, 43, 40];

  function starteMusik() {
    if (musikTimer) return;
    naechsteNote = ctx.currentTime + 0.2;
    musikTimer = setInterval(planeMusik, 100);
  }

  function planeMusik() {
    if (!ctx || ctx.state !== 'running') return;
    const bpm = kampfModus ? 132 : 88;
    const achtel = 60 / bpm / 2;
    while (naechsteNote < ctx.currentTime + 0.35) {
      const start = naechsteNote - ctx.currentTime;
      const takt = Math.floor(schritt / 8) % 4;
      const imTakt = schritt % 8;
      const folge = kampfModus ? KAMPF : FRIEDEN;
      const tonart = kampfModus ? MOLL : DUR;
      const grund = folge[takt];
      if (imTakt === 0) {
        ton(midi(grund - 12), achtel * 7, 'triangle', 0.32, start, null, musik, 0.02);
        for (const i of [0, 2, 4]) ton(midi(grund + 12 + [0, 4, 7][i / 2] - (kampfModus && i === 2 ? 1 : 0)), achtel * 7.5, 'sine', 0.05, start, null, musik, 0.2);
      }
      if (imTakt === 4) ton(midi(grund - 5), achtel * 3, 'triangle', 0.2, start, null, musik, 0.02);
      const wahrsch = kampfModus ? 0.7 : 0.45;
      if (Math.random() < wahrsch && (imTakt % 2 === 0 || kampfModus)) {
        melodieTon = Math.max(0, Math.min(tonart.length - 1, melodieTon + Math.floor(Math.random() * 5) - 2));
        ton(midi(60 + (grund % 12) + tonart[melodieTon]), achtel * (kampfModus ? 0.9 : 1.8), kampfModus ? 'square' : 'triangle', kampfModus ? 0.05 : 0.1, start, null, musik, 0.01);
      }
      if (kampfModus) {
        if (imTakt % 4 === 0) ton(110, 0.15, 'sine', 0.5, start, 45, musik);
        if (imTakt % 4 === 2) rauschen(0.08, 0.15, 3000, 'highpass', start, null, musik);
      }
      naechsteNote += achtel;
      schritt++;
    }
  }

  // ------------------------------------------------------------ Wind in Schnee, Sand und Asche
  // Ein einziges Rauschen läuft dauernd mit, gesteuert werden nur Tonhöhe und Lautstärke
  let wind = null;
  let windTimer = 0;
  function starteWind() {
    const laenge = ctx.sampleRate * 4;
    const puffer = ctx.createBuffer(1, laenge, ctx.sampleRate);
    const d = puffer.getChannelData(0);
    for (let i = 0; i < laenge; i++) d[i] = Math.random() * 2 - 1;
    const q = ctx.createBufferSource();
    q.buffer = puffer;
    q.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.value = 0;
    q.connect(f);
    f.connect(g);
    g.connect(sfx);
    q.start();
    wind = { f, g };
  }

  // art: Wetter des Gebiets oder null, staerke 0 bis 1
  function windklang(dt, art, staerke) {
    windTimer -= dt;
    if (windTimer > 0 || !ctx || ctx.state !== 'running') return;
    windTimer = 0.25;
    const c = art && staerke > 0.02 ? CONFIG.windklang[art] : null;
    if (!c && !wind) return;
    if (!wind) starteWind();
    const t = ctx.currentTime;
    // Zwei langsame Wellen übereinander, damit sich die Böen nicht hörbar wiederholen
    const boe = 0.5 + 0.3 * Math.sin(t * 0.61) + 0.2 * Math.sin(t * 1.37 + 1);
    wind.g.gain.setTargetAtTime(c ? c.laut * staerke * (0.35 + 0.65 * boe) : 0, t, 0.5);
    if (c) wind.f.frequency.setTargetAtTime(c.freq * (1 + c.schwankung * (boe * 2 - 1)), t, 0.6);
  }

  let umgebungIn = 2;
  let welleIn = 1;

  function spiele(name) {
    if (!ctx || ctx.state !== 'running' || !KLAENGE[name]) return;
    const jetzt = performance.now();
    if (letzteZeit[name] && jetzt - letzteZeit[name] < 45) return;
    letzteZeit[name] = jetzt;
    try {
      KLAENGE[name]();
    } catch (e) {
      // Ein einzelner Ton darf das Spiel nie anhalten
    }
  }

  return {
    init,
    setzeLautstaerke,
    spiele,
    kampfMusik(an) {
      kampfModus = !!an;
    },
    windklang,
    // Vögel am Tag, Grillen in der Nacht, Wellen am Ufer. In Schnee und Sand ist es still, der Vulkan grollt.
    umgebung(dt, tag, amMeer, wetter) {
      umgebungIn -= dt;
      if (umgebungIn <= 0) {
        umgebungIn = wetter === 'asche' ? 9 + Math.random() * 14 : tag ? 3 + Math.random() * 7 : 1.2 + Math.random() * 2;
        if (!kampfModus && (!wetter || wetter === 'asche')) spiele(wetter ? 'grollen' : tag ? 'vogel' : 'grille');
      }
      welleIn -= dt;
      if (welleIn <= 0) {
        welleIn = 2.4 + Math.random() * 1.6;
        if (amMeer) spiele('welle');
      }
    },
  };
}
