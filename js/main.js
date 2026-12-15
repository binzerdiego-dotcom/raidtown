// Start und Spielschleife
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Welt } from './welt.js';
import { Spieler } from './spieler.js';
import { UI } from './ui.js';

window.raidtownGeladen = true;

window.addEventListener('error', (e) => UI.fehler(`${e.message}`));
window.addEventListener('unhandledrejection', (e) => UI.fehler(`${e.reason}`));

const istTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (istTouch) document.body.classList.add('touch');
const qualitaet = istTouch ? CONFIG.grafik.niedrig : CONFIG.grafik.hoch;

const renderer = new THREE.WebGLRenderer({ antialias: qualitaet.antialias, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualitaet.pixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('spiel').appendChild(renderer.domElement);

const szene = new THREE.Scene();
const kamera = new THREE.PerspectiveCamera(CONFIG.kamera.sichtfeld, window.innerWidth / window.innerHeight, 0.1, 1500);

window.addEventListener('resize', () => {
  kamera.aspect = window.innerWidth / window.innerHeight;
  kamera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const welt = new Welt(szene, qualitaet);
await welt.erzeugen((anteil) => UI.ladefortschritt(anteil));

const spieler = new Spieler(szene, kamera, renderer.domElement, welt);
UI.initHilfe();

let laeuft = false;
UI.bereit(() => {
  laeuft = true;
  spieler.aktiv = true;
  const leinwand = renderer.domElement;
  if (!istTouch && leinwand.requestPointerLock) {
    const versuch = leinwand.requestPointerLock();
    if (versuch && versuch.catch) versuch.catch(() => {});
  }
});

document.addEventListener('pointerlockchange', () => {
  UI.mausHinweis(laeuft && !istTouch && document.pointerLockElement !== renderer.domElement);
});

// Spielschleife
const uhr = new THREE.Clock();
let uiTimer = 0;
function schleife() {
  const dt = Math.min(uhr.getDelta(), 0.1);
  if (laeuft) spieler.update(dt);
  else {
    spieler.kamYaw += dt * 0.08; // langsame Kamerafahrt hinter dem Startbildschirm
    spieler.aktualisiereKamera(dt, false);
  }
  welt.update(dt, spieler.position, kamera);

  uiTimer -= dt;
  if (laeuft && uiTimer <= 0) {
    uiTimer = 0.3;
    UI.gebiet(welt.gebietAm(spieler.position.x, spieler.position.z));
    UI.uhr(welt.uhrzeit());
  }

  renderer.render(szene, kamera);
  requestAnimationFrame(schleife);
}
requestAnimationFrame(schleife);

// Zum Testen in der Konsole
window.raidtown = { welt, spieler, szene, renderer, kamera };
