poe2-filter/
├── config/
│   └── config.json              # Стиль, suppression, классы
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