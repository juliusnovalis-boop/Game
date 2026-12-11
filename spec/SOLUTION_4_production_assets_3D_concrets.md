# Volet 4 — Produire créatures, végétation et bâtiments en 3D sans modélisation, sans abonnement

> Répond à la question : quelles solutions **concrètes** (pas des idées en l'air) pour générer les assets 3D, alors qu'Arena ne pilote pas d'outil et qu'on n'a ni compétence de modélisation ni budget d'abonnement. Complément des volets 1 à 3.

---

## 1. Cadrage d'abord : trois corrections utiles

### 1.1 L'espace d'Arena ≠ ton disque
Arena (chat de codage) produit du **texte**. Les assets 3D vivent dans ton dossier de projet local, sur ta machine. Le quota de l'environnement de chat ne limite donc pas la taille des modèles : un dossier de jeu complet avec assets tient dans **5 à 15 Go**, loin des 70 Go. La vraie contrainte d'un générateur IA local n'est pas le disque, c'est la **VRAM du GPU**.

### 1.2 Tous les assets ne méritent pas le même niveau d'effort
| Catégorie | Volume | Méthode recommandée |
|---|---|---|
| Végétation, rochers, routes, murs, décor | Très volumineux | Procédural (code/scripts) + packs CC0 |
| Bâtiments (huttes, pagodes, châteaux, arènes) | Moyen, répétitif par thème | Scripts procéduraux + gabarits paramétriques |
| PNJ dresseurs, champions, sbires | ~60 personnages | Packs CC0 riggés animés + recoloration |
| Créatures sauvages communes | Beaucoup | **Billboards 2D** en combat ; mini-modèles simples en overworld |
| 12 starters évolutifs + 12 légendaires | Faible volume, fort enjeu | Assets soignés un par un (génération ciblée + billboard haute qualité) |

### 1.3 Tes idées remises à des outils réels
- « hunyand3D » → **Hunyuan3D** (Tencent) : réel, open weights partiels, détaillé en 3.2.
- « cli-anything » → principe réel : **chaîne CLI/headless** (Blender en ligne de commande, Godot headless, TripoSR en Python) qu'Arena pilote par scripts texte ; détaillé en 3.1.
- « lyra2.0 » : aucun outil 3D connu sous ce nom. Les équivalents réels gratuits sont Tripo, Meshy, Hunyuan3D, Sloyd, Luma Genie ; voir 3.3.

---

## 2. Vue d'ensemble : six voies, combinées, pas une seule

| Voie | Coût | Compétence requise | Licence type | Meilleur pour |
|---|---|---|---|---|
| A. Banques d'assets CC0 directes | 0 € | Aucune (téléverser dans un dossier) | CC0 (sans attribution) | PNJ animés, props, décors cohérents |
| B. Procédural par scripts (Blender headless / Godot code) | 0 € | Aucune : Arena écrit les scripts | Œuvre originale | Végétation, bâtiments, rochers, volumes |
| C. Éditeurs low-poly légers guidés | 0 € | Très faible (suivre un plan) | Œuvre originale / CC0 | Créatures simples, accessoires, gadgets |
| D. Générateurs IA en ligne, quotas gratuits | 0 € (limites) | Aucune (prompt) | À vérifier par sortie (perso/CC BY/non commercial) | Légendaires, mascottes, objets uniques |
| E. Modèles IA open-source locaux | 0 €, GPU requis | Installation guidée | MIT / licence communautaire | Itérations rapides hors ligne, images → 3D |
| F. Billboards 2D dans la scène 3D | 0 € | Aucune | Œuvre originale | Toutes les créatures en combat |

> La recette d'un projet gratuit et jouable : **A (socle) + B (volume de décor) + F (créatures en combat) + D/E ponctuel (légendaires)**. C et E sont des renforts selon ton matériel.

---

## 3. Les voies en détail

### 3.1 Voie B — Procédural par scripts (le cœur du volume gratuit)

**Principe** : un modèle 3D n'est qu'un graphe de sommets et de faces. Au lieu de le sculpter à la souris, Arena écrit un script Python (Blender) ou du GDScript (Godot) qui le construit paramètre par paramètre ; tu exécutes le script ; le fichier `.glb` apparaît tout seul. Aucune compétence artistique : l'artiste, c'est le code.

**Deux moteurs de script** :

1. **Blender 4.x (gratuit, ~600 Mo, Windows/macOS/Linux)** en mode headless :
   ```
   blender -b --python scripts/blender/props/baobab.py -- --output assets/models/vegetation/baobab_01.glb
   ```
   Arena génère le `.py` : primitives (cylindre tronc, sphères feuillage), couleurs de matériau, graine aléatoire pour les variantes, export GLB. Des frameworks spécialisés existent (`scenic-bpy`) pour villages complets exportés en un petit GLB (~300 Ko pour un village procédural).
2. **Godot lui-même** : `ArrayMesh` pour les formes, `MultiMeshInstance3D` pour disperser des milliers d'arbres/rochers à faible coût CPU, `FastNoiseLite` pour le terrain. Le décor du monde existe alors directement dans le projet, sans aucun fichier externe.

**Branchements directs avec ton document** :
- Afikala : hutte ronde = cylindre + cône de chaume ; baobab = tronc épais + couronne de boules ; dune = plan perturbé ; temple = murets de blocs empilés.
- Ameritopia : pyramide = boîtes en retrait ; canyon = parois de plans rouges ; gratte-ciel = boîtes fines émissives.
- Ashikawa : pagode = toits coniques étagés ; rizière = plans horizontaux terrassés ; dojo = poutres croisées.
- Euroterra : château = tours cylindriques ; cathédrale = arcs ; machine steampunk = cylindres et engrenages (disques crantés procéduraux).

**Végétation** : un unique mesh d'arbre low-poly (3 variantes) instancié des centaines de fois ; herbes = instances planes avec texture ; fleurs/feuilles = particules. C'est ainsi que les mondes ouverts 2D/3D économiques remplissent leurs plates-bandes.

### 3.2 Voie A — Banques CC0 directes (socle cohérent, zéro installation artistique)

| Source | Contenu utile ici | Licence | Formats |
|---|---|---|---|
| **Kenney** (kenney.nl) | Nature, ville, RPG, animaux, meubles, ~20 packs thématiques | CC0, sans attribution, commercial OK | GLB/glTF, FBX, OBJ |
| **Quaternius** (quaternius.com) | Packs low-poly : animaux, nature, donjons, **personnages riggés animés (50+)** | CC0 | FBX, OBJ, glTF, Blend |
| **KayKit Adventurers** (kaylousberg.itch.io) | 5 personnages low-poly riggés + animés + 25 accessoires (armes, boucliers, bâtons) | CC0, commercial sans attribution | FBX, glTF |
| **Poly Pizza** (poly.pizza) | Modèles individuels filtrables, styles variés | CC0 ou CC-BY (vérifier par fiche) | GLB |
| **Sketchfab** | Filtre « Downloadable + CC0 » | Variable, vérifier | GLB/FBX |
| **Mixamo** (mixamo.com, compte Adobe gratuit) | Bibliothèque d'animations humaines (marche, course, attaque, victoire) à coller sur un modèle riggé | Gratuit pour usage personnel/commercial dans le jeu (conditions Adobe à relire) | FBX |

Règle d'intégration : tout est déposé sous `assets/models/<source>/` et référencé dans `data/models.json` (voir 4.2) ; Godot importe au lancement. Si un chemin est absent, le code affiche une primitive placeholder de la bonne taille.

### 3.3 Voie D — Générateurs IA en ligne, quotas gratuits (aucun GPU local requis)

Outil à utiliser **ponctuellement** (légendaires, mascottes, objets signature) ; Arena fournit les prompts et la liste de priorité, tu generates dans le navigateur et tu déposes le GLB.

| Outil | Quota gratuit constaté | Sortie / formats | Licence du gratuit | Usage recommandé |
|---|---|---|---|---|
| **Sloyd** (sloyd.ai) | 1 génération/jour sans compte ; exports GLB/OBJ/FBX | Modèles de jeu « prêts » : maisons, arbres, châteaux, voitures, meubles | Guest : usage personnel uniquement ; commercial en Plus (~15 $/mois, non retenu pour le gratuit) | Bâtiments et props répétitifs, style cohérent low-poly |
| **Meshy** | ~100 crédits/mois (≈3–10 modèles selon réglages) ; exports GLB/FBX/OBJ/USDZ | Textures PBR, auto-rige partielle | Gratuit souvent en CC BY 4.0 (attribution requise) ou Lite non texturé ; à vérifier par modèle | Créatures, personnages texturés |
| **Tripo AI** | ~200 crédits/mois ; exports GLB/FBX/OBJ | Génération rapide, Smart Mesh bas poly | Niveau gratuit : modèles anciens exportables, usage non commercial généralement ; conditions à relire | Prototypes de mascottes, objets |
| **Hunyuan3D interfaces web** | Des quotés gratuits existent sur les versions hébergées (ex. accès web journalier selon les comparateurs) | GLB/OBJ PBR | À vérifier sur l'interface ; les poids locaux ont une licence distincte (3.4) | Variantes de créatures |

Précision importante : les termes gratuits changent souvent et la licence (perso, CC BY, non commercial) s'applique **par fichier généré** ; chaque entrée du registre `data/models.json` doit consigner la source et la licence. Pour un fan-game gratuit non commercial, le mode personnel suffit tant que rien n'est vendu.

### 3.4 Voie E — Modèles IA open-source locaux (si GPU NVIDIA)

| Modèle | Matériel | Licence | Particularité |
|---|---|---|---|
| **TripoSR** (Stability AI) | ~6 Go VRAM ; repli CPU lent possible ; poids ~quelques Go | **MIT** (la plus permissive, commercial sans attribution) | Image → mesh rapide ; pas de textures PBR riches, vertex colors ; parfait pour prototypes et objets simples |
| **TripoSG** (VAST-AI) | Dépôt ~3,5 Go ; environ 4–6 Go VRAM selon variante | MIT | Meilleure qualité que TripoSR, image → 3D |
| **Hunyuan3D 2.0** (Tencent) | ~6 Go VRAM forme seule ; ~16 Go forme + texture | Licence communautaire (relecture obligatoire) | Bon compromis léger |
| **Hunyuan3D 2.1** (Tencent) | ~10 Go VRAM pour la forme ; ~21 Go pour la texture ; ~29 Go complet (un indicateur basse VRAM existe) | Licence communautaire : exclut par exemple certains territoires et exige une licence au-delà d'un seuil d'utilisateurs ; **à vérifier avant tout usage** | Meilleure qualité open, PBR ; 2.5/3.0 sont uniquement hébergés, pas de poids locaux |
| **TRELLIS** (Microsoft) | ~16 Go VRAM conseillés | MIT (à vérifier sur le dépôt) | Image → mesh + textures, orienté Linux/CUDA |

Usage type : tu génères d'abord l'image 2D du monstre (feuille de style, volet 2), tu la passes dans le modèle local, tu récupères un GLB, Arena code l'import et l'aura. Un GPU sans NVIDIA (Intel/AMD) limite fortement l'inférence locale : on bascule alors sur la voie D (web).

### 3.5 Voie C — Éditeurs low-poly guidés (renfort créatures simples)

- **Blockbench** (gratuit, navigateur + bureau) : modélisation par blocs/ low-poly, **squelette + keyframes intégrés**, export glTF/GLB/FBX directement compatibles Godot. Courbe d'apprentissage très faible ; Arena peut fournir des plans (liste de cuboids, position, échelle, rotation) et des pistes d'animation (idle : 2 keyframes ; marche : cycle de 4 keyframes).
- **MagicaVoxel** (gratuit, bureau, très léger) : art voxel (3D pixel), export OBJ ; idéal pour décors secondaires et objets cubiques charmants, esthétique stylisée assumée.

Ces outils ne remplacent pas Blender pour l'organique, mais suffisent pour des créatures chibi et des accessoires du style visuel choisi.

### 3.6 Voie F — Billboards 2D dans la scène 3D (repli maître pour les créatures)

En combat, le Pokémon est un `Sprite3D` toujours orienté caméra, en grande taille, avec ombre portée, aura de particules et caméra cinématique. En overworld, un billboard miniature ou un simple modèle CCX selon la présence voulue. Cette voie donne la meilleure qualité visuelle par effort, et elle **ne dépend d'aucun modèle 3D de créature**.

---

## 4. Intégration au projet

### 4.1 Arborescence assets enrichie
```
assets/models/
├── cc0/kenney_nature/, cc0/quaternius_characters/, cc0/kaykit/
├── procedural/         # GLB produits par scripts Blender (B)
├── hand/               # GLB Blockbench / MagicaVoxel (C)
├── ai_web/             # exports quotas gratuits (D)
├── ai_local/           # exports TripoSG/TripoSR/Hunyuan (E)
└── legendaries/        # les 12 légendaires + mascottes soignées
data/models.json        # registre unifié (source, licence, chemin, placeholder)
scripts/blender/        # scripts .py produits par Arena
tools/                  # raccourcis de lancement (Blender headless, tests Godot)
```

### 4.2 Registre `data/models.json` (exemple)
```json
{
  "id": "baobab_01",
  "categorie": "vegetation",
  "chemin": "assets/models/procedural/baobab_01.glb",
  "source": "blender_script",
  "script": "scripts/blender/props/baobab.py",
  "licence": "original_procedural",
  "auteur": null,
  "animations": [],
  "placeholder": "primitive_tree",
  "tags": ["afikala", "savane", "nuit_et_jour"]
}
```
Chaque entrée documente **licence + source** (obligatoire pour les assets tiers) et le placeholder de repli.

### 4.3 Contrat de production entre Arena et les outils
Arena n'exécute rien ; il produit quatre livrables texte :
1. **Scripts** (`scripts/blender/**.py`) que tu lances en CLI ;
2. **Plans Blockbench** (cuboids, keyframes) que tu recopies ;
3. **Listes de prompts numérotés** pour les outils web (D), avec priorité légendaires → mascottes → props ;
4. **Code Godot** : loader asynchrone, cache d'instances, matériau toon appliqué automatiquement, placeholder si fichier absent.

Exemple de prompt Arena pour un asset procédural :
```
Écris scripts/blender/props/baobab.py pour Blender 4.x headless.
Entrées en arguments: --seed --output. Contraintes: low-poly 3 variantes par graine,
2 teintes de matériau (tronc ocre, feuillage vert olive), pas de texture externe,
export GLB vers le chemin fourni, échelle en mètres (tronc ~3 m, couronne ~4 m),
aucun asset officiel. Affiche la liste des objets exportés à la fin.
```

### 4.4 Budget disque sur 70 Go (large marge)
| Poste | Estimation |
|---|---|
| Godot 4.x | ~1,5 Go |
| Blender 4.x | ~0,6 Go |
| Env. Python + TripoSR/TripoSG | ~4–6 Go |
| Packs CC0 (Kenney + Quaternius + KayKit + Poly sélection) | ~3–6 Go |
| Modèles générés GLB (compacts, low-poly) | ~2–5 Go |
| Sprites 2D, audio, interface | ~1–2 Go |
| Projet, scènes, builds, itérations | ~2–5 Go |
| **Réserve de travail** | **>40 Go** |

Le GPU, lui, est le filtre : sans NVIDIA ≥6 Go de VRAM, on omet la voie E et on utilise A + B + C + D + F.

---

## 5. Feuille de production par phase (rappel des volets précédents)

- **P0** : packs CC0 minimaux (Kenney nature + KayKit Adventurers) ; `data/models.json` ; loader avec placeholder ; palette de matériaux toon.
- **P1.5 — Socle monde 3D** : terrain `FastNoiseLite` ; kit procédural Blender (arbres, rochers, hutte Afikala) ; PNJ CC0 animés (Kofi/Amina en skin recolors) ; test headless de chargement des scènes.
- **P3 — Tranche Afikala** : ~20 props procéduraux ; starters en billboards animés ; premier légendaire testé via quota web (D) ; arène 1 (bayo) décorée.
- **P4 — Afikala complet** : 3 légendaires de la région, décors des 8 arènes, assets Team Poussière.
- **P5 — Régions 2 à 4** : variantes procédurales (pyramide, pagode, château) ; quotas web consacrés aux légendaires restants ; réutilisation des PNJ animés.
- **P6 — Optimisation** : réduction de polygones, textures ≤1024, instances partagées, builds Windows ; vérification `LEGAL.md` (licences, aucun asset officiel).

---

## 6. Règles juridiques applicables aux assets 3D

1. **CC0** (Kenney, Quaternius, KayKit) : usage commercial et personnel sans attribution — socle sûr.
2. **CC BY** (ex. sorties Meshy gratuites, certains Poly Pizza) : citation de l'auteur exigée ; consignée dans `models.json`.
3. **Gratuit perso uniquement** (Sloyd Guest, sorties gratuites Tripo) : acceptable pour un fan-game non commercial privé ; à remplacer ou à passer en licence payante avant toute distribution publique monétisée.
4. **Licences open-source IA** : MIT (TripoSR, TripoSG) permissive ; Hunyuan3D 2.x communautaire avec restrictions territoriales et de seuil — relire le dépôt avant usage ; aucun modèle dérivé d'images officielles Nintendo/Game Freak.
5. **Interdit permanent** : models, sprites, textures, animations et musiques issus des jeux Pokémon ; références officielles en image de référence d'un générateur.
6. Chaque asset tiers : source, licence, auteur, date — archivés dans `data/models.json` pour auditer le build final.

---

## 7. Recommandation finale

1. **Socle immédiat** : voies A (CC0) + B (procédural) + F (billboards) — zéro Euro, zéro GPU, zéro compétence artistique.
2. **Renfort décor** : voie C (Blockbench) pour quelques créatures accessoires et accessoires de dresseurs.
3. **Légendaires et mascottes** : voie D (quotas web gratuits) en priorité, dans l'ordre du scénario ; voie E (TripoSG/TripoSR en MIT) si un GPU NVIDIA est disponible.
4. **Arena reste producteur de texte** : scripts Blender, plans, prompts, code Godot, registre de données ; la chaîne d'exécution est locale et manuelle.

Aucune voie ne demande de payer un abonnement pour démarrer ; les options payantes ne sont que des accélérateurs de confort, jamais des prérequis.
