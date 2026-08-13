# Roadmap agent / effort — Pattern Creator

Cette roadmap remplace `ROADMAP.md` comme plan d'exécution historique. **`ROADMAP_V1.3.md` est désormais la source de vérité opérationnelle** (même mécanisme : un seul document d’exécution à jour ; celui-ci conserve l’historique). La baseline du 8 août 2026 et le sprint V2 sont conservés plus bas.

La matrice Terra / Luna / Sol ci-dessous est **historique**. L’allocation V1.3 (agents Grok 4.6, lots XS–M en autonomie, lots L en spec-then-impl, gate locale Mac mini **sans** CI GitHub Actions) vit dans `ROADMAP_V1.3.md`.

## État au 11 août 2026

### Release 1.0.0

`1.0.0` est livré : packaging MIT, polish UX (sidebar contextuelle, exports primaires, gallery undo, empty states), docs schema v4 alignées, hygiene repo, tests gallery et gate `npm run check`.

### Release candidate V3 (historique)

La roadmap P3–P4 a été exécutée pour `1.0.0-rc.1` :

- Direction visuelle neutralisée vers un workspace Base UI / StyleX clair par défaut, avec thème sombre, responsive Preview/Controls et focus accessible.
- Mode seamless avec aperçu 3×3 et exports SVG, PNG, WebP et CSS.
- Timeline déterministe, SVG animé autonome et WebM navigateur, sans GIF.
- Brand Kit local versionné avec rôles verrouillables, logo SVG assaini, audit WCAG, simulations colorimétriques et manifestes Hero/Social/Story/Square.
- Documentation produit, design, architecture, licences d'icônes, changelog et procédure de release.
- Suite portée à **94 tests** au gate final de release.

La V1 de stabilisation est terminée :

- React Doctor complet : **100/100**, 0 erreur et 0 avertissement.
- Qualité : `npm run check` passe et les **74 tests** sont verts.
- Sécurité : `npm audit` rapporte **0 vulnérabilité**.
- Architecture : `App` est passé d'environ 1 134 à environ 304 lignes ; les composants géants détectés ont été fractionnés.
- Performance : le pack d'icônes initial est passé de 2,10 Mo à 248 Ko brut ; Lucide est sorti du chemin de démarrage.
- QA : génération, catalogue, export PNG et vues mobiles ont été testés dans un navigateur réel.

## Matrice Terra / Luna / Sol

| Modèle    | Effort conseillé         | Type de travail                                              | Exemples dans ce projet                                |
| --------- | ------------------------ | ------------------------------------------------------------ | ------------------------------------------------------ |
| **Luna**  | XS–S, faible à moyen     | Changements mécaniques, localisés et faciles à vérifier      | lint sûr, renommages, API DOM moderne, petits tests    |
| **Terra** | S–M, moyen à élevé       | Implémentation multi-fichiers avec contrat déjà compris      | code splitting, génération d'assets, composants isolés |
| **Sol**   | M–XL, élevé à très élevé | Architecture, arbitrages transverses et intégration à risque | état React, gros refactors, migrations, QA finale      |

Règle d'allocation : Luna réduit le bruit, Terra livre les lots bornés, Sol possède les décisions qui touchent plusieurs contrats. Le gate final reste exécuté par Sol/root, même lorsque l'implémentation vient d'un autre modèle.

## Sprint V2 terminé

| Priorité | Lot                           | Agent / effort       | Résultat                                                        |
| -------- | ----------------------------- | -------------------- | --------------------------------------------------------------- |
| P0       | Lucide lazy par catégorie     | **Terra · élevé**    | terminé — 25 groupes, maximum 137 Ko brut, monolithe supprimé   |
| P0       | Fractionner la sidebar        | **Sol · élevé**      | terminé — orchestrateur de 32 lignes et 6 modules ciblés        |
| P1       | Quick wins lint sûrs          | **Luna · moyen**     | terminé — corrections locales, PRNG et rendu préservés          |
| P0       | Intégration et non-régression | **Sol/root · moyen** | terminé — check, audit, Doctor 100/100 et QA navigateur passent |

Résultat du sprint : **74 tests**, **0 vulnérabilité**, aucun chunk supérieur à 600 Ko et zéro erreur console en QA desktop/mobile. Les estimations restantes plus bas doivent être recalibrées : plusieurs lots P0–P2 sont déjà livrés.

## Objectif

Obtenir une version fiable et publiable, puis simplifier l'expérience avant d'ajouter de nouvelles capacités.

Critères de sortie globaux :

- `npm ci`, `npm run build`, `npm test`, `npm run lint` et `npm run format:check` passent sur macOS ARM.
- React Doctor complet atteint au moins 85/100 sans masquer de règle de correction.
- Aucun crash avec une configuration locale, partagée, ancienne ou partiellement invalide.
- Undo/redo, clavier, exports et persistance sont couverts par des tests.
- Le canvas reste utilisable à 390 px, 768 px, 1280 px et 1920 px.
- Un nouvel utilisateur peut générer puis exporter un résultat sans ouvrir les réglages avancés.

## Échelle d'effort

| Taille |      Effort indicatif | Usage                                   |
| ------ | --------------------: | --------------------------------------- |
| XS     |       0,25 jour-agent | Correction locale, faible risque        |
| S      |    0,5 à 1 jour-agent | Un composant ou comportement isolé      |
| M      |   1,5 à 3 jours-agent | Plusieurs fichiers et tests associés    |
| L      |     4 à 6 jours-agent | Flux produit ou architecture transverse |
| XL     | 7 jours-agent et plus | Nouvelle capacité majeure               |

Les estimations incluent l'implémentation, les tests et la vérification locale. Elles n'incluent pas une refonte graphique complète ni une publication.

## Vue d'ensemble

| Phase | Lot                               | Agent recommandé          | Effort | Dépend de      | Parallélisable   |
| ----- | --------------------------------- | ------------------------- | -----: | -------------- | ---------------- |
| P0    | Réparer l'environnement           | Agent plateforme          |      S | —              | Non, premier lot |
| P0    | Terminer le refactor des panneaux | Agent React architecture  |      M | Environnement  | Partiellement    |
| P0    | Restaurer la qualité de base      | Agent qualité             |      M | Refactor       | Non              |
| P1    | Configurations et migrations      | Agent data/state          |      M | Environnement  | Oui              |
| P1    | Undo/redo et persistance          | Agent state React         |      S | Configurations | Oui              |
| P1    | Champs numériques robustes        | Agent UI forms            |      S | Environnement  | Oui              |
| P1    | Clavier et focus                  | Agent interactions/a11y   |      S | Refactor       | Oui              |
| P1    | Exports et partage                | Agent export SVG          |      M | Configurations | Oui              |
| P2    | Responsive mobile/tablette        | Agent frontend responsive |      M | Refactor       | Oui              |
| P2    | Expérience « Generate first »     | Agent product UI          |      L | Responsive     | Non              |
| P2    | Comparateur de variantes 2×2      | Agent génération React    |      M | Generate first | Oui              |
| P2    | Finaliser Asset Generator         | Agent assets/export       |      M | Refactor       | Oui              |
| P3    | Mode seamless + CSS               | Agent SVG/génération      |      L | Exports        | Oui              |
| P3    | Exports animés                    | Agent motion/export       |      L | Exports        | Oui              |
| P3    | Brand Kit                         | Agent palettes/product    |      L | Configurations | Oui              |
| P4    | Documentation et release          | Agent docs/release        |      M | P0–P2          | Non, dernier lot |

Effort recommandé pour une V1 publiable, phases P0 à P2 : **18 à 25 jours-agent**. Avec trois agents sur des fichiers disjoints, prévoir environ **8 à 12 jours ouvrés**. Les phases P3 représentent ensuite **12 à 18 jours-agent** supplémentaires.

## P0 — Remettre le projet en état

### P0.1 — Réparer l'environnement

**Agent :** plateforme / toolchain\
**Effort :** S, 0,5 jour-agent\
**Propriétaire fichiers :** `package.json`, `package-lock.json`, configuration d'outils si nécessaire

Actions :

1. Supprimer uniquement le `node_modules` invalide et exécuter `npm ci` sur macOS ARM.
2. Vérifier que Rolldown et Oxlint utilisent leurs bindings `darwin-arm64`.
3. Exécuter la baseline complète et consigner tous les échecs réels.
4. Ne pas supprimer `lucide-static` : `prepare-assets` l'utilise.
5. Ajouter une commande unique `npm run check` qui enchaîne typecheck/build, tests, lint et format-check sans mutation.

Acceptation :

- Tous les outils démarrent réellement.
- Les erreurs suivantes viennent du code, pas de bindings absents ou de permissions `.bin`.
- `npm ci` est reproductible sur une installation propre.

### P0.2 — Terminer le refactor des panneaux

**Agent :** React architecture\
**Effort :** M, 2 à 3 jours-agent\
**Propriétaire fichiers :** `src/app/App.tsx`, `src/app/panels/**`, `src/app/components/**`

Actions :

1. Corriger le JSX conditionnel de `CanvasGridPanel` avec une racine explicite.
2. Brancher réellement `CanvasGridPanel`, `CellBackgroundPanel`, `TextPanel` et `DepthLayersPanel` dans `App`.
3. Supprimer les sections dupliquées dans `App.tsx` après vérification de parité fonctionnelle.
4. Garder `App` comme orchestrateur : état, rendu principal, navigation de mode et composition des panneaux.
5. Ramener `App.tsx` sous environ 500 lignes sans déplacer aveuglément toute la logique dans un seul hook géant.
6. Nettoyer les réexports inutiles de `config-types.ts`.

Acceptation :

- TypeScript compile.
- Aucun panneau n'existe en double.
- Chaque panneau peut être rendu dans un test isolé.
- React Doctor ne signale plus `no-giant-component`.

### P0.3 — Restaurer la qualité de base

**Agent :** qualité / tests\
**Effort :** M, 1,5 à 2 jours-agent\
**Dépend de :** P0.2

Actions :

1. Corriger les erreurs TypeScript, lint et format restantes.
2. Mettre à jour les tests existants sans diminuer leur niveau d'assertion.
3. Ajouter un test de démarrage qui rend `App` avec stockage vide.
4. Ajouter un test de génération puis export SVG.
5. Lancer React Doctor complet et design ; classifier les faux positifs au lieu de déformer le code pour augmenter le score.

Acceptation :

- `npm run check` passe.
- Les 71 tests historiques passent au minimum.
- React Doctor ne contient aucune alerte P2 « Bugs » confirmée.

## P1 — Fiabilité des états et interactions

Les lots P1.1, P1.3 et P1.4 peuvent avancer en parallèle après P0.2 si chaque agent garde une propriété de fichiers distincte.

### P1.1 — Schéma de configuration et migrations

**Agent :** data/state\
**Effort :** M, 2 à 3 jours-agent\
**Propriétaire fichiers :** `src/templates/config-persistence.ts`, `src/templates/url-share.ts`, nouveau module de schéma/migration, tests associés

Actions :

1. Définir une version de schéma dans les données, pas seulement dans la clé `localStorage`.
2. Valider toutes les branches requises de `GeneratorConfig`.
3. Fusionner les configurations anciennes avec les valeurs par défaut via une migration explicite.
4. Rejeter ou réparer les nombres non finis, dimensions hors limites, palettes inconnues et tableaux mal formés.
5. Décoder la configuration initiale une seule fois dans `App`.
6. Préserver la compatibilité avec les URLs déjà partagées quand c'est raisonnable.

Acceptation :

- Tests sur stockage vide, JSON corrompu, ancienne version, champs manquants et URL invalide.
- Aucun cast direct d'un objet partiel en `GeneratorConfig`.
- Une URL partagée survit à un rechargement selon un comportement produit documenté.

### P1.2 — Undo/redo cohérent et persistant

**Agent :** state React\
**Effort :** S, 1 jour-agent\
**Dépend de :** P1.1\
**Propriétaire fichiers :** hook d'historique, intégration `App`, tests

Actions :

1. Extraire l'historique dans `useUndoRedoConfig` ou un reducer.
2. Faire passer commit, undo, redo, chargement de template et snapshot par le même pipeline.
3. Persister l'état final après undo/redo.
4. Limiter l'historique à 50 entrées sans références mutables partagées.
5. Tester les raccourcis macOS et Windows.

Acceptation :

- Une séquence modification → undo → reload conserve l'état annulé.
- Redo est invalidé après une nouvelle modification.
- Les boutons reflètent correctement la disponibilité de l'historique.

### P1.3 — Champs numériques robustes

**Agent :** UI forms\
**Effort :** S, 0,5 à 1 jour-agent\
**Propriétaire fichiers :** `src/app/components/Inputs.tsx`, tests du composant

Actions :

1. Autoriser un état texte temporairement vide pendant l'édition.
2. Ne committer qu'une valeur finie, bornée et conforme au pas à `blur` ou `Enter`.
3. Restaurer la dernière valeur valide sur annulation.
4. Utiliser des clés positionnelles stables pour les colonnes/lignes ; ne jamais inclure la valeur modifiable dans la clé.

Acceptation :

- Effacer, taper `-`, taper une décimale et coller une valeur invalide ne produit jamais `NaN` dans la configuration.
- Modifier une largeur de colonne ne fait pas perdre le focus.

### P1.4 — Clavier, focus et accessibilité

**Agent :** interactions / accessibilité\
**Effort :** S, 1 jour-agent\
**Propriétaire fichiers :** hook de raccourcis, composants interactifs, tests clavier

Actions :

1. Ignorer les raccourcis globaux depuis tout contrôle interactif ou zone éditable.
2. Ne pas intercepter Espace quand un bouton, lien ou élément avec rôle interactif est focalisé.
3. Centraliser les raccourcis dans un hook testable.
4. Ajouter `aria-keyshortcuts` lorsque pertinent et documenter `1`, `2`, `3` ou les supprimer.
5. Vérifier focus initial et retour de focus pour Catalog et Gallery.

Acceptation :

- Parcours complet au clavier sans déclenchement parasite.
- Espace active le bouton focalisé ; il ne lance l'animation que depuis le canvas ou une zone neutre.
- Les dialogues retiennent puis restituent correctement le focus.

### P1.5 — Exports et partage fiables

**Agent :** SVG/export\
**Effort :** M, 1,5 à 2 jours-agent

Actions :

1. Extraire un service d'export commun SVG, PNG, PDF et JSON.
2. Conserver la révocation systématique des Object URLs et documenter ce faux positif React Doctor.
3. Remplacer les `alert` par un feedback non bloquant accessible.
4. Définir le comportement des polices dans SVG/PDF.
5. Compresser les URLs partagées ou avertir lorsque leur taille devient excessive.
6. Ajouter des tests sur les erreurs canvas, presse-papiers et popup bloquée.

Acceptation :

- Chaque format produit un fichier non vide et lisible.
- Les échecs sont visibles sans bloquer l'interface.
- Aucun Object URL ne reste vivant après l'export.

## P2 — Rendre la puissance accessible

### P2.1 — Responsive mobile et tablette

**Agent :** frontend responsive\
**Effort :** M, 2 à 3 jours-agent

Actions :

1. Sous 720 px, remplacer le split fixe par deux vues : Preview et Controls.
2. Présenter les contrôles dans un drawer ou bottom sheet, sans réduire le canvas à zéro.
3. Ajouter zoom, fit-to-screen et pan pour le canvas.
4. Vérifier les dialogues, listes d'assets et palettes sur petits écrans.

Acceptation :

- Canvas visible et manipulable à 390 px.
- Aucun débordement horizontal à 200 % de zoom navigateur.
- Zones tactiles d'au moins 44 px pour les actions principales.

### P2.2 — Expérience « Generate first »

**Agent :** product UI\
**Effort :** L, 4 à 5 jours-agent\
**Dépend de :** P2.1

Structure proposée :

1. Preview dominante.
2. Barre principale : Style, Palette, Format, Densité, Randomize, Export.
3. Panneau Advanced : grille, placement, texte, profondeur, animation et calques.
4. Presets orientés usage : Hero, Social, Story, Poster, Texture, Terminal UI.
5. État vide et onboarding en trois actions maximum.

Acceptation :

- Génération puis export en moins de 30 secondes lors d'un test utilisateur interne.
- Les fonctions existantes restent accessibles dans Advanced.
- Les actions principales ne dépendent pas d'icônes non libellées.

### P2.3 — Comparateur de variantes 2×2

**Agent :** génération React\
**Effort :** M, 2 à 3 jours-agent

Actions :

1. Générer quatre seeds à partir de la même direction artistique.
2. Permettre de verrouiller palette, format, motifs et densité.
3. Cliquer une variante la charge dans l'éditeur avec une entrée d'historique unique.
4. Régénérer uniquement les variantes non verrouillées.

Acceptation :

- Les quatre variantes sont déterministes.
- Aucun blocage perceptible sur un format 4K ; utiliser un worker si la mesure le justifie.
- La variante sélectionnée est reproductible par URL partagée.

### P2.4 — Finaliser Asset Generator

**Agent :** assets/export\
**Effort :** M, 2 jours-agent

Actions :

1. Ajouter sélection, recherche et filtre par catégorie.
2. Ajouter Copy SVG, Download SVG et export ZIP de sélection.
3. Donner un effet réel à Reveal Direction avec scrubber ou preview animée.
4. Partager palette, poids et paramètres d'export avec le mode principal.
5. Si ce lot est reporté, masquer le mode dans la navigation plutôt que livrer une galerie inerte.

Acceptation :

- Un asset peut être trouvé, prévisualisé et exporté.
- Reveal Direction produit visiblement six comportements différents.

## P3 — Différenciation produit

Ces lots ne doivent commencer qu'après une V1 P0–P2 stable.

### P3.1 — Mode seamless et export CSS

**Agent :** SVG/génération\
**Effort :** L, 4 à 6 jours-agent

- Générer une tuile raccordable sur les quatre bords.
- Afficher un aperçu répété 3×3 pour détecter les coutures.
- Exporter tuile SVG/PNG/WebP et snippet CSS prêt à copier.
- Ajouter des tests pixel/structure sur les raccords.

### P3.2 — Exports animés

**Agent :** motion/export\
**Effort :** L, 4 à 6 jours-agent

- Formaliser une timeline indépendante de `requestAnimationFrame`.
- Exporter SVG animé puis WebM ; GIF seulement si son coût et sa qualité sont acceptables.
- Garantir une boucle parfaite pour le mode repeat.
- Respecter `prefers-reduced-motion` dans l'interface, sans altérer l'asset exporté à la demande.

### P3.3 — Brand Kit

**Agent :** palettes/product\
**Effort :** L, 4 à 6 jours-agent

- Verrouiller des couleurs de marque et leurs rôles sémantiques.
- Importer logo et icônes SVG.
- Ajouter contrastes WCAG et simulation de déficiences colorimétriques.
- Générer une série cohérente de formats depuis un seul kit.

## P4 — Documentation et release

### P4.1 — Documentation produit et développeur

**Agent :** docs/release\
**Effort :** M, 1,5 à 2 jours-agent

Remplacer le README Vite par :

- proposition de valeur et captures ;
- installation, commandes et architecture ;
- raccourcis clavier ;
- formats d'export ;
- modèle de configuration et politique de migration ;
- licences des packs d'icônes ;
- procédure de release.

### P4.2 — Release candidate

**Agent :** release\
**Effort :** S, 1 jour-agent

- Rebuild propre de `dist/`.
- Smoke test desktop, tablette et mobile.
- React Doctor complet + design.
- Vérification des tailles de chunks et du chargement lazy.
- Changelog et version `1.0.0-rc.1`.

## Plan d'orchestration recommandé

### Vague 1 — Séquentielle

1. Agent plateforme : P0.1.
2. Agent React architecture : P0.2.
3. Agent qualité : P0.3.

### Vague 2 — Trois agents en parallèle

- Agent A : P1.1 puis P1.2.
- Agent B : P1.3 puis P1.4.
- Agent C : P1.5.

Intégration : exécuter la suite complète et un React Doctor non filtré après fusion des trois lots.

### Vague 3 — Produit

1. Agent responsive : P2.1.
2. Agent product UI : P2.2.
3. En parallèle après stabilisation de la nouvelle coque : P2.3 et P2.4 sur des fichiers disjoints.

### Vague 4 — Options stratégiques

Choisir au maximum deux axes P3 pour la première version commerciale. Recommandation : **seamless + exports animés**, qui associent un besoin attendu du marché à la différenciation propre de Pattern Creator.

## Règles de travail pour les agents

- Un seul agent propriétaire de `App.tsx` à la fois.
- Chaque lot commence par une baseline et finit par les tests ciblés, `npm run check` et React Doctor sur le scope modifié.
- Ne jamais corriger une alerte statique au prix d'une régression d'usage, notamment les clés de listes et les dépendances d'effets.
- Ne pas mêler refactor architectural et changement visuel dans le même lot.
- Les changements visuels exigent une vérification desktop, mobile, clavier, thème clair/sombre et reduced motion.
- Aucun lot ne doit modifier ou reconstruire les packs d'icônes sans nécessité explicite.

## Décision de produit proposée

Pattern Creator doit se positionner comme un **studio de compositions SVG animées et reproductibles**, pas comme un simple catalogue de motifs. Le mode seamless répond à l'attente minimale du marché ; les scènes animées, les directions artistiques, les seeds et les variantes constituent la différenciation.

## P5 — Motion Studio polyvalent

### Vague P5.1 — Exécution parallèle

**Statut : livré le 2026-08-09.** Build, 109 tests, format, lint sans erreur, smoke fonctionnel et React Doctor 97/100.

| Agent IA | Lot                                                                            |                Effort | Propriété principale             |
| -------- | ------------------------------------------------------------------------------ | --------------------: | -------------------------------- |
| Terra    | Motion Recipes, reveals `clip`/`fade`/`scale`/`draw`, propagation déterministe | L · 3 à 4 jours-agent | moteur SVG et tests renderer     |
| Luna     | Boucles continues, champs de mouvement, seed motion indépendant                | L · 3 à 4 jours-agent | math motion et tests purs        |
| Sol      | UX progressive Reveal / Loop / Transition, presets et variantes                | M · 2 à 3 jours-agent | panneau Motion et styles neutres |
| Root     | contrat de configuration v4, intégration, migrations, QA                       |     M · 2 jours-agent | types, schéma, gates globaux     |

### Critères d'acceptation P5.1

- Les recipes `Cell Fill`, `Racing Wipe`, `Scanline`, `Terminal Boot`, `Data Lock`, `Glitch Snap`, `Radial Burst` et `Panel Slide` produisent des signatures visuelles distinctes.
- Les modes `clip`, `fade`, `scale` et `draw` sont réellement consommés par le renderer et restent déterministes.
- Reveal, Loop et Transition sont séparés dans l'interface sans exposer une timeline complexe au parcours principal.
- Le motion seed peut varier sans changer le seed visuel.
- Les boucles reviennent exactement à leur état initial et restent neutralisées dans la preview avec `prefers-reduced-motion`.
- Les exports animés utilisent le même moteur déterministe que la preview.

### Vague P5.2a — Authoring fiable et Variation Lab

**Statut : livré le 2026-08-11.** `npm run check` vert, tests de régression dédiés verts, smoke fonctionnel et React Doctor 97/100.

- Le choix d'une boucle met à jour atomiquement `motion.loop.mode` et `animation.mode` ; `None` revient à `launch`.
- Repeat, Play/Pause, l'export et le panneau Loop partagent désormais le même contrat de configuration.
- Reveal dispose d'une action Replay et Transition d'une action Preview sans exiger une régénération.
- `prefers-reduced-motion` bloque l'autoplay sans empêcher le scrub manuel d'une frame.
- Un drag de slider conserve un seul état de départ et produit une seule entrée Undo ; Escape annule la transaction.
- Les changements Motion, animation et profondeur purement renderer ne reconstruisent plus la géométrie de scène.
- Le comparateur devient Variation Lab avec les axes `Visual`, `Motion` et `Mixed`.
- Les quatre variantes Motion gardent le seed visuel, utilisent des signatures déterministes et partagent un seul transport à 12 fps avec scrub commun.
- Play, Repeat, Slideshow et les modes de comparaison exposent leurs états via `aria-pressed`.

### Reste de P5.2

- Finaliser le harness E2E/accessibilité et la matrice visuelle 390 / 768 / 1280 / 1920 px.

### Vague P5.2b — Motion accessible et presets d’usage

**Statut : livré le 2026-08-11.** `npm run check` vert, 22 fichiers de tests / 131 tests, smoke interactif 390 et 1280 px, et React Doctor 100/100.

- `App.tsx` passe de 379 à 164 lignes ; raccourcis, commandes, état du workspace et overlays sont isolés et testés.
- Les raccourcis globaux respectent IME, `defaultPrevented`, l’élément actif, les descendants `contenteditable` et le `composedPath`.
- Le parcours principal expose désormais Recipe, Reveal intensity, Keep moving, Motion mode, Replay et Test transition.
- Les réglages fins restent dans `Advanced controls` via Motion details, sans duplication des essentiels.
- Les presets `Web Hero Loop`, `Social Square`, `Story`, `Seamless Texture` et `Motion Poster` sont déterministes, compatibles Undo/Redo et préservent palette, patterns et seed.
- Chaque preset aligne exactement la grille sur les dimensions réellement rendues et réinitialise les tailles de lignes/colonnes personnalisées.
- Les cases à cocher utilisent toute leur ligne comme cible, avec une hauteur tactile de 44 px sur mobile.

### Suite recommandée

- P6 Appearance Studio : composition multi-couche, blend modes, masques et gradient mapping.
- Puis P7 Motion Director : transitions scène-à-scène et keyframes légères.
