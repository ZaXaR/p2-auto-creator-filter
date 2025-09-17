/**
 * Fetches the current Divine Orb price from poe2scout API
 * and returns its value in exalted currency.
 *
 * If the price cannot be retrieved, returns a fallback value.
 */

import axios from 'axios';
import * as meta from '../constants/meta.js'; // Named import

export default async function fetchDivineOrbPrice(league = meta.league) {
  const url = `https://poe2scout.com/api/items/currency/currency?page=1&perPage=25&league=${encodeURIComponent(league)}&search=`;

  try {
    const res = await axios.get(url);
    const items = res.data.items || [];

    const divine = items.find(i => i.itemMetadata?.base_type === 'Divine Orb');
    if (!divine) throw new Error('Divine Orb not found in response');

    return divine.currentPrice;
  } catch (err) {
    console.warn(`⚠️ Failed to fetch Divine Orb price: ${err.message}`);
    return 14.5; // fallback value
  }
}