'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'image-redundant-alt';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no image has alt text`, () => {
  const html = `<!doctype html><html><body><a href="/">Home</a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when alt text differs from adjacent text`, () => {
  const html = `<!doctype html><html><body><a href="/"><img alt="Home icon">Home</a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when alt text duplicates adjacent text`, () => {
  const html = `<!doctype html><html><body><a href="/"><img id="a" alt="Home">Home</a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'IMAGE_ALT_REDUNDANT');
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><a href="/"><img id="a" alt="Home">Home</a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Image alt text must not duplicate adjacent visible text');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/image-redundant-alt-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'image-redundant-alt-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'ira_case_02'));
  assert.ok(!hasOccurrenceForId(rule, 'ira_case_01'));
  assert.ok(!hasOccurrenceForId(rule, 'ira_case_03'));
});

// Regression coverage for a bug found while extending direct coverage of
// this rule: an aria-hidden sibling is never actually announced to
// assistive technology, so its text can't cause the "same words twice"
// double-announcement this rule exists to catch. Counting it anyway
// flagged a redundancy that doesn't exist in what AT users actually hear.
test(`${RULE_ID}: an aria-hidden sibling's matching text is not flagged (it's never announced to AT, so there's no real double-announcement)`, () => {
  const html = `<!doctype html><html><body><a href="/"><img src="home.png" alt="Home"><span aria-hidden="true">Home</span></a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// The text beside a parent's images is read once per parent, not once per
// image: a gallery of N images used to read its siblings' text N times
// (#124). The sibling's textContent reads are counted.
test(`${RULE_ID}: a parent's text is read once for all of its images`, () => {
  const { createDom, runa11yCoreOnDom } = require('../../helpers/runa11yCoreOnHtml');
  const dom = createDom(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><div><span id="s">Caption</span>${'<img alt="photo" src="p.png">'.repeat(200)}</div></body></html>`
  );
  const win = dom.window;
  const span = win.document.getElementById('s');
  const original = Object.getOwnPropertyDescriptor(win.Node.prototype, 'textContent');
  let reads = 0;
  Object.defineProperty(win.Node.prototype, 'textContent', {
    configurable: true,
    get() {
      if (this === span) reads += 1;
      return original.get.call(this);
    },
    set: original.set
  });
  try {
    runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  } finally {
    Object.defineProperty(win.Node.prototype, 'textContent', original);
  }
  assert.ok(reads <= 2, `read ${reads} times`);
});

test(`${RULE_ID}: every image in a parent is still judged against its text`, () => {
  const html = `<!doctype html><html><body><div>${'<img alt="photo" src="p.png">'.repeat(30)} photo</div><a href="/"><img src="a.png" alt="Logo"><img src="b.png" alt="Home"> Home</a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 31, maxOccurrences: 31 });
  assert.ok(rule.occurrences.some((o) => o.html.includes('alt="Home"')));
  assert.ok(!rule.occurrences.some((o) => o.html.includes('alt="Logo"')));
});

// The repetition is a fact the page states, and this best practice never
// fails: it leans fail, unless a presentational role may keep the alt from
// being read.
test(`${RULE_ID}: leans fail, except on an image with role="presentation"`, () => {
  const run = (img) =>
    assertRule(
      runa11yCoreOnHtml(`<!doctype html><html><body><a href="/">${img}Home</a></body></html>`, {
        runOnly: [RULE_ID]
      }),
      RULE_ID,
      'cantTell',
      { minOccurrences: 1, maxOccurrences: 1 }
    ).occurrences[0];
  const o = run('<img alt="Home">');
  assert.strictEqual(o.lean.toward, 'fail');
  assert.strictEqual(o.lean.i18n.whyKey, 'imageRedundantAlt_lean_why');
  assert.strictEqual(run('<img alt="Home" role="presentation">').lean, undefined);
});

for (const [name, body, found] of [
  [
    'the link around both',
    '<a href="/"><span><img id="i" alt="Home"></span><span>Home</span></a>',
    true
  ],
  ['the button around both', '<button><span><img id="i" alt="Home"></span> Home</button>', true],
  [
    'a block that is no control',
    '<div><span><img id="i" alt="Home"></span><span>Home</span></div>',
    false
  ],
  [
    'a link that says more',
    '<a href="/"><span><img id="i" alt="Home"></span><span>Home page</span></a>',
    false
  ]
]) {
  test(`${RULE_ID}: ${found ? 'cantTell' : 'notApplicable'} when the text is in ${name}`, () => {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, {
      runOnly: [RULE_ID]
    });
    const n = found ? 1 : 0;
    const rule = assertRule(result, RULE_ID, found ? 'cantTell' : 'notApplicable', {
      minOccurrences: n,
      maxOccurrences: n
    });
    if (found) assert.ok(hasOccurrenceForId(rule, 'i'));
  });
}
