// Réglages du jeu : modifie ces valeurs pour équilibrer la partie.
export const CFG = {
  maxPlayers: 5,        // 1 tueur + 4 survivants
  tickRate: 20,         // mises à jour réseau / seconde
  bounds: 30,           // la map va de -30 à +30
  playerRadius: 0.4,
  survivorSpeed: 4.0,
  killerSpeed: 4.6,
  crawlSpeed: 1.0,
  ghostSpeed: 9,        // spectateur (mort / échappé)
  genRepairTime: 60,    // secondes pour un survivant seul
  hookTime: 60,         // secondes avant la mort sur le crochet
  unhookTime: 1.6,
  attackRange: 2.4,
  attackCone: 0.3,      // 1 = pile devant, 0 = 90°
  attackHitCd: 2.0,
  attackMissCd: 1.0,
  interactRange: 2.2,
  exitRadius: 2.6,
};

// Map fixe (identique pour tous les joueurs). Murs : [x, z, largeur, profondeur]
export const MAP = {
  walls: [
    [-15, -12, 8, 1.2], [-19, -8, 1.2, 8],
    [12, -15, 1.2, 9], [16, -11, 8, 1.2],
    [-6, -22, 10, 1.2], [8, -24, 1.2, 6],
    [-10, 10, 1.2, 10], [-6, 15, 8, 1.2],
    [10, 8, 8, 1.2], [14, 12, 1.2, 8],
    [22, -2, 1.2, 10], [-24, -3, 6, 1.2],
    [6, -3, 3, 3], [-2, -8, 3, 3], [-20, 14, 3, 3], [20, 22, 3, 3], [24, -14, 3, 3],
  ],
  gens: [[-20, -18], [18, -22], [-8, 5], [22, 12], [-22, 20]],
  hooks: [[-10, -10], [12, -8], [0, 18], [-18, 2]],
  exits: [[-28, 0], [28, 0]],
  survivorSpawns: [[-3, 0], [-1, 0], [1, 0], [3, 0]],
  killerSpawn: [0, 24],
};
