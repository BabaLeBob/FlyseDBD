export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const angLerp = (a, b, t) => {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
};
