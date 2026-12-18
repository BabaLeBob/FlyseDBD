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
  corruption(mo, monsterLeft) {   // barre de corruption (La Moisissure), visible de tous
    const box = $('corr'); box.hidden = !mo;
    if (!mo) return;
    $('corr-txt').textContent = mo.l >= 5 ? `⚠ FORME FINALE — ${Math.ceil(monsterLeft || 0)} s` : `Corruption : niveau ${mo.l}/4 — ${Math.round(mo.c)} %`;
    $('corr-fill').style.width = mo.c + '%'; box.classList.toggle('final', mo.l >= 5);
  }
  mask(on) { $('maskov').classList.toggle('on', !!on); }                   // masque d'animatronique : vue réduite à deux fentes
  monitor(on, label) { $('monitor').hidden = !on; if (on) $('mon-label').textContent = label; }
  fearBeat(i) {
    const f = $('fear'); f.style.transition = 'none'; f.style.opacity = String(0.25 + 0.6 * i);
    requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = '0'; });
  }
  crosshair(on) { $('crosshair').hidden = !on; }
  lockHint(on) { $('lockhint').hidden = !on; }
  prompt(t) { $('prompt').textContent = t; }
  state(t, hurt) { $('state').textContent = t; $('vignette').classList.toggle('on', !!hurt); }
  gens(done, need, total, open) {
    $('gens').textContent = `Générateurs : ${Math.min(done, need)}/${need} (${total} sur la carte)`;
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
