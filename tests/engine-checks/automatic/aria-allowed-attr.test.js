'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'aria-allowed-attr';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no role attributes present`, () => {
  const html = `<!doctype html><html><body><div id="a" aria-label="Hello"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when the attribute is unsupported by a role the ARIA tables cover`, () => {
  const html = `<!doctype html><html><body><div id="a" role="button" aria-valuenow="1"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

// A role attribute naming no known role is as if there were none (WAI-ARIA,
// #91): the div is judged by its implicit role, generic, which supports no
// aria-valuenow.
test(`${RULE_ID}: a role naming no known role leaves the element its implicit role`, () => {
  const html = `<!doctype html><html><body><div id="a" role="not-a-role" aria-valuenow="1"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test(`${RULE_ID}: ARIA 1.3 globals aria-query does not know are still allowed anywhere`, () => {
  for (const attr of ['aria-description', 'aria-braillelabel', 'aria-brailleroledescription']) {
    const html = `<!doctype html><html><body><div role="button" ${attr}="x">b</div></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: pass when only global aria-* attributes are present`, () => {
  const html = `<!doctype html><html><body><div id="a" role="checkbox" aria-label="Agree" aria-hidden="false"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when aria-* attribute is supported by the role`, () => {
  const html = `<!doctype html><html><body><div id="a" role="checkbox" aria-checked="true"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when aria-* attribute is not permitted for the role`, () => {
  const html = `<!doctype html><html><body><div id="a" role="checkbox" aria-valuenow="1"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-valuenow');
  assert.equal(rule.occurrences[0].data.details.role, 'checkbox');
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_NOT_ALLOWED');
});

test(`${RULE_ID}: notApplicable when invalid aria-* is inside display:none subtree (default hidden filtering)`, () => {
  const html = `<!doctype html><html><body style="display:none"><div id="a" role="checkbox" aria-valuenow="1"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when invalid aria-* is inside [hidden] subtree (default hidden filtering)`, () => {
  const html = `<!doctype html><html><body><section hidden><div id="a" role="checkbox" aria-valuenow="1"></div></section></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when invalid aria-* is inside closed details content (default hidden filtering)`, () => {
  const html = `<!doctype html><html><body><details><summary>More</summary><div id="a" role="checkbox" aria-valuenow="1"></div></details></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: hidden filtering can be disabled with engineOptions.includeHiddenElements=true`, () => {
  const html = `<!doctype html><html><body style="display:none"><div id="a" role="checkbox" aria-valuenow="1"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, {
    runOnly: [RULE_ID],
    engineOptions: { includeHiddenElements: true }
  });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: a misspelt role is no role, and a global attribute is allowed on what is left`, () => {
  const html = `<!doctype html><html><body><div id="a" role="buton" aria-label="Hello"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: reports one occurrence per disallowed attribute on the same element`, () => {
  const html = `<!doctype html><html><body><div id="a" role="checkbox" aria-valuenow="1" aria-valuemin="0"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  const attrs = rule.occurrences.map((o) => o.data.details.attr).sort();
  assert.deepStrictEqual(attrs, ['aria-valuemin', 'aria-valuenow']);
});

test(`${RULE_ID}: pass when aria-modal is present on role="dialog"`, () => {
  const html = `<!doctype html><html><body><div id="a" role="dialog" aria-modal="true"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when aria-modal is present on role="alertdialog"`, () => {
  const html = `<!doctype html><html><body><div id="a" role="alertdialog" aria-modal="true"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="searchbox" has textbox-family attrs (searchbox is textbox's ARIA subclass)`, () => {
  const html = `<!doctype html><html><body><div id="a" role="searchbox" aria-multiline="false" aria-autocomplete="list"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="meter" has aria-valuetext (pairs with the aria-required-attr valuenow requirement)`, () => {
  const html = `<!doctype html><html><body><div id="a" role="meter" aria-valuenow="42" aria-valuetext="42 percent"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="columnheader"/"rowheader" have aria-sort`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="columnheader" aria-sort="ascending"></div>
    <div id="b" role="rowheader" aria-sort="descending"></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="listitem" has level/posinset/setsize`, () => {
  const html = `<!doctype html><html><body><div id="a" role="listitem" aria-level="2" aria-posinset="1" aria-setsize="5"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="menu"/"menubar"/"toolbar" have activedescendant/orientation`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="menu" aria-activedescendant="x" aria-orientation="vertical"></div>
    <div id="b" role="menubar" aria-orientation="horizontal"></div>
    <div id="c" role="toolbar" aria-activedescendant="y"></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when aria-expanded is present on roles listed by aria-query/ARIA 1.2`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="checkbox" aria-checked="true" aria-expanded="false"></div>
    <div id="b" role="columnheader" aria-sort="ascending" aria-expanded="true"></div>
    <div id="c" role="rowheader" aria-sort="ascending" aria-expanded="true"></div>
    <div id="d" role="gridcell" aria-expanded="true"></div>
    <div id="e" role="listbox" aria-expanded="true"></div>
    <div id="f" role="menuitemcheckbox" aria-checked="true" aria-expanded="true"></div>
    <div id="g" role="menuitemradio" aria-checked="true" aria-expanded="true"></div>
    <div id="h" role="row" aria-expanded="true"></div>
    <div id="i" role="switch" aria-checked="true" aria-expanded="true"></div>
    <div id="j" role="tab" aria-expanded="true"></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when aria-expanded is present on roles the spec does NOT list it for (listitem, dialog, alertdialog, heading)`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="listitem" aria-expanded="true"></div>
    <div id="b" role="dialog" aria-modal="true" aria-expanded="true"></div>
    <div id="c" role="alertdialog" aria-modal="true" aria-expanded="true"></div>
    <div id="d" role="heading" aria-level="2" aria-expanded="true"></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 4, maxOccurrences: 4 });
  for (const id of ['a', 'b', 'c', 'd']) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
});

test(`${RULE_ID}: pass when aria-activedescendant is present on composite-widget roles (inherited from the abstract "composite" role)`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="combobox" aria-expanded="true" aria-activedescendant="x"></div>
    <div id="b" role="grid" aria-activedescendant="x"></div>
    <div id="c" role="listbox" aria-activedescendant="x"></div>
    <div id="d" role="radiogroup" aria-activedescendant="x"></div>
    <div id="e" role="row" aria-activedescendant="x"></div>
    <div id="f" role="spinbutton" aria-valuenow="1" aria-activedescendant="x"></div>
    <div id="g" role="tablist" aria-activedescendant="x"></div>
    <div id="h" role="treegrid" aria-activedescendant="x"></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass for posinset/setsize/readonly/required/level`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="radio" aria-checked="true" aria-posinset="1" aria-setsize="3"></div>
    <div id="b" role="tab" aria-posinset="1" aria-setsize="3"></div>
    <div id="c" role="switch" aria-checked="true" aria-readonly="true" aria-required="true"></div>
    <div id="d" role="menuitemcheckbox" aria-checked="true" aria-readonly="true" aria-required="true" aria-posinset="1" aria-setsize="2"></div>
    <div id="e" role="tablist" aria-level="1"></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when aria-readonly is present on role="tree" (not in aria-query's resolved props for tree)`, () => {
  const html = `<!doctype html><html><body><div id="a" role="tree" aria-readonly="true"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-readonly');
  assert.equal(rule.occurrences[0].data.details.role, 'tree');
});

test(`${RULE_ID}: cantTell when aria-modal is present on a role that doesn't support it (role="checkbox")`, () => {
  const html = `<!doctype html><html><body><div id="a" role="checkbox" aria-checked="true" aria-modal="true"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-modal');
});

test(`${RULE_ID}: cantTell when an ARIA-1.2-deprecated ex-global is used on a role that doesn't support it`, () => {
  // role="heading" supports none of the four ex-globals, so each is deprecated there.
  for (const attr of ['aria-invalid', 'aria-haspopup', 'aria-errormessage', 'aria-disabled']) {
    const html = `<!doctype html><html><body><div id="a" role="heading" aria-level="2" ${attr}="true"></div></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
    assert.equal(rule.occurrences[0].occurrenceOutcome, 'cantTell');
    assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_DEPRECATED');
    assert.equal(rule.occurrences[0].data.details.attr, attr);
  }
});

test(`${RULE_ID}: pass when a deprecated ex-global IS supported by the role (e.g. checkbox + aria-invalid)`, () => {
  const html = `<!doctype html><html><body><div id="a" role="checkbox" aria-checked="true" aria-invalid="true"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a truly unsupported attr and a deprecated one are both asked about on the same element`, () => {
  const html = `<!doctype html><html><body><div id="a" role="radio" aria-checked="true" aria-valuenow="1" aria-invalid="false"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  const byAttr = Object.fromEntries(
    rule.occurrences.map((o) => [o.data.details.attr, o.occurrenceOutcome])
  );
  assert.strictEqual(byAttr['aria-valuenow'], 'cantTell');
  assert.strictEqual(byAttr['aria-invalid'], 'cantTell');
});

test(`${RULE_ID}: implicit-role radio input with aria-invalid is cantTell (Angular Material default)`, () => {
  const html = `<!doctype html><html><body><input id="a" type="radio" aria-invalid="false" aria-label="Option"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_DEPRECATED');
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><div id="a" role="checkbox" aria-valuenow="1"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'aria-* attributes must be permitted for the element’s role');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/aria-allowed-attr-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'aria-allowed-attr-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  // 18 fail occurrences (case_04 carries two) + 2 cantTell (case_14 and
  // case_34, deprecated-but-allowed attrs, on a role and on an element with
  // no role) => resolves to fail overall, 20 occurrences.
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 20, maxOccurrences: 20 });

  const outcomeForId = (id) =>
    (rule.occurrences || []).find(
      (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
    )?.occurrenceOutcome;

  const expectedFailIds = [
    'aaa_case_03',
    'aaa_case_04',
    'aaa_case_05',
    'aaa_case_13',
    'aaa_case_15',
    'aaa_case_17',
    'aaa_case_18',
    'aaa_case_19',
    'aaa_case_20',
    'aaa_case_21',
    'aaa_case_22',
    'aaa_case_23',
    'aaa_case_24',
    'aaa_case_28',
    'aaa_case_30',
    'aaa_case_32',
    'aaa_case_36'
  ];
  assert.ok(hasOccurrenceForId(rule, 'aaa_case_14'), 'Expected occurrence for aaa_case_14');
  assert.strictEqual(outcomeForId('aaa_case_14'), 'cantTell');
  assert.strictEqual(outcomeForId('aaa_case_34'), 'cantTell');
  const expectedNoOccIds = [
    'aaa_case_35',
    'aaa_case_01',
    'aaa_case_02',
    'aaa_case_06',
    'aaa_case_07a',
    'aaa_case_07b',
    'aaa_case_08',
    'aaa_case_09',
    'aaa_case_10a',
    'aaa_case_10b',
    'aaa_case_11',
    'aaa_case_12a',
    'aaa_case_12b',
    'aaa_case_12c',
    'aaa_case_16',
    'aaa_case_25',
    'aaa_case_26',
    'aaa_case_27',
    'aaa_case_29',
    'aaa_case_31',
    'aaa_case_33'
  ];

  for (const id of expectedFailIds) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of expectedNoOccIds) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

test(`${RULE_ID}: role="none" on a focusable element does not decide which attributes are allowed`, () => {
  const html = `<!doctype html><html><body><button role="none" aria-pressed="false">ACT rules are cool!</button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: role="presentation" is skipped for the same reason`, () => {
  const html = `<!doctype html><html><body><div role="presentation" aria-pressed="false">x</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: an element with no role attribute is judged by its implicit role`, () => {
  const html = `<!doctype html><html><body><button id="b" aria-sort="ascending">Sort</button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'b'));
});

test(`${RULE_ID}: an attribute the implicit role supports passes`, () => {
  for (const markup of [
    `<button aria-pressed="false">B</button>`,
    `<input type="password" aria-required="true">`,
    `<input type="range" aria-valuenow="3">`,
    `<textarea aria-multiline="true"></textarea>`
  ]) {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${markup}</body></html>`, {
      runOnly: [RULE_ID]
    });
    assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: elements whose implicit role depends on context stay out of scope`, () => {
  for (const markup of [
    `<table><tr><th aria-pressed="true">x</th></tr></table>`,
    `<section aria-checked="true">x</section>`,
    `<div><li aria-checked="true">x</li></div>`,
    `<ul role="menu"><li aria-expanded="true">x</li></ul>`,
    `<ul role="presentation"><li aria-expanded="true">x</li></ul>`
  ]) {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${markup}</body></html>`, {
      runOnly: [RULE_ID]
    });
    assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: an <li> directly inside a list is judged as a listitem`, () => {
  for (const [markup, outcome] of [
    ['<ul><li aria-expanded="false">x</li></ul>', 'cantTell'],
    ['<ol><li aria-expanded="false">x</li></ol>', 'cantTell'],
    ['<menu><li aria-expanded="false">x</li></menu>', 'cantTell'],
    ['<ul role="list"><li aria-expanded="false">x</li></ul>', 'cantTell'],
    ['<div role="list"><li aria-expanded="false">x</li></div>', 'cantTell'],
    ['<ul><li aria-posinset="1" aria-setsize="3">x</li></ul>', 'pass'],
    ['<ul><li role="treeitem" aria-expanded="false">x</li></ul>', 'pass']
  ]) {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${markup}</body></html>`, {
      runOnly: [RULE_ID]
    });
    const n = outcome === 'cantTell' ? 1 : 0;
    const rule = assertRule(result, RULE_ID, outcome, { minOccurrences: n, maxOccurrences: n });
    if (n) assert.equal(rule.occurrences[0].data.details.role, 'listitem');
  }
});

test(`${RULE_ID}: an element whose role is context-dependent is skipped`, () => {
  // A <th> is a column or a row header by its place in the table.
  for (const body of ['<table><tr><th aria-checked="true">x</th></tr></table>']) {
    const html = `<!doctype html><html><body>${body}</body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: elements whose role their attributes decide are judged as ARIA in HTML allows`, () => {
  const cases = [
    // [markup, outcome, reason code, role judged against]
    ['<a href="#" aria-sort="ascending">x</a>', 'cantTell', 'ARIA_ATTR_NOT_ALLOWED', 'link'],
    ['<a href="#" aria-expanded="false">x</a>', 'pass', null, null],
    ['<area href="#" aria-checked="true">', 'cantTell', 'ARIA_ATTR_NOT_ALLOWED', 'link'],
    [
      '<img src="x.png" alt="Logo" aria-checked="true">',
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED',
      'img'
    ],
    [
      '<img src="x.png" alt="" aria-checked="true">',
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED_ROLELESS',
      null
    ],
    [
      '<img src="x.png" alt="" aria-label="Logo" aria-checked="true">',
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED',
      'img'
    ],
    [
      '<select aria-sort="ascending"><option>a</option></select>',
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED',
      'combobox'
    ],
    [
      '<select aria-label="s" aria-orientation="vertical"><option>a</option></select>',
      'pass',
      null,
      null
    ],
    [
      '<select aria-label="s" multiple aria-pressed="true"><option>a</option></select>',
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED',
      'listbox'
    ],
    ['<input type="time" aria-label="t" aria-placeholder="09:00">', 'pass', null, null],
    [
      '<input type="week" aria-label="w" aria-pressed="true">',
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED',
      'textbox'
    ],
    // ARIA 1.2's deprecated global attributes are asked about, not failed,
    // on an element with no role as on a role.
    [
      '<input type="color" aria-label="c" aria-invalid="true">',
      'cantTell',
      'ARIA_ATTR_DEPRECATED',
      null
    ],
    [
      '<input type="file" aria-label="f" aria-errormessage="e"><p id="e">Too large</p>',
      'cantTell',
      'ARIA_ATTR_DEPRECATED',
      null
    ],
    ['<video controls aria-disabled="true"></video>', 'cantTell', 'ARIA_ATTR_DEPRECATED', null],
    [
      '<input type="color" aria-label="c" aria-checked="true">',
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED_ROLELESS',
      null
    ],
    ['<input type="file" aria-label="f" aria-required="true">', 'pass', null, null],
    // A type HTML doesn't define is a text field; one named like an
    // Object.prototype key ("constructor") is too, and doesn't break the rule.
    ...['datetime', 'txt', 'constructor', '__proto__', ' Text '].map((type) => [
      `<input type="${type}" aria-label="n" aria-pressed="true">`,
      'cantTell',
      'ARIA_ATTR_NOT_ALLOWED',
      'textbox'
    ])
  ];
  for (const [markup, outcome, code, role] of cases) {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${markup}</body></html>`, {
      runOnly: [RULE_ID]
    });
    const rule = assertRule(result, RULE_ID, outcome);
    const details = rule.occurrences[0] && rule.occurrences[0].data.details;
    assert.equal(details ? details.reasonCode : null, code, markup);
    if (role) assert.equal(details.role, role, markup);
  }
});

test(`${RULE_ID}: a generic element does not support a role-specific attribute`, () => {
  // <div>/<span> resolve to the generic role, whose supported set is empty.
  for (const body of ['<div aria-checked="true">x</div>', '<span aria-expanded="true">x</span>']) {
    const html = `<!doctype html><html><body>${body}</body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
    assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_NOT_ALLOWED');
    assert.strictEqual(rule.occurrences[0].data.details.role, 'generic');
  }
});

test(`${RULE_ID}: a global attribute is fine on a generic element`, () => {
  const html = `<!doctype html><html><body><div aria-label="Panel">x</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// ---------------------------------------------------------------------------
// Elements HTML-AAM maps to no role at all: nothing supports a role-specific
// attribute on them. ACT 5c01ea's failed example 2 is exactly this shape.
// ---------------------------------------------------------------------------

test(`${RULE_ID}: an element with no ARIA role supports no role-specific attribute`, () => {
  const html = `<!doctype html><html><body><audio src="/a.mp3" controls aria-orientation="horizontal"></audio></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  const details = rule.occurrences[0].data.details;
  assert.strictEqual(details.reasonCode, 'ARIA_ATTR_NOT_ALLOWED_ROLELESS');
  assert.strictEqual(details.attr, 'aria-orientation');
  assert.strictEqual(details.element, 'audio');
});

test(`${RULE_ID}: a global attribute is fine on an element with no role`, () => {
  const html = `<!doctype html><html><body><video aria-label="Intro"></video></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: an explicit role on a roleless element is judged against that role`, () => {
  // role="tab" supports aria-selected, so the same element passes once a role
  // that supports the attribute is declared.
  const html = `<!doctype html><html><body><video role="tab" aria-selected="true"></video></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

// ---------------------------------------------------------------------------
// Roles HTML-AAM conditions on an attribute or on context: an input with a
// datalist is a combobox, and a <td> takes its role from its table.
// ---------------------------------------------------------------------------

function roleJudged(html) {
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  return result.checksResults.find((c) => c.ruleId === RULE_ID);
}

test(`${RULE_ID}: a text, search or email input with a datalist is a combobox, so aria-expanded is allowed`, () => {
  for (const type of ['text', 'search', 'email', 'tel', 'url']) {
    const html = `<!doctype html><html><body><input type="${type}" list="dl" aria-label="City" aria-expanded="false"><datalist id="dl"><option>a</option></datalist></body></html>`;
    assert.strictEqual(roleJudged(html).outcome, 'pass', type);
  }
});

test(`${RULE_ID}: an input whose list names no datalist stays a textbox`, () => {
  const html = `<!doctype html><html><body><input list="nope" aria-label="City" aria-expanded="false"><div id="other"></div></body></html>`;
  const rule = roleJudged(html);
  assert.strictEqual(rule.outcome, 'cantTell');
  assert.strictEqual(rule.occurrences[0].data.details.role, 'textbox');
});

test(`${RULE_ID}: a password input with a datalist is not a combobox`, () => {
  const html = `<!doctype html><html><body><input type="password" list="dl" aria-label="P" aria-expanded="false"><datalist id="dl"><option>a</option></datalist></body></html>`;
  assert.strictEqual(roleJudged(html).outcome, 'cantTell');
});

test(`${RULE_ID}: a <td> in a table is a cell, which supports no aria-selected`, () => {
  const html = `<!doctype html><html><body><table><tr><th>A</th></tr><tr><td aria-selected="true">x</td></tr></table></body></html>`;
  const rule = roleJudged(html);
  assert.strictEqual(rule.outcome, 'cantTell');
  assert.strictEqual(rule.occurrences[0].data.details.role, 'cell');
});

test(`${RULE_ID}: a <td> in a grid or treegrid is a gridcell, which supports aria-selected`, () => {
  for (const role of ['grid', 'treegrid']) {
    const html = `<!doctype html><html><body><table role="${role}" aria-label="g"><tbody><tr><td aria-selected="true" aria-colindex="1">x</td></tr></tbody></table></body></html>`;
    assert.strictEqual(roleJudged(html).outcome, 'pass', role);
  }
});

test(`${RULE_ID}: a <td> takes its role from its nearest table`, () => {
  const html = `<!doctype html><html><body><table role="grid" aria-label="g"><tr><td><table><tr><td aria-selected="true">x</td></tr></table></td></tr></table></body></html>`;
  const rule = roleJudged(html);
  assert.strictEqual(rule.outcome, 'cantTell');
  assert.strictEqual(rule.occurrences[0].data.details.role, 'cell');
});

test(`${RULE_ID}: a <td> in a presentational table has no role, so only global attributes are allowed`, () => {
  const html = `<!doctype html><html><body><table role="presentation"><tr><td aria-colindex="1">x</td><td aria-label="ok">y</td></tr></table></body></html>`;
  const rule = roleJudged(html);
  assert.strictEqual(rule.outcome, 'cantTell');
  assert.strictEqual(rule.occurrences.length, 1);
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'ARIA_ATTR_NOT_ALLOWED_ROLELESS');
  assert.strictEqual(rule.occurrences[0].data.details.attr, 'aria-colindex');
});

test(`${RULE_ID}: a presentational role a table can't keep leaves its <td>s cells`, () => {
  // A global ARIA attribute or a tabindex makes browsers ignore role="none".
  for (const table of [
    '<table role="presentation" aria-label="Prices">',
    '<table role="none" tabindex="0">',
    '<table role="none" tabindex="-1">'
  ]) {
    const html = `<!doctype html><html><body>${table}<tr><td aria-colindex="1">x</td></tr></table></body></html>`;
    assert.strictEqual(roleJudged(html).outcome, 'pass', table);
  }
});

test(`${RULE_ID}: a cell's own attributes are allowed on a <td>`, () => {
  const html = `<!doctype html><html><body><table><tr><td aria-colindex="2" aria-rowspan="1">x</td></tr></table></body></html>`;
  assert.strictEqual(roleJudged(html).outcome, 'pass');
});

// An unsupported attribute breaks WAI-ARIA, but the element keeps the name,
// role and state it has without it: <button aria-valuenow> is still a button
// named Save. It is asked about, never failed, and does not fail SC 4.1.2's
// rollup on its own.
test(`${RULE_ID}: an unsupported attribute on a native button is a spec-only question, not a WCAG fail`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body><main><button aria-valuenow="1">Save</button></main></body></html>`;
  const result = runa11yCoreOnHtml(html);
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  const [occ] = rule.occurrences;
  assert.strictEqual(occ.occurrenceOutcome, 'cantTell');
  assert.strictEqual(occ.uncertainty && occ.uncertainty.code, 'spec-only');
  assert.strictEqual(occ.data.details.reasonCode, 'ARIA_ATTR_NOT_ALLOWED');
  const rollup = result.rulesResults.find((r) => r.ruleId === 'wcag-4.1.2-aria-validity');
  assert.ok(rollup, 'the 4.1.2 ARIA validity rollup ran');
  assert.notStrictEqual(rollup.outcome, 'fail');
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

test(`${RULE_ID}: a misspelled role is named, with the role it likely meant`, () => {
  const occ = messageOccurrence('<div role="buton" aria-pressed="true">z</div>', 'buton');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedAttr_summary_fail_typo');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedAttr_hint_fail_typoNear');
  assert.strictEqual(
    occ.summary,
    'This <div>’s role "buton" is not an ARIA role, so it is read as generic, which does not support aria-pressed.'
  );
  assert.strictEqual(occ.hint, 'Did you mean role="button"? Fix the role, or remove aria-pressed.');
});

test(`${RULE_ID}: an implicit role is named as the element’s, not as a role attribute`, () => {
  const occ = messageOccurrence('<button aria-valuenow="3">B</button>', 'aria-valuenow');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedAttr_summary_fail_implicit');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedAttr_hint_fail_implicit');
  assert.strictEqual(
    occ.summary,
    'aria-valuenow is not permitted on this <button>, whose implicit role button does not support it.'
  );
  assert.strictEqual(
    occ.hint,
    'Remove aria-valuenow, or give the element a role that supports it.'
  );
});

test(`${RULE_ID}: the hint gives the attribute a role takes for the state meant`, () => {
  const button = messageOccurrence('<button aria-checked="true">B</button>', 'aria-checked');
  assert.strictEqual(button.i18n.hintKey, 'ariaAllowedAttr_hint_cantTell_substitute');
  assert.strictEqual(button.data.details.substitute, 'aria-pressed');
  assert.strictEqual(
    button.hint,
    'Did you mean aria-pressed? Role button gives this state with aria-pressed, and ignores aria-checked.'
  );
  const checkbox = messageOccurrence(
    '<div role="checkbox" tabindex="0" aria-checked="true" aria-pressed="true">C</div>',
    'aria-pressed'
  );
  assert.strictEqual(checkbox.i18n.params.substitute, 'aria-checked');
  const cell = messageOccurrence(
    '<table><tr><td aria-selected="true">y</td></tr></table>',
    'aria-selected'
  );
  assert.strictEqual(cell.i18n.hintKey, 'ariaAllowedAttr_hint_cantTell_cellSelected');
});

test(`${RULE_ID}: an element with no role says why it has none`, () => {
  const td = messageOccurrence(
    '<table role="presentation"><tr><td aria-selected="true">x</td></tr></table>',
    'aria-selected'
  );
  assert.strictEqual(td.data.details.reasonCode, 'ARIA_ATTR_NOT_ALLOWED_ROLELESS');
  assert.strictEqual(td.i18n.summaryKey, 'ariaAllowedAttr_summary_cantTell_rolelessCell');
  assert.strictEqual(
    td.summary,
    'This <td> has no role because its <table> has role="presentation", so nothing supports the aria-selected attribute on it.'
  );
  const img = messageOccurrence('<img src="x.png" alt="" aria-expanded="true">', 'aria-expanded');
  assert.strictEqual(img.i18n.summaryKey, 'ariaAllowedAttr_summary_cantTell_rolelessImg');
  assert.strictEqual(img.data.details.emptyAlt, true);
});

test(`${RULE_ID}: a deprecated attribute names a misspelled role, and a word for a role is answered`, () => {
  const dep = messageOccurrence('<div role="buton" aria-haspopup="true">z</div>', 'aria-haspopup');
  assert.strictEqual(dep.data.details.reasonCode, 'ARIA_ATTR_DEPRECATED');
  assert.strictEqual(dep.i18n.summaryKey, 'ariaAllowedAttr_summary_cantTell_typo');
  assert.strictEqual(
    dep.summary,
    'This <div>’s role "buton" is not an ARIA role, so it is read as generic, on which aria-haspopup is deprecated (still allowed, but discouraged).'
  );
  assert.strictEqual(
    dep.hint,
    'Did you mean role="button"? Fix the role, or remove aria-haspopup.'
  );

  const btn = messageOccurrence('<div role="btn" aria-pressed="true">z</div>', 'aria-pressed');
  assert.strictEqual(btn.i18n.hintKey, 'ariaAllowedAttr_hint_cantTell_typoMeant');
  assert.strictEqual(
    btn.hint,
    'ARIA has no role "btn"; use role="button", the ARIA role for it, or remove aria-pressed.'
  );
  const icon = messageOccurrence('<div role="icon" aria-pressed="true">z</div>', 'aria-pressed');
  assert.strictEqual(icon.i18n.hintKey, 'ariaAllowedAttr_hint_cantTell_typoMeantUnsupported');
  assert.strictEqual(icon.i18n.params.meant, 'img');
});

// An input whose list names no datalist has nothing to suggest: Chromium
// exposes it as a textbox (153, the accessibility tree over CDP), with no
// expanded state, and one with a datalist as a combobox. The engine takes
// them the same way (R5 datalist lead, decided 2026-11-20).
test('an input whose list names no datalist is a textbox, one with a datalist a combobox', () => {
  const page = (body) =>
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>h</h1>${body}</main></body></html>`;
  const check = (body) =>
    runa11yCoreOnHtml(page(body), { runOnly: ['aria-allowed-attr'] }).checksResults[0];
  const dead = check('<label>Dead <input list="nope" aria-expanded="false"></label>');
  assert.equal(dead.outcome, 'cantTell');
  assert.deepEqual(
    dead.occurrences.map((o) => o.data.details.reasonCode),
    ['ARIA_ATTR_NOT_ALLOWED']
  );
  const live = check(
    '<label>Live <input list="dl" aria-expanded="false"></label><datalist id="dl"><option value="a"></option></datalist>'
  );
  assert.equal(live.outcome, 'pass');
});

// WAI-ARIA 1.3 gives aria-colindextext and aria-rowindextext to cell and
// row, and so to gridcell, columnheader and rowheader, which inherit from
// cell. aria-query, which tracks ARIA 1.2, lacks them.
test(`${RULE_ID}: aria-colindextext and aria-rowindextext are allowed on cells and rows (round 9, N9-16)`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body><main>
    <div role="table" aria-label="t"><div role="row" aria-rowindextext="Row 1"><div role="columnheader" aria-colindextext="Column A">A</div><div role="columnheader">B</div></div>
    <div role="row"><div role="rowheader" aria-rowindextext="Row 2">x</div><div role="cell" aria-colindextext="Column B" aria-rowindextext="Row 2">1</div></div></div>
    <div role="grid" aria-label="g"><div role="row"><div role="gridcell" aria-colindextext="C" tabindex="0">1</div></div></div>
  </main></body></html>`;
  assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'pass', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
  const onButton = `<!doctype html><html lang="en"><head><title>t</title></head><body><main><button aria-colindextext="A">Go</button></main></body></html>`;
  const rule = runa11yCoreOnHtml(onButton, { runOnly: [RULE_ID] }).checksResults.find(
    (r) => r.ruleId === RULE_ID
  );
  assert.strictEqual(rule.occurrences.length, 1);
});

test(`${RULE_ID}: an unsupported attribute is moderate, a deprecated one minor`, () => {
  const html = `<!doctype html><html><body>
    <div role="radio" aria-checked="true" aria-valuenow="1" aria-invalid="false"></div>
    <input type="color" aria-label="c" aria-checked="true">
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 3, maxOccurrences: 3 });
  const graded = rule.occurrences
    .map((o) => [o.data.details.reasonCode, o.severity, o.severityBasis.key])
    .sort();
  assert.deepEqual(graded, [
    ['ARIA_ATTR_DEPRECATED', 'minor', 'deprecated'],
    ['ARIA_ATTR_NOT_ALLOWED', 'moderate', 'notSupported'],
    ['ARIA_ATTR_NOT_ALLOWED_ROLELESS', 'moderate', 'notSupported']
  ]);
  assert.equal(rule.severity, 'moderate');
});

test(`${RULE_ID}: a page with only deprecated attributes is minor`, () => {
  const html = `<!doctype html><html><body><div role="heading" aria-level="2" aria-invalid="true">h</div></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.equal(rule.occurrences[0].severity, 'minor');
  assert.equal(rule.severity, 'minor');
});

for (const [label, body, expected] of [
  ['an <a> without href', '<a aria-expanded="false">Menu</a>', 'cantTell'],
  ['an <a> without href, a global attribute', '<a aria-describedby="x">Menu</a>', 'notApplicable'],
  ['an <a> with href', '<a href="/" aria-expanded="false">Menu</a>', 'pass'],
  [
    'an SVG <a> with xlink:href',
    '<svg><a xlink:href="/" aria-expanded="false"><text>Menu</text></a></svg>',
    'notApplicable'
  ]
]) {
  test(`${RULE_ID}: a state on ${label}: ${expected}`, () => {
    const html = `<!doctype html><html lang="en"><body><main>${body}</main></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    assert.equal(result.checksResults.find((r) => r.ruleId === RULE_ID).outcome, expected);
  });
}
