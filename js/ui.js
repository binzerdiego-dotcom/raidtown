// Menüs, Anzeigen, Fenster, Meldungen, Tutorial-Anzeige und Tastenkürzel.
import * as THREE from 'three';
import { CONFIG, ROHSTOFFE, ROHSTOFF_SYMBOL, ROHSTOFF_NAME } from './config.js';
import { zahl, el } from './hilfe.js';
import { speichereEinstellungen } from './speichern.js';

const $ = (id) => document.getElementById(id);

export function erstelleUI(G) {
  const ui = {};
  const hud = $('hud');
  const panel = $('panel');
  const panelInhalt = $('panelInhalt');
  const dialog = $('dialog');
  const overlay = $('overlay');
  const octx = overlay.getContext('2d');
  let panelFuell = null;
  let panelTick = null;
  let panelTitel = '';
  let tickTimer = 0;
  let hudTimer = 0;
  const schwebe = [];
  const projektion = new THREE.Vector3();

  // ------------------------------------------------------------ Rohstoffleiste
  const rohEl = {};
  for (const r of ROHSTOFFE) {
    const e = el('div', 'rohstoff');
    e.title = ROHSTOFF_NAME[r];
    $('rohstoffe').append(e);
    rohEl[r] = { el: e, alt: -1 };
  }
  const einwohnerEl = el('div', 'rohstoff');
  einwohnerEl.title = 'Einwohner (Truppenplätze)';
  $('rohstoffe').append(einwohnerEl);

  ui.blitzRohstoff = (r) => {
    const e = rohEl[r]?.el;
    if (!e) return;
    e.classList.add('plus');
    setTimeout(() => e.classList.remove('plus'), 350);
  };

  function aktualisiereHud() {
    const kap = G.dorf.lagerKapazitaet();
    for (const r of ROHSTOFFE) {
      const w = Math.floor(G.state.rohstoffe[r]);
      const o = rohEl[r];
      if (o.alt !== w || o.kap !== kap) {
        o.el.innerHTML = `${ROHSTOFF_SYMBOL[r]} ${zahl(w)}<span class="kap"> / ${zahl(kap)}</span>`;
        o.el.classList.toggle('voll', w >= kap);
        o.alt = w;
        o.kap = kap;
      }
    }
    einwohnerEl.textContent = `👥 ${G.kampf.belegt()} / ${G.dorf.einwohner()}`;

    const sp = G.spieler;
    $('lebenFuell').style.width = `${(sp.leben / sp.maxLeben) * 100}%`;
    $('lebenText').textContent = `❤️ ${Math.ceil(sp.leben)} / ${sp.maxLeben}`;
    const teile = [];
    for (const typ of Object.keys(CONFIG.truppen)) {
      const n = G.state.armee[typ] || 0;
      if (n) teile.push(`${CONFIG.truppen[typ].symbol} ${n}`);
    }
    if (G.state.ausbildung.length) teile.push(`⏳ ${G.state.ausbildung.length}`);
    $('armee').textContent = teile.length ? `Trupp: ${teile.join('  ')}` : G.dorf.kaserneStufe() > 0 ? 'Keine Truppen. Bilde welche in der Kaserne aus.' : 'Noch keine Truppen. Baue eine Kaserne.';

    const g = G.welt.gebietAn(sp.pos.x, sp.pos.z);
    $('gebietName').textContent = g.name;
    const t = G.welt.zeit;
    const stunden = Math.floor(t * 24), minuten = Math.floor((t * 24 * 60) % 60);
    $('uhr').textContent = `${G.welt.tageslicht > 0.5 ? '☀️' : '🌙'} ${String(stunden).padStart(2, '0')}:${String(Math.floor(minuten / 10) * 10).padStart(2, '0')}`;

    if (g.id !== ui._letztesGebiet && G.modus === 'spiel') {
      if (ui._letztesGebiet !== undefined && g.id !== 'meer') ui.toast(`${g.id === 'dorf' ? '🏘️' : '🧭'} ${g.name}`, 2);
      ui._letztesGebiet = g.id;
    }
    ui.aktualisiereAufgabe();
  }

  // ------------------------------------------------------------ Aufgabe und Tutorial
  ui.aktualisiereAufgabe = () => {
    const st = G.state;
    const schritte = CONFIG.tutorial;
    let titel, text, hinweis;
    if (st.tutorial < schritte.length) {
      const s = schritte[st.tutorial];
      titel = `Aufgabe ${st.tutorial + 1} / ${schritte.length}`;
      text = s.text;
      if (s.id === 'holz') text += ` (${Math.min(s.ziel, Math.floor(st.gesammelt.holz))} / ${s.ziel})`;
      hinweis = G.istMobil ? s.textMobil : s.textPc;
    } else {
      ({ titel, text, hinweis } = G.auftraege.anzeige());
    }
    if ($('aufgabeTitel').textContent !== titel) $('aufgabeTitel').textContent = titel;
    if ($('aufgabeText').textContent !== text) $('aufgabeText').textContent = text;
    if ($('aufgabeHinweis').textContent !== hinweis) $('aufgabeHinweis').textContent = hinweis;
  };

  ui.aufgabeErledigt = () => {
    const a = $('aufgabe');
    a.classList.remove('erledigt');
    void a.offsetWidth;
    a.classList.add('erledigt');
  };

  // ------------------------------------------------------------ Meldungen
  ui.toast = (text, sek = 3) => {
    const t = el('div', 'toast', text);
    $('toasts').append(t);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(() => t.classList.add('weg'), sek * 1000);
    setTimeout(() => t.remove(), sek * 1000 + 450);
  };

  let gmTimer = null;
  ui.grosseMeldung = (titel, text) => {
    const g = $('grosseMeldung');
    $('gmTitel').textContent = titel;
    $('gmText').textContent = text || '';
    g.classList.remove('versteckt');
    g.style.animation = 'none';
    void g.offsetWidth;
    g.style.animation = '';
    clearTimeout(gmTimer);
    gmTimer = setTimeout(() => g.classList.add('versteckt'), 4200);
  };

  ui.schwebeText = (x, y, z, text, farbe = '#fff') => {
    schwebe.push({ x, y, z, text, farbe, t: 0 });
    if (schwebe.length > 40) schwebe.shift();
  };

  ui.schadenBlitz = () => {
    const b = $('blitz');
    b.classList.add('an');
    setTimeout(() => b.classList.remove('an'), 90);
  };

  ui.zeigeFortschritt = (f) => {
    const box = $('fortschritt');
    if (f === null || f === undefined) { box.classList.add('versteckt'); return; }
    box.classList.remove('versteckt');
    $('fortschrittFuell').style.width = `${Math.min(100, f * 100)}%`;
  };

  ui.kampfInfo = (text) => {
    const k = $('kampfInfo');
    if (!text) { k.classList.add('versteckt'); return; }
    k.classList.remove('versteckt');
    if (k.textContent !== text) k.textContent = text;
  };

  ui.zeigeBefehl = (b) => {
    for (const k of document.querySelectorAll('#befehle button')) k.classList.toggle('aktiv', k.dataset.befehl === b);
  };

  ui.zeigeHinweis = (inter) => {
    const h = $('hinweis');
    const ma = $('mobilAktion');
    if (!inter || ui.blockiert() || G.dorf.bauModus) {
      h.classList.add('versteckt');
      ma.classList.remove('leuchten');
      return;
    }
    h.classList.remove('versteckt');
    const html = G.istMobil ? `<span class="taste">✋</span>${inter.text}` : `<span class="taste">E</span>${inter.text}`;
    if (h.innerHTML !== html) h.innerHTML = html;
    ma.classList.add('leuchten');
  };

  // ------------------------------------------------------------ Panel
  ui.oeffnePanel = (titel, fuell) => {
    G.spieler.loeseZeiger();
    panelTitel = titel;
    panelFuell = fuell;
    $('panelTitel').textContent = titel;
    panel.classList.remove('versteckt');
    ui.panelNeu(true);
    G.sound.spiele('klick');
  };
  ui.panelNeu = (erzwingen) => {
    if (!panelFuell || (panel.classList.contains('versteckt') && !erzwingen)) return;
    const scroll = panelInhalt.scrollTop;
    panelInhalt.innerHTML = '';
    panelTick = panelFuell(panelInhalt) || null;
    panelInhalt.scrollTop = scroll;
  };
  ui.schliessePanel = () => {
    panel.classList.add('versteckt');
    panelFuell = null;
    panelTick = null;
  };
  ui.panelOffen = () => !panel.classList.contains('versteckt');
  $('panelZu').addEventListener('click', () => ui.schliessePanel());

  // ------------------------------------------------------------ Dialoge
  function oeffneDialog(titel, fuell) {
    G.spieler.loeseZeiger();
    $('dialogTitel').textContent = titel;
    const inhalt = $('dialogInhalt');
    inhalt.innerHTML = '';
    fuell(inhalt);
    dialog.classList.remove('versteckt');
  }
  function schliesseDialog() {
    dialog.classList.add('versteckt');
  }
  ui.dialogOffen = () => !dialog.classList.contains('versteckt');

  ui.bestaetige = (text, jaFn, jaText = 'Ja') => {
    oeffneDialog('Bist du sicher?', (box) => {
      box.append(el('p', '', text));
      const r = el('div', 'knopfReihe');
      const ja = el('button', 'gross', jaText);
      ja.addEventListener('click', () => { schliesseDialog(); jaFn(); });
      const nein = el('button', '', 'Abbrechen');
      nein.addEventListener('click', schliesseDialog);
      r.append(ja, nein);
      box.append(r);
    });
  };

  ui.einstellungen = () => {
    oeffneDialog('Einstellungen', (box) => {
      const e = G.einstellungen;
      const regler = (label, wert, min, max, schritt, setze, anzeigen) => {
        const w = el('label', 'einstellung');
        const titel = el('span', '', `${label}: ${anzeigen(wert)}`);
        const inp = el('input');
        inp.type = 'range'; inp.min = min; inp.max = max; inp.step = schritt; inp.value = wert;
        inp.addEventListener('input', () => {
          const v = Number(inp.value);
          titel.textContent = `${label}: ${anzeigen(v)}`;
          setze(v);
          speichereEinstellungen(G.einstellungen);
        });
        w.append(titel, inp);
        box.append(w);
      };
      regler('Lautstärke', e.lautstaerke, 0, 1, 0.05, (v) => { e.lautstaerke = v; G.sound.setzeLautstaerke(); }, (v) => `${Math.round(v * 100)} %`);
      regler('Musik', e.musik, 0, 1, 0.05, (v) => { e.musik = v; G.sound.setzeLautstaerke(); }, (v) => `${Math.round(v * 100)} %`);
      regler('Kameraempfindlichkeit', e.kamera, 0.2, 3, 0.1, (v) => { e.kamera = v; }, (v) => `${v.toFixed(1)}×`);
      const q = el('label', 'einstellung');
      q.append(el('span', '', 'Grafikqualität'));
      const sel = el('select');
      for (const [w, t] of [['niedrig', 'Niedrig (schnell, für Handys)'], ['mittel', 'Mittel'], ['hoch', 'Hoch (Schatten, mehr Gras, weite Sicht)']]) {
        const o = el('option', '', t);
        o.value = w;
        if (e.qualitaet === w) o.selected = true;
        sel.append(o);
      }
      sel.addEventListener('change', () => {
        e.qualitaet = sel.value;
        G.setzeQualitaet(sel.value);
        speichereEinstellungen(e);
      });
      q.append(sel);
      box.append(q);
      const ueb = el('label', 'einstellung');
      ueb.append(el('span', '', 'Überfälle aufs Dorf'));
      const uebSel = el('select');
      for (const [w, t] of [['an', 'An (Banditen greifen ab und zu an)'], ['aus', 'Aus (friedliches Dorf)']]) {
        const o = el('option', '', t);
        o.value = w;
        if ((w === 'an') === e.ueberfaelle) o.selected = true;
        uebSel.append(o);
      }
      uebSel.addEventListener('change', () => {
        e.ueberfaelle = uebSel.value === 'an';
        speichereEinstellungen(e);
        if (G.modus === 'pause') G.pruefeTutorial();
      });
      ueb.append(uebSel);
      box.append(ueb);
      const zu = el('button', 'gross', 'Fertig');
      zu.addEventListener('click', schliesseDialog);
      box.append(zu);
    });
  };

  ui.hilfe = () => {
    oeffneDialog('Steuerung', (box) => {
      const t = el('table', 'hilfeTabelle');
      const zeilen = G.istMobil
        ? [['Joystick', 'Linke Bildschirmhälfte: Finger auflegen und ziehen'], ['Kamera', 'Rechte Bildschirmhälfte wischen'], ['✋', 'Sammeln (gedrückt halten: gleich weitersammeln), Gebäude öffnen, Truhe öffnen'], ['⚔️', 'Angreifen (gedrückt halten)'], ['🏃', 'Rennen an/aus'], ['🔨', 'Baumenü'], ['🗺️', 'Karte. Auf eine Stelle tippen setzt den Wegweiser'], ['Befehle', 'Angreifen, Folgen, Rückzug in der Statusbox']]
        : [['W A S D', 'Laufen'], ['Shift', 'Rennen'], ['Maus', 'Kamera drehen (Klick ins Bild sperrt die Maus, rechte Maustaste geht auch)'], ['Mausrad', 'Zoomen'], ['E', 'Sammeln (gedrückt halten: gleich weitersammeln), Gebäude öffnen, Truhe öffnen, Burg ansehen'], ['F / Linksklick', 'Angreifen'], ['B', 'Baumenü'], ['R', 'Beim Bauen drehen'], ['M', 'Karte. Ein Klick auf die Karte setzt den Wegweiser'], ['1 / 2 / 3', 'Truppen: Angreifen, Folgen, Rückzug'], ['Esc', 'Menü, Fenster schliessen']];
      for (const [a, b] of zeilen) {
        const tr = el('tr');
        tr.append(el('td', '', a), el('td', '', b));
        t.append(tr);
      }
      box.append(t);
      box.append(el('p', 'klein', 'Ablauf: Rohstoffe sammeln → Gebäude bauen → Truppen ausbilden → Insel erkunden → Burg angreifen → Beute → ausbauen. Nach der ersten Burg überfallen Banditen ab und zu dein Dorf: Wachtürme schiessen auf sie, Mauern halten sie auf.'));
      const zu = el('button', 'gross', 'Verstanden');
      zu.addEventListener('click', schliesseDialog);
      box.append(zu);
    });
  };

  ui.exportDialog = () => {
    G.speichern();
    const text = G.speicher.exportieren(G.state);
    oeffneDialog('Spielstand exportieren', (box) => {
      box.append(el('p', 'klein', 'Kopiere diesen Text und bewahre ihn auf. Mit „Spielstand importieren“ lädst du ihn wieder, auch auf einem anderen Gerät.'));
      const ta = el('textarea');
      ta.value = text;
      ta.readOnly = true;
      box.append(ta);
      const info = el('div', 'klein', '');
      const r = el('div', 'knopfReihe');
      const kopie = el('button', 'gross', '📋 Kopieren');
      kopie.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(text);
          info.textContent = 'Kopiert!';
        } catch (e) {
          ta.select();
          try { document.execCommand('copy'); info.textContent = 'Kopiert!'; } catch (e2) { info.textContent = 'Bitte den Text markieren und selbst kopieren.'; }
        }
      });
      const datei = el('button', '', '💾 Als Datei');
      datei.addEventListener('click', () => {
        const blob = new Blob([text], { type: 'text/plain' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `raidtown-spielstand-${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
      const zu = el('button', '', 'Schliessen');
      zu.addEventListener('click', schliesseDialog);
      // In einer eingebetteten Seite blockiert der Browser Downloads, dort bleibt nur Kopieren
      let imRahmen = true;
      try { imRahmen = window.self !== window.top; } catch (e) { imRahmen = true; }
      if (imRahmen) r.append(kopie, zu);
      else r.append(kopie, datei, zu);
      box.append(r, info);
    });
  };

  ui.importDialog = () => {
    oeffneDialog('Spielstand importieren', (box) => {
      box.append(el('p', 'klein', 'Füge hier einen exportierten Spielstand ein. Dein aktueller Spielstand wird dabei ersetzt (eine Sicherung bleibt im Browser).'));
      const ta = el('textarea');
      ta.placeholder = 'RAIDTOWN:…';
      box.append(ta);
      const fehler = el('div', 'fehler', '');
      const r = el('div', 'knopfReihe');
      const laden = el('button', 'gross', '📥 Laden');
      laden.addEventListener('click', () => {
        try {
          const zustand = G.speicher.importieren(ta.value);
          schliesseDialog();
          G.speicher.sichern();
          G.starteSpiel(zustand);
          ui.toast('Spielstand geladen.');
        } catch (e) {
          fehler.textContent = e.message || 'Unbekannter Fehler beim Laden.';
          G.sound.spiele('fehler');
        }
      });
      const datei = el('input');
      datei.type = 'file';
      datei.accept = '.txt,text/plain,application/json';
      datei.style.display = 'none';
      datei.addEventListener('change', async () => {
        const f = datei.files[0];
        if (f) ta.value = await f.text();
      });
      const dateiKnopf = el('button', '', '📂 Datei wählen');
      dateiKnopf.addEventListener('click', () => datei.click());
      const zu = el('button', '', 'Abbrechen');
      zu.addEventListener('click', schliesseDialog);
      r.append(laden, dateiKnopf, zu);
      box.append(r, fehler, datei);
    });
  };

  // ------------------------------------------------------------ Menüs
  ui.zeigeStartMenue = () => {
    const hat = G.speicher.hatSpielstand();
    $('mFortsetzen').disabled = !hat;
    let info = '';
    if (hat) {
      const s = G.speicher.laden();
      if (s) {
        const d = new Date(s.gespeichertUm);
        info = `Letzter Spielstand: ${d.toLocaleDateString('de-DE')} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
      } else {
        info = 'Der gespeicherte Spielstand ist beschädigt.';
        $('mFortsetzen').disabled = true;
      }
    }
    $('mSpielstandInfo').textContent = info;
    $('startMenue').classList.remove('versteckt');
    $('pauseMenue').classList.add('versteckt');
    hud.classList.add('versteckt');
    $('mobil').classList.add('versteckt');
  };
  ui.zeigeHud = () => {
    $('startMenue').classList.add('versteckt');
    $('pauseMenue').classList.add('versteckt');
    hud.classList.remove('versteckt');
    if (G.istMobil) $('mobil').classList.remove('versteckt');
    hudTimer = 0;
  };
  ui.pause = (an) => {
    if (an) {
      G.spieler.loeseZeiger();
      G.spieler.eingabeZuruecksetzen();
      G.modus = 'pause';
      $('pauseMenue').classList.remove('versteckt');
      G.speichern();
    } else {
      G.modus = 'spiel';
      $('pauseMenue').classList.add('versteckt');
    }
  };

  const klick = (id, fn) => $(id).addEventListener('click', () => { G.sound.init(); G.sound.spiele('klick'); fn(); });
  klick('mNeu', () => {
    if (G.speicher.hatSpielstand()) {
      ui.bestaetige('Ein neues Spiel ersetzt deinen bisherigen Spielstand. Eine Sicherung bleibt im Browser.', () => {
        G.speicher.sichern();
        G.neuesSpiel();
      }, 'Neues Spiel');
    } else {
      G.neuesSpiel();
    }
  });
  klick('mFortsetzen', () => G.fortsetzen());
  klick('mEinstellungen', () => ui.einstellungen());
  klick('mImport', () => ui.importDialog());
  klick('mHilfe', () => ui.hilfe());
  klick('pWeiter', () => ui.pause(false));
  klick('pEinstellungen', () => ui.einstellungen());
  klick('pHilfe', () => ui.hilfe());
  klick('pExport', () => ui.exportDialog());
  klick('pImport', () => ui.importDialog());
  klick('pHauptmenue', () => G.zumMenue());
  $('knopfMenue').addEventListener('click', () => { G.sound.spiele('klick'); ui.pause(true); });
  $('minikarte').addEventListener('click', () => G.karte.oeffne());

  for (const k of document.querySelectorAll('#befehle button')) {
    k.addEventListener('click', () => G.kampf.setzeBefehl(k.dataset.befehl));
  }

  // Baumodus-Leiste
  ui.zeigeBauLeiste = (an, titel) => {
    $('bauLeiste').classList.toggle('versteckt', !an);
    if (titel) $('bauTitel').textContent = titel;
  };
  ui.bauLeisteStatus = (text, ok) => {
    const s = $('bauStatus');
    s.textContent = G.istMobil ? `${text} · Tippe auf den Boden, um die Stelle zu wählen` : `${text} · Maus bewegen, Klick baut`;
    s.className = ok ? 'ok' : 'nein';
  };
  $('bauDrehen').addEventListener('click', () => G.dorf.drehen());
  $('bauOk').addEventListener('click', () => G.dorf.bestaetigen());
  $('bauAbbrechen').addEventListener('click', () => G.dorf.abbrechen());

  // Handy-Knöpfe
  for (const k of document.querySelectorAll('#mobilKnoepfe .mk')) {
    const art = k.dataset.m;
    k.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      G.sound.init();
      if (G.modus !== 'spiel') return;
      if (art === 'angriff') { if (!ui.blockiert()) G.spieler.setzeAngriffGehalten(true); return; }
      if (art === 'aktion') { G.spieler.aktionGehalten = true; G.interagiere(); }
      if (art === 'rennen') {
        const an = !G.spieler.get_rennen();
        G.spieler.setzeRennen(an);
        k.classList.toggle('an', an);
      }
      if (art === 'bauen') { if (!G.karte.istOffen) G.dorf.bauMenue(); }
      if (art === 'karte') { ui.schliessePanel(); G.karte.umschalten(); }
    });
    // Verhindert den nachträglichen Klick des Browsers: sonst trifft er das gerade geöffnete Menü
    k.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    const los = () => { if (art === 'angriff') G.spieler.setzeAngriffGehalten(false); if (art === 'aktion') G.spieler.aktionGehalten = false; };
    k.addEventListener('pointerup', los);
    k.addEventListener('pointercancel', los);
    k.addEventListener('pointerleave', los);
  }

  ui.blockiert = () => ui.panelOffen() || ui.dialogOffen() || G.karte.istOffen || G.modus !== 'spiel';

  // ------------------------------------------------------------ Tasten
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if (e.code === 'Escape') e.target.blur();
      return;
    }
    if (e.repeat && e.code !== 'KeyE') return;
    G.sound.init();
    const c = e.code;
    if (c === 'Escape') {
      if (ui.dialogOffen()) schliesseDialog();
      else if (G.karte.istOffen) G.karte.schliesse();
      else if (ui.panelOffen()) ui.schliessePanel();
      else if (G.dorf.bauModus) G.dorf.abbrechen();
      else if (G.modus === 'spiel') ui.pause(true);
      else if (G.modus === 'pause') ui.pause(false);
      return;
    }
    if (G.modus === 'pause' && c === 'KeyP') { ui.pause(false); return; }
    if (G.modus !== 'spiel' || ui.dialogOffen()) return;
    if (c === 'KeyM') { ui.schliessePanel(); G.karte.umschalten(); return; }
    if (c === 'KeyB') {
      if (G.karte.istOffen) return;
      if (ui.panelOffen() && panelTitel.includes('Baumenü')) { ui.schliessePanel(); return; }
      ui.schliessePanel();
      G.dorf.bauMenue();
      return;
    }
    if (c === 'KeyP') { ui.pause(true); return; }
    if (G.dorf.bauModus) {
      if (c === 'KeyR') G.dorf.drehen();
      if (c === 'Enter' || c === 'Space') G.dorf.bestaetigen();
      return;
    }
    if (c === 'KeyE' && !e.repeat) {
      if (ui.panelOffen()) { ui.schliessePanel(); return; }
      G.interagiere();
    }
    if (ui.blockiert()) return;
    if (c === 'Digit1' || c === 'Numpad1') G.kampf.setzeBefehl('angriff');
    if (c === 'Digit2' || c === 'Numpad2') G.kampf.setzeBefehl('folgen');
    if (c === 'Digit3' || c === 'Numpad3') G.kampf.setzeBefehl('rueckzug');
  });

  // ------------------------------------------------------------ Overlay: Lebensbalken, Baufortschritt, schwebende Zahlen
  function bildschirm(x, y, z) {
    projektion.set(x, y, z).project(G.camera);
    if (projektion.z > 1 || projektion.z < -1) return null;
    return { x: (projektion.x * 0.5 + 0.5) * window.innerWidth, y: (-projektion.y * 0.5 + 0.5) * window.innerHeight };
  }

  ui.groesseAnpassen = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    overlay.width = Math.floor(window.innerWidth * dpr);
    overlay.height = Math.floor(window.innerHeight * dpr);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  ui.groesseAnpassen();

  // Unterkante der Aufgabe merken, damit die Lebensanzeige auf dem Handy direkt darunter sitzt
  const aufgabeBox = $('aufgabe');
  const merkeAufgabe = () => {
    const r = aufgabeBox.getBoundingClientRect();
    if (r.height > 0) document.documentElement.style.setProperty('--aufgabe-unten', `${Math.ceil(r.bottom)}px`);
  };
  if (window.ResizeObserver) new ResizeObserver(merkeAufgabe).observe(aufgabeBox);
  window.addEventListener('resize', merkeAufgabe);

  // Wegweiser: Zeichen über dem Ziel mit Entfernung. Liegt es ausserhalb des Bildes, zeigt ein Pfeil am Rand dorthin.
  function zeichneWegweiser() {
    const sp = G.spieler.pos;
    const w = window.innerWidth, h = window.innerHeight;
    for (const m of G.karte.marker()) {
      const d = Math.hypot(m.x - sp.x, m.z - sp.z);
      if (d < 7) continue;
      projektion.set(m.x, Math.max(0, G.welt.hoehe(m.x, m.z)) + 5, m.z).applyMatrix4(G.camera.matrixWorldInverse);
      const hinten = projektion.z > -0.1;
      projektion.applyMatrix4(G.camera.projectionMatrix);
      let x = projektion.x, y = projektion.y;
      if (hinten) { x = -x; y = -Math.abs(y) - 1; }
      // Ziele ausserhalb des Bildes sitzen auf einer Ellipse. Sie lässt die Ecken mit den Anzeigen frei.
      const quer = G.istMobil && h < 500, hoch = G.istMobil && h > w;
      const randX = quer ? 285 : hoch ? 50 : 120, randOben = hoch ? 305 : 100, randUnten = hoch ? 305 : quer ? 55 : 90;
      const oben = 1 - randOben / (h / 2), unten = -1 + randUnten / (h / 2);
      const rx = Math.max(0.2, 1 - randX / (w / 2)), my = (oben + unten) / 2, ry = Math.max(0.15, (oben - unten) / 2);
      const f = Math.hypot(x / rx, (y - my) / ry);
      const draussen = hinten || f > 1;
      if (draussen) { x /= f; y = my + (y - my) / f; }
      const px = (x * 0.5 + 0.5) * w, py = (-y * 0.5 + 0.5) * h;
      octx.save();
      octx.translate(px, py);
      octx.beginPath();
      octx.arc(0, 0, 15, 0, Math.PI * 2);
      octx.fillStyle = 'rgba(20,30,52,0.82)';
      octx.fill();
      octx.lineWidth = 2.5;
      octx.strokeStyle = m.farbe;
      octx.stroke();
      if (draussen) {
        octx.save();
        octx.rotate(Math.atan2(-(y - my) * h, x * w));
        octx.beginPath();
        octx.moveTo(27, 0);
        octx.lineTo(18, -7);
        octx.lineTo(18, 7);
        octx.closePath();
        octx.fillStyle = m.farbe;
        octx.fill();
        octx.restore();
      }
      octx.fillStyle = '#fff';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = '15px system-ui, sans-serif';
      octx.fillText(m.symbol, 0, 1);
      octx.font = 'bold 12px system-ui, sans-serif';
      octx.lineWidth = 3;
      octx.strokeStyle = 'rgba(0,0,0,0.75)';
      const text = `${m.name} · ${Math.round(d)} m`;
      // Am linken und rechten Rand bleibt der Text im Bild
      const breite = octx.measureText(text).width / 2 + 6;
      const tx = Math.max(breite - px, Math.min(w - breite - px, 0));
      octx.strokeText(text, tx, 28);
      octx.fillText(text, tx, 28);
      octx.restore();
    }
  }

  function zeichneOverlay(dt) {
    octx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (G.modus === 'menue') { schwebe.length = 0; return; }
    if (!ui.panelOffen() && !G.karte.istOffen) zeichneWegweiser();
    for (const b of G.kampf.balken()) {
      const p = bildschirm(b.x, b.y, b.z);
      if (!p) continue;
      if (b.symbol) {
        octx.font = '20px system-ui, sans-serif';
        octx.textAlign = 'center';
        octx.fillStyle = '#fff';
        octx.fillText(b.symbol, p.x, p.y);
        continue;
      }
      const w = b.breit ? 90 : b.boss ? 70 : 36, h = b.breit || b.boss ? 8 : 5;
      octx.fillStyle = 'rgba(0,0,0,0.6)';
      octx.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, h + 2);
      octx.fillStyle = b.feind ? (b.breit ? '#d9a441' : '#e0453a') : '#4fd06a';
      octx.fillRect(p.x - w / 2, p.y, w * Math.max(0, b.f), h);
    }
    for (const b of G.dorf.fortschrittsBalken()) {
      const p = bildschirm(b.x, b.y, b.z);
      if (!p) continue;
      octx.fillStyle = 'rgba(0,0,0,0.6)';
      octx.fillRect(p.x - 31, p.y - 1, 62, 9);
      octx.fillStyle = '#f2c230';
      octx.fillRect(p.x - 30, p.y, 60 * Math.max(0, b.f), 7);
      octx.font = '14px system-ui';
      octx.textAlign = 'center';
      octx.fillText('🔨', p.x, p.y - 6);
    }
    octx.font = 'bold 15px system-ui, sans-serif';
    octx.textAlign = 'center';
    for (let i = schwebe.length - 1; i >= 0; i--) {
      const s = schwebe[i];
      s.t += dt;
      if (s.t > 1.3) { schwebe.splice(i, 1); continue; }
      const p = bildschirm(s.x, s.y + s.t * 1.4, s.z);
      if (!p) continue;
      octx.globalAlpha = Math.min(1, (1.3 - s.t) * 2.5);
      octx.lineWidth = 3;
      octx.strokeStyle = 'rgba(0,0,0,0.7)';
      octx.strokeText(s.text, p.x, p.y);
      octx.fillStyle = s.farbe;
      octx.fillText(s.text, p.x, p.y);
      octx.globalAlpha = 1;
    }
  }

  ui.update = (dt) => {
    zeichneOverlay(dt);
    if (G.modus !== 'spiel' && G.modus !== 'pause') return;
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.1;
      aktualisiereHud();
    }
    tickTimer -= dt;
    if (tickTimer <= 0) {
      tickTimer = 0.25;
      if (panelTick && ui.panelOffen()) panelTick();
    }
  };

  return ui;
}
