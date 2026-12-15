// Startbildschirm und Anzeigen im Spiel
const $ = (id) => document.getElementById(id);

export const UI = {
  letztesGebiet: null,
  gebietTimer: null,

  ladefortschritt(anteil) {
    $('ladebalkenFuellung').style.width = `${Math.round(anteil * 100)}%`;
    $('knopfStart').textContent = `Insel wird erschaffen … ${Math.round(anteil * 100)} %`;
  },

  bereit(beimStart) {
    const knopf = $('knopfStart');
    knopf.disabled = false;
    knopf.textContent = 'Spielen';
    $('ladebalken').classList.add('fertig');
    knopf.addEventListener('click', () => {
      $('startbildschirm').classList.add('versteckt');
      $('hud').classList.remove('versteckt');
      beimStart();
    });
  },

  fehler(text) {
    const knopf = $('knopfStart');
    knopf.disabled = true;
    knopf.textContent = 'Fehler beim Laden';
    $('fehlerText').textContent = text;
  },

  gebiet(gebiet) {
    if (!gebiet || gebiet.id === this.letztesGebiet) return;
    const erstes = this.letztesGebiet === null;
    this.letztesGebiet = gebiet.id;
    const el = $('gebiet');
    el.textContent = gebiet.name;
    el.classList.add('sichtbar', 'gross');
    clearTimeout(this.gebietTimer);
    this.gebietTimer = setTimeout(() => el.classList.remove('gross'), erstes ? 2500 : 3000);
  },

  uhr(text) {
    const el = $('uhr');
    if (el.textContent !== text) el.textContent = text;
  },

  mausHinweis(zeigen) {
    $('maushinweis').classList.toggle('sichtbar', zeigen);
  },

  initHilfe() {
    const hilfe = $('hilfe');
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyH') hilfe.classList.toggle('versteckt');
    });
  },
};
