<!-- readme-explicatif-fr -->

# Pattern Creator · Générer des motifs qui se répètent

Créer une composition SVG depuis une graine, explorer des variantes, préparer des tuiles et exporter des créations animées.

_Version documentée : 1.4.0._

![Atelier de génération dans la revue de septembre](docs/readme/01-apercu.webp)

_Atelier de génération dans la revue de septembre_ [Source](https://github.com/JLG-WOCFR-DEV/Pattern_creator/blob/3be7f8130e2297e5fcef39b0ec9a3c8832603bbe/output/roadmap-2026-09-05/desktop-hero.jpg)

## L’idée centrale

Le générateur est déterministe. Une graine et un jeu de paramètres stables permettent de retrouver les mêmes décisions de composition. Une tuile raccordée reporte les formes qui débordent sur le bord opposé.

## Nouveautés de la 1.4.0

- **Looks en couleur** : chaque look propose sa palette et son fond ; l’option « Keep current palette » garde la vôtre.
- **Mode Motion** (touche `M`) : tous les réglages d’animation au même endroit, avec un transport sous le canvas.
- **Pixel Motion** : dessiner des groupes de cellules, enchaîner des états, puis exporter en MP4 1080p.
- **Boucles Tile cycle et Morph** : les motifs défilent ou se transforment les uns en les autres.
- **Sauvegardes environ dix fois plus légères** sur les compositions denses, avec l’espace utilisé affiché dans Saved.
- **Travail protégé** : écran de reprise après un plantage, et avertissement quand deux onglets modifient la même création.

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
