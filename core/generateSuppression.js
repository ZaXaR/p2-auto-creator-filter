const config = require('../config/config.json');

module.exports = function generateSuppressionBlock(category, suppression) {
  const className = config.categories[category].class || config.categories[category].defaultClass;
  const baseTypes = suppression.baseTypes.map(bt => `"${bt}"`).join(' ');

  const block = [];

  block.push(`# ❌ T7 Suppression — показываем в актах`);
  block.push(`Show`);
  block.push(`    Class "${className}"`);
  block.push(`    AreaLevel ${suppression.show.areaLevel}`);
  block.push(`    BaseType ${baseTypes}`);
  if (suppression.show.fontSize) block.push(`    SetFontSize ${suppression.show.fontSize}`);
  if (suppression.show.textColor) block.push(`    SetTextColor ${suppression.show.textColor}`);
  if (suppression.show.borderColor) block.push(`    SetBorderColor ${suppression.show.borderColor}`);
  if (suppression.show.backgroundColor) block.push(`    SetBackgroundColor ${suppression.show.backgroundColor}`);
  block.push('');

  block.push(`# ❌ T7 Suppression — скрываем на картах`);
  block.push(`Hide`);
  block.push(`    Class "${className}"`);
  block.push(`    AreaLevel ${suppression.hide.areaLevel}`);
  block.push(`    BaseType ${baseTypes}`);
  block.push('');

  return block.join('\n');
};