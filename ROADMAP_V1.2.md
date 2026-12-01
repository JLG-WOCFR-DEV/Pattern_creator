# Roadmap V1.2+ — Pattern Creator (ultra-détaillée)

**Date de rédaction :** 2026-08-12\
**État de départ :** `1.0.0` + slices V1.1 (looks, atmosphere, Create craft, timeline, onboarding, Brand Kit apply-to-scene, look export pack).\
**Document parent V1.1 :** `ROADMAP_V1.1.md` (historique + avancement livré).\
**Documents liés :** `PRODUCT.md`, `DESIGN.md`, `CHANGELOG.md`, `Agents.md`.

---

## 0. Pourquoi cette roadmap

### 0.1 Position produit (rappel)

Pattern Creator n’est **pas** un Figma, **pas** un catalogue d’icônes, **pas** un générateur “AI slop”.\
C’est un **studio local de compositions SVG déterministes** : Look → Generate → Compare → Export, avec profondeur pour power users.

### 0.2 Ce qui est déjà vrai (ne pas refaire)

| Domaine                                                         | État                             |
| --------------------------------------------------------------- | -------------------------------- |
| Génération déterministe + undo/redo + schema v5                 | Stable                           |
| Looks (12) + atmosphere chips + visualDepth tokens (`accentA`…) | Livré                            |
| Motion reveal / loop / export Animated SVG + WebM               | Livré                            |
| Seamless gutter + preview 3×3 + CSS snippet                     | Livré (limitation : pas de wrap) |
| Brand Kit local + Apply to scene                                | Livré (pas de batch raster)      |
| Smoke unit + e2e desktop / tablet-768 / mobile-390              | Solide                           |
| Create path : look cards, FormSelect/FormSlider Base UI         | Livré                            |

### 0.3 Ce qui freine encore le “wow” (état post-implémentation V1.2)

1. ~~Canvas plat~~ → materials / masks / layers / looks v2 livrés (QA visuelle humaine restante).
2. ~~Seamless sans wrap~~ → wrap dual-stamp livré (`seamless.mode`).
3. ~~Workflow pro maigre~~ → remix, seed history, batch PNG, look pack import/export.
4. ~~Share / look pack~~ → `?view=1`, import look, gallery tags.
5. ~~Inspector hétérogène~~ → Base UI first-class (reste: scrubber range, color pickers).
6. ~~Brand Kit manifeste only~~ → multi-PNG pack + logo mark + sidecar JSON.
7. **Restant** : matrix screenshots H.1, tag `1.2.0`, scene-to-scene motion G (optionnel).

### 0.4 Objectif V1.2

Faire de Pattern Creator un outil dont le résultat généré est **clairement plus beau et plus réutilisable** (still + tile + pack marque), tout en gardant le socle 1.0 intact.

**Thèse produit :**

> La V1.1 a rendu le _parcours_ désirable.\
> La V1.2 doit rendre le _résultat_ et le _workflow pro_ irremplaçables.

---

## 1. Principes non négociables

1. **Canvas d’abord** — un lot qui n’améliore ni le SVG généré, ni Generate → Export, ni un export pro, est P3+ ou hors scope.
2. **Déterminisme** — même seed + même config = même scène (y compris materials / wrap / masks).
3. **Compat schema** — tout nouveau champ passe par `config-schema.ts` avec migration soft ; URL share + gallery + templates ne cassent pas.
4. **Gates par phase** — `npm run build` + `npm test` + `npm run smoke` ; e2e si UI/parcours ; `check:release` avant tag.
5. **Accessibilité** — clavier, focus visible light/dark, reduced-motion, cibles 44px mobiles sur actions primaires.
6. **Pas de backend** — localStorage / files / hash URL only.
7. **Zinc neutre** — beauté = contenu généré, pas chrome néon.
8. **Pas d’éditeur vectoriel libre** — paramétrique uniquement.

### Échelle d’effort (j-agent)

| Taille | Effort | Signification                                |
| ------ | -----: | -------------------------------------------- |
| XS     |   0,25 | Patch local, test unique                     |
| S      |  0,5–1 | Un module + tests                            |
| M      |  1,5–3 | Feature visible multi-fichiers               |
| L      |    4–6 | Feature système (schema + UI + render + e2e) |
| XL     |   7–12 | Changement moteur profond ou multi-parcours  |
| XXL    |    12+ | Refonte architecture (à éviter en V1.2)      |

---

## 2. Vue d’ensemble des phases V1.2

| Phase  | Nom                         | Effort total estimé | Objectif utilisateur                            | Dépend de                 |
| ------ | --------------------------- | ------------------: | ----------------------------------------------- | ------------------------- |
| **Q0** | Fondations V1.2             |                 S–M | Schema hygiene, baseline visuelle, dette Create | —                         |
| **A**  | Materials & depth           |                L–XL | Still “portfolio-ready” sans ouvrir Advanced    | Q0                        |
| **B**  | Seamless wrap               |                  XL | Tiles vraiment utilisables en CSS/product       | Q0, idéal après A partiel |
| **C**  | Workflow Variation          |                   L | Remix + batch + historique de seeds             | Q0                        |
| **D**  | Brand pack export           |                   L | 1 kit → pack multi-format                       | C (batch export partagé)  |
| **E**  | Share & looks portables     |                   L | Import look pack + preview partageable          | Q0                        |
| **F**  | Inspector craft Advanced    |                   L | Advanced au niveau Create                       | Q0, parallèle             |
| **G**  | Motion Director v2          |                  XL | Transitions scène-à-scène (optionnel)           | A, C                      |
| **H**  | Qualité & release hardening |                 M–L | Matrix visuelle, perf, docs release             | Continu                   |

**Chemin recommandé (séquence principale) :**

```text
Q0 → A1–A3 (materials + masks soft) → C1–C3 (remix/batch)
  → B1–B3 (seamless wrap) OU E1–E2 (share/import) selon feedback
  → D (brand pack) → F (Advanced craft) → H gates
  G (scene-to-scene) seulement si demande explicite
```

**Deux axes concurrents valides :**

| Axe                  | Ordre              | Pour qui                      |
| -------------------- | ------------------ | ----------------------------- |
| **Creative quality** | Q0 → A → B → F → H | Résultat visuel max           |
| **Pro workflow**     | Q0 → C → D → E → H | Designers en livraison client |

---

## 3. Inventaire des limitations connues (à traiter ou accepter)

| #   | Limitation                              | Impact                           | Phase cible            | Accepter en V1.2 ?                |
| --- | --------------------------------------- | -------------------------------- | ---------------------- | --------------------------------- |
| L1  | Seamless = gutter uniforme, pas de wrap | Textures CSS médiocres aux bords | **B**                  | Non si axe tile                   |
| L2  | Brand Kit = JSON manifest only          | Pas de livrable multi-PNG        | **D**                  | Non si axe marque                 |
| L3  | WebM = temps réel navigateur            | Export long / codecs             | H (doc)                | Oui (doc + toast)                 |
| L4  | Pas d’import look pack                  | Looks non portables              | **E**                  | Non si axe share                  |
| L5  | Advanced encore natif (select/range)    | Dette craft                      | **F**                  | Partiel OK                        |
| L6  | Pas de masks / materials                | Canvas “plat”                    | **A**                  | Non (cœur V1.2)                   |
| L7  | Variation Lab sans batch                | Friction pro                     | **C**                  | Non                               |
| L8  | Share hash sans page / OG               | Liens froids                     | **E**                  | Partiel (hash suffit court terme) |
| L9  | GIF absent                              | Demande marché rare              | Hors scope sauf signal | Oui                               |
| L10 | Scene-to-scene absent                   | Motion avancé                    | **G**                  | Oui sauf demande                  |

---

## 4. Phase Q0 — Fondations V1.2

**But :** préparer le terrain schema / QA / dette légère avant d’ouvrir le moteur d’apparence.

### Q0.1 — Baseline visuelle et inventaire contrôles natifs

|               |                                                                                                                                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**    | S                                                                                                                                                                                                                          |
| **Problème**  | Pas de cartographie à jour des natifs restants ni de baseline screenshots V1.1.                                                                                                                                            |
| **Livrables** | Doc `docs/native-controls-inventory.md` (ou section dans ce fichier) listant chaque `<select>` / `range` / checkbox par surface ; scripts Playwright optionnels pour 1280 light/dark → `output/playwright/v1.2-baseline/`. |
| **Fichiers**  | `e2e/`, `scripts/` éventuel, `playwright.config.ts`                                                                                                                                                                        |
| **Tests**     | e2e non bloquant si screenshots ; inventaire manuel OK pour S                                                                                                                                                              |
| **Done when** | Inventaire signé ; 2 captures light/dark desktop archivées                                                                                                                                                                 |

### Q0.2 — Schema readiness checklist

|                         |                                                                                                       |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| **Effort**              | XS–S                                                                                                  |
| **Problème**            | Les phases A/B/C vont toucher `GeneratorConfig` ; il faut une convention unique.                      |
| **Convention proposée** |                                                                                                       |
|                         | 1. Nouveau bloc top-level seulement si orthogonal (`backgroundMaterial`, `maskOverlay`).              |
|                         | 2. Sinon étendre `visualDepth` / `seamless` / `layers`.                                               |
|                         | 3. Toujours defaults dans `app-config.ts` + normalize dans `config-schema.ts` + test migration v5→v6. |
|                         | 4. URL share : omettre champs default pour garder hash court.                                         |
| **Fichiers**            | `src/templates/config-schema.ts`, `src/app/app-config.ts`, `src/__tests__/config-schema.test.ts`      |
| **Done when**           | Checklist écrite ici (§12) respectée par chaque PR schema                                             |

### Q0.3 — Perf budget canvas (mesure)

|                        |                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Effort**             | S                                                                                                                                          |
| **Problème**           | Materials / wrap / masks vont coûter cher en SVG DOM.                                                                                      |
| **Livrables**          | Mesure manuelle ou micro-bench : temps `generateScene` + `renderSceneToSvg` pour grille 16×9 default et 24×14 dense ; documenter plafonds. |
| **Cibles indicatives** | generateScene &lt; 30 ms ; render still &lt; 80 ms (desktop mid) pour config default                                                       |
| **Done when**          | Chiffres notés dans ce roadmap ou `PRODUCT.md` “Known limits”                                                                              |

### Q0.4 — Dettes Create résiduelles (XS)

|               |                                                                                                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**    | XS–S                                                                                                                                           |
| **Lots**      | Scrubber Playback encore `input type=range` natif → FormSlider ou Slider Base UI ; “More formats” encore `<details>` → Menu Base UI optionnel. |
| **Fichiers**  | `ToolbarSections.tsx`, `components.stylex.ts`                                                                                                  |
| **Done when** | Create first viewport sans range natif hors scrubber justifié ; e2e scrub encore vert                                                          |

**Gate Q0 :** inventaire + convention schema + (optionnel) baseline screenshots. Pas de bump version produit obligatoire.

---

## 5. Phase A — Materials & depth (cœur créatif)

**Objectif utilisateur :** un still exporté sans ouvrir Advanced a déjà **matière, profondeur, intention** au-delà d’un simple gradient wash.

### A.1 — Background materials (noise / paper / grid underlay)

|                                     |                                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Effort**                          | M–L                                                                                                                      |
| **User story**                      | En tant que designer, je choisis un fond “Paper” ou “Noise soft” et mon export PNG a une texture crédible, déterministe. |
| **Modèle de données (proposition)** |                                                                                                                          |

```ts
// Extension GeneratorConfig
backgroundMaterial: {
  kind: 'none' | 'paper' | 'fine-noise' | 'grid-underlay' | 'dot-screen';
  intensity: number; // 0–1
  scale: number;     // tile scale factor
  blendMode?: BlendMode; // default multiply / soft-light selon kind
};
```

|                   |                                                                                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rendu**         | Sous les layers patterns : rect full-canvas + pattern SVG (`<pattern>`) seedé via `seed` (hash → offsets).                                                                                   |
| **UI Create**     | Chips ou select compact sous Atmosphere : None / Paper / Noise / Grid.                                                                                                                       |
| **Looks**         | Brancher soft-dawn → paper low ; mono-studio → fine-noise ; paper-grid → grid-underlay.                                                                                                      |
| **Fichiers clés** | `types.ts`, `app-config.ts`, `config-schema.ts`, `SvgRenderer.ts`, `atmosphere.ts` ou `materials.ts` nouveau, `QuickStart.tsx`, `usage-presets.ts`, tests `materials.test.ts` + visual-depth |
| **Risques**       | Poids SVG (noise dense) → plafonner densité de points ; prefer `<feTurbulence>` optionnel pour noise (peut casser PDF/certains exports) — **préférer pattern vectoriel discret**.            |
| **A11y**          | Material purement décoratif (`aria-hidden` sur defs).                                                                                                                                        |
| **Tests**         | Unit : mêmes seed/config → mêmes coords de dots ; material none = pas de pattern id ; e2e Soft Dawn ou Paper look contient `pattern` ou marker material.                                     |
| **Done when**     | ≥ 3 materials ; ≥ 2 looks les utilisent ; export PNG/SVG stables ; schema migrable                                                                                                           |

### A.2 — Soft mask overlay (vignette paramétrique, soft clip)

|                |                                                                                               |
| -------------- | --------------------------------------------------------------------------------------------- |
| **Effort**     | L                                                                                             |
| **User story** | Je resserre l’attention au centre (vignette) ou soft-clip en cercle / arrondi sans Photoshop. |
| **Modèle**     |                                                                                               |

```ts
maskOverlay: {
  enabled: boolean;
  kind: 'none' | 'vignette' | 'radial-soft' | 'rounded-frame';
  intensity: number; // 0–1
  feather: number;   // 0–1
  // rounded-frame
  radiusRatio?: number;
};
```

|                       |                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Rendu**             | SVG mask ou gradient noir→transparent en overlay multiply ; ids préfixés (`idPrefix`) pour Variation Lab.        |
| **UI**                | Atmosphere élargie ou section Create “Frame” ; Advanced garde sliders feather/intensity.                         |
| **Interaction looks** | neon-night → radial-soft ; mono-studio → vignette low.                                                           |
| **Fichiers**          | `SvgRenderer.ts`, `types.ts`, `config-schema.ts`, `DepthLayersPanel.tsx` ou `atmosphere.ts`, tests isolation ids |
| **Risques**           | Double avec gradientOverlay — documenter : gradient = couleur atmosphère ; mask = densité/attention.             |
| **Done when**         | 3 kinds ; undo restaure ; e2e mask enabled → markup mask/gradient spécifique                                     |

### A.3 — Layer blend & opacity (UI + contrat)

|                 |                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| **Effort**      | M–L                                                                                                     |
| **État actuel** | `layers[]` + `globalBlendMode` partiels ; UI Advanced perfectible.                                      |
| **But**         | Par layer : `visible`, `opacity`, `blendMode` (subset : normal, multiply, screen, soft-light, overlay). |
| **UI**          | DepthLayersPanel en cartes (déjà StyleX) : blend Select + opacity Slider Base UI.                       |
| **Rendu**       | Groupe `<g opacity blend-mode>` par layerId.                                                            |
| **Fichiers**    | `types.ts` (`LayerConfig`), `SvgRenderer.ts`, `DepthLayersPanel.tsx`, `FormSelect`/`FormSlider`         |
| **Tests**       | opacity 0 → layer absent ou opacity attr 0 ; blend screen présent dans SVG                              |
| **Done when**   | Power user ajuste 2 layers sans casser export ; schema OK                                               |

### A.4 — Looks v2 branchés materials + masks

|               |                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**    | M                                                                                                                                   |
| **But**       | Mettre à jour les 12 looks pour utiliser A.1–A.2 où pertinent ; ajouter 2–3 looks (ex. **Film Still**, **Blueprint**, **Ceramic**). |
| **Fichiers**  | `usage-presets.ts`, `starter-templates.ts`, tests presets                                                                           |
| **Done when** | ≥ 8 looks avec material ou mask non-none ; e2e 1 look material + 1 look mask                                                        |

### A.5 — Preview “before/after atmosphere” (optionnel)

|               |                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Effort**    | S–M                                                                                                                         |
| **But**       | Toggle temporaire “flat / full look” pour juger l’apport material+mask+gradient sans undo stack complexe (ou 1 entry undo). |
| **Done when** | Toggle accessible clavier ; ne pollue pas l’export (export toujours full)                                                   |

**Gate Phase A :**

- Schema bump documenté (v5 → v6 si breaking soft fields)
- `npm run smoke` + e2e Soft Dawn + 1 look material
- CHANGELOG “Materials & masks”
- Perf : render still reste sous budget Q0.3 ± 30 %

---

## 6. Phase B — Seamless wrap (différenciation texture)

**Objectif utilisateur :** une texture seamless **ne montre pas de couture** en 3×3 ni en CSS `background-repeat`.

### B.1 — Spec algorithmique du wrap

|                          |                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------- |
| **Effort**               | M (design tech) + L (impl)                                                        |
| **Problème actuel**      | Gutter calme = bords = couleur canvas ; pas de primitives qui traversent le bord. |
| **Approches candidates** |                                                                                   |

| Approche                    | Description                                                                         | Pros                       | Cons                                |
| --------------------------- | ----------------------------------------------------------------------------------- | -------------------------- | ----------------------------------- |
| **B1-a Dual stamp**         | Pour chaque primitive proche d’un bord, re-stamp offset ±W/±H                       | Correct pour icônes/decals | Coût N× ; risque double draw centre |
| **B1-b Toroidal occupancy** | Placement grid considère voisins wrap                                               | Meilleur pour densité      | Complexe occupancy                  |
| **B1-c Edge strip mirror**  | Miroir bande fine aux bords                                                         | Simple                     | Artifacts symétrie                  |
| **Recommandation V1.2**     | **B1-a** pour `icon` / small patterns ; garder gutter option pour text/large panels |                            |                                     |

|            |     |
| ---------- | --- |
| **Config** |     |

```ts
seamless: {
  enabled: boolean;
  preview: boolean;
  mode: 'gutter' | 'wrap'; // default 'gutter' pour compat
  wrapMarginPx?: number;   // distance au bord qui déclenche dual stamp
};
```

### B.2 — Implémentation moteur

|                |                                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Effort**     | L–XL                                                                                                             |
| **Fichiers**   | `generateScene.ts`, `occupancy.ts`, `seamless.ts` (renderer), `SvgRenderer.ts`, tests `seamless.test.ts` étendus |
| **Invariants** |                                                                                                                  |
|                | 1. `mode: 'gutter'` = comportement 1.0 bit-identical (tests golden).                                             |
|                | 2. `mode: 'wrap'` déterministe.                                                                                  |
|                | 3. Preview 3×3 utilise **la même tile** exportée (`renderSeamlessPreviewSvg`).                                   |
|                | 4. Text blocks large : exclus du wrap ou clampés.                                                                |
| **Tests**      | Snapshot structurel (pas pixel) : count de dual-stamped prims ; 3×3 sans “trous” de gutter si wrap ; seed parity |
| **Done when**  | Look Mint Seamless + mode wrap ; CSS export doc mise à jour                                                      |

### B.3 — UI & looks seamless

|            |                                                                                      |
| ---------- | ------------------------------------------------------------------------------------ |
| **Effort** | S–M                                                                                  |
| **UI**     | Create : si look Tile/Mint, afficher mode Gutter / Wrap ; Advanced seamless section. |
| **Looks**  | `seamless-texture` + `mint-seamless` → default `wrap` ; autres inchangés.            |
| **E2E**    | Apply Tile → wrap → markup / pas de régression Copy CSS                              |

### B.4 — Diagnostics couture (dev/power)

|               |                                                                    |
| ------------- | ------------------------------------------------------------------ |
| **Effort**    | S                                                                  |
| **But**       | Overlay optionnel “seam grid” (lignes au bord de tile) pour debug. |
| **Done when** | Toggle Advanced only ; off par défaut ; pas dans export production |

**Gate Phase B :** dual mode documenté ; tests gutter regression ; e2e seamless ; CHANGELOG known limitation mise à jour (wrap disponible).

**Risque produit :** wrap mal fait &gt; gutter honnête. Si qualité insuffisante → ship gutter only + flag experimental.

---

## 7. Phase C — Workflow Variation & remix

**Objectif utilisateur :** en &lt; 30 s, produire **3 options livrables** à partir d’un look, pas seulement “regarder 4 seeds”.

### C.1 — Seed history (session)

|               |                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------- |
| **Effort**    | M                                                                                                         |
| **Modèle**    | Ring buffer session (max 20) : `{ seed, timestamp, thumbnailSvg? }` en memory ; option localStorage soft. |
| **UI**        | Sous Generate : strip de 5–8 thumbs cliquables ; hover seed.                                              |
| **Fichiers**  | `useConfigState.ts` / nouveau `seed-history.ts`, `QuickStart.tsx` ou `WorkspaceCanvas.tsx`                |
| **Undo**      | Choisir un seed history = 1 commitConfig                                                                  |
| **Done when** | Generate empile ; click restore ; e2e minimal                                                             |

### C.2 — Remix actions

|               |                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------- |
| **Effort**    | M                                                                                                    |
| **Actions**   |                                                                                                      |
|               | **Remix seed** — seed random, garde look/palette/motion                                              |
|               | **Remix density** — jitter density ±10 % borné                                                       |
|               | **Remix patterns** — shuffle subset enabledPatterns (borné)                                          |
|               | **Remix motion only** — motion.seed + recipes dans famille du look                                   |
| **UI**        | Menu “Remix” près de Generate / Compare                                                              |
| **Fichiers**  | `remix.ts`, `QuickStart.tsx`, tests unit remix déterministes (seeded jitter)                         |
| **Done when** | 3 remix types ; chacun undoable ; presets identity (palette) préservée sauf remix patterns explicite |

### C.3 — Batch export variants

|                |                                                                                                                                  |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**     | L                                                                                                                                |
| **User story** | Depuis Variation Lab ou Create : “Export 4 PNG” → 4 fichiers ou ZIP.                                                             |
| **Tech**       | Réutiliser `renderSettledExportSvg` + raster ; ZIP via lib légère ou download séquentiel (préférer séquentiel sans dep d’abord). |
| **UI**         | Variation Lab footer : Export all PNG / Export all SVG                                                                           |
| **Fichiers**   | `VariantComparator.tsx`, `useExportActions.ts`, `export/raster.ts`                                                               |
| **Risques**    | Mémoire 4× SVG large ; séquentialiser                                                                                            |
| **E2E**        | Au moins 1 download depuis lab (ou unit mock downloads)                                                                          |
| **Done when**  | 4 fichiers nommés `pattern-{seed-slice}-{n}.png`                                                                                 |

### C.4 — Compare modes polish

|               |                                                                                         |
| ------------- | --------------------------------------------------------------------------------------- |
| **Effort**    | S–M                                                                                     |
| **But**       | Modes mixed / motion / visual déjà là : labels clairs + “Apply look then compare” hint. |
| **Done when** | Copy UX ; pas de régression isolation ids (e2e existant)                                |

**Gate Phase C :** unit remix + e2e seed history ou batch ; smoke vert.

---

## 8. Phase D — Brand pack export

**Objectif utilisateur :** un Brand Kit produit un **dossier de livrables** (pas seulement un JSON).

### D.1 — Pipeline “format → raster”

|                      |                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| **Effort**           | L                                                                                                 |
| **Entrée**           | Brand kit formats (hero/social/story/square) + config courante ou template par format.            |
| **Sortie**           | Pour chaque format : applique canvas size + (option) look proche ; export PNG (+ SVG option).     |
| **Fichiers**         | `brand-kit/formats.ts`, nouveau `brand-kit/export-pack.ts`, `BrandKit.tsx`, `useExportActions.ts` |
| **Stratégie config** |                                                                                                   |
|                      | Option A : redimensionne canvas seulement (rapide).                                               |
|                      | Option B : mappe vers usage presets (hero→web-hero-loop, etc.).                                   |
|                      | **Recommandation :** B pour qualité, A en fallback.                                               |

### D.2 — Logo placement optionnel

|               |                                                                                   |
| ------------- | --------------------------------------------------------------------------------- |
| **Effort**    | M                                                                                 |
| **But**       | Si kit a logo SVG safe : corner mark (TL/TR/BL/BR) + padding + max % width.       |
| **Config**    | Non persisté dans URL share (comme logo aujourd’hui) ; flag session ou kit-local. |
| **Rendu**     | Layer overlay post-patterns ; sanitize déjà dans `logo.ts`.                       |
| **Done when** | Export PNG montre logo ; kit sans logo = inchangé                                 |

### D.3 — Manifest enrichi

|               |                                                                        |
| ------------- | ---------------------------------------------------------------------- |
| **Effort**    | S                                                                      |
| **But**       | Manifest JSON liste fichiers générés, dimensions, seed, palette roles. |
| **Done when** | Download manifest + N PNG via UI “Export brand pack”                   |

**Gate Phase D :** brand-kit tests + 1 e2e ou integration test pack ; doc CHANGELOG limite “manifest only” retirée.

---

## 9. Phase E — Share & looks portables

**Objectif utilisateur :** envoyer un look / une scène **réutilisable** sans zipping manuel obscur.

### E.1 — Import look pack

|                |                                                                                         |
| -------------- | --------------------------------------------------------------------------------------- |
| **Effort**     | M                                                                                       |
| **Symétrie**   | `look-export.ts` create/download → `look-import.ts` parse/validate/apply.               |
| **Validation** | version, kind, patch shape ; ignore unknown fields ; refuse path traversal / huge JSON. |
| **UI**         | Create : “Import look…” file input ; toast succès/erreur.                               |
| **Fichiers**   | `look-export.ts`, nouveau `look-import.ts`, `QuickStart.tsx`, tests                     |
| **Done when**  | Export → re-import roundtrip = même `findMatchingUsagePresetId` ou patch égal           |

### E.2 — Share preview page (hash viewer)

|               |                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------- |
| **Effort**    | L                                                                                           |
| **Options**   |                                                                                             |
|               | **E2-a** Mode `?view=1` dans la même SPA : cache chrome, full canvas, CTA “Open in editor”. |
|               | **E2-b** Route `/p#...` dédiée.                                                             |
|               | **Recommandation :** E2-a minimal.                                                          |
| **OG image**  | Optionnel L+ : service externe hors scope ; local : documenter “pas d’OG sans host”.        |
| **Fichiers**  | `App.tsx`, `url-share.ts`, `WorkspaceCanvas.tsx`, e2e share view                            |
| **Done when** | Lien ouvre preview lisible mobile ; “Edit” restaure chrome                                  |

### E.3 — Gallery tags & search

|               |                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------- |
| **Effort**    | M                                                                                             |
| **But**       | Snapshots tagués (hero/tile/motion/custom) + filter ; starters visibles comme templates déjà. |
| **Fichiers**  | `gallery-manager.ts`, `Gallery.tsx`                                                           |
| **Done when** | Save propose tags ; filter UI ; migration soft snapshots sans tags                            |

### E.4 — Clipboard “Copy look JSON”

|               |                                                                |
| ------------- | -------------------------------------------------------------- |
| **Effort**    | XS–S                                                           |
| **But**       | Outre download, copy look pack to clipboard pour Slack/GitHub. |
| **Done when** | Toast “Look JSON copied” ; e2e clipboard si possible           |

**Gate Phase E :** roundtrip look pack tests ; e2e share view basique.

---

## 10. Phase F — Inspector craft (Advanced)

**Objectif utilisateur :** Advanced ne “casse” pas la sensation Create (shadcn-like).

### F.1 — Primitives unifiées

|               |                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------- |
| **Effort**    | M                                                                                                  |
| **But**       | Étendre `FormSelect` / `FormSlider` / Field ; ajouter `FormSwitch` (Base UI Switch) pour booleans. |
| **Remplacer** | `SelectInput` / `NumberInput` range dans panels Canvas, Motion, Depth, Text.                       |
| **Fichiers**  | `Inputs.tsx` (adapter ou déprécier), panels/*, `components.stylex.ts`                              |
| **Done when** | Grep Advanced : zéro `<select>` natif dans panels principaux                                       |

### F.2 — Motion panel IA informationnelle

|               |                                                                                  |
| ------------- | -------------------------------------------------------------------------------- |
| **Effort**    | S–M                                                                              |
| **But**       | Lier visuellement timeline cliquable ↔ recipes ; tooltips Base UI sur intensity. |
| **Done when** | Moins de confusion reveal vs loop (copy + layout)                                |

### F.3 — Gradient stop editor craft

|               |                                                                                         |
| ------------- | --------------------------------------------------------------------------------------- |
| **Effort**    | M                                                                                       |
| **But**       | Stops en swatches + angle knob simple (ou slider angle 0–360) ; roles palette en chips. |
| **Fichiers**  | `DepthLayersPanel.tsx`                                                                  |
| **Done when** | Édition stop sans type=color seul ; roles `accentA` sélectionnables                     |

### F.4 — Asset Generator / Catalog alignement

|               |                                                                                      |
| ------------- | ------------------------------------------------------------------------------------ |
| **Effort**    | M                                                                                    |
| **But**       | Mêmes primitives sur surfaces secondaires (catalog filters, asset generator ranges). |
| **Done when** | Inventaire Q0.1 réduit de ≥ 70 % des natifs “first class”                            |

**Gate Phase F :** lint/a11y subjectif + e2e Create non régressé ; screenshots Advanced light/dark.

---

## 11. Phase G — Motion Director v2 (optionnel / demande)

**Ne pas démarrer avant A+C stables.**

### G.1 — Scene-to-scene transition (2 seeds)

|               |                                                                         |
| ------------- | ----------------------------------------------------------------------- |
| **Effort**    | XL                                                                      |
| **Modèle**    | `transition: { mode, fromSeed, toSeed }` ou wizard “A → B”.             |
| **Rendu**     | Crossfade / grid-reseed déjà partiel ; étendre recipes morph occupancy. |
| **Export**    | Animated SVG / WebM multi-phase.                                        |
| **Risques**   | Complexité timeline × export × e2e flaky                                |
| **Done when** | 1 recipe A→B déterministe ; export WebM ; e2e non flaky                 |

### G.2 — GIF export (marché only)

|               |                                                       |
| ------------- | ----------------------------------------------------- |
| **Effort**    | L                                                     |
| **Condition** | Demande utilisateur réelle ou use case social strict. |
| **Tech**      | gifenc / gif.js ; palette limitée ; plafonner frames. |
| **Done when** | Export GIF option sous More formats ; doc taille max  |

### G.3 — Motion presets pack liés looks

|               |                                                                     |
| ------------- | ------------------------------------------------------------------- |
| **Effort**    | M                                                                   |
| **But**       | Bibliothèque “Motion only” (8 cards) indépendante des canvas sizes. |
| **Done when** | Apply motion pack sans toucher canvas/palette                       |

---

## 12. Phase H — Qualité, perf, release

### H.1 — Matrix visuelle e2e

|              |                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| **Effort**   | M                                                                                                                              |
| **Matrix**   | 1280 light, 1280 dark, 768 preview, 390 controls ; pages : Create default, Soft Dawn, Seamless wrap, Variation Lab, Brand Kit. |
| **Stockage** | `output/playwright/v1.2/` ; comparaison manuelle d’abord, pixel diff optionnel plus tard.                                      |

### H.2 — Smoke élargi

|                               |                                                              |
| ----------------------------- | ------------------------------------------------------------ |
| **Effort**                    | S                                                            |
| **Ajouter à `npm run smoke`** | materials, seamless wrap, look-import, remix (quand livrés). |

### H.3 — Perf & budgets

|                            |                                                            |
| -------------------------- | ---------------------------------------------------------- |
| **Effort**                 | S–M                                                        |
| **Mesures**                | generateScene, render SVG, Variation Lab ×4, batch PNG.    |
| **Actions si dépassement** | lazy materials, plafonds noise, virtualize history thumbs. |

### H.4 — Accessibilité pass

|            |                                                                               |
| ---------- | ----------------------------------------------------------------------------- |
| **Effort** | M                                                                             |
| **Focus**  | Base UI Select popup contrast dark ; timeline buttons ; toast ; gallery grid. |
| **Outils** | axe devtools manuel + keyboard tour scripted.                                 |

### H.5 — Docs release

|              |                                                                                |
| ------------ | ------------------------------------------------------------------------------ |
| **Effort**   | S                                                                              |
| **Fichiers** | `CHANGELOG.md`, `README.md`, `PRODUCT.md` known limits, `THIRD_PARTY` si deps. |
| **Version**  | `1.2.0` quand A+C (min) ou A+B shippés selon axe.                              |

### H.6 — Flaky e2e hygiene

|            |                                                                    |
| ---------- | ------------------------------------------------------------------ |
| **Effort** | S                                                                  |
| **But**    | Timeouts motion ; selectors role-based only ; pas de sleeps fixes. |

**Gate release 1.2.0 :**

```text
npm run check:release   # build + test + lint + format + smoke + smoke:e2e
```

- CHANGELOG 1.2.0 + known limits à jour + schema version documentée.

---

## 13. Contrats techniques transverses

### 13.1 Schema & migration

| Règle             | Détail                                                      |
| ----------------- | ----------------------------------------------------------- |
| Version           | Incrémenter `CONFIG_SCHEMA_VERSION` si shape change         |
| Normalize         | Champs manquants → defaults `DEFAULT_CONFIG`                |
| Reject            | Types absurdes clampés, pas throw UI                        |
| URL share         | `url-share.ts` : omettre equals-default ; tester roundtrip  |
| Gallery/templates | Re-normalize au load                                        |
| Look packs        | version propre (`LOOK_PACK_VERSION`) indépendante si besoin |

### 13.2 Identifiants SVG

Tout nouveau `mask` / `pattern` / `filter` **doit** respecter `idPrefix` (Variation Lab, gallery thumbs).\
Tests : `svg-id-isolation.test.ts` étendus.

### 13.3 Exports settled

Materials / masks / wrap **toujours** dans le settled export (`staticExportProgress` / `renderSettledExportSvg`).\
Jamais un état mid-reveal pour PNG/SVG/PDF.

### 13.4 Undo

| Action                       | Undo                              |
| ---------------------------- | --------------------------------- |
| Apply look / material / mask | 1 commit                          |
| Remix                        | 1 commit                          |
| Batch export                 | pas d’undo (side effect fichiers) |
| Import look                  | 1 commit                          |
| History seed click           | 1 commit                          |

### 13.5 Performance

| Surface               | Budget cible (indicatif) |
| --------------------- | ------------------------ |
| generateScene default | &lt; 30 ms               |
| render SVG still      | &lt; 80 ms               |
| Variation Lab 4×      | &lt; 250 ms total        |
| Noise material        | &lt; 400 nodes pattern   |

### 13.6 Sécurité locale

- Import JSON : taille max (ex. 1.5 MB), parse safe, pas d’`eval`.
- Logo SVG : garder sanitize existant.
- Pas d’exfil réseau.

---

## 14. Matrice de tests par phase

| Phase | Unit                     | Smoke include | E2E                       | Visuel       |
| ----- | ------------------------ | ------------- | ------------------------- | ------------ |
| Q0    | —                        | —             | baseline optionnelle      | 1280 L/D     |
| A     | materials, masks, layers | oui           | Soft Dawn + material look | Create looks |
| B     | wrap vs gutter golden    | oui           | Tile wrap + CSS           | 3×3 preview  |
| C     | remix pure functions     | oui           | history ou batch          | Lab          |
| D     | brand pack composition   | partiel       | optionnel                 | Brand        |
| E     | look import roundtrip    | oui           | share view                | —            |
| F     | —                        | —             | Create non-régression     | Advanced     |
| G     | transition determinism   | oui           | flaky-sensitive           | motion       |
| H     | —                        | full          | full matrix               | full         |

---

## 15. Découpage PR / agents (parallélisation)

### 15.1 Tracks parallèles possibles

| Track           | Agent focus                   | Phases      |
| --------------- | ----------------------------- | ----------- |
| **Canvas**      | renderer + generator + schema | A, B        |
| **Workflow**    | UI Create/Lab + export        | C, D        |
| **Portability** | look pack + share + gallery   | E           |
| **Craft**       | Base UI panels + StyleX       | F, Q0.4     |
| **QA**          | e2e + smoke + screenshots     | H (continu) |

### 15.2 Règles de merge

1. Schema changes : PR isolée ou en tête de stack.
2. Renderer changes : tests unit obligatoires avant UI polish.
3. E2E verts sur `PLAYWRIGHT_BASE_URL` Portly avant merge feature UI.
4. Une phase = un tag pre-release optionnel (`1.2.0-materials.0`).

### 15.3 Exemple stack Graphite / branches

```text
main
 └─ v12/q0-foundations
     └─ v12/a1-materials
         └─ v12/a2-masks
             └─ v12/c-remix-batch
                 └─ v12/b-seamless-wrap   (ou v12/e-look-import)
```

---

## 16. Séquençage temporel détaillé (estimation 25–40 j-agent)

> Ordres de grandeur agent autonome avec review humaine. Pas un engagement calendaire.

### Vague 1 — “Le still est plus beau” (~8–12 j)

| Jour  | Lots                                                  |
| ----- | ----------------------------------------------------- |
| 1     | Q0.1 inventaire + Q0.2 checklist + Q0.3 perf baseline |
| 2–4   | A.1 materials (schema + render + UI chips + 2 looks)  |
| 5–7   | A.2 soft masks                                        |
| 8–9   | A.3 layer blend UI                                    |
| 10–11 | A.4 looks v2 + tests + e2e                            |
| 12    | Gate A + CHANGELOG draft                              |

### Vague 2 — “Je livre 4 options” (~6–9 j)

| Jour | Lots                |
| ---- | ------------------- |
| 1–2  | C.1 seed history    |
| 3–4  | C.2 remix           |
| 5–7  | C.3 batch export    |
| 8    | C.4 polish + gate C |

### Vague 3 — Branche (choisir) (~7–12 j)

**Branche Texture :** B.1–B.3 wrap\
**Branche Portable :** E.1–E.2 import + share view\
**Branche Marque :** D.1–D.3 brand pack

### Vague 4 — Craft + release (~5–8 j)

| Jour | Lots                          |
| ---- | ----------------------------- |
| 1–4  | F.1–F.3 Advanced primitives   |
| 5–6  | H.1 matrix + H.2 smoke        |
| 7–8  | H.4 a11y + H.5 docs + `1.2.0` |

### Vague 5 — Optionnelle

G.1 scene-to-scene ou G.2 GIF selon signal marché.

---

## 17. Critères de succès V1.2

### 17.1 Métriques produit

| Métrique          | Cible V1.2                                                             |
| ----------------- | ---------------------------------------------------------------------- |
| Time-to-pretty    | Look + material + Generate + Export PNG &lt; 25 s                      |
| Still “flat free” | ≥ 70 % des looks ont material **ou** mask **ou** gradient &gt; 0       |
| Seamless pro      | Mode wrap disponible + e2e ; doc à jour                                |
| Options livrables | Batch ≥ 4 variants PNG en 1 action                                     |
| Portabilité       | Look pack export **et** import roundtrip                               |
| Brand             | Pack multi-PNG **ou** décision explicite “plus tard” dans known limits |
| Qualité           | `check:release` vert ; 0 flaky connus sur smoke:e2e                    |
| Régression        | URL share + undo préservent materials/masks/wrap                       |

### 17.2 Métriques qualité code

| Métrique    | Cible                                                            |
| ----------- | ---------------------------------------------------------------- |
| Unit tests  | ≥ 200 (aujourd’hui ~170)                                         |
| Smoke files | + materials, wrap, import, remix                                 |
| E2E         | ≥ 32 scenarios ( + soft dawn déjà, + material, + wrap ou import) |
| Schema      | v6+ documentée si fields A/B                                     |

### 17.3 Definition of Done globale 1.2.0

- [x] Au moins **Phase A** complète (A.1–A.4)
- [x] Au moins **une** de { B complète, C complète } (B wrap + C remix/batch)
- [x] H.5 docs + CHANGELOG 1.2.0
- [x] Known limitations honnêtes (WebM, OG, GIF…)
- [x] `npm run check:release` vert sur machine de release

---

## 18. Hors scope V1.2 (explicite)

| Item                                      | Raison                                 |
| ----------------------------------------- | -------------------------------------- |
| Backend / comptes / cloud sync            | Positionnement local MIT               |
| Éditeur de points vectoriels libre        | Pas un Figma                           |
| Refonte thème néon / glassmorphism chrome | Anti-pattern produit                   |
| Marketplace looks online                  | Nécessite host ; E suffit en fichiers  |
| Collaboration multi-joueur                | —                                      |
| WebGPU renderer                           | Overkill ; SVG d’abord                 |
| Auto-layout IA / LLM generation           | Hors scope “déterministe paramétrique” |
| GIF                                       | Seulement G.2 si demande               |
| App store / native shell                  | Web first                              |
| i18n complète                             | Copy EN produit actuel ; FR docs OK    |

---

## 19. Risques & mitigations

| Risque                         | Probabilité | Impact                     | Mitigation                                    |
| ------------------------------ | ----------- | -------------------------- | --------------------------------------------- |
| SVG trop lourd (noise)         | H           | Export lent / crash mobile | Plafonds nodes ; materials “fine” default     |
| Wrap seamless moche            | M           | Régression confiance       | Flag experimental ; garder gutter default     |
| Schema migration casse gallery | M           | Data loss perçu            | Tests load snapshots legacy ; normalize       |
| E2E flaky motion               | H           | CI rouge                   | Selectors stables ; moins de waits temps réel |
| Scope XL (A+B+C+D+E)           | H           | Rien ne ship               | DoD 1.2.0 = A + (B **ou** C) min              |
| Base UI Select styling dark    | M           | UX cassée                  | Tokens formControl ; tests manuels dark       |
| Batch PNG OOM                  | M           | Export fail                | Séquentiel + toast progress                   |
| Feature creep Motion G         | M           | Retard A/B                 | G derrière feature flag / roadmap ultérieure  |

---

## 20. Open questions (à trancher avant impl)

1. **Schema :** étendre `visualDepth` vs nouveaux top-level `backgroundMaterial` / `maskOverlay` ?
   - _Recommandation :_ top-level pour clarté + looks patchs.
2. **Noise :** pure SVG circles vs `feTurbulence` ?
   - _Recommandation :_ SVG discret d’abord (PDF/SVG export safe).
3. **Seamless default pour looks tile :** wrap ou gutter ?
   - _Recommandation :_ wrap sur new looks ; gutter pour rétrocompat exacte des configs sauvées.
4. **Batch export :** ZIP dep vs multi-download ?
   - _Recommandation :_ multi-download d’abord (0 dep).
5. **Share view :** même origine SPA vs pages statiques GitHub Pages ?
   - _Recommandation :_ SPA `?view=1` ; Pages plus tard.
6. **Version numéro :** 1.2.0 à A+C ou attendre B ?
   - _Recommandation :_ 1.2.0 = A+C ; 1.2.1 ou 1.3 = B wrap si plus long.

---

## 21. Annexes

### 21.1 Carte des fichiers chauds

| Domaine         | Fichiers                                                                            |
| --------------- | ----------------------------------------------------------------------------------- |
| Config / schema | `src/generator/types.ts`, `src/templates/config-schema.ts`, `src/app/app-config.ts` |
| Looks           | `src/app/usage-presets.ts`, `src/app/atmosphere.ts`, `src/app/look-export.ts`       |
| Create UI       | `src/app/workspace-sidebar/QuickStart.tsx`, `FormSelect.tsx`, `FormSlider.tsx`      |
| Render          | `src/renderers/svg/SvgRenderer.ts`, `seamless.ts`                                   |
| Generate        | `src/generator/generateScene.ts`, `occupancy.ts`                                    |
| Export          | `src/app/hooks/useExportActions.ts`, `src/export/raster.ts`                         |
| Compare         | `src/app/VariantComparator.tsx`, `comparison-variants.ts`                           |
| Brand           | `src/app/BrandKit.tsx`, `src/brand-kit/*`                                           |
| Share           | `src/templates/url-share.ts`                                                        |
| QA              | `src/__tests__/*`, `e2e/*`, `package.json` scripts                                  |

### 21.2 Glossaire

| Terme          | Sens                                                                     |
| -------------- | ------------------------------------------------------------------------ |
| Look           | Usage preset (format + density + motion + visualDepth [+ material/mask]) |
| Atmosphere     | Recipes gradient rapides (Create chips)                                  |
| Material       | Texture de fond déterministe sous les patterns                           |
| Mask overlay   | Vignette / soft frame d’attention                                        |
| Wrap           | Seamless qui double-stamp les bords                                      |
| Gutter         | Seamless 1.0 (bords calmes)                                              |
| Settled export | Export à progress=1, hors mid-reveal                                     |
| Look pack      | JSON portable d’un look (pas une scène seedée)                           |

### 21.3 Checklist d’un lot (template PR)

```markdown
## Lot ID (ex. A.1)

- [ ] Types + defaults + schema normalize
- [ ] Render déterministe + idPrefix
- [ ] UI Create et/ou Advanced
- [ ] Looks branchés si pertinent
- [ ] Unit tests
- [ ] Smoke path updated
- [ ] E2E si parcours user
- [ ] CHANGELOG entry draft
- [ ] Known limits updated
- [ ] Undo / share / gallery OK
```

### 21.4 Liens avec V1.1

| V1.1                    | Devenir V1.2                        |
| ----------------------- | ----------------------------------- |
| P1 looks/gradients      | Base ; enrichir via A.4             |
| P3 Appearance (partiel) | **Phase A** complète le vrai studio |
| P3.3 masks XL           | **A.2**                             |
| P3.4 materials          | **A.1**                             |
| P4.2 scene-to-scene     | **G.1** optionnel                   |
| P5.4 share OG           | **E.2** (sans OG host)              |
| Seamless limitation     | **Phase B**                         |

---

## 22. Prochaine action concrète recommandée

**Démarrer Q0.2 + A.1** en une PR fondation :

1. Ajouter `backgroundMaterial` au schema avec default `none`.
2. Implémenter `paper` + `fine-noise` dans `SvgRenderer`.
3. Chips Create + brancher `paper-grid` / `soft-dawn`.
4. Tests unit déterminisme + e2e “Paper look has material pattern”.
5. Mettre à jour CHANGELOG en unreleased 1.2.0.

Si validation humaine sur l’axe :

- **Creative quality** → enchaîner A.2 puis B
- **Pro workflow** → après A.1 minimal, basculer C

---

## 23. Suivi d’avancement (à cocher en cours de route)

| Phase                | Statut      | Notes                                                                               |
| -------------------- | ----------- | ----------------------------------------------------------------------------------- |
| Q0                   | **partiel** | Q0.2 schema convention applied (v7 normalize materials/masks/layers)                |
| A Materials & depth  | **livré***  | A.1–A.5 (materials, masks, layers, looks v2, flat preview)                          |
| B Seamless wrap      | **partiel** | B.2–B.3 wrap dual-stamp + UI ; B.4 diagnostics later                                |
| C Variation workflow | **livré***  | C.1–C.4 seed history, remix, batch PNG, compare copy                                |
| D Brand pack         | **livré***  | D.1 multi-PNG + D.2 logo mark + D.3 pack sidecar manifest                           |
| E Share & looks      | **livré***  | E.1–E.4 import/export look, share view, gallery tags, copy JSON                     |
| F Advanced craft     | **livré***  | F.1–F.4 Base UI adapters + Motion IA + gradient craft + Catalog/Asset/Brand selects |
| G Motion v2          | deferred    |                                                                                     |
| H Release hardening  | **livré***  | smoke + inventory + H.1.1 matrix (`index.html` + crops) ; docs `1.2.0`              |

---

## 24. Index des lots (référence rapide)

| ID   | Titre                                    | Effort | Phase |
| ---- | ---------------------------------------- | -----: | ----- |
| Q0.1 | Inventaire natifs + baseline screenshots |      S | Q0    |
| Q0.2 | Schema readiness checklist               |   XS–S | Q0    |
| Q0.3 | Perf budget canvas                       |      S | Q0    |
| Q0.4 | Dettes Create (scrubber / more formats)  |   XS–S | Q0    |
| A.1  | Background materials                     |    M–L | A     |
| A.2  | Soft mask overlay                        |      L | A     |
| A.3  | Layer blend & opacity UI                 |    M–L | A     |
| A.4  | Looks v2 branchés materials/masks        |      M | A     |
| A.5  | Toggle flat / full look                  |    S–M | A     |
| B.1  | Spec algorithmique wrap                  |    M+L | B     |
| B.2  | Implémentation moteur wrap               |   L–XL | B     |
| B.3  | UI & looks seamless wrap                 |    S–M | B     |
| B.4  | Diagnostics couture                      |      S | B     |
| C.1  | Seed history session                     |      M | C     |
| C.2  | Remix actions                            |      M | C     |
| C.3  | Batch export variants                    |      L | C     |
| C.4  | Compare modes polish                     |    S–M | C     |
| D.1  | Pipeline format → raster                 |      L | D     |
| D.2  | Logo placement export                    |      M | D     |
| D.3  | Manifest enrichi brand pack              |      S | D     |
| E.1  | Import look pack                         |      M | E     |
| E.2  | Share preview page `?view=1`             |      L | E     |
| E.3  | Gallery tags & search                    |      M | E     |
| E.4  | Copy look JSON clipboard                 |   XS–S | E     |
| F.1  | Primitives unifiées Advanced             |      M | F     |
| F.2  | Motion panel information architecture    |    S–M | F     |
| F.3  | Gradient stop editor craft               |      M | F     |
| F.4  | Asset Generator / Catalog alignement     |      M | F     |
| G.1  | Scene-to-scene transition                |     XL | G     |
| G.2  | GIF export (si marché)                   |      L | G     |
| G.3  | Motion presets pack                      |      M | G     |
| H.1  | Matrix visuelle e2e                      |      M | H     |
| H.2  | Smoke élargi                             |      S | H     |
| H.3  | Perf & budgets                           |    S–M | H     |
| H.4  | Accessibilité pass                       |      M | H     |
| H.5  | Docs release 1.2.0                       |      S | H     |
| H.6  | Flaky e2e hygiene                        |      S | H     |

---

_Fin du document. Toute implémentation V1.2 devrait référencer un ID de lot (ex. `A.1`, `C.3`) dans le message de commit / PR pour tracer la roadmap._
