// Réglages + carte. Tout est déterministe (aléa à graine) : la carte est identique pour tous les joueurs.
export const CFG = {
  maxPlayers: 5, tickRate: 20, bounds: 64, playerRadius: 0.4,
  // Vitesses (m/s) : le sprint des survivants = la vitesse de base des tueurs (5,5) ; endurance ≈ 8 s de sprint
  walkSpeed: 4.0, sprintSpeed: 5.5, crawlSpeed: 1.3, ghostSpeed: 11, killerRadius: 0.55,
  stamMax: 180, stamDrain: 22, stamRegen: 18, stamDelay: 1.0, stamResume: 30,
  genTimeA: 70, hookTime: 60, unhookTime: 1.6,
  gensDisabled: 2,                     // générateurs « hors service » au départ (réactivables par Alex la Constructrice) ; 0 = aucun
  gensNeeded: 5,                       // générateurs à réparer pour ouvrir les portes (il y en a plus sur la carte)
  interactRange: 2.2, pieceRange: 1.8, deliverRange: 2.6, pageRange: 1.9, exitRadius: 2.6,
  terrorRadius: 24, seeDist: 30, seeCos: 0.57,
  tpTime: 1.4, illusionLife: 45, laughTime: 5, laughRange: 25, invisTime: 5,
  dashTime: 0.38, dashSpeed: 21, micSpeed: 26, micRange: 28,
  stalkRange: 20, stalkLevels: [0, 15, 40, 75, 120],
  fogSurvivor: 0.066, fogKiller: 0.036,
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

// ---------------------------------------------------------------------------
// Bâtiments : de vrais murs (collisions) avec portes, cloisons intérieures, sol, toit et mobilier.
// Repère local d'un bâtiment : x vers l'est (+), z vers le sud (+). Côtés : N (z<0), S (z>0), W (x<0), E (x>0).
// ---------------------------------------------------------------------------
const T = 0.4, TI = 0.3, DOOR = 1.9, DOOR_H = 2.4;
const buildings = [];   // [x, z, w, d, h, couleur murs, couleur toit]  (boîte englobante)
const bwalls = [];      // [x, z, w, d, h, couleur]   murs (collision + rendu)
const lintels = [];     // [x, z, w, d, y0, y1, couleur]   linteaux au-dessus des portes (rendu seul)
const floors = [];      // [x, z, w, d, couleur]
const windows = [];     // [x, y, z, rotY]
const furn = [];        // [x, z, w, d, h, couleur]   mobilier (collision + rendu)
const doors = [];       // { x, z, nx, nz }  portes extérieures (pour dégager les abords)
const pageSpots = [];   // faces de mur où une page peut être collée (extérieur ET intérieur)

// Découpe le segment [from, to] en retirant les ouvertures [centre, largeur]
function cut(from, to, gaps) {
  const out = []; let a = from;
  for (const [c, w] of [...gaps].sort((p, q) => p[0] - q[0])) {
    const g0 = c - w / 2, g1 = c + w / 2;
    if (g0 > a) out.push([a, g0]);
    a = Math.max(a, g1);
  }
  if (to > a) out.push([a, to]);
  return out;
}

function building({ x, z, w, d, h = 3.6, wc, rc, fc = 0x2b241d, doors: ds = [], inner = [], furn: fs = [] }) {
  const bi = buildings.length, hw = w / 2, hd = d / 2;
  buildings.push([x, z, w, d, h, wc, rc]);
  floors.push([x, z, w, d, fc]);

  // axis 'h' : mur le long de x, à z = c ; axis 'v' : mur le long de z, à x = c (coordonnées locales)
  const run = (axis, c, from, to, gaps, thick, out) => {
    for (const [g, gw] of gaps) {
      lintels.push(axis === 'h' ? [x + g, z + c, gw, thick, DOOR_H, h, wc] : [x + c, z + g, thick, gw, DOOR_H, h, wc]);
      if (out) doors.push(axis === 'h' ? { x: x + g, z: z + c, nx: 0, nz: out } : { x: x + c, z: z + g, nx: out, nz: 0 });
    }
    for (const [a, e] of cut(from, to, gaps)) {
      const mid = (a + e) / 2, len = e - a;
      bwalls.push(axis === 'h' ? [x + mid, z + c, len, thick, h, wc] : [x + c, z + mid, thick, len, h, wc]);
      if (!out) continue;
      // pages (extérieur + intérieur) et fenêtres, sur les tronçons assez larges (hors recouvrement des coins)
      const lo = Math.max(a, -(axis === 'h' ? hw : hd) + T / 2), hi = Math.min(e, (axis === 'h' ? hw : hd) - T / 2);
      const L = hi - lo, m = (lo + hi) / 2;
      if (L < 1.8) continue;
      const P = (off, dn) => (axis === 'h'
        ? { x: x + off, z: z + c + out * dn, nx: 0, nz: out * Math.sign(dn) }
        : { x: x + c + out * dn, z: z + off, nx: out * Math.sign(dn), nz: 0 });
      pageSpots.push({ ...P(m, T / 2), b: bi }, { ...P(m, -T / 2), b: bi });
      if (L >= 4.4) {
        const o = Math.max(1.3, L * 0.3);
        for (const off of [m - o, m + o]) for (const dn of [T / 2 + 0.03, -(T / 2 + 0.03)]) {
          const p = P(off, dn);
          windows.push([p.x, h * 0.6, p.z, Math.atan2(p.nx, p.nz)]);
        }
      }
    }
  };
  const side = (s) => ds.filter(([k]) => k === s).map(([, o, wd = DOOR]) => [o, wd]);
  run('h', -hd, -hw - T / 2, hw + T / 2, side('N'), T, -1);
  run('h', hd, -hw - T / 2, hw + T / 2, side('S'), T, 1);
  run('v', -hw, -hd - T / 2, hd + T / 2, side('W'), T, -1);
  run('v', hw, -hd - T / 2, hd + T / 2, side('E'), T, 1);
  for (const p of inner) run(p.a, p.c, p.from, p.to, p.gaps || [], TI, 0);
  for (const [lx, lz, fw, fd, fh, fc2] of fs) furn.push([x + lx, z + lz, fw, fd, fh, fc2]);
  return { x, z };
}
const at = (b, lx, lz) => [b.x + lx, b.z + lz];

// --- Les 12 bâtiments ---
const B0 = building({ x: -42, z: -42, w: 14, d: 10, h: 3.6, wc: 0x6d5a45, rc: 0x3b2a22,   // maison, 2 pièces
  doors: [['S', -4], ['N', 4]], inner: [{ a: 'v', c: 1.5, from: -5, to: 5, gaps: [[-0.5, DOOR]] }],
  furn: [[-2.5, 2, 2, 1, 0.9, 0x5a4630], [5.6, -1.5, 1, 3, 1.8, 0x4a3b2a]] });
const B1 = building({ x: 24, z: -42, w: 16, d: 12, h: 4.2, wc: 0x55606b, rc: 0x2b2f36,    // entrepôt
  doors: [['W', 0, 3], ['E', -3, 3], ['S', 5]],
  inner: [{ a: 'v', c: -2, from: -6.2, to: -1.5 }, { a: 'v', c: 3, from: 1.5, to: 6.2 }],
  furn: [[-5.5, -3.5, 1.4, 1.4, 1.4, 0x7a5a36], [6.2, -4, 1.2, 1.2, 1.2, 0x7a5a36], [6.8, 3.2, 1.6, 1.6, 1.0, 0x6a4a2e]] });
const B2 = building({ x: 48, z: -48, w: 8, d: 8, h: 3.4, wc: 0x4a5f55, rc: 0x25312c,     // cabane
  doors: [['W', 1]], furn: [[2.5, -2.6, 1.2, 2.4, 1.6, 0x4a3b2a]] });
const B3 = building({ x: -22, z: -24, w: 10, d: 8, h: 3.6, wc: 0x6b4a4a, rc: 0x2d1e1e,    // maison, 2 pièces
  doors: [['S', 0], ['E', -1.5]], inner: [{ a: 'h', c: 0.5, from: -5, to: 5, gaps: [[-2.5, DOOR]] }],
  furn: [[3.2, -2.8, 1.2, 1.4, 1.0, 0x5a4630], [-3.2, 2.5, 1.6, 0.8, 0.9, 0x5a4630]] });
const B4 = building({ x: 4, z: -24, w: 10, d: 8, h: 3.6, wc: 0x5e5a4c, rc: 0x2f2c24,      // petite maison, 3 portes
  doors: [['N', -2], ['S', 3], ['W', 0]], inner: [{ a: 'v', c: 1, from: -4, to: 4, gaps: [[1.5, DOOR]] }],
  furn: [[3.6, -2.4, 1.6, 1.0, 0.9, 0x5a4630]] });
const B5 = building({ x: 44, z: -20, w: 10, d: 14, h: 4, wc: 0x4c4a63, rc: 0x25243a,       // tour, 3 niveaux de pièces
  doors: [['W', 0], ['S', -2], ['N', 2]],
  inner: [{ a: 'h', c: -1.5, from: -5, to: 5, gaps: [[-1.5, DOOR]] }, { a: 'h', c: 3.5, from: -5, to: 5, gaps: [[2, DOOR]] }],
  furn: [[2.5, 5.2, 2.4, 1.0, 0.9, 0x5a4630], [-2.8, -5.3, 1.2, 1.2, 1.2, 0x7a5a36]] });
const B6 = building({ x: -46, z: 2, w: 12, d: 12, h: 4.2, wc: 0x5b5148, rc: 0x2a241f,      // grande maison
  doors: [['E', -3], ['N', 2], ['S', -3]],
  inner: [{ a: 'v', c: -1.5, from: -6, to: 6, gaps: [[3, DOOR]] }, { a: 'h', c: 1, from: -6, to: -1.5, gaps: [[-4, DOOR]] }],
  furn: [[3.5, 3.8, 2.4, 1.2, 0.9, 0x5a4630], [4.6, -3.8, 1.2, 1.2, 1.2, 0x7a5a36]] });
const B7 = building({ x: -22, z: 22, w: 14, d: 8, h: 3.6, wc: 0x7a5a3a, rc: 0x3a2a1a,     // grange
  doors: [['N', -4], ['S', 4]], inner: [{ a: 'v', c: -1.5, from: -4, to: 4, gaps: [[0, DOOR]] }],
  furn: [[4.5, 0.4, 2, 2, 1.2, 0x8a7a3a], [-5, -1.6, 1.6, 1.6, 1.2, 0x8a7a3a]] });
const B8 = building({ x: 22, z: 24, w: 12, d: 10, h: 4, wc: 0x5a6a5c, rc: 0x28332b,        // maison, 2 pièces
  doors: [['W', -2], ['N', 3], ['E', 1]], inner: [{ a: 'h', c: 0, from: -6, to: 6, gaps: [[-2, DOOR], [3.5, DOOR]] }],
  furn: [[3.6, 3.4, 2.2, 1.0, 0.9, 0x5a4630], [-4.4, -3.6, 1.2, 1.2, 1.2, 0x7a5a36]] });
const B9 = building({ x: -46, z: 46, w: 9, d: 9, h: 3.4, wc: 0x66584a, rc: 0x2c231c,       // cabane
  doors: [['E', 0]], furn: [[-2.4, -2.2, 1.2, 2.6, 1.7, 0x4a3b2a]] });
const B10 = building({ x: 28, z: 46, w: 10, d: 10, h: 3.8, wc: 0x6a5a6a, rc: 0x2e2530,     // maison, 2 pièces
  doors: [['W', -2], ['N', 2]], inner: [{ a: 'v', c: 0.5, from: -5, to: 5, gaps: [[-2, DOOR]] }],
  furn: [[3.2, 2.8, 1.8, 1.0, 0.9, 0x5a4630]] });
const B11 = building({ x: 48, z: 40, w: 12, d: 12, h: 4.2, wc: 0x5e6258, rc: 0x2a2d26,     // manoir, 4 pièces
  doors: [['W', 2], ['S', -3], ['N', 3]],
  inner: [{ a: 'h', c: -1, from: -6, to: 6, gaps: [[-2.5, DOOR], [3.5, DOOR]] }, { a: 'v', c: 0, from: -1, to: 6, gaps: [[3, DOOR]] }],
  furn: [[-3.8, -3.6, 1.6, 1.2, 0.9, 0x5a4630], [4.4, 0.5, 1.2, 1.2, 1.2, 0x7a5a36]] });

// Clôtures / murets (1,8 m) : de quoi faire des boucles de fuite entre les bâtiments
const walls = [[-12, -8, 9, 1.2], [14, -12, 1.2, 9], [16, 8, 9, 1.2], [-14, 10, 1.2, 8], [-34, -28, 1.2, 8], [36, -34, 8, 1.2],
  [56, -8, 1.2, 9], [40, 10, 8, 1.2], [-30, 30, 8, 1.2], [8, 34, 1.2, 8], [-6, -36, 9, 1.2], [-56, -26, 1.2, 9], [54, 22, 1.2, 9],
  [-8, 52, 9, 1.2], [-28, -48, 1.2, 8]];
const crates = [[-6, 4], [7, -4], [2, -16], [-26, 36], [10, 30], [34, 6], [-36, 12], [18, -6], [-50, -18], [56, 10], [-8, -30], [40, -4],
  [-24, -8], [28, -22], [-40, 28], [52, -34], [-2, 38], [30, 20], [-14, -48], [60, -50]];

// 9 générateurs sur la carte, il n'en faut que CFG.gensNeeded : 5 cachés dans des bâtiments, 4 dehors. Aucune lumière : à chercher !
const gens = [at(B0, -4.5, -2.8), at(B1, -5.5, 3.5), at(B6, -3.8, -3.2), at(B8, -3.5, 3), at(B11, 3.4, 3.6),
  [-10, -42], [56, -28], [-30, -8], [8, 40]];
const hooks = [[-26, -40], [10, -34], [34, -28], [-34, -14], [-6, 10], [36, 14], [-32, 34]];
const exits = [[-62, 0], [62, 0]];
const survivorSpawns = [[-8, -2], [8, 2], [0, -8], [0, 8]];
const killerSpawn = [0, 50];
const lamps = [[-6, -4], [8, -4], [0, 12], [-14, -2], [14, 16], [-30, -30], [30, 30], [-8, 24], [26, -6],
  [-44, -30], [40, -38], [-50, 26], [52, 28], [-4, -44], [8, 44], [-56, -8], [56, 4]];

// Retire les emplacements de pages dont le point d'appui (0,9 m devant le mur) serait coincé contre un meuble, une cloison, un générateur…
{
  const solids = [...bwalls.map(([x, z, w, d]) => [x, z, w, d]), ...furn.map(([x, z, w, d]) => [x, z, w, d]), ...walls,
    ...crates.map(([x, z]) => [x, z, 1.2, 1.2]), ...gens.map(([x, z]) => [x, z, 1.4, 1.4])];
  for (let i = pageSpots.length - 1; i >= 0; i--) {
    const p = pageSpots[i], sx = p.x + p.nx * 0.9, sz = p.z + p.nz * 0.9;
    if (solids.some(([x, z, w, d]) => Math.abs(sx - x) < w / 2 + 0.45 && Math.abs(sz - z) < d / 2 + 0.45)) pageSpots.splice(i, 1);
  }
}

const keyPts = [...gens.map((p) => [...p, 3.5]), ...hooks.map((p) => [...p, 3.5]), ...exits.map((p) => [...p, 6]),
  [0, 0, 8], [killerSpawn[0], killerSpawn[1], 4], ...crates.map((p) => [...p, 2.2]),
  ...survivorSpawns.map((p) => [...p, 3]), ...doors.map((d) => [d.x + d.nx * 2, d.z + d.nz * 2, 3.2])];
const nearRect = (x, z, r, [bx, bz, w, d]) => Math.abs(x - bx) < w / 2 + r && Math.abs(z - bz) < d / 2 + r;
function place(count, margin, minGap, extra) {
  const out = [], B = CFG.bounds;
  for (let i = 0; i < count * 40 && out.length < count; i++) {
    const x = (rnd() * 2 - 1) * (B - 2), z = (rnd() * 2 - 1) * (B - 2);
    if (buildings.some((b) => nearRect(x, z, margin + 1, b)) || walls.some((w) => nearRect(x, z, margin, w))) continue;
    if (keyPts.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + margin * 0.5)) continue;
    if (out.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < minGap)) continue;
    if (extra && extra.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < minGap)) continue;
    out.push([x, z, rnd()]);
  }
  return out;
}
const trees = place(160, 0.8, 3.2);
const rocks = place(40, 0.8, 2.4, trees);

export const MAP = {
  buildings, bwalls, lintels, floors, windows, furn, doors,
  walls, crates, trees, rocks, lamps, gens, hooks, exits, survivorSpawns, killerSpawn, pageSpots,
};

// La Moisissure (tueur « corruption des Backrooms ») : tout l'équilibrage est ici.
export const MOLD = {
  levels: [20, 45, 70],            // seuils (%) des niveaux 2, 3, 4 ; à 100 % : forme de monstre (niveau 5)
  baseRate: 0.28, patchRate: 0.07, hookRate: 0.10,   // gain de corruption (%/s) : de base, par tache, par survivant accroché/mort
  genDrop: 6, cleanDrop: 6, cleanTime: 5,            // les survivants la freinent : générateur fini (−6 %), tache purgée (−6 %, E maintenu 5 s)
  patchMax: [2, 3, 4, 5, 6], patchGrow: 0.08, patchSlow: 0.88, patchGenRate: 0.6,
  entMax: [1, 2, 3, 4, 4], entLife: 45, entSpeed: 4.6, entWander: 2.0, entCd: 3, entRange: 24,
  posTime: { entity: 25, corpse: 35 }, posCd: 20,    // durée d'une possession / délai avant la suivante
  monsterTime: 90, monsterResetCorr: 60,             // la forme finale dure 90 s, puis la corruption retombe à 60 %
};
