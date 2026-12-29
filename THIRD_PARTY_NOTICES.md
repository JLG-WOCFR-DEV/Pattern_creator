# Third-party notices

Pattern Creator redistributes or derives generated assets from these icon projects:

| Project                                                  | Version / snapshot                                        | License    | Use in this repository                                                         |
| -------------------------------------------------------- | --------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------ |
| [Phosphor Icons](https://github.com/phosphor-icons/core) | `@phosphor-icons/core` 2.1.1                              | MIT        | Regular-weight SVG assets copied by `scripts/copy-phosphor.mjs`                |
| [Lucide](https://github.com/lucide-icons/lucide)         | `lucide-static` 1.84.0                                    | ISC        | SVG assets grouped into lazy loader buckets by `scripts/copy-lucide-icons.mjs` |
| [Its Hover](https://github.com/itshover/itshover)        | generated source snapshot; upstream revision not recorded | Apache-2.0 | Animated SVG path and keyframe data in `src/assets/itshover-icons.ts`          |

The authoritative license texts are retained in the installed packages for Phosphor and Lucide. Its Hover's source file is marked with its origin; upstream currently distributes the project under Apache License 2.0.

These notices cover the bundled icon assets only. Pattern Creator itself is licensed under the MIT License; see [LICENSE](LICENSE).
