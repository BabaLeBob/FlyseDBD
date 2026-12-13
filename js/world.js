import * as THREE from 'three';
import { CFG, MAP } from './config.js';

// Décor statique. Les murs sont dessinés en UN SEUL draw call (InstancedMesh).
export function buildWorld(scene) {
  const B = CFG.bounds, H = 3;
  scene.background = new THREE.Color(0x06080c);
  scene.fog = new THREE.Fog(0x06080c, 8, 52);
  scene.add(new THREE.HemisphereLight(0x7788bb, 0x101810, 0.95));
  const moon = new THREE.DirectionalLight(0x99aaff, 0.55);
  moon.position.set(-20, 40, 10);
  scene.add(moon);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(B * 2, B * 2),
    new THREE.MeshLambertMaterial({ color: 0x1d2b1d })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const grid = new THREE.GridHelper(B * 2, B, 0x2a3b2a, 0x223022);
  grid.position.y = 0.01;
  scene.add(grid);

  // Murs + bordure
  const border = [[0, -B, B * 2 + 1, 1], [0, B, B * 2 + 1, 1], [-B, 0, 1, B * 2 + 1], [B, 0, 1, B * 2 + 1]];
  const all = [...MAP.walls, ...border];
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0x3a3f4a }),
    all.length
  );
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  all.forEach(([x, z, w, d], i) => {
    m.compose(new THREE.Vector3(x, H / 2, z), q, new THREE.Vector3(w, H, d));
    walls.setMatrixAt(i, m);
  });
  scene.add(walls);

  // Générateurs
  const baseGeo = new THREE.BoxGeometry(1.4, 1, 1.4), topGeo = new THREE.BoxGeometry(0.9, 0.25, 0.9);
  const beamGeo = new THREE.BoxGeometry(0.12, 5, 0.12), baseMat = new THREE.MeshLambertMaterial({ color: 0x555a63 });
  const gens = MAP.gens.map(([x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const base = new THREE.Mesh(baseGeo, baseMat); base.position.y = 0.5;
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xff3030 });
    const top = new THREE.Mesh(topGeo, lightMat); top.position.y = 1.12;
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.35 });
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 3.5;
    g.add(base, top, beam);
    scene.add(g);
    return { lightMat, beamMat, p: -1 };
  });

  // Crochets
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), armGeo = new THREE.BoxGeometry(0.6, 0.08, 0.08);
  const hooks = MAP.hooks.map(([x, z]) => {
    const mat = new THREE.MeshLambertMaterial({ color: 0x6b1e1e });
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(poleGeo, mat); pole.position.y = 1.2;
    const arm = new THREE.Mesh(armGeo, mat); arm.position.set(0.25, 2.3, 0);
    g.add(pole, arm);
    scene.add(g);
    return { mat, on: false };
  });

  // Portes de sortie
  const pillarGeo = new THREE.BoxGeometry(0.8, 4, 0.8), portalGeo = new THREE.BoxGeometry(0.15, 3.2, 5);
  const pillarMat = new THREE.MeshLambertMaterial({ color: 0x555a63 });
  const portalMat = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.3 });
  for (const [x, z] of MAP.exits) {
    const a = new THREE.Mesh(pillarGeo, pillarMat); a.position.set(x, 2, z - 2.5);
    const b = new THREE.Mesh(pillarGeo, pillarMat); b.position.set(x, 2, z + 2.5);
    const p = new THREE.Mesh(portalGeo, portalMat); p.position.set(x, 1.6, z);
    scene.add(a, b, p);
  }

  let exitOpen = null;
  return {
    setGen(i, p) {
      const g = gens[i];
      if (g.p === p) return;
      g.p = p;
      g.lightMat.color.setHSL(p * 0.33, 1, 0.5);
      g.beamMat.color.setHSL(p * 0.33, 1, 0.5);
    },
    setHook(i, on) {
      const h = hooks[i];
      if (h.on === on) return;
      h.on = on;
      h.mat.color.setHex(on ? 0xff4444 : 0x6b1e1e);
    },
    setExit(open) {
      if (exitOpen === open) return;
      exitOpen = open;
      portalMat.color.setHex(open ? 0x33ff77 : 0xff3030);
      portalMat.opacity = open ? 0.45 : 0.3;
    },
    reset() {
      gens.forEach((_, i) => this.setGen(i, 0));
      hooks.forEach((_, i) => this.setHook(i, false));
      this.setExit(false);
    },
  };
}
