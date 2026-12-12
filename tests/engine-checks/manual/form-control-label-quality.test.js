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

const RULE_ID = 'form-control-label-quality';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

function page(body) {
  return `<!doctype html><html lang="en"><body>${body}</body></html>`;
}

test(`${RULE_ID}: notApplicable when the page has no form field`, () => {
  const result = runa11yCoreOnHtml(page('<p>No fields here.</p>'), { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable for a label naming its field`, () => {
  for (const body of [
    '<label>First name: <input type="text"></label>',
    '<label for="f">First name:</label><input id="f" type="text">',
    '<p id="l">First name:</p><input aria-labelledby="l" type="text">'
  ]) {
    const result = runa11yCoreOnHtml(page(body), { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: a field named only by aria-label has no visible label to judge`, () => {
  const result = runa11yCoreOnHtml(page('<input type="text" aria-label="Postcode">'), {
    runOnly: [RULE_ID]
  });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// ---------------------------------------------------------------------------
// Placeholder label text.
// ---------------------------------------------------------------------------

test(`${RULE_ID}: cantTell for a placeholder label`, () => {
  const result = runa11yCoreOnHtml(page('<label>Label <input id="a" type="text"></label>'), {
    runOnly: [RULE_ID]
  });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'PLACEHOLDER_LABEL_TEXT');
});

test(`${RULE_ID}: a placeholder word inside a longer label is not flagged`, () => {
  const result = runa11yCoreOnHtml(
    page('<label>Text message number <input id="a" type="text"></label>'),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// ---------------------------------------------------------------------------
// Repeated labels, judged against the visible context.
// ---------------------------------------------------------------------------

test(`${RULE_ID}: cantTell when two fields share a label with no visible context`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<label>Search <input id="a" type="text"></label><label>Search <input id="b" type="text"></label>'
    ),
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.ok(hasOccurrenceForId(rule, 'b'));
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'DUPLICATE_LABEL_TEXT');
  assert.strictEqual(rule.occurrences[0].data.details.sharedWith, 1);
});

test(`${RULE_ID}: visible headings between repeated labels clear them`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<h2>Shipping</h2><label>Name <input id="a"></label><h2>Billing</h2><label>Name <input id="b"></label>'
    ),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: visible fieldset legends between repeated labels clear them`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<fieldset><legend>Home</legend><label>Street <input id="a"></label></fieldset>' +
        '<fieldset><legend>Work</legend><label>Street <input id="b"></label></fieldset>'
    ),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: an off-screen heading is not visible context, so the duplicate stands`, () => {
  // ACT cc0f0a failed example 4: the headings that would tell the fields apart
  // are positioned off screen, so a sighted user sees two identical labels.
  const off = 'style="position:absolute;top:-9999px;left:-9999px"';
  const result = runa11yCoreOnHtml(
    page(
      `<fieldset><h2 ${off}>Shipping</h2><label>Name: <input id="a"></label></fieldset>` +
        `<fieldset><h2 ${off}>Billing</h2><label>Name: <input id="b"></label></fieldset>`
    ),
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.ok(hasOccurrenceForId(rule, 'b'));
});

test(`${RULE_ID}: a table row's own text differentiates a field repeated per row`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<table>' +
        '<tr><td>Widget</td><td><label>Quantity <input id="a"></label></td></tr>' +
        '<tr><td>Gadget</td><td><label>Quantity <input id="b"></label></td></tr>' +
        '</table>'
    ),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// ---------------------------------------------------------------------------
// A label split between visible and hidden parts.
// ---------------------------------------------------------------------------

function yesNo(name, idPrefix) {
  return (
    `<label><input type="radio" name="${name}" id="${idPrefix}y"> Yes</label>` +
    `<label><input type="radio" name="${name}" id="${idPrefix}n"> No</label>`
  );
}

test(`${RULE_ID}: Yes/No radio groups under different plain questions are not duplicates`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<form><div><p>Do you smoke?</p>' +
        yesNo('smoke', 'a') +
        '</div><div><p>Do you drink?</p>' +
        yesNo('drink', 'b') +
        '</div></form>'
    ),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: checkbox options under different plain questions are not duplicates`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<form><div><p>Which do you own?</p><label><input type="checkbox" name="own"> Car</label>' +
        '<label><input type="checkbox" name="own"> Bike</label></div>' +
        '<div><p>Which do you rent?</p><label><input type="checkbox" name="rent"> Car</label>' +
        '<label><input type="checkbox" name="rent"> Bike</label></div></form>'
    ),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a named radiogroup gives its options their question`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<div role="radiogroup" aria-label="Do you smoke?">' +
        yesNo('smoke', 'a') +
        '</div><div role="radiogroup" aria-label="Do you drink?">' +
        yesNo('drink', 'b') +
        '</div>'
    ),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: Yes/No groups under the same question are still duplicates`, () => {
  for (const body of [
    '<form><div><p>Do you smoke?</p>' +
      yesNo('smoke1', 'a') +
      '</div><div><p>Do you smoke?</p>' +
      yesNo('smoke2', 'b') +
      '</div></form>',
    '<div role="radiogroup" aria-label="Do you smoke?">' +
      yesNo('smoke1', 'a') +
      '</div><div role="radiogroup" aria-label="Do you smoke?">' +
      yesNo('smoke2', 'b') +
      '</div>'
  ]) {
    const rule = assertRule(
      runa11yCoreOnHtml(page(body), { runOnly: [RULE_ID] }),
      RULE_ID,
      'cantTell',
      {
        minOccurrences: 4,
        maxOccurrences: 4
      }
    );
    for (const id of ['ay', 'an', 'by', 'bn']) assert.ok(hasOccurrenceForId(rule, id), id);
    assert.ok(rule.occurrences.every((o) => o.data.details.reasonCode === 'DUPLICATE_LABEL_TEXT'));
  }
});

test(`${RULE_ID}: radio groups with no element holding each group alone are still duplicates`, () => {
  // The questions sit in one block with both groups, so no element holds a
  // group and its question alone.
  const result = runa11yCoreOnHtml(
    page(
      '<form><p>Do you smoke?</p>' +
        yesNo('smoke', 'a') +
        '<p>Do you drink?</p>' +
        yesNo('drink', 'b') +
        '</form>'
    ),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 4, maxOccurrences: 4 });
});

test(`${RULE_ID}: text fields take no question from the text around them`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<form><div><p>Shipping</p><label>Name <input id="a" name="ship"></label></div>' +
        '<div><p>Billing</p><label>Name <input id="b" name="bill"></label></div></form>'
    ),
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  assert.ok(hasOccurrenceForId(rule, 'a') && hasOccurrenceForId(rule, 'b'));
});

test(`${RULE_ID}: cantTell when part of the label is hidden from sight`, () => {
  // ACT cc0f0a failed example 5: a screen reader announces "Go Search", a
  // sighted user reads "Go".
  const result = runa11yCoreOnHtml(
    page(
      '<span id="s" style="display:none">Search</span>' +
        '<input id="a" type="text" aria-labelledby="b s">' +
        '<button id="b" type="button">Go</button>'
    ),
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'PARTIALLY_HIDDEN_LABEL');
  assert.strictEqual(rule.occurrences[0].data.details.hiddenLabelParts, 1);
});

test(`${RULE_ID}: an entirely hidden label leaves nothing visible to judge`, () => {
  const result = runa11yCoreOnHtml(
    page('<span id="s" style="display:none">Search</span><input id="a" aria-labelledby="s">'),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a hidden field is skipped`, () => {
  const result = runa11yCoreOnHtml(
    page('<label style="display:none">Label <input id="a" type="text"></label>'),
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: ARIA widget roles are in scope alongside native controls`, () => {
  const result = runa11yCoreOnHtml(
    page('<p id="l">Label</p><div id="a" role="textbox" aria-labelledby="l"></div>'),
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: roles are resolved from the fallback list, in any case`, () => {
  // A widget role first in the list or in upper case makes a field; a
  // widget token after a real role does not.
  for (const role of ['foo textbox', 'TEXTBOX']) {
    const result = runa11yCoreOnHtml(
      page(`<p id="l">Label</p><div id="a" role="${role}" aria-labelledby="l"></div>`),
      { runOnly: [RULE_ID] }
    );
    const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
    assert.ok(hasOccurrenceForId(rule, 'a'));
  }
  assertRule(
    runa11yCoreOnHtml(
      page('<p id="l">Label</p><div role="button textbox" aria-labelledby="l"></div>'),
      { runOnly: [RULE_ID] }
    ),
    RULE_ID,
    'notApplicable',
    { minOccurrences: 0, maxOccurrences: 0 }
  );
  // Headings and rows named by a fallback list or upper case give context.
  for (const body of [
    '<div role="foo heading">Shipping</div><label>Name <input></label><div role="HEADING">Billing</div><label>Name <input></label>',
    '<div role="foo row"><span>Widget</span><label>Quantity <input></label></div><div role="ROW"><span>Gadget</span><label>Quantity <input></label></div>'
  ]) {
    assertRule(runa11yCoreOnHtml(page(body), { runOnly: [RULE_ID] }), RULE_ID, 'notApplicable', {
      minOccurrences: 0,
      maxOccurrences: 0
    });
  }
});

test(`${RULE_ID}: manual rule never reports fail`, () => {
  const result = runa11yCoreOnHtml(page('<label>Label <input id="a"></label>'), {
    runOnly: [RULE_ID]
  });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  assert.notStrictEqual(rule.outcome, 'fail');
});

test(`${RULE_ID}: i18n default is English`, () => {
  const result = runa11yCoreOnHtml(page('<label>Label <input id="a"></label>'), {
    runOnly: [RULE_ID]
  });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Form field labels should be descriptive and distinguishable');
});

// ---------------------------------------------------------------------------
// Nearest-preceding-visible-heading context: a two-pointer document-order
// sweep replaces a per-field backward scan (perf fix). These pin the two
// ways that sweep can go wrong if it isn't kept document-order-correct.
// ---------------------------------------------------------------------------

test(`${RULE_ID}: dense headings still resolve each field's own nearest preceding heading`, () => {
  // Regression for the two-pointer sweep: with several headings and fields
  // interleaved, each field must resolve to the heading immediately above
  // it, not whichever heading happened to be "current" when some other
  // field was processed.
  const result = runa11yCoreOnHtml(
    page(
      '<h2>Alpha</h2><label>Name <input id="a1"></label>' +
        '<h2>Beta</h2><label>Name <input id="a2"></label>' +
        '<h2>Gamma</h2><label>Name <input id="a3"></label>'
    ),
    { runOnly: [RULE_ID] }
  );
  // Every "Name" field sits under a distinct visible heading, so none of
  // them share a context key -- no duplicates.
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a field inside a shadow root gets no light-DOM heading context`, () => {
  // Regression for the two-pointer sweep's shadow-root guard: without it, a
  // shadow-root field could inherit whatever heading text was "current"
  // after the light-DOM fields ahead of it in queryAllSmart's result order,
  // even though it has no real document-order relationship to any of them.
  // Here that would wrongly make it look like a duplicate of the light-DOM
  // "Search" field under "Group B".
  const dom = createDom(
    page('<h2>Group B</h2><label>Search <input id="light1"></label><div id="host"></div>')
  );
  const host = dom.window.document.getElementById('host');
  host.attachShadow({ mode: 'open' }).innerHTML = '<label>Search <input id="shadow1"></label>';

  const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a reversed multi-region contextSelector still resolves each field's true heading`, () => {
  // Regression for the two-pointer sweep needing its own sorted view:
  // queryAllSmart concatenates region matches in the CALLER's contextSelector
  // order, not document order, so listing the later region first must not
  // make an earlier field inherit a later heading's text.
  const html = page(
    '<h2>H1</h2><div id="regionA"><label>Search <input id="fA"></label></div>' +
      '<h2>H2</h2><div id="regionB"><label>Search <input id="fB"></label></div>'
  );
  const result = runa11yCoreOnHtml(html, {
    contextSelector: ['#regionB', '#regionA'],
    runOnly: [RULE_ID]
  });
  // fA is under H1, fB is under H2 -- correctly distinct contexts, so the
  // shared "Search" label is not a duplicate.
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/form-control-label-quality-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'form-control-label-quality-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 11, maxOccurrences: 11 });

  const expectedIds = [
    'fclq_case_07',
    'fclq_case_08',
    'fclq_case_09',
    'fclq_case_09b',
    'fclq_case_10',
    'fclq_case_10b',
    'fclq_case_11',
    'fclq_case_14',
    'fclq_case_14b',
    'fclq_case_14c',
    'fclq_case_14d'
  ];
  const expectedNoOccIds = [
    'fclq_case_01',
    'fclq_case_02',
    'fclq_case_03',
    'fclq_case_04',
    'fclq_case_05',
    'fclq_case_06',
    'fclq_case_12',
    'fclq_case_12b',
    'fclq_case_12c',
    'fclq_case_12d',
    'fclq_case_13',
    'fclq_case_13b',
    'fclq_case_13c',
    'fclq_case_13d',
    'fclq_case_15',
    'fclq_case_15b'
  ];

  for (const id of expectedIds) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of expectedNoOccIds) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

function leans(body) {
  return assertRule(
    runa11yCoreOnHtml(page(body), { runOnly: [RULE_ID] }),
    RULE_ID,
    'cantTell'
  ).occurrences.map((o) => [
    o.data.details.reasonCode,
    o.lean ? o.lean.toward : null,
    o.lean ? o.lean.i18n.whyKey : null
  ]);
}

test(`${RULE_ID}: a template-only placeholder label leans fail; a word that can be a real name has no lean`, () => {
  assert.deepEqual(leans('<label>Enter text <input></label><label>Value <input></label>'), [
    ['PLACEHOLDER_LABEL_TEXT', 'fail', 'formControlLabelQuality_lean_why_placeholder'],
    ['PLACEHOLDER_LABEL_TEXT', null, null]
  ]);
});

test(`${RULE_ID}: duplicate labels lean pass for copies of one widget, fail for distinct fields of one form`, () => {
  const search = '<form action="/search"><label>Search <input name="q"></label></form>';
  assert.deepEqual(leans(search + '<p>Content</p>' + search), [
    ['DUPLICATE_LABEL_TEXT', 'pass', 'formControlLabelQuality_lean_why_duplicateWidget'],
    ['DUPLICATE_LABEL_TEXT', 'pass', 'formControlLabelQuality_lean_why_duplicateWidget']
  ]);
  assert.deepEqual(
    leans(
      '<form><label>Name <input name="ship"></label><label>Name <input name="bill"></label></form>'
    ),
    [
      ['DUPLICATE_LABEL_TEXT', 'fail', 'formControlLabelQuality_lean_why_duplicateFields'],
      ['DUPLICATE_LABEL_TEXT', 'fail', 'formControlLabelQuality_lean_why_duplicateFields']
    ]
  );
  // No form owner, or radio buttons: no lean.
  assert.deepEqual(leans('<label>Phone <input></label><label>Phone <input></label>'), [
    ['DUPLICATE_LABEL_TEXT', null, null],
    ['DUPLICATE_LABEL_TEXT', null, null]
  ]);
  assert.deepEqual(
    leans(
      '<form><label>Yes <input type="radio" name="a"></label><label>Yes <input type="radio" name="b"></label></form>'
    ),
    [
      ['DUPLICATE_LABEL_TEXT', null, null],
      ['DUPLICATE_LABEL_TEXT', null, null]
    ]
  );
});

// Every field of a set sharing a label worked out the set's lean, and the
// fields were sorted, and placed under their headings, by comparing their
// positions, which Chromium answers by walking siblings: 4,000 checkboxes
// named "Option" took 4.9 s there. Counted rather than timed, so the test
// doesn't flake under load: the attribute reads and position comparisons
// grow with the page, and the findings and leans are those of each field.
test(`${RULE_ID}: the work grows linearly with fields sharing a label, with the same findings`, () => {
  const scan = (body) => {
    const dom = createDom(
      `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`
    );
    const proto = dom.window.Element.prototype;
    const getAttribute = proto.getAttribute;
    const compare = dom.window.Node.prototype.compareDocumentPosition;
    let work = 0;
    proto.getAttribute = function (...args) {
      work++;
      return getAttribute.apply(this, args);
    };
    dom.window.Node.prototype.compareDocumentPosition = function (...args) {
      work++;
      return compare.apply(this, args);
    };
    // Each element a search finds is work too.
    for (const owner of [proto, dom.window.Document.prototype]) {
      const qsa = owner.querySelectorAll;
      owner.querySelectorAll = function (...args) {
        const found = qsa.apply(this, args);
        work += found.length;
        return found;
      };
    }
    const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID], entryPointParity: false });
    return { rule: result.checksResults.find((c) => c.ruleId === RULE_ID), work };
  };
  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const pages = {
    sameName: (n) =>
      `<form>${repeat(n, (i) => `<label for="f${i}">Name</label><input id="f${i}" name="f${i}"> `)}</form>`,
    checkboxes: (n) =>
      `<form><p>Choose</p>${repeat(n, () => '<label><input type="checkbox" name="c"> Option</label>')}</form>`,
    // Each checkbox a group of its own: its question was looked for by
    // searching each of its ancestors for other fields (round 11, P11-4).
    ownNames: (n) =>
      `<form><p>Choose</p>${repeat(n, (i) => `<div><label for="c${i}">Option</label><input type="checkbox" id="c${i}" name="c${i}"></div>`)}</form>`,
    headed: (n) =>
      `<form>${repeat(
        n / 2,
        (i) =>
          `<h2>Section ${i}</h2><label for="a${i}">Name</label><input id="a${i}" name="a${i}">` +
          `<label for="b${i}">Name</label><input id="b${i}" name="b${i}">`
      )}</form>`
  };
  for (const [name, page] of Object.entries(pages)) {
    const small = scan(page(100));
    const large = scan(page(200));
    assert.ok(
      large.work <= small.work * 2.5,
      `${name}: ${small.work} for 100, ${large.work} for 200`
    );
    assert.equal(large.rule.occurrences.length, 200, name);
    const shared = large.rule.occurrences.map((o) => o.data.details.sharedWith);
    // Under its own heading each field shares its label with one other.
    assert.deepEqual(new Set(shared), new Set([name === 'headed' ? 1 : 199]), name);
    const toward = new Set(large.rule.occurrences.map((o) => (o.lean ? o.lean.toward : null)));
    assert.deepEqual(
      toward,
      new Set([name === 'checkboxes' || name === 'ownNames' ? null : 'fail']),
      name
    );
  }
});

test(`${RULE_ID}: a shared label names the other field and its name attribute`, () => {
  const html = `<!doctype html><html><body><form>
    <label for="a">Name</label><input id="a" name="first">
    <label for="b">Name</label><input id="b" name="last">
  </form></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell');
  const a = rule.occurrences.find((o) => o.html.includes('id="a"'));
  assert.strictEqual(
    a.summary,
    'This field\'s visible label ("Name") is also the label of #b (name="last"), with no visible heading, legend or row text telling them apart.'
  );
  assert.strictEqual(a.i18n.summaryKey, 'formControlLabelQuality_summary_cantTell_duplicateOthers');
  assert.deepStrictEqual(a.data.details.sharedWithFields, ['#b (name="last")']);
  assert.strictEqual(a.data.details.sharedWith, 1);
  assert.strictEqual(a.data.details.reasonCode, 'DUPLICATE_LABEL_TEXT');
});

// A label of punctuation alone has no words to share: "*" and ":" are not
// one label, nor are two "*".
test(`${RULE_ID}: labels of punctuation alone are not duplicates (round 9, N9-14)`, () => {
  const page = (body) =>
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`;
  for (const body of [
    '<label for="a">*</label><input id="a"><label for="e">:</label><input id="e">',
    '<label for="a">*</label><input id="a"><label for="e">*</label><input id="e">'
  ]) {
    const result = runa11yCoreOnHtml(page(body), { runOnly: [RULE_ID] });
    const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
    assert.ok(
      !rule.occurrences.some((o) => o.data.details.reasonCode === 'DUPLICATE_LABEL_TEXT'),
      body
    );
  }
  const real = runa11yCoreOnHtml(
    page('<label for="a">Name:</label><input id="a"><label for="b">Name</label><input id="b">'),
    { runOnly: [RULE_ID] }
  );
  assertRule(real, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: the severity follows what the label fails to say`, () => {
  const result = runa11yCoreOnHtml(
    page(
      '<label>Label <input id="placeholder" type="text"></label>' +
        '<label>Search <input id="dup1" type="text"></label><label>Search <input id="dup2" type="text"></label>' +
        '<span id="s" style="display:none">Find</span><input id="partly" type="text" aria-labelledby="b s">' +
        '<button id="b" type="button">Go</button>'
    ),
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 4, maxOccurrences: 4 });
  const graded = ['placeholder', 'dup1', 'dup2', 'partly'].map((id) => {
    const occ = rule.occurrences.find((o) => o.html.includes(`id="${id}"`));
    return [id, occ.severity, occ.severityBasis && occ.severityBasis.key];
  });
  assert.deepStrictEqual(graded, [
    ['placeholder', 'serious', 'placeholderLabel'],
    ['dup1', 'moderate', 'notDistinct'],
    ['dup2', 'moderate', 'notDistinct'],
    ['partly', 'moderate', 'notDistinct']
  ]);
  assert.strictEqual(rule.severity, 'serious');
});
