// Chalk — библиотека для цветного вывода в консоль
import chalk from "chalk";

// projectRoot — корневая директория проекта, используется для сохранения файлов
import { projectRoot } from "./logic/bootstrap.js";

// selectLeague — интерактивный выбор лиги (например, "Rise of the Abyssal")
import { selectLeague } from "./logic/leagueSelector.js";

// fetchDivineOrbPrice — получает актуальную цену Divine Orb через API
import fetchDivineOrbPrice from "./core/fetchDivineOrbPrice.js";

// processAllItems — загружает все предметы, классифицирует их по тиру и категории
import { processAllItems } from "./logic/processItems.js";

// buildFilterBlocks — собирает текстовые блоки фильтра из классифицированных предметов
import { buildFilterBlocks } from "./logic/buildFilterBlocks.js";

// Функции для сохранения и загрузки промежуточных данных
import {
  saveFilter,         // Сохраняет финальный фильтр в файл
  saveLastTiered,     // Сохраняет структуру tiered для аудита
  loadLastTiered,     // Загружает предыдущую версию tiered для сравнения
} from "./logic/saveOutput.js";

// Отчёты и статистика по подавленным предметам и категориям
import {
  reportSuppressed,       // Выводит список дорогих подавленных предметов
  reportCategoryStats,    // Статистика по количеству предметов в каждой категории
  reportSuppressionStats, // Статистика по suppression-блокам
} from "./logic/reportSummary.js";

// compareVersions — сравнивает текущую и предыдущую версию tiered, показывает изменения
import compareVersions from "./core/compareVersions.js";

// Главная асинхронная функция — точка входа в генератор фильтра
async function main() {
  // Выбор лиги (может быть интерактивным или предустановленным)
  const league = await selectLeague();

  // Получаем цену Divine Orb — используется как эталон для расчёта цен всех предметов
  const divineOrbPrice = await fetchDivineOrbPrice(league);
  console.log(`💰 1 Divine Orb ≈ ${divineOrbPrice.toFixed(2)} exalted`);

  // Загружаем все предметы, классифицируем по тиру и категории
  const { tiered, expensiveSuppressed } = await processAllItems(
    league,
    divineOrbPrice
  );

  // Выводим предупреждение о дорогих подавленных предметах
  reportSuppressed(expensiveSuppressed);

  // Загружаем предыдущую версию tiered для сравнения
  const lastData = loadLastTiered(projectRoot);

  // Сохраняем текущую версию tiered для аудита
  saveLastTiered(tiered, projectRoot);

  // Генерируем текстовые блоки фильтра на основе tiered
  const blocks = buildFilterBlocks(tiered);

  // Сохраняем финальный фильтр в файл
  saveFilter(blocks, projectRoot);

  // Выводим статистику по категориям и suppression
  reportCategoryStats(tiered);
  reportSuppressionStats();

  // Если есть предыдущая версия — сравниваем её с текущей
  if (lastData) compareVersions(tiered, lastData);
}

// Запускаем генератор фильтра
main();