import * as THREE from 'three';
import { CFG, MAP } from './config.js';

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
  scene.fog = new THREE.FogExp2(BG, 0.012);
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

  // Murs : bordure + clôtures + bâtiments (une seule instance de boîte)
  const solids = [
    ...[[0, -B, B * 2 + 1, 1], [0, B, B * 2 + 1, 1], [-B, 0, 1, B * 2 + 1], [B, 0, 1, B * 2 + 1]].map(([x, z, w, d]) => ({ x, z, w, d, h: 3, c: 0x24272f })),
    ...MAP.walls.map(([x, z, w, d]) => ({ x, z, w, d, h: 1.8, c: 0x555b66 })),
    ...MAP.buildings.map(([x, z, w, d, h, c]) => ({ x, z, w, d, h, c })),
  ];
  inst(unit, white, solids, (s) => ({ pos: V(s.x, s.h / 2, s.z), scl: V(s.w, s.h, s.d), color: s.c }));

  // Toits (pyramides), portes, fenêtres
  const roofGeo = new THREE.ConeGeometry(0.7071, 1, 4); roofGeo.rotateY(Math.PI / 4);
  inst(roofGeo, white, MAP.buildings, ([x, z, w, d, h, , rc]) => ({ pos: V(x, h + 0.9, z), scl: V(w * 1.12, 1.8, d * 1.12), color: rc }));
  inst(unit, white, MAP.buildings, ([x, z, , d]) => ({ pos: V(x, 1.1, z + d / 2 + 0.05), scl: V(1.1, 2.2, 0.12), color: 0x2b1d14 }));
  const wins = [];
  for (const [x, z, w, d, h] of MAP.buildings) for (const sx of [-0.28, 0.28]) { wins.push([x + w * sx, h * 0.6, z + d / 2 + 0.04, 0]); wins.push([x + w * sx, h * 0.6, z - d / 2 - 0.04, Math.PI]); }
  inst(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: 0xffd27a, side: THREE.DoubleSide }), wins,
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

  // Générateurs
  const baseGeo = new THREE.BoxGeometry(1.4, 1, 1.4), topGeo = new THREE.BoxGeometry(0.9, 0.25, 0.9), beamGeo = new THREE.BoxGeometry(0.12, 5, 0.12);
  const ringGeo = new THREE.RingGeometry(1.5, 1.9, 24); ringGeo.rotateX(-Math.PI / 2);
  const gens = MAP.gens.map(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const baseMat = new THREE.MeshLambertMaterial({ color: 0x555a63 });
    const base = new THREE.Mesh(baseGeo, baseMat); base.position.y = 0.5;
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xff3030 });
    const top = new THREE.Mesh(topGeo, lightMat); top.position.y = 1.12;
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.45, fog: false });
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 3.5;
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0.8, fog: false }));
    ring.position.y = 0.08; ring.visible = false;
    g.add(base, top, beam, ring); scene.add(g);
    return { baseMat, lightMat, beamMat, beam, ring, p: -1 };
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

  // Éléments dynamiques d'une manche (pages, pièces) : créés au lancement, retirés à la fin
  const paper = paperTexture(), glow = glowTexture();
  let dyn = [], pages = [], pieces = [];
  let exitOpen = null;
  const own = (o) => { dyn.push(o); scene.add(o); return o; };

  return {
    setFog(d) { scene.fog.density = d; },
    setGen(i, p) {
      const g = gens[i];
      if (g.p === p) return;
      g.p = p; g.lightMat.color.setHSL(p * 0.33, 1, 0.5); g.beamMat.color.setHSL(p * 0.33, 1, 0.5);
    },
    setGenType(i, t) { gens[i].baseMat.color.setHex(GEN_COLORS[t] || 0x555a63); },
    setBeam(i, v) { gens[i].beam.visible = v; },
    setAlert(i, v) { gens[i].ring.visible = v; },
    setHook(i, on) { const h = hooks[i]; if (h.on !== on) { h.on = on; h.mat.color.setHex(on ? 0xff4444 : 0x6b1e1e); } },
    setExit(open) {
      if (exitOpen === open) return;
      exitOpen = open; portalMat.color.setHex(open ? 0x33ff77 : 0xff3030); portalMat.opacity = open ? 0.45 : 0.3;
    },
    setMic(p) { mic.visible = !!p; if (p) mic.position.set(p[0], 1.1, p[1]); },
    initRound({ gt, pc, pg }) {
      gt.forEach((t, i) => this.setGenType(i, t));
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
    setPage(i, got) { if (pages[i]) { pages[i][0].visible = !got; pages[i][1].visible = !got; } },
    setPiece(i, x, y, z, vis) { const m = pieces[i]; if (m) { m.visible = vis; m.position.set(x, y, z); m.rotation.y += 0.02; } },
    reset() {
      gens.forEach((_, i) => { this.setGen(i, 0); this.setGenType(i, -1); this.setAlert(i, false); this.setBeam(i, true); });
      hooks.forEach((_, i) => this.setHook(i, false));
      this.setExit(false); this.setMic(null);
      for (const o of dyn) scene.remove(o);
      dyn = []; pages = []; pieces = [];
    },
  };
}
