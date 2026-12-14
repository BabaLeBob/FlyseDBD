// Réglages + carte. Tout est déterministe (aléa à graine) : la carte est identique pour tous les joueurs.
export const CFG = {
  maxPlayers: 5, tickRate: 20, bounds: 36, playerRadius: 0.4,
  walkSpeed: 3.2, sprintSpeed: 4.6, crawlSpeed: 1.0, ghostSpeed: 9,
  stamMax: 100, stamDrain: 22, stamRegen: 14, stamDelay: 1.1, stamResume: 25,
  genTimeA: 70, hookTime: 60, unhookTime: 1.6,
  interactRange: 2.2, pieceRange: 1.8, deliverRange: 2.6, pageRange: 1.9, exitRadius: 2.6,
  terrorRadius: 24, seeDist: 30, seeCos: 0.57,
  tpTime: 1.4, illusionLife: 45, laughTime: 5, laughRange: 25, invisTime: 5,
  dashTime: 0.38, dashSpeed: 18, micSpeed: 22, micRange: 24,
  stalkRange: 20, stalkLevels: [0, 15, 40, 75, 120],
  fogSurvivor: 0.052, fogKiller: 0.036,
};

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry(20241213);

// [x, z, largeur, profondeur, hauteur, couleur murs, couleur toit]
const buildings = [
  [-20, -8, 9, 7, 4, 0x6d5a45, 0x3b2a22],
  [16, -18, 8, 8, 4.5, 0x55606b, 0x2b2f36],
  [-2, -24, 10, 6, 3.5, 0x6b4a4a, 0x2d1e1e],
  [22, 6, 7, 10, 4, 0x4a5f55, 0x25312c],
  [-18, 18, 9, 8, 4.5, 0x5e5a4c, 0x2f2c24],
  [8, 14, 8, 6, 3.5, 0x4c4a63, 0x25243a],
];
const walls = [[-8, -14, 8, 1.2], [4, -10, 1.2, 8], [10, 0, 6, 1.2], [-12, 12, 1.2, 8],
  [-30, -14, 6, 1.2], [30, -8, 1.2, 8], [28, 24, 8, 1.2]];
const crates = [[-6, 2], [6, 6], [0, -16], [-14, 28], [14, 26], [30, 12], [-30, 12], [18, -4]];
const gens = [[-24, -22], [22, -26], [-10, 6], [26, 14], [-26, 24]];
const hooks = [[-12, -12], [14, -9], [2, 22], [-22, 3]];
const exits = [[-34, 0], [34, 0]];
const survivorSpawns = [[-3, 0], [-1, 0], [1, 0], [3, 0]];
const killerSpawn = [0, 28];
const lamps = [[-6, -4], [8, -4], [0, 12], [-14, -2], [14, 16], [-30, -30], [30, 30], [-8, 24], [26, -6]];

// Pages (Slenderman) : une par face de bâtiment possible, 4 choisies par l'hôte
const pageSpots = [];
buildings.forEach(([x, z, w, d], b) => {
  pageSpots.push({ x, z: z + d / 2, nx: 0, nz: 1, b }, { x, z: z - d / 2, nx: 0, nz: -1, b },
    { x: x + w / 2, z, nx: 1, nz: 0, b }, { x: x - w / 2, z, nx: -1, nz: 0, b });
});

const keyPts = [...gens.map((p) => [...p, 3.5]), ...hooks.map((p) => [...p, 3.5]), ...exits.map((p) => [...p, 6]),
  [0, 0, 7], [killerSpawn[0], killerSpawn[1], 4], ...crates.map((p) => [...p, 2.2])];
const nearRect = (x, z, r, [bx, bz, w, d]) => Math.abs(x - bx) < w / 2 + r && Math.abs(z - bz) < d / 2 + r;
function place(count, margin, minGap, extra) {
  const out = [], B = CFG.bounds;
  for (let i = 0; i < 900 && out.length < count; i++) {
    const x = (rnd() * 2 - 1) * (B - 2), z = (rnd() * 2 - 1) * (B - 2);
    if (buildings.some((b) => nearRect(x, z, margin + 1, b)) || walls.some((w) => nearRect(x, z, margin, w))) continue;
    if (keyPts.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + margin * 0.5)) continue;
    if (out.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < minGap)) continue;
    if (extra && extra.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < minGap)) continue;
    out.push([x, z, rnd()]);
  }
  return out;
}
const trees = place(44, 0.8, 3.0);
const rocks = place(16, 0.8, 2.2, trees);

export const MAP = {
  buildings, walls, crates, trees, rocks, lamps, gens, hooks, exits, survivorSpawns, killerSpawn, pageSpots,
};
