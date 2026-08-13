# Roadmap d'améliorations — Pattern Creator

## État actuel

| Métrique           | Valeur                                          |
| ------------------ | ----------------------------------------------- |
| React Doctor score | **55/100** (Critical)                           |
| Issues totales     | **60** (0 erreurs, 60 warnings)                 |
| Stack UI           | Base UI + StyleX (converti)                     |
| `index.css`        | 90 lignes (resets + pseudo-éléments uniquement) |
| Tests              | 71/71 passent                                   |
| `tsc --noEmit`     | passe                                           |
| `vite build`       | passe                                           |

---

## Phase 1 — Composants Base UI restants (impact : +10-15 score)

### 1.1 Remplacer les inputs natifs par Base UI

| Input natif               | Composant Base UI                              | Quantité | Fichiers                                            |
| ------------------------- | ---------------------------------------------- | -------- | --------------------------------------------------- |
| `<input type="range">`    | `Slider.Root` + `Slider.Thumb`                 | 2        | App.tsx (scrubber + NumberInput)                    |
| `<input type="number">`   | `NumberField.Root`                             | 1        | App.tsx (NumberInput)                               |
| `<input type="checkbox">` | `Checkbox.Root`                                | 5        | App.tsx, PatternCatalog, ImportIcons                |
| `<select>`                | `Select.Root` + `Select.Value` + `Select.Item` | 5        | App.tsx, PatternCatalog, AssetGenerator             |
| `<input type="color">`    | Garder natif (pas d'équivalent Base UI)        | 7        | App.tsx, PaletteEditor                              |
| `<input type="text">`     | `Input` (Base UI) ou garder natif              | ~10      | App.tsx, PaletteEditor, PatternCatalog, ImportIcons |

**Bénéfices :**

- Accessibilité automatique (aria, focus management)
- Keyboard navigation (Select avec recherche, Slider avec flèches)
- Consistance visuelle via StyleX
- Corrige ~9 warnings "Control missing accessible label"

### 1.2 Remplacer les groupes par Base UI

| Pattern actuel                  | Composant Base UI                                    | Fichier                |
| ------------------------------- | ---------------------------------------------------- | ---------------------- |
| mode-toggle (3 boutons + theme) | `ToggleGroup.Root` + `ToggleGroup.Item`              | App.tsx                |
| toolbar (groupes de boutons)    | `Toolbar.Root` + `Toolbar.Button`                    | App.tsx                |
| Section hints (title attribute) | `Tooltip.Root` + `Tooltip.Trigger` + `Tooltip.Popup` | App.tsx                |
| Form field wrapping             | `Field.Root` + `Field.Label` + `Field.Control`       | App.tsx, PaletteEditor |

---

## Phase 2 — Bugs React Doctor (impact : +10 score)

### 2.1 Effets chainés et state updates (4 warnings)

**App.tsx:197** — `saveConfig(config)` dans un useEffect réagit à `config` qui est déjà mis à jour par `commitConfig`. Fusionner :

```tsx
// Avant : commitConfig setConfig → effect saveConfig
// Après : commitConfig setConfig + saveConfig dans le même handler
const commitConfig = useCallback((next) => {
  setHistory(h => [...h.slice(-49), configRef.current]);
  setFuture([]);
  setConfig(next);
  saveConfig(next);  // ← direct, pas d'effect
  ...
}, []);
```

**PatternCatalog.tsx:54-57** — `setSelectedPackId('')` + `setPackCategory('')` dans un effect qui réagit à `activeSource`. Déplacer dans le handler `setActiveSource` :

```tsx
const handleSourceChange = (src: PatternSource) => {
  setActiveSource(src);
  if (src !== 'packs') {
    setSelectedPackId('');
    setPackCategory('');
  }
  if (src !== 'animated') setAnimatedCategory('');
};
```

### 2.2 Effect re-subscribes on changing callback (3 warnings)

**App.tsx:531** — Le keyboard handler effect re-subscribe quand `handlePlay` etc changent. Utiliser `useEffectEvent` (React 19+) :

```tsx
const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
  // tous les handlers ici — pas de deps
});
useEffect(() => {
  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}, []); // ← stable
```

### 2.3 Array index as key (2 warnings)

**App.tsx:990, 1013** — `key={`col-${i}`}` et `key={`row-${i}`}` pour les column/row width inputs. Utiliser une key basée sur la valeur :

```tsx
key={`col-${i}-${config.grid.columnWidths?.[i] ?? config.grid.cellSize}`}
```

### 2.4 Unversioned localStorage (10 warnings)

Ajouter `:v1` à toutes les clés localStorage :

| Fichier                 | Clé actuelle                      | Clé versionnée                       |
| ----------------------- | --------------------------------- | ------------------------------------ |
| `config-persistence.ts` | `pattern-creator-config`          | `pattern-creator-config:v1`          |
| `template-manager.ts`   | `pattern-creator-templates`       | `pattern-creator-templates:v1`       |
| `gallery-manager.ts`    | `pattern-creator-gallery`         | `pattern-creator-gallery:v1`         |
| `palette-manager.ts`    | `pattern-creator-custom-palettes` | `pattern-creator-custom-palettes:v1` |
| `svg-parser.ts`         | `pattern-creator-imported-icons`  | `pattern-creator-imported-icons:v1`  |

---

## Phase 3 — Accessibilité (impact : +8 score)

### 3.1 Labels associés aux contrôles (9 warnings)

Wraper chaque `<label>` + `<input>` dans un `<Field.Root>` Base UI, ou ajouter `htmlFor`/`id` :

```tsx
// Avant
<label style={...}>Background</label>
<input type="color" ... />

// Après (option A — Base UI Field)
<Field.Root>
  <Field.Label>Background</Field.Label>
  <Field.Control render={<input type="color" ... />} />
</Field.Root>

// Après (option B — htmlFor/id)
<label htmlFor="canvas-bg">Background</label>
<input id="canvas-bg" type="color" ... />
```

Lieux concernés : App.tsx lignes ~921, 985, 1008, 1048, 1495, 1530, 1752, 1803.

### 3.2 Contrôles sans label accessible (9 warnings)

Ajouter `aria-label` sur les inputs `type="color"` et `type="range"` :

```tsx
<input type="color" aria-label="Canvas background color" ... />
<input type="range" aria-label="Animation progress" ... />
```

### 3.3 Interaction on static element (1 warning)

**ImportIcons.tsx:168** — `<div onClick={...}>` sans role. Ajouter `role="button"` ou convertir en `<button>`.

### 3.4 Text trop petit (2 warnings)

Augmenter de 11px → 12px minimum pour les labels de sections concernées (App.tsx:921, 1838).

---

## Phase 4 — Performance (impact : +3 score)

### 4.1 Array lookup inside loop → Set (5 warnings)

**PatternCatalog.tsx:112, 240-243, 247, 285** — `enabledPatterns.includes(p.id)` dans des `.map()`/`.every()`. Convertir en Set :

```tsx
const enabledSet = useMemo(() => new Set(enabledPatterns), [enabledPatterns]);
// puis : enabledSet.has(p.id) au lieu de enabledPatterns.includes(p.id)
```

### 4.2 Spread copy before sort (1 warning)

**SvgRenderer.ts:196** — `[...textBlocks].sort(...)` → `textBlocks.toSorted(...)`.

---

## Phase 5 — Maintainability (impact : +5 score)

### 5.1 Supprimer les fichiers morts (2 warnings)

- `_debug.mjs` — script de debug non reachable
- `src/generator/microcopy.ts` — non importé

### 5.2 Supprimer les exports inutilisés (14 warnings)

| Fichier                 | Exports inutilisés           |
| ----------------------- | ---------------------------- |
| `icon-packs.ts`         | `getIconPack`, `getAllPacks` |
| `icons.ts`              | 1 export                     |
| `index.ts` (assets)     | 4 exports                    |
| `phosphor-icons.ts`     | 1 export                     |
| `prng.ts`               | 3 exports                    |
| `config-persistence.ts` | `clearConfig`                |
| `gallery-manager.ts`    | `renameSnapshot`             |
| `template-manager.ts`   | `renameTemplate`             |

### 5.3 Supprimer la dépendance inutilisée

`lucide-static` — vérifier si le script `copy-lucide-icons.mjs` l'utilise à build time. Si oui, déplacer vers `devDependencies`. Si non, supprimer.

### 5.4 Découper App.tsx (1 warning)

App.tsx fait **~2100 lignes**. Extraire dans des fichiers séparés :

| Nouveau fichier                           | Contenu                                               | Lignes estimées |
| ----------------------------------------- | ----------------------------------------------------- | --------------- |
| `src/app/components/Section.tsx`          | Section + Collapsible wrapper                         | ~30             |
| `src/app/components/NumberInput.tsx`      | NumberInput + TextInput + SelectInput + CheckboxInput | ~80             |
| `src/app/components/ColorSetSelector.tsx` | ColorSetSelector                                      | ~40             |
| `src/app/panels/CanvasPanel.tsx`          | Section Canvas + Size + Grid                          | ~150            |
| `src/app/panels/ColorPanel.tsx`           | Section Color Set + palette                           | ~80             |
| `src/app/panels/AnimationPanel.tsx`       | Section Cell Animation                                | ~120            |
| `src/app/panels/TextPanel.tsx`            | Section Text + shadows                                | ~150            |
| `src/app/panels/DepthPanel.tsx`           | Section Visual Depth + gradient                       | ~200            |
| `src/app/panels/PatternPanel.tsx`         | Section Patterns + layers                             | ~200            |
| `src/app/hooks/useKeyboardShortcuts.ts`   | Keyboard handler effect                               | ~60             |
| `src/app/hooks/useUndoRedo.ts`            | History/future + commitConfig                         | ~50             |
| `src/app/hooks/useAnimation.ts`           | rAF loop + play/repeat/slideshow                      | ~80             |

Résultat : App.tsx passe de ~2100 → ~300 lignes (orchestration uniquement).

---

## Phase 6 — Améliorations StyleX (impact : maintien)

### 6.1 Supprimer les `style` props inline

Remplacer tous les `style={{ ... }}` restants par des styles StyleX :

```tsx
// Avant
<div style={{ display: 'flex', gap: 8, marginTop: 12 }}>

// Après
<div {...stylex.props(layoutStyles.flexRowGap)}>
```

### 6.2 Variantes StyleX pour les états

Utiliser le pattern `variants` de StyleX pour les boutons au lieu de conditionnelles :

```tsx
const buttonStyles = stylex.create({
  base: { ... },
  variants: {
    state: {
      default: { ... },
      active: { ... },
      disabled: { ... },
    },
  },
});
// usage : stylex.props(buttonStyles.base, buttonStyles.variants.state(active ? 'active' : 'default'))
```

---

## Priorisation

| Phase                          | Effort      | Impact score | Impact code         |
| ------------------------------ | ----------- | ------------ | ------------------- |
| **Phase 2** — Bugs React       | Faible      | +10          | Corrige 17 warnings |
| **Phase 3** — A11y             | Faible      | +8           | Corrige 19 warnings |
| **Phase 4** — Perf             | Très faible | +3           | Corrige 6 warnings  |
| **Phase 5** — Maintainability  | Moyen       | +5           | Corrige 18 warnings |
| **Phase 1** — Base UI restants | Moyen       | +10-15       | Refactor composants |
| **Phase 6** — StyleX polish    | Faible      | 0            | Cohérence           |

**Score cible atteignable : 75-80/100** après Phases 2-5.

---

## Checklist rapide (top 5 actions)

- [ ] Fusionner `saveConfig` dans `commitConfig` (supprime 1 effect chain)
- [ ] Utiliser `useEffectEvent` pour le keyboard handler (supprime 3 warnings)
- [ ] Ajouter `:v1` aux clés localStorage (supprime 10 warnings)
- [ ] Convertir `enabledPatterns` en `Set` (supprime 5 warnings perf)
- [ ] Ajouter `aria-label` sur les inputs color/range (supprime 9 warnings a11y)
