import * as THREE from 'three';
import { CFG, MAP } from './config.js';
import { Net } from './net.js';
import { Sim } from './sim.js';
import { buildWorld } from './world.js';
import { Avatar, COLORS } from './avatars.js';
import { Controls } from './controls.js';
import { UI, STATE_LABEL } from './ui.js';
import { dist } from './util.js';

const $ = (id) => document.getElementById(id);
const ui = new UI(), net = new Net();

// ---------- Rendu ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 80);
const world = buildWorld(scene);
const controls = new Controls(canvas);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
controls.onLock = (locked) => ui.lockHint(phase === 'play' && !locked);

// ---------- État ----------
let phase = 'menu';           // menu | lobby | play | end
let myId = null, myName = '', roomCode = '';
let roster = [];              // [{id, name}] (hôte = id 'host')
let sim = null, tickStop = null, lastT = 0;   // hôte uniquement
let G = null;                 // état de la partie côté client
let sendT = 0, orbitT = 0;

const cleanName = (n) => String(n || '').replace(/[<>]/g, '').trim().slice(0, 14) || 'Joueur' + (Math.random() * 90 + 10 | 0);
const nameOf = (id) => (G && G.info.get(id) ? G.info.get(id).name : '?');

// ---------- Menu / salle ----------
$('btn-create').onclick = () => {
  myName = cleanName($('name').value); myId = 'host';
  ui.toast('Création de la salle…'); net.host();
};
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
  net.toAll({ t: 'lobby', players: roster });
  if (phase === 'lobby') showLobby();
}

net.on('ready', (arg) => {
  if (net.isHost) { roomCode = arg; roster = [{ id: 'host', name: myName }]; phase = 'lobby'; showLobby(); }
  else { myId = net.myId; net.toHost({ t: 'hello', name: myName }); }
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
    if (!roster.some((p) => p.id === from)) roster.push({ id: from, name: cleanName(d.name) });
    broadcastLobby();
  } else if (d.t === 'in' && sim) sim.applyInput(from, d);
}

function hostStart() {
  if (roster.length < 2) return ui.toast('Il faut au moins 2 joueurs');
  const killerId = $('killer-pick').value === 'host' ? 'host' : roster[Math.random() * roster.length | 0].id;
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
  G = { info: new Map(), avatars: new Map(), by: new Map(), snap: null, my: { s: 'healthy', c: null, k: null, a: '', ht: 0 } };
  controls.reset();
  let ci = 0;
  for (const p of init.players) {
    const color = p.k ? 0xb71c1c : COLORS[ci++ % COLORS.length];
    const av = new Avatar(scene, { name: p.n, killer: p.k, color });
    av.snapTo(p.x, p.z, 0);
    G.info.set(p.i, { name: p.n, killer: p.k, color });
    G.avatars.set(p.i, av);
    if (p.i === myId) controls.setPos(p.x, p.z);
  }
  const mine = G.info.get(myId);
  for (const [id, av] of G.avatars) av.setLabel(id !== myId && !(G.info.get(id).killer && !mine.killer));
  controls.enabled = true;
  ui.screen(null); ui.hud(true); ui.crosshair(mine.killer); ui.lockHint(!controls.locked);
  ui.msg(mine.killer ? 'Tu es le TUEUR : trouve les survivants, frappe-les et accroche-les.' : 'Tu es SURVIVANT : répare tous les générateurs puis fuis par les portes !');
}

function onSnapshot(s) {
  if (!G) return;
  G.snap = s;
  G.by = new Map(s.p.map((p) => [p.i, p]));
  const mine = G.info.get(myId);

  for (const p of s.p) {
    const av = G.avatars.get(p.i);
    if (!av) continue;
    av.setState(p.s, p.c !== null);
    if (p.i !== myId) av.setTarget(p.x, p.z, p.r);
  }
  const me = G.by.get(myId);
  if (me) {
    G.my = me;
    if (me.s === 'hooked' || me.c !== null) controls.setPos(me.x, me.z);   // position imposée par l'hôte
    const ghost = me.s === 'dead' || me.s === 'escaped';
    G.avatars.get(myId).setHidden(mine.killer || ghost);
  }

  s.g.forEach((v, i) => world.setGen(i, v));
  s.h.forEach((v, i) => world.setHook(i, v !== null));
  world.setExit(s.eo);

  for (const e of s.ev) {
    const n = nameOf(e.i);
    if (e.k === 'hit') ui.msg(`${n} est blessé`);
    else if (e.k === 'down') ui.msg(`${n} est à terre`);
    else if (e.k === 'hook') ui.msg(`${n} a été accroché`);
    else if (e.k === 'unhook') ui.msg(`${n} a été décroché`);
    else if (e.k === 'dead') ui.msg(`${n} est mort`);
    else if (e.k === 'escaped') ui.msg(`${n} s'est échappé !`);
    else if (e.k === 'gen') ui.msg(`Générateur réparé (${e.n}/${s.g.length})`);
    else if (e.k === 'exit') ui.msg('Les portes de sortie sont ouvertes !');
  }

  ui.gens(s.g.filter((v) => v >= 1).length, s.g.length, s.eo);
  ui.survivors(s.p.filter((p) => !G.info.get(p.i).killer).map((p) => ({
    name: G.info.get(p.i).name, color: G.info.get(p.i).color, text: STATE_LABEL[p.s] || p.s,
  })));
  updatePrompt();
}

function updatePrompt() {
  const s = G.snap, my = G.my, mine = G.info.get(myId);
  const px = controls.x, pz = controls.z, R = CFG.interactRange;
  let text = '', state = '';
  if (my.s === 'dead') state = 'Tu es mort — tu observes en spectateur';
  else if (my.s === 'escaped') state = 'Tu t\'es échappé !';
  else if (my.s === 'hooked') state = `Accroché — mort dans ${Math.ceil(my.ht)} s`;
  else if (my.s === 'downed') state = my.c !== null ? 'Le tueur te porte…' : 'À terre — rampe !';

  if (mine.killer) {
    if (my.k !== null) {
      const near = MAP.hooks.some(([x, z], i) => s.h[i] === null && dist(px, pz, x, z) <= R);
      text = near ? 'E : accrocher le survivant' : 'Porte le survivant jusqu\'à un crochet';
    } else if (s.p.some((p) => p.s === 'downed' && p.c === null && dist(px, pz, p.x, p.z) <= R)) text = 'E : ramasser le survivant';
  } else if (my.s === 'healthy' || my.s === 'injured') {
    const h = s.p.find((p) => p.s === 'hooked' && p.i !== myId && dist(px, pz, p.x, p.z) <= R);
    if (h) text = `Maintiens E : décrocher ${nameOf(h.i)}` + (my.a === 'unhook' ? ` (${Math.round(h.u * 100)} %)` : '');
    else {
      const gi = MAP.gens.findIndex(([x, z], i) => s.g[i] < 1 && dist(px, pz, x, z) <= R);
      if (gi >= 0) text = `Maintiens E : réparer (${Math.round(s.g[gi] * 100)} %)`;
    }
  }
  ui.prompt(text);
  ui.state(state, my.s === 'injured' || my.s === 'downed' || my.s === 'hooked');
}

function endGame(e) {
  phase = 'end'; controls.enabled = false;
  if (document.exitPointerLock) document.exitPointerLock();
  const killer = G && G.info.get(myId).killer;
  const survWin = !!e.reason || e.esc * 2 >= e.total;
  const win = killer ? !survWin : survWin;
  ui.hud(false);
  ui.end(win ? 'Victoire !' : 'Défaite…',
    (e.reason ? e.reason + '. ' : '') + `${e.esc} survivant(s) échappé(s) · ${e.dead} mort(s)`, net.isHost);
}

function cleanupGame(keepPhase) {
  if (tickStop && !keepPhase) { tickStop(); tickStop = null; }
  if (!keepPhase) sim = null;
  if (G) { for (const a of G.avatars.values()) a.dispose(); G = null; }
  world.reset(); controls.enabled = false;
  if (document.exitPointerLock) document.exitPointerLock();
  ui.hud(false);
}

// ---------- Boucle principale ----------
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (phase === 'play' || (phase === 'end' && G)) { if (phase === 'play') playFrame(dt); }
  else { orbitT += dt * 0.12; camera.position.set(Math.cos(orbitT) * 38, 16, Math.sin(orbitT) * 38); camera.lookAt(0, 0, 0); }
  renderer.render(scene, camera);
}

function playFrame(dt) {
  const my = G.my, mine = G.info.get(myId), killer = mine.killer;
  const ghost = my.s === 'dead' || my.s === 'escaped';
  const fixed = my.s === 'hooked' || my.c !== null;
  const busy = my.a === 'repair' || my.a === 'unhook';
  const speed = killer ? CFG.killerSpeed : my.s === 'downed' ? CFG.crawlSpeed : CFG.survivorSpeed;
  controls.update(dt, { speed, canMove: !fixed && !busy, ghost, faceMove: !killer });

  if (net.isHost) { if (sim) sim.applyInput('host', controls.input()); }
  else if ((sendT += dt) >= 1 / CFG.tickRate) { sendT = 0; net.toHost({ t: 'in', ...controls.input() }); }

  const self = G.avatars.get(myId);
  if (self) self.snapTo(controls.x, controls.z, controls.bodyR);
  for (const a of G.avatars.values()) a.update(dt);
  controls.placeCamera(camera, { first: killer && !ghost, ghost });
}

resize();
frame();
