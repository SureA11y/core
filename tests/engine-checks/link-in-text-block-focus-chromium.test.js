'use strict';

// link-in-text-block in Chromium: only the resting state is judged. A link
// that has focus when the page is scanned (the first focus of a modal
// dialog, or one a script focused) shows a focus ring only while it holds
// it, so the ring is no cue that sets it apart from its text.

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

// A #333 link without an underline in #000 text: told apart by color alone.
const SENTENCE =
  '<p style="color:#000">Read the <a id="l" href="#x" style="color:#333;text-decoration:none">policy link</a> in this paragraph text which is long enough.</p>';

test(
  'link-in-text-block: a focus ring held at scan time is no cue, in Chromium',
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    t.after(() => browser.close());
    const page = await browser.newPage();
    const outcome = async (body, style = '') => {
      await page.setContent(
        `<!doctype html><html lang="en"><head><title>t</title><style>${style}</style></head><body><main>${body}</main></body></html>`
      );
      await addBundle(page);
      return page.evaluate(() => {
        const c = window.a11ycore.runa11yCoreInPage(null, null, null, ['link-in-text-block'])
          .checksResults[0];
        return `${c.outcome} ${[
          ...new Set(
            (c.occurrences || []).map(
              (o) => o.reasonCode || (o.data && o.data.details && o.data.details.reasonCode)
            )
          )
        ].join(',')}`.trim();
      });
    };
    // The link takes the modal dialog's first focus.
    assert.equal(
      await outcome(`<dialog id="d">${SENTENCE}</dialog><script>d.showModal()</script>`),
      'fail COLOR_ONLY_DIFFERENTIATION'
    );
    // A script focused it, and a :focus rule draws an outline.
    assert.equal(
      await outcome(`${SENTENCE}<script>l.focus()</script>`, 'a:focus{outline:2px solid #000}'),
      'fail COLOR_ONLY_DIFFERENTIATION'
    );
    // An outline at rest is a cue, whether or not the link has focus.
    assert.equal(await outcome(SENTENCE, 'a{outline:2px solid #000}'), 'pass');
    assert.equal(
      await outcome(`${SENTENCE}<script>l.focus()</script>`, 'a{outline:2px solid #000}'),
      'pass'
    );
    assert.equal(
      await outcome(
        `<dialog id="d">${SENTENCE}</dialog><script>d.showModal()</script>`,
        'a{outline:2px solid #000}'
      ),
      'pass'
    );
  }
);
