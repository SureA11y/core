'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  extractInPageRunnerSource,
  readEngineConstants,
  generateBrowserBundle,
  generateLocaleSideFile,
  staleLocaleFiles
} = require('../scripts/build-browser.js');

// A minimal, synthetic stand-in for src/core.js's real shape -- exercises
// the marker-based extraction logic in isolation, without depending on (or
// risking corrupting) the real ~3MB generated file. The two markers the
// real script searches for are the runa11yCoreInPage function SIGNATURE
// itself (start) and the cross-frame BANNER COMMENT text (end) -- not the
// in-page banner comment, which is decorative only.
function fakeCoreSource({ includeInPageSignature = true, includeCrossFrameBanner = true } = {}) {
  const inPageFn = includeInPageSignature
    ? 'function runa11yCoreInPage(pageUrl, contextSelector, engineOptions, runOnly) {\n  function startScan() {\n    return { url: pageUrl, checksResults: [] };\n  }\n  return startScan();\n}'
    : 'function renamedForThisTest(pageUrl, contextSelector, engineOptions, runOnly) {\n  function startScan() {\n    return { url: pageUrl, checksResults: [] };\n  }\n  return startScan();\n}';

  const crossFrameBanner = includeCrossFrameBanner
    ? '// SELF-CONTAINED cross-frame scanning for the "plain script injection"'
    : '// (banner removed for this test)';

  return `'use strict';

const ENGINE_TAG = "a11ycore";
const SCHEMA_VERSION = "1.0.0";

function runDomRulesInPage(pageUrl) {
  return { fake: true };
}

// =======================
// SELF-CONTAINED in-page runner for page.evaluate
// =======================
${inPageFn}

// =======================
${crossFrameBanner}
// consumption mode (see the comment above crossFrameRunnerSource's own
// definition earlier in this file for the full reasoning).
// =======================
const __a11yCoreCrossFrameApi = (function () { return {}; })();

module.exports = {
  ENGINE_TAG,
  SCHEMA_VERSION,
  runDomRulesInPage,
  runa11yCoreInPage
};
`;
}

test('extractInPageRunnerSource pulls out exactly the runa11yCoreInPage function body', () => {
  const source = extractInPageRunnerSource(fakeCoreSource());

  assert.match(
    source,
    /^function runa11yCoreInPage\(pageUrl, contextSelector, engineOptions, runOnly\) \{/
  );
  assert.match(source, /\}\s*$/);
  assert.equal(
    source.includes('runDomRulesInPage'),
    false,
    'must not include the Node-only section before it'
  );
  assert.equal(
    source.includes('__a11yCoreCrossFrameApi'),
    false,
    'must not include the cross-frame section after it'
  );
  assert.equal(source.includes('SELF-CONTAINED'), false, 'must not include either marker banner');
});

test('extractInPageRunnerSource throws a clear error if the runa11yCoreInPage signature is missing', () => {
  assert.throws(
    () => extractInPageRunnerSource(fakeCoreSource({ includeInPageSignature: false })),
    /could not locate runa11yCoreInPage/
  );
});

test('extractInPageRunnerSource throws a clear error if the cross-frame banner is missing', () => {
  assert.throws(
    () => extractInPageRunnerSource(fakeCoreSource({ includeCrossFrameBanner: false })),
    /could not locate runa11yCoreInPage/
  );
});

test('readEngineConstants reads ENGINE_TAG/SCHEMA_VERSION as written by build-core.js', () => {
  const { engineTag, schemaVersion } = readEngineConstants(fakeCoreSource());
  assert.equal(engineTag, '"a11ycore"');
  assert.equal(schemaVersion, '"1.0.0"');
});

test('readEngineConstants throws a clear error if the constants are missing', () => {
  const source = fakeCoreSource().replace('const ENGINE_TAG = "a11ycore";\n', '');
  assert.throws(() => readEngineConstants(source), /could not read ENGINE_TAG\/SCHEMA_VERSION/);
});

test('generateBrowserBundle produces a self-executing IIFE assigning window.a11ycore, needing no Node globals', () => {
  const bundle = generateBrowserBundle(fakeCoreSource());

  assert.match(bundle, /^\(function \(global\) \{/m);
  assert.match(bundle, /const api = \{/);
  assert.match(bundle, /global\.a11ycore = api;/);
  assert.match(bundle, /runa11yCoreInPage: function \(/);
  assert.match(bundle, /registerMessages: function \(/);
  assert.equal(/\brequire\s*\(/.test(bundle), false);
  // module.exports only where a module system provides it (#139).
  assert.deepEqual(bundle.match(/\bmodule\.exports\b[^\n]*/g), [
    "module.exports === 'object') {",
    'module.exports = api;'
  ]);
  assert.match(
    bundle,
    /if \(typeof module === 'object' && module && typeof module\.exports === 'object'\) \{/
  );
});

test('generateBrowserBundle starts the scan after the engine function has returned', () => {
  const source = fakeCoreSource().replace(
    '  function startScan() {\n',
    '  function startScan() {\n    if (!globalThis.returned) throw new Error("still running");\n'
  );
  const bundle = generateBrowserBundle(source).replace(
    /return prepareScan\((.*)\)\(\);/,
    'const scan = prepareScan($1); globalThis.returned = true; return scan();'
  );
  const window = {};
  require('node:vm').runInNewContext(
    bundle.replace(/\}\)\([^()]*\);\s*$/, '})(globalThis.page);'),
    { page: window }
  );
  assert.equal(window.a11ycore.runa11yCoreInPage('https://x.test/').url, 'https://x.test/');
});

test('generateBrowserBundle throws if the engine no longer ends by starting the scan', () => {
  const source = fakeCoreSource().replace('return startScan();', 'return null;');
  assert.throws(() => generateBrowserBundle(source), /no longer ends with startScan\(\)/);
});

test('generateLocaleSideFile registers its dictionary and refuses to run alone', () => {
  const side = generateLocaleSideFile('de', { a: 'Ä' });

  assert.match(side, /^\/\* SPDX-License-Identifier: MPL-2\.0 \*\//);
  assert.deepEqual(JSON.parse(side.match(/var messages = (\{.*\});/)[1]), { a: 'Ä' });
  assert.equal(/\brequire\s*\(/.test(side), false);

  // After the bundle, in a page: it registers the dictionary.
  const registered = [];
  const window = { a11ycore: { registerMessages: (...args) => registered.push(args) } };
  require('node:vm').runInNewContext(side, { window });
  // Objects made in another context: compared by value.
  assert.deepEqual(JSON.parse(JSON.stringify(registered)), [['de', { a: 'Ä' }]]);

  // Alone, in a page: it says what is missing.
  assert.throws(() => require('node:vm').runInNewContext(side, { window: {} }), {
    message: /load surea11y\.browser\.js first/
  });

  // Required as a module, with no bundle: it exports the dictionary.
  const module = { exports: {} };
  require('node:vm').runInNewContext(side, { module });
  assert.deepEqual(JSON.parse(JSON.stringify(module.exports)), {
    locale: 'de',
    messages: { a: 'Ä' }
  });
});

test('generateLocaleSideFile escapes a dictionary value that could close the script', () => {
  const side = generateLocaleSideFile('de', { a: '</script><script>x()' });
  const line = side.split('\n').find((l) => l.includes('var messages ='));

  assert.equal(line.includes('</script>'), false);
  assert.match(line, /\\u003c\/script>/);
});

test('staleLocaleFiles lists side files for locales that no longer exist', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-browser-test-'));
  for (const name of [
    'surea11y.i18n.de.js',
    'surea11y.i18n.zz.js',
    'surea11y.browser.js',
    'package.json'
  ]) {
    fs.writeFileSync(path.join(dir, name), '');
  }

  assert.deepEqual(staleLocaleFiles(new Set(['de']), dir), ['surea11y.i18n.zz.js']);
});

test('staleLocaleFiles keeps every side file that is still a locale', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-browser-test-'));
  fs.writeFileSync(path.join(dir, 'surea11y.i18n.de.js'), '');
  fs.writeFileSync(path.join(dir, 'surea11y.i18n.pt-BR.js'), '');

  assert.deepEqual(staleLocaleFiles(new Set(['de', 'pt-BR']), dir), []);
});

// The bundle as a module (#139): it set only window.a11ycore, so a bundler
// or require() that resolved @surea11y/core/browser got an empty object.
test('the browser bundle exports its API when loaded as a module', () => {
  const api = require('../surea11y.browser.js');
  assert.deepEqual(Object.keys(api).sort(), [
    'ENGINE_TAG',
    'SCHEMA_VERSION',
    'clearHighlights',
    'evidenceState',
    'getAnnouncements',
    'getMargins',
    'highlight',
    'inspect',
    'openReport',
    'preloadStyleSheets',
    'registerMessages',
    'run',
    'runa11yCoreInPage',
    'runa11yCoreInPageAsync',
    'table',
    'version',
    'waitForPageReady'
  ]);
  // The ES module entry names every one of them (it had left two out).
  const mjs = fs.readFileSync(path.join(__dirname, '..', 'surea11y.browser.mjs'), 'utf8');
  const named = /export const \{([^}]*)\} = a11ycore;/
    .exec(mjs)[1]
    .split(',')
    .map((n) => n.trim());
  assert.deepEqual(named.filter(Boolean).sort(), Object.keys(api).sort());
  assert.equal(typeof api.runa11yCoreInPage, 'function');
  assert.equal(api.ENGINE_TAG, 'a11ycore');
  assert.equal(
    require.resolve('@surea11y/core/browser'),
    require.resolve('../surea11y.browser.js')
  );
});

test('the browser bundle is ASCII, and each locale file is wherever that is smaller to hold', () => {
  const ROOT = path.join(__dirname, '..');
  const nonAscii = (text) => (text.match(/[\u0080-￿]/g) || []).length;
  assert.equal(nonAscii(fs.readFileSync(path.join(ROOT, 'surea11y.browser.js'), 'utf8')), 0);
  const files = fs.readdirSync(ROOT).filter((f) => /^surea11y\.i18n\.[^.]+\.js$/.test(f));
  assert.ok(files.length > 0);
  for (const file of files) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (nonAscii(text) === 0) continue;
    // Kept as written: escaped, each character takes six where it took two.
    assert.ok(nonAscii(text) * 6 + (text.length - nonAscii(text)) >= text.length * 2, file);
  }
});
