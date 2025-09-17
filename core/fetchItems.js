/**
 * Fetches item data from a specific currency endpoint on poe2scout API.
 * Returns an array of items or an empty array if the request fails.
 *
 * @param {string} endpoint - API endpoint name (e.g. "currency", "fragments")
 * @param {string} league - League name to query
 * @returns {Promise<Array>} - Array of item objects
 */

import axios from 'axios';
import * as meta from '../constants/meta.js'; // Named import

export default async function fetchItems(endpoint, league = meta.league) {
  const url = `https://poe2scout.com/api/items/currency/${endpoint}?page=1&perPage=100&league=${encodeURIComponent(league)}&search=`;

  try {
    const res = await axios.get(url);
    return Array.isArray(res.data.items) ? res.data.items : res.data;
  } catch (err) {
    console.warn(`⚠️ Request to ${endpoint} failed: ${err.message}`);
    return [];
  }
}