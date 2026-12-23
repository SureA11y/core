'use strict';

// Best-practice rules run only when the selection asks for them.

const test = require('node:test');
const assert = require('node:assert/strict');

const core = require('../src/core');
const { runa11yCoreOnHtml } = require('./helpers/runDomRulesOnHtml.js');

const HTML =
  '<!doctype html><html lang="en"><head><title>t</title></head><body>' +
  '<h1>Shop</h1><h3>Offers</h3><p>Text</p><img src="a.png"></body></html>';

const AA = { version: '2.2', level: 'AA' };
const BEST = core.CHECK_DEFS.filter((d) => d.tags.includes('best-practice')).map((d) => d.ruleId);

function scan(runOnly, engineOptions = {}) {
  const result = runa11yCoreOnHtml(HTML, { engineOptions, ...(runOnly ? { runOnly } : {}) });
  const ids = result.checksResults.map((r) => r.ruleId);
  const listed = core.getChecksForRunOnly(runOnly || null, engineOptions).map((r) => r.ruleId);
  assert.deepEqual([...listed].sort(), [...ids].sort());
  return { result, best: ids.filter((id) => BEST.includes(id)), count: ids.length };
}

for (const [name, runOnly, engineOptions] of [
  ['no selection', null],
  ['an empty selection', {}],
  ['bestPractices: false', { bestPractices: false }],
  ['an exclude alone', { excludeRuleIds: ['img-alt-present'] }],
  ['excludes in engineOptions', null, { rules: { exclude: ['img-alt-present'] } }],
  ['a WCAG target', { wcag: AA }],
  ['a WCAG profile', null, { profile: 'wcag22-aa' }]
]) {
  test(`${name} runs no best-practice rule`, () => {
    const { best, count } = scan(runOnly, engineOptions);
    assert.deepEqual(best, []);
    assert.ok(count > 100);
  });
}

for (const [name, runOnly, engineOptions] of [
  ['bestPractices: true', { bestPractices: true }],
  ['bestPractices beside a WCAG target', { wcag: AA, bestPractices: true }],
  ['bestPractices beside a profile', { bestPractices: true }, { profile: 'wcag22-aa' }],
  ['the best-practice tag', { tags: ['best-practice'] }],
  ["the engine's own tag", { tags: ['a11ycore'] }]
]) {
  test(`${name} runs every best-practice rule`, () => {
    assert.deepEqual([...scan(runOnly, engineOptions).best].sort(), [...BEST].sort());
  });
}

test('a best-practice rule named by its id runs', () => {
  assert.deepEqual(scan({ includeRuleIds: ['heading-order'] }).best, ['heading-order']);
});

test('a custom rule tagged best-practice runs in a scan that selects nothing', () => {
  const customRules = [
    {
      id: 'my-advice',
      meta: { title: 'Advice', tags: ['best-practice'], type: 'automatic' },
      runInPage: () => ({ outcome: 'pass', occurrences: [] })
    }
  ];
  const result = runa11yCoreOnHtml(HTML, { engineOptions: { customRules } });
  assert.ok(result.checksResults.some((r) => r.ruleId === 'my-advice'));
});

test('best practices fail without changing any WCAG result', () => {
  const alone = scan({ wcag: AA }).result;
  const both = scan({ wcag: AA, bestPractices: true }).result;
  const failed = both.checksResults.filter((r) => r.outcome === 'fail' && BEST.includes(r.ruleId));
  assert.deepEqual(failed.map((r) => r.ruleId).sort(), [
    'heading-order',
    'landmark-one-main',
    'region'
  ]);
  const wcag = (result) => result.rulesResults.map((r) => [r.ruleId, r.outcome]);
  assert.deepEqual(wcag(both), wcag(alone));
});
