/**
 * Determines the category for a given baseType and API category ID.
 * Falls back to 'General Currency' if no match is found.
 *
 * @param {string} baseType - Item base type name
 * @param {string} categoryApiId - API category identifier
 * @returns {string} - Resolved category name
 */

import { config } from '../core/loadConfig.js';
import { categoryMap } from '../constants/meta.js';

export default function getCategory(baseType, categoryApiId) {
  // Direct mapping from API ID
  const mapped = categoryMap[categoryApiId];
  if (mapped && config.categories[mapped]) return mapped;

  // Fallback: scan config for matching baseType
  for (const [category, data] of Object.entries(config.categories)) {
    if (data.baseTypeClasses?.[baseType]) return category;
    if (data.suppression?.baseTypes?.includes(baseType)) return category;
  }

  // Default fallback category
  return 'General Currency';
}