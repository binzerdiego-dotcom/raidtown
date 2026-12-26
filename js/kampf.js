// Truppen, Gegner, Burgen, Gegnerlager, Pfeile, Ausbildung und der ganze Kampfablauf.
import * as THREE from 'three';
import { CONFIG, ROHSTOFF_SYMBOL } from './config.js';
import { MAT, erstelleFigur, burgModell, lagerModell, pfeilModell } from './modelle.js';
import { burgHalbe } from './welt.js';
import { schiebeAusBox } from './dorf.js';
import { umBurg, erstelleDorfwege } from './umweg.js';
import { erstelleAusweichen } from './hindernis.js';
import { erstelleAusbildung } from './ausbildung.js';
import { erstelleBurgfenster } from './burgfenster.js';
import { zahl, winkelDiff, lerp } from './hilfe.js';

const ANGRIFFS_KAT = { schwert: 'schwert', bogen: 'bogen', schild: 'schild', ramme: 'ramme', heiler: 'schild', boss: 'boss', bandit: 'bandit', banditBogen: 'bogen', turm: 'turm' };
const FUNKEN_HOLZ = [0x9b6a3c, 0x6b4526, 0xc89a62];
const FUNKEN_FEIND = [0xffe08a, 0xffb060, 0xc0392b], FUNKEN_TRUPPE = [0xff8a7a, 0x3a6fc0];
const FUNKEN_HEILUNG = [0x7dffa0, 0x4fd07a, 0xeaffea], FUNKEN_RUF = [0xffd24a, 0xfff3b0, 0xff8a3a];
const ZIEL_KAT = { schwert: 'schwert', bogen: 'bogen', schild: 'schild', ramme: 'ramme', heiler: 'bogen', boss: 'boss', bandit: 'schwert', banditBogen: 'bogen', turm: 'turm' };

function bonus(angreifer, ziel) {
  const z = CONFIG.kampf.bonus[angreifer];
  if (!z) return 1;
  const v = z[ziel];
  return v === undefined ? 1 : v;
}

export function erstelleKampf(G) {
  const kampf = {
    truppen: [],
    feinde: [],
    burgen: [],
    lager: [],
    befehl: 'folgen',
    aktiveBurg: null,
  };
  const scene = G.scene;
  const ACHSE_Y = new THREE.Vector3(0, 1, 0);

  // ------------------------------------------------------------ Einheit
  class Einheit {
    constructor(opt) {
      this.team = opt.team;
      this.typ = opt.typ;
      const w = opt.werte;
      this.maxLeben = Math.round(w.leben * (opt.lebenFaktor || 1));
      this.leben = this.maxLeben;
      this.schaden = w.schaden * (opt.schadenFaktor || 1);
      this.reichweite = w.reichweite;
      this.tempo = w.tempo;
      this.pause = w.pause;
      this.fernkampf = !!w.fernkampf;
      this.nurBauwerke = !!w.nurBauwerke;
      this.flaeche = w.flaeche || 0;
      this.lockt = !!w.lockt;
      this.heilt = w.heilt || 0;
      this.lavafest = !!w.lavafest;
      this.name = w.name;
      this.angriffsKat = w.angriffsKat ?? ANGRIFFS_KAT[opt.typ];
      this.kategorie = w.zielKat ?? ZIEL_KAT[opt.typ];
      this.radius = w.radius ?? (opt.typ === 'ramme' ? 1.3 : opt.typ === 'boss' ? 0.75 : 0.45);
      this.stationaer = !!opt.stationaer;
      this.burg = opt.burg || null;
      this.lagerRef = opt.lager || null;
      this.ueberfall = opt.ueberfall || null;
      this.heim = { x: opt.x, z: opt.z };
      this.pos = new THREE.Vector3(opt.x, opt.y ?? G.welt.hoehe(opt.x, opt.z), opt.z);
      const team = opt.team === 'spieler' ? 'spieler' : (opt.typ === 'bandit' || opt.typ === 'banditBogen') ? 'bandit' : 'feind';
      this.figur = erstelleFigur(opt.typ, team);
      if (opt.typ === 'boss') this.figur.gruppe.scale.setScalar(1.45);
      this.figur.gruppe.position.copy(this.pos);
      this.blick = opt.blick ?? 0;
      this.figur.gruppe.rotation.y = this.blick;
      scene.add(this.figur.gruppe);
      this.cd = Math.random() * this.pause;
      this.ziel = null;
      this.suchTimer = Math.random() * 0.3;
      this.tot = false;
      this.totZeit = 0;
      this.schwung = 0;
      this.schritt = Math.random() * 6;
      this.ohneZiel = 0;
      this.istFeind = opt.team !== 'spieler';
      // Umgehen von Hindernissen: wer nicht vorankommt, weicht kurz zur Seite aus
      this.klemmt = 0;
      this.umwegZeit = 0;
      this.umwegSeite = Math.random() < 0.5 ? 1 : -1;
      this.umwegStufe = 0;
      this.stoss = { x: 0, z: 0, t: 0 };
      this.zucken = 0;
      this.groesse = opt.typ === 'boss' ? 1.45 : 1;
      this.wuchtCfg = w.wucht || null;
      this.wuchtCd = w.wucht ? w.wucht.alle * 0.6 : 0;
      this.wucht = null;
    }
    lebendig() { return !this.tot; }
    treffen(n, quelle) {
      if (this.tot) return;
      if (this.istFeind) aktiviere(this);
      this.leben -= n;
      this.zucken = 1;
      if (n > 0 && Math.hypot(this.pos.x - G.spieler.pos.x, this.pos.z - G.spieler.pos.z) < 40) {
        G.ui.schwebeText(this.pos.x, this.pos.y + this.figur.hoehe * (this.typ === 'boss' ? 1.5 : 1) + 0.4, this.pos.z,
          `-${Math.max(1, Math.round(n))}`, this.istFeind ? '#ffe08a' : '#ff8a7a');
      }
      G.effekte.funken(this.pos.x, this.pos.y + 1.2 * this.groesse, this.pos.z, { farben: this.istFeind ? FUNKEN_FEIND : FUNKEN_TRUPPE, anzahl: 4, tempo: 3.5, hoch: 2.5, groesse: 0.12, dauer: 0.45 });
      if (this.leben <= 0) {
        this.leben = 0;
        this.tot = true;
        this.totZeit = 0;
        if (this.wucht) { G.effekte.loescheKreise(); this.wucht = null; }
        einheitTot(this, quelle);
      }
    }
    // Schiebt die Einheit kurz zurück (nur leichte, bewegliche Einheiten)
    stosse(blick, kraft) {
      if (this.tot || this.stationaer || this.typ === 'boss' || this.typ === 'ramme') return;
      const k = this.typ === 'schild' ? kraft * 0.5 : kraft;
      this.stoss.x = Math.sin(blick) * k;
      this.stoss.z = Math.cos(blick) * k;
      this.stoss.t = 0.18;
    }
    entfernen() {
      scene.remove(this.figur.gruppe);
    }
  }

  function werteFuer(typ, team) {
    return team === 'spieler' ? CONFIG.truppen[typ] : CONFIG.gegner[typ];
  }

  // ------------------------------------------------------------ Burgen
  const burgFarbeFeind = 0xc0392b, burgFarbeSpieler = 0x2f6fd6;

  for (const daten of G.welt.orte.burgen) {
    const hs = burgHalbe(daten.stufe);
    const dx = -daten.x, dz = -daten.z;
    const f = Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx), z: 0 } : { x: 0, z: Math.sign(dz) };
    const rr = { x: f.z, z: -f.x };
    const ry = Math.atan2(f.x, f.z);
    const modell = burgModell(daten.stufe, hs, daten.farben);
    const gruppe = new THREE.Group();
    gruppe.position.set(daten.x, daten.hoehe, daten.z);
    gruppe.rotation.y = ry;
    const mauern = new THREE.Mesh(modell.mauern, MAT.vertex);
    mauern.castShadow = true;
    mauern.receiveShadow = true;
    const torMesh = new THREE.Mesh(modell.tor, MAT.vertex);
    torMesh.castShadow = true;
    const flaggeMat = new THREE.MeshLambertMaterial({ color: burgFarbeFeind, flatShading: true });
    const flagge = new THREE.Mesh(modell.flagge, flaggeMat);
    gruppe.add(mauern, torMesh, flagge);
    scene.add(gruppe);

    const b = {
      daten, id: daten.id, name: daten.name, stufe: daten.stufe, x: daten.x, z: daten.z, hoehe: daten.hoehe,
      hs, f, rr, ry, modell, gruppe, torMesh, flaggeMat, mauernMesh: mauern,
      cfg: CONFIG.burgen.stufen[daten.stufe - 1],
      wachen: [], turmSchuetzen: [], boss: null, boxen: [],
      kampfAktiv: false, erobert: false, entdeckt: false,
      fordert: 0, // > 0: Herausforderung dieser Ruhmstufe läuft, die Burg bleibt dabei im Besitz des Spielers
      ruhm: 0, ausbau: 0,
    };
    b.welt = (lx, lz) => ({ x: b.x + lx * rr.x + lz * f.x, z: b.z + lx * rr.z + lz * f.z });
    b.lokal = (p) => {
      const ddx = p.x - b.x, ddz = p.z - b.z;
      return { lx: ddx * rr.x + ddz * rr.z, lz: ddx * f.x + ddz * f.z };
    };
    b.innen = (p) => {
      const l = b.lokal(p);
      return Math.abs(l.lx) < hs - modell.dicke / 2 && Math.abs(l.lz) < hs - modell.dicke / 2;
    };
    const tp = b.welt(0, hs);
    b.tor = {
      team: 'feind', kategorie: 'tor', radius: 2.8, istTor: true, burg: b,
      pos: new THREE.Vector3(tp.x, b.hoehe + 2, tp.z),
      leben: b.cfg.torLeben, maxLeben: b.cfg.torLeben, grundLeben: b.cfg.torLeben,
      lebendig() { return this.leben > 0; },
      treffen(n) {
        if (this.leben <= 0) return;
        if (!b.kampfAktiv && !b.erobert) starteAngriff(b);
        this.leben -= n;
        G.sound.spiele('tor');
        G.effekte.funken(this.pos.x, this.pos.y, this.pos.z, { farben: FUNKEN_HOLZ, anzahl: Math.min(14, 3 + Math.round(n / 6)), tempo: 5, hoch: 3, groesse: 0.18, streuung: 2.5 });
        G.ui.schwebeText(this.pos.x, this.pos.y + 3, this.pos.z, `-${Math.max(1, Math.round(n))}`, '#ffd27a');
        if (this.leben <= 0) {
          this.leben = 0;
          torZerstoert(b);
        }
      },
    };
    // Kollisionsboxen in lokalen Koordinaten: Mitte x, Mitte z, halbe Breite, halbe Tiefe
    const T = modell.dicke, Gb = modell.torBreite, seg = hs - Gb / 2;
    const lokaleBoxen = [
      [0, -hs, hs + T / 2, T / 2], [-hs, 0, T / 2, hs + T / 2], [hs, 0, T / 2, hs + T / 2],
      [-(Gb / 2 + seg / 2), hs, seg / 2, T / 2], [Gb / 2 + seg / 2, hs, seg / 2, T / 2],
      [-hs, -hs, 2.3, 2.3], [hs, -hs, 2.3, 2.3], [-hs, hs, 2.3, 2.3], [hs, hs, 2.3, 2.3],
      [-(Gb / 2 + 1.3), hs + 0.2, 1.4, 1.4], [Gb / 2 + 1.3, hs + 0.2, 1.4, 1.4],
      [0, modell.bergfriedZ, 4, 3.5],
    ];
    const zuWelt = (lb, istTor) => {
      const c = b.welt(lb[0], lb[1]);
      const hx = f.x === 0 ? lb[2] : lb[3];
      const hz = f.x === 0 ? lb[3] : lb[2];
      return { minX: c.x - hx, maxX: c.x + hx, minZ: c.z - hz, maxZ: c.z + hz, istTor };
    };
    for (const lb of lokaleBoxen) b.boxen.push(zuWelt(lb, false));
    b.torBox = zuWelt([0, hs, Gb / 2, T / 2], true);
    b.boxen.push(b.torBox);
    kampf.burgen.push(b);
  }

  function burgZuruecksetzen(b) {
    for (const e of [...b.wachen, ...b.turmSchuetzen, b.boss]) if (e) entferneFeind(e);
    b.wachen = [];
    b.turmSchuetzen = [];
    b.boss = null;
    b.kampfAktiv = false;
    b.verstaerkt = false;
    b.rast = false;
    if (b.erobert && !b.fordert) {
      b.tor.leben = 0;
      b.torMesh.visible = false;
      b.flaggeMat.color.setHex(burgFarbeSpieler);
      return;
    }
    const h = CONFIG.herausforderung;
    b.flaggeMat.color.setHex(burgFarbeFeind);
    b.tor.maxLeben = Math.round(b.tor.grundLeben * (1 + h.tor * b.fordert));
    b.tor.leben = b.tor.maxLeben;
    b.torMesh.visible = true;
    const fak = b.cfg.faktor * (1 + h.staerke * b.fordert);
    const sfak = Math.pow(fak, CONFIG.kampf.schadenExponent);
    b.fak = fak;
    b.sfak = sfak;
    let i = 0;
    for (const typ of ['schwert', 'schild', 'bogen']) {
      for (let n = 0; n < (b.cfg.wachen[typ] || 0); n++) {
        const lx = ((i % 5) - 2) * 3.2 + (Math.random() - 0.5);
        const lz = b.hs - 5 - Math.floor(i / 5) * 3.2 - (typ === 'bogen' ? 4 : 0);
        const p = b.welt(lx, Math.max(lz, -b.hs + 11));
        const e = new Einheit({ team: 'feind', typ, werte: werteFuer(typ, 'feind'), x: p.x, z: p.z, y: b.hoehe, burg: b, lebenFaktor: fak, schadenFaktor: sfak, blick: b.ry });
        b.wachen.push(e);
        kampf.feinde.push(e);
        i++;
      }
    }
    const tuerme = b.cfg.turm >= 4 ? [[-1, 1], [1, 1], [-1, -1], [1, -1]] : b.cfg.turm >= 2 ? [[-1, 1], [1, 1]] : [];
    for (const [sx, sz] of tuerme) {
      const p = b.welt(sx * b.hs, sz * b.hs);
      const e = new Einheit({ team: 'feind', typ: 'turm', werte: werteFuer('turm', 'feind'), x: p.x, z: p.z, y: b.hoehe + b.modell.turmHoehe, burg: b, lebenFaktor: fak, schadenFaktor: sfak, stationaer: true, blick: b.ry });
      b.turmSchuetzen.push(e);
      kampf.feinde.push(e);
    }
    const bp = b.welt(0, -b.hs + 11.5);
    b.boss = new Einheit({ team: 'feind', typ: 'boss', werte: werteFuer('boss', 'feind'), x: bp.x, z: bp.z, y: b.hoehe, burg: b, lebenFaktor: fak * b.cfg.boss, schadenFaktor: sfak, blick: b.ry });
    kampf.feinde.push(b.boss);
  }

  function torZerstoert(b) {
    b.torMesh.visible = false;
    G.sound.spiele('torKaputt');
    G.effekte.funken(b.tor.pos.x, b.tor.pos.y, b.tor.pos.z, { farben: FUNKEN_HOLZ, anzahl: 50, tempo: 8, hoch: 7, groesse: 0.34, streuung: 4, dauer: 1.4 });
    G.effekte.staub(b.tor.pos.x, b.tor.pos.z, 12, 0.9);
    if (dist2(b.tor.pos, G.spieler.pos) < 45) G.effekte.wackeln(0.7);
    G.ui.toast(`Das Tor von ${b.name} ist zerstört! Greift den Burgherrn an!`);
  }

  function starteAngriff(b) {
    if (b.erobert || b.kampfAktiv) return;
    if (kampf.aktiveBurg && kampf.aktiveBurg !== b) abbrechen(kampf.aktiveBurg, false);
    b.kampfAktiv = true;
    kampf.aktiveBurg = b;
    setzeBefehl('angriff');
    G.ui.grosseMeldung(`Angriff auf ${b.name}!`, 'Zerstöre das Tor und besiege den Burgherrn.');
    G.sound.spiele('horn');
    G.sound.kampfMusik(true);
    G.ui.schliessePanel();
  }

  function abbrechen(b, meldung = true) {
    G.effekte.loescheKreise();
    const gefordert = b.fordert > 0;
    b.fordert = 0;
    burgZuruecksetzen(b);
    if (kampf.aktiveBurg === b) kampf.aktiveBurg = null;
    G.sound.kampfMusik(false);
    if (meldung) {
      G.ui.toast(gefordert
        ? `Rückzug: Die Herausforderung an ${b.name} ist abgebrochen. Die Burg bleibt deine.`
        : `Rückzug: Der Angriff auf ${b.name} wurde abgebrochen. Die Burg erholt sich.`, 5);
    }
    setzeBefehl('folgen');
  }

  // Endlos-Modus: an einer eigenen Burg tritt ein neuer, stärkerer Burgherr an
  // Warum die Herausforderung gerade nicht geht, oder null
  kampf.forderGrund = (b) => {
    if (!b.erobert || b.kampfAktiv || G.spieler.tot) return 'Gerade nicht möglich';
    if (kampf.imKampf() || G.ueberfall.phase !== 'ruhe') return 'Nicht während eines Kampfes';
    if (dist2(G.spieler.pos, b) > b.hs + 22) return 'Geh zur Burg, um sie herauszufordern';
    if (b.innen(G.spieler.pos)) return 'Geh zuerst vor das Tor';
    return null;
  };
  kampf.fordereHeraus = (b) => {
    const grund = kampf.forderGrund(b);
    if (grund) { G.ui.toast(grund); G.sound.spiele('fehler'); return false; }
    b.fordert = b.ruhm + 1;
    burgZuruecksetzen(b);
    b.kampfAktiv = true;
    kampf.aktiveBurg = b;
    kampf.truppenHolen();
    setzeBefehl('angriff');
    G.ui.grosseMeldung(`Herausforderung an ${b.name}!`, `Ein neuer Burgherr (Ruhmstufe ${b.fordert}) hat die Tore geschlossen. Besiege ihn.`);
    G.sound.spiele('horn');
    G.sound.kampfMusik(true);
    G.ui.schliessePanel();
    return true;
  };

  function siegHerausforderung(b) {
    const h = CONFIG.herausforderung, n = b.fordert;
    b.fordert = 0;
    b.ruhm = n;
    G.state.burgen[b.id] = { ...(G.state.burgen[b.id] || {}), entdeckt: true, erobert: true, ruhm: n };
    const beute = {};
    for (const r of Object.keys(b.cfg.beute)) beute[r] = Math.round(b.cfg.beute[r] * (1 + h.beute * n));
    const erhalten = G.rohstoffHinzu(beute, b.x, b.hoehe + 8, b.z, true);
    const teile = Object.keys(erhalten).map((r) => `${ROHSTOFF_SYMBOL[r]} ${zahl(erhalten[r])}`).join('  ');
    G.ui.grosseMeldung(`Herausforderung gewonnen! 🏆 Ruhm ${kampf.ruhm()}`, `${b.name}, Ruhmstufe ${n} · Beute: ${teile}`);
    G.state.statistik.herausforderungen = (G.state.statistik.herausforderungen || 0) + 1;
    G.held.ep(b.stufe * CONFIG.held.epProBurgstufe * h.ep);
  }

  function sieg(b) {
    const gefordert = b.fordert > 0;
    b.erobert = true;
    b.kampfAktiv = false;
    kampf.aktiveBurg = null;
    if (!gefordert) G.state.burgen[b.id] = { ...(G.state.burgen[b.id] || {}), entdeckt: true, erobert: true };
    for (const e of [...b.wachen, ...b.turmSchuetzen]) {
      if (!e.tot) { e.tot = true; e.totZeit = 0; }
    }
    b.wachen = [];
    b.turmSchuetzen = [];
    b.boss = null;
    b.tor.leben = 0;
    b.torMesh.visible = false;
    b.flaggeMat.color.setHex(burgFarbeSpieler);
    G.effekte.loescheKreise();
    G.sound.spiele('sieg');
    G.sound.kampfMusik(false);
    setzeBefehl('folgen');
    if (gefordert) {
      siegHerausforderung(b);
    } else {
      const erhalten = G.rohstoffHinzu(b.cfg.beute, b.x, b.hoehe + 8, b.z, true);
      const teile = Object.keys(erhalten).map((r) => `${ROHSTOFF_SYMBOL[r]} ${zahl(erhalten[r])}`).join('  ');
      G.ui.grosseMeldung(`Sieg! ${b.name} gehört dir!`, `Beute: ${teile} · Die Burg bringt ${b.cfg.einkommen} Gold pro Minute.`);
      G.state.statistik.burgen = (G.state.statistik.burgen || 0) + 1;
      G.held.ep(b.stufe * CONFIG.held.epProBurgstufe);
    }
    G.effekte.funken(G.spieler.pos.x, G.spieler.pos.y + 2, G.spieler.pos.z, { farben: [0xffd24a, 0xc8473a, 0x3a6fc0, 0xffffff], anzahl: 70, tempo: 9, hoch: 11, groesse: 0.2, dauer: 2, streuung: 3 });
    G.pruefeTutorial();
    G.aufgaben.pruefe();
    G.speichern();
  }

  // Der Burgherr ruft bei halbem Leben Wachen aus dem Bergfried
  function rufeVerstaerkung(b) {
    b.verstaerkt = true;
    const n = b.stufe - 1;
    for (let i = 0; i < n; i++) {
      const p = b.welt((i - (n - 1) / 2) * 2.6, -b.hs + 9);
      const e = new Einheit({ team: 'feind', typ: 'schwert', werte: werteFuer('schwert', 'feind'), x: p.x, z: p.z, y: b.hoehe, burg: b, lebenFaktor: b.fak, schadenFaktor: b.sfak, blick: b.ry });
      b.wachen.push(e);
      kampf.feinde.push(e);
      G.effekte.staub(p.x, p.z, 4, 0.6);
    }
    G.ui.toast('📯 Der Burgherr ruft Verstärkung!', 3);
    G.sound.spiele('horn');
  }

  // ------------------------------------------------------------ Gegnerlager
  const lagerGeo = lagerModell();
  for (const l of G.welt.orte.lager) {
    const mesh = new THREE.Mesh(lagerGeo, MAT.vertex);
    mesh.position.set(l.x, l.hoehe, l.z);
    mesh.rotation.y = Math.atan2(-l.x, -l.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    kampf.lager.push({ daten: l, id: l.id, x: l.x, z: l.z, hoehe: l.hoehe, mesh, banditen: [], aktiv: false, besiegt: false });
  }

  function lagerBesetzen(l) {
    for (const e of l.banditen) entferneFeind(e);
    l.banditen = [];
    l.aktiv = false;
    l.besiegt = false;
    const fak = 1 + 0.4 * (l.daten.schwierigkeit - 1);
    for (let i = 0; i < l.daten.anzahl; i++) {
      const typ = l.daten.typen[i % l.daten.typen.length];
      const a = (i / l.daten.anzahl) * Math.PI * 2;
      const x = l.x + Math.cos(a) * 4, z = l.z + Math.sin(a) * 4 + 1;
      const e = new Einheit({ team: 'feind', typ, werte: werteFuer(typ, 'feind'), x, z, lager: l, lebenFaktor: fak, schadenFaktor: fak, blick: Math.random() * 6 });
      l.banditen.push(e);
      kampf.feinde.push(e);
    }
  }

  function lagerBesiegt(l) {
    l.besiegt = true;
    l.aktiv = false;
    G.state.lager[l.id] = Date.now();
    const s = l.daten.schwierigkeit;
    const b = CONFIG.lager.beute;
    const beute = { gold: b.gold * s, holz: b.holz * s, stein: b.stein * s, nahrung: b.nahrung * s };
    const erhalten = G.rohstoffHinzu(beute, l.x, l.hoehe + 3, l.z, true);
    G.ui.toast(`Gegnerlager besiegt! ${Object.keys(erhalten).map((r) => `${ROHSTOFF_SYMBOL[r]} ${zahl(erhalten[r])}`).join('  ')}`, 5);
    G.sound.spiele('erfolg');
    G.state.statistik.lager = (G.state.statistik.lager || 0) + 1;
    G.aufgaben.pruefe();
    G.speichern();
  }

  // ------------------------------------------------------------ Einheiten verwalten
  function entferneFeind(e) {
    e.entfernen();
    const i = kampf.feinde.indexOf(e);
    if (i >= 0) kampf.feinde.splice(i, 1);
  }

  function aktiviere(e) {
    if (e.burg && !e.burg.kampfAktiv && !e.burg.erobert) starteAngriff(e.burg);
    if (e.lagerRef) e.lagerRef.aktiv = true;
  }

  function einheitTot(e) {
    if (Math.hypot(e.pos.x - G.spieler.pos.x, e.pos.z - G.spieler.pos.z) < 45) G.sound.spiele(e.istFeind ? 'feindTot' : 'truppeTot');
    if (!e.istFeind) {
      G.state.armee[e.typ] = Math.max(0, (G.state.armee[e.typ] || 0) - 1);
      G.state.statistik.gefallen = (G.state.statistik.gefallen || 0) + 1;
      return;
    }
    G.state.statistik.gegner = (G.state.statistik.gegner || 0) + 1;
    if (dist2(e.pos, G.spieler.pos) < CONFIG.held.epReichweite) {
      const ep = Math.max(1, Math.round(e.maxLeben * CONFIG.held.epProGegnerLeben));
      G.ui.schwebeText(e.pos.x, e.pos.y + 2.9 * e.groesse, e.pos.z, `+${ep} EP`, '#c9b0ff');
      G.held.ep(ep);
    }
    if (e.ueberfall) G.ueberfall.gefallen(e);
    if (e.burg) {
      const b = e.burg;
      if (e === b.boss) sieg(b);
    }
    if (e.lagerRef) {
      const l = e.lagerRef;
      if (!l.besiegt && l.banditen.every((x) => x.tot)) lagerBesiegt(l);
    }
  }

  // Für Überfälle: Gegner, die zu keiner Burg und keinem Lager gehören
  kampf.neuerFeind = (typ, x, z, opt) => {
    const e = new Einheit({ team: 'feind', typ, werte: werteFuer(typ, 'feind'), x, z, ...opt });
    kampf.feinde.push(e);
    return e;
  };
  kampf.entferneFeind = entferneFeind;

  function spawneTruppe(typ, x, z) {
    const lf = G.dorf.lebenBonus();
    const e = new Einheit({ team: 'spieler', typ, werte: werteFuer(typ, 'spieler'), x, z, lebenFaktor: lf, schadenFaktor: 1 });
    kampf.truppen.push(e);
    return e;
  }

  function alleTruppenEntfernen() {
    for (const t of kampf.truppen) t.entfernen();
    kampf.truppen = [];
  }

  function spawneArmee() {
    alleTruppenEntfernen();
    const sp = G.spieler.pos;
    let i = 0;
    for (const typ of Object.keys(CONFIG.truppen)) {
      for (let n = 0; n < (G.state.armee[typ] || 0); n++) {
        const a = i * 2.4;
        const p = diesseitsDerMauer({ x: sp.x + Math.sin(a) * (2 + i * 0.3), z: sp.z + Math.cos(a) * (2 + i * 0.3) });
        spawneTruppe(typ, p.x, p.z);
        i++;
      }
    }
  }

  // ------------------------------------------------------------ Navigation
  const durchsDorf = erstelleDorfwege(G);
  const umHindernis = erstelleAusweichen(G);

  // Nächster Punkt auf dem Weg, null = kein Durchkommen (das Tor steht noch)
  function wegpunkt(e, nach) {
    const von = e.pos;
    for (const b of kampf.burgen) {
      if (Math.abs(von.x - b.x) > b.hs + 30 || Math.abs(von.z - b.z) > b.hs + 30) continue;
      const iv = b.innen(von), ina = b.innen(nach);
      if (iv && ina) return nach;
      if (!iv && !ina) {
        const p = umBurg(b, von, nach, e.radius);
        if (p !== nach) return p;
        continue;
      }
      if (b.tor.lebendig()) return null;
      const hs = b.hs;
      const l = b.lokal(von);
      // Im Durchgang oder gerade davor: hinein. Sonst erst aussen herum bis vor das Tor.
      const vorTor = l.lz > hs - 1 && l.lz < hs + 5 && Math.abs(l.lx) < (l.lz > hs + 0.6 ? 1.6 : 2.5);
      if (!iv) return vorTor ? b.welt(0, hs - 3.5) : umBurg(b, von, b.welt(0, hs + 3.5), e.radius);
      return l.lz > hs - 4.5 && Math.abs(l.lx) < 1.6 ? b.welt(0, hs + 3.5) : b.welt(0, hs - 3.5);
    }
    if (e.istFeind) return umHindernis(e, nach);
    // Die Wegsuche im Dorf ist teuer: jede Truppe sucht nur ein paar Mal pro Sekunde neu, jede zu ihrer eigenen Zeit
    if (!(G.zeitGesamt < e.wegBis) || (e.weg && dist2(von, e.weg) < 0.6)) {
      e.weg = durchsDorf(von, nach, e.radius);
      e.wegBis = G.zeitGesamt + 0.15 + Math.random() * 0.15;
    }
    return e.weg || umHindernis(e, nach);
  }

  function erreichbar(a, b) {
    for (const bg of kampf.burgen) {
      if (!bg.tor.lebendig()) continue;
      if (Math.abs(a.x - bg.x) > bg.hs + 40 && Math.abs(b.x - bg.x) > bg.hs + 40) continue;
      if (bg.innen(a) !== bg.innen(b)) return false;
    }
    return true;
  }

  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const abstand = (e, z) => dist2(e.pos, z.pos) - (z.radius || 0.45) - e.radius;

  // ------------------------------------------------------------ Zielwahl
  // Heilerinnen suchen die am stärksten verletzte Truppe in der Nähe, auch der Held zählt
  function zielFuerHeilerin(e) {
    let best = null, bf = 0.995;
    const pruefe = (k, anteil) => {
      if (anteil >= bf || dist2(e.pos, k.pos) > 22 || !erreichbar(e.pos, k.pos)) return;
      bf = anteil;
      best = k;
    };
    for (const t of kampf.truppen) if (t !== e && !t.tot) pruefe(t, t.leben / t.maxLeben);
    const sp = G.spieler;
    if (!sp.tot) pruefe(sp.ziel, sp.leben / sp.maxLeben);
    return best;
  }

  function zielFuerTruppe(e) {
    if (e.heilt) return zielFuerHeilerin(e);
    if (kampf.befehl === 'rueckzug') return null;
    const sp = G.spieler.pos;
    const angriff = kampf.befehl === 'angriff';
    const radius = angriff ? CONFIG.kampf.angriffSuchradius : CONFIG.kampf.folgenSuchradius;
    const mitte = angriff ? sp : e.pos;
    let best = null, bs = Infinity;
    if (!e.nurBauwerke) {
      for (const f of kampf.feinde) {
        if (f.tot) continue;
        if (f.burg && !f.burg.kampfAktiv) continue;
        if (f.kategorie === 'turm' && !e.fernkampf) continue;
        // Schützen treffen weiter, als Truppen beim Folgen suchen: wer beschossen wird, wehrt sich
        const wehren = !angriff && !f.burg && f.ziel && !f.ziel.istTor;
        const weite = wehren ? CONFIG.kampf.gegenwehrRadius : radius;
        // In der belagerten Burg kämpfen sie weiter, auch wenn der Spieler draussen steht
        if (dist2(mitte, f.pos) > weite && !(angriff && f.burg)) continue;
        if (!angriff && dist2(sp, f.pos) > Math.max(18, weite)) continue;
        const d = dist2(e.pos, f.pos);
        if (!erreichbar(e.pos, f.pos) && !(e.fernkampf && d < e.reichweite + 3)) continue;
        let s = d;
        if (f.kategorie === 'turm') s += 6;
        if (e.typ === 'schwert' && f.kategorie === 'bogen') s -= 4;
        if (s < bs) { bs = s; best = f; }
      }
    }
    for (const b of kampf.burgen) {
      if (!b.kampfAktiv || !b.tor.lebendig()) continue;
      const d = dist2(e.pos, b.tor.pos);
      if (d > radius + 25) continue;
      const s = d + (e.nurBauwerke ? -1000 : 0) + (e.fernkampf ? 20 : 3);
      if (s < bs) { bs = s; best = b.tor; }
    }
    return best;
  }

  function zielFuerFeind(e) {
    if (e.ueberfall) return G.ueberfall.zielFuer(e);
    let aktiv = false, mitte = null, leine = 0;
    if (e.burg) {
      aktiv = e.burg.kampfAktiv;
      mitte = e.burg;
      leine = e.burg.hs + 24;
    } else if (e.lagerRef) {
      aktiv = e.lagerRef.aktiv;
      mitte = e.lagerRef;
      leine = CONFIG.lager.leine;
    }
    if (!aktiv) return null;
    if (!e.stationaer && dist2(e.pos, mitte) > leine) return null;
    let best = null, bs = Infinity;
    const pruefe = (k) => {
      if (!k.lebendig()) return;
      if (dist2(k.pos, mitte) > leine + (e.fernkampf ? 8 : 0)) return;
      const d = dist2(e.pos, k.pos);
      if (e.stationaer && d > e.reichweite) return;
      if (!e.fernkampf && !erreichbar(e.pos, k.pos)) return;
      if (e.fernkampf && !erreichbar(e.pos, k.pos) && d > e.reichweite + 2) return;
      // Truppen schützen den Spieler: Gegner nehmen lieber Truppen in der Nähe ins Visier
      const s = d - (k.lockt ? 5 : 0) + (k.istSpieler ? 4 : 0);
      if (s < bs) { bs = s; best = k; }
    };
    if (!G.spieler.tot) pruefe(G.spieler.ziel);
    for (const t of kampf.truppen) if (!t.tot) pruefe(t);
    return best;
  }

  // ------------------------------------------------------------ Pfeile
  const pfeilGeo = pfeilModell();
  const pfeile = [];
  const pfeilPool = [];
  function schiesse(e, ziel, schaden) {
    let m = pfeilPool.pop();
    if (!m) {
      m = new THREE.Mesh(pfeilGeo, MAT.vertex);
      scene.add(m);
    }
    m.visible = true;
    const start = new THREE.Vector3(e.pos.x, e.pos.y + 1.5 * (e.typ === 'boss' ? 1.45 : 1), e.pos.z);
    const d = start.distanceTo(ziel.pos);
    pfeile.push({ m, start, ziel, schaden, kat: e.angriffsKat, t: 0, dauer: Math.max(0.15, d / CONFIG.kampf.pfeilTempo), quelle: e, ende: ziel.pos.clone() });
    if (dist2(e.pos, G.spieler.pos) < 40) G.sound.spiele('bogen');
  }
  // Schuss ohne eigene Einheit, zum Beispiel von einem Wachturm
  kampf.schiesse = schiesse;
  const _vorher = new THREE.Vector3();
  function aktualisierePfeile(dt) {
    for (let i = pfeile.length - 1; i >= 0; i--) {
      const p = pfeile[i];
      p.t += dt / p.dauer;
      if (p.ziel.lebendig()) p.ende.set(p.ziel.pos.x, p.ziel.pos.y + (p.ziel.istTor ? 0 : 1.1), p.ziel.pos.z);
      const t = Math.min(1, p.t);
      _vorher.copy(p.m.position);
      p.m.position.lerpVectors(p.start, p.ende, t);
      p.m.position.y += Math.sin(t * Math.PI) * p.start.distanceTo(p.ende) * 0.12;
      p.m.lookAt(_vorher.lerp(p.m.position, 2));
      if (p.t >= 1) {
        if (p.ziel.lebendig()) {
          const zk = p.ziel.kategorie;
          p.ziel.treffen(p.schaden * bonus(p.kat, zk), p.quelle);
        }
        p.m.visible = false;
        pfeilPool.push(p.m);
        pfeile.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ Angriff einer Einheit
  function heile(e, ziel) {
    const sp = G.spieler;
    let n;
    if (ziel.istSpieler) {
      n = Math.min(e.heilt, sp.maxLeben - sp.leben);
      sp.leben += n;
    } else {
      n = Math.min(e.heilt, ziel.maxLeben - ziel.leben);
      ziel.leben += n;
    }
    if (n < 0.5 || dist2(e.pos, sp.pos) > 45) return;
    G.ui.schwebeText(ziel.pos.x, ziel.pos.y + 2.5, ziel.pos.z, `+${Math.round(n)}`, '#7dffa0');
    G.effekte.funken(ziel.pos.x, ziel.pos.y + 1.2, ziel.pos.z, { farben: FUNKEN_HEILUNG, anzahl: 5, tempo: 1.6, hoch: 3.2, groesse: 0.11, dauer: 0.6 });
  }

  // Schlachtruf des Helden: Truppen in der Nähe werden geheilt und kämpfen kurz stärker
  let rufBis = -1, rufBereit = 0;
  const rufAktiv = () => G.zeitGesamt < rufBis;
  kampf.rufPause = () => Math.max(0, rufBereit - G.zeitGesamt);
  kampf.schlachtruf = () => {
    const c = CONFIG.spieler.ruf, sp = G.spieler;
    if (sp.tot) return false;
    if (G.held.stufe < c.abStufe) { G.ui.toast(`📣 Den Schlachtruf lernst du mit Heldenstufe ${c.abStufe}`, 2.5); G.sound.spiele('fehler'); return false; }
    if (kampf.rufPause() > 0) { G.ui.toast(`📣 Schlachtruf wieder bereit in ${Math.ceil(kampf.rufPause())} s`, 1.5); return false; }
    rufBis = G.zeitGesamt + c.dauer;
    rufBereit = G.zeitGesamt + c.pause;
    let n = 0;
    for (const t of kampf.truppen) {
      if (t.tot || dist2(t.pos, sp.pos) > c.radius) continue;
      t.leben = Math.min(t.maxLeben, t.leben + t.maxLeben * c.heilung);
      t.suchTimer = 0;
      n++;
      G.effekte.funken(t.pos.x, t.pos.y + 1.6, t.pos.z, { farben: FUNKEN_RUF, anzahl: 6, tempo: 2.5, hoch: 4, groesse: 0.12, dauer: 0.7 });
    }
    G.effekte.funken(sp.pos.x, sp.pos.y + 2, sp.pos.z, { farben: FUNKEN_RUF, anzahl: 26, tempo: 7, hoch: 5, groesse: 0.16, dauer: 0.9, streuung: 1 });
    G.ui.toast(n ? `📣 Schlachtruf! ${n} ${n === 1 ? 'Truppe kämpft' : 'Truppen kämpfen'} ${c.dauer} Sekunden lang stärker.` : '📣 Schlachtruf! Aber keine Truppe ist in der Nähe.', 3);
    G.sound.spiele('horn');
    return true;
  };

  function greifeAn(e, ziel) {
    e.cd = e.pause * (0.9 + Math.random() * 0.2);
    e.schwung = 0.0001;
    if (e.heilt) { heile(e, ziel); return; }
    let basis = e.schaden;
    if (!e.istFeind) basis *= G.dorf.schadenBonus() * (rufAktiv() ? CONFIG.spieler.ruf.schaden : 1);
    if (e.fernkampf) {
      schiesse(e, ziel, basis);
      return;
    }
    if (e.flaeche) {
      const opfer = [G.spieler.ziel, ...kampf.truppen]
        .filter((o) => o.lebendig() && dist2(o.pos, ziel.pos) <= e.flaeche)
        .sort((a, b) => (a === ziel ? -1 : b === ziel ? 1 : dist2(a.pos, ziel.pos) - dist2(b.pos, ziel.pos)))
        .slice(0, CONFIG.kampf.bossMaxZiele);
      for (const o of opfer) o.treffen(basis * bonus(e.angriffsKat, o.kategorie), e);
      G.sound.spiele('schlag');
      return;
    }
    ziel.treffen(basis * bonus(e.angriffsKat, ziel.kategorie), e);
    if (ziel.istSpieler || dist2(e.pos, G.spieler.pos) < 25) G.sound.spiele(e.typ === 'ramme' ? 'tor' : 'treffer');
  }

  // Wuchtschlag des Burgherrn: erst Warnkreis, dann Schaden für alle, die noch darin stehen
  function beginneWucht(e) {
    const c = e.wuchtCfg;
    e.wucht = { t: 0, x: e.pos.x, z: e.pos.z };
    e.wuchtCd = c.alle;
    G.effekte.warnkreis(e.pos.x, e.pos.z, c.radius, c.warnung);
    G.ui.schwebeText(e.pos.x, e.pos.y + 4.4, e.pos.z, '⚠️ Ausweichen!', '#ff8a5a');
    G.sound.spiele('warnung');
  }
  function endeWucht(e) {
    const c = e.wuchtCfg, w = e.wucht;
    e.wucht = null;
    e.schwung = 0.0001;
    e.cd = e.pause;
    for (const o of [G.spieler.ziel, ...kampf.truppen]) {
      if (!o.lebendig() || dist2(o.pos, w) > c.radius) continue;
      o.treffen(e.schaden * (o.istSpieler ? c.schadenSpieler : c.schadenTruppen) * bonus(e.angriffsKat, o.kategorie), e);
    }
    G.effekte.funken(w.x, e.pos.y + 0.3, w.z, { farben: [0xa89070, 0x6e7378, 0xc9b48c], anzahl: 34, tempo: 10, hoch: 5, groesse: 0.26, streuung: 2 });
    G.effekte.staub(w.x, w.z, 10, 0.8);
    if (dist2(w, G.spieler.pos) < 30) G.effekte.wackeln(0.8);
    G.sound.spiele('wucht');
  }

  // ------------------------------------------------------------ Bewegung
  function bewege(e, zx, zz, tempo, dt) {
    const dx = zx - e.pos.x, dz = zz - e.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.25) return false;
    const s = Math.min(d, tempo * dt);
    let rx = dx / d, rz = dz / d;
    if (e.umwegZeit > 0) {
      e.umwegZeit -= dt;
      const w = 1.35 * e.umwegSeite, c = Math.cos(w), si = Math.sin(w);
      [rx, rz] = [rx * c + rz * si, rz * c - rx * si];
    }
    e.pos.x += rx * s;
    e.pos.z += rz * s;
    e.blick = Math.atan2(rx, rz);
    return true;
  }

  // Vergleicht den gelaufenen mit dem gewollten Weg und startet bei Stillstand einen Umweg
  function pruefeKlemmen(e, vx, vz, soll, dt) {
    const ist = Math.hypot(e.pos.x - vx, e.pos.z - vz);
    if (ist < soll * 0.4) {
      e.klemmt += dt;
      if (e.klemmt > 0.3 && e.umwegZeit <= 0) {
        e.klemmt = 0;
        e.umwegStufe = Math.min(4, e.umwegStufe + 1);
        e.umwegSeite = -e.umwegSeite;
        e.umwegZeit = 0.5 * e.umwegStufe;
      }
    } else {
      e.klemmt = Math.max(0, e.klemmt - dt);
      if (e.umwegZeit <= 0) e.umwegStufe = Math.max(0, e.umwegStufe - dt * 0.6);
    }
  }

  function ruhePunkt(e, index) {
    if (e.ueberfall) return G.ueberfall.wegpunkt(e) || e.pos;
    if (e.istFeind) return e.heim;
    const sp = G.spieler;
    const reihe = Math.floor(index / 4), spalte = index % 4;
    const seit = (spalte - 1.5) * 1.8, zurueck = 2.8 + reihe * 1.9;
    const sb = Math.sin(sp.blick), cb = Math.cos(sp.blick);
    return diesseitsDerMauer({ x: sp.pos.x - sb * zurueck + cb * seit, z: sp.pos.z - cb * zurueck - sb * seit });
  }

  // Steht der Spieler mit dem Rücken zur Burg, läge ein Platz hinter ihm jenseits der Mauer: dann rückt er zum Spieler
  function diesseitsDerMauer(p) {
    const sp = G.spieler.pos;
    for (const b of kampf.burgen) {
      const weit = b.hs * 1.5; // reicht bis in die Ecken, Burgen stehen gedreht
      if (dist2(p, b) > weit && dist2(sp, b) > weit) continue;
      // Auf der Mauer selbst ist auch kein Platz, sie könnte ihn auf die falsche Seite schieben
      const l = b.lokal(p), rand = Math.max(Math.abs(l.lx), Math.abs(l.lz)) - b.hs;
      if (b.innen(sp) ? rand > -1.5 : rand < 1.5) return sp;
    }
    return p;
  }

  function aktualisiereEinheit(e, dt, index) {
    const g = e.figur.gruppe;
    if (e.tot) {
      e.totZeit += dt;
      g.rotation.z = lerp(g.rotation.z, Math.PI / 2, Math.min(1, dt * 8));
      if (e.totZeit > 1.2) g.position.y -= dt * 1.5;
      return e.totZeit > 2.4;
    }
    e.cd -= dt;
    e.suchTimer -= dt;
    if (e.suchTimer <= 0) {
      e.suchTimer = 0.25 + Math.random() * 0.2;
      e.ziel = e.istFeind ? zielFuerFeind(e) : zielFuerTruppe(e);
    }
    if (e.ziel && !e.ziel.lebendig()) e.ziel = null;

    const altX = e.pos.x, altZ = e.pos.z;
    let bewegt = false;
    let tempo = e.tempo;
    if (!e.istFeind && rufAktiv()) tempo *= CONFIG.spieler.ruf.tempo;
    if (e.burg && e === e.burg.boss) {
      const b = e.burg, w = CONFIG.gegner.boss, anteil = e.leben / e.maxLeben;
      if (!b.verstaerkt && b.stufe >= w.verstaerkung.abStufe && anteil <= w.verstaerkung.beiLeben) rufeVerstaerkung(b);
      if (!b.rast && b.stufe >= w.raserei.abStufe && anteil <= w.raserei.beiLeben) {
        b.rast = true;
        e.pause *= w.raserei.pause;
        e.tempo *= w.raserei.tempo;
        G.ui.toast('🔥 Der Burgherr gerät in Raserei!', 3);
        G.sound.spiele('warnung');
      }
    }
    if (e.wuchtCfg) {
      e.wuchtCd -= dt;
      if (!e.wucht && e.wuchtCd <= 0 && e.ziel && abstand(e, e.ziel) < e.wuchtCfg.radius - 2) beginneWucht(e);
    }
    if (e.wucht) {
      e.wucht.t += dt;
      if (e.wucht.t >= e.wuchtCfg.warnung) endeWucht(e);
    } else if (e.ziel) {
      e.ohneZiel = 0;
      const d = abstand(e, e.ziel);
      if (d <= e.reichweite) {
        e.blick = Math.atan2(e.ziel.pos.x - e.pos.x, e.ziel.pos.z - e.pos.z);
        if (e.cd <= 0) greifeAn(e, e.ziel);
      } else if (!e.stationaer) {
        const wp = wegpunkt(e, e.ziel.pos);
        if (wp) bewegt = bewege(e, wp.x, wp.z, tempo, dt);
      }
    } else if (!e.stationaer) {
      e.ohneZiel += dt;
      const rp = ruhePunkt(e, index);
      const d = dist2(e.pos, rp);
      if (!e.istFeind) {
        if (d > 5 || kampf.befehl === 'rueckzug') tempo *= 2.1;
        if (e.ohneZiel > 3 && !kampf.imKampf() && e.leben < e.maxLeben) {
          e.leben = Math.min(e.maxLeben, e.leben + e.maxLeben * CONFIG.kampf.ruheRegeneration * dt);
        }
        if (d > CONFIG.kampf.teleportAbstand && !kampf.aktiveBurg) {
          e.pos.set(rp.x, G.welt.hoehe(rp.x, rp.z), rp.z);
        }
      } else if (e.ohneZiel > 2 && e.leben < e.maxLeben) {
        e.leben = Math.min(e.maxLeben, e.leben + e.maxLeben * 0.1 * dt);
      }
      if (d > (e.ueberfall ? 0.3 : 0.6)) {
        const wp = wegpunkt(e, rp);
        if (wp) bewegt = bewege(e, wp.x, wp.z, tempo, dt);
      }
      if (!bewegt && !e.istFeind && kampf.befehl !== 'rueckzug') e.blick += winkelDiff(e.blick, G.spieler.blick) * Math.min(1, dt * 2);
    }

    if (!e.stationaer) {
      kampf.kollision(e.pos, e.radius);
      G.dorf.kollision(e.pos, e.radius, !e.istFeind);
      if (bewegt) pruefeKlemmen(e, altX, altZ, tempo * dt, dt);
      if (e.stoss.t > 0) {
        e.stoss.t -= dt;
        e.pos.x += e.stoss.x * dt;
        e.pos.z += e.stoss.z * dt;
        kampf.kollision(e.pos, e.radius);
        G.dorf.kollision(e.pos, e.radius, !e.istFeind);
      }
      e.pos.y = Math.max(G.welt.hoehe(e.pos.x, e.pos.z), -0.6);
    }

    // Animation
    g.position.copy(e.pos);
    if (!e.istFeind) g.position.y += G.dorf.kletterHoehe(e.pos);
    g.rotation.y += winkelDiff(g.rotation.y, e.blick) * Math.min(1, dt * 10);
    if (e.zucken > 0) {
      e.zucken = Math.max(0, e.zucken - dt * 7);
      const z = Math.sin(e.zucken * Math.PI) * 0.16;
      g.scale.set(e.groesse * (1 + z), e.groesse * (1 - z), e.groesse * (1 + z));
    }
    const f = e.figur;
    if (f.beinL) {
      if (bewegt) e.schritt += dt * tempo * 1.5;
      const bein = bewegt ? Math.sin(e.schritt) * 0.7 : 0;
      f.beinL.rotation.x = lerp(f.beinL.rotation.x, bein, Math.min(1, dt * 12));
      f.beinR.rotation.x = lerp(f.beinR.rotation.x, -bein, Math.min(1, dt * 12));
      if (e.wucht) {
        f.arm.rotation.x = lerp(f.arm.rotation.x, -2.9, Math.min(1, dt * 6));
      } else if (e.schwung > 0) {
        e.schwung += dt / 0.35;
        const t = Math.min(1, e.schwung);
        f.arm.rotation.x = e.fernkampf ? -1.4 * Math.sin(t * Math.PI) - 0.2 : -2.2 * Math.sin(t * Math.PI) + 0.2;
        if (e.schwung >= 1) e.schwung = 0;
      } else {
        f.arm.rotation.x = lerp(f.arm.rotation.x, bewegt ? -bein * 0.5 : -0.2, Math.min(1, dt * 8));
      }
    } else if (e.typ === 'ramme') {
      if (e.schwung > 0) {
        e.schwung += dt / 0.6;
        f.koerper.position.z = Math.sin(Math.min(1, e.schwung) * Math.PI) * 0.6;
        if (e.schwung >= 1) { e.schwung = 0; f.koerper.position.z = 0; }
      }
      f.koerper.position.y = bewegt ? Math.abs(Math.sin(e.schritt += dt * 6)) * 0.05 : 0;
    }
    if (f.nachziehen) f.nachziehen();
    return false;
  }

  // Trennung, damit sich Einheiten nicht stapeln
  function trenne(liste) {
    for (let i = 0; i < liste.length; i++) {
      const a = liste[i];
      if (a.tot || a.stationaer) continue;
      for (let j = i + 1; j < liste.length; j++) {
        const b = liste[j];
        if (b.tot || b.stationaer) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = a.radius + b.radius + 0.15;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const p = (min - d) * 0.5;
          a.pos.x -= (dx / d) * p; a.pos.z -= (dz / d) * p;
          b.pos.x += (dx / d) * p; b.pos.z += (dz / d) * p;
        }
      }
    }
  }

  // ------------------------------------------------------------ Befehle
  function setzeBefehl(b) {
    kampf.befehl = b;
    for (const t of kampf.truppen) t.suchTimer = 0;
    G.ui.zeigeBefehl(b);
  }
  kampf.setzeBefehl = (b) => {
    setzeBefehl(b);
    G.sound.spiele('klick');
    const text = { angriff: 'Truppen: Angreifen!', folgen: 'Truppen: Folgen', rueckzug: 'Truppen: Rückzug!' }[b];
    G.ui.toast(text, 1.5);
  };

  // ------------------------------------------------------------ Spieler
  kampf.spielerTrifft = (pos, blick, reichweite, winkel, schaden, rueckstoss = 0) => {
    let getroffen = false;
    for (const e of kampf.feinde) {
      if (e.tot || e.kategorie === 'turm') continue;
      const d = dist2(pos, e.pos);
      if (d > reichweite + e.radius) continue;
      const w = Math.atan2(e.pos.x - pos.x, e.pos.z - pos.z);
      if (Math.abs(winkelDiff(blick, w)) > winkel / 2 && d > 1.2) continue;
      if (!erreichbar(pos, e.pos)) continue;
      e.treffen(schaden * bonus('spieler', e.kategorie), null);
      if (rueckstoss) e.stosse(w, rueckstoss);
      getroffen = true;
    }
    for (const b of kampf.burgen) {
      if (!b.tor.lebendig() || (b.erobert && !b.fordert)) continue;
      if (dist2(pos, b.tor.pos) > reichweite + b.tor.radius) continue;
      b.tor.treffen(schaden * bonus('spieler', 'tor'));
      getroffen = true;
    }
    if (getroffen) G.sound.spiele('treffer');
    return getroffen;
  };

  kampf.naechstesZiel = (pos, r) => {
    let best = null, bd = r;
    for (const e of kampf.feinde) {
      if (e.tot || e.kategorie === 'turm') continue;
      const d = dist2(pos, e.pos);
      if (d < bd) { bd = d; best = e; }
    }
    for (const b of kampf.burgen) {
      if (!b.tor.lebendig() || (b.erobert && !b.fordert)) continue;
      const d = dist2(pos, b.tor.pos) - 2;
      if (d < bd) { bd = d; best = b.tor; }
    }
    return best;
  };

  let wiederbelebenIn = 0;
  kampf.spielerBesiegt = () => {
    const b = kampf.aktiveBurg;
    if (b) {
      const gefordert = b.fordert > 0;
      const verloren = kampf.truppen.filter((t) => !t.tot).length;
      for (const t of kampf.truppen) if (!t.tot) { t.tot = true; t.totZeit = 0; }
      for (const typ of Object.keys(G.state.armee)) G.state.armee[typ] = 0;
      G.state.statistik.gefallen = (G.state.statistik.gefallen || 0) + verloren;
      abbrechen(b, false);
      G.ui.grosseMeldung('Niederlage …', `Deine Truppen sind gefallen (${verloren}). ${gefordert ? 'Die Burg bleibt trotzdem deine.' : 'Dein Dorf ist unbeschädigt.'}`);
    } else {
      G.ui.grosseMeldung('Du wurdest besiegt', 'Du erwachst im Dorf. Deine Truppen kehren zurück.');
    }
    for (const l of kampf.lager) if (l.aktiv && !l.besiegt) l.aktiv = false;
    wiederbelebenIn = 2.8;
    G.speichern();
  };

  kampf.imKampf = () => !!kampf.aktiveBurg || kampf.lager.some((l) => l.aktiv && !l.besiegt) || G.ueberfall.spielerDabei();

  // Holt alle Truppen direkt zum Spieler (nach einer Reise)
  kampf.truppenHolen = () => {
    kampf.truppen.forEach((t, i) => {
      if (t.tot) return;
      const p = ruhePunkt(t, i);
      t.pos.set(p.x, G.welt.hoehe(p.x, p.z), p.z);
      t.figur.gruppe.position.copy(t.pos);
      t.ziel = null;
    });
  };

  // ------------------------------------------------------------ Ausbildung (js/ausbildung.js)
  const aktualisiereAusbildung = erstelleAusbildung(G, kampf, spawneTruppe);

  // ------------------------------------------------------------ Burg-Panel und Interaktion
  // ruhm: Ruhmstufe einer Herausforderung, 0 = die Burg, wie sie am Anfang ist
  kampf.verteidigung = (b, ruhm = 0) => {
    const c = b.cfg, h = CONFIG.herausforderung;
    const w = CONFIG.gegner;
    const fak = c.faktor * (1 + h.staerke * ruhm);
    let summe = c.torLeben * (1 + h.tor * ruhm);
    for (const typ of ['schwert', 'bogen', 'schild']) summe += (c.wachen[typ] || 0) * w[typ].leben * fak;
    summe += c.turm * w.turm.leben * fak + w.boss.leben * fak * c.boss;
    return Math.round(summe / 10);
  };

  kampf.interaktion = (pos) => {
    for (const b of kampf.burgen) {
      const d = dist2(pos, b);
      if (d < b.hs + 16 && !b.innen(pos)) {
        if (b.kampfAktiv) return null;
        if (b.erobert) return { dist: 3, text: `${b.name} (deine Burg)`, aktion: () => kampf.burgPanel(b, false) };
        return { dist: 2.9, text: `${b.name} angreifen`, aktion: () => kampf.burgPanel(b, true) };
      }
    }
    return null;
  };

  kampf.kollision = (pos, r) => {
    G.welt.festeKollision(pos, r);
    for (const b of kampf.burgen) {
      if (Math.abs(pos.x - b.x) > b.hs + 4 || Math.abs(pos.z - b.z) > b.hs + 4) continue;
      for (const bx of b.boxen) {
        if (bx.istTor && !b.tor.lebendig()) continue;
        schiebeAusBox(pos, r, bx.minX, bx.maxX, bx.minZ, bx.maxZ);
      }
    }
  };

  // Gold pro Minute einer eigenen Burg, mit ihren Ausbaustufen
  kampf.einkommenVon = (b, ausbau = b.ausbau) => Math.round(b.cfg.einkommen * (1 + CONFIG.burgAusbau.einkommen * ausbau));
  kampf.burgEinkommen = () => {
    let s = 0;
    for (const b of kampf.burgen) if (b.erobert) s += kampf.einkommenVon(b);
    return s;
  };
  kampf.ruhm = () => kampf.burgen.reduce((s, b) => s + b.ruhm, 0);
  kampf.ausbauKosten = (b) => {
    const k = {};
    for (const r of Object.keys(CONFIG.burgAusbau.kosten)) k[r] = CONFIG.burgAusbau.kosten[r] * b.stufe * (b.ausbau + 1);
    return k;
  };
  kampf.baueBurgAus = (b) => {
    if (!b.erobert || b.ausbau >= CONFIG.burgAusbau.max) return false;
    const kosten = kampf.ausbauKosten(b);
    if (!G.kannBezahlen(kosten)) { G.ui.toast('Zu wenig Rohstoffe'); G.sound.spiele('fehler'); return false; }
    G.bezahle(kosten);
    b.ausbau++;
    G.state.burgen[b.id] = { ...(G.state.burgen[b.id] || {}), entdeckt: true, erobert: true, ausbau: b.ausbau };
    G.ui.toast(`🏰 ${b.name} ausgebaut: jetzt ${kampf.einkommenVon(b)} Gold pro Minute`, 4);
    G.sound.spiele('fertig');
    G.aufgaben.pruefe();
    G.speichern();
    return true;
  };
  erstelleBurgfenster(G, kampf, starteAngriff);

  kampf.balken = () => {
    const liste = [];
    const sp = G.spieler.pos;
    for (const e of kampf.feinde) {
      if (e.tot || dist2(e.pos, sp) > 60) continue;
      if (e.leben >= e.maxLeben && !(e.burg && e.burg.kampfAktiv) && !e.ueberfall) continue;
      liste.push({ x: e.pos.x, y: e.pos.y + (e.typ === 'boss' ? 3.4 : 2.4), z: e.pos.z, f: e.leben / e.maxLeben, feind: true, boss: e.typ === 'boss' });
    }
    for (const t of kampf.truppen) {
      if (t.tot || t.leben >= t.maxLeben) continue;
      liste.push({ x: t.pos.x, y: t.pos.y + (t.typ === 'ramme' ? 3.2 : 2.3), z: t.pos.z, f: t.leben / t.maxLeben, feind: false });
    }
    for (const b of kampf.burgen) {
      if (!b.kampfAktiv || !b.tor.lebendig()) continue;
      liste.push({ x: b.tor.pos.x, y: b.hoehe + b.modell.mauerHoehe + 1, z: b.tor.pos.z, f: b.tor.leben / b.tor.maxLeben, feind: true, breit: true });
    }
    liste.push(...G.ueberfall.balken());
    return liste;
  };

  // ------------------------------------------------------------ Laden
  kampf.laden = (st) => {
    if (kampf.aktiveBurg) kampf.aktiveBurg = null;
    for (const e of [...kampf.feinde]) entferneFeind(e);
    for (const p of pfeile) { p.m.visible = false; pfeilPool.push(p.m); }
    pfeile.length = 0;
    for (const b of kampf.burgen) {
      const s = st.burgen[b.id] || {};
      b.erobert = !!s.erobert;
      b.entdeckt = !!s.entdeckt || b.erobert;
      b.fordert = 0;
      b.ruhm = b.erobert ? s.ruhm || 0 : 0;
      b.ausbau = b.erobert ? s.ausbau || 0 : 0;
      burgZuruecksetzen(b);
    }
    G.effekte.loescheKreise();
    const jetzt = Date.now();
    for (const l of kampf.lager) {
      const besiegtUm = st.lager[l.id];
      if (besiegtUm && jetzt - besiegtUm < CONFIG.lager.respawnMinuten * 60000) {
        for (const e of l.banditen) entferneFeind(e);
        l.banditen = [];
        l.besiegt = true;
        l.aktiv = false;
      } else {
        lagerBesetzen(l);
      }
    }
    kampf.befehl = 'folgen';
    G.ui.zeigeBefehl('folgen');
    spawneArmee();
    rufBis = -1;
    rufBereit = 0;
    wiederbelebenIn = 0;
    G.sound.kampfMusik(false);
  };

  kampf.speichern = (st) => {
    for (const b of kampf.burgen) {
      st.burgen[b.id] = { ...(st.burgen[b.id] || {}), entdeckt: b.entdeckt, erobert: b.erobert };
    }
  };

  // Truppen, die zwischen Kamera und Figur stehen, versperren sonst die Sicht. Der vordere Teil der Strecke zählt,
  // direkt neben der Figur bleibt jede Truppe sichtbar.
  function versperrtSicht(p) {
    const k = G.camera.position, f = G.spieler.pos;
    const dx = f.x - k.x, dz = f.z - k.z;
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.min(0.62, Math.max(0, ((p.x - k.x) * dx + (p.z - k.z) * dz) / l2));
    return Math.hypot(k.x + dx * t - p.x, k.z + dz * t - p.z) < 1.1 && k.y - p.y < 5;
  }

  // ------------------------------------------------------------ Update
  let langsamTimer = 0;
  let lavaTimer = 0;
  kampf.update = (dt) => {
    const sp = G.spieler;

    if (wiederbelebenIn > 0) {
      wiederbelebenIn -= dt;
      if (wiederbelebenIn <= 0) {
        sp.wiederbeleben();
        for (const t of kampf.truppen) if (!t.tot) t.pos.set(sp.pos.x + (Math.random() - 0.5) * 4, sp.pos.y, sp.pos.z - 2 - Math.random() * 3);
      }
    }

    aktualisiereAusbildung();

    // Truppen
    const plaetze = new Map();
    let platz = 0;
    for (const t of kampf.truppen) if (!t.tot) plaetze.set(t, platz++);
    for (let i = kampf.truppen.length - 1; i >= 0; i--) {
      const t = kampf.truppen[i];
      if (aktualisiereEinheit(t, dt, plaetze.get(t) ?? 0)) {
        t.entfernen();
        kampf.truppen.splice(i, 1);
        continue;
      }
      t.figur.gruppe.visible = !versperrtSicht(t.pos);
    }
    // Feinde in der Nähe
    const aktiveFeinde = [];
    for (let i = kampf.feinde.length - 1; i >= 0; i--) {
      const e = kampf.feinde[i];
      const nah = dist2(e.pos, sp.pos) < 140;
      e.figur.gruppe.visible = nah;
      if (!nah && !e.ueberfall) continue;
      if (aktualisiereEinheit(e, dt, 0)) {
        e.entfernen();
        kampf.feinde.splice(i, 1);
        continue;
      }
      if (!e.tot) aktiveFeinde.push(e);
    }
    trenne(kampf.truppen.filter((t) => !t.tot).concat(aktiveFeinde));
    aktualisierePfeile(dt);

    // Am Rand der Lava verbrennen sich auch Truppen und Gegner
    lavaTimer -= dt;
    if (lavaTimer <= 0) {
      lavaTimer = CONFIG.lava.pause;
      for (const l of G.welt.orte.lava) {
        if (dist2(l, sp.pos) > l.rand + 150) continue;
        for (const e of [...kampf.truppen, ...aktiveFeinde]) {
          if (e.tot || e.stationaer || e.lavafest) continue;
          if (dist2(l, e.pos) < l.rand + e.radius + CONFIG.lava.hitze) e.treffen(CONFIG.lava.schadenEinheit, null);
        }
      }
    }

    // Lager aktivieren
    for (const l of kampf.lager) {
      if (l.besiegt || l.aktiv || sp.tot) continue;
      if (dist2(sp.pos, l) < CONFIG.lager.aktivRadius) {
        l.aktiv = true;
        G.ui.toast('⚔️ Das Gegnerlager greift an!', 2);
        G.sound.spiele('horn');
      }
    }

    langsamTimer -= dt;
    if (langsamTimer <= 0) {
      langsamTimer = 0.5;
      // Burgen entdecken und Rückzug prüfen
      for (const b of kampf.burgen) {
        const d = dist2(sp.pos, b);
        b.gruppe.visible = d < G.scene.fog.far + b.hs * 1.5 + 20; // dahinter verschluckt sie der Nebel
        if (!b.entdeckt && d < CONFIG.burgen.entdeckRadius) {
          b.entdeckt = true;
          G.state.burgen[b.id] = { ...(G.state.burgen[b.id] || {}), entdeckt: true };
          G.ui.grosseMeldung(`Burg entdeckt: ${b.name}`, `Stufe ${b.stufe} · Geh näher heran und ${G.istMobil ? 'tippe auf ✋' : 'drücke E'}, um sie anzusehen.`);
          G.sound.spiele('entdeckt');
          G.pruefeTutorial();
          G.speichern();
        }
        if (b.kampfAktiv && !sp.tot && d > CONFIG.burgen.abbruchRadius) abbrechen(b, true);
      }
      // Lager zurücksetzen, wenn der Spieler weit weg ist
      const jetzt = Date.now();
      for (const l of kampf.lager) {
        const d = dist2(sp.pos, l);
        if (l.aktiv && !l.besiegt && d > CONFIG.lager.leine + 30) l.aktiv = false;
        if (l.besiegt && d > 70) {
          const um = G.state.lager[l.id] || 0;
          if (jetzt - um > CONFIG.lager.respawnMinuten * 60000) {
            delete G.state.lager[l.id];
            lagerBesetzen(l);
          }
        }
        l.mesh.visible = d < G.scene.fog.far + 20;
      }
      // Kampfanzeige
      const b = kampf.aktiveBurg;
      if (b) {
        const wachen = b.wachen.filter((w) => !w.tot).length + b.turmSchuetzen.filter((w) => !w.tot).length;
        const boss = b.boss && !b.boss.tot ? `${Math.ceil(b.boss.leben)} / ${b.boss.maxLeben}` : '—';
        G.ui.kampfInfo(`${b.fordert ? `🏆 Ruhmstufe ${b.fordert}` : '⚔️'} ${b.name} · Tor ${b.tor.lebendig() ? `${Math.ceil(b.tor.leben)} / ${b.tor.maxLeben}` : 'zerstört'} · Wachen ${wachen} · Burgherr ${boss}`);
      } else {
        G.ui.kampfInfo(G.ueberfall.info());
      }
    }
  };

  kampf.einheitenFuerKarte = () => kampf.truppen.filter((t) => !t.tot);
  kampf.spawneArmee = spawneArmee;
  kampf.starteAngriff = starteAngriff;
  return kampf;
}
