// core/loadConfig.js

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Resolve __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load config.json
const configPath = path.join(__dirname, '..', 'config', 'config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

// Load config.json
const customRulesPath = path.join(__dirname, '..', 'config', 'customInserts.json');
const customRules = JSON.parse(fs.readFileSync(customRulesPath, 'utf-8'));

// Load leagues.json
const leaguesPath = path.join(__dirname, '..', 'config', 'leagues.json');
const leaguesConfig = JSON.parse(fs.readFileSync(leaguesPath, 'utf-8'));

// Export both configs
export { config, customRules, leaguesConfig };