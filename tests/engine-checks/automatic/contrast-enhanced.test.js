'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { createDom, runa11yCoreOnDom } = require('../../helpers/runa11yCoreOnHtml');
const { runDomRulesInPage } = require('../../../src/index.js');

const { assertRule } = require('../../helpers/assertRule');

const RULE_ID = 'contrast-enhanced';

/**
 * JSDOM caveats (carried over from other contrast rule checks):
 * - Geometry APIs often return empty/zero (affects visibility checks if geometry is used).
 * - getComputedStyle may return "" for properties we rely on.
 */
function patchGeometry(dom) {
  const { window } = dom;
  const proto = window.Element && window.Element.prototype;
  if (!proto) return;

  if (typeof proto.getClientRects !== 'function') {
    proto.getClientRects = function getClientRects() {
      return [{ x: 0, y: 0, width: 10, height: 10, top: 0, left: 0, right: 10, bottom: 10 }];
    };
  } else {
    const orig = proto.getClientRects;
    proto.getClientRects = function patchedGetClientRects() {
      try {
        const r = orig.call(this);
        if (r && r.length) return r;
      } catch {}
      return [{ x: 0, y: 0, width: 10, height: 10, top: 0, left: 0, right: 10, bottom: 10 }];
    };
  }

  if (typeof proto.getBoundingClientRect !== 'function') {
    proto.getBoundingClientRect = function getBoundingClientRect() {
      return { x: 0, y: 0, width: 10, height: 10, top: 0, left: 0, right: 10, bottom: 10 };
    };
  } else {
    const orig = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function patchedGetBoundingClientRect() {
      try {
        const r = orig.call(this);
        if (r && r.width > 0 && r.height > 0) return r;
      } catch {}
      return { x: 0, y: 0, width: 10, height: 10, top: 0, left: 0, right: 10, bottom: 10 };
    };
  }
}

function patchComputedStyleDefaults(dom) {
  const { window } = dom;
  const orig = window.getComputedStyle;
  if (typeof orig !== 'function') return;

  window.getComputedStyle = function patchedGetComputedStyle(el) {
    const cs = orig.call(window, el);

    return new Proxy(cs, {
      get(target, prop) {
        const v = target[prop];
        if (typeof v === 'function') return v.bind(target);

        if (v == null || v === '') {
          // Visibility eligibility defaults
          if (prop === 'opacity') return '1';
          if (prop === 'display') return 'block';
          if (prop === 'visibility') return 'visible';
          if (prop === 'contentVisibility') return 'visible';

          // Computability blocker defaults
          if (prop === 'backgroundImage') return 'none';
          if (prop === 'mixBlendMode') return 'normal';
          if (prop === 'filter') return 'none';
          if (prop === 'backdropFilter') return 'none';

          // Typography defaults
          if (prop === 'fontSize') return '16px';
          if (prop === 'fontWeight') return '400';
          if (prop === 'color') return 'rgb(0, 0, 0)';
          if (prop === 'backgroundColor') return 'rgba(0, 0, 0, 0)';
        }

        return v;
      }
    });
  };
}

function run(html, engineOptions = {}) {
  const dom = createDom(html);
  patchGeometry(dom);
  patchComputedStyleDefaults(dom);

  return runa11yCoreOnDom(dom, {
    engineOptions: {
      rules: [RULE_ID],
      ...engineOptions
    }
  });
}

// Same gap as contrast-minimum's identical structure: every scenario above
// runs through runa11yCoreOnDom (toString-embedded), uncounted by Node's
// --experimental-test-coverage, and this rule's real analysis logic needs
// the patchGeometry/patchComputedStyleDefaults patches the generic parity
// harness doesn't apply. Reusing them with runDomRulesInPage directly here.
function runNode(html, engineOptions = {}) {
  const dom = createDom(html);
  patchGeometry(dom);
  patchComputedStyleDefaults(dom);

  return runDomRulesInPage(
    'https://example.test/',
    null,
    { rules: [RULE_ID], ...engineOptions },
    null
  );
}

function ruleFrom(result) {
  return result.checksResults.find((r) => r.ruleId === RULE_ID);
}

test(`${RULE_ID}: no visible eligible text => notApplicable`, () => {
  const html = `
<!doctype html>
<html><head><style>
  html, body { background: #fff; }
</style></head>
<body>
  <div>    </div>
</body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: text whose color exactly matches its background is not visible => notApplicable (ACT 09o5cg's own inapplicable example)`, () => {
  const html = `
<!doctype html>
<html><head><style>
  html, body { background: #fff; }
</style></head>
<body>
  <p style="color: white; background: white;">Hidden text</p>
</body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: eligible text exists but none computable => notApplicable (noComputableText)`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <!-- Computability blocker: background-image -->
  <p style="color: rgb(17, 17, 17); background-image: linear-gradient(#fff, #000); opacity: 1">Hello</p>
</body></html>`;

  const result = run(html);

  // notApplicable names no finding: the counts are on the result itself.
  const rule = assertRule(result, RULE_ID, 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
  assert.ok(Number(rule.data.details.eligibleTextCount) >= 1);
  assert.strictEqual(Number(rule.data.details.computableTextCount), 0);
});

test(`${RULE_ID}: strictConformance + root not opaque => measured on the page's white canvas`, () => {
  const html = `
<!doctype html>
<html><head><style>
  html, body { background: transparent; }
</style></head>
<body>
  <p style="color: #595959">Hello</p>
  <p id="gray" style="color: #777777">Gray</p>
</body></html>`;

  const rule = assertRule(run(html, { contrast: { mode: 'strictConformance' } }), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  const det = rule.occurrences[0].data.details;
  assert.match(rule.occurrences[0].html, /id="gray"/);
  assert.strictEqual(det.reasonCode, 'BELOW_THRESHOLD');
  assert.strictEqual(det.colors.backgroundHex, '#ffffff');
  assert.strictEqual(det.assumptionsApplied, null);
});

test(`${RULE_ID}: root not opaque, the text's color in the page's dark scheme unknown => notApplicable (noComputableText)`, () => {
  const html = `<!doctype html><html><head><meta name="color-scheme" content="dark">
    <style>p { color: #595959 } @media (prefers-color-scheme: dark) { p { color: #ffffff } }</style>
    </head><body>
    <p>Hello</p>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
  assert.strictEqual(Number(rule.data.details.computableTextCount), 0);
});

test(`${RULE_ID}: auditorAssist + root not opaque => pass using rootCanvasFallback`, () => {
  const html = `
<!doctype html>
<html><head><style>
  html, body { background: transparent; }
</style></head>
<body>
  <p style="color: #595959">Hello</p>
</body></html>`;

  const result = run(html, { contrast: { mode: 'auditorAssist', rootCanvasFallback: '#ffffff' } });

  assertRule(result, RULE_ID, 'pass', { minOccurrences: 1 });
});

test(`${RULE_ID}: computable normal text meets 7:1 => pass`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <!-- Near-black on white is well above 7:1 -->
  <p style="color: rgb(17, 17, 17); background-color: rgb(255, 255, 255); font-size: 16px; font-weight: 400; opacity: 1">
    Hello
  </p>
</body></html>`;

  const result = run(html);

  const rule = assertRule(result, RULE_ID, 'pass', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(
    rule.occurrences[0].i18n.summaryKey,
    'contrastEnhanced_pass_allAboveThreshold'
  );
  assert.ok(Number(rule.occurrences[0].data.details.eligibleTextCount) >= 1);
  assert.ok(Number(rule.occurrences[0].data.details.computableTextCount) >= 1);
});

test(`${RULE_ID}: computable normal text below 7:1 => fail (BELOW_THRESHOLD)`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <!-- #777 on white is below 7:1 (but often above 4.5:1). -->
  <p id="t" style="color: rgb(119, 119, 119); background-color: rgb(255, 255, 255); font-size: 16px; font-weight: 400; opacity: 1">
    Hello
  </p>
</body></html>`;

  const result = run(html);

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 50 });
  const occ = rule.occurrences[0];

  // Regression guard: failing occurrences must include HTML snippet + selector (via helpers.reportOccurrence)
  assert.ok(
    typeof occ.html === 'string' && occ.html.length > 0,
    'expected occ.html to be populated'
  );
  assert.match(occ.html, /<p\b/i, 'expected snippet to contain the failing <p>');
  assert.match(occ.html, /id\s*=\s*["']t["']/i, 'expected snippet to include the element id');

  assert.ok(
    typeof occ.selector === 'string' && occ.selector.length > 0,
    'expected occ.selector to be populated'
  );
  assert.match(occ.selector, /#t\b/);

  assert.strictEqual(occ.i18n.summaryKey, 'contrastEnhanced_fail_belowThreshold');
  assert.strictEqual(occ.data.details.reasonCode, 'BELOW_THRESHOLD');

  // Threshold for normal text at AAA is 7
  assert.strictEqual(occ.i18n.params.threshold, '7');

  assert.ok(typeof occ.i18n.params.ratio === 'string' && occ.i18n.params.ratio.length > 0);
  assert.ok(
    typeof occ.i18n.params.foreground === 'string' && occ.i18n.params.foreground.startsWith('rgba(')
  );
  assert.ok(
    typeof occ.i18n.params.background === 'string' && occ.i18n.params.background.startsWith('rgba(')
  );
});

test(`${RULE_ID}: large text uses 4.5:1 threshold (passes when <7 but >=4.5) => pass`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <!-- #666 on white is usually <7 but >=4.5 -->
  <p style="color: rgb(102, 102, 102); background-color: rgb(255, 255, 255); font-size: 24px; font-weight: 400; opacity: 1">
    Large text
  </p>
</body></html>`;

  const result = run(html);

  const rule = assertRule(result, RULE_ID, 'pass', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(
    rule.occurrences[0].i18n.summaryKey,
    'contrastEnhanced_pass_allAboveThreshold'
  );
});

test(`${RULE_ID}: large text below 4.5:1 => fail`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <!-- #888 on white is typically below 4.5 -->
  <p id="lt" style="color: rgb(136, 136, 136); background-color: rgb(255, 255, 255); font-size: 24px; font-weight: 400; opacity: 1">
    Large text
  </p>
</body></html>`;

  const result = run(html);

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 50 });
  const occ = rule.occurrences[0];

  // Regression guard: failing occurrences must include HTML snippet + selector (via helpers.reportOccurrence)
  assert.ok(
    typeof occ.html === 'string' && occ.html.length > 0,
    'expected occ.html to be populated'
  );
  assert.match(occ.html, /<p\b/i, 'expected snippet to contain the failing <p>');
  assert.match(occ.html, /id\s*=\s*["']lt["']/i, 'expected snippet to include the element id');

  assert.ok(
    typeof occ.selector === 'string' && occ.selector.length > 0,
    'expected occ.selector to be populated'
  );
  assert.match(occ.selector, /#lt\b/);

  assert.strictEqual(occ.i18n.summaryKey, 'contrastEnhanced_fail_belowThreshold');
  assert.strictEqual(occ.data.details.reasonCode, 'BELOW_THRESHOLD');

  // Threshold for large text at AAA is 4.5
  assert.strictEqual(occ.i18n.params.threshold, '4.5');
  assert.strictEqual(occ.i18n.params.isLargeText, true);
});

test(`${RULE_ID}: dedup failures per element (multiple text nodes in same element) => 1 occurrence`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <p id="t" style="color: rgb(119, 119, 119); background-color: rgb(255, 255, 255); font-size: 16px; font-weight: 400; opacity: 1">
    Hello<!--split-->World
  </p>
</body></html>`;

  const result = run(html);

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 50 });
  assert.strictEqual(rule.occurrences.length, 1);
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'BELOW_THRESHOLD');
});

test(`${RULE_ID}: boundary just above 7:1 (rgb(89,89,89) on white, normal text) => pass`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <p style="color: rgb(89, 89, 89); background-color: rgb(255, 255, 255); font-size: 16px; font-weight: 400; opacity: 1">
    Boundary pass
  </p>
</body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 1, maxOccurrences: 1 });
});

test(`${RULE_ID}: boundary just below 7:1 (rgb(90,90,90) on white, normal text) => fail`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <p id="bnd" style="color: rgb(90, 90, 90); background-color: rgb(255, 255, 255); font-size: 16px; font-weight: 400; opacity: 1">
    Boundary fail
  </p>
</body></html>`;

  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].i18n.params.threshold, '7');
});

test(`${RULE_ID}: boundary just above 4.5:1 for large text (rgb(118,118,118) @ 24px) => pass`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <p style="color: rgb(118, 118, 118); background-color: rgb(255, 255, 255); font-size: 24px; font-weight: 400; opacity: 1">
    Boundary pass large
  </p>
</body></html>`;

  const result = run(html);
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 1, maxOccurrences: 1 });
});

test(`${RULE_ID}: boundary just below 4.5:1 for large text (rgb(119,119,119) @ 24px) => fail`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <p id="bndl" style="color: rgb(119, 119, 119); background-color: rgb(255, 255, 255); font-size: 24px; font-weight: 400; opacity: 1">
    Boundary fail large
  </p>
</body></html>`;

  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].i18n.params.threshold, '4.5');
});

test(`${RULE_ID}: ANCESTOR opacity < 1 over a flat resolvable backdrop is computable (and here fails)`, () => {
  // Group opacity over a flat, fully-resolvable backdrop is computable
  // (see contrast-computable) -- black text at 50% group opacity over
  // white resolves to a flat gray, ~4:1, below the AAA threshold too.
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <div style="opacity: 0.5; background-color: rgb(255, 255, 255);">
    <p style="color: rgb(0, 0, 0); background-color: rgb(255, 255, 255); opacity: 1;">
      Ancestor opacity text
    </p>
  </div>
</body></html>`;

  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'BELOW_THRESHOLD');
  assert.strictEqual(rule.occurrences[0].i18n.params.ratio, '3.95');
});

test(`${RULE_ID}: element's OWN opacity < 1 is NOT a computability blocker; ratio is computed (and here fails)`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <p id="ownop" style="color: rgb(0, 0, 0); background-color: rgb(255, 255, 255); opacity: 0.5;">
    Own opacity text
  </p>
</body></html>`;

  const result = run(html);
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'BELOW_THRESHOLD');
  assert.strictEqual(rule.occurrences[0].i18n.params.ratio, '3.95');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/contrast-all-scenarios.html)`, () => {
  const fixturePath = path.join(__dirname, '../..', 'fixtures', 'contrast-all-scenarios.html');
  const html = fs.readFileSync(fixturePath, 'utf8');

  const result = run(html);

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 18, maxOccurrences: 18 });

  const expectedFailIds = [
    'aa_pass_aaa_fail_gray_on_white', // passes AA, fails AAA
    'aa_fail_light_gray_on_white',
    'large_text_light_gray_on_white',
    'bold_large_text_light_gray_on_white',
    'fg_alpha_black_50_on_white',
    'own_opacity_still_computable',
    'own_opacity_own_background', // 5.74:1, below AAA (#95)
    'blocker_ancestor_opacity', // group opacity over a flat backdrop is computable
    'eligible_inert_fail',
    'eligible_aria_hidden_fail',
    'eligible_aria_hidden_tabbable_fail',
    'eligible_aria_hidden_prog_focus_fail',
    'eligible_offscreen_fail',
    'eligible_enabled_button_fail',
    // <input type="submit"|"button">'s visible label comes from the
    // value attribute, not a DOM text node, and must still be evaluated
    // (see contrast-helpers.js's getTextScan).
    'eligible_submit_input_fail',
    'eligible_button_input_fail',
    'paint_pseudo_scaled_host',
    // no background brings #777777 to 7:1 (CONTRAST_UNREACHABLE_ANY_BACKGROUND)
    'unreachable_any_background'
  ];

  const expectedNoOccIds = [
    'pass_black_on_white',
    'bg_alpha_white_50_black_text',
    'bg_alpha_80_over_gray_black_text',
    'excluded_hidden_attr_fail',
    'excluded_display_none_fail',
    'excluded_visibility_hidden_fail',
    'excluded_visibility_collapse_fail',
    'excluded_details_closed_fail',
    'excluded_template_fail',
    'excluded_sr_only_clip_fail', // never visually presented; no contrast requirement
    'excluded_zero_size_text', // font-size 0 draws nothing
    'whitespace_only',
    'blocker_gradient_bg',
    'blocker_image_bg',
    'blocker_mix_blend_mode',
    'blocker_filter',
    'blocker_backdrop_filter',
    'own_opacity_unresolvable', // not computable (contrast-computable reports it)
    'excluded_disabled_button_fail', // inactive UI component (WCAG 1.4.3/1.4.6 Incidental exception)
    'excluded_disabled_button_nested_fail',
    'excluded_disabled_fieldset_fail',
    'excluded_aria_disabled_fail',
    'excluded_disabled_submit_input_fail' // same inactive-UI-component exception, on a value-text input
  ];

  for (const id of expectedFailIds) {
    assert.ok(
      rule.occurrences.some((o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)),
      `Expected occurrence for id="${id}"`
    );
  }

  for (const id of expectedNoOccIds) {
    assert.ok(
      !rule.occurrences.some((o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)),
      `Did not expect occurrence for id="${id}"`
    );
  }
});

test(`${RULE_ID} (node runtime): fixture coverage (tests/fixtures/contrast-all-scenarios.html)`, () => {
  const fixturePath = path.join(__dirname, '../..', 'fixtures', 'contrast-all-scenarios.html');
  const html = fs.readFileSync(fixturePath, 'utf8');

  const result = runNode(html);
  const rule = ruleFrom(result);
  assert.ok(rule);
  assert.strictEqual(rule.outcome, 'fail');
  assert.strictEqual(rule.occurrences.length, 18);

  const expectedFailIds = [
    'aa_pass_aaa_fail_gray_on_white',
    'aa_fail_light_gray_on_white',
    'large_text_light_gray_on_white',
    'bold_large_text_light_gray_on_white',
    'fg_alpha_black_50_on_white',
    'own_opacity_still_computable',
    'own_opacity_own_background', // 5.74:1, below AAA (#95)
    'blocker_ancestor_opacity', // group opacity over a flat backdrop is computable
    'eligible_inert_fail',
    'eligible_aria_hidden_fail',
    'eligible_aria_hidden_tabbable_fail',
    'eligible_aria_hidden_prog_focus_fail',
    'eligible_offscreen_fail',
    'eligible_enabled_button_fail',
    'eligible_submit_input_fail',
    'eligible_button_input_fail',
    'paint_pseudo_scaled_host',
    // no background brings #777777 to 7:1 (CONTRAST_UNREACHABLE_ANY_BACKGROUND)
    'unreachable_any_background'
  ];
  const expectedNoOccIds = [
    'pass_black_on_white',
    'bg_alpha_white_50_black_text',
    'bg_alpha_80_over_gray_black_text',
    'excluded_sr_only_clip_fail',
    'excluded_zero_size_text', // font-size 0 draws nothing
    'blocker_gradient_bg',
    'blocker_image_bg',
    'blocker_mix_blend_mode',
    'blocker_filter',
    'blocker_backdrop_filter',
    'own_opacity_unresolvable', // not computable (contrast-computable reports it)
    'excluded_disabled_button_fail',
    'excluded_disabled_submit_input_fail'
  ];

  for (const id of expectedFailIds) {
    assert.ok(
      rule.occurrences.some((o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)),
      `Expected occurrence for id="${id}"`
    );
  }
  for (const id of expectedNoOccIds) {
    assert.ok(
      !rule.occurrences.some((o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)),
      `Did not expect occurrence for id="${id}"`
    );
  }
});

test(`${RULE_ID} (node runtime): auditorAssist + root not opaque => pass using rootCanvasFallback`, () => {
  const html = `
<!doctype html>
<html><head><style>
  html, body { background: transparent; }
</style></head>
<body>
  <p style="color: #595959">Hello</p>
</body></html>`;

  const result = runNode(html, {
    contrast: { mode: 'auditorAssist', rootCanvasFallback: '#ffffff' }
  });
  const rule = ruleFrom(result);
  assert.ok(rule);
  assert.strictEqual(rule.outcome, 'pass');
  assert.ok(rule.occurrences.length >= 1);
  assert.strictEqual(
    rule.occurrences[0].i18n.summaryKey,
    'contrastEnhanced_pass_allAboveThreshold'
  );
});

test(`${RULE_ID} (node runtime): no visible eligible text => notApplicable`, () => {
  const html = `
<!doctype html>
<html><head><style>
  html, body { background: #fff; }
</style></head>
<body>
  <div>    </div>
</body></html>`;

  const result = runNode(html);
  const rule = ruleFrom(result);
  assert.ok(rule);
  assert.strictEqual(rule.outcome, 'notApplicable');
  assert.strictEqual(rule.occurrences.length, 0);
});

// Optional determinism smoke check
/*
test(`${RULE_ID}: determinism (same input => same output)`, () => {
    const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255); opacity: 1">
<head></head>
<body style="background-color: rgb(255, 255, 255); opacity: 1">
  <p style="color: rgb(17, 17, 17); background-color: rgb(255, 255, 255); font-size: 16px; font-weight: 400; opacity: 1">
    Hello
  </p>
</body></html>`;

    const r1 = run(html);
    const r2 = run(html);
    assert.deepStrictEqual(r2, r1);
});
*/

test(`${RULE_ID}: own opacity over its own background is measured as one group: 5.74:1 (#95)`, () => {
  const html = `<!doctype html><html style="background-color:#fff"><body style="background-color:#fff">
    <p style="color:#fff; background-color:#000; opacity:0.6">New badge</p>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].i18n.params.ratio, '5.74');
});

// A background that can't be worked out, under a text color that no
// background brings to 7:1: the best background for a color is white or
// black, and #777777 reaches only 4.69:1 against white.
test(`${RULE_ID}: normal text in a color no background brings to 7:1 fails though its background is unknown`, () => {
  const html = `<!doctype html><html><body style="background:#fff">
    <div style="background-image:linear-gradient(90deg, #fff, #000)">
      <p id="gray" style="color:#777777">Gray text on a gradient</p>
      <p id="black" style="color:#000000">Black text on a gradient</p>
    </div>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.match(occ.html, /id="gray"/);
  assert.strictEqual(occ.data.details.reasonCode, 'CONTRAST_UNREACHABLE_ANY_BACKGROUND');
  assert.strictEqual(occ.data.details.backgroundNotComputable, 'BACKGROUND_IMAGE_OR_GRADIENT');
  assert.strictEqual(occ.i18n.summaryKey, 'contrastEnhanced_fail_unreachable');
  assert.strictEqual(occ.i18n.params.bestRatio, '4.69');
  assert.ok(occ.data.details.metrics.bestRatio < 7);
});

test(`${RULE_ID}: on the page's canvas such a color is measured, not judged on any background`, () => {
  const html = `<!doctype html><html><body>
    <p style="color:#777777">Gray text on no background</p>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.strictEqual(rule.occurrences[0].data.details.reasonCode, 'BELOW_THRESHOLD');
  assert.strictEqual(rule.occurrences[0].data.details.colors.backgroundHex, '#ffffff');
  // Where the text's color itself is what can't be read, it isn't judged.
  const unknown = `<!doctype html><html><head><meta name="color-scheme" content="dark">
    <style>p { color: #777777 } @media (prefers-color-scheme: dark) { p { color: #ffffff } }</style>
    </head><body>
    <p>Gray text on no background</p>
  </body></html>`;
  assertRule(run(unknown), RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: large text, a reachable color or a filter around the text is not failed on an unknown background`, () => {
  for (const body of [
    // Large text needs 4.5:1, which every color reaches against white or black.
    '<p style="color:#777777; font-size:24px">Large gray text</p>',
    // #999999 reaches 7.36:1 against black.
    '<p style="color:#999999">Lighter gray text</p>',
    // A filter changes the color drawn.
    '<div style="filter:contrast(2)"><p style="color:#777777">Filtered gray text</p></div>'
  ]) {
    const html = `<!doctype html><html><body style="background:#fff">
      <div style="background-image:linear-gradient(90deg, #fff, #000)">${body}</div>
    </body></html>`;
    const result = run(html);
    const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
    assert.strictEqual(rule.outcome, 'notApplicable', body);
  }
});

// A page that supports light and dark: text on its canvas is measured in
// both schemes where its colors can't change with the scheme.
test(`${RULE_ID}: text on the canvas of a page with two color schemes is measured in each`, () => {
  const html = `<!doctype html><html><head><style>:root{color-scheme:light dark}</style></head><body>
    <p id="grey" style="color:#555">Fails on the dark canvas only</p>
    <p id="plain">The scheme's own text color</p>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  const det = rule.occurrences[0].data.details;
  assert.match(rule.occurrences[0].html, /id="grey"/);
  assert.strictEqual(det.colors.backgroundHex, '#121212');
  assert.strictEqual(det.colorScheme, 'dark');
  assert.strictEqual(rule.occurrences[0].i18n.hintKey, 'contrast_hint_colorScheme_dark');
  // The same text on a page drawn in light only passes.
  assertRule(run(html.replace('light dark', 'light')), RULE_ID, 'pass', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
});

test(`${RULE_ID}: text faded by an ancestor's opacity names the ancestor and the color the CSS gives`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255)">
<body style="background-color: rgb(255, 255, 255)">
  <div id="card" style="opacity: 0.4"><p id="faded" style="color: #333">Faded text</p></div>
</body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.strictEqual(occ.i18n.summaryKey, 'contrastEnhanced_fail_belowThreshold');
  assert.strictEqual(occ.i18n.params.fadedBy, '<div id="card">');
  assert.match(
    occ.summary,
    /Its color #333333 is drawn as #adadad because <div id="card"> has opacity: 0\.4\.$/
  );
});

test(`${RULE_ID}: a background painted by an ancestor names the ancestor`, () => {
  const html = `
<!doctype html>
<html style="background-color: rgb(255, 255, 255)">
<body style="background-color: rgb(255, 255, 255)">
  <section id="band" style="background: #777"><div><p id="deep" style="color: #222">Gray text</p></div></section>
</body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  const occ = rule.occurrences[0];
  assert.strictEqual(occ.i18n.params.backgroundFrom, '<section id="band">');
  assert.match(
    occ.summary,
    /The background #777777 is painted by its ancestor <section id="band">\.$/
  );
});

test(`${RULE_ID}: the severity follows the ratio, 3:1 and the AA ratio parting the levels`, () => {
  // On white: #767676 is 4.54:1, #777777 4.48:1, rgb(148,148,148) 3.03:1,
  // rgb(149,149,149) 2.99:1. Large text needs 3:1 at AA.
  const html = `<!doctype html><html style="background-color:#fff"><body style="background-color:#fff">
    <p id="aa" style="color:#767676">Meets the AA ratio</p>
    <p id="underAa" style="color:#777777">Just below the AA ratio</p>
    <p id="near" style="color:rgb(148,148,148)">Just above three to one</p>
    <p id="low" style="color:rgb(149,149,149)">Just below three to one</p>
    <p id="largeAa" style="color:rgb(148,148,148);font-size:32px">Large text at three to one</p>
    <p id="largeLow" style="color:rgb(149,149,149);font-size:32px">Large text below three to one</p>
    <div style="background-image:linear-gradient(90deg, #fff, #000)">
      <p id="unknown" style="color:#777777">Gray text on a gradient</p>
    </div>
  </body></html>`;
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 7, maxOccurrences: 7 });
  const gradeOf = (id) => {
    const o = rule.occurrences.find((x) => x.html.includes(`id="${id}"`));
    assert.ok(o.severityBasis.why, id);
    return [o.severity, o.severityBasis.key];
  };
  assert.deepStrictEqual(gradeOf('aa'), ['minor', 'meetsMinimum']);
  assert.deepStrictEqual(gradeOf('underAa'), ['moderate', 'reachesThreeToOne']);
  assert.deepStrictEqual(gradeOf('near'), ['moderate', 'reachesThreeToOne']);
  assert.deepStrictEqual(gradeOf('low'), ['serious', 'belowThreeToOne']);
  assert.deepStrictEqual(gradeOf('largeAa'), ['minor', 'meetsMinimum']);
  assert.deepStrictEqual(gradeOf('largeLow'), ['serious', 'belowThreeToOne']);
  assert.deepStrictEqual(gradeOf('unknown'), ['serious', 'notMeasured']);
});

test(`${RULE_ID}: text past the listing cap still grades the result`, () => {
  const aa = Array.from({ length: 500 }, (_, i) => `<p style="color:#767676">AA ${i}</p>`).join('');
  const html = `<!doctype html><html lang="en"><head><title>t</title></head><body style="background:#fff">${aa}<p style="color:#ccc">Faint</p></body></html>`;
  const check = require('../../../src/testing.js')
    .runa11yCoreOnHtml(html, { runOnly: [RULE_ID] })
    .checksResults.find((c) => c.ruleId === RULE_ID);
  assert.equal(check.data.details.truncated, true);
  assert.ok(check.occurrences.every((o) => o.severity === 'minor'));
  assert.equal(check.severity, 'serious');
  assert.ok(!('unlistedSeverity' in check));
});
