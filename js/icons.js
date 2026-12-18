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

// ---------- Capacités des personnages survivants ----------
const bottle = (extra = '') => svg(`<path d="M26 8h12M28 8v14L15 47c-3 7 1 11 8 11h18c7 0 11-4 8-11L36 22V8"/><path d="M19 40h26" />${extra}`);
const burst = () => { let s = '<circle cx="32" cy="32" r="5" fill="currentColor"/>'; for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, f = (n) => n.toFixed(1); s += line(f(32 + Math.cos(a) * 11), f(32 + Math.sin(a) * 11), f(32 + Math.cos(a) * 24), f(32 + Math.sin(a) * 24)); } return svg(s); };
Object.assign(ICONS, {
  // Alex
  totem: svg('<path d="M32 56C10 40 6 26 14 16c6-7 15-5 18 3 3-8 12-10 18-3 8 10 4 24-18 40z" fill="currentColor" fill-opacity=".18"/><path d="M32 26v14M25 33h14"/>'),
  cat: svg('<path d="M12 28V9l12 8h16l12-8v19c0 16-8 26-20 26S12 44 12 28z" fill="currentColor" fill-opacity=".15"/><circle cx="24" cy="30" r="2.4" fill="currentColor"/><circle cx="40" cy="30" r="2.4" fill="currentColor"/><path d="M28 40l4 3 4-3M8 36h8M48 36h8"/>'),
  builder: svg('<path d="M14 54L40 28"/><path d="M20 16Q40 10 54 30M22 15l9 10"/>'),
  speedpot: bottle('<path d="M33 50l-6-8h5l-4-6" stroke-width="3"/>'),
  regenpot: bottle('<path d="M32 44v10M27 49h10" stroke-width="3"/>'),
  firework: burst(),
  badomen: svg('<path d="M14 8h36v36l-18-9-18 9z" fill="currentColor" fill-opacity=".15"/><path d="M32 17v12"/><circle cx="32" cy="35" r="1.6" fill="currentColor"/>'),
  tnt: svg('<path d="M10 26h44v24H10z" fill="currentColor" fill-opacity=".15"/><path d="M22 26v24M32 26v24M42 26v24M32 26V15q6-7 12-3"/>'),
  milk: svg('<path d="M13 22h38l-4 34H17z" fill="currentColor" fill-opacity=".15"/><path d="M18 22q14-16 28 0M16 34h32"/>'),
  // Gardien de nuit
  monitor: svg('<path d="M7 12h50v32H7z"/><path d="M24 56h16M32 44v12"/><circle cx="32" cy="28" r="8"/><circle cx="32" cy="28" r="2.5" fill="currentColor"/>'),
  mask: svg('<path d="M10 12h44v22c0 12-10 20-22 20S10 46 10 34z" fill="currentColor" fill-opacity=".15"/><path d="M17 28h12M35 28h12M26 44q6 4 12 0"/>'),
  alarm: svg('<circle cx="32" cy="36" r="19"/><path d="M32 36V23M32 36l8 5M12 12l9 7M52 12l-9 7"/>'),
  decoy: svg('<path d="M8 25h10l13-11v36L18 39H8z" fill="currentColor" fill-opacity=".15"/><path d="M40 24q7 8 0 16M47 17q13 15 0 30"/>'),
  battery: svg('<path d="M6 20h42v24H6z"/><path d="M48 28h8v8h-8z"/><path d="M27 23l-7 10h9l-7 10" fill="currentColor" fill-opacity=".2"/>'),
  musicbox: svg('<path d="M26 44V15l24-6v30"/><circle cx="20" cy="44" r="6" fill="currentColor" fill-opacity=".2"/><circle cx="44" cy="39" r="6" fill="currentColor" fill-opacity=".2"/>'),
  endservice: svg('<path d="M17 8h30M17 56h30M20 8v7q0 12 12 17-12 5-12 17v7M44 8v7q0 12-12 17 12 5 12 17v7"/>'),
  torch: svg('<path d="M23 10h18l4 14H19z" fill="currentColor" fill-opacity=".18"/><path d="M24 24v32h16V24M32 2v4M16 6l4 4M48 6l-4 4"/>'),
  steelnerves: svg('<path d="M8 30q6-9 12 0t12 0 12 0 12 0"/><path d="M12 54L52 10"/>'),
  // Tails
  tailsdash: svg('<path d="M32 32C32 16 48 12 54 22M32 32C32 48 16 52 10 42"/><circle cx="32" cy="32" r="3.5" fill="currentColor"/>'),
  miles: svg('<path d="M12 14h40v26H12z"/><path d="M6 48h52l-4 7H10z" fill="currentColor" fill-opacity=".15"/><path d="M24 27q8-8 16 0M28 32q4-4 8 0"/>'),
  gadget: svg('<path d="M14 28h36v24H14z" fill="currentColor" fill-opacity=".15"/><path d="M32 28V14M25 14h14M22 40h20"/>'),
  rings: svg('<circle cx="32" cy="32" r="19" stroke-width="7"/><path d="M22 20q4-6 12-6" stroke-width="2.4"/>'),
  wrench: svg('<path d="M44 8a11 11 0 0 0-10 15L12 45a5 5 0 0 0 8 8l22-22a11 11 0 0 0 14-11l-8 5-7-7z" fill="currentColor" fill-opacity=".15"/>'),
  chaos: svg('<path d="M10 40a26 26 0 0 1 44 0M19 42a15 15 0 0 1 26 0"/><circle cx="32" cy="50" r="3" fill="currentColor"/><path d="M30 8l-5 9h8l-5 9"/>'),
  shoes: svg('<path d="M8 38l11-2 8-14 8 8h13l9 6v10H8z" fill="currentColor" fill-opacity=".15"/><path d="M8 52h48M27 22l4 5M33 24l4 5"/>'),
  scanner: svg('<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="10"/><path d="M32 32L50 18"/><circle cx="42" cy="40" r="2.4" fill="currentColor"/>'),
  magshield: svg('<path d="M16 8v24a16 16 0 0 0 32 0V8H38v24a6 6 0 0 1-12 0V8z" fill="currentColor" fill-opacity=".15"/><path d="M16 15h10M38 15h10"/>'),
});

Object.assign(PORTRAITS, {
  human: port(`
    <ellipse cx="60" cy="40" rx="20" ry="23" fill="#8c8f86"/><path d="M38 34q22-26 44 0q-6-14-22-14t-22 14z" fill="#4e4a44"/>
    <path d="M14 140l8-52q38-18 76 0l8 52z" fill="#5b625a"/><rect x="52" y="62" width="16" height="18" fill="#8c8f86"/>`),
  alex: port(`
    <rect x="18" y="94" width="84" height="46" fill="#4f7a4a"/><rect x="26" y="94" width="68" height="8" fill="#3d6039"/>
    <rect x="30" y="18" width="60" height="64" fill="#b8906a"/><rect x="26" y="12" width="68" height="24" fill="#9a5a2a"/><rect x="26" y="30" width="10" height="34" fill="#9a5a2a"/><rect x="84" y="30" width="10" height="34" fill="#9a5a2a"/>
    <rect x="40" y="50" width="14" height="9" fill="#fff"/><rect x="66" y="50" width="14" height="9" fill="#fff"/><rect x="44" y="52" width="7" height="7" fill="#3a6e3a"/><rect x="69" y="52" width="7" height="7" fill="#3a6e3a"/>
    <rect x="52" y="66" width="16" height="6" fill="#9a7552"/><rect x="46" y="74" width="28" height="5" fill="#7a4a3a"/>`),
  guard: port(`
    <path d="M14 140l8-48q38-16 76 0l8 48z" fill="#3d3a5a"/><path d="M52 90l8 18 8-18z" fill="#ccc"/><rect x="76" y="100" width="10" height="9" fill="#b8a040"/>
    <ellipse cx="60" cy="52" rx="20" ry="24" fill="#b8906a"/><path d="M36 42q24-20 48 0v-6q-24-22-48 0z" fill="#2c2b45"/><rect x="34" y="40" width="52" height="7" rx="3" fill="#2c2b45"/><rect x="54" y="28" width="12" height="9" fill="#b8a040"/>
    <circle cx="52" cy="54" r="2.6" fill="#223"/><circle cx="68" cy="54" r="2.6" fill="#223"/><path d="M52 68q8 5 16 0" stroke="#7a4a3a" stroke-width="2.4" fill="none"/>`),
  tails: port(`
    <path d="M20 140q-18-30 6-56 14 12 8 36z" fill="#b87a3a"/><path d="M100 140q18-30-6-56-14 12-8 36z" fill="#b87a3a"/>
    <path d="M32 78l-6-44 22 18zM88 78l6-44-22 18z" fill="#b87a3a"/><path d="M36 70l-2-22 12 10zM84 70l2-22-12 10z" fill="#e8d8c0"/>
    <ellipse cx="60" cy="74" rx="34" ry="30" fill="#b87a3a"/><ellipse cx="60" cy="88" rx="22" ry="16" fill="#e8d8c0"/>
    <ellipse cx="46" cy="70" rx="8" ry="10" fill="#fff"/><ellipse cx="74" cy="70" rx="8" ry="10" fill="#fff"/><circle cx="48" cy="72" r="4" fill="#3a6aa0"/><circle cx="72" cy="72" r="4" fill="#3a6aa0"/>
    <ellipse cx="60" cy="84" rx="4" ry="3" fill="#222"/><path d="M52 94q8 5 16 0" stroke="#222" stroke-width="2.4" fill="none"/>
    <path d="M30 138l8-34h44l8 34z" fill="#9a6a3a"/>`),
});

// ---------- Compétences génériques ajoutées avec Sonic.exe ----------
Object.assign(ICONS, {
  smokebomb: svg('<path d="M15 46a10 10 0 0 1 2-19 14 14 0 0 1 27-3 11 11 0 0 1 4 22z" fill="currentColor" fill-opacity=".15"/><path d="M20 54h26M26 59h14"/>'),
  medkit: svg('<path d="M9 20h46v32H9z" fill="currentColor" fill-opacity=".12"/><path d="M24 20v-6h16v6M32 28v16M24 36h16"/>'),
  endurant: svg('<path d="M6 34h12l5-13 8 25 6-17h21"/>'),
  blueprint: svg('<path d="M9 12h46v40H9z"/><path d="M9 26h46M9 40h46M24 12v40M40 12v40"/><circle cx="40" cy="26" r="3.5" fill="currentColor"/>'),
  solidarity: svg('<circle cx="22" cy="19" r="7"/><circle cx="42" cy="19" r="7"/><path d="M9 52v-6q0-11 13-11t13 11v6M29 52v-6q0-11 13-11t13 11v6"/>'),
  hunter: svg('<path d="M17 7l9 50M30 5l7 54M43 9l5 48"/>'),
  decay: svg('<path d="M10 12h44v24H10z"/><path d="M10 12h14v24H10z" fill="currentColor" fill-opacity=".25"/><path d="M32 42v14M25 49l7 7 7-7"/>'),
  nomercy: svg('<path d="M32 5l7 32H25z" fill="currentColor" fill-opacity=".18"/><path d="M18 37h28M32 37v21"/>'),
});
PORTRAITS.sonic = port(`
  <path d="M6 76L22 28 40 52 52 14 66 42 90 8 94 46 118 70 96 84z" fill="#2349d6" stroke="#0a1450" stroke-width="2"/>
  <path d="M30 20l14 26-24-6zM96 12L84 44l22-8z" fill="#2349d6" stroke="#0a1450" stroke-width="2"/>
  <path d="M30 22l12 18-16-2zM94 18L86 38l14-4z" fill="#f6b090"/>
  <ellipse cx="60" cy="62" rx="40" ry="34" fill="#2349d6" stroke="#0a1450" stroke-width="2"/>
  <ellipse cx="42" cy="54" rx="15" ry="13" fill="#050505"/><ellipse cx="78" cy="54" rx="15" ry="13" fill="#050505"/>
  <circle cx="43" cy="54" r="2.4" fill="#ff2020"/><circle cx="77" cy="54" r="2.4" fill="#ff2020"/>
  <path d="M40 66q-2 10-1 18M80 66q2 10 1 18" stroke="#9a1010" stroke-width="2" fill="none"/>
  <path d="M22 70q38 18 76 0l-8 28q-30 14-60 0z" fill="#f6b090" stroke="#0a1450" stroke-width="1.5"/>
  <path d="M30 80q30 14 60 0l-4 12q-26 10-52 0z" fill="#3a0a10"/>
  <path d="M34 82l3 10 3-9 3 11 3-10 3 11 3-11 3 11 3-11 3 11 3-10 3 11 3-9 3 10 3-8" fill="none" stroke="#e8dc9a" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="60" cy="68" r="4" fill="#fff" stroke="#000" stroke-width="1.5"/>
  <path d="M44 120q16 12 32 0l12 20H32z" fill="#2349d6" stroke="#0a1450" stroke-width="2"/>
  <ellipse cx="22" cy="124" rx="12" ry="10" fill="#f4f4f4" stroke="#222" stroke-width="1.5"/><ellipse cx="98" cy="124" rx="12" ry="10" fill="#f4f4f4" stroke="#222" stroke-width="1.5"/>`);

// Portrait de La Moisissure : pièce jaune des Backrooms + créature de fils noirs
PORTRAITS.mold = port(`
  <rect width="120" height="140" fill="#a89a2c"/><rect y="96" width="120" height="44" fill="#8c7f22"/>
  <path d="M0 96L18 70H102L120 96z" fill="#bfb034"/><rect x="8" y="14" width="20" height="26" fill="#2a2608"/><rect x="50" y="14" width="20" height="26" fill="#2a2608"/><rect x="92" y="14" width="20" height="26" fill="#2a2608"/>
  <ellipse cx="60" cy="122" rx="40" ry="9" fill="#1c1a08" opacity=".8"/>
  <g fill="none" stroke="#050505" stroke-width="2.4" stroke-linecap="round">
    <path d="M60 52L26 124M60 52L60 126M60 52L94 124"/><path d="M26 124l-8 6M26 124l-2 8M26 124l6 7M94 124l8 6M94 124l2 8M94 124l-6 7M60 126l-4 7M60 126l4 7"/>
    <path d="M60 52q-6 22-24 36M60 52q8 20 26 32" stroke-width="1.6"/>
  </g>
  <g fill="none" stroke="#050505" stroke-width="3.2" stroke-linecap="round"><path d="M44 36q4-16 22-12t8 18-24 6-10-14q6-10 20-6"/><path d="M50 30q14-8 20 4t-12 14-14-10"/><circle cx="60" cy="38" r="12"/></g>`);
