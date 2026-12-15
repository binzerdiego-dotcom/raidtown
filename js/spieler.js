// Figur, Kamera und Steuerung (Tastatur, Maus, Touch)
import * as THREE from 'three';
import { CONFIG } from './config.js';

const SP = CONFIG.spieler;
const KA = CONFIG.kamera;

// ---------------------------------------------------------------------------
// Eingabe
// ---------------------------------------------------------------------------

class Eingabe {
  constructor(leinwand) {
    this.leinwand = leinwand;
    this.tasten = new Set();
    this.aktiv = false;
    this.mausDx = 0;
    this.mausDy = 0;
    this.zoom = 0;
    this.sprung = false;
    this.rennenUmschalter = false;
    this.joystick = { x: 0, y: 0, id: null, startX: 0, startY: 0 };
    this.kameraFinger = { id: null, x: 0, y: 0 };
    this.ziehen = false;

    window.addEventListener('keydown', (e) => {
      if (!this.aktiv) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.tasten.add(e.code);
      if (e.code === 'Space' && !e.repeat) this.sprung = true;
    });
    window.addEventListener('keyup', (e) => this.tasten.delete(e.code));
    window.addEventListener('blur', () => this.tasten.clear());

    // Maus: Zeiger fangen für freie Kamera, sonst mit gedrückter Taste ziehen
    leinwand.addEventListener('mousedown', (e) => {
      if (!this.aktiv || this.istTouch()) return;
      if (document.pointerLockElement !== leinwand && leinwand.requestPointerLock) {
        const versuch = leinwand.requestPointerLock();
        if (versuch && versuch.catch) versuch.catch(() => {});
      }
      if (e.button === 0 || e.button === 2) this.ziehen = true;
    });
    window.addEventListener('mouseup', () => { this.ziehen = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.aktiv) return;
      if (document.pointerLockElement === leinwand || this.ziehen) {
        this.mausDx += e.movementX * KA.empfindlichkeit;
        this.mausDy += e.movementY * KA.empfindlichkeit;
      }
    });
    leinwand.addEventListener('contextmenu', (e) => e.preventDefault());
    leinwand.addEventListener('wheel', (e) => {
      if (!this.aktiv) return;
      e.preventDefault();
      this.zoom += Math.sign(e.deltaY);
    }, { passive: false });

    this.bindeTouch();
  }

  istTouch() {
    return document.body.classList.contains('touch');
  }

  bindeTouch() {
    const zone = document.getElementById('joystickZone');
    const basis = document.getElementById('joystick');
    const knopf = document.getElementById('joystickKnopf');
    const radius = 55;

    const zeigeTouch = () => document.body.classList.add('touch');
    window.addEventListener('touchstart', zeigeTouch, { passive: true });

    const setzeKnopf = (dx, dy) => {
      knopf.style.transform = `translate(${dx}px, ${dy}px)`;
    };

    zone.addEventListener('pointerdown', (e) => {
      if (!this.aktiv || this.joystick.id !== null) return;
      e.preventDefault();
      zone.setPointerCapture(e.pointerId);
      this.joystick.id = e.pointerId;
      this.joystick.startX = e.clientX;
      this.joystick.startY = e.clientY;
      basis.style.left = `${e.clientX}px`;
      basis.style.top = `${e.clientY}px`;
      basis.classList.add('aktiv');
      setzeKnopf(0, 0);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joystick.id) return;
      let dx = e.clientX - this.joystick.startX;
      let dy = e.clientY - this.joystick.startY;
      const l = Math.hypot(dx, dy);
      if (l > radius) {
        dx = (dx / l) * radius;
        dy = (dy / l) * radius;
      }
      setzeKnopf(dx, dy);
      this.joystick.x = dx / radius;
      this.joystick.y = dy / radius;
    });
    const joystickEnde = (e) => {
      if (e.pointerId !== this.joystick.id) return;
      this.joystick.id = null;
      this.joystick.x = 0;
      this.joystick.y = 0;
      basis.classList.remove('aktiv');
      setzeKnopf(0, 0);
    };
    zone.addEventListener('pointerup', joystickEnde);
    zone.addEventListener('pointercancel', joystickEnde);

    // Wischen auf der rechten Seite dreht die Kamera
    const kf = this.kameraFinger;
    this.leinwand.addEventListener('pointerdown', (e) => {
      if (!this.aktiv || e.pointerType !== 'touch' || kf.id !== null) return;
      kf.id = e.pointerId;
      kf.x = e.clientX;
      kf.y = e.clientY;
    });
    this.leinwand.addEventListener('pointermove', (e) => {
      if (e.pointerId !== kf.id) return;
      this.mausDx += (e.clientX - kf.x) * KA.touchEmpfindlichkeit;
      this.mausDy += (e.clientY - kf.y) * KA.touchEmpfindlichkeit;
      kf.x = e.clientX;
      kf.y = e.clientY;
    });
    const kameraEnde = (e) => {
      if (e.pointerId === kf.id) kf.id = null;
    };
    this.leinwand.addEventListener('pointerup', kameraEnde);
    this.leinwand.addEventListener('pointercancel', kameraEnde);

    const sprungKnopf = document.getElementById('knopfSpringen');
    sprungKnopf.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.aktiv) this.sprung = true;
    });
    const rennKnopf = document.getElementById('knopfRennen');
    rennKnopf.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.aktiv) return;
      this.rennenUmschalter = !this.rennenUmschalter;
      rennKnopf.classList.toggle('an', this.rennenUmschalter);
    });

    const zoomRein = document.getElementById('knopfZoomRein');
    const zoomRaus = document.getElementById('knopfZoomRaus');
    zoomRein.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.aktiv) this.zoom -= 2; });
    zoomRaus.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.aktiv) this.zoom += 2; });
  }

  // Richtung relativ zur Kamera: x = rechts, y = vorwärts, Länge höchstens 1
  richtung() {
    const t = this.tasten;
    let x = 0;
    let y = 0;
    if (t.has('KeyW') || t.has('ArrowUp')) y += 1;
    if (t.has('KeyS') || t.has('ArrowDown')) y -= 1;
    if (t.has('KeyD') || t.has('ArrowRight')) x += 1;
    if (t.has('KeyA') || t.has('ArrowLeft')) x -= 1;
    x += this.joystick.x;
    y -= this.joystick.y;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    return { x, y, staerke: Math.min(l, 1) };
  }

  rennt() {
    return this.tasten.has('ShiftLeft') || this.tasten.has('ShiftRight') || this.rennenUmschalter;
  }

  nimmSprung() {
    const s = this.sprung;
    this.sprung = false;
    return s;
  }

  nimmMaus() {
    const d = { x: this.mausDx, y: this.mausDy, zoom: this.zoom };
    this.mausDx = 0;
    this.mausDy = 0;
    this.zoom = 0;
    return d;
  }
}

// ---------------------------------------------------------------------------
// Figur aus einfachen Formen: ein Abenteurer mit Mütze, Umhang und Gürtel
// ---------------------------------------------------------------------------

function baueFigur() {
  const mat = (farbe) => new THREE.MeshLambertMaterial({ color: farbe });
  const haut = mat(0xf0c39a);
  const tunika = mat(0x2f7fc1);
  const hose = mat(0x5a4632);
  const leder = mat(0x7a4a24);
  const umhang = mat(0xd9483b);
  const muetze = mat(0xf2b134);
  const dunkel = mat(0x222222);

  const figur = new THREE.Group();
  const teile = {};
  const box = (b, h, t, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), m);
    mesh.castShadow = true;
    return mesh;
  };

  // Körper (federt beim Laufen)
  const koerper = new THREE.Group();
  koerper.position.y = 0.95;
  figur.add(koerper);
  teile.koerper = koerper;

  const rumpf = box(0.62, 0.7, 0.36, tunika);
  rumpf.position.y = 0.35;
  koerper.add(rumpf);
  const guertel = box(0.66, 0.1, 0.4, leder);
  guertel.position.y = 0.06;
  koerper.add(guertel);
  const schnalle = box(0.12, 0.1, 0.04, muetze);
  schnalle.position.set(0, 0.06, 0.21);
  koerper.add(schnalle);

  const kopf = new THREE.Group();
  kopf.position.y = 0.72;
  koerper.add(kopf);
  teile.kopf = kopf;
  const gesicht = box(0.44, 0.44, 0.42, haut);
  gesicht.position.y = 0.24;
  kopf.add(gesicht);
  for (const s of [-1, 1]) {
    const auge = box(0.07, 0.09, 0.02, dunkel);
    auge.position.set(s * 0.1, 0.28, 0.215);
    kopf.add(auge);
  }
  const nase = box(0.08, 0.08, 0.06, haut);
  nase.position.set(0, 0.2, 0.24);
  kopf.add(nase);
  const kappe = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 6), muetze);
  kappe.castShadow = true;
  kappe.position.set(0, 0.68, -0.04);
  kappe.rotation.x = -0.25;
  kopf.add(kappe);
  const krempe = box(0.52, 0.08, 0.5, muetze);
  krempe.position.y = 0.47;
  kopf.add(krempe);

  const mantel = box(0.58, 0.85, 0.06, umhang);
  mantel.geometry.translate(0, -0.42, 0);
  mantel.position.set(0, 0.68, -0.21);
  koerper.add(mantel);
  teile.umhang = mantel;

  const arm = (seite) => {
    const g = new THREE.Group();
    g.position.set(seite * 0.42, 0.62, 0);
    const oben = box(0.18, 0.4, 0.2, tunika);
    oben.position.y = -0.18;
    g.add(oben);
    const hand = box(0.16, 0.24, 0.18, haut);
    hand.position.y = -0.48;
    g.add(hand);
    koerper.add(g);
    return g;
  };
  teile.armL = arm(-1);
  teile.armR = arm(1);

  const bein = (seite) => {
    const g = new THREE.Group();
    g.position.set(seite * 0.16, 0.95, 0);
    const b = box(0.22, 0.6, 0.24, hose);
    b.position.y = -0.32;
    g.add(b);
    const stiefel = box(0.24, 0.26, 0.32, leder);
    stiefel.position.set(0, -0.78, 0.03);
    g.add(stiefel);
    figur.add(g);
    return g;
  };
  teile.beinL = bein(-1);
  teile.beinR = bein(1);

  return { figur, teile };
}

function winkelDifferenz(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ---------------------------------------------------------------------------
// Spieler
// ---------------------------------------------------------------------------

export class Spieler {
  constructor(szene, kamera, leinwand, welt) {
    this.szene = szene;
    this.kamera = kamera;
    this.welt = welt;
    this.eingabe = new Eingabe(leinwand);

    const { figur, teile } = baueFigur();
    this.figur = figur;
    this.teile = teile;
    szene.add(figur);

    this.position = new THREE.Vector3(SP.start.x, 0, SP.start.z);
    this.position.y = welt.hoeheAm(this.position.x, this.position.z);
    this.geschw = new THREE.Vector3();
    this.amBoden = true;
    this.blick = Math.PI; // Figur schaut Richtung Dorfmitte
    this.schrittPhase = 0;
    this.zeit = 0;

    this.kamYaw = 0;
    this.kamNeigung = KA.startNeigung;
    this.kamAbstand = KA.abstand;
    this.kamAbstandEffektiv = KA.abstand;
    this.kamZiel = this.position.clone().add(new THREE.Vector3(0, KA.hoehe, 0));
    this.aktualisiereKamera(1, true);
  }

  set aktiv(wert) {
    this.eingabe.aktiv = wert;
  }

  update(dt) {
    this.zeit += dt;
    this.bewege(dt);
    this.animiere(dt);
    this.aktualisiereKamera(dt, false);
  }

  bewege(dt) {
    const e = this.eingabe;
    const r = e.richtung();
    const imWasser = this.welt.hoeheAm(this.position.x, this.position.z) < CONFIG.welt.wasserHoehe - 0.3;

    // Bewegungsrichtung aus Sicht der Kamera
    const vorX = -Math.sin(this.kamYaw);
    const vorZ = -Math.cos(this.kamYaw);
    const rechtsX = Math.cos(this.kamYaw);
    const rechtsZ = -Math.sin(this.kamYaw);
    let tempo = e.rennt() ? SP.rennen : SP.gehen;
    if (imWasser) tempo *= 0.55;
    const zielX = (vorX * r.y + rechtsX * r.x) * tempo;
    const zielZ = (vorZ * r.y + rechtsZ * r.x) * tempo;

    const k = 1 - Math.exp(-SP.beschleunigung * dt * (this.amBoden ? 1 : 0.35));
    this.geschw.x += (zielX - this.geschw.x) * k;
    this.geschw.z += (zielZ - this.geschw.z) * k;

    // Waagerecht bewegen, getrennt nach Achsen, damit man an Hindernissen entlanggleitet
    const p = this.position;
    const bodenVorher = this.welt.hoeheAm(p.x, p.z);
    const versuche = (nx, nz) => {
      const boden = this.welt.hoeheAm(nx, nz);
      if (boden < CONFIG.welt.wasserHoehe - SP.maxWasserTiefe) return false; // zu tiefes Wasser
      if (Math.hypot(nx, nz) > CONFIG.welt.weltRand) return false;
      const weg = Math.hypot(nx - p.x, nz - p.z);
      if (this.amBoden && weg > 1e-4 && (boden - bodenVorher) / weg > 1.5) return false; // zu steil
      return true;
    };
    const nx = p.x + this.geschw.x * dt;
    if (versuche(nx, p.z)) p.x = nx; else this.geschw.x = 0;
    const nz = p.z + this.geschw.z * dt;
    if (versuche(p.x, nz)) p.z = nz; else this.geschw.z = 0;
    this.welt.loeseKollision(p, SP.radius);

    // Senkrecht: springen und fallen
    if (this.amBoden && e.nimmSprung()) {
      this.geschw.y = imWasser ? SP.sprungKraft * 0.6 : SP.sprungKraft;
      this.amBoden = false;
    }
    this.geschw.y -= SP.schwerkraft * dt;
    p.y += this.geschw.y * dt;
    const boden = this.welt.hoeheAm(p.x, p.z);
    if (p.y <= boden) {
      p.y = boden;
      this.geschw.y = 0;
      this.amBoden = true;
    } else if (this.amBoden && this.geschw.y <= 0 && p.y - boden < 0.6) {
      // bergab am Boden bleiben statt kleine Sprünge zu machen
      p.y = boden;
      this.geschw.y = 0;
    } else {
      this.amBoden = false;
    }

    // Blickrichtung der Figur
    const tempoXZ = Math.hypot(this.geschw.x, this.geschw.z);
    if (tempoXZ > 0.3) {
      const ziel = Math.atan2(this.geschw.x, this.geschw.z);
      this.blick += winkelDifferenz(this.blick, ziel) * (1 - Math.exp(-SP.drehTempo * dt));
    }
    this.figur.position.copy(p);
    this.figur.rotation.y = this.blick;
  }

  animiere(dt) {
    const t = this.teile;
    const tempo = Math.hypot(this.geschw.x, this.geschw.z);
    const anteil = Math.min(tempo / SP.gehen, 1.6);
    this.schrittPhase += dt * (4 + tempo * 1.1) * (anteil > 0.05 ? 1 : 0);

    if (!this.amBoden) {
      const ziel = { bein: 0.5, arm: -2.4 };
      t.beinL.rotation.x += (ziel.bein - t.beinL.rotation.x) * 0.2;
      t.beinR.rotation.x += (-ziel.bein * 0.6 - t.beinR.rotation.x) * 0.2;
      t.armL.rotation.x += (ziel.arm - t.armL.rotation.x) * 0.15;
      t.armR.rotation.x += (ziel.arm - t.armR.rotation.x) * 0.15;
      t.umhang.rotation.x += (0.6 - t.umhang.rotation.x) * 0.1;
      return;
    }

    const schwung = Math.sin(this.schrittPhase) * 0.75 * Math.min(anteil, 1.2);
    t.beinL.rotation.x = schwung;
    t.beinR.rotation.x = -schwung;
    t.armL.rotation.x = -schwung * 0.9;
    t.armR.rotation.x = schwung * 0.9;
    const atmen = Math.sin(this.zeit * 2) * 0.015;
    t.koerper.position.y = 0.95 + Math.abs(Math.cos(this.schrittPhase)) * 0.08 * Math.min(anteil, 1) + atmen;
    t.koerper.rotation.x = Math.min(anteil, 1.4) * 0.12;
    t.kopf.rotation.x = -t.koerper.rotation.x * 0.6;
    const umhangZiel = 0.08 + anteil * 0.35 + Math.sin(this.zeit * 6) * 0.04 * anteil;
    t.umhang.rotation.x += (umhangZiel - t.umhang.rotation.x) * 0.15;
  }

  aktualisiereKamera(dt, sofort) {
    const m = this.eingabe.nimmMaus();
    this.kamYaw -= m.x;
    this.kamNeigung = THREE.MathUtils.clamp(this.kamNeigung + m.y, KA.minNeigung, KA.maxNeigung);
    this.kamAbstand = THREE.MathUtils.clamp(this.kamAbstand + m.zoom * 1.2, KA.minAbstand, KA.maxAbstand);

    // Blickpunkt folgt der Figur weich
    const ziel = this.position.clone();
    ziel.y += KA.hoehe;
    const kw = sofort ? 1 : 1 - Math.exp(-KA.weichheit * dt);
    this.kamZiel.lerp(ziel, kw);

    const richtung = new THREE.Vector3(
      Math.sin(this.kamYaw) * Math.cos(this.kamNeigung),
      Math.sin(this.kamNeigung),
      Math.cos(this.kamYaw) * Math.cos(this.kamNeigung),
    );

    // Hügel zwischen Figur und Kamera: Kamera näher heranholen
    let frei = this.kamAbstand;
    const proben = 8;
    for (let s = 1; s <= proben; s++) {
      const d = (this.kamAbstand * s) / proben;
      const px = this.kamZiel.x + richtung.x * d;
      const py = this.kamZiel.y + richtung.y * d;
      const pz = this.kamZiel.z + richtung.z * d;
      if (this.welt.hoeheAm(px, pz) + 0.5 > py) {
        frei = Math.max(1.5, (this.kamAbstand * (s - 1)) / proben);
        break;
      }
    }
    if (sofort || frei < this.kamAbstandEffektiv) this.kamAbstandEffektiv = frei;
    else this.kamAbstandEffektiv += (frei - this.kamAbstandEffektiv) * (1 - Math.exp(-3 * dt));

    const pos = this.kamZiel.clone().addScaledVector(richtung, this.kamAbstandEffektiv);
    const boden = Math.max(this.welt.hoeheAm(pos.x, pos.z), CONFIG.welt.wasserHoehe + 0.3);
    if (pos.y < boden + 0.6) pos.y = boden + 0.6;
    this.kamera.position.copy(pos);
    this.kamera.lookAt(this.kamZiel);
  }
}
