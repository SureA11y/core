'use strict';

/**
 * @surea11y/core/rule-outcomes rests on each rule's documented reason codes,
 * so the documentation is held to what the rules report on every fixture.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { documentedOutcomes, rulesWithoutFailOutcome } = require('../src/rule-outcomes.js');
const { generateRuleOutcomes } = require('../scripts/generate-rule-outcomes.js');
const { readRuleProse } = require('../src/rule-docs.js');
const { ruleDirs } = require('../scripts/lib/rule-dirs');
const { occurrenceOutcome } = require('../src/occurrence-outcome.js');
const { CHECK_DEFS } = require('../src/core.js');
const { runa11yCoreOnHtml } = require('./helpers/runa11yCoreOnHtml');

const ROOT = path.join(__dirname, '..');
const prose = new Map(ruleDirs().flatMap((dir) => [...readRuleProse(dir)]));
const codeOutcomes = (ruleId, code) => {
  const c = ((prose.get(ruleId) || {}).reasonCodes || []).find((x) => x.code === code);
  return c ? c.outcomes : null;
};
const reasonCodeOf = (o) =>
  (o.data && o.data.details && o.data.details.reasonCode) ||
  (o.i18n && o.i18n.params && o.i18n.params.reasonCode) ||
  null;

const FIXTURES = ['tests/fixtures', 'tests/patterns'].flatMap((dir) =>
  fs
    .readdirSync(path.join(ROOT, dir), { recursive: true })
    .filter((f) => f.endsWith('.html'))
    .map((f) => path.join(ROOT, dir, f))
);

test('src/rule-outcomes.json is current with the rules', () => {
  const onDisk = fs.readFileSync(path.join(ROOT, 'src', 'rule-outcomes.json'), 'utf8');
  assert.ok(onDisk === generateRuleOutcomes(), 'run node scripts/generate-rule-outcomes.js');
});

test('every built-in rule has an entry', () => {
  for (const { ruleId } of CHECK_DEFS) {
    const list = documentedOutcomes(ruleId);
    assert.ok(list === null || list.length > 0, ruleId);
  }
  assert.equal(documentedOutcomes('no-such-rule'), null);
  assert.equal(documentedOutcomes('__proto__'), null);
});

test('rulesWithoutFailOutcome lists the rules documented with no fail outcome', () => {
  const list = rulesWithoutFailOutcome();
  for (const { ruleId } of CHECK_DEFS) {
    const outcomes = documentedOutcomes(ruleId);
    assert.equal(list.includes(ruleId), !!outcomes && !outcomes.includes('fail'), ruleId);
  }
  list.push('mutated');
  assert.ok(!rulesWithoutFailOutcome().includes('mutated'));
});

test('packs and custom rules take the rules they change off the list', () => {
  const plain = rulesWithoutFailOutcome();
  assert.ok(plain.includes('aria-valid-attr') && plain.includes('dlitem-parent-valid'));
  const pack = {
    overrides: ['ARIA-VALID-ATTR'],
    standard: {
      composites: () => [
        { meta: { contributions: { 'dlitem-parent-valid': { codes: { X: { act: 'fail' } } } } } },
        { meta: { contributions: { 'aria-allowed-attr': { default: 'cantTell' } } } }
      ]
    }
  };
  const list = rulesWithoutFailOutcome({ packs: [pack], customRules: [{ id: 'region' }] });
  assert.ok(!list.includes('aria-valid-attr'));
  assert.ok(!list.includes('dlitem-parent-valid'));
  assert.ok(list.includes('aria-allowed-attr'));
  assert.equal(list.includes('region'), false);
  assert.deepEqual(rulesWithoutFailOutcome({ packs: [null, 1], customRules: 'x' }), plain);
});

test('the module needs nothing outside its own JSON, so it bundles for a browser', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src', 'rule-outcomes.js'), 'utf8');
  const required = [...source.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.deepEqual(required, ['./rule-outcomes.json']);
});

test('every fixture reports only documented outcomes, and fails only with a fail code', () => {
  const problems = new Set();
  for (const file of FIXTURES) {
    const html = fs.readFileSync(file, 'utf8');
    for (const engineOptions of [{}, { policy: { coerceManualFailToCantTell: false } }]) {
      const result = runa11yCoreOnHtml(html, { engineOptions, entryPointParity: false });
      for (const check of result.checksResults) {
        let failCode = false;
        for (const o of check.occurrences || []) {
          const code = reasonCodeOf(o);
          if (!code) continue;
          const outcome = occurrenceOutcome(check, o);
          const allowed = codeOutcomes(check.ruleId, code);
          if (!allowed) problems.add(`${check.ruleId} ${code}: not documented`);
          else if (outcome && !allowed.includes(outcome))
            problems.add(`${check.ruleId} ${code}: ${outcome}, documented ${allowed.join(', ')}`);
          if (outcome === 'fail' && allowed && allowed.includes('fail')) failCode = true;
        }
        if (check.outcome === 'fail' && !failCode)
          problems.add(`${check.ruleId}: fails with no code documented as fail`);
        if (check.outcome === 'fail' && rulesWithoutFailOutcome().includes(check.ruleId))
          problems.add(`${check.ruleId}: listed without a fail outcome, failed`);
      }
    }
  }
  assert.deepEqual([...problems].sort(), []);
});

test('leaving out those rules leaves the fails unchanged', () => {
  const fails = (result) =>
    result.checksResults
      .filter((c) => c.outcome === 'fail')
      .map((c) => [c.ruleId, (c.occurrences || []).map((o) => [o.selector, o.summary])]);
  const pages = FIXTURES.filter((_, i) => i % 6 === 0);
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const all = runa11yCoreOnHtml(html, { entryPointParity: false });
    const fewer = runa11yCoreOnHtml(html, {
      engineOptions: { rules: { exclude: rulesWithoutFailOutcome() } },
      entryPointParity: false
    });
    assert.deepEqual(fails(fewer), fails(all), path.relative(ROOT, file));
  }
});
