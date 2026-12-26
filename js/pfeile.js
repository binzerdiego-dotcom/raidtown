// Pfeile von Bogenschützen, Turmschützen und Wachtürmen: fliegen im Bogen zum Ziel und treffen dann.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MAT, pfeilModell } from './modelle.js';

// bonus(angreifer, ziel) liefert den Schadensmultiplikator aus CONFIG.kampf.bonus
export function erstellePfeile(G, bonus) {
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const pfeilGeo = pfeilModell();
  const pfeile = [];
  const pfeilPool = [];
  function schiesse(e, ziel, schaden) {
    let m = pfeilPool.pop();
    if (!m) {
      m = new THREE.Mesh(pfeilGeo, MAT.vertex);
      G.scene.add(m);
    }
    m.visible = true;
    const start = new THREE.Vector3(e.pos.x, e.pos.y + 1.5 * (e.typ === 'boss' ? 1.45 : 1), e.pos.z);
    const d = start.distanceTo(ziel.pos);
    pfeile.push({ m, start, ziel, schaden, kat: e.angriffsKat, t: 0, dauer: Math.max(0.15, d / CONFIG.kampf.pfeilTempo), quelle: e, ende: ziel.pos.clone() });
    if (dist2(e.pos, G.spieler.pos) < 40) G.sound.spiele('bogen');
  }
  const _vorher = new THREE.Vector3();
  function aktualisiere(dt) {
    for (let i = pfeile.length - 1; i >= 0; i--) {
      const p = pfeile[i];
      p.t += dt / p.dauer;
      if (p.ziel.lebendig()) p.ende.set(p.ziel.pos.x, p.ziel.pos.y + (p.ziel.istTor ? 0 : 1.1), p.ziel.pos.z);
      const t = Math.min(1, p.t);
      _vorher.copy(p.m.position);
      p.m.position.lerpVectors(p.start, p.ende, t);
      p.m.position.y += Math.sin(t * Math.PI) * p.start.distanceTo(p.ende) * 0.12;
      p.m.lookAt(_vorher.lerp(p.m.position, 2));
      if (p.t >= 1) {
        if (p.ziel.lebendig()) {
          const zk = p.ziel.kategorie;
          p.ziel.treffen(p.schaden * bonus(p.kat, zk), p.quelle);
        }
        p.m.visible = false;
        pfeilPool.push(p.m);
        pfeile.splice(i, 1);
      }
    }
  }

  // Alle fliegenden Pfeile entfernen (beim Laden eines Spielstands)
  function leeren() {
    for (const p of pfeile) { p.m.visible = false; pfeilPool.push(p.m); }
    pfeile.length = 0;
  }

  return { schiesse, aktualisiere, leeren };
}
