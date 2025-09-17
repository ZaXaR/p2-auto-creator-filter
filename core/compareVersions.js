export default function compareVersions(tiered, lastData) {
  console.log('\n🔄 Changes compared to previous version:');
  const changes = [];

  const getName = item => typeof item === 'string' ? item : item.name;
  const getPrice = item => typeof item === 'string' ? null : item.price;

  // Helper: найти предмет по имени в структуре
  const findItem = (data, name) => {
    for (const tier of Object.keys(data)) {
      for (const category of Object.keys(data[tier] || {})) {
        const items = data[tier][category] || [];
        for (const item of items) {
          if (getName(item) === name) return { tier, category, price: getPrice(item) };
        }
      }
    }
    return null;
  };

  // Сравнение новых с предыдущими
  for (const tier of Object.keys(tiered)) {
    for (const category of Object.keys(tiered[tier])) {
      for (const item of tiered[tier][category]) {
        const name = getName(item);
        const newPrice = getPrice(item);
        const oldEntry = findItem(lastData, name);

        if (oldEntry) {
          if (oldEntry.tier !== tier || oldEntry.category !== category) {
            const oldPriceStr = oldEntry.price !== null ? ` (${oldEntry.price} exalt)` : '';
            const newPriceStr = newPrice !== null ? ` (${newPrice} exalt)` : '';
            changes.push(`- ${name} moved from ${oldEntry.tier}${oldPriceStr} → ${tier}${newPriceStr}`);
          }
        } else {
          const priceStr = newPrice !== null ? ` (${newPrice} exalt)` : '';
          changes.push(`+ ${name}${priceStr} added to ${tier}/${category}`);
        }
      }
    }
  }

  // Удалённые предметы
  const currentNames = new Set();
  for (const tier of Object.keys(tiered)) {
    for (const category of Object.keys(tiered[tier])) {
      for (const item of tiered[tier][category]) {
        currentNames.add(getName(item));
      }
    }
  }

  for (const oldTier of Object.keys(lastData)) {
    for (const oldCategory of Object.keys(lastData[oldTier] || {})) {
      for (const oldItem of lastData[oldTier][oldCategory] || []) {
        const name = getName(oldItem);
        if (!currentNames.has(name)) {
          changes.push(`– ${name} removed from filter`);
        }
      }
    }
  }

  // Вывод
  if (changes.length) {
    changes.forEach(line => console.log(line));
  } else {
    console.log('✅ No changes detected');
  }
}