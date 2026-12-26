'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');
const { chromium, executablePath, skip } = require('../../helpers/chromium');
const { addBundle } = require('../../helpers/browserBundle');

const RULE_ID = 'link-in-text-block';
const CASES = require('./link-in-text-block-image-cases.js');

const page = (body) =>
  `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`;

test(`${RULE_ID}: marks over a gradient or an image, under jsdom`, () => {
  for (const [label, body, expected] of CASES) {
    const r = runa11yCoreOnHtml(page(body), { runOnly: [RULE_ID] });
    assert.equal(r.checksResults.find((c) => c.ruleId === RULE_ID).outcome, expected, label);
  }
});

test(`${RULE_ID}: marks over a gradient or an image, in Chromium`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const p = await browser.newPage();
  for (const [label, body, expected] of CASES) {
    await p.setContent(page(body));
    await addBundle(p);
    const outcome = await p.evaluate(
      (id) => window.a11ycore.runa11yCoreInPage(null, null, {}, [id]).checksResults[0].outcome,
      RULE_ID
    );
    assert.equal(outcome, expected, label);
  }
});
