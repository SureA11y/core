'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const {
  runa11yCoreOnHtml,
  createDom,
  runa11yCoreOnDom
} = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'aria-roles-valid';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no role attributes present`, () => {
  const html = `<!doctype html><html><body><div id="a"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when role="" is empty/whitespace`, () => {
  const html = `<!doctype html><html><body><div id="a" role="   "></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role is a valid concrete role`, () => {
  const html = `<!doctype html><html><body><div id="a" role="button"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

// text is no WAI-ARIA role (1.2 or the 1.3 draft), so role="text" names no
// valid role (ACT 674b10): asked about on an element that takes no focus,
// a failure on one that does.
test(`${RULE_ID}: role="text" names no WAI-ARIA role`, () => {
  const plain = `<!doctype html><html><body><span id="a" role="text">Plain text</span></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(plain, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1
  });
  assert.equal(rule.occurrences[0].occurrenceOutcome, 'cantTell');
  const focusable = `<!doctype html><html><body><div role="text" tabindex="0" aria-label="x">t</div></body></html>`;
  assertRule(runa11yCoreOnHtml(focusable, { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
    minOccurrences: 1
  });
});

test(`${RULE_ID}: pass when first token of a fallback role list is valid`, () => {
  const html = `<!doctype html><html><body><div id="a" role="presentation button"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass for graphics-document/graphics-object/graphics-symbol (WAI-ARIA Graphics Module 1.0, a separate REC-status module from core ARIA 1.2)`, () => {
  const html = `<!doctype html><html><body>
    <svg id="a" role="graphics-symbol" viewBox="0 0 20 20"></svg>
    <div id="b" role="graphics-object"></div>
    <div id="c" role="graphics-document"></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when first token of a fallback role list is graphics-symbol (real-world pattern, behance.net primary nav)`, () => {
  const html = `<!doctype html><html><body><svg id="a" role="graphics-symbol img" viewBox="0 0 20 20"></svg></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when role does not exist (typo) on a focusable element`, () => {
  const html = `<!doctype html><html><body><div id="a" role="buton" tabindex="0">Save</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ROLE_INVALID');
});

test(`${RULE_ID}: fail when role is abstract on a focusable element`, () => {
  const html = `<!doctype html><html><body><div id="a" role="widget" tabindex="0">Save</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ROLE_ABSTRACT');
});

test(`${RULE_ID}: cantTell when an unrecognized role sits on an element with a native role (ACT 674b10: satisfied through the implicit role)`, () => {
  const html = `<!doctype html><html><body><button id="a" role="buton">Click</button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.nativeRole, 'button');
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ROLE_INVALID');
});

test(`${RULE_ID}: cantTell when an abstract role sits on an element with a native role`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="widget">Nav</nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.nativeRole, 'navigation');
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ROLE_ABSTRACT');
});

test(`${RULE_ID}: a roleless host stays a fail, a custom element has no native role to fall back to`, () => {
  const html = `<!doctype html><html><body><my-widget id="a" role="buton" tabindex="0">x</my-widget></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].occurrenceOutcome, 'fail');
});

test(`${RULE_ID}: a fail-tier finding outranks a cantTell-tier one, and neither is dropped`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="buton" tabindex="0"></div>
    <button id="b" role="buton">Click</button>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const byId = (id) => rule.occurrences.find((o) => o.html && o.html.includes(`id="${id}"`));
  assert.equal(byId('a').occurrenceOutcome, 'fail');
  assert.equal(byId('b').occurrenceOutcome, 'cantTell');
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><div id="a" role="buton" tabindex="0"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'role attribute must be a valid, non-abstract ARIA role');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/aria-roles-valid-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'aria-roles-valid-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 6, maxOccurrences: 6 });

  const expectedFailIds = ['arv_case_03', 'arv_case_04'];
  // An unusable role on an element that takes no focus: asked about.
  for (const id of ['arv_case_06', 'arv_case_40', 'arv_case_41']) {
    const occ = rule.occurrences.find((o) => o.html && o.html.includes(`id="${id}"`));
    assert.ok(occ, `Expected occurrence for id="${id}"`);
    assert.equal(occ.occurrenceOutcome, 'cantTell');
    assert.equal(occ.uncertainty.code, 'spec-only');
  }
  const cantTellOcc = rule.occurrences.find((o) => o.html && o.html.includes('id="arv_case_08"'));
  assert.ok(cantTellOcc, 'Expected occurrence for id="arv_case_08"');
  assert.equal(cantTellOcc.occurrenceOutcome, 'cantTell');
  const expectedNoOccIds = [
    'arv_case_01',
    'arv_case_02',
    'arv_case_05',
    'arv_case_07',
    'arv_case_09',
    'arv_case_10',
    'arv_case_11'
  ];

  for (const id of expectedFailIds) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of expectedNoOccIds) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

// role takes a fallback list: the first token the browser recognises wins, so
// the rule reports only when no token names a concrete role (ACT 674b10).
test(`${RULE_ID}: a fallback list passes when any token is a concrete role`, () => {
  for (const role of ['searchfield searchbox', 'doc-biblioref link', 'link bogus']) {
    const html = `<!doctype html><html><body><div role="${role}" aria-label="x">t</div></body></html>`;
    assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'pass', {
      maxOccurrences: 0
    });
  }
});

test(`${RULE_ID}: a fallback list fails when no token is a concrete role`, () => {
  const html = `<!doctype html><html><body><div role="bogus alsobogus" aria-label="x" tabindex="0">t</div></body></html>`;
  assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
    minOccurrences: 1
  });
});

test(`${RULE_ID}: Digital Publishing and ARIA 1.3 roles are recognised`, () => {
  for (const role of ['doc-biblioref', 'doc-abstract', 'comment', 'suggestion']) {
    const html = `<!doctype html><html><body><div role="${role}" aria-label="x">t</div></body></html>`;
    assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'pass', {
      maxOccurrences: 0
    });
  }
});

test(`${RULE_ID}: notApplicable for a programmatically hidden element`, () => {
  for (const markup of [
    '<div aria-hidden="true" role="bogus">x</div>',
    '<div style="display:none" role="bogus">x</div>',
    '<div aria-hidden="true"><span role="bogus">x</span></div>'
  ]) {
    const html = `<!doctype html><html><body>${markup}</body></html>`;
    assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'notApplicable', {
      maxOccurrences: 0
    });
  }
});

// The ACT glossary's "programmatically hidden" predates inert and names only
// display, visibility and aria-hidden. An inert subtree is out of the
// accessibility tree entirely, so the same non-applicability reasoning holds.
// No ACT test case for this rule uses inert, so matching ACT is unaffected.
test(`${RULE_ID}: not applicable inside an inert subtree`, () => {
  const hidden = `<!doctype html><html lang="en"><head><title>t</title></head><body><div inert><div id="x" role="notarole">x</div></div></body></html>`;
  const shown = hidden.replace('<div inert>', '<div>');

  const hiddenResult = runa11yCoreOnHtml(hidden, { runOnly: [RULE_ID] });
  assertRule(hiddenResult, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });

  const shownResult = runa11yCoreOnHtml(shown, { runOnly: [RULE_ID] });
  assert.notStrictEqual(
    shownResult.checksResults.find((r) => r.ruleId === RULE_ID).outcome,
    'notApplicable',
    'the same markup outside inert is still judged'
  );
});

test(`${RULE_ID}: inert on the element itself also removes it from scope`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body><div id="x" inert role="notarole">x</div></body></html>`;
  assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
});

// The hidden gate walks the composed tree. parentElement stops at a shadow
// root, so a host carrying aria-hidden or inert would be invisible from
// inside its own shadow content.
test(`${RULE_ID}: a hidden shadow host suppresses its shadow content`, () => {
  const build = (hostAttrs) => {
    const dom = createDom(
      '<!doctype html><html lang="en"><head><title>t</title></head><body>' +
        '<div id="host" ' +
        hostAttrs +
        '></div></body></html>'
    );
    const host = dom.window.document.getElementById('host');
    host.attachShadow({ mode: 'open' }).innerHTML = '<div id="inner" role="notarole">x</div>';
    return runa11yCoreOnDom(dom, { runOnly: [RULE_ID] }).checksResults.find(
      (r) => r.ruleId === RULE_ID
    );
  };

  assert.notStrictEqual(build('').outcome, 'notApplicable', 'shadow content is judged normally');
  assert.strictEqual(build('aria-hidden="true"').outcome, 'notApplicable');
  assert.strictEqual(build('inert').outcome, 'notApplicable');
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

test(`${RULE_ID}: leans pass for a misspelling of the element's native role`, () => {
  const lean = leanOn('<button id="a" role="buton">Save</button>', 'a');
  assert.strictEqual(lean.toward, 'pass');
  assert.strictEqual(lean.i18n.whyKey, 'ariaRolesValid_lean_why_typoOfNative');
});

test(`${RULE_ID}: leans fail for a misspelling of another role`, () => {
  const lean = leanOn('<a href="#" id="a" role="buton">Save</a>', 'a');
  assert.strictEqual(lean.toward, 'fail');
  assert.strictEqual(lean.i18n.whyKey, 'ariaRolesValid_lean_why_typoOfOther');
});

test(`${RULE_ID}: no lean for an unknown role near no role`, () => {
  assert.strictEqual(leanOn('<button id="a" role="xyzzy">Save</button>', 'a'), undefined);
});

test(`${RULE_ID}: leans by whether the native role is a kind of the abstract role`, () => {
  const kind = leanOn('<nav id="a" role="landmark"><a href="#">x</a></nav>', 'a');
  assert.strictEqual(kind.toward, 'pass');
  assert.strictEqual(kind.i18n.whyKey, 'ariaRolesValid_lean_why_abstractKind');
  const other = leanOn('<button id="a" role="landmark">Save</button>', 'a');
  assert.strictEqual(other.toward, 'fail');
  assert.strictEqual(other.i18n.whyKey, 'ariaRolesValid_lean_why_abstractOther');
});

// An unusable role on an element that takes no focus is a WAI-ARIA violation
// whose WCAG effect depends on the page (<div role="heding"> fails SC 1.3.1
// only if it is shown as a heading); on a focusable element it leaves a
// control with no role (F59), which fails SC 4.1.2.
test(`${RULE_ID}: an unusable role fails on a focusable element and is asked about on one that takes no focus`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body>
    <div id="a" role="heding">Orders</div>
    <div id="b" role="buton" tabindex="0">Save</div>
    <span id="c" role="landmark">x</span>
  </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
    minOccurrences: 3,
    maxOccurrences: 3
  });
  const tier = (id) =>
    rule.occurrences.find((o) => o.html && o.html.includes(`id="${id}"`)).occurrenceOutcome;
  assert.equal(tier('a'), 'cantTell');
  assert.equal(tier('b'), 'fail');
  assert.equal(tier('c'), 'cantTell');
  const onlyUnfocusable = `<!doctype html><html lang="en"><head><title>t</title></head><body><div role="heding">Orders</div></body></html>`;
  assertRule(runa11yCoreOnHtml(onlyUnfocusable, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell');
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

test(`${RULE_ID}: a misspelled role on an element with a native role names the role it likely meant`, () => {
  const occ = messageOccurrence('<li role="menu-item">b</li>', 'menu-item');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaRolesValid_summary_cantTell_invalid');
  assert.strictEqual(occ.i18n.hintKey, 'ariaRolesValid_hint_cantTell_near');
  assert.strictEqual(
    occ.summary,
    'role="menu-item" is not an ARIA role, so this <li> keeps its native role, listitem.'
  );
  assert.strictEqual(
    occ.hint,
    'Did you mean role="menuitem"? Fix the role, or remove it if the native role, listitem, is what you want.'
  );
});

test(`${RULE_ID}: a misspelled role on a focusable element says which role it likely meant`, () => {
  const occ = messageOccurrence('<div role="buton" tabindex="0">a</div>', 'buton');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaRolesValid_summary_invalid');
  assert.strictEqual(occ.i18n.hintKey, 'ariaRolesValid_hint_invalid_near');
  assert.strictEqual(occ.summary, 'role="buton" is not a recognized ARIA role.');
  assert.strictEqual(
    occ.hint,
    'Did you mean role="button"? As written, the role is ignored and the element has none.'
  );
});

test(`${RULE_ID}: a word written for a role is answered with the ARIA role for it`, () => {
  const run = (body) =>
    runa11yCoreOnHtml(`<!doctype html><html lang="en"><body>${body}</body></html>`, {
      runOnly: [RULE_ID]
    });
  const icon = assertRule(run('<span role="icon">x</span>'), RULE_ID, 'cantTell').occurrences[0];
  assert.strictEqual(icon.data.details.reasonCode, 'ARIA_ROLE_INVALID');
  assert.strictEqual(icon.data.details.meant, 'img');
  assert.strictEqual(icon.i18n.hintKey, 'ariaRolesValid_hint_invalid_meant');
  assert.strictEqual(
    icon.hint,
    'ARIA has no role "icon"; use role="img", the ARIA role for it. As written, the role is ignored and the element has none.'
  );
  const nav = assertRule(run('<ul><li role="nav">x</li></ul>'), RULE_ID, 'cantTell').occurrences[0];
  assert.strictEqual(nav.i18n.hintKey, 'ariaRolesValid_hint_cantTell_meant');
  assert.strictEqual(nav.i18n.params.meant, 'navigation');
  // A token that is neither near a role nor a word for one keeps the plain hint.
  const none = assertRule(run('<span role="zzzz">x</span>'), RULE_ID, 'cantTell').occurrences[0];
  assert.strictEqual(none.i18n.hintKey, 'ariaRolesValid_hint_invalid');
});

for (const [name, attrs, outcome] of [
  ['a click handler that does something', `onclick="location.href='/x'"`, 'fail'],
  ['a click handler that does nothing', 'onclick="return false"', 'cantTell'],
  ['no click handler', '', 'cantTell']
]) {
  test(`${RULE_ID}: ${outcome} on an unknown role left with none, with ${name}`, () => {
    const html = `<!doctype html><html><body><span role="lnik" ${attrs}>Rules</span></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, outcome, { minOccurrences: 1, maxOccurrences: 1 });
  });
}
