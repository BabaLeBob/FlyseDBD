// Compétences (perks). Les ids sont uniques : la logique est dans sim.js (hôte) et main.js (client).
export const SURV_MAIN = [
  { id: 'adrenaline', name: 'Adrénaline', desc: 'Quand les portes s\'ouvrent : soin complet et sprint infini pendant 6 s.' },
  { id: 'deadhard', name: 'Dur à cuire', desc: 'F : ruée de 4 m, invulnérable 0,5 s (recharge 45 s).' },
  { id: 'lithe', name: 'Sursaut', desc: 'Quand le tueur te touche : +40 % de vitesse pendant 3 s.' },
  { id: 'decisive', name: 'Frappe décisive', desc: 'Une fois par partie, F quand le tueur te porte : tu t\'échappes et il est étourdi 3 s.' },
  { id: 'smokebomb', name: 'Bombe fumigène', desc: 'F : nuage de fumée de 4 m de rayon pendant 6 s : le tueur ne voit plus les survivants dedans, et personne n\'y voit à travers (recharge 60 s).' },
  { id: 'medkit', name: 'Trousse de soin', desc: 'F, une fois par partie : te soigne immédiatement d\'une blessure.' },
];
export const SURV_SUB = [
  { id: 'selfcare', name: 'Régénération', desc: 'Blessé et pas touché pendant 90 s : tu guéris tout seul.' },
  { id: 'quickgen', name: 'Mécano', desc: '+25 % d\'efficacité sur les générateurs (skill check et précision).' },
  { id: 'fleet', name: 'Pied léger', desc: 'Le sprint consomme 35 % d\'endurance en moins et elle revient plus vite.' },
  { id: 'observer', name: 'Vigilance', desc: 'Tu vois le tueur à travers les murs à moins de 20 m.' },
  { id: 'bond', name: 'Esprit d\'équipe', desc: 'Tu vois tes coéquipiers à travers les murs à moins de 30 m.' },
  { id: 'unhooker', name: 'Sauveteur', desc: 'Tu décroches deux fois plus vite.' },
  { id: 'tough', name: 'Résistant', desc: '+30 s avant de mourir sur le crochet.' },
  { id: 'lucky', name: 'Chanceux', desc: 'Les zones de réussite des skill checks sont 50 % plus grandes.' },
  { id: 'endurant', name: 'Endurant', desc: 'Ta réserve d\'endurance est 40 % plus grande.' },
  { id: 'blueprint', name: 'Plan de la carte', desc: 'Au début de la partie, les générateurs à réparer sont visibles pendant 8 s.' },
  { id: 'solidarity', name: 'Solidarité', desc: 'Un survivant que tu décroches est complètement soigné.' },
];
export const KILLER_PERKS = [
  { id: 'tracker', name: 'Pisteur', desc: 'Les survivants qui sprintent laissent des traces rouges (5 s).' },
  { id: 'surveil', name: 'Surveillance', desc: 'Tu vois, même à travers les murs, les générateurs déjà entamés.' },
  { id: 'brute', name: 'Force brute', desc: 'Délai après un coup réussi réduit de 25 %.' },
  { id: 'frenzy', name: 'Frénésie', desc: '+12 % de vitesse pendant 6 s après avoir accroché un survivant.' },
  { id: 'cruel', name: 'Cruauté', desc: 'Les survivants accrochés meurent 25 % plus vite.' },
  { id: 'reveal', name: 'Cri de douleur', desc: 'Un survivant que tu blesses est visible à travers les murs pendant 4 s.' },
  { id: 'endgame', name: 'Fin de partie', desc: '+6 % de vitesse quand les portes sont ouvertes.' },
  { id: 'hunter', name: 'Chasseur', desc: '+3 % de vitesse par survivant blessé, à terre ou accroché (jusqu\'à +12 %).' },
  { id: 'decay', name: 'Dégradation', desc: 'Les générateurs entamés mais que personne ne répare perdent 0,25 % par seconde.' },
  { id: 'nomercy', name: 'Sans pitié', desc: 'Quand tu accroches un survivant, tous les autres sont révélés pendant 4 s.' },
];

import { SURVIVORS } from './characters.js';

export const SURV_MAIN_BY_CHAR = (ch) => (ch === 'human' || !SURVIVORS[ch] ? SURV_MAIN : SURVIVORS[ch].mains);
export const CHAR_SUBS = Object.values(SURVIVORS).flatMap((c) => c.subs || []);
export const ALL_SUBS = [...SURV_SUB, ...CHAR_SUBS];
export const findPerk = (id) => [...SURV_MAIN, ...Object.values(SURVIVORS).flatMap((c) => c.mains || []), ...ALL_SUBS, ...KILLER_PERKS].find((p) => p.id === id);

const ids = (l) => new Set(l.map((p) => p.id));
const SUB = ids(ALL_SUBS), KP = ids(KILLER_PERKS);
export const KILLER_IDS = ['slender', 'herobrine', 'freddy', 'sonic', 'mold'];

// Nettoie un équipement reçu du réseau (jamais de confiance) → { kt, kp[], ch, sm, ss[] }
// (les niveaux / déblocages sont gérés côté joueur : jeu entre amis, pas d'anti-triche)
export function cleanLoadout(lo) {
  lo = lo && typeof lo === 'object' ? lo : {};
  const ch = SURVIVORS[lo.ch] ? lo.ch : 'human';
  const uniq = (arr, ok, max) => [...new Set(Array.isArray(arr) ? arr : [])].filter((x) => ok.has(x)).slice(0, max);
  return {
    kt: KILLER_IDS.includes(lo.kt) ? lo.kt : 'slender',
    kp: uniq(lo.kp, KP, 3),
    ch,
    sm: ids(SURV_MAIN_BY_CHAR(ch)).has(lo.sm) ? lo.sm : '',
    ss: uniq(lo.ss, SUB, 3),
  };
}
