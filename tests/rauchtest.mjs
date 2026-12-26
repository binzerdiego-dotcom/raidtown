// Rauchtest: startet das Spiel in Chromium und prüft die wichtigsten Abläufe.
// Aufruf: node tests/rauchtest.mjs        (braucht "npm install playwright", siehe README)
// Ohne Internet: THREE_LOKAL=/pfad/zu/three.module.js node tests/rauchtest.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

async function ladePlaywright() {
  try {
    return await import('playwright');
  } catch (e) {
    // Global installiert (zum Beispiel in einer Cloud-Umgebung)
    const require = createRequire(import.meta.url);
    for (const ort of [process.env.PLAYWRIGHT_PFAD, '/opt/node-tools/node_modules/playwright'].filter(Boolean)) {
      try { return require(ort); } catch (err) { /* nächster Ort */ }
    }
    throw new Error('Playwright fehlt. Bitte zuerst "npm install playwright" und "npx playwright install chromium" ausführen.');
  }
}

function starteServer() {
  const server = http.createServer((req, res) => {
    const datei = path.join(WURZEL, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!datei.startsWith(WURZEL) || !fs.existsSync(datei) || fs.statSync(datei).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'content-type': TYPEN[path.extname(datei)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(datei).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

const fehler = [];
const ergebnisse = [];
let seite;

async function schritt(name, fn) {
  const vorher = fehler.length;
  try {
    await fn();
    if (fehler.length > vorher) throw new Error(`Fehler in der Konsole: ${fehler.slice(vorher).join(' | ')}`);
    ergebnisse.push([true, name]);
    console.log(`  ok    ${name}`);
  } catch (e) {
    ergebnisse.push([false, name]);
    console.log(`  FEHLT ${name}\n        ${e.message}`);
  }
}

function erwarte(bedingung, text) {
  if (!bedingung) throw new Error(text);
}

// Lässt das Spiel eine Weile laufen. Im Software-Rendering sind Bilder langsam, deshalb zählt die Spielzeit.
async function spiele(sekunden) {
  const bis = await seite.evaluate((s) => window.__G.zeitGesamt + s, sekunden);
  await seite.waitForFunction((b) => window.__G.zeitGesamt >= b, bis, { timeout: 240000, polling: 100 });
}

const neuLaden = async () => {
  await seite.reload();
  await seite.waitForFunction(() => window.__G && window.__G.modus === 'menue', null, { timeout: 120000 });
};
const fortsetzen = async () => {
  await seite.click('#mFortsetzen');
  await seite.waitForFunction(() => window.__G.modus === 'spiel');
};

async function main() {
  const { chromium } = await ladePlaywright();
  const server = await starteServer();
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const kontext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  seite = await kontext.newPage();
  const lokal = process.env.THREE_LOKAL;
  if (lokal) {
    await seite.route('**/three.module.js', (r) => r.fulfill({ path: lokal, contentType: 'text/javascript' }));
  }
  seite.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  seite.on('pageerror', (e) => fehler.push(String(e.message || e)));

  console.log('Rauchtest Raidtown');
  await seite.goto(url);

  await schritt('Startmenü erscheint', async () => {
    await seite.waitForFunction(() => window.__G && window.__G.modus === 'menue', null, { timeout: 120000 });
    erwarte(await seite.isVisible('#startMenue'), 'Startmenü ist nicht sichtbar');
  });

  await schritt('Neues Spiel läuft', async () => {
    await seite.click('#mNeu');
    await seite.waitForFunction(() => window.__G.modus === 'spiel');
    await spiele(1.5);
    const z = await seite.evaluate(() => ({ holz: window.__G.state.rohstoffe.holz, v: window.__G.state.version }));
    erwarte(z.holz >= 0 && z.v >= 2, 'Spielzustand unvollständig');
  });

  await schritt('Bauen, Truppe ausbilden, speichern', async () => {
    const z = await seite.evaluate(() => {
      const G = window.__G;
      for (const r of Object.keys(G.state.rohstoffe)) G.state.rohstoffe[r] = 5000;
      G.state.gebaeude.push({ id: G.state.naechsteId++, typ: 'kaserne', stufe: 1, zielStufe: 1, gx: 5, gz: 5, rot: 0, bauEnde: 0 });
      G.state.gebaeude.push({ id: G.state.naechsteId++, typ: 'haus', stufe: 1, zielStufe: 1, gx: -6, gz: 4, rot: 0, bauEnde: 0 });
      G.dorf.laden(G.state);
      G.kampf.ausbilden('schwert', 2);
      for (const a of G.state.ausbildung) a.ende = Date.now();
      return G.state.ausbildung.length;
    });
    erwarte(z === 2, 'Ausbildung wurde nicht angenommen');
    await spiele(0.5);
    const d = await seite.evaluate(() => ({ n: window.__G.state.armee.schwert, t: window.__G.kampf.truppen.length, ok: window.__G.speichern() }));
    erwarte(d.n === 2 && d.t === 2, `Truppen fehlen (${d.n}, ${d.t})`);
    erwarte(d.ok, 'Speichern schlug fehl');
  });

  await schritt('Neuladen und Fortsetzen', async () => {
    await neuLaden();
    await fortsetzen();
    await spiele(0.5);
    const n = await seite.evaluate(() => window.__G.kampf.truppen.length);
    erwarte(n === 2, `Truppen nach dem Laden: ${n}`);
  });

  await schritt('Burg erobern', async () => {
    const d = await seite.evaluate(() => {
      const G = window.__G, b = G.kampf.burgen[0];
      G.spieler.teleport(b.tor.pos.x + b.f.x * 6, b.tor.pos.z + b.f.z * 6);
      G.kampf.truppenHolen();
      G.kampf.starteAngriff(b);
      b.tor.treffen(1e6);
      for (const w of [...b.wachen, ...b.turmSchuetzen]) w.treffen(1e6, null);
      b.boss.treffen(1e6, null);
      return { erobert: b.erobert, im: !!G.kampf.aktiveBurg };
    });
    erwarte(d.erobert && !d.im, 'Burg wurde nicht erobert');
    await spiele(1);
  });

  await schritt('Überfall übersteht das Neuladen', async () => {
    await seite.evaluate(() => {
      const G = window.__G;
      G.spieler.teleport(1.5, 9);
      G.kampf.truppenHolen();
      G.ueberfall.starte();
    });
    await seite.waitForFunction(() => window.__G.ueberfall.phase === 'warnung');
    await seite.evaluate(() => window.__G.ueberfall.ueberspringeWarnung());
    await seite.waitForFunction(() => window.__G.ueberfall.phase === 'kampf' && window.__G.ueberfall.banditen.length >= 3, null, { timeout: 120000 });
    const vorher = await seite.evaluate(() => { window.__G.speichern(); return window.__G.ueberfall.banditen.filter((e) => !e.tot).length; });
    await neuLaden();
    await fortsetzen();
    const d = await seite.evaluate(() => ({ phase: window.__G.ueberfall.phase, n: window.__G.ueberfall.banditen.length }));
    erwarte(d.phase === 'kampf', `Phase nach dem Laden: ${d.phase}`);
    erwarte(d.n === vorher, `Banditen nach dem Laden: ${d.n} statt ${vorher}`);
    await seite.evaluate(() => { for (const e of [...window.__G.ueberfall.banditen]) e.treffen(1e6, null); });
    await seite.waitForFunction(() => window.__G.ueberfall.phase === 'ruhe', null, { timeout: 120000 });
  });

  await schritt('Herausforderung an eigener Burg', async () => {
    const d = await seite.evaluate(() => {
      const G = window.__G, b = G.kampf.burgen[0];
      G.spieler.teleport(b.tor.pos.x + b.f.x * 6, b.tor.pos.z + b.f.z * 6);
      G.kampf.truppenHolen();
      G.kampf.fordereHeraus(b);
      const aktiv = !!G.kampf.aktiveBurg && !!b.boss;
      b.tor.treffen(1e6);
      b.boss.treffen(1e6, null);
      return { aktiv, ruhm: G.state.burgen[b.id].ruhm, erobert: b.erobert };
    });
    erwarte(d.aktiv, 'Herausforderung startete nicht');
    erwarte(d.ruhm === 1 && d.erobert, `Ruhm ${d.ruhm}, erobert ${d.erobert}`);
    await spiele(1);
  });

  await schritt('Export und Import', async () => {
    const d = await seite.evaluate(() => {
      const G = window.__G;
      const text = G.speicher.exportieren(G.state);
      const z = G.speicher.importieren(text);
      return { gleich: JSON.stringify(z.gebaeude) === JSON.stringify(G.state.gebaeude), ruhm: Object.values(z.burgen).some((b) => b.ruhm === 1) };
    });
    erwarte(d.gleich && d.ruhm, 'Import weicht vom Export ab');
  });

  await schritt('Spielstand aus Version 1', async () => {
    await seite.evaluate((schluessel) => {
      window.__G.modus = 'laden'; // sonst überschreibt das Speichern beim Verlassen der Seite den Test-Spielstand
      localStorage.setItem(schluessel, JSON.stringify({
        version: 1, rohstoffe: { holz: 100, stein: 50, nahrung: 80, gold: 40 },
        gebaeude: [{ id: 1, typ: 'rathaus', stufe: 2, zielStufe: 2, gx: -1, gz: -1, rot: 0, bauEnde: 0 }, { id: 2, typ: 'haus', stufe: 1, zielStufe: 1, gx: 4, gz: 4, rot: 0, bauEnde: 0 }],
        armee: { schwert: 1 }, burgen: { moosburg: { entdeckt: true, erobert: true } }, tutorial: 5,
      }));
    }, 'raidtown_spielstand');
    await neuLaden();
    await fortsetzen();
    await spiele(0.5);
    const d = await seite.evaluate(() => ({ v: window.__G.state.version, held: window.__G.state.held.stufe, g: window.__G.state.gebaeude.length }));
    erwarte(d.g === 2 && d.held >= 2 && d.v === 3, `Alter Spielstand wurde nicht richtig übernommen (${JSON.stringify(d)})`);
  });

  await schritt('Kaputter Spielstand', async () => {
    await seite.evaluate((schluessel) => { window.__G.modus = 'laden'; localStorage.setItem(schluessel, '{kaputt'); }, 'raidtown_spielstand');
    fehler.length = 0;
    await neuLaden();
    erwarte(await seite.isDisabled('#mFortsetzen'), 'Fortsetzen müsste gesperrt sein');
    await seite.click('#mNeu');
    await seite.click('#dialog button.gross, #dialog button');
    await seite.waitForFunction(() => window.__G.modus === 'spiel');
    await spiele(0.5);
  });

  await browser.close();
  server.close();
  const fehlend = ergebnisse.filter((e) => !e[0]).length;
  console.log(fehlend ? `\n${fehlend} von ${ergebnisse.length} Schritten fehlgeschlagen.` : `\nAlle ${ergebnisse.length} Schritte bestanden.`);
  process.exit(fehlend ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
