poe2-filter/
├── logic/
│   ├── bootstrap.js              // Инициализация окружения (__dirname, пути)
│   ├── leagueSelector.js         // Выбор лиги через inquirer
│   ├── rocessItems.js           // Обработка предметов, категоризация, suppression
│   ├── buildFilterBlocks.js      // Генерация блоков фильтра
│   ├── saveOutput.js             // Сохранение фильтра и last-filter.json
│   ├── reportSummary.js          // Вывод статистики suppression и категорий
├── config/
│   ├── config.json           # категории, suppression, стили
│   └── leagues.json          # список доступных лиг
├── core/
│   ├── fetchItems.js            # Получение предметов с API
│   ├── fetchDivineOrbPrice.js   # Получение цены Divine Orb
│   ├── getTier.js               # Определение Tier
│   ├── getCategory.js           # Категоризация BaseType
│   ├── formatBlock.js           # Генерация блока фильтра
│   ├── generateSuppression.js   # Suppression-блоки
│   └── compareVersions.js
├── data/
│   └── last-filter.json         # Кэш последнего фильтра
├── output/
│   └── filter.txt               # Финальный результат
├── constants/
│   └── meta.js                  # league, endpoints, tierThresholds, labels
├── index.js                     # Главная точка входа