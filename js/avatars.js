import * as THREE from 'three';
import { angLerp } from './util.js';

export const COLORS = [0x4fc3f7, 0x81c784, 0xffd54f, 0xba68c8, 0xff8a65];

// Géométries / matériaux partagés (peu de mémoire, peu de draw calls)
const G_BODY = new THREE.CylinderGeometry(0.3, 0.3, 1.1, 10);
const G_HEAD = new THREE.SphereGeometry(0.21, 10, 8);
const G_NOSE = new THREE.BoxGeometry(0.1, 0.1, 0.3);
const G_BLADE = new THREE.BoxGeometry(0.07, 0.07, 1.1);
const M_DARK = new THREE.MeshLambertMaterial({ color: 0x222222 });
const M_BLADE = new THREE.MeshLambertMaterial({ color: 0xaaaaaa });

function labelSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.strokeText(text, 128, 32);
  ctx.fillStyle = '#fff'; ctx.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.2, 0.55, 1);
  return sp;
}

export class Avatar {
  constructor(scene, { name, killer, color }) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.rig = new THREE.Group();
    this.group.add(this.rig);
    this.mat = new THREE.MeshLambertMaterial({ color: killer ? 0x8e1b1b : color });
    const body = new THREE.Mesh(G_BODY, this.mat); body.position.y = 0.75;
    const head = new THREE.Mesh(G_HEAD, this.mat); head.position.y = 1.5;
    const nose = new THREE.Mesh(G_NOSE, M_DARK); nose.position.set(0, 1.5, -0.22);
    this.rig.add(body, head, nose);
    if (killer) {
      this.rig.scale.setScalar(1.15);
      const blade = new THREE.Mesh(G_BLADE, M_BLADE); blade.position.set(0.45, 1.0, -0.5);
      this.rig.add(blade);
    }
    this.label = labelSprite(name);
    this.label.position.y = 2.5;
    this.group.add(this.label);
    scene.add(this.group);
    this.tx = 0; this.tz = 0; this.tr = 0; this.tRigX = 0; this.tRigY = 0;
    this.st = 'healthy'; this.hidden = false;
  }
  setLabel(v) { this.label.visible = v; }
  setHidden(v) { this.hidden = v; }
  setState(st, carried = false) {
    this.st = st;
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
    this.rig.rotation.x += (this.tRigX - this.rig.rotation.x) * k;
    this.rig.position.y += (this.tRigY - this.rig.position.y) * k;
    g.visible = !this.hidden && this.st !== 'dead' && this.st !== 'escaped';
  }
  dispose() {
    this.scene.remove(this.group);
    this.mat.dispose();
    this.label.material.map.dispose();
    this.label.material.dispose();
  }
}
