import * as THREE from 'three';

// Créature de fils noirs enchevêtrés (entité des Backrooms) : géométries partagées, construite à la demande.
const BLACK = new THREE.MeshLambertMaterial({ color: 0x0a0a0a });
const knotA = new THREE.TorusKnotGeometry(0.36, 0.075, 80, 7, 2, 3);
const knotB = new THREE.TorusKnotGeometry(0.26, 0.065, 60, 6, 3, 2);
const unit = new THREE.CylinderGeometry(1, 1, 1, 5);
const UP = new THREE.Vector3(0, 1, 0);

function limb(g, a, b, r) {   // cylindre fin entre deux points
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const m = new THREE.Mesh(unit, BLACK);
  m.position.copy(a).addScaledVector(dir, 0.5); m.scale.set(r, len, r);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  g.add(m);
  return m;
}

// Grande forme (≈ 3,5 m) ; on la réduit avec group.scale pour les mini-entités.
export function wireCreature() {
  const g = new THREE.Group();
  const head = new THREE.Mesh(knotA, BLACK); head.position.y = 3.25; head.rotation.set(0.4, 0.2, 0.1); g.add(head);
  const head2 = new THREE.Mesh(knotB, BLACK); head2.position.set(0.1, 3.15, -0.05); head2.rotation.set(1.2, 0.8, 0.3); g.add(head2);
  const hip = new THREE.Vector3(0, 2.9, 0);
  for (let i = 0; i < 3; i++) { // trois longues jambes fines à deux segments
    const a = (i * Math.PI * 2) / 3 + 0.5, c = Math.cos(a), s = Math.sin(a);
    const knee = new THREE.Vector3(c * 0.9, 1.9, s * 0.9), foot = new THREE.Vector3(c * 1.6, 0, s * 1.6);
    limb(g, hip, knee, 0.07); limb(g, knee, foot, 0.06);
    for (let t = -1; t <= 1; t++) limb(g, foot, new THREE.Vector3(c * 1.9 + s * t * 0.25, 0, s * 1.9 - c * t * 0.25), 0.035);   // doigts de pied
  }
  for (let i = 0; i < 5; i++) { // fils qui pendent
    const a = (i * Math.PI * 2) / 5, top = new THREE.Vector3(Math.cos(a) * 0.2, 3.0, Math.sin(a) * 0.2);
    limb(g, top, new THREE.Vector3(Math.cos(a) * 0.5, 2.0 - (i % 2) * 0.4, Math.sin(a) * 0.5), 0.03);
  }
  return g;
}
