import fs from 'fs';
import path from 'path';

export function saveFilter(blocks, projectRoot) {
  const outputPath = path.join(projectRoot, 'output', 'filter.txt');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, blocks.join('\n'));
  console.log('\n✅ Фильтр обновлён и сохранён в /output/filter.txt');
}

export function saveLastTiered(tiered, projectRoot) {
  const dataPath = path.join(projectRoot, 'data', 'last-filter.json');
  fs.mkdirSync(path.dirname(dataPath), { recursive: true });
  fs.writeFileSync(dataPath, JSON.stringify(tiered, null, 2));
  return dataPath;
}

export function loadLastTiered(projectRoot) {
  const dataPath = path.join(projectRoot, 'data', 'last-filter.json');
  return fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath)) : null;
}