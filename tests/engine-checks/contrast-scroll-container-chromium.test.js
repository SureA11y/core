'use strict';

/**
 * Text that a scroll container keeps out of view, inside a box hiding its
 * overflow (an app shell: overflow: hidden on the root, the body or a
 * wrapper, the content in a scrolling main), is brought into view by
 * scrolling and measured, at any scroll position. Text a box hiding its
 * overflow cuts, with no scroll container to bring it back, is not. This
 * needs a layout, so it runs in Chromium.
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

// 4.24:1, below the 4.5:1 that 12px text needs.
const LOW = '.low{color:#fbf8fd;background:#757780;font-size:12px;padding:8px;margin:0}';
const PAGE = (css, body) =>
  `<!doctype html><html lang="en"><head><title>t</title><style>${LOW}${css}</style></head><body>${body}</body></html>`;
const SCROLLER = (id = 'scroller') =>
  `<main id="${id}"><p class="low" id="top">In view</p><div style="height:1500px"></div><p class="low" id="below">Below the fold</p></main>`;

// [name, page, scroller to scroll to its end or null, selectors expected to fail]
const CASES = [
  [
    'overflow: hidden on the root and the body',
    PAGE(
      'html,body{margin:0;height:100%;overflow:hidden}#scroller{height:100%;overflow-y:auto}',
      SCROLLER()
    ),
    '#scroller',
    ['#below', '#top']
  ],
  [
    'overflow: hidden on the root only',
    PAGE(
      'html{height:100%;overflow:hidden}body{margin:0;height:100%}#scroller{height:100%;overflow-y:auto}',
      SCROLLER()
    ),
    '#scroller',
    ['#below', '#top']
  ],
  [
    'an app shell hiding its overflow around a scrolling main',
    PAGE(
      'body{margin:0}#shell{height:100vh;overflow:hidden;display:flex}#scroller{flex:1;overflow-y:auto}',
      `<div id="shell">${SCROLLER()}</div>`
    ),
    '#scroller',
    ['#below', '#top']
  ],
  [
    'a scroll container nested in another under a hidden shell',
    PAGE(
      'body{margin:0}#shell{height:100vh;overflow:hidden}#outer{height:100%;overflow:auto}#scroller{height:300px;overflow:auto}',
      `<div id="shell"><div id="outer"><div style="height:1000px"></div>${SCROLLER()}</div></div>`
    ),
    '#scroller',
    ['#below', '#top']
  ],
  [
    'a scroll container a collapsed panel hides',
    PAGE(
      'body{margin:0}#panel{height:0;overflow:hidden}#scroller{height:200px;overflow:auto}',
      `<p class="low" id="shown">Shown</p><div id="panel">${SCROLLER()}</div>`
    ),
    null,
    ['#shown']
  ],
  [
    'a scroll container taller than the hidden shell it is in',
    PAGE(
      'body{margin:0}#shell{height:100vh;overflow:hidden}#scroller{height:2000px;overflow:auto}',
      `<div id="shell">${SCROLLER()}</div>`
    ),
    null,
    ['#top']
  ],
  [
    'a scroll container with no box hiding its overflow around it',
    PAGE('body{margin:0}#scroller{height:300px;overflow:auto}', SCROLLER()),
    '#scroller',
    ['#below', '#top']
  ],
  ...['ltr', 'rtl'].map((dir) => [
    `a horizontal scroll container under a hidden shell, ${dir}`,
    PAGE(
      'body{margin:0}#shell{height:100vh;overflow:hidden}#scroller{display:flex;width:600px;overflow-x:auto}.low{flex:none}',
      `<div id="shell" dir="${dir}"><div id="scroller"><p class="low" id="top">First</p><div style="width:2500px;flex:none"></div><p class="low" id="below">Last</p></div></div>`
    ),
    '#scroller',
    ['#below', '#top']
  ]),
  [
    'a column-reverse scroll container under a hidden shell',
    PAGE(
      'body{margin:0}#shell{height:100vh;overflow:hidden}#scroller{display:flex;flex-direction:column-reverse;height:300px;overflow:auto}.low{flex:none}',
      `<div id="shell"><div id="scroller"><p class="low" id="top">First</p><div style="height:2000px;flex:none"></div><p class="low" id="below">Last</p></div></div>`
    ),
    '#scroller',
    ['#below', '#top']
  ],
  [
    'text a box hiding its overflow cuts, with no scroll container',
    PAGE(
      'body{margin:0}#box{height:100px;overflow:hidden}',
      '<div id="box"><p class="low" id="top">Shown</p><div style="height:400px"></div><p class="low" id="below">Cut</p></div>'
    ),
    null,
    ['#top']
  ]
];

test(
  'text out of view in a scroll container under a hidden box, in Chromium',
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
                // A right-to-left or reversed box scrolls by negative offsets.
                for (const k of ['scrollTop', 'scrollLeft']) {
                  s[k] = 1e6;
                  if (s[k] === 0) s[k] = -1e6;
                }
              }, scroller);
            }
            await addBundle(page);
            const failed = await page.evaluate(() => {
              const res = window.a11ycore.runa11yCoreInPage(null, null, {}, ['contrast-minimum']);
              return res.checksResults[0].occurrences.map((o) => o.selector).sort();
            });
            assert.deepEqual(failed, expected, end ? 'scrolled to the end' : 'as loaded');
          } finally {
            await page.close();
          }
        }
      });
    }
  }
);
