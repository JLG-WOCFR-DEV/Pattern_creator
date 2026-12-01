<!-- readme-explicatif-fr -->

# Pattern Creator · Générer des motifs qui se répètent

Créer une composition SVG depuis une graine, explorer des variantes, préparer des tuiles et exporter des créations animées.

*Version documentée sur la branche `main`, révision `3be7f813`.*

![Atelier de génération dans la revue de septembre](docs/readme/01-apercu.webp)

*Atelier de génération dans la revue de septembre* [Source](https://github.com/JLG-WOCFR-DEV/Pattern_creator/blob/3be7f8130e2297e5fcef39b0ec9a3c8832603bbe/output/roadmap-2026-09-05/desktop-hero.jpg)

## L’idée centrale

Le générateur est déterministe. Une graine et un jeu de paramètres stables permettent de retrouver les mêmes décisions de composition. Une tuile raccordée reporte les formes qui débordent sur le bord opposé.

## Suivre le code

- [`PRODUCT.md`](https://github.com/JLG-WOCFR-DEV/Pattern_creator/blob/3be7f8130e2297e5fcef39b0ec9a3c8832603bbe/PRODUCT.md)
- [`DESIGN.md`](https://github.com/JLG-WOCFR-DEV/Pattern_creator/blob/3be7f8130e2297e5fcef39b0ec9a3c8832603bbe/DESIGN.md)
- [`src/app/batch-export.ts`](https://github.com/JLG-WOCFR-DEV/Pattern_creator/blob/3be7f8130e2297e5fcef39b0ec9a3c8832603bbe/src/app/batch-export.ts)
- [`src/app/look-export.ts`](https://github.com/JLG-WOCFR-DEV/Pattern_creator/blob/3be7f8130e2297e5fcef39b0ec9a3c8832603bbe/src/app/look-export.ts)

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

- [Guide d’origine](README-GUIDE.md)
- [Tutoriel Nodevember de yapitw, modèle éditorial](https://github.com/yapitw/nodevember/blob/main/2026/day02-furniture-v3-corner/tutorial/README.md)
