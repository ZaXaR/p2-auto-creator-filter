/**
 * Generates suppression filter blocks for a given category.
 * Shows items in low-level areas (acts), hides them in maps.
 *
 * @param {string} category - Filter category name
 * @param {Object} suppression - Suppression config with show/hide rules
 * @returns {string} - Formatted suppression block
 */

import { config } from '../core/loadConfig.js';

export default function generateSuppressionBlock(category, suppression) {
  const className =
    config.categories[category].class ||
    config.categories[category].defaultClass;

  const baseTypes = suppression.baseTypes.map(bt => `"${bt}"`).join(' ');

  const block = [];

  // Show suppressed items in acts
  block.push(`# ❌ T7 Suppression — Show on Acts`);
  block.push(`Show`);
  block.push(`    Class "${className}"`);
  block.push(`    AreaLevel ${suppression.show.areaLevel}`);
  block.push(`    BaseType ${baseTypes}`);
  if (suppression.show.fontSize)
    block.push(`    SetFontSize ${suppression.show.fontSize}`);
  if (suppression.show.textColor)
    block.push(`    SetTextColor ${suppression.show.textColor}`);
  if (suppression.show.borderColor)
    block.push(`    SetBorderColor ${suppression.show.borderColor}`);
  if (suppression.show.backgroundColor)
    block.push(`    SetBackgroundColor ${suppression.show.backgroundColor}`);
  block.push('');

  // Hide suppressed items in maps
  block.push(`# ❌ T7 Suppression — Hide on Waystone`);
  block.push(`Hide`);
  block.push(`    Class "${className}"`);
  block.push(`    AreaLevel ${suppression.hide.areaLevel}`);
  block.push(`    BaseType ${baseTypes}`);
  block.push('');

  return block.join('\n');
}