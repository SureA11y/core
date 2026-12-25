'use strict';

/**
 * The in-page engine a driver sends (src/in-page-engine.js) is ASCII only,
 * current with the sources, defines no globals, and scans exactly as
 * runa11yCoreInPage does, in every locale.
 *
 * The browser tests are skipped when Playwright or its Chromium build is not
 * installed. Set CHROMIUM_EXECUTABLE_PATH to use another Chromium build.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { inPageEngine } = require('../src/in-page-engine.js');
const { runa11yCoreInPage } = require('../src/index.js');
const { version } = require('../package.json');
const {
  generateInPageEngine,
  escapeRegExpLiterals
} = require('../scripts/build-in-page-engine.js');
const { chromium, executablePath, skip } = require('./helpers/chromium.js');

const ROOT = path.join(__dirname, '..');
const isAscii = (text) => !/[\u0080-\uffff]/.test(text);
const LOCALES = ['de', 'es', 'fr', 'ja'];

test('the generated files are current with the sources', () => {
  const { files } = generateInPageEngine();
  for (const [name, text] of Object.entries(files)) {
    const onDisk = fs.readFileSync(path.join(ROOT, 'src', 'in-page-engine', name), 'utf8');
    assert.ok(onDisk === text, `src/in-page-engine/${name} is stale: run npm run build`);
  }
});

test('the engine and every locale table are ASCII only', () => {
  assert.ok(isAscii(inPageEngine.source()));
  for (const locale of LOCALES) assert.ok(isAscii(inPageEngine.localeSource(locale)), locale);
});

test('the engine function returns before the scan starts', () => {
  // Minified: `return prepareScan(...)()`, in the function source() evaluates to.
  assert.match(
    inPageEngine.source(),
    /return function\(([\w$,]+)\)\{return [\w$]+\(\1\)\(\)\}\}\)\(\)\)$/
  );
  assert.equal((0, eval)(inPageEngine.source()).length, 5);
});

test('the id carries the package version', () => {
  assert.ok(inPageEngine.id.startsWith(`${version}-`), inPageEngine.id);
  assert.match(inPageEngine.id.slice(version.length + 1), /^[0-9a-f]{16}$/);
});

test('localeSource matches a locale as the engine does', () => {
  const ja = inPageEngine.localeSource('ja');
  assert.equal(JSON.parse(ja).locale, 'ja');
  assert.equal(inPageEngine.localeSource('JA'), ja);
  assert.equal(inPageEngine.localeSource('ja-JP'), ja);
  assert.equal(JSON.parse(inPageEngine.localeSource('de-AT')).locale, 'de');
  for (const none of ['en', 'en-GB', 'xx', '', '  ', null, undefined, 42]) {
    assert.equal(inPageEngine.localeSource(none), null, String(none));
  }
});

test('non-ASCII in a regular expression literal is escaped to what matches the same', () => {
  const escaped = escapeRegExpLiterals('[/arr[eê]ter|停止/i, /[😀x]/u, "e"]');
  assert.ok(isAscii(escaped));
  const [a, b] = (0, eval)(escaped);
  assert.ok(a.test('ARRÊTER') && a.test('停止') && !a.test('arrater'));
  assert.ok(b.test('😀') && b.test('x') && !b.test('\ud83d'));
});

test('non-ASCII outside a regular expression literal fails the build', () => {
  assert.throws(() => escapeRegExpLiterals('String.raw`é`'), /outside a regular expression/);
});

// Parenthesized, V8 compiles the function as it parses the source; bare, it
// preparses all 2 MB first and parses them again on the first call.
test('the engine function and the one around it are parenthesized', () => {
  assert.match(inPageEngine.source(), /^\(\(\(\)=>\{const [\w$]+=\(function\s*[\w$]*\(/);
});

test('the source evaluates to a function and defines no globals', () => {
  const before = Object.getOwnPropertyNames(globalThis).sort();
  const run = (0, eval)(inPageEngine.source());
  assert.equal(typeof run, 'function');
  assert.deepEqual(Object.getOwnPropertyNames(globalThis).sort(), before);
});

const PAGE = `<!doctype html><html lang="en"><head><title>Engine check</title></head><body>
<main><h1>Orders</h1><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
<a href="#a">more</a> <a href="#b">more</a>
<label>Name <input></label><input type="text" id="unlabelled">
<button></button><div role="button" tabindex="0">Pause</div>
<p style="color:#999;background:#fff">Low contrast</p></main></body></html>`;

const strip = (value) =>
  JSON.stringify(value, (k, v) => (/time|duration|At$|^ms$|elapsed/i.test(k) ? undefined : v));

test('scans as runa11yCoreInPage does, in every locale and option shape', { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage();
    await page.setContent(PAGE);
    const cases = [
      [{}, null],
      [{ output: { detail: 'findings' } }, null],
      [{ locale: 'xx' }, null],
      ...LOCALES.map((l) => [{ locale: l }, l]),
      [{ locale: 'ja-JP' }, 'ja-JP'],
      [{ locale: 'de-AT', messages: { 'de-AT': { report_title: 'AT' } } }, 'de-AT']
    ];
    for (const [engineOptions, locale] of cases) {
      const table = locale ? inPageEngine.localeSource(locale) : null;
      const expected = strip(
        await page.evaluate(
          ([src, eo]) => (0, eval)(src)('https://example.test/', null, eo, null),
          [`(${runa11yCoreInPage.toString()})`, engineOptions]
        )
      );
      const actual = strip(
        await page.evaluate(
          ([src, eo, t]) =>
            (0, eval)(src)('https://example.test/', null, eo, null, t ? JSON.parse(t) : null),
          [inPageEngine.source(), engineOptions, table]
        )
      );
      assert.ok(JSON.parse(expected).checksResults.length > 0);
      assert.ok(actual === expected, `differs for ${JSON.stringify(engineOptions)}`);
    }
  } finally {
    await browser.close();
  }
});

test('the same engine error reaches the caller', { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage();
    await page.setContent(PAGE);
    const code = (src) =>
      page.evaluate((s) => {
        try {
          (0, eval)(s)('https://example.test/', 'main[', {}, null);
          return null;
        } catch (e) {
          return [e.code, e.message];
        }
      }, src);
    assert.deepEqual(
      await code(inPageEngine.source()),
      await code(`(${runa11yCoreInPage.toString()})`)
    );
  } finally {
    await browser.close();
  }
});

test('loads and scans in a page whose CSP forbids eval', { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage();
    await page.route('https://csp.test/', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        headers: { 'content-security-policy': "default-src 'self'; script-src 'self'" },
        body: PAGE
      })
    );
    await page.goto('https://csp.test/');
    // An inline script, which the policy blocks, shows the policy is in force.
    assert.equal(
      await page.evaluate(() => {
        const s = document.createElement('script');
        s.textContent = 'window.__inlineRan = true';
        document.body.append(s);
        return window.__inlineRan === true;
      }),
      false
    );
    const result = await page.evaluate(
      (src) => (0, eval)(src)('https://csp.test/', null, {}, null),
      inPageEngine.source()
    );
    assert.ok(result.checksResults.length > 0);
  } finally {
    await browser.close();
  }
});
