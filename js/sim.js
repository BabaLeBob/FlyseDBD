// Logique de jeu AUTORITAIRE : tourne uniquement chez l'hôte (aucune dépendance au DOM / à Three.js).
import { CFG, MAP } from './config.js';
import { clamp, dist } from './util.js';

const ACTIVE = new Set(['healthy', 'injured']);
const GONE = new Set(['dead', 'escaped']);
const r2 = (v) => Math.round(v * 100) / 100;

export class Sim {
  constructor(roster, killerId) {
    this.killerId = killerId;
    this.players = new Map();
    let si = 0;
    for (const r of roster) {
      const killer = r.id === killerId;
      const sp = killer ? MAP.killerSpawn : MAP.survivorSpawns[si++ % MAP.survivorSpawns.length];
      this.players.set(r.id, {
        id: r.id, name: r.name, killer, x: sp[0], z: sp[1], r: 0, st: 'healthy',
        e: false, es: 0, esSeen: 0, atk: 0, atkSeen: 0, init: false, cd: 0,
        carry: null, cb: null, hook: -1, hookT: 0, unhookP: 0, un: false, act: '',
      });
    }
    this.gens = MAP.gens.map(() => 0);
    this.hooks = MAP.hooks.map(() => null);
    this.genDone = 0; this.exitOpen = false;
    this.events = []; this.over = null;
  }

  get killer() { return this.players.get(this.killerId); }
  ev(k, i, n) { this.events.push({ k, i, n }); }

  initPayload() {
    return {
      t: 'start', killer: this.killerId,
      players: [...this.players.values()].map((p) => ({ i: p.id, n: p.name, k: p.killer, x: p.x, z: p.z })),
    };
  }

  // Entrée envoyée par un joueur : position (de confiance, version simple), touche E, attaque.
  applyInput(id, i) {
    const p = this.players.get(id);
    if (!p || !i) return;
    if (!p.init) { p.init = true; p.es = p.esSeen = i.es | 0; p.atk = p.atkSeen = i.a | 0; }
    p.e = !!i.e;
    if (Number.isFinite(i.es)) p.es = Math.max(p.es, i.es | 0);
    if (Number.isFinite(i.a)) p.atk = Math.max(p.atk, i.a | 0);
    if (Number.isFinite(i.r)) p.r = i.r;
    const free = p.cb === null && p.st !== 'hooked' && !GONE.has(p.st);
    if (free && Number.isFinite(i.x) && Number.isFinite(i.z)) {
      const B = CFG.bounds;
      p.x = clamp(i.x, -B, B); p.z = clamp(i.z, -B, B);
    }
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p || p.gone) return;
    p.gone = true;
    if (p.killer) { this.over = this._result('Le tueur a quitté la partie'); return; }
    this._release(p);
    p.st = 'dead';
  }

  _release(s) {
    if (s.cb !== null) { const k = this.killer; if (k) k.carry = null; s.cb = null; }
    if (s.st === 'hooked' && s.hook >= 0) { this.hooks[s.hook] = null; s.hook = -1; }
  }

  update(dt) {
    if (this.over) return;
    const k = this.killer;
    const all = [...this.players.values()];
    const surv = all.filter((p) => !p.killer);
    for (const p of all) { p.act = ''; if (p.cd > 0) p.cd -= dt; if (p.st === 'hooked') p.un = false; }

    if (k) {
      if (k.atk > k.atkSeen) { k.atkSeen = k.atk; if (k.cd <= 0 && k.carry === null) this._attack(k, surv); }
      if (k.es > k.esSeen) { k.esSeen = k.es; this._killerUse(k, surv); }
      if (k.carry !== null) k.act = 'carry';
    }

    for (const s of surv) {
      if (s.cb !== null && k) { s.x = k.x; s.z = k.z; continue; }
      if (s.st === 'hooked') {
        s.hookT -= dt;
        if (s.hookT <= 0) { this.hooks[s.hook] = null; s.hook = -1; s.st = 'dead'; this.ev('dead', s.id); }
        continue;
      }
      if (!ACTIVE.has(s.st)) continue;

      if (s.e) {
        const h = this._nearHooked(s, surv);
        if (h) {
          h.un = true; h.unhookP += dt; s.act = 'unhook';
          if (h.unhookP >= CFG.unhookTime) {
            this.hooks[h.hook] = null; h.hook = -1; h.unhookP = 0; h.st = 'injured';
            this.ev('unhook', h.id);
          }
        } else {
          const gi = this._nearGen(s);
          if (gi >= 0) {
            s.act = 'repair';
            this.gens[gi] = Math.min(1, this.gens[gi] + dt / CFG.genRepairTime);
            if (this.gens[gi] >= 1) {
              this.genDone++; this.ev('gen', null, this.genDone);
              if (this.genDone >= this.gens.length) { this.exitOpen = true; this.ev('exit'); }
            }
          }
        }
      }

      if (this.exitOpen) {
        for (const [ex, ez] of MAP.exits) {
          if (dist(s.x, s.z, ex, ez) <= CFG.exitRadius) { s.st = 'escaped'; this.ev('escaped', s.id); break; }
        }
      }
    }
    for (const s of surv) if (s.st === 'hooked' && !s.un) s.unhookP = 0;

    if (surv.length && surv.every((s) => GONE.has(s.st))) this.over = this._result('');
  }

  _result(reason) {
    const surv = [...this.players.values()].filter((p) => !p.killer);
    return {
      reason, total: surv.length,
      esc: surv.filter((s) => s.st === 'escaped').length,
      dead: surv.filter((s) => s.st === 'dead').length,
    };
  }

  _attack(k, surv) {
    const fx = -Math.sin(k.r), fz = -Math.cos(k.r);
    let hit = false;
    for (const s of surv) {
      if (!ACTIVE.has(s.st)) continue;
      const dx = s.x - k.x, dz = s.z - k.z, d = Math.hypot(dx, dz);
      if (d > CFG.attackRange) continue;
      if (d > 0.5 && (dx * fx + dz * fz) / d < CFG.attackCone) continue;
      if (s.st === 'healthy') { s.st = 'injured'; this.ev('hit', s.id); }
      else { s.st = 'downed'; this.ev('down', s.id); }
      hit = true; break;
    }
    k.cd = hit ? CFG.attackHitCd : CFG.attackMissCd;
  }

  _killerUse(k, surv) {
    if (k.carry === null) {
      let best = null, bd = CFG.interactRange;
      for (const s of surv) {
        if (s.st !== 'downed' || s.cb !== null) continue;
        const d = dist(k.x, k.z, s.x, s.z);
        if (d < bd) { bd = d; best = s; }
      }
      if (best) { k.carry = best.id; best.cb = k.id; }
    } else {
      const s = this.players.get(k.carry);
      for (let i = 0; i < MAP.hooks.length; i++) {
        if (this.hooks[i] !== null) continue;
        const [hx, hz] = MAP.hooks[i];
        if (dist(k.x, k.z, hx, hz) > CFG.interactRange) continue;
        s.st = 'hooked'; s.hook = i; s.hookT = CFG.hookTime; s.unhookP = 0; s.cb = null;
        s.x = hx; s.z = hz; k.carry = null; this.hooks[i] = s.id;
        this.ev('hook', s.id);
        break;
      }
    }
  }

  _nearHooked(s, surv) {
    for (const o of surv) {
      if (o !== s && o.st === 'hooked' && dist(s.x, s.z, o.x, o.z) <= CFG.interactRange) return o;
    }
    return null;
  }

  _nearGen(s) {
    let best = -1, bd = CFG.interactRange;
    for (let i = 0; i < MAP.gens.length; i++) {
      if (this.gens[i] >= 1) continue;
      const d = dist(s.x, s.z, MAP.gens[i][0], MAP.gens[i][1]);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  snap() {
    return {
      t: 's',
      p: [...this.players.values()].map((p) => ({
        i: p.id, x: r2(p.x), z: r2(p.z), r: r2(p.r), s: p.st, a: p.act, c: p.cb, k: p.carry,
        ht: p.st === 'hooked' ? r2(p.hookT) : 0, u: r2(p.unhookP / CFG.unhookTime),
      })),
      g: this.gens.map((v) => Math.round(v * 1000) / 1000),
      h: this.hooks, eo: this.exitOpen, ev: this.events.splice(0),
    };
  }
}
