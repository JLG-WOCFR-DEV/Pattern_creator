import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { icons } from '@phosphor-icons/core';

const dest = join(import.meta.dirname, '../src/assets/phosphor-categories.json');
const systemDest = join(import.meta.dirname, '../src/assets/phosphor-system.json');
const phosphorDir = join(import.meta.dirname, '../src/assets/phosphor');

const categories = {};
for (const icon of icons) {
  categories[icon.name] = [...icon.categories];
}

writeFileSync(dest, JSON.stringify(categories, null, 2));
console.log(
  `Extracted categories for ${Object.keys(categories).length} Phosphor icons to src/assets/phosphor-categories.json`,
);

const systemSvgs = {};
for (const icon of icons) {
  if (!icon.categories.includes('system')) continue;
  const relativePath = `../assets/phosphor/${icon.name}.svg`;
  systemSvgs[relativePath] = readFileSync(join(phosphorDir, `${icon.name}.svg`), 'utf8');
}

writeFileSync(systemDest, JSON.stringify(systemSvgs, null, 2));
console.log(`Bundled ${Object.keys(systemSvgs).length} system icons to src/assets/phosphor-system.json`);
