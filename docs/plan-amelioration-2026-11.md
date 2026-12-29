# Plan d'amélioration — novembre 2026

> Lots 0, 1, 2, 3, 5 et 9 livrés en 1.4.0. La suite est dans [`ROADMAP.md`](../ROADMAP.md).

Établi le 10 novembre 2026 sur `main` (`3be7f81`), version 1.3.0, schéma 11. Exécution prévue avec Claude Opus, un lot par commit.

## État de départ

Vérifié le 10 novembre sur ce commit :

| Contrôle                        | Résultat                                                    |
| ------------------------------- | ----------------------------------------------------------- |
| `npm run check`                 | Réussite : build, **498 tests / 71 fichiers**, lint, format |
| `npm run lint:all`              | Réussite, zéro avertissement                                |
| `npm audit --omit=dev`          | 0 vulnérabilité                                             |
| Bundle initial                  | `index` **531,9 kB** (164,9 kB gzip)                        |
| Matrice navigateur (Playwright) | Non rejouée pour ce plan                                    |

Les quatre bugs de l'audit du 28 octobre (`docs/bilan-claude-2026-10-28.md`) sont corrigés dans `7ff7305` et `3be7f81`. Ce plan porte donc sur la suite : ce qui limite l'app aujourd'hui, observé dans le navigateur (1440 px et 375 px) et dans le code.

## Constats

1. **Tous les looks sortent en noir et blanc.** La palette par défaut est `monochrome` ([app-config.ts:20](../src/app/app-config.ts)) et les looks n'appliquent jamais de palette, volontairement ([usage-presets.ts:45](../src/app/usage-presets.ts)). Résultat : « Dawn — calm pastel », « Neon », « Sunset », « Mint » donnent tous une grille noire et blanche, et les 12 vignettes de looks sont presque identiques. La première visite ne montre pas ce que l'app sait faire, alors que `PRODUCT.md` fait reposer la personnalité du produit sur la qualité de l'aperçu.
2. **Les vignettes de looks se recalculent à chaque modification.** [LookThumbnail.tsx:18](../src/app/LookThumbnail.tsx) dépend de `config` entier : chaque réglage relance jusqu'à 12 générations de scène et 12 rasterisations.
3. **Aucune barrière d'erreur React.** Une exception au rendu laisse une page blanche, sans accès au brouillon ni à l'export de projet.
4. **Deux onglets s'écrasent en silence.** Aucune écoute de l'événement `storage` : le dernier onglet qui écrit remplace le brouillon de l'autre.
5. **Tout est dans `localStorage`** (environ 5 Mo) : galerie avec SVG complet par création, historique de variantes, icônes importées, templates (73 ko dès le premier lancement). La seule réponse au dépassement est le message « Storage full ».
6. **La barre du canvas recouvre l'œuvre.** À 375 px, « Pixel motion » passe à la ligne et couvre le coin haut gauche ; à 1440 px avec un format carré, « Edit cells » mord sur le bord supérieur. L'éditeur Pixel Motion flotte par-dessus l'inspecteur, avec une grille séparée du canvas. Plus largement, l'interface d'animation est éclatée sur cinq endroits (voir lot 5).
7. **Pixel Motion reste incomplet** selon `PRODUCT.md` : pas d'exemples de séquences, et la couleur bascule net à mi-transition ([pixel-sequence.ts:146](../src/renderers/motion/pixel-sequence.ts)).
8. **Le bundle initial dépasse 500 kB.** Le seuil d'alerte a été relevé à 600 ([vite.config.ts:9](../vite.config.ts)) plutôt que traité. `PixelMotionEditor`, `VariantComparator`, `CellEditor` et les réglages avancés sont chargés d'emblée.
9. **Seul Chromium est testé.** Safari et Firefox n'ont jamais été vérifiés, alors que les exports vidéo dépendent de WebCodecs et de `MediaRecorder`.
10. **La CI distante ne tourne pas.** GitHub Actions est désactivé sur le dépôt (`actions/permissions` → `enabled: false`) ; le dernier run date du 5 septembre. Le README affirme qu'elle tourne à chaque push, `PRODUCT.md` qu'elle n'existe pas, `scripts/local-ci.sh` qu'elle est remplacée.
11. **`npm run smoke` a dérivé.** Sa liste de fichiers écrite à la main omet 13 des 71 fichiers de test, dont `pixel-authoring`, `pixel-motion-limits`, `svg-safety`, `document-integrity` et tous les tests d'export Effect.
12. **Dépôt encombré.** Six `ROADMAP*.md` terminés à la racine (≈ 245 ko), 9,5 Mo de preuves suivies dans `output/`, trois sections « Unreleased » dans le changelog pour une version toujours à 1.3.0, TypeScript épinglé sur `7.1.0-beta`.

## Décisions à prendre avant exécution

| #   | Question                                                  | Recommandation                                                                                                     | Bloque |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------ |
| D1  | Un look applique-t-il une palette ?                       | Oui, une palette suggérée par look, sauf si le verrou Palette est actif. Annulable par undo.                       | Lot 1  |
| D2  | Transition de couleur Pixel Motion : coupure ou fondu ?   | Les deux, au choix par séquence. Fondu par défaut pour les nouvelles ; les documents existants restent en coupure. | Lot 6  |
| D3  | CI GitHub : réactiver ou assumer le local seul ?          | Réactiver (réglage du dépôt, action humaine), puis aligner la doc. Sinon supprimer `ci.yml`.                       | Lot 0  |
| D4  | Preuves d'audit dans `output/` : continuer à les suivre ? | Garder l'historique, ne plus suivre les nouvelles ; archiver les roadmaps terminées dans `docs/archive/`.          | Lot 9  |

Sans réponse, l'exécutant applique la recommandation et le note dans le commit.

## Lots

Tailles : **S** correction locale, **M** plusieurs modules, **L** transverse. Ordre conseillé : 0 → 1 → 2 → 5 → 3 → 4 → 6 → 7 → 8 → 9.

### Lot 0 — Garde-fous de qualité (S)

- Remplacer la liste manuelle de `smoke` par une sélection qui ne peut pas dériver (suite complète, ou test qui échoue si un fichier `*.test.ts` manque).
- Aligner README, `PRODUCT.md` et `scripts/local-ci.sh` sur l'état réel de la CI selon D3. Si la CI est réactivée, vérifier que `ci.yml` (Node 22.12.0) passe avec TypeScript 7.1 beta.
- Supprimer le bruit `ExperimentalWarning: localStorage` des runs Vitest.

**Terminé quand :** `npm run smoke` couvre les 71 fichiers ; les trois documents disent la même chose sur la CI.

### Lot 1 — Des looks en couleur dès la première visite (M/L)

- Ajouter à chaque look une palette suggérée. Compléter le jeu de palettes pour couvrir les ambiances promises : pastel (Dawn), néon (Neon), chaud (Sunset), menthe (Mint), papier (Paper), froid (Glass). `Mono` reste monochrome.
- Appliquer la palette à la sélection du look, sauf verrou Palette actif. Une seule entrée d'historique par changement de look.
- Faire démarrer une première visite sur un look coloré. Ne rien changer pour un brouillon existant, un lien partagé ou un projet importé.
- Les vignettes doivent refléter la palette de chaque look.

**Fichiers :** `src/app/usage-presets.ts`, `src/palettes/palettes.ts`, `src/app/app-config.ts`, `src/app/workspace-sidebar/QuickStartPrimary.tsx`, tests `usage-presets`, `look-*`, `url-share`, `config-schema`.

**Terminé quand :** sur profil vierge, les 12 vignettes sont distinguables et le canvas correspond à la description du look ; avec le verrou Palette, changer de look garde la palette ; les URLs partagées et projets 1.3.0 se rouvrent à l'identique (test de non-régression sur des fixtures existantes) ; contrastes icône/fond ≥ AA vérifiés pour chaque nouvelle palette ; baselines `e2e/__screenshots__/` régénérées et relues.

### Lot 2 — Vignettes de looks sans recalcul inutile (S/M)

- Ne dépendre que des champs qui changent réellement l'image (seed, palette, motifs, pack d'icônes), avec cache par clé et annulation des calculs dépassés.
- Différer le calcul des looks repliés jusqu'à l'ouverture de « All 12 looks ».

**Terminé quand :** déplacer un curseur de Craft ou de Motion ne déclenche aucune génération de vignette (test unitaire sur la clé, mesure dans le navigateur) ; les vignettes se mettent à jour après un changement de palette ou de seed.

### Lot 3 — Résilience : erreurs et onglets multiples (M)

- Barrière d'erreur à la racine et autour de chaque surface chargée à la demande (Catalog, Gallery, Assets, Palettes, Brand). L'écran de secours propose : recharger, télécharger le projet depuis le dernier brouillon valide, restaurer la copie de récupération.
- Écouter `storage` : quand un autre onglet modifie le brouillon, prévenir et proposer de recharger ou de garder la version courante. Jamais d'écrasement silencieux. Même traitement pour galerie, templates et brand kits.

**Terminé quand :** une exception injectée dans une surface n'efface ni le canvas ni le brouillon (test navigateur) ; deux onglets modifiant le même brouillon produisent un avertissement et aucune perte (test navigateur à deux pages).

### Lot 4 — Stockage durable en IndexedDB (L)

- Déplacer galerie, historique de variantes et icônes importées vers IndexedDB. Garder en `localStorage` le brouillon courant, sa copie de récupération et les préférences.
- Migration unique et atomique : copier, vérifier, puis seulement retirer l'ancienne clé. En cas d'échec, l'ancien stockage reste la source.
- Demander `navigator.storage.persist()` et afficher l'espace utilisé dans Saved.
- Les API de `gallery-manager`, `comparison-history` et du registre d'icônes deviennent asynchrones ; adapter les appelants.

**Terminé quand :** une galerie 1.3.0 existante est intacte après migration (test sur fixture) ; 200 créations denses se sauvegardent sans erreur de quota ; une migration interrompue ne perd rien ; navigation privée et stockage bloqué gardent un message clair.

### Lot 5 — Refonte de l'interface d'animation (L)

Demande de l'utilisateur du 11 novembre 2026 : l'interface d'animation actuelle est à refaire. Ce lot remplace l'ancien lot 5 (canvas dégagé, éditeur Pixel Motion ancré) et l'englobe.

**Ce qui ne va pas aujourd'hui.** L'animation est répartie sur cinq endroits : `Appear` en haut de Create, la section `Motion` tout en bas de l'inspecteur, `Motion details` dans Advanced, `Pixel motion` dans un panneau flottant ouvert depuis la barre du canvas, et les formats animés dans Export. La lecture et le scrub sont dans l'inspecteur qui défile, loin du canvas ; le curseur de position n'a ni libellé ni durée. Le même concept porte plusieurs noms : Appear / Stagger / Entrance / Reveal / Recipe d'un côté, Keep moving / Continuous motion / Loop / Repeat entrance de l'autre. Un scrub laissé à 0 % montre un canvas vide sans explication.

**Direction retenue.**

- **Un mode Motion** dans la barre de modes, à côté de Create, Assets, Palettes et Brand. Tout réglage d'animation s'y trouve, et nulle part ailleurs. Raccourci `M` s'il est libre ; les raccourcis existants ne changent pas.
- **Un transport ancré sous le canvas**, visible en mode Motion : lecture/pause, retour au début, boucle, curseur avec temps courant et durée totale en secondes, et un accès direct à l'export animé. Le même transport pilote l'animation classique et la séquence Pixel Motion ; pour une séquence, la piste des états (vignettes) s'affiche au-dessus du curseur. `Espace` lance et arrête la lecture.
- **Un inspecteur Motion en trois blocs**, avec un seul vocabulaire : **Entrance** (aucune, ou une recette présentée en cartes ; intensité ; durée, décalage, easing, direction et ordre sous « Timing »), **Loop** (aucune, Drift, Breathe, Rotate, Parallax, Tile cycle ; intensité et durée), **Pixel sequence** (dessin, groupes, états). Les outils d'aperçu qui ne sont pas exportés (transition entre seeds, variantes automatiques) vont dans un bloc secondaire replié. La graine de mouvement reste accessible.
- **Pixel Motion sans panneau flottant** : ses outils sont dans l'inspecteur Motion sur desktop et dans une feuille basse sur mobile ; la grille d'édition occupe la largeur disponible sans double défilement.
- **Create ne garde qu'une ligne de résumé** : l'animation en cours, un bouton de lecture et « Edit motion » qui ouvre le mode Motion. `Appear`, la section `Motion` et `Motion details` disparaissent de Create et d'Advanced. Le choix du pack d'icônes Still / Live reste en Create ; le mode Motion indique quand des icônes animées sont actives.
- **Le canvas n'est jamais vide sans raison** : hors lecture et hors scrub en cours, il montre la composition posée ; pendant un scrub, le transport affiche la position.
- **La barre du canvas ne recouvre plus l'œuvre** : elle réserve sa hauteur et se replie en menu sous 480 px.

**Contraintes.** Refonte d'interface seulement : aucun changement de schéma, d'évaluateur ni de rendu exporté. Mêmes primitives Base UI et StyleX, même sobriété que `DESIGN.md` ; mettre `DESIGN.md` à jour avec le nouveau modèle. Clavier complet, focus visible, cibles tactiles ≥ 44 px ; avec `prefers-reduced-motion`, la lecture reste arrêtée et le scrub reste disponible. Les tests navigateur qui visent les anciens libellés sont réécrits vers les nouveaux en gardant leurs intentions.

**Fichiers :** `src/app/panels/MotionPanel.tsx`, `src/app/workspace-sidebar/PrimaryMotionControls.tsx`, `ModeToggle.tsx`, `QuickStart*.tsx`, `AdvancedControls.tsx`, `src/app/components/PlaybackSlider.tsx`, `src/app/PixelMotionEditor.tsx`, `PixelTimeline.tsx`, `PixelGrid.tsx`, `WorkspaceCanvas.tsx`, `CanvasViewport.tsx`, `src/app/hooks/usePatternAnimation.ts`, `useWorkspaceUiState.ts`, `app-shortcuts.ts`, `workspace-types.ts`, styles associés, `e2e/`.

**Terminé quand :** chaque réglage d'animation existant reste atteignable, depuis le mode Motion uniquement (inventaire avant/après joint au commit) ; lecture, pause, scrub et boucle fonctionnent depuis le transport pour l'animation classique et pour une séquence Pixel Motion ; la durée affichée correspond à celle de l'export ; à 390, 768, 1280 et 1920 px, clair et sombre, aucun contrôle ne chevauche le canvas (assertion de boîtes dans les tests) ; un document 1.3.0 animé s'ouvre et s'exporte à l'identique ; les parcours de `e2e/pixel-studio.spec.ts` et les tests d'export vidéo passent avec leurs intentions intactes.

### Lot 6 — Pixel Motion : exemples et transition de couleur (M)

- Trois à cinq séquences d'exemple éditables, géométriques et originales, proposées quand la grille est vide.
- Mode de transition de couleur par séquence selon D2. Le champ est optionnel dans le schéma 11 avec `cut` par défaut à la lecture : pas de montée de version, les documents existants ne changent pas.
- Aperçu, scrub et export MP4 utilisent le même évaluateur.

**Terminé quand :** un exemple se charge, se modifie, s'annule par undo et s'exporte en MP4 ; un document 1.3.0 donne exactement les mêmes images qu'avant (test de l'évaluateur) ; le fondu est couvert aux bornes 0, 0,5 et 1.

### Lot 7 — Bundle initial allégé (M)

- Mesurer la composition du chunk `index` avant d'agir.
- Charger à la demande `PixelMotionEditor`, `VariantComparator`, `CellEditor`, `ContextPreview` et les réglages avancés. Sortir du chunk initial les données de `usage-presets` et les définitions de motifs non utilisées au démarrage si la mesure le justifie.
- Remettre `chunkSizeWarningLimit` à 500.

**Terminé quand :** le chunk initial passe sous **380 kB** (120 kB gzip) ; le build ne produit aucun avertissement de taille ; le premier rendu du canvas n'est pas retardé (mesure avant/après notée dans le commit).

### Lot 8 — Safari et Firefox (M)

- Ajouter des projets Playwright `webkit` et `firefox` sur un sous-ensemble : démarrage, génération, export SVG/PNG, sauvegarde, partage par URL, clavier.
- Vérifier la détection de capacités des exports WebM et MP4 : un format non pris en charge est désactivé avec une explication, jamais en erreur au clic.
- Corriger les écarts trouvés ; consigner dans le README ceux qui tiennent au navigateur.

**Terminé quand :** le sous-ensemble passe sur les trois moteurs ; chaque format d'export est soit fonctionnel, soit désactivé avec un message sur chaque moteur.

### Lot 9 — Ménage et version 1.4.0 (S/M)

- Déplacer les roadmaps terminées dans `docs/archive/` ; garder un seul `ROADMAP.md` pointant vers ce plan.
- Appliquer D4 pour `output/`.
- Fusionner les sections « Unreleased » du changelog en **1.4.0**, mettre à jour `package.json`, README et `PRODUCT.md` (limites connues, périmètre).
- Passer TypeScript sur une version stable si elle existe à cette date ; sinon le noter dans les limites connues.

**Terminé quand :** `npm run check:release` passe contre un aperçu servi par Portly ; la racine ne contient plus qu'un fichier de roadmap ; version, changelog et documents concordent.

## Hors périmètre

GIF, i18n, backend et synchronisation distante restent exclus, comme dans `PRODUCT.md`. Le découpage de `components.stylex.ts` (2 923 lignes) n'est pas planifié : il n'apporte rien à l'utilisateur et se fera au fil des lots qui touchent ces styles.

## Règles pour l'exécutant

- Lire `AGENTS.md`, `PRODUCT.md`, `DESIGN.md` et ce plan avant de commencer. Travailler sur une branche `improve/2026-11`, un commit par lot, sans pousser.
- Tout serveur local passe par Portly : `portly status --json`, puis réutiliser un serveur sain ou `portly temp '…' --port <libre>`. Ne jamais lancer `vite` directement.
- Ne pas activer `core.hooksPath` ni le launchd : ce sont des activations humaines.
- Compatibilité stricte : brouillons, projets, URLs partagées et galeries 1.3.0 doivent se rouvrir sans perte. Toute évolution de schéma passe par `config-schema.ts` avec migration et test.
- Par lot : écrire d'abord le test qui échoue quand c'est pertinent, implémenter, puis `npm run check` et les tests navigateur concernés contre le bundle compilé (`PLAYWRIGHT_BASE_URL`). Vérifier l'interface à 390, 768, 1280 et 1920 px, thèmes clair et sombre, mouvement réduit.
- Ne pas affaiblir un test pour le faire passer. Signaler toute limite réelle dans le commit plutôt que de déclarer le lot terminé.
- Mettre à jour `CHANGELOG.md` à chaque lot ; README et `PRODUCT.md` quand le comportement décrit change.
