import { CFG } from './config.js';
import { moveCircle, blocked, roofHeight } from './collision.js';
import { clamp, angLerp } from './util.js';

// Entrées clavier / souris (pointeur verrouillé), déplacement local avec collisions, endurance.
// Les touches sont lues en position physique : ZQSD (AZERTY) et WASD (QWERTY) marchent pareil.
export class Controls {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = {}; this.enabled = false; this.locked = false; this.onLock = () => {};
    this.capture = null;                    // { move(dx,dy), click() } : détourne la souris (mini-jeu Osu)
    this.yaw = 0; this.pitch = 0; this.x = 0; this.z = 0; this.bodyR = 0;
    this.stamMax = CFG.stamMax; this.stam = this.stamMax; this.exh = false; this.stamIdle = 0; this.sprinting = false;
    this.reset();

    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (!e.repeat) {
        if (e.code === 'KeyE') this.es++; else if (e.code === 'KeyF') this.fs++; else if (e.code === 'KeyR') this.a2++;
        else if (/^(Digit|Numpad)[1-3]$/.test(e.code)) {
          const n = +e.code.slice(-1);
          if (this.digit) this.digit(n - 1); else if (n === 1) this.u1++; else if (n === 2) this.u2++; else this.u3++;
        }
      }
      this.keys[e.code] = true;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked) { canvas.requestPointerLock(); return; }
      if (this.capture) { if (e.button === 0) this.capture.click(); return; }
      if (e.button === 0) this.atk++; else if (e.button === 2) this.a1++;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.onLock(this.locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      if (this.capture) { this.capture.move(e.movementX, e.movementY); return; }
      this.yaw -= e.movementX * 0.0022;
      this.pitch = clamp(this.pitch - e.movementY * 0.0022, -1.25, 1.25);
    });
  }

  reset() {
    this.keys = {}; this.es = 0; this.atk = 0; this.a1 = 0; this.a2 = 0; this.fs = 0; this.gr = 0; this.gk = 0; this.fa = 0;
    this.u1 = 0; this.u2 = 0; this.u3 = 0; this.mn = false; this.digit = null;   // digit : détourne 1-3 (sélection de caméra du moniteur)
    this.yaw = 0; this.pitch = 0; this.bodyR = 0; this.m = false; this.capture = null;
    this.stamMax = CFG.stamMax; this.stam = this.stamMax; this.exh = false; this.stamIdle = 0; this.sprinting = false;
  }
  setPos(x, z) { this.x = x; this.z = z; }
  input() {
    const r = (v) => Math.round(v * 100) / 100;
    return {
      x: r(this.x), z: r(this.z), r: r(this.bodyR), yw: r(this.yaw), e: !!this.keys.KeyE, es: this.es, a: this.atk,
      a1: this.a1, a2: this.a2, fs: this.fs, gr: this.gr, gk: this.gk, fa: this.fa, sp: this.sprinting ? 1 : 0, m: this.m,
      u1: this.u1, u2: this.u2, u3: this.u3, mn: this.mn,
    };
  }

  // o : { speed, sprintSpeed, mult, canMove, canSprint, noDrain, fleet, ghost, faceMove, forced:{dx,dz,speed}|null }
  update(dt, o) {
    const k = this.keys;
    if (o.forced) { // ruée imposée (Dur à cuire, ruée d'Herobrine)
      const p = moveCircle(this.x, this.z, o.forced.dx * o.forced.speed * dt, o.forced.dz * o.forced.speed * dt, o.radius || CFG.playerRadius);
      this.x = p.x; this.z = p.z; this.sprinting = false;
      if (o.faceMove) this.bodyR = Math.atan2(-o.forced.dx, -o.forced.dz); else this.bodyR = this.yaw;
      return;
    }
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let mx = 0, mz = 0;
    if (o.canMove && (f || s)) {
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      mx = -sy * f + cy * s; mz = -cy * f - sy * s;
      const l = Math.hypot(mx, mz); mx /= l; mz /= l;
    }
    const moving = !!(mx || mz);

    // Endurance : le sprint (Shift) consomme, sinon elle se régénère après un court délai
    const want = !!(k.ShiftLeft || k.ShiftRight) && moving && o.canSprint && !o.ghost && !this.exh && this.stam > 0;
    this.sprinting = want;
    if (want) {
      if (!o.noDrain) this.stam -= CFG.stamDrain * (o.fleet ? 0.65 : 1) * dt;
      this.stamIdle = 0;
      if (this.stam <= 0) { this.stam = 0; this.exh = true; }
    } else {
      this.stamIdle += dt;
      if (this.stamIdle > CFG.stamDelay) this.stam = Math.min(this.stamMax, this.stam + CFG.stamRegen * (o.fleet ? 1.3 : 1) * dt);
      if (this.exh && this.stam >= CFG.stamResume) this.exh = false;
    }

    if (moving) {
      const sp = o.ghost ? CFG.ghostSpeed : (want ? o.sprintSpeed : o.speed) * (o.mult || 1);
      let p;
      if (o.ghost || o.noclip) { const B = CFG.bounds - 1; p = { x: clamp(this.x + mx * sp * dt, -B, B), z: clamp(this.z + mz * sp * dt, -B, B) }; }
      else p = moveCircle(this.x, this.z, mx * sp * dt, mz * sp * dt, o.radius || CFG.playerRadius);
      this.x = p.x; this.z = p.z;
    }
    if (o.faceMove) { if (moving) this.bodyR = angLerp(this.bodyR, Math.atan2(-mx, -mz), 1 - Math.exp(-14 * dt)); }
    else this.bodyR = this.yaw;
  }

  placeCamera(camera, { first, ghost, eye = 1.75 }) {
    if (first) { // vue 1ère personne (tueur) : hauteur des yeux propre à chaque tueur
      camera.position.set(this.x, eye, this.z);
      camera.rotation.order = 'YXZ'; camera.rotation.set(this.pitch, this.yaw, 0);
      return;
    }
    const dist = ghost ? 6 : 3.4, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const bx = Math.sin(this.yaw) * cp, bz = Math.cos(this.yaw) * cp;
    let d = dist;
    if (!ghost) {
      for (let t = 0.2; t <= dist; t += 0.2) {
        if (blocked(this.x + bx * t, this.z + bz * t, 0.25)) { d = Math.max(0.3, t - 0.3); break; }
      }
    }
    const cx = this.x + bx * d, cz = this.z + bz * d;
    let cy = clamp(1.5 - sp * d, 0.35, 12);
    if (!ghost) { const rh = roofHeight(cx, cz); if (rh) cy = Math.min(cy, rh - 0.3); }   // reste sous le plafond dans un bâtiment
    camera.position.set(cx, cy, cz);
    camera.lookAt(this.x, 1.5, this.z);
  }
}
