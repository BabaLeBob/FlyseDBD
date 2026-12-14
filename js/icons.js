// Icônes SVG dessinées à la main (aucune image à charger) : une par compétence + un portrait par tueur.
const svg = (inner) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const line = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
const gear = () => {
  let s = '<circle cx="32" cy="32" r="11"/><circle cx="32" cy="32" r="3.5"/>';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, f = (n) => (n).toFixed(1);
    s += line(f(32 + Math.cos(a) * 15), f(32 + Math.sin(a) * 15), f(32 + Math.cos(a) * 24), f(32 + Math.sin(a) * 24));
  }
  return s;
};

export const ICONS = {
  // Survivants — principales
  adrenaline: svg('<path d="M37 5L16 36h14l-5 23 23-33H33z" fill="currentColor" fill-opacity=".18"/>'),
  deadhard: svg('<path d="M8 16l14 16L8 48M23 16l14 16-14 16M38 16l14 16-14 16"/>'),
  lithe: svg(`${line(6, 22, 38, 22)}${line(2, 32, 44, 32)}${line(6, 42, 38, 42)}<path d="M44 18l14 14-14 14" fill="currentColor" fill-opacity=".18"/>`),
  decisive: svg('<path d="M32 5l6 18 20 1-16 12 6 20-16-11-16 11 6-20L6 24l20-1z" fill="currentColor" fill-opacity=".18"/>'),
  // Survivants — secondaires
  selfcare: svg('<path d="M25 10h14v15h15v14H39v15H25V39H10V25h15z" fill="currentColor" fill-opacity=".18"/>'),
  quickgen: svg(gear()),
  fleet: svg('<ellipse cx="32" cy="42" rx="11" ry="14" fill="currentColor" fill-opacity=".18"/><circle cx="21" cy="19" r="3.2"/><circle cx="29" cy="13" r="3.2"/><circle cx="38" cy="13" r="3.2"/><circle cx="46" cy="19" r="3.2"/>'),
  observer: svg('<path d="M4 32Q32 6 60 32Q32 58 4 32z"/><circle cx="32" cy="32" r="9" fill="currentColor" fill-opacity=".25"/>'),
  bond: svg('<circle cx="23" cy="32" r="13"/><circle cx="41" cy="32" r="13"/>'),
  unhooker: svg('<circle cx="32" cy="11" r="4.5"/><path d="M32 16v24a12 12 0 1 1-12-12"/>'),
  tough: svg('<path d="M32 5l22 8v19c0 14-10 22-22 27-12-5-22-13-22-27V13z" fill="currentColor" fill-opacity=".18"/>'),
  lucky: svg('<circle cx="24" cy="24" r="10"/><circle cx="40" cy="24" r="10"/><circle cx="24" cy="40" r="10"/><circle cx="40" cy="40" r="10"/><path d="M32 32l12 26"/>'),
  // Tueurs
  tracker: svg('<circle cx="32" cy="32" r="21"/><circle cx="32" cy="32" r="8"/><path d="M32 4v12M32 48v12M4 32h12M48 32h12"/>'),
  surveil: svg('<path d="M32 6a16 16 0 0 1 9 29v7H23v-7A16 16 0 0 1 32 6z" fill="currentColor" fill-opacity=".18"/><path d="M24 49h16M27 56h10"/>'),
  brute: svg('<path d="M14 52l22-22"/><path d="M30 10l24 24-9 9-24-24z" fill="currentColor" fill-opacity=".18"/>'),
  frenzy: svg('<path d="M32 4c8 12 20 18 16 36-2 12-10 18-16 18S16 52 16 40c0-10 8-12 8-22 4 4 6-4 8-14z" fill="currentColor" fill-opacity=".18"/>'),
  cruel: svg('<path d="M32 8c-12 0-20 8-20 19 0 7 4 11 8 13v8h24v-8c4-2 8-6 8-13 0-11-8-19-20-19z" fill="currentColor" fill-opacity=".18"/><circle cx="24" cy="29" r="4.5"/><circle cx="40" cy="29" r="4.5"/><path d="M27 48v-6M32 48v-6M37 48v-6"/>'),
  reveal: svg('<circle cx="32" cy="32" r="22"/><path d="M32 17v19"/><circle cx="32" cy="46" r="1.8" fill="currentColor"/>'),
  endgame: svg('<path d="M12 7h26v50H12z" fill="currentColor" fill-opacity=".18"/><circle cx="32" cy="33" r="1.8" fill="currentColor"/><path d="M44 32h14M52 25l7 7-7 7"/>'),
};

const port = (inner) => `<svg viewBox="0 0 120 140" aria-hidden="true">${inner}</svg>`;
export const PORTRAITS = {
  slender: port(`
    <path d="M10 140l12-70q38-18 76 0l12 70z" fill="#0d0d10" stroke="#555" stroke-width="2"/>
    <path d="M48 70l12 34 12-34z" fill="#ececec"/><path d="M57 72l3 50 3-50z" fill="#111" stroke="#444"/>
    <path d="M6 90q-16 20-4 48M114 90q16 20 4 48" fill="none" stroke="#0d0d10" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="60" cy="36" rx="17" ry="24" fill="#f1f1f1" stroke="#999" stroke-width="2"/>
    <rect x="52" y="56" width="16" height="16" fill="#ddd"/>`),
  herobrine: port(`
    <rect x="18" y="92" width="84" height="48" fill="#20b2b2"/><rect x="26" y="92" width="68" height="8" fill="#168a8a"/>
    <rect x="28" y="16" width="64" height="70" fill="#b07850"/><rect x="28" y="16" width="64" height="16" fill="#2b1a10"/>
    <rect x="36" y="50" width="18" height="9" fill="#fff"/><rect x="66" y="50" width="18" height="9" fill="#fff"/>
    <rect x="52" y="64" width="16" height="8" fill="#8c5a38"/><rect x="42" y="74" width="36" height="8" fill="#5a3a22"/>`),
  freddy: port(`
    <circle cx="26" cy="38" r="15" fill="#6b3f1d"/><circle cx="94" cy="38" r="15" fill="#6b3f1d"/><circle cx="26" cy="38" r="7" fill="#c9955a"/><circle cx="94" cy="38" r="7" fill="#c9955a"/>
    <rect x="44" y="6" width="32" height="26" rx="3" fill="#111"/><rect x="36" y="28" width="48" height="6" rx="2" fill="#111"/>
    <circle cx="60" cy="66" r="38" fill="#6b3f1d"/><ellipse cx="60" cy="82" rx="22" ry="15" fill="#c9955a"/>
    <circle cx="46" cy="58" r="9" fill="#fff"/><circle cx="74" cy="58" r="9" fill="#fff"/><circle cx="46" cy="58" r="4" fill="#223"/><circle cx="74" cy="58" r="4" fill="#223"/>
    <ellipse cx="60" cy="76" rx="7" ry="4.5" fill="#111"/><path d="M44 90q16 10 32 0" fill="none" stroke="#111" stroke-width="3"/>
    <path d="M48 112l12 8 12-8-4 22H52z" fill="#111"/>`),
};
