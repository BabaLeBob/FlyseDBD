import { clamp } from './util.js';

// ---------- Skill check (générateur type 1) : appuie sur ESPACE quand l'aiguille est dans la zone ----------
export class SkillCheck {
  constructor() {
    this.el = document.getElementById('skillcheck');
    this.ctx = this.el.querySelector('canvas').getContext('2d');
    this.active = false; this.onResult = () => {};
    addEventListener('keydown', (e) => {
      if (e.code === 'Space' && this.active) { e.preventDefault(); if (!e.repeat) this.press(); }
    });
  }
  start(lucky) {
    this.active = true; this.t = 0; this.rev = 1.5;                  // 1 tour = 1,5 s
    this.len = lucky ? 1.05 : 0.7; this.great = lucky ? 0.32 : 0.22;  // zone de réussite / zone parfaite (rad)
    this.zs = 1.1 + Math.random() * 3.2;                              // début de zone (rad, depuis le haut)
    this.el.hidden = false;
  }
  cancel() { this.active = false; this.el.hidden = true; }
  finish(kind) { this.active = false; this.el.hidden = true; this.onResult(kind); }
  press() {
    const a = this.t * Math.PI * 2 / this.rev;
    if (a >= this.zs && a <= this.zs + this.great) this.finish(2);
    else if (a >= this.zs && a <= this.zs + this.len) this.finish(1);
    else this.finish(0);
  }
  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const a = this.t * Math.PI * 2 / this.rev;
    if (a > this.zs + this.len + 0.35) return this.finish(0);       // aiguille passée : raté
    const c = this.ctx, S = 180, R = 70, top = -Math.PI / 2;
    c.clearRect(0, 0, S, S);
    c.lineWidth = 14; c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(S / 2, S / 2, R, 0, 7); c.stroke();
    c.strokeStyle = '#fff'; c.beginPath(); c.arc(S / 2, S / 2, R, top + this.zs, top + this.zs + this.len); c.stroke();
    c.strokeStyle = '#ffd54f'; c.beginPath(); c.arc(S / 2, S / 2, R, top + this.zs, top + this.zs + this.great); c.stroke();
    c.lineWidth = 4; c.strokeStyle = '#ff3b3b'; c.beginPath();
    c.moveTo(S / 2 + Math.cos(top + a) * (R - 14), S / 2 + Math.sin(top + a) * (R - 14));
    c.lineTo(S / 2 + Math.cos(top + a) * (R + 14), S / 2 + Math.sin(top + a) * (R + 14)); c.stroke();
  }
}

// ---------- Précision souris façon Osu (générateur type 3) ----------
// Le pointeur reste verrouillé : on dessine un curseur virtuel piloté par les mouvements de souris.
const APPROACH = 0.95, WINDOW = 0.28, GREAT = 0.11, RAD = 44;
export class Osu {
  constructor() {
    this.cv = document.getElementById('osu');
    this.ctx = this.cv.getContext('2d');
    this.active = false; this.onResult = () => {}; this.circles = []; this.pop = [];
  }
  start() {
    this.active = true; this.w = this.cv.width = innerWidth; this.h = this.cv.height = innerHeight;
    this.cx = this.w / 2; this.cy = this.h / 2; this.t = 0; this.next = 0.4;
    this.px = this.w / 2; this.py = this.h / 2; this.circles = []; this.pop = []; this.cv.hidden = false;
  }
  stop() { this.active = false; this.cv.hidden = true; this.circles = []; }
  move(dx, dy) { this.cx = clamp(this.cx + dx, 0, this.w); this.cy = clamp(this.cy + dy, 0, this.h); }
  click() {
    let best = null;
    for (const c of this.circles) {
      if (Math.hypot(c.x - this.cx, c.y - this.cy) > RAD * 1.15 || Math.abs(this.t - c.hit) > WINDOW) continue;
      if (!best || c.hit < best.hit) best = c;
    }
    if (!best) return;
    const r = Math.abs(this.t - best.hit) < GREAT ? 2 : 1;
    this.circles = this.circles.filter((c) => c !== best);
    this.pop.push({ x: best.x, y: best.y, t: 0.3, r });
    this.onResult(r);
  }
  update(dt) {
    if (!this.active) return;
    this.t += dt;
    if (this.t >= this.next) {
      this.px = clamp(this.px + (Math.random() * 2 - 1) * 260, this.w * 0.22, this.w * 0.78);
      this.py = clamp(this.py + (Math.random() * 2 - 1) * 200, this.h * 0.25, this.h * 0.75);
      this.circles.push({ x: this.px, y: this.py, hit: this.t + APPROACH });
      this.next = this.t + 0.8 + Math.random() * 0.25;
    }
    for (const c of [...this.circles]) {
      if (this.t > c.hit + WINDOW) { this.circles = this.circles.filter((o) => o !== c); this.pop.push({ x: c.x, y: c.y, t: 0.3, r: 0 }); this.onResult(0); }
    }
    const g = this.ctx;
    g.clearRect(0, 0, this.w, this.h);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, this.w, this.h);
    g.fillStyle = '#fff'; g.font = '16px system-ui'; g.textAlign = 'center';
    g.fillText('Clique les cercles au bon moment (E pour quitter)', this.w / 2, 40);
    for (const c of this.circles) {
      const k = clamp((c.hit - this.t) / APPROACH, 0, 1);
      g.lineWidth = 5; g.strokeStyle = '#4fc3f7'; g.fillStyle = 'rgba(79,195,247,.25)';
      g.beginPath(); g.arc(c.x, c.y, RAD, 0, 7); g.fill(); g.stroke();
      g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.arc(c.x, c.y, RAD * (1 + 1.8 * k), 0, 7); g.stroke();
    }
    this.pop = this.pop.filter((p) => (p.t -= dt) > 0);
    for (const p of this.pop) {
      g.globalAlpha = p.t / 0.3; g.fillStyle = p.r === 2 ? '#ffd54f' : p.r === 1 ? '#81c784' : '#ff5252';
      g.font = 'bold 22px system-ui'; g.fillText(p.r === 2 ? 'PARFAIT' : p.r === 1 ? 'BIEN' : 'RATÉ', p.x, p.y - 56 + (0.3 - p.t) * 40);
      g.globalAlpha = 1;
    }
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.arc(this.cx, this.cy, 7, 0, 7); g.fill(); g.stroke();
  }
}
