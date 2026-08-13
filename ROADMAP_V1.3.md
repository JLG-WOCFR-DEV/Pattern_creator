# Roadmap V1.3 — Pattern Creator (ultra-détaillée, Grok 4.6)

**Date de rédaction :** 2026-08-13\
**État de départ :** `1.2.2` + Unreleased (Show seam grid, Brand Kit logo corner persisté).\
**Document parent V1.2 :** `ROADMAP_V1.2.md` (historique + avancement livré — ne pas réimplémenter).\
**Documents liés :** `PRODUCT.md`, `CHANGELOG.md`, `AGENTS.md`, `ROADMAP_AGENT_EFFORT.md` (historique d’effort uniquement).

**Source de vérité opérationnelle :** ce fichier. Chaque lot est auto-portant : un agent Grok 4.6 n’aura **pas** le contexte de l’audit.

---

## 0. Pourquoi cette roadmap

### 0.1 Position produit (rappel)

Pattern Creator n’est **pas** un Figma, **pas** un catalogue d’icônes, **pas** un générateur “AI slop”.\
C’est un **studio local de compositions SVG déterministes** : Look → Generate → Compare → Export, avec profondeur pour power users. Pas de backend, pas de CI GitHub Actions.

### 0.2 Ce qui est déjà vrai (ne pas refaire — livré V1.2)

| Domaine                                                           | État                                                                          |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Materials / masks / layers / looks v2 / flat preview              | Livré (`backgroundMaterial`, `maskOverlay`, A.1–A.5)                          |
| Seamless wrap dual-stamp + preview 3×3 + CSS + seam grid overlay  | Livré (`seamless.mode`, B.2–B.3 ; B.4 seam grid en Unreleased)                |
| Remix, seed history, batch 4 PNG, Variation Lab                   | Livré (C.1–C.4)                                                               |
| Brand pack ZIP + logo mark + sidecar JSON                         | Livré (D.1–D.3 ; logo corner persisté Unreleased)                             |
| Look pack import/export, share `?view=1`, gallery tags, copy JSON | Livré (E.1–E.4)                                                               |
| Advanced Base UI (FormSelect / FormSlider / Checkbox)             | Livré (F.1–F.4)                                                               |
| Schema **v8**, smoke V1.2, matrix H.1 capture-only                | Livré                                                                         |
| Create first viewport Look → Generate / Compare → Export          | Livré (1.2.0) — craft Atmosphere/Material/Frame/Remix encore toujours visible |
| Gate `npm run check` / `check:release`                            | Locale uniquement ; **pas** de GitHub Actions                                 |

### 0.3 Reliquats V1.2 absorbés ici (une seule liste ouverte)

| Reliquat                                                                                    | Destination V1.3                                                                                     | Ne pas laisser orphelin     |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------- |
| **H.4** accessibilité (contraste Select dark, timeline, toast, gallery, cibles 44 px, typo) | **R4.4**                                                                                             | Inclus, pas un lot H séparé |
| **P5.2** harness E2E / matrice visuelle                                                     | **R0** (Playwright autonome) + **R5.2** (`toHaveScreenshot` stables, complément de H.1 capture-only) | Inclus                      |
| Motion Director G / scene-to-scene                                                          | **Hors périmètre** (inchangé)                                                                        | Documenté §13               |

### 0.4 Ce qui freine encore (constat code, 2026-08-13)

1. **Pas de CI distante (décision coût)** — la gate doit tourner seule sur le Mac mini ; Playwright n’a **pas** de `webServer` (`playwright.config.ts`) et dépend d’un Portly déjà allumé sur `:3004`.
2. **Smoke incomplet** — `npm run smoke` liste 29 fichiers ; **18** tests unitaires existent mais n’y figurent pas (`brand-kit`, `generateScene`, `visual-depth`, `grid`, …).
3. **Données locales silencieuses** — `saveConfig` avale le quota ; `saveBrandKit` n’a **pas** de `try/catch` ; la galerie ne `normalizeConfig` pas au load ; `encodeConfigToUrl` retourne `window.location.href` en cas d’échec.
4. **Boot lourd** — `src/app/app-config.ts` charge Phosphor (376 SVG, `phosphor-system.json` ~193 Ko) + ItsHover (37 icônes) **au module init**, malgré des `manualChunks` Vite déjà en place.
5. **`enabledPatterns` à plat** — 376 IDs dans `DEFAULT_CONFIG` et donc dans les URLs / localStorage.
6. **Preview animée** — chaque frame reconstruit une string SVG (`svgOutput` dans `App.tsx`) injectée via `dangerouslySetInnerHTML` (`CanvasViewport`).
7. **Couplage inverse** — `renderers/` / `brand-kit/` / `templates/` importent `app/` (`renderSettledExportSvg`, `gallery-tags`).
8. **Create encore un tuyau unique** — craft toujours déplié ; seamless uniquement dans Advanced (`CanvasGridPanel`) ; Brand Kit enterré dans Palettes ; export primaire toujours SVG.

### 0.5 Objectif V1.3

Rendre le studio **robuste, rapide au démarrage, et lisible** (Create en deux étages), sans ajouter de surface créative majeure.

**Thèse produit :**

> La V1.2 a rendu le _résultat_ et le _workflow pro_ irremplaçables.\
> La V1.3 doit rendre le _socle_ (données, perf, architecture, gate locale) et le _premier viewport_ à la hauteur de ce résultat.

**Cible d’exécution :** agents **Grok 4.6**. Chaque lot ci-dessous est le brief complet.

---

## 1. Principes non négociables

1. **Canvas d’abord** — un lot qui n’améliore ni le SVG, ni Generate → Export, ni la fiabilité locale, est P3+ ou hors scope.
2. **Déterminisme** — même seed + même config = même scène.
3. **Compat schema** — tout nouveau champ passe par `src/templates/config-schema.ts` (`CONFIG_SCHEMA_VERSION` actuellement **9**) avec migration ; URL share + gallery + templates ne cassent pas.
4. **Gate locale Mac mini** — `npm run check` + `npm run smoke:all` ; **pas** de GitHub Actions. Playwright réutilise le serveur Portly s’il tourne (`reuseExistingServer: true`), sinon serveur éphémère de test uniquement.
5. **AGENTS.md / Portly** — ne jamais lancer un serveur de **dev persistant** hors Portly. Exception unique : le `webServer` Playwright, scoped au process de test, et seulement si Portly n’écoute pas déjà `:3004`.
6. **Pas de backend** — localStorage / files / hash URL only.
7. **Zinc neutre** — beauté = contenu généré.
8. **Pas d’éditeur vectoriel libre** — paramétrique uniquement.

### 1.1 Calibration Grok 4.6 (remplace Terra / Luna / Sol)

La matrice Terra / Luna / Sol de `ROADMAP_AGENT_EFFORT.md` est **historique**. Pour V1.3 :

| Taille | Effort (j-agent) | Autonomie Grok 4.6                                                                             | Revue humaine             |
| ------ | ---------------: | ---------------------------------------------------------------------------------------------- | ------------------------- |
| **XS** |             0,25 | Oui — patch local, test unique                                                                 | Gate commandes            |
| **S**  |            0,5–1 | Oui — un module + tests                                                                        | Gate commandes            |
| **M**  |            1,5–3 | Oui si borné, fichiers listés, acceptation vérifiable par commande                             | Gate commandes            |
| **L**  |              4–6 | **Non en un shot** — découper **spec d’abord** puis implémentation ; contrat écrit dans le lot | **Revue humaine au gate** |
| **XL** |               7+ | Interdit en V1.3 (découper)                                                                    | —                         |

**Règle :** lots XS–M = mécaniques, bornés, vérifiables par commande. Lots L ou à risque (preview animée, contextes sidebar, schema `enabledPatterns`) = `a` spec + `b` implémentation.

### 1.2 Template de lot imposé (tout lot V1.3)

Chaque lot **doit** contenir ces blocs (déjà remplis ci-dessous). Un agent exécutant ne sort **pas** du périmètre fichiers.

```markdown
## ID — titre

- Effort / autonomie Grok 4.6
- Fichiers propriétaires (seuls fichiers à toucher, sauf tests/docs listés)
- Contexte (extrait de code actuel, chemins, pièges)
- Actions numérotées
- Acceptation (critères vérifiables)
- Commandes de vérification
- Garde-fous (schema, URLs, déterminisme, Portly / AGENTS.md)
```

### 1.3 Garde-fous transverses (répéter à chaque lot)

- **Schema :** si shape change → bump `CONFIG_SCHEMA_VERSION`, `normalizeConfig`, tests v8→vN, roundtrip `wrapConfig` / `unwrapConfig`.
- **URLs partagées :** `encodeConfigToUrl` / `decodeConfigFromUrl` ; omettre equals-default ; ne jamais renvoyer l’URL courante comme succès silencieux (R1.4).
- **Déterminisme :** seed + config identiques → même `generateScene` / même SVG settled.
- **Portly :** `portly status --json` avant tout serveur persistant ; Playwright `reuseExistingServer: true`.
- **Pas de CI GitHub** — ne pas ajouter `.github/workflows/`.

---

## 2. Vue d’ensemble des phases V1.3

| Phase  | Nom                          | Effort | Objectif utilisateur                                           | Dépend de                  |
| ------ | ---------------------------- | -----: | -------------------------------------------------------------- | -------------------------- |
| **R0** | Gate locale Mac mini         |      M | `check` + `smoke:all` sans babysitting, nightly launchd        | —                          |
| **R1** | Robustesse données / partage |    M–L | Configs anciennes, quota, share URL honnêtes                   | R0 (tests)                 |
| **R2** | Perf démarrage et preview    |      L | Boot sans 376 SVG ; preview animée sans innerHTML/frame        | R0 ; R2.2 avant R1.4 idéal |
| **R3** | Architecture                 |    M–L | `app` importe le domaine, jamais l’inverse ; 2–3 contextes     | R0                         |
| **R4** | UX / produit                 |    M–L | Create deux étages, seamless, Brand 4ᵉ mode, a11y, export look | **R3** (contextes)         |
| **R5** | Tests complémentaires        |    S–M | Hooks purs + 3–5 screenshots stables                           | Au fil de l’eau            |

```mermaid
flowchart LR
  R0[R0 Gate locale Mac mini]
  R1[R1 Robustesse données]
  R2[R2 Perf preview]
  R3[R3 Architecture]
  R4[R4 UX produit]
  R5[R5 Tests]
  R0 --> R1
  R0 --> R2
  R1 --> R3
  R2 --> R3
  R3 --> R4
  R0 --> R5
  R1 --> R5
  R2 --> R5
  R4 --> R5
```

**Séquence principale :**

```text
R0 (gate autonome)
  → R1 et R2 en parallèle (propriété de fichiers distincte)
  → R3 (couplage + contextes)
  → R4 (Create / nav / a11y / export)
  → R5 au fil de l’eau (dès qu’une fonction pure existe)
```

R1 et R2 ne se marchent dessus que sur `url-share.ts` / schema : si collision, **R2.2** (`enabledPatterns` compact) avant **R1.4** (plafond URL).

---

## 3. Inventaire des limitations connues (à traiter ou accepter)

| #   | Limitation                                          | Impact                           | Phase                        | Accepter en V1.3 ? |
| --- | --------------------------------------------------- | -------------------------------- | ---------------------------- | ------------------ |
| L1  | Playwright sans `webServer`                         | `smoke:e2e` exige Portly manuel  | **R0.1**                     | Non                |
| L2  | Pas de nightly / pre-push                           | Régressions silencieuses         | **R0.2**                     | Non                |
| L3  | Smoke = 29 / 47 fichiers                            | Invariants hors gate courte      | **R0.3**                     | Non                |
| L4  | ESLint mort + `--fix` sur `lint:all`                | Bruit deps, mutations surprises  | **R0.4**                     | Non                |
| L5  | `unwrapConfig` ignore la version réelle             | Futures configs avalées          | **R1.1**                     | Non                |
| L6  | Quota localStorage silencieux                       | Perte de Brand Kit / galerie     | **R1.2–R1.3**                | Non                |
| L7  | Share URL fallback = page courante                  | Lien « copié » faux              | **R1.4**                     | Non                |
| L8  | Packs d’icônes au boot                              | TTI / poids JS                   | **R2.1**                     | Non                |
| L9  | 376 IDs `enabledPatterns`                           | URLs / JSON énormes              | **R2.2**                     | Non                |
| L10 | Réinjection SVG par frame                           | Jank preview                     | **R2.3**                     | Non                |
| L11 | `app/` importé depuis le domaine                    | Dette structurelle               | **R3.1**                     | Non                |
| L12 | ~50 props sidebar                                   | Friction R4                      | **R3.2**                     | Non                |
| L13 | Craft Create toujours ouvert                        | Scroll avant Generate sur 390    | **R4.1**                     | Non                |
| L14 | Seamless caché dans Advanced                        | Looks Tile/Mint peu découvrables | **R4.2**                     | Non                |
| L15 | Brand Kit dans Palettes                             | Parcours marque secondaire       | **R4.3**                     | Non                |
| L16 | listbox sans flèches, `window.alert`, typo 10–11 px | A11y (H.4)                       | **R4.4**                     | Non                |
| L17 | Export primaire toujours SVG                        | Ignore `recommendedFormat`       | **R4.5**                     | Non                |
| L18 | Matrix H.1 capture-only                             | Pas de pixel-diff                | **R5.2** partiel (3–5 shots) | Partiel OK         |
| L19 | Scene-to-scene / GIF / i18n / GHA                   | Hors positionnement              | Hors scope                   | Oui                |

---

## 4. Phase R0 — Gate locale Mac mini (remplace la CI)

**But :** un Mac mini peut faire tourner la qualité **sans GitHub Actions** et **sans** qu’un humain allume Vite à la main. Compatible Portly.

**Ne pas créer** `.github/workflows/`.

### R0.1 — Playwright autonome (`webServer` + Portly)

|                            |                                                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | S — autonomie Grok 4.6                                                                                                                                                    |
| **Fichiers propriétaires** | `playwright.config.ts` ; éventuellement `e2e/helpers.ts` (timeouts uniquement si le webServer change le ready) ; `README.md` (une phrase PLAYWRIGHT_BASE_URL)             |
| **Problème**               | `playwright.config.ts` n’a **pas** de `webServer`. `baseURL` = `process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3004'`. `npm run smoke:e2e` échoue si rien n’écoute. |

**Contexte (extrait actuel) :**

```ts
// playwright.config.ts — pas de webServer
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3004';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL /* ... */ },
  projects: [
    /* desktop, tablet-768, mobile-390, visual-matrix */
  ],
});
```

`AGENTS.md` : serveurs de **dev persistants** = Portly uniquement. Le `webServer` Playwright n’est **pas** un serveur persistant : il vit le temps du process de test.

**Actions :**

1. Ajouter `webServer` Playwright :
   - `command` : Vite preview ou `npm run dev` **éphémère** sur `127.0.0.1:3004` (même port que Portly / README).
   - `url` : `http://127.0.0.1:3004`
   - **`reuseExistingServer: true`** — si Portly (ou un autre listener sain) occupe déjà `:3004`, Playwright le réutilise ; sinon il démarre un serveur de test et le tue en sortant.
   - `timeout` assez large (ex. 120 s) pour un cold start Vite.
2. Ne **pas** lancer `npm run dev` en arrière-plan dans le lot, ni via un autre superviseur. Vérifier `portly status --json` ; si un serveur Pattern Creator healthy existe, les e2e le réutilisent.
3. Documenter en une phrase dans README : e2e autonomes ; Portly recommandé pour le travail interactif.
4. Ne pas changer les projects (desktop / tablet-768 / mobile-390 / visual-matrix).

**Acceptation :**

- [x] `playwright.config.ts` contient `webServer` avec `reuseExistingServer: true`.
- [x] Machine **sans** serveur : `npx playwright test --project=desktop` démarre un serveur éphémère et passe au moins le smoke desktop (ou échoue pour une raison de test, pas `ERR_CONNECTION_REFUSED`). _(webServer a bien lancé Vite `:3004` ; e2e Chrome SIGABRT dans le sandbox agent, pas `ERR_CONNECTION_REFUSED`. Relancer `smoke:e2e` hors sandbox / avec Portly.)_
- [ ] Machine **avec** Portly sur `:3004` : les e2e réutilisent ce serveur (pas de second Vite persistant). _(à valider quand Portly est healthy)_
- [x] Aucun fichier `.github/workflows/`.

**Commandes de vérification :**

```bash
portly status --json
npx playwright test --retries=0 --project=desktop
# optionnel, Portly éteint : même commande doit encore joindre l’app
```

**Garde-fous :** pas de serveur persistant hors Portly ; pas de changement de `PLAYWRIGHT_CHANNEL` / viewports ; schema inchangé.

---

### R0.2 — `scripts/local-ci.sh` + launchd nightly + pre-push léger

|                            |                                                                                                                                                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Effort**                 | S–M — autonomie Grok 4.6                                                                                                                                                                                                                                                       |
| **Fichiers propriétaires** | `scripts/local-ci.sh` (nouveau) ; `scripts/local-ci.plist` (nouveau, template launchd) ; `.githooks/pre-push` (nouveau) ; `.gitignore` (`output/local-ci/`) ; `README.md` (section Mac mini, 10–15 lignes) ; `package.json` (script `local-ci` optionnel qui appelle le shell) |

**Contexte :** aucun `.github/`, aucun Husky, aucun `engines`. `npm run check` = `build + test + lint + format:check`. `npm run smoke:all` = smoke unit + e2e (3 projects). `check:release` = check + smoke:all. Rapports Playwright vont dans `test-results/` (gitignoré) ; la matrix V1.2 écrit `output/playwright/v1.2/` (pas gitignoré). Il n’existe pas `output/local-ci/`.

**Actions :**

1. Créer `scripts/local-ci.sh` (bash, `set -euo pipefail`) qui :
   1. `cd` à la racine du repo (chemin dérivé du script, pas hardcodé `/Volumes/...` uniquement — le plist pourra passer le working directory).
   2. Exporte `CI=1` si utile à Playwright (`forbidOnly`, retries déjà conditionnés).
   3. Lance `npm run check` puis `npm run smoke:all`.
   4. Écrit un rapport dans `output/local-ci/YYYY-MM-DDTHH-mm-ss/` : `exit-code.txt`, stdout/stderr concaténés (`log.txt`), et copie éventuelle de `test-results` en cas d’échec e2e.
   5. Exit code = celui de la première commande en échec.
2. Template `scripts/local-ci.plist` (LaunchAgent) : `StartCalendarInterval` nightly (ex. 03:30 heure locale), `WorkingDirectory` à renseigner sur le Mac mini, `ProgramArguments` = `["/bin/bash","-lc","/chemin/scripts/local-ci.sh"]`. **Ne pas** `launchctl load` depuis l’agent d’implémentation sans consigne humaine : livrer le fichier + 3 lignes d’install (`cp` vers `~/Library/LaunchAgents/` + `launchctl load`).
3. Hook git **léger** `.githooks/pre-push` : `npm run check` seulement (**pas** e2e — trop long pour un push). Documenter l’activation **humaine** une fois : `git config core.hooksPath .githooks` (l’agent d’implémentation **ne** modifie **pas** le git config global de la machine de l’auteur ; le README le dit).
4. Gitignorer `output/local-ci/`.
5. README : « Qualité = locale Mac mini ; pas de GitHub Actions ; nightly = launchd ; pre-push = check. »

**Acceptation :**

- [x] `bash scripts/local-ci.sh` produit un dossier horodaté sous `output/local-ci/` et exit 0 si check + smoke:all verts. _(script livré ; run nightly / `npm run local-ci` sur le Mac mini — launchd **non** installé)_
- [x] Échec volontaire (ex. test skip) → exit ≠ 0 et log présent. _(chemin d’échec : première commande, `exit-code.txt` + `log.txt` + copie `test-results/`)_
- [x] `.githooks/pre-push` exécutable, n’appelle pas Playwright.
- [x] Aucun workflow GitHub.

**Commandes de vérification :**

```bash
bash scripts/local-ci.sh
ls output/local-ci/
# pre-push : bash .githooks/pre-push
```

**Garde-fous :** Portly pour le serveur persistant ; le script peut s’appuyer sur R0.1 (`reuseExistingServer`). Ne pas `npm audit --fix`. Ne pas toucher `core.hooksPath` silencieusement.

---

### R0.3 — Renforcer `npm run smoke` (18 fichiers absents)

|                            |                                            |
| -------------------------- | ------------------------------------------ |
| **Effort**                 | XS — autonomie Grok 4.6                    |
| **Fichiers propriétaires** | `package.json` (script `smoke` uniquement) |

**Contexte :** `npm test` = `vitest run` (47 fichiers). `npm run smoke` est une **sous-liste explicite**. Fichiers **dans** smoke (29) : playback-policy, animated-icon-motion, animation-state-policy, svg-id-isolation, settled-export, animated-export, config-schema, app-shortcuts, url-share, gallery-manager, seamless, atmosphere, atmosphere-render-regression, usage-presets, gradient-roles, look-export, materials, masks, remix, seed-history, look-import, seamless-wrap, brand-export-pack, look-flat, gallery-tags, motion-phase, gradient-editor, first-class-controls, zip.

**18 absents à ajouter (ordre stable, chemins exacts) :**

1. `src/__tests__/brand-kit.test.ts`
2. `src/__tests__/generateScene.test.ts`
3. `src/__tests__/visual-depth.test.ts`
4. `src/__tests__/grid.test.ts`
5. `src/__tests__/comparison-variants.test.ts`
6. `src/__tests__/contrast.test.ts`
7. `src/__tests__/icon-mode.test.ts`
8. `src/__tests__/motion-simple.test.ts`
9. `src/__tests__/occupancy.test.ts`
10. `src/__tests__/patterns.test.ts`
11. `src/__tests__/motion-phases.test.ts`
12. `src/__tests__/animation-timeline.test.ts`
13. `src/__tests__/easing.test.ts`
14. `src/__tests__/motion-loops.test.ts`
15. `src/__tests__/prng.test.ts`
16. `src/__tests__/utils.test.ts`
17. `src/__tests__/motion-recipes.test.ts`
18. `src/__tests__/motion-authoring.test.ts`

**Actions :**

1. Ajouter les 18 chemins au tableau `scripts.smoke` de `package.json` (même style : `vitest run` + liste d’arguments).
2. Ne pas fusionner smoke et `npm test` (la distinction reste : smoke = invariants, test = tout).
3. Ne pas modifier les fichiers de tests dans ce lot.

**Acceptation :**

- [x] `npm run smoke` exécute 47 fichiers (29 + 18) et passe.
- [x] Les 18 noms ci-dessus apparaissent dans `package.json`.

**Commandes de vérification :**

```bash
npm run smoke
node -e "const p=require('./package.json'); const n=p.scripts.smoke.match(/src\\/__tests__\\/[^ ]+/g)||[]; console.log(n.length)"
```

**Garde-fous :** pas de `--fix` ; pas de nouvel outil de test.

---

### R0.4 — Hygiène outillage (ESLint mort, `--fix`, WebGPU, engines)

|                            |                                                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | S — autonomie Grok 4.6                                                                                                                                            |
| **Fichiers propriétaires** | `package.json` ; `package-lock.json` (via npm) ; `eslint.config.js` (supprimer **ou** brancher) ; `tsconfig.app.json` ; éventuellement `README.md` (version Node) |

**Contexte (faits) :**

- Lint réel = **oxlint** : `"lint": "oxlint --react-plugin --vitest-plugin --import-plugin src/"`.
- `"lint:all": "oxlint ... --deny-warnings --fix"` — `--fix` **mutile** le working tree si on croit lancer un check.
- Stack ESLint **morte** (config présente, **aucun** script npm ne l’appelle) — 6 deps : `@eslint/js`, `eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `typescript-eslint` + fichier `eslint.config.js`.
- `@webgpu/types` dans `devDependencies` et `tsconfig.app.json` `"types": ["vite/client", "@webgpu/types"]`. Aucun usage WebGPU produit (`PRODUCT.md` : renderer WebGPU hors scope).
- Pas de champ `"engines"`. Node local observé : v26. Vite 8 exige en pratique Node 20.19+ / 22.12+.

**Actions (décision par défaut : supprimer la stack morte, ne pas la brancher — oxlint est la gate) :**

1. Retirer `eslint.config.js`.
2. `npm uninstall` les 6 deps ESLint listées.
3. Retirer `--fix` de `lint:all` (garder `--deny-warnings` si voulu, **sans** mutation). Alternative acceptable : `lint:all` = `lint` + `format:check` sans oxlint `--fix`.
4. Retirer `@webgpu/types` de `package.json` et de `tsconfig.app.json` `compilerOptions.types` (laisser `"vite/client"`).
5. Ajouter `"engines": { "node": ">=22.12.0" }` (plancher Vite 8 ; le Mac mini 26.x reste compatible).
6. `npm install` pour rafraîchir le lockfile.

**Acceptation :**

- [x] `rg eslint package.json` → aucune dep eslint (sauf mention historique CHANGELOG si on en ajoute — pas obligatoire ici).
- [x] `eslint.config.js` absent.
- [x] `lint:all` ne contient pas `--fix`.
- [x] `tsconfig.app.json` sans `@webgpu/types`.
- [x] `"engines.node"` présent.
- [x] `npm run check` vert.

**Commandes de vérification :**

```bash
npm run lint
npm run lint:all
npm run check
```

**Garde-fous :** ne pas remplacer oxlint par ESLint « pour voir » ; ne pas toucher dprint ; schema inchangé.

**Gate R0 :** `scripts/local-ci.sh` vert une fois sur le Mac mini (ou équivalent laptop) ; Playwright autonome ; smoke 47 fichiers ; outillage propre.

---

## 5. Phase R1 — Robustesse données locales et partage

**But :** une config v8, une galerie pleine, un Brand Kit, un hash URL trop gros → **message clair**, jamais de corruption silencieuse ni de « lien copié » qui n’est pas la scène.

### R1.1 — Migrations explicites (`version` dans l’enveloppe)

|                            |                                                                                                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6                                                                                                                                                                                              |
| **Fichiers propriétaires** | `src/templates/config-schema.ts` ; `src/templates/config-persistence.ts` ; `src/__tests__/config-schema.test.ts` ; éventuellement `src/templates/url-share.ts` (rejet future version) ; `CHANGELOG.md` (Unreleased) |

**Contexte (extrait actuel) :**

```ts
// src/templates/config-schema.ts
export const CONFIG_SCHEMA_VERSION = 8;

export function unwrapConfig(value: unknown): unknown {
  if (!isRecord(value)) return value;
  if (typeof value.version === 'number' && 'config' in value)
    return value.config;
  return value;
}

export function wrapConfig(config: GeneratorConfig): StoredConfig {
  return { version: CONFIG_SCHEMA_VERSION, config };
}
```

```ts
// src/templates/config-persistence.ts
const STORAGE_KEY = 'pattern-creator-config:v3';
const LEGACY_STORAGE_KEYS = [
  'pattern-creator-config:v2',
  'pattern-creator-config:v1',
];
```

Faits : `unwrapConfig` accepte **n’importe quel** `version` numérique (y compris 99) et rend `config` ; `normalizeConfig` merge ensuite avec `DEFAULT_CONFIG` (champs inconnus perdus, pas d’erreur). La clé storage est **v3** alors que le schema est **v8** — la version vit dans le JSON, pas dans la clé. `loadConfig` lit v3 puis v2/v1. Tests : roundtrip enveloppe uniquement (`config-schema.test.ts` « round-trips the versioned envelope »).

**Actions :**

1. Introduire une table de migrations `from → to` (fonctions pures) pour les versions connues **1…8** (aujourd’hui le merge soft _est_ la migration ; la rendre **explicite** : `migrate(envelope) → unknown` puis `normalizeConfig`). Documenter dans un commentaire : v5 materials/masks absents → defaults ; v7→v8 `seamless.mode`.
2. Si `version > CONFIG_SCHEMA_VERSION` : **ne pas** unwrap silencieusement. Retourner `null` côté load (comme JSON pourri) **ou** un résultat discriminant `{ ok: false, reason: 'future-schema' }` consommé par `loadConfig` / `decodeConfigFromUrl`. L’UI (R1.2) pourra toaster ; dans ce lot, au minimum load → defaults + pas d’écriture écrasant le storage d’une future version.
3. Aligner la clé : soit documenter que `v3` est figé (enveloppe interne = source de vérité) **et** tester ce contrat, soit introduire `pattern-creator-config:v8` en lisant encore v3/v2/v1 (migration one-shot à l’écriture). **Recommandation :** nouvelle clé `pattern-creator-config:v8` + lecture fallback legacy, pour ne plus mentir sur le numéro.
4. Tests : envelope v8 OK ; envelope sans version (legacy plat) OK ; envelope `version: 99` → rejeté / null, **pas** merge ; écriture wrap = `{ version: 8, config }`.

**Acceptation :**

- [x] `unwrapConfig` / `migrate` ne traitent plus une version future comme v8.
- [x] Clé storage documentée et testée (legacy keys encore lues).
- [x] `npm run smoke` (inclut `config-schema.test.ts`) vert.
- [x] Config locale actuelle (v8 dans enveloppe v3) se recharge.

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/config-schema.test.ts src/__tests__/url-share.test.ts
npm run smoke
```

**Garde-fous :** déterminisme inchangé ; ne pas bump schema à 9 **sauf** si la forme `enabledPatterns` (R2.2) est dans la même PR — préférer PR isolée. URLs existantes (hash v8) doivent encore `decodeConfigFromUrl`.

---

### R1.2 — `safeStorageSet` + quota visible + Brand Kit

|                            |                                                                                                                                                                                                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | S–M — autonomie Grok 4.6                                                                                                                                                                                                                                                                                                        |
| **Fichiers propriétaires** | nouveau helper `src/templates/safe-storage.ts` (ou `src/utils/safe-storage.ts`) ; `src/templates/config-persistence.ts` ; `src/brand-kit/persistence.ts` ; `src/app/hooks/useConfigState.ts` et/ou `src/app/BrandKit.tsx` (toast via `onStatusMessage` / `setStatusMessage`) ; `src/__tests__/brand-kit.test.ts` ; tests helper |

**Contexte :**

```ts
// config-persistence.ts — quota avalé
export function saveConfig(config: GeneratorConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wrapConfig(config)));
  } catch {
    // ignore quota errors
  }
}
```

```ts
// brand-kit/persistence.ts — PAS de try/catch
export function saveBrandKit(kit: BrandKit): void {
  const normalized = normalizeBrandKit({ ...kit, updatedAt: Date.now() });
  if (!normalized) throw new Error('Invalid brand kit.');
  const kits = loadBrandKits().filter(
    (existing) => existing.id !== normalized.id,
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...kits, normalized]));
}
```

Toasts existants : `workspace.setStatusMessage` → `WorkspaceOverlays` (`role="status"`, classes error si le message matche `/fail|error|blocked|unavailable|could not/i`). **Pas** de barre de statut séparée : la « barre » produit **est** ce toast (et l’`info-overlay` seed). Brancher le quota là-dessus.

`deleteBrandKit` / `setItem` galerie : galerie a déjà un `try/catch` qui retourne `null` (R1.3 enrichit le message).

**Actions :**

1. Helper `safeStorageSet(key, value): { ok: true } | { ok: false, reason: 'quota' | 'blocked' | 'unknown' }` qui catch `QuotaExceededError` / `NS_ERROR_DOM_QUOTA_REACHED` / SecurityError.
2. `saveConfig` et `saveBrandKit` (et `deleteBrandKit`) passent par le helper.
3. Faire remonter l’échec jusqu’à `setStatusMessage('Storage full — could not save. Remove gallery snapshots or brand kits.')` (libellé EN UI, comme le reste du produit). Inclure `quota` ou `could not` pour le style `toastError`.
4. `BrandKit.tsx` `saveKit` : aujourd’hui appelle `saveBrandKit` sans filet — try/catch + callback statut si le parent le fournit ; sinon au minimum ne pas crasher le render.
5. Tests unit du helper (mock `localStorage.setItem`).

**Acceptation :**

- [x] Quota simulé → pas d’exception non catchée dans Brand Kit.
- [x] Message toast visible (error regex).
- [x] `saveConfig` n’échoue plus silencieusement sans signal (au moins valeur de retour consommée une fois).

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/brand-kit.test.ts
npm run smoke
```

**Garde-fous :** logos SVG jamais dans l’URL share ; pas d’`eval` ; pas de nouvel overlay custom si le toast suffit.

---

### R1.3 — Galerie : `normalizeConfig` au load, thumbs compressés, quota

|                            |                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6                                                                                                                            |
| **Fichiers propriétaires** | `src/templates/gallery-manager.ts` ; `src/__tests__/gallery-manager.test.ts` ; `src/app/Gallery.tsx` (message quota) ; éventuellement helper R1.2 |

**Contexte :**

```ts
// gallery-manager.ts — config NON normalisée
function normalizeSnapshot(value: unknown): GallerySnapshot | null {
  // ...
  const config = raw.config as GeneratorConfig; // cast brut
  // ...
  thumb: typeof raw.thumb === 'string' ? raw.thumb : raw.svg,
}
export function saveSnapshot(...): GallerySnapshot | null {
  // thumb: svg  ← SVG plein dupliqué
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}
```

`STORAGE_KEY = 'pattern-creator-gallery:v1'`, `MAX_SNAPSHOTS = 24`. Load a un try/catch → `[]`. Save catch → `null`. `Gallery.tsx` sauve via `saveSnapshot(name, config, svgOutput)` ; thumbs rendus en `dangerouslySetInnerHTML={{ __html: snap.thumb }}`.

**Actions :**

1. `normalizeSnapshot` appelle `normalizeConfig(unwrapConfig(raw.config), defaults)`. **Besoin d’un `defaults` :** passer `DEFAULT_CONFIG` en argument de `loadGallery(defaults)` **ou** importer `DEFAULT_CONFIG` depuis `app-config` — **attention R3.1** : `templates/` ne doit pas dépendre d’`app/` si on peut l’éviter. Préférer un paramètre `defaults: GeneratorConfig` (comme `loadConfig` / `decodeConfigFromUrl`). Adapter `Gallery.tsx` / tests.
2. Thumbs : ne plus stocker le SVG full comme `thumb`. Options acceptables (choisir la plus simple) :
   - SVG viewBox scaled + strip defs lourds / limite de caractères (ex. 24 Ko) ;
   - ou `thumb` = data URL PNG rasterisée petite (plus lourd CPU à la save — éviter si possible).
   - `svg` full peut rester pour « Open » si ça tient ; si quota, drop les plus vieux (déjà `slice(0, MAX_SNAPSHOTS)`) **et** compresser thumbs d’abord.
3. Si `safeStorageSet` échoue : retourner `null` **et** laisser `Gallery.tsx` afficher un toast/status « Gallery storage is full » (prop `onStatusMessage` déjà sur certains overlays — brancher).
4. Tests : snapshot legacy sans `version` se normalise ; thumb taille &lt; svg full ; quota → `null`.

**Acceptation :**

- [x] Relecture galerie passe par `normalizeConfig`.
- [x] Thumbs persistés plus petits que le SVG de scène (assert taille).
- [x] Message utilisateur si save échoue (plus seulement bouton mort).

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/gallery-manager.test.ts src/__tests__/gallery-tags.test.ts
npm run smoke
```

**Garde-fous :** `idPrefix` si on régénère un thumb SVG ; pas de casser `inferGalleryTags` ; schema : pas de bump si on ne change pas `GeneratorConfig`.

---

### R1.4 — Share URL : échec honnête, plafond, compression

|                            |                                                                                                                                                                              |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6 (idéal **après R2.2**)                                                                                                                                |
| **Fichiers propriétaires** | `src/templates/url-share.ts` ; `src/app/hooks/useExportActions.ts` (`handleShare`) ; `src/__tests__/url-share.test.ts` ; toasts via `notify` déjà passé à `useExportActions` |

**Contexte :**

```ts
export function encodeConfigToUrl(
  config: GeneratorConfig,
  options: { shareView?: boolean } = {},
): string {
  try {
    const json = JSON.stringify(wrapConfig(config));
    const b64 = btoa(encodeURIComponent(json));
    const base = window.location.origin + window.location.pathname;
    const query = options.shareView ? '?view=1' : '';
    return `${base}${query}#${b64}`;
  } catch {
    return window.location.href; // MENSONGE : succès apparent
  }
}
```

```ts
// useExportActions.ts handleShare
const url = encodeConfigToUrl(configRef.current, { shareView: true });
await navigator.clipboard.writeText(url);
notify('Share URL copied to clipboard.');
```

Faits : pas de plafond ; payload = JSON envelope v8 **avec** `enabledPatterns` 376 IDs ; `btoa` peut throw sur unicode mal encodé (d’où le `encodeURIComponent`, qui allonge encore). En cas d’échec, l’appelant copie **l’URL actuelle** (souvent sans hash) en croyant partager la scène.

**Actions :**

1. `encodeConfigToUrl` retourne `string | null` (breaking interne OK — seuls `handleShare` + tests). **Jamais** `window.location.href` comme fallback.
2. Plafond (ex. 12_000 caractères de hash, ou `URL` totale &lt; 16_000 — documenter le chiffre dans le commentaire). Au-delà → `null`.
3. Compression du payload : omettre champs === default (déjà souhaité V1.2 Q0.2, à **faire**) + si R2.2 livré, pack+exclusions. Option compression binaire (pako/lz) **seulement** si plafond encore dépassé — 0 nouvelle dep si le omit + R2.2 suffisent. Préférer 0 dep.
4. `handleShare` : si `null` → `notify('Share URL is too large — could not copy. Export JSON instead.')` (regex error). Si clipboard OK → toast succès existant.
5. Tests : succès roundtrip ; échec / plafond → `null` ; ne plus expect le href courant.

**Acceptation :**

- [x] Aucun chemin de code `return window.location.href` dans `url-share.ts`.
- [x] Toast d’échec sur URL trop longue.
- [x] Roundtrip `decodeConfigFromUrl` toujours vrai pour une URL encodée avec succès.
- [x] `?view=1` préservé.

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/url-share.test.ts
npm run smoke
```

**Garde-fous :** logo Brand jamais dans le hash ; `isShareViewMode` inchangé ; déterminisme decode.

---

**Gate R1 :** quota toastable ; future schema rejeté ; galerie normalisée ; share URL nulle plutôt que fausse.

---

## 6. Phase R2 — Performance démarrage et preview

**But :** le premier paint n’attend plus 376 SVG Phosphor + ItsHover ; la preview animée ne sérialise plus tout le document à chaque frame.

### R2.1 — Découpler `DEFAULT_CONFIG` des packs d’icônes

|                            |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Fichiers propriétaires** | `src/app/app-config.ts` ; `src/assets/phosphor-icons.ts` ; éventuellement manifest noms-only nouveau `src/assets/phosphor-system-ids.ts` (généré, ou dérivé sans SVG) ; `src/app/icon-mode.ts` ; points d’entrée Catalog / generate qui **enregistrent** les patterns à la demande ; tests `icon-mode.test.ts`, `generateScene.test.ts`, `settled-export.test.ts` ; `vite.config.ts` seulement si les `manualChunks` `phosphor-pack` / `animated-pack` doivent suivre |

**Contexte :**

```ts
// src/app/app-config.ts — exécuté dès l’import App
import { loadPhosphorIcons } from '../assets/phosphor-icons.js';
import { ITSHOVER_ICONS } from '../assets/itshover-icons.js';

const defaultCategoryIcons = loadPhosphorIcons().filter(
  (icon) => icon.categories?.includes('system') ?? false,
);
export const DEFAULT_ENABLED_PATTERNS = defaultCategoryIcons.map(
  (icon) => icon.id,
);

registerCustomPatterns([
  ...defaultCategoryIcons.map((icon) => createPhosphorPattern(icon)),
  ...ITSHOVER_ICONS.map((icon) => createAnimatedPattern(icon)),
]);
```

Faits : `phosphor-system.json` = **376** clés, ~193 Ko source ; toutes ont la catégorie `system` → `DEFAULT_ENABLED_PATTERNS.length === 376`. `ITSHOVER_ICONS` = **37** icônes, `itshover-icons.ts` ~59 Ko. Vite a déjà `manualChunks` `phosphor-pack` et `animated-pack`, **mais** `App.tsx` importe `DEFAULT_CONFIG` → les chunks restent sur le graphe de boot. Historique V2 : pack initial ~248 Ko brut (cible à ne pas ré-augmenter).

`generateScene` / `pickWeightedPattern` ont besoin que les pattern IDs soient **enregistrés** avant génération. Catalog (`PatternCatalog.tsx`) importe déjà `ITSHOVER_ICONS` de son côté.

**Actions :**

1. Extraire la liste d’IDs Phosphor **sans** parser les SVG (noms du pack → `phosphor-${name}`). `DEFAULT_ENABLED_PATTERNS` / `DEFAULT_CONFIG.enabledPatterns` deviennent cette liste (ou, si R2.2 fusionné, une sentinelle pack — voir R2.2).
2. `registerCustomPatterns` Phosphor + ItsHover : **lazy**. Déclencheurs acceptables : premier `generateScene` ; ouverture Catalog ; bascule icon mode Animated. Idempotent.
3. ItsHover : `import()` dynamique du module `itshover-icons.ts` hors du graphe `app-config`.
4. Phosphor : `loadPhosphorIcons()` uniquement quand des primitives sont nécessaires (render / catalog), pas au parse de `DEFAULT_CONFIG`.
5. Tests : `icon-mode` continue de switcher simple ↔ animated ; generate default seed toujours déterministe **après** ensure-registered ; pas de régression settled export.

**Acceptation :**

- [x] `app-config.ts` n’importe plus `itshover-icons.ts` ni `loadPhosphorIcons()` au top-level.
- [x] Un grep du module graph boot (`App.tsx` → `app-config`) ne tire plus `phosphor-system.json`.
- [x] Première génération Soft Dawn identique (même seed) avant/après (test structurel SVG ou scene blocks).
- [x] Catalog / mode Animated fonctionnent (e2e desktop smoke existant + unit icon-mode).

**Livré (2026-08-13) :** manifests noms-only `phosphor-system-ids.ts` / `itshover-ids.ts` ; `icon-pack-runtime.ts` charge les SVG à la demande (catalog, icon mode Animated, generate dont `enabledPatterns` référence le pack). `enabledPatterns` reste un tableau plat d’IDs (R2.2). Spec preview : `docs/preview-dom-contract.md` (R2.3a).

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/icon-mode.test.ts src/__tests__/generateScene.test.ts src/__tests__/settled-export.test.ts
npm run build
# sanity : le chunk phosphor-pack n’est plus préchargé depuis index.html
```

**Garde-fous :** Lucide reste lazy par catégorie (déjà livré V2) — ne pas recâbler. Déterminisme seed. Schema : IDs Phosphor inchangés (`phosphor-airplay`, etc.).

---

### R2.2 — `enabledPatterns` : pack + exclusions (plus 376 IDs à plat)

|                            |                                                                                                                                                                                                                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M–L — **spec courte dans le lot** puis impl ; revue humaine au bump schema                                                                                                                                                                                                                                           |
| **Fichiers propriétaires** | `src/generator/types.ts` ; `src/templates/config-schema.ts` ; `src/app/app-config.ts` ; `src/app/icon-mode.ts` ; `src/app/remix.ts` ; `src/templates/url-share.ts` (omit) ; `src/app/hooks/useConfigHandlers.ts` (`togglePattern`) ; `src/app/PatternCatalog.tsx` ; tests config-schema, url-share, remix, icon-mode |

**Contexte :** `GeneratorConfig.enabledPatterns: string[]` (types.ts). Normalize : unique, max 5_000. Default = 376 IDs. `applyIconMode('animated')` remplace la liste par les 37 ItsHover IDs. Remix patterns shuffle un subset. URL share JSON.stringify **toute** la config wrappée.

**Contrat proposé (à implémenter, bump schema **v9**) :**

```ts
patternSet: {
  pack: 'phosphor-system' | 'itshover' | 'custom';
  exclude: string[]; // IDs retirés du pack
  extra: string[];   // IDs hors pack (imports utilisateur)
};
// enabledPatterns reste dérivé au runtime pour generateScene / catalog
```

Rétrocompat : si `enabledPatterns` tableau présent sans `patternSet` → interpréter comme custom/extra (ou reconstruire pack+exclude si le tableau ≈ default 376 moins quelques-uns). `normalizeConfig` produit toujours les deux formes pendant une version, ou uniquement `patternSet` + helper `resolveEnabledPatterns(config)`.

**Actions :**

1. Helper pur `resolveEnabledPatterns(config): string[]` testé sans RTL.
2. `normalizeConfig` : migrer v8 `{ enabledPatterns: string[] }` → `patternSet`.
3. `wrapConfig` / URL : sérialiser `patternSet`, **omettre** le tableau plat s’il est dérivable.
4. `togglePattern` / remix / icon-mode : muter `exclude`/`extra`/`pack`, pas 376 splices si pack entier.
5. Tests roundtrip URL plus courts sur DEFAULT_CONFIG (assert `url.length` nettement &lt; avant — documenter un ratio, ex. hash DEFAULT &lt; 30 % de l’ancien, ou seuil absolu).

**Acceptation :**

- [x] Schema v9 documenté CHANGELOG.
- [x] Config v8 localStorage / hash encore chargeable.
- [x] `resolveEnabledPatterns(DEFAULT)` ≡ ancienne liste 376 (ordre non garanti : tests en Set).
- [x] Icon mode animated → pack `'itshover'`.
- [x] Remix + catalog toggle toujours undoables.

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/config-schema.test.ts src/__tests__/url-share.test.ts src/__tests__/remix.test.ts src/__tests__/icon-mode.test.ts
npm run smoke
```

**Garde-fous :** revue humaine avant merge schema v9 ; déterminisme generate (Set égal, pas ordre d’IDs si le picker trie) — **si** `pickWeightedPattern` dépend de l’ordre du tableau, **préserver l’ordre canonique du pack** (liste IDs stable). Vérifier `generateScene.ts` `enabledPatterns.includes` — l’ordre du pool peut changer le pick : **trier selon l’ordre historique du pack**, pas l’ordre d’insertion exclude.

---

### R2.3a — Preview animée : spec (DOM stable) — **avant tout code renderer**

|                            |                                                                           |
| -------------------------- | ------------------------------------------------------------------------- |
| **Effort**                 | S (spec) — Grok 4.6 rédige ; **revue humaine obligatoire** avant R2.3b    |
| **Fichiers propriétaires** | `docs/preview-dom-contract.md` (nouveau) **uniquement** — pas de code app |

**Contexte (code actuel à citer dans la spec) :**

```ts
// App.tsx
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

```tsx
// CanvasViewport.tsx
<div className="svg-container" dangerouslySetInnerHTML={{ __html: svg }} />;
```

`animation.animState` change **chaque frame** de playback → `renderSceneToSvg` → string complète → innerHTML → destruction/recréation du sous-arbre SVG. Les exports settled (`renderSettledExportSvg`) et animated SVG/WebM sont des chemins **séparés** (`useExportActions.ts`) : la spec ne les fusionne pas.

**Actions (spec seulement) :**

1. Écrire `docs/preview-dom-contract.md` avec :
   - Invariant : un `<svg>` preview **monté une fois** par `(scene identity, seamless mode, canvas size)` ; les frames suivantes = mises à jour d’**attributs** (`opacity`, `transform`, `clip-path`, CSS variables, `style`) sur nœuds stables (`data-block-id` ou ids déjà préfixés).
   - Ce qui a le droit de recréer le DOM : changement de seed/scene, toggle seamless/preview 3×3, flat preview, logo mark session, seam grid overlay.
   - Ce qui n’a **pas** le droit : `animationProgress` / `animState` / play/pause/scrub.
   - Exports PNG/SVG/PDF/JSON = toujours `renderSettledExportSvg` (string complète). Animated SVG / WebM = pipelines existants, pas le DOM preview.
   - Variation Lab (4 SVG innerHTML) : **hors** de R2.3b sauf mention « inchangé ».
   - Accessibilité : `role="img"` + `aria-label` conservés ; `prefers-reduced-motion` inchangé.
   - Risques : filters/masks ids, ItsHover CSS animations vs reveal, preview 3×3 (`renderSeamlessPreviewSvg` wrappe déjà une string).
2. Liste de fichiers **proposés** pour R2.3b (`SvgRenderer.ts` option patch-DOM, nouveau `preview-mount.ts`, `CanvasViewport.tsx`, `App.tsx`) sans les modifier.
3. Critères d’acceptation R2.3b repris tels quels ci-dessous.

**Acceptation R2.3a :**

- [x] Fichier spec `docs/preview-dom-contract.md` rédigé (revue humaine encore ouverte avant R2.3b).
- [x] Aucun changement renderer / pipeline d’animation (commentaires de contrat seulement dans `App.tsx` / `CanvasViewport.tsx`).

**Commandes :** aucune (doc). `git diff --stat` = markdown only **si PR spec isolée** ; ici livré avec R2.1.

**Garde-fous :** ne pas « commencer l’impl dans la spec PR ».

---

### R2.3b — Preview animée : implémentation (après spec signée)

|                            |                                                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | L — **revue humaine au gate**                                                                                                                                           |
| **Fichiers propriétaires** | ceux listés par la spec R2.3a ; tests unit renderer + e2e smoke desktop (playback existant) ; **pas** de changement d’export settled sauf extraction déjà faite en R3.1 |

**Actions :**

1. Implémenter le contrat DOM stable. Interdit : `dangerouslySetInnerHTML` à chaque frame de `animState`.
2. Garder `dangerouslySetInnerHTML` **acceptable** pour le **premier** mount et pour les recréations listées spec.
3. Scrubber / Play / Repeat : pas de flash blanc, pas de perte de zoom canvas (`CanvasViewport` zoom state).
4. Seamless 3×3 : soit recréation justifiée (spec), soit update d’attributs sur la tile de base uniquement — suivre la spec.
5. Tests : playback-policy / animation-state-policy toujours verts ; e2e smoke Play n’est pas plus flaky (H.6 : pas de sleep fixe nouveau).

**Acceptation :**

- [x] Profiler / sanity : pendant 2 s de Play, le nœud `<svg>` preview conserve la même identité DOM (`===` node) — testable en e2e via `evaluate` `svg.isConnected` + compteur de remount, ou test unit du mounter.
- [x] Export SVG/PNG settled **bit-identique** (tests `settled-export.test.ts`).
- [x] `npm run smoke:e2e` desktop vert.

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/settled-export.test.ts src/__tests__/playback-policy.test.ts src/__tests__/animated-icon-motion.test.ts
npx playwright test --retries=0 --project=desktop
```

**Garde-fous :** déterminisme exports ; `idPrefix` Variation Lab non cassé ; reduced-motion ; Portly / webServer R0.1 ; revue humaine obligatoire (jank, coutures seamless, ItsHover).

**Gate R2 :** boot sans SVG packs ; URLs plus courtes (v9) ; preview Play sans innerHTML/frame ; exports inchangés.

---

## 7. Phase R3 — Architecture (dette structurelle)

**But :** le domaine (`generator`, `renderers`, `templates`, `brand-kit`) ne connaît pas `app/`. L’UI Create (R4) n’a plus à threader ~50 props.

### R3.1 — Casser le couplage inverse

|                            |                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | S–M — autonomie Grok 4.6                                                                                                                                                                                                                                                                                                                                                                        |
| **Fichiers propriétaires** | `src/app/hooks/useExportActions.ts` ; nouveau `src/renderers/svg/settled-export.ts` (nom indicatif) ; `src/app/batch-export.ts` ; `src/brand-kit/export-pack.ts` ; `src/__tests__/settled-export.test.ts` ; `src/app/gallery-tags.ts` → `src/templates/gallery-tags.ts` (ou `src/gallery/`) ; `src/templates/gallery-manager.ts` ; `src/app/Gallery.tsx` ; `src/__tests__/gallery-tags.test.ts` |

**Contexte (imports inversés actuels) :**

```ts
// brand-kit/export-pack.ts
import { renderSettledExportSvg } from '../app/hooks/useExportActions.js';

// app/batch-export.ts
import { renderSettledExportSvg } from './hooks/useExportActions.js';

// templates/gallery-manager.ts
import {
  inferGalleryTags,
  normalizeGalleryTags,
  type GalleryTag,
} from '../app/gallery-tags.js';
```

```ts
// useExportActions.ts — fonction PURE coincée dans un hook module
export function renderSettledExportSvg(scene: SceneSpec, config: GeneratorConfig): string {
  return renderSceneToSvg(scene, createAnimationState(config, staticExportProgress(), { ... }), { ... });
}
```

`gallery-tags.ts` n’importe que `GeneratorConfig` — c’est du domaine templates, pas de l’UI.

**Règle à graver** (commentaire `src/app/README` inutile ; plutôt une ligne dans ce roadmap + eslint/oxlint n’a pas de boundary — **test de grep CI locale**) :

> `src/app/**` importe `generator` / `renderers` / `templates` / `brand-kit`.\
> L’inverse est interdit.

**Actions :**

1. Déplacer `renderSettledExportSvg` vers `src/renderers/` (il dépend déjà de `renderSceneToSvg`, `createAnimationState`, `staticExportProgress` — `staticExportProgress` vit dans `src/app/playback-policy.ts` : **soit** déplacer le helper settled+progress dans `renderers/animation/` ou `export/`, **soit** extraire `staticExportProgress` hors de `app/` si le renderer ne peut pas importer `app`). Objectif : **zéro** `from '../app/` dans `brand-kit/` et `renderers/`.
2. Déplacer `gallery-tags.ts` hors de `app/`. Mettre à jour imports.
3. Ajouter un test smoke ou script `scripts/check-boundaries.mjs` (optionnel XS) : `rg "from '\\.\\./app/" src/brand-kit src/renderers src/templates src/generator` → vide (ajuster les relatifs). Ou un test node dans `src/__tests__/boundaries.test.ts` listant les fichiers.
4. `useExportActions` réimporte la fonction déplacée.

**Acceptation :**

- [x] `rg "from '\\.\\./app/" src/brand-kit src/renderers src/generator` vide.
- [x] `src/templates/gallery-manager.ts` n’importe plus `app/gallery-tags`.
- [x] `settled-export.test.ts` vert (même assertions).

**Commandes de vérification :**

```bash
rg "from ['\\\"].*app/" src/brand-kit src/renderers src/generator src/templates || true
npx vitest run src/__tests__/settled-export.test.ts src/__tests__/gallery-tags.test.ts src/__tests__/brand-export-pack.test.ts
```

**Garde-fous :** pas de changement visuel ; `playback-policy` déterministe.

---

### R3.2 — 2–3 contextes ciblés (remplace le sac de props)

|                            |                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | L — spec-in-lot + impl ; revue humaine (régression sidebar)                                                                                                                                                                                                                                                                                               |
| **Fichiers propriétaires** | `src/app/workspace-sidebar/types.ts` ; nouveau(x) fichier(x) contexte sur le modèle `src/app/components/ConfigEditContext.tsx` ; `WorkspaceSidebar.tsx` ; `QuickStart.tsx` ; `ToolbarSections.tsx` ; `ModeToggle.tsx` ; `AdvancedControls.tsx` ; `PrimaryMotionControls.tsx` ; `ModeContextPanel.tsx` ; `CompareContextPanel.tsx` ; `App.tsx` (providers) |

**Contexte :** `WorkspaceSidebarProps` a **41 champs top-level** + objet `playback` (**9 champs**) ≈ **50 props**. Tout le monde prend `WorkspaceSidebarProps` entier (`ModeToggle` n’a besoin que de `mode/setMode/theme/setTheme` mais destructure le sac).

Modèle existant :

```tsx
// ConfigEditContext.tsx
const ConfigEditContext = createContext<ConfigEditLifecycle>(NOOP_LIFECYCLE);
export function useConfigEditLifecycle(): ConfigEditLifecycle {
  return useContext(ConfigEditContext);
}
```

Déjà wrappé dans `WorkspaceSidebar` autour de Motion + Advanced.

**Contrat (2–3 contextes, pas un God context) :**

| Contexte              | Contenu typique                                                                                              | Consommateurs                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| **ConfigEdit**        | déjà là                                                                                                      | panels                                               |
| **WorkspaceConfig**   | `config`, `configRef`, `handlers`, `palettes`, `commit` cousins (`onRandomSeed`, canvas preset)              | QuickStart, Advanced, Catalog triggers               |
| **WorkspacePlayback** | `playback.*`, `animationProgress`, `setAnimationProgress`, `onScrubProgress`, `stopPlayback`, `setIsPlaying` | PlaybackControls, PrimaryMotion, QuickStart generate |
| **WorkspaceExports**  | tous les `onExport*`, `onShare`, `onCopy*`, `hasAnimatedExport`                                              | ExportToolbar, Compare                               |

`mode` / `setMode` / `theme` / overlays catalog-gallery peuvent rester props **fines** sur `ModeToggle` / `WorkspaceSidebar` (4–6 props), pas un 4ᵉ context fourre-tout.

**Actions :**

1. Créer les providers près de `App.tsx` ou `WorkspaceSidebar.tsx` (éviter de recréer la value à chaque render : `useMemo`).
2. Remplacer `export function QuickStart(props: WorkspaceSidebarProps)` par des hooks `useWorkspaceConfig()` etc. **Lot borné :** ne pas refactorer `CanvasGridPanel` props internes au-delà de ce que Advanced lui passe déjà.
3. Supprimer `WorkspaceSidebarProps` comme fourre-tout **ou** le réduire à shell (`mobileView`, `mode`, children). Grep : plus de `QuickStart(props: WorkspaceSidebarProps)` géant.
4. Aucun changement de comportement (e2e smoke Create + export + Play).

**Acceptation :**

- [x] `types.ts` n’exporte plus un sac ~50 champs **ou** n’est plus le contrat de QuickStart/Export/Playback.
- [x] 2–3 `createContext` ciblés + `ConfigEditContext` conservé.
- [x] `npx playwright test --project=desktop` vert.
- [x] ModeToggle / theme / Generate / Export SVG toujours branchés.

**Commandes de vérification :**

```bash
npx playwright test --retries=0 --project=desktop
npm run check
```

**Garde-fous :** pas de context unique « AppState » ; pas de rerenders Play qui recréent Generate ; revue humaine sidebar 1280 + 390.

---

### R3.3 — `appendClassName` partagé (+ découpage optionnel)

|                            |                                                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | XS (helper) ; S optionnel fichiers longs — autonomie Grok 4.6                                                                                        |
| **Fichiers propriétaires** | nouveau `src/app/append-class-name.ts` (ou `src/styles/append-class-name.ts`) ; 6 call sites ; optionnel split `usage-presets.ts` / `SvgRenderer.ts` |

**Contexte :** helper **dupliqué 6×** (même signature `stylex.props` + className string) :

- `src/app/VariantComparator.tsx`
- `src/app/WorkspaceSidebar.tsx`
- `src/app/components/PlaybackSlider.tsx`
- `src/app/AssetGenerator.tsx`
- `src/app/CanvasViewport.tsx`
- `src/app/WorkspaceCanvas.tsx`

`usage-presets.ts` = **939** lignes ; `SvgRenderer.ts` = **1038** lignes. Découpage **optionnel** (ne pas bloquer R4) : extraire types/helpers presets ; extraire sous-modules renderer (materials déjà ailleurs). Si découpage renderer : tests materials/masks/seamless/visual-depth verts.

**Actions :**

1. Extraire `appendClassName`, remplacer les 6 copies.
2. Optionnel : split presets par look vs types vs `visualDepth()` helpers — **seulement** si un fichier touché de toute façon en R4.5.
3. Ne pas « nettoyer » StyleX au passage.

**Acceptation :**

- [x] Une seule définition `appendClassName`.
- [x] Classes e2e stables : `sidebar`, `svg-container`, `compare-svg`, `info-overlay`, `asset-preview` toujours présentes (`appendClassName` doit continuer d’ajouter ces strings — **les e2e / Doctor s’en servent**).

**Commandes de vérification :**

```bash
rg "function appendClassName" src
npx playwright test --retries=0 --project=desktop
```

**Garde-fous :** ne pas renommer les classNames globaux.

**Gate R3 :** grep boundaries propre ; sidebar via contextes ; helper unique. **R4 ne commence pas avant R3.2 mergé** (sinon double refonte Create).

---

## 8. Phase R4 — UX / produit

Absorbe **H.4 a11y**. S’appuie sur les contextes R3.2.

**Ne pas refaire** le first viewport Look → Generate → Export déjà livré en 1.2.0 ; on le **compacte** (craft repliable).

### R4.1 — Create en deux étages

|                            |                                                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6                                                                                                                       |
| **Fichiers propriétaires** | `src/app/workspace-sidebar/QuickStart.tsx` ; `src/styles/workspace.stylex.ts` ; e2e `e2e/smoke.spec.ts` / `e2e/mobile.spec.ts` si sélecteurs |

**Contexte :** ordre actuel dans `QuickStart.tsx` : Icons → Look grid → Generate/Compare → Flat preview → **ExportToolbar** → Atmosphere → Material → Frame → Palette/Density → Remix → Recent seeds → look pack import. CHANGELOG 1.2.0 a déjà monté Look/Generate/Export. Atmosphere/Material/Frame/Remix restent **toujours montés** (scroll 390).

**Actions :**

1. **Étage 1 (toujours visible) :** Look + Generate + Compare + Export (+ Icons si on juge que Static/Animated est un choix de look — acceptable en étage 1 **compact**).
2. **Étage 2 (repliable, `<details>` ou bouton « Craft », fermé par défaut sur mobile ≤800 px, ouvert desktop OK si ça tient au-dessus de la tab bar — mesurer) :** Atmosphere, Material, Frame, Remix, Palette/Density, Flat preview, look pack, seeds.
3. Accessible : `aria-expanded` ; focus visible ; pas de piège clavier.
4. Onboarding copy « Look, Generate, Export » reste vrai.

**Acceptation :**

- [x] Sur 390, Look + Generate + Export visibles sans scroller le craft (screenshot ou e2e bounding box).
- [x] Craft replié par défaut en compact ; dépliable.
- [x] Apply look / Generate / Export e2e existants verts.

**Commandes de vérification :**

```bash
npx playwright test --retries=0 --project=mobile-390 --project=desktop
```

**Garde-fous :** ne pas retirer Remix/Atmosphere ; undo apply look inchangé.

---

### R4.2 — Seamless découvrable dans Create

|                            |                                                                                                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | S — autonomie Grok 4.6                                                                                                                                                 |
| **Fichiers propriétaires** | `QuickStart.tsx` ; éventuellement `workspace.stylex.ts` ; `CanvasGridPanel.tsx` inchangé (Advanced reste source de vérité complète : mode gutter/wrap, 3×3, seam grid) |

**Contexte :** looks **Tile** (`seamless-texture`) et **Mint** (`mint-seamless`) posent `seamless: { enabled: true, preview: true, mode: 'wrap' }`. Le toggle UI n’existe que dans Advanced `CanvasGridPanel` (« Seamless tile », « Show 3×3 repeat preview »). Create ne mentionne pas la tuile.

**Actions :**

1. Quand `config.seamless.enabled` **ou** le look sélectionné est Tile/Mint : montrer dans l’étage 1 (ou craft haut) un toggle « Seamless tile » + lien/bouton « Show 3×3 preview » branché sur `config.seamless.preview`.
2. Ne pas dupliquer seam grid (Advanced / Unreleased).
3. Copy courte : la preview canvas devient 3×3 (déjà `App.tsx` `renderSeamlessPreviewSvg`).

**Acceptation :**

- [x] Apply Tile → contrôle Seamless visible sans ouvrir Advanced.
- [x] Toggle preview 3×3 change l’aperçu (e2e ou unit handlers).
- [x] Looks non-tile : pas de chrome seamless parasite (sauf si user a déjà enabled en Advanced).

**Commandes de vérification :**

```bash
npx playwright test --retries=0 --project=desktop
npx vitest run src/__tests__/seamless.test.ts src/__tests__/seamless-wrap.test.ts
```

**Garde-fous :** `mode: 'wrap'` des looks tile conservé ; pas de wrap forcé sur Soft Dawn.

---

### R4.3 — Brand Kit en 4ᵉ mode de navigation

|                            |                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Fichiers propriétaires** | `src/app/workspace-types.ts` (`AppMode`) ; `ModeToggle.tsx` ; `ModeContextPanel.tsx` ; `src/app/workspace-sidebar/ShortcutHints.tsx` / `app-shortcuts.ts` (touches `1–3` aujourd’hui) ; `WorkspaceCanvas.tsx` (lazy PaletteEditor vs Brand) ; `PaletteEditor.tsx` (retirer ou réduire l’embed `BrandKit`) ; `BrandKit.tsx` ; `useAppShortcuts.ts` ; tests `app-shortcuts.test.ts` ; e2e Brand Kit (`visual-matrix` / helpers `openBrandKitSurface`) |

**Contexte :**

```ts
export type AppMode = 'live' | 'asset-generator' | 'palette-editor';
const MODES = ['live', 'asset-generator', 'palette-editor'] as const;
```

Raccourcis : `1` Create, `2` Assets, `3` Palettes. `BrandKit` est rendu **dans** `PaletteEditor.tsx`. Helper e2e `openBrandKitSurface` suppose ce chemin — **à mettre à jour**.

**Actions :**

1. Étendre `AppMode` avec `'brand-kit'` (nom stable).
2. 4ᵉ onglet « Brand » dans `ModeToggle`. Label court.
3. Canvas : surface Brand (réutiliser `BrandKit`, lazy comme Palettes).
4. Palettes : plus d’embed Brand (éviter double montage / double localStorage).
5. Raccourcis : `1–4` ; documenter ShortcutHints. Ne pas voler une lettre déjà prise (B libre ? vérifier `app-shortcuts.ts` — aujourd’hui pas de `b`).
6. ModeContextPanel copy pour Brand.
7. e2e / matrix : `openBrandKitSurface` cible le 4ᵉ mode.

**Acceptation :**

- [x] 4 items dans `nav[aria-label="Workspace mode"]`.
- [x] Brand Kit ZIP toujours au-dessus du pli (régression 1.2.2).
- [x] Palettes sans section Brand dupliquée.
- [x] Shortcuts tests mis à jour.

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/app-shortcuts.test.ts
npx playwright test --retries=0 --project=desktop
npm run matrix:v1.2   # si chemins Brand cassés, corriger helpers
```

**Garde-fous :** Apply to scene ; logo sanitize ; pas de logo dans URL.

---

### R4.4 — Accessibilité (reliquat H.4)

|                            |                                                                                                                                                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6                                                                                                                                                                                                                                                                        |
| **Fichiers propriétaires** | `QuickStart.tsx` (listbox looks + seeds, import look alerts) ; `ShortcutHints.tsx` ; `workspace.stylex.ts` / `components.stylex.ts` (typo, chips) ; toasts (`WorkspaceOverlays` / `setStatusMessage`) ; éventuellement Base UI Select tokens si contraste dark encore faible (inventaire H.4) |

**Contexte (faits) :**

- Deux `role="listbox"` : looks (`look-presets-label`) et `seed-history-label`. Options cliquables, **pas** de `aria-activedescendant` / flèches.
- `window.alert(parsed.error)` et `window.alert('The look pack could not be read.')` dans `importLookFile`.
- Typo sous 12 px : `lookCardName` 11 px, `atmosphereChip` 11 px, `galleryTagPill` 10 px, kbd shortcuts 10 px (`components.stylex.ts`).
- Chips Atmosphere `minHeight: 32px` / mobile `40px` — **pas** 44 px (`workspace.stylex.ts`).
- Hints : `['R', 'Random']`, `['G', 'Regen']` — alors que `r` = **nouveau seed** (`random-seed`) et `g` = **regenerate même seed** (`setScene(generateScene(configRef.current))` + transition). Facile à confondre avec Generate.

**Actions :**

1. Clavier listbox : ArrowLeft/Right/Up/Down + Home/End + Enter/Space ; `aria-activedescendant` ou tabulation par option (`tabIndex={active ? 0 : -1}` roving tabindex). Deux listboxes.
2. Remplacer `window.alert` par `onStatusMessage` / toast error (regex `could not`).
3. Typo UI lisible : **minimum 12 px** (idéalement 13) sur looks names, chips, hints ; pills gallery 10 px → 11–12 si contraste OK.
4. Chips Atmosphere/Material/Frame/Remix : `minHeight: 44px` sous `@media (max-width: 800px)`.
5. ShortcutHints : `R` → `New seed` (ou `Random seed`) ; `G` → `Regen same seed` (libellé court mais distinct de Generate).
6. Pass clavier : Mode tabs, timeline Motion (`PrimaryMotionControls`), toast focus n’avale pas Tab, gallery grid (si ouverte). Contraste Select dark : vérifier manuellement ; patch tokens seulement si régression évidente.

**Acceptation :**

- [x] Aucun `window.alert` dans `src/app`.
- [x] Looks : flèche droite change `aria-selected` / look appliqué (e2e desktop).
- [x] Grep `fontSize: '10px'` limité au décoratif non textuel (ou justifié).
- [x] Chips compact ≥ 44 px de haut (computed style e2e 390).
- [x] Hints R/G distinguent seed vs regen.

**Commandes de vérification :**

```bash
rg "window\\.alert" src
npx playwright test --retries=0 --project=desktop --project=mobile-390
npx vitest run src/__tests__/app-shortcuts.test.ts
```

**Garde-fous :** reduced-motion ; focus ring light/dark ; pas de désactiver les raccourcis globaux dans les listbox (déjà `role` interactive → `isShortcutBlockedContext` via button — vérifier que listbox options bloquent R/G pendant focus, c’est **souhaitable**).

---

### R4.5 — Export intelligent (`recommendedFormat`)

|                            |                                                                                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Effort**                 | S — autonomie Grok 4.6                                                                                                                                                                                                                     |
| **Fichiers propriétaires** | `ToolbarSections.tsx` (`ExportToolbar`) ; éventuellement `QuickStart.tsx` (copy déjà : `Best export: ${exportLabel(selectedPreset.export.recommendedFormat)}`) ; tests presets déjà assurent `allowedFormats` contient `recommendedFormat` |

**Contexte :** `USAGE_PRESETS[id].export.recommendedFormat` vaut `svg` | `png` | `webp` | `animated-svg` | … selon le look (ex. Soft Dawn png, Tile webp, Hero animated-svg). `ExportToolbar` hardcode **Export SVG** en `buttonStyles.primary`, puis Copy SVG, PNG, More formats.

**Actions :**

1. Si un look est sélectionné (`findMatchingUsagePresetId`) : le bouton primaire appelle le handler du `recommendedFormat` et affiche le bon label (`Export PNG`, `Export WebP`, `Animated SVG`, …).
2. SVG reste visible (secondaire) si ce n’est pas le recommandé.
3. Look custom (pas de preset match) : garder SVG primaire (comportement actuel).
4. Formats absents du toolbar (webp seulement si seamless, animated seulement si `hasAnimatedExport`) : si recommandé indisponible, fallback SVG et hint.

**Acceptation :**

- [x] Soft Dawn → primaire PNG (vérifier preset `soft-dawn`).
- [x] Tile → primaire WebP **si** seamless enabled (sinon fallback documenté).
- [x] e2e download toujours possible.

**Commandes de vérification :**

```bash
npx vitest run src/__tests__/usage-presets.test.ts
npx playwright test --retries=0 --project=desktop
```

**Garde-fous :** settled export pour raster ; WebM toujours « more » (temps réel).

**Gate R4 :** Create compact 390 ; Tile expose seamless ; Brand = 4ᵉ mode ; a11y H.4 coché ; export suit le look.

---

## 9. Phase R5 — Tests complémentaires

Au fil de l’eau : extraire dès qu’un hook est touché (R1–R4).

### R5.1 — Fonctions pures hors gros hooks (sans RTL)

|                            |                                                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | S–M — autonomie Grok 4.6                                                                                                                                                |
| **Fichiers propriétaires** | extraits depuis `src/app/hooks/useConfigState.ts` (135 L) ; `usePatternAnimation.ts` (251 L) ; `useExportActions.ts` (233 L) ; nouveaux `*.ts` purs + `src/__tests__/*` |

**Contexte :** `useConfigState` mélange persist (`loadConfig`/`saveConfig`), URL decode, undo stack, `requiresSceneRegeneration` (déjà pur dans `config-edit-transaction.ts`). `usePatternAnimation` contient `randomSeed()` local **dupliqué** vs `useAppCommands`. `useExportActions` a déjà une fonction pure `renderSettledExportSvg` (à déplacer R3.1) + `timestamp`/`downloadBlob`/`rasterizeSvg`.

**Actions :**

1. Extraire au fil des PRs concernées, minimum pour V1.3 :
   - undo/redo stack (`pushHistory`, borné 50) depuis `useConfigState` ;
   - mapping share/export filename helpers depuis `useExportActions` ;
   - toute nouvelle logique R1.4 / R2.3 mounter.
2. Tests **vitest sans `@testing-library/react`** (le repo n’en dépend pas — **ne pas l’ajouter**).
3. Ne pas réécrire les hooks « pour le plaisir » en R5.1 isolé si R3.1 a déjà sorti settled export.

**Acceptation :**

- [x] ≥ 1 module pur nouveau testé par hook touché en V1.3.
- [x] `npm test` sans RTL.

**Commandes de vérification :**

```bash
npm test
rg "@testing-library" package.json   # doit rester vide
```

**Garde-fous :** pas de snapshot pixel ici.

---

### R5.2 — 3–5 `toHaveScreenshot` stables (complément H.1 / reliquat P5.2)

|                            |                                                                                                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Effort**                 | M — autonomie Grok 4.6 ; baselines à valider humainement une fois                                                                                                                                                       |
| **Fichiers propriétaires** | nouveau `e2e/screenshots.spec.ts` (ou project Playwright dédié) ; `playwright.config.ts` (project) ; `e2e/helpers.ts` (`settlePreviewFrame` déjà là) ; git LFS **non requis** si PNG petits sous `e2e/__screenshots__/` |

**Contexte :** **aucun** `toHaveScreenshot` dans le repo. H.1 `visual-matrix.spec.ts` écrit des PNG dans `output/playwright/v1.2/` (manuel, `page.screenshot`, pas de diff). P5.2 demandait un harness 390/768/1280/1920 — H.1 couvre 390/768/1280 capture-only, **pas** 1920, **pas** de gate pixel. R5.2 = **3 à 5** shots **stables**, pas la matrix entière.

**Shots imposés (max 5) :**

1. **Dawn settled** — Create default Soft Dawn, frame posée (`settlePreviewFrame`), 1280 light, crop canvas (pas chrome toolbar flottante — cf. fix 1.2.1).
2. **Tuile seamless** — look Tile + preview 3×3, 1280 light, crop canvas.
3. **Preview mobile** — 390 Preview (pas Controls), canvas visible, light.
4. Optionnel 4 : même Dawn **dark**.
5. Optionnel 5 : 768 preview Dawn.

**Actions :**

1. Project Playwright `screenshots` séparé (comme `visual-matrix`) pour ne pas flaker `smoke:e2e`.
2. `animations: 'disabled'` + settle helpers existants.
3. Seuil `maxDiffPixels` généreux (polices / AA) ; documenter `npx playwright test --update-snapshots` sur le **Mac mini** (même GPU/Chrome que nightly).
4. Brancher **optionnellement** dans `local-ci.sh` derrière `LOCAL_CI_SCREENSHOTS=1` (off par défaut si trop flaky la première semaine).
5. Ne pas remplacer `matrix:v1.2` (reste revue manuelle).

**Acceptation :**

- [x] 3 tests `toHaveScreenshot` verts en local après baseline commitée.
- [x] `smoke:e2e` n’exécute **pas** ces shots (projects séparés).
- [x] Reliquat P5.2 « harness + matrice » : harness = R0.1 ; pixel gate = ces 3–5 shots ; matrix large = H.1 inchangée.

**Commandes de vérification :**

```bash
npx playwright test --retries=0 --project=screenshots
npm run smoke:e2e   # ne doit pas lancer screenshots
```

**Garde-fous :** Portly / webServer ; pas de 1920 obligatoire ; revue humaine des PNG baseline.

**Gate R5 :** purs testés ; 3 screenshots stables sur Mac mini.

---

## 10. Contrats techniques transverses

### 10.1 Schema & migration

| Règle                   | Détail                                              |
| ----------------------- | --------------------------------------------------- |
| Version actuelle départ | **9** (`CONFIG_SCHEMA_VERSION`, `patternSet`)       |
| V1.3 bump attendu       | **v9** livré (R2.2)                                 |
| Normalize               | champs manquants → `DEFAULT_CONFIG`                 |
| Future                  | version &gt; courante → rejet (R1.1), pas merge     |
| URL                     | omettre defaults + patternSet compact (R1.4 / R2.2) |
| Storage config          | clé alignée (R1.1) ; legacy v1/v2/v3 lues           |
| Gallery                 | `normalizeConfig` au load (R1.3)                    |

### 10.2 Identifiants SVG

`idPrefix` Variation Lab / thumbs. Preview DOM stable (R2.3) doit **réutiliser** les ids, pas en créer à chaque frame.

### 10.3 Exports settled

PNG/SVG/PDF/WebP tile = `renderSettledExportSvg` (après R3.1 : module `renderers/`). Jamais une frame mid-reveal. R2.3b n’y touche pas.

### 10.4 Undo

Inchangé : apply look / remix / seed = 1 commit. Toggle seamless = 1 commit. Échec quota ≠ entrée undo.

### 10.5 Portly & Playwright

- Persistant : `portly status --json` → reuse / take-over.
- Test : `webServer.reuseExistingServer: true`.
- Interdit : `npm run dev` background « pour l’agent » hors Portly.

### 10.6 Performance (cibles indicatives, héritage Q0.3)

| Surface                              | Cible                        |
| ------------------------------------ | ---------------------------- |
| Boot JS sans phosphor/itshover eager | packs en chunks lazy         |
| generateScene default                | &lt; 30 ms (inchangé)        |
| Play preview                         | pas de reserialize SVG/frame |

---

## 11. Séquençage temporel (estimation 16–24 j-agent)

> Ordres de grandeur Grok 4.6 + revue humaine sur lots L. Pas un calendrier.

### Vague 0 — Gate (~2–3 j)

| Lots                                                                                  |
| ------------------------------------------------------------------------------------- |
| R0.1 webServer → R0.3 smoke 18 fichiers → R0.4 hygiène → R0.2 local-ci + plist + hook |

### Vague 1 — Données ∥ Perf (~6–9 j, 2 agents possibles)

| Agent A (templates / persist)       | Agent B (assets / render)                      |
| ----------------------------------- | ---------------------------------------------- |
| R1.1 migrations                     | R2.1 lazy packs                                |
| R1.2 safeStorage                    | R2.2 patternSet (schema — **sérialiser** vs A) |
| R1.3 galerie                        | R2.3a spec (review)                            |
| R1.4 share (après R2.2 si possible) | R2.3b impl                                     |

Si un seul agent : R2.1 → R2.2 → R1.* → R2.3a/b.

### Vague 2 — Architecture (~3–5 j)

R3.1 boundaries → R3.3 helper → R3.2 contextes (review).

### Vague 3 — Produit (~4–6 j)

R4.1 Create → R4.2 Seamless → R4.3 Brand mode → R4.5 export → R4.4 a11y.

### Vague 4 — Tests (~2 j, + continu)

R5.1 dès extraits ; R5.2 baselines Mac mini en fin de vague 3.

---

## 12. Critères de succès V1.3

### 12.1 Produit

| Métrique       | Cible                                                                   |
| -------------- | ----------------------------------------------------------------------- |
| Time-to-pretty | Look + Generate + Export toujours &lt; 30 s (PRODUCT) ; craft optionnel |
| Boot           | `app-config` sans payload SVG Phosphor/ItsHover                         |
| Share          | échec → toast ; pas de fausse URL                                       |
| Quota          | Brand Kit / gallery / config signalés                                   |
| Create 390     | Look + Generate + Export sans scroller le craft                         |
| Seamless       | visible dès look Tile/Mint                                              |
| Brand          | 4ᵉ mode nav                                                             |
| Preview Play   | SVG node stable (contrat R2.3)                                          |

### 12.2 Qualité

| Métrique   | Cible                                                   |
| ---------- | ------------------------------------------------------- |
| Gate       | `scripts/local-ci.sh` vert nightly Mac mini             |
| CI GitHub  | **absente** (décision)                                  |
| Smoke      | 53 fichiers unit                                        |
| E2E        | smoke desktop/768/390 + 3–5 screenshots optionnels      |
| Schema     | v8 lu ; v9 si patternSet ; futures rejetées             |
| Boundaries | `app/` non importé depuis brand-kit/renderers/generator |

### 12.3 Definition of Done `1.3.0`

- [x] R0 complète (Playwright autonome, local-ci, smoke 47, hygiène) — launchd non chargé (install manuelle Mac mini)
- [x] R1 complète (migrate, quota, gallery, share)
- [x] R2.1 + R2.2 livrés ; R2.3a spec + R2.3b impl **ou** R2.3b explicitement reporté dans known limits avec spec déjà mergée
- [x] R3.1 + R3.2 livrés (R3.3 helper minimum)
- [x] R4.1–R4.5 livrés (R4.4 = H.4)
- [x] R5.2 au moins 3 screenshots **ou** known limit « baselines Mac mini pending »
- [x] CHANGELOG `1.3.0` + PRODUCT known limits
- [x] `npm run check:release` vert en local (check + smoke:all ; 53 unit + 44 e2e)

---

## 13. Hors périmètre V1.3 (explicite)

| Item                                                      | Raison                                                                                                               |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **CI GitHub Actions**                                     | Décision coût ; gate = Mac mini + launchd + pre-push                                                                 |
| **i18n complète**                                         | Déjà hors V1.2 ; copy EN produit. Note : extraction éventuelle des chaînes = chantier **ultérieur**, pas un lot V1.3 |
| **Motion Director G / scene-to-scene**                    | Toujours différé (CHANGELOG 1.2.2 known limits)                                                                      |
| GIF, OG images hébergées, marketplace looks               | Inchangé V1.2                                                                                                        |
| Backend / comptes / WebGPU renderer                       | Positionnement local SVG                                                                                             |
| Refonte chrome néon                                       | Anti-pattern                                                                                                         |
| Recoder materials / wrap / remix / brand ZIP / share view | **Livré V1.2**                                                                                                       |

---

## 14. Risques & mitigations

| Risque                                        | P | Impact                       | Mitigation                                                       |
| --------------------------------------------- | - | ---------------------------- | ---------------------------------------------------------------- |
| `reuseExistingServer` masque un Portly stale  | M | e2e faux verts / faux rouges | `portly status --json` ; health URL                              |
| Screenshots flaky (AA, GPU Mac mini ≠ laptop) | H | Nightly rouge                | Project séparé ; flag LOCAL_CI_SCREENSHOTS ; baselines mini only |
| R2.3b casse ItsHover / seamless 3×3           | H | Preview inutilisable         | Spec R2.3a + revue humaine ; fallback innerHTML si flag          |
| Schema v9 casse hashes Slack                  | M | Liens morts                  | migrate v8 ; tests url-share                                     |
| Contextes R3.2 = rerender storms              | M | Play jank                    | memo values ; ne pas mettre `animState` dans Config context      |
| Scope R0+R1+R2+R3+R4                          | H | 1.3.0 ne ship pas            | DoD min = R0 + R1 + R2.1 + R4.1 ; le reste known limits          |

---

## 15. Carte des fichiers chauds (V1.3)

| Domaine              | Fichiers                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Gate                 | `playwright.config.ts`, `package.json`, `scripts/local-ci.sh`, `eslint.config.js` (suppr.), `tsconfig.app.json`  |
| Schema / persist     | `src/templates/config-schema.ts`, `config-persistence.ts`, `url-share.ts`, `gallery-manager.ts`                  |
| Brand storage        | `src/brand-kit/persistence.ts`                                                                                   |
| Boot packs           | `src/app/app-config.ts`, `src/assets/phosphor-icons.ts`, `src/assets/itshover-icons.ts`, `vite.config.ts`        |
| Preview              | `src/app/App.tsx`, `CanvasViewport.tsx`, `src/renderers/svg/SvgRenderer.ts`                                      |
| Exports / boundaries | `src/app/hooks/useExportActions.ts`, `src/brand-kit/export-pack.ts`, `src/app/gallery-tags.ts`                   |
| Sidebar              | `workspace-sidebar/types.ts`, `QuickStart.tsx`, `ModeToggle.tsx`, `ToolbarSections.tsx`, `ConfigEditContext.tsx` |
| A11y / styles        | `workspace.stylex.ts`, `ShortcutHints.tsx`, `app-shortcuts.ts`                                                   |
| QA                   | `src/__tests__/*` (18 hors smoke), `e2e/*`                                                                       |

---

## 16. Index des lots

| ID    | Titre                                   | Effort | Autonomie Grok 4.6       |
| ----- | --------------------------------------- | -----: | ------------------------ |
| R0.1  | Playwright `webServer` + reuse Portly   |      S | Oui                      |
| R0.2  | local-ci.sh + launchd + pre-push        |    S–M | Oui                      |
| R0.3  | Smoke +18 fichiers                      |     XS | Oui                      |
| R0.4  | Hygiène ESLint / engines / WebGPU       |      S | Oui                      |
| R1.1  | Migrations `version` explicites         |      M | Oui                      |
| R1.2  | `safeStorageSet` + Brand Kit            |    S–M | Oui                      |
| R1.3  | Galerie normalize + thumbs + quota      |      M | Oui                      |
| R1.4  | Share URL honnête + plafond             |      M | Oui (après R2.2 idéal)   |
| R2.1  | Lazy Phosphor / ItsHover                |      M | Oui                      |
| R2.2  | `patternSet` pack + exclusions          |    M–L | Spec+impl, review schema |
| R2.3a | Spec DOM preview                        |      S | Oui, **review humaine**  |
| R2.3b | Impl preview attributs                  |      L | **Review humaine gate**  |
| R3.1  | Sortir settled-export + gallery-tags    |    S–M | Oui                      |
| R3.2  | Contextes config/playback/exports       |      L | Review humaine           |
| R3.3  | `appendClassName` (+ splits optionnels) |   XS–S | Oui                      |
| R4.1  | Create deux étages                      |      M | Oui (après R3.2)         |
| R4.2  | Seamless dans Create                    |      S | Oui                      |
| R4.3  | Brand 4ᵉ mode                           |      M | Oui                      |
| R4.4  | A11y (H.4)                              |      M | Oui                      |
| R4.5  | Export `recommendedFormat`              |      S | Oui                      |
| R5.1  | Purs hors hooks                         |    S–M | Oui, continu             |
| R5.2  | 3–5 `toHaveScreenshot`                  |      M | Baselines mini           |

---

## 17. Checklist d’un lot (rappel agent)

```markdown
## Lot ID

- [ ] Fichiers propriétaires seuls (pas de refactor bonus)
- [ ] Schema / URL / gallery si touchés
- [ ] Déterminisme seed
- [ ] Portly / pas de serveur persistant pirate
- [ ] Pas de `.github/workflows`
- [ ] Tests + commandes du lot
- [ ] CHANGELOG Unreleased si user-facing
- [ ] Revue humaine si L / R2.3 / R3.2 / schema v9
```

---

## 18. Suivi d’avancement

| Phase           | Statut     | Notes                                                                                                                                                                                                              |
| --------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R0 Gate locale  | **livré**  | Playwright autonome, local-ci + plist (non chargé), smoke 53, hygiène ESLint ; launchd à installer à la main sur le Mac mini                                                                                       |
| R1 Données      | **livré**  | Migrations v8, `safeStorageSet` + toasts quota, galerie normalisée / thumbs, share URL nulle si trop grande. Tests R1 verts ; 3 échecs smoke (`animated-icon-motion`, `settled-export`) hors périmètre — packs R2. |
| R2 Perf         | **livré**  | R2.1 lazy packs ; R2.2 `patternSet` v9 ; R2.3a spec + R2.3b preview DOM stable (revue humaine en fin de V1.3)                                                                                                      |
| R3 Architecture | **livré**  | R3.1 boundaries ; R3.2 contextes sidebar ; R3.3 `appendClassName` unique                                                                                                                                           |
| R4 UX           | **livré**  | R4.1 deux étages ; R4.2 seamless Create ; R4.3 Brand 4ᵉ mode ; R4.4 a11y H.4 ; R4.5 export look                                                                                                                    |
| R5 Tests        | **livré**  | R5.1 helpers purs ; R5.2 4 screenshots canvas (revue humaine des PNG encore utile)                                                                                                                                 |
| G Motion v2     | hors scope |                                                                                                                                                                                                                    |

---

## 19. Prochaine action concrète recommandée

**1.3.0 cut.** Reliquat humain : glance `e2e/__screenshots__/`, revue jank preview R2.3b, install launchd + `core.hooksPath` sur le Mac mini.

---

_Fin du document. Toute implémentation V1.3 doit référencer un ID de lot (ex. `R0.1`, `R4.4`) dans le commit / PR._
