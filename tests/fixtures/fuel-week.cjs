// Fixed week for the exact price-boundary tests. Live data are exercised separately in refresh.test.mjs.
const fs = require('node:fs');
const path = require('node:path');
const week = [
  ["2026-12-14", 1655, 2071, 1041, "kdk-20261214"],
  ["2026-12-15", 1699, 2102, 1045, "kdk-20261215"],
  ["2026-12-16", 1661, 2060, 1030, "day-3"],
  ["2026-12-17", 1692, 2079, 1041, "day-4"],
  ["2026-12-18", 1680, 2071, 1035, "day-5"],
];
module.exports = () => fs.readFileSync(path.join(__dirname, '../../docs/tax-model.js'), 'utf8')
  .replace(/const fuelWeek = \[[\s\S]*?\n\];/, 'const fuelWeek = ' + JSON.stringify(week) + ';');
