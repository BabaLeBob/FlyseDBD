import * as THREE from 'three';
import { angLerp } from './util.js';
import { KILLERS } from './killers.js';
import { SURVIVORS } from './characters.js';
import { wireCreature } from './creatures.js';

// Couleurs de survivants génériques : volontairement ternes (peu visibles, jamais confondues avec un tueur)
export const COLORS = [0x6f7a6a, 0x7a6f66, 0x66707a, 0x7a6a72, 0x77735f];

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const GEO = {
  body: new THREE.CylinderGeometry(0.3, 0.3, 1.1, 10), head: new THREE.SphereGeometry(0.21, 10, 8), nose: box(0.1, 0.1, 0.3),
  sphere: new THREE.SphereGeometry(1, 10, 8), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cone: new THREE.ConeGeometry(1, 1, 8),
};
const cache = new Map();
const MAT = (c) => { if (!cache.has(c)) cache.set(c, new THREE.MeshLambertMaterial({ color: c })); return cache.get(c); };
const BASIC = (c) => new THREE.MeshBasicMaterial({ color: c });
const SKIN = 0xb8906a;

function labelSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.strokeText(text, 128, 32);
  ctx.fillStyle = '#fff'; ctx.fillText(text, 128, 32);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sp.scale.set(2.2, 0.55, 1);
  return sp;
}

export class Avatar {
  // opts : { name, killer, color, kt (tueur), ch (personnage survivant), ghost (illusion) }
  constructor(scene, { name, killer, color, kt, ch, ghost }) {
    this.scene = scene; this.kt = kt; this.killer = killer; this.ghost = !!ghost; this.own = [];
    this.group = new THREE.Group(); this.rig = new THREE.Group(); this.group.add(this.rig);
    this.parts = new THREE.Group(); this.rig.add(this.parts);
    this.mat = null; this.eyes = null; this.sc = 1;
    let labelY = 2.5;
    const add = (geo, c, x, y, z, sx = 1, sy = 1, sz = 1, parent = this.parts, basic = false) => {
      let mat;
      if (this.ghost) { mat = new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.5 }); this.own.push(mat); }
      else mat = basic ? BASIC(c) : MAT(c);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m);
      return m;
    };
    const tinted = (geo, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, this.mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); this.parts.add(m); return m; };

    if (!killer) { // ----- survivants : formes simples, couleurs ternes -----
      const look = SURVIVORS[ch] || SURVIVORS.human;
      if (ch === 'alex') {
        this.mat = new THREE.MeshLambertMaterial({ color: 0x4f7a4a });
        add(box(0.22, 0.7, 0.22), 0x5a4632, -0.12, 0.35, 0); add(box(0.22, 0.7, 0.22), 0x5a4632, 0.12, 0.35, 0);
        tinted(box(0.5, 0.7, 0.26), 0, 1.05, 0);
        add(box(0.2, 0.7, 0.2), SKIN, -0.37, 1.05, 0); add(box(0.2, 0.7, 0.2), SKIN, 0.37, 1.05, 0);
        add(box(0.44, 0.44, 0.44), SKIN, 0, 1.6, 0); add(box(0.46, 0.14, 0.46), 0x9a5a2a, 0, 1.86, 0); add(box(0.46, 0.34, 0.1), 0x9a5a2a, 0, 1.68, 0.18);
        add(box(0.1, 0.06, 0.02), 0x2a3a2a, -0.1, 1.63, -0.225); add(box(0.1, 0.06, 0.02), 0x2a3a2a, 0.1, 1.63, -0.225);
        labelY = 2.4;
      } else if (ch === 'guard') {
        this.mat = new THREE.MeshLambertMaterial({ color: 0x3d3a5a });
        add(box(0.2, 0.75, 0.2), 0x2c2b45, -0.11, 0.38, 0); add(box(0.2, 0.75, 0.2), 0x2c2b45, 0.11, 0.38, 0);
        tinted(box(0.52, 0.8, 0.28), 0, 1.1, 0);
        add(box(0.16, 0.7, 0.16), 0x3d3a5a, -0.36, 1.1, 0); add(box(0.16, 0.7, 0.16), 0x3d3a5a, 0.36, 1.1, 0);
        add(GEO.sphere, SKIN, 0, 1.68, 0, 0.21, 0.23, 0.21); add(GEO.cyl, 0x2c2b45, 0, 1.86, 0, 0.23, 0.1, 0.23); add(box(0.3, 0.03, 0.2), 0x2c2b45, 0, 1.82, -0.2);
        add(box(0.1, 0.08, 0.02), 0xa89838, 0, 1.12, -0.15);
        labelY = 2.5;
      } else if (ch === 'tails') {
        this.mat = new THREE.MeshLambertMaterial({ color: 0xa8743a });
        this.sc = 0.88;
        add(box(0.14, 0.5, 0.14), 0xe0d2bc, -0.1, 0.25, 0); add(box(0.14, 0.5, 0.14), 0xe0d2bc, 0.1, 0.25, 0);
        tinted(GEO.sphere, 0, 0.85, 0, 0.3, 0.38, 0.26); add(GEO.sphere, 0xe0d2bc, 0, 0.82, -0.12, 0.2, 0.28, 0.15);
        tinted(GEO.sphere, 0, 1.4, 0, 0.32, 0.28, 0.3); add(GEO.sphere, 0xe0d2bc, 0, 1.33, -0.2, 0.17, 0.12, 0.12);
        const ear = (x) => { const e = add(GEO.cone, 0xa8743a, x, 1.8, 0, 0.12, 0.3, 0.1); e.rotation.z = x > 0 ? -0.2 : 0.2; };
        ear(-0.2); ear(0.2);
        for (const s of [-1, 1]) { const t = add(GEO.cone, 0xa8743a, s * 0.22, 0.55, 0.36, 0.14, 0.6, 0.14); t.rotation.x = -1.2; t.rotation.z = s * 0.5; add(GEO.sphere, 0xe0d2bc, s * 0.3, 0.4, 0.62, 0.1, 0.1, 0.1); }
        add(GEO.sphere, 0xe0d2bc, -0.34, 0.9, 0, 0.1, 0.1, 0.1); add(GEO.sphere, 0xe0d2bc, 0.34, 0.9, 0, 0.1, 0.1, 0.1);
        add(GEO.sphere, 0xd8dde0, -0.1, 1.45, -0.27, 0.06, 0.07, 0.03); add(GEO.sphere, 0xd8dde0, 0.1, 1.45, -0.27, 0.06, 0.07, 0.03);
        labelY = 2.2;
      } else { // survivant générique : capsule terne
        this.mat = new THREE.MeshLambertMaterial({ color: color || COLORS[0] });
        const body = new THREE.Mesh(GEO.body, this.mat); body.position.y = 0.75;
        const head = new THREE.Mesh(GEO.head, this.mat); head.position.y = 1.5;
        this.parts.add(body, head);
      }
      add(GEO.nose, 0x222222, 0, 1.4, -0.24, 0.5, 0.5, 0.5);
      this.rig.scale.setScalar(this.sc);
      this.piece = new THREE.Mesh(box(0.3, 0.3, 0.3), BASIC(0x4dd0e1)); this.piece.position.y = 2.2; this.piece.visible = false;
      this.group.add(this.piece);
      void look;
    } else if (kt === 'slender') {
      labelY = 3.0;
      add(box(0.46, 1.1, 0.26), 0x0b0b0b, 0, 1.35, 0);
      add(box(0.14, 0.95, 0.14), 0x0b0b0b, -0.1, 0.48, 0); add(box(0.14, 0.95, 0.14), 0x0b0b0b, 0.1, 0.48, 0);
      add(box(0.07, 1.25, 0.07), 0x0b0b0b, -0.29, 1.2, 0); add(box(0.07, 1.25, 0.07), 0x0b0b0b, 0.29, 1.2, 0);
      add(box(0.12, 0.6, 0.02), 0xf2f2f2, 0, 1.45, -0.14); add(box(0.05, 0.5, 0.02), 0x111111, 0, 1.4, -0.15);
      add(GEO.sphere, 0xf0f0f0, 0, 2.15, 0, 0.19, 0.27, 0.19);
    } else if (kt === 'herobrine') {
      labelY = 2.5;
      add(box(0.22, 0.7, 0.22), 0x4a3db0, -0.12, 0.35, 0); add(box(0.22, 0.7, 0.22), 0x4a3db0, 0.12, 0.35, 0);
      add(box(0.5, 0.7, 0.26), 0x20b2b2, 0, 1.05, 0);
      add(box(0.2, 0.7, 0.2), 0xb07850, -0.37, 1.05, 0); add(box(0.2, 0.7, 0.2), 0xb07850, 0.37, 1.05, 0);
      add(box(0.46, 0.46, 0.46), 0xb07850, 0, 1.63, 0); add(box(0.48, 0.1, 0.48), 0x2b1a10, 0, 1.88, 0);
      this.eyes = new THREE.Group(); this.rig.add(this.eyes);
      add(box(0.13, 0.07, 0.02), 0xffffff, -0.11, 1.66, -0.24, 1, 1, 1, this.eyes, true);
      add(box(0.13, 0.07, 0.02), 0xffffff, 0.11, 1.66, -0.24, 1, 1, 1, this.eyes, true);
    } else if (kt === 'sonic') { // hérisson bleu aux yeux noirs et au sourire de dents pointues
      labelY = 2.4;
      const BLUE = 0x2349d6, PEACH = 0xf2a888;
      add(box(0.12, 0.7, 0.12), BLUE, -0.1, 0.45, 0); add(box(0.12, 0.7, 0.12), BLUE, 0.1, 0.45, 0);
      add(box(0.26, 0.16, 0.44), 0x6a6a8a, -0.1, 0.08, -0.06); add(box(0.26, 0.16, 0.44), 0x6a6a8a, 0.1, 0.08, -0.06);
      add(box(0.27, 0.06, 0.22), 0xf2f2f2, -0.1, 0.2, -0.02); add(box(0.27, 0.06, 0.22), 0xf2f2f2, 0.1, 0.2, -0.02);
      add(GEO.sphere, BLUE, 0, 1.05, 0, 0.22, 0.4, 0.18); add(GEO.sphere, PEACH, 0, 1.05, -0.12, 0.13, 0.28, 0.1);
      add(box(0.07, 0.68, 0.07), PEACH, -0.3, 0.95, 0); add(box(0.07, 0.68, 0.07), PEACH, 0.3, 0.95, 0);
      add(GEO.sphere, 0xf4f4f4, -0.3, 0.55, 0, 0.11, 0.11, 0.11); add(GEO.sphere, 0xf4f4f4, 0.3, 0.55, 0, 0.11, 0.11, 0.11);
      add(GEO.sphere, BLUE, 0, 1.65, 0, 0.34, 0.33, 0.33);
      for (const x of [-0.26, 0, 0.26]) { const q = add(GEO.cone, BLUE, x, 1.78 - Math.abs(x) * 0.5, 0.34, 0.15, 0.75, 0.15); q.rotation.x = 1.25; q.rotation.z = x * 1.2; }
      add(GEO.cone, BLUE, -0.2, 2.0, -0.02, 0.13, 0.32, 0.1); add(GEO.cone, BLUE, 0.2, 2.0, -0.02, 0.13, 0.32, 0.1);
      add(GEO.sphere, PEACH, 0, 1.52, -0.22, 0.3, 0.22, 0.2);
      add(GEO.sphere, 0x050505, -0.14, 1.72, -0.3, 0.15, 0.18, 0.05); add(GEO.sphere, 0x050505, 0.14, 1.72, -0.3, 0.15, 0.18, 0.05);
      add(GEO.sphere, 0xff2020, -0.14, 1.72, -0.345, 0.025, 0.025, 0.02, this.parts, true); add(GEO.sphere, 0xff2020, 0.14, 1.72, -0.345, 0.025, 0.025, 0.02, this.parts, true);
      add(GEO.sphere, 0x050505, 0, 1.6, -0.42, 0.05, 0.04, 0.04);
      add(box(0.46, 0.13, 0.02), 0x2a0a10, 0, 1.44, -0.42);
      for (let i = -4; i <= 4; i++) add(box(0.04, 0.11, 0.02), 0xe8dc9a, i * 0.052, 1.44, -0.435);
    } else if (kt === 'mold') { // 4 formes : masse de moisissure, entité possédée, cadavre possédé, vrai monstre
      labelY = 1.4;
      const blob = new THREE.Group();
      const lump = (x, y, z, r, c) => { const m = new THREE.Mesh(GEO.sphere, MAT(c)); m.position.set(x, y, z); m.scale.set(r, r * 0.8, r); blob.add(m); };
      lump(0, 0.32, 0, 0.55, 0x16160a); lump(0.38, 0.2, 0.18, 0.34, 0x5a5a14); lump(-0.42, 0.18, -0.12, 0.32, 0x16160a);
      lump(0.1, 0.16, -0.46, 0.3, 0x5a5a14); lump(-0.2, 0.2, 0.42, 0.28, 0x16160a); lump(0.55, 0.12, -0.3, 0.2, 0x6b6a1a);
      for (let i = 0; i < 7; i++) { const a = i * 0.9, sp = new THREE.Mesh(GEO.cone, MAT(0x0a0a06)); sp.position.set(Math.cos(a) * 0.4, 0.62, Math.sin(a) * 0.4); sp.scale.set(0.06, 0.3 + (i % 3) * 0.1, 0.06); sp.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); blob.add(sp); }
      const corpse = new THREE.Group();
      add(GEO.body, 0x2a2a12, 0, 0.75, 0, 1, 1, 1, corpse); add(GEO.head, 0x3a3a18, 0, 1.5, 0, 1, 1, 1, corpse);
      add(box(0.08, 0.05, 0.02), 0xffe14a, -0.08, 1.52, -0.19, 1, 1, 1, corpse, true); add(box(0.08, 0.05, 0.02), 0xffe14a, 0.08, 1.52, -0.19, 1, 1, 1, corpse, true);
      const ent = wireCreature(); ent.scale.setScalar(0.33);
      this.forms = { blob, entity: ent, corpse, monster: wireCreature() };
      this.formLabelY = { blob: 1.7, entity: 1.7, corpse: 2.3, monster: 5.0 };
      for (const g of Object.values(this.forms)) { g.visible = false; this.rig.add(g); }
      this.forms.monster.scale.setScalar(1.3); this.forms.blob.scale.set(1.35, 1.35, 1.35);
      this.form = 'blob'; this.forms.blob.visible = true; this.age = 0;
    } else { // freddy
      labelY = 2.5;
      add(GEO.cyl, 0x6b3f1d, 0, 0.85, 0, 0.36, 0.9, 0.34);
      add(GEO.sphere, 0x9a6a3a, 0, 0.85, -0.18, 0.26, 0.35, 0.18);
      add(GEO.sphere, 0x6b3f1d, 0, 1.55, 0, 0.3, 0.3, 0.3);
      add(GEO.sphere, 0x6b3f1d, -0.24, 1.82, 0, 0.12, 0.12, 0.08); add(GEO.sphere, 0x6b3f1d, 0.24, 1.82, 0, 0.12, 0.12, 0.08);
      add(GEO.sphere, 0xc9955a, 0, 1.47, -0.22, 0.17, 0.12, 0.12);
      add(GEO.sphere, 0xffffff, -0.11, 1.62, -0.25, 0.06, 0.06, 0.04); add(GEO.sphere, 0xffffff, 0.11, 1.62, -0.25, 0.06, 0.06, 0.04);
      add(GEO.cyl, 0x111111, 0, 1.97, 0, 0.14, 0.24, 0.14); add(GEO.cyl, 0x111111, 0, 1.85, 0, 0.21, 0.03, 0.21);
      add(box(0.22, 0.07, 0.04), 0x111111, 0, 1.22, -0.22);
      add(box(0.16, 0.7, 0.16), 0x6b3f1d, -0.46, 0.95, 0); add(box(0.16, 0.7, 0.16), 0x6b3f1d, 0.46, 0.95, 0);
      add(box(0.18, 0.4, 0.18), 0x6b3f1d, -0.16, 0.2, 0); add(box(0.18, 0.4, 0.18), 0x6b3f1d, 0.16, 0.2, 0);
    }
    if (killer) { // les tueurs sont nettement plus grands que les survivants
      this.sc = (KILLERS[kt] && KILLERS[kt].scale) || 1.3;
      this.rig.scale.setScalar(this.sc);
      const col = kt === 'slender' || kt === 'mold' ? 0x050505 : kt === 'herobrine' ? 0x4dd0e1 : 0x6b3f1d;
      this.swingMesh = new THREE.Mesh(box(kt === 'slender' ? 0.12 : 0.2, 0.12, 1), BASIC(col));
      this.swingMesh.visible = false; this.group.add(this.swingMesh);
      labelY *= this.sc;
    }
    if (name && !ghost) { this.label = labelSprite(name); this.label.position.y = labelY; this.group.add(this.label); }
    scene.add(this.group);
    this.tx = 0; this.tz = 0; this.tr = 0; this.tRigX = 0; this.tRigY = 0;
    this.st = 'healthy'; this.hidden = false; this.swingT = 0; this.spin = false; this.spinPrev = false;
  }
  setLabel(v) { if (this.label) this.label.visible = v; }
  setHidden(v) { this.hidden = v; }
  setPiece(v) { if (this.piece) this.piece.visible = v; }
  setForm(f) { // La Moisissure : change de corps
    if (!this.forms || !this.forms[f] || f === this.form) return;
    this.form = f;
    for (const [k, g] of Object.entries(this.forms)) g.visible = k === f;
    if (this.label) this.label.position.y = this.formLabelY[f];
  }
  setSpin(v) { this.spin = !!v; }   // Sonic.exe : mise en boule / roulade
  setCloak(v) { if (this.eyes) this.parts.visible = !v; }   // Herobrine : seuls les yeux restent visibles
  swing(range) {
    if (!this.swingMesh) return;
    this.swingMesh.scale.z = range; this.swingMesh.position.set(0, 1.1 * this.sc, -range / 2 - 0.4);
    this.swingMesh.visible = true; this.swingT = 0.2;
  }
  setState(st, carried = false) {
    this.st = st;
    if (!this.mat) return;
    this.mat.emissive.setHex(st === 'injured' || st === 'downed' ? 0x550000 : st === 'hooked' ? 0x990000 : 0);
    this.tRigX = st === 'downed' ? -Math.PI / 2 : 0;
    this.tRigY = st === 'downed' ? (carried ? 1.3 : 0.32) : st === 'hooked' ? 0.6 : 0;
  }
  setTarget(x, z, r) { this.tx = x; this.tz = z; this.tr = r; }
  snapTo(x, z, r) { this.setTarget(x, z, r); this.group.position.set(x, 0, z); this.group.rotation.y = r; }
  update(dt) {
    const k = 1 - Math.exp(-16 * dt), g = this.group;
    g.position.x += (this.tx - g.position.x) * k;
    g.position.z += (this.tz - g.position.z) * k;
    g.rotation.y = angLerp(g.rotation.y, this.tr, k);
    if (this.forms) { this.age += dt; this.forms.blob.scale.y = 1.35 * (1 + 0.08 * Math.sin(this.age * 3)); this.forms.monster.rotation.y = Math.sin(this.age * 0.8) * 0.08; }
    if (this.spin) { // boule qui roule
      this.rig.rotation.x -= dt * 22; this.rig.scale.setScalar(this.sc * 0.62); this.rig.position.y = 0.75 * this.sc * 0.62 + 0.25; this.spinPrev = true;
    } else {
      if (this.spinPrev) { this.spinPrev = false; this.rig.rotation.x = 0; this.rig.scale.setScalar(this.sc); this.rig.position.y = 0; }
      this.rig.rotation.x += (this.tRigX - this.rig.rotation.x) * k;
      this.rig.position.y += (this.tRigY - this.rig.position.y) * k;
    }
    g.visible = !this.hidden && this.st !== 'dead' && this.st !== 'escaped';
    if (this.swingT > 0 && (this.swingT -= dt) <= 0) this.swingMesh.visible = false;
  }
  dispose() {
    this.scene.remove(this.group);
    if (this.mat) this.mat.dispose();
    for (const m of this.own) m.dispose();
    if (this.label) { this.label.material.map.dispose(); this.label.material.dispose(); }
  }
}
