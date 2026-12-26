// Ausweichen im freien Gelände: Truppen und Gegner laufen um Bäume, Felsen, Wahrzeichen und Lavaseen herum,
// statt dagegen zu laufen. Alle diese Hindernisse sind Kreise, der Umweg führt an ihrer Tangente entlang.
// Im Dorf und an Burgen gelten die genaueren Wege aus js/wege.js und js/umweg.js.
import { CONFIG } from './config.js';

export function erstelleAusweichen(G) {
  const c = CONFIG.ausweichen;
  const lava = new Set(G.welt.orte.lava.map((l) => `${l.x},${l.z}`));
  // Grosse, feste Hindernisse mit dem Abstand, den Figuren halten sollen (an der Lava ist es heiss)
  const grosse = G.welt.hindernisse.map((h) => ({ x: h.x, z: h.z, r: h.r, rand: lava.has(`${h.x},${h.z}`) ? c.abstandLava : c.abstand }));

  // Wahrzeichen bestehen aus einem Ring einzelner Steine oder Säulen mit einer offenen Seite zum Dorf.
  // Von aussen gilt der ganze Ring als ein Hindernis, sonst bleiben breite Truppen (Rammbock) zwischen den Steinen hängen.
  const ringe = G.welt.orte.wahrzeichen.map((w) => {
    const weit = w.modell.kreise.map(([lx, lz, r]) => Math.hypot(lx, lz) + r);
    const R = Math.max(...weit);
    const l = Math.hypot(w.x, w.z) || 1;
    const ax = -w.x / l, az = -w.z / l; // Richtung der offenen Seite
    return { x: w.x, z: w.z, r: R, rand: c.abstand, kern: R - 2.2, ax, az };
  });
  grosse.push(...ringe);

  // Steht die Figur im Ring und das Ziel draussen, geht es zuerst zur Mitte und dann durch die offene Seite hinaus
  function ausDemRing(e, nach) {
    for (const g of ringe) {
      const dx = e.pos.x - g.x, dz = e.pos.z - g.z, d = Math.hypot(dx, dz);
      if (d > g.kern || Math.hypot(nach.x - g.x, nach.z - g.z) < g.r + 1) continue;
      const laengs = dx * g.ax + dz * g.az;
      const quer = Math.abs(dx * g.az - dz * g.ax);
      if (quer > 1.2 && laengs < g.kern * 0.5 && d > 1) return { x: g.x + g.ax * Math.max(0, laengs), z: g.z + g.az * Math.max(0, laengs) };
      return { x: g.x + g.ax * (g.r + e.radius + 2), z: g.z + g.az * (g.r + e.radius + 2) };
    }
    return null;
  }

  // Erstes Hindernis auf der Strecke von (ax, az) in Richtung (rx, rz), höchstens "weit" entfernt
  function erstes(ax, az, rx, rz, weit, zx, zz, radius) {
    let best = null, bt = Infinity;
    const pruefe = (h, R) => {
      const vx = h.x - ax, vz = h.z - az;
      const t = vx * rx + vz * rz; // so weit voraus liegt die Mitte
      if (t < -R || t > weit + R) return;
      const quer = vx * rz - vz * rx;
      if (Math.abs(quer) >= R) return;
      // Liegt das Ziel selbst am Hindernis (ein Gegner am Baum), gibt es nichts zu umgehen
      if (Math.hypot(zx - h.x, zz - h.z) < R + 0.3) return;
      const d = Math.hypot(vx, vz);
      // Schon vorbei: die Mitte liegt hinter uns und wir stehen nicht mehr im Rand
      if (t < 0 && d >= R) return;
      const eintritt = d < R ? 0 : t - Math.sqrt(R * R - quer * quer);
      if (eintritt > weit) return;
      if (eintritt < bt) { bt = eintritt; best = { h, R, vx, vz, d, quer }; }
    };
    for (const h of grosse) {
      if (Math.abs(h.x - ax) > c.vorausGross + h.r || Math.abs(h.z - az) > c.vorausGross + h.r) continue;
      if (weit < c.vorausGross) {
        // Der Blick reicht bei grossen Hindernissen weiter, sonst biegt man zu spät ab
        const vx = h.x - ax, vz = h.z - az, t = vx * rx + vz * rz;
        if (t > c.vorausGross + h.r) continue;
      }
      pruefe(h, h.r + radius + h.rand);
    }
    const nahWeit = Math.min(weit, c.voraus);
    const mx = ax + rx * nahWeit * 0.5, mz = az + rz * nahWeit * 0.5;
    for (const k of G.welt.knotenNahe(mx, mz, nahWeit * 0.5 + 2.5)) {
      if (k.radius <= 0) continue;
      const vx = k.x - ax, vz = k.z - az;
      if (vx * rx + vz * rz > nahWeit + k.radius) continue;
      pruefe(k, k.radius + radius + c.abstand);
    }
    return best;
  }

  // Nächster Punkt auf dem Weg von e.pos nach "nach". Gibt "nach" zurück, wenn der gerade Weg frei ist.
  return function umHindernis(e, nach) {
    if (G.zeitGesamt < e.ausBis && e.ausZiel === nach) return e.ausPunkt || nach;
    e.ausBis = G.zeitGesamt + c.neuAlle * (0.8 + Math.random() * 0.4);
    e.ausZiel = nach;
    e.ausPunkt = null;
    const ax = e.pos.x, az = e.pos.z;
    const dx = nach.x - ax, dz = nach.z - az;
    const l = Math.hypot(dx, dz);
    if (l < 0.6) return nach;
    const hinaus = ausDemRing(e, nach);
    if (hinaus) { e.ausPunkt = hinaus; e.ausHindernis = null; return hinaus; }
    const rx = dx / l, rz = dz / l;
    const t = erstes(ax, az, rx, rz, Math.min(l, c.vorausGross), nach.x, nach.z, e.radius);
    if (!t) { e.ausHindernis = null; return nach; }
    // Die einmal gewählte Seite bleibt, solange es dasselbe Hindernis ist: sonst pendelt die Figur davor
    if (e.ausHindernis !== t.h) {
      e.ausHindernis = t.h;
      e.ausSeite = Math.abs(t.quer) > 0.05 ? Math.sign(t.quer) : e.umwegSeite;
    }
    const seite = e.ausSeite; // auf dieser Seite der Mitte führt der gerade Weg vorbei, dort geht es herum
    const R = t.R + 0.25;
    let px, pz;
    if (t.d <= R) {
      // Schon im Rand: an der Kante entlang und dabei leicht nach aussen
      const nx = -t.vx / (t.d || 1), nz = -t.vz / (t.d || 1);
      const tx = nz * seite, tz = -nx * seite;
      px = ax + tx * 2.5 + nx * (R - t.d + 0.4);
      pz = az + tz * 2.5 + nz * (R - t.d + 0.4);
    } else {
      // Tangente an den Kreis, ein Stück darüber hinaus
      const w = Math.asin(Math.min(1, R / t.d)) * seite;
      const ux = t.vx / t.d, uz = t.vz / t.d;
      const cs = Math.cos(w), sn = Math.sin(w);
      const tx = ux * cs - uz * sn, tz = ux * sn + uz * cs;
      const weite = Math.sqrt(Math.max(0, t.d * t.d - R * R)) + 1.2;
      px = ax + tx * weite;
      pz = az + tz * weite;
    }
    e.ausPunkt = { x: px, z: pz };
    return e.ausPunkt;
  };
}
