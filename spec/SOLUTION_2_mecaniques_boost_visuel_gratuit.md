# Volet 2 — Visuel sans compétence 3D ni budget, 7 systèmes de boost, cadre juridique

> Complément de `SOLUTION_jeu_arena_pokemon.md`. Trois nouvelles exigences traitées :
> 1. Aucune compétence en modélisation 3D, aucun budget pour un outil de modélisation payant.
> 2. Méga-Évolution, Capacité Z, Dynamax + **4 phénomènes de boost uniques par région**.
> 3. Rendre le jeu beau, avec accessoires et équipements, sans attirer de procès de la part de Nintendo / Game Freak / The Pokémon Company.

---

## 1. Problème « pas de compétence 3D, pas d'argent » — solution verrouillée : rendu 2D HD

### Pourquoi on verrouille le 2D
- Un modèle 3D demande : modélisation, UV, texturing, rigging, skinning, animation — c'est précisément ce que tu n'as ni le temps ni l'outil de faire.
- Un sprite 2D demande : une image par pose, découpée en frames. Aucune modélisation, aucun squelette. Un générateur d'images gratuit + une feuille de style donne des résultats cohérents.
- Godot gère très bien le 2D HD : tuiles, sprites animés, particules, parallaxe, shaders de contour et de lumière douce. Le « beau » passe par la **cohérence de palette, l'ombrage en douceur et les effets en code**, pas par la polygonisation.

### Pipeline asset 100 % gratuit et sans compétence

| Besoin | Source gratuite | Format | Intégration dans le projet |
|---|---|---|---|
| Tuiles de décor (savane, village, forêt, ruines, ville, neige) | Kenney.nl (CC0), OpenGameArt.org, packs gratuits itch.io (filtre CC0/Free) | PNG tuiles | `assets/sprites/tilesets/<theme>.png` + palette harmonisée |
| Sprites des Pokémon et dresseurs | Générateur d'images gratuit : Copilot/DALL·E, Leonardo (crédits gratuits), Stable Diffusion en local si GPU ; prompts depuis une feuille de style fixe | PNG fond transparent | `assets/sprites/pokemon/<id>.png`, `characters/<id>.png` |
| Frames d'animation (marche 4 directions, attaques, repos) | Mêmes générateurs, variantes d'un même prompt ; retouche dans Piskel (gratuit, navigateur) ou GIMP (gratuit) | Spritesheet PNG + liste de frames JSON | `assets/spritesheets/<id>.png`, défini dans `data/sprites.json` |
| Décors de combat (arènes, plans d'eau, ciels) | Packs CC0 de décors + générateur d'images avec la feuille de style | PNG 960×540 | `assets/backgrounds/<lieu>.png`, lus par la carte JSON |
| Modèles 3D (seulement si option 2.5D) | Sketchfab filtre CC0, Poly Pizza ; animations gratuites Mixamo pour PNJ humains | GLB / FBX | `assets/models/`, importés automatiquement par Godot (optionnel, pas requis) |
| Musique d'ambiance par lieu | Kenney Audio, FreePD.com, OpenGameArt music (domaine public / CC0) | OGG | `assets/audio/music/<carte>.ogg`, joué selon l'ID de carte |
| Sfx (capture, coup, soin, badge) | Kenney SFX, filtre CC0 sur Freesound | OGG/WAV | `assets/audio/sfx/<effet>.ogg` |
| Effets (ombres, contours, particules, météo, tremblements) | Code Godot écrit par Arena (particules, tweens, shader toon) | `.gdshader`, scènes | Aucun asset externe |
| Retouche (fond transparent, redimensionnement, nettoyage) | Piskel, GIMP, remove.bg (gratuit en usage léger) | — | Lot traité avant dépôt dans le dossier |

### Règle de production qui rend le système insensible au manque de compétences
1. **D'abord le placeholder** : tout sprite manquant = rectangle gris avec son ID écrit dessus. Le jeu est testable de bout en bout sans aucun artwork.
2. **Ensuite l'art en lot**, quand le code marche : on génère par série de 20–30 assets avec la même feuille de style.
3. **Nommage imposé par le code** : le SpritePlayer lit `assets/sprites/pokemon/<id>.png` ; tu remplaces le fichier, le jeu prend le nouveau visuel sans toucher au code.
4. **Feuille de style unique** (écrite une fois en P0) : palette de base, style d'ombrage, épaisseur de contour, fond transparent, orientation, taille de cadre (ex. 96×96 pour les sprites de combat, 32×48 pour l'overworld). Tous les prompts de génération la reproduisent mot pour mot.

### Ce qui rend le jeu « beau » sans payer
- Palette cohérente par région : Afikala = ocre/rouge feuille/or ; Ameritopia = terracotta/vert forêt/bleu glace ; Ashikawa = encre/rouge soleil/vert bambou ; Euroterra = brume vert-gris/or/violet nuit.
- Ombres douces sous les sprites, contour sombre fin, halos lumineux sur les effets de boost.
- Parallaxe 2 plans pour les routes (sol + arbres lointains).
- Particules : poussière de sable, feuilles, pétales, flocons, reflets d'eau.
- Transitions et secousses de caméra sur les capacités ; barres de PV animées ; écran de capture en plusieurs étapes.
- Ambiance sonore par carte + cris courts : l'audio fait 50 % de la sensation de qualité.

---

## 2. Les 7 systèmes de boost — conception et cadre juridique

### 2.1 Cadre juridique général (informations générales, pas un avis d'avocat)

| Élément officiel | Nature du risque | Décision pratique |
|---|---|---|
| Règles de combat (faire tourner un tour, capturer avec une balle, un boost temporaire en combat) | Les **idées et règles de jeu ne sont pas protégées par le droit d'auteur** ; on protège l'expression, pas la mécanique | Reprendre le principe, le coder en original, sans recopier de code |
| Noms déposés : **Méga-Évolution, Dynamax, Capacité Z / Z-Move, Pokémon, Poké Ball, Ultra Ball…** | Marques de Nintendo / Game Freak / The Pokémon Company | **Aucun de ces noms dans le build distribué** ; noms et visuels originaux (tableau ci-dessous) |
| Sprites, modèles 3D, animations, musiques, cris officiels | Œuvres protégées par le droit d'auteur | Jamais importés ; assets originaux générés ou CC0 |
| Textes officiels (descriptions de Pokémon, dialogues) | Protégés | Rédiger ses propres descriptions (ton document fournit les siennes) |
| Monnaie, vente, pubs, dons sur le jeu | Monétisation = risque très élevé de plainte / retrait | Gratuit, sans publicité, sans achat intégré |
| Diffusion publique large | Exposition médiatique + rappel des titulaires possible (des fan-games ont reçu des C&D) | Deux niveaux : usage **privé/local** d'abord ; diffusion publique seulement après **changement complet de marque** et relecture IP par une personne compétente |

**Règle de build** : un fichier `LEGAL.md` liste les termes interdits ; toute l'identité du jeu porte un nom inventé (tes créatures, tes régions et tes mécaniques sont déjà originaux — il ne reste que les termes génériques à remplacer).

### 2.2 Les trois mécaniques officielles réinterprétées en versions originales

> Principe : la **règle de gameplay** est reprise ; le **nom, le visuel, l'objet déclencheur et les textes sont originaux** ; aucun logo ni animation copiés.

| Mécanique officielle | Équivalent original interne | Règle de jeu | Objet déclencheur (tenu) | Limite |
|---|---|---|---|---|
| Méga-Évolution | **ASCENDANCE** | Forme temporaire le temps du combat : deux stats ×1.25–1.35, talent possible changé, petit bonus de type ; revient à la normale après le combat | **Gemme d'Ascendance** (sprite original : gemme facettée) | 1 fois par Pokémon par combat |
| Capacité Z | **FRAPPE HÉRITAGE** | Une capacité amplifiée une fois par combat : puissance ×1.8 à 2.2 selon la puissance de base, effet secondaire garanti | **Relique Héritage** (objet rituel original : masque, totem, parchemin, rune selon la région) | 1 fois par combat, liée au type de la relique |
| Dynamax | **FORME TITANESQUE** | 3 tours : PV max ×2.5, le corps s'agrandit, les capacités sont remplacées par trois capacités « Titan » de zone ; retour à la normale à la fin du 3e tour | **Bracelet Titanesque** (accessoire porté par le dresseur, activé en combat) | 1 fois par combat ; pas cumulable avec Ascendance |

### 2.3 Les quatre phénomènes régionaux (un par continent)

Chacun a sa condition, sa durée, son objet, son visuel et ses espèces emblématiques issues de ton document.

#### 🌍 Afikala — **MASQU'ÉVEIL** (le masque ancestral)
- **Lien lore** : masques traditionnels, arène Spectre de Sanaa, Masque Ball.
- **Déclencheur** : tenir un Masque Ancestral lié à l'espèce ; 1 fois/combat.
- **Effet (3 tours)** : Défense et Défense Spéciale ×1.3, ajout d'un type secondaire (Spectre ou Psy selon le masque), immunité au sommeil et à la peur, soin de 25 % des PV max au premier tour.
- **Visuel** : masque stylisé qui se pose sur la tête + aura ocre faite de feuilles et de poussière.
- **Emblématiques** : Lunafrika, Junglémorphe, Guérilion.

#### 🌎 Ameritopia — **TOTEM-SPIRIT** (l'esprit gardien animal)
- **Lien lore** : totems amérindiens, Thunderbird, Quetzalcoatl.
- **Déclencheur** : Totem d'Esprit tenu ; 1 fois/combat, durée 4 tours.
- **Effet** : une stat boostée ×1.25 selon l'esprit (Aigle → Vitesse ; Ours → Attaque ; Serpent → Attaque Spéciale ; Loup → Défense), la capacité signature gagne ×1.5, l'esprit peut invoquer une météo brève (orage, brouillard, pluie).
- **Visuel** : silhouette d'esprit semi-transparente qui flotte derrière le Pokémon.
- **Emblématiques** : Thundereagal, Quetzacoatl, Séquoiaton.

#### 🌏 Ashikawa — **SATORI-YŌKAI** (l'éveil des esprits)
- **Lien lore** : yōkai, arts martiaux zen, Shinryūjin.
- **Déclencheur** : Parchemin Satori tenu ; 1 fois/combat.
- **Effet (3 tours)** : immunité à tous les problèmes de statut, priorité +1 sur les capacités, aura élémentaire (Feu/Eau/Plante selon l'espèce), capacité coup de grâce ×1.3 si PV < 33 %.
- **Visuel** : flamme de feu follet au-dessus de la tête, yeux brillants, traînée de lumière.
- **Emblématiques** : Yokaiblaze, Empereur-Ryū, Shogunbamboo.

#### 🌍 Euroterra — **BÉNÉDICTION RUNIQUE** (le serment du guerrier)
- **Lien lore** : chevalerie arthurienne, runes nordiques, Arthurion, Fenrixion.
- **Déclencheur** : Rune du Serment tenue ; 1 fois/combat, durée 4 tours.
- **Effet** : bouclier runique absorbant 30 % des dégâts entrants, dégâts super efficaces réduits de 25 %, riposte runique automatique après un coup physique, Défense ×1.15.
- **Visuel** : cercle de runes lumineuses sous le Pokémon, armure de lumière sur les épaules.
- **Emblématiques** : Excaliburn, Arthurion, Garouverné, Vikinguphoque.

### 2.4 Règles communes aux sept boosts
- **Exclusivité** : un seul boost actif sur un Pokémon à la fois ; on ne peut pas enchaîner Ascendance puis Forme Titanesque.
- **Recharge** : les objets ne se consomment pas ; le boost se réinitialise entre deux combats.
- **Adversaires aussi** : champions et chefs de team utilisent un boost dans leur équipe emblématique (scripté dans `trainers.json`).
- **Difficulté équilibrée** : le boost est une récompense de badge ou d'histoire, pas un objet de boutique au départ.

### 2.5 Schéma de données unifié

`data/items.json` — objets de boost et accessoires :
```json
{
  "id": "masque_lunafrika",
  "nom": "Masque Étoilé de Lunafrika",
  "categorie": "boost_hold",
  "typeBoost": "masqueveil",
  "compatibilite": {"especes": ["lunafrika"]},
  "visuel": "assets/sprites/items/masque_lunafrika.png",
  "description": "Un masque de panthère nocturne qui éveille l'esprit gardien."
}
```

Chaque espèce dans `data/pokemon.json` déclare ses formes de boost :
```json
"boosts": {
  "ascendance": {
    "nomForme": "BRÛLACACIA ÉVEILLÉE",
    "multiplicateurs": {"attaque": 1.30, "vitesse": 1.20},
    "types": ["Feu", "Plante"],
    "talent": "Sécheresse",
    "capaciteSpeciale": {"nom": "Branche Incandescente", "puissance": 95},
    "visuel": "assets/sprites/pokemon/brulacacia_ascendance.png",
    "duree": "combat"
  },
  "masqueveil": {
    "dureeTours": 3,
    "bonus": {"defense": 1.30, "defenseSpeciale": 1.30},
    "typeAjoute": "Spectre",
    "immunStatut": ["sommeil", "peur"],
    "soinEntree": 0.25
  }
}
```

État en combat (`data` d'exécution, pas un fichier) :
```json
{"boostActif": {"mecanique": "masqueveil", "tourRestant": 3, "bonus": {"defense": 1.3}}}
```

### 2.6 Accessoires et équipements demandés

Deux familles, schéma `data/accessories.json` :
```json
[
  {"id": "collier_dent", "nom": "Collier de dent de Kofi", "emplacement": "cou",
   "categorie": "cosmetique", "visibleSur": ["dresseur_kofi"], "bonusCombat": null},
  {"id": "bracelet_titan", "nom": "Bracelet Titanesque d'Afikala", "emplacement": "poignet",
   "categorie": "objet_historique", "deblocage": "badge_rythme", "activeMecanique": "forme_titanesque"},
  {"id": "cape_savane", "nom": "Cape de la Rivière", "emplacement": "dos",
   "categorie": "cosmetique", "prix": 800, "visibleSur": ["dresseur_kofi", "dresseuse_amina"]}
]
```
- **Cosmétiques** : chapeaux, capes, colliers, sacs, bracelets portés par le dresseur (visibles sur le sprite overworld), obtenus en récompense de badge ou en boutique.
- **Combat tenus** : gemmes, reliques, masques, totems, parchemins, runes, bracelet titanesque.
- **Objets de soin et balls** : tes 24 Pokéballs régionales plus potions, rappels, CT/CS.

---

## 3. Plan de production visuel pour la première tranche jouable (P3, Afikala)

Inventaire minimal pour rendre le jeu beau dès la première région — tout en gratuit :

1. **Décors** : 1 tileset savane/village case, 1 tileset forêt de baobabs, 1 tileset ville musicale, 1 fond d'arène par type (5 suffisent pour P3).
2. **Créatures** : 3 starters × 3 stades = 9 sprites de combat ; 12 espèces sauvages de base ; 2 légendaires de P4 ; portraits des champions pour le dialogue.
3. **Personnages** : Kofi et Amina (4 frames de marche chacun), Prof. Baobara, Infirmière Amara, Bayo, 2 sbires Team Poussière.
4. **UI** : cadres de PV animés, menu principal, sac, écran de capture, carte de badges, fenêtre de dialogue, écran de boost (7 variantes visuelles des boosts).
5. **Audio** : 4 musiques (village, route, combat de dresseur, combat de champion) + 8 sfx clés (capture, soin, coup, évolution, badge).

Ordre conseillé : code et placeholder d'abord → gameplay testé → art en lot par catégorie → audio en dernier.

---

## 4. Feuille de route mise à jour

- **P0** socle + feuille de style visuelle + `LEGAL.md` (termes interdits) + `data/accessories.json` schéma.
- **P1** moteur de combat + **module générique des boosts** (les 7 mécaniques pilotées par JSON) avec tests headless : calcul de stats, durée d'effet, exclusivement, réinitialisation entre combats.
- **P2** overworld, objets tenus, accessoires cosmétiques, sauvegarde.
- **P3** tranche Afikala : Ascendance, Frappe Héritage, Masqu'Éveil débloqués dans le scénario ; bracelet titanesque obtenu après le 3e badge.
- **P4** Afikala complet : Forme Titanesque, Totem-Spirit réservé à Ameritopia, légendaires et boosts associés.
- **P5** Ameritopia (Totem-Spirit), Ashikawa (Satori-Yōkai), Euroterra (Bénédiction Runique) en données + assets par région.
- **P6** polish visuel (palette, particules, audio, équilibrage), build Windows, vérification `LEGAL.md` avant toute diffusion.

---

## 5. Prompt Arena pour le module boosts (à coller en P1)

```
Rôle : moteur de combat Godot 4, GDScript, fichiers texte uniquement, aucun outil externe.
Contexte : data-driven ; toutes les mécaniques viennent des JSON.

Tâche : scripts/battle/boosts.gd + data/items.json (schéma) + data/boosts_doc.json.
Mécaniques à supporter, pilotées par le champ "typeBoost" :
ascendance | frappe_heritage | forme_titanesque | masqueveil | totem_spirit | satori_yokai | benediction_runique.

Règles :
1. Une seule mécanique active par Pokémon ; tentative d'activation refusée et message affiché.
2. Objet tenu requis ; l'objet ne se consomme pas ; l'effet se réinitialise entre combats.
3. forme_titanesque : 3 tours, PV max ×2.5, capacités remplacées par des capacités titan de type ;
   retour à la fin du tour 3.
4. ascendance : multiplieurs de stats + talent + type lus dans pokemon.json.boosts.ascendance ;
   forme restaurée à la fin du combat.
5. frappe_heritage : une capacité par combat, puissance ×1.8–2.2, effet secondaire garanti.
6. Les quatre mécaniques régionales appliquent bonus, durée, immunités et soins définis dans
   pokemon.json.boosts.<cle> ; leur visuel est un placeholder d'aura (couleur selon mécanique).
7. tests/boosts_test.gd (headless) : vérifie exclusivité, recharge, durée de titanesque,
   multiplicateurs d'ascendance, et compatibilité par espèce ; sortie "BOOSTS OK".

Réponds par la liste des fichiers, leur contenu complet avec chemins exacts, et le script de test.
Aucune référence à des noms ou assets officiels : textes et noms internes originaux uniquement.
```

---

## 6. Synthèse des décisions

- **Beauté sans budget** : rendu 2D HD cohérent, assets CC0 + générateurs d'images gratuits, effets en code ; pas de Blender, pas d'abonnement, pas de compétence 3D requise.
- **Puissance de jeu** : 7 systèmes de boost génériques pilotés par données (3 mécanismes inspirés renommés en original + 4 phénomènes régionaux culturels).
- **Sécurité juridique** : règles libres d'implémentation ; noms, visuels, textes, sons originaux ; zéro terme officiel ; gratuit et non commercial ; diffusion publique seulement après relecture et changement complet de marque.
