'use strict';

/**
 * Chromium 159 and later compute overflow-x: clip on a textarea as clip,
 * earlier versions and WebKit as hidden. Every rule answers the same for both.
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

const TEXT = 'Some long text that runs on and on. '.repeat(12);
const CASES = [
  ['at its default size', '', TEXT],
  [
    'one short line of text cut off',
    'width:80px; height:20px; resize:none; white-space:nowrap',
    TEXT
  ],
  ['wider than the window', 'width:1400px; height:20px', TEXT],
  ['with no size', 'width:0; height:0; padding:0; border:0', 'x'],
  ['outside a box that clips', 'margin-left:400px', 'x']
];

test(
  'a textarea set to overflow-x: clip gets the findings of one set to hidden, in Chromium',
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    t.after(() => browser.close());

    const scan = async (style, text) => {
      const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
      try {
        await page.setContent(
          `<!doctype html><html lang="en"><head><title>Notes page</title></head><body><main><h1>Notes</h1><label for="t">Notes</label><div style="width:200px; overflow:hidden"><textarea id="t" style="${style}">${text}</textarea></div></main></body></html>`
        );
        await page.evaluate(BUNDLE);
        return await page.evaluate(() =>
          window.a11ycore.runa11yCoreInPage(null, null, {}, null).checksResults.map((c) => ({
            ruleId: c.ruleId,
            outcome: c.outcome,
            found: c.occurrences.map((o) => [
              o.selector,
              (o.data && o.data.details && o.data.details.reasonCode) || ''
            ])
          }))
        );
      } finally {
        await page.close();
      }
    };

    for (const [description, style, text] of CASES) {
      await t.test(description, async () => {
        const clip = await scan(`${style}; overflow-x:clip`, text);
        const hidden = await scan(`${style}; overflow-x:hidden`, text);
        assert.ok(clip.some((c) => c.outcome === 'pass'));
        assert.deepEqual(clip, hidden);
      });
    }
  }
);
