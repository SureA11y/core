'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'aria-allowed-role';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no role attributes present`, () => {
  const html = `<!doctype html><html><body><nav id="a"></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when the host element has no asserted role constraint`, () => {
  const html = `<!doctype html><html><body><div id="a" role="tab"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when the explicit role is permitted for the host element`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="presentation"></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when the explicit role is the element's own native role`, () => {
  const html = `<!doctype html><html><body><ul id="a" role="list"></ul></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when the explicit role is not permitted for the host element`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="tab"></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.role, 'tab');
  assert.equal(rule.occurrences[0].data.details.element, 'nav');
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_ROLE_NOT_ALLOWED_FOR_ELEMENT');
});

test(`${RULE_ID}: pass when the explicit role is on <a href>'s permitted-roles list`, () => {
  const html = `<!doctype html><html><body><a id="a" href="/x" role="tab"></a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when role="group" is set on an <a> with href (<a href> is NOT unconstrained the way a hrefless <a> is)`, () => {
  const html = `<!doctype html><html><body><a id="a" href="/x" role="group"></a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="link" (its own native role) is restated on an <a> with href`, () => {
  const html = `<!doctype html><html><body><a id="a" href="/x" role="link"></a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable for a plain hrefless <a> (truly unconstrained, no asserted role constraint, distinct from <a href>)`, () => {
  const html = `<!doctype html><html><body><a id="a" role="group"></a></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when role="presentation" is set on an <img> with non-empty alt`, () => {
  const html = `<!doctype html><html><body><img id="a" alt="Decorative" src="x.png" role="presentation"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="presentation" is set on an <img> with empty alt`, () => {
  const html = `<!doctype html><html><body><img id="a" alt="" src="x.png" role="presentation"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when a widget role is set on an <img> with non-empty alt`, () => {
  const html = `<!doctype html><html><body><img id="a" alt="Play" src="x.png" role="button"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when role="presentation" is set on an <area> without href`, () => {
  const html = `<!doctype html><html><body><map name="m"><area id="a" role="presentation" shape="rect" coords="0,0,10,10"></map></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="link" is set on an <area> without href`, () => {
  const html = `<!doctype html><html><body><map name="m"><area id="a" role="link" shape="rect" coords="0,0,10,10"></map></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail for <area> with href and any override role (no override role is ever permitted, only its own native 'link' role)`, () => {
  const html = `<!doctype html><html><body><map name="m"><area id="a" href="/x" role="tab" shape="rect" coords="0,0,10,10"></map></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="link" (its own native role) is restated on an <area> with href`, () => {
  const html = `<!doctype html><html><body><map name="m"><area id="a" href="/x" role="link" shape="rect" coords="0,0,10,10"></map></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when any role is set on a <table>`, () => {
  const html = `<!doctype html><html><body><table id="a" role="navigation"><tbody><tr><td>x</td></tr></tbody></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: any role is permitted on <tr>/<td>/<th> of a table exposed as something other than a table`, () => {
  const html = `<!doctype html><html><body><table role="presentation"><tbody><tr role="listitem" id="a"><td role="button" id="b">x</td></tr></tbody></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell for a role other than their own on <tr>/<td>/<th> of a native table`, () => {
  const html = `<!doctype html><html><body><table><tbody><tr role="listitem" id="a"><td role="button" id="b">x</td><th role="link" id="c">y</th></tr></tbody></table></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 3, maxOccurrences: 3 });
  for (const id of ['a', 'b', 'c']) assert.ok(hasOccurrenceForId(rule, id));
});

test(`${RULE_ID}: a table, grid or treegrid keeps its cells' and rows' own roles permitted`, () => {
  const html = `<!doctype html><html><body>
    <table role="grid"><tbody><tr role="row"><th role="rowheader">a</th><td role="gridcell">b</td></tr></tbody></table>
    <table><tbody><tr role="row"><th role="columnheader">a</th><td role="cell">b</td></tr></tbody></table>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell for any role other than main on <main>`, () => {
  const html = `<!doctype html><html><body><main role="navigation" id="a"></main><main role="main" id="b" hidden></main></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  const restated = `<!doctype html><html><body><main role="main" id="b"></main></body></html>`;
  assertRule(runa11yCoreOnHtml(restated, { runOnly: [RULE_ID] }), RULE_ID, 'pass');
});

test(`${RULE_ID}: cantTell when a <label> associated with a labelable control has an explicit role`, () => {
  const html = `<!doctype html><html><body><label for="c" role="button" id="a">Toggle</label><input id="c" type="checkbox"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: notApplicable when a <label> not associated with any labelable control has an explicit role (unconstrained, no assertion made)`, () => {
  const html = `<!doctype html><html><body><label role="button" id="a">Unassociated</label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when role="button" is set on an <input type="checkbox"> without aria-pressed`, () => {
  const html = `<!doctype html><html><body><input type="checkbox" role="button" aria-haspopup="true" id="a"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="button" is set on an <input type="checkbox"> paired with aria-pressed`, () => {
  const html = `<!doctype html><html><body><input type="checkbox" role="button" aria-pressed="false" id="a"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="switch" is set on an <input type="checkbox"> without aria-pressed (unaffected by the aria-pressed split)`, () => {
  const html = `<!doctype html><html><body><input type="checkbox" role="switch" id="a"></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when role="region" is set on a <form>`, () => {
  const html = `<!doctype html><html><body><form role="region" id="a"></form></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="search" is set on a <form>`, () => {
  const html = `<!doctype html><html><body><form role="search" id="a"></form></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when role="dialog" is set on an <aside>`, () => {
  const html = `<!doctype html><html><body><aside role="dialog" id="a"></aside></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="region" is set on an <aside>`, () => {
  const html = `<!doctype html><html><body><aside role="region" id="a"></aside></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="complementary" (the native role) is restated on an <aside>`, () => {
  const html = `<!doctype html><html><body><aside role="complementary" id="a"></aside></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when role="region" is set on a <section> with no accessible name`, () => {
  const html = `<!doctype html><html><body><section role="region" id="a"></section></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="region" is set on a <section> that has an aria-label (region is its own conditional native role once named)`, () => {
  const html = `<!doctype html><html><body><section role="region" aria-label="Scoreboard" id="a"></section></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="region" is set on a <section> named via aria-labelledby`, () => {
  const html = `<!doctype html><html><body>
    <h2 id="t">Scoreboard</h2>
    <section role="region" aria-labelledby="t" id="a"></section>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

// Regression coverage for a bug found while extending direct coverage of
// aria-helpers.js: hasAccessibleNameHint (which decides whether a
// <section> resolves to the 'section[named]' role key, whose allowed-
// roles entry is the only one that permits role="region") only checked
// aria-label/aria-labelledby, not title -- inconsistent with this same
// engine's own getLandmarkNameInfo (aria-label -> aria-labelledby ->
// title), which the 7 manual landmark-check rules already correctly
// delegate to. A <section title="..."> named only via title was wrongly
// failed for an explicit role="region" restatement, even though this
// engine's own landmark rules already treat a title-named section as a
// real, region-eligible landmark.
test(`${RULE_ID}: pass when role="region" is set on a <section> named only via title`, () => {
  const html = `<!doctype html><html><body><section role="region" title="Scoreboard" id="a"></section></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="banner" is set on a <section> regardless of naming`, () => {
  const html = `<!doctype html><html><body><section role="banner" id="a"></section></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when an explicit role is set on <html> itself (regression: queryAll/queryAllSmart could not match the root element itself, only its descendants)`, () => {
  const html = `<!doctype html><html lang="en" role="document"><body><div>content</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.role, 'document');
  assert.equal(rule.occurrences[0].data.details.element, 'html');
});

test(`${RULE_ID}: fail: no override role is ever permitted on <picture> (same as html/area[href])`, () => {
  const html = `<!doctype html><html><body><picture role="presentation"><img src="x.png" alt=""></picture></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.role, 'presentation');
  assert.equal(rule.occurrences[0].data.details.element, 'picture');
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="tab"></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Explicit role must be permitted for its host element');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/aria-allowed-role-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'aria-allowed-role-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 23, maxOccurrences: 23 });

  for (const id of [
    'aar_case_04',
    'aar_case_08',
    'aar_case_09',
    'aar_case_12',
    'aar_case_13',
    'aar_case_17',
    'aar_case_18',
    'aar_case_20',
    'aar_case_21',
    'aar_case_52',
    'aar_case_55',
    'aar_case_23',
    'aar_case_25',
    'aar_case_28',
    'aar_case_29',
    'aar_case_32',
    'aar_case_36',
    'aar_case_38',
    'aar_case_39',
    'aar_case_41',
    'aar_case_43',
    'aar_case_45',
    'aar_case_50'
  ]) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of [
    'aar_case_01',
    'aar_case_02',
    'aar_case_03',
    'aar_case_05',
    'aar_case_06',
    'aar_case_07',
    'aar_case_10',
    'aar_case_11',
    'aar_case_14',
    'aar_case_15',
    'aar_case_16',
    'aar_case_19',
    'aar_case_22',
    'aar_case_51',
    'aar_case_53',
    'aar_case_54',
    'aar_case_24',
    'aar_case_26',
    'aar_case_27',
    'aar_case_30',
    'aar_case_31',
    'aar_case_33',
    'aar_case_34',
    'aar_case_35',
    'aar_case_37',
    'aar_case_40',
    'aar_case_42',
    'aar_case_44',
    'aar_case_46',
    'aar_case_47',
    'aar_case_48',
    'aar_case_49'
  ]) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

test(`${RULE_ID}: pass: role="banner" is permitted on a top-level <header> (restates its own conditional native role)`, () => {
  const html = `<!doctype html><html><body><header id="a" role="banner"></header></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail: role="banner" is not permitted on a <header> nested inside <main> (no implicit role to restate when nested)`, () => {
  const html = `<!doctype html><html><body><main><header id="a" role="banner"></header></main></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass: role="group" is permitted on <header>`, () => {
  const html = `<!doctype html><html><body><header id="a" role="group"></header></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail: role="navigation" is not permitted on <header>`, () => {
  const html = `<!doctype html><html><body><header id="a" role="navigation"></header></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass: role="menu" is permitted on <nav>`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="menu"></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass: role="tablist" is permitted on <nav>`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="tablist"></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail: role="group" is not permitted on <article>`, () => {
  const html = `<!doctype html><html><body><article id="a" role="group"></article></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.role, 'group');
  assert.equal(rule.occurrences[0].data.details.element, 'article');
});

test(`${RULE_ID}: pass: role="region" is permitted on <article>`, () => {
  const html = `<!doctype html><html><body><article id="a" role="region"></article></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass: role="article" (its own native role) is restated on <article>`, () => {
  const html = `<!doctype html><html><body><article id="a" role="article"></article></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass: role="gridcell" is permitted on <button>`, () => {
  const html = `<!doctype html><html><body><button id="a" role="gridcell">1</button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass: role="separator" is permitted on <button>`, () => {
  const html = `<!doctype html><html><body><button id="a" role="separator"></button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass: role="slider" is permitted on <button>`, () => {
  const html = `<!doctype html><html><body><button id="a" role="slider"></button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass: role="treeitem" is permitted on <button>`, () => {
  const html = `<!doctype html><html><body><button id="a" role="treeitem"></button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail: role="grid" is still not permitted on <button> (only the four newly-allowed roles, not the whole role vocabulary)`, () => {
  const html = `<!doctype html><html><body><button id="a" role="grid"></button></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: a wrapping <label> around a labelable control is associated with it, so an explicit role is asked about`, () => {
  const html = `<!doctype html><html><body><label role="button" id="a">Toggle <input type="checkbox"></label></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
});

test(`${RULE_ID}: a <label for> pointing at a non-labelable element labels nothing, so its role is unconstrained`, () => {
  const html = `<!doctype html><html><body><label for="d" role="button" id="a">Toggle</label><div id="d" role="switch" tabindex="0" aria-checked="false"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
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

test(`${RULE_ID}: leans fail for a static role on an element in the tab order`, () => {
  const lean = leanOn('<button id="a" role="heading">Save</button>', 'a');
  assert.strictEqual(lean.toward, 'fail');
  assert.strictEqual(lean.i18n.whyKey, 'ariaAllowedRole_lean_why_focusable');
});

test(`${RULE_ID}: leans pass for role presentation on a focusable element`, () => {
  const lean = leanOn('<a href="#" id="a" role="none">Home</a>', 'a');
  assert.strictEqual(lean.toward, 'pass');
  assert.strictEqual(lean.i18n.whyKey, 'ariaAllowedRole_lean_why_presentational');
});

test(`${RULE_ID}: no lean for a role on an element that takes no focus`, () => {
  assert.strictEqual(leanOn('<ul id="a" role="button"><li>One</li></ul>', 'a'), undefined);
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

test(`${RULE_ID}: role="region" on an unnamed <section> says the section has no name`, () => {
  const occ = messageOccurrence('<section role="region"><p>x</p></section>', 'section');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedRole_summary_cantTell_sectionUnnamed');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedRole_hint_cantTell_sectionUnnamed');
  assert.strictEqual(
    occ.summary,
    'This <section> has no accessible name, so it is not a region, and role="region" is not allowed on it.'
  );
  assert.strictEqual(
    occ.hint,
    'Name the section with aria-label or aria-labelledby: it is then a region, and the role is not needed. Or remove the role.'
  );
});

test(`${RULE_ID}: role="banner" on a nested <header> names what it is nested in`, () => {
  const occ = messageOccurrence('<article><header role="banner">Site</header></article>', 'header');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedRole_summary_cantTell_headerNested');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedRole_hint_cantTell_headerNested');
  assert.strictEqual(
    occ.summary,
    'This <header> is nested in <article>, so it is not the page banner, and role="banner" is not allowed on it.'
  );
  assert.strictEqual(occ.hint, 'Remove the role, or move the page header out of that element.');
});

test(`${RULE_ID}: a role on a <label> tied to a field says the label may take none`, () => {
  const occ = messageOccurrence('<label for="i" role="button">L</label><input id="i">', 'label');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedRole_summary_cantTell_labelAssociated');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedRole_hint_cantTell_labelAssociated');
  assert.strictEqual(
    occ.summary,
    'This <label> is tied to a form field, and a label tied to a field may take no role, so role="button" is not allowed on it.'
  );
  assert.strictEqual(
    occ.hint,
    'Remove the role. If the label must act as a control, use a separate element, such as a <button>.'
  );
});

test(`${RULE_ID}: a role on an <img> with no alt text says why`, () => {
  const occ = messageOccurrence('<img src="a.png" role="button" tabindex="0">', 'img');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedRole_summary_cantTell_imgNoAlt');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedRole_hint_cantTell_imgNoAlt');
  assert.strictEqual(
    occ.summary,
    'This <img> has no alt text, so it may only take role="none" or role="presentation", and role="button" is not allowed on it.'
  );
  assert.strictEqual(
    occ.hint,
    'Give the image alt text that says what it is or does, which allows more roles, or put it inside a native element, such as a <button>.'
  );
});

test(`${RULE_ID}: a role on an <a> with href lists the roles it may take`, () => {
  const occ = messageOccurrence('<a href="/x" role="heading" aria-level="2">H</a>', 'heading');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedRole_summary_cantTell_linkHref');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedRole_hint_cantTell_linkHref');
  assert.strictEqual(
    occ.summary,
    'An <a> with href may only take these roles: button, checkbox, menuitem, menuitemcheckbox, menuitemradio, option, radio, switch, tab, treeitem, doc-backlink, doc-biblioref, doc-glossref, doc-noteref. role="heading" is not one of them.'
  );
  assert.strictEqual(
    occ.hint,
    'Use one of those roles, or wrap the link in an element that has the role you meant, such as a heading element around it.'
  );
});

test(`${RULE_ID}: any other element lists the roles it allows`, () => {
  const occ = messageOccurrence('<h2 role="button">x</h2>', 'h2');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaAllowedRole_summary_fail');
  assert.strictEqual(occ.i18n.hintKey, 'ariaAllowedRole_hint_cantTell_allowed');
  assert.strictEqual(occ.summary, 'role="button" is not permitted on <h2>.');
  assert.strictEqual(
    occ.hint,
    'Use a role this element allows (tab, presentation, none, doc-subtitle), or use a different element.'
  );
});

// ARIA in HTML permits these DPUB roles on these elements.
test(`${RULE_ID}: the DPUB roles ARIA in HTML permits pass (round 8, NA-7)`, () => {
  const cases = [
    '<section role="doc-chapter" aria-label="x">t</section>',
    '<section role="doc-abstract">t</section>',
    '<section role="doc-appendix">t</section>',
    '<section role="doc-introduction">t</section>',
    '<section role="doc-endnotes">t</section>',
    '<section role="doc-bibliography">t</section>',
    '<section role="doc-toc">t</section>',
    '<aside role="doc-footnote">t</aside>',
    '<aside role="doc-tip">t</aside>',
    '<aside role="doc-pullquote">t</aside>',
    '<aside role="doc-example">t</aside>',
    '<hr role="doc-pagebreak" aria-label="12">',
    '<h2 role="doc-subtitle">t</h2>',
    '<img alt="Cover" src="c.png" role="doc-cover">'
  ];
  for (const c of cases) {
    const html = `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${c}</main></body></html>`;
    const rule = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }).checksResults.find(
      (r) => r.ruleId === RULE_ID
    );
    assert.strictEqual(rule.outcome, 'pass', c);
  }
});

test(`${RULE_ID}: <textarea> permits no role but its own textbox`, () => {
  for (const [role, expected] of [
    ['combobox', 'cantTell'],
    ['button', 'cantTell'],
    ['searchbox', 'cantTell'],
    ['textbox', 'pass']
  ]) {
    const html = `<!doctype html><html lang="en"><head><title>t</title></head><body><main><textarea role="${role}" aria-label="x"></textarea></main></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const n = expected === 'pass' ? 0 : 1;
    const rule = assertRule(result, RULE_ID, expected, { minOccurrences: n, maxOccurrences: n });
    if (n) assert.equal(rule.occurrences[0].data.details.element, 'textarea');
  }
});
