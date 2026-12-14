// Toute la manipulation du DOM est ici. Les textes venant d'autres joueurs passent par textContent (pas de HTML injecté).
const $ = (id) => document.getElementById(id);
export const STATE_LABEL = { healthy: 'Sain', injured: 'Blessé', downed: 'À terre', hooked: 'Accroché', dead: 'Mort', escaped: 'Échappé' };

export class UI {
  constructor() { this.sig = ''; this.abSig = ''; this.toastT = 0; }

  screen(name) { for (const n of ['menu', 'lobby', 'end']) $('screen-' + n).hidden = n !== name; }
  toast(text, ms = 3500) {
    const t = $('toast'); t.textContent = text; t.hidden = false;
    clearTimeout(this.toastT); this.toastT = setTimeout(() => { t.hidden = true; }, ms);
  }

  lobby({ code, players, isHost, myId }) {
    $('lobby-code').textContent = code;
    $('lobby-list').replaceChildren(...players.map((p) => {
      const li = document.createElement('li');
      li.textContent = p.name + (p.id === 'host' ? ' ★' : '') + (p.id === myId ? ' (toi)' : '') + (p.want ? ' · veut être le tueur' : '');
      return li;
    }));
    $('host-controls').hidden = !isHost;
    $('guest-wait').hidden = isHost;
    $('btn-start').disabled = players.length < 2;
  }

  end(title, text, isHost) {
    this.screen('end');
    $('end-title').textContent = title; $('end-text').textContent = text;
    $('btn-back').hidden = !isHost; $('end-wait').hidden = isHost;
  }

  hud(on) { $('hud').hidden = !on; if (!on) { $('msgs').replaceChildren(); this.sig = ''; this.abSig = ''; } }
  stamina(pct, exhausted, show) {
    $('stam').hidden = !show;
    const f = $('stam-fill'); f.style.width = pct + '%'; f.classList.toggle('exh', exhausted);
  }
  abil(items) {
    const sig = items.map((i) => i.text).join('|');
    if (sig === this.abSig) return;
    this.abSig = sig;
    $('abil').replaceChildren(...items.map((i) => { const d = document.createElement('div'); d.textContent = i.text; d.className = i.ready ? 'ready' : ''; return d; }));
  }
  extra(t) { $('extra').textContent = t; }
  fearBeat(i) {
    const f = $('fear'); f.style.transition = 'none'; f.style.opacity = String(0.25 + 0.6 * i);
    requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = '0'; });
  }
  crosshair(on) { $('crosshair').hidden = !on; }
  lockHint(on) { $('lockhint').hidden = !on; }
  prompt(t) { $('prompt').textContent = t; }
  state(t, hurt) { $('state').textContent = t; $('vignette').classList.toggle('on', !!hurt); }
  gens(done, total, open) {
    $('gens').textContent = `Générateurs : ${done}/${total}`;
    const e = $('exit'); e.textContent = open ? 'Portes ouvertes — fuyez !' : 'Portes fermées'; e.classList.toggle('open', open);
  }
  survivors(items) {
    const sig = items.map((i) => i.name + i.text).join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    $('survivors').replaceChildren(...items.map((i) => {
      const li = document.createElement('li');
      li.textContent = `${i.name} — ${i.text}`;
      const dot = document.createElement('i');
      dot.style.background = '#' + i.color.toString(16).padStart(6, '0');
      li.appendChild(dot);
      return li;
    }));
  }
  msg(text) {
    const box = $('msgs'), d = document.createElement('div');
    d.textContent = text; box.appendChild(d);
    while (box.children.length > 6) box.firstChild.remove();
    setTimeout(() => d.remove(), 7000);
  }
}

// Menus d'équipement (tueur + compétences), mémorisés dans le navigateur.
export function setupLoadout({ KILLERS, KILLER_PERKS, SURV_MAIN, SURV_SUB }, onChange) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('dbdlite-lo') || '{}'); } catch (e) { /* stockage indisponible */ }
  const lo = saved.lo || {};
  const fill = (id, list, none, val) => {
    const el = $(id); el.replaceChildren();
    if (none) { const o = document.createElement('option'); o.value = ''; o.textContent = none; el.appendChild(o); }
    for (const p of list) { const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; el.appendChild(o); }
    el.value = val || (none ? '' : list[0].id);
    if (el.value !== (val || (none ? '' : list[0].id))) el.value = none ? '' : list[0].id;
  };
  fill('lo-killer', Object.values(KILLERS), null, lo.kt);
  [0, 1, 2].forEach((i) => { fill('lo-kp' + i, KILLER_PERKS, '— aucune —', (lo.kp || [])[i]); fill('lo-ss' + i, SURV_SUB, '— aucune —', (lo.ss || [])[i]); });
  fill('lo-sm', SURV_MAIN, '— aucune —', lo.sm);
  $('want-killer').checked = !!saved.want;

  const val = (id) => $(id).value;
  const get = () => ({
    kt: val('lo-killer'),
    kp: ['lo-kp0', 'lo-kp1', 'lo-kp2'].map(val).filter(Boolean),
    sm: val('lo-sm'),
    ss: ['lo-ss0', 'lo-ss1', 'lo-ss2'].map(val).filter(Boolean),
  });
  const describe = (id) => {
    const v = val(id); let text = '';
    if (id === 'lo-killer') {
      const k = KILLERS[v];
      text = `${k.name} — Passif : ${k.passive} · ${k.ab1.key} = ${k.ab1.name} : ${k.ab1.desc} · ${k.ab2.key} = ${k.ab2.name} : ${k.ab2.desc} ${k.extra}`;
    } else {
      const it = [...KILLER_PERKS, ...SURV_MAIN, ...SURV_SUB].find((p) => p.id === v);
      if (it) text = `${it.name} : ${it.desc}`;
    }
    $('lo-desc').textContent = text;
  };
  const save = () => { try { localStorage.setItem('dbdlite-lo', JSON.stringify({ lo: get(), want: $('want-killer').checked })); } catch (e) { /* ignore */ } };
  for (const id of ['lo-killer', 'lo-kp0', 'lo-kp1', 'lo-kp2', 'lo-sm', 'lo-ss0', 'lo-ss1', 'lo-ss2']) {
    $(id).addEventListener('change', () => { describe(id); save(); onChange(); });
    $(id).addEventListener('focus', () => describe(id));
  }
  $('want-killer').addEventListener('change', () => { save(); onChange(); });
  describe('lo-killer');
  return { get, want: () => $('want-killer').checked };
}
