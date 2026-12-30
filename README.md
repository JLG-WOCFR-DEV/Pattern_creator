<!-- readme-explicatif-fr -->

# Pattern Creator · Générer des motifs qui se répètent

Créer une composition SVG depuis une graine, explorer des variantes, préparer des tuiles et exporter des créations animées.

_Version documentée : 1.5.0._

![Atelier de génération dans la revue de septembre](docs/readme/01-apercu.webp)

_Atelier de génération dans la revue de septembre_ [Source](https://github.com/JLG-WOCFR-DEV/Pattern_creator/blob/3be7f8130e2297e5fcef39b0ec9a3c8832603bbe/output/roadmap-2026-09-05/desktop-hero.jpg)

## L’idée centrale

Le générateur est déterministe. Une graine et un jeu de paramètres stables permettent de retrouver les mêmes décisions de composition. Une tuile raccordée reporte les formes qui débordent sur le bord opposé.

## Nouveautés de la 1.5.0

- **Quatre compositions** en plus de la répartition régulière : Clusters, Focal, Bands et Fade. Compare › Composition les montre côte à côte.
- **Safari et Firefox pris en charge**, avec les exports. Un format impossible dans le navigateur est désactivé, avec l’alternative à utiliser.
- **Démarrage plus rapide** : sur un mobile simulé, la première création s’affiche en 0,9 s environ, au lieu de 1,6 à 4 s.
- **Historique de Compare allégé** : les 40 dernières variantes automatiques, plus toutes celles que vous gardez.
- **Export WebM plus fiable** quand l’ordinateur est très occupé.

Le détail est dans le [changelog](CHANGELOG.md), la suite dans la [roadmap](ROADMAP.md).

## Limites connues

Chrome, Safari et Firefox sont testés. Safari ne sait pas créer de WebP : l’app propose le PNG à la place. L’export WebM enregistre en temps réel : garder l’onglet actif, ou préférer le MP4.

## Suivre le code

- [`PRODUCT.md`](PRODUCT.md)
- [`DESIGN.md`](DESIGN.md)
- [`src/app/batch-export.ts`](src/app/batch-export.ts)
- [`src/app/look-export.ts`](src/app/look-export.ts)

## Stack technique

TypeScript, React, Vite, Base UI, StyleX, Effect, SVG et Mediabunny.

## Essayer

Générer un motif, verrouiller la graine, modifier la densité, puis afficher la répétition de la tuile. Vérifier visuellement les raccords horizontaux et verticaux.

Installer les dépendances verrouillées et lancer le serveur de développement.

```sh
npm ci
npm run dev
```

## Pour aller plus loin

- [Guide détaillé, en anglais](README-GUIDE.md) : fonctions, commandes, exports, tests et publication
- [Tutoriel Nodevember de yapitw, modèle éditorial](https://github.com/yapitw/nodevember/blob/main/2026/day02-furniture-v3-corner/tutorial/README.md)
