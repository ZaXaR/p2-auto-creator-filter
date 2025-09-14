const axios = require('axios');
const { league } = require('../constants/meta');

module.exports = async function fetchDivineOrbPrice() {
  const url = `https://poe2scout.com/api/items/currency/currency?page=1&perPage=25&league=${encodeURIComponent(league)}&search=`;
  try {
    const res = await axios.get(url);
    const items = res.data.items || [];
    const divine = items.find(i => i.itemMetadata?.base_type === 'Divine Orb');
    if (!divine) throw new Error('Divine Orb не найден');
    return divine.currentPrice;
  } catch (err) {
    console.warn(`⚠️ Не удалось получить цену Divine Orb: ${err.message}`);
    return 14.5;
  }
};