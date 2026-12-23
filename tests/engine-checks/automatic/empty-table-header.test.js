'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'empty-table-header';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no th is present`, () => {
  const html = `<!doctype html><html><body><table><tr><td>1</td></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when th has text content`, () => {
  const html = `<!doctype html><html><body><table><tr><th>Name</th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when th is empty`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="a"></th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'TABLE_HEADER_EMPTY');
});

test(`${RULE_ID}: fail when th is named only via aria-label, no visible text`, () => {
  // Regression for a false positive: a table with icon-only column headers
  // (<th aria-label="Chrome">). aria-label is ignored on <th> in practice
  // by screen readers, so only visible text reliably works.
  const html = `<!doctype html><html><body><table><tr><th id="a" aria-label="Chrome"></th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'TABLE_HEADER_NAME_NOT_VISIBLE_TEXT');
  assert.equal(rule.occurrences[0].data.details.ariaName, 'Chrome');
});

test(`${RULE_ID}: pass when th has visible text even alongside an aria-label`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="a" aria-label="Chrome">Chrome</th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when a non-<th> element has role="columnheader" and is empty`, () => {
  // Regression for a coverage gap: this rule only ever queried native <th>,
  // missing ARIA-role-based headers (`th:not([role]), [role="columnheader"],
  // [role="rowheader"]`) entirely in e.g. role="grid" widgets.
  const html = `<!doctype html><html><body><div role="columnheader" id="a"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'TABLE_HEADER_EMPTY');
});

test(`${RULE_ID}: cantTell when a non-<th> element has role="rowheader" and is empty`, () => {
  const html = `<!doctype html><html><body><div role="rowheader" id="a"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: notApplicable when an empty th has role="presentation"`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="a" role="presentation"></th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when an empty th explicitly restates role="columnheader"`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="a" role="columnheader"></th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="a"></th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Table header cells must not be empty');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/empty-table-header-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'empty-table-header-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 4, maxOccurrences: 4 });
  assert.ok(hasOccurrenceForId(rule, 'eth_case_02'));
  assert.ok(hasOccurrenceForId(rule, 'eth_case_03'));
  assert.ok(hasOccurrenceForId(rule, 'eth_case_04'));
  assert.ok(hasOccurrenceForId(rule, 'eth_case_05'));
  assert.ok(!hasOccurrenceForId(rule, 'eth_case_01'));
  assert.ok(!hasOccurrenceForId(rule, 'eth_case_06'));
});

// Regression coverage for a bug found while extending direct coverage of
// this rule: plain el.textContent includes text from aria-hidden
// descendants, which a real screen reader never announces -- exactly the
// AT-announcement gap this rule's own header comment extensively
// researched. A <th> whose only text comes from an aria-hidden descendant
// was wrongly treated as having visible text and never flagged, even
// though AT announces nothing for it at all.
test(`${RULE_ID}: a th whose only text comes from an aria-hidden descendant is flagged as empty (AT announces nothing for it)`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="a"><span aria-hidden="true">Name</span></th></tr><tr><td>Alice</td></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'TABLE_HEADER_EMPTY');
});

test(`${RULE_ID}: a fully aria-hidden th is not flagged (it isn't part of the AT-perceived table structure)`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="a" aria-hidden="true">Name</th></tr><tr><td>Alice</td></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`empty-table-header: respects contextSelector scoping (regression -- used to bypass helpers.queryAllSmart and always scan the whole document)`, () => {
  const html = `<!doctype html><html><body><div id="target"><p>Just some unrelated text.</p></div><table><tr><th id="a"></th></tr></table></body></html>`;
  const result = runa11yCoreOnHtml(html, {
    runOnly: ['empty-table-header'],
    contextSelector: '#target'
  });
  assertRule(result, 'empty-table-header', 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
});

test(`${RULE_ID}: the role attribute is a fallback list: role="foo columnheader" is a header, <th role="foo"> keeps its header role (#91)`, () => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html><body><div role="grid"><div role="row"><div role="foo columnheader"></div><div role="gridcell">x</div></div></div><table><tr><th role="foo"></th></tr><tr><td>1</td></tr></table></body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: an upper-case role resolves too: role="COLUMNHEADER" is a header (#91)`, () => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html><body><div role="grid"><div role="row"><div role="COLUMNHEADER"></div><div role="gridcell">x</div></div></div></body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test(`${RULE_ID}: an empty header over data leans fail; the corner cell has none`, () => {
  const run = (body) =>
    assertRule(
      runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, { runOnly: [RULE_ID] }),
      RULE_ID,
      'cantTell'
    ).occurrences;
  const empty = run(
    '<table><tr><th>Name</th><th></th></tr><tr><td>Ann</td><td>12</td></tr></table>'
  );
  assert.equal(empty[0].data.details.reasonCode, 'TABLE_HEADER_EMPTY');
  assert.equal(empty[0].lean.toward, 'fail');
  assert.equal(empty[0].lean.i18n.whyKey, 'emptyTableHeader_lean_why_empty');
  const corner = run(
    '<table><tr><th></th><th>Q1</th></tr><tr><th>North</th><td>1</td></tr><tr><th>South</th><td>2</td></tr></table>'
  );
  assert.equal(corner[0].data.details.reasonCode, 'TABLE_HEADER_EMPTY');
  assert.equal(corner[0].lean, undefined);
});

// An <svg> or role="img" in a header is named as an image is, so the header
// is not empty.
test(`${RULE_ID}: a header holding a named svg or role="img" is not empty`, () => {
  for (const content of [
    '<svg><title>Sort</title></svg>',
    '<svg role="img"><title>Sort</title><rect width="5" height="5"/></svg>',
    '<svg role="img" aria-label="Sort"></svg>',
    '<span role="img" aria-labelledby="s"></span><span id="s" hidden>Sort</span>'
  ]) {
    const html = `<!doctype html><html><body><table><tr><th>Name</th><th>${content}</th></tr><tr><td>Ann</td><td>12</td></tr></table></body></html>`;
    assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'pass', {
      maxOccurrences: 0
    });
  }
  const unnamed = `<!doctype html><html><body><table><tr><th>Name</th><th><svg></svg></th></tr><tr><td>Ann</td><td>12</td></tr></table></body></html>`;
  assertRule(runa11yCoreOnHtml(unnamed, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1
  });
});

// A header holding a named control is named from its content: the message
// quotes that name instead of calling the cell nameless.
test(`${RULE_ID}: a header holding a named checkbox is not called nameless (round 8, NA-11)`, () => {
  const html = `<!doctype html><html><body><table><thead><tr><th><input type="checkbox" aria-label="Select all rows"></th><th>Name</th></tr></thead><tbody><tr><td><input type="checkbox" aria-label="Select Ann"></td><td>Ann</td></tr></tbody></table></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  const occ = rule.occurrences[0];
  assert.strictEqual(occ.data.details.reasonCode, 'TABLE_HEADER_EMPTY');
  assert.strictEqual(occ.i18n.summaryKey, 'emptyTableHeader_summary_cantTell_contentName');
  assert.strictEqual(occ.i18n.params.name, 'Select all rows');
  assert.doesNotMatch(occ.summary, /no accessible name/);
});

test(`${RULE_ID}: the severity follows whether the header has a name`, () => {
  const html = `<!doctype html><html><body><table><tr><th id="empty"></th><th id="aria" aria-label="Chrome"></th><th id="content"><input type="checkbox" aria-label="Select all rows"></th></tr><tr><td>1</td><td>2</td><td>3</td></tr></table></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
    minOccurrences: 3,
    maxOccurrences: 3
  });
  const graded = ['empty', 'aria', 'content'].map((id) => {
    const occ = rule.occurrences.find((o) => o.html.includes(`id="${id}"`));
    return [id, occ.severity, occ.severityBasis && occ.severityBasis.key, occ.occurrenceOutcome];
  });
  assert.deepStrictEqual(graded, [
    ['empty', 'serious', 'unnamed', 'cantTell'],
    ['aria', 'serious', 'unnamed', 'fail'],
    ['content', 'minor', 'namedByContent', 'cantTell']
  ]);
  assert.strictEqual(rule.severity, 'serious');
});
