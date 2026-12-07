'use strict';

/**
 * Under a scope, text-spacing-content-loss measures text outside it only
 * where it can come to overlap the scope's text, wherever that text sits in
 * the document. Needs a real layout.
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

const WORDS = Array.from({ length: 14 }, (_, i) => 'word' + i).join(' ');
const BOX = `<div id="in" style="height:40px;width:300px"><p style="margin:0">${WORDS}</p></div>`;
const OVER = (top) =>
  `<b class="out" style="position:absolute;top:${top}px;left:0">Text placed below it</b>`;

const PAGES = {
  'placed after it': `<div style="position:relative">${BOX}${OVER(50)}</div>`,
  'far from it in the tree': `<div style="position:relative">${BOX}${'<p>filler</p>'.repeat(300)}${OVER(50)}</div>`,
  'in a scaled box': `<div style="position:relative;transform:scale(1.3);transform-origin:0 0">${BOX}${OVER(50)}</div>`,
  'on a scrolled page': `<div style="height:900px"></div><div style="position:relative">${BOX}${OVER(50)}</div><div style="height:3000px"></div><script>scrollTo(0, 800)</script>`,
  'slotted into a shadow root': `<div style="position:relative">${BOX}<x-host style="position:absolute;top:50px;left:0"><b slot="s">Slotted text below it</b></x-host></div><script>customElements.define('x-host', class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<slot name=s></slot>'; } });</script>`
};

async function codesUnder(browser, body, context) {
  const p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  try {
    await p.setContent(
      `<!doctype html><html lang="en"><head><title>t</title></head><body>${body}</body></html>`
    );
    await p.evaluate(BUNDLE);
    return await p.evaluate((context) => {
      const r = window.a11ycore.runa11yCoreInPage(null, context, {}, ['text-spacing-content-loss']);
      const c = r.checksResults.find((x) => x.ruleId === 'text-spacing-content-loss');
      return c.occurrences.map((o) => o.data.details.reasonCode).sort();
    }, context);
  } finally {
    await p.close();
  }
}

for (const [name, body] of Object.entries(PAGES)) {
  test(
    `text-spacing under a scope finds text outside it coming to overlap, ${name}`,
    { skip },
    async () => {
      const browser = await chromium.launch({ executablePath });
      try {
        assert.deepEqual(await codesUnder(browser, body, '#in'), ['TEXT_OVERLAPS']);
      } finally {
        await browser.close();
      }
    }
  );
}

test(
  'text-spacing under a scope leaves out text outside it that stays clear',
  { skip },
  async () => {
    const browser = await chromium.launch({ executablePath });
    try {
      const body = `<div style="position:relative">${BOX}${OVER(160)}</div>`;
      assert.deepEqual(await codesUnder(browser, body, '#in'), []);
    } finally {
      await browser.close();
    }
  }
);
