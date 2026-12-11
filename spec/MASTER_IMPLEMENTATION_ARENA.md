# MASTER — Implémentation du jeu des Quatre Continents avec Arena (fiche de référence unique)

> Fichier consolidé à coller dans Arena, section par section au fil des phases.
> Projet : jeu de RPG au tour par tour, quatre régions inspirées des continents, basé sur `Cartes_regions_Pokemon_modifiees.txt`.
> Moteur : **Godot 4 (GDScript)** · Cible : **monde 3D low-poly cel-shadé + créatures en sprites billboards** · Modèle de production : Arena écrit du **texte** (code, JSON, shaders, scripts) ; l'utilisateur enregistre les fichiers, exécute les commandes, colle les retours.
> Annexes détaillées : `SOLUTION_jeu_arena_pokemon.md`, `SOLUTION_2_mecaniques_boost_visuel_gratuit.md`, `SOLUTION_3_3D_et_types_culturels.md`, `SOLUTION_4_production_assets_3D_concrets.md`.

---

## 0. Rôle d'Arena et règles de production (non négociables)

1. Arena est un **fournisseur de texte** : il ne dispose d'aucun MCP Blender/Unity/Godot, d'aucun générateur 3D et d'aucun accès disque. Il produit des blocs de code à enregistrer tels quels.
2. Chaque réponse doit lister **les chemins exacts des fichiers** à créer/modifier, puis leur contenu complet.
3. **Placeholder systématique** : tout asset (modèle, sprite, son, texture) manquant est remplacé par une primitive ou un rectangle gris portant l'ID ; le jeu ne doit jamais crasher pour un asset absent.
4. Tout test est **headless** : `godot --headless --quit --script tests/<script>.gd` ; Arena demande la sortie attendue (ex. `P0 OK`).
5. Un commit Git par phase fonctionnelle ; jamais de modification destructive sans instruction explicite.
6. Textes et noms **originaux** : aucun nom, logo, sprite, musique ou animation issu des jeux Pokémon ; voir section 12.
7. Une tâche = un prompt avec critères d'acceptation ; jamais de « génère tout le jeu » en une fois.
8. Convention de chemins relatifs à la racine du projet ; commentaires en français ; aucune dépendance externe non listée en section 11.

---

## 1. Vue d'ensemble du jeu

### 1.1 Identité (nom de travail, à remplacer pour diffusion)
- Titre interne : **« Les Monstres des Quatre Continents »**.
- Prémisse : le joueur choisit un dresseur dans la région de départ (Afikala), reçoit un starter, parcourt huit arènes par continent, contrarie la team locale de chaque région, puis affronte la Ligue régionale avant de traverser au continent suivant.
- Boucle de jeu : exploration 3D → rencontres sauvages → combats au tour par tour → captures/évolutions → badges → arènes → scénario de team → Ligue → traversée vers la région suivante.

### 1.2 Cible visuelle
- Monde : 3D low-poly, shader toon (rampe 3 teintes + contour fin), palette vive par région, caméra 3/4 suivie.
- Créatures : **billboards Sprite3D** en combat (grande taille, orientés caméra, ombre portée, aura de particules) ; mini-billboards ou modèles CC0 en overworld.
- Interface : HUD 2D au-dessus de la 3D (PV, menu, sac, carte, badges, écran de boost).

### 1.3 Carte mondiale accessible dès le début (exigence clé)
- Objet clé **« Carte des Quatre Continents »** remis dans le sac dès l'intro (première interaction au laboratoire).
- Écran de carte mondiale ouvert depuis le menu (touche Y / bouton menu) **dès la première partie** : les quatre continents en panneaux, position du joueur, points de traversée, régions verrouillées grisées avec leur condition.
- **Hypothèse de progression retenue** : consultation libre dès le début ; **traversées débloquées par les badges et le scénario**. Paramètre de réglage dans `data/world.json` :
  ```json
  { "travel": { "openFromStart": false, "showLockedRegions": true } }
  ```
  Passer `openFromStart: true` ouvre toutes les traversées en mode bac à sable, sans changer le reste du moteur.

### 1.4 Traversées entre régions
| Liaison | Point A → Point B | Condition de déblocage |
|---|---|---|
| Afikala → Ameritopia | Cap Espérance ↔ Port Marítimo | 8 badges Afikala + vaincre Sekhmet |
| Ameritopia → Ashikawa | Côte caraïbe ↔ Île aux Épices | 8 badges Ameritopia + vaincre Cortez |
| Ashikawa → Euroterra | Steppe du Vent ↔ Fjords du Nord | 8 badges Ashikawa + vaincre Raiden |
| Retours libres | Tous points de traversée débloqués | Une fois la liaison ouverte |

---

## 2. Architecture technique Godot 4

### 2.1 Arborescence racine
```
projet/
├── project.godot
├── SPEC.md  ARCHITECTURE.md  PROGRESS.md  LEGAL.md
├── data/
│   ├── world.json            # traversées, déblocages, réglages
│   ├── types.json            # 18 types de base + 20 culturels + Lumière
│   ├── typechart.generated.json
│   ├── moves.json
│   ├── pokemon.json
│   ├── items.json            # balls régionales, soins, CT
│   ├── accessories.json      # cosmétiques + objets de boost
│   ├── trainers.json
│   ├── gyms.json
│   ├── boosts.json           # règles des 7 mécaniques
│   ├── models.json           # registre assets 3D (source, licence, placeholder)
│   ├── sprites.json          # frames des billboards
│   ├── dialogues/
│   └── maps/
│       ├── afikala/  ameritopia/  ashikawa/  euroterra/
├── scenes/
│   ├── world/ (world_map.tscn, player.tscn, region_world.tscn)
│   ├── battle/ (battle.tscn, billboard_pokemon.tscn)
│   ├── ui/ (hud.tscn, menu.tscn, world_map_ui.tscn, bag.tscn, party.tscn, badges.tscn)
│   └── centers/ (pokecenter.tscn)
├── scripts/
│   ├── core/ (save, party, inventory, pokedex, flags)
│   ├── battle/ (engine, types, boosts, capture, ai_opponent)
│   ├── world/ (player_controller, encounters, camera, map_loader, travel)
│   └── assets/ (model_registry, sprite_player, audio_manager)
├── assets/
│   ├── models/ (cc0/, procedural/, hand/, ai_web/, ai_local/, legendaries/)
│   ├── sprites/ (pokemon/, characters/, tiles/, types/, items/, ui/)
│   ├── backgrounds/  audio/music/  audio/sfx/  audio/cries/
│   └── shaders/ (toon.gdshader, outline.gdshader, particles)
├── scripts_blender/ (props_*.py générés par Arena)
└── tests/ (p0_types.gd, p1_battle.gd, p1_boosts.gd, p15_world.gd, …)
```

### 2.2 Principes moteur
- **Data-driven** : toute espèce, capacité, arène, carte, objet, boost est une donnée JSON ; le code est générique.
- **Chargement de carte** : `map_loader` lit `data/maps/<region>/<carte>.json` (liste de nœuds 3D : modèle/primitive, position, rotation, échelle, PNJ, déclencheurs, encounters) et instancie la scène.
- **Registre modèle** : `models.json` résout `id → chemin GLB` ; absence → placeholder primitive de même enveloppe.
- **Sauvegarde** : `save_slot.json` (équipe, sac, badges, flags de scénario, position, région courante, accès débloqués).
- **Flags de scénario** : table `flags` (starterChoisi, badge_Rythme, chefSekhmetBattu, traverséeAmeritopia, …) consommée par les PNJ et les verrous de carte.

---

## 3. Différenciation des quatre régions (exigence prioritaire)

Chaque région se distingue sur six axes : **palette, géométrie/props, ambiance sonore, types dominants, mécanique de boost signature, narrative (professeur, rival, team, légendaires, arènes, balls, centres)**.

### 3.1 Tableau visuel et environnement

| Axe | Afikala | Ameritopia | Ashikawa | Euroterra |
|---|---|---|---|---|
| Biome principal | Savane, désert, forêt de baobabs, lacs | Plaines, canyons, jungle, mégapole, glaciers | Rizières, bambous, néons, temples, steppe | Méditerranée, forêts brumeuses, château, fjords |
| Palette clés | Ocre `#C98A3B`, rouge terre `#9E4A2E`, vert olive `#6E7F3C`, or `#E8B84B` | Terracotta `#B4553A`, vert jungle `#2E7D4F`, bleu glace `#7FB8D8`, cuivre `#C47A4A` | Encre `#2F3A4A`, rouge soleil `#C8402E`, vert bambou `#5E9E5A`, violet nuit `#4A3A6E` | Pierre `#8A8F88`, or `#C9A24A`, brouillard vert `#7E9688`, bleu nuit `#3E4A66` |
| Ciel / lumière | Chaleureux, poussière dorée | Contrastes forts, orages en plaine | Brume verte puis néons nocturnes | Brume froide, vitraux colorés |
| Kits de props | Huttes rondes, baobabs, masques, palmiers d'oasis | Pyramides, mesas, gratte-ciel, grandes fougères | Pagodes, arches, torii, blocs de néon, bambous | Tours de pierre, toits d'ardoise, engrenages, longships |
| Musique | Rythmes djembé, percées vocales | Flûtes plaines, rythmes tribus, synthèse orage | Flûtes shakuhachi, percées douces, synthèse techno | Cordes médiévales, cuivres, bruits de mer |
| Centre Pokémon | Hutte à toit de chaume doré, totem lumineux, tissus wax | Ranch + fresques aztèques, diner chaleureux | Pagode-temple, jardin zen, bassin à koï | Auberge taverne, cheminée, poutres apparentes |
| Infirmière | Amara + Guérilion (Normal/Fée) | Sierra + Bisonpanse (Normal/Fée) | Sakura + TSURUKEA (Vol/Fée) | Élise + LICORNÉA (Fée/Normal) |

### 3.2 Tableau gameplay

| | Afikala | Ameritopia | Ashikawa | Euroterra |
|---|---|---|---|---|
| Professeur | Baobara (symbiose) | Sequoia (adaptation) | Ginkgo (évolution spirituelle) | Darwin (sélection naturelle) |
| Rival(e) | Kofi / Amina | Diego / Maple | Ren / Hana | Arthur / Elara |
| Starters | Flambaobab 🔥 / Caméléolia 🌿 / Hippotide 💧 | Coyotflamme / Racovert / Castoreau | Tanukiflam / Pandaboo / Koïryu | Dragonnet / Faeloup / Phoquevalier |
| Légendaires | Soleonix, Lunafrika, Gaïatitan | Thundereagal, Quetzacoatl, Wendimoth | Shinryūjin, Byakkomara, Genbūshin | Cervanctus, Fenrixion, Arthurion |
| Team ennemie | Poussière (Sekhmet ; Aridus, Sirocca) | Conquête (Cortez ; Golden, Victoria) | Shogunate (Raiden ; Kunoichi, Daimyo) | Couronne (Malachar ; Baron, Comtesse, Inquisiteur) |
| Boost signature | **Masqu'Éveil** | **Totem-Spirit** | **Satori-Yōkai** | **Bénédiction Runique** |
| Types dominants | Sable, Savane, Solaire, Ancêtre, Sonore | Orage, Totem, Jungle, Boréal, Industrie | Yōkai, Bois, Vent, Karma, Néon | Runique, Brume, Chevalerie, Temps, Marin |
| Ligue | Mont Kilimanjaro | Glaciers du Grand Nord | Himalaya | Château Excalibur |
| Ville de départ | Village Soleilna | Village Maïzena | Village Rizikawa | Village Provencia |

### 3.3 Arènes (32) et types finaux
| Région | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Afikala | Bayo Normal/Sonore | Nala Insecte | Mariame Eau | Kwame Plante/Savane | Zuberi Feu/Solaire | Sanaa Spectre/Ancêtre | Tariq Sol/Sable | Mandela Combat |
| Ameritopia | Pepe Plante/Jungle | Ixchel Psy/Totem | Clay Roche | Flora Poison/Jungle | Stone Électrik/Industrie | Autumn Fée | Grizzwald Acier | Aurora Glace/Boréal |
| Ashikawa | Rajan Feu | Coralia Eau | Tetsuo Acier/Chevalerie | Hinata Roche/Temps | Cyber Électrik/Néon | Mei Lin Plante/Bois | Bodhi Psy/Karma | Khan Dragon/Vent |
| Euroterra | Olivia Plante | Marco Eau/Marin | Bella Normal | Gladius Combat/Chevalerie | Vulcain Acier/Temps | Célestia Fée/Lumière | Grimm Ténèbres/Brume | Bjorn Glace/Runique |

Badges : Rythme, Colonie, Courant, Canopée, Cratère, Ancêtre, Mirage, Courage (Afikala) ; Récolte, Prophétie, Strate, Venin, Néon, Enchantement, Forge, Polaire (Ameritopia) ; Épice, Perle, Lame, Magma, Circuit, Bambou, Nirvana, Dynaste (Ashikawa) ; Provence, Ancre, Artiste, Gladiateur, Engrenage, Vitrail, Crépuscule, Fjord (Euroterra).

---

## 4. Données de jeu : schémas de référence

### 4.1 `data/types.json` (extrait ; tableau complet à générer en P0)
```json
{
  "id": "solaire", "nom": "Solaire", "couleur": "#E8B84B", "region": "afikala",
  "origineCulturelle": "Culte du soleil et du lion de savane",
  "efficacite": {"fortContre": ["spectre","plante","glace"],
                 "resisteContre": ["feu","sol","roche"],
                 "faibleContre": ["eau","glace","roche"], "immunContre": []},
  "mecanique": {"meteoBoost": "soleilIntense", "soinParTourSoleil": 0.06},
  "icone": "assets/sprites/types/solaire.png"
}
```
Périmètre : 18 types génériques + `solaire, sonore, sable, ancetre, savane, totem, orage, jungle, boreal, industrie, yokai, bois, vent, karma, neon, rune, brume, chevalerie, temps, marin` + `lumiere`. Test P0 : symétrie des efficacités, 2–5 faiblesses par type, validité des références.

### 4.2 `data/pokemon.json`
```json
{
  "id": "flambaobab", "nom": "FLAMBAOBAB", "region": "afikala",
  "types": ["feu"],
  "stats": {"pv":45,"attaque":52,"defense":43,"attaqueSpeciale":60,"defenseSpeciale":50,"vitesse":55},
  "talents": ["brasier"],
  "evolutions": [{"vers":"brulacacia","niveau":16},{"vers":"infernobaobab","niveau":36}],
  "movesAppris": [{"niveau":1,"capacite":"charge"},{"niveau":8,"capacite":"flammeche"}],
  "description": "Ce petit Pokémon porte une graine de baobab brûlante sur la tête...",
  "sprite": "assets/sprites/pokemon/flambaobab.png",
  "cry": "assets/audio/cries/flambaobab.ogg",
  "boosts": {
    "ascendance": {"nomForme":"BRÛLACACIA ÉVEILLÉE","multiplicateurs":{"attaque":1.30,"vitesse":1.20},
      "types":["feu","plante"],"talent":"secheresse","visuel":"assets/sprites/pokemon/brulacacia_asc.png"}
  }
}
```

### 4.3 `data/moves.json`
```json
{"id":"rugissement_aurore","nom":"Rugissement d'Aurore","types":["feu","fee"],
 "puissance":150,"precision":90,"pp":5,"priorite":0,"effet":{"metMeteo":"soleilIntense"}}
```

### 4.4 `data/items.json` — balls régionales (extrait Afikala)
```json
{"id":"savane_ball","nom":"Savane Ball","categorie":"ball","bonus":
 {"zone":["savane","herbes_hautes"],"multiplicateur":3},
 "visuel":"assets/sprites/items/savane_ball.png"}
```
Complet : Savane, Djembé, Baobab, Oasis, Masque, Safari Afik ; Canyon, Liberty, Totem, Jungle, Glacier, Rodéo ; Zen, Origami, Samouraï, Lotus, Encens, Dragon ; Chevalier, Gothique, Couronne, Rune, Rose, Horloge.

### 4.5 `data/accessories.json`
```json
{"id":"bracelet_titan","nom":"Bracelet Titanesque d'Afikala","emplacement":"poignet",
 "categorie":"objet_boost","deblocage":"badge_rythme","activeMecanique":"forme_titanesque",
 "visuel":"assets/sprites/items/bracelet_titan.png"},
{"id":"collier_dent","nom":"Collier de dent de Kofi","emplacement":"cou",
 "categorie":"cosmetique","visibleSur":["dresseur_kofi"],"bonusCombat":null}
```

### 4.6 `data/trainers.json` (champion exemple)
```json
{"id":"bayo","nom":"BAYO","role":"champion","gym":"gym_afikala_1","badge":"badge_rythme",
 "typeSpecialise":["normal","sonore"],
 "equipe":[{"espece":"rattatac_afik","niveau":14,"moves":["charge","coup_rapide"]}],
 "boostUtilise":null,"phrase":"Le rythme de la savane coule dans mes veines !"}
```

### 4.7 `data/maps/afikala/village_soleilna.json`
```json
{"id":"village_soleilna","region":"afikala","tilesetTheme":"savane","ciel":"chaud_dore",
 "connexions":[{"vers":"route_1","sortie":"nord"}],
 "pieces3D":[{"modele":"hutte_ronde","pos":[0,0,4],"rot":[0,90,0],"echelle":1}],
 "pnj":[{"id":"prof_baobara","pos":[3,0,7],"dialogue":"dialogues/baobara_intro.json"}],
 "centresPokemon":[{"pos":[5,0,5],"infirmiere":"amara"}],
 "boutiques":[{"pos":[6,0,5],"stock":["potion","savane_ball"]}],
 "evenements":[{"type":"choixStarter","declencheur":"labo_baobara"}],
 "rencontres":[]}
```

---

## 5. Les sept systèmes de boost (règles globales)

| Mécanique | Origine inspirée | Règle courte | Objet déclencheur | Limite |
|---|---|---|---|---|
| Ascendance | Méga-Évolution | Forme de combat : stats ×1.25–1.35, talent/type possibles | Gemme d'Ascendance tenue | 1/Pokémon/combat |
| Frappe Héritage | Capacité Z | Capacité amplifiée ×1.8–2.2, effet garanti | Relique Héritage tenue | 1/combat |
| Forme Titanesque | Dynamax | 3 tours, PV ×2.5, capacités Titan de zone | Bracelet Titanesque (dresseur) | 1/combat ; exclusif avec Ascendance |
| Masqu'Éveil (Afikala) | Original culturel | 3 tours : Déf ×1.3, type Ancêtre/Spectre ajouté, soin 25% à l'entrée | Masque Ancestral | 1/combat |
| Totem-Spirit (Ameritopia) | Original culturel | 4 tours : stat ×1.25 selon l'esprit, signature ×1.5, météo brève | Totem d'Esprit | 1/combat |
| Satori-Yōkai (Ashikawa) | Original culturel | 3 tours : immunité statut, priorité +1, aura élémentaire | Parchemin Satori | 1/combat |
| Bénédiction Runique (Euroterra) | Original culturel | 4 tours : absorbe 30% dégâts, super-efficaces −25%, riposte | Rune du Serment | 1/combat |

Règles transverses : un seul boost actif par Pokémon ; objets non consommés ; réinitialisation entre combats ; adversaires de rang l'utilisent ; affinité de type ×1.2 (voir volet 2, section 4).

---

## 6. Moteur de combat (périmètre P1)

- Tour par tour : choix capacité / objet / changer de Pokémon / fuite ; priorité par `priorite`, puis vitesse.
- Dégâts : formule simplifiée fidèle à l'esprit (niveau, attaque/défense, puissance, STAB ×1.5, multiplicateur de `typechart.generated.json`, aléa 0.85–1.00).
- Statuts : poison, paralysie, sommeil, brûlure, gel ; altérations propres aux nouveaux types via `mecanique`.
- Capture : calcul de taux basé sur PV restants, statut, multiplicateur de la ball régionale ; animation en étapes ; entrée au Pokédex.
- EXP et niveaux : courbe simple ; évolution par niveau au tour montant ; écran d'évolution.
- Intelligence adverse : choix de capacité par efficacité calculée ; usage d'objet de soin à seuil de PV ; boost au moment clé.
- Tests headless P1 : dégâts Feu > Plante, non très efficace Eau sur Feu, capture Savane Ball ×3 en savane, évolution niveau 16, exclusivité des boosts, recharge entre combats.

---

## 7. Pipeline assets (rappel opérationnel)

1. **CC0 socle** : Kenney nature/ville/RPG ; Quaternius personnages animés ; KayKit Adventurers ; Poly Pizza sélection. Dépôt `assets/models/cc0/`.
2. **Procédural** : scripts Blender headless (`scripts_blender/props_*.py`) pour végétation/huttes/pagodes/châteaux ; instances Godot pour la dispersion.
3. **Créatures combat** : billboards 2D (`sprites/pokemon/<id>.png`), frames dans `sprites.json` ; légendaires : auras de particules + caméra orbitale.
4. **Renforts IA gratuits** : quotas web (Sloyd, Meshy, Tripo) réservés aux légendaires/mascottes ; open-source local TripoSG/TripoSR si GPU ≥6 Go ; toute source/licence tracée dans `models.json`.
5. **Audio** : musiques CC0 par région/carte ; cris courts ; sfx clés ; chemin lu dans la carte JSON.
6. **Placeholder** : tout asset manquant → primitive/rectangle gris avec l'ID ; aucune erreur bloquante.

---

## 8. Feuille de route et livrables Arena

### P0 — Socle
Livrables : `project.godot`, `ARCHITECTURE.md`, `data/types.json` + matrice, schémas JSON validés, `data/world.json`, `models.json` vide à structure, `scripts/core/save.gd`, `party.gd`, `inventory.gd`, `pokedex.gd`.
Test : `tests/p0_types.gd` → `P0 OK`.

### P1 — Combat + boosts
Livrables : `scripts/battle/engine.gd`, `types.gd`, `boosts.gd`, `capture.gd`, `ai_opponent.gd`, `scenes/battle/battle.tscn` ; données minimalistes (6 espèces de test, 12 capacités).
Test : `tests/p1_battle.gd`, `tests/p1_boosts.gd` → `BATTLE OK`, `BOOSTS OK`.

### P1.5 — Monde 3D
Livrables : shader toon, `player_controller.gd`, `camera_rig.gd`, `map_loader.gd`, terrain `FastNoiseLite`, kit primitives par thème, `billboard_pokemon.tscn`, `model_registry.gd` avec placeholder.
Test : `tests/p15_world.gd` chargeant un village test → `WORLD OK`.

### P2 — Overworld complet
Livrables : collisions, rencontres (herbes/sable/jungle), `pokecenter`, boutique, sac, équipe, Pokédex, **écran `world_map_ui.tscn` ouvert dès l'intro**, sauvegarde/chargement, flags de scénario.
Test : `tests/p2_overworld.gd` → `OVERWORLD OK`.

### P3 — Tranche Afikala jouable
Contenu : village Soleilna, laboratoire Baobara, choix des 3 starters, rival Kofi/Amina, route 1, arène Bayo (Sonore), première rencontre Team Poussière, Masqu'Éveil débloqué, carte mondiale affichant les quatre régions (trois grisées).
Test : scénario scripté headless jusqu'au badge Rythme.

### P4 — Afikala complet
8 arènes, 3 lignes de starters évolutives, Soleonix/Lunafrika/Gaïatitan, Sekhmet et admins, Ligue du Kilimanjaro, déblocage de la traversée vers Ameritopia.

### P5 — Régions 2 à 4
Données complètes (espèces, dresseurs, cartes, balls, boosts Totem-Spirit / Satori-Yōkai / Bénédiction Runique), kits de props par continent, liaisons de traversée, ligues respectives.

### P6 — Polish et build
Équilibrage de la matrice de types, audio par carte, particules, caméras d'arène, optimisation GLB, build Windows, audit `LEGAL.md`, sauvegarde de démo.

---

## 9. Prompts Arena prêts par phase

### P0
```
Rôle : moteur Godot 4, GDScript et JSON, fichiers texte uniquement, aucun outil externe.
Règles : chemins exacts, placeholder si asset manquant, test headless, commentaires français,
noms et textes originaux (aucun terme officiel).
Livrables P0 :
1. ARCHITECTURE.md conforme à la section 2 du master.
2. data/world.json avec travel.openFromStart=false et showLockedRegions=true.
3. data/types.json : 18 types génériques + les 20 types culturels + lumiere ; matrice
   data/typechart.generated.json ; data/items.json schéma balls ; data/models.json schéma.
4. scripts/core/save.gd, party.gd, inventory.gd, pokedex.gd.
5. tests/p0_types.gd : symétrie des efficacités, 2 à 5 faiblesses par type, validité des
   types référencés ; sortie "P0 OK".
Réponds par liste de fichiers puis contenu complet.
```

### P1
```
Tâche : moteur de combat complet (section 6 du master) + module des 7 boosts (section 5).
Fichiers : scripts/battle/engine.gd, types.gd, boosts.gd, capture.gd, ai_opponent.gd,
scenes/battle/battle.tscn, data/moves.json (12 capacités de test), data/pokemon.json
(6 espèces de test dont les trois starters Afikala sous leur stade 1).
Tests : tests/p1_battle.gd (multiplicateurs Feu/Plante/Eau, capture Savane Ball, évolution
niv.16) ; tests/p1_boosts.gd (exclusivité, recharge, durée Forme Titanesque 3 tours).
Sorties : "BATTLE OK", "BOOSTS OK".
```

### P1.5
```
Tâche : socle monde 3D (section 2.2 et section 7). Shader toon.gdshader (rampe 3 teintes +
contour), player_controller 4 directions, camera_rig 3/4 lissée, map_loader lisant les
data/maps/**/*.json, model_registry avec placeholder primitive, billboard_pokemon.tscn
(Sprite3D orienté caméra + ombre portée + nœud aura). Une carte test village_soleilna
minimale. Test tests/p15_world.gd : toutes les scènes chargent, aucun crash sur modèle
manquant ; sortie "WORLD OK".
```

### P2
```
Tâche : overworld complet (section 8 P2) dont world_map_ui.tscn consultable dès l'intro
(Carte des Quatre Continents dans le sac au départ ; régions verrouillées grisées avec
condition). Sauvegarde JSON complète ; flags de scénario. Test headless de parcours
village → route → centre de soin → sauvegarde → rechargement. Sortie "OVERWORLD OK".
```

### P3 (lorsque P2 est validé)
```
Tâche : tranche Afikala (section 8 P3) : data/maps/afikala/village_soleilna.json,
route_1.json, arene_djembe.json ; data/pokemon.json ligne Flambaobab/Caméléolia/Hippotide
avec évolutions ; data/trainers.json Bayo et rival ; data/moves.json complété ;
événements choix starter, premier badge Rythme, Masqu'Éveil. Test scénario headless jusqu'au
badge. Sortie "AFIKALA_SLICE OK".
```

---

## 10. Structure des dialogues et scénarios

`data/dialogues/<id>.json` :
```json
{"pages":[{"speaker":"prof_baobara","texte":"Chaque Pokémon est une branche du grand arbre de la vie."}],
 "suivants":[{"condition":"flag:starterChoisi","suite":"labo_apres_starter.json"}]}
```
Scénarios clés par région : remise du starter, rival d'intro, première rencontre de team, victoire de champion (badge), admission de ligue, combat de chef de team, légendaire, traversée.

---

## 11. Dépendances logicielles (aucun abonnement)

- Godot 4.x (MIT, gratuit) ; Blender 4.x (GPL, gratuit, scripts procéduraux optionnels) ; Git gratuit.
- Assets : CC0 (Kenney, Quaternius, KayKit) ; sorties gratuites web documentées avec leur licence ; TripoSG/TripoSR (MIT) si GPU local.
- Interdits : tout asset officiel Pokémon ; outils dont la licence gratuitie impose la non diffusion sans accord ( tracer la source dans `models.json`).

---

## 12. Cadre juridique résumé (`LEGAL.md`)

1. Mécaniques de combat = règles libres d'implémentation ; noms déposés (Méga-Évolution, Dynamax, Capacité Z, Pokémon, Poké Ball…) absents du build : remplacés par Ascendance, Frappe Héritage, Forme Titanesque, « Carte des Continents », balls à noms régionaux.
2. Aucun sprite, modèle, cri, musique, texte officiel copié ; assets originaux, CC0 ou sous licence tracée.
3. Projet gratuit, non commercial, sans publicité ni achat intégré ; mention « fan-made, non affilié ».
4. `data/models.json` et `data/sprites.json` conservent source + licence + auteur pour chaque tiers.
5. Diffusion publique : audit complet préalable, marque entièrement originale, relecture par personne compétente ; la distribution privée reste le niveau par défaut du développement.

---

## 13. Critères de qualité (checklist de fin de phase)

- [ ] Tous les tests headless de la phase passent avec le message attendu.
- [ ] Aucun asset manquant ne produit d'erreur (placeholder actif).
- [ ] Chaque région diffère par palette, props, musique, types dominants et boost signature.
- [ ] La carte mondiale est consultable dès l'intro ; les verrous affichent leur condition.
- [ ] Les 32 arènes possèdent champion, type, équipe, badge et salle déclenchable.
- [ ] Les 7 boosts sont testés (règle, limite, recharge, affinités de type).
- [ ] `LEGAL.md` et les registres de licence sont à jour avant tout build de démonstration.
