// Toute la manipulation du DOM est ici. Les textes venant d'autres joueurs passent par textContent (pas de HTML injecté).
const $ = (id) => document.getElementById(id);
export const STATE_LABEL = { healthy: 'Sain', injured: 'Blessé', downed: 'À terre', hooked: 'Accroché', dead: 'Mort', escaped: 'Échappé' };

export class UI {
  constructor() { this.sig = ''; this.toastT = 0; }

  screen(name) { for (const n of ['menu', 'lobby', 'end']) $('screen-' + n).hidden = n !== name; }
  toast(text, ms = 3500) {
    const t = $('toast'); t.textContent = text; t.hidden = false;
    clearTimeout(this.toastT); this.toastT = setTimeout(() => { t.hidden = true; }, ms);
  }

  lobby({ code, players, isHost, myId }) {
    $('lobby-code').textContent = code;
    $('lobby-list').replaceChildren(...players.map((p) => {
      const li = document.createElement('li');
      li.textContent = p.name + (p.id === 'host' ? ' ★' : '') + (p.id === myId ? ' (toi)' : '');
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

  hud(on) { $('hud').hidden = !on; if (!on) { $('msgs').replaceChildren(); this.sig = ''; } }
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
