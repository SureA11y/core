'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let runa11yCoreOnHtml;
let assertRule;

try {
  ({ runa11yCoreOnHtml } = require('../../helpers/runa11yCoreOnHtml'));
  ({ assertRule } = require('../../helpers/assertRule'));
} catch {
  // Running outside repo context.
}

const RULE_ID = 'aria-role-name-present';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test('aria-role-name-present: no applicable elements => notApplicable', () => {
  const html = `
<!doctype html><html><body>
  <div>no matching roles</div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// WAI-ARIA marks tablist, toolbar, menu, menubar and scrollbar "Accessible
// Name Required: False" -- an author may name them, and the APG recommends it
// for a tablist, but an unnamed one is not an SC 4.1.2 failure. They are out
// of this rule's applicability entirely, so an unnamed one is notApplicable
// rather than pass: the rule has no verdict to give about them.
test('aria-role-name-present: role=tablist missing name => notApplicable (name allowed, not required)', () => {
  const html = `
<!doctype html><html><body>
  <div role="tablist">
    <div role="tab" aria-label="Overview"></div>
  </div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: toolbar/menu/menubar/scrollbar missing name => notApplicable', () => {
  const html = `
<!doctype html><html><body>
  <div role="toolbar"></div>
  <div role="menu"></div>
  <div role="menubar"></div>
  <div role="scrollbar"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=grid aria-labelledby => pass', () => {
  const html = `
<!doctype html><html><body>
  <h2 id="t1">Recent orders</h2>
  <div role="grid" aria-labelledby="t1"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=radiogroup empty aria-label => cantTell', () => {
  const html = `
<!doctype html><html><body>
  <div role="radiogroup" aria-label=" "></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=tree title => pass', () => {
  const html = `
<!doctype html><html><body>
  <div role="tree" title="File browser"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: multiple roles mixed => cantTell with >=2 occurrences', () => {
  const html = `
<!doctype html><html><body>
  <div role="grid"></div>
  <div role="radiogroup"></div>
  <div role="tree" aria-label="File browser"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
});

test('aria-role-name-present: unnamed not-required roles do not add occurrences to a fail', () => {
  const html = `
<!doctype html><html><body>
  <div role="grid"></div>
  <div role="tablist"></div>
  <div role="toolbar"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Only the grid is reported: the tablist and toolbar are out of scope, not
  // silently passing occurrences.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=tree labelledby hidden text => pass', () => {
  const html = `
<!doctype html><html><body>
  <span id="lbl" aria-hidden="true">File browser</span>
  <div role="tree" aria-labelledby="lbl"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Per the Accessible Name and Description Computation spec, a node
  // directly referenced by aria-labelledby still supplies its text even
  // when hidden from the accessibility tree (a standard visually-hidden
  // label pattern), so this is not an accessibility violation.
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=meter title => cantTell when no name', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=meter title => pass when name is provided via title', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter" title="File browser"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=meter title => cantTell when title is empty', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter" title=""></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=meter title => pass when name is provided via aria-label', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter" aria-label="File browser"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=meter title => cantTell when aria-label is empty', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter" aria-label=""></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=meter title => pass when name is provided via aria-labelledby', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter" aria-labelledby="jarl"></div>
  <div id="jarl">asdfasdf</div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=meter title => cantTell when aria-labelledby is empty', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter" aria-labelledby=""></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=meter title => cantTell when aria-labelledby points to a non-existing element', () => {
  const html = `
<!doctype html><html><body>
  <div role="meter" aria-labelledby="jasdf"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=progressbar title => cantTell when no name', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=progressbar title => pass when name is provided via title', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar" title="File browser"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=progressbar title => cantTell when title is empty', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar" title=""></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=progressbar title => pass when name is provided via aria-label', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar" aria-label="File browser"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=progressbar title => cantTell when aria-label is empty', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar" aria-label=""></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=progressbar title => pass when name is provided via aria-labelledby', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar" aria-labelledby="jarl"></div>
  <div id="jarl">asdfasdf</div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test('aria-role-name-present: role=progressbar title => cantTell when aria-labelledby is empty', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar" aria-labelledby=""></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test('aria-role-name-present: role=progressbar title => cantTell when aria-labelledby points to a non-existing element', () => {
  const html = `
<!doctype html><html><body>
  <div role="progressbar" aria-labelledby="jasdf"></div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  // Conservative: hidden label text should not count as name.
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

test(`${RULE_ID}: the host's own legend, caption or label names it under the role`, () => {
  const html = `<!doctype html><html lang="fr"><head><title>t</title></head><body>
    <fieldset role="radiogroup"><legend>Civilité</legend><label><input type="radio" name="c"> Madame</label></fieldset>
    <table role="grid"><caption>Planning</caption><tr role="row"><td role="gridcell">Lundi</td></tr></table>
    <label for="p">Chargement</label><progress id="p" role="progressbar" value="5" max="10"></progress>
  </body></html>`;
  for (const engineOptions of [{}, { profile: 'wcag22-aa' }]) {
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID], engineOptions });
    assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: an empty legend or caption, or one on a div host, does not name it`, () => {
  const html = `<!doctype html><html lang="fr"><head><title>t</title></head><body>
    <fieldset role="radiogroup" id="a"><legend></legend><label><input type="radio" name="c"> Madame</label></fieldset>
    <div role="grid" id="b"><div role="caption">Planning</div><div role="row"><div role="gridcell">Lundi</div></div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/aria-role-name-present-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'aria-role-name-present-all-scenarios.html'
  );
  const html = fs.readFileSync(fixturePath, 'utf8');

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 11, maxOccurrences: 11 });

  const expectedFailIds = [
    'role_case_30',
    'role_case_01',
    'role_case_03',
    'role_case_05',
    'role_case_07',
    'role_case_09',
    'role_case_12',
    'role_case_13',
    'role_case_14',
    'role_case_16',
    'role_case_20'
  ];

  const expectedNoOccIds = [
    'role_case_28',
    'role_case_29',
    'role_case_02',
    'role_case_04',
    'role_case_06',
    'role_case_08',
    'role_case_10',
    'role_case_11',
    'role_case_15',
    'role_case_17',
    'role_case_18',
    'role_case_19',
    'role_case_21',
    'role_case_22',
    // Section G: name allowed but not required, so out of applicability.
    'role_case_23',
    'role_case_24',
    'role_case_25',
    'role_case_26',
    'role_case_27'
  ];

  for (const id of expectedFailIds) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of expectedNoOccIds) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

// The rule's whole applicability is now one spec fact: WAI-ARIA's "Accessible
// Name Required: True" characteristic. Reading the generated block back out of
// the source and re-deriving it from aria-query is what keeps that honest --
// scripts/generate-aria-tables.js writes the block and CI runs its --check
// (npm run aria-tables:check), and this test holds the same line in every
// local run, so the set can't be hand-edited back to a hand-picked allowlist
// (the defect this rule was fixed for) with the suite still green.
test("aria-role-name-present: the generated role set is exactly ARIA's name-required roles", () => {
  let roles;
  try {
    ({ roles } = require('aria-query'));
  } catch {
    // aria-query is a devDependency; skip when running outside the repo.
    assert.ok(true);
    return;
  }

  const source = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', 'src', 'checks', 'automatic', `${RULE_ID}.js`),
    'utf8'
  );
  const block = source.match(
    /\/\/ <generated:aria-name-required-roles>([\s\S]*?)\/\/ <\/generated:aria-name-required-roles>/
  );
  assert.ok(block, 'generated:aria-name-required-roles block not found');

  const listed = [...block[1].matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
  assert.ok(listed.length > 0, 'generated role set is empty');

  for (const role of listed) {
    const def = roles.get(role);
    assert.ok(def, `aria-query no longer defines role: ${role}`);
    assert.equal(
      def.accessibleNameRequired,
      true,
      `${role} is listed but WAI-ARIA does not require an accessible name for it`
    );
    assert.equal(
      (def.nameFrom || []).includes('contents'),
      false,
      `${role} can take its name from contents, which this rule never accepts`
    );
  }

  // The roles this rule used to fail: allowed to have a name, not required to.
  for (const role of ['tablist', 'toolbar', 'menu', 'menubar', 'scrollbar']) {
    assert.equal(
      roles.get(role).accessibleNameRequired,
      false,
      `${role} now requires an accessible name and should be reconsidered for this rule`
    );
    assert.equal(listed.includes(role), false, `${role} must not be in the name-required set`);
  }
});

test(`${RULE_ID}: the role attribute is a fallback list read in any case (#91)`, () => {
  // role="foo tree" and role="METER" need a name; role="link tree" is a link.
  const html = `<!doctype html><html><body>
    <div role="foo tree" id="fallback"></div>
    <div role="METER" aria-valuenow="1" id="upper"></div>
    <a href="#" role="link tree" id="link">x</a>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  assert.ok(hasOccurrenceForId(rule, 'fallback'));
  assert.ok(hasOccurrenceForId(rule, 'upper'));
  assert.ok(!hasOccurrenceForId(rule, 'link'));
});

// An unnamed grid, tree, radiogroup, meter or progressbar breaks WAI-ARIA's
// "Accessible Name Required", but none of those roles is by itself a user
// interface component ("a single control for a distinct function"), so the
// missing name is a question for WCAG, never a fail: a nearby heading is not
// a name, and whether the page relies on one is for a person to say.
test('aria-role-name-present: an unnamed grid after a heading is a spec-only question, not a WCAG fail', () => {
  const html = `
<!doctype html><html><body>
  <h2>Orders</h2>
  <div role="grid" id="g">
    <div role="row"><div role="gridcell">Order 123</div></div>
  </div>
</body></html>
  `;

  if (!runa11yCoreOnHtml || !assertRule) {
    assert.ok(true);
    return;
  }

  const result = runa11yCoreOnHtml(html);
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  const [occ] = rule.occurrences;
  assert.equal(occ.occurrenceOutcome, 'cantTell');
  assert.equal(occ.uncertainty && occ.uncertainty.code, 'spec-only');
  assert.equal(occ.data.details.reasonCode, 'name_missing');
  assert.equal(occ.data.details.role, 'grid');
  const rollup = result.rulesResults.find((r) => r.ruleId === 'wcag-4.1.2-name');
  assert.ok(rollup, 'the 4.1.2 name rollup ran');
  assert.notEqual(rollup.outcome, 'fail', 'an unnamed grid alone does not fail SC 4.1.2');
});

test(`${RULE_ID}: a fail names an aria-labelledby with no text, or a blank aria-label`, () => {
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body>
  <div id="rg1" role="radiogroup" aria-labelledby="e"><span id="e"></span></div>
  <div id="rg2" role="radiogroup" aria-label=" "></div>
</body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 2,
    maxOccurrences: 2
  });
  const occ = (id) => rule.occurrences.find((o) => o.html.includes(`id="${id}"`));
  assert.equal(occ('rg1').i18n.hintKey, 'nameCause_hint_labelledbyEmpty');
  assert.equal(
    occ('rg1').hint,
    'Its aria-labelledby points only to elements with no text (<span id="e">), so it gives no name. Put the text in the element it points to, or name it with aria-label.'
  );
  assert.equal(occ('rg1').data.details.nameCause.cause, 'labelledbyEmpty');
  assert.equal(occ('rg2').i18n.hintKey, 'nameCause_hint_ariaLabelBlank');
  assert.equal(
    occ('rg2').hint,
    'Its aria-label is only white space, so it gives no name. Put the name in it.'
  );
});

test(`${RULE_ID}: the summary names the role that needs a name`, () => {
  const html = `<!doctype html><html lang="en"><body>
      <div id="rg" role="radiogroup" aria-labelledby="e"><span id="e"></span>
        <div role="radio" aria-checked="false" tabindex="0">a</div></div>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  const occ = rule.occurrences.find((o) => o.html.includes('id="rg"'));
  assert.ok(occ);
  assert.strictEqual(occ.i18n.summaryKey, 'ariaRoleNamePresent_summary_cantTell_role');
  assert.strictEqual(occ.summary, 'This radiogroup element has no accessible name.');
  assert.strictEqual(occ.i18n.hintKey, 'nameCause_hint_labelledbyEmpty');
});

test(`${RULE_ID}: an unnamed choice or value is serious, an unnamed container moderate`, () => {
  const html = `<!doctype html><html lang="en"><body>
      <div id="rg" role="radiogroup"></div>
      <div id="mt" role="meter" aria-valuenow="5"></div>
      <div id="pb" role="progressbar" aria-valuenow="5"></div>
      <div id="gr" role="grid"></div>
      <div id="tr" role="tree"></div>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  const graded = Object.fromEntries(
    rule.occurrences.map((o) => [
      (o.html.match(/id="([^"]+)"/) || [])[1],
      [o.severity, o.severityBasis.key]
    ])
  );
  assert.deepEqual(graded, {
    rg: ['serious', 'choiceOrValueUnnamed'],
    mt: ['serious', 'choiceOrValueUnnamed'],
    pb: ['serious', 'choiceOrValueUnnamed'],
    gr: ['moderate', 'containerUnnamed'],
    tr: ['moderate', 'containerUnnamed']
  });
  assert.equal(rule.severity, 'serious');
});

test(`${RULE_ID}: a page with only unnamed containers is moderate`, () => {
  const html = `<!doctype html><html lang="en"><body><div role="grid"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  assert.equal(rule.severity, 'moderate');
  assert.ok(rule.occurrences[0].severityBasis.why);
});
