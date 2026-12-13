import { CFG, MAP } from './config.js';
import { clamp } from './util.js';

const box = (x, z, w, d) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
const COLLIDERS = [
  ...MAP.walls.map(([x, z, w, d]) => box(x, z, w, d)),
  ...MAP.gens.map(([x, z]) => box(x, z, 1.4, 1.4)),
];

// Pousse un cercle (p.x, p.z, rayon r) hors des boîtes. Modifie p.
export function resolve(p, r) {
  for (let it = 0; it < 2; it++) {
    for (const b of COLLIDERS) {
      const cx = clamp(p.x, b.minX, b.maxX), cz = clamp(p.z, b.minZ, b.maxZ);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2), push = r - d;
        p.x += (dx / d) * push; p.z += (dz / d) * push;
      } else { // centre dans la boîte : sortir par le côté le plus proche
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

// Point dans un obstacle (utilisé pour la caméra 3e personne)
export function blocked(x, z, m = 0) {
  if (Math.abs(x) > CFG.bounds - 0.2 || Math.abs(z) > CFG.bounds - 0.2) return true;
  for (const b of COLLIDERS) {
    if (x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m) return true;
  }
  return false;
}
