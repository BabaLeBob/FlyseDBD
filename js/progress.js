// Progression des personnages (niveau / XP), mémorisée dans le navigateur de chaque joueur.
import { SURVIVORS, XP_LEVELS, MAX_LEVEL } from './characters.js';

const KEY = 'dbdlite-prog';
const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

export function load() {
  try { const p = JSON.parse(store().getItem(KEY) || '{}'); return { xp: p.xp || {}, all: !!p.all }; } catch (e) { return { xp: {}, all: false }; }
}
export function save(p) { try { store().setItem(KEY, JSON.stringify(p)); } catch (e) { /* stockage indisponible */ } }

export const levelOf = (xp) => { let l = 1; XP_LEVELS.forEach((t, i) => { if (xp >= t) l = i + 1; }); return l; };
// Niveau affiché d'un personnage ('human' n'en a pas)
export const charLevel = (p, ch) => (ch === 'human' ? 0 : p.all ? MAX_LEVEL : levelOf(p.xp[ch] || 0));
export function levelInfo(p, ch) {
  const xp = p.xp[ch] || 0, level = levelOf(xp);
  const base = XP_LEVELS[level - 1], next = XP_LEVELS[level];
  return { xp, level, max: level >= MAX_LEVEL, pct: next ? Math.round(((xp - base) / (next - base)) * 100) : 100, toNext: next ? next - xp : 0 };
}

// Identifiants de toutes les capacités de personnage actuellement débloquées
export function unlocked(p) {
  const set = new Set();
  for (const c of Object.values(SURVIVORS)) {
    const lvl = charLevel(p, c.id);
    for (const a of [...(c.mains || []), ...(c.subs || [])]) if (p.all || a.lvl <= lvl) set.add(a.id);
  }
  return set;
}

// Ajoute de l'XP ; renvoie { before, after, gained: [capacités débloquées] }
export function addXp(ch, amount) {
  const p = load();
  if (!SURVIVORS[ch] || ch === 'human' || !(amount > 0)) return { before: 1, after: 1, gained: [], xp: 0 };
  const before = levelOf(p.xp[ch] || 0), had = unlocked({ ...p, all: false });
  p.xp[ch] = (p.xp[ch] || 0) + Math.round(amount);
  save(p);
  const after = levelOf(p.xp[ch]), now = unlocked({ ...p, all: false });
  const gained = [...now].filter((id) => !had.has(id));
  return { before, after, gained, xp: p.xp[ch] };
}
