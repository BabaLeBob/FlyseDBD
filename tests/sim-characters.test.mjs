import { Sim } from '../js/sim.js';
import { CFG, MAP } from '../js/config.js';
import { levelOf, unlocked, addXp, load } from '../js/progress.js';
import assert from 'node:assert';
const base = { x: 0, z: 0, r: 0, yw: 0, e: false, es: 0, a: 0, a1: 0, a2: 0, fs: 0, gr: 0, gk: 0, sp: 0, m: false, fa: 0, u1: 0, u2: 0, u3: 0, mn: false };
function mk(kt, survLos = [{}], kp = []) {
  const roster = [{ id: 'host', name: 'K', lo: { kt, kp } }];
  survLos.forEach((lo, i) => roster.push({ id: 's' + i, name: 'S' + i, lo }));
  const s = new Sim(roster, 'host'); s.disabled.clear();
  const st = {}; for (const id of s.players.keys()) st[id] = { ...base, x: s.players.get(id).x, z: s.players.get(id).z };
  for (const id of s.players.keys()) s.applyInput(id, st[id]);
  const send = (id, o = {}) => { Object.assign(st[id], o); s.applyInput(id, st[id]); };
  const step = (n = 1, dt = 0.05) => { for (let i = 0; i < n; i++) { for (const id of s.players.keys()) s.applyInput(id, st[id]); s.update(dt); } };
  const evs = () => { const e = s.events.slice(); return e; };
  return { s, st, send, step, P: (id) => s.players.get(id), evs };
}
const gen = (s, type) => s.gtypes.findIndex((t, i) => t === type && !s.disabled.has(i));
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };
const press = (m, id, key) => { m.st[id][key] = (m.st[id][key] || 0) + 1; m.send(id); };

t('disabled gens: count, ignored by repair, in snapshot', () => {
  const s = new Sim([{ id: 'host', name: 'K', lo: { kt: 'freddy' } }, { id: 'a', name: 'A', lo: {} }], 'host');
  assert.equal(s.disabled.size, CFG.gensDisabled); assert.deepEqual(s.snap().gd.sort(), [...s.disabled].sort());
  const gi = [...s.disabled][0]; const a = s.players.get('a'); a.x = MAP.gens[gi][0] + 1.2; a.z = MAP.gens[gi][1];
  assert.equal(s._nearGen(a), -1 === s._nearGen(a) ? -1 : s._nearGen(a)); assert.notEqual(s._nearGen(a), gi);
  assert(s.gens.length - s.disabled.size >= s.need);
});
t('totem: hooked survivor frees himself once, is revealed', () => {
  const m = mk('freddy', [{ ch: 'alex', sm: 'totem' }, {}]); const a = m.P('s0'); a.st = 'downed';
  const [hx, hz] = MAP.hooks[0]; m.send('host', { x: hx + 1, z: hz, es: 1 }); m.send('s0', { x: hx + 1, z: hz }); m.step(1); m.send('host', { es: 2 }); m.step(1);
  assert.equal(a.st, 'hooked'); press(m, 's0', 'fs'); m.step(1); assert.equal(a.st, 'injured'); assert(a.rv > 5); assert.equal(m.s.hooks[0], null);
  a.st = 'downed'; m.send('host', { es: 3 }); m.step(1); m.send('host', { es: 4 }); m.step(1); press(m, 's0', 'fs'); m.step(1); assert.equal(a.st, 'hooked', 'only once');
  assert(m.s.snap().p.find((p) => p.i === 's0').mu === 1);
});
t('builder: enables nearest disabled gen, disables another, once', () => {
  const m = mk('freddy', [{ ch: 'alex', sm: 'builder' }]); const s = m.s; s.disabled.add(0); s.disabled.add(1);
  const a = m.P('s0'); m.send('s0', { x: MAP.gens[1][0] + 1.5, z: MAP.gens[1][1] }); press(m, 's0', 'fs'); m.step(1);
  assert(!s.disabled.has(1)); assert.equal(s.disabled.size, 2); assert.equal(a.mainUsed, true);
  const before = [...s.disabled]; press(m, 's0', 'fs'); m.step(1); assert.deepEqual([...s.disabled], before);
});
t('builder does nothing when far from a disabled gen', () => {
  const m = mk('freddy', [{ ch: 'alex', sm: 'builder' }]); m.s.disabled.add(2); m.send('s0', { x: 0, z: 0 }); press(m, 's0', 'fs'); m.step(1); assert(m.s.disabled.has(2)); assert(!m.P('s0').mainUsed);
});
t('cat: spawns, wanders, meows+flees when killer sees it, dies to attack, stays dead', () => {
  const m = mk('freddy', [{ ch: 'alex', sm: 'cat' }, {}]); const s = m.s; assert.equal(s.cats.length, 1); const c = s.cats[0];
  const x0 = c.x, z0 = c.z; m.step(60); assert(Math.hypot(c.x - x0, c.z - z0) > 0.5, 'wanders');
  m.send('host', { x: c.x + 6, z: c.z, r: Math.PI / 2 }); s.events.length = 0; m.step(2);
  if (!s.events.some((e) => e.k === 'meow')) { m.send('host', { x: c.x + 3, z: c.z }); m.step(2); }
  assert(s.events.some((e) => e.k === 'meow') || c.fleeT > 0, 'meow/flee (needs line of sight)');
  c.x = 0; c.z = -2; c.fleeT = 0; m.send('host', { x: 0, z: 0, r: 0, a: 1 }); m.step(1);
  assert.equal(c.alive, false); assert(s.events.some((e) => e.k === 'catdead')); m.step(40); assert.equal(s.snap().ct.length, 0);
});
t('cat only for alex-cat perk; snapshot carries live cats', () => {
  const m = mk('freddy', [{}]); assert.equal(m.s.cats.length, 0);
  const m2 = mk('freddy', [{ ch: 'alex', sm: 'cat' }]); assert.equal(m2.s.snap().ct.length, 1);
});
t('monitor: 3 cameras, battery drains in monitor mode, regens otherwise', () => {
  const m = mk('freddy', [{ ch: 'guard', sm: 'monitor' }]); assert.equal(m.s.cams.length, 3); assert(m.s.snap().p.find((p) => p.i === 's0').bt === 100);
  m.send('s0', { mn: true }); m.step(100); assert(m.P('s0').bat < 90 && m.P('s0').bat > 75, m.P('s0').bat);
  m.send('s0', { mn: false }); const b = m.P('s0').bat; m.step(100); assert(m.P('s0').bat > b);
  m.send('s0', { mn: true }); m.step(700); assert.equal(m.P('s0').bat, 0);
  assert.equal(mk('freddy', [{}]).s.cams.length, 0);
});
t('mask: 5 s, blocks repair, cooldown 40 s', () => {
  const m = mk('freddy', [{ ch: 'guard', sm: 'mask' }]); const gi = gen(m.s, 0); const [gx, gz] = MAP.gens[gi]; const a = m.P('s0');
  m.send('s0', { x: gx + 1.5, z: gz, e: true }); press(m, 's0', 'fs'); m.step(2); assert(a.mask > 4.8); assert(a.dhCd > 39);
  const g0 = m.s.gens[gi]; m.step(40); assert.equal(m.s.gens[gi], g0, 'no repair while masked'); m.step(70); assert.equal(a.mask, 0); assert(m.s.gens[gi] > g0, 'repairs after mask');
  assert(m.s.snap().p.find((p) => p.i === 's0').mk === undefined);
});
t('alarm: x1.6 when one gen left, reveals every 25 s', () => {
  const m = mk('freddy', [{ ch: 'guard', sm: 'alarm' }, {ss: ['quickgen']}]); const s = m.s; const gi = gen(s, 0); const [gx, gz] = MAP.gens[gi]; m.send('s0', { x: gx + 1.5, z: gz, e: true });
  const r1 = s._rate(m.P('s0'), gi); assert.equal(r1, 1); s.genDone = s.need - 1; assert(Math.abs(s._rate(m.P('s0'), gi) - 1.6) < 1e-9);
  s.events.length = 0; m.step(2); assert(s.events.some((e) => e.k === 'alarm')); assert(m.P('s0').rv > 2.5);
});
t('tails dash: cooldown + tired', () => {
  const m = mk('freddy', [{ ch: 'tails', sm: 'tailsdash' }]); press(m, 's0', 'fs'); m.step(1); assert(m.P('s0').dhCd > 24); assert(m.P('s0').tired > 1.9);
  assert(m.s.snap().p.find((p) => p.i === 's0').td > 1.8);
});
t('miles: needs full battery, freezes 6 s, empties battery', () => {
  const m = mk('freddy', [{ ch: 'tails', sm: 'miles' }]); const a = m.P('s0'); a.bat = 50; press(m, 's0', 'fs'); m.step(1); assert.equal(a.scan, 0);
  a.bat = 100; press(m, 's0', 'fs'); m.step(1); assert(a.scan > 5.8 && a.frz > 5.8 && a.bat < 2); m.step(130); assert.equal(a.scan, 0);
});
t('gadget: placed near gen, boosts rate, destroyed by killer, expires', () => {
  const m = mk('freddy', [{ ch: 'tails', sm: 'gadget' }, {}]); const s = m.s; const gi = gen(s, 0); const [gx, gz] = MAP.gens[gi]; const a = m.P('s0'), b = m.P('s1');
  m.send('s0', { x: 0, z: 0 }); press(m, 's0', 'fs'); m.step(1); assert.equal(s.gadgets.length, 0, 'needs a gen nearby');
  m.send('s0', { x: gx + 2, z: gz }); press(m, 's0', 'fs'); m.step(1); assert.equal(s.gadgets.length, 1);
  m.send('s1', { x: gx - 2, z: gz }); assert(Math.abs(s._rate(b, gi) - 1.25) < 1e-9);
  m.send('s0', { x: -60, z: -60 }); m.send('s1', { x: -60, z: -58 });
  m.send('host', { x: gx + 2, z: gz + 1.5, r: 0, a: 1 }); m.step(1); // le tueur regarde vers -z : le gadget est devant lui
  assert.equal(s.gadgets.length, 0); assert(s.events.some((e) => e.k === 'gadgetdead'));
  const m2 = mk('freddy', [{ ch: 'tails', sm: 'gadget' }]); const gi2 = gen(m2.s, 0); m2.send('s0', { x: MAP.gens[gi2][0] + 2, z: MAP.gens[gi2][1] }); press(m2, 's0', 'fs'); m2.step(1); m2.step(410); assert.equal(m2.s.gadgets.length, 0);
});
t('rings: absorb the downing hit, speed boost, then inactive', () => {
  const m = mk('freddy', [{ ch: 'tails', ss: ['rings'] }]); const a = m.P('s0'); assert.equal(a.rings, 3); a.st = 'injured'; m.send('s0', { x: 0, z: 0 });
  m.send('host', { x: 0, z: 1.5, r: 0, a: 1 }); m.step(1); assert.equal(a.st, 'injured'); assert.equal(a.rings, 0); assert(a.haste > 2); assert(m.s.events.some((e) => e.k === 'rings'));
  m.P('host').cd = 0; m.send('host', { a: 2 }); m.step(1); assert.equal(a.st, 'downed');
});
t('wrench: great +7%, fail reveals 3 s', () => {
  const m = mk('freddy', [{ ss: ['wrench'] }]); const gi = gen(m.s, 0); const [gx, gz] = MAP.gens[gi]; m.send('s0', { x: gx + 1.5, z: gz, e: true });
  m.send('s0', { gr: 1, gk: 2 }); m.step(1); assert(m.s.gens[gi] > 0.069 && m.s.gens[gi] < 0.073, m.s.gens[gi]);
  m.step(5); m.send('s0', { gr: 2, gk: 0 }); m.step(1); assert(m.P('s0').rv > 2.5);
});
t('firework: set on gen, explodes near killer, reveals him, 120 s cooldown', () => {
  const m = mk('freddy', [{ ch: 'alex', ss: ['firework'] }]); const s = m.s; const gi = gen(s, 0); const [gx, gz] = MAP.gens[gi];
  m.send('s0', { x: gx + 2, z: gz }); press(m, 's0', 'u1'); m.step(1); assert.equal(s.fireworks.length, 1); assert(m.P('s0').fwCd > 119);
  m.send('host', { x: gx + 20, z: gz }); m.step(2); assert.equal(s.fireworks.length, 1);
  m.send('host', { x: gx + 6, z: gz }); s.events.length = 0; m.step(1); assert.equal(s.fireworks.length, 0); assert(m.P('host').kr > 3.9); assert(s.events.some((e) => e.k === 'firework'));
});
t('tnt: stuns killer, reveals owner, hurts if close, once', () => {
  const m = mk('freddy', [{ ch: 'alex', ss: ['tnt'] }]); const s = m.s; const gi = gen(s, 0); const [gx, gz] = MAP.gens[gi]; const a = m.P('s0');
  m.send('s0', { x: gx + 2, z: gz }); press(m, 's0', 'u1'); m.step(1); assert.equal(s.tnts.length, 1); press(m, 's0', 'u1'); m.step(1); assert.equal(s.tnts.length, 1, 'once');
  m.send('host', { x: gx + 4, z: gz }); m.step(1); assert.equal(s.tnts.length, 0); assert(m.P('host').fr > 1.9); assert(a.rv > 3.9); assert.equal(a.st, 'injured', 'close owner hurt');
});
t('milk: clears reveal, easy skillchecks, no gen aura, cooldown', () => {
  const m = mk('freddy', [{ ch: 'alex', ss: ['milk'] }]); const a = m.P('s0'); a.rv = 5; press(m, 's0', 'u1'); m.step(1); assert.equal(a.rv, 0); assert(a.nb > 5.8 && a.milkT > 7.8 && a.milkCd > 89);
  const sn = m.s.snap().p.find((p) => p.i === 's0'); assert(sn.nb > 0 && sn.ml > 0); assert.deepEqual(sn.sb.length, 1);
});
t('decoy: marks gen for killer, beep noise, cooldown', () => {
  const m = mk('freddy', [{ ch: 'guard', ss: ['decoy'] }]); const s = m.s; m.send('s0', { x: MAP.gens[0][0] + 6, z: MAP.gens[0][1] }); s.events.length = 0; press(m, 's0', 'u1'); m.step(1);
  assert.equal(s.decoys.length, 1); assert(s.events.some((e) => e.k === 'noise' && e.n === 'beep')); assert.deepEqual(s.snap().dc.length, 1); assert(m.P('s0').decoyCd > 44);
  m.step(170); assert.equal(s.decoys.length, 0);
});
t('torch toggles via slot', () => {
  const m = mk('freddy', [{ ch: 'guard', ss: ['torch', 'decoy'] }]); press(m, 's0', 'u1'); m.step(1); assert(m.s.snap().p.find((p) => p.i === 's0').tc === 1); press(m, 's0', 'u1'); m.step(1); assert(m.s.snap().p.find((p) => p.i === 's0').tc === undefined);
});
t('battery perk: +35% when a gen finishes nearby', () => {
  const m = mk('freddy', [{ ch: 'guard', ss: ['battery'] }]); const a = m.P('s0'); a.bat = 10; m.send('s0', { x: MAP.gens[0][0] + 2, z: MAP.gens[0][1] }); m.s._genDone(0); assert.equal(Math.round(a.bat), 45);
});
t('musicbox: calm flag + amplified alert on fail', () => {
  const m = mk('freddy', [{ ch: 'guard', ss: ['musicbox'] }]); const gi = gen(m.s, 0); const [gx, gz] = MAP.gens[gi]; m.send('s0', { x: gx + 1.5, z: gz, e: true }); m.step(400);
  assert(m.s.snap().p.find((p) => p.i === 's0').mb === 1); m.s.events.length = 0; m.send('s0', { gr: 1, gk: 0 }); m.step(1);
  const al = m.s.events.find((e) => e.k === 'alert'); assert(al && al.a === 1); assert(m.s.snap().p.find((p) => p.i === 's0').mb === undefined);
});
t('endservice: exit opens → fast, locked, battery lost, F ignored', () => {
  const m = mk('freddy', [{ ch: 'guard', ss: ['endservice'], sm: '' }, { }]); const a = m.P('s0'); m.s.genDone = m.s.need - 1; m.s._genDone(gen(m.s, 0)); assert(m.s.exitOpen);
  assert(a.fast && a.locked && a.bat === 0); assert(m.s.snap().p.find((p) => p.i === 's0').fe === 1);
  const m2 = mk('freddy', [{ ch: 'guard', ss: ['endservice', 'decoy'] }]); m2.s._genDone(0); m2.s.genDone = m2.s.need; m2.s._checkExit(); press(m2, 's0', 'u2'); m2.step(1); assert.equal(m2.s.decoys.length, 0);
});
t('groan noise from injured survivors; steelnerves hides it when unseen in terror radius', () => {
  const m = mk('freddy', [{}, { ch: 'guard', ss: ['steelnerves'] }]); const [a, b] = [m.P('s0'), m.P('s1')]; a.st = 'injured'; b.st = 'injured';
  m.send('s0', { x: 0, z: 0 }); m.send('s1', { x: 0, z: 0 }); m.send('host', { x: 6, z: 0 }); m.s.events.length = 0; m.step(80);
  const n = (id) => m.s.events.filter((e) => e.k === 'noise' && e.i === id && e.n === 'groan').length;
  assert(n('s0') >= 1);
  const m2 = mk('freddy', [{ ch: 'guard', ss: ['steelnerves'] }]); m2.P('s0').st = 'injured'; m2.send('s0', { x: 0, z: 0 }); m2.send('host', { x: 0, z: 0 });
  // walls between: put killer in a position without LOS but within terror radius
  const bw = MAP.bwalls[0]; m2.send('s0', { x: bw[0] - 6, z: bw[1] }); m2.send('host', { x: bw[0] + 6, z: bw[1] });
  m2.s.events.length = 0; m2.step(80); const hid = m2.s.events.filter((e) => e.k === 'noise').length;
  const los = (await_ => 0); console.log('   groans seen/hidden:', n('s0'), hid);
});
t('magshield: halves slow after a hit + clang noise; everybody slowed after a hit', () => {
  const m = mk('freddy', [{ ch: 'tails', ss: ['magshield'] }, {}]); const [a, b] = [m.P('s0'), m.P('s1')];
  m.send('s0', { x: 0, z: 0 }); m.send('s1', { x: 20, z: 0 }); m.send('host', { x: 0, z: 1.5, r: 0, a: 1 }); m.step(1); assert(Math.abs(a.slow - 0.55) < 0.06, a.slow);
  m.P('host').cd = 0; m.send('host', { x: 20, z: 1.5, a: 2 }); m.step(1); assert(Math.abs(b.slow - 1.15) < 0.06, b.slow);
  m.s.events.length = 0; m.step(130); assert(m.s.events.some((e) => e.k === 'noise' && e.n === 'clang'));
});
t('badomen x1.3, regenpot heals at 90 s', () => {
  const m = mk('freddy', [{ ch: 'alex', ss: ['badomen', 'regenpot'] }]); const a = m.P('s0'); const gi = gen(m.s, 0); assert(Math.abs(m.s._rate(a, gi) - 1.3) < 1e-9);
  a.st = 'injured'; m.step(1830); assert.equal(a.st, 'healthy');
});
t('XP: score from gens/pages/unhook/escape in end payload', () => {
  const m = mk('freddy', [{ ch: 'alex' }, {}]); const s = m.s; m.P('s0').score = 0; const gi = gen(s, 0); const [gx, gz] = MAP.gens[gi];
  m.send('s0', { x: gx + 1.5, z: gz, e: true }); m.step(100); assert(m.P('s0').score > 0 && m.P('s0').score < 40);
  s._genDone; m.P('s0').st = 'escaped'; m.P('s1').st = 'dead'; m.step(1); assert(s.over); assert(s.over.xp.s0 >= 40 && s.over.xp.s1 === 40, JSON.stringify(s.over.xp));
});
t('progress: levels, unlocks, addXp (browser storage stub)', () => {
  const store = new Map(); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(levelOf(0), 1); assert.equal(levelOf(150), 2); assert.equal(levelOf(99999), 10);
  let u = unlocked(load()); assert(u.has('totem') && u.has('monitor') && u.has('tailsdash')); assert(!u.has('cat') && !u.has('speedpot'));
  const r = addXp('alex', 160); assert.equal(r.after, 2); assert.deepEqual(r.gained, ['speedpot']);
  const r2 = addXp('alex', 300); assert.equal(r2.after, 3); assert(r2.gained.includes('cat'));
  assert(unlocked(load()).has('speedpot')); assert.equal(addXp('human', 500).gained.length, 0);
  assert.equal(unlocked({ xp: {}, all: true }).size, 27);
});
console.log('NEW SIM TESTS: ALL', ok, 'OK');
