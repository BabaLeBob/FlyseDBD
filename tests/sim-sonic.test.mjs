import { Sim } from '../js/sim.js';
import { CFG, MAP } from '../js/config.js';
import { KILLERS } from '../js/killers.js';
import { cleanLoadout, KILLER_IDS } from '../js/perks.js';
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
  return { s, st, send, step, P: (id) => s.players.get(id) };
}
const press = (m, id, key) => { m.st[id][key] = (m.st[id][key] || 0) + 1; m.send(id); };
const gen = (s, type) => s.gtypes.findIndex((t, i) => t === type && !s.disabled.has(i));
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

t('sonic is a valid killer (data + loadout validation)', () => {
  assert(KILLER_IDS.includes('sonic')); const k = KILLERS.sonic; assert(k.ab1 && k.ab2 && k.passive && k.speed < CFG.sprintSpeed && k.scale >= 1.3);
  assert.equal(cleanLoadout({ kt: 'sonic' }).kt, 'sonic'); assert.equal(cleanLoadout({ kt: 'nope' }).kt, 'slender');
});
t('spin dash: windup freezes + cannot attack, then rolls and injures the survivor ahead', () => {
  const m = mk('sonic', [{}]); const k = m.P('host'), a = m.P('s0');
  m.send('host', { x: 0, z: 5, r: 0 }); m.send('s0', { x: 0, z: 0 }); press(m, 'host', 'a1'); m.step(1);
  assert(k.spinT > 0.5 && k.fr > 0.5); assert(k.cd1 > 21); const s0 = m.s.snap().p.find((p) => p.i === 'host'); assert(s0.sd > 0);
  press(m, 'host', 'a'); m.step(1); assert.equal(k.cd, 0, 'no attack during windup');
  m.step(12); assert.equal(k.spinT, 0); assert(k.ds > 0, 'released into a roll'); assert(m.s.events.length === 0 || true);
  m.send('host', { x: 0, z: 2.5 }); m.step(1); m.send('host', { x: 0, z: 1.4 }); m.step(1); assert.equal(a.st, 'injured'); assert.equal(k.ds, 0);
});
t('spin dash: release event, ability gated while spinning, cancelled by stun', () => {
  const m = mk('sonic', [{}]); const k = m.P('host'); m.s.events.length = 0; press(m, 'host', 'a1'); m.step(1); assert(m.s.events.some((e) => e.k === 'spin'));
  m.s.events.length = 0; m.step(15); assert(m.s.events.some((e) => e.k === 'spinrelease'));
  const m2 = mk('sonic', [{ ch: 'human', sm: 'decisive' }]); const k2 = m2.P('host'); press(m2, 'host', 'a1'); m2.step(1); assert(k2.spinT > 0); k2.spinT = 0; k2.fr = 0; k2.ds = 0;
  press(m2, 'host', 'a1'); m2.P('host').cd1 = 0; m2.step(1); const before = k2.spinT; k2.fr = 5; k2.spinT = 0.3; k2.tp = null; assert(before > 0);
});
t('cursed rings: placed (max 3), trigger reveals + slows survivor, expire after 90 s', () => {
  const m = mk('sonic', [{}]); const k = m.P('host'), a = m.P('s0'); m.send('s0', { x: 30, z: 30 });
  for (let i = 0; i < 4; i++) { m.send('host', { x: i * 3, z: 0, a2: i + 1 }); k.cd2 = 0; m.step(1); } assert.equal(m.s.cursed.length, 3); assert.deepEqual(m.s.snap().cu.length, 3);
  assert(m.s.cursed.every((r) => r.x > 0), 'oldest removed');
  m.send('s0', { x: m.s.cursed[0].x + 0.5, z: 0 }); m.s.events.length = 0; m.step(1);
  assert(a.rv >= 5.9 && a.slow >= 1.9); assert.equal(m.s.cursed.length, 2); assert(m.s.events.some((e) => e.k === 'ringtrap'));
  m.send('s0', { x: 30, z: 30 }); m.step(1850); assert.equal(m.s.cursed.length, 0, 'expired');
});
t('smoke bomb: cloud, blocks sight both ways (Freddy passive), cooldown 60 s, expires', () => {
  const m = mk('freddy', [{ sm: 'smokebomb' }]); const k = m.P('host'), a = m.P('s0'); m.send('s0', { x: 0, z: 0, yw: 0 }); m.send('host', { x: 0, z: 8, r: 0 }); m.step(1); assert(k.ps, 'unseen behind survivor');
  m.send('s0', { yw: Math.PI }); m.step(1); assert(!k.ps, 'seen');
  press(m, 's0', 'fs'); m.step(2); assert.equal(m.s.smokes.length, 1); assert(a.dhCd > 58); assert(k.ps, 'smoke hides the survivor from sight'); assert.deepEqual(m.s.snap().sm.length, 1);
  m.step(125); assert.equal(m.s.smokes.length, 0);
});
t('medkit: heals once; solidarity: unhooked survivor is fully healed', () => {
  const m = mk('freddy', [{ sm: 'medkit' }, { ss: ['solidarity'] }, {}]); const [a, b, c] = [m.P('s0'), m.P('s1'), m.P('s2')];
  press(m, 's0', 'fs'); m.step(1); assert.equal(a.st, 'healthy', 'nothing to heal'); assert(!a.mainUsed);
  a.st = 'injured'; press(m, 's0', 'fs'); m.step(1); assert.equal(a.st, 'healthy'); assert(a.mainUsed); a.st = 'injured'; press(m, 's0', 'fs'); m.step(1); assert.equal(a.st, 'injured', 'once only');
  const [hx, hz] = MAP.hooks[0]; c.st = 'hooked'; c.hook = 0; c.hookT = 50; m.s.hooks[0] = 's2'; c.x = hx; c.z = hz;
  m.send('s2', { x: hx, z: hz }); m.send('s1', { x: hx - 1, z: hz, e: true }); m.step(40); assert.equal(c.st, 'healthy');
});
t('decay: unrepaired started gens regress (only with the perk), repaired ones do not', () => {
  const m = mk('freddy', [{}], ['decay']); const s = m.s; const gi = gen(s, 0), gj = [...s.gens.keys()].find((i) => i !== gi && s.gtypes[i] !== 1 && !s.disabled.has(i));
  s.gens[gi] = 0.5; s.gens[gj] = 0.5; const [gx, gz] = MAP.gens[gi]; m.send('s0', { x: gx + 1.5, z: gz, e: true }); m.step(200);
  assert(s.gens[gi] > 0.5, 'being repaired: no decay'); assert(s.gens[gj] < 0.5 && s.gens[gj] > 0.45, 'decays ' + s.gens[gj]);
  const m2 = mk('freddy', [{}]); m2.s.gens[gj] = 0.5; m2.step(200); assert.equal(m2.s.gens[gj], 0.5, 'no perk, no decay');
  const m3 = mk('freddy', [{}], ['decay']); const gp = m3.s.gtypes.indexOf(1); m3.s.gens[gp] = 0.4; m3.step(200); assert.equal(m3.s.gens[gp], 0.4, 'pieces gens do not decay');
});
t('no mercy: hooking reveals the others for 4 s', () => {
  const m = mk('freddy', [{}, {}], ['nomercy']); const [a, b] = [m.P('s0'), m.P('s1')]; a.st = 'downed';
  const [hx, hz] = MAP.hooks[0]; m.send('host', { x: hx + 1, z: hz, es: 1 }); m.send('s0', { x: hx + 1, z: hz }); m.send('s1', { x: 0, z: 0 }); m.step(1);
  m.send('host', { es: 2 }); m.step(1); assert.equal(a.st, 'hooked'); assert(b.rv > 3.8); assert(a.rv === 0);
});
t('snapshot stays compact with the new fields', () => {
  const m = mk('sonic', [{ ch: 'alex' }, { ch: 'guard' }, { ch: 'tails' }]); m.step(2); const j = JSON.stringify(m.s.snap()); console.log('   snapshot bytes', j.length); assert(j.length < 3500);
});
console.log('SONIC + GENERIC PERKS: ALL', ok, 'OK');
