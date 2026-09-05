# Audit Pattern Creator — 5 septembre 2026

L’app dispose déjà d’un socle créatif riche : génération reproductible, comparaison, palettes, animation, SVG, galerie et Brand Kit. Le prochain gain vient surtout de la fiabilité des créations et de la continuité du parcours. Les fonctionnalités présentes sont plus nombreuses que celles qu’un nouvel utilisateur peut facilement découvrir.

Cet audit porte sur l’état courant du workspace, y compris les modifications préexistantes. Aucun fichier applicatif n’a été modifié. Les ajouts de cet audit sont les captures, les exports de preuve, ce rapport et cinq reproductions isolées dans ce dossier.

## Méthode et résultats

- Parcours réels dans le navigateur intégré : Create, export SVG, comparaison, palettes, Brand Kit, assets, galerie et mobile.
- Captures nouvelles à 1280×800 et 390×844, enregistrées et inspectées. Aucune ancienne capture utilisée comme preuve.
- `npm run check` via Portly : compilation, **332 tests dans 57 fichiers**, lint et formatage réussis.
- Cinq tests isolés reproduisent les défauts B1, B2, B3, B5 et B6. Ils affirment volontairement le comportement défectueux actuel : leur réussite confirme la reproduction, elle ne signifie pas que le problème est corrigé.
- Deux SVG obtenus par le bouton Copy SVG, sauvegardés et analysés comme XML : mêmes dimensions 1920×1080, effets différents avec Flat preview.
- Console du parcours : aucun message de niveau erreur capturé ; un avertissement Base UI signale le mélange transitions/animations CSS sur un panneau dépliable.
- Limites : pas de test utilisateurs, de lecteur d’écran, de Safari/Firefox, de thème sombre, de mouvement réduit, de grand écran 1920 ou de tablette 768 dans cette session. La suite E2E existante n’a pas été exécutée. Les fichiers PNG/PDF/WebM/ZIP finaux n’ont pas été validés de bout en bout. L’audit ne certifie pas la conformité WCAG ni l’ensemble des imports ou exports.

## Bugs à corriger

P1 : risque sur la conservation, la fidélité ou l’ouverture des créations. P2 : défaut fonctionnel ou obstacle de parcours à corriger ensuite. Effort relatif : S = changement ciblé ; M = plusieurs composants ou formats ; L = évolution structurante, migrations comprises.

### B1 — P1 — La 25e sauvegarde efface silencieusement la plus ancienne · S/M

**Reproduction :** enregistrer 25 créations distinctes. Les 25 appels annoncent une réussite ; la galerie ne conserve que les 24 dernières. Le premier enregistrement a disparu.

**Cause :** `saveSnapshot` applique `[snap, ...gallery].slice(0, MAX_SNAPSHOTS)` sans avertissement, choix utilisateur ni corbeille. `restoreSnapshot` utilise aussi cette troncature.

**Correction :** refuser une nouvelle sauvegarde avec une explication et proposer libération/export, ou supprimer ce plafond fonctionnel en gérant la capacité de stockage. Ne jamais évincer silencieusement une création enregistrée.

**Preuve :** reproduction B1 ; [gallery-manager.ts](/Volumes/Dev/Code/Pattern_creator/src/templates/gallery-manager.ts:122). Étape 7 pour le contexte de sauvegarde ; le seuil est vérifié en mémoire, pas par 25 clics dans l’interface.

### B2 — P1 — Un lien partagé ne transporte pas les couleurs d’une palette personnelle · M

**Reproduction :** créer une palette avec le fond `#123456`, partager la composition puis décoder le lien dans un environnement sans cette palette. La couleur n’est pas présente dans le contenu du lien ; la résolution de palette utilise un repli intégré.

**Impact :** le destinataire voit une composition aux mauvaises couleurs. Les couleurs d’un Brand Kit appliquées à une palette personnelle sont également concernées par cette dépendance locale.

**Correction :** embarquer une copie compacte des rôles de couleur dans le partage, ou afficher explicitement les dépendances manquantes et proposer un fichier projet autonome. Le choix actuel de ne pas partager les logos doit rester explicite et distinct.

**Preuve :** reproduction B2 ; [url-share.ts](/Volumes/Dev/Code/Pattern_creator/src/templates/url-share.ts:32), [palette-manager.ts](/Volumes/Dev/Code/Pattern_creator/src/palettes/palette-manager.ts:89). Étapes 2 et 4.

### B3 — P1 — Un look JSON invalide passe la validation et fait échouer le rendu · M

**Reproduction :** partir d’un pack Dawn valide et remplacer `patch.visualDepth` par `{}`. `parseLookPack` annonce `ok: true`, `applyLookPack` l’applique, puis `renderSettledExportSvg` lève une exception.

**Cause :** le parseur vérifie surtout la présence de quelques objets de premier niveau et convertit la structure en type TypeScript sans valider les valeurs imbriquées. Le parcours d’import transmet ensuite directement le résultat à `commitConfig`, qui le sauvegarde.

**Correction :** valider les objets imbriqués, énumérations et limites numériques ; normaliser la configuration candidate ; vérifier qu’elle peut être rendue avant de remplacer ou sauvegarder l’état actif. Conserver la dernière configuration valide et fournir un message d’import précis.

**Preuve :** reproduction B3 ; [look-import.ts](/Volumes/Dev/Code/Pattern_creator/src/app/look-import.ts:34), [QuickStart.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/workspace-sidebar/QuickStart.tsx:179). L’exception est confirmée par exécution isolée ; un écran blanc n’a pas été provoqué dans le navigateur de l’audit.

### B4 — P2 — WebM disparaît pour le look Hero ; WebP est annoncé hors du mode qui le propose · S

**Reproduction confirmée dans l’interface :** choisir Hero, puis More formats. Le menu affiche PDF, JSON et Copy link. WebM est absent alors que le look est animé.

**Cause :** WebM est dans le même bloc conditionnel que le deuxième bouton Animated SVG. Dès que le SVG animé devient l’export principal, tout ce bloc est masqué. Par lecture du code, Social et Story recommandent aussi WebP, alors que l’accès WebP dépend de `seamless.enabled`.

**Correction :** construire les formats disponibles indépendamment du format mis en avant ; chaque format supporté doit rester accessible. Afficher un état indisponible motivé quand le navigateur ne le prend pas en charge.

**Preuve :** étape 2 ; [ToolbarSections.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/workspace-sidebar/ToolbarSections.tsx:139).

### B5 — P2 — La normalisation empêche la saisie naturelle des palettes · S

**Reproduction interface :** dupliquer Monochrome, remplacer Canvas Background par `#` : le champ redevient immédiatement `#FFFFFF`. Saisir `Audit` dans Name : l’espace disparaît ; continuer avec `palette` donne `Auditpalette`.

**Cause :** chaque frappe est persistée et normalisée, puis le formulaire est reconstruit à partir de cette valeur.

**Correction :** garder un brouillon de texte local ; valider à la perte de focus ou à Entrée. Afficher l’erreur sans détruire ce que l’utilisateur est en train de taper. N’appliquer `trim()` qu’à la validation.

**Preuve :** étape 4 et reproduction B5 ; [PaletteEditor.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/PaletteEditor.tsx:71), [palette-manager.ts](/Volumes/Dev/Code/Pattern_creator/src/palettes/palette-manager.ts:36).

### B6 — P1 — Une sauvegarde ne fige pas la palette de la création · M

**Reproduction :** sauvegarder une composition utilisant une palette personnelle avec le fond `#123456`, puis modifier cette palette en `#abcdef`. Recharger la configuration du snapshot : sa palette se résout désormais en `#abcdef`.

**Cause :** la galerie stocke un SVG mais recharge seulement `snapshot.config`, dont la palette est un identifiant mutable. Le générateur reprend la version actuelle de la palette.

**Correction :** stocker un état autonome et versionné : configuration, copie de palette et dépendances de rendu. Définir séparément l’action volontaire « actualiser avec la palette actuelle ».

**Preuve :** reproduction B6 ; [useAppCommands.ts](/Volumes/Dev/Code/Pattern_creator/src/app/hooks/useAppCommands.ts:50), [gallery-manager.ts](/Volumes/Dev/Code/Pattern_creator/src/templates/gallery-manager.ts:117). Étapes 4 et 7.

### B7 — P2 — Flat preview modifie aussi l’export et perd sa restauration après navigation · M

**Reproduction interface :** Hero → Copy SVG → Flat preview → Copy SVG. Le texte affirme que l’export garde le look complet, mais le fichier change : 113 049 caractères avec effets contre 107 293 sans eux. Le second SVG n’a plus `bg-material`, `mask-overlay-grad` ni `gradient-overlay`.

**Deuxième reproduction :** Flat preview → Compare variants → Back to canvas → Craft. Le bouton est redevenu Flat preview, tandis qu’Atmosphere, Material et Frame restent sur None. La copie permettant de restaurer le look a disparu au démontage de QuickStart. Undo demeure une récupération possible dans la session.

**Correction :** appliquer l’aperçu sans effets à une configuration dérivée uniquement pour le canvas, sans toucher à l’état du document, aux sauvegardes ni aux exports.

**Preuve :** étape 10 ; `hero-export-full.svg` et `hero-export-flat.svg` dans ce dossier ; [QuickStart.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/workspace-sidebar/QuickStart.tsx:154), [useExportActions.ts](/Volumes/Dev/Code/Pattern_creator/src/app/hooks/useExportActions.ts:66).

### B8 — P2 — Une composition standard est remplacée par « Preview » dans la galerie · M

**Reproduction interface :** sauvegarder une composition Hero normale. La vignette devient un rectangle noir portant Preview ; on ne peut plus reconnaître son travail.

**Cause :** la « compression » supprime des espaces puis des définitions SVG ; au-delà de 24 000 caractères, elle renvoie une miniature générique. Supprimer les définitions peut aussi laisser des références sans cible dans la branche intermédiaire, risque identifié par lecture du code.

**Correction :** produire une vraie miniature raster de taille fixe, en conservant le document vectoriel et sa configuration séparément. Ne pas supprimer les définitions nécessaires au rendu pour gagner de la place.

**Preuve :** étape 7 ; [gallery-manager.ts](/Volumes/Dev/Code/Pattern_creator/src/templates/gallery-manager.ts:43).

### B9 — P2 — Le survol de l’onglet actif devient peu lisible en thème clair · S

**Reproduction :** sélectionner Assets et laisser le pointeur sur l’onglet actif. Couleurs calculées : texte `rgb(24,24,27)`, fond `rgb(63,63,70)`, soit **1,70:1**.

**Cause :** le style actif surcharge le fond au survol mais hérite de la couleur de texte du survol générique.

**Correction :** définir la couleur de texte de l’état actif au survol ; vérifier aussi focus et thème sombre. Le texte ordinaire nécessite 4,5:1, y compris au survol, selon le [W3C, contraste minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).

**Preuve :** étape 6 et couleurs calculées du DOM ; [components.stylex.ts](/Volumes/Dev/Code/Pattern_creator/src/styles/components.stylex.ts:1188).

### B10 — P2 — Les ancres mobiles cachent le début du panneau visé · S

**Reproduction :** à 390×844, ouvrir Controls puis cliquer Look dans le parcours fixe. La liste des looks commence à y=156 tandis que la navigation de mode finit à y=176 ; le début des options reste sous l’en-tête. La marge d’ancrage est fixée à 132 px alors que l’en-tête varie.

**Correction :** calculer la marge à partir de la hauteur de l’en-tête, ou séparer physiquement l’en-tête et le conteneur défilant. Préserver le focus sans provoquer un deuxième repositionnement.

**Preuve :** étape 9 ; [workspace.stylex.ts](/Volumes/Dev/Code/Pattern_creator/src/styles/workspace.stylex.ts:177), [JourneyTrail.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/workspace-sidebar/JourneyTrail.tsx:33).

## Améliorations UX/UI recommandées

1. **Rendre Generate, Save et Export accessibles en permanence.** À la première visite desktop, l’aide, deux groupes Still/Live et Instant/Stagger, puis les looks repoussent Export sous le premier écran. Garder une barre d’actions stable ; l’inspecteur peut ensuite contenir les réglages. Étapes 1, 7 et 8.
2. **Montrer les looks avec de vraies miniatures.** Les petits dégradés actuels décrivent mal les grilles, formats et mouvements. Dawn promet une ambiance pastel mais conserve la palette Monochrome initiale : le comportement de conservation est volontaire, mais sa présentation peut surprendre. Une miniature de composition et des indications « format / mouvement / couleurs conservées » seraient plus parlantes. Étape 1.
3. **Garder la composition visible pendant l’édition des couleurs et du Brand Kit.** Les modes actuels remplacent le canvas par un formulaire et réservent un grand panneau droit à une explication et un bouton de retour. Mettre les réglages à côté d’un aperçu réel, avec un sélecteur de format dans Brand. Étapes 4 et 5.
4. **Sur mobile, rapprocher aperçu et actions.** La vue Preview présente surtout la composition, les contrôles de zoom et beaucoup de vide pour le format paysage. Generate et Export sont ailleurs. Ajouter ces actions sous le canvas et ouvrir les réglages dans un panneau avec un petit aperçu persistant. Étapes 8 et 9.
5. **Clarifier les objets du produit.** Saved ouvre Gallery ; Templates sont dans Advanced ; look pack JSON et scene JSON désignent des contenus différents. Présenter clairement « mes compositions », « styles réutilisables » et « fichiers d’export », chacun avec une description courte. Étapes 1, 2 et 7.
6. **Unifier l’export dans un panneau lisible.** Un bouton Export ouvrant format, dimensions réelles, échelle 1×/2×, animation et progression serait plus prévisible que des boutons dont le format principal change. Le raster est actuellement produit à 2× dans le code ; afficher les dimensions du fichier avant de lancer l’export. Étape 2.
7. **Rassembler la lecture d’animation.** Preview, Play, Repeat, Slideshow, Reveal/Hold/Loop, Keep moving, Replay et Test transition se chevauchent dans la même colonne. Un transport central et deux sections « Apparition » et « Mouvement continu » rendraient les relations plus compréhensibles. Étapes 1 et 10.

## Accessibilité : constats supplémentaires

- Les éléments principaux sont nommés, la galerie devient un dialogue modal, et le comparateur place le focus sur son titre : bases utiles observées dans l’arbre accessible.
- **Liste des palettes :** après un clic sur Monochrome, ArrowDown laisse le focus sur Monochrome. Le rôle listbox implique une navigation interne aux flèches ; compléter cette interaction ou employer une structure de boutons adaptée. [Modèle listbox du W3C](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/).
- **Libellés vocaux :** Generate est exposé comme Jump to the seed action, Export comme Jump to formats, More comme Jump to advanced. Le nom accessible ne contient pas le texte visible. Conserver ce texte dans le nom, par exemple Generate — jump to generation. [W3C, Label in Name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html).
- Le contraste B9 et le masquage B10 sont confirmés ; la navigation clavier complète, les annonces de lecteurs d’écran et tous les états de focus restent à tester. Aucune conclusion de conformité globale.

## Fonctionnalités à ajouter, par valeur attendue

| Ordre | Fonctionnalité                                                 | Valeur pour l’utilisateur                                                                                                                                                                                | Effort |
| ----- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1     | **Fichier projet autonome + restauration automatique**         | Reprendre exactement une création sur un autre navigateur avec palette, motifs importés et paramètres ; proposer explicitement l’inclusion du logo. Unifier sauvegarde, import et export de projet.      | L      |
| 2     | **Verrouiller ce qu’on aime avant de générer**                 | Garder format, palette, placement ou sélection de motifs ; ne varier que les paramètres choisis. Le verrouillage de champs existe partiellement côté presets, mais le parcours Generate ne l’expose pas. | M      |
| 3     | **Planche de variantes avec favoris et historique persistant** | Étendre le comparateur existant : conserver plusieurs candidats, les renommer, les retrouver et les exporter ensemble. Éviter de refaire une fonctionnalité de comparaison déjà présente.                | M      |
| 4     | **Édition légère par cellule**                                 | Épingler un motif réussi, remplacer ou faire tourner un seul élément sans changer toute la composition. Garder la génération comme point de départ.                                                      | L      |
| 5     | **Aperçu dans un contexte d’usage**                            | Voir le pattern comme hero avec zone de texte, carte sociale ou fond répétitif, en réutilisant les formats et exports Brand déjà existants.                                                              | M      |

Ces priorités sont des hypothèses produit issues du parcours et du code ; elles n’ont pas été validées par des utilisateurs. Je ne recommande pas d’ajouter comptes, collaboration temps réel ou génération IA avant de fiabiliser les créations locales.

## Ordre de mise en œuvre

1. **Confiance :** B1, B2, B3 et B6. Empêcher pertes et mutations involontaires ; définir le contenu autonome d’une création.
2. **Correction des parcours :** B4, B5, B7, B8, B9 et B10, puis clavier et noms accessibles.
3. **Simplification UX :** actions persistantes, édition avec aperçu, regroupement de l’animation, export explicite et mobile.
4. **Extension créative :** verrouillage de paramètres, favoris persistants puis édition par cellule.

Critères de réussite proposés : aucune création supprimée silencieusement ; reprise identique après changement de navigateur ; export conforme à ce que promet l’interface ; premier export réalisé en moins de 30 secondes lors d’un test utilisateurs ; actions essentielles disponibles depuis l’aperçu mobile.

## Parcours capturé

### 1 — Create, première visite · fonctionnel, hiérarchie à simplifier

L’aperçu est grand et les options de démarrage existent. Le panneau cumule plusieurs navigations et repousse Export sous le premier écran.

![1 — Create desktop](01-create-desktop.jpg)

### 2 — Export Hero · défaut confirmé

Le SVG statique peut être copié et son XML est valide. WebM manque dans More formats pour ce look animé.

![2 — Menu d’export Hero](02-export-hero-no-webm.jpg)

### 3 — Comparaison · parcours réussi

Les quatre variantes sont lisibles ; choisir B applique sa seed et ramène au canvas avec confirmation. L’export groupé n’a pas été déclenché.

![3 — Comparateur](03-compare.jpg)

### 4 — Palettes · saisie et continuité à corriger

Les rôles et l’explication de duplication sont présents. Le canvas disparaît et la saisie des champs est normalisée trop tôt.

![4 — Palettes](04-palettes.jpg)

### 5 — Brand Kit · création réussie, aperçu manquant

La création depuis une palette fonctionne ; formats et commandes de pack sont visibles. La surface ne montre pas la composition ou le résultat des formats pendant les réglages.

![5 — Brand Kit](05-brand.jpg)

### 6 — Assets · recherche réussie, contraste à corriger

Les 16 assets sont explorables. Une recherche sans résultat désactive l’export et fournit Clear search. L’onglet actif devient sombre sur sombre au survol.

![6 — Assets](06-assets.jpg)

### 7 — Galerie · sauvegarde réussie, miniature défaillante

La création d’essai est enregistrée et nommée ; sa miniature est remplacée par Preview. Les défauts de capacité et d’autonomie sont confirmés séparément par les reproductions.

![7 — Galerie](07-gallery.jpg)

### 8 — Mobile Preview · affichage réussi, actions éloignées

La composition tient dans l’écran. La génération et l’export demandent de quitter cette vue ; une grande part de l’espace disponible n’aide pas à agir.

![8 — Aperçu mobile](08-mobile-preview.jpg)

### 9 — Mobile Controls · génération réussie, ancrage défaillant

Generate ramène à l’aperçu et change la seed. L’ancre Look laisse les premières cartes partiellement sous l’en-tête fixe.

![9 — Contrôles mobile](09-mobile-controls.jpg)

### 10 — Flat preview · promesse d’export incorrecte

Le texte promet de garder le look complet à l’export. Les deux SVG réellement copiés démontrent la suppression des effets ; le passage par Compare fait aussi perdre Show full look.

![10 — Aperçu sans effets](10-flat-preview.jpg)

## Rejouer les preuves

Les tests isolés utilisent un stockage en mémoire ; ils ne touchent pas les créations du navigateur. Depuis la racine du projet, via Portly :

```sh
audit_job=$(portly temp 'npx vitest run --config output/audit-2026-09-05/vitest.config.ts' --name 'Pattern Creator audit reproductions' --path /Volumes/Dev/Code/Pattern_creator --timeout 5m)
portly wait "$audit_job"
```

Voir aussi [checks.txt](checks.txt), [reproductions.test.ts](reproductions.test.ts), [SVG complet](hero-export-full.svg) et [SVG Flat preview](hero-export-flat.svg).
