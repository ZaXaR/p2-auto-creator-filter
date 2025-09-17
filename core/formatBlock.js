/**
 * Generates a formatted filter block for a given tier and category.
 * Groups baseTypes by their class and applies styling from config.
 *
 * @param {string[]} baseTypes - List of item base types
 * @param {string} category - Filter category name
 * @param {string} tier - Tier label (e.g. T0, T1, T2)
 * @returns {string} - Formatted filter block as text
 */

import { config } from '../core/loadConfig.js';
import { tierLabelMap } from '../constants/meta.js';

export default function formatBlock(baseTypes, category, tier) {
  const style = config.categories[category].tiers?.[tier];
  if (!style) return '';

  const baseTypeClasses = config.categories[category].baseTypeClasses || {};
  const defaultClass =
    config.categories[category].defaultClass || config.categories[category].class;

  const blocks = [];
  const grouped = {};

  // Group baseTypes by their assigned class
  for (const bt of baseTypes.sort()) {
    const cls = baseTypeClasses[bt] || defaultClass;
    if (!grouped[cls]) grouped[cls] = [];
    grouped[cls].push(bt);
  }

  // Format each class group into a filter block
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
}