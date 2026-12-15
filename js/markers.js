import * as THREE from 'three';

// Marqueurs visibles à travers les murs (aura) + traces de pas (compétence Pisteur).
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.lineWidth = 7; g.strokeStyle = '#fff'; g.beginPath(); g.arc(32, 32, 22, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 8, 0, 7); g.fill();
  return new THREE.CanvasTexture(c);
}

export class Markers {
  constructor(scene, n = 24) {
    const tex = dotTexture();
    this.pool = []; this.i = 0;
    for (let k = 0; k < n; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false }));
      sp.scale.set(1.1, 1.1, 1); sp.renderOrder = 999; sp.visible = false;
      scene.add(sp); this.pool.push(sp);
    }
  }
  begin() { this.i = 0; }
  add(x, z, color, y = 1.4) {
    if (this.i >= this.pool.length) return;
    const sp = this.pool[this.i++];
    sp.position.set(x, y, z); sp.material.color.setHex(color); sp.visible = true;
  }
  end() { for (let j = this.i; j < this.pool.length; j++) this.pool[j].visible = false; }
}

export class Scratches {
  constructor(scene, n = 48) {
    const geo = new THREE.PlaneGeometry(0.45, 0.45); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0.75, fog: false });
    this.m = []; this.n = 0; this.mat = mat;
    for (let k = 0; k < n; k++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.userData.life = 0; scene.add(m); this.m.push(m); }
  }
  add(x, z) {
    const m = this.m[this.n++ % this.m.length];
    m.position.set(x, 0.05, z); m.userData.life = 5; m.visible = true;
  }
  update(dt, show) {
    for (const m of this.m) {
      if (m.userData.life > 0) m.userData.life -= dt;
      m.visible = show && m.userData.life > 0;
    }
  }
  clear() { for (const m of this.m) { m.userData.life = 0; m.visible = false; } }
}
