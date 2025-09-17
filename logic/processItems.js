// Импорт функции для загрузки предметов с API
import fetchItems from "../core/fetchItems.js";

// Импорт функции для определения категории предмета
import getCategory from "../core/getCategory.js";

// Импорт функции для определения тира предмета по цене
import getTier from "../core/getTier.js";

// Импорт метаданных: список эндпоинтов, тиров и категорий
import * as meta from "../constants/meta.js";

// Импорт конфигурации: стили, suppression, классы и категории
import { config } from "../core/loadConfig.js";

/**
 * Основная функция обработки всех предметов
 * @param {string} league — выбранная лига
 * @param {number} divineOrbPrice — цена Divine Orb в exalted
 * @returns {Object} — структура tiered и список дорогих подавленных предметов
 */
export async function processAllItems(league, divineOrbPrice) {
  // Инициализируем структуру tiered: { T0: {}, T1: {}, ..., T6: {} }
  const tiered = Object.fromEntries(
    meta.tierThresholds.map((t) => [t.name, {}])
  );

  // Список подавленных предметов, которые стоят ≥ 1 div — для предупреждений
  const expensiveSuppressed = [];

  // Проходим по каждому API-эндпоинту (например, currency, fragments и т.д.)
  for (const endpoint of meta.endpoints) {
    const items = await fetchItems(endpoint, league); // Загружаем предметы с API
    console.log(`${endpoint}: получено ${items.length} предметов`);

    // Обрабатываем каждый предмет
    for (const item of items) {
      // Получаем baseType — уникальный идентификатор предмета
      const baseType = item.itemMetadata?.base_type || item.text || item.name;

      // Получаем цену предмета и пересчитываем её в div'ах
      const price = item.currentPrice;
      const priceInDiv = price / divineOrbPrice;

      // Определяем категорию предмета
      const category = getCategory(baseType, item.categoryApiId);

      // Пропускаем, если категория не определена в конфиге
      if (!config.categories[category]) continue;

      // Проверяем, подавляется ли этот baseType
      const suppressed =
        config.categories[category]?.suppression?.baseTypes || [];

      if (suppressed.includes(baseType)) {
        // Если подавленный предмет стоит ≥ 1 div — добавляем в список предупреждений
        if (priceInDiv >= 1) {
          expensiveSuppressed.push({ baseType, priceInDiv, category });
        }
        continue; // Пропускаем подавленные предметы
      }

      // Определяем тир предмета по цене
      const tier = getTier(priceInDiv);

      // Инициализируем категорию внутри тира, если её ещё нет
      if (!tiered[tier][category]) tiered[tier][category] = [];

      // Создаём объект с именем и округлённой ценой в exalted
      const itemEntry = {
        name: baseType,
        price: parseFloat((price / divineOrbPrice).toFixed(2)),
      };

      // Добавляем предмет в соответствующий тир и категорию
      tiered[tier][category].push(itemEntry);
    }
  }

  // Возвращаем итоговую структуру и список дорогих подавленных предметов
  return { tiered, expensiveSuppressed };
}