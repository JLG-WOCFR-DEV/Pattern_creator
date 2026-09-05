# Audit global — Pattern Creator

Date : 29 août 2026\
Portée : produit, UX, accessibilité, architecture React/TypeScript, sécurité évidente, tests, build et préparation release.

## Verdict

Pattern Creator est déjà un produit crédible et différencié : le parcours `Look → Generate → Export` est compréhensible, le résultat visuel est immédiat, la comparaison de variantes est particulièrement réussie et le responsive mobile est réellement conçu plutôt que simplement réduit.

La base n'est toutefois pas prête pour une release publique. Une XSS persistante peut entrer par une URL partagée ou un SVG importé. Plusieurs incohérences de modèle peuvent aussi produire un export différent de la configuration affichée : dimensions canvas/grille, palettes personnalisées, champs optionnels perdus au rechargement et scène asynchrone non synchronisée avec l'export.

Position recommandée : bêta locale/interne acceptable après correction des P0 ; release publique à bloquer jusque-là.

## Ce qui est solide

- Vision produit claire, locale et déterministe, bien incarnée dans l'interface.
- Parcours principal court ; Generate, Compare et Export sont visibles sans exploration préalable.
- Variation Lab très lisible et rapide à comprendre.
- Découpage métier globalement bon : génération, rendu, palettes, templates, Brand Kit et exports sont séparés.
- TypeScript strict avec `noUncheckedIndexedAccess`.
- 56 fichiers Vitest et 324 tests verts ; typecheck et build Vite passent.
- Bonne base accessibilité : landmarks, noms sur les boutons icônes, statuts live, focus visible, reduced motion.
- Responsive dédié à 390 px avec alternance Preview/Controls et safe area.
- Galerie et Asset Generator possèdent de bons empty states et actions de récupération.

## P0 — Bloquants

### 1. XSS persistante via URL partagée et import SVG

Le schéma accepte des chaînes sans validation contextuelle (`fontFamily`, couleurs, stroke, glow, stops de gradient), puis le renderer les interpole sans échappement dans des attributs SVG. Le SVG est enfin monté via `innerHTML`. Le flux URL est ensuite persisté en localStorage, ce qui rend l'injection persistante.

Preuves principales :

- `src/templates/config-schema.ts:37-42,129-134`
- `src/templates/url-share.ts:44-52`
- `src/generator/generateScene.ts:236-266`
- `src/renderers/svg/SvgRenderer.ts:874-904,1024-1043`
- `src/renderers/svg/preview-mount.ts:49-55`
- `src/app/hooks/useConfigState.ts:27-35,61-64`
- `src/utils/svg-parser.ts:18-109`
- `src/app/ImportIcons.tsx:147-191`

Le défaut casse déjà des valeurs légitimes : les options de polices contiennent des guillemets (`src/app/panels/config-types.ts:4-10`) mais `font-family` n'est pas échappé.

Action : valider strictement enums/couleurs/polices, échapper chaque attribut SVG, assainir les SVG importés avec une allowlist structurelle, ajouter une CSP en défense secondaire et des tests hostiles de non-régression.

### 2. Dimensions configurées différentes du SVG réellement produit

Les champs Width/Height modifient `config.canvas`, alors que le renderer dimensionne le SVG depuis la grille. Les presets peuvent aussi créer 48×27 cellules pour la 4K, puis le rechargement les borne à 32×20 ; le document change silencieusement après sauvegarde/rechargement.

Preuves :

- `src/app/panels/CanvasGridPanel.tsx:124-168`
- `src/generator/grid.ts:47-50`
- `src/renderers/svg/SvgRenderer.ts:146-149,200-202`
- `src/templates/config-schema.ts:91-100`

Action : choisir une source géométrique unique et tester les dimensions SVG/PNG avant et après persistence, partage et reload.

## P1 — Risques fonctionnels et release

### 3. Palettes personnalisées non utilisées par le générateur

L'éditeur et le sélecteur utilisent `palette-manager`, mais `generateScene` résout seulement les palettes intégrées. L'édition d'une palette courante ne déclenche en plus aucune régénération (`onChange={() => {}}`). L'interface peut donc afficher une palette custom tandis que le canvas utilise Monochrome.

Preuves : `src/palettes/palette-manager.ts:25-42`, `src/generator/generateScene.ts:15-29`, `src/palettes/palettes.ts:168-169`, `src/app/WorkspaceCanvas.tsx:101-115`.

### 4. Champs avancés perdus au reload et dans les liens

`mergeWithDefaults` et `omitEqualDefaults` ne parcourent que les clés des defaults. `grid.columnWidths`, `grid.rowHeights` et `text.manual` sont connus du type, mais absents de `DEFAULT_CONFIG`; ils sont donc supprimés lors de la normalisation ou de la compaction d'un lien.

Preuves : `src/templates/config-schema.ts:58-63,338-360`, `src/app/app-config.ts:11-19,53-76`, `src/generator/types.ts:28-38,334-352`.

### 5. Export possible d'une ancienne scène avec une nouvelle configuration

La config est publiée immédiatement, la scène est régénérée plus tard par timer/promesse, et les exports mélangent la scène capturée avec la config courante sans identifiant de version ni état pending.

Preuves : `src/app/hooks/useConfigState.ts:45-49,72-85`, `src/app/hooks/useExportActions.ts:64-67,111-140`.

### 6. Cycle de vie incomplet des icônes importées

Les icônes custom ne sont chargées qu'à l'ouverture du catalogue, après la génération initiale, sans régénération. La suppression du stockage ne les retire pas du registre mémoire.

Preuves : `src/app/hooks/useConfigState.ts:27-35`, `src/app/PatternCatalog.tsx:124-128,208-227`, `src/patterns/index.ts:1143-1149`, `src/app/ImportIcons.tsx:99-107`.

### 7. Historique et persistence non atomiques

« Toggle All » effectue un commit pour chaque motif : jusqu'à 376 writes, régénérations et entrées undo. « Uniform Grid » effectue aussi trois commits successifs.

Preuves : `src/app/PatternCatalog.tsx:272-276`, `src/app/hooks/useConfigState.ts:72-85`, `src/app/panels/CanvasGridPanel.tsx:225-239`.

### 8. Gate de release inactive

Le build et les tests unitaires passent, mais aucune CI distante n'est configurée, le hook local et le nightly launchd ne sont pas actifs, et aucun run local CI vert récent de 1.3 n'est disponible. Playwright peut aussi réutiliser un listener existant en CI et teste le serveur de dev plutôt que `dist`.

Preuves : `README.md:137-164`, `playwright.config.ts:15`.

### 9. Version de release incohérente

`package.json` annonce 1.3.0 ; `package-lock.json` reste à 1.2.2 ; les tags Git s'arrêtent à 1.2.2.

### 10. Accessibilité clavier incomplète

- La liste des Looks peut n'avoir aucun élément tabulable après modification d'un champ.
- Compare ne déplace ni ne restaure le focus.
- Les poignées de gradient sont des boutons avec des attributs de slider non valides.
- Des labels de Palette Editor ne sont pas reliés aux champs.
- L'import SVG n'offre pas de cible clavier fiable et imbrique un bouton dans un élément `role=button`.

Preuves : `src/app/workspace-sidebar/QuickStart.tsx:305-335,553-574`, `src/app/VariantComparator.tsx:71`, `src/app/components/GradientRamp.tsx:106-141`, `src/app/PaletteEditor.tsx:169-215`, `src/app/ImportIcons.tsx:112-132,174-203`.

### 11. Palette Editor déborde à 1280×720

La capture réelle montre des champs coupés et un scroll horizontal interne. Mesure : conteneur 780 px de large pour 822 px de contenu ; sous-layout 732 px pour 798 px.

Cause probable : la grille reste en `280px 1fr` jusqu'au breakpoint viewport 800 px, alors que le panneau principal est déjà réduit par la sidebar de 360 px.

Preuve : `src/styles/components.stylex.ts:2038-2186` et capture `06-palettes.png`.

## P2 — Dette et finition

- React Doctor : 74/100, 3 erreurs et 27 warnings ; mutation d'une ref pendant le render dans `src/app/App.tsx:81-92`.
- `QuickStart.tsx` (645 lignes), `SvgRenderer.ts` (1 128), `BrandKit.tsx` (479) et `CanvasGridPanel.tsx` (338) sont les principaux points de complexité.
- L'animation remonte son horloge jusqu'à `App` et provoque des réconciliations globales à 60 FPS ; QuickStart relit les palettes/localStorage pendant ces renders.
- Les chunks Gallery/Catalog sont montés fermés, ce qui déclenche leur lazy import au démarrage.
- Les écritures localStorage ne passent pas toutes par `safeStorage`, ce qui rend les erreurs quota/private mode incohérentes.
- `lint:all` échoue sur 303 warnings ; le lint courant n'analyse que `src/` et reste permissif.
- Le runtime de production n'a aucune vulnérabilité npm connue, mais Playwright 1.55.0 apporte deux alertes high de développement ; mettre à jour le lockfile.
- La documentation diverge : DESIGN oublie Brand, README décrit encore `Palette → Density → Generate`, aucun projet Playwright 1920 px ne prouve la promesse responsive correspondante.

## Résultats de vérification

| Vérification             | Résultat                                                              |
| ------------------------ | --------------------------------------------------------------------- |
| TypeScript               | OK                                                                    |
| Build Vite sans écriture | OK                                                                    |
| Vitest                   | 56 fichiers, 324 tests, tous verts                                    |
| dprint                   | OK                                                                    |
| Oxlint standard          | 0 erreur, 303 warnings                                                |
| `lint:all`               | Échec sur 303 warnings                                                |
| React Doctor             | 74/100 — 3 erreurs, 27 warnings                                       |
| npm production audit     | 0 vulnérabilité                                                       |
| npm audit complet        | 2 high, transitives via Playwright 1.55.0                             |
| Bundle initial           | 720,5 Ko brut / 222,2 Ko gzip                                         |
| Bundle total             | 2,30 Mo brut / 488 Ko gzip                                            |
| Console du parcours réel | 1 warning Base UI sur animation + transition d'un panneau collapsible |

Les E2E n'ont pas été rejoués dans cette passe. Les scénarios déclarés totalisent 56 tests, mais la gate locale n'est pas active.

## Audit visuel du parcours

1. **Première visite — bonne.** Hiérarchie claire, onboarding utile, mais la sidebar est dense dès le premier écran.\
   ![Première visite](./01-create-start.png)

2. **Génération — bonne.** Résultat immédiat, seed et undo visibles ; très peu de friction.\
   ![Résultat généré](./02-generated.png)

3. **Comparaison — très bonne.** Quatre variantes lisibles, action explicite, bonne séparation du contexte. Focus clavier à corriger.\
   ![Variation Lab](./03-compare.png)

4. **Exports — bonne.** Formats importants accessibles directement ; menu secondaire compréhensible.\
   ![Formats d'export](./04-export-formats.png)

5. **Assets — bonne.** Recherche et filtres visibles, cartes lisibles, action d'export claire.\
   ![Asset Generator](./05-assets.png)

6. **Palettes — dégradée à 1280×720.** Débordement horizontal et champs coupés.\
   ![Palette Editor](./06-palettes.png)

7. **Brand Kit vide — acceptable mais peu engageant.** Empty state clair, grande surface inutilisée et texte dupliqué entre contenu et sidebar.\
   ![Brand Kit vide](./07-brand-empty.png)

8. **Aperçu mobile — bon.** Canvas lisible et navigation fixe efficace ; beaucoup de letterboxing lié au format paysage.\
   ![Aperçu mobile](./08-mobile-preview.png)

9. **Contrôles mobiles — bon.** Les actions principales restent visibles ; le chemin supérieur se replie maladroitement et quelques cibles sont sous 44 px.\
   ![Contrôles mobiles](./09-mobile-controls.png)

## Plan recommandé

1. **Hotfix sécurité et intégrité** : échappement/validation SVG, source géométrique unique, tests hostiles et round-trips complets.
2. **Cohérence état/rendu** : versionner config/scène/export, unifier les palettes, corriger le registre d'icônes, batcher les commandes.
3. **Release engineering** : mise à jour Playwright/lockfile, CI réelle, E2E contre `dist`, tags/version cohérents.
4. **UX/accessibilité** : débordement Palette Editor, focus Compare, roving focus Looks, labels/import SVG, 1920 px et zoom 200 %.
5. **Performance/maintenance** : rapprocher l'horloge du canvas, retarder réellement Catalog/Gallery, découper les composants les plus risqués.
