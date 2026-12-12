'use strict';

/**
 * Every failing or undecided finding the rules give on their fixtures carries
 * a severity and the criterion it meets, and no result notes a reason code
 * or key its rule's meta.severities leaves out. Rules still listed in
 * scripts/data/severities-pending.json are left out.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { addBundle } = require('./helpers/browserBundle');

const FIXTURES = path.join(__dirname, 'fixtures');
const pending = new Set(
  JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'scripts/data/severities-pending.json'), 'utf8')
  ).rules
);

test('every graded finding on the fixtures names its criterion', { timeout: 600000 }, async () => {
  const browser = await chromium.launch();
  const problems = [];
  try {
    const files = fs.readdirSync(FIXTURES).filter((f) => f.endsWith('.html'));
    for (const file of files) {
      const page = await browser.newPage();
      try {
        await page.setContent(fs.readFileSync(path.join(FIXTURES, file), 'utf8'));
        await addBundle(page);
        const result = await page.evaluate(() =>
          window.a11ycore.runa11yCoreInPage(null, null, {}, null)
        );
        for (const check of result.checksResults) {
          if (pending.has(check.ruleId)) continue;
          if (
            /No criterion of the rule covers|which its meta\.severities does not list/.test(
              check.error || ''
            )
          ) {
            problems.push(`${file}: ${check.ruleId}: ${check.error}`);
          }
          for (const o of check.occurrences || []) {
            const tier = o.occurrenceOutcome || check.outcome;
            if (tier !== 'fail' && tier !== 'cantTell') continue;
            if (!o.severity || !o.severityBasis || !o.severityBasis.key || !o.severityBasis.why) {
              const code = o.data && o.data.details && o.data.details.reasonCode;
              problems.push(`${file}: ${check.ruleId} ${code || ''}: no severity basis`);
            }
          }
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual([...new Set(problems)], []);
});
