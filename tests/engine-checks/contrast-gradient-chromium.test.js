'use strict';

/**
 * Text on a gradient, measured in Chromium, where paint is placed. Skipped
 * when Playwright or its Chromium build is not installed.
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

const DARK = 'background:linear-gradient(#000, #003)';
const P = '<p id="t" style="margin:0; color:#fff">Hello world</p>';

// [description, markup, contrast-minimum's outcome, contrast-computable's]
const CASES = [
  ['text on a gradient', `<div style="${DARK}">${P}</div>`, 'pass', 'pass'],
  [
    'an opaque box between the text and the gradient',
    `<div style="${DARK}"><div style="background:#fff">${P}</div></div>`,
    'notApplicable',
    'notApplicable'
  ],
  [
    'a see-through box over part of the gradient',
    `<div style="position:relative; ${DARK}"><div style="position:absolute; inset:0 50% 0 0; background:rgba(255, 255, 255, 0.9)"></div><div style="position:relative">${P}</div></div>`,
    'notApplicable',
    'cantTell'
  ],
  [
    'a see-through box over all of the gradient',
    `<div style="position:relative; ${DARK}"><div style="position:absolute; inset:0; background:rgba(255, 255, 255, 0.9)"></div><div style="position:relative">${P}</div></div>`,
    'notApplicable',
    'cantTell'
  ],
  [
    'text a ::before generates in another color',
    `<style>#t::before { content: "New "; color: #222 }</style><div style="${DARK}">${P}</div>`,
    'pass',
    'cantTell'
  ],
  [
    'a gradient under part of the text',
    `<div style="${DARK} 0 0 / 40px 100% no-repeat; background-color:#fff">${P}</div>`,
    'notApplicable',
    'cantTell'
  ],
  [
    'text shown through a gradient clipped to it',
    `<p id="t" style="color:transparent; ${DARK}; background-clip:text">Hello world</p>`,
    'notApplicable',
    'cantTell'
  ],
  [
    'text with an outline on a gradient',
    `<div style="${DARK}; -webkit-text-stroke:1px #eee">${P}</div>`,
    'notApplicable',
    'cantTell'
  ],
  [
    'text with a shadow on a gradient',
    `<div style="${DARK}; text-shadow:0 0 4px #fff">${P}</div>`,
    'notApplicable',
    'cantTell'
  ]
];

test('text on a gradient, in Chromium', { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  for (const [description, markup, minimum, computable] of CASES) {
    await t.test(description, async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(
          `<!doctype html><html lang="en"><head><title>Gradients</title></head><body style="background:#fff">${markup}</body></html>`
        );
        await page.evaluate(BUNDLE);
        const r = await page.evaluate(() => {
          const rules = ['contrast-minimum', 'contrast-computable'];
          const res = window.a11ycore.runa11yCoreInPage(location.href, null, {}, rules);
          return rules.map((id) => res.checksResults.find((c) => c.ruleId === id).outcome);
        });
        assert.deepEqual(r, [minimum, computable]);
      } finally {
        await page.close();
      }
    });
  }
});
