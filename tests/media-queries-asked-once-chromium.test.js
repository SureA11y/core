'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runa11yCoreInPage } = require('../src/index.js');
const { chromium, executablePath, skip } = require('./helpers/chromium.js');

const RULES = Array.from(
  { length: 50 },
  (_, i) => `@media (max-width: 600px) { .c${i}:focus { outline: none } }`
).join('\n');
const PAGE = `<!doctype html><html lang="en"><head><title>Orders</title><style>${RULES}</style></head>
<body><main><h1>Orders</h1><p><a class="c1" href="#x">Track an order</a></p></main></body></html>`;

test(
  'a scan keeps the answer of a repeated media query, and the next scan asks again',
  { skip },
  async () => {
    const browser = await chromium.launch({ executablePath });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await page.setContent(PAGE);
      const scan = () =>
        page.evaluate((source) => {
          const native = window.matchMedia;
          let asked = 0;
          window.matchMedia = (query) => {
            if (query === '(max-width: 600px)') asked += 1;
            return native.call(window, query);
          };
          try {
            const run = (0, eval)(`(${source})`);
            const result = run('https://example.test/', null, {
              rules: ['css-focus-indicator-suppressed']
            });
            return { asked, outcomes: result.checksResults.map((r) => r.outcome) };
          } finally {
            window.matchMedia = native;
          }
        }, runa11yCoreInPage.toString());

      const wide = await scan();
      assert.ok(wide.asked >= 1 && wide.asked < 10, `asked ${wide.asked} times`);

      await page.setViewportSize({ width: 500, height: 720 });
      const narrow = await scan();
      assert.ok(narrow.asked >= 1);
      assert.notDeepEqual(narrow.outcomes, wide.outcomes);
    } finally {
      await browser.close();
    }
  }
);
