'use strict';

/**
 * In a browser, the contrast rules check the text a reader can see (#99).
 *
 * With no visibilityMode set, a page with a layout is scanned in
 * 'styleAndGeometry': text off the page or clipped away by an ancestor is
 * drawn nowhere it can be seen, so it isn't checked. A <select>'s options
 * have no layout box of their own but are drawn (the selected one in the
 * closed control, the others in the list it opens), so they are checked, as
 * text below the fold is: the closed control as the select, and an option
 * with colors of its own that only the open list shows is asked about by
 * contrast-computable. jsdom has no layout, so these tests run in
 * Chromium.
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

const FAINT = 'color:#ddd';

// [description, markup, engineOptions, whether #t is failed]
const CASES = [
  [
    'off-page text (left: -9999px) is not checked',
    `<span id="t" style="position:absolute; left:-9999px; ${FAINT}">Skip to content</span>`,
    {},
    false
  ],
  [
    'text clipped away (height: 0; overflow: hidden) is not checked',
    `<div style="height:0; overflow:hidden"><span id="t" style="${FAINT}">Hidden panel text</span></div>`,
    {},
    false
  ],
  [
    "with visibilityMode: 'styleOnly', off-page text is checked as before",
    `<span id="t" style="position:absolute; left:-9999px; ${FAINT}">Skip to content</span>`,
    { visibilityMode: 'styleOnly' },
    true
  ],
  [
    'text below the fold is checked',
    `<div style="height:3000px"></div><span id="t" style="${FAINT}">Footer note</span>`,
    {},
    true
  ],
  [
    "a closed select's faint selected value is checked",
    `<select id="t" style="${FAINT}"><option>Spain</option><option>France</option></select>`,
    {},
    true
  ],
  [
    // Shown only in the list the platform draws when the select opens, so
    // contrast-computable asks about it instead (#219).
    "a closed select's faint unselected option is not failed: the open list shows it",
    `<select><option>Spain</option><option id="t" style="${FAINT}">France</option></select>`,
    {},
    false
  ],
  [
    "with visibilityMode: 'styleAndGeometry', a select's options are checked",
    `<select id="t" style="${FAINT}"><option>Spain</option></select>`,
    { visibilityMode: 'styleAndGeometry' },
    true
  ],
  [
    'text a block indents off the page is not checked',
    `<p id="t" style="${FAINT}; text-indent:-9999px">Home</p>`,
    {},
    false
  ],
  [
    'generated text a block indents off the page is not checked',
    `<style>#t::before{content:"Home"; color:#ccc}</style><p id="t" style="text-indent:-9999px"></p>`,
    {},
    false
  ],
  [
    'generated text indented off the page by its own text-indent is not checked (R5:VI-12)',
    `<style>#t::before{content:"Home"; color:#eee; display:inline-block; text-indent:-9999px}</style><p id="t"></p>`,
    {},
    false
  ],
  [
    'generated text indented off the page but aligned to the end is checked (round 8, NW-8)',
    `<style>#t::before{content:"Home"; color:#bbb; display:block; text-indent:-9999px; text-align:right}</style><p id="t"></p>`,
    {},
    true
  ],
  [
    'generated text with a small indent of its own is checked',
    `<style>#t::before{content:"Home"; color:#eee; display:inline-block; text-indent:-2px}</style><p id="t"></p>`,
    {},
    true
  ],
  [
    'on an inline box text-indent moves nothing, so the text is checked',
    `<span id="t" style="${FAINT}; text-indent:-9999px">Home</span>`,
    {},
    true
  ],
  [
    'the lines after an indented first line are checked',
    `<p id="t" style="${FAINT}; text-indent:-300px; width:200px">Some long text that wraps onto several lines in a narrow box</p>`,
    {},
    true
  ],
  [
    'a select off the page is not checked',
    `<select style="position:absolute; left:-9999px"><option id="t" style="${FAINT}">Spain</option></select>`,
    {},
    false
  ],
  // Not drawn either (round 9, V9-12): a 1px box clipping its overflow
  // with no clip, a clip-path polygon of no area, a scale to almost
  // nothing. A 2px box, a polygon with an area and scale(0.5) still are.
  [
    'text in a 1px box with overflow: hidden and no clip is not checked',
    `<div style="background:#fff"><span id="t" style="position:absolute; width:1px; height:1px; overflow:hidden; white-space:nowrap; ${FAINT}">Skip to content</span></div>`,
    {},
    false
  ],
  [
    'text inside a 1px box with overflow: hidden is not checked',
    `<div style="position:absolute; width:1px; height:1px; overflow:hidden; white-space:nowrap"><span id="t" style="${FAINT}">Skip to content</span></div>`,
    {},
    false
  ],
  [
    'text in a 20px box with overflow: hidden is checked',
    `<span id="t" style="position:absolute; width:20px; height:20px; overflow:hidden; white-space:nowrap; ${FAINT}">Skip to content</span>`,
    {},
    true
  ],
  [
    'text under a clip-path polygon of no area is not checked',
    `<span id="t" style="display:inline-block; clip-path:polygon(0 0, 0 0, 0 0); ${FAINT}">Hidden text</span>`,
    {},
    false
  ],
  [
    'text under a clip-path triangle is checked',
    `<span id="t" style="display:inline-block; clip-path:polygon(0 0, 100% 0, 0 100%); ${FAINT}">Shown text</span>`,
    {},
    true
  ],
  [
    'the fallback text of a video is not checked',
    `<video id="t" width="300" height="100" style="${FAINT}">No video support</video>`,
    {},
    false
  ],
  [
    'the fallback text of an audio player is not checked',
    `<audio id="t" controls style="${FAINT}">No audio support</audio>`,
    {},
    false
  ],
  [
    'the fallback text of a canvas is not checked',
    `<canvas id="t" width="300" height="100" style="${FAINT}">Sales by month</canvas>`,
    {},
    false
  ],
  [
    'the fallback text of a progress bar is not checked',
    `<progress id="t" max="100" value="70" style="${FAINT}">70%</progress>`,
    {},
    false
  ],
  [
    'the fallback text of a meter is not checked',
    `<meter id="t" max="100" value="70" style="${FAINT}">70%</meter>`,
    {},
    false
  ],
  [
    'the fallback text of an object that shows its image is not checked',
    `<object id="t" data="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" width="90" height="90" style="${FAINT}">A red dot</object>`,
    {},
    false
  ],
  [
    'the fallback text of an object that can’t show its data is checked',
    `<object id="t" data="data:image/png;base64,AA" width="90" height="90" style="${FAINT}">A red dot</object>`,
    {},
    true
  ],
  [
    'text scaled to almost nothing is not checked',
    `<span id="t" style="display:inline-block; transform:scale(0.001); ${FAINT}">Hidden text</span>`,
    {},
    false
  ],
  [
    'text scaled to half is checked',
    `<span id="t" style="display:inline-block; transform:scale(0.5); ${FAINT}">Shown text</span>`,
    {},
    true
  ]
];

test('the contrast rules check the text a reader can see, in Chromium', { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  for (const [description, markup, engineOptions, failed] of CASES) {
    await t.test(description, async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(
          `<!doctype html><html lang="en"><head><title>Visible text</title></head><body style="background:#fff"><main><p>Visible text</p>${markup}</main></body></html>`
        );
        await page.evaluate(BUNDLE);
        // The only other text on the page is black on white, so the rule
        // fails exactly when #t is failed.
        const r = await page.evaluate((options) => {
          const res = window.a11ycore.runa11yCoreInPage(location.href, null, options, [
            'contrast-minimum'
          ]);
          const c = res.checksResults[0];
          return { outcome: c.outcome, count: (c.occurrences || []).length };
        }, engineOptions);
        assert.equal(r.outcome === 'fail', failed, JSON.stringify(r));
      } finally {
        await page.close();
      }
    });
  }
});
