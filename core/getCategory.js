const config = require('../config/config.json');
const { categoryMap } = require('../constants/meta');

module.exports = function getCategory(baseType, categoryApiId) {
  const mapped = categoryMap[categoryApiId];
  if (mapped && config.categories[mapped]) return mapped;

  for (const [category, data] of Object.entries(config.categories)) {
    if (data.baseTypeClasses?.[baseType]) return category;
    if (data.suppression?.baseTypes?.includes(baseType)) return category;
  }

  return 'General Currency';
};