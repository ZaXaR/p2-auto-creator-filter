const { tierThresholds } = require('../constants/meta');

module.exports = function getTier(priceInDiv) {
  return tierThresholds.find(t => priceInDiv >= t.min)?.name || 'T6';
};