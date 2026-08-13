# R2.3a — Contrat DOM preview animée

**Statut :** implémenté en R2.3b (revue humaine reportée en fin de V1.3).\
**Hors scope de cette spec :** tout changement de renderer / pipeline d’animation. R2.3b implémente ce document sans re-décider.

## 1. Problème actuel

La preview live sérialise une string SVG complète à chaque frame de playback, puis remonte le sous-arbre via `dangerouslySetInnerHTML`.

```ts
// src/app/App.tsx
const svgOutput = useMemo(
  () =>
    renderSceneToSvg(state.scene, animation.animState, {
      seamless: state.config.seamless.enabled,
      seamlessMode: state.config.seamless.mode ?? 'gutter',
    }),
  [
    animation.animState,
    state.config.seamless.enabled,
    state.config.seamless.mode,
    state.scene,
  ],
);
```

`animation.animState` change à chaque `requestAnimationFrame` pendant Play. Ensuite :

1. `seamlessPreviewSvg` re-wrappe éventuellement en 3×3 (`renderSeamlessPreviewSvg`)
2. overlay seam grid (string append)
3. `injectBrandLogoMark` (string splice)
4. `CanvasViewport` :

```tsx
<div className="svg-container" role="img" aria-label={…} dangerouslySetInnerHTML={{ __html: svg }} />
```

Conséquences : destruction/recréation du `<svg>` à ~60 fps, flash possible, zoom canvas préservé seulement parce qu’il vit sur un wrapper `transform: scale` **autour** du innerHTML — mais les animations CSS ItsHover sont tuées (d’où `shouldEnableIconCssMotion` qui coupe le CSS pendant Play).

Les exports settled (`renderSettledExportSvg`) et animated SVG/WebM (`useExportActions.ts`) sont des chemins **séparés**. Cette spec ne les fusionne pas.

## 2. Invariant

Un unique nœud `<svg>` de preview est **monté une fois** pour une identité de composition donnée. Les frames suivantes ne font que des mises à jour d’**attributs** (et éventuellement de custom properties CSS) sur des nœuds stables.

```
mount identity = (
  scene.seed + scene.blocks[].id/patternId/layout,
  canvas width × height,
  seamless.enabled + seamless.mode + seamless.preview,
  flat-preview on/off,
  logo mark session (présence + corner),
  seam-grid overlay on/off  // overlay only; see §5
)
```

**Interdit pendant la lecture / scrub / pause :**

- `dangerouslySetInnerHTML` sur le conteneur preview
- `element.innerHTML = …`
- remplacer le nœud `<svg>` (`svg !== previousSvg`)
- re-parser une string SVG complète

`dangerouslySetInnerHTML` (ou équivalent string → DOM) reste **acceptable** uniquement au **premier mount** et aux recréations listées §4.

## 3. Attributs patchables (par frame)

R2.3b calcule un _frame patch_ depuis `animState` (progress, loopProgress, cellAnimation, motion) et l’applique aux nœuds déjà montés. Ne pas reconstruire les primitives d’icônes.

Référence code actuel (`SvgRenderer.ts`) — mapper 1:1 :

| Cible DOM (après mount)                   | Attributs / style                                                                           | Source frame                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `<clipPath id="clip-{block.id}"> > rect`  | `x`, `y`, `width`, `height`                                                                 | `motionReveal.clip` ou `getRevealRect` (cell-background)  |
| wrapper motion du block (`data-block-id`) | `opacity`                                                                                   | `motionReveal.opacity * motionLoop.opacity`               |
| wrapper motion du block                   | `transform`                                                                                 | scale/translate reveal + loop (formule actuelle L746–750) |
| wrapper motion du block                   | `stroke-dasharray`, `stroke-dashoffset`                                                     | `fillMode === 'draw'`                                     |
| `<g id="{block.id}">`                     | **ne pas** changer `transform` de layout (rotation/flip/position cellule) pendant une frame | layout = mount only                                       |
| ItsHover / `.icon-anim-group`             | **pas** de rewrite CSS `@keyframes` par frame                                               | voir §6                                                   |

Nœuds stables obligatoires au mount (à ajouter si absents) :

- `data-block-id="{block.id}"` sur le wrapper clip/motion (query robuste, indépendante de `idPrefix`)
- conserver `id="{block.id}"` sur le groupe interne (déjà émis)
- `data-icon-id` déjà émis pour ItsHover — ne pas le recréer par frame

Ids clip/filter : rester préfixables (`idPrefix`) pour ne pas casser Variation Lab **si** un jour le mounter est réutilisé. La preview live utilise `idPrefix === ''`.

## 4. Recréation DOM autorisée (remount)

Le `<svg>` preview **peut** être détruit/recréé seulement si l’un de ces faits change :

| Déclencheur                                                                          | Pourquoi                                            |
| ------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Nouvelle scene (Generate, seed, undo/redo, look, remix, catalog toggle qui régénère) | graphe de blocks différent                          |
| Taille canvas / grille (cols, rows, cellSize, aspect)                                | `viewBox` + layout                                  |
| Toggle `seamless.enabled` / `seamless.mode` / `seamless.preview` (1 tile ↔ 3×3)      | structure wrapper vs tile                           |
| Toggle Flat preview (`flattenLook` / restore)                                        | defs material / mask / gradient absents ou présents |
| Logo mark session : add / remove / corner change                                     | nœud `data-brand-logo` structurel                   |
| Palette / phosphorWeight / iconMode simple↔animated                                  | primitives et CSS ItsHover différents               |
| `prefers-reduced-motion` qui stoppe le playback                                      | pas un remount en soi ; voir §7                     |

**Ne justifie PAS un remount :**

- `animationProgress` / `animState.progress` / `loopProgress`
- Play / Pause / Repeat / Replay
- Scrubber
- Slideshow tick (le tick peut changer le **seed** → ça **devient** une nouvelle scene, donc remount **de la scene**, pas à 60 fps)
- Zoom canvas (`CanvasViewport` `transform: scale` sur le wrapper — hors SVG)

## 5. Points d’extension

### 5.1 Seamless 3×3

Aujourd’hui `renderSeamlessPreviewSvg(tileSvg, w, h)` parse la string tile, la met dans `<symbol id="seamless-tile">`, et pose 9 `<use>`.

Décision R2.3b :

1. Toggle 3×3 **on/off** → remount justifié (§4).
2. Pendant Play d’un 3×3 **déjà monté** : patcher les attributs **à l’intérieur** du symbol (`#seamless-tile`), pas re-sérialiser les 9 copies. Les `<use>` suivent le symbol.
3. Ne pas appeler `renderSeamlessPreviewSvg` à chaque frame.
4. Mode wrap vs gutter : changement de mode = remount (defs clip `seamless-safe-clip` / dual-stamp différents).

### 5.2 Logo mark (Brand Kit session)

Aujourd’hui `injectBrandLogoMark` splice la string à chaque `svgOutput` (donc chaque frame).

Décision R2.3b :

- Au mount (ou quand logo/corner change) : un `<g data-brand-logo data-brand-logo-corner>` **frère stable**, dernier enfant du `<svg>` preview.
- Pendant Play : ne pas retoucher ce groupe.
- Exports PNG/SVG/ZIP brand pack : chemins existants (`logo-placement.ts` + export pack). La preview live n’est pas la source d’export.

### 5.3 Seam grid overlay

Aujourd’hui `overlaySeamGrid` append un `<g data-seam-grid="1">`.

Décision : toggle overlay = ajouter/retirer **ce groupe seulement** (pas remount du `<svg>` scene). Pendant Play, le groupe est statique.

### 5.4 ItsHover

- Keyframes + règles CSS : émis **au mount** (comme aujourd’hui dans `<style>` du SVG), pas à 60 fps.
- `playback-policy.shouldEnableIconCssMotion` **reste inchangé** en R2.3b : CSS décoratif off pendant Play/slideshow et tant que les icônes ne sont pas placées. Raison : ne pas mélanger reveal JS et CSS ItsHover dans le même lot. Un lot ultérieur pourra réactiver le CSS une fois le DOM stable ; ce n’est **pas** R2.3b.
- Commentaire actuel dans `SvgRenderer` (`iconCssMotionEnabled`) : R2.3b peut l’actualiser (« rewrite/frame » → « policy playback ») sans changer le comportement.

### 5.5 Variation Lab

Quatre SVG via innerHTML + `idPrefix` (`VariantComparator.tsx`). **Hors R2.3b** — rester innerHTML. Ne pas réutiliser le mounter preview sauf mention explicite dans un lot suivant.

## 6. Sérialisation complète = exports seulement

| Chemin                               | API                                         | R2.3b                                   |
| ------------------------------------ | ------------------------------------------- | --------------------------------------- |
| Preview live                         | DOM monté + patch attributs                 | **oui, c’est le lot**                   |
| Export SVG/PNG/WebP/PDF/JSON settled | `renderSettledExportSvg` → string           | **interdit de changer** (bit-identique) |
| Animated SVG / WebM                  | `renderAnimatedSvg` / `recordAnimationWebM` | **interdit de changer**                 |
| CSS tile snippet                     | `createSeamlessCssSnippet`                  | inchangé                                |
| Variation Lab PNG ×4                 | `batch-export.ts` + settled                 | inchangé                                |

Toute fonction « render to string » utilisée par l’export doit rester callable sans DOM.

Proposition d’architecture (R2.3b, pas maintenant) :

- `renderSceneToSvg` reste la source d’export / premier mount (string → innerHTML une fois).
- **Option A (recommandée) :** après mount, un `applyPreviewFrame(svgRoot, scene, animState)` ne touche que clip/opacity/transform.
- **Option B :** `renderSceneToSvg` gagne un mode `target: SVGElement` — plus risqué, à éviter si A suffit.

Ne pas extraire settled-export dans ce lot (c’est R3.1).

## 7. Accessibilité

Conserver sur le conteneur preview (aujourd’hui le `div.svg-container`) :

- `role="img"`
- `aria-label` existant (inchangé sémantiquement)

`prefers-reduced-motion` : `useReducedMotion` stoppe déjà la rAF. R2.3b ne change pas cette policy. Pas de nouveau flash lié au reduced-motion.

Zoom : l’état `zoom` de `CanvasViewport` vit hors du SVG ; un remount innerHTML ne doit plus arriver pendant Play, donc pas de perte de zoom. Interdit de reset `zoom` sur patch frame.

## 8. Fichiers proposés pour R2.3b

À modifier (impl) :

| Fichier                              | Rôle                                                                                                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/renderers/svg/preview-mount.ts` | **nouveau** — `mountPreviewSvg(container, svgString)`, `applyPreviewFrame(root, scene, animState)`, identity key helper                                                 |
| `src/renderers/svg/SvgRenderer.ts`   | émettre `data-block-id` ; éventuellement exporter les helpers clip/transform de frame (pas de changement settled)                                                       |
| `src/app/CanvasViewport.tsx`         | monter une fois ; ne plus innerHTML à chaque `svg` string de frame ; garder zoom                                                                                        |
| `src/app/App.tsx`                    | ne plus faire dépendre un innerHTML de `animation.animState` ; passer scene + animState au viewport / mounter. `renderSceneToSvg` au mount et aux remounts §4 seulement |
| `src/renderers/svg/seamless.ts`      | helper « patch inside symbol » ou laisser le mounter query `#seamless-tile` ; `renderSeamlessPreviewSvg` string **reste** pour le mount 3×3 et tout consommateur string |
| `src/brand-kit/logo-placement.ts`    | optionnel : `appendBrandLogoMark(svgRoot, logo, placement)` DOM ; garder `injectBrandLogoMark(string)` pour exports                                                     |

À ne **pas** modifier sauf commentaire :

- `src/app/hooks/useExportActions.ts` / `renderSettledExportSvg`
- `src/renderers/animation/*` (WebM, animated SVG)
- `src/app/VariantComparator.tsx` (innerHTML 4 cartes)
- `src/app/playback-policy.ts` (garder CSS off pendant Play)
- `src/templates/**`, schema, gallery

Tests R2.3b :

- unit mounter : même nœud `<svg>` après 30 `applyPreviewFrame`
- `settled-export.test.ts` inchangé et vert
- `playback-policy.test.ts` / `animation-state-policy.test.ts` / `animated-icon-motion.test.ts` verts
- e2e smoke desktop Play : pas de nouveau `waitForTimeout` (H.6)

## 9. Critères d’acceptation R2.3b (repris)

- Pendant 2 s de Play, le nœud `<svg>` preview conserve la même identité DOM (`===`). Testable e2e `evaluate` (compteur de remount) ou unit du mounter.
- Export SVG/PNG settled **bit-identique** (`settled-export.test.ts`).
- Scrubber / Play / Repeat : pas de flash blanc, pas de reset zoom.
- Seamless 3×3 : pas de re-string par frame ; remount seulement au toggle preview/mode.
- `npm run smoke:e2e` desktop vert.
- ItsHover : pas de régression idle (CSS après placement) ; pendant Play, policy actuelle (CSS off).

## 10. Risques connus (mitigations)

| Risque                                   | Mitigation                                                                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Collision d’ids clip/filter              | preview live : un seul SVG ; Lab hors scope + `idPrefix`                                                                                                |
| 3×3 `<use>` ne reflète pas les patches   | patcher **dans** le symbol, pas les `<use>`                                                                                                             |
| Logo / seam grid réinjectés chaque frame | nœuds stables §5.2–5.3                                                                                                                                  |
| Fallback                                 | si patch incomplet (nœud manquant), **un** remount string est autorisé et doit incrémenter le compteur de remount (debug). Interdit en boucle de frame. |

## 11. Décisions verrouillées (ne pas rouvir en R2.3b)

1. Preview ≠ export : string complète réservée aux exports.
2. Variation Lab inchangé.
3. `shouldEnableIconCssMotion` inchangé.
4. Premier mount = string `renderSceneToSvg` (+ wrap 3×3/logo/grid une fois).
5. Frame = attributs listés §3 uniquement.
6. Revue humaine gate avant merge R2.3b (jank, coutures, ItsHover).
