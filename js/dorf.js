// Dorf: Gebäude auf dem Raster, Baumenü, Vorschau, Upgrades, Produktion, Grundstück.
import * as THREE from 'three';
import { CONFIG, ROHSTOFFE, ROHSTOFF_NAME, ROHSTOFF_SYMBOL } from './config.js';
import { MAT, gebaeudeModell, geruestModell, torFluegelModell } from './modelle.js';
import { kostenText, zeitText, zahl, el, smoothstep, lerp } from './hilfe.js';
import { streckeTrifft } from './umweg.js';

const Z = CONFIG.dorf.zelle;
const NIVEAU = CONFIG.welt.dorfNiveau;

export function erstelleDorf(G) {
  const gruppe = new THREE.Group();
  G.scene.add(gruppe);
  const objekte = new Map(); // id -> { mesh, geruest }
  let grenzLinie = null;
  let rasterLinien = null;

  const dorf = {
    bauModus: null, // { typ, id (beim Verschieben), gx, gz, rot, gueltig, vorschau }
    version: 0, // zählt jede Änderung an den Gebäuden, damit Wege neu berechnet werden
  };
  const gebrochen = new Set(); // ids von Mauern, die ein Überfall gerade eingerissen hat

  // ------------------------------------------------------------ Werte
  const gb = () => G.state.gebaeude;
  const cfgVon = (typ) => CONFIG.gebaeude[typ];

  dorf.kosten = (typ, stufe) => {
    const c = cfgVon(typ);
    const f = Math.pow(c.kostenFaktor, stufe - 1);
    const k = {};
    for (const r of Object.keys(c.kosten)) k[r] = Math.round(c.kosten[r] * f);
    return k;
  };
  dorf.bauzeit = (typ, stufe) => {
    const c = cfgVon(typ);
    return c.bauzeit * Math.pow(c.bauzeitFaktor, stufe - 1);
  };
  dorf.rathaus = () => gb().find((b) => b.typ === 'rathaus');
  dorf.rathausStufe = () => Math.max(1, dorf.rathaus()?.stufe || 1);
  dorf.anzahl = (typ) => gb().filter((b) => b.typ === typ).length;
  dorf.maxAnzahl = (typ) => cfgVon(typ).max[dorf.rathausStufe() - 1];
  dorf.grundstueckZellen = () => CONFIG.dorf.grundstueck[G.state.grundstueck] || CONFIG.dorf.grundstueck[0];

  const fertige = (typ) => gb().filter((b) => b.typ === typ && b.stufe > 0);

  dorf.lagerKapazitaet = () => {
    let k = CONFIG.gebaeude.rathaus.lagerBasis[dorf.rathausStufe() - 1];
    for (const b of fertige('lager')) k += CONFIG.gebaeude.lager.lager[b.stufe - 1];
    return k;
  };
  dorf.einwohner = () => {
    let e = CONFIG.gebaeude.rathaus.einwohner[dorf.rathausStufe() - 1];
    for (const b of fertige('haus')) e += CONFIG.gebaeude.haus.einwohner[b.stufe - 1];
    return e;
  };
  dorf.schadenBonus = () => {
    let m = 0;
    for (const b of fertige('wachturm')) m = Math.max(m, CONFIG.gebaeude.wachturm.schadenBonus[b.stufe - 1]);
    return 1 + m;
  };
  dorf.lebenBonus = () => {
    const c = CONFIG.gebaeude.mauer;
    let s = 0;
    for (const b of fertige('mauer')) s += b.stufe;
    return 1 + Math.min(c.lebenBonusMax, s * c.lebenBonusProStufe);
  };
  dorf.sichtRadius = () => {
    let r = 40;
    for (const b of fertige('wachturm')) r = Math.max(r, CONFIG.gebaeude.wachturm.sicht[b.stufe - 1]);
    return r;
  };
  dorf.kaserneStufe = () => fertige('kaserne').reduce((m, b) => Math.max(m, b.stufe), 0);
  // Wie viel schneller ausgebildet wird, alle Kasernen zusammen (1 = Kaserne auf Stufe 1)
  dorf.kaserneTempo = () => fertige('kaserne').reduce((s, b) => s + CONFIG.gebaeude.kaserne.tempo[b.stufe - 1], 0);

  // Produktion pro Sekunde je Rohstoff
  dorf.produktion = () => {
    const p = { holz: 0, stein: 0, nahrung: 0, gold: 0 };
    for (const b of gb()) {
      const c = cfgVon(b.typ);
      if (!c.produktion || b.stufe <= 0) continue;
      for (const r of Object.keys(c.produktion)) p[r] += c.produktion[r][b.stufe - 1] / 60;
    }
    p.gold += G.kampf.burgEinkommen() / 60;
    return p;
  };

  // Produziert für die vergangene Echtzeit (deckt auch Pausen und Offline-Zeit ab, höchstens 8 Stunden)
  dorf.produziere = (zeigen) => {
    const jetzt = Date.now();
    let sek = (jetzt - (G.state.produziertBis || jetzt)) / 1000;
    G.state.produziertBis = jetzt;
    if (!(sek > 0)) return;
    sek = Math.min(sek, CONFIG.offlineMaxStunden * 3600);
    const p = dorf.produktion();
    const kap = dorf.lagerKapazitaet();
    const erhalten = {};
    for (const r of ROHSTOFFE) {
      const vorher = G.state.rohstoffe[r];
      const neu = Math.min(kap, vorher + p[r] * sek);
      if (neu > vorher) G.state.rohstoffe[r] = neu;
      erhalten[r] = Math.max(0, Math.floor(G.state.rohstoffe[r]) - Math.floor(vorher));
    }
    if (zeigen && sek > 60) {
      const teile = ROHSTOFFE.filter((r) => erhalten[r] > 0).map((r) => `${ROHSTOFF_SYMBOL[r]} +${zahl(erhalten[r])}`);
      if (teile.length) G.ui.toast(`Während du weg warst (${zeitText(sek)}): ${teile.join('  ')}`, 7);
    }
  };

  // ------------------------------------------------------------ Raster
  function masse(typ, rot) {
    const [w, d] = cfgVon(typ).groesse;
    return rot % 2 ? [d, w] : [w, d];
  }
  function mitte(typ, gx, gz, rot) {
    const [w, d] = masse(typ, rot);
    return { x: (gx + (w - 1) / 2) * Z, z: (gz + (d - 1) / 2) * Z };
  }
  dorf.mitte = (b) => mitte(b.typ, b.gx, b.gz, b.rot);

  function platzFrei(typ, gx, gz, rot, ohneId) {
    const [w, d] = masse(typ, rot);
    const half = (dorf.grundstueckZellen() - 1) / 2;
    if (gx < -half || gz < -half || gx + w - 1 > half || gz + d - 1 > half) return false;
    for (const b of gb()) {
      if (b.id === ohneId) continue;
      const [bw, bd] = masse(b.typ, b.rot);
      if (gx < b.gx + bw && gx + w > b.gx && gz < b.gz + bd && gz + d > b.gz) return false;
    }
    return true;
  }

  // Belegte Rasterfelder als "gx,gz" -> Gebäude (für die Wegfindung)
  dorf.belegung = () => {
    const karte = new Map();
    for (const b of gb()) {
      const [w, d] = masse(b.typ, b.rot);
      for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) karte.set(`${b.gx + i},${b.gz + j}`, b);
    }
    return karte;
  };
  dorf.zellen = (b) => {
    const [w, d] = masse(b.typ, b.rot);
    const l = [];
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) l.push({ gx: b.gx + i, gz: b.gz + j });
    return l;
  };
  // Abstand eines Punktes zur Aussenkante eines Gebäudes
  dorf.abstandZu = (b, p) => {
    const m = mitte(b.typ, b.gx, b.gz, b.rot);
    const [w, d] = masse(b.typ, b.rot);
    return Math.hypot(Math.max(Math.abs(p.x - m.x) - (w * Z) / 2, 0), Math.max(Math.abs(p.z - m.z) - (d * Z) / 2, 0));
  };

  // Mauern gehen bei einem Überfall nur vorübergehend kaputt und stehen danach wieder
  dorf.istGebrochen = (b) => gebrochen.has(b.id);
  dorf.brecheMauer = (b) => {
    gebrochen.add(b.id);
    const o = objekte.get(b.id);
    if (o) o.mesh.scale.y = 0.12;
    dorf.version++;
  };
  dorf.repariereMauern = () => {
    const n = gebrochen.size;
    for (const id of gebrochen) {
      const o = objekte.get(id);
      if (o) o.mesh.scale.y = 1;
    }
    gebrochen.clear();
    if (n) dorf.version++;
    return n;
  };

  // ------------------------------------------------------------ Meshes
  function baueObjekt(b) {
    entferneObjekt(b.id);
    dorf.version++;
    const m = mitte(b.typ, b.gx, b.gz, b.rot);
    const o = {};
    const stufe = Math.max(1, b.stufe);
    o.mesh = new THREE.Mesh(gebaeudeModell(b.typ, stufe), MAT.vertex);
    o.mesh.position.set(m.x, NIVEAU, m.z);
    o.mesh.rotation.y = (b.rot * Math.PI) / 2;
    o.mesh.castShadow = true;
    o.mesh.receiveShadow = true;
    if (b.stufe === 0) o.mesh.scale.set(1, 0.15, 1);
    else if (gebrochen.has(b.id)) o.mesh.scale.y = 0.12;
    if (b.typ === 'tor') {
      // Zwei Flügel, die in den Angeln an den Pfosten hängen
      const { geo, angel } = torFluegelModell(stufe);
      o.fluegel = [-1, 1].map((seite) => {
        const f = new THREE.Mesh(geo, MAT.vertex);
        f.position.x = seite * angel;
        f.castShadow = true;
        o.mesh.add(f);
        return f;
      });
      o.offen = 1;
      stelleTor(o);
    }
    gruppe.add(o.mesh);
    if (b.bauEnde) {
      const [w, d] = masse(b.typ, b.rot);
      o.geruest = new THREE.Mesh(geruestModell(w, d), MAT.vertex);
      o.geruest.position.set(m.x, NIVEAU, m.z);
      o.geruest.castShadow = true;
      gruppe.add(o.geruest);
    }
    objekte.set(b.id, o);
  }
  // offen: 0 = zu, 1 = weit offen
  function stelleTor(o) {
    const w = o.offen * 1.75;
    o.fluegel[0].rotation.y = -w;
    o.fluegel[1].rotation.y = Math.PI + w;
  }
  // Tore stehen am Tag offen. Nachts und bei Überfällen gehen sie nur auf, wenn jemand von uns davorsteht.
  function bewegeTore(dt) {
    const zu = G.modus === 'spiel' && (G.ueberfall.phase !== 'ruhe' || G.welt.tageslicht < 0.3);
    for (const b of gb()) {
      if (b.typ !== 'tor') continue;
      const o = objekte.get(b.id);
      if (!o) continue;
      const m = o.mesh.position;
      const nah = (p) => Math.hypot(p.x - m.x, p.z - m.z) < 2.8;
      const ziel = !zu || nah(G.spieler.pos) || G.kampf.truppen.some((t) => !t.tot && nah(t.pos)) ? 1 : 0;
      if (Math.abs(ziel - o.offen) < 0.002) continue;
      o.offen = lerp(o.offen, ziel, Math.min(1, dt * 6));
      stelleTor(o);
    }
  }
  function entferneObjekt(id) {
    const o = objekte.get(id);
    if (!o) return;
    gruppe.remove(o.mesh);
    if (o.geruest) gruppe.remove(o.geruest);
    dorf.version++;
    objekte.delete(id);
  }

  function zeichneGrenze() {
    if (grenzLinie) gruppe.remove(grenzLinie);
    const half = ((dorf.grundstueckZellen() - 1) / 2 + 0.5) * Z;
    const y = NIVEAU + 0.08;
    const pts = [
      new THREE.Vector3(-half, y, -half), new THREE.Vector3(half, y, -half),
      new THREE.Vector3(half, y, half), new THREE.Vector3(-half, y, half),
    ];
    grenzLinie = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.75 })
    );
    gruppe.add(grenzLinie);
    for (const p of pts) {
      const pfosten = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.4, 6), new THREE.MeshLambertMaterial({ color: 0xc89a62 }));
      pfosten.position.set(p.x, NIVEAU + 0.7, p.z);
      grenzLinie.add(pfosten);
      pfosten.position.sub(grenzLinie.position);
    }
    if (rasterLinien) { gruppe.remove(rasterLinien); rasterLinien = null; }
  }

  function zeigeRaster(an) {
    if (an && !rasterLinien) {
      const n = dorf.grundstueckZellen();
      const half = ((n - 1) / 2 + 0.5) * Z;
      const pts = [];
      const y = NIVEAU + 0.06;
      for (let i = 0; i <= n; i++) {
        const v = -half + i * Z;
        pts.push(new THREE.Vector3(v, y, -half), new THREE.Vector3(v, y, half));
        pts.push(new THREE.Vector3(-half, y, v), new THREE.Vector3(half, y, v));
      }
      rasterLinien = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })
      );
      gruppe.add(rasterLinien);
    }
    if (rasterLinien) rasterLinien.visible = an;
  }

  dorf.laden = (st) => {
    for (const id of [...objekte.keys()]) entferneObjekt(id);
    gebrochen.clear();
    abriss = null;
    dorf.abbrechen();
    if (!st.gebaeude.some((b) => b.typ === 'rathaus')) {
      // Rathaus fehlt (z. B. bei einem kaputten Spielstand): wieder in die Mitte setzen
      // Gebäude, die im Weg stehen, werden entfernt, damit das Rathaus Platz hat
      st.gebaeude = st.gebaeude.filter((b) => {
        const [w, d] = masse(b.typ, b.rot);
        return !(b.gx < 2 && b.gx + w > -1 && b.gz < 2 && b.gz + d > -1);
      });
      st.gebaeude.unshift({ id: st.naechsteId++, typ: 'rathaus', stufe: 1, gx: -1, gz: -1, rot: 0, bauEnde: 0, zielStufe: 1 });
    }
    for (const b of st.gebaeude) baueObjekt(b);
    zeichneGrenze();
  };

  // ------------------------------------------------------------ Bauen, Upgraden, Abreissen
  dorf.kannBauen = (typ) => {
    const c = cfgVon(typ);
    if (c.baubar === false) return { ok: false, grund: 'Nicht baubar' };
    if (dorf.anzahl(typ) >= dorf.maxAnzahl(typ)) {
      return { ok: false, grund: dorf.maxAnzahl(typ) === 0 ? 'Höhere Rathausstufe nötig' : `Höchstens ${dorf.maxAnzahl(typ)} (Rathaus ausbauen)` };
    }
    if (!G.kannBezahlen(dorf.kosten(typ, 1))) return { ok: false, grund: 'Zu wenig Rohstoffe', nurRohstoffe: true };
    return { ok: true };
  };

  dorf.starteBau = (typ) => {
    const k = dorf.kannBauen(typ);
    if (!k.ok) { G.ui.toast(k.grund); G.sound.spiele('fehler'); return; }
    G.ui.schliessePanel();
    G.spieler.loeseZeiger();
    beginneVorschau(typ, null, 0);
  };

  dorf.starteVerschieben = (b) => {
    G.ui.schliessePanel();
    G.spieler.loeseZeiger();
    beginneVorschau(b.typ, b.id, b.rot);
  };

  function beginneVorschau(typ, id, rot) {
    dorf.abbrechen();
    const b = id != null ? gb().find((x) => x.id === id) : null;
    const geo = gebaeudeModell(typ, Math.max(1, b ? b.stufe : 1));
    const vorschau = new THREE.Mesh(geo, MAT.geistGruen);
    const [w, d] = cfgVon(typ).groesse;
    const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(w * Z - 0.2, d * Z - 0.2).rotateX(-Math.PI / 2), MAT.geistGruen);
    flaeche.position.y = 0.05;
    vorschau.add(flaeche);
    gruppe.add(vorschau);
    dorf.bauModus = { typ, id, rot, gx: 0, gz: 0, gueltig: false, vorschau, flaeche };
    if (b) { dorf.bauModus.gx = b.gx; dorf.bauModus.gz = b.gz; }
    else {
      const sp = G.spieler;
      setzeVorschauWelt(sp.pos.x + Math.sin(sp.blick) * 7, sp.pos.z + Math.cos(sp.blick) * 7);
    }
    if (b) entferneObjektSichtbar(b.id, false);
    zeigeRaster(true);
    aktualisiereVorschau();
    G.ui.zeigeBauLeiste(true, id != null ? `${cfgVon(typ).name} verschieben` : `${cfgVon(typ).name} bauen`);
  }

  function entferneObjektSichtbar(id, sichtbar) {
    const o = objekte.get(id);
    if (!o) return;
    o.mesh.visible = sichtbar;
    if (o.geruest) o.geruest.visible = sichtbar;
  }

  function setzeVorschauWelt(x, z) {
    const bm = dorf.bauModus;
    if (!bm) return;
    const [w, d] = masse(bm.typ, bm.rot);
    bm.gx = Math.round(x / Z - (w - 1) / 2);
    bm.gz = Math.round(z / Z - (d - 1) / 2);
    aktualisiereVorschau();
  }

  function aktualisiereVorschau() {
    const bm = dorf.bauModus;
    if (!bm) return;
    const m = mitte(bm.typ, bm.gx, bm.gz, bm.rot);
    bm.vorschau.position.set(m.x, NIVEAU + 0.02, m.z);
    bm.vorschau.rotation.y = (bm.rot * Math.PI) / 2;
    bm.gueltig = platzFrei(bm.typ, bm.gx, bm.gz, bm.rot, bm.id);
    if (bm.id == null && !G.kannBezahlen(dorf.kosten(bm.typ, 1))) bm.gueltig = false;
    const mat = bm.gueltig ? MAT.geistGruen : MAT.geistRot;
    bm.vorschau.material = mat;
    bm.flaeche.material = mat;
    G.ui.bauLeisteStatus(bm.gueltig ? 'Platz frei' : 'Hier nicht möglich', bm.gueltig);
  }

  const raycaster = new THREE.Raycaster();
  const ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), -NIVEAU);
  const treffer = new THREE.Vector3();
  const ndc = new THREE.Vector2();

  dorf.zeiger = (sx, sy) => {
    if (!dorf.bauModus) return;
    ndc.set((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, G.camera);
    if (raycaster.ray.intersectPlane(ebene, treffer)) setzeVorschauWelt(treffer.x, treffer.z);
  };
  dorf.klick = (sx, sy) => {
    dorf.zeiger(sx, sy);
    dorf.bestaetigen();
  };
  dorf.drehen = () => {
    const bm = dorf.bauModus;
    if (!bm) return;
    const m = mitte(bm.typ, bm.gx, bm.gz, bm.rot);
    bm.rot = (bm.rot + 1) % 4;
    setzeVorschauWelt(m.x, m.z);
    G.sound.spiele('klick');
  };

  dorf.bestaetigen = () => {
    const bm = dorf.bauModus;
    if (!bm) return;
    aktualisiereVorschau();
    if (!bm.gueltig) { G.sound.spiele('fehler'); G.ui.toast('Hier kann nicht gebaut werden.'); return; }
    if (bm.id != null) {
      const b = gb().find((x) => x.id === bm.id);
      b.gx = bm.gx; b.gz = bm.gz; b.rot = bm.rot;
      dorf.abbrechen();
      baueObjekt(b);
      G.sound.spiele('bauen');
      G.speichern();
      return;
    }
    const typ = bm.typ;
    const k = dorf.kannBauen(typ);
    if (!k.ok) { G.ui.toast(k.grund); G.sound.spiele('fehler'); return; }
    G.bezahle(dorf.kosten(typ, 1));
    const b = {
      id: G.state.naechsteId++, typ, stufe: 0, zielStufe: 1, gx: bm.gx, gz: bm.gz, rot: bm.rot,
      bauEnde: Date.now() + dorf.bauzeit(typ, 1) * 1000,
    };
    gb().push(b);
    baueObjekt(b);
    G.sound.spiele('bauen');
    G.ui.toast(`${cfgVon(typ).name} wird gebaut …`);
    // Mauern lassen sich am Stück setzen
    if (typ === 'mauer' && dorf.kannBauen('mauer').ok) {
      const rot = bm.rot, gx = bm.gx, gz = bm.gz;
      beginneVorschau('mauer', null, rot);
      dorf.bauModus.gx = gx + (rot % 2 ? 0 : 1);
      dorf.bauModus.gz = gz + (rot % 2 ? 1 : 0);
      aktualisiereVorschau();
    } else {
      dorf.abbrechen();
    }
    G.speichern();
  };

  dorf.abbrechen = () => {
    const bm = dorf.bauModus;
    if (!bm) return;
    gruppe.remove(bm.vorschau);
    bm.flaeche.geometry.dispose();
    if (bm.id != null) entferneObjektSichtbar(bm.id, true);
    dorf.bauModus = null;
    zeigeRaster(false);
    G.ui.zeigeBauLeiste(false);
  };

  dorf.kannUpgraden = (b) => {
    if (b.bauEnde) return { ok: false, grund: 'Wird gerade gebaut' };
    if (b.stufe >= 5) return { ok: false, grund: 'Höchste Stufe erreicht' };
    if (b.typ !== 'rathaus' && b.stufe + 1 > dorf.rathausStufe()) return { ok: false, grund: `Rathaus Stufe ${b.stufe + 1} nötig` };
    const kosten = dorf.kosten(b.typ, b.stufe + 1);
    if (!G.kannBezahlen(kosten)) {
      const platz = dorf.lagerKapazitaet();
      if (Object.values(kosten).some((n) => n > platz)) return { ok: false, grund: 'So viel passt nicht in dein Lager. Baue ein Lager oder baue es aus.' };
      return { ok: false, grund: 'Zu wenig Rohstoffe' };
    }
    return { ok: true };
  };

  function beginneAusbau(b) {
    G.bezahle(dorf.kosten(b.typ, b.stufe + 1));
    b.zielStufe = b.stufe + 1;
    b.bauEnde = Date.now() + dorf.bauzeit(b.typ, b.zielStufe) * 1000;
    baueObjekt(b);
  }

  dorf.upgrade = (b) => {
    const k = dorf.kannUpgraden(b);
    if (!k.ok) { G.ui.toast(k.grund); G.sound.spiele('fehler'); return; }
    beginneAusbau(b);
    G.sound.spiele('bauen');
    G.speichern();
  };

  // Alle Mauern der niedrigsten Stufe auf einmal: welche Stufe, wie viele es sind und wie viele bezahlbar sind
  dorf.mauerAusbau = () => {
    const frei = fertige('mauer').filter((b) => !b.bauEnde && b.stufe < 5 && b.stufe < dorf.rathausStufe());
    if (!frei.length) return null;
    const stufe = Math.min(...frei.map((b) => b.stufe)) + 1;
    const liste = frei.filter((b) => b.stufe === stufe - 1);
    const einzeln = dorf.kosten('mauer', stufe);
    const n = Math.min(liste.length, ...Object.keys(einzeln).map((r) => Math.floor(G.state.rohstoffe[r] / einzeln[r])));
    const kosten = {};
    for (const r of Object.keys(einzeln)) kosten[r] = einzeln[r] * Math.max(1, n);
    return { stufe, gesamt: liste.length, n, kosten, liste };
  };
  dorf.alleMauernAusbauen = () => {
    const m = dorf.mauerAusbau();
    if (!m || m.n < 1) { G.ui.toast('Zu wenig Rohstoffe'); G.sound.spiele('fehler'); return; }
    for (const b of m.liste.slice(0, m.n)) beginneAusbau(b);
    G.sound.spiele('bauen');
    G.ui.toast(`🧱 ${m.n} ${m.n === 1 ? 'Mauer wird' : 'Mauern werden'} auf Stufe ${m.stufe} ausgebaut …`);
    G.speichern();
  };

  let abriss = null; // letzter Abriss, solange er sich zurücknehmen lässt
  dorf.abreissen = (b) => {
    if (b.typ === 'rathaus') return;
    const erstattung = {};
    const k = dorf.kosten(b.typ, Math.max(1, b.stufe));
    for (const r of Object.keys(k)) erstattung[r] = Math.floor(k[r] * CONFIG.dorf.abrissErstattung);
    G.state.gebaeude = gb().filter((x) => x.id !== b.id);
    entferneObjekt(b.id);
    G.rohstoffHinzu(erstattung, undefined, undefined, undefined, true);
    G.sound.spiele('abriss');
    const sek = CONFIG.dorf.abrissRueckgaengig;
    abriss = { b, erstattung, bis: Date.now() + sek * 1000 };
    G.ui.toast(`${cfgVon(b.typ).name} abgerissen.`, sek, { text: `↩️ Rückgängig${G.istMobil ? '' : ' (Z)'}`, fn: dorf.abrissZuruecknehmen });
    G.speichern();
  };

  // Stellt das zuletzt abgerissene Gebäude wieder hin, die Erstattung wird dabei zurückgezahlt
  dorf.abrissZuruecknehmen = () => {
    const a = abriss;
    if (!a || Date.now() > a.bis || G.modus !== 'spiel') return;
    const { b } = a;
    let grund = null;
    if (!platzFrei(b.typ, b.gx, b.gz, b.rot, null)) grund = 'Der Platz ist inzwischen belegt.';
    else if (dorf.anzahl(b.typ) >= dorf.maxAnzahl(b.typ)) grund = 'Davon steht schon die erlaubte Anzahl.';
    else if (!G.kannBezahlen(a.erstattung)) grund = 'Die erstatteten Rohstoffe sind schon ausgegeben.';
    if (grund) { G.ui.toast(grund); G.sound.spiele('fehler'); return; }
    abriss = null;
    G.bezahle(a.erstattung);
    gb().push(b);
    baueObjekt(b);
    G.ui.toast(`${cfgVon(b.typ).symbol} ${cfgVon(b.typ).name} steht wieder.`);
    G.sound.spiele('bauen');
    G.speichern();
  };

  dorf.drehenAmPlatz = (b) => {
    const neu = (b.rot + 1) % 4;
    if (!platzFrei(b.typ, b.gx, b.gz, neu, b.id)) { G.ui.toast('Zum Drehen fehlt der Platz.'); G.sound.spiele('fehler'); return; }
    b.rot = neu;
    baueObjekt(b);
    G.sound.spiele('klick');
    G.speichern();
  };

  dorf.grundstueckVergroessern = () => {
    const naechste = G.state.grundstueck + 1;
    if (naechste >= CONFIG.dorf.grundstueck.length) return;
    if (dorf.rathausStufe() < naechste) { G.ui.toast(`Rathaus Stufe ${naechste} nötig`); G.sound.spiele('fehler'); return; }
    const kosten = { gold: CONFIG.dorf.grundstueckKosten[naechste] };
    if (!G.kannBezahlen(kosten)) { G.ui.toast('Zu wenig Gold'); G.sound.spiele('fehler'); return; }
    G.bezahle(kosten);
    G.state.grundstueck = naechste;
    zeichneGrenze();
    G.sound.spiele('erfolg');
    G.ui.toast(`Grundstück vergrössert auf ${dorf.grundstueckZellen()} × ${dorf.grundstueckZellen()} Felder`);
    G.speichern();
  };

  // ------------------------------------------------------------ Panels
  function wirkungText(typ, stufe) {
    const c = cfgVon(typ);
    if (stufe <= 0) return '';
    if (c.produktion) return Object.keys(c.produktion).map((r) => `${ROHSTOFF_SYMBOL[r]} ${c.produktion[r][stufe - 1]} ${ROHSTOFF_NAME[r]} pro Minute`).join(', ');
    if (typ === 'haus') return `👥 ${c.einwohner[stufe - 1]} Einwohner`;
    if (typ === 'lager') return `📦 +${zahl(c.lager[stufe - 1])} Lagerplatz je Rohstoff`;
    if (typ === 'rathaus') return `📦 ${zahl(c.lagerBasis[stufe - 1])} Lagerplatz, 👥 ${c.einwohner[stufe - 1]} Einwohner, ❤️ ${CONFIG.spieler.leben + CONFIG.spieler.lebenProRathausStufe * (stufe - 1)} Leben für dich, Gebäude bis Stufe ${stufe}`;
    if (typ === 'kaserne') {
      const frei = Object.values(CONFIG.truppen).filter((t) => t.kaserne <= stufe).map((t) => t.name);
      return `Bildet aus: ${frei.join(', ')} · ⏱ Tempo ×${c.tempo[stufe - 1].toLocaleString('de-DE')}`;
    }
    if (typ === 'mauer') return `🧱 ${CONFIG.ueberfall.mauerLeben[stufe - 1]} Haltbarkeit bei Überfällen, ❤️ +${(c.lebenBonusProStufe * stufe * 100).toLocaleString('de-DE', { minimumFractionDigits: 1 })} % Leben für Truppen`;
    if (typ === 'tor') return `🚪 ${CONFIG.ueberfall.torLeben[stufe - 1]} Haltbarkeit bei Überfällen`;
    if (typ === 'wachturm') {
      const t = CONFIG.ueberfall.turm;
      return `🏹 ${t.schaden + t.schadenProStufe * stufe} Schaden je Schuss auf Banditen, 🗡️ +${Math.round(c.schadenBonus[stufe - 1] * 100)} % Truppenschaden, 👁️ Sicht ${c.sicht[stufe - 1]} m`;
    }
    return '';
  }

  dorf.panel = (b) => {
    const c = cfgVon(b.typ);
    G.ui.oeffnePanel(`${c.symbol} ${c.name}`, (box) => {
      const kopf = el('div', 'panelZeile');
      kopf.append(el('span', 'stufe', b.stufe > 0 ? `Stufe ${b.stufe} / 5` : 'Im Bau'));
      box.append(kopf);
      box.append(el('p', 'beschreibung', c.beschreibung));
      if (b.stufe > 0) box.append(el('p', 'wirkung', `Jetzt: ${wirkungText(b.typ, b.stufe)}`));

      let ticker = null;
      if (b.bauEnde) {
        const z = el('div', 'bauStatus');
        const bar = el('div', 'balken');
        const fuell = el('div', 'fuell');
        bar.append(fuell);
        const txt = el('div', 'klein');
        z.append(el('div', '', b.stufe === 0 ? 'Wird gebaut' : `Ausbau auf Stufe ${b.zielStufe}`), bar, txt);
        box.append(z);
        ticker = () => {
          const gesamt = dorf.bauzeit(b.typ, b.zielStufe) * 1000;
          const rest = Math.max(0, b.bauEnde - Date.now());
          fuell.style.width = `${Math.min(100, (1 - rest / gesamt) * 100)}%`;
          txt.textContent = `Noch ${zeitText(rest / 1000)}`;
        };
        ticker();
      } else if (b.stufe < 5) {
        const naechste = b.stufe + 1;
        box.append(el('p', 'wirkung naechste', `Stufe ${naechste}: ${wirkungText(b.typ, naechste)}`));
        const k = dorf.kannUpgraden(b);
        const knopf = el('button', 'gross', `⬆️ Ausbauen  ${kostenText(dorf.kosten(b.typ, naechste))}  ⏱ ${zeitText(dorf.bauzeit(b.typ, naechste))}`);
        knopf.disabled = !k.ok;
        knopf.addEventListener('click', () => { dorf.upgrade(b); G.ui.panelNeu(); });
        box.append(knopf);
        if (!k.ok) box.append(el('div', 'grund', k.grund));
      } else {
        box.append(el('p', 'wirkung', '⭐ Höchste Stufe erreicht'));
      }

      if (b.typ === 'rathaus') {
        const n = G.state.grundstueck + 1;
        const abschnitt = el('div', 'abschnitt');
        abschnitt.append(el('h3', '', 'Grundstück'));
        abschnitt.append(el('p', '', `Jetzt ${dorf.grundstueckZellen()} × ${dorf.grundstueckZellen()} Felder.`));
        if (n < CONFIG.dorf.grundstueck.length) {
          const kn = el('button', '', `Vergrössern auf ${CONFIG.dorf.grundstueck[n]} × ${CONFIG.dorf.grundstueck[n]}  ${kostenText({ gold: CONFIG.dorf.grundstueckKosten[n] })}`);
          kn.disabled = dorf.rathausStufe() < n || !G.kannBezahlen({ gold: CONFIG.dorf.grundstueckKosten[n] });
          kn.addEventListener('click', () => { dorf.grundstueckVergroessern(); G.ui.panelNeu(); });
          abschnitt.append(kn);
          if (dorf.rathausStufe() < n) abschnitt.append(el('div', 'grund', `Rathaus Stufe ${n} nötig`));
        } else {
          abschnitt.append(el('p', 'klein', 'Das Grundstück hat die volle Grösse.'));
        }
        const info = el('div', 'abschnitt');
        info.append(el('h3', '', 'Dorf'));
        info.append(el('p', '', `📦 Lager: ${zahl(dorf.lagerKapazitaet())} je Rohstoff · 👥 Einwohner: ${G.kampf.belegt()} / ${dorf.einwohner()}`));
        const p = dorf.produktion();
        info.append(el('p', '', `Produktion pro Minute: ${ROHSTOFFE.map((r) => `${ROHSTOFF_SYMBOL[r]} ${Math.round(p[r] * 60)}`).join('  ')}`));
        box.append(abschnitt, info);
      }

      if (b.typ === 'mauer') {
        const abschnitt = el('div', 'abschnitt');
        abschnitt.append(el('h3', '', 'Alle Mauern'));
        const alle = gb().filter((x) => x.typ === 'mauer');
        const stufen = [1, 2, 3, 4, 5].map((s) => [s, alle.filter((x) => x.stufe === s).length]).filter(([, n]) => n);
        abschnitt.append(el('p', '', `${alle.length} Mauern${stufen.length ? ` · ${stufen.map(([s, n]) => `Stufe ${s}: ${n}`).join(' · ')}` : ''}`));
        const m = dorf.mauerAusbau();
        if (m) {
          const wie = m.n < 1 || m.n === m.gesamt ? `${m.gesamt}` : `${m.n} von ${m.gesamt}`;
          const kn = el('button', 'gross', `⬆️ ${wie} auf Stufe ${m.stufe} ausbauen  ${kostenText(m.kosten)}`);
          kn.disabled = m.n < 1;
          kn.addEventListener('click', () => { dorf.alleMauernAusbauen(); G.ui.panelNeu(); });
          abschnitt.append(kn);
          if (m.n < 1) abschnitt.append(el('div', 'grund', 'Zu wenig Rohstoffe für eine Mauer'));
        }
        box.append(abschnitt);
      }

      let kasernenTicker = null;
      if (b.typ === 'kaserne') kasernenTicker = G.kampf.ausbildungPanel(box, b);

      const reihe = el('div', 'knopfReihe');
      const versch = el('button', '', '✋ Verschieben');
      versch.addEventListener('click', () => dorf.starteVerschieben(b));
      const dreh = el('button', '', '↻ Drehen');
      dreh.addEventListener('click', () => { dorf.drehenAmPlatz(b); });
      reihe.append(versch, dreh);
      if (b.typ !== 'rathaus') {
        const ab = el('button', 'gefahr', '🗑 Abreissen');
        ab.addEventListener('click', () => {
          G.ui.bestaetige(`${c.name} wirklich abreissen? Du bekommst die Hälfte der Kosten zurück.`, () => {
            dorf.abreissen(b);
            G.ui.schliessePanel();
          });
        });
        reihe.append(ab);
      }
      box.append(reihe);
      return () => { if (ticker) ticker(); if (kasernenTicker) kasernenTicker(); };
    });
  };

  dorf.bauMenue = () => {
    if (dorf.bauModus) { dorf.abbrechen(); return; }
    G.ui.oeffnePanel('🔨 Baumenü', (box) => {
      box.append(el('p', 'klein', `Rathaus Stufe ${dorf.rathausStufe()} · Grundstück ${dorf.grundstueckZellen()} × ${dorf.grundstueckZellen()} ${G.istMobil ? '' : ' · R dreht, Klick baut'}`));
      const raster = el('div', 'bauRaster');
      for (const typ of Object.keys(CONFIG.gebaeude)) {
        const c = cfgVon(typ);
        if (c.baubar === false) continue;
        const k = dorf.kannBauen(typ);
        const karte = el('button', 'bauKarte');
        karte.append(el('div', 'symbol', c.symbol));
        karte.append(el('div', 'name', c.name));
        karte.append(el('div', 'kosten', kostenText(dorf.kosten(typ, 1))));
        karte.append(el('div', 'anzahl', `${dorf.anzahl(typ)} / ${dorf.maxAnzahl(typ)}`));
        karte.title = c.beschreibung;
        if (!k.ok) {
          karte.classList.add('gesperrt');
          karte.append(el('div', 'grund', k.grund));
        }
        karte.addEventListener('click', () => dorf.starteBau(typ));
        raster.append(karte);
      }
      box.append(raster);
    });
  };

  // ------------------------------------------------------------ Interaktion und Kollision
  dorf.interaktion = (pos) => {
    let best = null, bd = 2.2;
    for (const b of gb()) {
      const m = mitte(b.typ, b.gx, b.gz, b.rot);
      const [w, d] = masse(b.typ, b.rot);
      const dx = Math.max(Math.abs(pos.x - m.x) - (w * Z) / 2, 0);
      const dz = Math.max(Math.abs(pos.z - m.z) - (d * Z) / 2, 0);
      const dist = Math.hypot(dx, dz);
      if (dist < bd) { bd = dist; best = b; }
    }
    if (!best) return null;
    const c = cfgVon(best.typ);
    return {
      dist: bd + 0.5,
      text: `${c.name}${best.stufe > 0 ? ` (Stufe ${best.stufe})` : ' (im Bau)'}`,
      aktion: () => dorf.panel(best),
    };
  };

  // Kollisionsboxen aller Gebäude, neu berechnet nur nach Änderungen
  let boxen = [];
  let boxenVersion = -1;
  function aktuelleBoxen() {
    if (boxenVersion === dorf.version) return boxen;
    boxenVersion = dorf.version;
    boxen = gb().filter((b) => !gebrochen.has(b.id)).map((b) => {
      const m = mitte(b.typ, b.gx, b.gz, b.rot);
      const [w, d] = masse(b.typ, b.rot);
      const mauer = cfgVon(b.typ).sperre === true; // Mauern und Tore
      // Mauern reichen in der Länge bis an die Nachbarmauer, damit keine Lücke bleibt
      const hw = mauer ? (b.rot % 2 ? 0.8 : 1.5) : (w * Z) / 2 - 0.5;
      const hd = mauer ? (b.rot % 2 ? 1.5 : 0.8) : (d * Z) / 2 - 0.5;
      // Durch ein Tor geht man am Boden hindurch
      const hoehe = b.typ === 'mauer' ? gebaeudeModell('mauer', Math.max(1, b.stufe)).boundingBox.max.y : 0;
      return { minX: m.x - hw, maxX: m.x + hw, minZ: m.z - hd, maxZ: m.z + hd, mauer, hoehe };
    });
    return boxen;
  }
  // freund: Spieler, Truppen und Bewohner klettern über die eigenen Mauern, Banditen nicht
  dorf.kollision = (pos, r, freund = true) => {
    if (Math.abs(pos.x) > 60 || Math.abs(pos.z) > 60) return;
    for (const b of aktuelleBoxen()) {
      if (b.mauer && freund) continue;
      schiebeAusBox(pos, r, b.minX, b.maxX, b.minZ, b.maxZ);
    }
  };
  // Ist der gerade Weg frei von Gebäuden? Eigene Mauern zählen nicht, darüber wird geklettert.
  dorf.linieFrei = (a, b, r) => {
    for (const x of aktuelleBoxen()) {
      if (!x.mauer && streckeTrifft(a.x, a.z, b.x, b.z, x.minX - r, x.maxX + r, x.minZ - r, x.maxZ + r)) return false;
    }
    return true;
  };
  // Wie hoch eine Figur gerade auf einer Mauer steht (0 = am Boden)
  dorf.kletterHoehe = (pos) => {
    if (Math.abs(pos.x) > 50 || Math.abs(pos.z) > 50) return 0;
    let h = 0;
    for (const b of aktuelleBoxen()) {
      if (!b.mauer) continue;
      const dx = Math.max(b.minX - pos.x, pos.x - b.maxX, 0), dz = Math.max(b.minZ - pos.z, pos.z - b.maxZ, 0);
      const d = Math.hypot(dx, dz);
      if (d < 0.8) h = Math.max(h, b.hoehe * (1 - smoothstep(0, 0.8, d)));
    }
    return h;
  };

  dorf.meshes = () => {
    const l = [];
    // Tore zählen nicht, sonst springt die Kamera beim Durchgehen
    for (const o of objekte.values()) if (o.mesh.visible && !o.fluegel) l.push(o.mesh);
    return l;
  };

  dorf.kasernePos = () => {
    const k = gb().find((b) => b.typ === 'kaserne' && b.stufe > 0);
    if (!k) return { x: 0, z: 8 };
    const m = mitte(k.typ, k.gx, k.gz, k.rot);
    const [, d] = masse(k.typ, k.rot);
    return { x: m.x, z: m.z + (d * Z) / 2 + 1.5 };
  };

  dorf.fortschrittsBalken = () => {
    const liste = [];
    const jetzt = Date.now();
    for (const b of gb()) {
      if (!b.bauEnde) continue;
      const m = mitte(b.typ, b.gx, b.gz, b.rot);
      const gesamt = dorf.bauzeit(b.typ, b.zielStufe) * 1000;
      liste.push({ x: m.x, y: NIVEAU + 5, z: m.z, f: Math.min(1, 1 - (b.bauEnde - jetzt) / gesamt) });
    }
    return liste;
  };

  // Gebäude, die sich gerade ausbauen lassen: über ihnen schwebt ein Pfeil
  let ausbauListe = [];
  let ausbauTimer = 0;
  dorf.ausbauHinweise = () => ausbauListe;
  function sucheAusbau() {
    const sp = G.spieler.pos;
    ausbauListe = [];
    if (Math.hypot(sp.x, sp.z) > 75) return;
    for (const b of gb()) {
      if (b.typ === 'mauer' || b.stufe < 1 || !dorf.kannUpgraden(b).ok) continue;
      const m = mitte(b.typ, b.gx, b.gz, b.rot);
      if (Math.hypot(m.x - sp.x, m.z - sp.z) > 45) continue;
      ausbauListe.push({ x: m.x, y: NIVEAU + gebaeudeModell(b.typ, b.stufe).boundingBox.max.y + 0.7, z: m.z });
    }
  }

  // ------------------------------------------------------------ Update
  let prodTimer = 0;
  function meldeFertig(typ, neu, stufe) {
    const c = cfgVon(typ);
    G.ui.toast(neu ? `${c.symbol} ${c.name} ist fertig!` : `${c.symbol} ${c.name} ist jetzt Stufe ${stufe}!`);
  }
  dorf.update = (dt) => {
    const jetzt = Date.now();
    const fertigeMauern = [];
    let etwasFertig = false;
    for (const b of gb()) {
      if (b.bauEnde && jetzt >= b.bauEnde) {
        const neu = b.stufe === 0;
        b.stufe = b.zielStufe;
        b.bauEnde = 0;
        baueObjekt(b);
        etwasFertig = true;
        if (b.typ === 'mauer') fertigeMauern.push({ neu, stufe: b.stufe });
        else meldeFertig(b.typ, neu, b.stufe);
        const m = mitte(b.typ, b.gx, b.gz, b.rot);
        G.effekte.funken(m.x, NIVEAU + 2.5, m.z, { farben: [0xffd24a, 0xfff3b0, 0xffffff], anzahl: b.typ === 'mauer' ? 6 : 26, tempo: 5, hoch: 6, groesse: 0.18, streuung: 3, dauer: 1.1 });
        G.effekte.staub(m.x, m.z, b.typ === 'mauer' ? 1 : 5, 0.6);
        if (b.typ === 'wachturm') G.karte.dorfAufdecken();
      } else if (b.bauEnde && b.stufe === 0) {
        const o = objekte.get(b.id);
        if (o) {
          const gesamt = dorf.bauzeit(b.typ, 1) * 1000;
          o.mesh.scale.y = 0.15 + 0.85 * Math.min(1, 1 - (b.bauEnde - jetzt) / gesamt);
        }
      }
    }
    if (etwasFertig) {
      // Viele Mauern auf einmal geben nur eine Meldung
      if (fertigeMauern.length === 1) meldeFertig('mauer', fertigeMauern[0].neu, fertigeMauern[0].stufe);
      else if (fertigeMauern.length) G.ui.toast(`🧱 ${fertigeMauern.length} Mauern sind fertig!`);
      G.sound.spiele('fertig');
      G.ui.panelNeu();
      G.pruefeTutorial();
      G.speichern();
    }
    bewegeTore(dt);
    ausbauTimer -= dt;
    if (ausbauTimer <= 0) {
      ausbauTimer = 0.5;
      sucheAusbau();
    }
    prodTimer -= dt;
    if (prodTimer <= 0) {
      prodTimer = 0.5;
      dorf.produziere(false);
    }
  };

  return dorf;
}

export function schiebeAusBox(pos, r, minX, maxX, minZ, maxZ) {
  const cx = Math.max(minX, Math.min(pos.x, maxX));
  const cz = Math.max(minZ, Math.min(pos.z, maxZ));
  const dx = pos.x - cx, dz = pos.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    pos.x = cx + (dx / d) * r;
    pos.z = cz + (dz / d) * r;
  } else {
    // Mittelpunkt in der Box: zur nächsten Kante schieben
    const links = pos.x - minX, rechts = maxX - pos.x, oben = pos.z - minZ, unten = maxZ - pos.z;
    const m = Math.min(links, rechts, oben, unten);
    if (m === links) pos.x = minX - r;
    else if (m === rechts) pos.x = maxX + r;
    else if (m === oben) pos.z = minZ - r;
    else pos.z = maxZ + r;
  }
  return true;
}
