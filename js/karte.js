// Minikarte, grosse Karte, Nebel über Unentdecktem und Schatztruhen.
import * as THREE from 'three';
import { CONFIG, ROHSTOFF_SYMBOL } from './config.js';
import { REGIONS } from './regions.js';
import { MAT, truheModell } from './modelle.js';
import { clamp, zahl } from './hilfe.js';

const BASIS = 512;

export function erstelleKarte(G) {
  const W = G.welt.halbeGroesse;
  const N = CONFIG.karte.nebelZellen;
  const zelle = (2 * W) / N;
  let nebel = new Uint8Array(N * N);
  let nebelGeaendert = true;

  // ------------------------------------------------------------ Grundkarte aus der Höhenkarte
  const basis = document.createElement('canvas');
  basis.width = basis.height = BASIS;
  {
    const ctx = basis.getContext('2d');
    const bild = ctx.createImageData(BASIS, BASIS);
    const c = new THREE.Color();
    const tief = new THREE.Color(0x1d5f95), flach = new THREE.Color(0x63bde8);
    const schritt = (2 * W) / BASIS;
    for (let py = 0; py < BASIS; py++) {
      for (let px = 0; px < BASIS; px++) {
        const x = -W + (px + 0.5) * schritt, z = -W + (py + 0.5) * schritt;
        const h = G.welt.hoehe(x, z);
        if (h < -0.2) {
          c.copy(flach).lerp(tief, clamp(-h / 6, 0, 1));
        } else {
          G.welt.farbeAn(x, z, c);
          const schatten = (G.welt.hoehe(x - schritt, z - schritt) - h) * 0.12;
          c.offsetHSL(0, 0, clamp(-schatten, -0.15, 0.12));
        }
        c.convertLinearToSRGB();
        const o = (py * BASIS + px) * 4;
        bild.data[o] = c.r * 255; bild.data[o + 1] = c.g * 255; bild.data[o + 2] = c.b * 255; bild.data[o + 3] = 255;
      }
    }
    ctx.putImageData(bild, 0, 0);
  }

  const nebelCanvas = document.createElement('canvas');
  nebelCanvas.width = nebelCanvas.height = N;
  const nebelCtx = nebelCanvas.getContext('2d');
  const nebelBild = nebelCtx.createImageData(N, N);

  function zeichneNebel() {
    const d = nebelBild.data;
    for (let i = 0; i < N * N; i++) {
      const o = i * 4;
      d[o] = 22; d[o + 1] = 28; d[o + 2] = 44;
      d[o + 3] = nebel[i] ? 0 : 255;
    }
    nebelCtx.putImageData(nebelBild, 0, 0);
    nebelGeaendert = false;
  }

  function aufdecken(x, z, r) {
    const i0 = Math.max(0, Math.floor((x - r + W) / zelle)), i1 = Math.min(N - 1, Math.floor((x + r + W) / zelle));
    const j0 = Math.max(0, Math.floor((z - r + W) / zelle)), j1 = Math.min(N - 1, Math.floor((z + r + W) / zelle));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = -W + (i + 0.5) * zelle, cz = -W + (j + 0.5) * zelle;
        if ((cx - x) ** 2 + (cz - z) ** 2 <= r * r && !nebel[j * N + i]) {
          nebel[j * N + i] = 1;
          nebelGeaendert = true;
        }
      }
    }
  }

  function aufgedeckt(x, z) {
    const i = Math.floor((x + W) / zelle), j = Math.floor((z + W) / zelle);
    if (i < 0 || j < 0 || i >= N || j >= N) return false;
    return !!nebel[j * N + i];
  }

  // ------------------------------------------------------------ Schatztruhen
  const geoZu = truheModell(false), geoOffen = truheModell(true);
  const truhen = G.welt.orte.truhen.map((t) => {
    const mesh = new THREE.Mesh(geoZu, MAT.vertex);
    const y = G.welt.hoehe(t.x, t.z);
    mesh.position.set(t.x, y, t.z);
    mesh.rotation.y = Math.atan2(-t.x, -t.z);
    mesh.castShadow = true;
    G.scene.add(mesh);
    return { ...t, y, mesh, offen: false };
  });

  function oeffneTruhe(t) {
    if (t.offen) return;
    t.offen = true;
    t.mesh.geometry = geoOffen;
    G.state.truhen[t.id] = true;
    const fak = 1 + 0.5 * (t.schwierigkeit - 1);
    const beute = {};
    for (const r of Object.keys(CONFIG.truhen.beute)) {
      const [a, b] = CONFIG.truhen.beute[r];
      beute[r] = Math.round((a + Math.random() * (b - a)) * fak);
    }
    const erhalten = G.rohstoffHinzu(beute, t.x, t.y + 2, t.z, true);
    G.ui.toast(`Schatztruhe! ${Object.keys(erhalten).map((r) => `${ROHSTOFF_SYMBOL[r]} ${zahl(erhalten[r])}`).join('  ')}`, 4);
    G.sound.spiele('truhe');
    G.state.statistik.truhen = (G.state.statistik.truhen || 0) + 1;
    G.effekte.funken(t.x, t.y + 1, t.z, { farben: [0xffd24a, 0xf2c230, 0xfff3b0], anzahl: 24, tempo: 3, hoch: 6, groesse: 0.15, dauer: 1 });
    G.held.ep(CONFIG.held.epTruhe * t.schwierigkeit);
    G.aufgaben.pruefe();
    G.speichern();
  }

  // ------------------------------------------------------------ Zeichnen
  const mini = document.getElementById('minikarte');
  const miniCtx = mini.getContext('2d');
  const gross = document.getElementById('grosseKarte');
  const grossCtx = gross.getContext('2d');
  const ansicht = document.getElementById('kartenAnsicht');
  const kopf = ansicht.querySelector('.kartenKopf');
  const info = document.getElementById('kartenInfo');
  let offen = false;
  let grossLayout = null;

  function zeichneSymbole(ctx, zuPixel, massstab, gross) {
    // Grundstück
    const half = ((G.dorf.grundstueckZellen() - 1) / 2 + 0.5) * CONFIG.dorf.zelle;
    const a = zuPixel(-half, -half), b = zuPixel(half, half);
    ctx.strokeStyle = 'rgba(255,243,176,0.9)';
    ctx.lineWidth = gross ? 2 : 1.5;
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.fillStyle = 'rgba(255,243,176,0.18)';
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    const g = Math.max(gross ? 12 : 9, 0);
    const text = (t, x, y, groesse) => {
      ctx.font = `${groesse}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t, x, y);
    };
    text('🏘️', (a.x + b.x) / 2, (a.y + b.y) / 2, g + 2);

    for (const t of truhen) {
      if (t.offen || !aufgedeckt(t.x, t.z)) continue;
      const p = zuPixel(t.x, t.z);
      ctx.fillStyle = '#f2c230';
      ctx.strokeStyle = '#5a3a10';
      ctx.lineWidth = 1;
      const s = gross ? 6 : 4;
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    for (const l of G.kampf.lager) {
      if (!aufgedeckt(l.x, l.z)) continue;
      const p = zuPixel(l.x, l.z);
      ctx.globalAlpha = l.besiegt ? 0.45 : 1;
      text('⛺', p.x, p.y, g);
      ctx.globalAlpha = 1;
    }
    for (const bg of G.kampf.burgen) {
      if (!bg.entdeckt) continue;
      const p = zuPixel(bg.x, bg.z);
      ctx.fillStyle = bg.erobert ? 'rgba(47,111,214,0.85)' : 'rgba(192,57,43,0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, gross ? 13 : 9, 0, Math.PI * 2);
      ctx.fill();
      text('🏰', p.x, p.y, gross ? 15 : 11);
      if (gross) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(`${bg.name} (Stufe ${bg.stufe})`, p.x, p.y + 22);
      }
    }
    ctx.fillStyle = '#7fb8ff';
    for (const t of G.kampf.einheitenFuerKarte()) {
      const p = zuPixel(t.pos.x, t.pos.z);
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.fillStyle = '#ff5a4a';
    for (const e of G.ueberfall.banditen) {
      if (e.tot) continue;
      const p = zuPixel(e.pos.x, e.pos.z);
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    // Aktuelles Ziel: auf der Minikarte notfalls am Rand
    const ziel = G.aufgaben.ziel();
    if (ziel) {
      const p = zuPixel(ziel.x, ziel.z);
      if (!gross) {
        const m = mini.width / 2, dx = p.x - m, dy = p.y - m, d = Math.hypot(dx, dy), max = m - 14;
        if (d > max) { p.x = m + (dx / d) * max; p.y = m + (dy / d) * max; }
      }
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, gross ? 17 : 8, 0, Math.PI * 2);
      ctx.stroke();
      if (ziel.eigen || !gross) { ctx.fillStyle = '#fff'; text(ziel.symbol, p.x, p.y, gross ? 16 : 10); }
    }
    // Spieler-Pfeil
    const sp = G.spieler;
    const p = zuPixel(sp.pos.x, sp.pos.z);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-sp.blick + Math.PI);
    const s = gross ? 9 : 7;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.7, s * 0.8);
    ctx.lineTo(0, s * 0.35);
    ctx.lineTo(-s * 0.7, s * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function zeichneMini() {
    if (nebelGeaendert) zeichneNebel();
    const w = mini.width, h = mini.height;
    const bereich = CONFIG.karte.minikarteBereich;
    const sp = G.spieler.pos;
    const massstab = w / bereich;
    const zuPixel = (x, z) => ({ x: (x - sp.x) * massstab + w / 2, y: (z - sp.z) * massstab + h / 2 });
    miniCtx.save();
    miniCtx.clearRect(0, 0, w, h);
    miniCtx.beginPath();
    miniCtx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    miniCtx.clip();
    miniCtx.fillStyle = '#1d5f95';
    miniCtx.fillRect(0, 0, w, h);
    miniCtx.imageSmoothingEnabled = true;
    const bx = ((sp.x - bereich / 2 + W) / (2 * W)) * BASIS, bz = ((sp.z - bereich / 2 + W) / (2 * W)) * BASIS;
    const bs = (bereich / (2 * W)) * BASIS;
    miniCtx.drawImage(basis, bx, bz, bs, bs, 0, 0, w, h);
    const nx = ((sp.x - bereich / 2 + W) / (2 * W)) * N, nz = ((sp.z - bereich / 2 + W) / (2 * W)) * N;
    const ns = (bereich / (2 * W)) * N;
    miniCtx.filter = 'blur(3px)';
    miniCtx.drawImage(nebelCanvas, nx, nz, ns, ns, 0, 0, w, h);
    miniCtx.filter = 'none';
    zeichneSymbole(miniCtx, zuPixel, massstab, false);
    miniCtx.restore();
    miniCtx.strokeStyle = 'rgba(255,255,255,0.85)';
    miniCtx.lineWidth = 3;
    miniCtx.beginPath();
    miniCtx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    miniCtx.stroke();
    miniCtx.fillStyle = '#fff';
    miniCtx.font = 'bold 12px system-ui, sans-serif';
    miniCtx.textAlign = 'center';
    miniCtx.fillText('N', w / 2, 13);
  }

  function zeichneGross() {
    if (nebelGeaendert) zeichneNebel();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Titel und Text darunter müssen auch auf einem quer gehaltenen Handy noch ins Bild passen
    const rest = window.innerHeight - kopf.offsetHeight - info.offsetHeight - 24;
    const groesse = Math.floor(Math.min(window.innerWidth * 0.94, window.innerHeight * 0.84, rest));
    if (gross.width !== groesse * dpr) {
      gross.width = groesse * dpr;
      gross.height = groesse * dpr;
      gross.style.width = `${groesse}px`;
      gross.style.height = `${groesse}px`;
    }
    const ctx = grossCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const massstab = groesse / (2 * W);
    const zuPixel = (x, z) => ({ x: (x + W) * massstab, y: (z + W) * massstab });
    grossLayout = { massstab };
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(basis, 0, 0, groesse, groesse);
    ctx.filter = `blur(${Math.max(2, groesse / 140)}px)`;
    ctx.drawImage(nebelCanvas, 0, 0, groesse, groesse);
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const r of REGIONS) {
      if (!aufgedeckt(r.x, r.z)) continue;
      const p = zuPixel(r.x, r.z);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 3;
      ctx.strokeText(r.name, p.x, p.y - 30);
      ctx.fillText(r.name, p.x, p.y - 30);
    }
    zeichneSymbole(ctx, zuPixel, massstab, true);
  }

  gross.addEventListener('click', (e) => {
    if (!grossLayout) return;
    const rect = gross.getBoundingClientRect();
    const x = (e.clientX - rect.left) / grossLayout.massstab - W;
    const z = (e.clientY - rect.top) / grossLayout.massstab - W;
    for (const b of G.kampf.burgen) {
      if (b.entdeckt && Math.hypot(b.x - x, b.z - z) < 14 / grossLayout.massstab + 4) {
        karte.schliesse();
        G.kampf.burgPanel(b, false);
        return;
      }
    }
    if (Math.hypot(x, z) < 14 / grossLayout.massstab + 6) {
      karte.schliesse();
      G.reise.dorfPanel();
      return;
    }
    // Freie Stelle: Wegpunkt setzen, noch einmal in der Nähe tippen löscht ihn
    const alt = G.state.wegpunkt;
    G.aufgaben.setzeWegpunkt(alt && Math.hypot(alt.x - x, alt.z - z) < 14 / grossLayout.massstab ? null : { x, z });
    G.sound.spiele('klick');
  });
  document.getElementById('karteZu').addEventListener('click', () => karte.schliesse());

  let land = null; // Felder über dem Meeresspiegel, erst bei Bedarf berechnet
  const karte = {
    aufgedeckt,
    offeneTruhen: () => truhen.filter((t) => !t.offen && aufgedeckt(t.x, t.z)),
    // Erkundeter Anteil der Insel in Prozent (Meer zählt nicht, sonst wären 100 % unerreichbar)
    prozent() {
      if (!land) {
        land = [];
        for (let j = 0; j < N; j++) {
          for (let i = 0; i < N; i++) if (G.welt.hoehe(-W + (i + 0.5) * zelle, -W + (j + 0.5) * zelle) > 0) land.push(j * N + i);
        }
      }
      let n = 0;
      for (const i of land) n += nebel[i];
      return (n / land.length) * 100;
    },
    get istOffen() { return offen; },
    oeffne() {
      if (offen) return;
      offen = true;
      G.spieler.loeseZeiger();
      ansicht.classList.remove('versteckt');
      const entdeckt = G.kampf.burgen.filter((b) => b.entdeckt).length;
      const erobert = G.kampf.burgen.filter((b) => b.erobert).length;
      info.textContent =
        `Burgen entdeckt: ${entdeckt} / ${G.kampf.burgen.length} · erobert: ${erobert} · Insel erkundet: ${Math.round(karte.prozent())} %  ·  Tippe auf eine Burg für Infos, aufs Dorf zum Reisen, auf eine freie Stelle für einen Wegpunkt`;
      zeichneGross();
      G.sound.spiele('klick');
    },
    schliesse() {
      if (!offen) return;
      offen = false;
      ansicht.classList.add('versteckt');
    },
    umschalten() {
      if (offen) karte.schliesse();
      else karte.oeffne();
    },
    dorfAufdecken() {
      aufdecken(0, 0, G.dorf.sichtRadius() + 25);
    },
    interaktion(pos) {
      let best = null, bd = CONFIG.truhen.reichweite;
      for (const t of truhen) {
        if (t.offen) continue;
        const d = Math.hypot(t.x - pos.x, t.z - pos.z);
        if (d < bd) { bd = d; best = t; }
      }
      if (!best) return null;
      return { dist: bd - 1, text: 'Schatztruhe öffnen', aktion: () => oeffneTruhe(best) };
    },
    laden(st) {
      nebel = new Uint8Array(N * N);
      const n = st.nebel;
      if (n && typeof n.daten === 'string') {
        try {
          const roh = atob(n.daten);
          const altN = n.n | 0, altW = Number(n.groesse) || W;
          const bit = (i) => (roh.charCodeAt(i >> 3) >> (i & 7)) & 1;
          if (altN === N && altW === W) {
            for (let i = 0; i < N * N; i++) nebel[i] = bit(i);
          } else if (altN > 0) {
            // Andere Rastergrösse (z. B. nach einer Erweiterung der Welt): umrechnen
            const altZelle = (2 * altW) / altN;
            for (let j = 0; j < N; j++) {
              for (let i = 0; i < N; i++) {
                const x = -W + (i + 0.5) * zelle, z = -W + (j + 0.5) * zelle;
                const ai = Math.floor((x + altW) / altZelle), aj = Math.floor((z + altW) / altZelle);
                if (ai >= 0 && aj >= 0 && ai < altN && aj < altN) nebel[j * N + i] = bit(aj * altN + ai);
              }
            }
          }
        } catch (e) {
          console.warn('Kartennebel konnte nicht geladen werden, die Karte startet neu.', e);
        }
      }
      for (const t of truhen) {
        t.offen = !!st.truhen[t.id];
        t.mesh.geometry = t.offen ? geoOffen : geoZu;
      }
      karte.dorfAufdecken();
      nebelGeaendert = true;
    },
    speichern(st) {
      const bytes = new Uint8Array(Math.ceil((N * N) / 8));
      for (let i = 0; i < N * N; i++) if (nebel[i]) bytes[i >> 3] |= 1 << (i & 7);
      let s = '';
      for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      st.nebel = { n: N, groesse: W, daten: btoa(s) };
    },
    update(dt) {
      karte._t = (karte._t || 0) - dt;
      if (karte._t <= 0) {
        karte._t = 0.2;
        const p = G.spieler.pos;
        aufdecken(p.x, p.z, CONFIG.karte.aufdeckRadius);
        for (const t of truhen) t.mesh.visible = Math.hypot(t.x - p.x, t.z - p.z) < 200;
      }
      karte._z = (karte._z || 0) - dt;
      if (karte._z <= 0) {
        karte._z = 1 / 15;
        zeichneMini();
        if (offen) zeichneGross();
      }
    },
  };
  return karte;
}
