const axios = require('axios');
const { league } = require('../constants/meta');

module.exports = async function fetchItems(endpoint) {
  const url = `https://poe2scout.com/api/items/currency/${endpoint}?page=1&perPage=100&league=${encodeURIComponent(league)}&search=`;
  try {
    const res = await axios.get(url);
    return Array.isArray(res.data.items) ? res.data.items : res.data;
  } catch (err) {
    console.warn(`⚠️ Ошибка запроса к ${endpoint}: ${err.message}`);
    return [];
  }
};