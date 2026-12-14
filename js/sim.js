// Logique de jeu AUTORITAIRE : tourne uniquement chez l'hôte (aucune dépendance au DOM / à Three.js).
import { CFG, MAP } from './config.js';
import { KILLERS } from './killers.js';
import { cleanLoadout } from './perks.js';
import { clamp, dist } from './util.js';
import { blocked, los } from './collision.js';

const ACTIVE = new Set(['healthy', 'injured']);
const GONE = new Set(['dead', 'escaped']);
const PIECES_PER_GEN = 5;
const r2 = (v) => Math.round(v * 100) / 100;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Sim {
  constructor(roster, killerId) {
    this.killerId = killerId;
    this.players = new Map();
    let si = 0;
    for (const r of roster) {
      const lo = cleanLoadout(r.lo), killer = r.id === killerId;
      const sp = killer ? MAP.killerSpawn : MAP.survivorSpawns[si++ % MAP.survivorSpawns.length];
      this.players.set(r.id, {
        id: r.id, name: r.name, killer, kt: killer ? lo.kt : '',
        perks: new Set(killer ? lo.kp : [lo.sm, ...lo.ss].filter(Boolean)),
        x: sp[0], z: sp[1], r: 0, yw: 0, st: 'healthy', act: '',
        e: false, m: false, sprint: false, sprintPrev: false, init: false,
        es: 0, esSeen: 0, atk: 0, atkSeen: 0, a1: 0, a1Seen: 0, a2: 0, a2Seen: 0, fs: 0, fsSeen: 0, gr: 0, grSeen: 0, gk: 0,
        cd: 0, cd1: 0, cd2: 0, grT: 0, haste: 0, nostam: 0, inv: 0, fr: 0, ds: 0, iv: 0, lg: 0, dhCd: 0,
        carry: null, cb: null, hook: -1, hookT: 0, unhookP: 0, un: false, healT: 0, dsUsed: false, piece: null,
        fq: 0, fa: 0, fx: sp[0], fy: sp[1], sk: 0, sl: 1, ps: false, tp: null, prevCarry: false,
      });
    }
    // Générateurs : 3 types (0 skill check, 1 pièces, 2 précision souris), au moins un de chaque
    const n = MAP.gens.length;
    this.gtypes = shuffle(Array.from({ length: n }, (_, i) => (i < 3 ? i : Math.random() * 3 | 0)));
    this.gens = MAP.gens.map(() => 0);
    this.delivered = MAP.gens.map(() => 0);
    this.hooks = MAP.hooks.map(() => null);
    this.pieces = [];
    this.gtypes.forEach((t, gi) => { if (t === 1) for (let i = 0; i < PIECES_PER_GEN; i++) this._spawnPiece(gi); });
    // Pages (Slenderman uniquement)
    this.pages = [];
    const k = this.killer;
    if (k && k.kt === 'slender') {
      const bs = shuffle(MAP.buildings.map((_, i) => i)).slice(0, 4);
      for (const b of bs) {
        const faces = MAP.pageSpots.filter((s) => s.b === b), f = faces[Math.random() * faces.length | 0];
        this.pages.push({ x: f.x, z: f.z, nx: f.nx, nz: f.nz, got: false });
      }
    }
    this.pagesGot = 0; this.genDone = 0; this.exitOpen = false; this.gensMsg = false;
    this.illusions = []; this.proj = null;
    this.events = []; this.over = null;
  }

  get killer() { return this.players.get(this.killerId); }
  ev(k, i, n) { this.events.push({ k, i, n }); }

  _spawnPiece(gi) {
    const [gx, gz] = MAP.gens[gi];
    let x = gx + 3, z = gz + 3;
    for (let t = 0; t < 80; t++) {
      const a = Math.random() * Math.PI * 2, rad = 5 + Math.random() * 6;
      const cx = gx + Math.cos(a) * rad, cz = gz + Math.sin(a) * rad;
      if (blocked(cx, cz, 0.9)) continue;
      if (this.pieces.some((p) => dist(p.x, p.z, cx, cz) < 1.8)) continue;
      x = cx; z = cz; break;
    }
    this.pieces.push({ g: gi, x, z, cb: null, used: false });
  }

  initPayload() {
    return {
      t: 'start', killer: this.killerId, gt: this.gtypes,
      pc: this.pieces.map((p) => [r2(p.x), r2(p.z), p.g]),
      pg: this.pages.map((p) => [r2(p.x), r2(p.z), p.nx, p.nz]),
      players: [...this.players.values()].map((p) => ({ i: p.id, n: p.name, k: p.killer, x: p.x, z: p.z, kt: p.kt, pk: [...p.perks] })),
    };
  }

  // Entrée d'un joueur : la position est de confiance (jeu entre amis).
  applyInput(id, i) {
    const p = this.players.get(id);
    if (!p || !i) return;
    const n = (v) => (Number.isFinite(v) ? v | 0 : 0);
    if (!p.init) {
      p.init = true;
      p.es = p.esSeen = n(i.es); p.atk = p.atkSeen = n(i.a); p.a1 = p.a1Seen = n(i.a1);
      p.a2 = p.a2Seen = n(i.a2); p.fs = p.fsSeen = n(i.fs); p.gr = p.grSeen = n(i.gr);
    }
    p.e = !!i.e; p.m = !!i.m; p.sprint = i.sp === 1;
    p.es = Math.max(p.es, n(i.es)); p.atk = Math.max(p.atk, n(i.a)); p.a1 = Math.max(p.a1, n(i.a1));
    p.a2 = Math.max(p.a2, n(i.a2)); p.fs = Math.max(p.fs, n(i.fs)); p.gr = Math.max(p.gr, n(i.gr));
    p.gk = n(i.gk); p.fa = Math.max(p.fa, n(i.fa));
    if (Number.isFinite(i.r)) p.r = i.r;
    if (Number.isFinite(i.yw)) p.yw = i.yw;
    const free = p.cb === null && p.st !== 'hooked' && !GONE.has(p.st) && p.fa >= p.fq;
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
    this._dropPiece(p); this._release(p);
    p.st = 'dead';
  }

  _release(s) {
    if (s.cb !== null) { const k = this.killer; if (k) k.carry = null; s.cb = null; }
    if (s.st === 'hooked' && s.hook >= 0) { this.hooks[s.hook] = null; s.hook = -1; }
  }
  _dropPiece(s) {
    if (s.piece === null) return;
    const pc = this.pieces[s.piece];
    pc.cb = null; pc.x = s.x; pc.z = s.z; s.piece = null;
  }
  _force(p, x, z) { p.x = x; p.z = z; p.fx = x; p.fy = z; p.fq++; }

  _cdMult(k) {
    if (k.kt === 'slender') return Math.max(0.4, 1 - 0.15 * this.pagesGot);
    if (k.kt === 'herobrine') return k.sl >= 4 ? 0.8 : 1;
    return 1;
  }

  // Un survivant voit-il le tueur ? (distance + champ de vision + ligne de vue)
  _sees(s, k) {
    const dx = k.x - s.x, dz = k.z - s.z, d = Math.hypot(dx, dz);
    if (d > CFG.seeDist) return false;
    if (d < 0.01) return true;
    const fx = -Math.sin(s.yw), fz = -Math.cos(s.yw);
    if ((dx * fx + dz * fz) / d < CFG.seeCos) return false;
    return los(s.x, s.z, k.x, k.z);
  }

  update(dt) {
    if (this.over) return;
    const k = this.killer;
    const all = [...this.players.values()];
    const surv = all.filter((p) => !p.killer);
    for (const p of all) {
      p.act = '';
      for (const f of ['cd', 'cd1', 'cd2', 'grT', 'haste', 'nostam', 'inv', 'fr', 'iv', 'lg', 'dhCd']) if (p[f] > 0) p[f] = Math.max(0, p[f] - dt);
      if (p.st === 'hooked') p.un = false;
    }
    this.illusions = this.illusions.filter((il) => (il.life -= dt) > 0);

    if (k) this._killerTick(k, surv, dt);
    for (const s of surv) this._survTick(s, surv, k, dt);
    for (const s of surv) if (s.st === 'hooked' && !s.un) s.unhookP = 0;
    for (const pc of this.pieces) if (pc.cb !== null) { const h = this.players.get(pc.cb); pc.x = h.x; pc.z = h.z; }
    this._projTick(dt, surv);

    if (surv.length && surv.every((s) => GONE.has(s.st))) this.over = this._result('');
  }

  // ---------- Tueur ----------
  _killerTick(k, surv, dt) {
    const kd = KILLERS[k.kt];
    if (k.atk > k.atkSeen) {
      k.atkSeen = k.atk;
      if (k.cd <= 0 && k.carry === null && k.fr <= 0 && k.ds <= 0 && !(k.kt === 'herobrine' && k.sl < 2)) this._attack(k, surv, kd);
    }
    if (k.a1 > k.a1Seen) { k.a1Seen = k.a1; this._ability(k, 1); }
    if (k.a2 > k.a2Seen) { k.a2Seen = k.a2; this._ability(k, 2); }
    if (k.es > k.esSeen) { k.esSeen = k.es; this._killerUse(k, surv); }
    if (k.carry !== null) k.act = 'carry';

    if (k.ds > 0) { // ruée d'Herobrine
      k.ds = Math.max(0, k.ds - dt);
      const fx = -Math.sin(k.r), fz = -Math.cos(k.r);
      for (const s of surv) {
        if (!ACTIVE.has(s.st) || s.inv > 0) continue;
        const dx = s.x - k.x, dz = s.z - k.z, d = Math.hypot(dx, dz);
        if (d <= 1.5 && (d < 0.4 || (dx * fx + dz * fz) / d > 0.2)) { this._hurt(s, k); k.ds = 0; break; }
      }
    }
    if (k.tp) { // incantation de téléportation
      k.tp.t -= dt;
      if (k.tp.t <= 0) {
        const il = k.tp.il; k.tp = null;
        if (this.illusions.includes(il)) {
          this._force(k, il.x, il.z);
          this.illusions = this.illusions.filter((i) => i !== il);
          this.ev('tp', k.id);
        }
      }
    }
    if (k.kt === 'herobrine') this._stalk(k, surv, dt);
    if (k.kt === 'freddy') k.ps = !surv.some((s) => !GONE.has(s.st) && s.st !== 'hooked' && this._sees(s, k));
  }

  _stalk(k, surv, dt) {
    let gain = 0;
    for (const s of surv) {
      if (!(ACTIVE.has(s.st) || s.st === 'downed') || s.cb !== null) continue;
      if (dist(s.x, s.z, k.x, k.z) > CFG.stalkRange) continue;
      if (k.iv > 0 || !this._sees(s, k)) gain += dt;
    }
    k.sk += gain;
    let lv = 1;
    CFG.stalkLevels.forEach((t, i) => { if (k.sk >= t) lv = i + 1; });
    if (lv > k.sl) { k.sl = lv; this.ev('stalk', k.id, lv); }
  }

  _attack(k, surv, kd) {
    const fx = -Math.sin(k.r), fz = -Math.cos(k.r);
    let hit = false;
    this.ev('swing', k.id);
    for (const s of surv) {
      if (!ACTIVE.has(s.st) || s.inv > 0) continue;
      const dx = s.x - k.x, dz = s.z - k.z, d = Math.hypot(dx, dz);
      if (d > kd.range) continue;
      if (d > 0.5 && (dx * fx + dz * fz) / d < 0.3) continue;
      this._hurt(s, k); hit = true; break;
    }
    k.cd = hit ? kd.hitCd * (k.perks.has('brute') ? 0.75 : 1) : kd.missCd;
  }

  _hurt(s, k) {
    if (s.inv > 0) return false;
    s.healT = 0;
    if (s.st === 'healthy') {
      s.st = 'injured'; this.ev('hit', s.id);
      if (s.perks.has('lithe')) s.haste = 3;
    } else if (s.st === 'injured') {
      s.st = 'downed'; this.ev('down', s.id); this._dropPiece(s);
    } else return false;
    if (k.perks.has('reveal')) this.ev('reveal', s.id);
    return true;
  }

  _ability(k, slot) {
    if (k.carry !== null || k.fr > 0 || k.ds > 0 || k.tp) return;
    const kd = KILLERS[k.kt], ab = slot === 1 ? kd.ab1 : kd.ab2, key = slot === 1 ? 'cd1' : 'cd2';
    if (k[key] > 0) return;
    const cd = ab.cd * this._cdMult(k);
    const fx = -Math.sin(k.r), fz = -Math.cos(k.r);
    switch (k.kt + slot) {
      case 'slender1':
        this.illusions.push({ x: k.x, z: k.z, r: k.r, life: CFG.illusionLife });
        if (this.illusions.length > 2) this.illusions.shift();
        k[key] = cd; this.ev('illu', k.id); break;
      case 'slender2': {
        if (!this.illusions.length) return;
        let best = null, bs = -2;
        for (const il of this.illusions) {
          const dx = il.x - k.x, dz = il.z - k.z, d = Math.hypot(dx, dz);
          const sc = d < 1 ? 1 : (dx * fx + dz * fz) / d;
          if (sc > bs) { bs = sc; best = il; }
        }
        k.tp = { t: CFG.tpTime, il: best }; k.fr = CFG.tpTime; k[key] = cd; this.ev('tp0', k.id); break;
      }
      case 'herobrine1': k.iv = CFG.invisTime; k[key] = cd; this.ev('invis', k.id); break;
      case 'herobrine2': k.ds = CFG.dashTime; k[key] = cd; this.ev('dash', k.id); break;
      case 'freddy1': k.lg = CFG.laughTime; k[key] = cd; this.ev('laugh', k.id); break;
      case 'freddy2':
        if (this.proj) return;
        this.proj = { x: k.x + fx * 0.6, z: k.z + fz * 0.6, dx: fx, dz: fz, d: 0 };
        k[key] = cd; this.ev('mic', k.id); break;
    }
  }

  _projTick(dt, surv) {
    const p = this.proj;
    if (!p) return;
    const step = CFG.micSpeed * dt, n = Math.max(1, Math.ceil(step / 0.4)), sx = step / n;
    for (let i = 0; i < n; i++) {
      p.x += p.dx * sx; p.z += p.dz * sx; p.d += sx;
      if (blocked(p.x, p.z, 0) || p.d >= CFG.micRange) { this.proj = null; return; }
      for (const s of surv) {
        if (!ACTIVE.has(s.st) || s.inv > 0 || dist(s.x, s.z, p.x, p.z) > 0.8) continue;
        this._hurt(s, this.killer); this.ev('micHit', s.id); this.proj = null; return;
      }
    }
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
        s.st = 'hooked'; s.hook = i; s.unhookP = 0; s.cb = null;
        s.hookT = CFG.hookTime * (k.perks.has('cruel') ? 0.75 : 1) + (s.perks.has('tough') ? 30 : 0);
        s.x = hx; s.z = hz; k.carry = null; this.hooks[i] = s.id;
        if (k.perks.has('frenzy')) k.haste = 6;
        this.ev('hook', s.id);
        break;
      }
    }
  }

  // ---------- Survivants ----------
  _survTick(s, surv, k, dt) {
    if (s.fs > s.fsSeen) { s.fsSeen = s.fs; this._survF(s, k); }
    if (s.sprint && !s.sprintPrev && k && k.kt === 'herobrine' && k.sl >= 3 && ACTIVE.has(s.st)) this.ev('spot', s.id);
    s.sprintPrev = s.sprint;
    if (s.piece !== null && !ACTIVE.has(s.st)) this._dropPiece(s);

    if (s.cb !== null && k) { s.x = k.x; s.z = k.z; return; }
    if (s.st === 'hooked') {
      s.hookT -= dt;
      if (s.hookT <= 0) { this.hooks[s.hook] = null; s.hook = -1; s.st = 'dead'; this.ev('dead', s.id); }
      return;
    }
    if (!ACTIVE.has(s.st)) return;

    if (s.st === 'injured' && s.perks.has('selfcare')) {
      s.healT += dt;
      if (s.healT >= 90) { s.st = 'healthy'; s.healT = 0; this.ev('heal', s.id); }
    }
    if (s.es > s.esSeen) { s.esSeen = s.es; this._survTap(s); }

    if (s.e) {
      const h = this._nearHooked(s, surv);
      if (h) {
        h.un = true; h.unhookP += dt * (s.perks.has('unhooker') ? 2 : 1); s.act = 'unhook';
        if (h.unhookP >= CFG.unhookTime) {
          this.hooks[h.hook] = null; h.hook = -1; h.unhookP = 0; h.st = 'injured'; this.ev('unhook', h.id);
        }
      } else {
        const gi = this._nearGen(s);
        if (gi >= 0 && this.gtypes[gi] === 0) { // skill check : progression passive
          s.act = 'repair';
          this._progress(gi, (dt / CFG.genTimeA) * (s.perks.has('quickgen') ? 1.25 : 1));
        }
      }
    } else if (s.m) {
      const gi = this._nearGen(s);
      if (gi >= 0 && this.gtypes[gi] === 2) s.act = 'repair';
    }
    if (s.gr > s.grSeen) { s.grSeen = s.gr; this._genResult(s); }

    if (this.exitOpen) {
      for (const [ex, ez] of MAP.exits) {
        if (dist(s.x, s.z, ex, ez) <= CFG.exitRadius) { s.st = 'escaped'; this.ev('escaped', s.id); break; }
      }
    }
  }

  _survF(s, k) {
    if (s.cb !== null && k) { // Frappe décisive
      if (s.perks.has('decisive') && !s.dsUsed) {
        s.dsUsed = true; k.carry = null; s.cb = null; s.st = 'injured';
        k.fr = Math.max(k.fr, 3); k.tp = null; this.ev('decisive', s.id);
      }
      return;
    }
    if (ACTIVE.has(s.st) && s.perks.has('deadhard') && s.dhCd <= 0) { s.dhCd = 45; s.inv = 0.5; this.ev('dh', s.id); }
  }

  _survTap(s) {
    for (let i = 0; i < this.pages.length; i++) { // page ?
      const pg = this.pages[i];
      if (pg.got || dist(s.x, s.z, pg.x, pg.z) > CFG.pageRange) continue;
      pg.got = true; this.pagesGot++; this.ev('page', s.id, this.pagesGot); this._checkExit();
      return;
    }
    if (s.piece !== null) { // livrer une pièce
      const gi = this._nearGen(s, 1, CFG.deliverRange);
      if (gi >= 0) {
        const pc = this.pieces[s.piece];
        pc.used = true; pc.cb = null; s.piece = null;
        this.delivered[gi]++;
        this.gens[gi] = Math.min(1, this.delivered[gi] / PIECES_PER_GEN);
        this.ev('deliver', s.id, gi);
        if (this.gens[gi] >= 1) this._genDone(gi);
      }
      return;
    }
    let best = -1, bd = CFG.pieceRange; // ramasser une pièce
    this.pieces.forEach((pc, i) => {
      if (pc.used || pc.cb !== null) return;
      const d = dist(s.x, s.z, pc.x, pc.z);
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) { s.piece = best; this.pieces[best].cb = s.id; }
  }

  _genResult(s) {
    if (s.grT > 0) return;
    const gi = this._nearGen(s);
    if (gi < 0) return;
    const t = this.gtypes[gi], kind = s.gk;
    let d = 0;
    if (t === 0 && s.e) {
      d = kind === 2 ? 0.04 : kind === 1 ? 0.015 : -0.08;
      if (kind === 0) this.ev('alert', s.id, gi);
    } else if (t === 2 && s.m) d = kind === 2 ? 0.032 : kind === 1 ? 0.025 : -0.012;
    else return;
    s.grT = 0.15;
    if (d > 0 && s.perks.has('quickgen')) d *= 1.25;
    this._progress(gi, d);
  }

  _progress(gi, d) {
    const before = this.gens[gi];
    this.gens[gi] = clamp(before + d, 0, 1);
    if (before < 1 && this.gens[gi] >= 1) this._genDone(gi);
  }
  _genDone(gi) {
    this.gens[gi] = 1; this.genDone++;
    this.ev('gen', null, this.genDone);
    this._checkExit();
  }
  _checkExit() {
    if (this.exitOpen || this.genDone < this.gens.length) return;
    if (this.pagesGot < this.pages.length) {
      if (!this.gensMsg) { this.gensMsg = true; this.ev('gensdone'); }
      return;
    }
    this.exitOpen = true; this.ev('exit');
    for (const p of this.players.values()) {
      if (!p.killer && ACTIVE.has(p.st) && p.perks.has('adrenaline')) { p.st = 'healthy'; p.nostam = 6; p.healT = 0; this.ev('adrenaline', p.id); }
    }
  }

  _nearHooked(s, surv) {
    for (const o of surv) {
      if (o !== s && o.st === 'hooked' && dist(s.x, s.z, o.x, o.z) <= CFG.interactRange) return o;
    }
    return null;
  }
  _nearGen(s, type = -1, range = CFG.interactRange) {
    let best = -1, bd = range;
    for (let i = 0; i < MAP.gens.length; i++) {
      if (this.gens[i] >= 1 || (type >= 0 && this.gtypes[i] !== type)) continue;
      const d = dist(s.x, s.z, MAP.gens[i][0], MAP.gens[i][1]);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  _result(reason) {
    const surv = [...this.players.values()].filter((p) => !p.killer);
    return {
      reason, total: surv.length,
      esc: surv.filter((s) => s.st === 'escaped').length,
      dead: surv.filter((s) => s.st === 'dead').length,
    };
  }

  snap() {
    return {
      t: 's',
      p: [...this.players.values()].map((p) => {
        const o = {
          i: p.id, x: r2(p.x), z: r2(p.z), r: r2(p.r), s: p.st, a: p.act, c: p.cb, k: p.carry,
          ht: p.st === 'hooked' ? r2(p.hookT) : 0, u: r2(p.unhookP / CFG.unhookTime),
          sp: p.sprint ? 1 : 0, hs: r2(p.haste), ns: r2(p.nostam), fq: p.fq, fx: r2(p.fx), fy: r2(p.fy), pi: p.piece,
        };
        if (p.killer) {
          o.c1 = r2(p.cd1); o.c2 = r2(p.cd2); o.iv = r2(p.iv); o.lg = r2(p.lg); o.fr = r2(p.fr);
          o.ds = r2(p.ds); o.sl = p.sl; o.sk = Math.round(p.sk); o.ps = p.ps ? 1 : 0;
        } else { o.dh = r2(p.dhCd); o.dsu = p.dsUsed ? 1 : 0; }
        return o;
      }),
      g: this.gens.map((v) => Math.round(v * 1000) / 1000),
      h: this.hooks, eo: this.exitOpen,
      pg: this.pages.map((p) => (p.got ? 1 : 0)),
      pcs: this.pieces.map((p) => [r2(p.x), r2(p.z), p.cb, p.used ? 1 : 0]),
      il: this.illusions.map((i) => [r2(i.x), r2(i.z), r2(i.r)]),
      pj: this.proj ? [r2(this.proj.x), r2(this.proj.z)] : null,
      ev: this.events.splice(0),
    };
  }
}
