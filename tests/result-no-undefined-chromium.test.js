'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { inPageEngine } = require('../src/in-page-engine.js');
const { undefinedPaths } = require('./helpers/undefinedPaths');
const { chromium, executablePath, skip } = require('./helpers/chromium.js');

const ROOT = path.join(__dirname, '..');
const FIXTURES = ['tests/fixtures', 'tests/patterns'].flatMap((dir) =>
  fs
    .readdirSync(path.join(ROOT, dir), { recursive: true })
    .filter((f) => f.endsWith('.html'))
    .sort()
    .map((f) => path.join(ROOT, dir, f))
);

test('no fixture result holds an undefined value in a browser', { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  const problems = new Set();
  try {
    const page = await browser.newPage();
    let html = '';
    await page.route('https://example.test/**', (r) =>
      r.fulfill({ status: 200, contentType: 'text/html', body: html })
    );
    await page.route(
      (url) => !url.href.startsWith('https://example.test/'),
      (r) => r.abort()
    );
    for (const [i, file] of FIXTURES.entries()) {
      html = fs.readFileSync(file, 'utf8');
      await page.goto('https://example.test/page', { waitUntil: 'domcontentloaded' });
      const sets = [{}, { profile: 'wcag22-aa', output: { detail: 'findings' } }];
      for (const engineOptions of i % 4 === 0 ? sets : sets.slice(0, 1)) {
        const paths = await page.evaluate(
          ([src, walk, eo]) => {
            const result = (0, eval)(src)('https://example.test/page', null, eo, null);
            return (0, eval)(`(${walk})`)(result);
          },
          [inPageEngine.source(), undefinedPaths.toString(), engineOptions]
        );
        for (const p of paths)
          problems.add(`${path.relative(ROOT, file)} ${JSON.stringify(engineOptions)}: ${p}`);
      }
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual([...problems].slice(0, 20), []);
});
