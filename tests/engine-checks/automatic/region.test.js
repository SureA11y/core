'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'region';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: pass when all top-level content is inside a landmark`, () => {
  const html = `<!doctype html><html><body><header>H</header><main>Content</main><footer>F</footer></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when body has no text-bearing children`, () => {
  const html = `<!doctype html><html><body><script>1;</script></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when a direct child of body has text but is not a landmark`, () => {
  const html = `<!doctype html><html><body><main>Content</main><p id="a">Stray</p></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'CONTENT_OUTSIDE_LANDMARK');
});

test(`${RULE_ID}: content inside a <search> element is inside a landmark`, () => {
  const html = `<!doctype html><html><body><main>Content</main><search><p>Find a product</p></search></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail for content inside an unnamed role="region", which is not a landmark (Core-AAM)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><div role="region" id="a"><p>Stray</p></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><p id="a">Stray</p></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Page content should be inside a landmark region');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/region-all-scenarios.html)`, () => {
  const fixturePath = path.join(__dirname, '../..', 'fixtures', 'region-all-scenarios.html');
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'rg_case_01'));
});

test(`region: notApplicable when contextSelector scopes narrower than the whole document (fragment-scan applicability)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><p id="a">Stray</p></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: ['region'], contextSelector: 'body' });
  assertRule(result, 'region', 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`region: notApplicable when engineOptions.fragment is true, even unscoped`, () => {
  const html = `<!doctype html><html><body><main>Content</main><p id="a">Stray</p></body></html>`;
  const result = runa11yCoreOnHtml(html, {
    runOnly: ['region'],
    engineOptions: { fragment: true }
  });
  assertRule(result, 'region', 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// --- Recursive walk: a modern framework's single root mount div is a
// common real-world <body> shape -- the check must recurse through it
// rather than treating it as one opaque top-level candidate.

test(`${RULE_ID}: recurses through a single SPA-style root wrapper div to find the real landmarks and the real gap`, () => {
  const html = `<!doctype html><html><body><div id="root">
    <header>Site header</header>
    <div class="content-wrap">
      <p id="orphan1">Stray paragraph one.</p>
      <p id="orphan2">Stray paragraph two, right next to it.</p>
    </div>
    <main>Real content</main>
    <footer>Site footer</footer>
  </div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  // Both orphan paragraphs collapse into their shared, tightest-possible
  // ancestor (.content-wrap) -- not the whole #root wrapper (which also
  // legitimately contains the header/main/footer landmarks).
  assert.ok(rule.occurrences[0].html.includes('id="orphan1"'));
  assert.ok(rule.occurrences[0].html.includes('id="orphan2"'));
  assert.ok(!rule.occurrences[0].html.includes('Site header'));
  assert.ok(!rule.occurrences[0].html.includes('Real content'));
});

test(`${RULE_ID}: pass when a single SPA-style root div's content is entirely landmarked`, () => {
  const html = `<!doctype html><html><body><div id="root"><header>H</header><main>Content</main><footer>F</footer></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a floating button outside any landmark is exempt (deliberate scope choice)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><button>Back to top</button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: an open dialog outside any landmark is exempt (it's its own modal context)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><div role="dialog" aria-label="x">Modal text</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a live region (role=status) outside any landmark is exempt (self-contained announced area)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><div role="status">Saved!</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: an <svg> outside any landmark is exempt (decorative/icon graphics, not text content)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><svg><text>icon label</text></svg></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a resolvable "skip to content" link outside any landmark is exempt`, () => {
  const html = `<!doctype html><html><body><a href="#main">Skip to content</a><main id="main">Content</main></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a skip-link-shaped anchor with an unresolvable target is NOT exempt (not a real skip link)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><a href="#nope">Broken anchor text</a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(
    hasOccurrenceForId(rule, 'nope') || rule.occurrences[0].html.includes('Broken anchor text')
  );
});

test(`${RULE_ID}: an empty, non-text focus-trap sentinel div (MUI-style <div tabindex="0">) is never flagged (no own content, no false positive)`, () => {
  const html = `<!doctype html><html><body><main>Content</main><div tabindex="0" data-testid="sentinelStart"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when the only landmark is empty, since there is no content to place`, () => {
  const html = `<!doctype html><html><body><main></main></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: never passes when the walk stopped at its node budget, since the rest of the page went unchecked`, () => {
  const html = `<!doctype html><html><body><main>Content</main>${'<div></div>'.repeat(20001)}</body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a live-region or button role is read from a fallback list, in any case (#91)`, () => {
  // role="foo status" and role="BUTTON" are not content needing a landmark.
  const html = `<!doctype html><html><body><main>Content</main>
    <div role="foo status">Saved</div><div role="BUTTON" tabindex="0">Menu</div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

// excludeSelectors (#130): the rule walked the page itself and never
// asked whether an element was excluded, so an excluded cookie banner
// was still reported.
test(`${RULE_ID}: content matched by excludeSelectors is left out, globally and for the rule`, () => {
  const scan = (body, selectors) =>
    [
      runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, {
        engineOptions: { excludeSelectors: selectors },
        runOnly: [RULE_ID]
      }),
      runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, {
        rules: { [RULE_ID]: { excludeSelectors: selectors } },
        runOnly: [RULE_ID]
      })
    ].map((r) => r.checksResults.find((c) => c.ruleId === RULE_ID));

  for (const rule of scan('<div id="banner"><p>Cookie text</p></div><main>Content</main>', [
    '#banner'
  ])) {
    assert.strictEqual(rule.outcome, 'pass');
  }
  for (const rule of scan(
    '<div id="banner"><p>Cookie text</p></div><p id="stray">Stray</p><main>Content</main>',
    ['#banner']
  )) {
    assert.strictEqual(rule.outcome, 'fail');
    assert.ok(hasOccurrenceForId(rule, 'stray'));
    assert.ok(!hasOccurrenceForId(rule, 'banner'));
  }
  // A gap never takes excluded content in: the stray paragraphs around
  // the banner are reported, not their wrapper.
  for (const rule of scan(
    '<div id="wrap"><p id="s1">Stray one</p><div id="banner">Cookie</div><p id="s2">Stray two</p></div><main>Content</main>',
    ['#banner']
  )) {
    assert.strictEqual(rule.outcome, 'fail');
    assert.ok(hasOccurrenceForId(rule, 's1') && hasOccurrenceForId(rule, 's2'));
    assert.ok(!rule.occurrences.some((o) => o.html.includes('id="wrap"')));
  }
  for (const rule of scan('<div class="ad"><span>Ad</span></div><main>Content</main>', [
    '.ad span'
  ])) {
    assert.strictEqual(rule.outcome, 'pass');
  }
});

// Text directly in <body> has no element of its own, but it is content
// outside every landmark all the same: reported on <body>, quoted.
test(`${RULE_ID}: text directly in <body> is outside every landmark (round 8, NA-10)`, () => {
  const html = `<!doctype html><html lang="en"><head><title>LM</title></head><body>This is an important notice about your account.<main><h1>T</h1></main></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  const occ = rule.occurrences[0];
  assert.strictEqual(occ.data.details.reasonCode, 'CONTENT_OUTSIDE_LANDMARK');
  assert.strictEqual(occ.data.details.element, 'body');
  assert.strictEqual(occ.i18n.summaryKey, 'region_summary_cantTell_bodyText');
  assert.strictEqual(occ.i18n.params.text, 'This is an important notice about your account.');

  const blank = `<!doctype html><html lang="en"><head><title>LM</title></head><body>
    <main><h1>T</h1></main>
  </body></html>`;
  assertRule(runa11yCoreOnHtml(blank, { runOnly: [RULE_ID] }), RULE_ID, 'pass', {
    maxOccurrences: 0
  });
});

// A decorative image nothing overrides is left out of the accessibility
// tree (Chromium ignores it): a tracking pixel outside the landmarks is no
// content that needs one. One a global ARIA attribute or focusability keeps
// in the tree is still asked about.
test(`${RULE_ID}: a decorative <img> outside the landmarks is not asked about (round 9, N9-10)`, () => {
  const page = (extra) =>
    `<!doctype html><html lang="en"><head><title>t</title></head><body><header>h</header><main>x</main><footer>f</footer>${extra}</body></html>`;
  for (const extra of [
    '<img src="https://px.example/p.gif" width="1" height="1" alt="" border="0">',
    '<img src="bg.png" role="presentation">',
    '<div><img src="bg.png" role="none" alt="Background"></div>'
  ]) {
    assertRule(runa11yCoreOnHtml(page(extra), { runOnly: [RULE_ID] }), RULE_ID, 'pass', {
      minOccurrences: 0,
      maxOccurrences: 0
    });
  }
  for (const extra of [
    '<img src="p.gif" alt="" aria-label="Logo">',
    '<img src="p.gif" role="none" tabindex="0">',
    '<img src="p.gif" alt="Logo">'
  ]) {
    assertRule(runa11yCoreOnHtml(page(extra), { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
  }
});

test(`${RULE_ID}: an iframe outside every landmark is asked about, content beside it fails`, () => {
  const scan = (body) =>
    runa11yCoreOnHtml(`<!doctype html><html><body><main>x</main>${body}</body></html>`, {
      runOnly: [RULE_ID]
    });
  const frame = '<iframe id="f" src="about:blank" title="Map"></iframe>';
  const alone = assertRule(scan(frame), RULE_ID, 'cantTell');
  assert.deepEqual(
    alone.occurrences.map((o) => o.occurrenceOutcome),
    ['cantTell']
  );
  const both = assertRule(scan(`${frame}<p id="p">Stray</p>`), RULE_ID, 'fail');
  assert.deepEqual(
    both.occurrences.map((o) => [o.html.slice(1, 3), o.occurrenceOutcome]),
    [
      ['p ', 'fail'],
      ['if', 'cantTell']
    ]
  );
});
