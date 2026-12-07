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

const RULE_ID = 'aria-required-parent';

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

test(`${RULE_ID}: notApplicable when role has no required-context entry`, () => {
  const html = `<!doctype html><html><body><div id="a" role="button"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when role has an explicitly unconstrained context entry (tabpanel)`, () => {
  const html = `<!doctype html><html><body><div id="a" role="tabpanel"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when a matching explicit ancestor role is present`, () => {
  const html = `<!doctype html><html><body><div role="tablist"><div id="a" role="tab">t1</div></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when a plain native ancestor satisfies the context role (<option> inside <select>)`, () => {
  const html = `<!doctype html><html><body><select><option id="a" role="option">x</option></select></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when the context role is only reachable via aria-owns`, () => {
  const html = `<!doctype html><html><body>
    <div role="tablist" aria-owns="a"></div>
    <div id="a" role="tab">t1</div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when the required-context role exists further up the tree but an intervening ancestor role blocks it (<ul role="tablist"><li><button role="tab">)`, () => {
  const html = `<!doctype html><html><body>
    <ul role="tablist"><li><button id="a" role="tab">t1</button></li></ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: pass when role="group" is the immediate parent context for menuitem (menu > presentation > group > menuitem)`, () => {
  // A menuitem whose DIRECT parent is a role="group" <ul> (wrapped in a
  // role="presentation" <li> for the section heading), itself owned by the
  // outer role="menu", satisfies menuitem's requiredContext
  // (['menu','menubar','group']).
  const html = `<!doctype html><html><body>
    <ul role="menu"><li role="presentation"><ul role="group"><li id="a" role="menuitem" tabindex="-1">Item</li></ul></li></ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when role="group" is the immediate parent context for option (listbox > group > option)`, () => {
  const html = `<!doctype html><html><body>
    <ul role="listbox"><li role="presentation"><ul role="group"><li id="a" role="option">Opt</li></ul></li></ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when the only intervening ancestor is transparent (role="presentation")`, () => {
  const html = `<!doctype html><html><body>
    <div role="tablist"><div role="presentation"><div id="a" role="tab">t1</div></div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass for a multi-level nested treeitem (treeitem > group > treeitem > group > tree), a normal, arbitrarily-deep ARIA tree`, () => {
  // A sub-tree's <li role="treeitem"> items nested directly inside their
  // parent directory treeitem's own <ul role="group"> children container (a
  // standard ARIA TreeView pattern: tree > treeitem > group > treeitem >
  // group > treeitem...). hasAcceptableAncestorContext previously treated
  // the immediate role="group" ancestor as transparent (per
  // GROUP_TRANSPARENT_FOR_ROLES) and kept walking, but stopped at the next
  // real ancestor role (a second treeitem) and failed since "treeitem"
  // wasn't itself in the original acceptable-roles set. The fix pushes the
  // tested element's own role into the acceptable set at the same point it
  // drops "group", so a further treeitem ancestor also satisfies the
  // requirement.
  const html = `<!doctype html><html><body>
    <ul role="tree">
      <li role="treeitem" aria-expanded="true">Outer dir
        <ul role="group">
          <li id="a" role="treeitem">Inner file</li>
        </ul>
      </li>
    </ul>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when an intervening ancestor has an invalid/unrecognized role token (not a real ARIA role), transparent to the search, same as no role at all`, () => {
  // A role="columnheader" cell whose immediate role-bearing ancestor is
  // role="columngroup" (not a real ARIA role), itself inside a real
  // role="row" ancestor. Explicit-role resolution validates role="" tokens
  // against the known role list and falls back past invalid ones, finding
  // "row"; this rule previously stopped the search at the bogus
  // "columngroup" token instead.
  const html = `<!doctype html><html><body>
    <div role="grid"><div role="row"><div role="columngroup"><div id="a" role="columnheader">Progress</div></div></div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when no acceptable ancestor/owner context role exists`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="tab"></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
  assert.equal(rule.occurrences[0].data.details.role, 'tab');
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'ARIA_REQUIRED_PARENT_MISSING');
  assert.deepStrictEqual(rule.occurrences[0].data.details.requiredContextRoles, ['tablist']);
});

test(`${RULE_ID}: pass when the required-context role only exists across a shadow-DOM slot boundary (composed-tree ancestor, not light-DOM parentElement)`, () => {
  // A role="listitem" element is a light-DOM child of a host, distributed
  // via slot="descendant" into a shadow root that wraps that slot in
  // <div role="list">. The listitem's real rendered ancestor (the
  // role="list" div) is only reachable via .assignedSlot, invisible to
  // .parentElement.
  const dom = createDom(`<!doctype html><html><body>
    <div id="host"><div id="a" role="listitem" slot="descendant">Item</div></div>
  </body></html>`);
  const host = dom.window.document.getElementById('host');
  host.attachShadow({ mode: 'open' }).innerHTML =
    `<div role="list"><slot name="descendant"></slot></div>`;

  const result = runa11yCoreOnDom(dom, {
    runOnly: [RULE_ID],
    engineOptions: { includeShadowDom: true }
  });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when a slotted element's shadow-DOM ancestor still has no acceptable context role`, () => {
  // Same slotted shape as above, but the wrapping shadow-DOM container has
  // no role at all, confirming the composed-tree walk doesn't just make
  // every slotted element pass unconditionally.
  const dom = createDom(`<!doctype html><html><body>
    <div id="host"><div id="a" role="listitem" slot="descendant">Item</div></div>
  </body></html>`);
  const host = dom.window.document.getElementById('host');
  host.attachShadow({ mode: 'open' }).innerHTML = `<div><slot name="descendant"></slot></div>`;

  const result = runa11yCoreOnDom(dom, {
    runOnly: [RULE_ID],
    engineOptions: { includeShadowDom: true }
  });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: fail when the real parent is a roleless-but-globally-ARIA-attributed div, even though a role="list" ancestor exists further up (ACT ff89c9)`, () => {
  const html = `<!doctype html><html><body>
    <div role="list">
      <div aria-live="polite">
        <div id="a" role="listitem">List item 1</div>
      </div>
    </div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: notApplicable when the element has the hidden attribute (not currently exposed to the accessibility tree)`, () => {
  const html = `<!doctype html><html><body><nav id="a" role="tab" hidden></nav></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: notApplicable when an ancestor carries aria-busy="true" (WAI-ARIA's own escape hatch for a widget still being assembled)`, () => {
  const html = `<!doctype html><html><body><div aria-busy="true"><div id="a" role="option">Opt</div></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: aria-busy="false" on an ancestor does NOT exempt a missing context role (only the exact string "true" counts)`, () => {
  const html = `<!doctype html><html><body><div aria-busy="false"><div id="a" role="option">Opt</div></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: the element's own aria-busy="true" does not exempt it, the spec marks a containing element`, () => {
  const html = `<!doctype html><html><body><div id="a" role="option" aria-busy="true">Opt</div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body><div id="a" role="tab"></div></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Roles requiring a specific context role must be in that context');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/aria-required-parent-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'aria-required-parent-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });

  assert.ok(hasOccurrenceForId(rule, 'arp_case_04'));
  assert.ok(hasOccurrenceForId(rule, 'arp_case_07'));
  for (const id of [
    'arp_case_01',
    'arp_case_02',
    'arp_case_03',
    'arp_case_05',
    'arp_case_06',
    'arp_case_08',
    'arp_case_09',
    'arp_case_10',
    'arp_case_11',
    'arp_case_12'
  ]) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

// WAI-ARIA 1.2: listitem's required context is "directory, list" (#149).
// directory is accepted, and the message still advises only list.
test('aria-required-parent: role="listitem" inside role="directory" has its context', () => {
  const ok = `<!doctype html><html lang="en"><head><title>t</title></head><body><main><div role="directory"><div role="listitem">a</div></div></main></body></html>`;
  assertRule(
    runa11yCoreOnHtml(ok, { runOnly: ['aria-required-parent'] }),
    'aria-required-parent',
    'pass',
    {
      minOccurrences: 0,
      maxOccurrences: 0
    }
  );
  const bad = `<!doctype html><html lang="en"><head><title>t</title></head><body><main><div><div role="listitem">a</div></div></main></body></html>`;
  const rule = assertRule(
    runa11yCoreOnHtml(bad, { runOnly: ['aria-required-parent'] }),
    'aria-required-parent',
    'fail',
    { minOccurrences: 1, maxOccurrences: 1 }
  );
  const occ = rule.occurrences[0];
  assert.deepStrictEqual(occ.data.details.requiredContextRoles, ['list', 'directory']);
  assert.doesNotMatch(occ.summary + ' ' + (occ.hint || ''), /directory/);
});

// Each element owned through aria-owns used to look through every owner on
// the page, so the work grew with items times owners (4,000 took 9 s in a
// browser and minutes in jsdom). Counted in attribute reads rather than
// timed, so the test doesn't flake under load.
test(`${RULE_ID}: elements owned through aria-owns are checked in work linear in the page`, () => {
  const { JSDOM } = require('jsdom');
  const scan = (n) => {
    const dom = new JSDOM(
      '<!doctype html><html lang="en"><head><title>t</title></head><body>' +
        Array.from(
          { length: n },
          (_, i) =>
            `<div role="listbox" aria-label="L${i}" aria-owns="o${i}"></div><div role="option" id="o${i}">O${i}</div>`
        ).join('') +
        '</body></html>'
    );
    const proto = dom.window.Element.prototype;
    const getAttribute = proto.getAttribute;
    let reads = 0;
    proto.getAttribute = function (...args) {
      reads++;
      return getAttribute.apply(this, args);
    };
    const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID], entryPointParity: false });
    return { result, reads };
  };
  const fifty = scan(50);
  const hundred = scan(100);
  assert.ok(
    hundred.reads <= fifty.reads * 2.5,
    `${fifty.reads} reads for 50, ${hundred.reads} for 100`
  );
  assertRule(hundred.result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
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

test(`${RULE_ID}: a plain <li> between a menu and its menuitem is named as what breaks the ownership`, () => {
  const occ = messageOccurrence(
    '<ul role="menu"><li><a role="menuitem" href="#">m</a></li></ul>',
    'menuitem'
  );
  assert.strictEqual(occ.i18n.summaryKey, 'ariaRequiredParent_summary_fail_blocked');
  assert.strictEqual(occ.i18n.hintKey, 'ariaRequiredParent_hint_fail_blocked');
  assert.strictEqual(
    occ.summary,
    'role="menuitem" must sit directly inside one of these roles: menu, menubar, group. A menu (<ul>) is above it, but the <li> between them has role listitem, so the menu is not its parent.'
  );
  assert.strictEqual(
    occ.hint,
    'Give the <li> role="none" so the menuitem belongs to the menu, or move the menuitem directly inside the menu.'
  );
});

test(`${RULE_ID}: an ancestor with a misspelled role is named, with the role it likely meant`, () => {
  const occ = messageOccurrence('<div role="lisbox"><div role="option">b</div></div>', 'option');
  assert.strictEqual(occ.i18n.summaryKey, 'ariaRequiredParent_summary_fail_typo');
  assert.strictEqual(occ.i18n.hintKey, 'ariaRequiredParent_hint_fail_typoNear');
  assert.strictEqual(
    occ.summary,
    'role="option" must sit inside an element with one of these roles: listbox, group. An ancestor <div> has role "lisbox", which is not an ARIA role, so it has none.'
  );
  assert.strictEqual(occ.hint, 'Did you mean role="listbox"? Fix the ancestor’s role.');
});

// A native element with a role of its own between a role and its required
// context is no transparent wrapper, as <div role="heading"> is not: the
// heading, article or navigation is the item's parent (round 8, NA-3).
test(`${RULE_ID}: a native heading, article or nav between a role and its context breaks it (round 8, NA-3)`, () => {
  const page = (body) =>
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`;
  const cases = [
    [
      '<div role="tablist" aria-label="t"><h3><button role="tab" aria-selected="true">A</button></h3></div>',
      'heading'
    ],
    [
      '<div role="listbox" aria-label="l"><h3><div role="option" aria-selected="false">A</div></h3></div>',
      'heading'
    ],
    ['<div role="list"><article><div role="listitem">A</div></article></div>', 'article'],
    [
      '<div role="menu" aria-label="m"><nav aria-label="n"><div role="menuitem">A</div></nav></div>',
      'navigation'
    ]
  ];
  for (const [body, between] of cases) {
    const result = runa11yCoreOnHtml(page(body), {
      runOnly: [RULE_ID, 'aria-prohibited-children']
    });
    const parent = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
    assert.match(
      parent.occurrences[0].summary,
      new RegExp(`between them has role ${between},`),
      body
    );
    const prohibited = assertRule(result, 'aria-prohibited-children', 'fail', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.strictEqual(prohibited.occurrences[0].data.details.childRole, between, body);
    assert.doesNotMatch(prohibited.occurrences[0].summary, /has no role/, body);
  }
});

test(`${RULE_ID}: an item aria-owns moves out of its list has the owner as its parent`, () => {
  const html = `<!doctype html><html><body>
    <div aria-owns="o1 grp"><div role="listbox" aria-label="L">
      <div id="o1" role="option" aria-selected="false">A</div>
      <div role="option" aria-selected="false">B</div>
    </div>
    <div role="list"><div id="grp"><div id="i1" role="listitem">i</div></div><div role="listitem">j</div></div></div>
    <div role="listbox" aria-label="L2" aria-owns="o3"></div>
    <div><div id="o3" role="option" aria-selected="false">C</div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  assert.equal(rule.outcome, 'fail');
  assert.equal(rule.occurrences.length, 2);
  assert.ok(hasOccurrenceForId(rule, 'o1'));
  assert.ok(hasOccurrenceForId(rule, 'i1'));
});

test(`${RULE_ID}: items in a roleless wrapper aria-owns moves have no parent`, () => {
  const html = `<!doctype html><html><body>
    <div role="listbox" aria-label="L" aria-owns="w"></div>
    <div id="w"><div id="o1" role="option" aria-selected="false">A</div></div>
    <div role="listbox" aria-label="L2" aria-owns="g"></div>
    <div id="g" role="group" aria-label="G"><div id="o2" role="option" aria-selected="false">B</div></div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  assert.equal(rule.outcome, 'fail');
  assert.equal(rule.occurrences.length, 1);
  assert.ok(hasOccurrenceForId(rule, 'o1'));
});

test(`${RULE_ID}: an owner the accessibility tree leaves out takes nothing`, () => {
  const html = `<!doctype html><html><body>
    <div hidden><div role="list" aria-owns="i1"></div></div><div id="i1" role="listitem">x</div>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
  assert.equal(rule.outcome, 'fail');
  assert.ok(hasOccurrenceForId(rule, 'i1'));
});
