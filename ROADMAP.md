# Roadmap — Pattern Creator

Mise à jour le 30 décembre 2026 pour la version 1.6.1. Elle reprend les lots encore ouverts du [plan de novembre](docs/plan-amelioration-2026-11.md) ; les roadmaps terminées sont dans [`docs/archive/`](docs/archive/).

## Livré en 1.6.1

- **Catalogue de motifs** : les listes de packs s'ouvrent devant la fenêtre, et les icônes Lucide d'une création sont rechargées à sa réouverture, dans un ordre fixe.
- **Entretien** : dépendances à jour, sauf Lucide, bloqué à 1.84.0 car les versions suivantes redessinent des icônes déjà utilisées dans des créations.

## Livré en 1.6.0

- **R6 — Pixel Motion complet** : quatre séquences d'exemple modifiables tant que rien n'est dessiné, et fondu ou coupure de couleur au choix par séquence. Les nouvelles séquences fondent ; celles d'avant gardent leur coupure et les mêmes images. L'aperçu, le défilement et les exports partagent le même calcul.
- **Lecture** : le diaporama joue et tient chaque composition au lieu d'en enchaîner une vingtaine par seconde. L'aperçu a un mode allégé pour les petites machines, sans effet sur les exports. Appuyer sur la poignée du curseur arrête la lecture, dans Motion comme dans Compare.

## Livré en 1.5.0

- **R9 — Historique de variantes allégé** : Compare garde les 40 dernières variantes automatiques. Favorites, variantes renommées et historique des versions précédentes ne sont jamais retirés sans demande.
- **R3 — Variantes vraiment différentes** : quatre compositions (Clusters, Focal, Bands, Fade), un mode Compare › Composition et un verrou. Les documents, liens et graines existants gardent leur rendu. **Reste à faire** : le test à l'aveugle de 50 paires. Le mode ne devient celui par défaut que si les nouvelles séries sont préférées au moins 30 fois sur 50.
- **R4 — Safari et Firefox** : le même parcours passe sur les trois moteurs, et un format impossible est désactivé avec son alternative. Corrigés au passage : téléchargements perdus dans Firefox, impression PDF et listes déroulantes dans Safari.
- **R5 — Démarrage plus léger** : chunk initial de 557 à 261 kB (174 à 87 kB gzip), plus React dans son propre fichier (67 kB gzip) ; JavaScript nécessaire avant l'interface de 332 à 252 kB gzip. Sur mobile simulé, la première création s'affiche en 0,9 s au lieu de 1,6 à 4 s : le principal frein était le dessin des vignettes de looks, pas le téléchargement. L'éditeur de cellules et les aperçus en contexte restent dans le chunk initial, car ils pèsent moins de 4 kB chacun.

## Livré en 1.4.0

- **R1 — Version 1.4.0** : looks en couleur, mode Motion, Pixel Motion, reprise après plantage et protection entre onglets, avec changelog et documents alignés.
- **R2 — Sauvegardes plus légères** : le SVG n'est plus stocké avec chaque création. Avec le look Tile, la 1.3.0 saturait après 14 à 15 créations ; les 15 mêmes passent de 5,12 à 0,54 million de caractères.

## Ordre proposé

Tailles : **S** correction locale, **M** plusieurs modules, **L** transverse.

| Ordre | Lot                            | Pour l'utilisateur                           | Taille | Version |
| ----- | ------------------------------ | -------------------------------------------- | ------ | ------- |
| 1     | R7 — Stockage IndexedDB        | Ne se soucie plus de la limite du navigateur | L      | 1.7.0   |
| —     | R8 — Couleurs depuis une image | Part d'une image d'inspiration               | S/M    | Option  |

## R7 — Stockage IndexedDB (L)

À démarrer seulement si la limite reste atteinte en usage réel après R2 et R9.

- Déplacer créations, historique de variantes et icônes importées ; garder le brouillon et les préférences dans `localStorage`.
- Copier, vérifier, puis seulement retirer l'ancienne copie. Conserver l'avertissement entre onglets.

**Terminé quand** : 1 000 créations se sauvegardent ; une migration interrompue ne perd rien ; un stockage bloqué affiche un message clair.

## R8 — Couleurs depuis une image (S/M, option)

Déposer une image et en tirer une palette modifiable, localement et par simple regroupement de couleurs. L'image n'est ni envoyée ni enregistrée. À lancer seulement si le besoin se confirme.

**Terminé quand** : la même image donne la même palette, et les contrastes insuffisants sont signalés avant application.

## Règles communes

- Brouillons, projets, liens partagés et galeries 1.3.0 à 1.6.1 se rouvrent sans perte.
- Génération et exports restent locaux et déterministes ; aucun modèle neuronal.
- Un commit par lot, avec `npm run check` et les tests navigateur concernés. CI locale uniquement, serveurs gérés par Portly.
- Vérification à 390, 768, 1280 et 1920 px, thèmes clair et sombre, clavier et mouvement réduit.

## Hors périmètre

GIF, traduction de l'interface, comptes, backend, synchronisation distante et JEPA.
