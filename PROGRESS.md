# PROGRESS.md

Jeu : **Les Monstres des Quatre Continents** (RPG 3D au tour par tour, monde cel-shadé, 4 régions).
Source de conception : `spec/MASTER_IMPLEMENTATION_ARENA.md` et ses 4 annexes (dépôt `juliusnovalis-boop/ki`, branche « Pokémon »).
Base de code : l'implémentation `juliusnovalis-boop/Poke` (conservée intacte dans `poke-repo/`), étendue ici.

| Phase | État | Preuve |
|---|---|---|
| P0 — Socle (39 types, matrice, schémas, sauvegarde) | ✅ | `node tests/p0_types.mjs` → `P0 OK` |
| P1 — Combat + 7 boosts | ✅ | `BATTLE OK`, `BOOSTS OK` |
| P1.5 — Monde 3D (toon, caméra, 4 régions) | ✅ | `WORLD OK` |
| P2 — Overworld (soin, boutique, sac, équipe, carte, sauvegarde) | ✅ | `OVERWORLD OK` — sauvegarde locale (localStorage) |
| P3 — Tranche Afikala | ✅ | `AFIKALA_SLICE OK` |
| P4 — Afikala complet | ✅ | 8 arènes, admins Aridus & Sirocca, Sekhmet, **Ligue du Mont Kilimanjaro**, Soleonix / Lunafrika / Gaïatitan capturables — `CAMPAIGN OK` |
| P5 — Régions 2 à 4 | ✅ | compagnon régional offert par le professeur, rival ×3, sbires, admins, chef de team, **Ligue** (Conseil de 4 + champion) et 3 légendaires par continent — `CAMPAIGN OK` |
| P6 — Polish | 🟡 | audio, énigmes d'arène, manette, plein écran faits ; équilibrage fin et build desktop restent à faire |

## Ajouts de cette version
- **Mécaniques des 21 types** toutes câblées (`MECHANICS OK`) : Sonore, Ancêtre, Savane, Totem, Orage, Jungle, Yōkai, Bois, Vent, Karma, Néon, Runique, Temps (+ Solaire, Sable, Boréal, Industrie, Brume, Chevalerie, Marin, Lumière déjà présentes).
- **Scénario complet** des 4 continents (`data/campaign.json`, moteur générique dans `src/game/story.ts`) : rivaux Diego/Maple, Ren/Hana, Arthur/Elara (3 duels chacun), Team Conquête, Shogunate, Couronne (admins + chef), 4 Ligues, 12 légendaires, épilogue.
- **Légendaires** : sanctuaire à l'écart du village ; Sphères Sanctuaire offertes (×12) ; un légendaire vaincu mais non capturé revient.
- **Énigmes d'arène** (3 mécaniques : rythme, chemin sûr, paires ; thème et difficulté par arène ; « Passer » après 3 échecs).
- **Audio 100 % synthétisé** (WebAudio) : musique par région + combat + boss + titre, effets, cris par espèce, options de volume.
- **Manette** (stick/croix, A/B/Start/Y, navigation dans menus et combat), joystick tactile, plein écran.
- **Sauvegarde et Panthéon locaux** (plus de serveur, plus de base de données).

## Écarts assumés vs le master
- Godot 4 / GDScript → React + Three.js (build web mono-fichier `dist/index.html`) ; JSON de données réutilisables tels quels.
- Créatures : modèles 3D procéduraux (au lieu de billboards 2D) ; aucun sprite ni audio requis, remplaçables ensuite.
- Musique : générative, pas de pistes CC0 ; pas de build Windows (le build web se lance dans n'importe quel navigateur, plein écran possible).
- Contradiction du master corrigée : Solaire « résiste à Roche » et « faible à Roche » → résistance retirée.
- Le chef de team est requis (avec ses admins) avant la Ligue ; la traversée reste ouverte par 8 badges + chef (inchangé).

## Tests
`bash tests/run_all.sh` : régénération des données → `P0 OK` → `LEGAL OK` → `WORLD OK` → `BATTLE OK` → `BOOSTS OK` → `OVERWORLD OK` → `AFIKALA_SLICE OK` → `MECHANICS OK` → `CAMPAIGN OK`.
Les énigmes d'arène sont une interface : les tests headless les considèrent résolues.

## Commandes de jeu
ZQSD / WASD ou flèches : marcher · Maj : courir · glisser : caméra · X/C : tourner · E / Entrée : interagir · Y : carte · Échap : menu · manette : stick + A/B/Start/Y.

## Itération suivante (réponse à la revue)

Revue reçue : P2/P3 très fidèle au master, mais données à compléter et combat à vérifier en jeu.
Ce qui était déjà fait et que la revue ne pouvait pas voir (tests headless) :
- `BATTLE OK` : multiplicateurs Feu/Plante/Eau (matrice + dégâts), capture Savane Ball ×3 en savane et neutralité ailleurs,
  évolution niveau 16 et 36, statuts + dégâts de fin de tour, 1500 combats aléatoires sans boucle infinie.
- `BOOSTS OK` : exclusivité (activation refusée avec message, tour non consommé), durée Titanesque 3 tours,
  Ascendance ×1.3, non-cumul Ascendance/Titanesque, Frappe Héritage 1/combat et relique du bon type,
  Masqu'Éveil (type ajouté, soin 25 %, immunité au sommeil, type lu dans les données), Totem-Spirit (météo + 4 tours),
  Satori-Yōkai (priorité +1), recharge entre combats.
- Scène de combat déjà en deux plans (dresseur joueur + adversaire en stade), aura du boost actif,
  animation de capacité et secousse de caméra, barres PV/PP, choix Capacité/Sac/Équipe/Fuite.

Corrections apportées à cette itération :
1. **Vivant étoffé** : 45 nouvelles espèces (30 par continent au lieu de 15) → `134 espèces` au total
   (Afikala 44, Ameritopia 30, Ashikawa 30, Euroterra 30), avec 9 chaînes d'évolution supplémentaires.
2. **Équipes d'arènes nommées** : les 89 créatures des 32 arènes sont désormais des espèces réelles de la région
   (0 `auto:<type>` restant), le premier membre portant toujours le type signature de l'arène.
3. **Balls** : les 24 balls régionales sont bien présentes (6 × 4 régions) — le compte de 23 de la revue venait
   de l'absence de comptage de `safari_afik`.
4. **Capacités signature** : les 12 légendaires apprennent bien la leur (vérifié au niveau 60 par `DATA OK`).
5. **Bug d'équilibrage corrigé** : l'arène 8 d'Euroterra montait jusqu'au niveau 101 (cap : 100) — les niveaux
   d'arène sont bornés à 100 dans le générateur et les combats de Ligue aussi.
6. Nouveau test `tests/p6_data.ts` → `DATA OK` qui verrouille tout le ci-dessus.

## P4-WORLD — la couche géographique (réponse à la revue « les tests ne vérifient aucun lieu »)

Constat de la revue (vérifié et exact) : un seul champ par région, mêmes ancres dans les quatre régions, 8 arènes déclenchées depuis un
unique emplacement de champion, aucune ville visitable, aucune route, aucune silhouette. Corrigé :

| Exigence | État | Preuve |
|---|---|---|
| 8 arènes = 8 bâtiments dans 8 villes distinctes, un champion par ville | ✅ | `WORLDLAYOUT OK` (32 arènes dans 32 villes) |
| Noms de lieux conformes au document (corrige Ashikawa #2/#3/#4/#7, Euroterra #2/#3/#4/#5/#7/#8) | ✅ | le test lit `spec/Cartes_regions_Pokemon_modifiees.txt` directement |
| Scènes reliées : villes + routes d'herbes hautes, sorties orientées vers la vraie direction des voisins | ✅ | 87 scènes, graphe connexe, sorties réciproques |
| ≥ 3 centres, ≥ 6 routes, ≥ 30 points de silhouette par région | ✅ | 6–7 centres, 9–10 routes, 71–160 points |
| Rencontres sauvages par route (table et niveaux propres), dresseurs de route, admins sur leurs routes | ✅ | `CAMPAIGN OK` |
| Chef de team dans son repaire, Ligue au sommet, légendaires au sanctuaire | ✅ | `CAMPAIGN OK` |
| Carte mondiale (Y) : 4 silhouettes, 3 traversées, verrous, carte détaillée par région | ✅ | vérifié en navigateur |
| Arène, centre, boutique, repaire, sanctuaire visibles sur la carte | ✅ | marqueurs 1–8, ✓, 🔒, 🏥, ◆, ✦, ★ |

Détails dans `spec/P4_WORLD.md` (schéma, table de conformité des 32 lieux, écarts du document, limites).

**Compte d'espèces** : 44 / 30 / 30 / 30 = 134 (Afikala / Ameritopia / Ashikawa / Euroterra) sur les JSON livrés, vérifié par `DATA OK`
(la revue annonçait 45/30/30/29 : écart non reproduit côté données).

**Bugs trouvés pendant le travail** : (1) tables de rencontres à une seule espèce (pas de génération modulo 7) ; (2) points d'arrivée
non aplanis (potentiellement dans l'eau) ; (3) niveaux de route à 102 (plafond 100) ; (4) une créature sauvage de la scène précédente pouvait
déclencher un combat juste après une sortie ; (5) l'étiquette `Html` de drei plantait au remontage de scène (remplacée par un sprite 3D).

## Réponse à la revue P5 (corrections des modèles 3D)

**Corrigé dans cette itération**
- **Ancrage des pieds pendant l'animation** : le squelette est mesuré à chaque image ; si un pied descend sous le sol, le modèle est relevé (jamais l'inverse : pendant la phase de vol de la course, les deux pieds sont en l'air).
- **Jamais de modèle blanc** : si le GLB ou son image de couleur échoue, une frontière de repli affiche le modèle procédural coloré.
- **Étiquetage des maillages** (`sk.name = id`) et hook de scène sous `?debug` (`window.__scene`) pour mesurer chaque modèle dans la scène.
- **`CREDITS.md`** créé : licences Hunyuan (territoire UE / Royaume-Uni / Corée exclu), Mesh2Motion (MIT + CC0), option KayKit / Mixamo documentée.
- **Tests** : `MODELS OK` vérifie aussi les hauteurs de jeu cibles (dresseur 1,8 m ; créature 0,5–2,7 m).

**Vérifié dans le jeu (mesures sur la scène, pas des hypothèses)**
- **Matériau** : un seul type dans toute la scène — `MeshToonMaterial + vertexColors`. Le GLB brut n'a effectivement ni texture ni couleur de sommet (constat exact de la revue), mais le jeu **projette l'illustration d'origine sur le maillage au chargement** (`riggedMesh.ts` → attribut `color`) : le modèle n'est jamais blanc. La couleur de base `#ffffff` du matériau est multipliée par ces couleurs de sommet, d'où l'apparence de « blanc » si on ne lit que le matériau.
- **Décodeur Meshopt** : les 9 fichiers se chargent et s'animent (captures + scène mesurée + zéro erreur console).
- **Pas de double rotation** : orientation (±90°) et lacet sont **cuits dans le fichier** à l'étape de calage (`scripts/rig/fit.mjs`) ; le runtime ne lit l'orientation que pour la projection de l'image, jamais pour tourner le maillage.
- **Tailles** : dresseurs 1,8 m (cohérents avec les PNJ procéduraux) ; créatures 1,14–2,3 m ; légendaires jusqu'à 2,7 m (Soleonix).
- **Ancrage** : Mesh2Motion recentre son export sur l'origine (boîtes `[-h/2, +h/2]`) ; l'ancrage par la boîte englobante compense — pieds au sol vérifié sur les captures.
- **Ombres** : même tache (`BlobShadow`) pour héros, PNJ et créatures — la revue indiquait le contraire.
- **Fleurs** : octaèdres 3D montés sur tige (`Vegetation.tsx`), pas des plans plats ; elles paraissent plates en vue de dessus, mais ce ne sont pas des autocollants 2D.

**Non fait, et pourquoi**
- **GLB hors du bundle (`public/models/`)** : le livrable est **un seul `dist/index.html` servi seul** — des fichiers externes renverraient 404 et **tous** les modèles basculeraient en procédural. Le base64 est donc assumé (2,6 Mo compressé).
- **Réduction à 10–12 k faces** : contraire à la demande explicite « 40K ». Bundle 5,9 Mo (2,6 Mo gz) — **arbitrage à trancher** : 40K partout (actuel) ou 10–12 k pour les créatures ordinaires (≈ −50 % de poids).
- **LOD / déchargement hors zone** : pas implémenté (chargement unique, différé de 3 s après le démarrage).
- **Palette par os** : remplacée par la projection de l'illustration (couleurs exactes du dessin, visage et motifs compris).
- **Plan B KayKit + Mixamo** : pas téléchargé (comptes externes requis) ; documenté dans `CREDITS.md`.
- **Clips d'événement (Greeting, Victory, Bite, Death)** : embarqués et sélectionnables, pas encore déclenchés par la scène.
- **FPS** : non mesurable dans le navigateur headless de la bac à sable (`requestAnimationFrame` neutralisé) ; le rendu progresse (deux images à 0,9 s d'écart quasi différentes). À mesurer sur machine réelle, qualité Éco.
- **Décor (herbes, village meublé)** : chantier à part, sur le monde procédural d'origine, pas sur les modèles.

## Modèles 3D générés et animés (hy3d.dev / Hunyuan3D + Mesh2Motion)

Chaîne : image originale → **Hunyuan3D en 40K faces** → **squelette et animations Mesh2Motion** (humain 28 os / renard 53 os) → compression meshopt.
Les couleurs viennent de l'illustration d'origine, projetée par le jeu sur le maillage au chargement.

| Modèle | Rig | Clips | Poids |
|---|---|---|---|
| Flambaobab · Caméléolia · Hippotide (stade 1) | renard | Idle, Walk, Trot, Run, Bite, Death, Jump | ~300 Ko |
| Infernobaobab · Junglémorphe · Tsunamphibe (stade 3) · Soleonix | renard | idem | ~300 Ko |
| Kofi · Amina (hero + rival d'Afikala) | humain | Idle_A, Walk_Happy, Jog, Victory, Greeting, Jump_air | ~260 Ko |

Dans le jeu : repos / marche / course selon la vitesse (fondu enchaîné), cape et bracelet attachés aux os, interrupteur « Modèles 3D générés » (menu Système).
Bundle : 5,9 Mo (2,6 Mo compressé). Les starters et Soleonix ont été regénérés en 40K (avant : 10K/20K) ; l'ancien pilote (couleurs par triangle cuites) est remplacé.

**Défauts connus (non corrigés)**
- **Étirement de la peau près des bras** : quand les bras collent au torse (Amina surtout, Kofi un peu), la robe / le t-shirt est tiré sur les côtés pendant la marche.
  Le calage des os est mesuré automatiquement, sans retouche manuelle des poids dans Mesh2Motion.
- **Infernobaobab** : le canopée de flammes est reconstruit en disques empilés, loin de l'illustration (baobab-colosse aux glyphes).
- **Dresseurs** : seuls Kofi et Amina (et le rival d'Afikala) sont animés ; les autres restent procéduraux. Le **stade 2** des starters reste procédural.
- Les clips d'attaque (Bite), de K.O. (Death) et de saut sont exportés mais pas encore déclenchés par la scène de combat (elle anime par mouvement de groupe).
- Le rigging utilise le gabarit « renard » pour tous les quadrupèdes (hippopotames, caméléons, baobabs) : les poses restent canines.

Pipeline reproductible : `scripts/rig/README.md`.

## Portraits et illustrations (.png → GLB) — réponse à la revue « méthode sans Blender »

Ce que la revue demandait, et où on en est :

| Demande | État | Détail |
|---|---|---|
| Portrait dans la carte de sélection Kofi / Amina | ✅ | `HeroPortrait` : l'illustration (fond retiré à l'exécution) remplace la pastille de couleur ; repli si l'image manque. Mesuré : 2 portraits dans le DOM. |
| Portrait dans le Lyrodex | ✅ | `DexPortrait` : illustration si le modèle existe, pastille sinon, `????` si non vu. |
| Sprite billboard au-dessus du modèle | ✅ | `THREE.Sprite` (toujours face caméra) au-dessus de la tête du héros, du rival et des créatures en combat / au choix du starter. Fond blanc retiré par remplissage depuis les bords (le blanc intérieur — œil, écume — reste opaque). |
| Colorisation sans UV (§3) | ✅ déjà fait, mieux | Pas 3 zones de hauteur : le jeu **projette l'illustration entière sur le maillage** (couleur par triangle, centrée sur le barycentre, repère déduit de l'orientation mesurée) → visage, motifs et dégradés conservés. Aucun modèle ne peut rester blanc (frontière de repli sur le modèle procédural). |
| Repli si le squelette se déforme (§5) | ✅ mécanisme + cas réel | Champ `marche` dans `data/models.json` : `"glb"` = squelette animé ; `"procedural"` = **GLB à l'arrêt, modèle procédural en déplacement** (`WalkProbe` bascule à 0,3 de vitesse). Amina est passée en `procedural` (la robe s'étire sur les côtés en marche). |
| Fallback si le GLB ne charge pas | ✅ | `ModelFallback` (frontière React) → modèle procédural coloré ; jamais de blocage de partie. |
| Aucun GLB supprimé, tout tracé | ✅ | 9 GLB listés dans `data/models.json` (source, licence, image, rigging, mode de marche) ; test `MODELS OK`. |
| Partie jouable avec tous les GLB désactivés | ✅ | vérifié en navigateur (interrupteur du menu Système) : zéro erreur, modèles procéduraux. |

**Ce qui n'est pas fait** : les textures peintes avec UV (nécessite un outil low-poly type Blockbench — étape ultérieure, voir la revue §4) et les portraits sur les créatures sauvages de l'overworld (réservés au combat et au choix du starter, pour ne pas surcharger la scène).

## Règles de nature et de physique (revue « arbres, collisions, portes ») — NATURE-01

Méthode : **audit chiffré avant correction** (`tests/p9_nature.ts`, 87 scènes, 24 043 arbres, 9 466 rochers, 1 302 marches simulées contre un obstacle).
Plusieurs constats de la revue étaient **déjà faux** sur le code livré :

| Constat de la revue | Réalité mesurée |
|---|---|
| « aucun arbre, rocher ni bâtiment n'est bloquant » | **Faux** : chaque arbre (`r = 0,42 × échelle`, min 0,34) et chaque rocher (`r = 0,75 × échelle`) a un collider ; le joueur est arrêté dans toutes les marches simulées. La tente, le feu de camp, le laboratoire, les piliers du portail et tous les PNJ bloquent aussi. |
| « le sol est complètement plat » | **Faux** : `heightAt` (bruit fbm) donne des collines (écart > 3 m sur une route). |
| « eau : simple répulsion » | **Faux** : `isWalkable` interdit tout point sous `WATER_LEVEL + 0,08` ; testé : aucune marche possible dans l'eau. |
| « arbres sans respect des sentiers, graine non stable » | **Faux** : exclusion à 2,6 m du sentier, des portes (zone dégagée de 6 m) et du camp ; disposition **identique** après un détour par une autre scène (testé). |
| « les portes de village téléportent » | **Faux** : aucune interaction de PNJ ne change de région ni de scène (testé sur les 87 scènes). |

**Vrais manques, corrigés**
1. **5 arbres poussaient dans l'emprise du laboratoire** (3 scènes de départ) → exclusion à 6,4 m du centre.
2. **De l'herbe poussait sous la tente** (le rayon de 6,5 m était centré sur le feu, pas sur la tente) → emprise de la tente exclue.
3. **Les fleurs ignoraient totalement les sentiers** ; l'herbe laissait des ronds vides au centre du camp et du portail même dans les scènes sans camp ni portail → règle unique `vegBlocked`, appliquée seulement aux éléments présents dans la scène.
4. **Aucun panneau de traversée** : ajouté dans les 3 villes de départ (Cap Espérance, Port Marítimo/Côte caraïbe, Steppe du Vent) : poteau, écriteau et socle de pierre posés au sol, étiquette lisible de loin, invite « E · Lire le panneau ». Verrouillé : message de condition (badges + chef). Ouvert : **fondu au noir de 0,4 s puis arrivée au marqueur voisin** (`crossTo`). Le bouton « Traverser → » de la carte passe par la même fonction (fondu aussi) et reste désactivé tant que la condition échoue.
5. **Noms de bâtiments à l'approche** : Infirmerie, Boutique, Laboratoire, Arène de <champion>, Ligue, Repaire (étiquettes 3D visibles à moins de 18 m, dessinées en dernier).
6. **Fondu d'apparition** (échelle 0,25 → 1 en 0,35 s) pour les arbres et les rochers d'une scène qui se monte.
7. **Portée d'interaction** : la revue demande « portée E plus petite que le rayon de collision » ; c'est inatteignable (le joueur ne pourrait jamais s'approcher assez). Règle appliquée et testée : la portée E (3,9 m) reste **supérieure** à collision + joueur, on s'arrête devant puis on agit.

**Non fait, et pourquoi**
- **Compagnon qui suit le joueur** (§3.7) : il n'existe pas dans le jeu (l'équipe n'apparaît que dans l'interface et en combat). L'ajouter est une fonctionnalité à part entière (et un maillage animé de plus à afficher) ; non fait sans demande explicite.
- **Intérieur de la hutte (trois murs, sol)** : la tente est un solide circulaire de 2,6 m ; un intérieur praticable demande de remplacer ce collider par une emprise à ouverture. Réservé à une itération dédiée (c'était le dernier point de l'ordre conseillé).
- **Rivières et gué** : le monde n'a que des lacs et la côte ; aucune rivière à franchir.
- **Ombre sous les arbres en qualité Éco** : aucune (les ombres portées sont coupées en Éco) ; pas de blob ajouté.
