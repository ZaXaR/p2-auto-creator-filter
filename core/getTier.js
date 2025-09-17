/**
 * Determines the tier label for a given item price in Divine Orbs.
 *
 * @param {number} priceInDiv - Item price expressed in Divine Orbs
 * @returns {string} - Tier name (e.g. T0, T1, ..., T6)
 */

import * as meta from '../constants/meta.js';

export default function getTier(priceInDiv) {
  return meta.tierThresholds.find(t => priceInDiv >= t.min)?.name || 'T6';
}