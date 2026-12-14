import * as THREE from 'three';
import { CFG, MAP } from './config.js';
import { KILLERS } from './killers.js';
import { SURV_MAIN, SURV_SUB, KILLER_PERKS } from './perks.js';
import { Net } from './net.js';
import { Sim } from './sim.js';
import { buildWorld } from './world.js';
import { Avatar, COLORS } from './avatars.js';
import { Controls } from './controls.js';
import { UI, STATE_LABEL } from './ui.js';
import { setupLoadout } from './loadout.js';
import { SkillCheck, Osu } from './minigames.js';
import { Markers, Scratches } from './markers.js';
import { audio } from './audio.js';
import { dist } from './util.js';

const $ = (id) => document.getElementById(id);
const ACTIVE = new Set(['healthy', 'injured']);
const ui = new UI(), net = new Net();

// ---------- Rendu ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 90);
const world = buildWorld(scene);
const controls = new Controls(canvas);
const markers = new Markers(scene), scratches = new Scratches(scene);
const sc = new SkillCheck(), osu = new Osu();
const osuCapture = { move: (dx, dy) => osu.move(dx, dy), click: () => osu.click() };
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
controls.onLock = (locked) => ui.lockHint(phase === 'play' && !locked);
document.addEventListener('pointerdown', () => audio.unlock());
const genResult = (kind) => {
  controls.gr++; controls.gk = kind;
  (kind === 0 ? audio.bad : kind === 2 ? audio.great : audio.good)();
  if (G) G.scT = 3 + Math.random() * 5;
};
sc.onResult = genResult; osu.onResult = genResult;

// ---------- État ----------
let phase = 'menu';           // menu | lobby | play | end
let myId = null, myName = '', roomCode = '';
let roster = [];              // [{id, name, want, lo}] (l'hôte a id 'host'; les clients ne reçoivent que id/name/want)
let sim = null, tickStop = null, lastT = 0;   // hôte uniquement
let G = null;                 // état de la partie côté client
let sendT = 0, orbitT = 0;

const loadout = setupLoadout({ KILLERS, KILLER_PERKS, SURV_MAIN, SURV_SUB }, onLoadoutChange);
const cleanName = (n) => String(n || '').replace(/[<>]/g, '').trim().slice(0, 14) || 'Joueur' + (Math.random() * 90 + 10 | 0);
const nameOf = (id) => (G && G.info.get(id) ? G.info.get(id).name : '?');

// ---------- Menu / salle ----------
$('btn-create').onclick = () => { myName = cleanName($('name').value); myId = 'host'; ui.toast('Création de la salle…'); net.host(); };
$('btn-join').onclick = () => {
  const code = $('code').value.trim().toUpperCase();
  if (code.length < 4) return ui.toast('Entre le code de la salle');
  myName = cleanName($('name').value); roomCode = code;
  ui.toast('Connexion…'); net.join(code);
};
$('btn-start').onclick = hostStart;
$('btn-leave').onclick = () => location.reload();
$('btn-back').onclick = hostBackToLobby;

function showLobby() { ui.screen('lobby'); ui.lobby({ code: roomCode, players: roster, isHost: net.isHost, myId }); }
function broadcastLobby() {
  net.toAll({ t: 'lobby', players: roster.map((p) => ({ id: p.id, name: p.name, want: !!p.want })) });
  if (phase === 'lobby') showLobby();
}
function onLoadoutChange() {
  if (net.isHost) {
    const me = roster.find((p) => p.id === 'host');
    if (me) { me.lo = loadout.get(); me.want = loadout.want(); broadcastLobby(); }
  } else net.toHost({ t: 'lo', lo: loadout.get(), want: loadout.want() });
}

net.on('ready', (arg) => {
  if (net.isHost) { roomCode = arg; roster = [{ id: 'host', name: myName, lo: loadout.get(), want: loadout.want() }]; phase = 'lobby'; showLobby(); }
  else { myId = net.myId; net.toHost({ t: 'hello', name: myName, lo: loadout.get(), want: loadout.want() }); }
});
net.on('error', (e) => {
  const t = e && e.type;
  ui.toast(t === 'peer-unavailable' ? 'Salle introuvable' : t === 'timeout' ? 'Connexion impossible (réseau ou code incorrect)' : 'Erreur réseau : ' + (t || e));
});
net.on('closed', () => { ui.toast('Connexion à l\'hôte perdue'); setTimeout(() => location.reload(), 1800); });
net.on('leave', (id) => {
  roster = roster.filter((p) => p.id !== id);
  if (sim) sim.removePlayer(id); else broadcastLobby();
});
net.on('msg', (from, d) => {
  if (!d || typeof d !== 'object') return;
  if (net.isHost) hostMsg(from, d); else clientMsg(d);
});

// ---------- Hôte ----------
function hostMsg(from, d) {
  if (d.t === 'hello') {
    if (sim || roster.length >= CFG.maxPlayers) { net.toOne(from, { t: 'full', why: sim ? 'Partie en cours' : 'Salle pleine' }); return; }
    if (!roster.some((p) => p.id === from)) roster.push({ id: from, name: cleanName(d.name), lo: d.lo, want: !!d.want });
    broadcastLobby();
  } else if (d.t === 'lo' && !sim) {
    const p = roster.find((r) => r.id === from);
    if (p) { p.lo = d.lo; p.want = !!d.want; broadcastLobby(); }
  } else if (d.t === 'in' && sim) sim.applyInput(from, d);
}

function hostStart() {
  if (roster.length < 2) return ui.toast('Il faut au moins 2 joueurs');
  const volunteers = roster.filter((p) => p.want), pool = volunteers.length ? volunteers : roster;
  const killerId = pool[Math.random() * pool.length | 0].id;
  sim = new Sim(roster, killerId);
  const init = sim.initPayload();
  net.toAll(init); startGame(init);
  try { canvas.requestPointerLock(); } catch (e) { /* le clic sur le jeu suffira */ }
  startTicker();
}

// Worker = minuterie non ralentie quand l'onglet de l'hôte est en arrière-plan
function startTicker() {
  lastT = performance.now();
  const ms = 1000 / CFG.tickRate;
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })));
    w.onmessage = hostTick; tickStop = () => w.terminate();
  } catch (e) {
    const iv = setInterval(hostTick, ms); tickStop = () => clearInterval(iv);
  }
}

function hostTick() {
  if (!sim || sim.over) return;
  const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.25); lastT = now;
  sim.update(dt);
  const s = sim.snap();
  net.toAll(s); onSnapshot(s);
  if (sim.over) {
    const e = { t: 'end', ...sim.over };
    net.toAll(e); endGame(e);
    if (tickStop) tickStop(); tickStop = null;
  }
}
function hostBackToLobby() { cleanupGame(); phase = 'lobby'; broadcastLobby(); }

// ---------- Client ----------
function clientMsg(d) {
  switch (d.t) {
    case 'lobby':
      roster = d.players;
      if (phase !== 'lobby') { cleanupGame(); phase = 'lobby'; }
      showLobby(); break;
    case 'full': ui.toast(d.why || 'Impossible de rejoindre'); net.close(); break;
    case 'start': startGame(d); break;
    case 's': onSnapshot(d); break;
    case 'end': endGame(d); break;
  }
}

// ---------- Partie (hôte + clients) ----------
function startGame(init) {
  cleanupGame(true);
  phase = 'play';
  const killerInfo = init.players.find((p) => p.k);
  G = {
    info: new Map(), avatars: new Map(), by: new Map(), snap: null, my: { s: 'healthy', c: null, k: null, a: '', ht: 0, fr: 0, ds: 0, hs: 0, ns: 0, sl: 1, ps: 0, c1: 0, c2: 0, lg: 0, iv: 0, pi: null, dh: 0, dsu: 0 },
    killerId: init.killer, kt: killerInfo ? killerInfo.kt : 'slender', gt: init.gt, illu: [], perks: new Set(),
    reveals: new Map(), spots: new Map(), alerts: new Map(), lastMark: new Map(),
    pageList: init.pg, scT: 2, beatT: 0, dhCd: 0, dashT: 0, dashDir: null, lastEs: 0, lastFs: 0, lastAtk: 0, ghostFog: false,
  };
  controls.reset();
  let ci = 0;
  for (const p of init.players) {
    const color = p.k ? 0xb71c1c : COLORS[ci++ % COLORS.length];
    const av = new Avatar(scene, { name: p.n, killer: p.k, color, kt: p.kt });
    av.snapTo(p.x, p.z, 0);
    G.info.set(p.i, { name: p.n, killer: p.k, color, kt: p.kt });
    G.avatars.set(p.i, av);
    if (p.i === myId) { controls.setPos(p.x, p.z); G.perks = new Set(p.pk); }
  }
  const mine = G.info.get(myId);
  for (const [id, av] of G.avatars) av.setLabel(id !== myId && !(G.info.get(id).killer && !mine.killer));
  world.reset(); world.initRound(init);
  world.setFog(mine.killer ? CFG.fogKiller : CFG.fogSurvivor);
  controls.enabled = true;
  ui.screen(null); ui.hud(true); ui.crosshair(mine.killer); ui.lockHint(!controls.locked);
  const kd = KILLERS[G.kt];
  ui.msg(mine.killer ? `Tu es ${kd.name} : ${kd.ab1.key} = ${kd.ab1.name}, ${kd.ab2.key} = ${kd.ab2.name}.` : 'Tu es SURVIVANT : répare les générateurs' + (init.pg.length ? ', récolte les pages' : '') + ' puis fuis !');
}

function onSnapshot(s) {
  if (!G) return;
  G.snap = s;
  G.by = new Map(s.p.map((p) => [p.i, p]));
  const mine = G.info.get(myId), now = performance.now();

  for (const p of s.p) {
    const av = G.avatars.get(p.i);
    if (!av) continue;
    av.setState(p.s, p.c !== null);
    if (p.i !== myId) av.setTarget(p.x, p.z, p.r);
    if (!G.info.get(p.i).killer) av.setPiece(p.pi !== null);
    else av.setCloak(p.iv > 0 && p.i !== myId);
  }
  const me = G.by.get(myId);
  if (me) {
    G.my = me;
    if (me.fq > controls.fa) { controls.setPos(me.fx, me.fy); controls.fa = me.fq; }   // téléportation imposée par l'hôte
    if (me.s === 'hooked' || me.c !== null) controls.setPos(me.x, me.z);
    const ghost = me.s === 'dead' || me.s === 'escaped';
    G.avatars.get(myId).setHidden(mine.killer || ghost);
    if (ghost && !G.ghostFog) { G.ghostFog = true; world.setFog(CFG.fogKiller * 0.6); ui.crosshair(false); }
  }
  const ghost = G.my.s === 'dead' || G.my.s === 'escaped';

  s.g.forEach((v, i) => {
    world.setGen(i, v);
    const on = ghost ? v < 1 : mine.killer ? G.perks.has('surveil') && v > 0 && v < 1 : v < 1;   // lumière des générateurs
    world.setBeam(i, on);
  });
  s.h.forEach((v, i) => world.setHook(i, v !== null));
  world.setExit(s.eo);
  s.pg.forEach((got, i) => world.setPage(i, !!got));
  s.pcs.forEach(([x, z, cb, used], i) => world.setPiece(i, x, 0.4, z, !used && cb === null));
  world.setMic(s.pj);

  // Illusions du Slenderman
  while (G.illu.length < s.il.length) G.illu.push(new Avatar(scene, { name: '', killer: true, kt: 'slender', ghost: true }));
  G.illu.forEach((a, i) => {
    if (i < s.il.length) { a.setHidden(false); a.snapTo(s.il[i][0], s.il[i][1], s.il[i][2]); } else a.setHidden(true);
  });

  // Traces de pas (Pisteur)
  if (mine.killer && G.perks.has('tracker')) {
    for (const p of s.p) {
      if (p.sp !== 1 || G.info.get(p.i).killer || now - (G.lastMark.get(p.i) || 0) < 300) continue;
      scratches.add(p.x, p.z); G.lastMark.set(p.i, now);
    }
  }

  handleEvents(s, mine, now);
  ui.gens(s.g.filter((v) => v >= 1).length, s.g.length, s.eo);
  ui.survivors(s.p.filter((p) => !G.info.get(p.i).killer).map((p) => ({
    name: G.info.get(p.i).name, color: G.info.get(p.i).color, text: STATE_LABEL[p.s] || p.s,
  })));
  updateHud(s, mine);
}

function handleEvents(s, mine, now) {
  for (const e of s.ev) {
    const n = nameOf(e.i), meK = mine.killer;
    switch (e.k) {
      case 'hit': ui.msg(`${n} est blessé`); audio.hit(); break;
      case 'down': ui.msg(`${n} est à terre`); audio.hit(); break;
      case 'hook': ui.msg(`${n} a été accroché`); break;
      case 'unhook': ui.msg(`${n} a été décroché`); break;
      case 'dead': ui.msg(`${n} est mort`); break;
      case 'escaped': ui.msg(`${n} s'est échappé !`); break;
      case 'heal': if (e.i === myId) ui.msg('Tu es guéri'); break;
      case 'gen': ui.msg(`Générateur réparé (${e.n}/${s.g.length})`); audio.page(); break;
      case 'exit': ui.msg('Les portes de sortie sont ouvertes !'); break;
      case 'gensdone': ui.msg('Tous les générateurs sont réparés : il manque des pages !'); break;
      case 'page': ui.msg(`${n} a récolté une page (${e.n}/${s.pg.length})`); audio.page(); break;
      case 'adrenaline': if (e.i === myId) ui.msg('Adrénaline : soin complet et sprint infini !'); break;
      case 'decisive': ui.msg(`${n} se libère du tueur !`); audio.hit(); break;
      case 'deliver': if (e.i === myId) audio.good(); break;
      case 'swing': {
        const av = G.avatars.get(e.i), inf = G.info.get(e.i);
        if (av && inf) av.swing(KILLERS[inf.kt].range);
        audio.whoosh(); break;
      }
      case 'alert': if (meK) { ui.msg('Un survivant a raté un test : générateur localisé !'); G.alerts.set(e.n, 4); audio.warn(); } break;
      case 'stalk': if (meK) ui.msg(`Traque : niveau ${e.n} !` + (e.n === 2 ? ' Tu peux attaquer.' : e.n === 3 ? ' Tu repères ceux qui courent.' : e.n === 4 ? ' Recharges −20 %.' : e.n === 5 ? ' Vitesse très augmentée !' : '')); break;
      case 'spot': if (meK) G.spots.set(e.i, now + 500); break;
      case 'reveal': if (meK) G.reveals.set(e.i, now + 4000); break;
      case 'laugh': ui.msg(`${nameOf(G.killerId)} rit !`); audio.laugh(); break;
      case 'illu': if (meK) ui.msg('Illusion créée'); break;
      case 'tp0': audio.tp(); break;
      case 'invis': if (meK) ui.msg('Invisible pendant 5 s'); break;
      case 'micHit': audio.hit(); break;
    }
  }
}

function updateHud(s, mine) {
  const my = G.my, kd = KILLERS[G.kt];
  const px = controls.x, pz = controls.z, R = CFG.interactRange;
  let text = '', state = '';
  if (my.s === 'dead') state = 'Tu es mort — tu observes en spectateur';
  else if (my.s === 'escaped') state = 'Tu t\'es échappé !';
  else if (my.s === 'hooked') state = `Accroché — mort dans ${Math.ceil(my.ht)} s`;
  else if (my.s === 'downed') state = my.c !== null ? 'Le tueur te porte…' : 'À terre — rampe !';
  else if (mine.killer && my.fr > 0) state = G.kt === 'slender' ? 'Téléportation…' : 'Étourdi !';

  if (mine.killer) {
    if (my.k !== null) {
      const near = MAP.hooks.some(([x, z], i) => s.h[i] === null && dist(px, pz, x, z) <= R);
      text = near ? 'E : accrocher le survivant' : 'Porte le survivant jusqu\'à un crochet';
    } else if (s.p.some((p) => p.s === 'downed' && p.c === null && dist(px, pz, p.x, p.z) <= R)) text = 'E : ramasser le survivant';
  } else if (ACTIVE.has(my.s)) {
    const h = s.p.find((p) => p.s === 'hooked' && p.i !== myId && dist(px, pz, p.x, p.z) <= R);
    const pgi = s.pg.findIndex((got, i) => !got && pageNear(i, px, pz));
    const gi = MAP.gens.findIndex(([x, z], i) => s.g[i] < 1 && dist(px, pz, x, z) <= R);
    const giPiece = MAP.gens.findIndex(([x, z], i) => s.g[i] < 1 && G.gt[i] === 1 && dist(px, pz, x, z) <= CFG.deliverRange);
    if (h) text = `Maintiens E : décrocher ${nameOf(h.i)}` + (my.a === 'unhook' ? ` (${Math.round(h.u * 100)} %)` : '');
    else if (pgi >= 0) text = 'E : prendre la page';
    else if (my.pi !== null) text = giPiece >= 0 ? 'E : poser la pièce dans le générateur' : 'Apporte la pièce à un générateur à pièces';
    else if (s.pcs.some(([x, z, cb, used]) => !used && cb === null && dist(px, pz, x, z) <= CFG.pieceRange)) text = 'E : ramasser la pièce';
    else if (gi >= 0) {
      const pct = Math.round(s.g[gi] * 100);
      text = G.gt[gi] === 0 ? `Maintiens E : réparer (${pct} %) — ESPACE sur les skill checks`
        : G.gt[gi] === 1 ? `Pièces : ${Math.round(s.g[gi] * 5)}/5 — trouve les pièces autour et apporte-les`
          : osu.active ? `Clique les cercles ! (${pct} %) — E : arrêter` : `E : mini-jeu de précision (${pct} %)`;
    }
  }
  ui.prompt(text);
  ui.state(state, my.s === 'injured' || my.s === 'downed' || my.s === 'hooked');

  // Compétences / infos
  const items = [];
  const pagesTxt = s.pg.length ? `Pages : ${s.pg.filter(Boolean).length}/${s.pg.length}` : '';
  let extra = pagesTxt;
  if (mine.killer) {
    items.push({ ready: my.c1 <= 0, text: `${kd.ab1.key} · ${kd.ab1.name} — ${my.c1 <= 0 ? 'prêt' : Math.ceil(my.c1) + ' s'}` });
    items.push({ ready: my.c2 <= 0, text: `${kd.ab2.key} · ${kd.ab2.name} — ${my.c2 <= 0 ? 'prêt' : Math.ceil(my.c2) + ' s'}` });
    for (const id of G.perks) { const p = KILLER_PERKS.find((k) => k.id === id); if (p) items.push({ ready: false, text: p.name }); }
    if (G.kt === 'slender') extra += ` · recharges −${Math.round((1 - Math.max(0.4, 1 - 0.15 * s.pg.filter(Boolean).length)) * 100)} %`;
    if (G.kt === 'herobrine') extra = `Traque : niveau ${my.sl}/5 (${my.sk} pts)` + (my.sl < 2 ? ' — attaque normale au niv. 2 (la ruée marche déjà)' : '');
    if (G.kt === 'freddy') extra = my.ps ? 'Personne ne te regarde : plus rapide' : 'Un survivant te voit';
  } else {
    for (const id of G.perks) {
      const m = SURV_MAIN.find((k) => k.id === id), sub = SURV_SUB.find((k) => k.id === id);
      if (m && id === 'deadhard') items.push({ ready: G.dhCd <= 0, text: `F · ${m.name} — ${G.dhCd <= 0 ? 'prêt' : Math.ceil(G.dhCd) + ' s'}` });
      else if (m && id === 'decisive') items.push({ ready: !my.dsu, text: `F · ${m.name} — ${my.dsu ? 'utilisée' : 'prête'}` });
      else if (m) items.push({ ready: false, text: m.name });
      else if (sub) items.push({ ready: false, text: sub.name });
    }
  }
  ui.abil(items);
  ui.extra(extra);
}

function pageNear(i, px, pz) {
  const pg = G.pageList[i];
  return pg ? dist(px, pz, pg[0], pg[1]) <= CFG.pageRange : false;
}

function endGame(e) {
  phase = 'end'; controls.enabled = false;
  sc.cancel(); osu.stop();
  if (document.exitPointerLock) document.exitPointerLock();
  const killer = G && G.info.get(myId).killer;
  const survWin = !!e.reason || e.esc * 2 >= e.total;
  const win = killer ? !survWin : survWin;
  ui.hud(false);
  ui.end(win ? 'Victoire !' : 'Défaite…',
    (e.reason ? e.reason + '. ' : '') + `${e.esc} survivant(s) échappé(s) · ${e.dead} mort(s)`, net.isHost);
}

function cleanupGame(keepSim) {
  if (!keepSim) { if (tickStop) { tickStop(); tickStop = null; } sim = null; }
  if (G) { for (const a of G.avatars.values()) a.dispose(); for (const a of G.illu) a.dispose(); G = null; }
  sc.cancel(); osu.stop(); controls.capture = null;
  markers.begin(); markers.end(); scratches.clear();
  world.reset(); world.setFog(0.012);
  controls.enabled = false;
  if (document.exitPointerLock) document.exitPointerLock();
  ui.hud(false);
}

// ---------- Boucle principale ----------
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (phase === 'play' && G) playFrame(dt);
  else if (phase !== 'end') { orbitT += dt * 0.12; camera.position.set(Math.cos(orbitT) * 42, 18, Math.sin(orbitT) * 42); camera.lookAt(0, 0, 0); }
  renderer.render(scene, camera);
}

function playFrame(dt) {
  const s = G.snap;
  if (!s) return;
  const my = G.my, mine = G.info.get(myId), killer = mine.killer;
  const ghost = my.s === 'dead' || my.s === 'escaped';
  const fixed = my.s === 'hooked' || my.c !== null;
  const frozen = killer && my.fr > 0;

  // --- Mini-jeux de générateur (survivants) ---
  let gi = -1;
  if (!killer && !ghost && !fixed && ACTIVE.has(my.s)) gi = MAP.gens.findIndex(([x, z], i) => s.g[i] < 1 && dist(controls.x, controls.z, x, z) <= CFG.interactRange);
  const gt = gi >= 0 ? G.gt[gi] : -1;
  if (gt === 0 && my.a === 'repair') {
    G.scT -= dt;
    if (!sc.active && G.scT <= 0) { sc.start(G.perks.has('lucky')); audio.warn(); }
  } else { if (sc.active) sc.cancel(); G.scT = 1.5 + Math.random() * 3; }
  if (controls.es !== G.lastEs) { G.lastEs = controls.es; if (osu.active) osu.stop(); else if (gt === 2) osu.start(); }
  if (osu.active && gt !== 2) osu.stop();
  controls.m = osu.active; controls.capture = osu.active ? osuCapture : null;
  sc.update(dt); osu.update(dt);

  // --- Touche F : compétence principale du survivant (Dur à cuire) ---
  if (G.dhCd > 0) G.dhCd -= dt;
  if (controls.fs !== G.lastFs) {
    G.lastFs = controls.fs;
    if (!killer && G.perks.has('deadhard') && ACTIVE.has(my.s) && !fixed && G.dhCd <= 0) {
      G.dhCd = 45; G.dashT = 0.22;
      G.dashDir = { dx: -Math.sin(controls.bodyR), dz: -Math.cos(controls.bodyR) };
      audio.whoosh();
    }
  }
  if (controls.atk !== G.lastAtk) {
    G.lastAtk = controls.atk;
    if (killer && G.kt === 'herobrine' && my.sl < 2) ui.msg('Niveau de traque 2 requis pour attaquer (utilise la ruée : R).');
  }

  // --- Déplacement ---
  const busy = my.a === 'repair' || my.a === 'unhook' || osu.active;
  let speed, mult = 1, forced = null;
  if (killer) {
    const kd = KILLERS[G.kt];
    speed = kd.speed;
    if (G.kt === 'herobrine' && my.sl >= 5) speed *= 1.28;
    if (G.kt === 'freddy' && my.ps) speed *= 1.22;
    if (my.hs > 0) speed *= 1.12;
    if (G.perks.has('endgame') && s.eo) speed *= 1.06;
    if (my.ds > 0 && !frozen) forced = { dx: -Math.sin(controls.yaw), dz: -Math.cos(controls.yaw), speed: CFG.dashSpeed };
  } else {
    speed = my.s === 'downed' ? CFG.crawlSpeed : CFG.walkSpeed;
    if (my.hs > 0) mult = 1.4;
    if (G.dashT > 0 && !fixed) { G.dashT -= dt; forced = { ...G.dashDir, speed: 4 / 0.22 }; }
  }
  controls.update(dt, {
    speed, sprintSpeed: CFG.sprintSpeed, mult, forced, ghost, faceMove: !killer,
    canMove: !fixed && !busy && !frozen,
    canSprint: !killer && ACTIVE.has(my.s) && !fixed && !busy,
    noDrain: my.ns > 0, fleet: G.perks.has('fleet'),
  });
  ui.stamina(controls.stam / CFG.stamMax * 100, controls.exh, !killer && !ghost);

  if (net.isHost) { if (sim) sim.applyInput('host', controls.input()); }
  else if ((sendT += dt) >= 1 / CFG.tickRate) { sendT = 0; net.toHost({ t: 'in', ...controls.input() }); }

  // --- Rayon de terreur (battements de cœur) ---
  if (!killer && !ghost) {
    const kp = G.by.get(G.killerId);
    const d = kp ? dist(controls.x, controls.z, kp.x, kp.z) : 99;
    if (d < CFG.terrorRadius) {
      const k = 1 - d / CFG.terrorRadius;
      G.beatT -= dt;
      if (G.beatT <= 0) { audio.beat(k); ui.fearBeat(k); G.beatT = 1.0 - 0.5 * k; }
    } else G.beatT = 0;
  }

  // --- Aura / marqueurs à travers les murs ---
  updateMarkers(mine, ghost);
  scratches.update(dt, killer && G.perks.has('tracker'));
  for (const [i, t] of [...G.alerts]) {
    const left = t - dt;
    if (left > 0) { G.alerts.set(i, left); world.setAlert(i, true); } else { G.alerts.delete(i); world.setAlert(i, false); }
  }

  // --- Avatars + caméra ---
  const self = G.avatars.get(myId);
  if (self) self.snapTo(controls.x, controls.z, controls.bodyR);
  for (const a of G.avatars.values()) a.update(dt);
  for (const a of G.illu) a.update(dt);
  controls.placeCamera(camera, { first: killer && !ghost, ghost });
}

function updateMarkers(mine, ghost) {
  markers.begin();
  const s = G.snap, my = G.my, kp = G.by.get(G.killerId), now = performance.now();
  if (kp && !ghost) {
    if (!mine.killer) {
      const d = dist(controls.x, controls.z, kp.x, kp.z);
      if ((G.perks.has('observer') && d < 20) || kp.lg > 0) markers.add(kp.x, kp.z, 0xff3333);
      if (G.perks.has('bond')) {
        for (const p of s.p) {
          if (p.i === myId || G.info.get(p.i).killer || !(ACTIVE.has(p.s) || p.s === 'downed' || p.s === 'hooked')) continue;
          if (dist(controls.x, controls.z, p.x, p.z) < 30) markers.add(p.x, p.z, G.info.get(p.i).color);
        }
      }
    } else {
      for (const p of s.p) {
        if (p.i === myId || G.info.get(p.i).killer || p.s === 'dead' || p.s === 'escaped') continue;
        const laugh = my.lg > 0 && dist(controls.x, controls.z, p.x, p.z) < CFG.laughRange;
        if (laugh || (G.reveals.get(p.i) || 0) > now || (G.spots.get(p.i) || 0) > now) markers.add(p.x, p.z, G.info.get(p.i).color);
      }
    }
  }
  markers.end();
}

resize();
frame();
