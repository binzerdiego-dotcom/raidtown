// Start und Spielschleife. Hier werden alle Teile verbunden.
import * as THREE from 'three';
import { CONFIG, ROHSTOFFE, ROHSTOFF_SYMBOL } from './config.js';
import { erstelleWelt } from './welt.js';
import { erstelleWetter } from './wetter.js';
import { erstelleLava } from './lava.js';
import { erstelleSpieler } from './spieler.js';
import { erstelleDorf } from './dorf.js';
import { erstelleKampf } from './kampf.js';
import { erstelleKarte } from './karte.js';
import { erstelleUI } from './ui.js';
import { stelleFarbenEin } from './himmel.js';
import { erstelleStimmung, schaudorf } from './stimmung.js';
import { erstelleSound } from './sound.js';
import { erstelleSpeicher, standardZustand, ladeEinstellungen } from './speichern.js';
import { erstelleEffekte } from './effekte.js';
import { erstelleHeld } from './held.js';
import { erstelleAufgaben } from './aufgaben.js';
import { erstelleReise } from './reise.js';
import { erstelleUeberfall } from './ueberfall.js';
import { erstelleLeben } from './leben.js';

window.__raidtownGestartet = true;

const ladeText = document.getElementById('ladeText');
const fehlerAnzeige = document.getElementById('fehlerAnzeige');

function zeigeFehler(text) {
  fehlerAnzeige.textContent = `Fehler: ${text}`;
  fehlerAnzeige.classList.remove('versteckt');
  clearTimeout(zeigeFehler.t);
  zeigeFehler.t = setTimeout(() => fehlerAnzeige.classList.add('versteckt'), 8000);
}
window.addEventListener('error', (e) => zeigeFehler(e.message || 'Unbekannter Fehler'));
window.addEventListener('unhandledrejection', (e) => zeigeFehler(String(e.reason?.message || e.reason)));

const istMobil = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);
if (istMobil) document.body.classList.add('mobil');

const G = {
  zeitGesamt: 0,
  modus: 'laden',
  state: standardZustand(),
  istMobil,
  einstellungen: ladeEinstellungen(),
};
// Für Fehlersuche in der Browser-Konsole
window.__G = G;
let hatteEinstellungen = false;
try { hatteEinstellungen = !!localStorage.getItem(CONFIG.einstellungenSchluessel); } catch (e) { hatteEinstellungen = false; }
if (!hatteEinstellungen && istMobil) G.einstellungen.qualitaet = 'niedrig';

// ------------------------------------------------------------ Renderer
const canvas = document.getElementById('spiel');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !istMobil, powerPreference: 'high-performance' });
} catch (e) {
  ladeText.textContent = 'Dein Browser unterstützt kein WebGL. Raidtown braucht WebGL, um zu laufen.';
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stelleFarbenEin(renderer);
renderer.setSize(window.innerWidth, window.innerHeight);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.3, 480);
// Hochkant wird der Blickwinkel grösser, sonst sieht man seitlich fast nichts
function passeKameraAn() {
  const seiten = window.innerWidth / window.innerHeight;
  camera.aspect = seiten;
  camera.fov = seiten >= 1 ? 60 : Math.min(80, (2 * Math.atan(Math.tan(Math.PI / 6) / Math.sqrt(seiten)) * 180) / Math.PI);
  camera.updateProjectionMatrix();
}
passeKameraAn();
G.renderer = renderer;
G.scene = scene;
G.camera = camera;

// ------------------------------------------------------------ Gemeinsame Funktionen
G.kannBezahlen = (kosten) => Object.keys(kosten).every((r) => G.state.rohstoffe[r] >= kosten[r]);
G.bezahle = (kosten) => {
  for (const r of Object.keys(kosten)) G.state.rohstoffe[r] = Math.max(0, G.state.rohstoffe[r] - kosten[r]);
};
// Fügt Rohstoffe hinzu (bis zur Lagergrenze) und gibt zurück, was wirklich dazukam
// Beute (Burgen, Truhen, Lager, Abriss) darf über das Lagerlimit gehen, Sammeln nicht.
G.rohstoffHinzu = (menge, x, y, z, beute = false) => {
  const kap = beute ? Infinity : G.dorf.lagerKapazitaet();
  const erhalten = {};
  let voll = false;
  let i = 0;
  for (const r of Object.keys(menge)) {
    if (!ROHSTOFFE.includes(r) || !(menge[r] > 0)) continue;
    const vorher = G.state.rohstoffe[r];
    const neu = Math.min(kap, vorher + menge[r]);
    G.state.rohstoffe[r] = Math.max(vorher, neu);
    erhalten[r] = Math.max(0, Math.round(G.state.rohstoffe[r] - vorher));
    if (erhalten[r] < menge[r]) voll = true;
    if (erhalten[r] > 0) {
      G.ui.blitzRohstoff(r);
      if (x !== undefined) G.ui.schwebeText(x, y + i * 0.6, z, `+${erhalten[r]} ${ROHSTOFF_SYMBOL[r]}`, '#fff3b0');
      i++;
    }
  }
  if (voll) G.ui.toast('📦 Lager voll! Baue ein Lager oder baue das Rathaus aus.', 2.5);
  if (i > 0) G.sound.spiele('muenze');
  G.pruefeTutorial();
  return erhalten;
};

// Meshes, durch die die Kamera nicht hindurchschauen soll
G.kameraHindernisse = (pos) => {
  const liste = [];
  for (const b of G.kampf.burgen) {
    if (Math.hypot(pos.x - b.x, pos.z - b.z) > b.hs + 30) continue;
    liste.push(b.mauernMesh);
    if (b.torMesh.visible) liste.push(b.torMesh);
  }
  if (Math.abs(pos.x) < 75 && Math.abs(pos.z) < 75) for (const m of G.dorf.meshes()) liste.push(m);
  return liste;
};

G.kollision = (pos, r) => {
  G.welt.kollision(pos, r);
  G.dorf.kollision(pos, r);
  G.kampf.kollision(pos, r);
};

// Auflösung: Obergrenze aus der Grafikqualität, bei Ruckeln automatisch weniger
let schaerfe = 1;
function setzeAufloesung() {
  const pr = Math.min(window.devicePixelRatio || 1, CONFIG.welt.pixelRatio[G.einstellungen.qualitaet] ?? 1.25);
  renderer.setPixelRatio(pr * schaerfe);
}
const messung = { zeit: 0, bilder: 0, gut: 0 };
function passeAufloesungAn(echtDt) {
  const c = CONFIG.welt.autoAufloesung;
  // Sehr lange Pausen (Tab im Hintergrund, Laden) sagen nichts über die Grafikkarte
  if (!G.einstellungen.autoAufloesung || G.modus !== 'spiel' || echtDt > 0.5) { messung.zeit = 0; messung.bilder = 0; return; }
  messung.zeit += echtDt;
  messung.bilder++;
  if (messung.zeit < c.pruefenAlle) return;
  const fps = messung.bilder / messung.zeit;
  messung.zeit = 0;
  messung.bilder = 0;
  if (fps < c.langsam && schaerfe > c.min) {
    schaerfe = Math.max(c.min, schaerfe - c.schritt);
    messung.gut = -6; // nach dem Senken eine Weile nicht wieder erhöhen, sonst pendelt es
    setzeAufloesung();
  } else if (fps > c.schnell && schaerfe < 1) {
    messung.gut++;
    if (messung.gut >= 3) {
      schaerfe = Math.min(1, schaerfe + c.schritt);
      messung.gut = 0;
      setzeAufloesung();
    }
  }
}

// ------------------------------------------------------------ Bildrate anzeigen und messen
const fpsEl = document.getElementById('fpsAnzeige');
const anzeige = { zeit: 0, bilder: 0 };
let leistung = null;
// Misst im laufenden Spiel die Bildrate und zeigt danach einen Bericht zum Kopieren
G.messeLeistung = (sekunden = 20) => {
  leistung = { rest: sekunden, dauer: sekunden, dts: [], aufrufe: 0, dreiecke: 0 };
};
function grafikkarte() {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch (e) {
    return 'unbekannt';
  }
}
function leistungsText(l) {
  const dts = l.dts.slice().sort((a, b) => b - a);
  const summe = dts.reduce((s, d) => s + d, 0) || 1;
  const n = dts.length || 1;
  const langsam = dts.slice(0, Math.max(1, Math.ceil(n / 100)));
  const fps1 = langsam.length / langsam.reduce((s, d) => s + d, 0);
  const f = (v, stellen = 1) => v.toLocaleString('de-DE', { maximumFractionDigits: stellen });
  const groesse = renderer.getDrawingBufferSize(new THREE.Vector2());
  const g = G.welt.gebietAn(G.spieler.pos.x, G.spieler.pos.z);
  return [
    'Raidtown Leistungsmessung',
    `Dauer: ${f(summe)} s · Bilder: ${dts.length}`,
    `Bildrate: Ø ${f(n / summe)} FPS · langsamstes 1 %: ${f(fps1)} FPS · längstes Bild: ${f(dts[0] * 1000, 0)} ms`,
    `Zeichenaufrufe: Ø ${f(l.aufrufe / n, 0)} · Dreiecke: Ø ${f(l.dreiecke / n, 0)}`,
    `Grafikqualität: ${G.einstellungen.qualitaet} · gezeichnet: ${groesse.x} × ${groesse.y} · Schärfe: ${f(schaerfe * 100, 0)} %${G.einstellungen.autoAufloesung ? ' (automatisch)' : ''}`,
    `Fenster: ${window.innerWidth} × ${window.innerHeight} · Pixelverhältnis des Geräts: ${f(window.devicePixelRatio || 1, 2)}`,
    `Bedienung: ${G.istMobil ? 'Handy' : 'PC'} · Gebiet: ${g.name} · Truppen: ${G.kampf.truppen.length} · Gegner in der Welt: ${G.kampf.feinde.length}`,
    `Grafikkarte: ${grafikkarte()}`,
    `Browser: ${navigator.userAgent}`,
  ].join('\n');
}
function misstBildrate(echtDt) {
  if (G.einstellungen.fps) {
    anzeige.zeit += echtDt;
    anzeige.bilder++;
    if (anzeige.zeit >= 0.5) {
      fpsEl.textContent = `${Math.round(anzeige.bilder / anzeige.zeit)} FPS · ${Math.round(schaerfe * 100)} %`;
      anzeige.zeit = 0;
      anzeige.bilder = 0;
    }
  }
  fpsEl.classList.toggle('versteckt', !G.einstellungen.fps);
  if (!leistung || G.modus !== 'spiel' || echtDt > 1) return;
  const info = renderer.info.render;
  leistung.dts.push(echtDt);
  leistung.aufrufe += info.calls;
  leistung.dreiecke += info.triangles;
  leistung.rest -= echtDt;
  if (leistung.rest <= 0) {
    const l = leistung;
    leistung = null;
    G.letzteMessung = leistungsText(l);
    G.ui.leistungsBericht(G.letzteMessung);
  }
}

G.setzeQualitaet = (q) => {
  schaerfe = 1;
  setzeAufloesung();
  G.welt.setzeQualitaet(q);
  camera.far = 480;
  camera.updateProjectionMatrix();
};

// Prüft, ob die aktuelle Tutorial-Aufgabe erledigt ist (auch mehrere hintereinander)
G.pruefeTutorial = () => {
  if (!G.ui || !G.kampf || G.modus === 'laden') return;
  const st = G.state;
  let weiter = true;
  while (weiter && st.tutorial < CONFIG.tutorial.length) {
    const s = CONFIG.tutorial[st.tutorial];
    let fertig = false;
    if (s.id === 'holz') fertig = st.gesammelt.holz >= s.ziel;
    if (s.id === 'haus') fertig = st.gebaeude.some((b) => b.typ === 'haus' && b.stufe > 0);
    if (s.id === 'truppe') fertig = Object.values(st.armee).some((n) => n > 0);
    if (s.id === 'burg') fertig = G.kampf.burgen.some((b) => b.entdeckt);
    if (s.id === 'angriff') fertig = G.kampf.burgen.some((b) => b.erobert);
    if (fertig) {
      st.tutorial++;
      G.ui.aufgabeErledigt();
      G.aufgaben.neuesZiel();
      if (st.tutorial < CONFIG.tutorial.length) {
        G.ui.toast(`✅ Aufgabe erledigt! Neu: ${CONFIG.tutorial[st.tutorial].text}`, 4);
      } else {
        G.ui.toast('🎉 Einstieg geschafft! Neue Aufgaben mit Belohnung warten im Aufgabenbuch.', 5);
      }
      G.sound.spiele('erfolg');
    } else {
      weiter = false;
    }
  }
  G.ui.aktualisiereAufgabe();
};

let speicherWarnung = false; // nur einmal melden, nicht alle 15 Sekunden
G.speichern = () => {
  if (G.modus !== 'spiel' && G.modus !== 'pause') return false;
  G.spieler.speichern(G.state);
  G.kampf.speichern(G.state);
  G.karte.speichern(G.state);
  G.ueberfall.speichern(G.state);
  G.state.zeit = G.welt.zeit;
  const ok = G.speicher.speichern(G.state);
  if (!ok && !speicherWarnung) {
    speicherWarnung = true;
    G.ui.toast('⚠️ Dein Browser lässt das Speichern nicht zu (privates Fenster oder Speicher voll). Sichere den Spielstand im Menü mit „Spielstand exportieren“.', 10);
  }
  if (ok) speicherWarnung = false;
  return ok;
};

// ------------------------------------------------------------ Interaktion
let interaktionTimer = 0;
G.interaktion = null;
function sucheInteraktion() {
  const p = G.spieler.pos;
  const kandidaten = [G.karte.interaktion(p), G.welt.interaktion(p), G.dorf.interaktion(p), G.kampf.interaktion(p)].filter(Boolean);
  kandidaten.sort((a, b) => a.dist - b.dist);
  G.interaktion = G.spieler.tot ? null : kandidaten[0] || null;
}
G.interagiere = () => {
  if (G.modus !== 'spiel' || G.ui.blockiert() || G.dorf.bauModus || G.spieler.tot) return;
  sucheInteraktion();
  if (G.interaktion) G.interaktion.aktion();
};

// ------------------------------------------------------------ Spiel starten und beenden
G.starteSpiel = (zustand) => {
  G.ui.schliessePanel();
  G.dorf.abbrechen();
  G.karte.schliesse();
  G.state = zustand;
  G.modus = 'spiel';
  G.welt.zeit = zustand.zeit;
  G.dorf.laden(zustand);
  G.spieler.laden(zustand);
  G.kampf.laden(zustand);
  G.karte.laden(zustand);
  G.ueberfall.laden();
  G.leben.laden();
  G.aufgaben.laden();
  G.dorf.produziere(true);
  G.ui._letztesGebiet = undefined;
  G.ui.zeigeHud();
  G.ui.aktualisiereAufgabe();
  G.pruefeTutorial();
  G.speichern();
  G.sound.init();
};
G.neuesSpiel = () => {
  G.starteSpiel(standardZustand());
  G.ui.grosseMeldung('Willkommen in Raidtown!', G.istMobil
    ? 'Links wischen zum Laufen, rechts für die Kamera. Sammle zuerst Holz an den Bäumen rund ums Dorf.'
    : 'WASD zum Laufen, Klick ins Bild für die Maus-Kamera. Sammle zuerst Holz an den Bäumen rund ums Dorf.');
};
G.fortsetzen = () => {
  const z = G.speicher.laden();
  if (!z) {
    G.ui.toast('Der Spielstand konnte nicht geladen werden.');
    return;
  }
  G.starteSpiel(z);
};
G.zumMenue = () => {
  G.speichern();
  G.spieler.loeseZeiger();
  G.dorf.abbrechen();
  G.ui.schliessePanel();
  G.karte.schliesse();
  G.modus = 'menue';
  G.sound.kampfMusik(false);
  G.ui.zeigeStartMenue();
};

// ------------------------------------------------------------ Aufbau
function aufbauen() {
  G.sound = erstelleSound(G);
  G.speicher = erstelleSpeicher();
  G.effekte = erstelleEffekte(G);
  G.held = erstelleHeld(G);
  G.aufgaben = erstelleAufgaben(G);
  G.reise = erstelleReise(G);
  G.ueberfall = erstelleUeberfall(G);
  G.leben = erstelleLeben(G);
  G.welt = erstelleWelt(G);
  G.wetter = erstelleWetter(G);
  G.lava = erstelleLava(G);
  G.ui = erstelleUI(G);
  G.spieler = erstelleSpieler(G);
  G.dorf = erstelleDorf(G);
  G.kampf = erstelleKampf(G);
  G.karte = erstelleKarte(G);
  G.stimmung = erstelleStimmung(G);
  G.setzeQualitaet(G.einstellungen.qualitaet);

  // Hintergrund fürs Menü: das eigene Dorf, beim ersten Besuch ein Schaudorf
  G.state = G.speicher.laden() || schaudorf();
  G.dorf.laden(G.state);
  G.kampf.laden(G.state);
  G.karte.laden(G.state);
  G.spieler.laden(G.state);
  G.ueberfall.laden();
  G.modus = 'menue';
  G.ui.zeigeStartMenue();
  document.getElementById('ladeAnzeige').classList.add('versteckt');
}

window.addEventListener('resize', () => {
  passeKameraAn();
  renderer.setSize(window.innerWidth, window.innerHeight);
  G.ui.groesseAnpassen();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) G.speichern();
});
window.addEventListener('pagehide', () => G.speichern());

// ------------------------------------------------------------ Spielschleife
const uhr = new THREE.Clock();
const menueZiel = new THREE.Vector3();
let speicherTimer = CONFIG.autoSpeichernAlle;
let menueWinkel = 0.6;

function schleife() {
  requestAnimationFrame(schleife);
  const echtDt = uhr.getDelta();
  const dt = Math.min(0.1, echtDt);
  passeAufloesungAn(echtDt);
  try {
    if (G.modus === 'spiel') {
      G.zeitGesamt += dt;
      G.spieler.update(dt);
      G.dorf.update(dt);
      G.ueberfall.update(dt);
      G.kampf.update(dt);
      G.aufgaben.update(dt);
      G.karte.update(dt);
      G.welt.update(dt, G.spieler.pos);
      G.leben.update(dt, G.spieler.pos);
      G.effekte.update(dt);
      G.sound.umgebung(dt, G.welt.tageslicht > 0.4, G.spieler.pos.y < 2.2, G.wetter.staerke > 0.3 ? G.wetter.art : null);
      G.state.statistik.spielzeit = (Number(G.state.statistik.spielzeit) || 0) + dt;
      interaktionTimer -= dt;
      if (interaktionTimer <= 0) {
        interaktionTimer = 0.15;
        sucheInteraktion();
      }
      G.ui.zeigeHinweis(G.interaktion);
      speicherTimer -= dt;
      if (speicherTimer <= 0) {
        speicherTimer = CONFIG.autoSpeichernAlle;
        G.speichern();
      }
    } else if (G.modus === 'pause') {
      G.dorf.update(0);
      G.welt.update(dt * 0.2, G.spieler.pos);
    } else if (G.modus === 'menue') {
      menueWinkel += dt * 0.05;
      menueZiel.set(0, 3, 0);
      camera.position.set(Math.sin(menueWinkel) * 47, 21, Math.cos(menueWinkel) * 47);
      camera.lookAt(menueZiel);
      G.welt.update(dt, menueZiel);
      G.leben.update(dt, menueZiel);
      G.effekte.update(dt);
    }
    // Nach welt.update(), denn das Wetter färbt Himmel und Nebel ein
    G.wetter.update(G.modus === 'pause' ? dt * 0.2 : dt, G.modus === 'menue' ? menueZiel : G.spieler.pos);
    if (G.modus === 'spiel') G.lava.update(dt, G.spieler.pos);
    G.sound.windklang(dt, G.modus === 'spiel' ? G.wetter.art : null, G.wetter.staerke);
    G.ui.update(dt);
    G.stimmung.update(G.modus === 'pause' ? dt * 0.2 : dt, G.modus === 'menue' ? menueZiel : G.spieler.pos);
  } catch (e) {
    console.error(e);
    zeigeFehler(e.message);
  }
  renderer.render(scene, camera);
  misstBildrate(echtDt);
}

ladeText.textContent = 'Die Insel wird erschaffen …';
setTimeout(() => {
  try {
    aufbauen();
  } catch (e) {
    console.error(e);
    ladeText.textContent = `Fehler beim Start: ${e.message}`;
    return;
  }
  schleife();
}, 30);
