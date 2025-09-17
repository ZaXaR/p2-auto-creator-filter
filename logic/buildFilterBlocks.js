// 📦 Импорт вспомогательных функций и конфигурации
import formatBlock from "../core/formatBlock.js"; // Генерирует визуальный блок фильтра для заданных baseTypes
import generateSuppressionBlock from "../core/generateSuppression.js"; // Генерирует suppression-блок (мусор, скрытие)
import * as meta from "../constants/meta.js"; // Содержит orderedCategories, tierThresholds и другие метаданные
import { config, customRules } from "../core/loadConfig.js"; // Загружает конфигурацию категорий, стилей и suppression

/**
 * 🧱 Основная функция генерации всех блоков фильтра
 * @param {Object} tiered — структура вида { T0: { category: [baseTypes] }, ... }
 * @returns {string[]} — массив строк, представляющих весь текст фильтра
 */
export function buildFilterBlocks(tiered) {
  const blocks = []; // Финальный массив строк, который будет записан в filter.txt

  // 🔁 Проходим по всем категориям в заданном порядке
  for (const category of meta.orderedCategories) {
    const categoryBlocks = []; // Блоки внутри одной категории

    // 🔁 Проходим по всем тировым уровням (например, T0 → T6)
    for (const tier of meta.tierThresholds.map((t) => t.name).reverse()) {
      const rawItems = tiered[tier]?.[category]; // Получаем список предметов для данного тира и категории

      if (rawItems?.length) {
        // ✅ Преобразуем в массив baseType-строк (на случай, если item — это объект)
        const baseTypes = rawItems.map((item) =>
          typeof item === "string" ? item : item.name
        );

        // 📦 Генерируем визуальный блок фильтра для этих baseTypes
        categoryBlocks.push(formatBlock(baseTypes, category, tier));
      }
    }

    // ❌ Добавляем suppression-блок в начало категории, если есть подавляемые baseTypes
    const suppression = config.categories[category]?.suppression;
    if (suppression?.baseTypes?.length) {
      categoryBlocks.unshift(generateSuppressionBlock(category, suppression));
    }

    // 📌 Если в категории есть хотя бы один блок — добавляем заголовок и содержимое
    if (categoryBlocks.length) {
      if (customRules.before?.[category]) {
        blocks.push(...customRules.before[category]);
      }

      blocks.push(`###############################################`);
      blocks.push(
        `## ${meta.orderedCategories.indexOf(category) + 1}. ${category}`
      );
      blocks.push(`###############################################`);
      blocks.push(...categoryBlocks); // Вставляем все блоки категории
    }

    if (customRules.after?.[category]) {
      blocks.push(...customRules.after[category]);
    }
  }

  return blocks; // Возвращаем финальный массив строк
}
