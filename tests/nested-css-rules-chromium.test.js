'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runa11yCoreInPage } = require('../src/index.js');
const { chromium, executablePath, skip } = require('./helpers/chromium.js');

const CASES = [
  {
    name: 'a rotation under an orientation query inside a style rule',
    rule: 'css-orientation-lock',
    css: 'html { @media (orientation: landscape) { & { rotate: 90deg } } }',
    outcome: 'fail'
  },
  {
    name: 'an outline removed by a rule nested in the link’s',
    rule: 'css-focus-indicator-suppressed',
    css: '.track { color: navy; &:focus { outline: none } }',
    outcome: 'cantTell'
  },
  {
    name: 'a nested rule that reaches no link',
    rule: 'css-focus-indicator-suppressed',
    css: '.other { &:focus { outline: none } }',
    outcome: 'notApplicable'
  },
  {
    name: 'spacing forced by a rule nested in one that forces none',
    rule: 'text-spacing-content-loss',
    css: 'main { color: black; & p { letter-spacing: 0 !important } }',
    outcome: 'cantTell'
  }
];

test('rules that read style sheets reach nested CSS, in Chromium', { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    for (const { name, rule, css, outcome } of CASES) {
      await t.test(name, async () => {
        await page.setContent(
          `<!doctype html><html lang="en"><head><title>Orders</title><style>${css}</style></head>
<body><main><h1>Orders</h1><p><a class="track" href="#x">Track an order</a></p></main></body></html>`
        );
        const outcomes = await page.evaluate(
          ([source, id]) => {
            const run = (0, eval)(`(${source})`);
            const result = run('https://example.test/', null, { rules: [id] });
            return result.checksResults.map((r) => r.outcome);
          },
          [runa11yCoreInPage.toString(), rule]
        );
        assert.deepEqual(outcomes, [outcome]);
      });
    }
  } finally {
    await browser.close();
  }
});
