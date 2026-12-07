'use strict';

/**
 * A ligature name an icon font draws as a pictured glyph is no text, so the
 * contrast rules leave it out where the page loaded that font; the word is
 * measured as text where the font did not load. An icon font of the page's
 * own is told by what it draws: fonts/ligature-icons.ttf draws its letters
 * one by one and "lightbulb", "home" and "menu" as one glyph each, so it
 * also leaves its ligatures out of label-in-name's visible label. Needs a
 * real layout.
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

const LOCAL = "local('Arial'), local('Helvetica'), local('DejaVu Sans'), local('Liberation Sans')";
const FACE = (src) => `@font-face{font-family:'Material Icons';src:${src}}`;
const ICON = ".ic{font-family:'Material Icons';color:#f7be2c;font-size:24px}";

// [description, style, markup, contrast-minimum outcome]
const CASES = [
  [
    'an icon a ::before draws',
    `${FACE(LOCAL)}${ICON} .ic::before{content:"lightbulb"}`,
    '<span class="ic" aria-hidden="true"></span>',
    'pass'
  ],
  [
    'an icon in an element',
    `${FACE(LOCAL)}${ICON}`,
    '<span class="ic" aria-hidden="true">lightbulb</span>',
    'pass'
  ],
  [
    'an icon with a snake_case name',
    `${FACE(LOCAL)}${ICON}`,
    '<span class="ic" aria-hidden="true">arrow_back</span>',
    'pass'
  ],
  [
    'the word, where the icon font did not load',
    `${FACE('url(https://fonts.example.test/none.woff2)')}${ICON}`,
    '<span class="ic" aria-hidden="true">lightbulb</span>',
    'fail'
  ],
  [
    'a sentence in the icon font',
    `${FACE(LOCAL)}${ICON}`,
    '<span class="ic">Read more here</span>',
    'fail'
  ],
  [
    'an icon font named after another family',
    `${FACE(LOCAL)}.ic{font-family:Arial,'Material Icons';color:#f7be2c}`,
    '<span class="ic">lightbulb</span>',
    'fail'
  ],
  [
    'text a ::before generates',
    `${FACE(LOCAL)}.lb::before{content:"New";color:#f7be2c}`,
    '<span class="lb"></span>',
    'fail'
  ]
];

const CUSTOM = `@font-face{font-family:Company-Icons-Outlined;src:url(data:font/ttf;base64,${fs
  .readFileSync(path.join(__dirname, 'fonts/ligature-icons.ttf'))
  .toString(
    'base64'
  )}) format('truetype')}@font-face{font-family:Missing-Icons;src:url(https://fonts.example.test/none.ttf)}`;
const OWN = '.oi{font-family:Company-Icons-Outlined;color:#f7be2c;font-size:24px}';
const MISSING = '.mi{font-family:Missing-Icons,sans-serif;color:#f7be2c;font-size:24px}';

// [description, style, markup, { rule: outcome }]
const OWN_FONT_CASES = [
  [
    'a ligature in an element',
    OWN,
    '<span class="oi" aria-hidden="true">lightbulb</span>',
    { 'contrast-minimum': 'pass' }
  ],
  [
    'a ligature a ::before draws, as mat-icon draws its fontIcon',
    `${OWN} mat-icon[fontIcon]::before{content:attr(fontIcon)}`,
    '<mat-icon class="oi" fontIcon="lightbulb" aria-hidden="true"></mat-icon>',
    { 'contrast-minimum': 'pass' }
  ],
  [
    'a word the font has no ligature for',
    OWN,
    '<span class="oi">hello</span>',
    { 'contrast-minimum': 'fail' }
  ],
  [
    'a ligature with ligatures turned off',
    `${OWN} .oi{font-variant-ligatures:none}`,
    '<span class="oi">lightbulb</span>',
    { 'contrast-minimum': 'fail' }
  ],
  [
    'the word, where the font did not load',
    MISSING,
    '<span class="mi">lightbulb</span>',
    { 'contrast-minimum': 'fail' }
  ],
  [
    'a ligature in a button named otherwise',
    OWN,
    '<button aria-label="Idea"><span class="oi" style="color:#000">lightbulb</span></button>',
    { 'label-in-name': 'notApplicable' }
  ],
  [
    'a ligature beside the label words',
    OWN,
    '<button aria-label="Save draft"><span class="oi" aria-hidden="true" style="color:#000">home</span> Save draft</button>',
    { 'label-in-name': 'pass' }
  ],
  [
    'the word in a button, where the font did not load',
    MISSING,
    '<button aria-label="Idea"><span class="mi" style="color:#000">lightbulb</span></button>',
    { 'label-in-name': 'fail' }
  ]
];

test('a ligature a page font of its own draws is no text, in Chromium', { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  try {
    for (const [name, style, markup, expected] of OWN_FONT_CASES) {
      await t.test(name, async () => {
        const page = await browser.newPage();
        try {
          await page.setContent(
            `<!doctype html><html lang="en"><head><title>t</title><style>body{background:#fbf8fd}${CUSTOM}${style}</style></head>` +
              `<body><p style="color:#000">You can create tasks on the Activity page</p>${markup}</body></html>`
          );
          await page.evaluate(() => Promise.allSettled([...document.fonts].map((f) => f.load())));
          await page.evaluate(BUNDLE);
          const rules = Object.keys(expected);
          const results = await page.evaluate(
            (ids) => window.a11ycore.runa11yCoreInPage(null, null, {}, ids).checksResults,
            rules
          );
          for (const rule of rules) {
            assert.equal(results.find((x) => x.ruleId === rule).outcome, expected[rule], rule);
          }
        } finally {
          await page.close();
        }
      });
    }
  } finally {
    await browser.close();
  }
});

test('an icon font glyph is not text for contrast, in Chromium', { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  try {
    for (const [name, style, markup, outcome] of CASES) {
      await t.test(name, async () => {
        const page = await browser.newPage();
        try {
          await page.setContent(
            `<!doctype html><html lang="en"><head><title>t</title><style>body{background:#fbf8fd}${style}</style></head>` +
              `<body><p style="color:#000">You can create tasks on the Activity page</p>${markup}</body></html>`
          );
          const loaded = await page.evaluate(async () => {
            await Promise.allSettled([...document.fonts].map((f) => f.load()));
            return [...document.fonts].some((f) => f.status === 'loaded');
          });
          if (!loaded && outcome === 'pass')
            return t.skip('no local font to stand in for the icon font');
          await page.evaluate(BUNDLE);
          const r = await page.evaluate(() =>
            window.a11ycore
              .runa11yCoreInPage(null, null, {}, ['contrast-minimum'])
              .checksResults.find((x) => x.ruleId === 'contrast-minimum')
          );
          assert.equal(r.outcome, outcome);
        } finally {
          await page.close();
        }
      });
    }
  } finally {
    await browser.close();
  }
});
