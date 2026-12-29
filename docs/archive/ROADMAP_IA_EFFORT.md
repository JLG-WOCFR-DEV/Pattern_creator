# Roadmap IA / effort — fiabilité et studio créatif

Source opérationnelle de cette intervention du 5 septembre 2026. Périmètre accepté : tous les défauts B1–B10, les améliorations UX/UI et les cinq fonctionnalités de `output/audit-2026-09-05/AUDIT.md`. Pas de Figma ni de déploiement demandé. Les changements préexistants du workspace sont conservés.

## Effort et méthode

Les tailles estiment la complexité d’un lot pour l’IA, validation incluse, pas une durée humaine : **S** = correction locale, **M** = plusieurs composants/contrats, **L** = évolution transverse à découper. Effort de raisonnement : moyen pour les corrections locales, élevé pour état/persistance/imports, très élevé pour intégration des contrats. Exécution séquentielle dans cette tâche ; aucun changement de modèle nécessaire.

Chaque lot suit : critères → régression qui échoue si pertinente → implémentation → vérification → preuve inscrite ici. Un lot n’est terminé que sur preuve du comportement final. Les tests témoins de l’audit restent historiques et seront identifiés comme tels.

## Lots

| Lot | Travail et couverture                                                                                                                | Effort IA      | Dépendances | État   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------- | ----------- | ------ |
| A   | Document autonome, palettes/motifs embarqués, sauvegarde sans éviction, migrations, partage fidèle (B1/B2/B6, fonction 1)            | L / élevé      | —           | Validé |
| B   | Validation profonde des looks et projets, import atomique, dernière sauvegarde valide et reprise (B3, fonction 1)                    | M / élevé      | A           | Validé |
| C   | Brouillons de champs, Flat preview sans mutation, formats accessibles, miniatures réelles (B4/B5/B7/B8)                              | M / élevé      | A           | Validé |
| D   | Barre Generate/Save/Export permanente, noms cohérents, panneau d’export dimensions/échelle/progression (UX1/5/6)                     | L / élevé      | A–C         | Validé |
| E   | Canvas visible en édition palette/brand, looks avec miniatures, mobile aperçu + actions, transport d’animation simplifié (UX2/3/4/7) | L / élevé      | D           | Validé |
| F   | Contrastes, ancres, navigation clavier et noms accessibles (B9/B10 + accessibilité)                                                  | M / moyen      | D/E         | Validé |
| G   | Verrous de génération et conservation de paramètres (fonction 2)                                                                     | M / élevé      | A/E         | Validé |
| H   | Favoris, renommage, recherche et historique persistant des variantes, export de sélection (fonction 3)                               | M / élevé      | A/D/G       | Validé |
| I   | Édition par cellule : sélection, remplacement, rotation, épinglage, undo et persistance (fonction 4)                                 | L / très élevé | A/G         | Validé |
| J   | Aperçus hero/texte, social et répétition en contexte (fonction 5)                                                                    | M / élevé      | E/I         | Validé |
| K   | Intégration, qualité, exports, responsive, documentation et revue finale                                                             | L / très élevé | A–J         | Validé |

## Critères de sortie

- [x] B1 : 25 créations sauvegardées restent disponibles ; un échec de stockage ne supprime rien.
- [x] B2/B6 : les couleurs et motifs d’une création restent identiques sans les ressources locales d’origine et après modification de la bibliothèque.
- [x] B3 : les imports invalides sont expliqués et ne remplacent jamais le travail courant ; formats anciens migrés, formats futurs refusés.
- [x] B4 : SVG/PNG/WebP/SVG animé/WebM accessibles selon les capacités, indépendamment du format principal ; CSS contextuel.
- [x] B5 : noms avec espaces, saisie progressive des couleurs, erreur récupérable et alpha préservé.
- [x] B7 : Flat preview ne touche ni au document, ni à ses exports, ni à son historique.
- [x] B8 : vraies miniatures sur les compositions denses, sans retirer de définitions SVG.
- [x] B9/B10 : navigation lisible dans les deux thèmes, ancres/focus visibles sur petits écrans.
- [x] UX : actions permanentes, canvas pendant les réglages, miniatures des looks, noms cohérents, export explicite, animation regroupée.
- [x] Projet : importer/exporter configuration + palette + motifs ; logo optionnel explicite ; restauration automatique fiable.
- [x] Génération : verrouiller format, palette, sélection de motifs et placement ; varier seulement ce qui est autorisé.
- [x] Variantes : marquer, renommer, rechercher, reprendre et exporter les favoris après rechargement.
- [x] Cellules : remplacer, tourner et épingler sans réinitialiser les autres ; undo/redo, sauvegarde, partage et export cohérents.
- [x] Contextes : hero avec texte, social et fond répétitif utilisables avec la composition actuelle.
- [x] Clavier : listes, dialogues, focus restauré, noms accessibles contenant les libellés visibles.
- [x] Vérification visuelle à 390/768/1280/1920, clair/sombre, mouvement réduit ; parcours de création/reprise/export.
- [x] `npm run check`, E2E pertinents contre serveur Portly, React Doctor et détecteur UI ; aucun problème introduit laissé sans résolution.
- [x] Documentation produit/design/README/changelog à jour ; preuves et limites explicites.

## Journal de preuves

- Baseline audit : 332 tests / 57 fichiers, compilation, lint et formatage passaient. Reproductions et captures conservées dans `output/audit-2026-09-05/`.
- 5 septembre : objectif revalidé contre l’état actuel ; contrat autonome implémenté, avec normalisation et migration de schéma.

- Intégration : 347 tests unitaires / 60 fichiers passent ; build, lint et formatage valides. Les tests initiaux de non-régression B1/B2/B3/B6 échouaient avant correction et passent sur le contrat autonome.
- 50 anciens parcours navigateur exercés : 46 réussis au premier passage après migration des contrôles, puis les quatre anciens ciblages mis à jour et validés. Les nouveaux parcours couvrent projets autonomes, imports invalides atomiques, preview sans mutation, cellules/undo/pins, verrous, favoris/recherche/rechargement/export sélection, PNG 1×/2× et WebP, contextes, partage non destructif, logo optionnel, récupération et saisie clavier mobile.
- Deux défauts d’intégration corrigés sur reproduction navigateur : les cartes du comparateur recouvraient l’historique ; le libellé natif des sélecteurs Format/Scale incluait le contenu des options.
- React Doctor : **97/100, aucun diagnostic** après extraction de `useCreationPreview`, `useWorkspaceBindings` et `ArtworkWorkspace`.
- Revue visuelle : 390 (aperçu/actions/export/palettes), 768 (Brand), 1280 sombre (cellules/hero), 1920 (comparaison). Ancres mesurées sur 390 : en-tête bas 359px, cible Motion 375px. Pas de débordement horizontal relevé. Captures dans `output/roadmap-2026-09-05/`.
- Détecteur UI exécuté une fois : 149 signalements, dont 148 avis de gamme graphique et une transition de width/height. La transition de dimensions a été supprimée. Les avis concernent principalement les couleurs du contenu généré et des pas typographiques/rayons existants ; ils sont conservés avec leur analyse, sans modifier les règles du détecteur ni le sidecar de design ancien.
- Acceptation finale du bundle compilé sur Portly `:3009` : **63 parcours Chrome réussis, zéro échec, retries=0, 1,6 minute**. Le helper d’export attend l’état ouvert du popover avant d’interagir, y compris lors des réouvertures rapides. WebM réel et fenêtre PDF imprimable validés. Logs conservés dans `output/roadmap-2026-09-05/` ; serveur de développement temporaire arrêté, preview de validation laissé disponible pendant sa session Portly.
