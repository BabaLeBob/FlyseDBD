# FlyseDBD — 1 tueur contre des survivants, 100 % navigateur

Mini-jeu 3D multijoueur inspiré de Dead by Daylight. Gratuit : site statique sur **GitHub Pages**,
réseau **pair-à-pair** (WebRTC via PeerJS) : le joueur qui crée la salle est l'hôte/serveur.

## Mettre en ligne (GitHub Pages)
1. Envoie tout le contenu de ce dossier dans ton dépôt (index.html, css/, js/…).
2. Dépôt → **Settings → Pages** → *Deploy from a branch* → `main`, dossier `/ (root)` → Save.
3. Après ~1 min : `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/`.

Test en local (les modules JS exigent un serveur) : `npm run serve`, `python -m http.server` ou l'extension VS Code *Live Server*.
Tests de logique (Node ≥ 18, aucune dépendance) : `npm test`.

## Jouer
- Un joueur clique **Créer une partie** et partage le **code à 5 lettres**. Les autres cliquent **Rejoindre**. 2 à 5 joueurs.
- Le bouton **⚙ Équipement** (menu ou salle) ouvre le menu plein écran : personnage, compétences, tueur. Mémorisé dans le navigateur.
  Chacun coche aussi s'il **veut être le tueur** (tirage au sort parmi les volontaires, sinon parmi tous).

### Commandes
| | |
|---|---|
| ZQSD / WASD | bouger |
| Maj | sprint (survivant, barre d'endurance ≈ 8 s) |
| E | interagir : réparer, ramasser, livrer, prendre une page, décrocher / (tueur) ramasser, accrocher |
| F | compétence principale du survivant |
| 1 / 2 / 3 | compétences secondaires « à touche » (dans l'ordre des emplacements) |
| Espace | skill check |
| Tueur : clic gauche / clic droit / R | frapper / compétence 1 / compétence 2 |

## Règles
- **9 générateurs sur la carte, il suffit d'en réparer 5** (`CFG.gensNeeded`) pour ouvrir les portes. Ils n'ont **aucune lumière** : il faut les chercher.
  **2 sont « hors service »** au départ (`CFG.gensDisabled`, mets 0 pour les supprimer) ; seule Alex la Constructrice peut les réactiver.
- 3 types de générateurs : *skill check* (E maintenu + Espace), *5 pièces* à rapporter (une à la fois), *précision souris* façon Osu.
- **Vitesses** : marche 4,0 · sprint survivant 5,5 = vitesse de base du Slenderman ; Herobrine et Freddy 5,3 (Freddy 6,5 si personne ne le regarde ; Herobrine niv. 5 : 6,8) ; Sonic.exe 5,2 (jusqu'à 6,8 avec son élan) ; La Moisissure 3,8 en masse, 5,0-5,6 en corps possédé, 6,2 en monstre.
  Un coup du tueur ralentit brièvement le survivant touché (1,2 s ; moitié moins avec le Bouclier magnétique).
- **Rayon de terreur** (24 m) : battements de cœur + flash rouge. **Brume** très épaisse pour les survivants.
- Les **tueurs sont nettement plus grands** (×1,45 à ×1,55) et les survivants ont des **couleurs ternes** : on ne les confond pas.
- Les survivants **blessés gémissent** (entendu à 16 m par le tueur) ; réparer fait du bruit (22 m).

## Survivants — personnages, niveaux, capacités
Chaque personnage a **3 capacités principales uniques** (1 débloquée au départ) et **6 capacités secondaires** qui, une fois débloquées,
peuvent être équipées par **tous** les survivants. Il en faut **1 principale + 3 secondaires** par partie.
Le **niveau** d'un personnage (1 à 10) monte en jouant avec lui : l'XP vient des générateurs, pièces, pages, décrochages, évasion…
Déblocages : principales aux niveaux 1 / 3 / 6 ; secondaires aux niveaux 2 / 4 / 5 / 7 / 8 / 10.
Le niveau est mémorisé **dans ton navigateur** ; le bouton « 🔓 Tout débloquer (test) » du menu débloque tout pour essayer.

| Personnage | Principales (F) | Secondaires |
|---|---|---|
| **Survivant** (générique, sans niveau) | Adrénaline · Dur à cuire · Sursaut · Frappe décisive · Bombe fumigène · Trousse de soin | Régénération, Mécano, Pied léger, Vigilance, Esprit d'équipe, Sauveteur, Résistant, Chanceux, Endurant, Plan de la carte, Solidarité (toujours disponibles) |
| **Alex** (Minecraft) | Totem d'Immortalité · Amie des Félins (chat) · Constructrice | Potion de vitesse · Potion de régénération · Feu d'artifice · Mauvais présage · Bloc de TNT · Lait de vache |
| **Gardien de nuit** (FNAF) | Moniteur de surveillance (3 caméras, batterie) · Masque d'animatronique · Réveil de 5h59 | Audio leurre · Batterie de secours · Boîte à musique · Fin de service · Lampe torche halogène · Nerfs d'acier |
| **Tails** (Sonic) | Propulsion double queue · Miles Electric · Gadget de soutien | Anneaux d'or · Clé à molette de génie · Détecteur de Chaos · Chaussures de vitesse · Scanner d'énergie · Bouclier magnétique |

Les descriptions exactes sont dans le menu (survol) et dans `js/characters.js`.
Notes : il n'y a pas de coffres dans le jeu, donc *Miles Electric* révèle les survivants blessés et le générateur le plus avancé (pas de coffres).
La batterie (100 %) se recharge lentement ; le moniteur en consomme ≈ 3,4 %/s, Miles Electric en consomme 100 %.

## Tueurs (choix dans le menu)
- **Slenderman** — 4 pages sur les murs à récolter en plus des générateurs ; chaque page réduit ses recharges de 15 %. Illusion (clic droit, 2 max) · Téléportation sur une illusion (R, 1,4 s) · tentacule (portée 4,0).
- **Herobrine** — traque niv. 1→5 (niv. 2 : attaque normale · niv. 3 : repère 0,5 s ceux qui courent · niv. 4 : recharges −20 % · niv. 5 : très rapide). Invisibilité 5 s · Ruée à l'épée de diamant.
- **Freddy Fazbear** — +22 % de vitesse quand personne ne le regarde. Rire (localisation mutuelle) · Lancer de micro.
- **Sonic.exe** — Passif *Élan* : il accélère tant qu'il court sans s'arrêter ni se cogner (jusqu'à +30 %) ; s'arrêter, heurter un mur ou frapper fait retomber l'élan.
  *Boule Tournoyante* (clic droit) : mise en boule 0,6 s (immobile, tu orientes la visée) puis roulade de ~15 m qui blesse le premier survivant touché.
  *Anneaux maudits* (R) : pose un anneau (3 max, 90 s) ; le survivant qui le touche est révélé 6 s et ralenti 2 s.
- **La Moisissure** (corruption des Backrooms) — un tueur au gameplay à part. Elle n'a **pas de corps** : c'est une masse qui **traverse les murs** (3,8 m/s) et ne peut pas attaquer.
  - **Corruption** : une jauge globale (visible de tous) monte avec le temps, avec chaque tache posée et chaque survivant accroché ou mort → niveaux 1 à 4 (à 20 / 45 / 70 %) puis **100 % = forme de monstre**.
    Chaque niveau augmente le nombre de taches (2→6) et d'entités (1→4), élargit les taches et réduit un peu ses recharges.
  - **Clic droit — Contaminer** : pose une tache qui grandit. Dedans, les survivants sont ralentis (−12 %), les générateurs se réparent 40 % moins vite, et elle sent ceux qui y marchent.
  - **R — Invoquer une entité** : mini-créature de fils noirs (45 s) qui traque les survivants : blesse un survivant sain, *infecte* un blessé (ralenti + révélé) mais **ne met jamais à terre**.
  - **E — Posséder** une entité (25 s) ou un **cadavre** de survivant (35 s, niveau 2) pour avoir un vrai corps : on peut alors frapper, mettre à terre et accrocher. Clic droit pour libérer le corps ; il pourrit à la fin du temps (délai de 20 s avant la possession suivante).
  - **100 % : VRAIE FORME** (90 s) — géant de fils noirs, **6,2 m/s**, portée 3,8 m, frappe plus vite ; Rugissement (ralentit + révèle à 16 m) et Cri (révèle tous les survivants, +vitesse). Puis la corruption retombe à 60 %.
  - **Contre-jeu des survivants** : finir un générateur fait reculer la corruption de 6 % ; **purger une tache** (E maintenu 5 s, hors zone de générateur) aussi.
  - Réglages dans `js/config.js` (`MOLD`) et `js/killers.js` (`forms`).
- 3 compétences de tueur au choix parmi 10 (dont *Chasseur*, *Dégradation* et *Sans pitié*). Le tueur peut **tuer le chat** d'Alex et **détruire les gadgets** de Tails d'un coup.

## Structure
```
index.html / css/style.css   page, menus, HUD
js/config.js      réglages (vitesses, endurance, temps…) + carte (12 bâtiments enterables, clôtures, arbres, rochers…), graine fixe
js/killers.js     fiches des tueurs (vitesse, taille, portée…)
js/characters.js  survivants : capacités uniques, niveaux, XP         js/progress.js  niveaux / déblocages (localStorage)
js/perks.js       compétences génériques + validation de l'équipement  js/loadout.js   menu d'équipement    js/icons.js   icônes SVG + portraits
js/sim.js         logique AUTORITAIRE (hôte)                           js/net.js       réseau PeerJS
js/main.js        orchestration client, HUD, moniteur, lampe…          js/ui.js        DOM / HUD
js/world.js       décor (InstancedMesh), chats, objets posés           js/avatars.js   personnages
js/controls.js    clavier/souris, sprint, endurance                    js/collision.js collisions + ligne de vue
js/minigames.js   skill check + Osu                                    js/markers.js   auras / traces      js/audio.js sons synthétisés
tests/            tests de logique de l'hôte (npm test)
```

## Limites connues
- L'hôte doit garder la page ouverte ; sa connexion décide de la fluidité pour tous.
- WebRTC sans serveur TURN : certaines connexions (4G stricte, réseaux d'entreprise) peuvent échouer.
- Pas d'anti-triche : positions, niveaux et équipement sont envoyés par chaque joueur. Prévu pour jouer entre amis.
- Graphismes volontairement simples (formes de base), PC uniquement.
