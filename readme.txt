Генератор лут-фільтра Path of Exile 2
=====================================

Запуск (Node 18+, залежностей немає — npm install не потрібен):

  npm start        (або start.bat)  — відкриє http://localhost:3777 з інтерфейсом:
                    0. ліга → 1. строгість 0–6 → 2. універсальний / під клас (топ-10 класів ліги)
                    → 3. зброя, броня й унікалки класу → «Завантажити .filter» / «Зберегти в output/»
  node index.js    (або index.bat) — те саме без інтерфейсу:
                    node index.js --level 3 --class Deadeye
                    node index.js --league "Conquerors of Wraeclast" --level 4 --class "Infernalist,Lich"
                    node index.js --offline        — без запитів, з data/snapshot.json
  npm run collect  — тільки зібрати дані (оновлює також web/snapshot.json для артефакту)

Якщо ти за проксі: NODE_USE_ENV_PROXY=1 npm start

Джерела даних
  poe.ninja/poe2   — список ліг, курси всієї валюти (div), топ класів ліги
  api.poe2scout.com — ціни унікалок (і того, чого немає на poe.ninja)
  maxroll.gg/poe2   — гайди: які унікалки рекомендують під клас (кеш 12 год у data/cache)

Структура
├── config/config.json   # ТВОЇ кольори, звуки, тири, suppression. Нові секції посилаються на
│                        #   палітру через "tiers": "@General Currency".
│                        #   overrides — ручний тир для предмета (напр. Mirror без ціни → T0)
│                        #   gear — стилі рідкісних/магічних речей класу, вейстоунів
│                        #   order — порядок секцій у фільтрі
├── lib/collect.js       # збір даних → snapshot
├── web/generator.js     # генерація фільтра (тири, suppression, строгість, класи) — браузер і Node
├── web/index.html       # інтерфейс (той самий, що в артефакті Claude)
├── web/snapshot.json    # вбудований знімок даних для артефакту
├── web/known-basetypes.json # назви BaseType, які точно є в грі (з фільтра NeverSink).
│                        #   Оновити: node tools/known-basetypes.js "NeverSink.filter"
│                        #   У фільтр потрапляють лише ці назви або ті, що торгуються на poe.ninja.
├── server.js            # локальний сервер для інтерфейсу
├── index.js             # CLI
├── data/                # snapshot.json, last-filter.json (порівняння версій), cache/
└── output/              # готові .filter

Тири (ціна в Divine): T0 ≥100 · T1 ≥10 · T2 ≥1 · T3 ≥0.5 · T4 ≥0.1 · T5 ≥0.01 · T6 <0.01
Предмети без ціни → unpricedTier (T5).
Сміття (suppression) рахується за цінами поточної ліги (config.json → junk):
  є ціна і вона < maxEx (1 ex) → сміття (на картах сховано, у кампанії видно);
  дорожче → у звичайні тири, навіть якщо стоїть у твоєму старому списку baseTypes;
  ціни немає → за списком baseTypes. auto — категорії, де все дешеве йде в сміття саме
  (General Currency не входить: там Exalted Orb = 1 ex). never — ніколи не сміття (сплінтери).
Предмети ліги (Forgemarks) беруться з poe.ninja; яких там ще немає — config.json → extraItems + overrides.

Строгість (як у NeverSink, 0–6):
  Строгість       Рівень персонажа / контент (наша рекомендація)
  0-SOFT             1–60 · кампанія, старт ліги, SSF
  1-REGULAR          1–70 · кампанія, вейстоуни T1–T5
  2-SEMI-STRICT      1–85 · кампанія, вейстоуни T1–T10 (рекомендований)
  3-STRICT          70–90 · вейстоуни T6–T15
  4-VERY-STRICT       85+ · вейстоуни T13+, не для прокачки
  5-UBER-STRICT       90+ · вейстоуни T15+
  6-UBER-PLUS-STRICT  95+ · T16, фарм пінаклів
  Таблиця в CLI: node index.js --levels. Рекомендація також пишеться в шапку фільтра.
  Файли називаються як у NeverSink: «ZaXaR's filter 2 - 2-SEMI-STRICT.filter»,
  під клас — «ZaXaR's filter 2 - 3-STRICT (Shadow, Monk).filter».
  Що ховається — див. LEVELS у web/generator.js (усе приховане ховається лише на картах,
  AreaLevel ≥ 65; у кампанії видно, крім рівнів 4–6 для білих/синіх речей не свого класу).

Обʼєднання з фільтром NeverSink
  В інтерфейсі: блок «Основа: фільтр NeverSink» → обрати його .filter (з FilterBlade або GitHub).
  CLI:          node index.js --neversink "NeverSink.filter" --level 0 --class Deadeye
  Як складається результат (у PoE спрацьовує перший блок, що підійшов):
    1. [[0050]] наш шар — валюта/фрагменти/руни… з живими цінами, унікалки за ціною,
       унікалки під білд; твої кольори та звуки. Перекриває тири NeverSink.
    2. NeverSink [[0100]]–[[1100]] — золото, ексклюзивні та крафтові бази, UnidentifiedItemTier,
       фласки/чарми — без змін.
    3. [[1150]] наш шар класу — ховає на картах зброю/броню не свого класу та rare з низьким ilvl.
    4. NeverSink [[1200]] і далі — його hide-layers, тиринг rare, вейстоуни, прокачка тощо.
  Строгість автоматично береться з TYPE його фільтра (0-SOFT → 0 …). Бери файл тієї
  строгості, яку хочеш: наш шар і його правила тоді збігаються.
  Перефарбування: блоки NeverSink за замовчуванням отримують твою палітру. Відповідність
  «його стиль (мітка !назва) → твій тир» — у config.json → neverSinkStyles, можна правити.
  Декоратори (Continue), Hide, фласки/чарми, квестове та рожевий маркер нових предметів — без змін.
  Лишити його кольори: галочка в інтерфейсі або --ns-colors у CLI.
  Файл NeverSink у репозиторій не кладемо — він лишається у тебе.
