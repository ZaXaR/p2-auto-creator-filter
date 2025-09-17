import chalk from 'chalk';
import * as meta from '../constants/meta.js';
import { config } from '../core/loadConfig.js';

export function reportSuppressed(expensiveSuppressed) {
  if (!expensiveSuppressed.length) return;
  console.log(chalk.red.bold('\n🚨 ВНИМАНИЕ: подавленные BaseType дороже 1 exalted'));
  expensiveSuppressed.forEach(({ baseType, priceInDiv, category }) => {
    console.log(chalk.red(`– ${baseType} (${priceInDiv.toFixed(2)} div) в категории "${category}"`));
  });
}

export function reportCategoryStats(tiered) {
  console.log('📁 Категории:');
  meta.orderedCategories.forEach((cat, i) => {
    const count = Object.values(tiered).reduce((sum, tier) => {
      return sum + (tier[cat]?.length || 0);
    }, 0);
    console.log(`  ${i + 1}. ${cat}: ${count} предметов`);
  });
}

export function reportSuppressionStats() {
  console.log('🧹 Suppression-блоки:');
  meta.orderedCategories.forEach(cat => {
    const suppression = config.categories[cat]?.suppression?.baseTypes;
    if (suppression?.length) {
      console.log(`  ${cat}: ${suppression.length} подавленных`);
    }
  });
}