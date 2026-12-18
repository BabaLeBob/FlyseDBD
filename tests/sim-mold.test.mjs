import { Sim } from '../js/sim.js';
import { CFG, MAP, MOLD } from '../js/config.js';
import { KILLERS } from '../js/killers.js';
import { cleanLoadout, KILLER_IDS } from '../js/perks.js';
import assert from 'node:assert';
const base = { x: 0, z: 0, r: 0, yw: 0, e: false, es: 0, a: 0, a1: 0, a2: 0, fs: 0, gr: 0, gk: 0, sp: 0, m: false, fa: 0, u1: 0, u2: 0, u3: 0, mn: false };
function mk(survLos = [{}, {}], kp = []) {
  const roster = [{ id: 'host', name: 'K', lo: { kt: 'mold', kp } }];
  survLos.forEach((lo, i) => roster.push({ id: 's' + i, name: 'S' + i, lo }));
  const s = new Sim(roster, 'host'); s.disabled.clear();
  const st = {}; for (const id of s.players.keys()) st[id] = { ...base, x: s.players.get(id).x, z: s.players.get(id).z };
  for (const id of s.players.keys()) s.applyInput(id, st[id]);
  const send = (id, o = {}) => { Object.assign(st[id], o); s.applyInput(id, st[id]); };
  const step = (n = 1, dt = 0.05) => { for (let i = 0; i < n; i++) { for (const id of s.players.keys()) s.applyInput(id, st[id]); s.update(dt); } };
  return { s, st, send, step, P: (id) => s.players.get(id), K: () => s.players.get('host') };
}
const press = (m, id, key) => { m.st[id][key] = (m.st[id][key] || 0) + 1; m.send(id); };
const far = (m) => { m.send('s0', { x: 60, z: 60 }); if (m.st.s1) m.send('s1', { x: -60, z: 60 }); };
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

t('mold is a valid killer with 4 forms and all form stats', () => {
  assert(KILLER_IDS.includes('mold')); const k = KILLERS.mold; assert.deepEqual(Object.keys(k.forms), ['blob', 'entity', 'corpse', 'monster']);
  assert(k.forms.monster.speed > 5.5 && k.forms.monster.range > 3 && k.forms.monster.hitCd < k.hitCd + 0.5); assert.equal(cleanLoadout({ kt: 'mold' }).kt, 'mold');
  const m = mk(); assert.equal(m.K().form, 'blob'); assert.equal(mk().s.clevel, 1);
});
t('blob form has no body: attack is refused (event), no damage', () => {
  const m = mk(); m.send('s0', { x: 0, z: 0 }); m.send('host', { x: 0, z: 1.5, a: 1 }); m.s.events.length = 0; m.step(1); assert.equal(m.P('s0').st, 'healthy'); assert(m.s.events.some((e) => e.k === 'nobody'));
});
t('corruption grows over time, levels up at 20 / 45 / 70 %, then becomes the monster at 100', () => {
  const m = mk(); far(m); assert.equal(m.s.clevel, 1); m.step(20); const c1 = m.s.corr; assert(c1 > 0.25 && c1 < 0.31, c1);
  m.s.corr = 19.9; m.s.events.length = 0; m.step(10); assert.equal(m.s.clevel, 2); assert(m.s.events.some((e) => e.k === 'clevel' && e.n === 2));
  m.s.corr = 44.9; m.step(10); assert.equal(m.s.clevel, 3); m.s.corr = 69.9; m.step(10); assert.equal(m.s.clevel, 4);
  m.s.corr = 99.9; m.s.events.length = 0; m.step(10); assert.equal(m.K().form, 'monster'); assert.equal(m.s.clevel, 5); assert(m.s.events.some((e) => e.k === 'monster'));
  assert(m.K().fr > 2, 'roaring transformation (frozen)'); assert.equal(m.s.snap().mo.l, 5);
});
t('patches: placed with the right click, capped per level, grow, slow field flag, feed corruption', () => {
  const m = mk(); far(m); const k = m.K();
  for (let i = 0; i < 3; i++) { m.send('host', { x: i * 20, z: 0, a1: i + 1 }); k.cd1 = 0; m.step(1); } assert.equal(m.s.patches.length, 2, 'level 1 allows 2 patches (oldest replaced)');
  assert(m.s.patches.every((p) => p.x > 0)); const r0 = m.s.patches[0].r; m.step(100); assert(m.s.patches[0].r > r0 + 0.3 && m.s.patches[0].r <= 4 + 1.5 + 1e-9);
  const rate0 = (() => { const q = mk(); far(q); q.step(20); return q.s.corr; })(); const q2 = mk(); far(q2); q2.m = 0; q2.send('host', { x: 10, z: 10, a1: 1 }); q2.step(1); q2.step(20); assert(q2.s.corr > rate0, 'patches speed up corruption');
  m.send('s0', { x: m.s.patches[0].x + 1, z: m.s.patches[0].z }); m.step(1); assert(m.s.snap().p.find((p) => p.i === 's0').ip === 1); assert.equal(m.s.snap().pa.length, 2);
});
t('generators inside a patch repair 40% slower', () => {
  const m = mk(); const gi = m.s.gtypes.indexOf(0); const [gx, gz] = MAP.gens[gi]; const a = m.P('s0');
  const r0 = m.s._rate(a, gi); m.s.patches.push({ x: gx + 1, z: gz, r: 5, c: 0, _cl: false }); assert(Math.abs(m.s._rate(a, gi) - r0 * MOLD.patchGenRate) < 1e-9);
});
t('survivors purge a patch (hold E 5 s): patch gone, corruption −6, XP; progress decays if interrupted', () => {
  const m = mk(); m.send('s1', { x: 60, z: 60 }); m.s.patches.push({ x: 0, z: 0, r: 4, c: 0, _cl: false }); m.s.corr = 30;
  m.send('s0', { x: 1, z: 0, e: true }); m.step(40); assert(m.s.patches[0].c > 1.9); assert.equal(m.P('s0').act, 'cleanse'); assert(m.s.snap().pa[0][3] > 0.3);
  m.send('s0', { e: false }); m.step(30); assert(m.s.patches[0].c < 1.4 && m.s.patches[0].c > 0.9, 'decays when interrupted'); m.send('s0', { e: true }); m.step(110);
  assert.equal(m.s.patches.length, 0); assert(m.s.corr < 30 + 0.4 * 7 - 5, 'corr ' + m.s.corr); assert(m.P('s0').score >= 20);
});
t('finishing a generator pushes the corruption back by 6%', () => {
  const m = mk(); far(m); m.s.corr = 40; m.s._genDone(0); assert.equal(m.s.corr, 34);
});
t('summon: entity spawns (cap per level), hunts a survivor, injures a healthy one, infects an injured one (never downs)', () => {
  const m = mk([{}]); const k = m.K(), a = m.P('s0'); m.send('s0', { x: 0, z: 0 }); m.send('host', { x: 20, z: 20, a2: 1 }); m.step(1);
  assert.equal(m.s.entities.length, 1); k.cd2 = 0; m.send('host', { a2: 2 }); m.step(1); assert.equal(m.s.entities.length, 1, 'level 1: one entity max');
  const e = m.s.entities[0]; e.x = 4; e.z = 0; e.cd = 0; m.step(60); assert(a.st === 'injured' || a.st === 'healthy'); assert.equal(a.st, 'injured', 'healthy → injured');
  e.cd = 0; e.x = 0.5; a.slow = 0; a.rv = 0; m.s.events.length = 0; m.step(2); assert.equal(a.st, 'injured', 'never downed by an entity'); assert(a.slow > 1.5 && a.rv > 3); assert(m.s.events.some((x) => x.k === 'infect'));
  assert.equal(m.s.snap().en.length, 1);
});
t('entities expire after 45 s and wander when nobody is around', () => {
  const m = mk([{}]); m.send('s0', { x: 60, z: 60 }); m.send('host', { x: 0, z: 0, a2: 1 }); m.step(1); const e = m.s.entities[0]; const x0 = e.x, z0 = e.z; m.step(60); assert(Math.hypot(e.x - x0, e.z - z0) > 1, 'wanders'); assert.equal(e.state, 'wander');
  m.step(900); assert.equal(m.s.entities.length, 0);
});
t('possession of an entity: real body, can hit and DOWN, then returns to mold; cooldown', () => {
  const m = mk([{}]); const k = m.K(), a = m.P('s0'); m.send('s0', { x: 60, z: 60 }); m.send('host', { x: 5, z: 5, a2: 1 }); m.step(1); const e = m.s.entities[0]; e.x = 5.5; e.z = 5;
  press(m, 'host', 'es'); m.step(1); assert.equal(k.form, 'entity'); assert.equal(m.s.entities.length, 0); assert(k.formT > 24); assert(k.fq >= 1, 'forced to the entity position');
  m.send('s0', { x: 0, z: 0 }); a.st = 'injured'; m.send('host', { x: 0, z: 1.5, r: 0, fa: k.fq, a: 1 }); m.step(1); assert.equal(a.st, 'downed', 'possessed body can down');
  m.step(520); assert.equal(k.form, 'blob'); assert(k.posCd > 0); press(m, 'host', 'es'); m.step(1); assert.equal(k.form, 'blob', 'cooldown');
});
t('possession of a corpse needs corruption level 2 and consumes the body', () => {
  const m = mk([{}, {}]); const k = m.K(); far(m); m.s._die(m.P('s1')); m.P('s1').x = 3; m.P('s1').z = 3; m.s.corpses[0].x = 3; m.s.corpses[0].z = 3; assert.equal(m.s.corpses.length, 1);
  m.send('host', { x: 3.5, z: 3 }); press(m, 'host', 'es'); m.step(1); assert.equal(k.form, 'blob', 'level 1: not yet'); m.s.corr = 25; m.step(1); press(m, 'host', 'es'); m.step(1);
  assert.equal(k.form, 'corpse'); assert.equal(m.s.corpses.length, 0); assert(k.formT > 34); assert.deepEqual(m.s.snap().co, []);
});
t('release the body early (right click) and drop the carried survivor', () => {
  const m = mk([{}]); const k = m.K(); far(m); k.form = 'entity'; k.formT = 20; m.P('s0').st = 'downed'; m.send('s0', { x: 0, z: 0 }); m.send('host', { x: 0, z: 0 }); press(m, 'host', 'es'); m.step(1); assert.equal(k.carry, 's0');
  press(m, 'host', 'a1'); m.step(1); assert.equal(k.form, 'blob'); assert.equal(k.carry, null); assert.equal(m.P('s0').cb, null);
});
t('monster form: stronger stats, roar slows+reveals nearby, shriek reveals all + haste; lasts 90 s then corruption resets to 60%', () => {
  const m = mk([{}, {}]); const k = m.K(); far(m); m.s.corr = 99.99; m.step(2); assert.equal(k.form, 'monster'); k.fr = 0;
  const kd = m.s._kd(k); assert(kd.range >= 3.5 && kd.hitCd <= 1.5);
  m.send('s0', { x: 5, z: 0 }); m.send('host', { x: 0, z: 0, a1: 1 }); m.step(1); assert(m.P('s0').slow > 2.5 && m.P('s0').rv > 3.5); assert.equal(m.P('s1').rv, 0, 'far survivor not affected by the roar');
  m.send('host', { a2: 1 }); m.step(1); assert(m.P('s1').rv > 3.5 && k.haste > 3.5);
  m.send('s0', { x: 0, z: -3.4 }); k.cd = 0; m.send('host', { x: 0, z: 0, r: 0, a: 1 }); m.step(1); assert.equal(m.P('s0').st, 'injured', 'long reach hits at 3.4 m');
  m.step(1800); assert.equal(k.form, 'blob'); assert(m.s.corr < 75 && m.s.corr >= 60, 'corr ' + m.s.corr); assert.equal(m.s.clevel, m.s._levelFor(m.s.corr)); assert(m.s.events.some((e) => e.k === 'monsterend'));
});
t('corruption freezes at 100 during the monster form and mold can grow again afterwards', () => {
  const m = mk([{}]); far(m); m.s.corr = 99.99; m.step(2); m.step(100); assert.equal(m.s.corr, 100); m.step(1800); const c = m.s.corr; m.step(100); assert(m.s.corr > c);
});
t('dead survivors leave corpses; levels scale caps (patches/entities) and cooldowns', () => {
  const m = mk([{}, {}]); m.send('s1', { x: -60, z: 60 }); const a = m.P('s0'); a.x = 7; a.z = 8; a.st = 'hooked'; a.hook = 0; a.hookT = 0.01; m.s.hooks[0] = 's0'; m.step(2); assert.equal(a.st, 'dead'); assert.equal(m.s.corpses.length, 1); assert.equal(m.s.corpses[0].x, 7);
  m.s.corr = 75; m.step(1); assert.equal(m.s.clevel, 4); assert(Math.abs(m.s._cdMult(m.K()) - 0.85) < 1e-9);
  for (let i = 0; i < 6; i++) { m.send('host', { x: 30 + i, z: 0, a1: i + 1 }); m.K().cd1 = 0; m.step(1); } assert.equal(m.s.patches.length, 5);
});
t('snapshot is compact in a busy mold game', () => {
  const m = mk([{ ch: 'alex' }, { ch: 'guard' }, { ch: 'tails' }]); for (let i = 0; i < 4; i++) { m.s.entities.push({ id: i + 1, x: i, z: 0, r: 0, t: 40, cd: 0, state: 'hunt', tx: null, tz: 0, wT: 0 }); m.s.patches.push({ x: i * 9, z: 5, r: 6, c: 1, _cl: false }); }
  m.step(2); const j = JSON.stringify(m.s.snap()); console.log('   snapshot bytes', j.length); assert(j.length < 4500);
});
console.log('MOLD KILLER: ALL', ok, 'OK');
