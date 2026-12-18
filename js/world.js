import * as THREE from 'three';
import { CFG, MAP } from './config.js';
import { wireCreature } from './creatures.js';

const BG = 0x06080c;
const GEN_COLORS = [0x56627a, 0x6a6a45, 0x66507a];   // couleur de base selon le type de mini-jeu

function paperTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 88;
  const g = c.getContext('2d');
  g.fillStyle = '#efe9d6'; g.fillRect(0, 0, 64, 88);
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(32, 14); g.lineTo(32, 56); g.moveTo(32, 26); g.lineTo(18, 44); g.moveTo(32, 26); g.lineTo(46, 44);
  g.moveTo(32, 56); g.lineTo(22, 78); g.moveTo(32, 56); g.lineTo(42, 78); g.stroke();
  g.beginPath(); g.arc(32, 10, 6, 0, 7); g.stroke();
  for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(Math.random() * 64, Math.random() * 88); g.lineTo(Math.random() * 64, Math.random() * 88); g.stroke(); }
  return new THREE.CanvasTexture(c);
}
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Décor statique : tout est en InstancedMesh (quelques draw calls pour des centaines d'objets).
export function buildWorld(scene) {
  const B = CFG.bounds;
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, 0.009);
  scene.add(new THREE.HemisphereLight(0x7788bb, 0x101810, 1.0));
  const moon = new THREE.DirectionalLight(0x99aaff, 0.6);
  moon.position.set(-20, 40, 10); scene.add(moon);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(B * 2, B * 2), new THREE.MeshLambertMaterial({ color: 0x1b2a1b }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const grid = new THREE.GridHelper(B * 2, B, 0x253625, 0x1f2d1f);
  grid.position.y = 0.01; scene.add(grid);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  const inst = (geo, mat, list, fn) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => {
      const { pos, scl, rotY = 0, color } = fn(it, i);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      m4.compose(pos, q, scl); im.setMatrixAt(i, m4);
      if (color !== undefined) im.setColorAt(i, col.set(color));
    });
    scene.add(im);
    return im;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const unit = new THREE.BoxGeometry(1, 1, 1);

  // Murs : bordure + clôtures + murs des bâtiments (une seule instance de boîte) + mobilier
  const solids = [
    ...[[0, -B, B * 2 + 1, 1], [0, B, B * 2 + 1, 1], [-B, 0, 1, B * 2 + 1], [B, 0, 1, B * 2 + 1]].map(([x, z, w, d]) => ({ x, z, w, d, h: 3, c: 0x24272f })),
    ...MAP.walls.map(([x, z, w, d]) => ({ x, z, w, d, h: 1.8, c: 0x555b66 })),
    ...MAP.bwalls.map(([x, z, w, d, h, c]) => ({ x, z, w, d, h, c })),
    ...MAP.furn.map(([x, z, w, d, h, c]) => ({ x, z, w, d, h, c })),
  ];
  inst(unit, white, solids, (s) => ({ pos: V(s.x, s.h / 2, s.z), scl: V(s.w, s.h, s.d), color: s.c }));
  // Linteaux au-dessus des portes (le passage reste libre en dessous)
  inst(unit, white, MAP.lintels, ([x, z, w, d, y0, y1, c]) => ({ pos: V(x, (y0 + y1) / 2, z), scl: V(w, y1 - y0, d), color: c }));
  // Sols intérieurs
  inst(unit, white, MAP.floors, ([x, z, w, d, c]) => ({ pos: V(x, 0.03, z), scl: V(w, 0.06, d), color: c }));

  // Toits : dalle (plafond visible de l'intérieur) + pyramide basse par-dessus
  inst(unit, white, MAP.buildings, ([x, z, w, d, h, , rc]) => ({ pos: V(x, h + 0.15, z), scl: V(w + 0.9, 0.3, d + 0.9), color: rc }));
  const roofGeo = new THREE.ConeGeometry(0.7071, 1, 4); roofGeo.rotateY(Math.PI / 4);
  inst(roofGeo, white, MAP.buildings, ([x, z, w, d, h, , rc]) => ({ pos: V(x, h + 0.3 + 0.8, z), scl: V(w + 0.9, 1.6, d + 0.9), color: rc }));
  // Fenêtres (faces extérieures et intérieures), faiblement éclairées
  inst(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: 0x9c7d45, side: THREE.DoubleSide }), MAP.windows,
    ([x, y, z, r]) => ({ pos: V(x, y, z), scl: V(1, 1, 1), rotY: r }));

  // Props : caisses, arbres, rochers, lampadaires
  inst(unit, white, MAP.crates, ([x, z], i) => ({ pos: V(x, 0.6, z), scl: V(1.2, 1.2, 1.2), rotY: i, color: 0x7a5a36 }));
  inst(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 6), white, MAP.trees, ([x, z, k]) => ({ pos: V(x, 0.9, z), scl: V(1, 0.8 + k * 0.6, 1), color: 0x4a3626 }));
  const leaf = (k, l) => col.setHSL(0.3 + k * 0.05, 0.4, l).getHex();
  inst(new THREE.ConeGeometry(1.15, 2.4, 7), white, MAP.trees, ([x, z, k]) => ({ pos: V(x, 2.6 + k * 0.4, z), scl: V(1 + k * 0.3, 1, 1 + k * 0.3), color: leaf(k, 0.13) }));
  inst(new THREE.ConeGeometry(0.85, 2, 7), white, MAP.trees, ([x, z, k]) => ({ pos: V(x, 3.9 + k * 0.5, z), scl: V(1 + k * 0.3, 1, 1 + k * 0.3), color: leaf(k, 0.16) }));
  inst(new THREE.DodecahedronGeometry(0.55, 0), white, MAP.rocks, ([x, z, k], i) => ({ pos: V(x, 0.3, z), scl: V(1 + k * 0.6, 0.8 + k * 0.4, 1 + k * 0.6), rotY: i, color: 0x4d5158 }));
  inst(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), white, MAP.lamps, ([x, z]) => ({ pos: V(x, 1.6, z), scl: V(1, 1, 1), color: 0x2a2a2a }));
  inst(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0a0, fog: false }), MAP.lamps, ([x, z]) => ({ pos: V(x, 3.3, z), scl: V(1, 1, 1) }));

  // Générateurs : AUCUNE lumière ni faisceau (il faut les chercher). Seul l'anneau d'alerte (raté de skill check) reste visible.
  const baseGeo = new THREE.BoxGeometry(1.4, 1, 1.4), topGeo = new THREE.BoxGeometry(0.9, 0.25, 0.9);
  const tankGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.7, 8), pipeGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6);
  const ringGeo = new THREE.RingGeometry(1.5, 1.9, 24); ringGeo.rotateX(-Math.PI / 2);
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x2c2f35 });
  const gens = MAP.gens.map(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const baseMat = new THREE.MeshLambertMaterial({ color: 0x555a63 });
    const base = new THREE.Mesh(baseGeo, baseMat); base.position.y = 0.5;
    const topMat = new THREE.MeshLambertMaterial({ color: 0x3a2222 });      // mat : ne brille pas, la teinte indique la progression de près
    const top = new THREE.Mesh(topGeo, topMat); top.position.y = 1.12;
    const tank = new THREE.Mesh(tankGeo, darkMat); tank.position.set(0.35, 1.35, -0.25);
    const pipe = new THREE.Mesh(pipeGeo, darkMat); pipe.position.set(-0.3, 1.4, 0.25);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0.8, fog: false }));
    ring.position.y = 0.08; ring.visible = false;
    g.add(base, top, tank, pipe, ring); scene.add(g);
    return { baseMat, topMat, ring, p: -1, dis: false };
  });

  // Crochets
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), armGeo = new THREE.BoxGeometry(0.6, 0.08, 0.08);
  const hooks = MAP.hooks.map(([x, z]) => {
    const mat = new THREE.MeshLambertMaterial({ color: 0x6b1e1e });
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const pole = new THREE.Mesh(poleGeo, mat); pole.position.y = 1.2;
    const arm = new THREE.Mesh(armGeo, mat); arm.position.set(0.25, 2.3, 0);
    g.add(pole, arm); scene.add(g);
    return { mat, on: false };
  });

  // Portes de sortie
  const pillarGeo = new THREE.BoxGeometry(0.8, 4, 0.8), portalGeo = new THREE.BoxGeometry(0.15, 3.2, 5);
  const pillarMat = new THREE.MeshLambertMaterial({ color: 0x555a63 });
  const portalMat = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.3, fog: false });
  for (const [x, z] of MAP.exits) {
    const a = new THREE.Mesh(pillarGeo, pillarMat); a.position.set(x, 2, z - 2.5);
    const b = new THREE.Mesh(pillarGeo, pillarMat); b.position.set(x, 2, z + 2.5);
    const p = new THREE.Mesh(portalGeo, portalMat); p.position.set(x, 1.6, z);
    scene.add(a, b, p);
  }

  // Micro de Freddy (projectile)
  const mic = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0x222222 })); stick.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xcccccc })); head.position.z = -0.3;
  mic.add(stick, head); mic.visible = false; scene.add(mic);

  // Chats d'Alex (4 max) : petits animaux simples
  const catMat = new THREE.MeshLambertMaterial({ color: 0x8a7a68 }), catDark = new THREE.MeshLambertMaterial({ color: 0x4a4038 });
  const cats = Array.from({ length: 4 }, () => {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.BoxGeometry(0.22, 0.24, 0.55), catMat, 0, 0.3, 0); add(new THREE.BoxGeometry(0.22, 0.2, 0.2), catMat, 0, 0.42, -0.34);
    add(new THREE.BoxGeometry(0.07, 0.1, 0.05), catDark, -0.07, 0.56, -0.34); add(new THREE.BoxGeometry(0.07, 0.1, 0.05), catDark, 0.07, 0.56, -0.34);
    const tail = add(new THREE.BoxGeometry(0.06, 0.06, 0.45), catDark, 0, 0.42, 0.45); tail.rotation.x = 0.7;
    g.visible = false; scene.add(g); return g;
  });
  // Objets posés (feu d'artifice, TNT, gadget, leurre…) : petite réserve de cubes colorés
  const decor = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.visible = false; scene.add(m); return m; });

  // Nuages de fumée (Bombe fumigène) et anneaux maudits (Sonic.exe)
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x9aa0aa, transparent: true, opacity: 0.55, depthWrite: false });
  const smokes = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), smokeMat); m.visible = false; scene.add(m); return m; });
  const ringGeoC = new THREE.TorusGeometry(0.42, 0.09, 8, 18); ringGeoC.rotateX(Math.PI / 2);
  const cursedRings = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(ringGeoC, new THREE.MeshBasicMaterial({ color: 0xffc933 })); m.visible = false; scene.add(m); return m; });

  // La Moisissure : taches au sol, mini-entités, cadavres
  const discGeo = new THREE.CircleGeometry(1, 30); discGeo.rotateX(-Math.PI / 2);
  const patches = Array.from({ length: 8 }, () => {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: 0x4a4a10, transparent: true, opacity: 0.78, depthWrite: false })); outer.position.y = 0.03;
    const inner = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: 0x0b0b06, transparent: true, opacity: 0.9, depthWrite: false })); inner.position.y = 0.045;
    g.add(outer, inner); g.userData.inner = inner; g.visible = false; scene.add(g); return g;
  });
  const entityPool = Array.from({ length: 6 }, () => { const g = wireCreature(); g.scale.setScalar(0.33); g.visible = false; scene.add(g); return g; });
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x2a2a12 });
  const corpsePool = Array.from({ length: 6 }, () => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.1, 8), bodyMat); b.rotation.z = Math.PI / 2; b.position.set(0, 0.3, 0);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 6), bodyMat); h.position.set(-0.75, 0.3, 0);
    g.add(b, h); g.visible = false; scene.add(g); return g;
  });
  const fogBase = new THREE.Color(0x06080c), fogSick = new THREE.Color(0x1d1a08), tmpCol = new THREE.Color();

  // Éléments dynamiques d'une manche (pages, pièces, caméras) : créés au lancement, retirés à la fin
  const paper = paperTexture(), glow = glowTexture();
  let dyn = [], pages = [], pieces = [];
  let exitOpen = null;
  const own = (o) => { dyn.push(o); scene.add(o); return o; };

  return {
    setFog(d) { scene.fog.density = d; },
    setGen(i, p) {
      const g = gens[i];
      if (g.p === p) return;
      g.p = p; if (!g.dis) g.topMat.color.setHSL(p * 0.33, 0.45, 0.17);
    },
    setGenDisabled(i, d) {   // hors service : plaque noire (réparable à nouveau si réactivé)
      const g = gens[i];
      if (g.dis === d) return;
      g.dis = d;
      if (d) g.topMat.color.setHex(0x0a0a0a); else g.topMat.color.setHSL(Math.max(0, g.p) * 0.33, 0.45, 0.17);
    },
    setGenType(i, t) { gens[i].baseMat.color.setHex(GEN_COLORS[t] || 0x555a63); },
    setAlert(i, v) { gens[i].ring.visible = v; },
    setHook(i, on) { const h = hooks[i]; if (h.on !== on) { h.on = on; h.mat.color.setHex(on ? 0xff4444 : 0x6b1e1e); } },
    setExit(open) {
      if (exitOpen === open) return;
      exitOpen = open; portalMat.color.setHex(open ? 0x33ff77 : 0xff3030); portalMat.opacity = open ? 0.45 : 0.3;
    },
    setMic(p) { mic.visible = !!p; if (p) mic.position.set(p[0], 1.1, p[1]); },
    initRound({ gt, pc, pg, cams = [], dis = [] }) {
      gt.forEach((t, i) => this.setGenType(i, t));
      dis.forEach((i) => this.setGenDisabled(i, true));
      const camBody = new THREE.BoxGeometry(0.45, 0.28, 0.32), camMat = new THREE.MeshLambertMaterial({ color: 0x222428 }), led = new THREE.MeshBasicMaterial({ color: 0xff2020 });
      cams.forEach(([x, z, nx, nz]) => {
        const g = own(new THREE.Group()); g.position.set(x + nx * 0.2, 2.4, z + nz * 0.2); g.rotation.y = Math.atan2(nx, nz);
        g.add(new THREE.Mesh(camBody, camMat)); const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), led); l.position.set(0.15, 0.1, 0.18); g.add(l);
      });
      const pieceGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35), pieceMat = new THREE.MeshBasicMaterial({ color: 0x4dd0e1 });
      pieces = pc.map(([x, z]) => { const m = own(new THREE.Mesh(pieceGeo, pieceMat)); m.position.set(x, 0.4, z); return m; });
      const paperMat = new THREE.MeshBasicMaterial({ map: paper, side: THREE.DoubleSide });
      const glowMat = new THREE.SpriteMaterial({ map: glow, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
      pages = pg.map(([x, z, nx, nz]) => {
        const m = own(new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.75), paperMat));
        m.position.set(x + nx * 0.04, 1.6, z + nz * 0.04); m.rotation.y = Math.atan2(nx, nz);
        const s = own(new THREE.Sprite(glowMat)); s.scale.set(2, 2, 1); s.position.set(x + nx * 0.4, 1.6, z + nz * 0.4);
        return [m, s];
      });
    },
    setCats(list) {
      cats.forEach((g, i) => {
        const c = list[i];
        g.visible = !!c;
        if (c) { g.position.set(c[1], 0, c[2]); g.rotation.y = c[3]; }
      });
    },
    setSmokes(list) { smokes.forEach((m, i) => { const c = list[i]; m.visible = !!c; if (c) { m.position.set(c[0], c[2] * 0.45, c[1]); m.scale.setScalar(c[2]); } }); },
    setCursed(list) { cursedRings.forEach((m, i) => { const c = list[i]; m.visible = !!c; if (c) { m.position.set(c[0], 0.35, c[1]); m.rotation.y += 0.04; } }); },
    setPatches(list) { patches.forEach((g, i) => { const c = list[i]; g.visible = !!c; if (c) { g.scale.set(c[2], 1, c[2]); const k = Math.max(0.01, 0.65 * (1 - c[3])); g.userData.inner.scale.set(k, 1, k); } if (c) g.position.set(c[0], 0, c[1]); }); },
    setEntities(list) { entityPool.forEach((g, i) => { const c = list[i]; g.visible = !!c; if (c) { g.position.set(c[1], 0, c[2]); g.rotation.y = c[3]; } }); },
    setCorpses(list) { corpsePool.forEach((g, i) => { const c = list[i]; g.visible = !!c; if (c) { g.position.set(c[1], 0, c[2]); g.rotation.y = (c[0] * 1.7) % 6.28; } }); },
    setCorruption(p) {   // la brume vire au jaune malade quand la corruption monte
      tmpCol.lerpColors(fogBase, fogSick, Math.max(0, Math.min(1, p)));
      scene.fog.color.copy(tmpCol); scene.background.copy(tmpCol);
    },
    setDecor(items) {   // items : [{ x, z, y?, c (couleur), s? (taille) }]
      decor.forEach((m, i) => {
        const it = items[i];
        m.visible = !!it;
        if (it) { m.position.set(it.x, it.y ?? 0.3, it.z); m.material.color.setHex(it.c); m.scale.setScalar(it.s || 1); m.rotation.y += 0.03; }
      });
    },
    setPage(i, got) { if (pages[i]) { pages[i][0].visible = !got; pages[i][1].visible = !got; } },
    setPiece(i, x, y, z, vis) { const m = pieces[i]; if (m) { m.visible = vis; m.position.set(x, y, z); m.rotation.y += 0.02; } },
    reset() {
      gens.forEach((_, i) => { this.setGenDisabled(i, false); this.setGen(i, 0); this.setGenType(i, -1); this.setAlert(i, false); });
      this.setCats([]); this.setDecor([]); this.setSmokes([]); this.setCursed([]); this.setPatches([]); this.setEntities([]); this.setCorpses([]); this.setCorruption(0);
      hooks.forEach((_, i) => this.setHook(i, false));
      this.setExit(false); this.setMic(null);
      for (const o of dyn) scene.remove(o);
      dyn = []; pages = []; pieces = [];
    },
  };
}
