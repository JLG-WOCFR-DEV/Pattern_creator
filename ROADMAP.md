# Roadmap — Pattern Creator

Mise à jour le 29 décembre 2026 pour la version 1.4.0. Elle reprend les lots encore ouverts du [plan de novembre](docs/plan-amelioration-2026-11.md) ; les roadmaps terminées sont dans [`docs/archive/`](docs/archive/).

## Livré en 1.4.0

- **R1 — Version 1.4.0** : looks en couleur, mode Motion, Pixel Motion, reprise après plantage et protection entre onglets, avec changelog et documents alignés.
- **R2 — Sauvegardes plus légères** : le SVG n'est plus stocké avec chaque création. Avec le look Tile, la 1.3.0 saturait après 14 à 15 créations ; les 15 mêmes passent de 5,12 à 0,54 million de caractères.

## Ordre proposé

Tailles : **S** correction locale, **M** plusieurs modules, **L** transverse.

| Ordre | Lot                                 | Pour l'utilisateur                           | Taille | Version |
| ----- | ----------------------------------- | -------------------------------------------- | ------ | ------- |
| 1     | R3 — Variantes vraiment différentes | Voit quatre pistes, pas quatre fois la même  | M      | 1.5.0   |
| 2     | R4 — Safari et Firefox              | L'app et ses exports marchent hors Chrome    | M      | 1.5.0   |
| 3     | R5 — Démarrage plus léger           | Ouvre plus vite, surtout sur mobile          | M      | 1.5.0   |
| 4     | R9 — Historique de variantes allégé | Compare sans remplir son navigateur          | S      | 1.5.0   |
| 5     | R6 — Pixel Motion complet           | Part d'un exemple au lieu d'une grille vide  | M      | 1.6.0   |
| 6     | R7 — Stockage IndexedDB             | Ne se soucie plus de la limite du navigateur | L      | 1.6.0   |
| —     | R8 — Couleurs depuis une image      | Part d'une image d'inspiration               | S/M    | Option  |

## R3 — Variantes vraiment différentes (M)

**Constat.** Dans un même look, deux graines n'ont presque aucun motif commun au même endroit (5,4 % des cellules au plus sur 200 graines). Pourtant la densité, la taille des motifs et leur répartition changent peu : l'ambiance reste la même. Ce second point vient de l'examen de quelques paires et reste à confirmer auprès d'utilisateurs.

- Ajouter des compositions au générateur : zones denses et zones vides, motif dominant, bandes, dégradé de densité.
- Dans Compare, proposer quatre compositions contrastées, choisies de façon déterministe.
- Ajouter un verrou Composition. Les documents, liens et graines existants gardent leur rendu actuel.

**Terminé quand** : les documents 1.3.0 donnent le même SVG ; mêmes entrées, mêmes variantes ; les nouvelles variantes sont préférées aux actuelles dans au moins 60 % de 50 comparaisons à l'aveugle. Sinon, ne pas activer par défaut.

## R4 — Safari et Firefox (M)

**Constat.** Tous les projets Playwright utilisent Chromium, alors que les exports vidéo dépendent de fonctions propres à chaque navigateur.

- Tester sur WebKit et Firefox : démarrage, génération, export SVG et PNG, sauvegarde, lien partagé, clavier.
- Vérifier WebM et MP4 : un format non pris en charge est désactivé avec une explication.
- Contrôler aussi un vrai Safari : le WebKit de Playwright ne reproduit pas tous ses codecs.

**Terminé quand** : ce parcours passe sur les trois moteurs et aucun export n'échoue au clic faute de prise en charge.

## R5 — Démarrage plus léger (M)

**Constat.** Le comparateur, l'éditeur de cellules, les aperçus en contexte, l'inspecteur Motion et les réglages avancés sont importés dès l'ouverture. Le seuil d'alerte du build est relevé à 600 kB.

- Mesurer la composition du chunk initial, puis charger ces surfaces à la demande, avec leur barrière d'erreur.
- Remettre le seuil d'alerte à 500 kB.

**Terminé quand** : le chunk initial passe sous 380 kB (120 kB gzip), sans avertissement ni retard du premier rendu, mesuré avant et après.

## R6 — Pixel Motion complet (M)

- Trois à cinq séquences d'exemple modifiables, proposées quand la grille est vide.
- Fondu de couleur au choix par séquence. Aujourd'hui, la couleur bascule d'un coup à mi-transition ; les documents existants gardent ce comportement.
- Même calcul pour l'aperçu, le défilement et le MP4.

**Terminé quand** : un exemple se charge, se modifie, s'annule et s'exporte ; un document 1.3.0 donne les mêmes images.

## R7 — Stockage IndexedDB (L)

À démarrer seulement si la limite reste atteinte en usage réel après R2 et R9.

- Déplacer créations, historique de variantes et icônes importées ; garder le brouillon et les préférences dans `localStorage`.
- Copier, vérifier, puis seulement retirer l'ancienne copie. Conserver l'avertissement entre onglets.

**Terminé quand** : 1 000 créations se sauvegardent ; une migration interrompue ne perd rien ; un stockage bloqué affiche un message clair.

## R8 — Couleurs depuis une image (S/M, option)

Déposer une image et en tirer une palette modifiable, localement et par simple regroupement de couleurs. L'image n'est ni envoyée ni enregistrée. À lancer seulement si le besoin se confirme.

**Terminé quand** : la même image donne la même palette, et les contrastes insuffisants sont signalés avant application.

## R9 — Historique de variantes allégé (S)

**Constat.** Chaque passage dans Compare enregistre automatiquement quatre documents complets, d'environ 12 000 caractères chacun. Une centaine de passages suffit donc à remplir le stockage partagé avec les créations.

- Garder toutes les favorites, et ne conserver les autres qu'en nombre limité, ou sous forme de graine et d'écarts avec le document de départ.
- Prévenir avant tout nettoyage d'un historique existant.

**Terminé quand** : 200 passages dans Compare laissent la place d'enregistrer des créations, et aucune favorite n'est perdue.

## Règles communes

- Brouillons, projets, liens partagés et galeries 1.3.0 et 1.4.0 se rouvrent sans perte.
- Génération et exports restent locaux et déterministes ; aucun modèle neuronal.
- Un commit par lot, avec `npm run check` et les tests navigateur concernés. CI locale uniquement, serveurs gérés par Portly.
- Vérification à 390, 768, 1280 et 1920 px, thèmes clair et sombre, clavier et mouvement réduit.

## Hors périmètre

GIF, traduction de l'interface, comptes, backend, synchronisation distante et JEPA.
