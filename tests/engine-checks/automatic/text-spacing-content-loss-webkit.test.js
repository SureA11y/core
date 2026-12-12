'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { webkit } = require('playwright');
const { addBundle } = require('../../helpers/browserBundle');

const launch = () => webkit.launch().catch(() => null);

test('text-spacing-content-loss reads a letter and its accents, or an emoji, as one', async (t) => {
  const browser = await launch();
  if (!browser) return t.skip('WebKit is not installed');
  try {
    const page = await browser.newPage();
    await page.setContent(
      `<!doctype html><html lang="fr"><head><title>t</title>
      <style>.b{white-space:nowrap;overflow:hidden}</style></head><body>
      <div class="b" id="accents">Café déjà vu élève</div>
      <div class="b" id="emoji">Family time \u{1F468}‍\u{1F469}‍\u{1F467}‍\u{1F466}\u{1F468}‍\u{1F469}‍\u{1F467}</div>
      </body></html>`
    );
    // Each box just fits its text, set by a style sheet as an author would.
    await page.evaluate(() => {
      const css = [...document.querySelectorAll('.b')]
        .map((el) => {
          const probe = document.createElement('span');
          probe.textContent = el.textContent;
          probe.style.whiteSpace = 'nowrap';
          el.before(probe);
          const width = probe.getBoundingClientRect().width + 1;
          probe.remove();
          return `#${el.id}{width:${width}px}`;
        })
        .join('');
      document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
    });
    await addBundle(page);
    const result = await page.evaluate(() =>
      window.a11ycore.runa11yCoreInPage(
        null,
        null,
        { runOnly: ['text-spacing-content-loss'] },
        null
      )
    );
    const check = result.checksResults.find((c) => c.ruleId === 'text-spacing-content-loss');
    const hidden = check.occurrences.map((o) => o.data.details.hiddenText);
    assert.equal(hidden.length, 2, JSON.stringify(hidden));
    for (const h of hidden) assert.ok(h && !/^[\p{M}‍]/u.test(h), JSON.stringify(h));
  } finally {
    await browser.close();
  }
});
