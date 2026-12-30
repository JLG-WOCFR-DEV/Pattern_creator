# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pattern Creator s'adresse en priorité aux designers, développeurs créatifs et créateurs de contenu qui veulent produire rapidement des compositions graphiques reproductibles sans dessiner chaque élément à la main. Il doit aussi rester compréhensible pour une première visite, sans exiger la maîtrise des paramètres techniques du générateur.

## Product Purpose

Pattern Creator est un studio local de compositions SVG statiques et animées. Il permet de choisir une direction visuelle, générer des variantes déterministes, affiner la grille, les motifs, la palette, le texte et la profondeur, puis exporter ou partager le résultat.

Le succès produit signifie qu'un nouvel utilisateur peut générer et exporter une composition en moins de trente secondes, tandis qu'un utilisateur avancé peut retrouver les contrôles paramétriques, les seeds, l'historique et les formats professionnels sans changer d'outil.

## Positioning

Le produit combine génération déterministe, édition paramétrique, comparaison de variantes et export vectoriel dans un même espace. Sa position cible est celle d'un studio de compositions reproductibles, pas d'un simple catalogue de motifs ni d'un éditeur graphique généraliste.

## Operating Context

- Utilisation dans un navigateur desktop, tablette ou mobile, souvent à côté d'un outil de design ou de développement.
- Parcours principal : choisir une palette et une densité, générer, comparer ou affiner, puis exporter en SVG, PNG, WebP, PDF ou projet JSON autonome.
- Parcours avancés : catalogues d'icônes, animation, seamless, templates, galerie, Asset Generator, Palette Editor et Brand Kit.
- Les configurations locales, anciennes et partagées par URL doivent rester compatibles ou être migrées explicitement.

## Capabilities and Constraints

- Stack existante : React, TypeScript, Vite, Base UI et StyleX.
- La génération et les exports doivent rester locaux et déterministes à seed identique.
- L'interface doit fonctionner au clavier, respecter `prefers-reduced-motion` et rester utilisable à 390, 768, 1280 et 1920 px.
- Les fonctionnalités existantes, les formats de configuration et les URLs partagées ne doivent pas être cassés par la refonte visuelle.
- Le mode seamless fournit un aperçu 3×3 ainsi que des exports SVG, PNG, WebP et CSS ; bordures en mode `gutter` (1.0) ou `wrap` (dual-stamp).
- Looks Create : matériaux de fond, masks/frames, atmosphère, remix de seed, historique de seeds, import/export de look pack, share `?view=1`.
- Chaque look propose une palette (Mono reste monochrome) et le fond de canvas assorti, appliqués en une seule étape d'annulation. L'option locale « Keep current palette », désactivée par défaut, garde la palette en changeant de look ; elle est indépendante du verrou Palette de « Keep when generating ». Un profil vierge démarre sur Dawn en couleur ; brouillons, liens partagés et projets existants se rouvrent sans changement. Les look packs exportés ne contiennent pas la palette.
- Create affiche un parcours collé en tête d’inspecteur : Look → Generate → Export. Hors Create, un fil Create › mode (Assets / Palettes / Brand / Compare) ramène au studio.
- Create garde le choix du pack d’icônes (Still Phosphor / Live ItsHover) et une seule ligne Motion (résumé, Play motion, Edit motion).
- Toute l’animation est dans le mode **Motion** (raccourci `M`) : un transport ancré sous le canvas, commun à l’animation classique et à Pixel Motion (lecture, retour au début, curseur en secondes, Repeat, export vidéo), et un inspecteur en trois blocs au vocabulaire unique : Entrance (None ou une recette), Loop, Pixel sequence. La durée du transport est celle de l’export. Les aperçus non exportés (changement de seed, diaporama) sont regroupés dans un bloc replié. Aucun contrôle ne recouvre le canvas, et celui-ci n’est jamais vide sans raison.
- L’overlay dégradé s’édite sur une rampe de stops (ajout / suppression / glisser), pas une liste de champs.
- Les exports animés disponibles sont le SVG autonome, le WebM navigateur et le MP4 H.264 1080p à 30 images/s ; le GIF est volontairement exclu.
- Le Brand Kit local gère les rôles de couleurs, les logos SVG (preview session + marque coin TL/TR/BL/BR sur pack), les audits de contraste, les manifestes de formats et l’export ZIP multi-PNG + sidecar JSON, sans gonfler les URLs partagées.
- Les contrôles first-class (Create, Advanced, Catalog, Asset Generator, Brand Kit select, Preview / Lab scrubbers) s’appuient sur Base UI ; les color pickers et champs texte restent natifs.
- Distribution locale navigateur ; licence MIT. Aucune promesse commerciale hors du périmètre documenté ne doit être inventée.

## Studio et reprise de création — septembre 2026

- Barre Generate / Save / Saved / Export permanente sur toutes les surfaces, avec dimensions réelles, échelle raster et progression d’export.
- Fichiers de projet autonomes (palette + motifs importés), import atomique, logo optionnel explicite et récupération du brouillon précédent valide. Les liens n’écrasent pas le brouillon du destinataire tant qu’il n’entre pas dans l’éditeur.
- Verrous de format, palette, sélection de motifs, composition et placement ; ce dernier conserve les rectangles des motifs et textes, donc aussi le format et la composition.
- Compositions : Even (répartition d’origine, inchangée), Clusters, Focal, Bands et Fade, au choix dans Craft. Compare › Composition montre les quatre dernières côte à côte ; Visual reste le mode par défaut tant que le test à l’aveugle ne l’a pas départagé.
- Édition locale de cellules avec remplacement, rotation, épinglage, undo/redo et persistance.
- Historique de variantes persistant : favoris, noms, recherche, reprise et export de sélection. Les 40 dernières variantes automatiques sont gardées ; favorites, renommées et sélectionnées ne partent jamais seules. « Clear unstarred » retire les autres, avec Undo.
- Aperçus hero avec texte, social et répétition ; Flat preview et contextes ne modifient pas le document exporté.
- Résilience : barrière d’erreur à la racine (recharger, télécharger le projet depuis le dernier brouillon valide, restaurer la copie de récupération) et autour de chaque surface chargée à la demande (Catalog, Saved, Assets, Palettes, Brand). Deux onglets sur le même brouillon : l’onglet qui reçoit une modification prévient et suspend ses sauvegardes jusqu’au choix de l’utilisateur ; aucun écrasement silencieux. Galerie, templates, brand kits, palettes et historique de variantes se rechargent quand un autre onglet les modifie.
- Sauvegardes sans éviction automatique au 25e élément. Chaque création garde son document et une miniature, pas son SVG, recalculé à la demande ; Saved affiche l'espace utilisé. Limite réelle : capacité de stockage du navigateur ; fichier de projet pour la copie portable.
- Terminologie : Looks = directions visuelles ; Templates = réglages réutilisables ; Saved = créations complètes ; Variant history = essais de comparaison conservés.
- Roadmap et preuves de cette intervention : `docs/archive/ROADMAP_IA_EFFORT.md` et `output/roadmap-2026-09-05/`.

## Pixel Motion — octobre 2026

- Éditeur de grille : dessin, gomme, recoloration, sélection et regroupement de cellules, à la souris, au toucher et au clavier.
- Séquence d'états : ajout, duplication, réordonnancement et suppression ; poses, visibilité et couleur par état ; Hold, Transition, easing et stagger réglables.
- Lecture, pause et scrub avec le même évaluateur déterministe que l'export ; `prefers-reduced-motion` laisse la lecture arrêtée.
- Export MP4 de la séquence complète à 30 images/s, plafonné à 2 minutes ; le MP4 des animations classiques reste disponible sans séquence pixel active.
- Limites partagées entre éditeur et schéma 11 : 64 états, 256 groupes, 1024 cellules par groupe, décalages ±31 × ±19. L'éditeur refuse au-delà, sans perte silencieuse à la réouverture.
- Boucle continue Tile cycle ajoutée aux modes drift, breathe, rotate et parallax.
- Quatre séquences d'exemple modifiables (Orbit, Equalizer, Burst, Checkerboard), proposées tant que rien n'est dessiné ; elles s'adaptent à la grille et à la palette, et un seul Undo les retire.
- Changement de couleur au choix pour toute la séquence : fondu (par défaut pour les nouvelles) ou coupure à mi-transition. Champ optionnel du schéma 11 : une séquence antérieure à la 1.6.0 ne l'a pas et garde sa coupure.

## Brand Commitments

- Nom produit : Pattern Creator.
- Direction demandée : interface d'outil créatif neutre, classique et professionnelle, proche du niveau de finition de shadcn/ui et Base UI, implémentée avec Base UI et StyleX.
- L'ancienne identité de console noire, monospace et vert acide est une anti-référence : elle ne doit pas survivre comme thème principal.
- La personnalité doit venir de la qualité de l'aperçu généré, de la précision des interactions et de quelques détails sobres, pas d'un chrome décoratif envahissant.

## Evidence on Hand

- Application fonctionnelle et tests dans `src/`.
- Roadmap en cours dans `ROADMAP.md` ; roadmaps terminées dans `docs/archive/`.
- Audit UX dans `.impeccable/critique/2026-08-09T12-10-07Z__src-app-app-tsx.md`.
- Aucun logo, témoignage, client, benchmark externe ou identité de marque définitive n'est fourni ; ces éléments ne doivent pas être fabriqués.

## Product Principles

1. Générer d'abord, approfondir ensuite.
2. Montrer le résultat plus que la machine qui le produit.
3. Rendre chaque résultat reproductible, exportable et récupérable.
4. Garder la puissance avancée contextuelle plutôt qu'omniprésente.
5. Préférer les conventions familières et accessibles aux effets de style gratuits.

## Known limits (1.6.1)

- Qualité = contrôle local sur le Mac mini (`npm run check`, `npm run local-ci`). Il n'y a plus de workflow GitHub Actions (`.github/workflows/ci.yml` a été supprimé en décembre 2026) et Actions est désactivé sur le dépôt : aucune vérification ne tourne au push.
- Launchd nightly et `core.hooksPath` restent une activation humaine.
- Baselines `e2e/__screenshots__/` à rejouer sur le même Chrome/GPU que le nightly (`npm run screenshots`).
- Preview Play utilise un DOM SVG stable ; revue visuelle jank / coutures / ItsHover encore utile.
- Navigateurs pris en charge : Chrome, Safari et Firefox, avec le même parcours testé sur les trois moteurs. Un format que le navigateur ne sait pas produire est désactivé, avec l’explication et l’alternative (WebP dans Safari, remplacé par PNG).
- GIF, Motion Director scene-to-scene, i18n, et backend restent hors périmètre.

## Accessibility & Inclusion

L'expérience doit être entièrement navigable au clavier, conserver des états de focus visibles dans les thèmes clair et sombre, respecter les préférences de mouvement et viser au minimum les contrastes WCAG AA ainsi que des cibles tactiles de 44 px pour les actions principales sur petits écrans.
