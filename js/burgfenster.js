// Fenster einer Burg: Verteidigung und Beute vor dem Angriff, bei eigenen Burgen Ausbau, Reise und Herausforderung.
import { CONFIG } from './config.js';
import { kostenText, zahl, el } from './hilfe.js';

export function erstelleBurgfenster(G, kampf, starteAngriff) {
  const tabelle = () => {
    const t = el('table', 'werteTabelle');
    t.reihe = (a, w) => { const tr = el('tr'); tr.append(el('td', '', a), el('td', '', w)); t.append(tr); };
    return t;
  };
  const truppText = () => Object.keys(CONFIG.truppen).map((typ) => `${CONFIG.truppen[typ].symbol} ${G.state.armee[typ] || 0}`).join('  ');
  const kniffe = (b) => {
    const w = CONFIG.gegner.boss, teile = ['Wuchtschlag mit Warnkreis'];
    if (b.stufe >= w.verstaerkung.abStufe) teile.push(`ruft bei halbem Leben ${b.stufe - 1} Wachen`);
    if (b.stufe >= w.raserei.abStufe) teile.push('Raserei kurz vor dem Ende');
    return teile.join(', ');
  };

  // Eigene Burg: Einkommen ausbauen, hinreisen, neuen Burgherrn herausfordern
  function eigeneBurg(box, b) {
    const c = b.cfg, a = CONFIG.burgAusbau, h = CONFIG.herausforderung;
    box.append(el('p', 'wirkung', `🚩 Diese Burg gehört dir und bringt ${kampf.einkommenVon(b)} Gold pro Minute.`));

    const ausbau = el('div', 'abschnitt');
    ausbau.append(el('h3', '', `Ausbau ${b.ausbau} / ${a.max}`));
    if (b.ausbau < a.max) {
      const kosten = kampf.ausbauKosten(b);
      ausbau.append(el('p', 'klein', `Nächste Stufe: ${kampf.einkommenVon(b, b.ausbau + 1)} statt ${kampf.einkommenVon(b)} Gold pro Minute.`));
      const k = el('button', '', `🔨 Ausbauen · ${kostenText(kosten)}`);
      k.disabled = !G.kannBezahlen(kosten);
      k.addEventListener('click', () => { kampf.baueBurgAus(b); G.ui.panelNeu(); });
      ausbau.append(k);
      if (k.disabled) ausbau.append(el('div', 'grund', 'Zu wenig Rohstoffe'));
    } else {
      ausbau.append(el('p', 'klein', 'Voll ausgebaut.'));
    }
    box.append(ausbau);

    const n = b.ruhm + 1;
    const fordern = el('div', 'abschnitt');
    fordern.append(el('h3', '', `🏆 Herausforderung · Ruhmstufe ${n}`));
    fordern.append(el('p', 'klein', 'Ein neuer Burgherr tritt an, stärker als der letzte. Gewinnst du, gibt es Beute und 1 Ruhm. Verlierst du, bleibt die Burg trotzdem deine (deine Truppen fallen aber).'));
    const t = tabelle();
    t.reihe('Verteidigung', `🛡️ ${zahl(kampf.verteidigung(b, n))}`);
    const beute = {};
    for (const r of Object.keys(c.beute)) beute[r] = Math.round(c.beute[r] * (1 + h.beute * n));
    t.reihe('Beute', kostenText(beute));
    t.reihe('Dein Trupp', truppText());
    t.reihe('Dein Ruhm', `🏆 ${kampf.ruhm()} (hier ${b.ruhm})`);
    fordern.append(t);
    const k = el('button', 'gefahr', '⚔️ Herausfordern');
    const grund = kampf.forderGrund(b);
    k.disabled = !!grund;
    k.addEventListener('click', () => kampf.fordereHeraus(b));
    fordern.append(k);
    if (grund) fordern.append(el('div', 'grund', grund));
    box.append(fordern);

    G.reise.knopf(box, b);
  }

  kampf.burgPanel = (b, mitAngriff) => {
    G.ui.oeffnePanel(`🏰 ${b.name}`, (box) => {
      const c = b.cfg;
      const zeile = el('div', 'panelZeile');
      zeile.append(el('span', 'stufe', `Stufe ${b.stufe}`));
      if (b.erobert) {
        zeile.append(el('span', 'stufe', `🏆 Ruhm ${b.ruhm}`));
        box.append(zeile);
        eigeneBurg(box, b);
        return null;
      }
      zeile.append(el('span', 'stufe', `🛡️ Verteidigung ${kampf.verteidigung(b)}`));
      box.append(zeile);
      const t = tabelle();
      t.reihe('Wachen', `🗡️ ${c.wachen.schwert || 0} Schwert  🏹 ${c.wachen.bogen || 0} Bogen  🛡️ ${c.wachen.schild || 0} Schild`);
      t.reihe('Türme', `${c.turm} Turmschützen`);
      t.reihe('Tor', `${zahl(b.tor.maxLeben)} Lebenspunkte`);
      t.reihe('Burgherr', `${zahl(CONFIG.gegner.boss.leben * c.faktor * c.boss)} Lebenspunkte`);
      t.reihe('Seine Kniffe', kniffe(b));
      t.reihe('Mögliche Beute', kostenText(c.beute));
      t.reihe('Danach', `${c.einkommen} Gold pro Minute`);
      box.append(t);
      box.append(el('p', '', `Dein Trupp: ${truppText()}`));
      box.append(el('p', 'klein', 'Tipp: Rammböcke brechen Tore, Bogenschützen holen Turmschützen herunter, Schildträger halten Pfeile ab, Heilerinnen halten alle länger am Leben.'));
      if (b.kampfAktiv) {
        box.append(el('p', 'wirkung', '⚔️ Der Angriff läuft!'));
      } else if (mitAngriff) {
        const r = el('div', 'knopfReihe');
        const an = el('button', 'gross gefahr', '⚔️ Angreifen');
        an.addEventListener('click', () => starteAngriff(b));
        const zu = el('button', '', 'Später');
        zu.addEventListener('click', () => G.ui.schliessePanel());
        r.append(an, zu);
        box.append(r);
      } else {
        box.append(el('p', 'klein', 'Geh zur Burg, um sie anzugreifen.'));
      }
      return null;
    });
  };
}
