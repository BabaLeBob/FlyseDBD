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
  mold: {
    id: 'mold', name: 'La Moisissure', speed: 3.8, range: 2.6, scale: 1.0, eye: 0.9, hitCd: 1.8, missCd: 1.0,
    passive: 'Tu n\'as pas de corps : tu es une masse de moisissure qui traverse les murs. La corruption de la carte monte avec le temps (niveaux 1 à 4) : plus elle monte, plus tu poses de taches, invoques d\'entités et peux posséder de corps. À 100 % tu prends ta VRAIE FORME de monstre (90 s) : immense, très rapide, portée énorme. Les survivants freinent la corruption en finissant des générateurs (−6 %) et en purgeant des taches (E maintenu, −6 %).',
    ab1: { name: 'Contaminer', key: 'Clic droit', cd: 14, desc: 'Pose une tache de moisissure (2 à 6 selon le niveau) qui s\'agrandit : ralentit les survivants, ronge la réparation des générateurs (−40 %) et nourrit la corruption.' },
    ab2: { name: 'Invoquer une entité', key: 'R', cd: 18, desc: 'Invoque une mini-entité (1 à 4) qui traque les survivants 45 s : blesse un survivant sain, infecte (ralenti + révélé) un survivant blessé. Elle ne peut pas mettre à terre.' },
    extra: 'E : posséder une entité ou un cadavre proche (cadavres : niveau 2) pour avoir un vrai corps et pouvoir frapper et mettre à terre. Sans corps, tu ne peux pas attaquer.',
    forms: {
      blob: { label: 'Moisissure', speed: 3.8, eye: 0.9, range: 0, ab1: { name: 'Contaminer', key: 'Clic droit', cd: 14 }, ab2: { name: 'Invoquer une entité', key: 'R', cd: 18 } },
      entity: { label: 'Entité possédée', speed: 5.6, eye: 1.0, range: 2.2, hitCd: 1.6, missCd: 0.9, ab1: { name: 'Libérer le corps', key: 'Clic droit', cd: 0 }, ab2: { name: '—', key: 'R', cd: 0 } },
      corpse: { label: 'Cadavre possédé', speed: 5.0, eye: 1.7, range: 2.6, hitCd: 1.7, missCd: 0.9, ab1: { name: 'Libérer le corps', key: 'Clic droit', cd: 0 }, ab2: { name: '—', key: 'R', cd: 0 } },
      monster: { label: 'MONSTRE', speed: 6.2, eye: 4.1, range: 3.8, hitCd: 1.5, missCd: 0.8, ab1: { name: 'Rugissement', key: 'Clic droit', cd: 20 }, ab2: { name: 'Cri de la Moisissure', key: 'R', cd: 28 } },
    },
  },
};
