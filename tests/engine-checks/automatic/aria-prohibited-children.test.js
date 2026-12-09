'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'aria-prohibited-children';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

function occurrenceForId(rule, id) {
  return (rule.occurrences || []).find(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

function assertRadiogroupQuestion(occurrence) {
  assert.ok(occurrence, 'the child is reported');
  assert.equal(occurrence.occurrenceOutcome, 'cantTell');
  assert.equal(occurrence.data.details.reasonCode, 'ARIA_PROHIBITED_CHILD_RADIOGROUP');
  assert.equal(occurrence.uncertainty.code, 'spec-only');
}

test(`${RULE_ID}: notApplicable when no role attributes present`, () => {
  const html = `<!doctype html><html><body><ul id="a"><li>x</li></ul></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when role has no required-owned entry`, () => {
  const html = `<!doctype html><html><body><div id="a" role="button"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when every owned child has an allowed role`, () => {
  const html = `<!doctype html><html><body><ul id="a" role="menubar"><li role="menuitem">File</li></ul></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when menuitems are wrapped in role="group" (group is itself an allowed owned role, so it's transparent)`, () => {
  const html = `<!doctype html><html><body>
    <ul id="a" role="menubar"><li role="group"><span role="menuitem">File</span></li></ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when role="list" owns a role="group", even one of listitems: list owns only listitem (WAI-ARIA 1.2; W3C's ACT bc4a75 Failed Example 7)`, () => {
  const html = `<!doctype html><html><body>
    <div role="list">
      <span role="listitem">Item 1</span>
      <div id="g" role="group">
        <span role="listitem">Item 2</span>
        <span role="listitem">Item 3</span>
      </div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'g'));
});

test(`${RULE_ID}: a group the container owns is looked through to its items: role="tree" > group > treeitem passes, group > tab fails`, () => {
  const ok = `<!doctype html><html><body>
    <div role="tree"><div role="treeitem">A</div><div role="group"><div role="treeitem">B</div></div></div>
  </body></html>`;
  assertRule(runa11yCoreOnHtml(ok, { runOnly: [RULE_ID] }), RULE_ID, 'pass', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
  const bad = `<!doctype html><html><body>
    <div role="tree"><div role="group"><span id="a" role="tab">B</span></div></div>
  </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(bad, { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when a role="none" wrapper hides an allowed menuitem (presentational wrappers are transparent)`, () => {
  const html = `<!doctype html><html><body>
    <ul id="a" role="menubar"><li role="none"><button role="menuitem">File</button></li></ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when the only disallowed-role descendant is aria-hidden (pruned from the accessible tree)`, () => {
  const html = `<!doctype html><html><body>
    <ul id="a" role="menubar">
      <li role="menuitem">File</li>
      <li aria-hidden="true"><nav role="region">Hidden</nav></li>
    </ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when a role="none" wrapper hides a disallowed role="region" descendant`, () => {
  const html = `<!doctype html><html><body>
    <ul role="menubar">
      <li role="menuitem">File</li>
      <li role="none"><nav id="a" role="region">Dropdown panel</nav></li>
    </ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_PROHIBITED_CHILD');
  assert.equal(rule.occurrences[0].data.details.childRole, 'region');
  assert.equal(rule.occurrences[0].data.details.containerRole, 'menubar');
});

test(`${RULE_ID}: fail when a container role is directly owned by another container role not in its allowed set`, () => {
  const html = `<!doctype html><html><body>
    <ul role="menubar">
      <li role="menuitem">File</li>
      <li><div id="a" role="listbox"><div role="option">x</div></div></li>
    </ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when table directly owns a disallowed role="button"`, () => {
  const html = `<!doctype html><html><body>
    <div role="table">
      <div role="row"><div role="cell">x</div></div>
      <div id="a" role="button">Not valid</div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when a roleless-but-focusable (tabindex) child is owned by a container`, () => {
  const html = `<!doctype html><html><body>
    <div role="menubar">
      <div role="menuitem">File</div>
      <div id="a" tabindex="0">Roleless but focusable</div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_PROHIBITED_CHILD_ROLELESS');
  assert.equal(rule.occurrences[0].data.details.attr, 'tabindex');
});

test(`${RULE_ID}: fail when a natively focusable child (e.g. <a href>, no tabindex attribute) is owned by a container, reported by its own role, not as "carries tabindex"`, () => {
  const html = `<!doctype html><html><body>
    <ul role="list">
      <li role="listitem">Item</li>
      <li role="none"><a id="a" href="#">Roleless but natively focusable</a></li>
    </ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  const { details } = rule.occurrences[0].data;
  assert.equal(details.reasonCode, 'ARIA_PROHIBITED_CHILD');
  assert.equal(details.childRole, 'link');
  assert.equal(details.attr, 'nativeFocusable');
  assert.ok(!/carries tabindex/.test(rule.occurrences[0].summary));
  assert.match(rule.occurrences[0].summary, /^This element is a link,/);
});

test(`${RULE_ID}: pass when a natively-focusable descendant sits several DOM levels inside a bare <li> (no role="" attribute) under role="list": the <li>'s implicit listitem role is the real owned child and stops the walk there, matching aria-required-children's own native-tag fallback`, () => {
  const html = `<!doctype html><html><body>
    <ul role="list">
      <li>
        <avq-card>
          <div class="avq-card-body">
            <avq-card-actions>
              <a id="a" routerlink="/x" href="#/x">Explore</a>
            </avq-card-actions>
          </div>
        </avq-card>
      </li>
    </ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

// The <li> fix above uses ariaHelpers.getContainmentRole, which resolves any
// tag in NATIVE_CONTAINMENT_ROLE_BY_ELEMENT (src/core/aria-helpers.js), not
// just <li>. These cover every other entry in that table that's also a
// REQUIRED_OWNED_ROLES value (i.e. where a bare native tag with no role=""
// attribute is a real fix target for this rule, not just for
// aria-required-children): option/listbox, row(tr)+rowgroup(tbody)/table,
// cell(td) and columnheader(th)/row, radio(input[type=radio])/radiogroup.
// ul/ol/table/select map to roles that are never themselves a required-
// owned value, so a bare instance of those tags isn't part of this bug
// class, and it's omitted on purpose, not an oversight.

test(`${RULE_ID}: pass when a focusable descendant sits inside a role="option" child of role="listbox": the option is the real owned child`, () => {
  const html = `<!doctype html><html><body>
    <div role="listbox">
      <div role="option"><span id="a" tabindex="0">Nested focusable, should not be reported</span></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a bare <option> outside a select carries no implicit role, so it is transparent`, () => {
  // HTML-AAM gives <option> its role only inside select/datalist/optgroup;
  // the same conditional ACT bc4a75 applies to a bare <li> outside a list.
  // With no role of its own the option is a transparent wrapper, so the
  // focusable span inside it is the listbox's own roleless owned entry.
  const html = `<!doctype html><html><body>
    <div role="listbox">
      <option><span id="a" tabindex="0">Focusable</span></option>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'ARIA_PROHIBITED_CHILD_ROLELESS');
});

test(`${RULE_ID}: pass when a bare <tbody> (no role="" attribute, tabindex for keyboard-scrollable table body, a real, common pattern) sits under role="table": the <tbody>'s implicit rowgroup role is itself one of table's allowed owned roles, so it's a transparent group, not a roleless-focusable violation (uses a real <table> so the HTML parser doesn't silently drop <tbody>/<tr>/<td>, which are parse-error-ignored outside real table context)`, () => {
  const html = `<!doctype html><html><body>
    <table role="table">
      <tbody tabindex="0">
        <tr role="row"><td role="cell">x</td></tr>
      </tbody>
    </table>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when a focusable descendant sits inside a bare <td> (no role="" attribute) under role="row": the <td>'s implicit cell role is the real owned child (real <table> markup, see note above)`, () => {
  const html = `<!doctype html><html><body>
    <table>
      <tr role="row"><td><a id="a" href="#">Nested link, should not be reported</a></td></tr>
    </table>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when a focusable descendant sits inside a bare <th> (no role="" attribute) under role="row": the <th>'s implicit columnheader role is the real owned child (real <table> markup, see note above)`, () => {
  const html = `<!doctype html><html><body>
    <table>
      <tr role="row"><th><a id="a" href="#">Nested link, should not be reported</a></th></tr>
    </table>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass for a plain <input type="radio"> (no role="" attribute) under role="radiogroup", an extremely common real-world pattern: native inputs are focusable with no tabindex attribute at all, so this must not be misreported as roleless-nativeFocusable`, () => {
  const html = `<!doctype html><html><body>
    <div role="radiogroup">
      <input id="a" type="radio" />
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a container role directly owned by a radiogroup (grid beside a native radio) is still reported, as cantTell; regression guard that stopping at a native-fallback boundary doesn't also suppress the roles beside it`, () => {
  const html = `<!doctype html><html><body>
    <div role="radiogroup">
      <input type="radio" />
      <div id="a" role="grid"><div role="row"><div role="cell">x</div></div></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assertRadiogroupQuestion(occurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when a roleless-but-globally-aria-attributed (aria-label) child is owned by a container`, () => {
  const html = `<!doctype html><html><body>
    <div role="menubar">
      <div role="menuitem">File</div>
      <div id="a" aria-label="Named">Something</div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.attr, 'aria-label');
});

test(`${RULE_ID}: pass when a roleless, non-focusable, non-aria-attributed child is a transparent wrapper (unchanged existing behavior)`, () => {
  const html = `<!doctype html><html><body>
    <div role="menubar">
      <div role="menuitem">File</div>
      <div><span id="a" role="menuitem">Edit</span></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable (not pass) when the container has the hidden attribute: a would-be-disallowed child is not currently exposed to the accessibility tree`, () => {
  const html = `<!doctype html><html><body>
    <ul id="a" role="menubar" hidden>
      <li role="menuitem">File</li>
      <li role="region">Disallowed, but hidden</li>
    </ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

// --- A roleless wrapper with no name and no focus is a generic element the
// accessibility tree leaves out, so what it holds is the container's child
// (ACT bc4a75; Chromium's tree has the container > item, sibling with the
// wrapper ignored). A wrapper with a title is a named node of its own: there
// the descent collects only the items it finds, not their siblings.

test(`${RULE_ID}: cantTell for the Angular Material card-radio shape: the roleless card wrappers are left out of the accessibility tree, so the role="separator" beside the radio (not inside it) is an owned child of the radiogroup, which WAI-ARIA 1.3 allows`, () => {
  const html = `<!doctype html><html><body>
    <mat-radio-group role="radiogroup" aria-label="Select broker exposure card">
      <div class="mdc-layout-grid"><div class="mdc-layout-grid__inner">
        <avq-card class="avq-card">
          <div class="avq-card-body">
            <avq-card-header>
              <mat-radio-button id="mat-radio-0">
                <div class="mdc-form-field"><div class="mdc-radio">
                  <input type="radio" id="mat-radio-0-input" name="g" value="1" tabindex="0">
                </div></div>
              </mat-radio-button>
            </avq-card-header>
            <avq-card-content>
              <div class="avq-display-flex">
                <div class="col">Exposure warning delta</div>
                <mat-divider id="a" role="separator" aria-orientation="vertical"></mat-divider>
                <div class="col">Trade stop delta</div>
              </div>
            </avq-card-content>
          </div>
        </avq-card>
      </div></div>
    </mat-radio-group>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assertRadiogroupQuestion(occurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when a roleless wrapper holds tabs alongside a role="button": the wrapper is left out of the accessibility tree, so the button is the tablist's child, as without the wrapper (ACT bc4a75)`, () => {
  const html = `<!doctype html><html><body>
    <div role="tablist" aria-label="Sections">
      <div class="tab-strip">
        <div role="tab">A</div>
        <div id="a" role="button" tabindex="0">scroll right</div>
      </div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when a roleless row wrapper holds an option alongside a role="img" icon: the image is the listbox's child`, () => {
  const html = `<!doctype html><html><body>
    <div role="listbox" aria-label="Country">
      <div class="row">
        <span id="a" role="img" aria-label="flag"></span>
        <div role="option">Spain</div>
      </div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when a roleless wrapper holds NO allowed item: it is interposed content, not an item wrapper, so what it does hold is still reported`, () => {
  const html = `<!doctype html><html><body>
    <div role="list">
      <span role="listitem">Item</span>
      <div class="toolbar"><div id="a" role="button" tabindex="0">Add</div></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when a role="presentation" wrapper holds an item alongside a disallowed role: presentational elements really are removed from the accessibility tree and their children promoted, so the disallowed role IS an owned child (unlike a roleless wrapper, which stays in the tree as a generic node)`, () => {
  const html = `<!doctype html><html><body>
    <div role="list">
      <div role="presentation">
        <span role="listitem">Item</span>
        <div id="a" role="button" tabindex="0">Add</div>
      </div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: a wrapper with a title is a named node of its own: when it holds an item, only the item is collected, and a stray direct child of the same container is still reported`, () => {
  const html = `<!doctype html><html><body>
    <div role="radiogroup" aria-label="Plan">
      <div class="card" title="Basic plan">
        <input type="radio" name="p" value="1">
        <div role="separator"></div>
      </div>
      <div id="a" role="button" tabindex="0">Compare plans</div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assertRadiogroupQuestion(occurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when a roleless wrapper holds a tab beside a role="button", as the same tablist without the wrapper does (ACT bc4a75)`, () => {
  for (const inner of [
    '<div class="strip"><div role="tab" tabindex="0">Overview</div><div id="a" role="button" tabindex="0">Scroll right</div></div>',
    '<div role="tab" tabindex="0">Overview</div><div id="a" role="button" tabindex="0">Scroll right</div>'
  ]) {
    const html = `<!doctype html><html><body><div role="tablist" aria-label="Tabs">${inner}</div></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
    assert.ok(hasOccurrenceForId(rule, 'a'));
  }
});

// --- "Required owned elements" is what a container MUST contain, not the
// exhaustive list of what it MAY contain. ALLOWED_EXTRA_OWNED_ROLES carries the
// difference; scripts/generate-aria-tables.js documents and validates each
// entry.

test(`${RULE_ID}: pass for a role="separator" between menuitems: ARIA defines separator as "a divider that separates and distinguishes sections of content or groups of menuitems", and the APG menu pattern uses them`, () => {
  const html = `<!doctype html><html><body>
    <div role="menu" aria-label="Edit">
      <div role="menuitem">Cut</div>
      <div id="a" role="separator"></div>
      <div role="menuitem">Paste</div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass for a role="separator" in a menubar`, () => {
  const html = `<!doctype html><html><body>
    <div role="menubar" aria-label="Main"><div role="menuitem">File</div><div role="separator"></div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass for a role="caption" on a table and on a grid: ARIA gives caption the Required Context Roles figure/grid/table, so prohibiting it there contradicted the engine's own REQUIRED_CONTEXT_ROLE table`, () => {
  const html = `<!doctype html><html><body>
    <div role="table" aria-label="Results">
      <div role="caption">Q3 results</div>
      <div role="row"><div role="cell">1</div></div>
    </div>
    <div role="grid" aria-label="Orders">
      <div role="caption">Open orders</div>
      <div role="row"><div role="gridcell">1</div></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail for a role="separator" under role="list"/"listbox"/"tablist": the menuitem carve-out is per container role, and <ul>/<ol> admit only <li>`, () => {
  for (const [container, item] of [
    ['list', 'listitem'],
    ['listbox', 'option'],
    ['tablist', 'tab']
  ]) {
    const html = `<!doctype html><html><body>
      <div role="${container}" aria-label="c">
        <div role="${item}">Item</div>
        <div id="a" role="separator"></div>
      </div>
    </body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
    assert.ok(
      hasOccurrenceForId(rule, 'a'),
      `Expected a separator occurrence under role="${container}"`
    );
  }
});

test(`${RULE_ID}: fail for a role="caption" under role="treegrid": aria-query gives caption the context figure/grid/table only, and extending it to treegrid would be this repo's judgement rather than ARIA's`, () => {
  const html = `<!doctype html><html><body>
    <div role="treegrid" aria-label="Files">
      <div id="a" role="caption">Files</div>
      <div role="row"><div role="gridcell">1</div></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: an allowed-but-not-required role does NOT make a roleless wrapper an item wrapper: a wrapper holding only a separator is still interposed content under a container that prohibits separators`, () => {
  const html = `<!doctype html><html><body>
    <div role="list">
      <div role="listitem">Item</div>
      <div class="w"><div id="a" role="separator"></div></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: the reported allowed-roles list includes the allowed-but-not-required roles, not just the required ones`, () => {
  const html = `<!doctype html><html><body>
    <div role="menu" aria-label="Edit"><div role="menuitem">Cut</div><div id="a" role="button" tabindex="0">x</div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = (rule.occurrences || []).find((o) => o.html && o.html.includes('id="a"'));
  assert.ok(occ.data.details.allowedOwnedRoles.includes('separator'));
  assert.ok(occ.data.details.allowedOwnedRoles.includes('menuitem'));
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><ul role="menubar"><li id="a" role="region"></li></ul></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Container roles must not own a child with a disallowed role');
});

// WAI-ARIA 1.3 gives radiogroup no allowed child roles and says it "can
// contain other non-radio button elements"; ACT bc4a75 reads WAI-ARIA 1.2's
// required owned radio as the only child allowed. A child of a radiogroup
// that is not a radio is asked about, not failed (#478).

test(`${RULE_ID}: cantTell for an image, a heading or a link beside each radio in a role="radiogroup" (selectable cards)`, () => {
  for (const [extra, childRole] of [
    ['<img id="x" src="logo.png" alt="Product logo">', 'img'],
    ['<h3 id="x">Plan A</h3>', 'heading'],
    ['<a id="x" href="/details">Details</a>', 'link']
  ]) {
    const html = `<!doctype html><html><body>
      <div role="radiogroup" aria-label="Select an option">
        <div class="card">${extra}<input type="radio" name="opt" aria-label="Option A"><span>Option A</span></div>
      </div>
    </body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
    const occurrence = occurrenceForId(rule, 'x');
    assertRadiogroupQuestion(occurrence);
    assert.equal(occurrence.data.details.childRole, childRole, childRole);
    assert.equal(occurrence.data.details.containerRole, 'radiogroup');
    assert.deepEqual(occurrence.data.details.allowedOwnedRoles, ['radio']);
    assert.match(occurrence.summary, /WAI-ARIA 1\.3/);
  }
});

test(`${RULE_ID}: pass for a decorative image (alt="") and plain text beside the radios in a role="radiogroup"`, () => {
  const html = `<!doctype html><html><body>
    <div role="radiogroup" aria-label="Select an option">
      <div class="card"><img src="logo.png" alt=""><input type="radio" name="opt" aria-label="Option A"><span>Option A</span></div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a roleless child that is a node of its own in a radiogroup is asked about too, with what makes it one`, () => {
  const html = `<!doctype html><html><body>
    <div role="radiogroup" aria-label="Plan">
      <input type="radio" name="p">
      <span id="x" aria-describedby="note">Most popular</span>
      <p id="note">Billed yearly</p>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  const occurrence = occurrenceForId(rule, 'x');
  assertRadiogroupQuestion(occurrence);
  assert.equal(occurrence.data.details.childRole, null);
  assert.equal(occurrence.data.details.attr, 'aria-describedby');
});

test(`${RULE_ID}: a radiogroup's question sits beside another container's fail in the same scan`, () => {
  const html = `<!doctype html><html><body>
    <div role="radiogroup" aria-label="Plan">
      <input type="radio" name="p"><img id="x" src="a.png" alt="Logo">
    </div>
    <div role="list"><div role="listitem">Item</div><div id="y" role="button" tabindex="0">Add</div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  assertRadiogroupQuestion(occurrenceForId(rule, 'x'));
  const failed = occurrenceForId(rule, 'y');
  assert.equal(failed.occurrenceOutcome, 'fail');
  assert.equal(failed.data.details.reasonCode, 'ARIA_PROHIBITED_CHILD');
});

test(`${RULE_ID}: the radiogroup question is worded in the scan's locale`, () => {
  const html = `<!doctype html><html><body>
    <div role="radiogroup" aria-label="Plan">
      <input type="radio" name="p"><img id="x" src="a.png" alt="Logo">
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID], engineOptions: { locale: 'de' } });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.match(rule.occurrences[0].summary, /^Dieses <img> steht in einem role="radiogroup"/);
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/aria-prohibited-children-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'aria-prohibited-children-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 10, maxOccurrences: 10 });
  assertRadiogroupQuestion(occurrenceForId(rule, 'apc_case_16_child'));
  for (const occurrence of rule.occurrences) {
    if (occurrence !== occurrenceForId(rule, 'apc_case_16_child')) {
      assert.equal(occurrence.occurrenceOutcome, 'fail', occurrence.html);
    }
  }

  for (const id of [
    'apc_case_06_child',
    'apc_case_07_child',
    'apc_case_08_child',
    'apc_case_10_child',
    'apc_case_11_child',
    'apc_case_12_child',
    'apc_case_16_child',
    'apc_case_17_child',
    'apc_case_18_child',
    'apc_case_21_child'
  ]) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of [
    'apc_case_01',
    'apc_case_02',
    'apc_case_03',
    'apc_case_04',
    'apc_case_05',
    'apc_case_09',
    'apc_case_13',
    'apc_case_15',
    'apc_case_16',
    'apc_case_17',
    'apc_case_19',
    'apc_case_19_child',
    'apc_case_20',
    'apc_case_20_child'
  ]) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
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

test(`${RULE_ID}: a plain <li> in a menu is named as an <li> whose implicit role is listitem`, () => {
  const occ = messageOccurrence(
    '<ul role="menu"><li><a role="menuitem" href="/a">A</a></li></ul>',
    '<li><a'
  );
  assert.strictEqual(occ.i18n.summaryKey, 'ariaProhibitedChildren_summary_fail_implicit');
  assert.strictEqual(occ.i18n.hintKey, 'ariaProhibitedChildren_hint_fail_implicit');
  assert.strictEqual(
    occ.summary,
    'This <li> has the implicit role listitem, which isn\'t allowed directly inside a role="menu" container.'
  );
  assert.strictEqual(
    occ.hint,
    'Give the <li> one of the roles the container allows (menuitem, menuitemcheckbox, menuitemradio, group, menu, separator), or role="none" so what it holds belongs to the menu.'
  );
});

test(`${RULE_ID}: a misspelled child role is named, with the role it likely meant`, () => {
  const occ = messageOccurrence('<ul role="menu"><li role="menu-item">C</li></ul>', 'menu-item');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaProhibitedChildren_summary_fail_typo');
  assert.strictEqual(occ.i18n.hintKey, 'ariaProhibitedChildren_hint_fail_typoNear');
  assert.strictEqual(
    occ.summary,
    'This <li>’s role "menu-item" is not an ARIA role, so it stays a listitem, which isn\'t allowed directly inside a role="menu" container.'
  );
  assert.strictEqual(
    occ.hint,
    'Did you mean role="menuitem"? Otherwise give it one of the roles the container allows (menuitem, menuitemcheckbox, menuitemradio, group, menu, separator), or role="none".'
  );
});

// The W3C APG navigation menubar puts a submenu's role="menu" beside the
// menuitem that opens it, inside the <li role="none"> the menubar owns; the
// editor menubar nests one in a menu the same way. Anything else in a menu
// is still prohibited.
test(`${RULE_ID}: a submenu's menu inside a menubar or menu is allowed (round 8, NA-1)`, () => {
  const page = (body) =>
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`;
  const menubar = `<nav aria-label="Mythical University"><ul role="menubar" aria-label="Mythical University">
    <li role="none"><a role="menuitem" aria-haspopup="true" aria-expanded="false" href="#about">About</a>
      <ul role="menu" aria-label="About"><li role="none"><a role="menuitem" href="#overview">Overview</a></li></ul></li>
    <li role="none"><a role="menuitem" href="#admissions">Admissions</a></li></ul></nav>`;
  const submenu = `<ul role="menu" aria-label="Edit"><li role="none"><span role="menuitem" aria-haspopup="true" aria-expanded="true" tabindex="-1">Share</span><ul role="menu" aria-label="Share"><li role="menuitem" tabindex="-1">Email</li></ul></li></ul>`;
  for (const body of [menubar, submenu]) {
    const result = runa11yCoreOnHtml(page(body), {
      runOnly: [RULE_ID, 'aria-required-children']
    });
    assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
    assertRule(result, 'aria-required-children', 'pass', { minOccurrences: 0, maxOccurrences: 0 });
  }
  const tablist = `<div role="menubar" aria-label="m"><div role="menuitem">a</div><div role="tablist" aria-label="t"><div role="tab">x</div></div></div>`;
  assertRule(runa11yCoreOnHtml(page(tablist), { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
});

// --- aria-owns adds children to the container (WAI-ARIA 1.2 aria-owns): the
// elements it references are judged like its DOM children.

test(`${RULE_ID}: fail when a list owns a tab through aria-owns (ACT bc4a75 Failed Example 5)`, () => {
  const html = `<!doctype html><html><body>
    <div role="list" aria-owns="id2"></div>
    <div id="id2" role="tab">Tab 1</div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'id2'));
  assert.equal(rule.occurrences[0].data.details.containerRole, 'list');
});

test(`${RULE_ID}: fail when a list with a real listitem also owns a tab; pass when what it owns is a listitem`, () => {
  const fail = runa11yCoreOnHtml(
    `<!doctype html><html><body>
      <div role="list" aria-owns="x"><div role="listitem">One</div></div>
      <div id="x" role="tab">Tab</div>
    </body></html>`,
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(fail, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'x'));
  const pass = runa11yCoreOnHtml(
    `<!doctype html><html><body>
      <div role="list" aria-owns="x"><div role="listitem">One</div></div>
      <div id="x" role="listitem">Two</div>
    </body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(pass, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

// The owned children are read from the flat tree, as aria-required-children
// reads them: a host's open shadow root stands in for its light children and
// a <slot> for what is assigned to it. A closed shadow root, or a scan that
// leaves shadow DOM out, is not gone into (round 12, U12-7).
test(`${RULE_ID}: judges the children a container's shadow root draws or slots`, () => {
  const { createDom, runa11yCoreOnDom } = require('../../helpers/runDomRulesOnHtml.js');
  const build = (mode) => {
    const dom = createDom(`<!doctype html><html lang="en"><head><title>t</title></head><body>
      <x-tl id="slotted" role="tablist"><div role="tab">A</div></x-tl>
      <x-tl id="drawn" role="tablist"></x-tl>
      <div id="wrapped" role="tablist"><x-w><div role="tab">A</div></x-w></div>
    </body></html>`);
    const doc = dom.window.document;
    doc.getElementById('slotted').attachShadow({ mode }).innerHTML =
      '<slot></slot><button>+</button>';
    doc.getElementById('drawn').attachShadow({ mode }).innerHTML =
      '<div><div role="tab">A</div><div role="button" tabindex="0">+</div></div>';
    doc.querySelector('x-w').attachShadow({ mode }).innerHTML =
      '<slot></slot><span role="button" tabindex="0">+</span>';
    return dom;
  };
  const rule = assertRule(runa11yCoreOnDom(build('open'), { runOnly: [RULE_ID] }), RULE_ID, 'fail');
  for (const id of ['slotted', 'drawn', 'wrapped']) {
    assert.ok(
      rule.occurrences.some((o) => o.data.details.containerSelector.includes(id)),
      id
    );
  }
  assert.equal(rule.occurrences.length, 3);
  for (const [dom, engineOptions] of [
    [build('closed'), {}],
    [build('open'), { includeShadowDom: false }]
  ]) {
    assertRule(runa11yCoreOnDom(dom, { runOnly: [RULE_ID], engineOptions }), RULE_ID, 'pass');
  }
});

// A <slot> with nothing assigned is drawn as its fallback content, and that
// content is judged (round 12, R12F-16).
test(`${RULE_ID}: judges a slot's fallback content when nothing is assigned to it`, () => {
  const { createDom, runa11yCoreOnDom } = require('../../helpers/runDomRulesOnHtml.js');
  const dom = createDom(
    '<!doctype html><html lang="en"><head><title>t</title></head><body><x-m id="m" role="menu"></x-m></body></html>'
  );
  dom.window.document.getElementById('m').attachShadow({ mode: 'open' }).innerHTML =
    '<div role="menuitem">A</div><slot><button>Fallback</button></slot>';
  const rule = assertRule(runa11yCoreOnDom(dom, { runOnly: [RULE_ID] }), RULE_ID, 'fail');
  assert.equal(rule.occurrences.length, 1);
});

test(`${RULE_ID}: a child aria-owns moves out of the container is not its child`, () => {
  const html = `<!doctype html><html><body>
    <div aria-owns="search"><div role="listbox" aria-label="Countries">
      <div id="search">
        <input id="cb" role="combobox" aria-label="Search" aria-expanded="true">
        <div id="live" aria-live="polite" aria-atomic="true"></div>
      </div>
      <div role="option" aria-selected="false">Albania</div>
    </div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a child stays when the aria-owns naming it is ignored or the container's own`, () => {
  for (const [name, body] of [
    [
      'missing id',
      '<div aria-owns="nope"><div id="lb" role="listbox" aria-label="L"><input id="cb" role="combobox" aria-label="S"><div role="option">A</div></div></div>'
    ],
    [
      'owner inside it',
      '<div id="lb" role="listbox" aria-label="L"><div id="w"><input id="cb" role="combobox" aria-label="S" aria-owns="w"></div><div role="option">A</div></div>'
    ],
    [
      'the container itself',
      '<div id="lb" role="listbox" aria-label="L" aria-owns="cb"><div><input id="cb" role="combobox" aria-label="S"></div><div role="option">A</div></div>'
    ]
  ]) {
    const result = runa11yCoreOnHtml(`<!doctype html><html><body>${body}</body></html>`, {
      runOnly: [RULE_ID]
    });
    const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
    assert.equal(rule.outcome, 'fail', name);
    assert.ok(hasOccurrenceForId(rule, 'cb'), name);
  }
});

test(`${RULE_ID}: children no aria-owns moves are still judged where the DOM puts them`, () => {
  const html = `<!doctype html><html><body>
    <div role="menu" aria-label="Columns"><div id="lb" role="listbox" aria-label="Show/hide columns">
      <div role="option" aria-selected="true">Name</div></div></div>
    <div role="radiogroup" aria-label="Plan"><div><img id="logo" alt="ui-sdk logo" src="x.png">
      <div role="radio" aria-checked="false" tabindex="0">Basic</div></div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  assert.equal(rule.outcome, 'fail');
  assert.ok(hasOccurrenceForId(rule, 'lb'));
  assert.ok(hasOccurrenceForId(rule, 'logo'));
});
