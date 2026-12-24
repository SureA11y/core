'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'aria-prohibited-attr';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

function getOccurrenceForId(rule, id) {
  return (rule.occurrences || []).find(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when nothing is present at all (no role, no naming attributes)`, () => {
  const html = `<!doctype html><html><body><div id="a"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when role does not prohibit naming`, () => {
  const html = `<!doctype html><html><body><div id="a" role="button" aria-label="Submit"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when a naming-prohibited role has no naming attribute`, () => {
  const html = `<!doctype html><html><body><div id="a" role="generic"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when aria-label is present on a naming-prohibited role`, () => {
  const html = `<!doctype html><html><body><div id="a" tabindex="0" role="generic" aria-label="Something"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-label');
  assert.equal(rule.occurrences[0].data.details.role, 'generic');
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_PROHIBITED');
});

test(`${RULE_ID}: fail when aria-labelledby is present on a naming-prohibited role`, () => {
  const html = `<!doctype html><html><body><span id="lbl">Label</span><strong id="a" tabindex="0" role="strong" aria-labelledby="lbl"></strong></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-labelledby');
});

test(`${RULE_ID}: fail when aria-label is present on role="mark"`, () => {
  const html = `<!doctype html><html><body><div id="a" tabindex="0" role="mark" aria-label="Highlighted"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.role, 'mark');
});

test(`${RULE_ID}: fail when aria-label is present on role="presentation"`, () => {
  const html = `<!doctype html><html><body><div id="a" onclick="openMenu()" role="presentation" aria-label="Something"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.role, 'presentation');
});

test(`${RULE_ID}: fail when aria-labelledby is present on role="none" ("none" is "presentation"'s ARIA 1.2 alias)`, () => {
  const html = `<!doctype html><html><body><span id="lbl">Label</span><div id="a" onclick="openMenu()" role="none" aria-labelledby="lbl"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.role, 'none');
});

test(`${RULE_ID}: reports one occurrence per prohibited naming attribute on the same element`, () => {
  const html = `<!doctype html><html><body><span id="lbl">Label</span><div id="a" tabindex="0" role="paragraph" aria-label="Something" aria-labelledby="lbl"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const attrs = rule.occurrences.map((o) => o.data.details.attr).sort();
  assert.deepStrictEqual(attrs, ['aria-label', 'aria-labelledby']);
});

test(`${RULE_ID}: pass when naming attribute is empty/whitespace`, () => {
  const html = `<!doctype html><html><body><div id="a" role="generic" aria-label="   "></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when aria-label is on a roleless span with no content fallback`, () => {
  const html = `<!doctype html><html><body><span id="a" aria-label="party_parrot" class="emoji-mart-emoji-custom"></span></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-label');
  assert.equal(rule.occurrences[0].data.details.role, null);
  assert.equal(
    rule.occurrences[0].data.details.reasonCode,
    'ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN'
  );
});

test(`${RULE_ID}: cantTell when aria-labelledby is on a roleless div with no content fallback`, () => {
  const html = `<!doctype html><html><body><span id="lbl">Label</span><div id="a" aria-labelledby="lbl"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-labelledby');
});

test(`${RULE_ID}: cantTell when aria-label is on a span carrying an INVALID role="" token (not a recognized ARIA role) with no content fallback, must not be silently skipped as "has a real role"`, () => {
  const html = `<!doctype html><html><body><span id="a" role="totally-bogus-not-a-real-role" aria-label="icon-only" class="icon-x"></span></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-label');
  assert.equal(rule.occurrences[0].data.details.role, null);
  assert.equal(
    rule.occurrences[0].data.details.reasonCode,
    'ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN'
  );
});

test(`${RULE_ID}: cantTell when aria-label is on a roleless span that already has content-derived text`, () => {
  const html = `<!doctype html><html><body><span id="a" aria-label="Custom label">Visible text</span></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(
    rule.occurrences[0].data.details.reasonCode,
    'ARIA_ATTR_PROHIBITED_ROLELESS_NEEDS_REVIEW'
  );
});

test(`${RULE_ID}: mixed fail + cantTell occurrences on one page preserve per-occurrence outcome tier`, () => {
  const html = `<!doctype html><html><body>
    <span id="roleless_canttell" aria-label="Custom label">Visible text</span>
    <span id="roleless_fail" tabindex="0" aria-label="icon-only"></span>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const cantTellOccurrence = getOccurrenceForId(rule, 'roleless_canttell');
  const failOccurrence = getOccurrenceForId(rule, 'roleless_fail');
  assert.ok(cantTellOccurrence);
  assert.ok(failOccurrence);
  assert.strictEqual(cantTellOccurrence.occurrenceOutcome, 'cantTell');
  assert.strictEqual(failOccurrence.occurrenceOutcome, 'fail');
});

test(`${RULE_ID}: pass (exempted, not notApplicable: the rule did evaluate this candidate) when a roleless span with aria-label sits inside a widget-type role`, () => {
  const html = `<!doctype html><html><body><div role="slider" aria-valuenow="5"><span id="a" aria-label="thumb"></span></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass (not flagged) when aria-label is on a tag with a real native role (e.g. a bare <button>)`, () => {
  const html = `<!doctype html><html><body><button id="a" aria-label="Close"></button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when aria-label is on a roleless tag not in the curated list (e.g. <section>, handled elsewhere)`, () => {
  const html = `<!doctype html><html><body><section id="a" aria-label="Widget region"></section></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when aria-label is on a custom element that is not defined and has no content`, () => {
  const html = `<!doctype html><html><body><play-button id="a" aria-label="Play The Odyssey trailer"></play-button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-label');
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'role_internals');
});

test(`${RULE_ID}: fail when an undefined custom element has a misspelled role`, () => {
  const html = `<!doctype html><html><body><play-button role="buton" aria-label="Play"></play-button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
});

test(`${RULE_ID}: cantTell when aria-labelledby is on a roleless autonomous custom element that already has content-derived text`, () => {
  const html = `<!doctype html><html><body><span id="lbl">Guides</span><app-carousel id="a" aria-labelledby="lbl">Some visible content</app-carousel></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: notApplicable when aria-label is on a custom element that also has an explicit, real role (e.g. role="button" on the custom tag)`, () => {
  const html = `<!doctype html><html><body><play-button id="a" role="button" aria-label="Play"></play-button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable for a spec-reserved hyphenated (non-custom-element) tag like <missing-glyph>, not misclassified as an autonomous custom element`, () => {
  const html = `<!doctype html><html><body><missing-glyph id="a" aria-label="Fallback glyph"></missing-glyph></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a roleless element with hidden="until-found" is still evaluated for its own aria-labelledby, unlike a plain [hidden]`, () => {
  const html = `<!doctype html><html><body>
    <button id="btn_panel">Question</button>
    <div id="panel" hidden="until-found" aria-labelledby="btn_panel">Some real answer content here.</div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'panel'));
});

test(`${RULE_ID}: notApplicable when the SAME roleless element instead has a plain [hidden] attribute (not "until-found"), the panel itself stays excluded`, () => {
  const html = `<!doctype html><html><body>
    <button id="btn_panel">Question</button>
    <div id="panel" hidden aria-labelledby="btn_panel">Some real answer content here.</div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><div id="a" tabindex="0" role="generic" aria-label="Something"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1 });
  assert.strictEqual(
    rule.title,
    'ARIA naming attributes must not be used on roles that prohibit them'
  );
});

test(`${RULE_ID}: aria-label on a native <caption> (implicit role caption) whose text names it is asked about`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body>
    <table><caption id="a" aria-label="x">c</caption><tr><td>1</td></tr></table>
    <table><caption id="b">Plain</caption><tr><td>1</td></tr></table>
  </body></html>`;
  for (const engineOptions of [{}, { profile: 'wcag22-aa' }]) {
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID], engineOptions });
    const rule = assertRule(result, RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.ok(hasOccurrenceForId(rule, 'a'));
    assert.equal(rule.occurrences[0].data.details.role, 'caption');
    assert.equal(rule.occurrences[0].uncertainty.code, 'spec-only');
    assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_PROHIBITED');
  }
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/aria-prohibited-attr-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'aria-prohibited-attr-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 12, maxOccurrences: 12 });

  const expectedIds = [
    'apa_case_03',
    'apa_case_04',
    'apa_case_05',
    'apa_case_07',
    'apa_case_08',
    'apa_case_09',
    'apa_case_10',
    'apa_case_11',
    'apa_case_16',
    'apa_case_17',
    'apa_case_18'
  ];
  const expectedNoOccIds = [
    'apa_case_01',
    'apa_case_02',
    'apa_case_06',
    'apa_case_12',
    'apa_case_13',
    'apa_case_14'
  ];

  for (const id of expectedIds) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of expectedNoOccIds) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
  const failed = rule.occurrences.filter((o) => o.occurrenceOutcome === 'fail');
  assert.deepEqual(
    failed.map((o) => o.html.match(/id="(\w+)"/)[1]),
    ['apa_case_18']
  );
});

test(`${RULE_ID}: a role description on an element with no role, or the generic role, is asked about whatever its content (WAI-ARIA 1.3; ACT kb1m8s)`, () => {
  const html = `<!doctype html><html><body>
    <div aria-roledescription="Banana text">I like bananas</div>
    <span role="generic" aria-brailleroledescription="bnn">I like bananas</span>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  // It refines no control, so the WAI-ARIA violation is reported for review.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: aria-braillelabel is prohibited where a name is (WAI-ARIA 1.3; ACT kb1m8s)`, () => {
  const html = `<!doctype html><html><body>
    <span role="code" aria-braillelabel="x">x</span>
    <span role="code" tabindex="0" aria-braillelabel="y"></span>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  // Asked about where the element's text names it, failed on a control nothing names.
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  assert.deepEqual(rule.occurrences.map((o) => o.occurrenceOutcome).sort(), ['cantTell', 'fail']);
});

test(`${RULE_ID}: a role description on a role that supports one is not this rule's concern`, () => {
  const html = `<!doctype html><html><body>
    <button aria-roledescription="toggle">Bold</button>
    <div role="heading" aria-level="2" aria-braillelabel="I like bananas">I ❤️ Bananas</div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assert.notStrictEqual(result.checksResults.find((r) => r.ruleId === RULE_ID).outcome, 'fail');
});

// Leans: which way each undecided finding points.
function leanOn(html, id, ruleId = RULE_ID) {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body>${html}</body></html>`,
    { runOnly: [ruleId] }
  );
  const rule = assertRule(result, ruleId, 'cantTell', { minOccurrences: 1 });
  const occ = rule.occurrences.find(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
  assert.ok(occ, `expected an occurrence on #${id}`);
  assert.strictEqual(occ.occurrenceOutcome || 'cantTell', 'cantTell');
  return occ.lean;
}

test(`${RULE_ID}: leans pass when the element's text already says what the label says`, () => {
  const lean = leanOn('<span id="a" aria-label="3 items">3 items in cart</span>', 'a');
  assert.strictEqual(lean.toward, 'pass');
  assert.strictEqual(lean.i18n.whyKey, 'ariaProhibitedAttr_lean_why_inContent');
});

test(`${RULE_ID}: leans fail when the label has words the text lacks`, () => {
  const lean = leanOn('<span id="a" aria-label="Price in euros">12</span>', 'a');
  assert.strictEqual(lean.toward, 'fail');
  assert.strictEqual(lean.i18n.whyKey, 'ariaProhibitedAttr_lean_why_extraWords');
});

test(`${RULE_ID}: no lean when the label's words are all in the text, in another order`, () => {
  assert.strictEqual(leanOn('<span id="a" aria-label="items 3">3 items</span>', 'a'), undefined);
});

// A prohibited label on an element whose own text already names it loses
// nothing WCAG requires for certain: the explicit-role path is graded as the
// path for elements with no role is.
test(`${RULE_ID}: a prohibited label is asked about where the element's text names it, and fails on a control nothing names`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body>
    <p role="paragraph" id="a" aria-label="Intro">Welcome to the shop</p>
    <span role="presentation" onclick="rate()" id="b" aria-label="Rating 4 of 5"></span>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const tier = (id) =>
    rule.occurrences.find((o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`))
      .occurrenceOutcome;
  assert.equal(tier('a'), 'cantTell');
  assert.equal(tier('b'), 'fail');
});

// The message names the cause the rule found: the element and the root
// cause, in the summary and hint, with their i18n keys.
function messageOccurrence(html, match) {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body>${html}</body></html>`,
    {
      runOnly: [RULE_ID]
    }
  );
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  assert.ok(rule, 'rule ran');
  const occ = (rule.occurrences || []).find((o) => String(o.html || '').includes(match));
  assert.ok(occ, `an occurrence for ${match}`);
  return occ;
}

test(`${RULE_ID}: a misspelled role is named as why the element has none`, () => {
  const occ = messageOccurrence('<div role="buton" aria-label="Close"></div>', 'buton');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaProhibitedAttr_summary_fail_roleless_typo');
  assert.strictEqual(occ.i18n.hintKey, 'ariaProhibitedAttr_hint_typoNear');
  assert.strictEqual(
    occ.summary,
    'This <div>’s role "buton" is not an ARIA role, so it has none, and with no other source of a name, assistive technology may not announce its aria-label.'
  );
  assert.strictEqual(occ.hint, 'Did you mean role="button"? Fix the role, or remove aria-label.');
});

test(`${RULE_ID}: a word written for a role is answered with the ARIA role for it`, () => {
  const html = `<!doctype html><html lang="en"><body><span id="star" role="icon" aria-label="Star"></span></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  const occ = rule.occurrences[0];
  assert.strictEqual(occ.data.details.reasonCode, 'ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN');
  assert.strictEqual(occ.i18n.hintKey, 'ariaProhibitedAttr_hint_typoMeant');
  assert.deepStrictEqual(occ.data.details.roleTypo, {
    written: 'icon',
    suggestion: '',
    word: 'icon',
    meant: 'img'
  });
  assert.strictEqual(
    occ.hint,
    'ARIA has no role "icon"; use role="img", the ARIA role for it, or remove aria-label.'
  );
});

// A <p>, <code>, <strong>, <time>, <del> or <sup> has its tag's role
// (HTML-AAM: paragraph, code, strong, time, deletion, superscript), which
// prohibits a name: the finding names that role rather than saying the
// element has none.
test(`${RULE_ID}: a text-level tag is judged by its implicit role, which the message names (round 9, N9-15)`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body><main><p id="p" aria-label="intro"></p><code id="c" aria-label="c"></code><strong id="s" aria-label="s"></strong><time id="t" aria-label="t"></time><del id="d" aria-label="d"></del><sup id="u" aria-label="u"></sup><em id="e" aria-label="e">Note</em></main></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  const byId = (id) => rule.occurrences.find((o) => o.html.includes(`id="${id}"`));
  const expected = {
    p: ['p', 'paragraph'],
    c: ['code', 'code'],
    s: ['strong', 'strong'],
    t: ['time', 'time'],
    d: ['del', 'deletion'],
    u: ['sup', 'superscript']
  };
  for (const [id, [tag, role]] of Object.entries(expected)) {
    const o = byId(id);
    assert.ok(o, id);
    assert.strictEqual(o.data.details.reasonCode, 'ARIA_ATTR_PROHIBITED_CONTROL_UNKNOWN');
    assert.strictEqual(o.data.details.role, role);
    assert.strictEqual(o.i18n.summaryKey, 'ariaProhibitedAttr_summary_fail_implicitRole');
    assert.strictEqual(
      o.summary,
      `aria-label is prohibited on a <${tag}>, whose role, ${role}, can't be named.`
    );
    assert.doesNotMatch(o.summary, /no role/);
  }
  // With text of its own, the label is asked about, as for role="emphasis".
  assert.strictEqual(byId('e').occurrenceOutcome, 'cantTell');
  assert.strictEqual(byId('e').data.details.role, 'emphasis');
});

for (const [label, body, expected, code] of [
  [
    'an <a> without href that a click runs',
    '<a onclick="openMenu()" aria-label="Menu"></a>',
    'fail',
    'ARIA_ATTR_PROHIBITED_ROLELESS'
  ],
  [
    'an <a> without href in the tab order',
    '<a tabindex="0" aria-label="Menu"></a>',
    'fail',
    'ARIA_ATTR_PROHIBITED_ROLELESS'
  ],
  [
    'an <a> without href that nothing shows to be a control',
    '<a aria-label="Menu"></a>',
    'cantTell',
    'ARIA_ATTR_PROHIBITED_NO_HREF'
  ],
  [
    'an <a> without href whose handler does nothing',
    '<a onclick="return false" tabindex="-1" aria-label="Menu"></a>',
    'cantTell',
    'ARIA_ATTR_PROHIBITED_NO_HREF'
  ],
  [
    'an <a> without href that has text',
    '<a onclick="openMenu()" aria-label="Show more products">Show more</a>',
    'cantTell',
    'ARIA_ATTR_PROHIBITED_ROLELESS_NEEDS_REVIEW'
  ],
  ['an <a> with href', '<a href="/" aria-label="Home"></a>', 'notApplicable'],
  ['an <a> with a role', '<a role="button" aria-label="Menu"></a>', 'notApplicable'],
  [
    'an SVG <a> with xlink:href',
    '<svg><a xlink:href="/" aria-label="Home"></a></svg>',
    'notApplicable'
  ],
  [
    'a <label> of a field',
    '<label for="i" aria-label="Menu"></label><input id="i">',
    'notApplicable'
  ],
  ['a <dd>', '<dl><dt>Price</dt><dd aria-label="12 euros">12</dd></dl>', 'notApplicable']
]) {
  test(`${RULE_ID}: aria-label on ${label}: ${expected}`, () => {
    const html = `<!doctype html><html lang="en"><body><main>${body}</main></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
    assert.equal(rule.outcome, expected);
    if (code) assert.equal(rule.occurrences[0].data.details.reasonCode, code);
  });
}

const roleless = (body) => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`,
    { runOnly: [RULE_ID] }
  );
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  const occ = rule.occurrences[0];
  return occ
    ? [rule.outcome, occ.data.details.reasonCode, occ.lean?.toward]
    : [rule.outcome, undefined, undefined];
};

test(`${RULE_ID}: an empty labelled element fails only where something shows it is a control`, () => {
  const fail = ['fail', 'ARIA_ATTR_PROHIBITED_ROLELESS', undefined];
  const ask = ['cantTell', 'ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN', undefined];
  assert.deepEqual(roleless('<span tabindex="0" aria-label="Open"></span>'), fail);
  assert.deepEqual(roleless('<span onclick="openMenu()" aria-label="Open"></span>'), fail);
  assert.deepEqual(roleless('<div role="buton" aria-label="Open"></div>'), fail);
  assert.deepEqual(roleless('<span aria-label="Loading"></span>'), ask);
  assert.deepEqual(roleless('<span tabindex="-1" aria-label="Panel"></span>'), ask);
  assert.deepEqual(roleless('<span onclick="return false" aria-label="Open"></span>'), ask);
});

test(`${RULE_ID}: an empty labelled element that draws an image leans fail`, () => {
  const lean = ['cantTell', 'ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN', 'fail'];
  const svg = '<svg viewBox="0 0 1 1" aria-hidden="true"><path d="M0 0h1"/></svg>';
  assert.deepEqual(roleless(`<span aria-label="Stack of images">${svg}</span>`), lean);
  assert.deepEqual(
    roleless('<span style="background-image: url(star.png)" aria-label="Star"></span>'),
    lean
  );
});

test(`${RULE_ID}: an empty labelled element whose role can't be named fails only where something shows it is a control`, () => {
  const fail = ['fail', 'ARIA_ATTR_PROHIBITED', undefined];
  const ask = ['cantTell', 'ARIA_ATTR_PROHIBITED_CONTROL_UNKNOWN', undefined];
  const lean = ['cantTell', 'ARIA_ATTR_PROHIBITED_CONTROL_UNKNOWN', 'fail'];
  for (const role of ['presentation', 'none', 'generic', 'paragraph']) {
    assert.deepEqual(roleless(`<div role="${role}" aria-label="Open"></div>`), ask, role);
    assert.deepEqual(
      roleless(`<div role="${role}" onclick="openMenu()" aria-label="Open"></div>`),
      fail,
      role
    );
  }
  assert.deepEqual(roleless('<button role="generic" aria-label="Open"></button>'), fail);
  assert.deepEqual(roleless('<p aria-label="Intro"></p>'), ask);
  assert.deepEqual(roleless('<p tabindex="0" aria-label="Intro"></p>'), fail);
  assert.deepEqual(
    roleless('<div role="presentation" aria-label="Star"><svg aria-hidden="true"></svg></div>'),
    lean
  );
});

test(`${RULE_ID}: a label on an element hidden from assistive technology is not judged`, () => {
  const none = ['notApplicable', undefined, undefined];
  assert.deepEqual(roleless('<div aria-hidden="true" aria-label="Slide 2">Text</div>'), none);
  assert.deepEqual(
    roleless('<div aria-hidden="true"><span tabindex="0" aria-label="Star"></span></div>'),
    none
  );
  assert.deepEqual(roleless('<p aria-hidden="true" aria-label="Intro"></p>'), none);
});

for (const [name, body, control] of [
  [
    'an empty icon in a link',
    '<a href="/x"><span id="a" aria-label="Get in touch"><svg></svg></span></a>',
    'link'
  ],
  [
    'a label with a word its text lacks',
    '<a href="/x"><span id="a" aria-label="Portal - deprecated">Portal</span></a>',
    'link'
  ],
  [
    'a <p> in a button',
    '<button><p id="a" aria-label="Show more items">Show more</p></button>',
    'button'
  ],
  [
    'an <a> without href in a tab',
    '<div role="tab" tabindex="0"><a id="a" aria-label="Explorer"></a></div>',
    'tab'
  ]
]) {
  test(`${RULE_ID}: cantTell on ${name}, whose label the control's text doesn't say`, () => {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, {
      runOnly: [RULE_ID]
    });
    const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
    assert.ok(hasOccurrenceForId(rule, 'a'));
    assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_PROHIBITED_IN_CONTROL');
    assert.equal(rule.occurrences[0].data.details.controlRole, control);
    assert.equal(rule.occurrences[0].lean, undefined);
  });
}

for (const [name, body] of [
  [
    'the control has its own label',
    '<button aria-label="Scroll right"><span aria-label="Scroll right"></span></button>'
  ],
  ['the control already shows the words', '<button><span aria-label="Help"></span> Help</button>'],
  [
    'an image in the control says the words',
    '<a href="/x"><span aria-label="BTC icon"><img alt="BTC icon" src="x.png"></span></a>'
  ],
  [
    'the control is not named from its content',
    '<div role="dialog" aria-label="Offer"><span aria-label="Ad"></span></div>'
  ]
]) {
  test(`${RULE_ID}: pass on a label inside a control when ${name}`, () => {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, {
      runOnly: [RULE_ID]
    });
    assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
  });
}
