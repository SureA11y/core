'use strict';

/**
 * text-spacing-content-loss finds text that comes to overlap other text in
 * a scroll container's content out of view as well as in view: the two
 * are scrolled into view together. Text a scroll container holds out of
 * view is not compared with text outside it that lies where it is now.
 * This needs a layout, so it runs in Chromium.
 *
 * Skipped when Playwright or its Chromium build is not installed. Set
 * CHROMIUM_EXECUTABLE_PATH to use another Chromium build.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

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

const { addBundle } = require('../helpers/browserBundle');

// The spacing wraps "Save draft" onto a second line, over the next paragraph.
const CSS = 'body{margin:0;font:16px Arial}.box{height:20px;width:80px}.next{margin:0}';
const PAIR = (id) =>
  `<section id="${id}"><div class="box">Save draft</div><p class="next">Next paragraph</p></section>`;
const PAGE = (css, body) =>
  `<!doctype html><html lang="en"><head><title>t</title><style>${CSS}${css}</style></head><body>${body}</body></html>`;
const SCROLLER = `<main id="scroller">${PAIR('A')}<div style="height:1500px"></div>${PAIR('B')}</main>`;

// [name, page, scroller to scroll to its end or null, selectors with TEXT_OVERLAPS]
const CASES = [
  [
    'a scroll container',
    PAGE('html,body{height:100%}#scroller{height:100%;overflow-y:auto}', SCROLLER),
    '#scroller',
    ['#A > div', '#B > div']
  ],
  [
    'a scroll container under a box hiding its overflow',
    PAGE('html,body{height:100%;overflow:hidden}#scroller{height:100%;overflow-y:auto}', SCROLLER),
    '#scroller',
    ['#A > div', '#B > div']
  ],
  [
    'text out of view in a scroll container, where text outside it lies',
    PAGE(
      '#scroller{height:40px;overflow-y:auto}#footer{position:absolute;top:122px;left:0;margin:0}',
      '<main id="scroller"><div style="height:100px"></div><div class="box">Save draft</div></main><p id="footer">Footer text</p>'
    ),
    null,
    []
  ]
];

test(
  'text out of view in a scroll container coming to overlap other text, in Chromium',
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    t.after(() => browser.close());
    for (const [name, html, scroller, expected] of CASES) {
      await t.test(name, async () => {
        for (const end of scroller ? [false, true] : [false]) {
          const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
          try {
            await page.setContent(html);
            if (end) {
              await page.evaluate((sel) => {
                const s = document.querySelector(sel);
                s.scrollTop = s.scrollHeight;
              }, scroller);
            }
            await addBundle(page);
            const found = await page.evaluate(() => {
              const res = window.a11ycore.runa11yCoreInPage(null, null, {}, [
                'text-spacing-content-loss'
              ]);
              return res.checksResults[0].occurrences
                .filter((o) => o.data.details.reasonCode === 'TEXT_OVERLAPS')
                .map((o) => o.selector)
                .sort();
            });
            assert.deepEqual(found, expected, end ? 'scrolled to the end' : 'as loaded');
          } finally {
            await page.close();
          }
        }
      });
    }
  }
);
