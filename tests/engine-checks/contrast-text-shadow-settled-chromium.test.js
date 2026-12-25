'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runa11yCoreInPage } = require('../../src/index.js');
const { chromium, executablePath, skip } = require('../helpers/chromium.js');

const RULES = ['contrast-computable', 'contrast-minimum', 'contrast-enhanced'];
const SETTLED = ['pass', 'pass', 'pass'];
const ASKED = 'TEXT_SHADOW';
const DARK = 'background:#000;color:#fff;';

const CASES = [
  ['a shadow of the background’s color', `${DARK}text-shadow:0 1px 2px #000`, SETTLED],
  [
    'a light shadow under dark text',
    'background:#fff;color:#111;text-shadow:0 1px 0 #eee',
    SETTLED
  ],
  ['a shadow of the text’s color', `${DARK}text-shadow:0 0 4px #fff`, ASKED],
  ['one bad shadow of two', `${DARK}text-shadow:0 0 1px #000,0 0 3px #ccc`, ASKED],
  ['a shadow that leaves AA but not AAA', `${DARK}text-shadow:0 0 4px #767676`, ASKED],
  ['text a shadow may rescue', 'background:#eee;color:#aaa;text-shadow:0 0 3px #000', ASKED],
  [
    'colors whose mix is darker than each',
    'background:#0f0;color:#000;text-shadow:0 0 9px #f00',
    ASKED
  ],
  ['a color it can’t read', `${DARK}text-shadow:0 0 1px oklch(0.2 0.1 200)`, ASKED],
  ['faded text', `${DARK}opacity:.9;text-shadow:0 0 1px #000`, ASKED],
  [
    'a page in two color schemes',
    'color:CanvasText;text-shadow:0 0 1px #eee',
    ASKED,
    ':root{color-scheme:light dark}'
  ]
];

test(
  'a text-shadow that can’t take text below 7:1 is measured, in Chromium',
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    try {
      const page = await browser.newPage();
      for (const [name, style, expected, css = ''] of CASES) {
        await t.test(name, async () => {
          await page.setContent(
            `<!doctype html><html lang="en"><head><title>Orders</title><style>${css}</style></head>
<body><main><p style="${style}">Track an order</p></main></body></html>`
          );
          const checks = await page.evaluate(
            ([source, rules]) => {
              const run = (0, eval)(`(${source})`);
              const { checksResults } = run('https://example.test/', null, { rules });
              return rules.map((id) => {
                const { outcome, occurrences } = checksResults.find((c) => c.ruleId === id);
                return { outcome, details: occurrences[0]?.data?.details };
              });
            },
            [runa11yCoreInPage.toString(), RULES]
          );
          if (expected === ASKED) {
            assert.equal(checks[0].outcome, 'cantTell');
            assert.equal(checks[0].details.reasonCode, 'TEXT_SHADOW');
            assert.notEqual(checks[1].outcome, 'pass');
          } else {
            assert.deepEqual(
              checks.map((c) => c.outcome),
              expected
            );
          }
        });
      }
    } finally {
      await browser.close();
    }
  }
);
