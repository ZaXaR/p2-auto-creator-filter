const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

const config = require('./config/config.json');
const { league, endpoints, orderedCategories, tierThresholds } = require('./constants/meta');

const fetchDivineOrbPrice = require('./core/fetchDivineOrbPrice');
const fetchItems = require('./core/fetchItems');
const getTier = require('./core/getTier');
const getCategory = require('./core/getCategory');
const formatBlock = require('./core/formatBlock');
const generateSuppressionBlock = require('./core/generateSuppression');
const compareVersions = require('./core/compareVersions');

(async () => {
  const divineOrbPrice = await fetchDivineOrbPrice();
  console.log(`💰 1 Divine Orb ≈ ${divineOrbPrice.toFixed(2)} exalted`);

  const tiered = {};
  for (const tier of tierThresholds.map(t => t.name)) tiered[tier] = {};

  const expensiveSuppressed = [];

  for (const endpoint of endpoints) {
    const items = await fetchItems(endpoint);
    console.log(`📦 ${endpoint}: получено ${items.length} предметов`);

    for (const item of items) {
      const baseType = item.itemMetadata?.base_type || item.text || item.name;
      const price = item.currentPrice;
      const priceInDiv = price / divineOrbPrice;
      const category = getCategory(baseType, item.categoryApiId);

      const suppressed = config.categories[category]?.suppression?.baseTypes || [];
      if (suppressed.includes(baseType) && priceInDiv >= 1) {
        expensiveSuppressed.push({ baseType, priceInDiv, category });
      }

      if (!config.categories[category]) continue;
      if (suppressed.includes(baseType)) continue;

      const tier = getTier(priceInDiv);
      if (!tiered[tier][category]) tiered[tier][category] = [];
      tiered[tier][category].push(baseType);
    }
  }

  if (expensiveSuppressed.length) {
    console.log(chalk.red.bold('\n🚨 ВНИМАНИЕ: подавленные BaseType дороже 1 exalted'));
    expensiveSuppressed.forEach(({ baseType, priceInDiv, category }) => {
      console.log(chalk.red(`– ${baseType} (${priceInDiv.toFixed(2)} div) в категории "${category}"`));
    });
  }

  const lastDir = path.join(__dirname, 'data');
  if (!fs.existsSync(lastDir)) fs.mkdirSync(lastDir, { recursive: true });

  const lastPath = path.join(lastDir, 'last-filter.json');
  const lastData = fs.existsSync(lastPath) ? JSON.parse(fs.readFileSync(lastPath)) : null;

  fs.writeFileSync(lastPath, JSON.stringify(tiered, null, 2));

  const blocks = [];

  for (const category of orderedCategories) {
    const categoryBlocks = [];

    for (const tier of tierThresholds.map(t => t.name)) {
      const baseTypes = tiered[tier]?.[category];
      if (baseTypes?.length) {
        categoryBlocks.push(formatBlock(baseTypes, category, tier));
      }
    }

    const suppression = config.categories[category]?.suppression;
    if (suppression?.baseTypes?.length) {
      categoryBlocks.push(generateSuppressionBlock(category, suppression));
    }

    if (categoryBlocks.length) {
      blocks.push(`###############################################`);
      blocks.push(`## ${orderedCategories.indexOf(category) + 1}. ${category}${category === 'General Currency' ? ' — базовая валюта' : ''}`);
      blocks.push(`###############################################`);
      blocks.push(...categoryBlocks);
    }
  }

  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const outputPath = path.join(outputDir, 'filter.txt');
  fs.writeFileSync(outputPath, blocks.join('\n'));

  console.log('\n✅ Фильтр обновлён и сохранён в /output/filter.txt');
  console.log(`💰 Divine Orb используется как эталон: 1 div = ${divineOrbPrice.toFixed(2)} exalted`);

  console.log('📁 Категории:');
  orderedCategories.forEach((cat, i) => {
    const count = Object.values(tiered).reduce((sum, tier) => {
      return sum + (tier[cat]?.length || 0);
    }, 0);
    console.log(`  ${i + 1}. ${cat}: ${count} предметов`);
  });

  console.log('🧹 Suppression-блоки:');
  orderedCategories.forEach(cat => {
    const suppression = config.categories[cat]?.suppression?.baseTypes;
    if (suppression?.length) {
      console.log(`  ${cat}: ${suppression.length} подавленных`);
    }
  });

  // 🔍 Сравнение с предыдущей версией
  if (lastData) {
    compareVersions(tiered, lastData);
  }
})();