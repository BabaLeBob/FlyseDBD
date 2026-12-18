import * as THREE from 'three';
import { CFG, MAP, MOLD } from './config.js';
import { KILLERS } from './killers.js';
import { SURV_MAIN, SURV_SUB, KILLER_PERKS, findPerk } from './perks.js';
import { SURVIVORS } from './characters.js';
import * as progress from './progress.js';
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
const ACTIVE_SUBS = new Set(['firework', 'tnt', 'milk', 'decoy', 'torch']);   // sous-compétences à touche (1-3)
const MARK_COLORS = [0x4fc3f7, 0x81c784, 0xffd54f, 0xba68c8, 0xff8a65];   // marqueurs d'aura : vifs, contrairement aux avatars
const NOISE = { groan: 16, clang: 10, beep: 12, jingle: 14, rings: 18 };       // portée (m) à laquelle le tueur entend chaque bruit
const ui = new UI(), net = new Net();

// ---------- Rendu ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200);
const world = buildWorld(scene);
const monCam = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 140);
const MON = { x: 20, y: 90, w: 480, h: 270 };   // rectangle du moniteur (px CSS), le même que l'encadré HTML
const torch = new THREE.SpotLight(0xfff0d0, 0, 30, 0.55, 0.5, 2), torchTarget = new THREE.Object3D();
scene.add(torch, torchTarget); torch.target = torchTarget;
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
    killerId: init.killer, kt: killerInfo ? killerInfo.kt : 'slender', gt: init.gt, need: init.need || CFG.gensNeeded, illu: [], perks: new Set(),
    reveals: new Map(), spots: new Map(), alerts: new Map(), lastMark: new Map(),
    pageList: init.pg, cams: init.cams || [], cam: 0, scT: 2, beatT: 0, dhCd: 0, dashT: 0, dashDir: null, lastEs: 0, lastFs: 0, lastAtk: 0, ghostFog: false,
    ch: 'human', subs: [], noise: new Map(), mom: 0, age: 0, calm: 0, shoes: false, wasRep: false, scanT: 0, scanGen: -1, beepT: 0, tickT: 0, torchOn: false, fogBase: 0, monitorOn: false,
  };
  controls.reset();
  let ci = 0;
  for (const p of init.players) {
    const generic = COLORS[ci++ % COLORS.length];
    const color = p.k ? 0xb71c1c : (SURVIVORS[p.ch] && p.ch !== 'human' ? SURVIVORS[p.ch].color : generic);
    const av = new Avatar(scene, { name: p.n, killer: p.k, color, kt: p.kt, ch: p.ch });
    av.snapTo(p.x, p.z, 0);
    G.info.set(p.i, { name: p.n, killer: p.k, color, kt: p.kt, ch: p.ch, perks: new Set(p.pk), mark: MARK_COLORS[(ci - 1) % MARK_COLORS.length] });
    G.avatars.set(p.i, av);
    if (p.i === myId) { controls.setPos(p.x, p.z); G.perks = new Set(p.pk); G.ch = p.ch || 'human'; G.subs = p.sb || []; }
  }
  const mine = G.info.get(myId);
  for (const [id, av] of G.avatars) av.setLabel(id !== myId && !(G.info.get(id).killer && !mine.killer));
  world.reset(); world.initRound(init);
  controls.stamMax = CFG.stamMax * (G.perks.has('endurant') ? 1.4 : 1); controls.stam = controls.stamMax;   // Endurant
  G.fogBase = mine.killer ? CFG.fogKiller : CFG.fogSurvivor;
  world.setFog(G.fogBase);
  controls.enabled = true;
  ui.screen(null); ui.hud(true); ui.crosshair(mine.killer); ui.lockHint(!controls.locked);
  const kd = KILLERS[G.kt];
  ui.msg(mine.killer ? `Tu es ${kd.name} : ${kd.ab1.key} = ${kd.ab1.name}, ${kd.ab2.key} = ${kd.ab2.name}.` : `Tu es SURVIVANT : ${G.need} générateurs sur ${init.gt.length} à réparer (ils ne brillent pas, cherche-les !)` + (init.pg.length ? ', récolte les pages' : '') + ' puis fuis !');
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
    if (p.i !== myId) {
      av.setTarget(p.x, p.z, p.r);
      // Masque d'animatronique : le tueur ne voit plus le survivant masqué à plus de 7 m
      av.setHidden(!!(mine.killer && ((p.mk > 0 && dist(controls.x, controls.z, p.x, p.z) > 7) || s.sm.some(([sx, sz, sr]) => dist(p.x, p.z, sx, sz) < sr))));   // masque ou fumée : le tueur ne voit plus le survivant
    }
    if (!G.info.get(p.i).killer) av.setPiece(p.pi !== null);
    else { if (p.fm) av.setForm(p.fm); av.setCloak(p.iv > 0 && p.i !== myId); av.setSpin(p.sd > 0 || (p.ds > 0 && G.info.get(p.i).kt === 'sonic')); }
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

  s.g.forEach((v, i) => world.setGen(i, v));
  s.g.forEach((_, i) => world.setGenDisabled(i, s.gd.includes(i)));
  world.setCats(s.ct); world.setSmokes(s.sm); world.setCursed(s.cu);
  world.setPatches(s.pa); world.setEntities(s.en); world.setCorpses(s.co); world.setCorruption(s.mo ? s.mo.c / 100 : 0);
  const decor = [];
  for (const [x, z] of s.gad) decor.push({ x, z, c: 0x4dd0e1, y: 0.35 });
  if (!mine.killer) {   // pièges invisibles pour le tueur
    for (const gi of s.fw) decor.push({ x: MAP.gens[gi][0] + 0.9, z: MAP.gens[gi][1] + 0.9, c: 0xff8a3d, y: 0.25, s: 0.8 });
    for (const gi of s.tn) decor.push({ x: MAP.gens[gi][0] - 0.9, z: MAP.gens[gi][1] + 0.9, c: 0xd32f2f, y: 0.25, s: 0.9 });
  }
  world.setDecor(decor);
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

  ui.mask(!!G.my.mk);
  handleEvents(s, mine, now);
  ui.gens(s.g.filter((v) => v >= 1).length, G.need, s.g.length, s.eo);
  ui.corruption(s.mo, (G.by.get(G.killerId) || {}).mt);
  ui.survivors(s.p.filter((p) => !G.info.get(p.i).killer).map((p) => ({
    name: G.info.get(p.i).name, color: G.info.get(p.i).color, text: STATE_LABEL[p.s] || p.s,
  })));
  updateHud(s, mine);
}

function handleEvents(s, mine, now) {
  for (const e of s.ev) {
    const n = nameOf(e.i), meK = mine.killer;
    switch (e.k) {
      case 'hit': ui.msg(`${n} est blessé`); audio.hit(); if (e.i === myId) { G.calm = 0; G.shoes = false; if (G.perks.has('shoes')) audio.clang(); } break;
      case 'down': ui.msg(`${n} est à terre`); audio.hit(); break;
      case 'hook': ui.msg(`${n} a été accroché`); break;
      case 'unhook': ui.msg(`${n} a été décroché`); break;
      case 'dead': ui.msg(`${n} est mort`); break;
      case 'escaped': ui.msg(`${n} s'est échappé !`); break;
      case 'heal': if (e.i === myId) ui.msg('Tu es guéri'); break;
      case 'gen': ui.msg(`Générateur réparé (${Math.min(e.n, G.need)}/${G.need})`); audio.page(); break;
      case 'exit': ui.msg('Les portes de sortie sont ouvertes !'); break;
      case 'gensdone': ui.msg('Assez de générateurs réparés : il manque des pages !'); break;
      case 'page': ui.msg(`${n} a récolté une page (${e.n}/${s.pg.length})`); audio.page(); break;
      case 'adrenaline': if (e.i === myId) ui.msg('Adrénaline : soin complet et sprint infini !'); break;
      case 'decisive': ui.msg(`${n} se libère du tueur !`); audio.hit(); break;
      case 'deliver': if (e.i === myId) audio.good(); break;
      case 'swing': {
        const av = G.avatars.get(e.i), inf = G.info.get(e.i);
        if (av && inf) { const kdd = KILLERS[inf.kt], fm = (G.by.get(e.i) || {}).fm; av.swing(kdd.forms && kdd.forms[fm] ? kdd.forms[fm].range : kdd.range); }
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
      case 'noise': {   // bruits émis par les survivants, entendus par le tueur à portée
        const p = G.by.get(e.i), range = NOISE[e.n] || 12;
        if (!p || e.i === myId) break;
        const near = dist(controls.x, controls.z, p.x, p.z) <= range;
        if (meK && near) { G.noise.set(e.i, now + 700); (e.n === 'groan' ? audio.groan : e.n === 'beep' ? audio.warn : audio.clang)(); }
        else if (!meK && e.n === 'beep' && near) audio.warn();
        break;
      }
      case 'meow': {
        const c = s.ct.find((x) => x[0] === e.n);
        if (c && dist(controls.x, controls.z, c[1], c[2]) < 35) { audio.meow(); if (!meK) ui.msg('Un chat a repéré le tueur !'); }
        break;
      }
      case 'catdead': ui.msg(`Le chat de ${n} a été tué`); audio.hit(); break;
      case 'totem': ui.msg(`${n} se libère du crochet (Totem d'Immortalité) !`); audio.boom(); break;
      case 'build': ui.msg(`${n} a reconstruit un générateur (un autre est tombé en panne)`); break;
      case 'gadget': if (!meK) ui.msg(`${n} a posé un gadget de soutien`); break;
      case 'gadgetdead': ui.msg('Un gadget a été détruit'); audio.hit(); break;
      case 'alarm': if (meK) ui.msg('Un réveil sonne : un survivant est localisé !'); break;
      case 'firework': audio.boom(); ui.msg(meK ? 'Un feu d\'artifice t\'a repéré !' : 'Un feu d\'artifice explose : le tueur est repéré !'); break;
      case 'boom': audio.boom(); ui.msg(meK ? 'Un piège TNT t\'étourdit !' : `Le TNT de ${n} explose !`); break;
      case 'milk': if (e.i === myId) ui.msg('Lait de vache : effets négatifs effacés, skill checks facilités'); break;
      case 'fwset': case 'tntset': if (e.i === myId) ui.msg(e.k === 'fwset' ? 'Feu d\'artifice posé' : 'Générateur piégé au TNT'); break;
      case 'decoy': if (meK) audio.laugh(); break;
      case 'clevel': ui.msg(`La corruption atteint le niveau ${e.n} !`); audio.boom(); break;
      case 'patch': if (meK) ui.msg('Tache de moisissure posée'); break;
      case 'summon': if (meK) ui.msg('Entité invoquée'); break;
      case 'nobody': if (meK) ui.msg('Tu n\'as pas de corps : possède une entité ou un cadavre proche avec E.'); break;
      case 'infect': ui.msg(`${n} est infecté par une entité (ralenti, révélé)`); audio.hit(); break;
      case 'cleanse': ui.msg(`${n} a purgé une tache de moisissure`); audio.page(); break;
      case 'possess': ui.msg(e.n === 'corpse' ? 'La Moisissure possède un cadavre !' : 'La Moisissure possède une entité !'); audio.boom(); break;
      case 'unpossess': if (meK) ui.msg('Le corps pourrit : tu redeviens moisissure.'); break;
      case 'monster': ui.msg('⚠ LA MOISISSURE PREND SA VRAIE FORME !'); audio.boom(); audio.laugh(); break;
      case 'monsterend': ui.msg('Le monstre s\'effondre : la corruption recule.'); break;
      case 'roar': audio.boom(); break;
      case 'shriek': audio.laugh(); if (!meK) ui.msg('Un cri te révèle au monstre !'); break;
      case 'spin': audio.tp(); if (meK) ui.msg('Boule Tournoyante : oriente ta visée !'); break;
      case 'spinrelease': audio.whoosh(); break;
      case 'ringset': if (meK) ui.msg('Anneau maudit posé'); break;
      case 'ringtrap': audio.clang(); ui.msg(meK ? `${n} a touché un anneau maudit : il est révélé !` : `${n} a touché un anneau maudit !`); break;
      case 'smoke': audio.whoosh(); if (e.i === myId) ui.msg('Fumigène !'); break;
      case 'mask': if (e.i === myId) ui.msg('Masque d\'animatronique : 5 s'); break;
      case 'miles': if (e.i === myId) ui.msg('Miles Electric : scan en cours…'); break;
      case 'dash2': case 'dh': if (e.i === myId) audio.whoosh(); break;
      case 'rings': audio.clang(); if (e.i === myId) ui.msg('Les anneaux ont sauté : tu as évité la chute !'); break;
      case 'endservice': if (e.i === myId) ui.msg('Fin de service : cours vers la sortie !'); break;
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
  else if (mine.killer && my.fr > 0) state = G.kt === 'slender' ? 'Téléportation…' : G.kt === 'mold' ? 'Transformation…' : 'Étourdi !';
  else if (my.ip) state = 'Tu es dans la moisissure : ralenti';

  if (mine.killer && G.kt === 'mold' && (my.fm || 'blob') === 'blob') {
    const lv = s.mo ? s.mo.l : 1;
    if (s.en.some(([, x, z]) => dist(px, pz, x, z) <= 3.5)) text = 'E : posséder l\'entité';
    else if (lv >= 2 && s.co.some(([, x, z]) => dist(px, pz, x, z) <= 3.5)) text = 'E : posséder le cadavre';
    else if (my.fr > 0) text = '';
  } else if (mine.killer) {
    if (my.k !== null) {
      const near = MAP.hooks.some(([x, z], i) => s.h[i] === null && dist(px, pz, x, z) <= R);
      text = near ? 'E : accrocher le survivant' : 'Porte le survivant jusqu\'à un crochet';
    } else if (s.p.some((p) => p.s === 'downed' && p.c === null && dist(px, pz, p.x, p.z) <= R)) text = 'E : ramasser le survivant';
  } else if (ACTIVE.has(my.s)) {
    const h = s.p.find((p) => p.s === 'hooked' && p.i !== myId && dist(px, pz, p.x, p.z) <= R);
    const pgi = s.pg.findIndex((got, i) => !got && pageNear(i, px, pz));
    const gi = MAP.gens.findIndex(([x, z], i) => s.g[i] < 1 && !s.gd.includes(i) && dist(px, pz, x, z) <= R);
    const giPiece = MAP.gens.findIndex(([x, z], i) => s.g[i] < 1 && !s.gd.includes(i) && G.gt[i] === 1 && dist(px, pz, x, z) <= CFG.deliverRange);
    const di = MAP.gens.findIndex(([x, z], i) => s.gd.includes(i) && s.g[i] < 1 && dist(px, pz, x, z) <= R + 1);
    const pi = (s.pa || []).findIndex(([x, z, r]) => dist(px, pz, x, z) < Math.max(2.5, r * 0.55));
    if (my.mk > 0) text = 'Masque : tu ne peux ni sprinter ni réparer';
    else if (my.fz > 0) text = 'Scan en cours : reste immobile…';
    else if (controls.mn) text = `Moniteur : caméra ${G.cam + 1}/${G.cams.length} (touches 1-3) — F : fermer`;
    else if (h) text = `Maintiens E : décrocher ${nameOf(h.i)}` + (my.a === 'unhook' ? ` (${Math.round(h.u * 100)} %)` : '');
    else if (pgi >= 0) text = 'E : prendre la page';
    else if (my.pi !== null) text = giPiece >= 0 ? 'E : poser la pièce dans le générateur' : 'Apporte la pièce à un générateur à pièces';
    else if (s.pcs.some(([x, z, cb, used]) => !used && cb === null && dist(px, pz, x, z) <= CFG.pieceRange)) text = 'E : ramasser la pièce';
    else if (gi >= 0) {
      const pct = Math.round(s.g[gi] * 100);
      text = G.gt[gi] === 0 ? `Maintiens E : réparer (${pct} %) — ESPACE sur les skill checks`
        : G.gt[gi] === 1 ? `Pièces : ${Math.round(s.g[gi] * 5)}/5 — trouve les pièces autour et apporte-les`
          : osu.active ? `Clique les cercles ! (${pct} %) — E : arrêter` : `E : mini-jeu de précision (${pct} %)`;
    } else if (di >= 0) text = 'Générateur hors service' + (G.perks.has('builder') && !my.mu ? ' — F : le reconstruire (un autre tombera en panne)' : '');
    else if (pi >= 0) text = `Maintiens E : purger la moisissure (${Math.round(s.pa[pi][3] * 100)} %)`;
  }
  ui.prompt(text);
  ui.state(state, my.s === 'injured' || my.s === 'downed' || my.s === 'hooked');

  // Compétences / infos
  const items = [];
  const pagesTxt = s.pg.length ? `Pages : ${s.pg.filter(Boolean).length}/${s.pg.length}` : '';
  let extra = pagesTxt;
  if (mine.killer) {
    const ff = kd.forms ? kd.forms[my.fm || 'blob'] : kd;   // La Moisissure : les compétences changent avec la forme
    items.push({ ready: my.c1 <= 0, text: `${ff.ab1.key} · ${ff.ab1.name} — ${my.c1 <= 0 ? 'prêt' : Math.ceil(my.c1) + ' s'}` });
    if (ff.ab2.name !== '—') items.push({ ready: my.c2 <= 0, text: `${ff.ab2.key} · ${ff.ab2.name} — ${my.c2 <= 0 ? 'prêt' : Math.ceil(my.c2) + ' s'}` });
    for (const id of G.perks) { const p = KILLER_PERKS.find((k) => k.id === id); if (p) items.push({ ready: false, text: p.name }); }
    if (G.kt === 'slender') extra += ` · recharges −${Math.round((1 - Math.max(0.4, 1 - 0.15 * s.pg.filter(Boolean).length)) * 100)} %`;
    if (G.kt === 'herobrine') extra = `Traque : niveau ${my.sl}/5 (${my.sk} pts)` + (my.sl < 2 ? ' — attaque normale au niv. 2 (la ruée marche déjà)' : '');
    if (G.kt === 'sonic') extra = `Élan : ${Math.round(G.mom * 100)} %`;
    if (G.kt === 'mold') { const f = kd.forms[my.fm || 'blob']; extra = `Forme : ${f.label}` + (my.fm === 'monster' ? ` (${Math.ceil(my.mt)} s)` : my.ft > 0 ? ` (${Math.ceil(my.ft)} s)` : ''); }
    if (G.kt === 'freddy') extra = my.ps ? 'Personne ne te regarde : plus rapide' : 'Un survivant te voit';
  } else {
    for (const id of G.perks) { const p = findPerk(id); if (p && isMain(p)) items.push(mainLine(p, my)); }
    G.subs.forEach((id, i) => {
      const p = findPerk(id);
      if (!p) return;
      if (!ACTIVE_SUBS.has(id)) { items.push({ ready: false, text: p.name }); return; }
      const cd = my.sb ? my.sb[i] : 0;
      const st = id === 'torch' ? (my.tc ? 'allumée' : 'éteinte') : cd < 0 ? 'utilisé' : cd > 0 ? Math.ceil(cd) + ' s' : 'prêt';
      items.push({ ready: cd === 0, text: `${i + 1} · ${p.name} — ${st}` });
    });
    const bits = [];
    if (G.perks.has('monitor') || G.perks.has('miles') || G.perks.has('battery')) bits.push(`Batterie : ${my.bt ?? 100} %`);
    if (G.perks.has('rings')) bits.push(`Anneaux : ${my.rg ?? 0}`);
    if (my.fe) bits.push('Fin de service : sprint vers la sortie !');
    extra = [pagesTxt, ...bits].filter(Boolean).join(' · ');
  }
  ui.abil(items);
  ui.extra(extra);
}

const isMain = (p) => SURV_MAIN.some((m) => m.id === p.id) || (p.char && SURVIVORS[p.char].mains.some((m) => m.id === p.id));
function mainLine(p, my) {
  const cd = my.dh || 0;
  switch (p.id) {
    case 'deadhard': case 'tailsdash': case 'gadget': case 'mask': return { ready: cd <= 0, text: `F · ${p.name} — ${cd <= 0 ? 'prêt' : Math.ceil(cd) + ' s'}` };
    case 'miles': return { ready: my.bt >= 100 && cd <= 0, text: `F · ${p.name} — ${my.bt >= 100 ? 'prêt' : 'batterie ' + my.bt + ' %'}` };
    case 'monitor': return { ready: my.bt > 0, text: `F · ${p.name} — ${controls.mn ? 'ouvert' : 'batterie ' + my.bt + ' %'}` };
    case 'smokebomb': return { ready: cd <= 0, text: `F · ${p.name} — ${cd <= 0 ? 'prêt' : Math.ceil(cd) + ' s'}` };
    case 'totem': case 'builder': case 'decisive': case 'medkit': return { ready: !my.mu, text: `F · ${p.name} — ${my.mu ? 'utilisé' : 'prêt'}` };
    default: return { ready: false, text: p.name };
  }
}

function pageNear(i, px, pz) {
  const pg = G.pageList[i];
  return pg ? dist(px, pz, pg[0], pg[1]) <= CFG.pageRange && (px - pg[0]) * pg[2] + (pz - pg[1]) * pg[3] >= 0 : false;
}

function endGame(e) {
  phase = 'end'; controls.enabled = false;
  sc.cancel(); osu.stop();
  if (document.exitPointerLock) document.exitPointerLock();
  const killer = G && G.info.get(myId).killer;
  const survWin = !!e.reason || e.esc * 2 >= e.total;
  const win = killer ? !survWin : survWin;
  let extra = '';
  if (G && !killer && e.xp && e.xp[myId] != null) {   // XP du personnage joué (mémorisée dans ce navigateur)
    const gain = e.xp[myId];
    if (G.ch !== 'human') {
      const r = progress.addXp(G.ch, gain), nm = SURVIVORS[G.ch].name;
      extra = `\n${nm} : +${gain} XP — niveau ${r.after}` + (r.after > r.before ? ' (niveau supérieur !)' : '');
      if (r.gained.length) extra += '\nDébloqué : ' + r.gained.map((id) => (findPerk(id) || {}).name).filter(Boolean).join(', ');
      loadout.refresh();
    } else extra = `\n+${gain} XP (le survivant générique n'a pas de niveau)`;
  }
  ui.hud(false); ui.mask(false); ui.monitor(false);
  ui.end(win ? 'Victoire !' : 'Défaite…',
    (e.reason ? e.reason + '. ' : '') + `${e.esc} survivant(s) échappé(s) · ${e.dead} mort(s)` + extra, net.isHost);
}

function cleanupGame(keepSim) {
  if (!keepSim) { if (tickStop) { tickStop(); tickStop = null; } sim = null; }
  if (G) { for (const a of G.avatars.values()) a.dispose(); for (const a of G.illu) a.dispose(); G = null; }
  sc.cancel(); osu.stop(); controls.capture = null; controls.mn = false; controls.digit = null;
  ui.mask(false); ui.monitor(false); torch.intensity = 0;
  markers.begin(); markers.end(); scratches.clear();
  world.reset(); world.setFog(0.009);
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
  else if (phase !== 'end') { orbitT += dt * 0.12; camera.position.set(Math.cos(orbitT) * 95, 38, Math.sin(orbitT) * 95); camera.lookAt(0, 0, 0); }
  renderer.render(scene, camera);
  if (phase === 'play' && G && G.monitorOn && G.cams[G.cam]) {   // image de la caméra de surveillance (incrustée)
    const [x, z, nx, nz] = G.cams[G.cam];
    monCam.position.set(x + nx * 0.5, 2.5, z + nz * 0.5); monCam.lookAt(x + nx * 12, 1.2, z + nz * 12);
    renderer.setScissorTest(true);
    renderer.setViewport(MON.x, innerHeight - MON.y - MON.h, MON.w, MON.h); renderer.setScissor(MON.x, innerHeight - MON.y - MON.h, MON.w, MON.h);
    renderer.render(scene, monCam);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  }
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
  if (!killer && !ghost && !fixed && ACTIVE.has(my.s)) gi = MAP.gens.findIndex(([x, z], i) => s.g[i] < 1 && !s.gd.includes(i) && dist(controls.x, controls.z, x, z) <= CFG.interactRange);
  const gt = gi >= 0 ? G.gt[gi] : -1;
  if (gt === 0 && my.a === 'repair') {
    G.scT -= dt;
    if (!sc.active && G.scT <= 0) { sc.start(G.perks.has('lucky') || my.ml > 0); audio.warn(); }
  } else { if (sc.active) sc.cancel(); G.scT = 1.5 + Math.random() * 3; }
  if (controls.es !== G.lastEs) { G.lastEs = controls.es; if (osu.active) osu.stop(); else if (gt === 2 && !my.mk && !my.fz) osu.start(); }
  if (osu.active && gt !== 2) osu.stop();
  controls.m = osu.active; controls.capture = osu.active ? osuCapture : null;
  sc.update(dt); osu.update(dt);

  // --- Touche F : compétence principale du survivant (les effets serveur sont gérés par l'hôte) ---
  if (G.dhCd > 0) G.dhCd -= dt;
  if (controls.fs !== G.lastFs) {
    G.lastFs = controls.fs;
    const can = !killer && ACTIVE.has(my.s) && !fixed && !my.fe;
    const face = { dx: -Math.sin(controls.bodyR), dz: -Math.cos(controls.bodyR) };
    if (can && G.dhCd <= 0 && G.perks.has('deadhard')) { G.dhCd = 45; G.dashT = 0.22; G.dashSpeed = 4 / 0.22; G.dashDir = face; audio.whoosh(); }
    else if (can && G.dhCd <= 0 && G.perks.has('tailsdash')) { G.dhCd = 25; G.dashT = 0.3; G.dashSpeed = 6 / 0.3; G.dashDir = face; controls.stam = Math.min(controls.stam, CFG.stamMax * 0.1); audio.whoosh(); }
    else if (can && G.perks.has('monitor')) { if (controls.mn) controls.mn = false; else if (my.bt > 0 && G.cams.length) controls.mn = true; }
  }
  if (controls.mn && (my.bt <= 0 || !ACTIVE.has(my.s) || fixed)) controls.mn = false;
  G.monitorOn = controls.mn;
  controls.digit = controls.mn ? (i) => { if (i < G.cams.length) G.cam = i; } : null;
  ui.monitor(controls.mn, `CAM ${G.cam + 1}/${G.cams.length} · batterie ${my.bt}%`);
  if (controls.atk !== G.lastAtk) {
    G.lastAtk = controls.atk;
    if (killer && G.kt === 'herobrine' && my.sl < 2) ui.msg('Niveau de traque 2 requis pour attaquer (utilise la ruée : R).');
    if (killer && G.kt === 'sonic') G.mom = Math.max(0, G.mom - 0.5);   // frapper casse l'élan
  }

  // --- Déplacement ---
  const busy = my.a === 'repair' || my.a === 'unhook' || my.a === 'cleanse' || osu.active || controls.mn;
  let speed, mult = 1, forced = null;
  if (killer) {
    const kd = KILLERS[G.kt];
    const fm = my.fm || 'blob', ff = kd.forms ? kd.forms[fm] : null;
    speed = ff ? ff.speed : kd.speed;
    if (G.kt === 'herobrine' && my.sl >= 5) speed *= 1.28;
    if (G.kt === 'freddy' && my.ps) speed *= 1.22;
    if (my.hs > 0) speed *= 1.12;
    if (G.perks.has('endgame') && s.eo) speed *= 1.06;
    if (G.perks.has('hunter')) speed *= 1 + 0.03 * Math.min(4, s.p.filter((p) => !G.info.get(p.i).killer && (p.s === 'injured' || p.s === 'downed' || p.s === 'hooked')).length);   // Chasseur
    if (G.kt === 'sonic') speed *= 1 + 0.3 * G.mom;   // Élan
    if (my.ds > 0 && !frozen) forced = { dx: -Math.sin(controls.yaw), dz: -Math.cos(controls.yaw), speed: kd.dashSpeed || CFG.dashSpeed };
  } else {
    speed = my.s === 'downed' ? CFG.crawlSpeed : CFG.walkSpeed;
    mult = (my.hs > 0 ? 1.4 : 1) * (my.sw > 0 ? 0.7 : 1) * (my.td > 0 ? 0.65 : 1) * (my.fe ? 1.25 : 1) * (my.ip ? MOLD.patchSlow : 1);
    if (G.dashT > 0 && !fixed) { G.dashT -= dt; forced = { ...G.dashDir, speed: G.dashSpeed }; }
  }
  const before = { x: controls.x, z: controls.z };
  const sprintSpeed = CFG.sprintSpeed * (G.perks.has('speedpot') ? 1.06 : 1) * (G.shoes ? 1.08 : 1);
  controls.update(dt, {
    speed, sprintSpeed, mult, forced, ghost, faceMove: !killer, radius: killer ? (G.kt === 'mold' && my.fm === 'monster' ? 0.65 : CFG.killerRadius) : undefined,
    noclip: killer && G.kt === 'mold' && (my.fm || 'blob') === 'blob',   // la moisissure traverse les murs
    canMove: !fixed && !busy && !frozen && !(my.fz > 0),
    canSprint: !killer && ACTIVE.has(my.s) && !fixed && !busy && !(my.mk > 0) && !(my.td > 0),
    noDrain: my.ns > 0, fleet: G.perks.has('fleet'),
  });
  ui.stamina(controls.stam / controls.stamMax * 100, controls.exh, !killer && !ghost);
  G.age += dt;
  if (killer && G.kt === 'sonic') { // Élan : monte en courant sans s'arrêter, retombe à l'arrêt ou contre un mur
    const k = controls.keys, wants = !!(k.KeyW || k.KeyA || k.KeyS || k.KeyD || k.ArrowUp || k.ArrowDown || k.ArrowLeft || k.ArrowRight) && !frozen && !forced;
    const moved = Math.hypot(controls.x - before.x, controls.z - before.z);
    if (!wants) G.mom = Math.max(0, G.mom - dt * 1.2);
    else if (moved < speed * dt * 0.35) G.mom = Math.max(0, G.mom - dt * 3);   // bloqué par un mur
    else G.mom = Math.min(1, G.mom + dt / 4);
  }

  if (net.isHost) { if (sim) sim.applyInput('host', controls.input()); }
  else if ((sendT += dt) >= 1 / CFG.tickRate) { sendT = 0; net.toHost({ t: 'in', ...controls.input() }); }

  // --- Rayon de terreur (battements de cœur) ---
  const kp = G.by.get(G.killerId);
  if (!killer && !ghost) {
    const d = kp ? dist(controls.x, controls.z, kp.x, kp.z) : 99;
    let rad = CFG.terrorRadius;
    if (G.perks.has('chaos')) {   // Détecteur de Chaos : perçoit le rayon plus tôt près d'un générateur presque fini ou d'une porte ouverte
      let near = 99;
      s.g.forEach((v, i) => { if (v >= 0.7 && v < 1 && !s.gd.includes(i)) near = Math.min(near, dist(controls.x, controls.z, MAP.gens[i][0], MAP.gens[i][1])); });
      if (s.eo) for (const [x, z] of MAP.exits) near = Math.min(near, dist(controls.x, controls.z, x, z));
      if (near < 20) rad += 14 * (1 - near / 20);
    }
    if (d < rad) {
      const k = 1 - d / rad;
      G.beatT -= dt;
      if (G.beatT <= 0) { audio.beat(k); ui.fearBeat(k); G.beatT = 1.0 - 0.5 * k; }
    } else G.beatT = 0;
    if (G.perks.has('shoes') && !G.shoes) { if (d < CFG.terrorRadius) G.calm = 0; else if ((G.calm += dt) >= 12) { G.shoes = true; ui.msg('Chaussures de vitesse : tu cours plus vite !'); } }
    // Scanner d'énergie : aura du générateur le plus proche quand tu commences à réparer ; bip si le tueur approche
    if (G.perks.has('scanner')) {
      const rep = my.a === 'repair';
      if (rep && !G.wasRep) {
        G.scanT = 4; G.scanGen = -1; let bd = 1e9;
        MAP.gens.forEach(([x, z], i) => { if (i === gi || s.g[i] >= 1 || s.gd.includes(i)) return; const dd = dist(controls.x, controls.z, x, z); if (dd < bd) { bd = dd; G.scanGen = i; } });
      }
      G.wasRep = rep; if (G.scanT > 0) G.scanT -= dt;
      if (d < 12 && (G.beepT -= dt) <= 0) { audio.warn(); G.beepT = 1; }
    }
  }
  if (killer && !ghost && (G.tickT -= dt) <= 0) {   // bruit des réparations, entendu par le tueur (plus court avec la Boîte à musique)
    G.tickT = 1.1;
    for (const p of s.p) {
      if (p.a !== 'repair' || G.info.get(p.i).killer) continue;
      const dd = dist(controls.x, controls.z, p.x, p.z);
      if (dd <= (p.mb ? 13 : 22)) audio.tick(1 - dd / 24);
    }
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
  controls.placeCamera(camera, { first: killer && !ghost, ghost, eye: killer ? (KILLERS[G.kt].forms ? KILLERS[G.kt].forms[my.fm || 'blob'].eye : KILLERS[G.kt].eye) : undefined });

  // Lampe torche (Gardien de nuit) : projecteur devant la caméra + brume un peu réduite
  const torchOn = !!my.tc && !killer && !ghost && !(my.mk > 0);
  torch.intensity = torchOn ? 260 : 0;
  if (torchOn) {
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    torch.position.copy(camera.position); torchTarget.position.copy(camera.position).addScaledVector(dir, 10);
  }
  if (torchOn !== G.torchOn) { G.torchOn = torchOn; if (!G.ghostFog) world.setFog(G.fogBase * (torchOn ? 0.75 : 1)); }
}

function updateMarkers(mine, ghost) {
  markers.begin();
  const s = G.snap, my = G.my, kp = G.by.get(G.killerId), now = performance.now();
  if (kp && !ghost) {
    if (!mine.killer) {
      const d = dist(controls.x, controls.z, kp.x, kp.z);
      if ((G.perks.has('observer') && d < 20) || kp.lg > 0 || kp.kr > 0) markers.add(kp.x, kp.z, 0xff3333);
      if (G.perks.has('bond')) {
        for (const p of s.p) {
          if (p.i === myId || G.info.get(p.i).killer || !(ACTIVE.has(p.s) || p.s === 'downed' || p.s === 'hooked')) continue;
          if (dist(controls.x, controls.z, p.x, p.z) < 30) markers.add(p.x, p.z, G.info.get(p.i).mark);
        }
      }
      if (my.sn > 0) { // Miles Electric : survivants blessés + générateur le plus avancé
        for (const p of s.p) if (p.i !== myId && !G.info.get(p.i).killer && (p.s === 'injured' || p.s === 'downed')) markers.add(p.x, p.z, G.info.get(p.i).mark);
        if (!(my.nb > 0)) {
          let best = -1, bv = -1;
          s.g.forEach((v, i) => { if (v < 1 && !s.gd.includes(i) && v > bv) { bv = v; best = i; } });
          if (best >= 0) markers.add(MAP.gens[best][0], MAP.gens[best][1], 0x69f0ae, 1.2);
        }
      }
      if (G.perks.has('blueprint') && G.age < 8 && !(my.nb > 0)) s.g.forEach((v, i) => { if (v < 1 && !s.gd.includes(i)) markers.add(MAP.gens[i][0], MAP.gens[i][1], 0x69f0ae, 1.2); });   // Plan de la carte
      if (G.scanT > 0 && G.scanGen >= 0 && !(my.nb > 0)) markers.add(MAP.gens[G.scanGen][0], MAP.gens[G.scanGen][1], 0x69f0ae, 1.2);   // Scanner d'énergie
    } else {
      if (G.perks.has('surveil')) s.g.forEach((v, i) => { if (v > 0 && v < 1) markers.add(MAP.gens[i][0], MAP.gens[i][1], 0xffb347, 1.2); });   // Surveillance : générateurs entamés
      for (const gi of s.dc) markers.add(MAP.gens[gi][0], MAP.gens[gi][1], 0xffffff, 1.2);                                                  // Audio leurre : fausse présence
      for (const p of s.p) {
        const inf = G.info.get(p.i);
        if (p.i === myId || inf.killer || p.s === 'dead' || p.s === 'escaped') continue;
        const d = dist(controls.x, controls.z, p.x, p.z);
        if (p.mk > 0 && d > 7) continue;   // Masque d'animatronique : brouille les auras
        const laugh = my.lg > 0 && d < CFG.laughRange, omen = (inf.perks.has('badomen') && d < 22) || (G.kt === 'mold' && s.pa.some(([x, z, r]) => dist(p.x, p.z, x, z) < r));
        if (laugh || omen || p.rv > 0 || (G.noise.get(p.i) || 0) > now || (G.reveals.get(p.i) || 0) > now || (G.spots.get(p.i) || 0) > now) markers.add(p.x, p.z, omen && !laugh && !(p.rv > 0) ? 0xffa000 : inf.mark);
      }
    }
  }
  markers.end();
}

resize();
frame();
