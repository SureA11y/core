'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { JSDOM } = require('jsdom');

const { createDomHelpers } = require('../../src/core/dom-helpers.js');

function helpersFor(html, opts) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    pretendToBeVisual: true
  });
  const { window } = dom;
  const { document } = window;
  const helpers = createDomHelpers(Object.assign({ window, document, root: document }, opts));
  return { helpers, document, window };
}

function byId(document, id) {
  return document.getElementById(id);
}

// ===== isAccTreeEligible =====

test('isAccTreeEligible: [hidden] attribute on an ancestor blocks the whole subtree', () => {
  const { helpers, document } = helpersFor('<div hidden><span id="s">x</span></div>');
  const r = helpers.isAccTreeEligible(byId(document, 's'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['hiddenAttr']);
});

test('isAccTreeEligible: a [hidden] element whose author CSS sets display is rendered, and so is its content', () => {
  const { helpers, document } = helpersFor(
    '<span id="o" hidden style="display:inline"><b id="in">x</b></span>' +
      '<div hidden style="display:flex"><span id="flexkid">y</span></div>'
  );
  assert.equal(helpers.isAccTreeEligible(byId(document, 'o')).eligible, true);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'in')).eligible, true);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'flexkid')).eligible, true);
});

test('isAccTreeEligible: [hidden] with display set back to none still blocks', () => {
  const { helpers, document } = helpersFor(
    '<div hidden style="display:none"><span id="s">x</span></div>'
  );
  assert.deepEqual(helpers.isAccTreeEligible(byId(document, 's')).reasons, ['hiddenAttr']);
});

test('isAccTreeEligible: hidden="until-found" on the element ITSELF does not block it (content-visibility:hidden hides descendants, not the element carrying it)', () => {
  const { helpers, document } = helpersFor(
    '<div id="panel" hidden="until-found" aria-labelledby="btn"></div>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'panel'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: hidden="until-found" on an ANCESTOR still blocks a real descendant', () => {
  const { helpers, document } = helpersFor('<div hidden="until-found"><span id="s">x</span></div>');
  const r = helpers.isAccTreeEligible(byId(document, 's'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['hiddenAttr']);
});

test('isAccTreeEligible: a plain [hidden] attribute (not "until-found") on the element itself still blocks it, unlike until-found', () => {
  const { helpers, document } = helpersFor('<div id="panel" hidden aria-labelledby="btn"></div>');
  const r = helpers.isAccTreeEligible(byId(document, 'panel'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['hiddenAttr']);
});

test('isAccTreeEligible: hidden="UNTIL-FOUND" (case-insensitive) on the element itself does not block it', () => {
  const { helpers, document } = helpersFor('<div id="panel" hidden="UNTIL-FOUND"></div>');
  const r = helpers.isAccTreeEligible(byId(document, 'panel'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: a <template> element itself is never eligible (its content lives in a detached DocumentFragment)', () => {
  const { helpers, document } = helpersFor('<template id="t"><span>x</span></template>');
  const r = helpers.isAccTreeEligible(byId(document, 't'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['templateContent']);
});

test('isAccTreeEligible: <script>/<style> content is non-rendered', () => {
  const { helpers, document } = helpersFor('<script id="sc">1</script>');
  const r = helpers.isAccTreeEligible(byId(document, 'sc'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['nonRenderedElement']);
});

test('isAccTreeEligible: content inside a closed <details> is ineligible; content inside <summary> stays eligible', () => {
  const { helpers, document } = helpersFor(
    '<details id="d"><summary id="sum">Show</summary><p id="p">hidden body</p></details>'
  );
  const closedBody = helpers.isAccTreeEligible(byId(document, 'p'));
  assert.equal(closedBody.eligible, false);
  assert.deepEqual(closedBody.reasons, ['detailsClosed']);

  const summary = helpers.isAccTreeEligible(byId(document, 'sum'));
  assert.equal(summary.eligible, true);
});

test('isAccTreeEligible: a closed <details> element itself is eligible, even though its extra content is hidden', () => {
  const { helpers, document } = helpersFor(
    '<details id="d"><summary>Show</summary><p>hidden body</p></details>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'd'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: content inside an OPEN <details> is eligible', () => {
  const { helpers, document } = helpersFor(
    '<details id="d" open><p id="p">visible body</p></details>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'p'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: an open <details> nested in a closed one is hidden with everything in it, its summary included', () => {
  const { helpers, document } = helpersFor(
    '<details><summary id="outer">Outer</summary>' +
      '<details id="inner" open><summary id="innerSum">Inner</summary><p id="p">x</p></details>' +
      '</details>'
  );
  for (const id of ['inner', 'innerSum', 'p']) {
    assert.deepEqual(helpers.isAccTreeEligible(byId(document, id)).reasons, ['detailsClosed'], id);
  }
  assert.equal(helpers.isAccTreeEligible(byId(document, 'outer')).eligible, true);
});

test('isAccTreeEligible: in a closed <details> only the first <summary> child is the toggle; content inside it stays', () => {
  const { helpers, document } = helpersFor(
    '<details><summary id="first"><a id="link" href="#x">Show</a></summary>' +
      '<summary id="second">Another</summary><div><summary id="nested">Deep</summary></div></details>'
  );
  assert.equal(helpers.isAccTreeEligible(byId(document, 'first')).eligible, true);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'link')).eligible, true);
  for (const id of ['second', 'nested']) {
    assert.deepEqual(helpers.isAccTreeEligible(byId(document, id)).reasons, ['detailsClosed'], id);
  }
});

test('isAccTreeEligible: a shadow root inside a closed <details>, and light content slotted into one, are hidden', () => {
  const { helpers, document } = helpersFor(
    '<details><summary>S</summary><div id="host"></div></details><div id="outerHost"><p id="slotted">x</p></div>'
  );
  const inner = document.createElement('p');
  byId(document, 'host').attachShadow({ mode: 'open' }).appendChild(inner);
  assert.deepEqual(helpers.isAccTreeEligible(inner).reasons, ['detailsClosed']);

  byId(document, 'outerHost').attachShadow({ mode: 'open' }).innerHTML =
    '<details><summary>S</summary><slot></slot></details>';
  assert.deepEqual(helpers.isAccTreeEligible(byId(document, 'slotted')).reasons, ['detailsClosed']);
});

test('isAccTreeEligible: [inert] on an ancestor blocks descendants', () => {
  const { helpers, document } = helpersFor('<div id="wrap" inert><button id="b">x</button></div>');
  const r = helpers.isAccTreeEligible(byId(document, 'b'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['inert']);
});

// <area>/<map> generate no box, so a real browser's image-map hit-testing
// sits outside the pipeline hidden/display:none/inert operate on --
// verified against Chromium and Firefox: none of the three remove the area
// from the tab order when applied to the area or its map directly. Only
// the same mechanisms on a genuine ancestor of the <img>+<map> pairing do
// (see the "inert wrapper" rule-level tests in area-alt-present.test.js).

test('isAccTreeEligible: inert on an <area> itself does not block it (non-rendered element)', () => {
  const { helpers, document } = helpersFor(
    '<map name="m"><area id="a" inert shape="rect" coords="0,0,10,10" href="/x"></map>' +
      '<img usemap="#m" src="i.png">'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'a'));
  assert.equal(r.eligible, true);
});

test("isAccTreeEligible: inert on an <area>'s <map> does not block the area either", () => {
  const { helpers, document } = helpersFor(
    '<map name="m" inert><area id="a" shape="rect" coords="0,0,10,10" href="/x"></map>' +
      '<img usemap="#m" src="i.png">'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'a'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: hidden attribute on an <area> itself does not block it', () => {
  const { helpers, document } = helpersFor(
    '<map name="m"><area id="a" hidden shape="rect" coords="0,0,10,10" href="/x"></map>' +
      '<img usemap="#m" src="i.png">'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'a'));
  assert.equal(r.eligible, true);
});

test("isAccTreeEligible: display:none on an <area>'s <map> does not block the area", () => {
  const { helpers, document } = helpersFor(
    '<map name="m" style="display:none"><area id="a" shape="rect" coords="0,0,10,10" href="/x"></map>' +
      '<img usemap="#m" src="i.png">'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'a'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: display:none on an ancestor blocks the whole subtree', () => {
  const { helpers, document } = helpersFor(
    '<div id="wrap" style="display:none"><span id="s">x</span></div>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 's'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['displayNone']);
});

test('isAccTreeEligible: visibility:hidden on the node itself blocks it', () => {
  const { helpers, document } = helpersFor('<span id="s" style="visibility:hidden">x</span>');
  const r = helpers.isAccTreeEligible(byId(document, 's'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['visibilityHidden']);
});

test('isAccTreeEligible: visibility:visible on a descendant re-renders it under a visibility:hidden ancestor (visibility is invertible, unlike display)', () => {
  const { helpers, document } = helpersFor(
    '<div style="visibility:hidden"><span id="s" style="visibility:visible">x</span></div>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 's'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: content-visibility:hidden on an ancestor blocks the whole subtree', () => {
  const { helpers, document } = helpersFor(
    '<div id="wrap" style="content-visibility:hidden"><span id="s">x</span></div>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 's'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['contentVisibilityHidden']);
});

test('isAccTreeEligible: content-visibility:hidden on the element ITSELF does not block it (it skips the contents, not the element carrying it)', () => {
  const { helpers, document } = helpersFor(
    '<button id="b" style="content-visibility:hidden">Save</button>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'b'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: content-visibility:auto does not block -- it defers rendering off-screen, it does not hide', () => {
  const { helpers, document } = helpersFor(
    '<div style="content-visibility:auto"><span id="s">x</span></div>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 's'));
  assert.equal(r.eligible, true);
});

test('isAccTreeEligible: the self exemption for content-visibility:hidden does not leak into the shared ancestor cache, in either call order', () => {
  // The blocker cache is keyed by ancestor and shared by every node that
  // walks through it, so it has to keep meaning "this element hides its
  // descendants" whichever node asked first.
  const markup = '<div id="wrap" style="content-visibility:hidden"><span id="s">x</span></div>';

  const a = helpersFor(markup);
  assert.equal(a.helpers.isAccTreeEligible(byId(a.document, 'wrap')).eligible, true);
  assert.equal(a.helpers.isAccTreeEligible(byId(a.document, 's')).eligible, false);

  const b = helpersFor(markup);
  assert.equal(b.helpers.isAccTreeEligible(byId(b.document, 's')).eligible, false);
  assert.equal(b.helpers.isAccTreeEligible(byId(b.document, 'wrap')).eligible, true);
});

test('isAccTreeEligible: aria-hidden="true" blocks by default', () => {
  const { helpers, document } = helpersFor('<div id="d" aria-hidden="true">x</div>');
  const r = helpers.isAccTreeEligible(byId(document, 'd'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['ariaHidden']);
});

test('isAccTreeEligible: aria-hidden is overridden when the node is referenced by a visible aria-labelledby elsewhere', () => {
  const { helpers, document } = helpersFor(
    '<span id="hidden-heading" aria-hidden="true">Product</span><h2 aria-labelledby="hidden-heading"></h2>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'hidden-heading'));
  assert.equal(r.eligible, true);
  assert.deepEqual(r.reasons, ['ariaHiddenOverriddenIdref']);
});

test('isAccTreeEligible: aria-hidden with an explicit non-negative tabindex is overridden (still reachable by keyboard)', () => {
  const { helpers, document } = helpersFor('<div id="d" aria-hidden="true" tabindex="0">x</div>');
  const r = helpers.isAccTreeEligible(byId(document, 'd'));
  assert.equal(r.eligible, true);
  assert.deepEqual(r.reasons, ['ariaHiddenOverriddenTabbable']);
});

test('isAccTreeEligible: aria-hidden with an explicit NEGATIVE tabindex (programmatic-only focus) is NOT overridden', () => {
  const { helpers, document } = helpersFor('<div id="d" aria-hidden="true" tabindex="-1">x</div>');
  const r = helpers.isAccTreeEligible(byId(document, 'd'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['ariaHiddenProgrammaticFocusExcluded']);
});

test('isAccTreeEligible: aria-hidden on a natively-focusable <button> with no explicit tabindex is still overridden (real anti-pattern aria-hidden-focus.js targets)', () => {
  const { helpers, document } = helpersFor('<button id="b" aria-hidden="true">x</button>');
  const r = helpers.isAccTreeEligible(byId(document, 'b'));
  assert.equal(r.eligible, true);
  assert.deepEqual(r.reasons, ['ariaHiddenOverriddenTabbable']);
});

test('isAccTreeEligible: aria-hidden on a disabled <button> is NOT overridden (disabled removes native tabbability)', () => {
  const { helpers, document } = helpersFor('<button id="b" aria-hidden="true" disabled>x</button>');
  const r = helpers.isAccTreeEligible(byId(document, 'b'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['ariaHidden']);
});

test('isAccTreeEligible: input[type=hidden] is excluded as a structural blocker before aria-hidden is even considered', () => {
  const { helpers, document } = helpersFor('<input id="h" type="hidden" aria-hidden="true">');
  const r = helpers.isAccTreeEligible(byId(document, 'h'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['inputHidden']);
});

test('isAccTreeEligible: a non-element (e.g. a text node) is ineligible', () => {
  const { helpers, document } = helpersFor('<div id="d">text</div>');
  const textNode = byId(document, 'd').firstChild;
  const r = helpers.isAccTreeEligible(textNode);
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['notElement']);
});

test('isAccTreeEligible: repeated calls on the same node hit the per-scope cache and return an equivalent (but distinct) result object', () => {
  const { helpers, document } = helpersFor('<div id="d" aria-hidden="true">x</div>');
  const node = byId(document, 'd');
  const first = helpers.isAccTreeEligible(node);
  const second = helpers.isAccTreeEligible(node);
  assert.deepEqual(first, second);
  assert.notStrictEqual(
    first.reasons,
    second.reasons,
    'cached reasons array must be cloned, not shared, to prevent caller mutation from corrupting the cache'
  );
});

test('isAccTreeEligible: aria-hidden on an <area> that is part of a USED image map (referenced by an <img usemap>) is overridden even without an explicit tabindex', () => {
  const { helpers, document } = helpersFor(
    '<map name="m"><area id="a" aria-hidden="true" shape="rect" coords="0,0,10,10" href="/x"></map>' +
      '<img usemap="#m" src="i.png">'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'a'));
  assert.equal(r.eligible, true);
  assert.deepEqual(r.reasons, ['ariaHiddenOverriddenTabbable']);
});

test('isAccTreeEligible: aria-hidden on an <area> whose map is NOT referenced by any <img usemap> is NOT overridden (the map is unused)', () => {
  const { helpers, document } = helpersFor(
    '<map name="unused"><area id="a" aria-hidden="true" shape="rect" coords="0,0,10,10" href="/x"></map>'
  );
  const r = helpers.isAccTreeEligible(byId(document, 'a'));
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['ariaHidden']);
});

test('isAccTreeEligible: aria-hidden on <select>/<textarea> (native form controls) is overridden with no explicit tabindex needed', () => {
  const { helpers, document } = helpersFor(
    '<select id="sel" aria-hidden="true"><option>a</option></select>' +
      '<textarea id="ta" aria-hidden="true"></textarea>'
  );
  assert.deepEqual(helpers.isAccTreeEligible(byId(document, 'sel')).reasons, [
    'ariaHiddenOverriddenTabbable'
  ]);
  assert.deepEqual(helpers.isAccTreeEligible(byId(document, 'ta')).reasons, [
    'ariaHiddenOverriddenTabbable'
  ]);
});

test('isAccTreeEligible: aria-hidden on an <a> WITH an href is overridden; on an <a> WITHOUT an href it is NOT (mirrors real tab-order behavior)', () => {
  const { helpers, document } = helpersFor(
    '<a id="withHref" aria-hidden="true" href="/x">x</a>' +
      '<a id="noHref" aria-hidden="true">x</a>'
  );
  const withHref = helpers.isAccTreeEligible(byId(document, 'withHref'));
  assert.equal(withHref.eligible, true);
  assert.deepEqual(withHref.reasons, ['ariaHiddenOverriddenTabbable']);

  const noHref = helpers.isAccTreeEligible(byId(document, 'noHref'));
  assert.equal(noHref.eligible, false);
  assert.deepEqual(noHref.reasons, ['ariaHidden']);
});

// jsdom can't open a modal dialog (no showModal()), so an open <dialog> with
// aria-modal="true" is not modal there, as in a browser. With
// engineOptions.assumeModal it stands in for one opened with showModal(), in
// a shadow root as in the document (modal-dialog-chromium.test.js has the
// browser's own). ASSUME passes that option to the helpers.
const ASSUME = { assumeModal: true };

test('an open <dialog aria-modal="true"> is not modal under jsdom: nothing is inert behind it, and all of it takes focus', () => {
  const { helpers, document } = helpersFor(
    '<a id="outside" href="/">Background</a>' +
      '<dialog id="dlg" open aria-modal="true"><button id="inside">OK</button></dialog>'
  );
  assert.equal(helpers.isModalDialogOpen(), false);
  assert.deepEqual(helpers.getOpenModalDialogs(), []);
  for (const id of ['outside', 'inside']) {
    assert.equal(helpers.isModalInert(byId(document, id)), false, id);
    assert.equal(helpers.isAccTreeEligible(byId(document, id)).eligible, true, id);
    assert.equal(helpers.getFocusableInfo(byId(document, id)).tabbable, true, id);
  }
});

test('isModalInert and getFocusableInfo: behind an open modal dialog, nothing takes focus; in it, and around it, as before', () => {
  const { helpers, document } = helpersFor(
    '<a id="outside" href="/">Background</a><div id="tab" tabindex="0">Tab stop</div>' +
      '<div id="wrapper" tabindex="-1"><dialog id="dlg" open aria-modal="true"><button id="inside">OK</button></dialog></div>',
    ASSUME
  );
  for (const id of ['outside', 'tab']) {
    const el = byId(document, id);
    assert.equal(helpers.isModalInert(el), true, id);
    assert.deepEqual(
      helpers.getFocusableInfo(el),
      { focusable: false, tabbable: false, mechanism: 'none', flags: ['modalInert'] },
      id
    );
  }
  for (const id of ['inside', 'dlg', 'wrapper']) {
    assert.equal(helpers.isModalInert(byId(document, id)), false, id);
  }
  assert.equal(helpers.isModalInert(document.body), false);
  assert.equal(helpers.isModalInert(document.createTextNode('x')), false);
  assert.equal(helpers.getFocusableInfo(byId(document, 'inside')).tabbable, true);
  assert.equal(helpers.getFocusableInfo(byId(document, 'wrapper')).focusable, true);
});

test('isAccTreeEligible: content outside an open, aria-modal dialog is ineligible ("modalInert"); content inside it stays eligible', () => {
  const { helpers, document } = helpersFor(
    '<div id="outside">Background</div>' +
      '<dialog id="dlg" open aria-modal="true"><p id="inside">Dialog content</p></dialog>',
    ASSUME
  );
  const outside = helpers.isAccTreeEligible(byId(document, 'outside'));
  assert.equal(outside.eligible, false);
  assert.deepEqual(outside.reasons, ['modalInert']);

  const inside = helpers.isAccTreeEligible(byId(document, 'inside'));
  assert.equal(inside.eligible, true);
});

test('isAccTreeEligible: an element that contains an open modal dialog (body, a wrapper) stays eligible; it is not what assistive technology is denied', () => {
  const { helpers, document } = helpersFor(
    '<div id="outside">Background</div>' +
      '<div id="wrapper"><dialog id="dlg" open aria-modal="true"><p id="inside">Dialog</p></dialog></div>',
    ASSUME
  );
  assert.equal(helpers.isAccTreeEligible(document.body).eligible, true);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'wrapper')).eligible, true);
  assert.deepEqual(helpers.isAccTreeEligible(byId(document, 'outside')).reasons, ['modalInert']);
});

test('isAccTreeEligible: content of a shadow root inside an open modal dialog is inside it', () => {
  const { helpers, document } = helpersFor(
    '<dialog id="dlg" open aria-modal="true"><div id="host"></div></dialog><p id="outside">x</p>',
    ASSUME
  );
  const root = byId(document, 'host').attachShadow({ mode: 'open' });
  root.innerHTML = '<span id="shadowed">In the dialog</span>';
  assert.equal(helpers.isAccTreeEligible(root.getElementById('shadowed')).eligible, true);
  assert.deepEqual(helpers.isAccTreeEligible(byId(document, 'outside')).reasons, ['modalInert']);
});

test('isModalDialogOpen: true only while an open modal dialog is in the document', () => {
  assert.equal(
    helpersFor('<dialog open aria-modal="true">x</dialog>', ASSUME).helpers.isModalDialogOpen(),
    true
  );
  assert.equal(helpersFor('<dialog open>x</dialog>', ASSUME).helpers.isModalDialogOpen(), false);
  assert.equal(
    helpersFor('<dialog aria-modal="true">x</dialog>', ASSUME).helpers.isModalDialogOpen(),
    false
  );
  assert.equal(
    helpersFor('<dialog open aria-modal="true">x</dialog>').helpers.isModalDialogOpen(),
    false
  );
});

test('a modal dialog in an open shadow root blocks the rest of the document', () => {
  const { helpers, document } = helpersFor(
    '<p id="outside">Background</p><div id="wrapper"><div id="host"><span id="slotted">Slotted</span></div></div>',
    ASSUME
  );
  const outer = byId(document, 'host').attachShadow({ mode: 'open' });
  outer.innerHTML = '<div id="inner"></div><slot></slot><p id="beside">Beside</p>';
  // Nested: a shadow root inside a shadow root.
  const inner = outer.getElementById('inner').attachShadow({ mode: 'open' });
  inner.innerHTML =
    '<dialog id="dlg" open aria-modal="true"><p id="inside">Dialog</p><slot></slot></dialog>';
  assert.equal(helpers.isModalDialogOpen(), true);
  assert.deepEqual(helpers.getOpenModalDialogs(), [inner.getElementById('dlg')]);
  assert.equal(helpers.isAccTreeEligible(inner.getElementById('inside')).eligible, true);
  // What contains the dialog by the flat tree is not what is denied.
  for (const el of [
    document.body,
    byId(document, 'wrapper'),
    byId(document, 'host'),
    outer.getElementById('inner')
  ]) {
    assert.equal(helpers.isAccTreeEligible(el).eligible, true, el.id || el.localName);
  }
  for (const el of [byId(document, 'outside'), outer.getElementById('beside')]) {
    assert.deepEqual(helpers.isAccTreeEligible(el).reasons, ['modalInert'], el.id);
  }
  // Slotted into the host, not into the dialog: behind it.
  assert.deepEqual(helpers.isAccTreeEligible(byId(document, 'slotted')).reasons, ['modalInert']);
});

test('a dialog in a shadow root that is not modal blocks nothing', () => {
  const { helpers, document } = helpersFor(
    '<p id="outside">Background</p><div id="host"></div>',
    ASSUME
  );
  byId(document, 'host').attachShadow({ mode: 'open' }).innerHTML =
    '<dialog open><p>Dialog</p></dialog><dialog aria-modal="true"><p>Closed</p></dialog>';
  assert.equal(helpers.isModalDialogOpen(), false);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'outside')).eligible, true);
});

test('isModalDialogOpen: a shown aria-modal role="dialog" in a shadow root counts; it blocks nothing', () => {
  const { helpers, document } = helpersFor('<p id="outside">Background</p><div id="host"></div>');
  const root = byId(document, 'host').attachShadow({ mode: 'open' });
  root.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Sign in">Dialog</div>';
  assert.equal(helpers.isModalDialogOpen(), true);
  assert.deepEqual(helpers.getOpenModalDialogs(), []);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'outside')).eligible, true);

  const hidden = helpersFor('<div id="host"></div>');
  byId(hidden.document, 'host').attachShadow({ mode: 'open' }).innerHTML =
    '<div role="dialog" aria-modal="true" hidden>Dialog</div>';
  assert.equal(hidden.helpers.isModalDialogOpen(), false);
});

// ===== isDomVisibleEligible =====

test('isDomVisibleEligible: display:none ancestor blocks (styleOnly, the default mode)', () => {
  const { helpers, document } = helpersFor('<div style="display:none"><span id="s">x</span></div>');
  const r = helpers.isDomVisibleEligible(byId(document, 's'), {}, {});
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['displayNone']);
});

test('isDomVisibleEligible: content-visibility:hidden on an ancestor blocks', () => {
  const { helpers, document } = helpersFor(
    '<div style="content-visibility:hidden"><span id="s">x</span></div>'
  );
  const r = helpers.isDomVisibleEligible(byId(document, 's'), {}, {});
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['contentVisibilityHidden']);
});

test('isDomVisibleEligible: visibility:hidden on the node itself blocks, checked before the opacity chain', () => {
  const { helpers, document } = helpersFor(
    '<span id="s" style="visibility:hidden;opacity:1">x</span>'
  );
  const r = helpers.isDomVisibleEligible(byId(document, 's'), {}, {});
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['visibilityHidden']);
});

test('isDomVisibleEligible: opacity:0 on an ancestor blocks by default (styleOnly mode)', () => {
  const { helpers, document } = helpersFor('<div style="opacity:0"><span id="s">x</span></div>');
  const r = helpers.isDomVisibleEligible(byId(document, 's'), {}, {});
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['opacityZero']);
});

test('isDomVisibleEligible: opts.ignoreOpacity keeps an opacity:0 element in-scope (used by callers like aria-hidden-focus)', () => {
  const { helpers, document } = helpersFor('<div style="opacity:0"><span id="s">x</span></div>');
  const r = helpers.isDomVisibleEligible(
    byId(document, 's'),
    {},
    { ignoreOpacity: true, disableGeometry: true }
  );
  assert.equal(r.eligible, true);
});

test('isDomVisibleEligible: multiplied opacity across ancestors (e.g. 0.5 * 0.5) still blocks once the product rounds to zero-equivalent', () => {
  const { helpers, document } = helpersFor(
    '<div style="opacity:0.001"><div style="opacity:0.001"><span id="s">x</span></div></div>'
  );
  const r = helpers.isDomVisibleEligible(byId(document, 's'), {}, {});
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['opacityZero']);
});

test('isDomVisibleEligible: pointer-events:none on an ancestor blocks only in pointer visibilityMode', () => {
  const { helpers, document } = helpersFor(
    '<div style="pointer-events:none"><span id="s">x</span></div>'
  );
  const stylePointer = helpers.isDomVisibleEligible(
    byId(document, 's'),
    {},
    { visibilityMode: 'pointer', disableGeometry: true }
  );
  assert.equal(stylePointer.eligible, false);
  assert.deepEqual(stylePointer.reasons, ['pointerEventsNone']);

  const styleOnly = helpers.isDomVisibleEligible(byId(document, 's'), {}, {});
  assert.equal(styleOnly.eligible, true);
});

test('isDomVisibleEligible: a zero-sized element with no client rects is ineligible in styleAndGeometry mode', () => {
  const { helpers, document } = helpersFor(
    '<span id="s" style="width:0;height:0;display:inline-block"></span>'
  );
  const r = helpers.isDomVisibleEligible(
    byId(document, 's'),
    {},
    { visibilityMode: 'styleAndGeometry' }
  );
  assert.equal(r.eligible, false);
  assert.ok(r.reasons.includes('noClientRects'));
});

test('isDomVisibleEligible: geometry checks are skipped entirely with opts.disableGeometry, regardless of visibilityMode', () => {
  const { helpers, document } = helpersFor(
    '<span id="s" style="width:0;height:0;display:inline-block"></span>'
  );
  const r = helpers.isDomVisibleEligible(
    byId(document, 's'),
    {},
    { visibilityMode: 'styleAndGeometry', disableGeometry: true }
  );
  assert.equal(r.eligible, true);
});

test('isDomVisibleEligible: a non-element returns eligible:false, reasons:["notElement"]', () => {
  const { helpers } = helpersFor('<div></div>');
  const r = helpers.isDomVisibleEligible(null, {}, {});
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['notElement']);
});

test('isDomVisibleEligible: input[type=hidden] as an ANCESTOR (not just the target itself) is a structural blocker', () => {
  const { helpers, document } = helpersFor('<input id="h" type="hidden">');
  const hidden = byId(document, 'h');
  const span = document.createElement('span');
  span.id = 's';
  span.textContent = 'nested via DOM API';
  // <input> can't hold parsed HTML children, but real scripts do append
  // nodes into it via the DOM API; the structural-blocker walk must still
  // catch this the same way it does for hiddenAttr/template/script ancestors.
  hidden.appendChild(span);
  const r = helpers.isDomVisibleEligible(span, {}, {});
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['inputHidden']);
});

test('isDomVisibleEligible: visibility:hidden on an ANCESTOR is recorded but does not short-circuit the walk -- a descendant that overrides back to visible (inheriting "visible" itself) stays eligible', () => {
  const { helpers, document } = helpersFor(
    '<div style="visibility:hidden"><div style="visibility:visible"><span id="s">x</span></div></div>'
  );
  const r = helpers.isDomVisibleEligible(byId(document, 's'), {}, {});
  assert.equal(r.eligible, true);
});

test('isDomVisibleEligible: repeated calls on the same node (same mode) hit the per-scope/per-mode cache and return an equivalent result', () => {
  const { helpers, document } = helpersFor('<div style="opacity:0"><span id="s">x</span></div>');
  const node = byId(document, 's');
  const first = helpers.isDomVisibleEligible(node, {}, {});
  const second = helpers.isDomVisibleEligible(node, {}, {});
  assert.deepEqual(first, second);
  assert.notStrictEqual(first.reasons, second.reasons);
});

// ===== getVisibilityHintsInfo =====

test('getVisibilityHintsInfo: opacity:0 produces the "opacityZero" hint and reports the numeric opacity metric', () => {
  const { helpers, document } = helpersFor('<div id="d" style="opacity:0"></div>');
  const info = helpers.getVisibilityHintsInfo(byId(document, 'd'), {}, {});
  assert.ok(info.hints.includes('opacityZero'));
  assert.equal(info.metrics.opacity, 0);
});

test('getVisibilityHintsInfo: the classic visually-hidden clip-rect(0,0,0,0) pattern produces the "clipped" hint', () => {
  const { helpers, document } = helpersFor(
    '<div id="d" style="position:absolute;clip:rect(0,0,0,0)"></div>'
  );
  const info = helpers.getVisibilityHintsInfo(byId(document, 'd'), {}, {});
  assert.ok(info.hints.includes('clipped'));
});

test('getVisibilityHintsInfo: clip-path:inset(50%) produces the "clipped" hint', () => {
  const { helpers, document } = helpersFor('<div id="d" style="clip-path:inset(50%)"></div>');
  const info = helpers.getVisibilityHintsInfo(byId(document, 'd'), {}, {});
  assert.ok(info.hints.includes('clipped'));
});

test('getVisibilityHintsInfo: zero width/height combined with overflow:hidden produces "zeroSizeOverflowHidden"', () => {
  const { helpers, document } = helpersFor(
    '<div id="d" style="width:0px;height:0px;overflow:hidden"></div>'
  );
  const info = helpers.getVisibilityHintsInfo(byId(document, 'd'), {}, {});
  assert.ok(info.hints.includes('zeroSizeOverflowHidden'));
});

test('getVisibilityHintsInfo: an ordinary visible element produces no hints', () => {
  const { helpers, document } = helpersFor('<div id="d">Visible text</div>');
  const info = helpers.getVisibilityHintsInfo(byId(document, 'd'), {}, {});
  assert.deepEqual(info.hints, []);
});

test('getVisibilityHintsInfo: a non-element returns empty hints/metrics and flags "notElement"', () => {
  const { helpers } = helpersFor('<div></div>');
  const info = helpers.getVisibilityHintsInfo(null, {}, {});
  assert.deepEqual(info.hints, []);
  assert.ok(info.flags.includes('notElement'));
});

test('getVisibilityHintsInfo: repeated calls on the same element hit the per-element cache and return an equivalent (but distinct) result object', () => {
  const { helpers, document } = helpersFor('<div id="d" style="opacity:0"></div>');
  const node = byId(document, 'd');
  const first = helpers.getVisibilityHintsInfo(node, {}, {});
  const second = helpers.getVisibilityHintsInfo(node, {}, {});
  assert.deepEqual(first, second);
  assert.notStrictEqual(
    first.hints,
    second.hints,
    'cached hints array must be cloned, not shared, to prevent caller mutation from corrupting the cache'
  );
});

// ===== getRoleInfo (implicit role mapping not already covered elsewhere) =====

test('getRoleInfo: input[type=button|submit|reset|image] all map to the implicit "button" role', () => {
  const { helpers, document } = helpersFor(
    '<input id="b1" type="button"><input id="b2" type="submit">' +
      '<input id="b3" type="reset"><input id="b4" type="image">'
  );
  for (const id of ['b1', 'b2', 'b3', 'b4']) {
    assert.equal(helpers.getRoleInfo(byId(document, id), {}).role, 'button');
  }
});

test('getRoleInfo: a plain text input (default type, and an explicit non-special type like email) maps to the implicit "textbox" role', () => {
  const { helpers, document } = helpersFor('<input id="a"><input id="b" type="email">');
  assert.equal(helpers.getRoleInfo(byId(document, 'a'), {}).role, 'textbox');
  assert.equal(helpers.getRoleInfo(byId(document, 'b'), {}).role, 'textbox');
});

// HTML-AAM: number is a spinbutton, a text-like input with a datalist a
// combobox, search a searchbox, and the password, date, time, color and
// file inputs have no ARIA role.
test('getRoleInfo: the implicit role of an input follows its type, as HTML-AAM maps it', () => {
  const cases = {
    number: 'spinbutton',
    search: 'searchbox',
    tel: 'textbox',
    url: 'textbox',
    unknown: 'textbox',
    withList: 'combobox',
    searchList: 'combobox',
    listMissing: 'textbox',
    passwordList: '',
    password: '',
    date: '',
    time: '',
    'datetime-local': '',
    month: '',
    week: '',
    color: '',
    file: '',
    hidden: ''
  };
  const { helpers, document } = helpersFor(
    '<input id="number" type="number"><input id="search" type="search">' +
      '<input id="tel" type="tel"><input id="url" type="url"><input id="unknown" type="foo">' +
      '<input id="withList" list="dl"><input id="searchList" type="search" list="dl">' +
      '<input id="listMissing" list="nope"><input id="passwordList" type="password" list="dl">' +
      '<input id="password" type="password"><input id="date" type="date">' +
      '<input id="time" type="time"><input id="datetime-local" type="datetime-local">' +
      '<input id="month" type="month"><input id="week" type="week">' +
      '<input id="color" type="color"><input id="file" type="file"><input id="hidden" type="hidden">' +
      '<datalist id="dl"><option>a</option></datalist>'
  );
  for (const [id, role] of Object.entries(cases)) {
    assert.equal(helpers.getRoleInfo(byId(document, id), {}).role, role, id);
  }
});

test('getTableCellRole: a <td> is a cell in a table, a gridcell in a grid, and has no role in a presentational table', () => {
  const { helpers, document } = helpersFor(
    '<table><tr><td id="c">1</td></tr></table>' +
      '<table role="grid"><tbody><tr><td id="g">1</td></tr></tbody></table>' +
      '<table role="treegrid"><tr><td id="t">1</td></tr></table>' +
      '<table role="presentation"><tr><td id="p">1</td></tr></table>' +
      '<table role="list"><tr><td id="l">1</td></tr></table>' +
      '<table role="grid"><tr><td><table><tr><td id="n">1</td></tr></table></td></tr></table>' +
      '<td id="loose">1</td><div id="d"></div>'
  );
  const cell = (id) => helpers.aria.getTableCellRole(byId(document, id));
  assert.equal(cell('c'), 'cell');
  assert.equal(cell('g'), 'gridcell');
  assert.equal(cell('t'), 'gridcell');
  assert.equal(cell('p'), '');
  assert.equal(cell('l'), '');
  assert.equal(cell('n'), 'cell');
  assert.equal(cell('d'), '');
});

// ===== getFocusableInfo (native-focusability branches not already covered elsewhere) =====

test('getFocusableInfo: a plain text <input> (default type, no explicit tabindex) is focusable via the native mechanism', () => {
  const { helpers, document } = helpersFor('<input id="a">');
  const info = helpers.getFocusableInfo(byId(document, 'a'), {});
  assert.equal(info.focusable, true);
  assert.equal(info.tabbable, true);
  assert.equal(info.mechanism, 'native');
});

test('getFocusableInfo: contenteditable (no explicit value, and explicitly "true") is natively focusable; contenteditable="false" is not', () => {
  const { helpers, document } = helpersFor(
    '<div id="a" contenteditable>x</div>' +
      '<div id="b" contenteditable="true">x</div>' +
      '<div id="c" contenteditable="false">x</div>'
  );
  assert.equal(helpers.getFocusableInfo(byId(document, 'a'), {}).focusable, true);
  assert.equal(helpers.getFocusableInfo(byId(document, 'b'), {}).focusable, true);
  assert.equal(helpers.getFocusableInfo(byId(document, 'c'), {}).focusable, false);
});

test('getFocusableInfo: repeated calls on the same element hit the per-element focusability cache and return an equivalent result', () => {
  const { helpers, document } = helpersFor('<button id="b">x</button>');
  const node = byId(document, 'b');
  const first = helpers.getFocusableInfo(node, {});
  const second = helpers.getFocusableInfo(node, {});
  assert.deepEqual(first, second);
});

// ===== isExcluded / queryAll: malformed selectors must degrade gracefully =====

test('isExcluded: a malformed exclude selector does not throw and simply fails to match', () => {
  const { helpers, document } = helpersFor('<div id="d"></div>', {
    excludeSelectors: ['[[[not-a-selector']
  });
  const target = byId(document, 'd');
  assert.doesNotThrow(() => helpers.isExcluded(target));
  assert.equal(helpers.isExcluded(target), false);
});

test('queryAll: a malformed selector does not throw and simply returns no matches', () => {
  const { helpers } = helpersFor('<div id="d"></div>');
  assert.doesNotThrow(() => helpers.queryAll('[[[not-a-selector'));
  assert.deepEqual(helpers.queryAll('[[[not-a-selector'), []);
});

// ===== queryAllSmart: the "inert" reason is treated differently from hard-hidden reasons =====

// Inert content is left out as the page behind a modal is (#226); a rule
// about how content looks keeps it, since it is still drawn.
test('queryAllSmart: an [inert] subtree is left out by default, and kept with { inert: true }', () => {
  const { helpers, document } = helpersFor(
    '<div inert><button id="b">x</button></div><button id="out">y</button>'
  );
  assert.deepEqual(
    helpers.queryAllSmart('button').map((el) => el.id),
    ['out']
  );
  assert.deepEqual(
    helpers.queryAllSmart('button', { inert: true }).map((el) => el.id),
    ['b', 'out']
  );
  const b = document.getElementById('b');
  assert.equal(helpers.isHiddenContent(b), true);
  assert.equal(helpers.isHiddenContent(b, { inert: true }), false);
});

test('queryAllSmart: [inert] combined with a display:none ancestor is filtered out (the display:none is a genuine hard-hidden reason)', () => {
  const { helpers } = helpersFor('<div inert style="display:none"><button id="b">x</button></div>');
  const found = helpers.queryAllSmart('button').map((el) => el.id);
  assert.deepEqual(found, []);
});

test('queryAllSmart: content inside a content-visibility:hidden ancestor is filtered out, while the element carrying the declaration stays', () => {
  const { helpers } = helpersFor(
    '<div style="content-visibility:hidden"><button id="inside">x</button></div>' +
      '<button id="carrier" style="content-visibility:hidden">Save</button>'
  );
  const found = helpers.queryAllSmart('button').map((el) => el.id);
  assert.deepEqual(found, ['carrier']);
});

test('isHiddenContent: true for what queryAllSmart leaves out, false under includeHiddenElements', () => {
  const html =
    '<details><summary id="sum">S</summary><a id="in" href="#a">x</a></details>' +
    '<div hidden="until-found"><a id="found" href="#b">y</a></div><a id="shown" href="#c">z</a>';
  const { helpers, document } = helpersFor(html);
  assert.deepEqual(
    ['sum', 'in', 'found', 'shown'].map((id) => helpers.isHiddenContent(byId(document, id))),
    [false, true, true, false]
  );
  const all = helpersFor(html, { includeHiddenElements: true });
  assert.equal(all.helpers.isHiddenContent(byId(all.document, 'in')), false);
});

// ===== reportOccurrence =====

test('reportOccurrence: merges the given partial occurrence data with the node reference under __node', () => {
  const { helpers, document } = helpersFor('<div id="d"></div>');
  const node = byId(document, 'd');
  const occ = helpers.reportOccurrence(node, { selector: '#d', html: '<div id="d"></div>' });
  assert.equal(occ.__node, node);
  assert.equal(occ.selector, '#d');
  assert.equal(occ.html, '<div id="d"></div>');
});

test('reportOccurrence: a missing/null partial still produces a valid occurrence shape with __node set', () => {
  const { helpers, document } = helpersFor('<div id="d"></div>');
  const node = byId(document, 'd');
  assert.deepEqual(helpers.reportOccurrence(node, null), { __node: node });
  assert.deepEqual(helpers.reportOccurrence(node, undefined), { __node: node });
});

test('reportOccurrence: an array is not treated as a spreadable partial (guards against Array.isArray edge case), and a null node is preserved as null', () => {
  const { helpers } = helpersFor('<div></div>');
  const occ = helpers.reportOccurrence(null, [1, 2, 3]);
  assert.deepEqual(occ, { __node: null });
});

// ===== getLabelMethod / getLabelStrength =====
// hasLabelAssociation itself is an internal (unexported) primitive backing
// getLabelMethod's "label" result -- exercised here through that public
// surface rather than directly.

test('getLabelMethod: a wrapping <label> with real text resolves to method "label"; no association at all resolves to "none"', () => {
  const { helpers, document } = helpersFor('<label>Full name <input id="a"></label><input id="b">');
  assert.equal(helpers.getLabelMethod(byId(document, 'a'), {}).method, 'label');
  assert.equal(helpers.getLabelMethod(byId(document, 'b'), {}).method, 'none');
});

test('getLabelMethod: a structurally-associated <label> whose only content is an aria-hidden descendant does not count as method "label" (association alone isn\'t enough), so it falls through to the next mechanism', () => {
  const { helpers, document } = helpersFor(
    '<label for="a"><span aria-hidden="true">Ignored</span></label><input id="a" title="Fallback">'
  );
  const m = helpers.getLabelMethod(byId(document, 'a'), {});
  assert.equal(m.method, 'title');
});

test('getLabelMethod: prefers "label" over aria-label/title/placeholder when a real label association exists', () => {
  const { helpers, document } = helpersFor(
    '<label for="a">Real label</label><input id="a" aria-label="ARIA" title="T" placeholder="P">'
  );
  const m = helpers.getLabelMethod(byId(document, 'a'), {});
  assert.equal(m.method, 'label');
});

test('getLabelMethod: falls back through aria-labelledby > aria-label > title > placeholder in that order', () => {
  const { helpers, document } = helpersFor('<input id="a" title="T" placeholder="P">');
  assert.equal(helpers.getLabelMethod(byId(document, 'a'), {}).method, 'title');

  const { helpers: h2, document: d2 } = helpersFor('<input id="a" placeholder="P">');
  assert.equal(h2.getLabelMethod(byId(d2, 'a'), {}).method, 'placeholder');

  const { helpers: h3, document: d3 } = helpersFor('<input id="a" aria-label="ARIA" title="T">');
  assert.equal(h3.getLabelMethod(byId(d3, 'a'), {}).method, 'aria-label');
});

test('getLabelMethod: placeholder is ignored on non-text input types (e.g. checkbox)', () => {
  const { helpers, document } = helpersFor('<input id="a" type="checkbox" placeholder="P">');
  const m = helpers.getLabelMethod(byId(document, 'a'), {});
  assert.equal(m.method, 'none');
});

test('getLabelMethod: no source at all returns method "none", value null', () => {
  const { helpers, document } = helpersFor('<input id="a">');
  const m = helpers.getLabelMethod(byId(document, 'a'), {});
  assert.deepEqual(m, { method: 'none', value: null });
});

test('getLabelStrength: strong for label/aria-labelledby, medium for aria-label, weak for title/placeholder, none otherwise', () => {
  const { helpers } = helpersFor('<div></div>');
  assert.equal(helpers.getLabelStrength('label'), 'strong');
  assert.equal(helpers.getLabelStrength('aria-labelledby'), 'strong');
  assert.equal(helpers.getLabelStrength('aria-label'), 'medium');
  assert.equal(helpers.getLabelStrength('title'), 'weak');
  assert.equal(helpers.getLabelStrength('placeholder'), 'weak');
  assert.equal(helpers.getLabelStrength('none'), 'none');
});

// ===== getOuterHtmlSnippet =====

test("getOuterHtmlSnippet: returns the element's outerHTML verbatim when short", () => {
  const { helpers, document } = helpersFor('<div id="d" class="x">hi</div>');
  const snippet = helpers.getOuterHtmlSnippet(byId(document, 'd'));
  assert.equal(snippet, '<div id="d" class="x">hi</div>');
});

test('getOuterHtmlSnippet: truncates very long markup to 2000 chars plus an ellipsis', () => {
  const { helpers, document } = helpersFor(`<div id="d">${'x'.repeat(3000)}</div>`);
  const snippet = helpers.getOuterHtmlSnippet(byId(document, 'd'));
  assert.equal(snippet.length, 2001);
  assert.ok(snippet.endsWith('…'));
});

test('getOuterHtmlSnippet: a non-object input returns an empty string rather than throwing', () => {
  const { helpers } = helpersFor('<div></div>');
  assert.equal(helpers.getOuterHtmlSnippet(null), '');
  assert.equal(helpers.getOuterHtmlSnippet(undefined), '');
});

// isWholeDocumentScope is already covered end-to-end by tests/core/fragment-scan.test.js.

// An element that labels or describes itself, or two that label each other,
// made the ID-reference exception ask about the element it was deciding, and
// the recursion overflowed the stack. A reference whose own answer waits on
// the element being decided doesn't make it visible.
test('isAccTreeEligible: aria-hidden ID references that come back to the element end, not overflow', () => {
  const eligibility = (html, id) => {
    const { helpers, document } = helpersFor(html);
    return helpers.isAccTreeEligible(byId(document, id));
  };
  // Hidden, as without the reference.
  for (const [html, id] of [
    ['<div id="x" aria-hidden="true" aria-labelledby="x">Hi</div>', 'x'],
    [
      '<div aria-hidden="true"><span id="a" aria-labelledby="b">A</span><span id="b" aria-labelledby="a">B</span></div>',
      'a'
    ]
  ]) {
    const r = eligibility(html, id);
    assert.equal(r.eligible, false, html);
    assert.deepEqual(r.reasons.slice(0, 1), ['ariaHidden'], html);
  }
  // A button stays reachable by keyboard, with or without the reference.
  assert.deepEqual(
    eligibility('<button id="b" aria-hidden="true" aria-describedby="b">Go</button>', 'b'),
    eligibility('<button id="b" aria-hidden="true">Go</button>', 'b')
  );
  // A visible element referring to it still makes it visible.
  assert.deepEqual(
    eligibility(
      '<span id="n" aria-hidden="true" aria-labelledby="n">Save</span><button aria-labelledby="n"></button>',
      'n'
    ).reasons,
    ['ariaHiddenOverriddenIdref']
  );
});

test('isAccTreeEligible: hidden="until-found" on an inline element hides nothing (content-visibility has no effect on an inline box)', () => {
  const { helpers, document } = helpersFor(
    '<p>Price <span hidden="until-found"><a id="in" href="#">terms</a></span></p>' +
      '<div hidden="until-found"><a id="blk" href="#">terms</a></div>' +
      '<span hidden="until-found" style="display:block"><a id="spanblk" href="#">terms</a></span>'
  );
  assert.equal(helpers.isAccTreeEligible(byId(document, 'in')).eligible, true);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'blk')).eligible, false);
  assert.equal(helpers.isAccTreeEligible(byId(document, 'spanblk')).eligible, false);
});

test('isAccTreeEligible: an answer kept for one element holds for what is inside and beside it, in either order', () => {
  const html =
    '<main id="top"><div id="clear"><b id="a">x</b><i id="b" aria-hidden="true"><u id="c">y</u></i></div>' +
    '<div id="panel" hidden="until-found"><b id="d">z</b></div>' +
    '<div id="none" style="display:none"><b id="e">w</b></div>' +
    '<div id="skipped" style="content-visibility:hidden"><b id="f">v</b></div></main>';
  const expected = {
    top: [],
    clear: [],
    a: [],
    b: ['ariaHidden'],
    c: ['ariaHidden'],
    panel: [],
    d: ['hiddenAttr'],
    none: ['displayNone'],
    e: ['displayNone'],
    skipped: [],
    f: ['contentVisibilityHidden']
  };
  const ids = Object.keys(expected);
  for (const order of [ids, ids.slice().reverse()]) {
    const { helpers, document } = helpersFor(html);
    const got = {};
    for (const id of order) got[id] = helpers.isAccTreeEligible(byId(document, id)).reasons;
    for (const id of ids) assert.deepEqual(got[id], expected[id], id);
  }
});

test('queryAllSmart: inert content is kept only for the rule that asks, whichever asks first', () => {
  for (const first of [true, false]) {
    const { helpers } = helpersFor('<div inert><b>x</b></div><div inert hidden><b>y</b></div>');
    const count = (inert) => helpers.queryAllSmart('b', { inert }).length;
    assert.equal(count(first), first ? 1 : 0);
    assert.equal(count(!first), first ? 0 : 1);
    assert.equal(count(first), first ? 1 : 0);
  }
});
