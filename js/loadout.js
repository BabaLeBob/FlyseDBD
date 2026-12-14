// Menu d'équipement plein écran : emplacements en losange, catalogue d'icônes, panneau de détail.
import { ICONS, PORTRAITS } from './icons.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLOR = { sm: '#f2c14e', ss: '#5ec8e5', kp: '#ff5a4f' };
const TAG = { sm: 'Compétence principale', ss: 'Compétence secondaire', kp: 'Compétence de tueur' };

function dia(iconId, type, empty) {
  const d = el('div', 'dia' + (empty ? ' empty' : ''));
  d.style.setProperty('--c', empty ? '#4a5368' : COLOR[type]);
  d.innerHTML = empty ? '<span class="plus">+</span>' : ICONS[iconId] || '';
  return d;
}

export function setupLoadout({ KILLERS, KILLER_PERKS, SURV_MAIN, SURV_SUB }, onChange) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('dbdlite-lo') || '{}'); } catch (e) { /* stockage indisponible */ }
  const lo = saved.lo || {};
  const ids = (l) => new Set(l.map((p) => p.id));
  const okMain = ids(SURV_MAIN), okSub = ids(SURV_SUB), okKp = ids(KILLER_PERKS);
  const pad3 = (arr, ok) => { const a = [...new Set(Array.isArray(arr) ? arr : [])].filter((x) => ok.has(x)).slice(0, 3); while (a.length < 3) a.push(''); return a; };
  const S = {
    kt: KILLERS[lo.kt] ? lo.kt : 'slender', sm: okMain.has(lo.sm) ? lo.sm : '',
    ss: pad3(lo.ss, okSub), kp: pad3(lo.kp, okKp),
    tab: 'surv', sel: { type: 'sm', i: 0 }, want: !!saved.want,
  };
  const find = (id) => [...SURV_MAIN, ...SURV_SUB, ...KILLER_PERKS].find((p) => p.id === id);
  const get = () => ({ kt: S.kt, kp: S.kp.filter(Boolean), sm: S.sm, ss: S.ss.filter(Boolean) });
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
    const big = dia(item.id, type); big.classList.add('big');
    const tag = el('p', 'tag', TAG[type]); tag.style.color = COLOR[type];
    detailEl.append(big, el('h3', null, item.name), tag, el('p', null, item.desc));
  }

  // ---------- Éléments réutilisables ----------
  function slot(type, i) {
    const id = type === 'sm' ? S.sm : S[type][i];
    const item = id ? find(id) : null;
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
    const c = el('button', 'perk' + (on ? ' on' : ''));
    c.dataset.id = p.id;
    c.append(dia(p.id, type), el('span', 'nm', p.name));
    if (on) c.appendChild(el('span', 'badge', '✓'));
    c.addEventListener('click', () => {
      if (type === 'sm') S.sm = S.sm === p.id ? '' : p.id; else place(type, p.id);
      changed(); render(); showDetail(p, type);
    });
    c.addEventListener('mouseenter', () => showDetail(p, type));
    return c;
  }
  const section = (title, ...kids) => { const s = el('section', 'lo-sec'); s.appendChild(el('h4', null, title)); const row = el('div', 'lo-row'); row.append(...kids); s.appendChild(row); return s; };

  // ---------- Rendu complet ----------
  function render() {
    root.replaceChildren();
    const head = el('div', 'lo-head');
    const tabs = el('div', 'lo-tabs');
    for (const [k, label] of [['surv', 'SURVIVANT'], ['kill', 'TUEUR']]) {
      const b = el('button', 'tab' + (S.tab === k ? ' on' : ''), label);
      b.addEventListener('click', () => { S.tab = k; S.sel = k === 'surv' ? { type: 'sm', i: 0 } : { type: 'kp', i: 0 }; render(); });
      tabs.appendChild(b);
    }
    const done = el('button', 'primary', 'Valider ✓');
    done.addEventListener('click', close);
    head.append(el('h2', null, 'Équipement'), tabs, done);

    const left = el('div', 'lo-left');
    if (S.tab === 'surv') {
      left.append(
        section('Compétence principale', slot('sm', 0)),
        section('Compétences secondaires (3)', slot('ss', 0), slot('ss', 1), slot('ss', 2)),
        section('Catalogue — principales', ...SURV_MAIN.map((p) => perkCard(p, 'sm'))),
        section('Catalogue — secondaires', ...SURV_SUB.map((p) => perkCard(p, 'ss'))),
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
    showDetail(S.tab === 'kill' ? KILLERS[S.kt] : null, S.tab === 'kill' ? 'killer' : null);
  }

  // ---------- Résumé dans la salle ----------
  function renderMini() {
    const box = $('lo-mini');
    if (!box) return;
    box.replaceChildren();
    const mk = (label, nodes) => { const r = el('div', 'mini-row'); r.appendChild(el('span', 'ml', label)); r.append(...nodes); box.appendChild(r); };
    const icon = (id, type) => { const d = dia(id, type, !id); d.classList.add('mini'); const p = find(id); if (p) d.title = p.name + ' — ' + p.desc; return d; };
    mk('Survivant', [icon(S.sm, 'sm'), ...S.ss.map((id) => icon(id, 'ss'))]);
    const kn = el('span', 'kname', KILLERS[S.kt].name);
    mk('Tueur', [kn, ...S.kp.map((id) => icon(id, 'kp'))]);
  }

  function open() { render(); $('screen-loadout').hidden = false; }
  function close() { $('screen-loadout').hidden = true; save(); }
  for (const id of ['btn-loadout', 'btn-loadout-menu']) { const b = $(id); if (b) b.addEventListener('click', open); }
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('screen-loadout').hidden) close(); });
  const want = $('want-killer');
  want.checked = S.want;
  want.addEventListener('change', () => { S.want = want.checked; changed(); });
  renderMini();
  return { get, want: () => S.want, open, close, _state: S };
}
