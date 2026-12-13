import { CFG } from './config.js';
import { resolve, blocked } from './collision.js';
import { clamp, angLerp } from './util.js';

// Entrées clavier / souris (verrouillage du pointeur) + déplacement local avec collisions.
// Les touches sont lues en position physique : ZQSD (AZERTY) et WASD (QWERTY) marchent pareil.
export class Controls {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = {}; this.enabled = false; this.locked = false; this.onLock = () => {};
    this.yaw = 0; this.pitch = 0; this.x = 0; this.z = 0; this.bodyR = 0;
    this.es = 0; this.atk = 0;

    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'KeyE' && !e.repeat) this.es++;
      this.keys[e.code] = true;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked) { canvas.requestPointerLock(); return; }
      if (e.button === 0) this.atk++;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.onLock(this.locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = clamp(this.pitch - e.movementY * 0.0022, -1.25, 1.25);
    });
  }

  reset() { this.keys = {}; this.es = 0; this.atk = 0; this.yaw = 0; this.pitch = 0; this.bodyR = 0; }
  setPos(x, z) { this.x = x; this.z = z; }
  input() {
    const r = (v) => Math.round(v * 100) / 100;
    return { x: r(this.x), z: r(this.z), r: r(this.bodyR), e: !!this.keys.KeyE, es: this.es, a: this.atk };
  }

  update(dt, { speed, canMove, ghost, faceMove }) {
    const k = this.keys;
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let mx = 0, mz = 0;
    if (canMove && (f || s)) {
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      mx = -sy * f + cy * s; mz = -cy * f - sy * s;
      const l = Math.hypot(mx, mz); mx /= l; mz /= l;
      const sp = ghost ? CFG.ghostSpeed : speed;
      this.x += mx * sp * dt; this.z += mz * sp * dt;
      const p = { x: this.x, z: this.z };
      if (ghost) { const B = CFG.bounds - 1; p.x = clamp(p.x, -B, B); p.z = clamp(p.z, -B, B); }
      else resolve(p, CFG.playerRadius);
      this.x = p.x; this.z = p.z;
    }
    if (faceMove) { if (mx || mz) this.bodyR = angLerp(this.bodyR, Math.atan2(-mx, -mz), 1 - Math.exp(-14 * dt)); }
    else this.bodyR = this.yaw;
  }

  placeCamera(camera, { first, ghost }) {
    if (first) { // vue 1ère personne (tueur)
      camera.position.set(this.x, 1.75, this.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(this.pitch, this.yaw, 0);
      return;
    }
    const dist = ghost ? 6 : 3.4, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const bx = Math.sin(this.yaw) * cp, bz = Math.cos(this.yaw) * cp;
    let d = dist;
    if (!ghost) {
      for (let t = 0.4; t <= dist; t += 0.2) {
        if (blocked(this.x + bx * t, this.z + bz * t, 0.25)) { d = Math.max(0.6, t - 0.3); break; }
      }
    }
    camera.position.set(this.x + bx * d, clamp(1.5 - sp * d, 0.35, 12), this.z + bz * d);
    camera.lookAt(this.x, 1.5, this.z);
  }
}
