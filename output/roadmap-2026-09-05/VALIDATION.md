# Validation de la roadmap — 5 septembre 2026

Le périmètre accepté est implémenté sans Figma. Le workspace comportait déjà des modifications ; elles ont été conservées. Aucun commit ni déploiement n’a été demandé.

## Fiabilité et nouvelles fonctions

| Besoin                                                       | Résultat et preuve                                                                                                                                                                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1 : perte de la première sauvegarde au 25e ajout            | Limite artificielle supprimée ; test de conservation de 25 créations et tests d’échec de stockage.                                                                                                                                        |
| B2/B6 : ressources mutables ou absentes chez le destinataire | Palette effective et motifs importés embarqués ; rendu identique sans registre d’origine, projet rechargé dans le navigateur.                                                                                                             |
| B3 : imports malformés                                       | Validation profonde des looks ; migration/validation des projets, rendu préparé avant commit. Les imports invalides ne modifient pas la création.                                                                                         |
| B4 : formats masqués selon le look                           | Un panneau stable donne accès aux formats disponibles. PNG et WebP vérifiés par signature binaire ; doublement exact des dimensions PNG en 2× ; SVG animé téléchargé, signature EBML du WebM vérifiée, et SVG imprimable ouvert pour PDF. |
| B5 : saisie interrompue                                      | Brouillons de nom/couleur jusqu’à validation ; espaces, hex partiel et alpha conservés. Parcours clavier mobile validé.                                                                                                                   |
| B7 : Flat preview destructeur                                | État de présentation distinct. Projet et SVG restent identiques, même après un changement de mode.                                                                                                                                        |
| B8 : miniatures cassées                                      | Rendu raster réel, avec fallback SVG conservant ses définitions. Looks générés avec la palette actuelle.                                                                                                                                  |
| B9/B10 : lisibilité/ancres                                   | Contraste au survol vérifié dans les deux thèmes ; hauteur d’en-tête mesurée et focus visible sur mobile.                                                                                                                                 |
| Génération                                                   | Format/palette/motifs/placement verrouillables. Motifs et textes restent placés ; les cellules épinglées restent dans la grille si le format varie.                                                                                       |
| Variantes                                                    | Historique persistant, favoris, renommage, recherche, reprise et export sélectionné. Parcours complet jusqu’au PNG après rechargement.                                                                                                    |
| Cellules                                                     | Sélection SVG au clavier et pointeur, choix de motif, rotation, épinglage, undo/redo. Superpositions et voisins préservés. Projet/rechargement/génération testés.                                                                         |
| Contextes                                                    | Hero avec titre éditable, crop social carré et fond répétitif. Aucun changement du document ou de ses exports.                                                                                                                            |

## Vérification visuelle

Captures à 390px (aperçu, contrôles, export, palette), 768px (Brand Kit), 1280px sombre (édition de cellules et hero) et 1920px (comparaison). Aucun débordement horizontal dans les parcours vérifiés. Le mobile conserve actions et aperçu pendant les réglages ; les palettes se parcourent horizontalement. Les cartes du comparateur ne recouvrent plus l’historique.

Le réglage de mouvement réduit utilise des durées nulles. Cela évite un avertissement Base UI qui interprétait les anciennes durées globales de 0,01ms comme deux animations simultanées.

## Diagnostics

- React Doctor : **97/100, aucun diagnostic** après découpage du rendu, des contextes d’inspecteur et du canvas.
- Détecteur UI exécuté une seule fois. Rapport brut : `ui-detector.json`.
- Sa seule alerte de performance était une transition de largeur/hauteur sur le conteneur SVG : supprimée, vérifiée dans le code et le build suivant.
- 148 avis de design conservés : 52 couleurs, 78 tailles de police, 18 rayons. Les couleurs des looks sont des données graphiques, volontairement indépendantes des couleurs du chrome. Les autres valeurs appartiennent aux contrôles et échelles existants ; les écarts du sidecar ancien ne justifient pas une refonte des contrôles. Aucune suppression de règle ni modification du sidecar n’a masqué ces avis.

## Limites du périmètre validé

Les tests navigateur utilisent Chrome (desktop et émulation responsive), pas Safari ni Firefox. Le stockage reste local et soumis au quota du navigateur ; les fichiers de projet offrent la copie portable. Le logo importé est une marque de prévisualisation de session et ne voyage que dans le fichier de projet si l’option explicite est cochée. PDF utilise le dialogue d’impression du navigateur ; WebM dépend de ses capacités d’enregistrement.

## Résultats finaux

- `npm run check` : compilation, **347 tests unitaires / 60 fichiers**, lint et formatage réussis.
- Bundle de production reconstruit après suppression de la transition de dimensions ; entrée principale 470,84 kB (145,92 kB gzip).
- **63 parcours Chrome réussis, zéro échec, sans retries, en 1,6 minute**, contre `http://127.0.0.1:3009`. Couverture desktop, 1920px, tablette 768px et mobile 390px.
- Commande d’acceptation : `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3009 npx playwright test --retries=0 --project=desktop --project=desktop-1920 --project=tablet-768 --project=mobile-390`.
- Journaux : `quality.log`, `production-e2e.log`, `react-doctor.log`, `ui-detector.json`.
- Capture de la palette mobile du bundle final : `mobile-palette-production.png`. Les autres captures illustrent les contrôles, l’export, Brand, les cellules, le hero et la comparaison, pris pendant la revue d’intégration.
- Serveur de développement temporaire arrêté ; aperçu compilé Portly conservé sur `:3009` pour revue, avec expiration automatique après sa session d’une heure.

La roadmap A–K est validée. Les changements restent dans le workspace, sans commit ni déploiement distant.
