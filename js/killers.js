// Fiches des tueurs (partagées hôte + clients).
export const KILLERS = {
  slender: {
    id: 'slender', name: 'Le Slenderman', speed: 5.5, range: 4.0, scale: 1.55, eye: 3.2, hitCd: 2.0, missCd: 1.0,
    passive: '4 pages sont collées sur les murs. Les survivants doivent les récolter EN PLUS des générateurs pour ouvrir les portes. Chaque page récoltée réduit définitivement tes recharges de 15 %.',
    ab1: { name: 'Illusion', key: 'Clic droit', cd: 14, desc: 'Crée une copie de toi là où tu es (2 max).' },
    ab2: { name: 'Téléportation', key: 'R', cd: 20, desc: 'Te téléporte sur une illusion (1,4 s d\'incantation, tu es immobile).' },
    extra: 'Attaque à la tentacule : portée plus longue.',
  },
  herobrine: {
    id: 'herobrine', name: 'Herobrine', speed: 5.3, range: 2.7, scale: 1.45, eye: 2.45, hitCd: 2.0, missCd: 1.0,
    passive: 'Traque : reste près des survivants sans te faire voir pour monter de niveau. Niv. 2 : attaque normale. Niv. 3 : tu repères 0,5 s un survivant qui se met à courir. Niv. 4 : recharges −20 %. Niv. 5 : vitesse très augmentée.',
    ab1: { name: 'Invisibilité', key: 'Clic droit', cd: 28, desc: '5 s invisible (seuls tes yeux blancs se voient). Tu montes en traque même si on te regarde.' },
    ab2: { name: 'Ruée à l\'épée', key: 'R', cd: 18, desc: 'Grand dash avec une épée en diamant : blesse le survivant devant toi.' },
    extra: 'Sans traque niv. 2, seule la ruée peut blesser.',
  },
  freddy: {
    id: 'freddy', name: 'Freddy Fazbear', speed: 5.3, range: 2.7, scale: 1.45, eye: 2.45, hitCd: 2.0, missCd: 1.0,
    passive: 'Freddy est 22 % plus rapide quand aucun survivant ne le regarde.',
    ab1: { name: 'Rire', key: 'Clic droit', cd: 30, desc: '5 s : les survivants te localisent, mais tu localises aussi ceux à moins de 25 m.' },
    ab2: { name: 'Lancer de micro', key: 'R', cd: 14, desc: 'Lance son micro en ligne droite : blesse le premier survivant touché.' },
    extra: '',
  },
  sonic: {
    id: 'sonic', name: 'Sonic.exe', speed: 5.2, range: 2.7, scale: 1.4, eye: 2.4, hitCd: 2.0, missCd: 1.0, dashSpeed: 17, spinTime: 0.9,
    passive: 'Élan : plus il court sans s\'arrêter ni se cogner, plus il accélère (jusqu\'à +30 %). S\'arrêter, heurter un mur ou frapper fait retomber son élan.',
    ab1: { name: 'Boule Tournoyante', key: 'Clic droit', cd: 22, desc: 'Se met en boule (0,6 s, tu orientes la visée) puis fonce tout droit sur 15 m : blesse le premier survivant touché.' },
    ab2: { name: 'Anneaux maudits', key: 'R', cd: 25, desc: 'Pose un anneau maudit (3 max, 90 s). Le survivant qui le touche est révélé 6 s et ralenti 2 s.' },
    extra: 'Attention : pendant la mise en boule, tu ne peux plus bouger ni frapper.',
  },
};
