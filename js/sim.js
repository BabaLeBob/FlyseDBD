// Logique de jeu AUTORITAIRE : tourne uniquement chez l'hôte (aucune dépendance au DOM / à Three.js).
import { CFG, MAP, MOLD } from './config.js';
import { KILLERS } from './killers.js';
import { cleanLoadout } from './perks.js';
import { clamp, dist } from './util.js';
import { blocked, los, moveCircle } from './collision.js';

const ACTIVE = new Set(['healthy', 'injured']);
const GONE = new Set(['dead', 'escaped']);
const PIECES_PER_GEN = 5;
const BAT_DRAIN = 3.4, BAT_REGEN = 1.2;     // moniteur ≈ 30 s de batterie ; recharge lente
const r2 = (v) => Math.round(v * 100) / 100;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const TIMERS = ['cd', 'cd1', 'cd2', 'grT', 'haste', 'nostam', 'inv', 'fr', 'iv', 'lg', 'dhCd', 'rv', 'mask', 'frz', 'scan', 'slow', 'nb',
  'milkT', 'tired', 'fwCd', 'decoyCd', 'milkCd', 'kr', 'posCd'];

export class Sim {
  constructor(roster, killerId) {
    this.killerId = killerId;
    this.players = new Map();
    let si = 0;
    for (const r of roster) {
      const lo = cleanLoadout(r.lo), killer = r.id === killerId;
      const sp = killer ? MAP.killerSpawn : MAP.survivorSpawns[si++ % MAP.survivorSpawns.length];
      const p = {
        id: r.id, name: r.name, killer, kt: killer ? lo.kt : '', ch: killer ? '' : lo.ch,
        perks: new Set(killer ? lo.kp : [lo.sm, ...lo.ss].filter(Boolean)), subs: killer ? [] : [...lo.ss],
        x: sp[0], z: sp[1], r: 0, yw: 0, st: 'healthy', act: '',
        e: false, m: false, mn: false, sprint: false, sprintPrev: false, init: false,
        es: 0, esSeen: 0, atk: 0, atkSeen: 0, a1: 0, a1Seen: 0, a2: 0, a2Seen: 0, fs: 0, fsSeen: 0, gr: 0, grSeen: 0, gk: 0,
        u: [0, 0, 0], uSeen: [0, 0, 0],
        carry: null, cb: null, hook: -1, hookT: 0, unhookP: 0, un: false, healT: 0, dsUsed: false, mainUsed: false, tntUsed: false,
        piece: null, fq: 0, fa: 0, fx: sp[0], fy: sp[1], sk: 0, sl: 1, ps: false, tp: null, spinT: 0, form: killer && lo.kt === 'mold' ? 'blob' : '', formT: 0, monT: 0, ip: false,
        bat: 100, torch: false, rings: 0, fast: false, locked: false, score: 0, alarmT: 0, lastFail: -99,
        groanT: 1 + Math.random() * 3, clangT: 2 + Math.random() * 4,
      };
      for (const f of TIMERS) p[f] = 0; p.ds = 0;
      if (p.perks.has('rings')) p.rings = 3;
      this.players.set(r.id, p);
    }
    this.need = Math.min(CFG.gensNeeded, MAP.gens.length);
    // Générateurs : 3 types de mini-jeu ; quelques-uns « hors service » (réactivables par Alex la Constructrice)
    const n = MAP.gens.length;
    this.gtypes = shuffle(Array.from({ length: n }, (_, i) => (i < 3 ? i : Math.random() * 3 | 0)));
    this.gens = MAP.gens.map(() => 0);
    this.delivered = MAP.gens.map(() => 0);
    this.disabled = new Set(shuffle(MAP.gens.map((_, i) => i)).slice(0, Math.max(0, Math.min(CFG.gensDisabled || 0, n - this.need))));
    this.hooks = MAP.hooks.map(() => null);
    this.pieces = [];
    this.gtypes.forEach((t, gi) => { if (t === 1) for (let i = 0; i < PIECES_PER_GEN; i++) this._spawnPiece(gi); });
    // Pages (Slenderman) et caméras (Gardien de nuit) : posées sur des faces de mur libres
    const spots = [...new Set(MAP.pageSpots.map((s) => s.b))];
    const used = new Set(), pickSpot = (b) => {
      const faces = MAP.pageSpots.filter((s) => s.b === b && !used.has(s));
      return faces.length ? faces[Math.random() * faces.length | 0] : null;
    };
    this.pages = [];
    const k = this.killer;
    if (k && k.kt === 'slender') {
      for (const b of shuffle([...spots]).slice(0, 4)) {
        const f = pickSpot(b); if (!f) continue;
        used.add(f); this.pages.push({ x: f.x, z: f.z, nx: f.nx, nz: f.nz, got: false });
      }
    }
    this.cams = [];
    if ([...this.players.values()].some((p) => p.perks.has('monitor'))) {
      for (const b of shuffle([...spots]).slice(0, 3)) {
        const f = pickSpot(b); if (!f) continue;
        used.add(f); this.cams.push([f.x, f.z, f.nx, f.nz]);
      }
    }
    this.pagesGot = 0; this.genDone = 0; this.exitOpen = false; this.gensMsg = false; this.time = 0;
    this.illusions = []; this.proj = null; this.smokes = []; this.cursed = []; this.repTick = new Set(); this.cats = [];
    this.corr = 0; this.clevel = 1; this.patches = []; this.entities = []; this.corpses = []; this.entId = 0; this.corpseId = 0; this.gadgets = []; this.fireworks = []; this.tnts = []; this.decoys = [];
    for (const s of this.players.values()) {
      if (s.perks.has('cat')) this.cats.push({ id: this.cats.length, owner: s.id, x: s.x + 1.2, z: s.z + 1.2, r: 0, alive: true, tx: null, tz: 0, wT: 0, fleeT: 0, meowCd: 0 });
    }
    this.events = []; this.over = null;
  }

  get killer() { return this.players.get(this.killerId); }
  ev(k, i, n, a) { this.events.push({ k, i, n, a }); }
  _award(s, pts) { if (s && !s.killer) s.score += pts; }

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
      t: 'start', killer: this.killerId, gt: this.gtypes, need: this.need, dis: [...this.disabled],
      pc: this.pieces.map((p) => [r2(p.x), r2(p.z), p.g]),
      pg: this.pages.map((p) => [r2(p.x), r2(p.z), p.nx, p.nz]),
      cams: this.cams.map((c) => [r2(c[0]), r2(c[1]), c[2], c[3]]),
      players: [...this.players.values()].map((p) => ({ i: p.id, n: p.name, k: p.killer, x: p.x, z: p.z, kt: p.kt, ch: p.ch, pk: [...p.perks], sb: p.subs })),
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
      p.u = [n(i.u1), n(i.u2), n(i.u3)]; p.uSeen = [...p.u];
    }
    p.e = !!i.e; p.m = !!i.m; p.mn = !!i.mn; p.sprint = i.sp === 1;
    p.es = Math.max(p.es, n(i.es)); p.atk = Math.max(p.atk, n(i.a)); p.a1 = Math.max(p.a1, n(i.a1));
    p.a2 = Math.max(p.a2, n(i.a2)); p.fs = Math.max(p.fs, n(i.fs)); p.gr = Math.max(p.gr, n(i.gr));
    p.u[0] = Math.max(p.u[0], n(i.u1)); p.u[1] = Math.max(p.u[1], n(i.u2)); p.u[2] = Math.max(p.u[2], n(i.u3));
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
    for (const c of this.cats) if (c.owner === id) c.alive = false;
    this._die(p);
  }
  _die(s) {
    s.st = 'dead';
    if (this.killer && this.killer.kt === 'mold') this.corpses.push({ id: ++this.corpseId, x: s.x, z: s.z, ch: s.ch || 'human', n: s.name });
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

  _kd(k) { const b = KILLERS[k.kt]; return k.kt === 'mold' ? { ...b, ...b.forms[k.form] } : b; }
  _inPatch(x, z) { return this.patches.some((p) => dist(p.x, p.z, x, z) < p.r); }
  _nearPatch(s) {
    let best = -1, bd = 1e9;
    this.patches.forEach((p, i) => { const d = dist(s.x, s.z, p.x, p.z); if (d < Math.max(2.5, p.r * 0.55) && d < bd) { bd = d; best = i; } });
    return best;
  }
  _cdMult(k) {
    if (k.kt === 'mold') return 1 - 0.05 * (this.clevel - 1);
    if (k.kt === 'slender') return Math.max(0.4, 1 - 0.15 * this.pagesGot);
    if (k.kt === 'herobrine') return k.sl >= 4 ? 0.8 : 1;
    return 1;
  }

  // Un survivant voit-il le tueur ? (distance + champ de vision + ligne de vue)
  _inSmoke(x, z) { return this.smokes.some((m) => dist(m.x, m.z, x, z) < m.r); }
  _sees(s, k) {
    const dx = k.x - s.x, dz = k.z - s.z, d = Math.hypot(dx, dz);
    if (d > CFG.seeDist || this._inSmoke(s.x, s.z) || this._inSmoke(k.x, k.z)) return false;
    if (d < 0.01) return true;
    const fx = -Math.sin(s.yw), fz = -Math.cos(s.yw);
    if ((dx * fx + dz * fz) / d < CFG.seeCos) return false;
    return los(s.x, s.z, k.x, k.z);
  }

  // Multiplicateur de vitesse de réparation d'un survivant sur un générateur
  _rate(s, gi) {
    let r = 1;
    if (s.perks.has('quickgen')) r *= 1.25;
    if (s.perks.has('badomen')) r *= 1.3;
    if (s.perks.has('alarm') && this.need - this.genDone === 1) r *= 1.6;
    const [gx, gz] = MAP.gens[gi];
    if (this._inPatch(gx, gz)) r *= MOLD.patchGenRate;   // générateur rongé par la moisissure
    if (this.gadgets.some((g) => dist(g.x, g.z, gx, gz) < 7 || dist(g.x, g.z, s.x, s.z) < 7)) r *= 1.25;
    return r;
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;
    this.repTick.clear();
    const k = this.killer;
    const all = [...this.players.values()];
    const surv = all.filter((p) => !p.killer);
    for (const p of all) {
      p.act = '';
      for (const f of TIMERS) if (p[f] > 0) p[f] = Math.max(0, p[f] - dt);
      if (p.st === 'hooked') p.un = false;
    }
    this.illusions = this.illusions.filter((il) => (il.life -= dt) > 0);

    if (k) this._killerTick(k, surv, dt);
    for (const s of surv) this._survTick(s, surv, k, dt);
    for (const s of surv) if (s.st === 'hooked' && !s.un) s.unhookP = 0;
    for (const pc of this.pieces) if (pc.cb !== null) { const h = this.players.get(pc.cb); pc.x = h.x; pc.z = h.z; }
    if (k && k.perks.has('decay')) { // Dégradation : les générateurs entamés que personne ne répare régressent
      this.gens.forEach((g, i) => { if (g > 0 && g < 1 && !this.disabled.has(i) && this.gtypes[i] !== 1 && !this.repTick.has(i)) this.gens[i] = Math.max(0, g - 0.0025 * dt); });
    }
    this._projTick(dt, surv);
    this._catsTick(dt, k);
    this._trapsTick(dt, k);

    if (surv.length && surv.every((s) => GONE.has(s.st))) this.over = this._result('');
  }

  // ---------- Tueur ----------
  _killerTick(k, surv, dt) {
    const kd = this._kd(k);
    if (k.atk > k.atkSeen) {
      k.atkSeen = k.atk;
      if (k.kt === 'mold' && k.form === 'blob') this.ev('nobody', k.id);   // pas de corps : pas d'attaque
      else if (k.cd <= 0 && k.carry === null && k.fr <= 0 && k.ds <= 0 && !(k.kt === 'herobrine' && k.sl < 2)) this._attack(k, surv, kd);
    }
    if (k.a1 > k.a1Seen) { k.a1Seen = k.a1; this._ability(k, 1); }
    if (k.a2 > k.a2Seen) { k.a2Seen = k.a2; this._ability(k, 2); }
    if (k.es > k.esSeen) { k.esSeen = k.es; this._killerUse(k, surv); }
    if (k.carry !== null) k.act = 'carry';

    if (k.spinT > 0) { // Boule Tournoyante : à la fin de la mise en boule, il fonce
      k.spinT -= dt;
      if (k.spinT <= 0) { k.spinT = 0; k.ds = KILLERS.sonic.spinTime; this.ev('spinrelease', k.id); }
    }
    if (k.ds > 0) { // ruée (Herobrine, Sonic.exe)
      k.ds = Math.max(0, k.ds - dt);
      const fx = -Math.sin(k.r), fz = -Math.cos(k.r);
      let hit = false;
      for (const s of surv) {
        if (!ACTIVE.has(s.st) || s.inv > 0) continue;
        const dx = s.x - k.x, dz = s.z - k.z, d = Math.hypot(dx, dz);
        if (d <= 1.7 && (d < 0.4 || (dx * fx + dz * fz) / d > 0.2)) { this._hurt(s, k); k.ds = 0; hit = true; break; }
      }
      if (!hit) this._smash(k, 1.8, 0, 0);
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
    if (k.kt === 'mold') this._moldTick(k, surv, dt);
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

  // Détruit un chat ou un gadget à portée du tueur (cône devant lui si cone > 0)
  _smash(k, range, fx, fz) {
    const inRange = (o) => {
      const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz);
      return d <= range && (!(fx || fz) || d < 0.6 || (dx * fx + dz * fz) / d >= 0.3);
    };
    for (const c of this.cats) if (c.alive && inRange(c)) { c.alive = false; this.ev('catdead', c.owner, c.id); return true; }
    const gi = this.gadgets.findIndex(inRange);
    if (gi >= 0) { this.gadgets.splice(gi, 1); this.ev('gadgetdead'); return true; }
    return false;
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
    if (!hit) hit = this._smash(k, kd.range, fx, fz);
    k.cd = hit ? kd.hitCd * (k.perks.has('brute') ? 0.75 : 1) : kd.missCd;
  }

  _hurt(s, k) {
    if (s.inv > 0) return false;
    s.healT = 0;
    if (s.st === 'injured' && s.rings > 0) { // Anneaux d'or : les anneaux sautent à la place de la chute
      s.rings = 0; s.haste = 2.5; s.slow = 0;
      this.ev('rings', s.id); this.ev('noise', s.id, 'rings');
      return true;
    }
    if (s.st === 'healthy') {
      s.st = 'injured'; this.ev('hit', s.id);
      if (s.perks.has('lithe')) s.haste = 3;
    } else if (s.st === 'injured') {
      s.st = 'downed'; this.ev('down', s.id); this._dropPiece(s);
    } else return false;
    s.slow = SLOW_HIT * (s.perks.has('magshield') ? 0.5 : 1);
    if (s.perks.has('shoes')) this.ev('noise', s.id, 'jingle');
    if (k.perks.has('reveal')) this.ev('reveal', s.id);
    return true;
  }

  _ability(k, slot) {
    if (k.kt === 'mold' && slot === 1 && (k.form === 'entity' || k.form === 'corpse')) { this._moldRelease(k); return; }   // libérer le corps, même en portant un survivant
    if (k.carry !== null || k.fr > 0 || k.ds > 0 || k.tp) return;
    const kd = this._kd(k), ab = slot === 1 ? kd.ab1 : kd.ab2, key = slot === 1 ? 'cd1' : 'cd2';
    if (k[key] > 0) return;
    const cd = ab.cd * this._cdMult(k);
    if (k.kt === 'mold') return this._moldAbility(k, slot, cd, key);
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
      case 'sonic1': k.spinT = 0.6; k.fr = 0.6; k[key] = cd; this.ev('spin', k.id); break;
      case 'sonic2':
        this.cursed.push({ x: k.x, z: k.z, t: 90 });
        if (this.cursed.length > 3) this.cursed.shift();
        k[key] = cd; this.ev('ringset', k.id); break;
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
    if (k.kt === 'mold' && k.form === 'blob') { this._possess(k); return; }   // sans corps, E sert à posséder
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
        if (k.perks.has('nomercy')) for (const o of this.players.values()) if (!o.killer && o !== s && ACTIVE.has(o.st)) o.rv = Math.max(o.rv, 4);
        this.ev('hook', s.id);
        break;
      }
    }
  }

  // ---------- La Moisissure ----------
  _levelFor(c) { return 1 + MOLD.levels.filter((t) => c >= t).length; }

  _moldTick(k, surv, dt) {
    if (k.form !== 'monster') {
      const dead = surv.filter((s) => s.st === 'hooked' || s.st === 'dead').length;
      this.corr = Math.min(100, this.corr + (MOLD.baseRate + MOLD.patchRate * this.patches.length + MOLD.hookRate * dead) * dt);
      const lv = this._levelFor(this.corr);
      if (lv > this.clevel) this.ev('clevel', null, lv);
      this.clevel = lv;
      if (this.corr >= 100) this._monster(k);
    }
    if (k.form === 'monster') { k.monT -= dt; if (k.monT <= 0) this._monsterEnd(k); }
    if (k.form === 'entity' || k.form === 'corpse') { k.formT -= dt; if (k.formT <= 0) this._moldRelease(k); }

    const rmax = 4 + 1.5 * Math.min(4, this.clevel);
    for (const p of this.patches) { p.r = Math.min(rmax, p.r + MOLD.patchGrow * dt); if (!p._cl) p.c = Math.max(0, p.c - dt * 0.5); p._cl = false; }
    for (const s of surv) s.ip = ACTIVE.has(s.st) && this._inPatch(s.x, s.z);
    this._entitiesTick(k, surv, dt);
  }

  _moldAbility(k, slot, cd, key) {
    const f = k.form;
    if (f === 'blob') {
      if (slot === 1) { // tache de moisissure
        if (this.patches.length >= MOLD.patchMax[this.clevel - 1]) this.patches.shift();
        this.patches.push({ x: k.x, z: k.z, r: 3, c: 0, _cl: false });
        k[key] = cd; this.ev('patch', k.id);
      } else { // mini-entité
        if (this.entities.length >= MOLD.entMax[this.clevel - 1]) return;
        this.entities.push({ id: ++this.entId, x: k.x, z: k.z, r: 0, t: MOLD.entLife, cd: 1, state: 'wander', tx: null, tz: 0, wT: 0 });
        k[key] = cd; this.ev('summon', k.id);
      }
    } else if (f === 'entity' || f === 'corpse') {
      if (slot === 1) this._moldRelease(k);
    } else if (f === 'monster') {
      if (slot === 1) { // rugissement : ralentit et révèle ceux qui sont proches
        for (const s of this.players.values()) if (!s.killer && ACTIVE.has(s.st) && dist(s.x, s.z, k.x, k.z) < 16) { s.slow = Math.max(s.slow, 3); s.rv = Math.max(s.rv, 4); }
        k[key] = cd; this.ev('roar', k.id);
      } else { // cri : tous les survivants sont révélés, le monstre accélère
        for (const s of this.players.values()) if (!s.killer && !GONE.has(s.st)) s.rv = Math.max(s.rv, 4);
        k.haste = 4; k[key] = cd; this.ev('shriek', k.id);
      }
    }
  }

  _possess(k) {
    if (k.posCd > 0 || k.carry !== null) return;
    let best = null, bd = 3.5, kind = '';
    for (const e of this.entities) { const d = dist(k.x, k.z, e.x, e.z); if (d < bd) { bd = d; best = e; kind = 'entity'; } }
    if (!best && this.clevel >= 2) for (const c of this.corpses) { const d = dist(k.x, k.z, c.x, c.z); if (d < bd) { bd = d; best = c; kind = 'corpse'; } }
    if (!best) return;
    if (kind === 'entity') this.entities = this.entities.filter((e) => e !== best); else this.corpses = this.corpses.filter((c) => c !== best);
    k.form = kind; k.formT = MOLD.posTime[kind]; this._force(k, best.x, best.z);
    this.ev('possess', k.id, kind, kind === 'corpse' ? best.ch : '');
  }
  _moldRelease(k) { // le corps possédé pourrit : retour à la masse de moisissure
    if (k.carry !== null) { const s = this.players.get(k.carry); if (s) s.cb = null; k.carry = null; }
    k.form = 'blob'; k.formT = 0; k.posCd = MOLD.posCd; this.ev('unpossess', k.id);
  }
  _monster(k) { // corruption à 100 % : vraie forme
    if (k.form === 'monster') return;
    if (k.carry !== null) { const s = this.players.get(k.carry); if (s) s.cb = null; k.carry = null; }
    k.form = 'monster'; k.monT = MOLD.monsterTime; k.formT = 0; k.fr = Math.max(k.fr, 2.5); k.tp = null; this.clevel = 5; this.corr = 100;
    this.ev('monster', k.id);
  }
  _monsterEnd(k) {
    if (k.carry !== null) { const s = this.players.get(k.carry); if (s) s.cb = null; k.carry = null; }
    k.form = 'blob'; k.monT = 0; k.posCd = 10; this.corr = MOLD.monsterResetCorr; this.clevel = this._levelFor(this.corr);
    this.ev('monsterend', k.id);
  }

  _entHit(s, k) { // une entité blesse un survivant sain, infecte un blessé (ne met jamais à terre)
    if (s.inv > 0) return;
    if (s.st === 'healthy') this._hurt(s, k);
    else { s.slow = Math.max(s.slow, 2.5); s.rv = Math.max(s.rv, 5); s.healT = 0; this.ev('infect', s.id); }
  }
  _entitiesTick(k, surv, dt) {
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if ((e.t -= dt) <= 0) { this.entities.splice(i, 1); this.ev('entgone', k.id, e.id); continue; }
      e.cd = Math.max(0, e.cd - dt);
      let tgt = null, bd = MOLD.entRange;
      for (const s of surv) {
        if (!ACTIVE.has(s.st) || s.cb !== null) continue;
        const d = dist(e.x, e.z, s.x, s.z);
        if (d >= bd || (s.mask > 0 && d > 7) || this._inSmoke(s.x, s.z)) continue;
        if (d < 8 || this._inPatch(s.x, s.z) || los(e.x, e.z, s.x, s.z)) { bd = d; tgt = s; }
      }
      let tx, tz, sp;
      if (tgt) {
        tx = tgt.x; tz = tgt.z; sp = MOLD.entSpeed; e.state = 'hunt';
        if (bd < 1.3 && e.cd <= 0) { this._entHit(tgt, k); e.cd = MOLD.entCd; }
      } else {
        e.state = 'wander'; e.wT -= dt;
        if (e.tx === null || e.wT <= 0 || dist(e.x, e.z, e.tx, e.tz) < 0.6) {
          const a = Math.random() * Math.PI * 2, rad = 4 + Math.random() * 8;
          e.tx = e.x + Math.cos(a) * rad; e.tz = e.z + Math.sin(a) * rad; e.wT = 4 + Math.random() * 3;
        }
        tx = e.tx; tz = e.tz; sp = MOLD.entWander;
      }
      const dx = tx - e.x, dz = tz - e.z, l = Math.hypot(dx, dz) || 1, step = sp * dt;
      const m = moveCircle(e.x, e.z, (dx / l) * step, (dz / l) * step, 0.4);
      if (Math.hypot(m.x - e.x, m.z - e.z) < step * 0.4) e.wT = 0;
      e.x = m.x; e.z = m.z; e.r = Math.atan2(-dx, -dz);
    }
  }

  // ---------- Chats, gadgets, pièges ----------
  _catsTick(dt, k) {
    for (const c of this.cats) {
      if (!c.alive) continue;
      c.meowCd = Math.max(0, c.meowCd - dt);
      if (k && c.fleeT <= 0 && dist(c.x, c.z, k.x, k.z) < 16 && los(c.x, c.z, k.x, k.z)) {
        c.fleeT = 3.5;
        if (c.meowCd <= 0) { c.meowCd = 8; this.ev('meow', c.owner, c.id); }
      }
      let tx, tz, speed;
      if (c.fleeT > 0 && k) {
        c.fleeT -= dt;
        const dx = c.x - k.x, dz = c.z - k.z, l = Math.hypot(dx, dz) || 1;
        tx = c.x + (dx / l) * 6; tz = c.z + (dz / l) * 6; speed = 6.5;
      } else {
        c.wT -= dt;
        if (c.tx === null || c.wT <= 0 || dist(c.x, c.z, c.tx, c.tz) < 0.6) {
          const a = Math.random() * Math.PI * 2, rad = 4 + Math.random() * 7;
          c.tx = c.x + Math.cos(a) * rad; c.tz = c.z + Math.sin(a) * rad; c.wT = 4 + Math.random() * 3;
        }
        tx = c.tx; tz = c.tz; speed = 2.2;
      }
      const dx = tx - c.x, dz = tz - c.z, l = Math.hypot(dx, dz) || 1, step = speed * dt;
      const p = moveCircle(c.x, c.z, (dx / l) * step, (dz / l) * step, 0.3);
      if (Math.hypot(p.x - c.x, p.z - c.z) < step * 0.4) c.wT = 0;   // bloqué : nouvelle cible
      c.x = p.x; c.z = p.z; c.r = Math.atan2(-dx, -dz);
    }
  }

  _trapsTick(dt, k) {
    this.gadgets = this.gadgets.filter((g) => (g.t -= dt) > 0);
    this.decoys = this.decoys.filter((d) => (d.t -= dt) > 0);
    this.smokes = this.smokes.filter((m) => (m.t -= dt) > 0);
    this.cursed = this.cursed.filter((r) => (r.t -= dt) > 0);
    for (const r of [...this.cursed]) { // anneau maudit : révèle et ralentit le survivant qui le touche
      for (const s of this.players.values()) {
        if (s.killer || !ACTIVE.has(s.st) || dist(s.x, s.z, r.x, r.z) > 1.3) continue;
        s.rv = Math.max(s.rv, 6); s.slow = Math.max(s.slow, 2);
        this.cursed.splice(this.cursed.indexOf(r), 1); this.ev('ringtrap', s.id);
        break;
      }
    }
    if (!k) return;
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const f = this.fireworks[i];
      if (this.gens[f.gi] >= 1) { this.fireworks.splice(i, 1); continue; }
      if (dist(k.x, k.z, MAP.gens[f.gi][0], MAP.gens[f.gi][1]) < 8) {
        this.fireworks.splice(i, 1); k.kr = 4; this.ev('firework', f.owner, f.gi); this._award(this.players.get(f.owner), 20);
      }
    }
    for (let i = this.tnts.length - 1; i >= 0; i--) {
      const t = this.tnts[i];
      if (this.gens[t.gi] >= 1) { this.tnts.splice(i, 1); continue; }
      const [gx, gz] = MAP.gens[t.gi];
      if (dist(k.x, k.z, gx, gz) < 5) {
        this.tnts.splice(i, 1);
        k.fr = Math.max(k.fr, 2); k.tp = null; k.spinT = 0;
        const o = this.players.get(t.owner);
        if (o) { o.rv = 4; this._award(o, 30); if (ACTIVE.has(o.st) && dist(o.x, o.z, gx, gz) < 4) this._hurt(o, k); }
        this.ev('boom', t.owner, t.gi);
      }
    }
  }

  // ---------- Survivants ----------
  _survTick(s, surv, k, dt) {
    if (s.fs > s.fsSeen) { s.fsSeen = s.fs; this._survF(s, k); }
    for (let i = 0; i < 3; i++) if (s.u[i] > s.uSeen[i]) { s.uSeen[i] = s.u[i]; this._survSlot(s, i); }
    if (s.sprint && !s.sprintPrev && k && k.kt === 'herobrine' && k.sl >= 3 && ACTIVE.has(s.st)) this.ev('spot', s.id);
    s.sprintPrev = s.sprint;
    if (s.piece !== null && !ACTIVE.has(s.st)) this._dropPiece(s);

    // Batterie (moniteur du Gardien de nuit, scan de Tails)
    const monitoring = s.mn && s.perks.has('monitor') && this.cams.length && s.bat > 0 && ACTIVE.has(s.st) && !s.locked;
    if (monitoring) s.bat = Math.max(0, s.bat - BAT_DRAIN * dt);
    else if (s.bat < 100 && !s.locked) s.bat = Math.min(100, s.bat + BAT_REGEN * dt);

    if (s.cb !== null && k) { s.x = k.x; s.z = k.z; return; }
    if (s.st === 'hooked') {
      s.hookT -= dt;
      if (s.hookT <= 0) { this.hooks[s.hook] = null; s.hook = -1; this._die(s); this.ev('dead', s.id); }
      return;
    }
    if (!ACTIVE.has(s.st)) return;

    if (s.st === 'injured' && (s.perks.has('selfcare') || s.perks.has('regenpot'))) {
      s.healT += dt;
      if (s.healT >= 90) { s.st = 'healthy'; s.healT = 0; this.ev('heal', s.id); }
    }
    // Bruits que le tueur peut entendre
    if (s.st === 'injured') {
      s.groanT -= dt;
      if (s.groanT <= 0) {
        s.groanT = 3.5;
        const hidden = s.perks.has('steelnerves') && k && dist(s.x, s.z, k.x, k.z) < CFG.terrorRadius && !los(s.x, s.z, k.x, k.z);
        if (!hidden) this.ev('noise', s.id, 'groan');
      }
    }
    if (s.perks.has('magshield') && (s.clangT -= dt) <= 0) { s.clangT = 6; this.ev('noise', s.id, 'clang'); }

    const busy = s.mask > 0 || s.frz > 0 || monitoring;     // masque, scan ou moniteur : pas d'interaction
    if (s.es > s.esSeen) { s.esSeen = s.es; if (!busy) this._survTap(s); }

    if (s.e && !busy) {
      const h = this._nearHooked(s, surv);
      if (h) {
        h.un = true; h.unhookP += dt * (s.perks.has('unhooker') ? 2 : 1); s.act = 'unhook';
        if (h.unhookP >= CFG.unhookTime) {
          this.hooks[h.hook] = null; h.hook = -1; h.unhookP = 0; h.st = s.perks.has('solidarity') ? 'healthy' : 'injured'; this.ev('unhook', h.id); this._award(s, 40);
        }
      } else {
        const gi = this._nearGen(s);
        if (gi >= 0 && this.gtypes[gi] === 0) { // skill check : progression passive
          s.act = 'repair';
          this._progress(gi, (dt / CFG.genTimeA) * this._rate(s, gi), s);
        } else if (gi < 0) {
          const pi = this._nearPatch(s);
          if (pi >= 0) { // purge de la moisissure
            const pt = this.patches[pi]; pt.c += dt; pt._cl = true; s.act = 'cleanse';
            if (pt.c >= MOLD.cleanTime) { this.patches.splice(pi, 1); this.corr = Math.max(0, this.corr - MOLD.cleanDrop); this._award(s, 20); this.ev('cleanse', s.id); }
          }
        }
      }
    } else if (s.m && !busy) {
      const gi = this._nearGen(s);
      if (gi >= 0 && this.gtypes[gi] === 2) s.act = 'repair';
    }
    if (s.gr > s.grSeen) { s.grSeen = s.gr; if (!busy) this._genResult(s); }
    if (s.act === 'repair' && s.perks.has('alarm') && this.need - this.genDone === 1 && (s.alarmT -= dt) <= 0) {
      s.alarmT = 25; s.rv = 3; this.ev('alarm', s.id);
    }

    if (this.exitOpen) {
      for (const [ex, ez] of MAP.exits) {
        if (dist(s.x, s.z, ex, ez) <= CFG.exitRadius) { s.st = 'escaped'; this._award(s, 100); this.ev('escaped', s.id); break; }
      }
    }
  }

  // Touche F : compétence principale
  _survF(s, k) {
    if (s.locked) return;
    const has = (id) => s.perks.has(id);
    if (s.cb !== null && k) { // Frappe décisive
      if (has('decisive') && !s.dsUsed) {
        s.dsUsed = true; s.mainUsed = true; k.carry = null; s.cb = null; s.st = 'injured';
        k.fr = Math.max(k.fr, 3); k.tp = null; k.spinT = 0; this.ev('decisive', s.id);
      }
      return;
    }
    if (s.st === 'hooked') { // Totem d'Immortalité
      if (has('totem') && !s.mainUsed && s.hook >= 0) {
        s.mainUsed = true; this.hooks[s.hook] = null; s.hook = -1; s.st = 'injured'; s.rv = 6; s.unhookP = 0;
        this.ev('totem', s.id);
      }
      return;
    }
    if (!ACTIVE.has(s.st) || s.frz > 0) return;
    if (has('deadhard') && s.dhCd <= 0) { s.dhCd = 45; s.inv = 0.5; this.ev('dh', s.id); }
    else if (has('tailsdash') && s.dhCd <= 0) { s.dhCd = 25; s.tired = 2; this.ev('dash2', s.id); }
    else if (has('mask') && s.dhCd <= 0 && s.mask <= 0) { s.mask = 5; s.dhCd = 40; this.ev('mask', s.id); }
    else if (has('miles') && s.dhCd <= 0 && s.bat >= 100) { s.bat = 0; s.scan = 6; s.frz = 6; s.dhCd = 5; this.ev('miles', s.id); }
    else if (has('gadget') && s.dhCd <= 0) {
      const gi = this._nearGen(s, -1, 5);
      if (gi >= 0) { s.dhCd = 60; this.gadgets.push({ x: s.x, z: s.z, t: 20, owner: s.id }); this._award(s, 10); this.ev('gadget', s.id); }
    } else if (has('builder') && !s.mainUsed) this._build(s);
    else if (has('smokebomb') && s.dhCd <= 0) { s.dhCd = 60; this.smokes.push({ x: s.x, z: s.z, t: 6, r: 4 }); this.ev('smoke', s.id); }
    else if (has('medkit') && !s.mainUsed && s.st === 'injured') { s.mainUsed = true; s.st = 'healthy'; s.healT = 0; this.ev('heal', s.id); }
  }

  _build(s) { // Constructrice : réactive un générateur hors service, en désactive un autre
    let gi = -1, bd = 4.5;
    for (const i of this.disabled) { const d = dist(s.x, s.z, MAP.gens[i][0], MAP.gens[i][1]); if (d < bd) { bd = d; gi = i; } }
    if (gi < 0) return;
    const cands = MAP.gens.map((_, i) => i).filter((i) => i !== gi && !this.disabled.has(i) && this.gens[i] < 1);
    if (!cands.length) return;
    const o = cands[Math.random() * cands.length | 0];
    this.disabled.delete(gi); this.disabled.add(o); s.mainUsed = true;
    this.fireworks = this.fireworks.filter((f) => f.gi !== o);
    this.ev('build', s.id, gi, o);
  }

  // Emplacements de compétences secondaires (touches 1 à 3)
  _survSlot(s, i) {
    if (s.locked || !ACTIVE.has(s.st) || s.frz > 0 || s.mask > 0) return;
    const id = s.subs[i];
    switch (id) {
      case 'torch': s.torch = !s.torch; break;
      case 'firework': {
        if (s.fwCd > 0) return;
        const gi = this._nearGen(s, -1, 4);
        if (gi < 0 || this.fireworks.some((f) => f.gi === gi)) return;
        this.fireworks.push({ gi, owner: s.id }); s.fwCd = 120; this.ev('fwset', s.id, gi); break;
      }
      case 'tnt': {
        if (s.tntUsed) return;
        const gi = this._nearGen(s, -1, 4);
        if (gi < 0) return;
        s.tntUsed = true; this.tnts.push({ gi, owner: s.id }); this.ev('tntset', s.id, gi); break;
      }
      case 'milk':
        if (s.milkCd > 0) return;
        s.milkCd = 90; s.rv = 0; s.nb = 6; s.milkT = 8; this.ev('milk', s.id); break;
      case 'decoy': {
        if (s.decoyCd > 0) return;
        let gi = -1, bd = 30;
        MAP.gens.forEach(([gx, gz], g) => { const d = dist(s.x, s.z, gx, gz); if (d < bd && d > 2) { bd = d; gi = g; } });
        if (gi < 0) return;
        s.decoyCd = 45; this.decoys.push({ gi, t: 8, owner: s.id });
        this.ev('decoy', s.id, gi); this.ev('noise', s.id, 'beep'); break;
      }
    }
  }

  _survTap(s) {
    for (let i = 0; i < this.pages.length; i++) { // page ? (il faut être du côté de la face où elle est collée, pas derrière le mur)
      const pg = this.pages[i];
      if (pg.got || dist(s.x, s.z, pg.x, pg.z) > CFG.pageRange) continue;
      if ((s.x - pg.x) * pg.nx + (s.z - pg.z) * pg.nz < 0) continue;
      pg.got = true; this.pagesGot++; this._award(s, 40); this.ev('page', s.id, this.pagesGot); this._checkExit();
      return;
    }
    if (s.piece !== null) { // livrer une pièce
      const gi = this._nearGen(s, 1, CFG.deliverRange);
      if (gi >= 0) {
        const pc = this.pieces[s.piece];
        pc.used = true; pc.cb = null; s.piece = null;
        this.delivered[gi]++; this._award(s, 30);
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
      d = kind === 2 ? (s.perks.has('wrench') ? 0.07 : 0.04) : kind === 1 ? 0.015 : -0.08;
      if (kind === 0) {
        s.lastFail = this.time;
        this.ev('alert', s.id, gi, s.perks.has('musicbox') ? 1 : 0);
        if (s.perks.has('wrench')) s.rv = 3;
      }
    } else if (t === 2 && s.m) d = kind === 2 ? 0.032 : kind === 1 ? 0.025 : -0.012;
    else return;
    s.grT = 0.15;
    if (d > 0) d *= this._rate(s, gi);
    this._progress(gi, d, s);
  }

  _progress(gi, d, s) {
    const before = this.gens[gi];
    this.gens[gi] = clamp(before + d, 0, 1);
    if (d > 0) this.repTick.add(gi);
    if (d > 0 && s) this._award(s, d * 250);
    if (before < 1 && this.gens[gi] >= 1) this._genDone(gi);
  }
  _genDone(gi) {
    this.gens[gi] = 1; this.genDone++;
    if (this.killer && this.killer.kt === 'mold') this.corr = Math.max(0, this.corr - MOLD.genDrop);
    const [gx, gz] = MAP.gens[gi];
    for (const p of this.players.values()) { // Batterie de secours
      if (!p.killer && p.perks.has('battery') && ACTIVE.has(p.st) && dist(p.x, p.z, gx, gz) < 8) p.bat = Math.min(100, p.bat + 35);
    }
    this.ev('gen', null, this.genDone);
    this._checkExit();
  }
  _checkExit() {
    if (this.exitOpen || this.genDone < this.need) return;
    if (this.pagesGot < this.pages.length) {
      if (!this.gensMsg) { this.gensMsg = true; this.ev('gensdone'); }
      return;
    }
    this.exitOpen = true; this.ev('exit');
    for (const p of this.players.values()) {
      if (p.killer || !ACTIVE.has(p.st)) continue;
      if (p.perks.has('adrenaline')) { p.st = 'healthy'; p.nostam = 6; p.healT = 0; this.ev('adrenaline', p.id); }
      if (p.perks.has('endservice')) { p.fast = true; p.locked = true; p.bat = 0; p.torch = false; p.mask = 0; p.scan = 0; p.frz = 0; this.ev('endservice', p.id); }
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
      if (this.gens[i] >= 1 || this.disabled.has(i) || (type >= 0 && this.gtypes[i] !== type)) continue;
      const d = dist(s.x, s.z, MAP.gens[i][0], MAP.gens[i][1]);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  _result(reason) {
    const surv = [...this.players.values()].filter((p) => !p.killer);
    const xp = {};
    for (const s of surv) xp[s.id] = Math.round(s.score + 40);   // 40 XP de participation
    return {
      reason, total: surv.length, xp,
      esc: surv.filter((s) => s.st === 'escaped').length,
      dead: surv.filter((s) => s.st === 'dead').length,
    };
  }

  snap() {
    const slotCd = (s, id) => {
      switch (id) {
        case 'firework': return r2(s.fwCd); case 'milk': return r2(s.milkCd); case 'decoy': return r2(s.decoyCd);
        case 'tnt': return s.tntUsed ? -1 : 0; default: return 0;
      }
    };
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
          o.ds = r2(p.ds); o.sd = r2(p.spinT); o.sl = p.sl; o.sk = Math.round(p.sk); if (p.kt === 'mold') { o.fm = p.form; o.ft = r2(p.formT); o.mt = r2(p.monT); } o.ps = p.ps ? 1 : 0; o.kr = r2(p.kr);
        } else {
          if (p.ip) o.ip = 1;
          o.dh = r2(p.dhCd); o.dsu = p.dsUsed ? 1 : 0; o.mu = p.mainUsed ? 1 : 0; o.bt = Math.round(p.bat);
          if (p.rv > 0) o.rv = r2(p.rv);
          if (p.mask > 0) o.mk = r2(p.mask);
          if (p.slow > 0) o.sw = r2(p.slow);
          if (p.tired > 0) o.td = r2(p.tired);
          if (p.frz > 0) o.fz = r2(p.frz);
          if (p.scan > 0) o.sn = r2(p.scan);
          if (p.nb > 0) o.nb = r2(p.nb);
          if (p.milkT > 0) o.ml = r2(p.milkT);
          if (p.torch) o.tc = 1;
          if (p.perks.has('rings')) o.rg = p.rings;
          if (p.fast) o.fe = 1;
          if (p.perks.has('musicbox') && this.time - p.lastFail > 15) o.mb = 1;
          if (p.subs.length) o.sb = p.subs.map((id) => slotCd(p, id));
        }
        return o;
      }),
      g: this.gens.map((v) => Math.round(v * 1000) / 1000),
      gd: [...this.disabled],
      h: this.hooks, eo: this.exitOpen,
      pg: this.pages.map((p) => (p.got ? 1 : 0)),
      pcs: this.pieces.map((p) => [r2(p.x), r2(p.z), p.cb, p.used ? 1 : 0]),
      il: this.illusions.map((i) => [r2(i.x), r2(i.z), r2(i.r)]),
      pj: this.proj ? [r2(this.proj.x), r2(this.proj.z)] : null,
      mo: this.killer && this.killer.kt === 'mold' ? { c: r2(this.corr), l: this.clevel } : null,
      pa: this.patches.map((p) => [r2(p.x), r2(p.z), r2(p.r), r2(p.c / MOLD.cleanTime)]),
      en: this.entities.map((e) => [e.id, r2(e.x), r2(e.z), r2(e.r), e.state === 'hunt' ? 1 : 0]),
      co: this.corpses.map((c) => [c.id, r2(c.x), r2(c.z), c.ch]),
      ct: this.cats.filter((c) => c.alive).map((c) => [c.id, r2(c.x), r2(c.z), r2(c.r), c.fleeT > 0 ? 1 : 0]),
      gad: this.gadgets.map((g) => [r2(g.x), r2(g.z)]),
      sm: this.smokes.map((m) => [r2(m.x), r2(m.z), m.r]), cu: this.cursed.map((r) => [r2(r.x), r2(r.z)]),
      fw: this.fireworks.map((f) => f.gi), tn: this.tnts.map((t) => t.gi), dc: this.decoys.map((d) => d.gi),
      ev: this.events.splice(0),
    };
  }
}
const SLOW_HIT = 1.2;
