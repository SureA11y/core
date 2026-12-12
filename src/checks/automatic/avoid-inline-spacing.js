/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check avoid-inline-spacing
 * @atomic true
 * @summary Inline style must not keep users from increasing text spacing
 * @standard WCAG 2.2
 * @sc 1.4.12
 * @applicability
 *   Applies to a rendered element with visible text of its own whose style
 *   attribute declares line-height, letter-spacing or word-spacing as
 *   `!important` with a real value. A CSS-wide keyword (inherit, initial,
 *   unset, revert) specifies no spacing of its own and is out of scope.
 * @expectation
 *   Each such declaration already meets WCAG 1.4.12's own metric for that
 *   property, as a multiple of the font size: line-height at least 1.5,
 *   letter-spacing at least 0.12, word-spacing at least 0.16. A forced value
 *   that already satisfies the criterion leaves the user nothing to override.
 * @reports
 *   - `properties`: the spacing properties the finding is about. Each item
 *     is `line-height`, `letter-spacing` or `word-spacing`. On a FAIL, or on
 *     text that may never wrap, they are the ones forced below the metric;
 *     on `INLINE_SPACING_NOT_RESOLVABLE`, the ones whose value could not be
 *     worked out.
 * @reason-codes
 *   - `INLINE_SPACING_IMPORTANT` (fail): the element's style attribute
 *     forces line-height, letter-spacing or word-spacing with !important
 *     below the spacing users must be able to apply, on text that wraps.
 *     Basis: WCAG 1.4.12; ACT 78fd32; ACT 24afc2; ACT 9e45ec;
 *     CSS Cascade important declarations.
 *   - `INLINE_SPACING_NO_SOFT_WRAP` (cantTell): spacing forced below the
 *     metric on text that does not appear able to wrap, which the criterion
 *     may not cover.
 *     It leans pass: the ACT rules apply only to text that can wrap.
 *     Basis: WCAG 1.4.12 (not settled); ACT 78fd32; ACT 24afc2; ACT 9e45ec.
 *   - `INLINE_SPACING_SHORT_TEXT` (cantTell): spacing forced below the
 *     metric on text short enough to fit on one line, which may never wrap.
 *     It leans fail when the text is drawn on more than one line, and pass
 *     when it is drawn on one and estimated at under half of 320 pixels;
 *     without layout, no lean.
 *     Basis: WCAG 1.4.12 (not settled); ACT 78fd32; ACT 24afc2; ACT 9e45ec.
 *   - `INLINE_SPACING_NOT_RESOLVABLE` (cantTell): spacing set with
 *     !important whose value could not be worked out, so whether it meets
 *     the metric is unknown.
 *     Basis: WCAG 1.4.12 (not settled).
 * @implementation-notes
 * - A value relative to the font size (em, or unitless or a percentage for
 *   line-height) is the ratio itself, and is read as declared. Otherwise
 *   computed style resolves the cascade and the units, and the declared
 *   value is only a fallback for environments that do not lay the document
 *   out. Spacing that resolves to neither is asked about
 *   (INLINE_SPACING_NOT_RESOLVABLE) rather than failed or passed. Browsers report computed lengths to six significant digits, so
 *   a computed ratio meets the metric within that rounding (a relative
 *   1e-5): `font-size: 11pt; line-height: 22px` is 1.5 exactly (#108).
 * - Within one declaration block, importance outranks order, so the effective
 *   declaration is the last `!important` one for that property.
 * - ACT 78fd32/24afc2/9e45ec additionally require the text to contain a soft
 *   wrap break, which layout would settle and this cannot. Three shapes
 *   establish that no wrap is possible -- text not allowed to wrap, a
 *   fixed-width element inside a horizontally scrolling ancestor, and text
 *   with no break opportunity (one word, no CJK characters) -- and those are
 *   reported for review rather than failed.
 * - Text short enough to fit on one line may never wrap either, so it is also
 *   reviewed rather than failed. "Short" is an estimate made without layout:
 *   the text's length at half an em per character (a full em for CJK and
 *   other wide characters) fits within 320 CSS pixels, the narrowest width
 *   WCAG 1.4.10 asks content to reflow to. Longer text is treated as wrapping
 *   and fails.
 */

const id = 'avoid-inline-spacing';

const meta = {
  title: 'Inline style must not keep users from increasing text spacing',
  description:
    'Checks that where inline style forces line-height, letter-spacing or word-spacing with !important, the value already reaches the spacing users must be able to apply (line-height 1.5, letter-spacing 0.12em, word-spacing 0.16em), so the user has nothing left to override.',
  i18n: {
    titleKey: 'avoidInlineSpacing_title',
    descriptionKey: 'avoidInlineSpacing_description'
  },
  helpUrl: null,
  tags: ['wcag21aa', 'wcag1412', 'structure', 'atomic', 'automatic'],
  wcagSc: ['1.4.12'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '1.4.12',
      title: 'Text Spacing',
      conformanceLevel: 'AA'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'spacingBlocked',
      when: 'An inline style forces a line, letter or word spacing below the values a reader must be able to set, with !important.',
      why: "People who widen text spacing to read, as many with dyslexia do, can't widen it for this text with tools that restyle the page, though it stays readable as it is.",
      i18n: {
        whenKey: 'avoidInlineSpacing_severity_spacingBlocked_when',
        whyKey: 'avoidInlineSpacing_severity_spacingBlocked_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '1.4.12': ['avoid-inline-spacing'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const SPACING_PROPS = ['line-height', 'letter-spacing', 'word-spacing'];
  // WCAG 1.4.12's own metrics, as multiples of the font size.
  const MIN_RATIO = { 'line-height': 1.5, 'letter-spacing': 0.12, 'word-spacing': 0.16 };
  // Each metric as a message quotes it.
  const LIMIT_TEXT = {
    'line-height': 'line-height 1.5',
    'letter-spacing': 'letter-spacing 0.12em',
    'word-spacing': 'word-spacing 0.16em'
  };
  // Only these two take the value from the parent, leaving this declaration
  // specifying no spacing of its own. `initial` and `revert` resolve to a
  // concrete value (`normal` for all three properties), so they stay in scope.
  const INHERITED_KEYWORDS = ['inherit', 'unset'];
  // No user agent's `normal` line height reaches 1.5, so a forced `normal`
  // always falls short of the metric.
  const NORMAL_LINE_HEIGHT_RATIO = 1.2;
  const CAMEL = {
    'line-height': 'lineHeight',
    'letter-spacing': 'letterSpacing',
    'word-spacing': 'wordSpacing'
  };

  // Inert text is still drawn, so its spacing is judged (isHiddenContent).
  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('[style]', { inert: true })
    : helpers.queryAll('[style]');

  const occurrences = [];
  let applicableCount = 0;
  const undecided = [];
  const noWrap = [];
  const shortText = [];

  // Within one declaration block, importance wins over order, so the last
  // important declaration is the one that takes effect. Passed Example 5 of ACT
  // 78fd32 turns on this and Passed Example 6 on the non-important half.
  function effectiveDeclaration(raw, prop) {
    const re = new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]*)', 'gi');
    let chosen = null;
    let m;
    while ((m = re.exec(raw))) {
      const value = String(m[1] || '').trim();
      const important = /!\s*important\s*$/i.test(value);
      const clean = value.replace(/!\s*important\s*$/i, '').trim();
      if (!clean) continue;
      if (!chosen || important || !chosen.important) {
        if (chosen && chosen.important && !important) continue;
        chosen = { value: clean, important };
      }
    }
    return chosen;
  }

  function hasVisibleTextChild(el) {
    let kids;
    try {
      kids = dom.childNodes(el) ? [...dom.childNodes(el)] : [];
    } catch {
      return false;
    }
    return kids.some(
      (n) => n && dom.nodeType(n) === 3 && String(dom.nodeValue(n) || '').trim() !== ''
    );
  }

  function isRendered(el) {
    if (helpers.isDomVisibleEligible) {
      try {
        return !!helpers.isDomVisibleEligible(el, ctx, { targetSet: 'dom' }).eligible;
      } catch {
        return true;
      }
    }
    return true;
  }

  const px = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) && /px\s*$/.test(String(v)) ? n : null;
  };

  function computedStyleOf(el) {
    if (helpers && typeof helpers.computedStyle === 'function') {
      try {
        const cs = helpers.computedStyle(el);
        if (cs) return cs;
      } catch {
        // fall through to the realm's own view
      }
    }
    try {
      const view = dom.ownerDocument(el) && dom.defaultView(dom.ownerDocument(el));
      if (view && typeof view.getComputedStyle === 'function') return view.getComputedStyle(el);
    } catch {
      // no computed style available
    }
    return null;
  }

  // ACT 78fd32/24afc2/9e45ec apply only to text that contains a soft wrap
  // break. Layout settles that; short of it, two shapes establish that no wrap
  // can happen -- text not allowed to wrap, and a fixed-width element inside a
  // horizontally scrolling ancestor, which narrowing the viewport cannot reach.
  // Returns which shape matched ('white-space', 'fixed-width-in-scroller'), or
  // null.
  function cannotSoftWrap(el) {
    const cs = computedStyleOf(el);
    const whiteSpace = cs ? String(cs.whiteSpace || '').toLowerCase() : '';
    if (whiteSpace === 'nowrap' || whiteSpace === 'pre') return 'white-space';

    if (!/(^|;)\s*width\s*:/i.test(String(dom.getAttribute(el, 'style') || ''))) return null;

    // The scroller must hold the element on its containing-block chain (an
    // absolutely positioned element set against a box above it escapes
    // it), be a box overflow applies to (not inline or display: contents),
    // and scroll sideways.
    for (
      let a = helpers.containingBlockOf(el), i = 0;
      a && i < 100000;
      a = helpers.containingBlockOf(a), i++
    ) {
      const acs = computedStyleOf(a);
      if (!acs) continue;
      const overflowX = String(acs.overflowX || '').toLowerCase();
      if (overflowX !== 'scroll' && overflowX !== 'auto') continue;
      const axes = helpers.overflowClipAxes(a, acs);
      if (axes && axes.x && scrollsSideways(a)) return 'fixed-width-in-scroller';
    }
    return null;
  }

  // Whether a box whose computed overflow-x is auto or scroll scrolls
  // sideways. The computed value alone doesn't say: overflow-x computes to
  // auto wherever overflow-y is not visible, so a box set to scroll only
  // vertically reads auto too. It does where the author asks for it, in
  // overflow-x or the overflow shorthand, or where the page is laid out
  // and its content is wider than it.
  function scrollsSideways(a) {
    const c = helpers.contrast;
    if (c && typeof c.authorDeclarationOf === 'function') {
      for (const prop of ['overflow-x', 'overflow']) {
        let d;
        try {
          d = c.authorDeclarationOf(a, prop);
        } catch {
          return true;
        }
        // A sheet or selector that can't be read: the computed value is all
        // there is to go on.
        if (d && d.unknown) return true;
        const first = d ? String(d.value).trim().toLowerCase().split(/\s+/)[0] : '';
        if (/^(auto|scroll|overlay)$/.test(first)) return true;
      }
    } else {
      return true;
    }
    const sw = Number(dom.get(a, 'scrollWidth')) || 0;
    const cw = Number(dom.get(a, 'clientWidth')) || 0;
    return cw > 0 && sw > cw;
  }

  // Text with no break opportunity cannot take a soft wrap break: a single
  // word of a script that separates words with spaces. CJK text can break
  // between most characters, so it never counts as unbreakable here.
  const WIDE_CHAR =
    /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
  function blockText(el) {
    return String(dom.textContent(el) || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hasNoBreakOpportunity(text) {
    return !!text && !/\s/.test(text) && !WIDE_CHAR.test(text);
  }

  // Whether the text may fit on one line at the narrowest width WCAG 1.4.10
  // asks content to reflow to (320 CSS pixels), estimated without layout at
  // half an em per character and a full em per wide character.
  // Returned as the estimated width over 320 pixels: 1 or less may fit.
  const REFLOW_WIDTH_PX = 320;
  function estimatedWidthRatio(el, text) {
    const fontSize = fontSizeOf(computedStyleOf(el)) || 16;
    let ems = 0;
    for (const ch of text) ems += WIDE_CHAR.test(ch) ? 1 : 0.5;
    return (ems * fontSize) / REFLOW_WIDTH_PX;
  }

  // How many lines the element's own text is drawn on now, where the page is
  // laid out: the most distinct line tops of any one of its text nodes.
  // A text node split across lines has a soft wrap break; a newline kept by
  // white-space is a hard break, so such a node is not counted. null without
  // layout.
  function renderedLineCount(el) {
    const doc = dom.ownerDocument(el);
    if (!doc || typeof dom.get(doc, 'createRange') !== 'function') return null;
    const cs = computedStyleOf(el);
    const keepsNewlines = /^(pre-wrap|pre-line|break-spaces)$/.test(
      cs ? String(cs.whiteSpace || '').toLowerCase() : ''
    );
    let most = 0;
    let measured = false;
    for (const n of [...(dom.childNodes(el) || [])]) {
      if (dom.nodeType(n) !== 3) continue;
      const value = String(dom.nodeValue(n) || '');
      if (!value.trim() || (keepsNewlines && value.includes('\n'))) continue;
      let range = null;
      try {
        range = dom.createRange(doc);
        range.selectNodeContents(n);
        const tops = [];
        for (const r of dom.getClientRects(range) || []) {
          if (!(r.width >= 1 && r.height >= 1)) continue;
          if (!tops.some((t) => Math.abs(t - r.top) < r.height / 2)) tops.push(r.top);
        }
        if (tops.length) measured = true;
        most = Math.max(most, tops.length);
      } catch {
        // no layout for this node
      } finally {
        try {
          if (range) range.detach();
        } catch {}
      }
    }
    return measured ? most : null;
  }

  // ACT scopes these rules to text visible on screen, and text pushed far off
  // canvas is the one hidden shape the shared eligibility check keeps eligible.
  function isOffScreen(el) {
    if (!helpers.getVisibilityHintsInfo) return false;
    try {
      const info = helpers.getVisibilityHintsInfo(el, ctx, {});
      return !!(info && Array.isArray(info.hints) && info.hints.indexOf('offscreen') !== -1);
    } catch {
      return false;
    }
  }

  // A realm that does not lay the document out reports font-size as the CSS
  // absolute-size keyword rather than a length. Resolving those keeps px-valued
  // spacing checkable there, and cannot manufacture a failure: a font size
  // larger than assumed only makes a px ratio smaller.
  const ABSOLUTE_FONT_SIZES = {
    'xx-small': 9,
    'x-small': 10,
    small: 13,
    medium: 16,
    large: 18,
    'x-large': 24,
    'xx-large': 32
  };

  function fontSizeOf(cs) {
    if (!cs) return null;
    const direct = px(cs.fontSize);
    if (direct !== null) return direct;
    const keyword = String(cs.fontSize || '')
      .trim()
      .toLowerCase();
    return ABSOLUTE_FONT_SIZES[keyword] || null;
  }

  // A value relative to the font size is the ratio itself: em for any of
  // the three, unitless or a percentage for line-height. Read as declared it
  // is exact, where a computed one comes in px, rounded (#108).
  function declaredRatio(prop, declared) {
    const m = /^(\d*\.?\d+)(em|%)?$/.exec(
      String(declared || '')
        .trim()
        .toLowerCase()
    );
    if (!m) return null;
    const n = parseFloat(m[1]);
    if (m[2] === 'em') return n;
    if (prop !== 'line-height') return null;
    return m[2] === '%' ? n / 100 : n;
  }

  // Browsers report computed lengths to six significant digits (11pt is
  // 14.6667px), so a ratio of two of them can fall short of the minimum by
  // a few millionths where the declared values meet it exactly.
  const meetsMinimum = (prop, ratio) => ratio >= MIN_RATIO[prop] * (1 - 1e-5);

  /**
   * The spacing as a multiple of the font size, or null when it cannot be
   * resolved. A value relative to the font size is taken as declared;
   * otherwise computed style is preferred because it already applies the
   * cascade and unit resolution, and the declared value is only a fallback
   * for environments that do not lay the document out.
   */
  function spacingRatio(el, prop, declared) {
    const relative = declaredRatio(prop, declared);
    if (relative !== null) return relative;
    const cs = computedStyleOf(el);
    const fontSize = fontSizeOf(cs);
    if (cs && fontSize) {
      const used = px(cs[CAMEL[prop]]);
      if (used !== null) return used / fontSize;
    }

    const v = String(declared || '')
      .trim()
      .toLowerCase();
    // `normal`, and the keywords that resolve to it, add nothing for the two
    // spacing properties and stay under the metric for line height.
    if (v === 'normal' || v === 'initial' || v === 'revert' || v === 'revert-layer') {
      return prop === 'line-height' ? NORMAL_LINE_HEIGHT_RATIO : 0;
    }
    if (/^[0-9.]+$/.test(v)) return parseFloat(v);
    if (/em$/.test(v)) return parseFloat(v);
    if (/%$/.test(v)) return parseFloat(v) / 100;
    const asPx = px(v);
    if (asPx !== null && fontSize) return asPx / fontSize;
    return null;
  }

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    const raw = String(dom.getAttribute(el, 'style') || '');
    if (!raw.trim()) continue;

    const lower = raw.toLowerCase();
    const hasAnySpacingProp = SPACING_PROPS.some((p) => lower.includes(p));
    if (!hasAnySpacingProp) continue;

    // The rule is about text the user needs to re-space, so an element with no
    // text of its own, or none that renders, is not a target.
    if (!hasVisibleTextChild(el) || !isRendered(el) || isOffScreen(el)) continue;

    const flagged = [];
    const unresolved = [];
    // The forced declarations, as the summary quotes them: the value, and
    // for one not already relative to the font size, the ratio it comes to.
    const forced = {};
    let inScope = false;
    for (const prop of SPACING_PROPS) {
      const decl = effectiveDeclaration(raw, prop);
      if (!decl || !decl.important) continue;
      if (INHERITED_KEYWORDS.indexOf(decl.value.toLowerCase()) !== -1) continue;
      inScope = true;
      const ratio = spacingRatio(el, prop, decl.value);
      // Not flagged, since `fail` needs a measured value -- but recorded, so
      // the element does not fall through to `pass` unmeasured.
      const value = decl.value.trim();
      if (ratio === null) {
        unresolved.push(prop);
        forced[prop] = `${prop}: ${value}`;
        continue;
      }
      if (!meetsMinimum(prop, ratio)) {
        flagged.push(prop);
        const shown = Math.round(ratio * 100) / 100;
        const relative = /^(\d*\.?\d+)(em)?$/i.test(value);
        forced[prop] = relative
          ? `${prop}: ${value}`
          : `${prop}: ${value} (${shown}${prop === 'line-height' ? '' : 'em'})`;
      }
    }

    if (inScope) applicableCount += 1;
    if (!flagged.length) {
      if (unresolved.length)
        undecided.push({
          el,
          props: unresolved.slice(),
          declarations: unresolved.map((prop) => forced[prop]).join(', ')
        });
      continue;
    }

    // A forced value on text that cannot wrap is outside these ACT rules'
    // applicability, and whether it wraps is not decidable here, so it is
    // reported for review rather than failed.
    const text = blockText(el);
    const shape = cannotSoftWrap(el) || (hasNoBreakOpportunity(text) ? 'unbreakable-word' : null);
    if (shape) {
      noWrap.push({ el, props: flagged.slice(), shape });
      continue;
    }
    const widthRatio = estimatedWidthRatio(el, text);
    if (widthRatio <= 1) {
      shortText.push({ el, props: flagged.slice(), widthRatio });
      continue;
    }

    const tag = dom.tagName(el).toLowerCase();
    // The values forced, the font size they are measured against, and only
    // the limits they fall short of.
    const declarations = flagged.map((prop) => forced[prop]).join(', ');
    const limits = flagged.map((prop) => LIMIT_TEXT[prop]).join(', ');
    let fontSize;
    try {
      fontSize = fontSizeOf(computedStyleOf(el));
    } catch {
      fontSize = null;
    }
    const fontSizePx = fontSize ? String(Math.round(fontSize * 100) / 100) : '';

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: `This element's inline style forces ${declarations} with !important${fontSizePx ? ` at its ${fontSizePx}px font size` : ''}, below the spacing users must be able to apply (${limits}), so they can't increase it.`,
        hint: `Remove !important from the spacing in the inline style, or set a value that already meets the metric: ${limits}.`,
        i18n: {
          summaryKey: 'avoidInlineSpacing_summary_fail',
          hintKey: 'avoidInlineSpacing_hint_fail',
          params: {
            element: tag,
            properties: flagged.join(', '),
            declarations,
            limits,
            fontSizePx
          }
        },
        data: {
          details: {
            reasonCode: 'INLINE_SPACING_IMPORTANT',
            element: tag,
            properties: flagged,
            declarations: flagged.map((prop) => forced[prop]),
            ...(fontSize ? { fontSizePx: fontSize } : {})
          }
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // Text that can't wrap is outside ACT 78fd32/24afc2/9e45ec, whichever of
  // the three shapes shows it.
  const noWrapLean = (shape) => ({
    lean: {
      toward: 'pass',
      why: 'The text cannot take a soft wrap break, and the ACT rules for text spacing apply only to text that can.',
      signals: [{ signal: 'no-wrap-shape', value: shape }],
      caution:
        'WCAG 1.4.12 itself does not exempt text that does not wrap; the lean rests on the ACT rules.',
      i18n: {
        whyKey: 'avoidInlineSpacing_lean_why_noSoftWrap',
        cautionKey: 'avoidInlineSpacing_lean_caution_noSoftWrap'
      }
    }
  });

  // Short text drawn on more than one line now has a soft wrap break. Text
  // drawn on one line and estimated at under half the 320-pixel width has
  // room to spare before it would wrap. Without layout there is no count,
  // and no lean.
  function shortTextLean(el, widthRatio) {
    const lines = renderedLineCount(el);
    const signals = [
      { signal: 'estimated-width-ratio', value: Math.round(widthRatio * 100) / 100 },
      { signal: 'rendered-line-count', value: lines }
    ];
    if (lines !== null && lines > 1) {
      return {
        lean: {
          toward: 'fail',
          why: 'The text is drawn on more than one line, so it does wrap.',
          signals,
          i18n: { whyKey: 'avoidInlineSpacing_lean_why_shortTextWraps' }
        }
      };
    }
    if (lines === 1 && widthRatio < 0.5) {
      return {
        lean: {
          toward: 'pass',
          why: 'The text is drawn on one line and needs less than half of a 320-pixel line, so it is unlikely to wrap.',
          signals,
          caution:
            'A narrow container, such as a small button, can still make a few words wrap; the line count is taken at the scan viewport.',
          i18n: {
            whyKey: 'avoidInlineSpacing_lean_why_shortTextOneLine',
            cautionKey: 'avoidInlineSpacing_lean_caution_shortTextOneLine'
          }
        }
      };
    }
    return null;
  }

  const cantTellOccurrences = noWrap
    .map(({ el, props, shape }) =>
      helpers.reportOccurrence(el, {
        occurrenceOutcome: 'cantTell',
        ...noWrapLean(shape),
        summary: `This element's inline style forces ${props.join(', ')} with !important, but its text does not appear able to wrap, so the text-spacing criterion may not apply to it.`,
        hint: 'Confirm whether this text ever wraps. If it cannot, the criterion does not apply; if it can, remove !important or set a value that already meets the metric.',
        i18n: {
          summaryKey: 'avoidInlineSpacing_summary_cantTell_noSoftWrap',
          hintKey: 'avoidInlineSpacing_hint_cantTell_noSoftWrap',
          params: {
            element: (dom.tagName(el) || '').toLowerCase(),
            properties: props.join(', ')
          }
        },
        uncertainty: {
          code: 'not-computable',
          needed: 'Whether this text ever contains a soft wrap break, which needs layout.',
          evidence: {
            element: (dom.tagName(el) || '').toLowerCase(),
            properties: props,
            reasonCode: 'INLINE_SPACING_NO_SOFT_WRAP'
          }
        },
        data: {
          details: {
            reasonCode: 'INLINE_SPACING_NO_SOFT_WRAP',
            element: (dom.tagName(el) || '').toLowerCase(),
            properties: props
          }
        }
      })
    )
    .concat(
      shortText.map(({ el, props, widthRatio }) =>
        helpers.reportOccurrence(el, {
          occurrenceOutcome: 'cantTell',
          ...shortTextLean(el, widthRatio),
          summary: `This element's inline style forces ${props.join(', ')} with !important, but its text is short enough to fit on one line, so it may never wrap and the text-spacing criterion may not apply to it.`,
          hint: 'Confirm whether this text wraps at narrow widths. If it always fits on one line, the criterion does not apply; if it can wrap, remove !important or set a value that already meets the metric.',
          i18n: {
            summaryKey: 'avoidInlineSpacing_summary_cantTell_shortText',
            hintKey: 'avoidInlineSpacing_hint_cantTell_shortText',
            params: {
              element: (dom.tagName(el) || '').toLowerCase(),
              properties: props.join(', ')
            }
          },
          uncertainty: {
            code: 'not-computable',
            needed: 'Whether this text ever contains a soft wrap break, which needs layout.',
            evidence: {
              element: (dom.tagName(el) || '').toLowerCase(),
              properties: props,
              reasonCode: 'INLINE_SPACING_SHORT_TEXT'
            }
          },
          data: {
            details: {
              reasonCode: 'INLINE_SPACING_SHORT_TEXT',
              element: (dom.tagName(el) || '').toLowerCase(),
              properties: props
            }
          }
        })
      )
    )
    .concat(
      undecided.map(({ el, props, declarations }) =>
        helpers.reportOccurrence(el, {
          occurrenceOutcome: 'cantTell',
          summary: `This element's inline style sets ${declarations} with !important, but the value could not be worked out, so whether it allows the spacing users must be able to apply (line-height 1.5, letter-spacing 0.12em, word-spacing 0.16em) is unknown.`,
          hint: "Check the value by hand against line-height 1.5, letter-spacing 0.12em and word-spacing 0.16em, or use a unit the engine can work out from the element's font size.",
          i18n: {
            summaryKey: 'avoidInlineSpacing_summary_cantTell',
            hintKey: 'avoidInlineSpacing_hint_cantTell',
            params: {
              element: (dom.tagName(el) || '').toLowerCase(),
              properties: props.join(', '),
              declarations
            }
          },
          uncertainty: {
            code: 'not-computable',
            needed: 'A resolved value for the spacing declarations marked !important.',
            evidence: {
              element: (dom.tagName(el) || '').toLowerCase(),
              properties: props,
              reasonCode: 'INLINE_SPACING_NOT_RESOLVABLE'
            }
          },
          data: {
            details: {
              reasonCode: 'INLINE_SPACING_NOT_RESOLVABLE',
              element: (dom.tagName(el) || '').toLowerCase(),
              properties: props
            }
          }
        })
      )
    );

  // See helpers.resolveTieredOutcome (src/core/dom-helpers.js): a fail-tier
  // finding never silently discards the cantTell-tier findings from the same
  // run, so an undecided element survives a failure elsewhere on the page.
  const resolved = helpers.resolveTieredOutcome(
    occurrences,
    cantTellOccurrences,
    rule.defaultSeverity || 'moderate'
  );
  return {
    ruleId: rule.ruleId,
    ...resolved,
    ...(resolved.outcome === 'cantTell' ? { confidence: 'low' } : null)
  };
}

module.exports = { id, meta, runInPage };
