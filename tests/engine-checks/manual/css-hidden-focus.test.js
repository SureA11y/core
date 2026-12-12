'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const {
  createDom,
  runa11yCoreOnDom,
  runa11yCoreOnHtml
} = require('../../helpers/runDomRulesOnHtml.js');
const { COMPUTES_LIKE_BROWSER } = require('../../helpers/jsdom-version.js');

const RULE_ID = 'css-hidden-focus';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no focusable candidates exist`, () => {
  const html = `<!doctype html><html><body><p>Just text</p></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when focusable element is hidden via opacity:0`, () => {
  const html = `<!doctype html><html><body>
      <button id="op0" style="opacity:0">Hidden</button>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'op0'));
  assert.ok(rule.occurrences[0].summary.includes('Its opacity is 0.'));
});

test(`${RULE_ID}: cantTell when focusable element is off-screen (absolute left:-9999px)`, () => {
  const html = `<!doctype html><html><body>
      <a id="off" href="#x" style="position:absolute; left:-9999px; top:0">Off</a>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'off'));
  assert.ok(rule.occurrences[0].summary.includes('It is positioned off-screen.'));
});

test(`${RULE_ID}: cantTell when focusable element is clipped (clip rect(0,0,0,0))`, () => {
  const html = `<!doctype html><html><body>
      <button id="clip" style="position:absolute; clip: rect(0,0,0,0);">Clip</button>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'clip'));
  assert.ok(rule.occurrences[0].summary.includes('It is clipped to nothing.'));
});

test(`${RULE_ID}: cantTell via off-screen text-indent technique`, () => {
  const html = `<!doctype html><html><body>
      <a id="ti" href="#x" style="text-indent:-9999px; display:block; overflow:hidden;">Off via text-indent</a>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'ti'));
  assert.ok(rule.occurrences[0].summary.includes('It is positioned off-screen.'));
});

test(`${RULE_ID}: cantTell when multiple visibility hints apply (opacity:0 + offscreen)`, () => {
  const html = `<!doctype html><html><body>
      <a id="multi" href="#x" style="opacity:0; position:absolute; left:-9999px; top:0;">Multi</a>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(
    rule.occurrences[0].data.details.metrics.visibilityHints.join(','),
    'opacityZero,offscreen'
  );
});

test(`${RULE_ID}: redirecting hidden focus target remains cantTell and reports runtime redirect details`, () => {
  const dom = createDom(`<!doctype html><html><body>
      <button id="sentinel" style="opacity:0">Sentinel</button>
      <button id="target">Target</button>
    </body></html>`);
  dom.window.document.getElementById('sentinel').addEventListener('focus', () => {
    dom.window.setTimeout(() => {
      dom.window.document.getElementById('target').focus();
    }, 0);
  });
  const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  const occ = rule.occurrences.find(
    (o) => typeof o.html === 'string' && o.html.includes('id="sentinel"')
  );
  assert.ok(occ, 'expected occurrence for sentinel');
  assert.strictEqual(occ.data.details.reasonCode, 'cssHiddenTabbable_runtimeRedirect_needsReview');
  assert.strictEqual(occ.data.details.runtimeProbe.redirected, true);
});

test(`${RULE_ID}: the redirect finding is translated like the others`, () => {
  const dom = createDom(`<!doctype html><html><body>
      <button id="sentinel" style="opacity:0">Sentinel</button>
      <button id="target">Target</button>
    </body></html>`);
  dom.window.document.getElementById('sentinel').addEventListener('focus', () => {
    dom.window.setTimeout(() => {
      dom.window.document.getElementById('target').focus();
    }, 0);
  });
  const result = runa11yCoreOnDom(dom, {
    runOnly: [RULE_ID],
    engineOptions: { locale: 'ja' },
    entryPointParity: false
  });
  const occ = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 }).occurrences.find((o) =>
    o.html.includes('id="sentinel"')
  );
  assert.strictEqual(occ.i18n.summaryKey, 'cssHidden_focus_summary_cantTell_redirect');
  assert.match(occ.summary, /^フォーカス可能なこの <button> は目に見えませんが/);
});

test(`${RULE_ID}: hiding techniques read as sentences, never as internal codes`, () => {
  const html = `<!doctype html><html><body>
      <button id="multi" style="opacity:0; position:absolute; left:-9999px">Multi</button>
    </body></html>`;
  const summaryIn = (locale) =>
    assertRule(
      runa11yCoreOnHtml(html, { runOnly: [RULE_ID], engineOptions: { locale } }),
      RULE_ID,
      'cantTell',
      { minOccurrences: 1 }
    ).occurrences[0].summary;

  assert.strictEqual(
    summaryIn('ja'),
    'フォーカス可能なこの <button> は目に見えません。不透明度が 0 です。画面外に配置されています。'
  );
  for (const locale of ['en', 'de', 'es', 'fr', 'ja']) {
    assert.doesNotMatch(summaryIn(locale), /opacityZero|offscreen|zeroSizeOverflowHidden/, locale);
  }
});

test(`${RULE_ID}: cantTell when focusable element is clipped via clip-path:inset(50%)`, () => {
  const html = `<!doctype html><html><body>
      <button id="clippath" style="clip-path: inset(50%);">ClipPath</button>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'clippath'));
  assert.ok(rule.occurrences[0].summary.includes('It is clipped to nothing.'));
});

test(`${RULE_ID}: redirect scheduled via requestAnimationFrame is reported as a runtime redirect`, () => {
  const dom = createDom(`<!doctype html><html><body>
      <button id="sentinel-raf" style="opacity:0">Sentinel</button>
      <button id="target-raf">Target</button>
    </body></html>`);
  dom.window.document.getElementById('sentinel-raf').addEventListener('focus', () => {
    dom.window.requestAnimationFrame(() => {
      dom.window.document.getElementById('target-raf').focus();
    });
  });
  const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  const occ = rule.occurrences.find(
    (o) => typeof o.html === 'string' && o.html.includes('id="sentinel-raf"')
  );
  assert.ok(occ);
  assert.strictEqual(occ.data.details.reasonCode, 'cssHiddenTabbable_runtimeRedirect_needsReview');
});

test(`${RULE_ID}: redirect scheduled via queueMicrotask is reported as a runtime redirect`, () => {
  const dom = createDom(`<!doctype html><html><body>
      <button id="sentinel-mt" style="opacity:0">Sentinel</button>
      <button id="target-mt">Target</button>
    </body></html>`);
  dom.window.document.getElementById('sentinel-mt').addEventListener('focus', () => {
    dom.window.queueMicrotask(() => {
      dom.window.document.getElementById('target-mt').focus();
    });
  });
  const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  const occ = rule.occurrences.find(
    (o) => typeof o.html === 'string' && o.html.includes('id="sentinel-mt"')
  );
  assert.ok(occ);
  assert.strictEqual(occ.data.details.reasonCode, 'cssHiddenTabbable_runtimeRedirect_needsReview');
});

test(`${RULE_ID}: a redirect only happening after a long delay outside the observation window is NOT reported as a runtime redirect`, () => {
  const dom = createDom(`<!doctype html><html><body>
      <button id="sentinel-slow" style="opacity:0">Sentinel</button>
      <button id="target-slow">Target</button>
    </body></html>`);
  let timerId;
  dom.window.document.getElementById('sentinel-slow').addEventListener('focus', () => {
    timerId = dom.window.setTimeout(() => {
      dom.window.document.getElementById('target-slow').focus();
    }, 500);
  });
  const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  const occ = rule.occurrences.find(
    (o) => typeof o.html === 'string' && o.html.includes('id="sentinel-slow"')
  );
  assert.ok(occ);
  assert.strictEqual(occ.data.details.reasonCode, 'cssHiddenTabbable_needsFocusStateVerification');
  assert.strictEqual(occ.data.details.runtimeProbe, null);
  dom.window.clearTimeout(timerId);
});

test(`${RULE_ID}: redirect target inside a shadow root is detected (getDeepActiveElement shadow traversal)`, () => {
  const dom = createDom(`<!doctype html><html><body>
      <button id="sentinel-shadow" style="opacity:0">Sentinel</button>
      <div id="shadow-host"></div>
    </body></html>`);
  const shadowRoot = dom.window.document
    .getElementById('shadow-host')
    .attachShadow({ mode: 'open' });
  shadowRoot.innerHTML = '<button id="shadow-target">Shadow target</button>';
  dom.window.document.getElementById('sentinel-shadow').addEventListener('focus', () => {
    shadowRoot.getElementById('shadow-target').focus();
  });
  const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  const occ = rule.occurrences.find(
    (o) => typeof o.html === 'string' && o.html.includes('id="sentinel-shadow"')
  );
  assert.ok(occ);
  assert.strictEqual(occ.data.details.reasonCode, 'cssHiddenTabbable_runtimeRedirect_needsReview');
  assert.strictEqual(occ.data.details.runtimeProbe.redirectedToTag, 'button');
});

test(`${RULE_ID}: redirect is still detected when focus({preventScroll}) throws and falls back to plain focus()`, () => {
  const dom = createDom(`<!doctype html><html><body>
      <button id="sentinel-fallback" style="opacity:0">Sentinel</button>
      <button id="target-fallback">Target</button>
    </body></html>`);
  const sentinel = dom.window.document.getElementById('sentinel-fallback');
  const originalFocus = sentinel.focus.bind(sentinel);
  sentinel.focus = function (opts) {
    if (opts) throw new Error('preventScroll unsupported in this simulated environment');
    return originalFocus();
  };
  sentinel.addEventListener('focus', () => {
    dom.window.document.getElementById('target-fallback').focus();
  });
  const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
  const occ = rule.occurrences.find(
    (o) => typeof o.html === 'string' && o.html.includes('id="sentinel-fallback"')
  );
  assert.ok(occ);
  assert.strictEqual(occ.data.details.runtimeProbe.redirected, true);
});

test(`${RULE_ID}: excludes candidates that are opacity:0 AND visibility:hidden together (notApplicable: visibility:hidden wins)`, () => {
  const html = `<!doctype html><html><body>
      <button id="op_vh" style="opacity:0;visibility:hidden">OpVH</button>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fully visible tabbable button is not flagged`, () => {
  const html = `<!doctype html><html><body>
      <button id="visible">Visible</button>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: tabindex="-1" (focusable but not tabbable) is not flagged even when hidden`, () => {
  const html = `<!doctype html><html><body>
      <div id="progfocus" tabindex="-1" style="opacity:0">Programmatic focus only</div>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/css-hidden-focus-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'css-hidden-focus-all-scenarios.html'
  );
  const html = fs.readFileSync(fixturePath, 'utf8');

  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 11, maxOccurrences: 11 });

  const expectedHintsById = {
    case_opacity_zero: ['opacityZero'],
    case_offscreen: ['offscreen'],
    case_text_indent_offscreen: ['offscreen'],
    case_clipped: ['clipped'],
    case_zero_size_overflow_hidden: ['zeroSizeOverflowHidden'],
    case_multi_hint: ['opacityZero', 'offscreen'],
    case_input_offscreen: ['offscreen'],
    case_select_opacity_zero: ['opacityZero'],
    case_textarea_clipped: ['clipped'],
    case_focus_half_restored: ['offscreen'],
    case_fixed_bar_above_viewport: ['outOfReach']
  };

  for (const [id, hints] of Object.entries(expectedHintsById)) {
    const occ = rule.occurrences.find(
      (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
    );
    assert.ok(occ, `Expected occurrence for id="${id}"`);
    assert.deepStrictEqual(
      occ.data.details.metrics.visibilityHints,
      hints,
      `Expected hints for id="${id}"`
    );
  }

  const expectedNoOccIds = [
    'case_visible_button',
    'case_display_none',
    'case_visibility_hidden',
    'case_opacity_and_visibility_hidden',
    'case_hidden_attr',
    'case_tabindex_neg1',
    'case_skip_link_focus_restored',
    'case_not_focus_clip',
    'case_fixed_bar_revealed'
  ];

  // What is positioned out of view leans fail; what opacity, a clip, no
  // size or a text-indent hides doesn't.
  const leaning = {};
  for (const o of rule.occurrences) {
    const id = (/id="([^"]+)"/.exec(o.html) || [])[1];
    leaning[id] = o.lean ? o.lean.toward + ':' + o.lean.signals[0].value : null;
  }
  assert.deepStrictEqual(leaning, {
    case_opacity_zero: null,
    case_offscreen: 'fail:offscreen',
    case_text_indent_offscreen: null,
    case_clipped: null,
    case_zero_size_overflow_hidden: null,
    case_multi_hint: 'fail:offscreen',
    case_input_offscreen: 'fail:offscreen',
    case_select_opacity_zero: null,
    case_textarea_clipped: null,
    case_focus_half_restored: 'fail:offscreen',
    case_fixed_bar_above_viewport: 'fail:outOfReach'
  });

  for (const id of expectedNoOccIds) {
    assert.ok(
      !rule.occurrences.some((o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)),
      `Did not expect occurrence for id="${id}"`
    );
  }
});

function withStyle(css, body) {
  return `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`;
}

test(`${RULE_ID}: an off-screen skip link that a :focus rule brings back is not asked about`, () => {
  const html = withStyle(
    '.sr{position:absolute;left:-9999px}.sr:focus{left:0}',
    '<a class="sr" href="#m">Aller au contenu</a><main id="m">x</main>'
  );
  for (const engineOptions of [{}, { profile: 'wcag22-aa' }]) {
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID], engineOptions });
    assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: :focus-visible, :focus-within and :not(:focus) forms are recognised too`, () => {
  for (const css of [
    '.sr{position:absolute;left:-9999px}.sr:focus-visible{position:static}',
    '.sr{position:absolute;left:-9999px}.wrap:focus-within .sr{left:0}',
    '.sr:not(:focus){position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}',
    '.sr{opacity:0}.sr:focus{opacity:1}'
  ]) {
    const html = withStyle(css, '<div class="wrap"><a class="sr" href="#m">Skip</a></div>');
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

test(`${RULE_ID}: still asked about when the focus rule leaves it hidden`, () => {
  for (const [css, body] of [
    // left restored, top still off-screen
    [
      '.sr{position:absolute;left:-9999px;top:-9999px}.sr:focus{left:0}',
      '<a id="a" class="sr" href="#m">Skip</a>'
    ],
    // inline style outranks the stylesheet's focus rule
    [
      '.sr:focus{left:0}',
      '<a id="a" class="sr" style="position:absolute;left:-9999px" href="#m">Skip</a>'
    ],
    // the rule fires on another element's focus
    [
      '.sr{position:absolute;left:-9999px}.menu:focus .sr{left:0}',
      '<div class="menu" tabindex="0"><a id="a" class="sr" href="#m">Skip</a></div>'
    ]
  ]) {
    const result = runa11yCoreOnHtml(withStyle(css, body), { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
    assert.ok(hasOccurrenceForId(rule, 'a'), css);
  }
});

test(`${RULE_ID}: excludes display:none elements (notApplicable when only display:none focusables exist)`, () => {
  const html = `<!doctype html><html><body>
      <button id="dn" style="display:none">DN</button>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><body>
      <button id="i18n_en" style="opacity:0">Hidden</button>
    </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });

  assert.strictEqual(rule.title, 'Focusable elements must not be visually hidden');
  assert.strictEqual(
    rule.description,
    'Checks that keyboard-focusable elements are not visually hidden by CSS techniques that can leave them in the tab order.'
  );

  const occ = rule.occurrences[0];
  assert.ok(occ.summary.includes("This focusable <button> can't be seen"));
  assert.strictEqual(
    occ.hint,
    'Make the element visible when it can receive keyboard focus, or remove it from the tab order until it is visible.'
  );
});

test(`${RULE_ID}: i18n (fr) localized`, () => {
  const html = `<!doctype html><html><body>
      <button id="i18n_fr" style="opacity:0">Hidden</button>
    </body></html>`;

  const result = runa11yCoreOnHtml(html, {
    runOnly: [RULE_ID],
    engineOptions: { locale: 'fr' }
  });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });

  assert.strictEqual(
    rule.title,
    'Les éléments focalisables ne doivent pas être masqués visuellement'
  );
  assert.strictEqual(
    rule.description,
    'Vérifie que les éléments focalisables au clavier ne sont pas masqués visuellement par des techniques CSS pouvant les laisser dans l’ordre de tabulation.'
  );

  const occ = rule.occurrences[0];
  assert.ok(occ.summary.includes('Cet élément <button> focalisable n’est pas visible'));
  assert.strictEqual(
    occ.hint,
    'Rendez l’élément visible lorsqu’il peut recevoir le focus clavier, ou retirez-le de l’ordre de tabulation tant qu’il n’est pas visible.'
  );
});

test(`${RULE_ID}: i18n unknown locale falls back to English`, () => {
  const html = `<!doctype html><html><body>
      <button id="i18n_zz" style="opacity:0">Hidden</button>
    </body></html>`;

  const result = runa11yCoreOnHtml(html, {
    runOnly: [RULE_ID],
    engineOptions: { locale: 'zz' }
  });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });

  assert.strictEqual(rule.title, 'Focusable elements must not be visually hidden');
});

// The runtime probe focuses candidates to see whether focus is redirected.
// Whatever had focus before the scan has it again afterwards: the rules that
// run after this one, and the next scan, see the page as it was.
test(`${RULE_ID}: focus is where it was before the scan`, () => {
  const page = (extra) => `<!doctype html><html><body>
      <button id="op0" style="opacity:0">Hidden</button>
      <a id="off" href="#m" style="position:absolute;left:-9999px">Skip</a>
      ${extra}<main id="m">x</main>
    </body></html>`;

  // Nothing focused: the body has focus, and keeps it.
  let dom = createDom(page(''));
  runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  assert.strictEqual(dom.window.document.activeElement, dom.window.document.body);

  // A control focused before the scan keeps focus.
  dom = createDom(page('<input id="q">'));
  dom.window.document.getElementById('q').focus();
  runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  assert.strictEqual(dom.window.document.activeElement.id, 'q');

  // Even when the page moves focus on its own while probed.
  dom = createDom(page('<button id="target">Target</button>'));
  dom.window.document.getElementById('op0').addEventListener('focus', () => {
    dom.window.setTimeout(() => dom.window.document.getElementById('target').focus(), 0);
  });
  runa11yCoreOnDom(dom, { runOnly: [RULE_ID] });
  assert.strictEqual(dom.window.document.activeElement, dom.window.document.body);
});

// GOV.UK Frontend's skip link: `.\:focus` is a class named ":focus", set by
// script, not the pseudo-class, so the :not(:focus) rule still stops hiding
// the link when it takes focus.
test(`${RULE_ID}: an escaped \\:focus class name is not read as the :focus state`, () => {
  const html = withStyle(
    '.sr:not(:active):not(:focus):not(.\\:focus){position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important}',
    '<a class="sr" href="#m">Skip to main content</a><main id="m">x</main>'
  );
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });

  // A rule that only applies with the escaped class still hides the link
  // while focused, so it is still asked about.
  const still = withStyle(
    '.sr.\\:focus{left:-9999px}.sr{position:absolute;left:-9999px}',
    '<a id="a" class="sr" href="#m">Skip</a><main id="m">x</main>'
  );
  const rule = assertRule(runa11yCoreOnHtml(still, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1
  });
  assert.ok(hasOccurrenceForId(rule, 'a'));
});

// A link whose own styles show it can sit in a container that hides it, as
// in a closed menu moved off screen. Without a layout (jsdom), only the
// containers' computed styles say so.
test(`${RULE_ID}: a link in a container positioned off screen or clipped to nothing is asked about`, () => {
  const html = withStyle(
    '#menu{position:absolute;left:-9999px}#sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}#faded{opacity:0}',
    '<div id="menu"><ul><li><a id="off" href="/a">Account</a></li></ul></div>' +
      '<div id="sr"><a id="clip" href="/b">Basket</a></div>' +
      '<div id="faded"><a id="fade" href="/c">Faded in on scroll</a></div>'
  );
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 2,
    maxOccurrences: 2
  });
  const hintsFor = (id) =>
    rule.occurrences.find((o) => o.html.includes(`id="${id}"`)).data.details.metrics
      .visibilityHints;
  assert.deepStrictEqual(hintsFor('off'), ['outOfReach']);
  assert.deepStrictEqual(hintsFor('clip'), ['containerClipped']);
  assert.match(
    rule.occurrences.find((o) => o.html.includes('id="off"')).summary,
    /its container <div id="menu"> is positioned off screen \(left: -9999px\)/
  );
});

test(`${RULE_ID}: a container a :focus-within rule brings into view is not asked about`, () => {
  const html = withStyle(
    '#menu{position:absolute;left:-9999px}#menu:focus-within{left:0}',
    '<div id="menu"><a href="/a">Account</a></div>'
  );
  assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
});

test(`${RULE_ID}: names the container that hides the element, and its CSS`, () => {
  const html = `<!doctype html><html><head><style>
    .drawer { position: absolute; left: -9999px; }
    .sr { clip-path: inset(50%); }
  </style></head><body>
    <div class="drawer"><ul><li><a id="acct" href="/a">Account</a></li></ul></div>
    <div id="panel" class="sr"><span><button id="go">Go</button></span></div>
  </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell');
  const byId = (id) => rule.occurrences.find((o) => o.html.includes(`id="${id}"`));

  const acct = byId('acct');
  assert.strictEqual(
    acct.summary,
    'This focusable <a> can\'t be seen: its container <div class="drawer"> is positioned off screen (left: -9999px), and nothing brings it into view when the element takes focus.'
  );
  assert.strictEqual(acct.i18n.summaryKey, 'cssHidden_focus_summary_cantTell_containerOffscreen');
  assert.strictEqual(acct.i18n.params.container, '<div class="drawer">');
  assert.strictEqual(acct.data.details.hiddenByContainer, '<div class="drawer">');
  assert.strictEqual(acct.data.details.containerCss, 'left: -9999px');
  assert.strictEqual(acct.data.details.reasonCode, 'cssHiddenTabbable_needsFocusStateVerification');

  const go = byId('go');
  assert.strictEqual(go.i18n.summaryKey, 'cssHidden_focus_summary_cantTell_containerClipped');
  assert.match(
    go.summary,
    /its container <div id="panel"> is clipped to nothing \(clip-path: inset\(50%\)\)/
  );
});

// A fixed box that clips its content and whose px lengths put it wholly
// outside the viewport: off screen for good, read without layout.
const IN_BAR = '<div style="visibility:visible"><button id="in_bar">One</button></div>';
const fixedBarCase = (style, inner = IN_BAR, head = '') =>
  `<!doctype html><html><head>${head}</head><body><div class="bar" style="${style}">${inner}</div></body></html>`;

test(`${RULE_ID}: cantTell outOfReach for a visible button in a fixed 1px visibility:hidden bar above the viewport`, () => {
  const html = fixedBarCase(
    'overflow-y:hidden;position:fixed;height:1px;top:-1px;left:0;visibility:hidden'
  );
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.ok(hasOccurrenceForId(rule, 'in_bar'));
  assert.deepStrictEqual(occ.data.details.metrics.visibilityHints, ['outOfReach']);
  assert.strictEqual(occ.data.details.containerCss, 'position: fixed; top: -1px; height: 1px');
  assert.strictEqual(
    occ.summary,
    'This focusable <button> can\'t be seen: its container <div class="bar"> is positioned off screen (position: fixed; top: -1px; height: 1px), and nothing brings it into view when the element takes focus.'
  );
});

for (const [name, style] of [
  ['below the viewport', 'overflow:hidden;position:fixed;height:10px;bottom:-10px'],
  ['left of the viewport', 'overflow-x:hidden;position:fixed;width:200px;left:-200px'],
  ['right of the viewport', 'overflow:clip;position:fixed;width:50px;right:-60px'],
  [
    'above the viewport with its padding and border counted',
    'overflow:hidden;position:fixed;height:4px;padding:2px;border:1px solid;top:-10px'
  ],
  [
    'above the viewport by its margin',
    'overflow:hidden;position:fixed;height:5px;top:0;margin-top:-5px'
  ],
  [
    'above the viewport with border-box sizing',
    'overflow:hidden;position:fixed;box-sizing:border-box;height:8px;padding:3px;top:-8px'
  ],
  // jsdom 31 computes em to pixels, as a browser does.
  ...(COMPUTES_LIKE_BROWSER
    ? [['sized in em', 'overflow:hidden;position:fixed;height:1em;top:-1em']]
    : [])
]) {
  test(`${RULE_ID}: cantTell outOfReach for a button in a fixed clipping box ${name}`, () => {
    const result = runa11yCoreOnHtml(fixedBarCase(style), { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.deepStrictEqual(rule.occurrences[0].data.details.metrics.visibilityHints, [
      'outOfReach'
    ]);
  });
}

for (const [name, style, head] of [
  ['that reaches 1px into the viewport', 'overflow-y:hidden;position:fixed;height:2px;top:-1px'],
  [
    'whose padding reaches into the viewport',
    'overflow-y:hidden;position:fixed;height:1px;top:-1px;padding-bottom:10px'
  ],
  ['that does not clip its content', 'position:fixed;height:1px;top:-1px'],
  ['that clips only the other axis', 'overflow-x:hidden;position:fixed;height:1px;top:-1px'],
  ['positioned absolute, not fixed', 'overflow:hidden;position:absolute;height:1px;top:-1px'],
  ...(COMPUTES_LIKE_BROWSER
    ? []
    : [['sized in em, which needs layout', 'overflow:hidden;position:fixed;height:1em;top:-1em']]),
  [
    'brought into view by a :focus-within rule',
    '',
    '<style>.bar{overflow-y:hidden;position:fixed;height:1px;top:-1px}.bar:focus-within{top:0;height:auto}</style>'
  ]
]) {
  test(`${RULE_ID}: notApplicable for a button in a fixed box ${name}`, () => {
    const result = runa11yCoreOnHtml(fixedBarCase(style, IN_BAR, head), { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  });
}

test(`${RULE_ID}: a fixed skip link above the viewport is offscreen, and not once :focus brings it down`, () => {
  const hidden = `<!doctype html><html><body>
      <a id="skip_fixed" href="#m" style="position:fixed;top:-30px;height:20px;overflow:hidden">Skip</a>
      <main id="m"></main></body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(hidden, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.deepStrictEqual(rule.occurrences[0].data.details.metrics.visibilityHints, ['offscreen']);

  const revealed = `<!doctype html><html><head><style>
      #skip_fixed{position:fixed;top:-30px;height:20px;overflow:hidden}#skip_fixed:focus{top:0}
    </style></head><body><a id="skip_fixed" href="#m">Skip</a><main id="m"></main></body></html>`;
  assertRule(runa11yCoreOnHtml(revealed, { runOnly: [RULE_ID] }), RULE_ID, 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
});

// ===== lean =====
// A finding positioned out of view, or in a container clipped to nothing,
// leans fail; one hidden by its own opacity, clip or lack of size (a custom
// checkbox's input) gets no lean, nor does a checkbox or radio input, nor
// one a script may show.
test(`${RULE_ID}: a button kept out of view by its container leans fail`, () => {
  const html = fixedBarCase(
    'overflow-y:hidden;position:fixed;height:1px;top:-1px;left:0;visibility:hidden'
  );
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  const { lean } = rule.occurrences[0];
  assert.strictEqual(lean.toward, 'fail');
  assert.strictEqual(lean.i18n.whyKey, 'cssHidden_focus_lean_why_container');
  assert.strictEqual(lean.i18n.cautionKey, 'cssHidden_focus_lean_caution_script');
  assert.deepStrictEqual(lean.signals, [
    { signal: 'hidden-by', value: 'outOfReach' },
    { signal: 'focus-style-reveals', value: false },
    { signal: 'focus-script', value: null }
  ]);
});

test(`${RULE_ID}: a link in a container clipped to nothing leans fail`, () => {
  const html = `<!doctype html><html><body>
      <div style="position:absolute;clip:rect(0 0 0 0);clip-path:inset(50%)"><a id="clipped_in" href="/a">Account</a></div>
    </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.strictEqual(rule.occurrences[0].lean.toward, 'fail');
  assert.deepStrictEqual(rule.occurrences[0].lean.signals[0], {
    signal: 'hidden-by',
    value: 'containerClipped'
  });
});

test(`${RULE_ID}: an element hidden by its own opacity, clip, lack of size or text-indent gets no lean`, () => {
  const html = `<!doctype html><html><body>
      <label><input type="checkbox" style="opacity:0"><span>Accept</span></label>
      <button style="position:absolute;clip:rect(0,0,0,0)">Clipped</button>
      <button style="width:0;height:0;overflow:hidden">No size</button>
      <a href="/" style="display:block;overflow:hidden;text-indent:-9999px">Logo</a>
    </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 4,
    maxOccurrences: 4
  });
  for (const occ of rule.occurrences) assert.strictEqual(occ.lean, undefined, occ.html);
});

test(`${RULE_ID}: an element positioned off screen by its own styles leans fail`, () => {
  const html = `<!doctype html><html><body>
      <a id="own_off" href="#x" style="position:absolute;left:-9999px">Hidden link</a>
    </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  const { lean } = rule.occurrences[0];
  assert.strictEqual(lean.toward, 'fail');
  assert.strictEqual(lean.i18n.whyKey, 'cssHidden_focus_lean_why_container');
  assert.deepStrictEqual(lean.signals[0], { signal: 'hidden-by', value: 'offscreen' });
});

test(`${RULE_ID}: a checkbox or radio input off screen gets no lean, as its label may show the focus`, () => {
  const html = `<!doctype html><html><body>
      <input id="off_cb" type="checkbox" style="position:absolute;left:-9999px"><label for="off_cb">Accept</label>
      <div style="position:absolute;left:-9999px"><input id="off_radio" type="RADIO" name="r"></div><label for="off_radio">Yes</label>
    </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
    minOccurrences: 2,
    maxOccurrences: 2
  });
  for (const occ of rule.occurrences) assert.strictEqual(occ.lean, undefined, occ.html);
});

test(`${RULE_ID}: no lean when an onfocus or onfocusin attribute may show the element`, () => {
  for (const [onEl, onBar] of [
    [' onfocus="this.parentNode.parentNode.style.top=0"', ''],
    ['', ' onfocusin="this.style.top=0"']
  ]) {
    const html = fixedBarCase(
      'overflow-y:hidden;position:fixed;height:1px;top:-1px',
      `<div><button id="in_bar"${onEl}>One</button></div>`
    ).replace('<div class="bar"', `<div class="bar"${onBar}`);
    const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.strictEqual(rule.occurrences[0].lean, undefined);
  }
});

test(`${RULE_ID}: with an early listener hook, the lean drops its caution, and a focus listener takes it away`, () => {
  const { JSDOM } = require('jsdom');
  const { listenerHookScript } = require('../../../src/index.js');
  const scan = (script) => {
    const dom = new JSDOM(
      fixedBarCase(
        'overflow-y:hidden;position:fixed;height:1px;top:-1px',
        '<div><button id="in_bar">One</button></div>'
      ),
      { runScripts: 'outside-only' }
    );
    // jsdom's selector engine adds its own key listeners on first use.
    dom.window.document.querySelector('*');
    dom.window.eval(listenerHookScript({ early: true }));
    if (script) dom.window.eval(script);
    const result = runa11yCoreOnDom(dom, { runOnly: [RULE_ID], entryPointParity: false });
    return result.checksResults.find((c) => c.ruleId === RULE_ID).occurrences[0].lean;
  };

  const lean = scan(null);
  assert.strictEqual(lean.toward, 'fail');
  assert.strictEqual(lean.caution, undefined);
  assert.strictEqual(lean.i18n.cautionKey, undefined);
  assert.deepStrictEqual(lean.signals[2], { signal: 'focus-script', value: false });

  for (const script of [
    "document.getElementById('in_bar').addEventListener('focus', () => {})",
    "document.querySelector('.bar').addEventListener('focusin', () => {})",
    "document.addEventListener('focusin', () => {})"
  ]) {
    assert.strictEqual(scan(script), undefined, script);
  }
});

// jsdom's CSS parser drops a space-separated rect() (rect(0 0 0 0) computes
// as auto), the form most visually hidden classes are written in, so the
// clip is read as declared.
test(`${RULE_ID}: clip: rect(0 0 0 0) with spaces is clipped, inline or in a style sheet, on the element or a container`, () => {
  const C = 'position:absolute;clip:rect(0 0 0 0)';
  for (const [head, body, hint] of [
    ['', `<button id="t" style="${C}">B</button>`, 'clipped'],
    [`<style>.h{${C}}</style>`, '<button id="t" class="h">B</button>', 'clipped'],
    ['', `<div style="${C}"><button id="t">B</button></div>`, 'containerClipped'],
    [
      `<style>.h{${C}}</style>`,
      '<div class="h"><button id="t">B</button></div>',
      'containerClipped'
    ]
  ]) {
    const html = `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
    const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.deepStrictEqual(rule.occurrences[0].data.details.metrics.visibilityHints, [hint], body);
  }
});

test(`${RULE_ID}: a rect(0 0 0 0) clip with spaces is judged in the focused state as written`, () => {
  const C = 'position:absolute;clip:rect(0 0 0 0)';
  const scan = (css) =>
    runa11yCoreOnHtml(
      `<!doctype html><html><head><style>${css}</style></head><body><a class="vh" href="#m">Skip</a><main id="m"></main></body></html>`,
      { runOnly: [RULE_ID] }
    );
  // A focus rule that unclips it, or a clip only while unfocused: not asked about.
  assertRule(scan(`.vh{${C}}.vh:focus{clip:auto;position:static}`), RULE_ID, 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
  assertRule(scan(`.vh:not(:focus){${C}}`), RULE_ID, 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
  // A focus rule that sets something else leaves the clip in place.
  assertRule(scan(`.vh{${C}}.vh:focus{padding:2px}`), RULE_ID, 'cantTell', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
});
