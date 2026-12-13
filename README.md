# DBD Lite — 1 tueur contre des survivants, 100 % navigateur

Mini-jeu 3D multijoueur inspiré de Dead by Daylight. Gratuit : site statique sur **GitHub Pages**,
et le réseau est **pair-à-pair** (WebRTC via PeerJS) : le joueur qui crée la salle est l'hôte/serveur.

## Mettre en ligne (GitHub Pages)
1. Crée un dépôt GitHub et envoie tout le contenu de ce dossier (index.html, css/, js/).
2. Dépôt → **Settings → Pages** → Source : *Deploy from a branch* → branche `main`, dossier `/ (root)` → Save.
3. Après ~1 min, le jeu est sur `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/`.

Test en local (les modules JS exigent un serveur, pas un double-clic) : `npx serve .` ou `python -m http.server`, ou l'extension VS Code *Live Server*.

## Jouer
- Un joueur clique **Créer une partie** et donne le **code à 5 lettres** aux autres.
- Les autres cliquent **Rejoindre** avec ce code. L'hôte lance (2 à 5 joueurs).
- Commandes : **ZQSD/WASD** bouger · **souris** regarder · **E** (maintenir) réparer / décrocher, (appui) ramasser / accrocher · **clic gauche** frapper (tueur).

## Règles
- Survivants : réparer les 5 générateurs → les portes s'ouvrent → sortir.
- Tueur : frapper (sain → blessé → à terre), ramasser (E), accrocher (E près d'un crochet). Mort sur le crochet après 60 s si personne ne décroche.
- Fin : tous les survivants sont morts ou échappés. Victoire survivants si au moins la moitié s'échappe.

## Structure
```
index.html          page + écrans HTML
css/style.css       styles
js/config.js        réglages (vitesses, temps…) + carte (murs, générateurs, crochets…)
js/main.js          orchestration : menu, salle, boucle de jeu, HUD
js/net.js           réseau PeerJS (hôte = serveur)
js/sim.js           logique de jeu autoritaire (tourne chez l'hôte, sans DOM)
js/world.js         décor Three.js (murs en InstancedMesh = 1 draw call)
js/avatars.js       personnages (formes simples)
js/controls.js      clavier/souris, déplacement, caméra
js/collision.js     collisions cercle/rectangles
js/ui.js            DOM du HUD et des menus
```

## Limites connues
- L'hôte doit garder la page ouverte ; sa connexion décide de la fluidité pour tous.
- WebRTC sans serveur TURN : certaines connexions (4G stricte, réseaux d'entreprise) peuvent échouer.
- Les positions sont envoyées par chaque joueur (pas d'anti-triche) : prévu pour jouer entre amis.
