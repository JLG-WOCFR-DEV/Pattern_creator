# Roadmap V1.1+ — Pattern Creator

> **Suite :** la roadmap ultra-détaillée **V1.2+** est dans [`ROADMAP_V1.2.md`](./ROADMAP_V1.2.md) (materials, seamless wrap, remix/batch, brand pack, share, craft Advanced).

**État de départ :** `1.0.0` livré — génération déterministe, motion, seamless, Brand Kit, exports, smoke unit + e2e (desktop / tablet / mobile).\
**Objectif de cette roadmap :** faire passer le produit de « studio technique fiable » à « outil créatif désirable », sans casser le socle 1.0.

### Avancement (slices V1.1 livrés)

| Phase | Statut     | Livré dans le code                                                             |
| ----- | ---------- | ------------------------------------------------------------------------------ |
| P0    | **livré**  | empty gallery/templates CTA ; toast succès/erreur ; press scale ; Depth StyleX |
| P1    | **livré**  | 12 looks + visualDepth, cards, atmosphere chips, e2e Soft Dawn                 |
| P2    | **livré*** | Base UI Select/Slider Create path ; look cards ; timeline ; focus/press micro  |
| P3    | **livré*** | gradient role mapping partagé ; look export pack JSON ; atmosphere recipes     |
| P4    | **livré*** | timeline Reveal/Hold/Loop cliquable ; motion lié aux looks                     |
| P5    | **livré*** | onboarding 3 steps ; 6 starter templates ; Brand Kit « Apply to scene »        |

\* Sans les lots XL hors scope court (masks SVG, scene-to-scene, full Advanced Base UI rewrite, share OG image).

Les axes demandés (presets avec dégradés, composants plus beaux) sont le cœur de **P1–P2**.

---

## Principes de priorité

1. **Le canvas d’abord** — chaque lot doit améliorer le résultat généré ou le parcours Generate → Export, pas seulement le chrome.
2. **Presets = intention visuelle**, pas un dump de sliders.
3. **Composants familiers** (Base UI / shadcn) avant custom decoration.
4. **Chaque vague a un gate** : `npm run check` + `npm run smoke` ; e2e sur les lots UI/parcours.
5. **Pas de promesse Appearance Studio complète avant des presets qui prouvent l’intérêt.**

### Échelle d’effort

| Taille | Effort indicatif |
| ------ | ---------------- |
| XS     | 0,25 j-agent     |
| S      | 0,5–1 j-agent    |
| M      | 1,5–3 j-agent    |
| L      | 4–6 j-agent      |
| XL     | 7+ j-agent       |

---

## Vue d’ensemble

| Phase  | Nom                          | Effort | Objectif utilisateur                                          |
| ------ | ---------------------------- | -----: | ------------------------------------------------------------- |
| **P0** | Polish 1.0 residual          |    S–M | Zéro friction restante, dette visuelle de confiance           |
| **P1** | **Look presets & gradients** |      L | Presets « beaux » avec atmosphère (dégradés, depth) en 1 clic |
| **P2** | **Component craft**          |      L | Inspector digne de shadcn : Select, Slider, Field, Switch     |
| **P3** | Appearance Studio            |     XL | Multi-couche, blend, masks, gradient mapping éditable         |
| **P4** | Motion Director              |   L–XL | Transitions scène-à-scène, keyframes légères                  |
| **P5** | Product packaging            |      M | Onboarding, empty states, templates gallery, partage pro      |

---

## P0 — Polish résiduel (court)

À faire **avant** d’élargir le moteur d’apparence, pour ne pas peaufiner sur du sable.

| #    | Lot                                                                     | Effort | Notes                                                  |
| ---- | ----------------------------------------------------------------------- | -----: | ------------------------------------------------------ |
| P0.1 | Empty / loading states catalogue, gallery, assets                       |      S | Remplacer les états plats par un message + CTA         |
| P0.2 | Export feedback unifié (toast + erreur actionnable)                     |      S | Déjà partiel ; harmoniser PNG/WebM/PDF                 |
| P0.3 | Advanced controls : enlever styles inline restants (`DepthLayersPanel`) |      S | Passer à StyleX, aligner sur le design system          |
| P0.4 | Matrix visuelle e2e 1280 light/dark (screenshots baseline)              |      M | Étendre le harness Playwright existant                 |
| P0.5 | Licence + notices déjà OK — documenter `check:release` dans CI locale   |     XS | Script unique documenté (déjà `npm run check:release`) |

**Done when :** aucune dette UI flagrante dans Advanced ; empty states utilisables ; e2e light/dark desktop.

---

## P1 — Look presets & gradients ⭐ priorité créative

### Constat actuel

- 5 usage presets (`Web Hero`, `Social`, `Story`, `Seamless`, `Motion Poster`) : format + density + motion, **sans** `visualDepth` / gradient.
- Le moteur a déjà `visualDepth.gradientOverlay` (linear/radial, stops, opacity) + blend + shadows — **sous-exploité** dans le parcours Create.
- Les presets préservent palette / patterns / seed : bon contrat à garder.

### P1.1 — Étendre le patch de preset à l’apparence

**Effort :** M\
**Fichiers :** `usage-presets.ts`, `config-schema` si besoin, tests `usage-presets.test.ts`

- Ajouter au patch : `visualDepth` (gradient overlay, opacity, blend optionnel, block shadow soft).
- Locks optionnels `visualDepth.*`.
- Migration soft : presets existants restent valides (gradient off = comportement actuel).

### P1.2 — Bibliothèque de looks (6–8 presets)

**Effort :** L\
**Exemples de direction** (noms de travail) :

| Preset            | Intention              | Gradient / depth                              |
| ----------------- | ---------------------- | --------------------------------------------- |
| **Soft Dawn**     | Hero pastel, calme     | Linear 180°, canvas → accentA 12–20 % opacity |
| **Neon Night**    | Social dark, contraste | Radial centre accent, soft glow shadow        |
| **Paper Grid**    | Editorial print        | Gradient très faible, shadow paper-like       |
| **Glass HUD**     | UI product mock        | Cool gradient + muted panel                   |
| **Sunset Story**  | 9:16 warm              | Diagonal warm stops accentB/C                 |
| **Mint Seamless** | Texture tile           | Gradient subtil compatible seamless gutter    |
| **Mono Studio**   | Portfolio B&W          | Gradient zinc, intensity basse                |
| **Signal Burst**  | Motion poster          | Radial + reveal radial-burst déjà existant    |

Chaque preset :

- thumbnail dans le sélecteur (preview SVG 64–96 px),
- description 1 ligne,
- export recommandé déjà présent.

### P1.3 — UI Create : preset picker « cards » au lieu du seul `<select>`

**Effort :** M

- Remplacer (ou compléter) le select Starting point par une rangée de **look cards** scrollable.
- Hover : mini-preview ; click : apply + undo entry unique.
- Conserver le select pour accessibilité / clavier ou l’implémenter en radiogroup Base UI.

### P1.4 — Gradient quick control (sans ouvrir Advanced)

**Effort :** M

Dans Create ou Motion essentials :

- Toggle **Atmosphere** on/off (mappe `gradientOverlay.enabled`).
- 3–4 recipes : _None / Soft wash / Vignette / Glow_.
- Advanced garde l’éditeur de stops complet existant.

### P1.5 — Tests & smoke

**Effort :** S

- Unit : chaque look preset applique `visualDepth` déterministe.
- E2E : appliquer Soft Dawn → canvas contient `linearGradient` / `radialGradient` ; undo restaure.

**Done when :** un nouvel utilisateur choisit un look avec dégradé en &lt; 10 s et exporte un résultat « portfolio-ready ».

---

## P2 — Component craft (inspector plus beau)

### Constat actuel

- Base UI Button / Dialog / Collapsible déjà en place.
- Beaucoup de **`<select>` / `<input type="range">` natifs** (`QuickStart`, panels).
- `DepthLayersPanel` encore des **styles inline** et checkboxes natives.
- Direction produit : _shadcn/ui + Base UI_, neutre zinc.

### P2.1 — Design tokens & composants primitifs

**Effort :** M

| Primitive     | Remplace                | Base UI                      |
| ------------- | ----------------------- | ---------------------------- |
| `Field`       | label + control ad hoc  | Field.Root / Label / Control |
| `Select`      | `<select>`              | Select.Root…                 |
| `Slider`      | range input             | Slider                       |
| `Switch`      | checkbox on/off         | Switch ou Checkbox stylé     |
| `ToggleGroup` | mode tabs Create/Assets | ToggleGroup                  |
| `Tooltip`     | title=                  | Tooltip                      |

StyleX : un fichier `primitives.stylex.ts` (hauteur 36/44, radius, focus ring 3:1).

### P2.2 — QuickStart & Export redesign léger

**Effort :** M

- Look cards (P1.3) + density slider Base UI.
- Export : primary actions déjà visibles ; More formats en menu Base UI plutôt que `<details>` nu.
- Section headers avec typography plus calme (12/13 px, tracking).

### P2.3 — Advanced panels pass

**Effort :** M–L

- Canvas / Motion / Depth : mêmes primitives.
- Depth layers list en cartes compactes (pas de bordures `var(--border)` inline).
- Gradient stop editor : swatches + angle knob simple.

### P2.4 — Micro-interactions

**Effort :** S

- Focus rings cohérents light/dark.
- Press scale 0.98 sur primary (respect reduced-motion).
- Toast un peu plus soigné (icône succès/erreur).

**Done when :** React Doctor / audit « native control leftover » proche de zéro sur le parcours Create ; capture 1280 light/dark comparable à un outil shadcn soigné.

---

## P3 — Appearance Studio (profondeur)

Après que P1 prouve la demande.

| #    | Lot                                  | Effort | Contenu                                 |
| ---- | ------------------------------------ | -----: | --------------------------------------- |
| P3.1 | Gradient mapping par rôle de couleur |      L | Mapper accentA/B sur stops dynamiques   |
| P3.2 | Per-layer blend modes                |      L | UI + renderer déjà partiellement ready  |
| P3.3 | Masks / soft clips                   |     XL | Masques SVG paramétriques               |
| P3.4 | Background materials                 |      M | Noise, paper, grid underlay en patterns |
| P3.5 | Look export pack                     |      M | Bundle preset JSON + preview PNG        |

**Done when :** un power user construit un look custom sauvegardable, pas seulement un overlay global.

---

## P4 — Motion Director

| #    | Lot                                          | Effort |
| ---- | -------------------------------------------- | -----: |
| P4.1 | Timeline simplifiée (reveal \| hold \| loop) |      L |
| P4.2 | Scene-to-scene transition (2 seeds)          |     XL |
| P4.3 | Export GIF optionnel (si demandé marché)     |      L |
| P4.4 | Presets motion liés aux looks P1             |      M |

---

## P5 — Packaging produit

| #    | Lot                                              | Effort |
| ---- | ------------------------------------------------ | -----: |
| P5.1 | Onboarding 3 steps (Look → Generate → Export)    |      M |
| P5.2 | Template gallery seedée (6 looks livrés)         |      M |
| P5.3 | Brand Kit → apply to current scene en 1 clic     |    S–M |
| P5.4 | Share preview page (hash + og image optionnelle) |      L |

---

## Séquence recommandée (12–20 j-agent)

```text
Semaine 1     P0 polish + P1.1 schema presets appearance
Semaine 2     P1.2–P1.4 looks + cards + atmosphere toggle
Semaine 3     P2.1–P2.2 primitives + QuickStart/Export
Semaine 4     P2.3–P2.4 Advanced + micro-interactions
Ensuite       P3 ou P5 selon feedback (beauté générée vs go-to-market)
```

**Parallélisation :**

- Terra : presets + gradient data
- Sol : component system Base UI
- Luna : tokens StyleX, empty states, tests
- Root : e2e + schema version bump si `visualDepth` dans presets

---

## Critères de succès V1.1

| Métrique                         | Cible                                            |
| -------------------------------- | ------------------------------------------------ |
| Time-to-pretty                   | Look + Generate + Export &lt; 20 s               |
| Presets avec atmosphère          | ≥ 6 looks, dont ≥ 4 avec gradient on             |
| Contrôles Create natifs restants | 0 select/range non Base UI sur le first viewport |
| Qualité                          | `check:release` vert ; e2e desktop+tablet+mobile |
| Régression                       | URL share + undo préservent les nouveaux champs  |

---

## Hors scope (volontairement)

- Éditeur vectoriel libre (pas un Figma).
- Backend / comptes.
- GIF tant que Animated SVG + WebM suffisent.
- Refonte néon / « AI slop glassmorphism » — rester zinc neutre, la beauté vient du **contenu généré**.

---

## Prochaine action concrète

**Démarrer P1.1 + P1.2** : étendre `UsagePresetPatch` avec `visualDepth`, écrire 6 looks, un test unitaire, un e2e « Soft Dawn shows gradient ».\
P2 peut démarrer en parallèle dès que les tokens Field/Select/Slider sont stabilisés.

Si tu valides, le premier PR de la roadmap est : **« Look presets with gradient atmosphere »**.
