// Wege und Bewegung der Truppen und Gegner: nächster Wegpunkt (um Burgen, durchs Dorf, um Hindernisse),
// Schritt in eine Richtung, Ausweichen bei Stillstand und der Platz jeder Truppe hinter dem Spieler.
import { umBurg, erstelleDorfwege } from './umweg.js';
import { erstelleAusweichen } from './hindernis.js';

export function erstelleTruppenweg(G, kampf) {
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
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

  return { wegpunkt, erreichbar, bewege, pruefeKlemmen, ruhePunkt, diesseitsDerMauer };
}
