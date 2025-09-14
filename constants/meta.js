module.exports = {
  league: 'Rise of the Abyssal',
  endpoints: [
    'currency', 'fragments', 'runes', 'talismans', 'essences', 'ultimatum',
    'expedition', 'ritual', 'vaultkeys', 'breach', 'abyss',
    'lineagesupportgems', 'delirium'
  ],
  categoryMap: {
    currency: 'General Currency',
    fragments: 'Fragments',
    runes: 'Socketables',
    talismans: 'Talismans',
    essences: 'Essences',
    ultimatum: 'Soul Cores',
    expedition: 'Campaign & Exotics Currencies',
    ritual: 'Omens',
    vaultkeys: 'Reliquary Keys',
    breach: 'Catalyst',
    abyss: 'Abyssal Bones',
    lineagesupportgems: 'Lineage Support Gems',
    delirium: 'Gold Liquids'
  },
  orderedCategories: [
    'General Currency', 'Fragments', 'Socketables', 'Talismans', 'Essences',
    'Soul Cores', 'Campaign & Exotics Currencies', 'Omens', 'Reliquary Keys',
    'Catalyst', 'Abyssal Bones', 'Lineage Support Gems', 'Gold Liquids'
  ],
  tierThresholds: [
    { name: 'T0', min: 100 },
    { name: 'T1', min: 10 },
    { name: 'T2', min: 1 },
    { name: 'T3', min: 0.5 },
    { name: 'T4', min: 0.1 },
    { name: 'T5', min: 0.01 },
    { name: 'T6', min: 0 }
  ],
  tierLabelMap: {
    T0: '💎 T0 — ≥ 100 div',
    T1: '💎 T1 — 10 ≤ div < 100',
    T2: '🔴 T2 — 1 ≤ div < 10',
    T3: '🔴 T3 — 0.5 ≤ div < 1',
    T4: '🟡 T4 — 0.1 ≤ div < 0.5',
    T5: '⚪ T5 — 0.01 ≤ div < 0.1',
    T6: '⚪ T6 — < 0.01 exalted'
  }
};