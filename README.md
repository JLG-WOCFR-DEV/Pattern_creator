<!-- readme-explicatif-fr -->

# Pattern Creator · Générer des motifs qui se répètent

Créer une composition SVG depuis une graine, explorer des variantes, préparer des tuiles et exporter des créations animées.

_Version documentée : 1.6.1._

![L'atelier au premier lancement, avec le look Dawn](docs/readme/01-apercu.webp)

_L'atelier au premier lancement, avec le look Dawn (décembre 2026)._

## L’idée centrale

Le générateur est déterministe. Une graine et un jeu de paramètres stables permettent de retrouver les mêmes décisions de composition. Une tuile raccordée reporte les formes qui débordent sur le bord opposé.

## Nouveautés de la 1.6

- **Quatre exemples de séquences Pixel** à charger, modifier et exporter : Orbit, Equalizer, Burst et Checkerboard.
- **Fondu de couleur** entre deux états d’une séquence, ou coupure nette comme avant.
- **Aperçu allégé** pour les petites machines et les écrans tactiles, sans effet sur les exports.
- **Diaporama réparé** : chaque composition se joue, puis reste affichée avant la suivante.
- **Catalogue réparé (1.6.1)** : les packs d’icônes se choisissent de nouveau à la souris, et les icônes Lucide restent en place après un rechargement.

La 1.5.0 avait apporté les quatre compositions, Safari et Firefox, et un démarrage plus rapide.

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
