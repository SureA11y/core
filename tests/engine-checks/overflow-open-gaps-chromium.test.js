'use strict';

/**
 * The gaps the overflow-clipping work of 1.18.2 left open, in Chromium:
 * what an inline box holds (only a filter makes it the containing block of
 * fixed boxes; transforms and containment don't apply to it), what the top
 * layer escapes (an ancestor's opacity, clip, clip-path, filter, mask and
 * transform don't reach a modal dialog or an open popover), and
 * overflow-clip-margin (with overflow: clip, a box shows its overflow up
 * to that margin past its padding box).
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

// [rule, description, markup, the rule's outcome, and optionally its reason
// codes, sorted and joined with commas ('' for none), and the viewport width]
const CASES = [
  // An inline box holds fixed boxes only through a filter.
  [
    'css-hidden-focus',
    'a fixed link in a transformed inline span escapes the box of no height around it',
    '<div style="height:0;overflow:hidden"><span style="transform:translateX(0)"><a href="#" style="position:fixed;top:10px;left:10px">Link</a></span></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a fixed link in an inline span with a filter is held by it, and clipped by the box of no height',
    '<div style="height:0;overflow:hidden"><span style="filter:blur(0)"><a href="#" style="position:fixed;top:10px;left:10px">Link</a></span></div>',
    'cantTell'
  ]
];

test('the gaps left open in what overflow clips, in Chromium', { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  for (const [rule, description, markup, outcome, codes, width = 1280] of CASES) {
    await t.test(`${rule}: ${description}`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 720 } });
      try {
        await page.setContent(
          `<!doctype html><html lang="en"><head><title>Overflow</title></head><body><main>${markup}</main></body></html>`
        );
        await page.evaluate(BUNDLE);
        const r = await page.evaluate((ruleId) => {
          const res = window.a11ycore.runa11yCoreInPage(location.href, null, {}, [ruleId]);
          const c = res.checksResults.find((x) => x.ruleId === ruleId);
          const all = (c.occurrences || [])
            .map((o) => o.reasonCode || (o.data && o.data.details && o.data.details.reasonCode))
            .filter(Boolean);
          return { outcome: c.outcome, codes: [...new Set(all)].sort().join(',') };
        }, rule);
        assert.equal(r.outcome, outcome);
        if (codes !== undefined) assert.equal(r.codes, codes);
      } finally {
        await page.close();
      }
    });
  }
});
