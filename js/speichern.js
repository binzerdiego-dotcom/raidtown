// Laden, Speichern, Export und Import. Jeder Spielstand hat eine Versionsnummer.
// Ältere oder unvollständige Spielstände werden beim Laden ergänzt, nie verworfen.
import { CONFIG, ROHSTOFFE } from './config.js';
import { alleBurgen } from './regions.js';

const PRAEFIX = 'RAIDTOWN:';

export function standardZustand() {
  const jetzt = Date.now();
  return {
    version: CONFIG.version,
    gespeichertUm: jetzt,
    produziertBis: jetzt,
    rohstoffe: { ...CONFIG.start },
    gebaeude: [{ id: 1, typ: 'rathaus', stufe: 1, zielStufe: 1, gx: -1, gz: -1, rot: 0, bauEnde: 0 }],
    naechsteId: 2,
    grundstueck: 0,
    armee: Object.fromEntries(Object.keys(CONFIG.truppen).map((t) => [t, 0])),
    ausbildung: [],
    burgen: {},
    truhen: {},
    lager: {},
    nebel: null,
    spieler: { x: 0, z: 8, blick: Math.PI, kameraYaw: 0 },
    tutorial: 0,
    gesammelt: { holz: 0, stein: 0, nahrung: 0, gold: 0 },
    zeit: CONFIG.welt.startZeit,
    statistik: {},
    held: { stufe: 1, ep: 0 },
    aufgaben: {},
    ueberfall: { naechte: 0, unterwegs: {} }, // unterwegs: Beute, die Banditen gerade wegtragen
    wegpunkt: null,
  };
}

// Schritte von einer Version zur nächsten. Bei einer neuen Version hier einen Eintrag ergänzen:
// MIGRATIONEN[2] = (d) => { ...d auf Version 3 bringen...; d.version = 3; return d; };
const MIGRATIONEN = {
  // Version 0 = Spielstand ohne Versionsnummer (von Hand bearbeitet oder unvollständig).
  0: (d) => {
    d.version = 1;
    return d;
  },
  // Version 2: Heldenstufe, Aufgaben, Überfälle, Wegpunkt. Schon eroberte Burgen zählen als Erfahrung.
  1: (d) => {
    let ep = 0;
    for (const b of alleBurgen()) if (d.burgen?.[b.id]?.erobert) ep += b.stufe * CONFIG.held.epProBurgstufe * 2;
    d.held = heldAusEp(ep);
    d.aufgaben = {};
    d.ueberfall = { naechte: 0 };
    d.wegpunkt = null;
    d.version = 2;
    return d;
  },
  // Version 3: Heilerin, Ruhm und Ausbau je Burg, laufender Überfall. Alles Neue beginnt bei null.
  2: (d) => {
    d.version = 3;
    return d;
  },
};

// Erfahrung, die von dieser Heldenstufe zur nächsten nötig ist
export function epFuerStufe(stufe) {
  return Math.round(CONFIG.held.epBasis * Math.pow(CONFIG.held.epFaktor, stufe - 1));
}

function heldAusEp(ep) {
  let stufe = 1;
  while (stufe < CONFIG.held.maxStufe && ep >= epFuerStufe(stufe)) { ep -= epFuerStufe(stufe); stufe++; }
  return { stufe, ep: stufe >= CONFIG.held.maxStufe ? 0 : ep };
}

const istObjekt = (v) => v && typeof v === 'object' && !Array.isArray(v);
const zahlOder = (v, std) => (Number.isFinite(Number(v)) ? Number(v) : std);

export function migriere(eingabe) {
  if (!istObjekt(eingabe)) throw new Error('Das ist kein gültiger Spielstand.');
  let d = JSON.parse(JSON.stringify(eingabe));
  let v = Number.isInteger(d.version) ? d.version : 0;
  if (v > CONFIG.version) throw new Error('Dieser Spielstand stammt aus einer neueren Version von Raidtown.');
  while (v < CONFIG.version) {
    const schritt = MIGRATIONEN[v];
    if (!schritt) throw new Error(`Spielstand-Version ${v} wird nicht unterstützt.`);
    d = schritt(d);
    v = d.version;
  }
  return ergaenze(d);
}

// Ein Überfall, der beim Speichern gerade lief. Unbrauchbares ergibt null, dann kommt die Beute einfach zurück.
function laufenderUeberfall(l) {
  if (!istObjekt(l) || !['warnung', 'kampf'].includes(l.phase)) return null;
  const x = Number(l.start?.x), z = Number(l.start?.z);
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) > 200) return null;
  const typ = (t) => (CONFIG.gegner[t] ? t : 'bandit');
  const beute = (b) => {
    if (!istObjekt(b)) return null;
    const erg = {};
    for (const r of ROHSTOFFE) {
      const n = Math.min(1e9, Math.floor(zahlOder(b[r], 0)));
      if (n > 0) erg[r] = n;
    }
    return erg;
  };
  const liste = (v) => (Array.isArray(v) ? v.filter(istObjekt).slice(0, 80) : []);
  return {
    phase: l.phase,
    timer: Math.max(-60, Math.min(600, zahlOder(l.timer, 0))),
    start: { x, z },
    gestohlen: Math.max(0, Math.min(1, zahlOder(l.gestohlen, 0))),
    entkommen: beute(l.entkommen) || {},
    kommen: liste(l.kommen).map((k) => ({ typ: typ(k.typ), in: Math.max(0, Math.min(120, zahlOder(k.in, 0))) })),
    banditen: liste(l.banditen).filter((b) => Number.isFinite(Number(b.x)) && Number.isFinite(Number(b.z))).map((b) => ({
      typ: typ(b.typ), x: Number(b.x), z: Number(b.z), leben: Math.max(1, zahlOder(b.leben, 1)),
      flieht: !!b.flieht, klau: Math.max(0, zahlOder(b.klau, 0)), draussen: !!b.draussen, beute: beute(b.beute),
    })),
    mauern: liste(l.mauern).map((m) => ({ id: Math.floor(zahlOder(m.id, 0)), leben: Math.max(0, zahlOder(m.leben, 0)) })),
  };
}

// Füllt fehlende Felder auf und entfernt Unbrauchbares
function ergaenze(d) {
  const std = standardZustand();
  const z = { ...std };
  z.version = CONFIG.version;
  z.gespeichertUm = zahlOder(d.gespeichertUm, std.gespeichertUm);
  z.produziertBis = zahlOder(d.produziertBis, z.gespeichertUm);

  z.rohstoffe = {};
  for (const r of ROHSTOFFE) z.rohstoffe[r] = Math.min(1e9, Math.max(0, zahlOder(d.rohstoffe?.[r], std.rohstoffe[r])));

  z.gebaeude = [];
  let maxId = 0;
  const ids = new Set();
  if (Array.isArray(d.gebaeude)) {
    for (const b of d.gebaeude) {
      if (!istObjekt(b) || !CONFIG.gebaeude[b.typ]) continue;
      let id = Math.floor(zahlOder(b.id, 0));
      if (id <= 0 || ids.has(id)) id = 0;
      const stufe = Math.max(0, Math.min(5, Math.floor(zahlOder(b.stufe, 1))));
      const g = {
        id,
        typ: b.typ,
        stufe,
        zielStufe: Math.max(1, Math.min(5, Math.floor(zahlOder(b.zielStufe, Math.max(1, stufe))))),
        gx: Math.floor(zahlOder(b.gx, 0)),
        gz: Math.floor(zahlOder(b.gz, 0)),
        rot: ((Math.floor(zahlOder(b.rot, 0)) % 4) + 4) % 4,
        bauEnde: Math.max(0, zahlOder(b.bauEnde, 0)),
      };
      if (g.stufe === 0 && !g.bauEnde) g.bauEnde = Date.now();
      if (g.bauEnde && g.zielStufe <= g.stufe) g.zielStufe = Math.min(5, g.stufe + 1);
      if (g.bauEnde && g.stufe >= 5) g.bauEnde = 0;
      if (id) { ids.add(id); maxId = Math.max(maxId, id); }
      z.gebaeude.push(g);
    }
  }
  for (const g of z.gebaeude) if (!g.id) { g.id = ++maxId; ids.add(g.id); }
  // Höchstens ein Rathaus
  let rathausGesehen = false;
  z.gebaeude = z.gebaeude.filter((g) => {
    if (g.typ !== 'rathaus') return true;
    if (rathausGesehen) return false;
    rathausGesehen = true;
    return true;
  });
  z.naechsteId = Math.max(maxId + 1, Math.floor(zahlOder(d.naechsteId, 0)));

  z.grundstueck = Math.max(0, Math.min(CONFIG.dorf.grundstueck.length - 1, Math.floor(zahlOder(d.grundstueck, 0))));

  z.armee = {};
  for (const t of Object.keys(CONFIG.truppen)) z.armee[t] = Math.max(0, Math.floor(zahlOder(d.armee?.[t], 0)));

  z.ausbildung = Array.isArray(d.ausbildung)
    ? d.ausbildung.filter((a) => istObjekt(a) && CONFIG.truppen[a.typ]).map((a) => ({ typ: a.typ, ende: zahlOder(a.ende, Date.now()) })).slice(0, CONFIG.ausbildung.schlange)
    : [];

  // Unbekannte Burg-IDs bleiben erhalten (z. B. falls ein Gebiet später wieder dazukommt)
  z.burgen = {};
  if (istObjekt(d.burgen)) {
    for (const [id, s] of Object.entries(d.burgen)) {
      if (!istObjekt(s)) continue;
      z.burgen[id] = { entdeckt: !!s.entdeckt, erobert: !!s.erobert };
      const ruhm = Math.max(0, Math.min(9999, Math.floor(zahlOder(s.ruhm, 0))));
      const ausbau = Math.max(0, Math.min(CONFIG.burgAusbau.max, Math.floor(zahlOder(s.ausbau, 0))));
      if (ruhm) z.burgen[id].ruhm = ruhm;
      if (ausbau) z.burgen[id].ausbau = ausbau;
    }
  }
  z.truhen = {};
  if (istObjekt(d.truhen)) for (const [id, v] of Object.entries(d.truhen)) if (v) z.truhen[id] = true;
  z.lager = {};
  if (istObjekt(d.lager)) for (const [id, v] of Object.entries(d.lager)) if (Number.isFinite(Number(v))) z.lager[id] = Number(v);

  z.nebel = istObjekt(d.nebel) && typeof d.nebel.daten === 'string' ? { n: zahlOder(d.nebel.n, 0), groesse: zahlOder(d.nebel.groesse, 0), daten: d.nebel.daten } : null;

  z.spieler = {
    x: zahlOder(d.spieler?.x, std.spieler.x),
    z: zahlOder(d.spieler?.z, std.spieler.z),
    blick: zahlOder(d.spieler?.blick, std.spieler.blick),
    kameraYaw: zahlOder(d.spieler?.kameraYaw, 0),
  };
  z.tutorial = Math.max(0, Math.min(CONFIG.tutorial.length, Math.floor(zahlOder(d.tutorial, 0))));
  z.gesammelt = {};
  for (const r of ROHSTOFFE) z.gesammelt[r] = Math.max(0, zahlOder(d.gesammelt?.[r], 0));
  z.zeit = ((zahlOder(d.zeit, std.zeit) % 1) + 1) % 1;
  z.statistik = istObjekt(d.statistik) ? { ...d.statistik } : {};
  z.held = {
    stufe: Math.max(1, Math.min(CONFIG.held.maxStufe, Math.floor(zahlOder(d.held?.stufe, 1)))),
    ep: Math.max(0, zahlOder(d.held?.ep, 0)),
  };
  // Unbekannte Aufgaben bleiben erhalten, genau wie unbekannte Burgen
  z.aufgaben = {};
  if (istObjekt(d.aufgaben)) for (const [id, v] of Object.entries(d.aufgaben)) if (v) z.aufgaben[id] = true;
  z.ueberfall = { naechte: Math.max(0, Math.floor(zahlOder(d.ueberfall?.naechte, 0))), unterwegs: {} };
  for (const r of ROHSTOFFE) {
    const n = Math.min(1e9, Math.floor(zahlOder(d.ueberfall?.unterwegs?.[r], 0)));
    if (n > 0) z.ueberfall.unterwegs[r] = n;
  }
  const laufend = laufenderUeberfall(d.ueberfall?.laufend);
  if (laufend) z.ueberfall.laufend = laufend;
  z.wegpunkt = istObjekt(d.wegpunkt) && Number.isFinite(d.wegpunkt.x) && Number.isFinite(d.wegpunkt.z) ? { x: d.wegpunkt.x, z: d.wegpunkt.z } : null;
  return z;
}

export function erstelleSpeicher() {
  const schluessel = CONFIG.speicherSchluessel;
  const lesbar = (text) => {
    try {
      return migriere(JSON.parse(text));
    } catch (e) {
      return null;
    }
  };
  return {
    hatSpielstand() {
      try {
        return !!localStorage.getItem(schluessel);
      } catch (e) {
        return false;
      }
    },
    laden() {
      try {
        const text = localStorage.getItem(schluessel);
        if (!text) return null;
        return migriere(JSON.parse(text));
      } catch (e) {
        console.warn('Spielstand konnte nicht geladen werden:', e);
        return null;
      }
    },
    speichern(zustand) {
      try {
        zustand.version = CONFIG.version;
        zustand.gespeichertUm = Date.now();
        localStorage.setItem(schluessel, JSON.stringify(zustand));
        return true;
      } catch (e) {
        console.warn('Spielstand konnte nicht gespeichert werden:', e);
        return false;
      }
    },
    sichern() {
      try {
        const alt = localStorage.getItem(schluessel);
        // Ein beschädigter Spielstand darf eine gute Sicherung nicht ersetzen
        if (alt && lesbar(alt)) localStorage.setItem(schluessel + '_sicherung', alt);
      } catch (e) {
        console.warn('Sicherung nicht möglich:', e);
      }
    },
    // Der Spielstand aus der Sicherung oder null
    sicherung() {
      try {
        const text = localStorage.getItem(schluessel + '_sicherung');
        return text ? lesbar(text) : null;
      } catch (e) {
        return null;
      }
    },
    exportieren(zustand) {
      const json = JSON.stringify({ ...zustand, version: CONFIG.version, gespeichertUm: Date.now() });
      const bytes = new TextEncoder().encode(json);
      let s = '';
      for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return PRAEFIX + btoa(s);
    },
    importieren(text) {
      text = (text || '').trim();
      if (!text) throw new Error('Bitte zuerst einen Spielstand einfügen.');
      let json;
      if (text.startsWith(PRAEFIX)) {
        let roh;
        try {
          roh = atob(text.slice(PRAEFIX.length).replace(/\s+/g, ''));
        } catch (e) {
          throw new Error('Der Text ist beschädigt (kein gültiges Base64).');
        }
        const bytes = new Uint8Array(roh.length);
        for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
        json = new TextDecoder().decode(bytes);
      } else {
        json = text;
      }
      let daten;
      try {
        daten = JSON.parse(json);
      } catch (e) {
        throw new Error('Der Text ist kein Raidtown-Spielstand.');
      }
      return migriere(daten);
    },
  };
}

export function ladeEinstellungen() {
  const std = { lautstaerke: 0.8, musik: 0.5, qualitaet: 'mittel', kamera: 1, ueberfaelle: true, wackeln: true, autoAufloesung: true, fps: false };
  try {
    const t = localStorage.getItem(CONFIG.einstellungenSchluessel);
    if (!t) return std;
    const d = JSON.parse(t);
    return {
      lautstaerke: Math.max(0, Math.min(1, zahlOder(d.lautstaerke, std.lautstaerke))),
      musik: Math.max(0, Math.min(1, zahlOder(d.musik, std.musik))),
      qualitaet: ['niedrig', 'mittel', 'hoch'].includes(d.qualitaet) ? d.qualitaet : std.qualitaet,
      kamera: Math.max(0.2, Math.min(3, zahlOder(d.kamera, std.kamera))),
      ueberfaelle: d.ueberfaelle !== false,
      wackeln: d.wackeln !== false,
      autoAufloesung: d.autoAufloesung !== false,
      fps: d.fps === true,
    };
  } catch (e) {
    return std;
  }
}

export function speichereEinstellungen(e) {
  try {
    localStorage.setItem(CONFIG.einstellungenSchluessel, JSON.stringify(e));
  } catch (err) {
    console.warn('Einstellungen konnten nicht gespeichert werden:', err);
  }
}
