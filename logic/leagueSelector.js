import inquirer from 'inquirer';
import { leaguesConfig } from '../core/loadConfig.js';

export async function selectLeague() {
  const { selectedLeague } = await inquirer.prompt([
    {
      type: 'list',
      name: 'selectedLeague',
      message: 'Выбери лигу:',
      choices: leaguesConfig.available,
      default: leaguesConfig.default
    }
  ]);
  return selectedLeague;
}