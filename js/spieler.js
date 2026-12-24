// Spielfigur, Third-Person-Kamera, Steuerung für PC (Tastatur, Maus) und Handy (Joystick, Wischen).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { erstelleFigur } from './modelle.js';
import { clamp, winkelDiff, lerp } from './hilfe.js';

export function erstelleSpieler(G) {
  const cfg = CONFIG.spieler;
  const figur = erstelleFigur('held', 'held');
  G.scene.add(figur.gruppe);

  const pos = new THREE.Vector3(1.5, 0, 9);
  const kameraZiel = new THREE.Vector3();
  const tasten = new Set();
  const joy = { aktiv: false, id: null, sx: 0, sy: 0, x: 0, y: 0 };
  const wisch = { id: null, x: 0, y: 0, sx: 0, sy: 0, zeit: 0 };
  let rechteMaus = false;
  let rennenUmschalten = false;
  let angriffGehalten = false;

  const sp = {
    pos,
    figur,
    blick: Math.PI,
    kameraYaw: 0,
    kameraPitch: 0.42,
    abstand: cfg.kameraAbstand,
    leben: cfg.leben,
    maxLeben: cfg.leben,
    tot: false,
    letzterSchaden: -99,
    aktion: null,
    angriffTimer: 0,
    schwung: 0,
    schritt: 0,
    bewegt: false,
    rennt: false,
    sperre: false,
    ziel: null,
    aktionGehalten: false,
  };

  // Ziel-Schnittstelle für Gegner
  sp.ziel = {
    team: 'spieler',
    kategorie: 'spieler',
    radius: 0.5,
    istSpieler: true,
    pos,
    lebendig: () => !sp.tot,
    treffen: (n) => sp.nimmSchaden(n),
  };

  // ------------------------------------------------------------ Eingabe
  const canvas = G.renderer.domElement;
  const zeigerGesperrt = () => document.pointerLockElement === canvas;

  function eingabeErlaubt() {
    return G.modus === 'spiel' && !G.ui.blockiert();
  }

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    tasten.add(e.code);
    if (e.code === 'KeyF' && eingabeErlaubt()) sp.angreifen();
  });
  window.addEventListener('keyup', (e) => tasten.delete(e.code));
  window.addEventListener('blur', () => { tasten.clear(); rechteMaus = false; angriffGehalten = false; sp.aktionGehalten = false; });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (G.istMobil || !eingabeErlaubt()) return;
    if (e.button === 2) { rechteMaus = true; return; }
    if (e.button !== 0) return;
    if (G.dorf.bauModus) { G.dorf.klick(e.clientX, e.clientY); return; }
    if (zeigerGesperrt()) {
      angriffGehalten = true;
      sp.angreifen();
    } else {
      sperreZeiger();
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) rechteMaus = false;
    if (e.button === 0) angriffGehalten = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (G.istMobil || G.modus !== 'spiel') return;
    if (G.dorf.bauModus) G.dorf.zeiger(e.clientX, e.clientY);
    // Einzelne Riesensprünge kommen in manchen Browsern direkt nach dem Sperren vor und werden ignoriert
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
    if (zeigerGesperrt() || rechteMaus) dreheKamera(e.movementX, e.movementY, 0.0024);
  });
  canvas.addEventListener('wheel', (e) => {
    if (G.modus !== 'spiel') return;
    sp.abstand = clamp(sp.abstand + Math.sign(e.deltaY) * 1.2, cfg.kameraMin, cfg.kameraMax);
    e.preventDefault();
  }, { passive: false });

  function sperreZeiger() {
    if (G.istMobil || zeigerGesperrt()) return;
    try {
      const r = canvas.requestPointerLock();
      if (r && r.catch) r.catch(() => {});
    } catch (err) {
      // Manche Browser erlauben keine Zeigersperre, dann bleibt die rechte Maustaste zum Drehen
    }
  }
  sp.loeseZeiger = () => {
    if (zeigerGesperrt()) document.exitPointerLock();
  };
  sp.zeigerGesperrt = zeigerGesperrt;

  function dreheKamera(dx, dy, basis) {
    const emp = basis * (G.einstellungen.kamera ?? 1);
    sp.kameraYaw -= dx * emp;
    sp.kameraPitch = clamp(sp.kameraPitch + dy * emp, -0.15, 1.25);
  }

  // Touch: links Joystick, rechts Kamera wischen, kurzes Tippen im Baumodus setzt die Vorschau
  const joyBasis = document.getElementById('joystick');
  const joyKnopf = document.getElementById('joystickKnopf');
  const joyHinweis = document.getElementById('joystickHinweis');
  canvas.addEventListener('touchstart', (e) => {
    if (G.modus !== 'spiel') return;
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.42 && !joy.aktiv && !G.dorf.bauModus) {
        joy.aktiv = true; joy.id = t.identifier; joy.sx = t.clientX; joy.sy = t.clientY; joy.x = 0; joy.y = 0;
        joyBasis.style.left = `${t.clientX}px`;
        joyBasis.style.top = `${t.clientY}px`;
        joyBasis.classList.add('aktiv');
        joyHinweis.classList.add('versteckt');
        joyKnopf.style.transform = 'translate(-50%, -50%)';
      } else if (wisch.id === null) {
        wisch.id = t.identifier; wisch.x = t.clientX; wisch.y = t.clientY; wisch.sx = t.clientX; wisch.sy = t.clientY; wisch.zeit = performance.now();
      }
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        const max = 55;
        let dx = t.clientX - joy.sx, dy = t.clientY - joy.sy;
        const l = Math.hypot(dx, dy);
        if (l > max) { dx = (dx / l) * max; dy = (dy / l) * max; }
        joy.x = dx / max; joy.y = dy / max;
        joyKnopf.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (t.identifier === wisch.id) {
        dreheKamera(t.clientX - wisch.x, t.clientY - wisch.y, 0.0055);
        wisch.x = t.clientX; wisch.y = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const touchEnde = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        joy.aktiv = false; joy.id = null; joy.x = 0; joy.y = 0;
        joyBasis.classList.remove('aktiv');
      } else if (t.identifier === wisch.id) {
        const kurz = performance.now() - wisch.zeit < 300 && Math.hypot(t.clientX - wisch.sx, t.clientY - wisch.sy) < 12;
        if (kurz && G.dorf.bauModus) G.dorf.zeiger(t.clientX, t.clientY);
        wisch.id = null;
      }
    }
  };
  canvas.addEventListener('touchend', touchEnde);
  canvas.addEventListener('touchcancel', touchEnde);

  sp.setzeRennen = (an) => { rennenUmschalten = an; };
  sp.get_rennen = () => rennenUmschalten;
  sp.setzeAngriffGehalten = (an) => { angriffGehalten = an; if (an) sp.angreifen(); };
  sp.eingabeZuruecksetzen = () => {
    tasten.clear();
    joy.aktiv = false; joy.id = null; joy.x = 0; joy.y = 0;
    joyBasis.classList.remove('aktiv');
    wisch.id = null;
    angriffGehalten = false;
    rechteMaus = false;
    sp.aktionGehalten = false;
  };

  // Wackelt mit der Kamera, je näher am Ort, desto stärker
  let wackelStaerke = 0;
  sp.wackeln = (ort, staerke) => {
    const d = Math.hypot(ort.x - pos.x, ort.z - pos.z);
    wackelStaerke = Math.max(wackelStaerke, staerke * clamp(1 - d / 40, 0, 1));
  };

  // ------------------------------------------------------------ Aktionen
  sp.starteSammeln = (k) => {
    if (sp.tot || sp.aktion) return;
    const cfg2 = CONFIG.sammeln[k.art];
    sp.aktion = { knoten: k, t: 0, dauer: cfg2.dauer };
    sp.blick = Math.atan2(k.x - pos.x, k.z - pos.z);
  };

  sp.angreifen = () => {
    if (sp.tot || sp.angriffTimer > 0 || G.dorf.bauModus) return;
    sp.aktion = null;
    G.ui.zeigeFortschritt(null);
    const feind = G.kampf.naechstesZiel(pos, 5);
    if (feind) sp.blick = Math.atan2(feind.pos.x - pos.x, feind.pos.z - pos.z);
    sp.angriffTimer = cfg.angriffsPause;
    sp.schwung = 0.0001;
    sp.trefferAusstehend = 0.13;
    G.sound.spiele('schwung');
  };

  sp.nimmSchaden = (n) => {
    if (sp.tot) return;
    sp.leben -= n;
    sp.letzterSchaden = G.zeitGesamt;
    G.ui.schadenBlitz();
    G.effekte.stoss('getroffen', pos.x, pos.y + 1.2, pos.z);
    G.ui.schwebeText(pos.x, pos.y + 2.4, pos.z, `-${Math.round(n)}`, '#ff6b5a');
    if (sp.leben <= 0) {
      sp.leben = 0;
      sp.tot = true;
      sp.aktion = null;
      G.ui.zeigeFortschritt(null);
      G.sound.spiele('niederlage');
      G.kampf.spielerBesiegt();
    }
  };

  sp.wiederbeleben = () => {
    sp.tot = false;
    sp.leben = sp.maxLeben;
    sp.teleport(1.5, 9);
    figur.gruppe.rotation.z = 0;
  };

  sp.teleport = (x, z) => {
    pos.set(x, G.welt.hoehe(x, z), z);
    kameraZiel.set(pos.x, pos.y + 1.7, pos.z);
    sp.aktion = null;
  };

  sp.laden = (st) => {
    const p = st.spieler || {};
    const x = Number.isFinite(p.x) ? p.x : 1.5, z = Number.isFinite(p.z) ? p.z : 9;
    sp.teleport(G.welt.hoehe(x, z) > -0.5 ? x : 1.5, G.welt.hoehe(x, z) > -0.5 ? z : 9);
    sp.blick = Number.isFinite(p.blick) ? p.blick : Math.PI;
    sp.kameraYaw = Number.isFinite(p.kameraYaw) ? p.kameraYaw : 0;
    sp.maxLeben = cfg.leben + cfg.lebenProRathausStufe * (G.dorf.rathausStufe() - 1);
    sp.leben = sp.maxLeben;
    sp.tot = false;
    figur.gruppe.rotation.z = 0;
  };

  sp.speichern = (st) => {
    st.spieler = { x: pos.x, z: pos.z, blick: sp.blick, kameraYaw: sp.kameraYaw };
  };

  // ------------------------------------------------------------ Update
  const alt = new THREE.Vector3();
  const kameraSoll = new THREE.Vector3();
  const kameraRichtung = new THREE.Vector3();
  const kameraStrahl = new THREE.Raycaster();
  let aktAbstand = cfg.kameraAbstand;
  let staubTimer = 0;
  let weiterSammeln = false;
  const vorwaerts = new THREE.Vector3();
  const rechts = new THREE.Vector3();
  const richtung = new THREE.Vector3();

  sp.update = (dt) => {
    // Eingabe lesen
    let ix = 0, iy = 0;
    if (eingabeErlaubt() && !sp.tot) {
      if (tasten.has('KeyW') || tasten.has('ArrowUp')) iy += 1;
      if (tasten.has('KeyS') || tasten.has('ArrowDown')) iy -= 1;
      if (tasten.has('KeyA') || tasten.has('ArrowLeft')) ix -= 1;
      if (tasten.has('KeyD') || tasten.has('ArrowRight')) ix += 1;
      if (joy.aktiv) { ix += joy.x; iy -= joy.y; }
      if (G.istMobil === false && (tasten.has('KeyQ'))) dreheKamera(-300 * dt, 0, 0.004);
    }
    const laenge = Math.hypot(ix, iy);
    if (laenge > 1) { ix /= laenge; iy /= laenge; }
    sp.bewegt = laenge > 0.12;
    sp.rennt = sp.bewegt && (tasten.has('ShiftLeft') || tasten.has('ShiftRight') || rennenUmschalten || (joy.aktiv && laenge > 0.95));

    if (sp.bewegt && sp.aktion) {
      sp.aktion = null;
      G.ui.zeigeFortschritt(null);
    }

    vorwaerts.set(-Math.sin(sp.kameraYaw), 0, -Math.cos(sp.kameraYaw));
    rechts.set(Math.cos(sp.kameraYaw), 0, -Math.sin(sp.kameraYaw));
    richtung.set(0, 0, 0).addScaledVector(vorwaerts, iy).addScaledVector(rechts, ix);

    if (sp.bewegt) {
      const tempo = (sp.rennt ? cfg.rennen : cfg.gehen) * Math.min(1, Math.max(Math.abs(ix), Math.abs(iy), laenge));
      alt.copy(pos);
      pos.x += richtung.x * tempo * dt;
      if (G.welt.hoehe(pos.x, pos.z) < -0.9) pos.x = alt.x;
      pos.z += richtung.z * tempo * dt;
      if (G.welt.hoehe(pos.x, pos.z) < -0.9) pos.z = alt.z;
      G.kollision(pos, cfg.radius);
      if (G.welt.hoehe(pos.x, pos.z) < -0.9) pos.copy(alt);
      const grenze = G.welt.halbeGroesse - 5;
      pos.x = clamp(pos.x, -grenze, grenze);
      pos.z = clamp(pos.z, -grenze, grenze);
      if (sp.angriffTimer <= 0 || sp.schwung === 0) sp.blick = Math.atan2(richtung.x, richtung.z);
      sp.schritt += dt * (sp.rennt ? 13 : 9);
      staubTimer -= dt;
      if (sp.rennt && staubTimer <= 0 && pos.y > -0.1) {
        staubTimer = 0.16;
        G.effekte.stoss('staub', pos.x, pos.y + 0.1, pos.z);
      }
    } else {
      G.kollision(pos, cfg.radius);
    }
    pos.y = Math.max(G.welt.hoehe(pos.x, pos.z), -0.7);

    // Angriff
    if (sp.angriffTimer > 0) sp.angriffTimer -= dt;
    if (angriffGehalten && sp.angriffTimer <= 0 && eingabeErlaubt()) sp.angreifen();
    if (sp.trefferAusstehend > 0) {
      sp.trefferAusstehend -= dt;
      if (sp.trefferAusstehend <= 0) {
        G.kampf.spielerTrifft(pos, sp.blick, cfg.angriffsReichweite, cfg.angriffsWinkel, cfg.schaden * G.dorf.schadenBonus());
      }
    }

    // Sammeln
    if (sp.aktion) {
      const a = sp.aktion;
      weiterSammeln = true;
      if (!a.knoten.aktiv) {
        sp.aktion = null;
        G.ui.zeigeFortschritt(null);
      } else {
        const vorher = a.t;
        a.t += dt;
        if (Math.floor(vorher / 0.45) !== Math.floor(a.t / 0.45)) {
          const roh = CONFIG.sammeln[a.knoten.art].rohstoff, k = a.knoten;
          G.sound.spiele(roh === 'holz' ? 'hacken' : roh === 'nahrung' ? 'pfluecken' : 'stein');
          // Späne fliegen an der Seite, auf der die Figur steht
          const l = Math.hypot(pos.x - k.x, pos.z - k.z) || 1, r = Math.min(k.radius, l);
          G.effekte.stoss(roh, k.x + ((pos.x - k.x) / l) * r, k.y + 1, k.z + ((pos.z - k.z) / l) * r);
        }
        G.ui.zeigeFortschritt(a.t / a.dauer);
        if (a.t >= a.dauer) {
          const erg = G.welt.abbauen(a.knoten);
          let voll = false;
          sp.aktion = null;
          G.ui.zeigeFortschritt(null);
          if (erg) {
            const hinzu = G.rohstoffHinzu({ [erg.rohstoff]: erg.menge }, a.knoten.x, a.knoten.y + 2.5, a.knoten.z);
            G.state.gesammelt[erg.rohstoff] = (G.state.gesammelt[erg.rohstoff] || 0) + hinzu[erg.rohstoff];
            voll = hinzu[erg.rohstoff] <= 0;
            const k = a.knoten;
            if (erg.rohstoff === 'holz') G.effekte.baumFaellt(k, pos.x, pos.z);
            else G.effekte.stoss(erg.rohstoff === 'nahrung' ? 'nahrung' : 'bruch', k.x, k.y + 0.5, k.z, erg.rohstoff === 'nahrung' ? 2 : 1);
            if (erg.rohstoff === 'gold') G.effekte.stoss('gold', k.x, k.y + 0.7, k.z, 1.5);
          }
          if (voll) weiterSammeln = false;
        }
      }
    }

    // Taste gehalten: mit dem nächsten Rohstoff in Reichweite weitermachen, auch nach ein paar Schritten
    if (!sp.aktionGehalten && !tasten.has('KeyE')) weiterSammeln = false;
    else if (weiterSammeln && !sp.aktion && !sp.bewegt && eingabeErlaubt()) G.welt.interaktion(pos)?.aktion();

    // Höchstes Leben wächst mit der Rathausstufe
    sp.maxLeben = cfg.leben + cfg.lebenProRathausStufe * (G.dorf.rathausStufe() - 1);
    if (sp.leben > sp.maxLeben) sp.leben = sp.maxLeben;

    // Leben regenerieren
    if (!sp.tot && G.zeitGesamt - sp.letzterSchaden > cfg.regenerationsPause && sp.leben < sp.maxLeben) {
      sp.leben = Math.min(sp.maxLeben, sp.leben + cfg.regeneration * dt * (G.kampf.imKampf() ? 0.5 : 2));
    }

    // Figur animieren
    const g = figur.gruppe;
    g.position.copy(pos);
    g.rotation.y += winkelDiff(g.rotation.y, sp.blick) * Math.min(1, dt * 14);
    const bein = sp.bewegt ? Math.sin(sp.schritt) * (sp.rennt ? 0.9 : 0.6) : 0;
    figur.beinL.rotation.x = lerp(figur.beinL.rotation.x, bein, Math.min(1, dt * 15));
    figur.beinR.rotation.x = lerp(figur.beinR.rotation.x, -bein, Math.min(1, dt * 15));
    if (sp.schwung > 0) {
      sp.schwung += dt / 0.32;
      const t = Math.min(1, sp.schwung);
      figur.arm.rotation.x = -2.4 * Math.sin(t * Math.PI) + 0.2;
      figur.arm.rotation.z = -0.5 * Math.sin(t * Math.PI);
      if (sp.schwung >= 1) sp.schwung = 0;
    } else if (sp.aktion) {
      const t = (sp.aktion.t % 0.45) / 0.45;
      figur.arm.rotation.x = -2.2 * Math.sin(t * Math.PI);
      figur.arm.rotation.z = 0;
    } else {
      figur.arm.rotation.x = lerp(figur.arm.rotation.x, sp.bewegt ? -bein * 0.6 : -0.15, Math.min(1, dt * 10));
      figur.arm.rotation.z = 0;
    }
    figur.koerper.position.y = sp.bewegt ? Math.abs(Math.sin(sp.schritt)) * 0.07 : 0;
    if (sp.tot) g.rotation.z = lerp(g.rotation.z, Math.PI / 2, Math.min(1, dt * 6));

    // Kamera
    kameraSoll.set(pos.x, pos.y + 1.7, pos.z);
    kameraZiel.lerp(kameraSoll, Math.min(1, dt * 12));
    const cp = Math.cos(sp.kameraPitch), spp = Math.sin(sp.kameraPitch);
    const cam = G.camera;
    kameraRichtung.set(Math.sin(sp.kameraYaw) * cp, spp, Math.cos(sp.kameraYaw) * cp);
    // Kamera nicht durch Burgmauern oder Gebäude schauen lassen
    let soll = sp.abstand;
    const hindernisse = G.kameraHindernisse(pos);
    if (hindernisse.length) {
      kameraStrahl.set(kameraZiel, kameraRichtung);
      kameraStrahl.far = sp.abstand + 0.5;
      const treffer = kameraStrahl.intersectObjects(hindernisse, false);
      if (treffer.length) soll = Math.max(0.8, treffer[0].distance - 0.4);
    }
    aktAbstand = soll < aktAbstand ? soll : lerp(aktAbstand, soll, Math.min(1, dt * 3));
    cam.position.copy(kameraZiel).addScaledVector(kameraRichtung, aktAbstand);
    const bodenCam = Math.max(G.welt.hoehe(cam.position.x, cam.position.z), 0) + 0.7;
    if (cam.position.y < bodenCam) cam.position.y = bodenCam;
    cam.lookAt(kameraZiel);
    if (wackelStaerke > 0.005) {
      cam.position.x += (Math.random() - 0.5) * wackelStaerke;
      cam.position.y += (Math.random() - 0.5) * wackelStaerke;
      cam.rotation.z += (Math.random() - 0.5) * wackelStaerke * 0.04;
      wackelStaerke *= Math.exp(-dt * 6);
    }
  };

  sp.kameraZiel = kameraZiel;
  return sp;
}
