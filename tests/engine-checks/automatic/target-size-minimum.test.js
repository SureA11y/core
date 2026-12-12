'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { createDom, runa11yCoreOnDom } = require('../../helpers/runa11yCoreOnHtml');
const { assertRule } = require('../../helpers/assertRule');
const { patchTargetSizeEnv } = require('../../helpers/patchTargetSizeEnv');

const RULE_ID = 'target-size-minimum';

// Deterministic geometry/hit-testing patch (data-rect="x,y,w,h") -- shared
// with tests/target-size-minimum-node-runtime-parity.test.js, see
// tests/helpers/patchTargetSizeEnv.js.

function run(html, engineOptions = {}) {
  const dom = createDom(html);
  patchTargetSizeEnv(dom);

  return runa11yCoreOnDom(dom, {
    engineOptions: {
      rules: [RULE_ID],
      ...engineOptions
    }
  });
}

test(`${RULE_ID}: no candidates => notApplicable`, () => {
  const html = `<!doctype html><html><body><div>no targets</div></body></html>`;
  const result = run(html);
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: only suppressed candidates => notApplicable`, () => {
  const html = `<!doctype html><html><body>
    <button style="display:none" data-rect="10,10,10,10">X</button>
    <button hidden data-rect="10,40,10,10">Y</button>
<details>
  <summary style="display:none" data-rect="10,70,20,20">S</summary>
  <button data-rect="40,70,10,10">inside</button>
</details>
    <div inert><button data-rect="10,110,10,10">inert</button></div>
    <button style="pointer-events:none" data-rect="10,140,10,10">pe-none</button>
    <button data-no-rects="1" data-rect="10,170,10,10">no rects</button>
  </body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: one >= 24x24 => pass`, () => {
  const html = `<!doctype html><html><body>
    <button id="b" data-rect="10,10,30,30">Big</button>
  </body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: undersized but spaced => pass (spacing exception)`, () => {
  const html = `<!doctype html><html><body>
    <button id="small" data-rect="200,10,10,10">Small</button>
    <!-- another target far away -->
    <button id="far" data-rect="400,200,10,10">Far</button>
  </body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: two undersized targets too close => fail (2 occurrences)`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="10,80,10,10">A</button>
    <button id="b" data-rect="25,80,10,10">B</button>
  </body></html>`;

  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });

  // Deterministic i18n keys
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.i18n.summaryKey, 'targetSizeMinimum_summary_fail');
    assert.strictEqual(occ.i18n.hintKey, 'targetSizeMinimum_hint_fail_centerDistance');
    assert.ok(occ.data && occ.data.details && occ.data.details.measured);
    assert.ok(occ.data.details.measured.width < 24 || occ.data.details.measured.height < 24);
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-and-too-close');
  }
});

test(`${RULE_ID}: a role in a fallback list or in upper case (role="foo button", role="LINK") is a target`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="foo button" data-rect="10,80,10,10">A</div>
    <div id="b" role="LINK" data-rect="25,80,10,10">B</div>
  </body></html>`;
  assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: a button token after a real role (role="tooltip button") is not a target`, () => {
  const html = `<!doctype html><html><body>
    <div id="a" role="tooltip button" data-rect="10,80,10,10">A</div>
    <div id="b" role="note link" data-rect="25,80,10,10">B</div>
  </body></html>`;
  assertRule(run(html), RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: an element with an interactive widget role is a target (round 8, LY-6)`, () => {
  for (const role of [
    'tab',
    'switch',
    'checkbox',
    'radio',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'treeitem',
    'slider',
    'spinbutton',
    'combobox',
    'textbox',
    'foo tab'
  ]) {
    const html = `<!doctype html><html><body>
      <div id="a" role="${role}" tabindex="0" data-rect="10,80,10,10">A</div>
      <div id="b" role="${role}" tabindex="-1" data-rect="25,80,10,10">B</div>
    </body></html>`;
    const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
    assert.strictEqual(
      rule.occurrences[0].data.details.reasonCode,
      'undersized-and-too-close',
      role
    );
  }
  // A gridcell is one where the grid makes it focusable, as a date picker's day.
  const cells = (attr) => `<!doctype html><html><body><div role="grid"><div role="row">
      <div id="a" role="gridcell" ${attr} data-rect="10,80,10,10">1</div>
      <div id="b" role="gridcell" ${attr} data-rect="25,80,10,10">2</div>
    </div></div></body></html>`;
  assertRule(run(cells('tabindex="-1"')), RULE_ID, 'fail', {
    minOccurrences: 2,
    maxOccurrences: 2
  });
  assertRule(run(cells('')), RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  // A container of such items is not a target itself.
  const html = `<!doctype html><html><body>
    <div role="tablist" data-rect="10,80,10,10"></div>
    <div role="menu" data-rect="25,80,10,10"></div>
  </body></html>`;
  assertRule(run(html), RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: aria-hidden target still evaluated`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" aria-hidden="true" data-rect="10,120,10,10">AH</button>
    <button id="b" data-rect="25,120,10,10">N</button>
  </body></html>`;

  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  // both should be reported (they are both pointer-reachable)
  assert.ok(rule.occurrences.some((o) => /#a\b/.test(o.selector)));
  assert.ok(rule.occurrences.some((o) => /#b\b/.test(o.selector)));
});

test(`${RULE_ID}: opacity:0 still evaluated`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" style="opacity:0" data-rect="10,160,10,10">O0</button>
    <button id="b" data-rect="25,160,10,10">N</button>
  </body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: pointer-events none excluded`, () => {
  const html = `<!doctype html><html><body>
    <button id="pe" style="pointer-events:none" data-rect="10,200,10,10">PE</button>
    <button id="near" data-rect="25,200,10,10">N</button>
  </body></html>`;

  const result = run(html);
  // Only #near is applicable; it is undersized but now has no conflicting target => passes by spacing exception.
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a small target partly under another target is measured whole, and too close to it`, () => {
  // #cover comes later, so it is painted over #small's right half. What
  // covers a target depends on the moment of the scan, so #small keeps its
  // 10×10, and the target over it is within its circle.
  const html = `<!doctype html><html><body>
    <button id="small" data-rect="10,520,10,10">S</button>
    <button id="cover" data-rect="15,515,40,40">Cover</button>
  </body></html>`;

  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.match(occ.selector, /#small\b/);
  assert.deepStrictEqual(occ.data.details.measured, { width: 10, height: 10, square: 10 });
});

test(`${RULE_ID}: a target entirely under another one is still a target`, () => {
  const html = `<!doctype html><html><body>
    <button id="small" data-rect="10,520,10,10">S</button>
    <button id="cover" data-rect="5,515,40,40">Cover</button>
    <button id="near" data-rect="200,10,26,26">Near</button>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.match(rule.occurrences[0].selector, /#small\b/);
  // #near, 26px, is within the margin's band (up to 30px); 40px is not.
  assert.match(rule.margin.selector, /#near\b/);
  assert.strictEqual(rule.margin.measuredCount, 3);
});

test(`${RULE_ID}: inline text link in <p> => pass (inline-text exception)`, () => {
  const html = `<!doctype html><html><body>
    <p>Read <a id="lnk" href="#" style="display:inline" data-rect="10,10,10,10">more</a> here.</p>
  </body></html>`;
  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: inline text link close to small button => pass (inline link doesn't invalidate spacing)`, () => {
  const html = `<!doctype html><html><body>
    <p>Go <a id="lnk" href="#" style="display:inline" data-rect="10,10,10,10">here</a>.</p>
    <button id="btn" data-rect="25,10,10,10">B</button>
  </body></html>`;
  const result = run(html);
  // Only remaining undersized target is the button, and the inline link shouldn't count as conflict.
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: inline-block link in <p> => pass (inline-text exception)`, () => {
  const html = `<!doctype html><html><body>
    <p>
      Tags:
      <a id="chip" href="#" style="display:inline-block" data-rect="10,10,10,10">Chip</a>
    </p>
    <button id="btn" data-rect="25,10,10,10">B</button>
  </body></html>`;
  const result = run(html);
  // The chip is in a sentence; the button, whose only neighbour is the
  // exempt chip, passes too.
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a link is exempt in a sentence in any block, not in a list item or paragraph of its own (#106)`, () => {
  const sentence = `<!doctype html><html><body>
    <div>Read the <a id="a" href="#a" style="display:inline" data-rect="10,10,10,10">terms</a>
    and <a id="b" href="#b" style="display:inline" data-rect="25,10,10,10">notes</a> first.</div>
  </body></html>`;
  assertRule(run(sentence), RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });

  const list = `<!doctype html><html><body>
    <ul>
      <li><a id="a" href="#a" style="display:inline" data-rect="10,10,10,10">1</a></li>
      <li><a id="b" href="#b" style="display:inline" data-rect="25,10,10,10">2</a></li>
    </ul>
  </body></html>`;
  const rule = assertRule(run(list), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-and-too-close');
  }

  const alone = list
    .replace(/<\/?ul>/g, '')
    .replace(/<li>/g, '<p>')
    .replace(/<\/li>/g, '</p>');
  assertRule(run(alone), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: separators alone make no sentence, and links crowding only each other there are cantTell (#106)`, () => {
  const html = `<!doctype html><html><body>
      <p><a id="a" href="#a" style="display:inline" data-rect="10,10,10,10">Edit</a> · <a id="b" href="#b" style="display:inline" data-rect="25,10,10,10">Delete</a></p>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-inline-link-run');
  }
});

test(`${RULE_ID}: inline link not in text container => evaluated normally`, () => {
  const html = `<!doctype html><html><body>
    <div>
      <a id="lnk" href="#" style="display:inline" data-rect="10,10,10,10">Link</a>
    </div>
    <button id="b" data-rect="25,10,10,10">B</button>
  </body></html>`;
  const result = run(html);
  // Both are small and close => fail 2 occurrences
  assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: inline links in <nav> conflicting only with each other => cantTell (inline exception uncertain)`, () => {
  const html = `<!doctype html><html><body>
    <nav aria-label="quick links">
      <a id="n1" href="#/a" style="display:inline" data-rect="100,100,10,10">One</a>
      <span aria-hidden="true">|</span>
      <a id="n2" href="#/b" style="display:inline" data-rect="120,100,10,10">Two</a>
    </nav>
  </body></html>`;
  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.occurrenceOutcome, 'cantTell');
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-inline-link-run');
    assert.strictEqual(occ.i18n.summaryKey, 'targetSizeMinimum_summary_cantTell_inlineLinkRun');
    assert.strictEqual(occ.i18n.hintKey, 'targetSizeMinimum_hint_cantTell_inlineLinkRun');
  }
  assert.ok(rule.occurrences.some((o) => /#n1\b/.test(o.selector)));
  assert.ok(rule.occurrences.some((o) => /#n2\b/.test(o.selector)));
});

test(`${RULE_ID}: pipe-separated inline links wrapping across lines => cantTell (reported nav pattern)`, () => {
  const html = `<!doctype html><html><body>
    <nav aria-label="quick links">
      <a id="q1" href="#/ui" style="display:inline" data-rect="10,10,90,12">UI Elements</a>
      <span aria-hidden="true">|</span>
      <a id="q2" href="#/i18n" style="display:inline" data-rect="10,26,120,12">Internationalization</a>
      <span aria-hidden="true">|</span>
      <a id="q3" href="#/cy" style="display:inline" data-rect="10,42,110,12">Cypress Utilities</a>
    </nav>
  </body></html>`;
  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 3, maxOccurrences: 3 });
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-inline-link-run');
  }
});

test(`${RULE_ID}: inline link too close to a non-link target still fails (downgrade needs two inline links)`, () => {
  const html = `<!doctype html><html><body>
    <nav aria-label="tools">
      <a id="lnk" href="#/a" style="display:inline" data-rect="100,100,10,10">Link</a>
      <button id="btn" data-rect="120,100,10,10">B</button>
    </nav>
  </body></html>`;
  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-and-too-close');
  }
});

test(`${RULE_ID}: block-displayed links in <nav> too close => fail (not an inline run)`, () => {
  const html = `<!doctype html><html><body>
    <nav aria-label="menu">
      <a id="b1" href="#/a" style="display:block" data-rect="100,100,10,10">One</a>
      <a id="b2" href="#/b" style="display:block" data-rect="120,100,10,10">Two</a>
    </nav>
  </body></html>`;
  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-and-too-close');
  }
});

test(`${RULE_ID}: undersized targets within 24px by geometry => fail (distance check)`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="100,100,10,10">A</button>
    <button id="b" data-rect="120,100,10,10">B</button>
  </body></html>`;
  const result = run(html);
  assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: conflict inside svg => cantTell (essential/equivalent uncertainty)`, () => {
  const html = `<!doctype html><html><body>
    <svg>
      <button id="a" data-rect="10,10,10,10">A</button>
      <button id="b" data-rect="25,10,10,10">B</button>
    </svg>
  </body></html>`;
  const result = run(html);
  // This uncertain-tier finding must be reported as its own occurrence,
  // not folded into a page-level boolean, or it becomes unrecoverable
  // once combined with a real page. It's a real occurrence here, same
  // as a fail-tier finding would be. Both A and B
  // reciprocally conflict and are each inside the <svg>, so both occur.
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 2, maxOccurrences: 2 });
  for (const occ of rule.occurrences) {
    assert.strictEqual(occ.data.details.reasonCode, 'undersized-plausibly-essential');
  }
});

test(`${RULE_ID}: undersized target flush against an adequately-sized neighbor => fail`, () => {
  // The spacing check compares against ANY nearby target (not just other
  // undersized ones). #big is >=24x24, so an "undersized-only" comparison
  // would have missed this conflict: #small's circle reaches #big's box.
  const html = `<!doctype html><html><body>
    <button id="small" data-rect="10,10,10,10">Small</button>
    <button id="big" data-rect="20,10,30,30">Big</button>
  </body></html>`;
  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.match(occ.selector, /#small\b/);
  assert.strictEqual(occ.data.details.reasonCode, 'undersized-and-too-close');
  assert.strictEqual(occ.data.details.metrics.decidedBy, 'regionDistance');
  assert.match(occ.data.details.conflictWith, /#big\b/);
});

test(`${RULE_ID}: the spacing circle is tested exactly against a neighbour's box (#105)`, () => {
  // Centers are ~26.9px apart, but #small's circle (radius 12, centred at
  // x=15) reaches #big's left side at x=25: a fail, which 16 points sampled
  // on the circle left as cantTell.
  const near = `<!doctype html><html><body>
    <button id="small" data-rect="10,10,10,10">Small</button>
    <button id="big" data-rect="25,10,30,30">Big</button>
  </body></html>`;
  const rule = assertRule(run(near), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.match(rule.occurrences[0].selector, /#small\b/);
  // 12px away the circle only touches the box, which the exception allows.
  const touching = near.replace('25,10,30,30', '27,10,30,30');
  assertRule(run(touching), RULE_ID, 'pass');
});

test(`${RULE_ID}: a page with both a confident fail AND an uncertain/essential-exempt conflict reports BOTH under a 'fail' outcome, not just the confident one`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="10,80,10,10">A</button>
    <button id="b" data-rect="25,80,10,10">B</button>
    <svg>
      <button id="c" data-rect="10,10,10,10">C</button>
      <button id="d" data-rect="25,10,10,10">D</button>
    </svg>
  </body></html>`;
  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 4, maxOccurrences: 4 });
  const reasonCodes = rule.occurrences.map((o) => o.data.details.reasonCode).sort();
  assert.deepStrictEqual(reasonCodes, [
    'undersized-and-too-close',
    'undersized-and-too-close',
    'undersized-plausibly-essential',
    'undersized-plausibly-essential'
  ]);
  const outcomeTiers = rule.occurrences.map((o) => o.occurrenceOutcome).sort();
  assert.deepStrictEqual(outcomeTiers, ['cantTell', 'cantTell', 'fail', 'fail']);
});

test(`${RULE_ID}: nested interactive controls (small control inside its own wrapping link) => pass`, () => {
  // A small <button> inside a wrapping <a href>, nothing else on the page.
  // Before the fix, the pure-geometry pass flagged the button as "too
  // close" to its own ancestor; the perimeter-sampling fallback had the
  // same one-directional isSameOrInside gap for the reverse (ancestor-hit)
  // case. Both must now recognize ancestor/descendant as one region, not
  // two independent targets.
  const html = `<!doctype html><html><body>
    <a href="/card" id="outerLink" data-rect="0,0,300,80">
      <button id="innerBtn" data-rect="270,10,10,10">X</button>
    </a>
  </body></html>`;
  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: nested interactive controls, BOTH undersized => pass (pure-geometry pass would otherwise catch it too)`, () => {
  const html = `<!doctype html><html><body>
    <a href="/x" id="outerLink2" data-rect="0,0,20,20">
      <button id="innerBtn2" data-rect="4,4,10,10">X</button>
    </a>
  </body></html>`;
  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: User Agent Control exception: unstyled native checkbox/radio pair in a typical list => pass`, () => {
  // Ordinary, unstyled checkboxes (appearance still "auto") in a normal
  // compact list layout. Size is browser-default, not the author's choice,
  // so the size requirement doesn't apply at all, regardless of spacing.
  const html = `<!doctype html><html><body>
    <label><input type="checkbox" id="cb1" data-rect="0,0,13,13"> Option A</label>
    <label><input type="checkbox" id="cb2" data-rect="0,20,13,13"> Option B</label>
  </body></html>`;
  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: User Agent Control exception does NOT apply once the author resets appearance:none`, () => {
  // Same shape as the pass case above, but the author has taken over
  // styling (appearance:none), so it's evaluated normally, and fails like
  // any other undersized-and-close pair.
  const html = `<!doctype html><html><body>
    <input type="checkbox" id="cb3" style="appearance:none" data-rect="0,0,10,10">
    <input type="checkbox" id="cb4" style="appearance:none" data-rect="15,0,10,10">
  </body></html>`;
  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  assert.ok(rule.occurrences.some((o) => /#cb3\b/.test(o.selector)));
  assert.ok(rule.occurrences.some((o) => /#cb4\b/.test(o.selector)));
});

test(`${RULE_ID}: User Agent Control exception is scoped to checkbox/radio only (not e.g. a small unstyled <select>)`, () => {
  const html = `<!doctype html><html><body>
    <select id="sel1" data-rect="0,0,10,10"></select>
    <select id="sel2" data-rect="15,0,10,10"></select>
  </body></html>`;
  const result = run(html);
  assertRule(result, RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/target-size-all-scenarios.html)`, () => {
  const fixturePath = path.join(__dirname, '../..', 'fixtures', 'target-size-all-scenarios.html');
  const html = fs.readFileSync(fixturePath, 'utf8');

  const result = run(html);

  // 16, not 13: canttell_svg_a/canttell_svg_b are
  // cantTell-tier (essential/equivalent uncertainty) occurrences that used
  // to be silently discarded whenever the overall outcome was 'fail'
  // (see helpers.resolveTieredOutcome's header comment); they're now
  // correctly merged into the result alongside the confident fails. Plus 1
  // more for fail_circle_reaches_neighbor, whose circle reaches a neighbour
  // whose centre is far away. Plus 2 for the text inputs the author sized
  // (round 12, R12F-11).
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 18, maxOccurrences: 18 });

  function hasOccurrenceForId(id) {
    return rule.occurrences.some(
      (o) => typeof o.selector === 'string' && new RegExp(`#${id}\\b`).test(o.selector)
    );
  }

  const expectedFailIds = [
    'fail_close_a',
    'fail_close_b',
    'fail_aria_hidden',
    'near_aria_hidden',
    'fail_opacity0',
    'near_opacity0',
    'fail_occluded_small',
    'fail_inline_not_text_container',
    'fail_near_inline_not_text_container',
    'fail_geo_a',
    'fail_geo_b',
    'fail_styled_checkbox_1',
    'fail_styled_checkbox_2',
    'canttell_svg_a', // essential/equivalent uncertainty inside svg, merged into the 'fail' result
    'canttell_svg_b',
    'fail_circle_reaches_neighbor',
    'fail_sized_text_input_1',
    'fail_sized_text_input_2'
  ];

  const expectedNoOccIds = [
    'pass_big',
    'pass_spaced_small',
    'excluded_pointer_events',
    'near_pointer_events', // sole remaining target after excluding pe-none => passes by spacing exception
    'excluded_display_none',
    'excluded_visibility_hidden',
    'excluded_content_visibility_hidden',
    'excluded_hidden_attr',
    'details_summary',
    'excluded_details_content',
    'excluded_inert',
    'excluded_no_rects',
    'occluder_big', // not undersized, not iterated
    'pass_inline_link',
    'pass_inline_block_link',
    'pass_inline_close_link',
    'pass_button_near_inline_link',
    'excluded_disabled',
    'excluded_aria_disabled',
    'pass_lone_small',
    'pass_nested_outer_link', // ancestor/descendant relationship excluded from spacing conflicts
    'pass_nested_inner_button',
    'pass_ua_checkbox_1', // User Agent Control exception: unstyled native checkbox/radio
    'pass_ua_checkbox_2',
    'pass_reset_checkbox_1', // the same, under a reset that leaves their size alone
    'pass_reset_checkbox_2',
    'long_neighbor' // undersized itself (14px high), but its own circle reaches nothing
  ];

  for (const id of expectedFailIds) {
    assert.ok(hasOccurrenceForId(id), `Expected occurrence for id="${id}"`);
  }

  for (const id of expectedNoOccIds) {
    assert.ok(!hasOccurrenceForId(id), `Did not expect occurrence for id="${id}"`);
  }

  const reaching = rule.occurrences.find(
    (o) => typeof o.selector === 'string' && /#fail_circle_reaches_neighbor\b/.test(o.selector)
  );
  assert.strictEqual(reaching.data.details.metrics.decidedBy, 'regionDistance');
  assert.strictEqual(reaching.data.details.metrics.regionDistancePx, 9);
});

// This rule's geometry (getBoundingClientRect/elementFromPoint) only becomes
// deterministic in jsdom via patchTargetSizeEnv above, which the generic
// tests/node-runtime-parity.test.js harness doesn't apply (it loads every
// rule's fixture through a plain, unpatched JSDOM) -- so that harness alone
// can't exercise this rule's real measurement/spacing logic through the
// Node/require entry point. Doing it here, once, with the same patching the
// rest of this file already relies on.
test(`${RULE_ID}: runDomRulesInPage (Node/require entry point) agrees with runa11yCoreInPage on the full fixture`, () => {
  const { runDomRulesInPage } = require('../../../src/index.js');

  const fixturePath = path.join(__dirname, '../..', 'fixtures', 'target-size-all-scenarios.html');
  const html = fs.readFileSync(fixturePath, 'utf8');

  const viaInPage = run(html);

  const dom = createDom(html);
  patchTargetSizeEnv(dom);
  const viaNodeRuntime = runDomRulesInPage(
    'https://example.test/',
    null,
    { rules: [RULE_ID] },
    null
  );

  const inPageCheck = viaInPage.checksResults.find((r) => r.ruleId === RULE_ID);
  const nodeCheck = viaNodeRuntime.checksResults.find((r) => r.ruleId === RULE_ID);

  assert.ok(inPageCheck && nodeCheck, 'expected a checksResults entry from both entry points');
  assert.strictEqual(nodeCheck.outcome, inPageCheck.outcome);
  assert.strictEqual(nodeCheck.occurrences.length, inPageCheck.occurrences.length);
});

// WCAG 2.5.8's user-agent exception needs a size the author has not
// modified: a declaration of the control's size on it, in its style
// attribute or a rule, takes the exception away even where the box keeps
// the size browsers draw (round 12, R12F-11).
test(`${RULE_ID}: a native control the author sized is not sized by the browser`, () => {
  const boxes = (style, css = '') => `<!doctype html><html><head><style>${css}</style></head><body>
    <input type="checkbox" id="a" aria-label="a" style="${style}" data-rect="100,100,13,13">
    <input type="checkbox" id="b" aria-label="b" style="${style}" data-rect="100,115,13,13">
  </body></html>`;
  assertRule(run(boxes('')), RULE_ID, 'pass');
  assertRule(run(boxes('margin:1px')), RULE_ID, 'pass');
  // A declaration that changes nothing is not counted.
  assertRule(run(boxes('width:auto;transform:none;line-height:normal')), RULE_ID, 'pass');
  for (const style of ['width:13px;height:13px', 'min-height:13px', 'zoom:1.01']) {
    assertRule(run(boxes(style)), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  }
  assertRule(run(boxes('', '[type=checkbox] { max-width: 13px }')), RULE_ID, 'fail', {
    minOccurrences: 2,
    maxOccurrences: 2
  });
});

// Without a layout, the declarations that can't change the size a checkbox
// or radio button is drawn at are not read: padding, font-size and
// line-height, and inherit. Common resets (normalize.css, a universal
// padding reset, Bootstrap Reboot) leave them sized by the browser (round
// 12, F12-1).
test(`${RULE_ID}: a reset that can't change a checkbox's size keeps the exception`, () => {
  const boxes = (
    css,
    type = 'checkbox'
  ) => `<!doctype html><html><head><style>${css}</style></head><body>
    <input type="${type}" id="a" aria-label="a" data-rect="100,100,13,13">
    <input type="${type}" id="b" aria-label="b" data-rect="100,115,13,13">
  </body></html>`;
  for (const css of [
    'button,input,optgroup,select,textarea{font-family:inherit;font-size:100%;line-height:1.15;margin:0}',
    '*{margin:0;padding:0}',
    'input{padding:0}',
    'input{font-size:inherit;line-height:inherit}',
    'input{width:inherit;max-width:inherit}'
  ]) {
    assertRule(run(boxes(css)), RULE_ID, 'pass', { maxOccurrences: 0 });
    assertRule(run(boxes(css, 'radio')), RULE_ID, 'pass', { maxOccurrences: 0 });
  }
});

// patchTargetSizeEnv gives the window a 1000x800 viewport.
test(`${RULE_ID}: a finding says what was measured, against what, and at which viewport`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="100,100,10,10">A</button>
    <button id="b" data-rect="120,100,10,10">B</button>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const occ = rule.occurrences.find((o) => /#a\b/.test(o.selector));
  assert.deepStrictEqual(occ.data.details.metrics, {
    widthPx: 10,
    heightPx: 10,
    squarePx: 10,
    minSizePx: 24,
    decidedBy: 'centerDistance',
    centerDistancePx: 20,
    minDistancePx: 24
  });
  assert.deepStrictEqual(occ.data.details.viewport, { width: 1000, height: 800 });
  assert.deepStrictEqual(occ.i18n.params, {
    widthPx: '10',
    heightPx: '10',
    squarePx: '10',
    viewportWidth: '1000',
    distancePx: '20',
    minDistancePx: '24',
    shortfallPx: '4',
    neighbour: '<button> "B"'
  });
  assert.strictEqual(
    occ.summary,
    'Target is 10×10 CSS px at a 1000px-wide viewport, under 24×24, and too close to another target (<button> "B"): 20 px where 24 px is needed.'
  );
  assert.strictEqual(occ.i18n.hintKey, 'targetSizeMinimum_hint_fail_centerDistance');
  assert.strictEqual(
    occ.hint,
    'Its centre is 20 px from the centre of another target under 24×24, and the two need 24 px. Make the target at least 24×24 CSS px, or move the two at least 4 px further apart.'
  );
});

test(`${RULE_ID}: a conflict with a neighbour's box reports how far it is from the circle's centre`, () => {
  // The same layout as the exact-circle case above: centres 26.9px apart,
  // so it is the neighbour's box, 10px from #small's centre, that is within
  // the circle's 12px radius.
  const html = `<!doctype html><html><body>
    <button id="small" data-rect="10,10,10,10">Small</button>
    <button id="big" data-rect="25,10,30,30">Big</button>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.deepStrictEqual(rule.occurrences[0].data.details.metrics, {
    widthPx: 10,
    heightPx: 10,
    squarePx: 10,
    minSizePx: 24,
    decidedBy: 'regionDistance',
    regionDistancePx: 10,
    minDistancePx: 12
  });
  const occ = rule.occurrences[0];
  assert.strictEqual(
    occ.summary,
    'Target is 10×10 CSS px at a 1000px-wide viewport, under 24×24, and too close to another target (<button> "Big"): 10 px where 12 px is needed.'
  );
  assert.strictEqual(occ.i18n.hintKey, 'targetSizeMinimum_hint_fail_regionDistance');
  assert.strictEqual(
    occ.hint,
    'Another target comes within 10 px of its centre, and a 24 px circle centred on it needs 12 px clear. Make the target at least 24×24 CSS px, or move it at least 2 px further from that target.'
  );
});

test(`${RULE_ID}: the hint's shortfall is rounded up, so the distance and the shortfall reach what is needed`, () => {
  // Centres 20.3px apart: 3.7px short of 24, which floating point puts a
  // hair under 3.7. The hint still says 3.7, never 3.6 or 3.8.
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="100,100,10,10">A</button>
    <button id="b" data-rect="120.3,100,10,10">B</button>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const occ = rule.occurrences.find((o) => /#a\b/.test(o.selector));
  assert.strictEqual(occ.i18n.params.distancePx, '20.3');
  assert.strictEqual(occ.i18n.params.shortfallPx, '3.7');
});

test(`${RULE_ID}: the fail summary and hint are translated with their distances`, () => {
  const html = `<!doctype html><html><body>
    <button id="small" data-rect="10,10,10,10">Small</button>
    <button id="big" data-rect="25,10,30,30">Big</button>
  </body></html>`;
  const rule = assertRule(run(html, { locale: 'fr' }), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.strictEqual(
    rule.occurrences[0].hint,
    'Une autre cible arrive à 10 px de son centre, alors qu’un cercle de 24 px centré sur elle demande 12 px de dégagement. Donnez à la cible au moins 24×24 px CSS, ou éloignez-la d’au moins 2 px de plus de cette cible.'
  );
  assert.strictEqual(
    rule.occurrences[0].summary,
    'La cible mesure 10×10 px CSS dans une zone d’affichage de 1000 px de large, moins de 24×24, et est trop proche d’une autre cible (<button> "Big") : 10 px là où il en faut 12.'
  );
});

test(`${RULE_ID}: a size just under 24 does not read as 24 (#105)`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="100,100,23.98,30">A</button>
    <button id="b" data-rect="126,100,10,10">B</button>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const occ = rule.occurrences.find((o) => /#a\b/.test(o.selector));
  assert.strictEqual(occ.data.details.metrics.widthPx, 23.9);
  assert.match(occ.summary, /^Target is 23\.9×30 CSS px/);
});

test(`${RULE_ID}: a control clipped to nothing is not a target, however close (#37)`, () => {
  // jsdom reads only the comma form of rect(); Chromium reads both, see the
  // Chromium test next to this one.
  const sr = 'position:absolute;width:1px;height:1px;overflow:hidden;white-space:nowrap';
  for (const clip of ['clip:rect(0,0,0,0)', 'clip:rect(1px,1px,1px,1px)', 'clip-path:inset(50%)']) {
    const html = `<!doctype html><html><body>
      <a id="skip" href="#main" style="${sr};${clip}" data-rect="10,10,1,1">Skip to content</a>
      <button id="menu" data-rect="0,0,30,30">Menu</button>
      <main id="main">x</main>
    </body></html>`;
    assertRule(run(html), RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
  }
  // A clip that leaves a visible region does not hide the link.
  const visible = `<!doctype html><html><body>
    <a id="skip" href="#main" style="position:absolute;clip:rect(0,10px,10px,0)" data-rect="10,10,10,10">S</a>
    <button id="menu" data-rect="0,0,30,30">Menu</button>
  </body></html>`;
  const rule = assertRule(run(visible), RULE_ID, 'fail', { minOccurrences: 1 });
  assert.ok(rule.occurrences.some((o) => /#skip\b/.test(o.selector)));
});

// The fail names the neighbour it is too close to, as the markup shows it.
test(`${RULE_ID}: the fail names the neighbour it is too close to`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="10,80,10,10">A</button>
    <button id="b" data-rect="25,80,10,10" aria-label="Next"></button>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  const a = rule.occurrences.find((o) => /#a\b/.test(o.selector));
  assert.strictEqual(a.i18n.params.neighbour, '<button> "Next"');
  assert.match(
    a.summary,
    /and too close to another target \(<button> "Next"\): 15 px where 24 px is needed\.$/
  );
  const b = rule.occurrences.find((o) => /#b\b/.test(o.selector));
  assert.strictEqual(b.i18n.params.neighbour, '<button> "A"');
});

test(`${RULE_ID}: a target under 24 too close to another is serious`, () => {
  const html = `<!doctype html><html><body>
    <button id="a" data-rect="10,80,23.9,23.9">A</button>
    <button id="b" data-rect="34,80,10,10">B</button>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1 });
  for (const occ of rule.occurrences) {
    assert.deepStrictEqual([occ.severity, occ.severityBasis.key], ['serious', 'underMinimum']);
  }
  assert.strictEqual(rule.severity, 'serious');
});
