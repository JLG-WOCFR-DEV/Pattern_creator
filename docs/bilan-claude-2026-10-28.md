# Bilan de Pattern Creator pour Claude

Audit du 28 octobre 2026 sur `/Volumes/Dev/Code/Pattern_creator`, branche `main`, commit de base `18e753e`, avec les changements locaux présents au début de l’audit. Version du paquet : **1.3.0**. Schéma réel : **11**.

**Le socle fonctionne et les tests unitaires passent, mais le chantier Pixel Motion introduit une régression de l’export MP4 classique et des incohérences de conservation des données.** Corriger ces deux points avant de considérer cet état comme publiable. Aucun correctif applicatif n’a été appliqué pendant cet audit.

## État de l’application

Pattern Creator est un studio local de compositions SVG reproductibles à partir d’une seed. Il dispose déjà de directions visuelles, palettes, catalogues d’icônes, édition de cellules, verrous de génération, comparaison de variantes, galerie, projets portables, partage par URL, répétition seamless et Brand Kit. Les exports couvrent SVG, PNG, WebP, PDF par impression, JSON de projet, SVG animé et vidéo.

La pile est React 19, TypeScript 7.1 beta, Vite 8, Base UI et StyleX. Le moteur sépare génération, rendu SVG, animation et persistance. Les exports raster, vidéo et lots utilisent des opérations Effect annulables. Le code reste essentiellement local au navigateur.

Le chantier en cours ajoute Tile cycle et Pixel Motion : dessin sur grille, groupes, états successifs, lecture et déplacement dans la séquence, ainsi qu’un MP4 H.264 à 1080p et 30 images/s. Plusieurs fichiers de ce chantier sont **non suivis par Git**, notamment l’éditeur, l’évaluateur, ses tests et le plan. Préserver ces fichiers et tous les changements existants avant toute intervention ; le commit de base seul ne représente pas l’app auditée.

## Résultats des vérifications

Environnement : macOS, Node **26.12.1**, dépendances déjà installées. La version compilée a été servie par Portly sur `http://127.0.0.1:3015`. Les tests navigateur utilisent Chrome, avec des tailles desktop, 1920, tablette 768 et mobile 390. Tablette et mobile sont des émulations Chromium.

| Vérification                                             | Résultat                                                                         |
| -------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Compilation TypeScript et build Vite                     | Réussite                                                                         |
| Tests unitaires existants                                | **488 réussis dans 70 fichiers**                                                 |
| Oxlint                                                   | Réussite                                                                         |
| Formatage dprint initial                                 | Réussite                                                                         |
| Matrice navigateur existante                             | **108 réussis, 3 en échec sur 111**, sans nouvelle tentative                     |
| Sondes supplémentaires de conservation et de coordonnées | **3 échecs reproductibles**, détaillés ci-dessous                                |
| Export MP4 Pixel Motion réel                             | H.264, **1920 × 1080, 6 secondes, 180 images, cadence constante de 30 images/s** |

Les parcours testés couvrent notamment génération, undo/redo, galerie, projets avec ressources embarquées, import invalide, récupération de brouillon, partage sans écrasement du brouillon destinataire, exports raster et lots, annulation, Brand Kit, clavier, reduced motion et Pixel Motion tactile. Le test MP4 décode aussi plusieurs images du fichier et vérifie qu’elles changent.

Les trois échecs navigateur concernent le même bug MP4 classique : téléchargement, annulation avec libération des ressources, et annulation pendant le chargement du module. Ils expirent sur le bouton **Download MP4 désactivé**, avant de pouvoir tester ces comportements. La matrice complète a duré environ 9,8 minutes. Les trois sondes supplémentaires ont été exécutées deux fois avec les mêmes échecs ; leur seconde exécution a pris 110 ms.

Preuves : [journal des contrôles](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/check.log), [journal navigateur](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/e2e.log), [journal des sondes](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/probes.log), [métadonnées du MP4](/Volumes/Dev/Code/Pattern_creator/output/playwright/pixel-studio/video-metadata.json).

Les baselines visuelles dédiées, Safari, Firefox et les appareils mobiles physiques n’ont pas été vérifiés. L’audit n’inclut pas de nouvelle installation des dépendances ni d’audit de sécurité. Les tests existants régénèrent certaines captures dans leurs dossiers de sortie habituels.

## Bugs confirmés et priorités

### P1 Export MP4 classique devenu inaccessible

**Impact :** une composition utilisant les animations classiques ne peut plus être exportée en MP4. L’ajout de Pixel Motion a remplacé le parcours précédent au lieu de le compléter.

**Reproduction :** ouvrir une composition avec une animation d’entrée, laisser Pixel Motion désactivé, puis ouvrir Export. Animated SVG et WebM restent disponibles, mais l’option MP4 est désactivée. Ce comportement a été observé dans le navigateur ; le diff avec le commit de base montre que cette restriction vient des changements locaux.

**Origine :** [StudioActions.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/StudioActions.tsx:44) exige désormais `pixelMotion.enabled` et au moins un groupe ; la même restriction existe sur l’option du menu. [useVideoExport.ts](/Volumes/Dev/Code/Pattern_creator/src/app/hooks/useVideoExport.ts:60) appelle systématiquement `renderPixelMotionMp4`. Le moteur classique `renderAnimationMp4` existe toujours dans [mp4.ts](/Volumes/Dev/Code/Pattern_creator/src/renderers/animation/mp4.ts:64).

**Correction attendue :** choisir le moteur selon la présence d’une séquence Pixel Motion active et conserver l’export MP4 des autres animations. Garder les mêmes garanties d’annulation, de capture du document au lancement et de libération des ressources. Les anciens tests de [video-effect-smoke.spec.ts](/Volumes/Dev/Code/Pattern_creator/e2e/video-effect-smoke.spec.ts:106) doivent repasser sans être supprimés ni convertis artificiellement en tests Pixel Motion.

Preuves : [capture du test MP4 en échec](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/e2e-results/video-effect-smoke-mp4-sta-ced86--downloads-a-playable-video-desktop/test-failed-1.png), [état du menu observé](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/mp4-disabled-standard-motion.txt).

### P1 Des données acceptées par l’éditeur changent à la réouverture

**Impact :** perte silencieuse d’états et modification de positions. Un fichier de projet exporté par l’app ne garantit pas de restituer ce que son éditeur a accepté.

**Reproduction dans l’interface :** ouvrir Pixel Motion, dessiner une cellule, puis dupliquer l’état jusqu’à obtenir **65 états**. L’état 65 est sélectionnable et éditable. Recharger la page et rouvrir Pixel Motion : il reste **64 états**, le 65e a disparu et l’état actif revient au premier, sans avertissement.

**Reproduction par les fonctions réelles de projet :** `createProjectFile` puis `parseProjectFile` rendent aussi 64 états pour une création qui en avait 65. Une pose enregistrée avec `col: 32` revient avec `col: 31`.

**Origine :** [PixelMotionEditor.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/PixelMotionEditor.tsx:108) ajoute des états sans plafond, et les flèches déplacent les groupes sans borne à [la ligne 68](/Volumes/Dev/Code/Pattern_creator/src/app/PixelMotionEditor.tsx:68). À la lecture, [config-schema.ts](/Volumes/Dev/Code/Pattern_creator/src/templates/config-schema.ts:136) tronque à 64 états et borne les poses à `[-31, 31]` en colonne et `[-19, 19]` en ligne. La sauvegarde et le chargement n’appliquent donc pas le même contrat.

**Correction attendue :** partager les contraintes entre édition et persistance. Soit refuser clairement une création au-delà des limites avant qu’elle soit acceptée, soit rendre le schéma capable de la restituer. Une importation ne doit pas perdre silencieusement une partie d’un projet. Vérifier aussi les plafonds de 256 groupes, 256 poses et 1024 cellules par groupe, présents dans le même normaliseur ; leur dépassement n’a pas été reproduit dans l’interface durant cet audit.

**Critère de validation :** tout document valide accepté par l’éditeur survit à sauvegarde/rechargement et export/import sans changement de ses groupes, cellules, poses, états et état actif. Couvrir les frontières 64/65 et 31/32, avec undo/redo.

Preuves : [65 états avant rechargement](/Volumes/Dev/Code/Pattern_creator/output/playwright/bilan-claude-2026-10-28/state-65-before-reload.png), [état avant](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/states-before-reload.txt), [état après](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/states-after-reload.txt). Les deux premières sondes isolées reproduisent les différences de projet.

### P2 Les durées invalides sont acceptées puis changent après rechargement

**Reproduction :** dans Pixel Motion, dessiner une cellule et saisir `-1000` dans **Hold (ms)**. Le champ et la vignette affichent `-1000 ms` ; l’aperçu affiche une durée totale de `0.0 s`. Après rechargement, Hold devient `0`.

**Origine :** [PixelMotionEditor.tsx](/Volumes/Dev/Code/Pattern_creator/src/app/PixelMotionEditor.tsx:328) passe directement `Number(event.target.value)` au document. Les attributs HTML `min` et `max` ne bloquent pas cette mise à jour. Le normaliseur applique ensuite d’autres règles à la réouverture. Transition utilise le même mécanisme.

**Correction attendue :** gérer séparément la saisie temporaire et la valeur validée ; refuser ou borner explicitement avant de modifier le document. Garantir Hold entre 0 et 30000 ms, Transition entre 50 et 30000 ms, et des nombres finis. Afficher une erreur compréhensible si nécessaire. Tester les valeurs négatives, les champs vides, les décimales et les dépassements, puis comparer la lecture et l’export avant/après réouverture.

Preuves : [capture de la durée négative](/Volumes/Dev/Code/Pattern_creator/output/playwright/bilan-claude-2026-10-28/negative-duration.png), [valeur avant](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/negative-duration-before.txt), [valeur après](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/negative-duration-after.txt).

### P2 Les coordonnées cessent de progresser après le bord positif de la grille

**Reproduction isolée du moteur réel :** avec deux colonnes de 100 px, rendre une cellule aux colonnes 0, 1, 2, 3 et 4. Les coordonnées SVG obtenues sont **0, 100, 200, 200, 200** ; la progression attendue est **0, 100, 200, 300, 400**. Les contrôles de déplacement autorisent pourtant de telles positions.

**Origine :** [axisPosition dans pixel-sequence.ts](/Volumes/Dev/Code/Pattern_creator/src/renderers/motion/pixel-sequence.ts:146) somme `sizes.slice(0, whole)` sans ajouter les pas entiers situés au-delà de la dernière colonne. L’extrapolation négative existe, celle du bord positif est incomplète. Le calcul sert aussi aux lignes.

**Impact établi :** géométrie SVG incorrecte hors grille. L’impact visuel dépend du cadrage, du clipping et de la trajectoire ; aucun défaut visible à l’intérieur de la grille n’est affirmé ici.

**Correction attendue :** prolonger la dernière taille de cellule au-delà du bord, ou interdire explicitement ces positions avec un contrat cohérent. Tester les coordonnées négatives et positives, les fractions, les deux axes et les grilles non uniformes. La troisième sonde reproduit le calcul fautif.

## Écarts de documentation et de périmètre

- **Documentation obsolète :** [README.md](/Volumes/Dev/Code/Pattern_creator/README.md:108) annonce le schéma 10 alors que le code utilise 11. Le README et [PRODUCT.md](/Volumes/Dev/Code/Pattern_creator/PRODUCT.md:41) décrivent encore principalement SVG animé/WebM et ne présentent pas le nouveau parcours Pixel Motion/MP4. Mettre à jour après stabilisation.
- **Transition de couleurs à clarifier :** le plan Pixel Motion cite une interpolation des couleurs. L’évaluateur choisit actuellement un rôle avant/après le seuil de 50 % ; il ne mélange pas les couleurs. Confirmer l’intention produit avant de classer cela comme correction ou comportement voulu.
- **Exemples éditables à compléter :** le plan prévoit des exemples de mouvement géométrique. Le point d’entrée examiné ouvre une grille vide et aucun sélecteur d’exemples Pixel Motion n’a été trouvé dans l’éditeur. Les looks généraux ne remplacent pas ces exemples de séquences.

## Reprise conseillée pour Claude

1. Lire `AGENTS.md`, `PRODUCT.md`, `DESIGN.md` et `docs/pixel-motion-plan.md`, puis examiner `git status` et le diff local. Préserver le travail en cours.
2. Rétablir le MP4 classique tout en conservant le MP4 Pixel Motion et ses tests réels.
3. Unifier les limites d’édition et de persistance ; régler ensemble la perte d’états, les coordonnées bornées tardivement et les durées invalides.
4. Corriger l’extrapolation des coordonnées, puis préciser la transition de couleurs et les exemples selon le périmètre attendu.
5. Ajouter les régressions au bon niveau et exécuter la validation complète, puis mettre la documentation à jour.

Les sondes de cet audit sont dans [invariants.probe.ts](/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/invariants.probe.ts). Elles expriment le contrat de conservation sans perte et de progression des coordonnées ; elles sont volontairement rouges sur cet état et restent hors de la suite habituelle grâce à leur extension `.probe.ts`. Si la correction choisie interdit certaines opérations dans l’éditeur, adapter les tests pour vérifier le refus explicite en amont plutôt que de supprimer la protection contre la perte de données.

## Commandes de validation

Tous les serveurs locaux doivent appartenir à Portly. Commencer par son état et réutiliser un serveur sain. Le port 3015 était celui de l’audit ; ne pas supposer qu’il restera disponible. Les tâches temporaires ci-dessous sont à lancer depuis le dépôt.

```sh
portly status --json

audit_job="$(portly temp 'npm run check' --path /Volumes/Dev/Code/Pattern_creator --timeout 15m)"
portly wait "$audit_job"

audit_job="$(portly temp 'npx vitest run --config output/bilan-claude-2026-10-28/probe.config.ts' --path /Volumes/Dev/Code/Pattern_creator --timeout 5m)"
portly wait "$audit_job"

# Avec une version compilée servie par Portly à cette adresse :
audit_job="$(portly temp 'PLAYWRIGHT_BASE_URL=http://127.0.0.1:3015 npx playwright test --retries=0 --project=desktop --project=desktop-1920 --project=tablet-768 --project=mobile-390' --path /Volumes/Dev/Code/Pattern_creator --timeout 20m)"
portly wait "$audit_job"
```

Les résultats existants sont conservés dans `/Volumes/Dev/Code/Pattern_creator/output/bilan-claude-2026-10-28/`. Les captures supplémentaires sont dans `/Volumes/Dev/Code/Pattern_creator/output/playwright/bilan-claude-2026-10-28/`. Les fichiers `.log` sont ignorés par Git : joindre ces preuves séparément si la passation quitte ce dossier local.
