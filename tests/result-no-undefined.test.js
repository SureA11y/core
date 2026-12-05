'use strict';

/**
 * A scan result holds no undefined value: drivers carry one differently
 * (kept, dropped or turned into null), so a binding's results would differ.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { runa11yCoreOnHtml } = require('./helpers/runa11yCoreOnHtml');
const { undefinedPaths } = require('./helpers/undefinedPaths');

const ROOT = path.join(__dirname, '..');
const FIXTURES = ['tests/fixtures', 'tests/patterns'].flatMap((dir) =>
  fs
    .readdirSync(path.join(ROOT, dir), { recursive: true })
    .filter((f) => f.endsWith('.html'))
    .sort()
    .map((f) => path.join(ROOT, dir, f))
);

const OPTION_SETS = [
  {},
  { profile: 'wcag22-aa' },
  { output: { detail: 'findings' } },
  { locale: 'ja' },
  { perfStats: true },
  { policy: { coerceManualFailToCantTell: false } },
  { profile: ['wcag22-aa', 'wcag21-a'] },
  { output: { maxOccurrencesPerRule: 1 } },
  { timeBudgetMs: 0 }
];

test('no fixture result holds an undefined value', () => {
  const problems = new Set();
  FIXTURES.forEach((file, i) => {
    const html = fs.readFileSync(file, 'utf8');
    const sets = i % 4 === 0 ? OPTION_SETS : OPTION_SETS.slice(0, 1);
    for (const engineOptions of sets) {
      const result = runa11yCoreOnHtml(html, { engineOptions, entryPointParity: false });
      for (const p of undefinedPaths(result))
        problems.add(`${path.relative(ROOT, file)} ${JSON.stringify(engineOptions)}: ${p}`);
    }
  });
  assert.deepEqual([...problems].slice(0, 20), []);
});
