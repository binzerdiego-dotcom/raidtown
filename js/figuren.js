// Modelle der Figuren: Held, Truppen, Wachen, Banditen, Bewohner und die Wesen der ferneren Gebiete.
import * as THREE from 'three';
import { MAT, F, ModellBauer } from './modellbau.js';

// ---------------------------------------------------------------- Figuren

// Liefert Geometrien für Körper, ein Bein und den rechten Arm (mit Waffe).
// Beine und Arm haben ihren Drehpunkt oben (Hüfte bzw. Schulter).
const figurCache = new Map();

// Wesen der ferneren Gebiete. Vorderseite = +z. glieder: bewegliche Teile mit Drehpunkt "ort".
// Taktgeber: t.beinL / t.beinR schwingen beim Laufen, t.arm.rotation.x geht beim Angriff von -0.2 bis etwa -2.
const schlagWeite = (t) => Math.max(0, -t.arm.rotation.x - 0.3);
const WESEN = {
  frostwolf() {
    const fell = 0xb9c9d8, hell = 0xeaf2f8, dunkel = 0x6f8398;
    const k = new ModellBauer();
    k.box(0.56, 0.56, 1.25, 0, 0.62, -0.05, fell);
    k.box(0.66, 0.62, 0.55, 0, 0.66, 0.42, hell);
    k.box(0.4, 0.14, 1.1, 0, 1.15, -0.1, dunkel);
    k.boxR(0.18, 0.18, 0.75, 0, 1.05, -0.95, hell, -0.5);
    for (let i = 0; i < 3; i++) k.kegelR(0.09, 0.38, 0, 1.38 - i * 0.05, 0.35 - i * 0.35, F.eis, -0.4, 0, 0, 4);
    const kopf = new ModellBauer();
    kopf.box(0.46, 0.42, 0.46, 0, -0.16, 0.12, hell);
    kopf.box(0.26, 0.2, 0.36, 0, -0.14, 0.45, fell);
    kopf.box(0.12, 0.09, 0.06, 0, -0.02, 0.63, F.dunkel);
    for (const sx of [-1, 1]) {
      kopf.kegel(0.11, 0.28, sx * 0.15, 0.24, 0.02, dunkel, 4);
      kopf.box(0.09, 0.07, 0.03, sx * 0.13, 0.08, 0.35, 0x2f8fe0);
      kopf.box(0.05, 0.1, 0.04, sx * 0.08, -0.2, 0.6, 0xffffff);
    }
    const bein = new ModellBauer();
    bein.box(0.17, 0.66, 0.2, 0, -0.66, 0, fell);
    bein.box(0.19, 0.12, 0.26, 0, -0.66, 0.04, dunkel);
    const beinGeo = bein.fertig();
    const lauf = (seite) => (m, t) => { m.rotation.x = seite > 0 ? t.beinL.rotation.x : t.beinR.rotation.x; };
    return {
      koerper: k.fertig(), hoehe: 1.5,
      glieder: [
        { geo: kopf.fertig(), ort: [0, 1.2, 0.66], schatten: true, bewege: (m, t, o) => { const w = schlagWeite(t); m.rotation.x = 0.1 + w * 0.22; m.position.z = o[2] + w * 0.22; } },
        { geo: beinGeo, ort: [-0.2, 0.66, 0.45], bewege: lauf(1) },
        { geo: beinGeo, ort: [0.2, 0.66, 0.45], bewege: lauf(-1) },
        { geo: beinGeo, ort: [-0.2, 0.66, -0.5], bewege: lauf(-1) },
        { geo: beinGeo, ort: [0.2, 0.66, -0.5], bewege: lauf(1) },
      ],
    };
  },
  skorpion() {
    const panzer = 0xa8542a, hell = 0xd08a4a, dunkel = 0x6e3218;
    const k = new ModellBauer();
    k.kugel(0.72, 0, 0.55, -0.1, panzer, 0.55);
    k.kugel(0.5, 0, 0.55, 0.6, hell, 0.55);
    k.box(0.95, 0.1, 0.16, 0, 0.88, -0.05, dunkel);
    k.box(0.8, 0.1, 0.14, 0, 0.84, -0.4, dunkel);
    for (const sx of [-1, 1]) k.box(0.1, 0.12, 0.08, sx * 0.17, 0.72, 0.98, F.dunkel);
    const beine = (seite) => {
      const mb = new ModellBauer();
      for (let i = 0; i < 3; i++) {
        const z = 0.35 - i * 0.42;
        mb.boxR(0.65, 0.1, 0.1, seite * 0.32, 0.08, z, dunkel, 0, 0, seite * 0.45);
        mb.boxR(0.1, 0.62, 0.1, seite * 0.68, -0.08, z, dunkel, 0, 0, seite * 0.25);
      }
      return mb.fertig();
    };
    const schere = (seite) => {
      const mb = new ModellBauer();
      mb.boxR(0.16, 0.16, 0.65, seite * 0.1, 0, 0.25, panzer, 0, seite * 0.35);
      mb.kugel(0.27, seite * 0.2, 0, 0.68, hell, 0.7);
      mb.kegelR(0.1, 0.45, seite * 0.32, 0, 1.0, dunkel, Math.PI / 2, 0, 0, 4);
      mb.kegelR(0.1, 0.45, seite * 0.08, 0, 1.0, dunkel, Math.PI / 2, 0, 0, 4);
      return mb.fertig();
    };
    const schwanz = new ModellBauer();
    for (const [y, z, r] of [[0.1, -0.2, 0.27], [0.45, -0.45, 0.25], [0.88, -0.52, 0.23], [1.28, -0.38, 0.21], [1.55, -0.08, 0.2]]) schwanz.kugel(r, 0, y, z, y > 1 ? hell : panzer);
    schwanz.kegelR(0.13, 0.5, 0, 1.52, 0.28, F.dunkel, Math.PI / 2 + 0.4, 0, 0, 5);
    return {
      koerper: k.fertig(), hoehe: 1.8,
      glieder: [
        { geo: schwanz.fertig(), ort: [0, 0.65, -0.55], schatten: true, bewege: (m, t) => { m.rotation.x = -0.12 + schlagWeite(t) * 0.55; } },
        { geo: beine(-1), ort: [-0.4, 0.4, 0], bewege: (m, t) => { m.rotation.y = t.beinL.rotation.x * 0.35; } },
        { geo: beine(1), ort: [0.4, 0.4, 0], bewege: (m, t) => { m.rotation.y = t.beinL.rotation.x * 0.35; } },
        { geo: schere(-1), ort: [-0.42, 0.5, 0.65], schatten: true, bewege: (m, t) => { m.rotation.y = 0.12 + schlagWeite(t) * 0.15; } },
        { geo: schere(1), ort: [0.42, 0.5, 0.65], schatten: true, bewege: (m, t) => { m.rotation.y = -0.12 - schlagWeite(t) * 0.15; } },
      ],
    };
  },
  glutgolem() {
    const stein = 0x3d363a, hell = 0x5a5055;
    const k = new ModellBauer();
    k.fels(0.95, 0, 1.75, 0, stein, 0.85);
    k.fels(0.62, 0, 1.05, 0, hell, 0.7, 0.6);
    k.box(0.62, 0.5, 0.55, 0, 2.35, 0.18, hell);
    for (const sx of [-1, 1]) k.box(0.15, 0.1, 0.05, sx * 0.15, 2.58, 0.46, F.glutHell);
    k.box(0.32, 0.07, 0.05, 0, 2.43, 0.46, F.glut);
    // Glühender Kern und Risse
    k.okta(0.3, 0, 1.65, 0.75, F.glutHell);
    k.boxR(0.09, 0.6, 0.07, 0.42, 1.8, 0.7, F.glut, 0, 0.4, 0.5);
    k.boxR(0.09, 0.55, 0.07, -0.42, 1.7, 0.72, F.glut, 0, -0.4, -0.6);
    k.fels(0.3, -0.7, 2.45, -0.1, stein, 0.9, 1);
    k.fels(0.34, 0.72, 2.42, -0.1, stein, 0.9, 2);
    const arm = new ModellBauer();
    arm.box(0.38, 0.75, 0.4, 0, -0.75, 0, hell);
    arm.box(0.42, 0.08, 0.44, 0, -0.8, 0, F.glut);
    arm.fels(0.42, 0, -1.15, 0.05, stein, 1.0, 0.5);
    const armGeo = arm.fertig();
    const bein = new ModellBauer();
    bein.box(0.42, 0.8, 0.46, 0, -0.85, 0, stein);
    bein.box(0.52, 0.22, 0.62, 0, -0.88, 0.06, hell);
    const beinGeo = bein.fertig();
    return {
      koerper: k.fertig(), hoehe: 2.7,
      glieder: [
        { geo: beinGeo, ort: [-0.34, 0.88, 0], bewege: (m, t) => { m.rotation.x = t.beinL.rotation.x * 0.7; } },
        { geo: beinGeo, ort: [0.34, 0.88, 0], bewege: (m, t) => { m.rotation.x = t.beinR.rotation.x * 0.7; } },
        // Schlägt mit beiden Fäusten zugleich
        { geo: armGeo, ort: [-1.0, 2.1, 0], schatten: true, bewege: (m, t) => { m.rotation.x = t.beinR.rotation.x * 0.4 - schlagWeite(t) * 1.15; } },
        { geo: armGeo, ort: [1.0, 2.1, 0], schatten: true, bewege: (m, t) => { m.rotation.x = t.beinL.rotation.x * 0.4 - schlagWeite(t) * 1.15; } },
      ],
    };
  },
};
export function figurModell(typ, team) {
  const key = `${typ}_${team}`;
  let erg = figurCache.get(key);
  if (erg) return erg;

  const farben = {
    spieler: [F.spieler, F.spielerDunkel],
    feind: [F.feind, F.feindDunkel],
    bandit: [F.bandit, F.banditDunkel],
    held: [0x2e9a5a, 0x1e6a3e],
    dorf0: [0xb0713a, 0x7a4a22],
    dorf1: [0x8a9a4a, 0x5a6a2a],
    dorf2: [0xc9a04a, 0x8a6a2a],
    dorf3: [0x9a5a6a, 0x6a3a4a],
  }[team];
  const [haupt, dunkel] = farben;

  if (typ === 'ramme') {
    const mb = new ModellBauer();
    mb.box(1.6, 0.3, 3.2, 0, 0.45, 0, F.holzDunkel);
    for (const sx of [-0.85, 0.85]) for (const sz of [-1.0, 1.0]) mb.zylR(0.45, 0.25, sx, 0.45, sz, F.holz, 0, 0, Math.PI / 2, 8);
    for (const sx of [-0.7, 0.7]) for (const sz of [-1.3, 1.3]) mb.box(0.14, 1.5, 0.14, sx, 0.75, sz, F.holz);
    mb.dach(3.2, 0.9, 1.9, 0, 2.2, 0, haupt, Math.PI / 2);
    mb.zylR(0.24, 3.8, 0, 1.25, 0.4, F.holzHell, Math.PI / 2, 0, 0);
    mb.box(0.62, 0.62, 0.5, 0, 0.94, 2.3, F.eisen);
    mb.box(0.03, 0.8, 0.03, 0, 1.4, -0.2, F.dunkel);
    erg = { koerper: mb.fertig(), bein: null, arm: null, hoehe: 3.1 };
    figurCache.set(key, erg);
    return erg;
  }

  if (WESEN[typ]) {
    erg = WESEN[typ]();
    figurCache.set(key, erg);
    return erg;
  }

  const koerper = new ModellBauer();
  koerper.box(0.64, 0.72, 0.38, 0, 0.85, 0, haupt);
  koerper.box(0.66, 0.12, 0.4, 0, 0.88, 0, F.holzDunkel);
  koerper.box(0.42, 0.42, 0.42, 0, 1.57, 0, F.haut);
  koerper.box(0.07, 0.07, 0.02, -0.1, 1.73, 0.21, F.dunkel);
  koerper.box(0.07, 0.07, 0.02, 0.1, 1.73, 0.21, F.dunkel);
  koerper.box(0.2, 0.64, 0.22, -0.42, 0.93, 0, haupt);
  koerper.box(0.18, 0.16, 0.18, -0.42, 0.78, 0, F.haut);

  const arm = new ModellBauer();
  arm.box(0.2, 0.64, 0.22, 0, -0.64, 0, haupt);
  arm.box(0.18, 0.16, 0.18, 0, -0.78, 0, F.haut);

  if (typ === 'schwert' || typ === 'bandit' || typ === 'held') {
    arm.boxR(0.07, 0.07, 1.0, 0, -0.72, 0.52, typ === 'held' ? 0xe0e6ee : F.stahl);
    arm.boxR(0.36, 0.09, 0.09, 0, -0.72, 0.05, typ === 'held' ? F.gold : F.holzDunkel);
  }
  if (typ === 'schwert') {
    koerper.box(0.48, 0.2, 0.48, 0, 1.92, 0, F.stahl);
    koerper.box(0.08, 0.18, 0.06, 0, 1.68, 0.23, F.stahl);
    koerper.mitBasis(-0.58, 0.95, 0.1, 0, () => koerper.zylR(0.32, 0.08, 0, 0, 0, dunkel, 0, 0, Math.PI / 2, 8));
  }
  if (typ === 'bogen' || typ === 'turm' || typ === 'banditBogen') {
    koerper.kegel(0.32, 0.45, 0, 1.75, 0, dunkel, 6);
    koerper.zyl(0.12, 0.7, 0.12, 1.0, -0.27, F.holz, 6);
    for (let i = 0; i < 3; i++) koerper.box(0.04, 0.2, 0.04, 0.06 + i * 0.06, 1.7, -0.27, F.weiss);
    arm.boxR(0.06, 1.2, 0.06, 0, -0.75, 0.2, F.holzDunkel, 0.0, 0, 0);
    arm.boxR(0.02, 1.15, 0.02, 0, -0.75, 0.05, F.weiss);
  }
  if (typ === 'schild') {
    koerper.box(0.5, 0.26, 0.5, 0, 1.9, 0, F.stahl);
    koerper.kegel(0.12, 0.2, 0, 2.15, 0, haupt, 5);
    koerper.box(0.12, 1.1, 0.8, -0.6, 0.45, 0.15, haupt);
    koerper.box(0.14, 0.14, 0.84, -0.6, 0.95, 0.15, F.stahl);
    koerper.box(0.14, 0.9, 0.14, -0.6, 0.55, 0.15, F.stahl);
    arm.boxR(0.06, 0.06, 0.6, 0, -0.72, 0.3, F.stahl);
    arm.boxR(0.2, 0.16, 0.16, 0, -0.72, 0.6, F.eisen);
  }
  if (typ === 'heiler') {
    // Weisse Kapuze und Schürze, Stab mit grünem Kristall
    koerper.box(0.5, 0.26, 0.5, 0, 1.86, 0, F.weiss);
    koerper.box(0.5, 0.5, 0.08, 0, 1.55, -0.25, F.weiss);
    koerper.box(0.68, 0.46, 0.03, 0, 0.72, 0.2, F.weiss);
    koerper.box(0.16, 0.16, 0.03, 0, 1.18, 0.2, 0x4fd07a);
    arm.boxR(0.07, 1.7, 0.07, 0, -0.6, 0.22, F.holz);
    arm.box(0.22, 0.22, 0.22, 0, 0.25, 0.22, 0x7dffa0);
  }
  if (typ === 'boss') {
    koerper.box(0.5, 0.12, 0.5, 0, 1.78, 0, F.gold);
    for (const [cx, cz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2], [0, 0.22]]) koerper.box(0.1, 0.22, 0.1, cx, 1.88, cz, F.gold);
    koerper.box(0.8, 1.2, 0.08, 0, 0.6, -0.26, dunkel);
    koerper.box(0.76, 0.2, 0.44, 0, 1.4, 0, F.eisen);
    arm.boxR(0.08, 0.08, 1.2, 0, -0.72, 0.62, F.holzDunkel);
    arm.boxR(0.12, 0.6, 0.4, 0, -0.72, 1.15, F.stahl);
  }
  if (typ === 'bandit' || typ === 'banditBogen') {
    koerper.box(0.46, 0.12, 0.46, 0, 1.68, 0, 0x8a2a2a);
    koerper.box(0.44, 0.14, 0.1, 0, 1.47, 0.18, 0x3a3a3a);
  }
  if (typ === 'bewohner') {
    koerper.box(0.5, 0.5, 0.03, 0, 0.72, 0.2, F.stoff);
    if (team === 'dorf0' || team === 'dorf2') {
      // Strohhut
      koerper.zyl(0.42, 0.06, 0, 1.96, 0, F.stroh, 8);
      koerper.zyl(0.24, 0.2, 0, 2.0, 0, F.stroh, 8, 0.8);
    } else {
      // Kopftuch
      koerper.box(0.47, 0.2, 0.47, 0, 1.84, 0, dunkel);
      koerper.box(0.47, 0.35, 0.08, 0, 1.55, -0.2, dunkel);
    }
  }
  if (typ === 'held') {
    koerper.box(0.46, 0.14, 0.46, 0, 1.78, 0, 0x6b3e1e);
    koerper.box(0.46, 0.3, 0.1, 0, 1.55, -0.2, 0x6b3e1e);
    koerper.box(0.66, 1.0, 0.06, 0, 0.75, -0.24, 0xb83232);
    koerper.mitBasis(-0.58, 0.95, 0.1, 0, () => koerper.zylR(0.3, 0.08, 0, 0, 0, 0x8a5a2a, 0, 0, Math.PI / 2, 8));
  }

  const bein = new ModellBauer();
  bein.box(0.24, 0.85, 0.28, 0, -0.85, 0, team === 'held' ? 0x5a4632 : 0x4a4038);
  bein.box(0.26, 0.2, 0.34, 0, -0.85, 0.03, F.holzDunkel);

  erg = { koerper: koerper.fertig(), bein: bein.fertig(), arm: arm.fertig(), hoehe: 2.0 };
  figurCache.set(key, erg);
  return erg;
}

// Baut eine animierbare Figur als Gruppe
export function erstelleFigur(typ, team) {
  const m = figurModell(typ, team);
  const gruppe = new THREE.Group();
  const koerper = new THREE.Mesh(m.koerper, MAT.vertex);
  koerper.castShadow = true;
  gruppe.add(koerper);
  const teile = { gruppe, koerper, beinL: null, beinR: null, arm: null, hoehe: m.hoehe };
  if (m.glieder) {
    // Wesen mit eigenem Körperbau: beinL, beinR und arm sind nur unsichtbare Taktgeber für die Animation,
    // nachziehen() überträgt ihre Drehung auf die echten Beine, Schwänze und Köpfe.
    teile.beinL = new THREE.Object3D();
    teile.beinR = new THREE.Object3D();
    teile.arm = new THREE.Object3D();
    const glieder = m.glieder.map((d) => {
      const mesh = new THREE.Mesh(d.geo, MAT.vertex);
      mesh.position.set(...d.ort);
      mesh.castShadow = !!d.schatten;
      gruppe.add(mesh);
      return { mesh, d };
    });
    teile.nachziehen = () => {
      for (const { mesh, d } of glieder) d.bewege(mesh, teile, d.ort);
    };
  } else if (m.bein) {
    teile.beinL = new THREE.Mesh(m.bein, MAT.vertex);
    teile.beinL.position.set(-0.15, 0.85, 0);
    teile.beinR = new THREE.Mesh(m.bein, MAT.vertex);
    teile.beinR.position.set(0.15, 0.85, 0);
    teile.arm = new THREE.Mesh(m.arm, MAT.vertex);
    teile.arm.position.set(0.42, 1.5, 0);
    teile.arm.castShadow = true;
    gruppe.add(teile.beinL, teile.beinR, teile.arm);
  }
  return teile;
}
