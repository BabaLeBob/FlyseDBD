// Menu d'équipement plein écran : personnages (niveaux), emplacements en losange, catalogue d'icônes, panneau de détail.
import { ICONS, PORTRAITS } from './icons.js';
import { SURVIVORS, CHAR_IDS } from './characters.js';
import { SURV_MAIN_BY_CHAR, findPerk } from './perks.js';
import * as progress from './progress.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLOR = { sm: '#f2c14e', ss: '#5ec8e5', kp: '#ff5a4f' };
const TAG = { sm: 'Compétence principale', ss: 'Compétence secondaire', kp: 'Compétence de tueur' };

function dia(iconId, type, empty, locked) {
  const d = el('div', 'dia' + (empty ? ' empty' : '') + (locked ? ' locked' : ''));
  d.style.setProperty('--c', empty ? '#4a5368' : COLOR[type]);
  d.innerHTML = empty ? '<span class="plus">+</span>' : ICONS[iconId] || '';
  return d;
}

export function setupLoadout({ KILLERS, KILLER_PERKS, SURV_MAIN, SURV_SUB }, onChange) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('dbdlite-lo') || '{}'); } catch (e) { /* stockage indisponible */ }
  const lo = saved.lo || {};
  let prog = progress.load();
  const ids = (l) => new Set(l.map((p) => p.id));
  const okSub = ids([...SURV_SUB, ...CHAR_IDS.flatMap((c) => SURVIVORS[c].subs || [])]), okKp = ids(KILLER_PERKS);
  const pad3 = (arr, ok) => { const a = [...new Set(Array.isArray(arr) ? arr : [])].filter((x) => ok.has(x)).slice(0, 3); while (a.length < 3) a.push(''); return a; };
  const S = {
    kt: KILLERS[lo.kt] ? lo.kt : 'slender', ch: SURVIVORS[lo.ch] ? lo.ch : 'human',
    sm: lo.sm || '', ss: pad3(lo.ss, okSub), kp: pad3(lo.kp, okKp),
    tab: 'surv', sel: { type: 'sm', i: 0 }, want: !!saved.want,
  };
  const genericSub = ids(SURV_SUB);
  const isUnlocked = (id) => { const p = findPerk(id); return !p || !p.char || progress.unlocked(prog).has(id); };
  const mainsOf = () => SURV_MAIN_BY_CHAR(S.ch);

  // Retire de l'équipement tout ce qui n'est (plus) pas débloqué ou valide
  function sanitize() {
    if (S.sm && !mainsOf().some((p) => p.id === S.sm && isUnlocked(p.id))) S.sm = '';
    if (!S.sm && S.ch !== 'human') { const first = mainsOf().find((p) => isUnlocked(p.id)); if (first) S.sm = first.id; }
    S.ss = S.ss.map((id) => (id && (genericSub.has(id) || isUnlocked(id)) ? id : ''));
  }
  sanitize();

  const get = () => ({ kt: S.kt, kp: S.kp.filter(Boolean), ch: S.ch, sm: S.sm, ss: S.ss.filter(Boolean) });
  const save = () => { try { localStorage.setItem('dbdlite-lo', JSON.stringify({ lo: get(), want: S.want })); } catch (e) { /* ignore */ } };
  const changed = () => { save(); renderMini(); onChange(); };

  const root = $('lo-root');
  let detailEl = null;

  // ---------- Panneau de détail ----------
  function showDetail(item, type) {
    if (!detailEl) return;
    detailEl.replaceChildren();
    if (!item) { detailEl.appendChild(el('p', 'hint', 'Survole ou clique une compétence pour voir son effet.')); return; }
    if (type === 'killer') {
      const pt = el('div', 'portrait'); pt.innerHTML = PORTRAITS[item.id];
      detailEl.append(pt, el('h3', null, item.name), el('p', 'tag red', 'Tueur'), el('p', null, item.passive));
      for (const ab of [item.ab1, item.ab2]) {
        const row = el('div', 'abrow'); row.append(el('span', 'key', ab.key), el('b', null, ab.name), el('span', null, ' — ' + ab.desc));
        detailEl.appendChild(row);
      }
      if (item.extra) detailEl.appendChild(el('p', 'hint', item.extra));
      return;
    }
    if (type === 'char') {
      const pt = el('div', 'portrait'); pt.innerHTML = PORTRAITS[item.id];
      detailEl.append(pt, el('h3', null, item.name), el('p', 'tag', item.from), el('p', null, item.blurb));
      if (item.id !== 'human') {
        const li = progress.levelInfo(prog, item.id);
        detailEl.appendChild(el('p', 'hint', prog.all ? 'Mode test : tout est débloqué.' : `Niveau ${li.level}${li.max ? ' (max)' : ` — encore ${li.toNext} XP avant le niveau ${li.level + 1}`}`));
        const bar = el('div', 'xpbar'); const fill = el('i'); fill.style.width = li.pct + '%'; bar.appendChild(fill); detailEl.appendChild(bar);
      }
      return;
    }
    const locked = !isUnlocked(item.id);
    const big = dia(item.id, type, false, locked); big.classList.add('big');
    const tag = el('p', 'tag', TAG[type]); tag.style.color = COLOR[type];
    detailEl.append(big, el('h3', null, item.name), tag, el('p', null, item.desc));
    if (item.char) {
      const c = SURVIVORS[item.char];
      detailEl.appendChild(el('p', 'hint', (type === 'sm' ? `Capacité principale unique de ${c.name}. ` : `Capacité de ${c.name}, utilisable par tous les survivants une fois débloquée. `) + (locked ? `🔒 Débloquée au niveau ${item.lvl} de ${c.name}.` : '✔ Débloquée.')));
    }
  }

  // ---------- Éléments réutilisables ----------
  function slot(type, i) {
    const id = type === 'sm' ? S.sm : S[type][i];
    const item = id ? findPerk(id) : null;
    const s = el('button', 'slot' + (S.sel.type === type && S.sel.i === i ? ' sel' : ''));
    s.append(dia(id, type, !id), el('span', 'nm', item ? item.name : 'Vide'));
    s.title = item ? 'Clique pour retirer' : 'Choisis une compétence dans le catalogue';
    s.addEventListener('click', () => {
      if (id) { if (type === 'sm') S.sm = ''; else S[type][i] = ''; }
      S.sel = { type, i }; changed(); render();
    });
    s.addEventListener('mouseenter', () => showDetail(item, type));
    return s;
  }
  function place(type, id) {
    const arr = S[type];
    const at = arr.indexOf(id);
    if (at >= 0) { arr[at] = ''; return; }
    let target = S.sel.type === type && arr[S.sel.i] === '' ? S.sel.i : arr.indexOf('');
    if (target < 0) target = S.sel.type === type ? S.sel.i : arr.length - 1;
    arr[target] = id; S.sel = { type, i: Math.min(2, arr.indexOf('') < 0 ? target : arr.indexOf('')) };
  }
  function perkCard(p, type) {
    const on = type === 'sm' ? S.sm === p.id : S[type].includes(p.id);
    const locked = !isUnlocked(p.id);
    const c = el('button', 'perk' + (on ? ' on' : '') + (locked ? ' locked' : ''));
    c.dataset.id = p.id;
    c.append(dia(p.id, type, false, locked), el('span', 'nm', p.name));
    if (locked) c.appendChild(el('span', 'lock', '🔒 Niv. ' + p.lvl));
    else if (on) c.appendChild(el('span', 'badge', '✓'));
    c.addEventListener('click', () => {
      if (locked) { showDetail(p, type); return; }
      if (type === 'sm') S.sm = S.sm === p.id ? '' : p.id; else place(type, p.id);
      changed(); render(); showDetail(p, type);
    });
    c.addEventListener('mouseenter', () => showDetail(p, type));
    return c;
  }
  const section = (title, ...kids) => { const s = el('section', 'lo-sec'); s.appendChild(el('h4', null, title)); const row = el('div', 'lo-row'); row.append(...kids); s.appendChild(row); return s; };
  function charCard(c) {
    const b = el('button', 'kcard' + (S.ch === c.id ? ' on' : ''));
    b.dataset.id = c.id;
    const pt = el('div', 'portrait'); pt.innerHTML = PORTRAITS[c.id];
    b.append(pt, el('span', 'nm', c.name));
    if (c.id !== 'human') {
      const li = progress.levelInfo(prog, c.id);
      b.appendChild(el('span', 'lvl', prog.all ? 'Niv. max' : 'Niv. ' + li.level));
      const bar = el('div', 'xpbar'); const fill = el('i'); fill.style.width = (prog.all ? 100 : li.pct) + '%'; bar.appendChild(fill); b.appendChild(bar);
    } else b.appendChild(el('span', 'lvl', 'Générique'));
    b.addEventListener('click', () => { S.ch = c.id; S.sm = ''; S.sel = { type: 'sm', i: 0 }; sanitize(); changed(); render(); showDetail(c, 'char'); });
    b.addEventListener('mouseenter', () => showDetail(c, 'char'));
    return b;
  }

  // ---------- Rendu complet ----------
  function render() {
    prog = progress.load();
    root.replaceChildren();
    const head = el('div', 'lo-head');
    const tabs = el('div', 'lo-tabs');
    for (const [k, label] of [['surv', 'SURVIVANT'], ['kill', 'TUEUR']]) {
      const b = el('button', 'tab' + (S.tab === k ? ' on' : ''), label);
      b.addEventListener('click', () => { S.tab = k; S.sel = k === 'surv' ? { type: 'sm', i: 0 } : { type: 'kp', i: 0 }; render(); });
      tabs.appendChild(b);
    }
    const test = el('button', 'ghost', prog.all ? '🔓 Mode test : tout est débloqué' : '🔓 Tout débloquer (test)');
    test.title = 'Débloque tous les personnages et capacités, pour essayer sans jouer des heures';
    test.addEventListener('click', () => { prog.all = !prog.all; progress.save(prog); sanitize(); changed(); render(); });
    const done = el('button', 'primary', 'Valider ✓');
    done.addEventListener('click', close);
    head.append(el('h2', null, 'Équipement'), tabs, test, done);

    const left = el('div', 'lo-left');
    if (S.tab === 'surv') {
      const subs = [section('Compétences secondaires — génériques', ...SURV_SUB.map((p) => perkCard(p, 'ss')))];
      for (const id of CHAR_IDS) {
        const c = SURVIVORS[id];
        if (c.subs) subs.push(section(`Compétences secondaires — ${c.name} (${c.from})`, ...c.subs.map((p) => perkCard(p, 'ss'))));
      }
      const ch = SURVIVORS[S.ch];
      left.append(
        section('Personnage', ...CHAR_IDS.map((id) => charCard(SURVIVORS[id]))),
        section('Compétence principale', slot('sm', 0)),
        section(S.ch === 'human' ? 'Catalogue — principales (survivant générique)' : `Catalogue — principales de ${ch.name} (uniques)`, ...mainsOf().map((p) => perkCard(p, 'sm'))),
        section('Compétences secondaires (3)', slot('ss', 0), slot('ss', 1), slot('ss', 2)),
        ...subs,
      );
    } else {
      const cards = Object.values(KILLERS).map((k) => {
        const c = el('button', 'kcard' + (S.kt === k.id ? ' on' : ''));
        const pt = el('div', 'portrait'); pt.innerHTML = PORTRAITS[k.id];
        c.append(pt, el('span', 'nm', k.name));
        c.addEventListener('click', () => { S.kt = k.id; changed(); render(); showDetail(k, 'killer'); });
        c.addEventListener('mouseenter', () => showDetail(k, 'killer'));
        return c;
      });
      left.append(
        section('Choisis ton tueur', ...cards),
        section('Compétences de tueur (3)', slot('kp', 0), slot('kp', 1), slot('kp', 2)),
        section('Catalogue', ...KILLER_PERKS.map((p) => perkCard(p, 'kp'))),
      );
    }
    detailEl = el('aside', 'lo-detail');
    const body = el('div', 'lo-body'); body.append(left, detailEl);
    root.append(head, body);
    showDetail(S.tab === 'kill' ? KILLERS[S.kt] : SURVIVORS[S.ch], S.tab === 'kill' ? 'killer' : 'char');
  }

  // ---------- Résumé dans la salle ----------
  function renderMini() {
    const box = $('lo-mini');
    if (!box) return;
    box.replaceChildren();
    const mk = (label, nodes) => { const r = el('div', 'mini-row'); r.appendChild(el('span', 'ml', label)); r.append(...nodes); box.appendChild(r); };
    const icon = (id, type) => { const d = dia(id, type, !id); d.classList.add('mini'); const p = id && findPerk(id); if (p) d.title = p.name + ' — ' + p.desc; return d; };
    const ch = SURVIVORS[S.ch], lv = progress.charLevel(prog, S.ch);
    mk('Survivant', [el('span', 'kname', ch.name + (S.ch !== 'human' ? ` · niv. ${lv}` : '')), icon(S.sm, 'sm'), ...S.ss.map((id) => icon(id, 'ss'))]);
    mk('Tueur', [el('span', 'kname', KILLERS[S.kt].name), ...S.kp.map((id) => icon(id, 'kp'))]);
  }

  function open() { prog = progress.load(); sanitize(); render(); $('screen-loadout').hidden = false; }
  function close() { $('screen-loadout').hidden = true; save(); renderMini(); onChange(); }
  for (const id of ['btn-loadout', 'btn-loadout-menu']) { const b = $(id); if (b) b.addEventListener('click', open); }
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('screen-loadout').hidden) close(); });
  const want = $('want-killer');
  want.checked = S.want;
  want.addEventListener('change', () => { S.want = want.checked; changed(); });
  renderMini();
  return {
    get, want: () => S.want, open, close, _state: S,
    refresh() { prog = progress.load(); sanitize(); save(); renderMini(); },   // après une partie : nouveaux niveaux
    character: () => S.ch,
  };
}
