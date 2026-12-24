// Dorf: Gebäude auf dem Raster, Baumenü, Vorschau, Upgrades, Produktion, Grundstück.
import * as THREE from 'three';
import { CONFIG, ROHSTOFFE, ROHSTOFF_NAME, ROHSTOFF_SYMBOL } from './config.js';
import { MAT, gebaeudeModell, geruestModell } from './modelle.js';
import { kostenText, zeitText, zahl, el, clamp } from './hilfe.js';

const Z = CONFIG.dorf.zelle;
const NIVEAU = CONFIG.welt.dorfNiveau;
// Raster für die Wegfindung: grösstes Grundstück plus zwei freie Felder rundherum
const WR = (Math.max(...CONFIG.dorf.grundstueck) - 1) / 2 + 2;
const WN = WR * 2 + 1;

export function erstelleDorf(G) {
  const gruppe = new THREE.Group();
  G.scene.add(gruppe);
  const objekte = new Map(); // id -> { mesh, geruest }
  const torIds = new Set();
  let grenzLinie = null;
  let rasterLinien = null;

  const dorf = {
    bauModus: null, // { typ, id (beim Verschieben), gx, gz, rot, gueltig, vorschau }
  };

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

  // Abstand eines Punkts zur Aussenkante eines Gebäudes
  dorf.abstandZu = (b, pos) => {
    const m = mitte(b.typ, b.gx, b.gz, b.rot);
    const [w, d] = masse(b.typ, b.rot);
    return Math.hypot(Math.max(Math.abs(pos.x - m.x) - (w * Z) / 2, 0), Math.max(Math.abs(pos.z - m.z) - (d * Z) / 2, 0));
  };

  // Freie Stelle vor dem Eingang (Vorderseite = +z, mit dem Gebäude gedreht)
  dorf.vorDerTuer = (b) => {
    const m = mitte(b.typ, b.gx, b.gz, b.rot);
    const tiefe = (cfgVon(b.typ).groesse[1] * Z) / 2 + 0.9;
    const w = (b.rot * Math.PI) / 2;
    const seite = (Math.random() - 0.5) * 1.6;
    return { x: m.x + Math.sin(w) * tiefe + Math.cos(w) * seite, z: m.z + Math.cos(w) * tiefe - Math.sin(w) * seite };
  };

  // ------------------------------------------------------------ Wegfindung im Dorf
  let wegRaster = null; // je Feld das Gebäude, das darauf steht, oder null
  function raster() {
    if (wegRaster) return wegRaster;
    wegRaster = new Array(WN * WN).fill(null);
    for (const b of gb()) {
      const [w, d] = masse(b.typ, b.rot);
      for (let j = b.gz; j < b.gz + d; j++) {
        for (let i = b.gx; i < b.gx + w; i++) {
          if (Math.abs(i) <= WR && Math.abs(j) <= WR) wegRaster[(j + WR) * WN + i + WR] = b;
        }
      }
    }
    return wegRaster;
  }
  const feldVon = (p) => (clamp(Math.round(p.z / Z), -WR, WR) + WR) * WN + clamp(Math.round(p.x / Z), -WR, WR) + WR;
  const feldMitte = (f) => ({ x: ((f % WN) - WR) * Z, z: (Math.floor(f / WN) - WR) * Z });
  const gebaeudeAn = (x, z) => {
    const i = Math.round(x / Z), j = Math.round(z / Z);
    return Math.abs(i) <= WR && Math.abs(j) <= WR ? raster()[(j + WR) * WN + i + WR] : null;
  };

  // Sekunden, die ein Bandit für eine Mauer oder ein Tor braucht
  const kletterSekunden = (b) => CONFIG.gebaeude.mauer.kletterZeit[Math.max(0, b.stufe - 1)];

  // Klettert hier gerade jemand? Liefert Tempo und zusätzliche Höhe, oder null
  dorf.klettern = (pos) => {
    const b = gebaeudeAn(pos.x, pos.z);
    if (!b || (b.typ !== 'mauer' && b.typ !== 'tor')) return null;
    const m = dorf.mitte(b);
    const quer = b.rot % 2 ? Math.abs(pos.x - m.x) : Math.abs(pos.z - m.z);
    return { tempo: Z / kletterSekunden(b), hoehe: 2.6 * Math.min(1, Math.max(0, 1 - quer / (Z / 2)) * 1.8) };
  };

  // Kosten eines Felds: 1 = frei, Infinity = versperrt. Räuber dürfen über Mauern und Tore klettern.
  function feldKosten(b, modus) {
    if (!b) return 1;
    if (modus === 'raeuber') return b.typ === 'mauer' || b.typ === 'tor' ? 1 + kletterSekunden(b) * 1.8 : Infinity;
    return b.typ === 'tor' ? 1 : Infinity;
  }

  // Freie gerade Linie? Direkt am Anfang und am Ende darf ein Gebäudefeld im Weg sein, denn wer an einer
  // Wand entlangläuft, steht schon knapp auf deren Feld. ganz = Gebäude, das ganz betreten werden darf.
  const RAND = 1.1;
  function sichtFrei(von, nach, modus, ganz) {
    const r = raster();
    const dx = nach.x - von.x, dz = nach.z - von.z, l = Math.hypot(dx, dz);
    const n = Math.ceil(l / 0.7);
    for (let k = 1; k <= n; k++) {
      const s = (l * k) / n;
      if (s < RAND || l - s < RAND) continue;
      const i = Math.round((von.x + (dx * k) / n) / Z), j = Math.round((von.z + (dz * k) / n) / Z);
      if (Math.abs(i) > WR || Math.abs(j) > WR) continue;
      const b = r[(j + WR) * WN + i + WR];
      if (b && b !== ganz && feldKosten(b, modus) > 1) return false;
    }
    return true;
  }

  // Feld eines Punkts. Ist es versperrt, das nächste freie Nachbarfeld (also die Seite, auf der man steht).
  function freiesFeld(p, modus, ganz) {
    const r = raster(), f = feldVon(p);
    if (!r[f] || r[f] === ganz || feldKosten(r[f], modus) < Infinity) return f;
    let best = f, bd = Infinity;
    const fi = f % WN, fj = Math.floor(f / WN);
    for (let j = Math.max(0, fj - 1); j <= Math.min(WN - 1, fj + 1); j++) {
      for (let i = Math.max(0, fi - 1); i <= Math.min(WN - 1, fi + 1); i++) {
        const g = j * WN + i;
        if (feldKosten(r[g], modus) === Infinity) continue;
        const m = feldMitte(g), d = Math.hypot(m.x - p.x, m.z - p.z);
        if (d < bd) { bd = d; best = g; }
      }
    }
    return best;
  }

  // Nächster Punkt auf dem Weg von einem Ort zum anderen, um Gebäude herum.
  // modus: 'eigen' (Spielerseite, geht durch Tore) oder 'raeuber' (klettert über Mauern)
  const wegKosten = new Float32Array(WN * WN), wegHer = new Int16Array(WN * WN), wegZu = new Uint8Array(WN * WN);
  dorf.weg = (von, nach, modus) => {
    const r = raster();
    // Ist die Mitte eines Gebäudes das Ziel (Räuber beim Plündern), zählt das ganze Gebäude als begehbar
    const anZiel = r[feldVon(nach)], zm = anZiel && dorf.mitte(anZiel);
    const ganz = zm && Math.hypot(zm.x - nach.x, zm.z - nach.z) < 0.1 ? anZiel : null;
    const start = freiesFeld(von, modus, ganz), ziel = freiesFeld(nach, modus, ganz);
    if (sichtFrei(von, nach, modus, ganz)) return { x: nach.x, z: nach.z };
    const kostenAn = (f) => (f === start || (ganz && r[f] === ganz) ? 1 : feldKosten(r[f], modus));
    const frei = (f) => kostenAn(f) <= 1;
    wegKosten.fill(Infinity);
    wegZu.fill(0);
    wegKosten[start] = 0;
    wegHer[start] = -1;
    const zi = ziel % WN, zj = Math.floor(ziel / WN);
    const schaetzung = (f) => {
      const a = Math.abs((f % WN) - zi), b = Math.abs(Math.floor(f / WN) - zj);
      return Math.max(a, b) + 0.41 * Math.min(a, b);
    };
    const offen = [start];
    let gefunden = false;
    while (offen.length) {
      let bi = 0, bw = Infinity;
      for (let k = 0; k < offen.length; k++) {
        const w = wegKosten[offen[k]] + schaetzung(offen[k]);
        if (w < bw) { bw = w; bi = k; }
      }
      const f = offen[bi];
      offen[bi] = offen[offen.length - 1];
      offen.pop();
      if (f === ziel) { gefunden = true; break; }
      if (wegZu[f]) continue;
      wegZu[f] = 1;
      const fi = f % WN, fj = Math.floor(f / WN);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const i = fi + di, j = fj + dj;
          if (i < 0 || j < 0 || i >= WN || j >= WN) continue;
          const g = j * WN + i;
          if (wegZu[g]) continue;
          const kosten = kostenAn(g);
          if (kosten === Infinity) continue;
          // Schräg nur, wenn beide Nachbarfelder frei sind, sonst bleibt man an der Ecke hängen
          if (di && dj && (kosten > 1 || !frei(fj * WN + i) || !frei(j * WN + fi))) continue;
          const neu = wegKosten[f] + kosten * (di && dj ? 1.41 : 1);
          if (neu < wegKosten[g]) {
            wegKosten[g] = neu;
            wegHer[g] = f;
            offen.push(g);
          }
        }
      }
    }
    if (!gefunden) return { x: nach.x, z: nach.z };
    const kette = [];
    for (let f = ziel; f !== -1; f = wegHer[f]) kette.push(f);
    // kette läuft vom Ziel zum Start: das am weitesten entfernte Feld nehmen, das man direkt erreicht
    for (let k = 0; k < kette.length - 2; k++) {
      const p = k === 0 ? nach : feldMitte(kette[k]);
      if (sichtFrei(von, p, modus, ganz)) return { x: p.x, z: p.z };
    }
    // Kein Feld ist direkt zu sehen: erst auf das eigene freie Feld, dann ein Feld weiter
    const m = feldMitte(start);
    if (feldVon(von) !== start && Math.hypot(m.x - von.x, m.z - von.z) > 0.6) return m;
    return feldMitte(kette[Math.max(0, kette.length - 2)]);
  };

  // Schornsteine, aus denen Rauch kommt
  dorf.rauchStellen = () => {
    const l = [];
    for (const b of gb()) {
      if (b.typ !== 'haus' || b.stufe < 2) continue;
      const m = dorf.mitte(b), w = (b.rot * Math.PI) / 2;
      const lx = (3.4 + b.stufe * 0.18) * 0.28, lz = -0.3 - (3 + b.stufe * 0.12) * 0.2;
      l.push({ x: m.x + lx * Math.cos(w) + lz * Math.sin(w), y: NIVEAU + (b.stufe >= 3 ? 3.6 : 2.2) + 2.1, z: m.z - lx * Math.sin(w) + lz * Math.cos(w) });
    }
    return l;
  };

  // ------------------------------------------------------------ Meshes
  function baueObjekt(b) {
    entferneObjekt(b.id);
    wegRaster = null;
    const m = mitte(b.typ, b.gx, b.gz, b.rot);
    const o = {};
    const stufe = Math.max(1, b.stufe);
    o.mesh = new THREE.Mesh(gebaeudeModell(b.typ, stufe), MAT.leucht);
    o.mesh.position.set(m.x, NIVEAU, m.z);
    o.mesh.rotation.y = (b.rot * Math.PI) / 2;
    o.mesh.castShadow = true;
    o.mesh.receiveShadow = true;
    if (b.stufe === 0) o.mesh.scale.set(1, 0.15, 1);
    gruppe.add(o.mesh);
    if (b.bauEnde) {
      const [w, d] = masse(b.typ, b.rot);
      o.geruest = new THREE.Mesh(geruestModell(w, d), MAT.vertex);
      o.geruest.position.set(m.x, NIVEAU, m.z);
      o.geruest.castShadow = true;
      gruppe.add(o.geruest);
    }
    objekte.set(b.id, o);
    if (b.typ === 'tor') torIds.add(b.id);
  }
  function entferneObjekt(id) {
    wegRaster = null;
    const o = objekte.get(id);
    if (!o) return;
    gruppe.remove(o.mesh);
    if (o.geruest) gruppe.remove(o.geruest);
    objekte.delete(id);
    torIds.delete(id);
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
    wegRaster = null;
    for (const id of [...objekte.keys()]) entferneObjekt(id);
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
      staub(b, 'bauen');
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
    staub(b, 'bauen');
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

  function staub(b, art, hoch = 0.3) {
    const m = dorf.mitte(b);
    const [w, d] = cfgVon(b.typ).groesse;
    G.effekte.stoss(art, m.x, NIVEAU + hoch, m.z, (w * d) / 5 + 0.3);
  }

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
      const zuKlein = Object.values(kosten).some((n) => n > platz);
      return { ok: false, grund: zuKlein ? 'So viel passt nicht in dein Lager. Baue ein Lager oder baue es aus.' : 'Zu wenig Rohstoffe' };
    }
    return { ok: true };
  };

  dorf.upgrade = (b) => {
    const k = dorf.kannUpgraden(b);
    if (!k.ok) { G.ui.toast(k.grund); G.sound.spiele('fehler'); return; }
    G.bezahle(dorf.kosten(b.typ, b.stufe + 1));
    b.zielStufe = b.stufe + 1;
    b.bauEnde = Date.now() + dorf.bauzeit(b.typ, b.zielStufe) * 1000;
    baueObjekt(b);
    staub(b, 'bauen');
    G.sound.spiele('bauen');
    G.speichern();
  };

  // Alle fertigen Mauern einer Stufe auf einmal ausbauen, so viele wie bezahlbar sind
  dorf.mauernGleicherStufe = (b) => gb().filter((m) => m.typ === 'mauer' && m.stufe === b.stufe && !m.bauEnde);
  dorf.alleMauernAusbauen = (b) => {
    let n = 0;
    for (const m of dorf.mauernGleicherStufe(b)) {
      if (!dorf.kannUpgraden(m).ok) break;
      G.bezahle(dorf.kosten('mauer', m.stufe + 1));
      m.zielStufe = m.stufe + 1;
      m.bauEnde = Date.now() + dorf.bauzeit('mauer', m.zielStufe) * 1000;
      baueObjekt(m);
      n++;
    }
    if (n) {
      G.ui.toast(`🧱 ${n} ${n === 1 ? 'Mauer wird' : 'Mauern werden'} ausgebaut`);
      G.sound.spiele('bauen');
      G.speichern();
    }
  };

  dorf.abreissen = (b) => {
    if (b.typ === 'rathaus') return;
    staub(b, 'bauen');
    const erstattung = {};
    const k = dorf.kosten(b.typ, Math.max(1, b.stufe));
    for (const r of Object.keys(k)) erstattung[r] = Math.floor(k[r] * CONFIG.dorf.abrissErstattung);
    G.state.gebaeude = gb().filter((x) => x.id !== b.id);
    entferneObjekt(b.id);
    G.rohstoffHinzu(erstattung, undefined, undefined, undefined, true);
    G.sound.spiele('abriss');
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
  const zahlKomma = (n) => n.toLocaleString('de-DE');
  function wirkungText(typ, stufe) {
    const c = cfgVon(typ);
    if (stufe <= 0) return '';
    if (c.produktion) return Object.keys(c.produktion).map((r) => `${ROHSTOFF_SYMBOL[r]} ${c.produktion[r][stufe - 1]} ${ROHSTOFF_NAME[r]} pro Minute`).join(', ');
    if (typ === 'haus') return `👥 ${c.einwohner[stufe - 1]} Einwohner`;
    if (typ === 'lager') return `📦 +${zahl(c.lager[stufe - 1])} Lagerplatz je Rohstoff`;
    if (typ === 'rathaus') return `📦 ${zahl(c.lagerBasis[stufe - 1])} Lagerplatz, 👥 ${c.einwohner[stufe - 1]} Einwohner, ❤️ ${CONFIG.spieler.leben + CONFIG.spieler.lebenProRathausStufe * (stufe - 1)} Leben für dich, Gebäude bis Stufe ${stufe}`;
    if (typ === 'kaserne') {
      const frei = Object.values(CONFIG.truppen).filter((t) => t.kaserne <= stufe).map((t) => t.name);
      return `Bildet aus: ${frei.join(', ')}`;
    }
    if (typ === 'mauer') return `❤️ +${(c.lebenBonusProStufe * stufe * 100).toFixed(1)} % Leben für Truppen, 🧗 hält Banditen ${zahlKomma(c.kletterZeit[stufe - 1])} s auf`;
    if (typ === 'tor') return `🚪 Durchgang für dich, hält Banditen ${zahlKomma(CONFIG.gebaeude.mauer.kletterZeit[stufe - 1])} s auf`;
    if (typ === 'wachturm') return `🗡️ +${Math.round(c.schadenBonus[stufe - 1] * 100)} % Truppenschaden, 🏹 ${c.schuss.schaden[stufe - 1]} Schaden pro Schuss (${c.schuss.reichweite[stufe - 1]} m), 👁️ Sicht ${c.sicht[stufe - 1]} m`;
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
        const mauern = b.typ === 'mauer' ? dorf.mauernGleicherStufe(b) : [];
        if (mauern.length > 1) {
          const je = dorf.kosten('mauer', naechste);
          const geht = Math.min(mauern.length, ...Object.keys(je).map((r) => Math.floor(G.state.rohstoffe[r] / je[r])));
          const n = Math.max(1, geht);
          const alle = el('button', 'gross', `🧱 ${geht >= mauern.length ? `Alle ${n}` : `${n} von ${mauern.length}`} Mauern der Stufe ${b.stufe} ausbauen  ${kostenText(Object.fromEntries(Object.keys(je).map((r) => [r, je[r] * n])))}`);
          alle.disabled = !k.ok;
          alle.addEventListener('click', () => { dorf.alleMauernAusbauen(b); G.ui.panelNeu(); });
          box.append(alle);
        }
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
        const naechster = G.ueberfall.naechsterIn();
        const tuerme = fertige('wachturm').length, mauern = fertige('mauer').length;
        info.append(el('p', '', `Verteidigung: 🗼 ${tuerme}  🧱 ${mauern}  ·  Überfälle abgewehrt: ${G.state.ueberfall.abgewehrt}${naechster === null ? '' : ` · nächster in etwa ${Math.max(1, Math.round(naechster / 60))} min`}`));
        box.append(abschnitt, info);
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
      box.append(el('p', 'klein', `Rathaus Stufe ${dorf.rathausStufe()} · Grundstück ${dorf.grundstueckZellen()} × ${dorf.grundstueckZellen()} · R dreht, Klick baut`));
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

  // Durch Dorftore kommt jeder. Räuber klettern über Mauern, das Tempo dabei regelt kampf.js.
  dorf.kollision = (pos, r, raeuber) => {
    if (Math.abs(pos.x) > 60 || Math.abs(pos.z) > 60) return;
    for (const b of gb()) {
      if (b.typ === 'tor' || (raeuber && b.typ === 'mauer')) continue;
      const m = mitte(b.typ, b.gx, b.gz, b.rot);
      const [w, d] = masse(b.typ, b.rot);
      const hw = (w * Z) / 2 - 0.5, hd = (d * Z) / 2 - 0.5;
      schiebeAusBox(pos, r, m.x - hw, m.x + hw, m.z - hd, m.z + hd);
    }
  };

  dorf.meshes = () => {
    const l = [];
    // Durch ein Dorftor soll die Kamera schauen können
    for (const [id, o] of objekte) if (o.mesh.visible && !torIds.has(id)) l.push(o.mesh);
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

  // ------------------------------------------------------------ Update
  let prodTimer = 0;
  dorf.update = (dt) => {
    const jetzt = Date.now();
    const fertig = [];
    for (const b of gb()) {
      if (b.bauEnde && jetzt >= b.bauEnde) {
        fertig.push({ b, neu: b.stufe === 0 });
        b.stufe = b.zielStufe;
        b.bauEnde = 0;
        baueObjekt(b);
        staub(b, 'fertig', 2.4);
        if (b.typ === 'wachturm') G.karte.dorfAufdecken();
      } else if (b.bauEnde && b.stufe === 0) {
        const o = objekte.get(b.id);
        if (o) {
          const gesamt = dorf.bauzeit(b.typ, 1) * 1000;
          o.mesh.scale.y = 0.15 + 0.85 * Math.min(1, 1 - (b.bauEnde - jetzt) / gesamt);
        }
      }
    }
    if (fertig.length) {
      // Viele gleichzeitig fertige Mauern ergeben eine Meldung und einmal Speichern, nicht hundert
      if (fertig.length > 3) {
        G.ui.toast(`🔨 ${fertig.length} Gebäude sind fertig!`);
      } else {
        for (const { b, neu } of fertig) {
          const c = cfgVon(b.typ);
          G.ui.toast(neu ? `${c.symbol} ${c.name} ist fertig!` : `${c.symbol} ${c.name} ist jetzt Stufe ${b.stufe}!`);
        }
      }
      G.sound.spiele('fertig');
      G.ui.panelNeu();
      G.pruefeTutorial();
      G.speichern();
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
