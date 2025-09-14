const config = require('../config/config.json');
const { tierLabelMap } = require('../constants/meta');

module.exports = function formatBlock(baseTypes, category, tier) {
  const style = config.categories[category].tiers?.[tier];
  if (!style) return '';

  const baseTypeClasses = config.categories[category].baseTypeClasses || {};
  const defaultClass = config.categories[category].defaultClass || config.categories[category].class;

  const blocks = [];
  const grouped = {};

  for (const bt of baseTypes.sort()) {
    const cls = baseTypeClasses[bt] || defaultClass;
    if (!grouped[cls]) grouped[cls] = [];
    grouped[cls].push(bt);
  }

  for (const [cls, types] of Object.entries(grouped)) {
    blocks.push(`# ${tierLabelMap[tier]}`);
    blocks.push(`Show`);
    blocks.push(`    Class "${cls}"`);
    blocks.push(`    BaseType ${types.map(bt => `"${bt}"`).join(' ')}`);
    blocks.push(`    SetFontSize ${style.fontSize}`);
    blocks.push(`    SetTextColor ${style.textColor}`);
    blocks.push(`    SetBorderColor ${style.borderColor}`);
    blocks.push(`    SetBackgroundColor ${style.backgroundColor}`);
    blocks.push(`    PlayAlertSound ${style.alertSound}`);
    blocks.push(`    PlayEffect ${style.effect}`);
    blocks.push(`    MinimapIcon ${style.minimapIcon}`);
    blocks.push('');
  }

  return blocks.join('\n');
};