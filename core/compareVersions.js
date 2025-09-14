module.exports = function compareVersions(tiered, lastData) {
  console.log('\n🔄 Изменения по сравнению с предыдущей версией:');
  const changes = [];

  for (const tier of Object.keys(tiered)) {
    for (const category of Object.keys(tiered[tier])) {
      for (const baseType of tiered[tier][category]) {
        let found = false;
        for (const oldTier of Object.keys(lastData)) {
          for (const oldCategory of Object.keys(lastData[oldTier] || {})) {
            if ((lastData[oldTier][oldCategory] || []).includes(baseType)) {
              found = true;
              if (oldTier !== tier || oldCategory !== category) {
                changes.push(`- ${baseType} перемещён из ${oldTier} → ${tier}`);
              }
            }
          }
        }
        if (!found) {
          changes.push(`+ ${baseType} добавлен в ${tier}`);
        }
      }
    }
  }

  const oldBaseTypes = new Set();
  for (const oldTier of Object.keys(lastData)) {
    for (const oldCategory of Object.keys(lastData[oldTier] || {})) {
      for (const baseType of lastData[oldTier][oldCategory] || []) {
        oldBaseTypes.add(baseType);
      }
    }
  }

  for (const baseType of oldBaseTypes) {
    let stillExists = false;
    for (const tier of Object.keys(tiered)) {
      for (const category of Object.keys(tiered[tier])) {
        if (tiered[tier][category].includes(baseType)) {
          stillExists = true;
        }
      }
    }
    if (!stillExists) {
      changes.push(`– ${baseType} удалён из фильтра`);
    }
  }

  if (changes.length) {
    changes.forEach(line => console.log(line));
  } else {
    console.log('✅ Изменений не обнаружено');
  }
};