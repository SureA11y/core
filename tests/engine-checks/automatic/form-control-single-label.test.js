'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'form-control-single-label';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no labelable control is present`, () => {
  const html = `<!doctype html><html><body><div>none</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass with a single wrapping label`, () => {
  const html = `<!doctype html><html><body><label>Name <input type="text"></label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass with a single label[for]`, () => {
  const html = `<!doctype html><html><body><label for="x">Name</label><input id="x" type="text"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when a label both wraps and self-references (dedup, not double-counted)`, () => {
  const html = `<!doctype html><html><body><label for="z">Name<input id="z" type="text"></label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when two label[for] point at the same control`, () => {
  const html = `<!doctype html><html><body><label for="y">Name</label><label for="y">Name2</label><input id="y" type="text"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.labelCount, 2);
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'FORM_FIELD_MULTIPLE_LABELS');
});

test(`${RULE_ID}: pass when the second label[for] is display:none (not AT-eligible)`, () => {
  const html = `<!doctype html><html><body><label for="y">Name</label><input id="y" type="text"><label for="y" style="display:none">Hidden duplicate</label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when the second label[for] is aria-hidden (not AT-eligible)`, () => {
  const html = `<!doctype html><html><body><label for="y">Name</label><input id="y" type="text"><label for="y" aria-hidden="true">Hidden duplicate</label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: still reported when both duplicate label[for] are AT-eligible (hiding one doesn't suppress a genuine visible duplicate)`, () => {
  const html = `<!doctype html><html><body><label for="y">Name</label><label for="y">Name2</label><input id="y" type="text"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.labelCount, 2);
});

test(`${RULE_ID}: pass when aria-label overrides multiple empty labels (selectable-card pattern)`, () => {
  const html = `<!doctype html><html><body><div><label for="r"></label></div><label for="r"><input id="r" type="radio" aria-label="Internal Entity Person"><span></span></label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when aria-labelledby overrides two non-empty labels`, () => {
  const html = `<!doctype html><html><body><span id="nm">Chosen name</span><label for="r2">Foo</label><label for="r2">Bar</label><input id="r2" type="text" aria-labelledby="nm"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when one real label plus an empty label[for] and no override`, () => {
  const html = `<!doctype html><html><body><label for="y">Name</label><label for="y"></label><input id="y" type="text"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].occurrenceOutcome, 'cantTell');
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'FORM_FIELD_EXTRA_EMPTY_LABEL');
});

test(`${RULE_ID}: pass when every associated label is empty and there is no override`, () => {
  const html = `<!doctype html><html><body><label for="e"></label><label for="e"></label><input id="e" type="text"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

// HTML's labeled control: a wrapping label without `for` labels only its
// first labelable descendant, and a `for` label only the first element with
// that id. Each control below has one label.
for (const [description, markup] of [
  [
    'a wrapping label labels its first field only',
    '<label>From <input id="from"> to <input id="to"></label><label for="to">End date</label>'
  ],
  [
    'a wrapping label with for does not label the field it wraps',
    '<label for="email">Email <input id="email2"></label><input id="email"><label for="email2">Backup</label>'
  ],
  [
    'for labels only the first element with the id',
    '<label for="x">A</label><input id="x"><label>B <input id="x"></label>'
  ],
  [
    'a button before the field takes the wrapping label',
    '<label>Go <button>x</button> <input id="s"></label><label for="s">Search</label>'
  ]
]) {
  test(`${RULE_ID}: pass when ${description}`, () => {
    const html = `<!doctype html><html><body>${markup}</body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
  });
}

test(`${RULE_ID}: cantTell when a hidden input comes first in the wrapping label`, () => {
  const html = `<!doctype html><html><body><label>Name <input type="hidden" value="1"><input id="n"></label><label for="n">Other</label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.labelCount, 2);
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><label for="y">Name</label><label for="y">Name2</label><input id="y" type="text"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Form controls should not have multiple labels');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/form-control-single-label-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'form-control-single-label-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 3, maxOccurrences: 3 });

  const expectedCantTellIds = ['fcsl_case_04', 'fcsl_case_05', 'fcsl_case_09'];
  const expectedNoOccIds = [
    'fcsl_case_01',
    'fcsl_case_02',
    'fcsl_case_03',
    'fcsl_case_06',
    'fcsl_case_07',
    'fcsl_case_08'
  ];

  const outcomeForId = (id) =>
    (rule.occurrences || []).find(
      (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
    )?.occurrenceOutcome;

  for (const id of expectedCantTellIds) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
    assert.strictEqual(outcomeForId(id), 'cantTell', `Expected cantTell occurrence for id="${id}"`);
  }
  for (const id of expectedNoOccIds) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

function leans(body) {
  const result = runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, {
    runOnly: [RULE_ID]
  });
  return assertRule(result, RULE_ID, 'cantTell').occurrences.map((o) => [
    o.data.details.reasonCode,
    o.lean ? o.lean.toward : null,
    o.lean ? o.lean.i18n.whyKey : null
  ]);
}

test(`${RULE_ID}: labels that repeat each other or only mark the field required lean pass`, () => {
  assert.deepEqual(
    leans(
      '<label for="a">Email</label><label for="a">Email address</label><input id="a">' +
        '<label for="b">Name</label><label for="b">(required)</label><input id="b">'
    ),
    [
      ['FORM_FIELD_MULTIPLE_LABELS', 'pass', 'formControlSingleLabel_lean_why_competing'],
      ['FORM_FIELD_MULTIPLE_LABELS', 'pass', 'formControlSingleLabel_lean_why_competing']
    ]
  );
  // Two unrelated labels: no lean.
  assert.deepEqual(
    leans('<label for="c">Email</label><label for="c">Phone</label><input id="c">'),
    [['FORM_FIELD_MULTIPLE_LABELS', null, null]]
  );
});

test(`${RULE_ID}: an extra empty label leans pass`, () => {
  assert.deepEqual(leans('<label for="a">Name</label><label for="a"></label><input id="a">'), [
    ['FORM_FIELD_EXTRA_EMPTY_LABEL', 'pass', 'formControlSingleLabel_lean_why']
  ]);
});

// The summary quotes each label and the name they make together; a second
// label that looks like a validation message gets its own hint.
test(`${RULE_ID}: competing labels are quoted with the name they make`, () => {
  const html = `<!doctype html><html><body>
    <label for="e">Email</label><input id="e">
    <label for="e" class="error">Please enter a valid email</label>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.strictEqual(occ.i18n.summaryKey, 'formControlSingleLabel_summary_cantTell_competing');
  assert.strictEqual(
    occ.summary,
    'This <input> has 2 <label> elements, "Email", "Please enter a valid email", which browsers join into the name "Email Please enter a valid email"; check that it makes sense.'
  );
  assert.strictEqual(occ.i18n.params.joinedName, 'Email Please enter a valid email');
  assert.deepStrictEqual(occ.data.details.labelTexts, ['Email', 'Please enter a valid email']);
  assert.strictEqual(occ.i18n.params.errorLabel, '<label class="error">');
  assert.match(
    occ.hint,
    /If <label class="error"> is an error message, tie it to the field with aria-describedby or aria-errormessage instead of <label for>\.$/
  );
});

test(`${RULE_ID}: labels that are no error message get no error hint`, () => {
  const html = `<!doctype html><html><body>
    <label for="p">Phone</label><input id="p"><label for="p">(mobile)</label><label for="p">Work</label>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.strictEqual(occ.i18n.params.errorLabel, '');
  assert.match(
    occ.summary,
    /has 3 <label> elements, "Phone", "\(mobile\)", "Work", which browsers join into the name "Phone \(mobile\) Work"/
  );
  assert.doesNotMatch(occ.hint, /error message/);
});

test(`${RULE_ID}: labels joined into the name are moderate, an extra empty label minor`, () => {
  const html = `<!doctype html><html lang="en"><body>
    <label for="j">Name</label><label for="j">Surname</label><input id="j" type="text">
    <label for="e">Email</label><label for="e"></label><input id="e" type="text">
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  const graded = Object.fromEntries(
    rule.occurrences.map((o) => [
      o.data.details.reasonCode,
      [o.severity, o.severityBasis && o.severityBasis.key]
    ])
  );
  assert.deepEqual(graded, {
    FORM_FIELD_MULTIPLE_LABELS: ['moderate', 'labelsJoined'],
    FORM_FIELD_EXTRA_EMPTY_LABEL: ['minor', 'emptyLabelExtra']
  });
});

test(`${RULE_ID}: a page with only an extra empty label is minor`, () => {
  const html = `<!doctype html><html lang="en"><body><label for="y">Name</label><label for="y"></label><input id="y" type="text"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  assert.equal(rule.severity, 'minor');
});
