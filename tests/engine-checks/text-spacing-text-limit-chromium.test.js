'use strict';

/**
 * text-spacing-content-loss measures at most 3,000 texts. Past that, the
 * text the scan judges takes the place of text it doesn't, and the page is
 * asked about (TEXT_LIMIT_REACHED) instead of passed. Needs a real layout.
 *
 * Skipped when Playwright or its Chromium build is not installed. Set
 * CHROMIUM_EXECUTABLE_PATH to use another Chromium build.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  chromium = null;
}

function findExecutable() {
  if (!chromium) return null;
  const candidates = [];
  try {
    candidates.push(chromium.executablePath());
  } catch {}
  if (process.env.CHROMIUM_EXECUTABLE_PATH) candidates.push(process.env.CHROMIUM_EXECUTABLE_PATH);
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

const executablePath = findExecutable();
const skip = !chromium
  ? 'playwright not installed'
  : !executablePath
    ? 'no Chromium build found (set CHROMIUM_EXECUTABLE_PATH)'
    : false;

const BUNDLE = fs.readFileSync(path.join(__dirname, '../../surea11y.browser.js'), 'utf8');

// One line of text in a box that hides its overflow: the spacing wraps it,
// and the second line is cut off.
const CUT =
  '<div class="cut" style="font-family:system-ui;font-size:16px;line-height:20px;width:19ch;height:20px;overflow:hidden">Opening hours today</div>';

function page({ before = 0, cutFirst = false, skipped = 0 }) {
  return (
    '<!doctype html><html lang="en"><head><title>t</title></head><body>' +
    (cutFirst ? `<header>${CUT}</header>` : '') +
    `<main>${'<p>x</p>'.repeat(before)}</main>` +
    `<aside class="skip">${'<p>y</p>'.repeat(skipped)}</aside>` +
    `<footer>${cutFirst ? '<p>z</p>' : CUT}</footer>` +
    '</body></html>'
  );
}

async function scan(browser, html, context = null, options = {}) {
  const p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  try {
    await p.setContent(html);
    await p.evaluate(BUNDLE);
    return await p.evaluate(
      ({ context, options }) => {
        const r = window.a11ycore.runa11yCoreInPage(null, context, options, [
          'text-spacing-content-loss'
        ]);
        const c = r.checksResults.find((x) => x.ruleId === 'text-spacing-content-loss');
        const limit = c.occurrences.find((o) => o.data.details.reasonCode === 'TEXT_LIMIT_REACHED');
        return {
          outcome: c.outcome,
          codes: c.occurrences.map((o) => o.data.details.reasonCode).sort(),
          judgedTextLeftOut: limit ? limit.data.details.judgedTextLeftOut : null,
          limitTier: limit ? limit.occurrenceOutcome || c.outcome : null
        };
      },
      { context, options }
    );
  } finally {
    await p.close();
  }
}

// What the cut text gives alone, fail or cantTell as the platform's fonts lay
// it out: each case past the limit must give the same, and the question.
async function alone(browser) {
  const r = await scan(browser, page({ before: 10 }));
  assert.notEqual(r.outcome, 'pass');
  assert.ok(r.codes.length && !r.codes.includes('TEXT_LIMIT_REACHED'));
  return r;
}
const withLimit = (r) => [...r.codes, 'TEXT_LIMIT_REACHED'].sort();

test('text-spacing up to 3,000 texts is measured as before', { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const base = await alone(browser);
    // 2,999 paragraphs and the cut text: 3,000 texts.
    for (const before of [10, 2999]) {
      for (const context of [null, 'footer']) {
        const r = await scan(browser, page({ before }), context);
        assert.deepEqual([r.outcome, r.codes], [base.outcome, base.codes], `${before} ${context}`);
      }
    }
  } finally {
    await browser.close();
  }
});

test(
  'text-spacing past 3,000 texts asks about the page instead of passing it',
  { skip },
  async () => {
    const browser = await chromium.launch({ executablePath });
    try {
      const r = await scan(browser, page({ before: 3000 }));
      assert.equal(r.outcome, 'cantTell');
      assert.deepEqual(r.codes, ['TEXT_LIMIT_REACHED']);
      assert.equal(r.judgedTextLeftOut, true);
    } finally {
      await browser.close();
    }
  }
);

test('text-spacing past 3,000 texts still reports what it measured', { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const base = await alone(browser);
    const r = await scan(browser, page({ before: 3000, cutFirst: true }));
    assert.equal(r.outcome, base.outcome);
    assert.deepEqual(r.codes, withLimit(base));
    assert.equal(r.limitTier, 'cantTell');
  } finally {
    await browser.close();
  }
});

test(
  "text-spacing keeps the scope's text when text outside it reaches the limit",
  { skip },
  async () => {
    const browser = await chromium.launch({ executablePath });
    try {
      const base = await alone(browser);
      const r = await scan(browser, page({ before: 3000 }), 'footer');
      assert.equal(r.outcome, base.outcome);
      assert.deepEqual(r.codes, withLimit(base));
      assert.equal(r.judgedTextLeftOut, false);
    } finally {
      await browser.close();
    }
  }
);

test('text-spacing keeps judged text in place of excluded text', { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const base = await alone(browser);
    const r = await scan(browser, page({ skipped: 3000 }), null, {
      excludeSelectors: ['.skip']
    });
    assert.equal(r.outcome, base.outcome);
    assert.deepEqual(r.codes, withLimit(base));
    assert.equal(r.judgedTextLeftOut, false);
  } finally {
    await browser.close();
  }
});
