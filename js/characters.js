// Survivants jouables. Chaque personnage a 3 capacités PRINCIPALES uniques (1 débloquée au départ)
// et 6 capacités SECONDAIRES qui, une fois débloquées, peuvent être équipées par TOUS les survivants.
// Le niveau d'un personnage monte en jouant avec lui (XP gagnée à la fin de chaque partie).
export const XP_LEVELS = [0, 150, 400, 750, 1200, 1800, 2500, 3400, 4500, 6000];   // XP cumulée pour atteindre le niveau 1…10
export const MAX_LEVEL = XP_LEVELS.length;

const m = (id, name, lvl, desc) => ({ id, name, lvl, desc });
export const SURVIVORS = {
  human: { id: 'human', name: 'Survivant', from: 'Humain générique', blurb: 'Le survivant de base : compétences principales classiques, pas de niveau.', color: 0x6f7a6a },
  alex: {
    id: 'alex', name: 'Alex', from: 'Minecraft', color: 0x5f7f55,
    blurb: 'Débrouillarde : potions, pièges et un chat fidèle.',
    mains: [
      m('totem', 'Totem d\'Immortalité', 1, 'Accroché à un crochet, F : tu te libères (une fois par partie). Gros bruit : le tueur te voit à travers les murs pendant 6 s.'),
      m('cat', 'Amie des Félins', 3, 'Un chat t\'accompagne puis se promène au hasard. Il miaule et s\'enfuit s\'il voit le tueur (les survivants proches l\'entendent). Si le tueur le tue, il est mort pour la partie.'),
      m('builder', 'Constructrice', 6, 'F, une fois par partie : près d\'un générateur hors service, il redevient réparable… mais un autre générateur réparable devient hors service.'),
    ],
    subs: [
      m('speedpot', 'Potion de vitesse', 2, '+6 % de vitesse en sprint.'),
      m('regenpot', 'Potion de régénération', 4, 'Blessé et pas touché pendant 90 s : tu guéris tout seul.'),
      m('firework', 'Feu d\'artifice', 5, 'Touche de l\'emplacement : pose-le sur un générateur non réparé (1 toutes les 2 min). Si le tueur passe à moins de 8 m, il explose : tous les survivants voient le tueur 4 s.'),
      m('badomen', 'Mauvais présage', 7, 'Le tueur te voit en surbrillance à moins de 22 m, mais tu répares les générateurs 30 % plus vite.'),
      m('tnt', 'Bloc de TNT', 8, 'Piège un générateur (1 par partie). Le tueur à moins de 5 m déclenche l\'explosion : il est étourdi 2 s, tu es révélé 4 s, et blessé si tu es à moins de 4 m.'),
      m('milk', 'Lait de vache', 10, 'Efface les effets négatifs (aura révélée) et facilite les skill checks pendant 8 s ; 6 s sans percevoir les auras de générateurs. Recharge 90 s.'),
    ],
  },
  guard: {
    id: 'guard', name: 'Gardien de nuit', from: 'Five Nights at Freddy\'s', color: 0x4a4d6a,
    blurb: 'Surveille la carte, brouille le tueur, gère sa batterie.',
    mains: [
      m('monitor', 'Moniteur de surveillance', 1, '3 caméras sont fixées sur des murs de la carte. F : ouvre le moniteur (1-3 pour changer de caméra). Batterie limitée : environ 30 s.'),
      m('mask', 'Masque d\'animatronique', 3, 'F : masque pendant 5 s (recharge 40 s). Le tueur ne te voit plus à plus de 7 m et ton aura est brouillée, mais tu ne peux ni sprinter ni réparer et ta vue se réduit à deux fentes.'),
      m('alarm', 'Réveil de 5h59', 6, 'Quand il ne reste plus qu\'un générateur à réparer : +60 % de vitesse de réparation, mais le réveil te révèle 3 s au tueur (toutes les 25 s).'),
    ],
    subs: [
      m('decoy', 'Audio leurre', 2, 'Touche de l\'emplacement : rire sur le générateur le plus proche (30 m) : le tueur y perçoit une présence pendant 8 s. Ton appareil bipe à courte portée. Recharge 45 s.'),
      m('battery', 'Batterie de secours', 4, 'Terminer un générateur (à moins de 8 m) restaure 35 % de batterie.'),
      m('musicbox', 'Boîte à musique', 5, 'Tant que tu ne rates aucun skill check, tes bruits de réparation ne s\'entendent qu\'à 13 m au lieu de 22 m. Un raté déclenche une alerte amplifiée (8 s).'),
      m('endservice', 'Fin de service', 7, 'Quand les portes s\'ouvrent : +25 % de vitesse pour rejoindre la sortie, mais tu perds ta batterie et toutes tes capacités.'),
      m('torch', 'Lampe torche halogène', 8, 'Touche de l\'emplacement : allume / éteint une lampe qui éclaire devant toi et réduit un peu la brume.'),
      m('steelnerves', 'Nerfs d\'acier', 10, 'Blessé, tes gémissements (entendus à 16 m par le tueur) sont étouffés quand il est dans ton rayon de terreur mais ne te voit pas.'),
    ],
  },
  tails: {
    id: 'tails', name: 'Tails', from: 'Sonic', color: 0x9a7040,
    blurb: 'Rapide et bricoleur : gadgets, scanner et boucliers.',
    mains: [
      m('tailsdash', 'Propulsion double queue', 1, 'F : ruée de 6 m (recharge 25 s), suivie de 2 s d\'essoufflement (lent, pas de sprint).'),
      m('miles', 'Miles Electric', 3, 'F : scan de 6 s (batterie pleine requise, tu restes immobile) : auras des survivants blessés et du générateur le plus avancé.'),
      m('gadget', 'Gadget de soutien', 6, 'F : pose un gadget près d\'un générateur : +25 % de vitesse de réparation pour tous à moins de 7 m pendant 20 s. Le tueur le détruit d\'un coup. Recharge 60 s.'),
    ],
    subs: [
      m('rings', 'Anneaux d\'or', 2, '3 anneaux. Un coup qui t\'aurait mis à terre les fait tous sauter (bruit métallique) et te donne un bref boost de vitesse. Sans anneaux : inactif.'),
      m('wrench', 'Clé à molette de génie', 4, 'Skill check parfait : +7 % au lieu de +4 %, mais un raté fait jaillir des étincelles : le tueur te voit 3 s.'),
      m('chaos', 'Détecteur de Chaos', 5, 'Plus tu es près d\'un générateur presque fini (≥ 70 %) ou d\'une porte ouverte, plus tôt tu perçois le rayon de terreur (jusqu\'à +14 m).'),
      m('shoes', 'Chaussures de vitesse', 7, '12 s sans être poursuivi ni blessé : +8 % de vitesse de course jusqu\'au prochain coup (qui fait tinter les chaussures).'),
      m('scanner', 'Scanner d\'énergie', 8, 'Quand tu commences à réparer : l\'aura du générateur le plus proche (autre que le tien) est visible 4 s. Bip d\'alerte si le tueur passe à moins de 12 m.'),
      m('magshield', 'Bouclier magnétique', 10, 'Le ralentissement qui suit un coup du tueur est deux fois plus court, mais tes pas attirent des bruits de métal (entendus à 10 m).'),
    ],
  },
};
for (const c of Object.values(SURVIVORS)) { for (const p of [...(c.mains || []), ...(c.subs || [])]) p.char = c.id; }
export const CHAR_IDS = Object.keys(SURVIVORS);
