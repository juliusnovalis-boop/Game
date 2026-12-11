# Solution technique : jeu de 4 régions Pokémon développé avec un AI de codage en mode chat (Arena)

> Objectif : exploiter le fichier `Cartes_regions_Pokemon_modifiees.txt` (régions Afikala, Ameritopia, Ashikawa, Euroterra : 32 arènes, 12 starters évolutifs, 12 légendaires, 4 teams ennemies) sans dépendre de MCP Blender / Unity / Godot / Mesh2Motion ni d'IA de modélisation 3D branchées à l'AI.

---

## 1. Diagnostic réaliste (à lire en premier)

### Pourquoi le niveau graphique exact de Pokémon Épée / Bouclier n'est pas atteignable par un chat de codage
- SWSH a été produit par Game Freak (équipe de plusieurs dizaines de personnes) sur plusieurs années : modèles 3D sculptés, textures peintes, rigging, animation frame par frame, captures de mouvements, shaders maison, météo dynamique, world area open world.
- Un AI en mode chat sort du **texte** : code, données, shaders, étiquettes. Il ne peut pas :
  - sculpter / exporter un modèle 3D riggé (`.glb`, `.fbx`) ;
  - produire des clips d'animation d'un personnage ;
  - peindre des textures haute définition ;
  - piloter Blender ou un éditeur 3D sans MCP, et c'est justement ta contrainte.

### Ce qui EST atteignable
- **Toutes les mécaniques de jeu** : combats au tour par tour, table des types, captures, équipes, évolutions, talents, capacités spéciales, objets régionaux (tes 24 Pokéballs régionales), badges, arènes, PNJ, histoire des 4 teams, sauvegarde, Pokédex. Ça, c'est du code et des données : Arena sait l'écrire.
- **Une direction artistique stylisée cohérente** de qualité fan-game moderne :
  - Niveau A (recommandé) : overworld 2D HD chibi (style Diamant Étincelant / Let's Go) + combats 2D à sprites animés.
  - Niveau B : cartes low-poly 3D cel-shadées (toon) avec monstres en sprites ou billboards.
  - Niveau C : 3D low-poly complet avec assets gratuits réutilisés (limité en diversité).
- Le sentiment « SWSH » (couleurs vives, lumière douce, HUD soigné, caméra dynamique en combat) se reproduit par du **style** (shader toon, palette, interface), pas par des modèles 3D prolifiques.

**Conclusion honnête** : le projet doit viser un *fan-game jouable, complet mécaniquement et soigné visuellement*, avec une esthétique 2D HD ou 2.5D. Le modèle 3D SWSH-like avec des créatures originales en 3D reste hors de portée d'un seul AI en chat.

---

## 2. Principe clé : découpler les trois responsabilités

Arena n'a besoin de piloter **aucun outil graphique**. On répartit le travail :

| Responsabilité | Qui la fait | Comment |
|---|---|---|
| Code moteur, logique de combat, UI, sauvegarde | **Arena (texte)** | Blocs de code enregistrés tels quels dans des fichiers texte |
| Données de jeu (Pokémon, moves, arènes, cartes) | **Arena (texte)** | Fichiers JSON générés depuis ton document de design |
| Assets visuels et sonores (images, modèles, sons) | **Toi, manuellement, hors Arena** | Banques libres (CC0), générateurs d'image externes, Mixamo — déposés dans des dossiers |
| Tests et corrections | Boucle Arena ↔ toi | Tu lances le jeu, tu colles les erreurs, Arena corrige |

Le moteur est conçu pour **charger les assets par convention de nommage** (`assets/sprites/pokemon/flambaobab.png`). L'AI écrit uniquement des identifiants et des chemins ; si un asset manque, un placeholder gris s'affiche : le jeu ne casse jamais.

---

## 3. Stack recommandée : Godot 4 (gratuit, open source, tout en texte)

### Pourquoi Godot 4 est le meilleur choix dans ta contrainte
- Tous ses fichiers de projet sont du **texte brut** : `.gd` (code GDScript), `.tscn` (scènes), `.tres` (ressources), `.json`. Arena peut les produire en blocs de code que tu enregistres sans retouche dans l'éditeur.
- Moteur 2D **et** 3D dans le même outil ; shader toon/cel-shader intégré ; tilemaps pour les cartes 2D ; export Windows / macOS / Linux / Web / Android.
- Lançable en **headless sans interface** pour des tests automatiques : `godot --headless --quit --script tests/battle_test.gd` (aucun MCP nécessaire : c'est une commande terminal que tu exécutes et dont tu copies la sortie).
- Aucun Blender requis : scènes assemblées depuis des primitives dans le code, et modèles `.glb` gratuits déposés dans `assets/models/` sont importés automatiquement au lancement.

### Alternatives (à garder en tête)
| Option | Avantage | Inconvénient |
|---|---|---|
| **Godot 4** (recommandé) | 2D+3D, fichiers texte, gratuit, export large | Il faut écrire le moteur de combat |
| **Three.js + Vite (web)** | Pur HTML/JS, lancé dans le navigateur, aucun install | Moteur de combat et UI plus longs à coder ; moins adapté au RPG tour par tour |
| **RPG Maker MZ / Pokémon Essentials** | Mécaniques Pokémon presque prêtes (Essentials) | Moteur vieillissant (RGSS), graphismes bridés, l'AI apporte peu sur le moteur |

---

## 4. Architecture data-driven (le cœur de la solution)

Au lieu de demander à Arena « le jeu », on lui fait écrire **un moteur générique** + **des données JSON**. Les 4 régions ne sont alors que des fichiers de contenu : une grande partie du travail de P5–P6 sera de la conversion de ton document en JSON.

### Arborescence cible
```
mon-jeu/
├── project.godot
├── SPEC.md                  # ton document de design, nettoyé et résumé
├── ARCHITECTURE.md          # règles écrites par Arena en P0
├── PROGRESS.md              # avancement et bugs connus (tenu à jour)
├── data/
│   ├── types.json           # table des 18 types (efficacités)
│   ├── moves.json           # capacités (type, puissance, précision, effet)
│   ├── pokemon.json         # espèces, stats, talents, évolutions, cries
│   ├── items.json           # 24 Pokéballs régionales, soins, CT...
│   ├── trainers.json        # dresseurs, champions, équipes de gym
│   ├── gyms.json            # 32 arènes (badge, type, salle, récompense)
│   └── maps/
│       ├── afikala/         # villages, routes, arènes, ligue
│       ├── ameritopia/
│       ├── ashikawa/
│       └── euroterra/
├── scenes/                  # scènes .tscn (texte) générées par Arena
│   ├── overworld/
│   ├── battle/
│   └── ui/
├── scripts/                 # code moteur .gd
│   ├── core/ (party, save, inventory, pokedex)
│   ├── battle/ (moteur de combat, IA adverse, capture)
│   └── world/ (déplacement, collisions, rencontres, caméra)
├── assets/
│   ├── sprites/pokemon/  sprites/tilesets/  sprites/characters/
│   ├── models/             # .glb optionnels (3D)
│   ├── animations/         # feuilles de sprites ou .fbx Mixamo
│   ├── audio/music/  audio/sfx/
│   └── shaders/toon.gdshader
└── tests/                   # scripts headless de vérification
```

### Schémas JSON minimaux (à faire valider par Arena en P0)

`data/types.json` — table d'efficacité (18 types) :
```json
{
  "Feu":     {"efficaceContre": ["Plante", "Glace", "Insecte", "Acier"], "resisteContre": ["Feu", "Eau", "Roche", "Dragon"], "immunContre": []},
  "Eau":     {"efficaceContre": ["Feu", "Sol", "Roche"], "resisteContre": ["Feu", "Eau", "Glace", "Acier"], "immunContre": []}
}
```

`data/pokemon.json` (extrait Afikala) :
```json
{
  "id": "flambaobab",
  "nom": "FLAMBAOBAB",
  "region": "afikala",
  "types": ["Feu"],
  "stats": {"pv": 45, "attaque": 52, "defense": 43, "attaqueSpeciale": 60, "defenseSpeciale": 50, "vitesse": 55},
  "talents": ["Brasier"],
  "evolutions": [
    {"vers": "brulacacia", "niveau": 16},
    {"vers": "infernobaobab", "niveau": 36}
  ],
  "description": "Ce petit Pokémon porte une graine de baobab brûlante sur la tête...",
  "cry": "audio/cries/flambaobab.ogg",
  "sprite": "assets/sprites/pokemon/flambaobab.png"
}
```

`data/moves.json` :
```json
{"nom": "Rugissement d'Aurore", "type": "Feu/Fee", "puissance": 150, "precision": 90, "priorite": 0, "effet": {"metMeteo": "soleilIntense"}, "pp": 5}
```

`data/trainers.json` (champion Bayo, arène 1 Afikala) :
```json
{
  "id": "bayo", "nom": "BAYO", "role": "champion", "gym": "gym_afikala_1",
  "badge": "Badge Rythme", "typeSpecialise": "Normal",
  "equipe": [{"espece": "rattatac_afik", "niveau": 14, "moves": ["Charge", "Coup rapide"]},
             {"espece": "girafarig_afik", "niveau": 16, "moves": ["Psycho", "Mimi-queue"]}],
  "phrase": "Le rythme de la savane coule dans mes veines ! Montre-moi ta cadence !"
}
```

`data/maps/afikala/village_soleilna.json` :
```json
{
  "id": "village_soleilna", "tileset": "savane_nuit_jour",
  "connexions": [{"vers": "route_1", "bordure": "sortie_nord"}],
  "pnj": [{"id": "prof_baobara", "position": [3, 7], "dialogue": "data/dialogues/baobara.json"}],
  "centresPokemon": [{"position": [5, 5], "infirmiere": "Amara"}],
  "boutiques": [],
  "evenements": [{"type": "choixStarter", "declencheur": "labo_baobara"}]
}
```

Le moteur est générique : ajouter une région = ajouter des JSON, pas réécrire de code.

---

## 5. Direction artistique réaliste

### Niveau A recommandé : 2D HD chibi (cible visuelle prioritaire)
- Overworld : vue de dessus à 45°, tuiles HD, personnages chibi 2–3 frames de marche.
- Combat : sprites agrandis en deux plans (dresseur + Pokémon), fond d'arène peint style culturel (case africaine, pyramide, pagode, colisée), effets de capacités en particules.
- UI inspirée de SWSH : cartes de PV en barre arrondie, fenêtres translucides, typographie grasse, transitions dynamiques. Tout cela est du code d'interface : Arena l'écrit.

### Niveau B : cartes 3D low-poly cel-shadées
- Shader toon (rampe de dégradé + contour) écrit par Arena dans `assets/shaders/toon.gdshader`.
- Décor : primitives + packs CC0 (Kenney nature/city) ; monstres = sprites billboard ou modèles CC0 simples.
- Caméra 3/4 suivi du joueur, comme SWSH dans les villes.

### Règles asset (valables pour A et B)
1. **Un style fixé dès le départ** : une fiche de style (palette, proportions, fond transparent, orientation) servie à chaque génération d'image externe.
2. Pas de rigging pour les créatures : sprites 2D = zéro contrainte d'animation 3D.
3. Prioriser le placeholder : tout asset absent = carré gris avec l'ID écrit dessus ; l'AI programme, tu complètes les visuels ensuite.

---

## 6. Pipeline assets sans aucun MCP

| Besoin | Source externe (toi, quelques minutes par lot) | Intégration dans le projet |
|---|---|---|
| Tuiles de décor, meubles, bâtiments | Kenney.nl (CC0), OpenGameArt.org | Dossier `assets/sprites/tilesets/`, référence par carte JSON |
| Sprites des Pokémon et personnages | Générateur d'image externe (un outil séparé d'Arena) avec fiche de style ; fond transparent | `assets/sprites/pokemon/<id>.png` ; frames de marche en spritesheet, liste de frames en JSON |
| Modèles 3D optionnels (décor, PNJ humains) | Modèles CC0 Sketchfab / Poly Pizza ; animations gratuites Mixamo (FBX) | `assets/models/` ; Godot importe au lancement ; le code attache l'animation par nom de fichier |
| Musique d'ambiance par lieu | Packs audio CC0 (Kenney Audio, Freesound filtre CC00) | `assets/audio/music/<carte>.ogg` ; l'ID est lu dans le JSON de carte |
| Cris des Pokémon | Synthèse ou samples libres, un fichier court par espèce | `assets/audio/cries/<id>.ogg`, joué à la capture et au combat |
| Shaders / contours / effets | Écrits par Arena (`.gdshader`, particules en scène) | Aucun asset externe requis |

Point important : **l'IA de modélisation 3D n'est pas obligatoire**. En 2D, un générateur d'images classiques remplit 90 % du besoin visuel. En 3D, les modèles gratuits réutilisables suffisent pour un décor stylisé.

---

## 7. Méthode de travail avec Arena (boucle reproductible)

### Fichiers de pilotage à maintenir
1. `SPEC.md` : ton document nettoyé (région par région, listes à plat).
2. `ARCHITECTURE.md` : validé en P0 (règles de nommage, structure des scènes, conventions de données).
3. `PROGRESS.md` : dernière phase terminée, bugs ouverts, prochaine tâche.

### Boucle par tâche
1. Tu copies la section de SPEC/ARCHITECTURE/PROGRESS pertinente + un prompt de tâche avec **critères d'acceptation**.
2. Arena répond par : liste exacte des fichiers à créer/modifier (chemins absolus du projet) + contenu complet de chaque fichier.
3. Tu enregistres les fichiers dans l'arborescence, tu lances Godot (ou le test headless).
4. Tu colles le message d'erreur / la sortie du test ; Arena corrige.
5. Commit Git à chaque étape fonctionnelle (retour arrière possible).

### Règles d'or des prompts
- Une fonctionnalité par prompt (ex. « moteur de capture », « centre de soin », « arène Bayo »), jamais « fais tout le jeu ».
- Exiger toujours : chemins de fichiers exacts, cas de test décrits, message d'erreur attendu géré, placeholder si asset manquant.
- Interdire à Arena d'inventer des noms de fichiers d'assets : il écrit l'identifiant, le code cherche le fichier et affiche le placeholder sinon.

### Exemple de prompt-cadre (à réutiliser)
> « Projet Godot 4, arborescence conforme à ARCHITECTURE.md. Tu es le moteur ; tu n'as aucun accès aux outils, tu produis uniquement du texte à enregistrer. Tâche : X. Critères d'acceptation : 1)… 2)… 3)… Réponds par la liste des fichiers puis leur contenu complet, avec les chemins exacts, et un script de test headless vérifiant le comportement. »

---

## 8. Feuille de route (phases)

- **P0 — Socle** : arborescence, `project.godot`, `types.json` (table complète des 18 types), schémas JSON validés, architecture écrite.
- **P1 — Moteur de combat** : combat simple deux Pokémon, dégâts selon types, PP, retraite, capture avec tes balls régionales, EXP, niveau, évolution par niveau, test headless.
- **P2 — Overworld** : déplacement 4 directions, collisions, herbes hautes / rencontres, sauvegarde JSON, équipe (6 emplacements + boîte), sac, Pokédex basique, centre de soin, magasin.
- **P3 — Tranche jouable Afikala** : village Soleilna, laboratoire du Prof. Baobara, choix des 3 starters, rival (Kofi/Amina), route 1, arène Bayo (Rythme), première rencontre Team Poussière.
- **P4 — Afikala complet** : 8 arènes, 3 starters évolués, 3 légendaires (Soleonix, Lunafrika, Gaïatitan), Sekhmet et son plan, ligue au Kilimanjaro.
- **P5 — Réplication de contenu** : scripts d'import du document → JSON pour Ameritopia, Ashikawa, Euroterra ; carte par ville/route ; datasets de dresseurs et Pokédex régionaux.
- **P6 — Polish** : shader toon, musique par lieu, effets de capacités, équilibrage des niveaux, export build Windows (et Web optionnel).

Ordre de priorité : **un seul région d'abord, jouable et aboutie**, puis les autres. Étendre le contenu en données est rapide ; étendre le moteur est lent.

---

## 9. Note légale
- Projet de fan-game **non commercial** : usage personnel ou communautaire privé.
- « Pokémon », « Poké Ball », les noms officiels, sont des marques de Nintendo/Game Freak/The Pokémon Company ; une publication publique téléchargeable sous ces marques expose à une demande de retrait.
- Tes créatures (Flambaobab, Soleonix, etc.) et tes régions sont originales : pour toute diffusion, remplace la marque globale (« Pokémon » → nom inventé, « Pokéball » → tes noms de balls) et conserve tes noms propres.

---

## 10. Prompt de démarrage P0 à coller dans Arena

```
Rôle : ingénieur qui génère un jeu Godot 4 (GDScript, fichiers texte uniquement).
Contrainte : tu n'as aucun outil ni MCP ; tu produis uniquement des blocs de code texte
qu'on enregistre dans des fichiers. Tout asset graphique absent doit afficher un placeholder.

Livrables P0 (réponds par fichiers complets, chemins exacts) :
1. ARCHITECTURE.md : règles de nommage, structure des scènes, conventions des données,
   règle du placeholder, commande de test headless.
2. project.godot minimal (nom du projet, taille de fenêtre 960x540, autoload Core).
3. data/types.json : table complète des 18 types (efficace / résiste / immun).
4. Schémas validés (JSON Schema ou exemples) pour pokemon.json, moves.json, items.json,
   trainers.json, gyms.json, maps/*.json.
5. scripts/core/save.gd (sauvegarde JSON), scripts/core/party.gd (équipe de 6),
   scripts/core/inventory.gd (sac + objets), scripts/core/pokedex.gd.
6. Une scène vide de test qui affiche le nom de la carte et le niveau d'équipe.
7. tests/p0_test.gd : script headless qui charge les JSON, vérifie qu'aucun doublon
   d'id et que tous les types existent dans types.json ; affiche "P0 OK".

Règles : chemins relatifs à la racine du projet ; aucune dépendance externe ;
commentaires en français ; pas de code inventé pour des assets inexistants.
```

Après P0, enchaîne P1 avec un prompt de même forme (moteur de combat + test headless de dégâts Feu/Plante/Eau).
