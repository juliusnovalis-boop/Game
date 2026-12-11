# Volet 3 — Passage en 3D sans compétence ni budget + système de nouveaux types culturels

> Complément des volets 1 et 2. Demandes traitées :
> 1. Rendu **3D**, sans compétence en modélisation 3D, sans abonnement payant.
> 2. Beaucoup de **nouveaux types** ancrés dans les cultures des quatre régions.

---

## 1. La 3D accessible : principe et périmètre honnête

### Ce qui est faisable et ce qui ne l'est pas

| Élément 3D | Faisable sans compétence ni budget | Méthode |
|---|---|---|
| Monde / villes / routes / arènes en 3D | **Oui** | Géométrie procédurale en code + packs gratuits CC0 |
| Terrain, eau, végétation, reliefs | **Oui** | Bruit procédural (code) + primitives |
| Dresseur qui marche dans la 3D | **Oui** | Personnage riggé gratuit (packs CC0) avec animations marche/idle |
| Décors animés (feux, poussière, pluie, feuilles) | **Oui** | Particules en code, gratuit |
| Rendu cel-shadé couleur façon SWSH | **Oui** | Shader toon écrit par Arena (texte) |
| Combats en arène 3D avec caméra dynamique | **Oui** | Caméra par code + créatures en sprites billboards ou modèles gratuits |
| **Créatures originales modélisées, sculptées, riggées, animées** | **Non** sans artiste | Hors de portée d'un seul AI en chat sans Blender |

**Stratégie retenue** : monde 3D low-poly cel-shadé + créatures en **billboards 3D** (sprites orientés caméra, comme dans les anciens jeux de combat Pokémon 3D) ou en modèles animés gratuits recyclés. On obtient une vraie sensation 3D sans jamais modéliser une créature.

---

## 2. Pipeline 3D sans Blender, sans abonnement

### 2.1 Moteur : Godot 4 (3D inclus, gratuit)
- Tous les fichiers de scène et de matériau sont du texte (`.tscn`, `.gd`, `.tres`, `.gdshader`) : Arena les produit en blocs de code.
- Godot importe directement les `.glb` / `.gltf` / `.fbx` déposés dans `assets/models/` : aucun éditeur 3D intermédiaire requis.
- Tests headless possibles (`godot --headless --quit --script tests/...`) : Arena itère sur les erreurs que tu lui colles.

### 2.2 Géométrie du monde construite sans modélisation

**Kit de primitives par thème** (chaque pièce est une forme de base assemblée dans une scène texte) :
- Afikala : hutte ronde = cylindre + cône de chaume ; baobab = gros cylindre + boules de feuillage ; oasis = dunes (planes ondulées) ; temple enfoui = murets de blocs.
- Ameritopia : pyramide = boîtes empilées en retrait ; canyon = parois de plans rouges ; gratte-ciel = boîtes hautes ; jungle = feuillages sphériques superposés.
- Ashikawa : pagode = toits en cônes empilés ; rizière = plans étagés ; néons = boîtes fines émissives ; dojo = cadre de poutres.
- Euroterra : château = tours cylindriques + mâchicoulis en boîtes ; cathédrale = voûtes en arcs ; forgeron = chaudières et engrenages cylindriques ; fjord = eau + falaises.

Le placement (position, rotation, échelle) est stocké dans les JSON de carte ; le code instancie les scènes. Arena ne touche à aucun outil visuel.

### 2.3 Ressources gratuites à déposer dans le dossier (aucune inscription payante)

| Besoin | Source gratuite (licence CC0 à vérifier sur la fiche) |
|---|---|
| Personnages animés riggés, animaux, props low-poly | **Quaternius** (packs modulaires animés), **Kenney 3D** (nature, ville, RPG, animaux), **KayKit** (packs personnages/aventure avec animations) |
| Props divers détails (rochers, tonneaux, enseignes) | Poly Pizza, Sketchfab filtre « Downloadable / CC0 » |
| Animations supplémentaires pour humanoïdes | Mixamo (compte gratuit, FBX) — optionnel |
| Modèles générés à la volée pour quelques légendaires | Versions gratuites limitées d'outils text-to-3D (Tripo, Meshy, Rodin) ; GLB déposés dans `assets/models/legendaires/` ; usage sporadique, jamais dépendance critique |

Règle : chaque modèle déclaré dans `data/models.json` avec son chemin ; si le fichier manque, le code affiche une primitive placeholder de la bonne taille — le jeu ne crashe pas.

### 2.4 Le rendu « beau » sans modèles détaillés

1. **Shader toon** (`.gdshader` écrit par Arena) : rampe d'ombrage en 3 teintes, contour noir fin par coque inversée, couleurs saturées mais équilibrées.
2. **Palette par région** (déjà définie au volet 2) appliquée via des ressources de matériau `.tres` texte.
3. **Lumière douce** : DirectionalLight avec ombres douces + WorldEnvironment ambiant + brouillard de distance pour la profondeur.
4. **Caméra** : suivi lissé du joueur en 3/4 ; en combat, positions de caméra définies par arène (gros plan champion, plongeant sur le légendaire, travelling d'intro de badge).
5. **Créatures** : Sprite3D billboard (visuel 2D de haute qualité, face caméra) à grande échelle en combat ; en overworld, billboards miniatures ou modèles gratuits. Les légendaires reçoivent une aura de particules + orbite lente de caméra.
6. **Effets de boost** (les 7 systèmes du volet 2) : particules colorées selon la mécanique, anneau de sol, secousse de caméra, flash d'écran léger — code pur, gratuit.

### 2.5 Mise à jour de l'arborescence 3D

```
assets/
├── models/            # glb/fbx des packs CC0 + générations occasionnelles
├── materials/         # .tres : teintes toon par thème
├── models_procedural/ # scènes de primitives (hutte, pagode, château...)
├── sprites/pokemon/   # billboards de combat (image 2D haute qualité)
├── shaders/toon.gdshader, outline.gdshader, particles...
data/
├── types.json        # système complet ci-dessous
├── models.json       # registre des modèles et placeholders
├── maps/<region>/<carte>.json  # liste des pièces 3D posées (id, xyz, rotation, échelle)
└── arenas.json       # positions de caméra et éclairage par arène
```

---

## 3. Nouveaux types culturels — système complet

### 3.1 Principes de conception
- **20 nouveaux types culturels** (5 par région) + le type **Lumière** déjà esquissé dans ton document, s'ajoutant aux types de base génériques (Feu, Eau, Plante, Électrik, etc.).
- Chaque nouveau type a : une couleur, une racine culturelle, des espèces issues de ton document, une relation de faiblesse/résistance, et une **petite mécanique de combat** qui le distingue des types voisins.
- Cohérence d'équilibre : les nouveaux types interagissent surtout avec les types de base ; les relations entre nouveaux types sont neutres sauf paires thématiques listées. Une matrice générée par Arena est vérifiée par un test headless (symétrie des efficacités, 2 à 5 faiblesses par type, pas d'immunité abusive).
- Noms et icônes **originaux** : pas de reprise des symboles officiels ; icônes = formes géométriques simples colorées dessinées comme sprites.

### 3.2 Les 5 types d'Afikala (Afrique)

| Type (clé) | Couleur | Racine culturelle | Forts contre | Faibles contre | Mécanique de combat | Exemples du document |
|---|---|---|---|---|---|---|
| **Solaire** `solaire` | Or orangé | Culte du soleil, lion de savane | Spectre, Plante, Glace | Eau, Glace, Roche | Soigne 6 % PV/tour sous soleil intense | Soleonix ; Zuberi (arène Feu) |
| **Sonore** `sonore` | Orange tambour | Musique, djembé, rythme | Psy, Insecte, Normal | Spectre, Ténèbres | Ignore l'isolement sonore ? simple : +10 % précision sur les capacités Son ; baisse l'attaque adverse à l'entrée (cri) | Bayo (arène 1) ; Rattatac régional ; Djembé Ball |
| **Sable** `sable` | Beige ocré | Désert, oasis, temples enfouis | Feu, Roche, Insecte | Eau, Plante, Glace | Immunité aux dégâts de tempête de sable ; esquive +5 % | Tariq (arène 7) ; Oasis Ball ; scorpion-roi de Sekhmet |
| **Ancestre** `ancetre` | Violet indigo | Masques, esprits des ancêtres | Psy, Spectre, Fée | Acier, Ténèbres | Résiste aux provocations ; soigne partiellement l'équipe alliée en entrant | Sanaa (arène 6) ; Lunafrika ; Junglémorphe ; Masque Ball |
| **Savane** `savane` | Vert ocré | Herbes hautes, baobabs, vie sèche | Sol, Eau, Roche | Feu, Insecte, Vol | +Vitesse si terrain herbe sec ; attire les rencontres en herbes hautes | Kwame (arène 4) ; Flambaobab final ; Baobab Ball |

### 3.3 Les 5 types d'Ameritopia (Amériques)

| Type (clé) | Couleur | Racine culturelle | Forts contre | Faibles contre | Mécanique | Exemples |
|---|---|---|---|---|---|---|
| **Totem** `totem` | Rouge bois | Totems amérindiens, esprits animaux | Combat, Sol, Électrik | Eau, Feu, Plante | +Défense quand un allié tombe ; effet de totem passif | Quetzacoatl ; Totem Ball |
| **Orage** `orage` | Bleu-gris éclair | Thunderbird, orages des plaines | Vol, Eau, Glace | Sol, Roche | Invoque un orage court à l'entrée ; capacités Électrik associées boostées | Thundereagal ; Victoria (Team Conquest) |
| **Jungle** `jungle` | Vert émeraude | Amazonie, lianes, venins | Sol, Roche, Eau | Feu, Glace, Vol | Empoisonne ou paralyse sur contact ; ralentissement terrain | Flora (arène 4) ; Jungle Ball |
| **Boréal** `boreal` | Cyan glacé | Grand Nord, wendigo, glaces | Vol, Sol, Dragon | Feu, Combat, Roche, Acier | Immunité au gel ; réduit la Vitesse adverse en neige | Wendimoth ; Aurora (arène 8) ; Glacier Ball |
| **Industrie** `industrie` | Bleu acier néon | Méga-cité, machines, usine | Glace, Roche, Acier | Feu, Combat, Sol | Boost d'attaque sous pluie électrifiée ; coups chargés plus rapides | Stone (arène 5) ; locomotive-vivante ; pigeon-circuit |

### 3.4 Les 5 types d'Ashikawa (Asie)

| Type (clé) | Couleur | Racine culturelle | Forts contre | Faibles contre | Mécanique | Exemples |
|---|---|---|---|---|---|---|
| **Yōkai** `yokai` | Violet teinté | Esprits follets, illusions | Ténèbres, Psy, Fée | Acier, Fée, Lumière | Provoque souvent confusion/peur ; esquive élevée la nuit | Yokaiblaze ; Cyber (arène 5) ; Encens Ball |
| **Bois** `bois` | Vert bambou | Forêt de bambou, arts martiaux | Sol, Eau, Vol | Feu, Vol, Insecte | Réduit les dégâts de status de plante ; contres en priorité | Pandaboo ligne ; Mei Lin (arène 6) ; Lotus Ball |
| **Vent** `vent` | Bleu pâle | Steppe, ciel immense, cavalerie | Insecte, Plante, Combat | Électrik, Roche, Glace | Priorité +1 sur les capacations rapides ; immunité au piège | Khan (arène 8) ; faucon-dragon ; dragon-cheval |
| **Karma** `karma` | Or blanc | Sagesse des temples, voie spirituelle | Ténèbres, Spectre, Combat | Psy, Fée | Soigne les altérations d'équipe ; échange de stats possibles | Moine Bodhi (arène 7) ; Genbūshin ; Zen Ball |
| **Néon** `neon` | Magenta-cyan | Néotokya, hologrammes, circuits | Poison, Spectre, Électrik | Sol, Acier | Éclaire la nuit ; frappe d'abord si le cœur de chaîne est allumé | Cyber (arène 5) ; serpent-néon ; mecha-dragon |

### 3.5 Les 5 types d'Euroterra (Europe)

| Type (clé) | Couleur | Racine culturelle | Forts contre | Faibles contre | Mécanique | Exemples |
|---|---|---|---|---|---|---|
| **Runique** `rune` | Bleu ardoise | Runes nordiques, Vikings | Glace, Acier, Dragon | Feu, Combat, Sol | Dévoile une résistance aléatoire après chaque tour ; Rune Ball | Jarl Bjorn (arène 8) ; Rune Ball |
| **Brume** `brume` | Gris violet | Forêt Noire, brouillard, mythes | Psy, Spectre, Ténèbres | Feu, Acier | Esquive +10 % sous brume ; obscurcit la précision adverse | Grimm (arène 7) ; ours-cauchemar ; Dracula ; Gothique Ball |
| **Chevalerie** `chevalerie` | Argent or | Arthur, serments, honneur | Ténèbres, Dragon, Combat | Feu, Spectre | Réduit de 20 % les critiques subis ; protège un allié faible | Arthurion ; Excaliburn ; Gladius (arène 4) ; Chevalier Ball |
| **Temps** `temps` | Bronze horloge | Steampunk, engrenages, horloges | Psy, Acier, Spectre | Combat, Feu | Agit une priorité inversée sur deux tours ; ralentissement ennemi | Vulcain (arène 5) ; horloge-golem ; Horloge Ball |
| **Marin** `marin` | Bleu-vert profond | Vikings, mers du Nord, drakkars | Glace, Roche, Sol | Électrik, Plante | +Défense sous pluie ; coups qui poussent en arène | Vikinguphoque ; drakkar-vivant ; serpent-de-mer ; Capitaine Marco (arène 2) |

### 3.6 Type transrégional : **Lumière** `lumiere`
- Racine : soleil divin, vitraux sacrés, aurores.
- Forts contre : Spectre, Ténèbres, Yōkai, Dragon. Faibles contre : Acier, Roche, Solaire.
- Mécanique : dissipe la brume et les illusions ; affaiblit les capacités Ténèbres de 20 %.
- Exemples : Shinryūjin, Sœur Célestia (arène Fée de Luminis), Cervanctus.

### 3.7 Table de conversion des types du document vers le système final

| Espèce / équipe du document | Type d'origine indiqué | Type final proposé |
|---|---|---|
| Soleonix | Feu/Fée | Feu/**Solaire** |
| Lunafrika | Ténèbres/Fée | Ténèbres/**Ancestre** |
| Gaïatitan | Sol/Dragon | Sol/Dragon (inchangé) |
| Brûlacacia / Infernobabab | Feu/Plante | Feu/**Savane** |
| Junglémorphe | Plante/Spectre | Plante/**Ancestre** |
| Tsunamphibe | Eau/Sol | Eau/**Sable** |
| Thundereagal | Électrik/Vol | **Orage**/Vol |
| Quetzacoatl | Dragon/Fée | Dragon/**Totem** |
| Wendimoth | Glace/Spectre | **Boréal**/Spectre |
| Titancastor | Eau/Acier | Eau/**Industrie** |
| Séquoiaton | Plante/Roche | Plante/**Jungle** |
| Shinryūjin | Dragon/Lumière | Dragon/**Lumière** |
| Byakkomara | Électrik/Combat | **Néon**/Combat |
| Empereur-Ryū | Eau/Dragon | Eau/**Karma** |
| Shogunbamboo | Plante/Combat | Plante/**Bois** |
| Yokaiblaze | Feu/Spectre | Feu/**Yōkai** |
| Excaliburn | Feu/Acier | Feu/**Chevalerie** |
| Garouverné | Plante/Fée | Plante/**Brume** |
| Vikinguphoque | Eau/Combat | Eau/**Marin** |
| Arthurion | Acier/Fée | Acier/**Chevalerie** |
| Fenrixion | Ténèbres/Glace | Ténèbres/**Brume** |

### 3.8 Rafraîchissement des spécialités des 32 arènes

| Région | Arènes (champion → type final) |
|---|---|
| Afikala | Bayo → Normal/**Sonore** · Nala → Insecte · Mariame → Eau · Kwame → Plante/**Savane** · Zuberi → Feu/**Solaire** · Sanaa → Spectre/**Ancestre** · Tariq → Sol/**Sable** · Mandela → Combat |
| Ameritopia | Pepe → Plante/**Jungle** · Ixchel → Psy/**Totem** · Clay → Roche · Flora → Poison/**Jungle** · Stone → Électrik/**Industrie** · Autumn → Fée · Grizzwald → Acier · Aurora → Glace/**Boréal** |
| Ashikawa | Rajan → Feu · Coralia → Eau · Tetsuo → Acier/**Chevalerie** · Hinata → Roche/**Temps** · Cyber → Électrik/**Néon** · Mei Lin → Plante/**Bois** · Bodhi → Psy/**Karma** · Khan → Dragon/**Vent** |
| Euroterra | Olivia → Plante · Marco → Eau/**Marin** · Bella → Normal · Gladius → Combat/**Chevalerie** · Vulcain → Acier/**Temps** · Célestia → Fée/**Lumière** · Grimm → Ténèbres/**Brume** · Bjorn → Glace/**Runique** |

### 3.9 Schéma `data/types.json` (v2)

```json
{
  "id": "solaire",
  "nom": "Solaire",
  "couleur": "#F5A623",
  "region": "afikala",
  "origineCulturelle": "Culte du soleil et du lion dans la savane",
  "efficacite": {
    "fortContre": ["spectre", "plante", "glace"],
    "resisteContre": ["feu", "sol", "roche"],
    "faibleContre": ["eau", "glace", "roche"],
    "immunContre": []
  },
  "mecanique": { "meteoBoost": "soleilIntense", "soinParTourSoleil": 0.06 },
  "icone": "assets/sprites/types/solaire.png"
}
```

**Test headless d'équilibre** (`tests/types_test.gd`, à faire générer par Arena) :
1. Symétrie : si A est fort contre B, alors B est faible contre A.
2. Chaque type a 2 à 5 faiblesses et 3 à 6 résistances.
3. Aucun type ne cumule plus d'une immunité, sauf cas thématiques listés.
4. Toute espèce dans `pokemon.json` a des types existants dans `types.json`.
5. Sortie : `TYPES OK` + matrice exportée en `data/typechart.generated.json`.

---

## 4. Intégration avec les boosts (volet 2)

Chaque boost est renforcé par une affinité de type (bonus ×1.2 sur la capacité spéciale si le type de la mécanique correspond au type du Pokémon) :

| Mécanique boost | Types affinitaires |
|---|---|
| Masqu'Éveil (Afikala) | Ancestre, Sonore, Sable |
| Totem-Spirit (Ameritopia) | Totem, Orage, Jungle |
| Satori-Yōkai (Ashikawa) | Yōkai, Karma, Vent, Bois |
| Bénédiction Runique (Euroterra) | Runique, Chevalerie, Brume, Marin, Temps |
| Ascendance / Frappe Héritage / Forme Titanesque | Tout type (selon gemme/relique) |

---

## 5. Feuille de route mise à jour (3D + types)

- **P0** : Godot 3D minimal, `project.godot`, feuille de style, `LEGAL.md`, **`types.json` complet (types de base + 20 culturels + Lumière) + test d'équilibre**, `data/models.json` registre avec placeholders.
- **P1** : moteur de combat + module des 7 boosts + table des types branchée aux calculs de dégâts (multiplicateurs depuis la matrice générée).
- **P1.5 — socle monde 3D** : kit de primitives par thème, shader toon, caméra de suivi, billboards de créatures, chargement d'un premier village test avec modèle placeholder ; test headless de chargement des scènes.
- **P2** : overworld 3D (déplacements, collisions, rencontres en herbes/sable/jungle, centres, boutiques, sauvegarde, accessoires).
- **P3** : tranche Afikala jouable (village, starter, rival, arène Bayo Sonore, Masqu'Éveil, premiers éléments Sable/Savane/Ancestre).
- **P4** : Afikala complet avec les 8 arènes typées et les légendaires (billboards + auras).
- **P5** : Ameritopia, Ashikawa, Euroterra en cartes 3D + données types + packs CCQ correspondants ; leurs boosts régionaux.
- **P6** : polish (lumières, particules, caméras d'arènes, audio), équilibrage de la matrice de types, build Windows, vérification `LEGAL.md`.

---

## 6. Prompt Arena pour générer la matrice de types (à coller en P0)

```
Rôle : moteur de jeu Godot 4, GDScript et JSON, fichiers texte uniquement, aucun outil externe.

Tâche P0-types :
1. data/types.json : types de base génériques (Feu, Eau, Plante, Électrik, Glace, Combat, Poison,
   Sol, Vol, Psy, Insecte, Roche, Spectre, Dragon, Ténèbres, Acier, Fée, Normal) + les 20 types
   culturels définis dans ARCHITECTURE (solaire, sonore, sable, ancetre, savane, totem, orage,
   jungle, boreal, industrie, yokai, bois, vent, karma, neon, rune, brume, chevalerie, temps,
   marin) + lumiere.
2. Chaque entrée respecte le schéma id/nom/couleur/region/origineCulturelle/efficacite/mecanique/icone.
3. data/typechart.generated.json : matrice complète multiplicateur × type attaquant × type cible.
4. tests/types_test.gd (headless) : symétrie des efficacités, fourchettes faiblesses/résistances,
   validité des types référencés dans pokemon.json ; sortie "TYPES OK".
5. Règles : nouveaux types surtout reliés aux types de base ; relations neutres par défaut entre
   nouveaux types sauf paires thématiques listées ; noms et icônes originaux, aucun symbole officiel.

Réponds par la liste des fichiers, leur contenu complet avec chemins exacts, et le script de test.
```

---

## 7. Synthèse des choix

- **3D** : monde low-poly procédural + packs gratuits CC0 + créatures en billboards 2D haute qualité ou modèles recyclés ; rendu cel-shadé par shader écrit par Arena ; aucune modélisation personnelle, aucun abonnement.
- **Types** : 20 types culturels régionaux + Lumière, chacun avec mécanique de combat et espèces du document ; matrice équilibrée par test automatique ; conversion des types déjà présents dans le document fournie.
- **Juridique** : noms de types inventés, icônes originales, zéro asset officiel, mécanique générique libre d'implémentation ; build gratuit et non commercial.
