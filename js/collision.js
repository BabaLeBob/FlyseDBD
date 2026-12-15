import { CFG, MAP } from './config.js';
import { clamp } from './util.js';

const box = (x, z, w, d) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
export const COLLIDERS = [
  ...MAP.walls.map(([x, z, w, d]) => box(x, z, w, d)),
  ...MAP.bwalls.map(([x, z, w, d]) => box(x, z, w, d)),
  ...MAP.furn.map(([x, z, w, d]) => box(x, z, w, d)),
  ...MAP.crates.map(([x, z]) => box(x, z, 1.2, 1.2)),
  ...MAP.trees.map(([x, z]) => box(x, z, 0.6, 0.6)),
  ...MAP.rocks.map(([x, z, k]) => box(x, z, 1 + k * 0.6, 1 + k * 0.6)),
  ...MAP.gens.map(([x, z]) => box(x, z, 1.4, 1.4)),
];

// Pousse un cercle (p.x, p.z, rayon r) hors des boîtes. Modifie p.
export function resolve(p, r) {
  for (let it = 0; it < 2; it++) {
    for (const b of COLLIDERS) {
      if (p.x < b.minX - r || p.x > b.maxX + r || p.z < b.minZ - r || p.z > b.maxZ + r) continue;
      const cx = clamp(p.x, b.minX, b.maxX), cz = clamp(p.z, b.minZ, b.maxZ);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2), push = r - d;
        p.x += (dx / d) * push; p.z += (dz / d) * push;
      } else {
        const l = p.x - b.minX, rr = b.maxX - p.x, t = p.z - b.minZ, bt = b.maxZ - p.z;
        const m = Math.min(l, rr, t, bt);
        if (m === l) p.x = b.minX - r; else if (m === rr) p.x = b.maxX + r;
        else if (m === t) p.z = b.minZ - r; else p.z = b.maxZ + r;
      }
    }
  }
  const B = CFG.bounds - r;
  p.x = clamp(p.x, -B, B); p.z = clamp(p.z, -B, B);
}

// Déplacement par petits pas : les murs fins ne peuvent pas être traversés, même à très bas FPS ou en ruée.
export function moveCircle(x, z, dx, dz, r) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2)), p = { x, z };
  for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; resolve(p, r); }
  return p;
}

// Point dans un obstacle (ou hors map), avec marge m
export function blocked(x, z, m = 0) {
  if (Math.abs(x) > CFG.bounds - 0.2 || Math.abs(z) > CFG.bounds - 0.2) return true;
  for (const b of COLLIDERS) {
    if (x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m) return true;
  }
  return false;
}

// Hauteur du plafond si (x, z) est à l'intérieur d'un bâtiment, sinon 0 (sert à garder la caméra sous le toit)
export function roofHeight(x, z) {
  for (const [bx, bz, w, d, h] of MAP.buildings) {
    if (Math.abs(x - bx) < w / 2 - 0.15 && Math.abs(z - bz) < d / 2 - 0.15) return h;
  }
  return 0;
}

// Ligne de vue dégagée entre deux points ?
export function los(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.7);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (blocked(ax + (bx - ax) * t, az + (bz - az) * t, 0)) return false;
  }
  return true;
}
