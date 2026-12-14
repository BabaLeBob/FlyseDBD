# DBD Lite — 1 tueur contre des survivants, 100 % navigateur

Mini-jeu 3D multijoueur inspiré de Dead by Daylight. Gratuit : site statique sur **GitHub Pages**,
réseau **pair-à-pair** (WebRTC via PeerJS) : le joueur qui crée la salle est l'hôte/serveur.

## Mettre en ligne (GitHub Pages)
1. Crée un dépôt GitHub et envoie tout le contenu de ce dossier (index.html, css/, js/).
2. Dépôt → **Settings → Pages** → *Deploy from a branch* → `main`, dossier `/ (root)` → Save.
3. Après ~1 min : `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/`.

Test en local (les modules JS exigent un serveur) : `npx serve .`, `python -m http.server` ou l'extension VS Code *Live Server*.

## Jouer
- Un joueur clique **Créer une partie** et partage le **code à 5 lettres**. Les autres cliquent **Rejoindre**.
- Le bouton **⚙ Équipement** (menu ou salle) ouvre un menu plein écran : emplacements en losange, icône pour chaque compétence,
  portraits des tueurs et panneau de détail au survol. Clique un emplacement ou une compétence pour équiper / retirer.
  L'équipement est mémorisé dans le navigateur. Chacun coche aussi s'il **veut être le tueur** :
  le tueur est tiré au sort parmi les volontaires (ou parmi tous s'il n'y en a aucun). 2 à 5 joueurs.

### Commandes
| | |
|---|---|
| ZQSD / WASD | bouger |
| Maj | sprint (survivant, barre d'endurance) |
| E | interagir : réparer, ramasser, livrer, prendre une page, décrocher / (tueur) ramasser, accrocher |
| F | compétence principale du survivant (Dur à cuire, Frappe décisive) |
| Espace | skill check |
| Tueur : clic gauche / clic droit / R | frapper / compétence 1 / compétence 2 |

## Survivants
- **Sprint** : aussi rapide que le tueur de base (4,6), mais limité par l'endurance (≈ 4,5 s, puis fatigue).
- **3 types de générateurs** (tirés au hasard, au moins un de chaque ; la couleur de la base indique le type) :
  1. *Skill check* : maintiens E ; quand le cadran apparaît, ESPACE dans la zone (parfait = bonus, raté = pénalité + le tueur voit le générateur 4 s).
  2. *5 pièces* : des pièces traînent autour du générateur ; on en porte **une seule** à la fois (E pour ramasser / poser).
  3. *Précision souris* (type Osu) : E lance le mini-jeu, clique les cercles au bon moment.
- **Compétences** : 1 principale + 3 secondaires (voir `js/perks.js`).
- **Rayon de terreur** (24 m) : battements de cœur + flash rouge quand le tueur approche. **Brume** épaisse (plus que pour le tueur).

## Tueurs (choix dans la salle)
- **Slenderman** — Passif : 4 pages sur les murs des bâtiments ; les survivants doivent les récolter *en plus* des générateurs pour ouvrir les portes ; chaque page réduit définitivement ses recharges de 15 %.
  Illusion (clic droit, 2 max) · Téléportation sur une illusion (R, 1,4 s d'incantation) · attaque à la tentacule (portée 3,6).
- **Herobrine** — Passif : traque (niv. 1→5). Niv. 2 : attaque normale · niv. 3 : repère 0,5 s un survivant qui se met à courir · niv. 4 : recharges −20 % · niv. 5 : vitesse très augmentée.
  La traque monte quand il est à moins de 20 m d'un survivant qui ne le voit pas (ou n'importe lequel s'il est invisible).
  Invisibilité 5 s (clic droit) · Ruée à l'épée de diamant (R) : blesse le survivant devant lui.
- **Freddy Fazbear** — Passif : +22 % de vitesse quand aucun survivant ne le regarde.
  Rire (clic droit) : 5 s de localisation mutuelle · Lancer de micro (R) : blesse le premier survivant touché.
- **3 compétences de tueur** au choix (voir `js/perks.js`).

## Structure
```
index.html / css/style.css   page, menus, HUD
js/config.js     réglages + carte (bâtiments, arbres, rochers… générés avec une graine : identiques pour tous)
js/killers.js    fiches des tueurs          js/perks.js   compétences + validation de l'équipement
js/sim.js        logique AUTORITAIRE (hôte) js/net.js     réseau PeerJS
js/main.js       orchestration client       js/ui.js      DOM / HUD
js/loadout.js    menu d'équipement          js/icons.js   icônes SVG des compétences + portraits des tueurs
js/world.js      décor (InstancedMesh)      js/avatars.js personnages (formes simples)
js/controls.js   clavier/souris, sprint     js/collision.js collisions + ligne de vue
js/minigames.js  skill check + Osu          js/markers.js auras / traces   js/audio.js sons synthétisés
```
Tous les réglages d'équilibrage (vitesses, temps, niveaux de traque, portées…) sont dans `config.js` et `killers.js`.

## Limites connues
- L'hôte doit garder la page ouverte ; sa connexion décide de la fluidité pour tous.
- WebRTC sans serveur TURN : certaines connexions (4G stricte, réseaux d'entreprise) peuvent échouer.
- Les positions sont envoyées par chaque joueur (pas d'anti-triche) : prévu pour jouer entre amis.
- Graphismes volontairement simples (formes de base), PC uniquement.
