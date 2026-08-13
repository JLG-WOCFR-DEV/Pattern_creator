import { copyFileSync, mkdirSync, readdirSync } from 'fs';
import { join } from 'path';

const srcDir = join(import.meta.dirname, '../node_modules/@phosphor-icons/core/assets/regular');
const destDir = join(import.meta.dirname, '../src/assets/phosphor');

mkdirSync(destDir, { recursive: true });

const files = readdirSync(srcDir).filter((f) => f.endsWith('.svg'));
console.log(`Copying ${files.length} Phosphor icons (regular weight)...`);

for (const file of files) {
  copyFileSync(join(srcDir, file), join(destDir, file));
}

console.log('Done!');
