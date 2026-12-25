/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check css-hidden-focus
 * @atomic true
 * @summary focusable elements must be visible to sighted keyboard users
 * @standard WCAG 2.2
 * @sc 2.4.7
 * @applicability
 *   Applies to elements that are tabbable (keyboard-focusable) but are visually hidden
 *   via CSS techniques that can leave them in the tab order.
 * @expectation
 *   No element should be tabbable while visually hidden (e.g., opacity:0, clipped, off-screen).
 *   An element that CSS brings back into view when it takes focus is not
 *   hidden while focused, and is not flagged: the usual skip-link pattern
 *   (`.skip { position: absolute; left: -9999px } .skip:focus { left: 0 }`),
 *   or a hiding rule that stops applying on focus
 *   (`.visually-hidden-focusable:not(:focus) { clip: rect(0 0 0 0) }`).
 *   A focus rule nested in another (`.skip { &:focus { top: 0 } }`) counts
 *   as written out; a shadow root's `::slotted(a:focus)` counts for the
 *   elements assigned to its slots; one whose focus is inside `:has()`
 *   counts, for its subject, as `:focus-within` does. A focus rule that isn't `!important`
 *   doesn't override an `!important` declaration that hides the element.
 * @reports
 *   - `metrics.visibilityHints`: how the element is hidden while it can
 *     take focus: `opacityZero`, `offscreen`, `clipped` (a clip or
 *     clip-path to nothing, or a transform or scale drawing it with no
 *     area, as `scale(0)`) or `zeroSizeOverflowHidden` (no size, with
 *     overflow hidden) by its own styles; when they show it, `outOfReach` (a container is positioned
 *     off screen, or is fixed and clips its content where its px lengths
 *     put it wholly outside the viewport, or, in a browser, the box focus would show lies where no
 *     scrolling reaches) or `containerClipped` (a container is clipped to
 *     nothing, has no size with overflow hidden, or is scaled to nothing,
 *     or, in a browser, the element lies wholly outside a container with
 *     `overflow: clip`, which focus doesn't scroll).
 *   - `runtimeProbe`: `null` unless focusing the element moved focus
 *     straight to another element
 *     (`cssHiddenTabbable_runtimeRedirect_needsReview`). Then it holds
 *     `redirected: true` and the tag and id of the element focus moved to
 *     (`redirectedToTag`, `redirectedToId`). Only the first three hidden
 *     elements are tried this way.
 * @reason-codes
 *   - `cssHiddenTabbable_needsFocusStateVerification` (cantTell): an element
 *     in the tab order is hidden by CSS and no focus rule brings it into
 *     view, so a keyboard user may not see where focus is.
 *     It leans fail when the element is out of view where it lies:
 *     `outOfReach` (a container is positioned off screen, or, in a browser,
 *     the element's box lies where no scrolling reaches, whether its own
 *     position or a container's puts it there), `offscreen` (its own styles
 *     position it off screen; a text-indent that moves only its text leaves
 *     its box and focus ring in view, and doesn't lean) or `containerClipped` (a container clips it to
 *     nothing); no focus rule brings it into view; and no script is known
 *     to react to its focus (no `onfocus` or `onfocusin` attribute on it or
 *     a container, and no focus listener the listener hook saw). Without
 *     the hook, the lean says a script may still show it. Hidden by its own
 *     opacity, clip or lack of size alone (`opacityZero`, `clipped`,
 *     `zeroSizeOverflowHidden`), it gets no lean: a custom checkbox hides
 *     its input that way and draws focus on the box beside it. A checkbox
 *     or radio input gets none either way, as such a control may also move
 *     its input off screen and show focus on its label.
 *     Basis: WCAG 2.4.7 (not settled).
 *   - `cssHiddenTabbable_runtimeRedirect_needsReview` (cantTell): an element
 *     in the tab order is hidden by CSS, but focusing it moved focus
 *     straight to another element, as a focus trap's sentinel does; whether
 *     focus can stay on it is for a person to check.
 *     Basis: WCAG 2.4.7 (not settled).
 * @implementation-notes
 * - This rule intentionally targets CSS techniques that *can* keep an element focusable.
 * - Elements removed from rendering (display:none, visibility:hidden, [hidden]) are excluded.
 *   visibility:hidden is inherited, so an element set back to
 *   visibility:visible inside such a container is drawn and is in scope.
 * - A position:fixed box that clips its content (overflow hidden or clip
 *   on that axis) and whose px lengths end at or beyond a viewport edge
 *   (`top: -1px; height: 1px`, with its padding, border and margin) is off
 *   screen for good: a fixed box doesn't scroll. This is read without
 *   layout, so jsdom reports it too; a length that needs layout (%, em in
 *   jsdom) is left to the browser's measurement.
 * - The element's own styles and its containers' are read from computed
 *   style, which jsdom has too. Only in a browser is the rendered box also
 *   measured, to find a container slid out of view by a transform: focus
 *   scrolls the scroll containers the element is in, so the outermost one
 *   below <body> is what is measured. A container's clip, clip-path or
 *   transform to nothing hides everything in it; its position off screen
 *   and its overflow reach only what its containing-block chain runs
 *   through, which an absolutely positioned or fixed box may leave, and
 *   overflow clips nothing on an inline box. A container at opacity 0 is not
 *   counted, and neither is a container that a :focus-within (or other
 *   focus) rule reaches, since it may come into view with the focus.
 * - The focused style is first worked out from the stylesheets: a DOM
 *   emulator does not restyle `:focus`. Rules whose subject
 *   carries `:focus`, `:focus-visible` or `:focus-within` (or an ancestor
 *   carries `:focus-within`) are laid over the computed style in document
 *   order; a rule written `:not(:focus)` / `:not(:focus-within)` /
 *   `:not(:focus-visible)` has its declarations reset to their initial values.
 *   Inline style outranks a stylesheet rule unless the rule is `!important`.
 *   The overlay ignores specificity among the focus rules, and cross-origin
 *   stylesheets cannot be read, so their focus rules are not seen. Sheets
 *   adopted by the document and those of each open shadow root are read
 *   too; a shadow root's rules reach only the elements in it.
 * - In a browser, the elements left are focused for a moment, and one that
 *   comes into view is not reported: up to 40 of them, until four stay
 *   hidden, leaving out checkbox and radio inputs. This sees what a style sheet
 *   the page can't read does on focus. The page's focus listeners don't
 *   hear of it, all but a capturing one on the window.
 * - To see whether the page redirects focus, up to three candidates are
 *   focused for a moment. Focus then goes back where it was, or is blurred
 *   when nothing had it, so the rules after this one and a later scan see
 *   the page as it was. The page's own focus handlers still run.
 */

const id = 'css-hidden-focus';

const meta = {
  title: 'Focusable elements must not be visually hidden',
  description:
    'Checks that keyboard-focusable elements are not visually hidden by CSS techniques that can leave them in the tab order.',
  i18n: {
    titleKey: 'cssHidden_focus_title',
    descriptionKey: 'cssHidden_focus_description'
  },
  helpUrl: null,
  tags: ['wcag2aa', 'wcag247', 'navigation', 'focus', 'css', 'atomic', 'manual'],
  wcagSc: ['2.4.7'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.4.7',
      title: 'Focus Visible',
      conformanceLevel: 'AA'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'focusNotShown',
      when: 'The element takes keyboard focus while hidden, and nothing shows it when it is focused.',
      why: "A sighted keyboard user loses track of focus: they can't see where it is or what pressing a key will do.",
      i18n: {
        whenKey: 'cssHidden_focus_severity_focusNotShown_when',
        whyKey: 'cssHidden_focus_severity_focusNotShown_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'low',
  coverage: {
    facetsBySc: {
      '2.4.7': ['css-hidden-focusable']
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, root, helpers, rule } = ctx;
  const safeRoot = root || document;

  const queryAllSmart =
    helpers && typeof helpers.queryAllSmart === 'function' ? helpers.queryAllSmart : null;
  const getFocusableInfo =
    helpers && typeof helpers.getFocusableInfo === 'function' ? helpers.getFocusableInfo : null;
  const isDomVisibleEligible =
    helpers && typeof helpers.isDomVisibleEligible === 'function'
      ? helpers.isDomVisibleEligible
      : null;
  const reportOccurrence =
    helpers && typeof helpers.reportOccurrence === 'function' ? helpers.reportOccurrence : null;

  const trim = (v) => (v == null ? '' : String(v)).trim();
  const lower = (v) => trim(v).toLowerCase();

  function qAll(sel) {
    try {
      if (queryAllSmart) {
        const r = queryAllSmart(sel);
        if (Array.isArray(r)) return r;
        return [...(r || [])];
      }
    } catch {
      // fall through
    }
    try {
      if (safeRoot && typeof dom.get(safeRoot, 'querySelectorAll') === 'function')
        return [...dom.querySelectorAll(safeRoot, sel)];
    } catch {
      // fall through
    }
    return [];
  }

  function getComputedStyleSafe(el) {
    try {
      const w =
        document && dom.defaultView(document)
          ? dom.defaultView(document)
          : typeof window !== 'undefined'
            ? window
            : null;
      return w && w.getComputedStyle ? w.getComputedStyle(el) : null;
    } catch {
      return null;
    }
  }

  // Returns deterministic "visually hidden but can remain focusable" hints.
  function getVisibilityHints(el) {
    if (!el) return [];
    return hintsFromStyle(getComputedStyleSafe(el), el, el);
  }

  // The same hints, read off any object carrying the computed-style fields
  // used below (a CSSStyleDeclaration, or the focused-state overlay). With
  // `el`, a clip jsdom's parser dropped (rect(0 0 0 0) reads as auto) is
  // read as declared (helpers.isElementClipHidden). `box` is the element
  // whose box the styles are for, which says whether its overflow clips.
  function hintsFromStyle(cs, el, box) {
    const out = [];

    // opacity:0
    try {
      const rawOp = cs && cs.opacity != null ? String(cs.opacity).trim() : '';
      const op = rawOp ? Number.parseFloat(rawOp) : 1;
      if (Number.isFinite(op) && op <= 0.0001) out.push('opacityZero');
    } catch {}

    // clip / clip-path
    try {
      const clipHidden =
        el && typeof helpers.isElementClipHidden === 'function'
          ? helpers.isElementClipHidden(el, cs)
          : helpers.isClipHidden(cs);
      if (clipHidden) out.push('clipped');
      // A transform or scale drawing the box with no area (scale(0)) hides
      // it as a clip to nothing does, as it does a container.
      else if (scaledToNothing(cs)) out.push('clipped');
    } catch {}

    // zero-size + overflow hidden/clip
    try {
      const wv = cs && cs.width != null ? String(cs.width).trim() : '';
      const hv = cs && cs.height != null ? String(cs.height).trim() : '';
      const ov = cs && cs.overflow != null ? String(cs.overflow).trim().toLowerCase() : '';
      const isZeroW = wv === '0px' || wv === '0';
      const isZeroH = hv === '0px' || hv === '0';
      const hidesOverflow = ov === 'hidden' || ov === 'clip';
      // With overflow: clip, an overflow-clip-margin shows what overflows
      // up to that far past the box, so a box of no height still shows
      // the first line of what it holds.
      // (helpers.overflowClipWindow: the window the margin opens, null
      // where none shows).
      const win =
        box && typeof helpers.overflowClipWindow === 'function'
          ? helpers.overflowClipWindow(box, cs)
          : null;
      const showsOverflow = (axis) => !!win && (axis === 'x' ? win.w > 0 : win.h > 0);
      if (
        ((isZeroW && !showsOverflow('x')) || (isZeroH && !showsOverflow('y'))) &&
        hidesOverflow &&
        clipsOverflow(box)
      )
        out.push('zeroSizeOverflowHidden');
    } catch {}

    // off-screen heuristic (absolute/fixed + left/top <= -5000 OR text-indent <= -5000)
    try {
      if (positionedOffscreen(cs)) out.push('offscreen');
      const ind = pxLoose(cs && cs.textIndent);
      if (ind != null && ind <= -5000) out.push('offscreen');
    } catch {}

    // Dedup
    const seen = new Set();
    const uniq = [];
    for (const k of out) {
      const kk = String(k);
      if (!seen.has(kk)) {
        seen.add(kk);
        uniq.push(kk);
      }
    }
    return uniq;
  }

  // Whether overflow can clip anything on the element's box: it does nothing
  // on an inline box or one with display: contents, which still report the
  // overflow, and a width or height, as declared.
  function clipsOverflow(el) {
    if (!el || typeof helpers.overflowClipAxes !== 'function') return true;
    const cs =
      (typeof helpers.computedStyle === 'function' && helpers.computedStyle(el)) ||
      getComputedStyleSafe(el) ||
      {};
    return !!helpers.overflowClipAxes(el, {
      display: cs.display,
      position: cs.position,
      float: cs.float,
      overflowX: 'hidden',
      overflowY: 'hidden'
    });
  }

  // The first number in a computed length, or null for none or auto.
  function pxLoose(v) {
    const s = trim(v).toLowerCase();
    if (!s || s === 'auto') return null;
    const m = s.match(/-?\d+(\.\d+)?/);
    if (!m) return null;
    const n = Number.parseFloat(m[0]);
    return Number.isFinite(n) ? n : null;
  }
  // Whether the box itself is positioned off screen: absolute or fixed at
  // left/top <= -5000px, or a fixed box wholly outside the viewport. A
  // text-indent moves only the text: the box, and a focus ring on it, stay
  // in view (a logo link replaced by its background image).
  function positionedOffscreen(cs) {
    if (!cs) return false;
    const pos = lower(cs.position);
    if (pos !== 'absolute' && pos !== 'fixed') return false;
    const l = pxLoose(cs.left);
    const t = pxLoose(cs.top);
    if ((l != null && l <= -5000) || (t != null && t <= -5000)) return true;
    return pos === 'fixed' && !!fixedBoxOutsideViewport(cs);
  }

  // A length in px as computed style gives it ('12px', '0'), or null for
  // anything that needs layout to resolve (auto, %, em in jsdom).
  function pxOf(v) {
    const s = trim(v).toLowerCase();
    if (s === '0') return 0;
    const m = /^(-?\d*\.?\d+)px$/.exec(s);
    return m ? Number.parseFloat(m[1]) : null;
  }
  const BORDER_KEYWORDS = { thin: 1, medium: 3, thick: 5 };
  function borderOf(cs, side) {
    const style = trim(cs['border' + side + 'Style']).toLowerCase();
    if (!style || style === 'none' || style === 'hidden') return 0;
    const w = trim(cs['border' + side + 'Width']).toLowerCase();
    return Object.prototype.hasOwnProperty.call(BORDER_KEYWORDS, w) ? BORDER_KEYWORDS[w] : pxOf(w);
  }
  // Whether the box clips what overflows it on one axis. jsdom leaves
  // overflow-x/-y at visible when only the shorthand is set, so the
  // shorthand ('hidden', or 'visible hidden' for x then y) is read too.
  function clipsAxis(cs, axis) {
    const own = trim(axis === 'x' ? cs.overflowX : cs.overflowY).toLowerCase();
    if (own === 'hidden' || own === 'clip') return true;
    const parts = trim(cs.overflow).toLowerCase().split(/\s+/).filter(Boolean);
    const v = axis === 'x' ? parts[0] : parts[1] || parts[0];
    return v === 'hidden' || v === 'clip';
  }
  // A position:fixed box that clips its content and lies wholly outside the
  // viewport on one side, from its computed lengths alone: `top: -1px;
  // height: 1px; overflow-y: hidden` ends where the viewport starts. A fixed
  // box doesn't scroll, so focus can't bring it, or anything in it, into
  // view. Only lengths in px are read, so nothing that needs layout to
  // resolve is guessed; the browser measures those itself (outOfReach).
  // Returns the declarations that place it there, for the message, or ''.
  function fixedBoxOutsideViewport(cs) {
    const borderBox = trim(cs.boxSizing).toLowerCase() === 'border-box';
    const axes = [
      { axis: 'y', size: 'height', start: ['Top', 'top'], end: ['Bottom', 'bottom'] },
      { axis: 'x', size: 'width', start: ['Left', 'left'], end: ['Right', 'right'] }
    ];
    for (const a of axes) {
      if (!clipsAxis(cs, a.axis)) continue;
      const size = pxOf(cs[a.size]);
      if (size == null) continue;
      let extent = size;
      if (!borderBox) {
        const box = [
          pxOf(cs['padding' + a.start[0]]),
          pxOf(cs['padding' + a.end[0]]),
          borderOf(cs, a.start[0]),
          borderOf(cs, a.end[0])
        ];
        if (box.some((n) => n == null)) continue;
        extent += box.reduce((s, n) => s + n, 0);
      }
      // The start offset wins when both are set, as it does in a
      // left-to-right, top-to-bottom page.
      const [side, prop] = trim(cs[a.start[1]]).toLowerCase() !== 'auto' ? a.start : a.end;
      const offset = pxOf(cs[prop]);
      const margin = pxOf(cs['margin' + side]);
      if (offset != null && margin != null && offset + margin + extent <= 0)
        return `position: fixed; ${prop}: ${trim(cs[prop])}; ${a.size}: ${trim(cs[a.size])}`;
    }
    return '';
  }

  // ---- Focused state, worked out from the stylesheets ----
  const CSS_STYLE_RULE = 1;
  const MAX_RULE_DEPTH = 10;
  const FOCUS_STATE = /:focus(?:-visible|-within)?(?![-\w])/g;
  const OWN_FOCUS_STATE = /:focus(?:-visible)?(?![-\w])/;
  const NOT_FOCUS_STATE = /:not\(\s*:focus(?:-visible|-within)?\s*\)/g;
  // Longhand name -> computed-style field read by hintsFromStyle.
  const HINT_PROPS = {
    opacity: 'opacity',
    clip: 'clip',
    'clip-path': 'clipPath',
    width: 'width',
    height: 'height',
    overflow: 'overflow',
    position: 'position',
    left: 'left',
    top: 'top',
    'text-indent': 'textIndent',
    transform: 'transform',
    translate: 'translate',
    scale: 'scale',
    // What says whether a fixed box lies outside the viewport.
    bottom: 'bottom',
    right: 'right',
    'overflow-x': 'overflowX',
    'overflow-y': 'overflowY',
    'box-sizing': 'boxSizing',
    'margin-top': 'marginTop',
    'margin-right': 'marginRight',
    'margin-bottom': 'marginBottom',
    'margin-left': 'marginLeft',
    'padding-top': 'paddingTop',
    'padding-right': 'paddingRight',
    'padding-bottom': 'paddingBottom',
    'padding-left': 'paddingLeft',
    'border-top-width': 'borderTopWidth',
    'border-right-width': 'borderRightWidth',
    'border-bottom-width': 'borderBottomWidth',
    'border-left-width': 'borderLeftWidth',
    'border-top-style': 'borderTopStyle',
    'border-right-style': 'borderRightStyle',
    'border-bottom-style': 'borderBottomStyle',
    'border-left-style': 'borderLeftStyle'
  };
  const INITIAL_VALUES = {
    opacity: '1',
    clip: 'auto',
    'clip-path': 'none',
    width: 'auto',
    height: 'auto',
    overflow: 'visible',
    position: 'static',
    left: 'auto',
    top: 'auto',
    'text-indent': '0px',
    transform: 'none',
    translate: 'none',
    scale: 'none',
    bottom: 'auto',
    right: 'auto',
    'overflow-x': 'visible',
    'overflow-y': 'visible',
    'box-sizing': 'content-box',
    'margin-top': '0px',
    'margin-right': '0px',
    'margin-bottom': '0px',
    'margin-left': '0px',
    'padding-top': '0px',
    'padding-right': '0px',
    'padding-bottom': '0px',
    'padding-left': '0px',
    'border-top-width': 'medium',
    'border-right-width': 'medium',
    'border-bottom-width': 'medium',
    'border-left-width': 'medium',
    'border-top-style': 'none',
    'border-right-style': 'none',
    'border-bottom-style': 'none',
    'border-left-style': 'none'
  };

  function splitTopLevel(text, separators) {
    const parts = [];
    let depth = 0;
    let current = '';
    for (const ch of String(text || '')) {
      if (ch === '(') depth += 1;
      if (ch === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && separators.indexOf(ch) !== -1) {
        parts.push(current);
        current = '';
        continue;
      }
      current += ch;
    }
    parts.push(current);
    return parts.map(trim).filter(Boolean);
  }

  function hasPseudoElement(part) {
    return /::[a-z-]+/i.test(part) || /:(before|after)\b/i.test(part);
  }

  // Selector for the element while it has focus, or null when the rule
  // cannot apply to it then (`.a:focus .b`: .a cannot have focus while .b
  // does).
  function focusedBase(part) {
    const compounds = splitTopLevel(part, [' ', '>', '+', '~']);
    for (let i = 0; i < compounds.length - 1; i++) {
      if (OWN_FOCUS_STATE.test(compounds[i])) return null;
    }
    // `:focus` standing alone in a compound becomes `*`, then every focus
    // state is dropped: while focused, the element matches them all.
    return trim(part.replace(/(^|[\s>+~(])(?=:focus)/g, '$1*').replace(FOCUS_STATE, '')) || '*';
  }

  const ESCAPED_COLON = '\u0001';
  function unescapeColons(selector) {
    return selector.split(ESCAPED_COLON).join('\\:');
  }

  // Whether a style may make one of HINT_PROPS !important, by the names it
  // declares: one of them, or a shorthand that sets some.
  const HINT_SHORTHAND = /^(all|inset|margin|padding|border)(-|$)/;
  function mayMakeHintImportant(style) {
    for (let i = 0; i < style.length; i++) {
      const name = style[i];
      if (
        (Object.prototype.hasOwnProperty.call(HINT_PROPS, name) || HINT_SHORTHAND.test(name)) &&
        style.getPropertyPriority(name)
      )
        return true;
    }
    return false;
  }

  let focusRules = null;
  let importantRules = [];
  // Rules with no focus state count only for what they make !important: each
  // is read when a focus rule sets a property it makes !important.
  let unreadRules = [];
  let sheetRoot = null;
  let considerRule = null;
  const importantPropsRead = new Set();
  function importantRulesFor(p) {
    if (importantPropsRead.has(p)) return importantRules;
    importantPropsRead.add(p);
    const left = [];
    try {
      for (const rule of unreadRules) {
        if (String(rule.style.getPropertyPriority(p) || '') !== 'important') {
          left.push(rule);
          continue;
        }
        sheetRoot = rule.root;
        if (mayMakeHintImportant(rule.style)) considerRule(rule);
      }
      unreadRules = left;
    } catch {
      // the rules read so far count
    }
    return importantRules;
  }
  function getFocusRules() {
    if (focusRules) return focusRules;
    focusRules = [];
    importantRules = [];
    unreadRules = [];
    considerRule = consider;
    function consider(cssRule) {
      const style = cssRule.style;
      const props = Object.keys(HINT_PROPS).filter((p) => trim(style.getPropertyValue(p)));
      if (!props.length) return;
      // A hiding declaration made !important, which a focus rule that isn't
      // can't override.
      const important = props.filter(
        (p) => String(style.getPropertyPriority(p) || '') === 'important'
      );
      for (const raw of splitTopLevel(cssRule.selectorText, [','])) {
        // A colon escaped with a backslash is part of a name, not a
        // pseudo-class: GOV.UK Frontend styles a class called ":focus" as
        // `.\:focus`. Escaped colons are hidden from the focus patterns
        // and put back in the selector the element is matched against.
        let part = raw.replace(/\\:/g, ESCAPED_COLON);
        // A shadow root's `::slotted(a:focus)` styles the element slotted
        // into its slot, a light DOM element: read as its argument, for
        // elements assigned to a slot of that root the part before it
        // matches (`slot`, or any slot where none is written).
        let slot = null;
        const slotted = /^([^]*?)::slotted\(([^]*)\)\s*$/.exec(part);
        if (slotted) {
          const before = slotted[1];
          slot = !trim(before) ? '*' : /[\s>+~]$/.test(before) ? `${trim(before)} *` : trim(before);
          part = slotted[2];
        }
        if (hasPseudoElement(part)) continue;
        NOT_FOCUS_STATE.lastIndex = 0;
        if (NOT_FOCUS_STATE.test(part)) {
          const base = trim(part.replace(NOT_FOCUS_STATE, '')) || '*';
          FOCUS_STATE.lastIndex = 0;
          if (!FOCUS_STATE.test(base))
            focusRules.push({
              kind: 'notFocus',
              base: unescapeColons(base),
              style,
              props,
              root: sheetRoot,
              slot,
              within: /:focus-within/.test(part)
            });
          continue;
        }
        FOCUS_STATE.lastIndex = 0;
        if (!FOCUS_STATE.test(part)) {
          if (important.length)
            importantRules.push({
              selector: unescapeColons(part),
              props: important,
              root: sheetRoot,
              slot
            });
          continue;
        }
        // Focus inside a :has() (`body:has(nav a:focus) nav`): the subject is
        // a container that may come into view while something in it has
        // focus, as with :focus-within.
        if (/:has\([^]*:focus/.test(part)) {
          FOCUS_STATE.lastIndex = 0;
          focusRules.push({
            kind: 'focus',
            base: unescapeColons(trim(part.replace(FOCUS_STATE, '')) || '*'),
            style,
            props,
            root: sheetRoot,
            slot,
            within: true
          });
          continue;
        }
        const base = focusedBase(part);
        if (base)
          focusRules.push({
            kind: 'focus',
            base: unescapeColons(base),
            style,
            props,
            root: sheetRoot,
            slot,
            within: /:focus-within/.test(part)
          });
      }
    }
    // A rule nested in a style rule (CSS nesting: `.skip { &:focus {...} }`)
    // has its `&` read as the parent's selector, and a selector with none
    // as a descendant of it.
    function nestedSelector(selector, parent) {
      if (!parent) return selector;
      return splitTopLevel(selector, [','])
        .map((part) =>
          part.indexOf('&') !== -1
            ? part.split('&').join(':is(' + parent + ')')
            : ':is(' + parent + ') ' + part
        )
        .join(', ');
    }
    const conditionApplies = (x) =>
      typeof helpers.cssConditionApplies === 'function' ? helpers.cssConditionApplies(x) : true;
    const defer = (rule) => unreadRules.push(rule);
    function walk(rules, depth, parent) {
      if (!rules || depth > MAX_RULE_DEPTH) return;
      for (const cssRule of rules) {
        // @media print and the like style nothing on the screen scanned.
        if (!cssRule || !conditionApplies(cssRule)) continue;
        let nested;
        try {
          nested = cssRule.cssRules || null;
        } catch {
          nested = null;
        }
        if (cssRule.type === CSS_STYLE_RULE && cssRule.selectorText) {
          const selectorText = nestedSelector(cssRule.selectorText, parent);
          const rule = { selectorText, style: cssRule.style, root: sheetRoot };
          if (rule.style) (selectorText.includes(':focus') ? consider : defer)(rule);
          if (nested && nested.length) walk(nested, depth + 1, selectorText);
          continue;
        }
        if (nested) walk(nested, depth + 1, parent);
      }
    }
    try {
      // The document's sheets, adopted ones too, and each open shadow
      // root's, whose rules reach only the elements of that root.
      const sheets = helpers.getStyleSheets
        ? helpers.getStyleSheets()
        : [...(dom.styleSheets(document) || [])].map((sheet) => ({ sheet, root: document }));
      for (const { sheet, root } of sheets) {
        if (!conditionApplies(sheet)) continue;
        sheetRoot = root;
        // Another origin's sheet: its text from engineOptions.styleSheetTexts, if
        // given (helpers.cssRulesOf); otherwise not inspectable.
        let rules = null;
        try {
          rules = helpers.cssRulesOf ? helpers.cssRulesOf(sheet) : sheet && sheet.cssRules;
        } catch {
          continue;
        }
        if (rules) walk(rules, 0, '');
      }
    } catch {
      // no readable stylesheets
    }
    return focusRules;
  }

  // Whether a rule read from the sheets reaches the element: a shadow
  // root's rules reach only the elements in it.
  function ruleReaches(el, r, selector) {
    // A ::slotted() rule reaches the elements assigned to a slot of its
    // root, not the elements in it.
    if (r.slot) {
      try {
        const assigned = dom.get(el, 'assignedSlot');
        if (!assigned || dom.getRootNode(assigned) !== r.root) return false;
        if (!matchesSafe(assigned, r.slot)) return false;
      } catch {
        return false;
      }
      return matchesSafe(el, selector);
    }
    if (r.root && r.root !== document) {
      try {
        if (dom.getRootNode(el) !== r.root) return false;
      } catch {
        return false;
      }
    }
    return matchesSafe(el, selector);
  }
  function matchesSafe(el, selector) {
    try {
      return typeof dom.get(el, 'matches') === 'function' && dom.matches(el, selector);
    } catch {
      return false;
    }
  }

  // Whether a focus rule's declaration of `p` takes effect on the element:
  // an !important one does; one that isn't loses to inline style and to an
  // !important declaration of the element's other rules or inline style.
  function focusRuleSets(el, r, p, inlineHas) {
    if (String(r.style.getPropertyPriority(p) || '') === 'important') return true;
    if (inlineHas(p)) return false;
    return !importantRulesFor(p).some(
      (ir) => ir.props.indexOf(p) !== -1 && ruleReaches(el, ir, ir.selector)
    );
  }
  function inlineHasOf(el) {
    const inline = dom.get(el, 'style') || null;
    return (p) => {
      try {
        return !!(inline && trim(inline.getPropertyValue(p)));
      } catch {
        return false;
      }
    };
  }

  // The visibility hints the element would have while focused, or null when
  // no focus-dependent rule reaches it.
  function focusedVisibilityHints(el) {
    const rules = getFocusRules().filter((r) => ruleReaches(el, r, r.base));
    if (!rules.length) return null;
    const inlineHas = inlineHasOf(el);
    const overlay = {};
    for (const r of rules) {
      if (r.kind !== 'notFocus') continue;
      for (const p of r.props) if (!inlineHas(p)) overlay[p] = INITIAL_VALUES[p];
    }
    for (const r of rules) {
      if (r.kind !== 'focus') continue;
      for (const p of r.props) {
        if (!focusRuleSets(el, r, p, inlineHas)) continue;
        overlay[p] = trim(r.style.getPropertyValue(p));
      }
    }
    const cs = getComputedStyleSafe(el);
    const focused = {};
    for (const p of Object.keys(HINT_PROPS)) {
      const field = HINT_PROPS[p];
      focused[field] = Object.prototype.hasOwnProperty.call(overlay, p)
        ? overlay[p]
        : cs
          ? cs[field]
          : '';
    }
    // A focus rule that sets clip decides it; otherwise the clip as declared
    // stands, which jsdom may have dropped from the computed style.
    return hintsFromStyle(
      focused,
      Object.prototype.hasOwnProperty.call(overlay, 'clip') ? null : el,
      el
    );
  }

  function getFocusableInfoSafe(el) {
    if (!getFocusableInfo) return null;
    try {
      return getFocusableInfo(el, ctx);
    } catch {
      return null;
    }
  }

  function getDeepActiveElement(docRef) {
    let cur = docRef && dom.activeElement(docRef) ? dom.activeElement(docRef) : null;
    let guard = 0;
    while (cur && dom.shadowRoot(cur) && dom.activeElement(dom.shadowRoot(cur)) && guard++ < 20) {
      cur = dom.activeElement(dom.shadowRoot(cur));
    }
    return cur;
  }

  function focusElementSafe(el) {
    if (!el || typeof dom.get(el, 'focus') !== 'function') return false;
    try {
      dom.focus(el, { preventScroll: true });
      return true;
    } catch {
      try {
        dom.focus(el);
        return true;
      } catch {
        return false;
      }
    }
  }

  function runFocusObservationWindow(docRef, fn) {
    const w =
      docRef && dom.defaultView(docRef)
        ? dom.defaultView(docRef)
        : typeof window !== 'undefined'
          ? window
          : null;
    if (!w || typeof fn !== 'function') return;

    const originalSetTimeout = typeof w.setTimeout === 'function' ? w.setTimeout.bind(w) : null;
    const originalRequestAnimationFrame =
      typeof w.requestAnimationFrame === 'function' ? w.requestAnimationFrame.bind(w) : null;
    const originalQueueMicrotask =
      typeof w.queueMicrotask === 'function' ? w.queueMicrotask.bind(w) : null;

    const queuedMicrotasks = [];
    const queuedRaf = [];
    const queuedTimers = [];
    let fakeTimerId = 1;

    const patchedSetTimeout = function (cb, delay) {
      const d = Number.isFinite(Number(delay)) ? Number(delay) : 0;
      if (typeof cb === 'function' && d <= 200) {
        const args = [];
        for (let i = 2; i < arguments.length; i++) args.push(arguments[i]);
        queuedTimers.push({ delay: d, cb: () => cb.apply(w, args) });
        return fakeTimerId++;
      }
      if (originalSetTimeout) return originalSetTimeout.apply(w, arguments);
      return fakeTimerId++;
    };

    const patchedRaf = function (cb) {
      if (typeof cb === 'function') {
        queuedRaf.push(cb);
        return fakeTimerId++;
      }
      if (originalRequestAnimationFrame) return originalRequestAnimationFrame.apply(w, arguments);
      return fakeTimerId++;
    };

    const patchedQueueMicrotask = function (cb) {
      if (typeof cb === 'function') queuedMicrotasks.push(cb);
    };

    try {
      if (originalSetTimeout) w.setTimeout = patchedSetTimeout;
      if (originalRequestAnimationFrame) w.requestAnimationFrame = patchedRaf;
      if (originalQueueMicrotask) w.queueMicrotask = patchedQueueMicrotask;
      fn();

      let guard = 0;
      while (
        (queuedMicrotasks.length || queuedRaf.length || queuedTimers.length) &&
        guard++ < 100
      ) {
        while (queuedMicrotasks.length) {
          const mt = queuedMicrotasks.shift();
          try {
            mt();
          } catch {}
        }
        while (queuedRaf.length) {
          const rf = queuedRaf.shift();
          try {
            rf(16);
          } catch {}
        }
        if (queuedTimers.length) {
          queuedTimers.sort((a, b) => a.delay - b.delay);
          const tt = queuedTimers.shift();
          try {
            tt.cb();
          } catch {}
        }
      }
    } finally {
      if (originalSetTimeout) w.setTimeout = originalSetTimeout;
      if (originalRequestAnimationFrame) w.requestAnimationFrame = originalRequestAnimationFrame;
      if (originalQueueMicrotask) w.queueMicrotask = originalQueueMicrotask;
    }
  }

  // Put focus back where it was before a probe. Focusing the body does
  // nothing, so when nothing had focus the probed element (or wherever the
  // page sent focus) is blurred instead. Left focused, a skip link that CSS
  // reveals on focus would be visible to every rule after this one and to
  // the next scan of the page.
  function restoreFocus(before) {
    const now = getDeepActiveElement(document);
    if (now === before) return;
    const hadFocus =
      before && before !== dom.body(document) && before !== dom.documentElement(document);
    if (hadFocus && focusElementSafe(before) && getDeepActiveElement(document) === before) return;
    try {
      if (now && typeof dom.get(now, 'blur') === 'function') dom.blur(now);
    } catch {}
  }

  // Runs fn with the page's focus listeners kept from hearing about it, all
  // but a capturing listener the page put on the window before the scan.
  const FOCUS_MOVES = ['focus', 'focusin', 'blur', 'focusout'];
  function withoutFocusListeners(fn) {
    const quiet = (e) => e.stopImmediatePropagation();
    for (const type of FOCUS_MOVES) dom.addEventListener(view, type, quiet, true);
    try {
      return fn();
    } finally {
      for (const type of FOCUS_MOVES) dom.removeEventListener(view, type, quiet, true);
    }
  }

  // Ends the transitions focus started, so the box is where they lead.
  // Returns whether there were any.
  function finishTransitions(nodes) {
    let any = false;
    for (const n of nodes) {
      if (typeof dom.get(n, 'getAnimations') !== 'function') continue;
      for (const a of dom.getAnimations(n)) {
        if (!a.transitionProperty) continue;
        any = true;
        try {
          a.finish();
        } catch {}
      }
    }
    return any;
  }

  // Whether a keyframe animation runs on any of them: it may still bring the
  // element into view.
  function isAnimated(nodes) {
    return nodes.some(
      (n) =>
        typeof dom.get(n, 'getAnimations') === 'function' &&
        dom.getAnimations(n).some((a) => !a.transitionProperty)
    );
  }

  // In a browser: whether the element is in view while it has focus, by
  // focusing it. This sees what the page's CSS does where its rules can't
  // be read, as in a style sheet from another origin. 'shown', 'hidden' where
  // its box is out of view, or null where the look can't say.
  function lookWhileFocused(el) {
    if (!pageGeometry().layout) return null;
    const before = getDeepActiveElement(document);
    if (before === el) return null;
    const nodes = [el, ...containersOf(el)];
    try {
      return withoutFocusListeners(() => {
        let moved = false;
        try {
          if (!focusElementSafe(el) || getDeepActiveElement(document) !== el) return null;
          moved = finishTransitions(nodes);
          if (nodes.some((n) => hintsFromStyle(getComputedStyleSafe(n), null, n).length))
            return isAnimated(nodes) ? null : 'hidden';
          const r = dom.getBoundingClientRect(el);
          if (!r || r.width < 2 || r.height < 2) return null;
          const chain = chainOf(el);
          if (outOfReachByLayout(el, { ...chain, box: null }) || outsideClipBox(el, chain))
            return isAnimated(nodes) ? null : 'hidden';
          const g = pageGeometry();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          if (x < 0 || y < 0 || x >= g.vw || y >= g.vh) return 'shown';
          const hit = dom.elementFromPoint(dom.getRootNode(el), x, y);
          return hit && (hit === el || dom.contains(el, hit)) ? 'shown' : null;
        } finally {
          restoreFocus(before);
          if (moved) finishTransitions(nodes);
        }
      });
    } catch {
      return null;
    }
  }

  function probeImmediateFocusRedirect(candidate) {
    if (!candidate || typeof dom.get(candidate, 'addEventListener') !== 'function') return null;

    let focusedByEvent = false;
    const onFocusCapture = () => {
      focusedByEvent = true;
    };
    try {
      dom.addEventListener(candidate, 'focus', onFocusCapture, true);
    } catch {}

    const before = getDeepActiveElement(document);
    let focused = false;
    runFocusObservationWindow(document, () => {
      focused = focusElementSafe(candidate);
    });

    try {
      dom.removeEventListener(candidate, 'focus', onFocusCapture, true);
    } catch {}
    if (!focused || !focusedByEvent) return null;

    const after = getDeepActiveElement(document);
    restoreFocus(before);

    if (!after || after === candidate) return null;
    const redirectedTag = (() => {
      try {
        return lower(dom.tagName(after) || '');
      } catch {
        return '';
      }
    })();
    const redirectedId = (() => {
      try {
        return trim(dom.get(after, 'getAttribute') && dom.getAttribute(after, 'id'));
      } catch {
        return '';
      }
    })();
    return {
      redirected: true,
      redirectedToTag: redirectedTag || null,
      redirectedToId: redirectedId || null
    };
  }

  // ---- Hidden by a container ----
  // The element's own styles may show it while a container hides it: a link
  // in a closed off-canvas menu moved off screen (left: -9999px) or slid
  // away (transform: translateX(-100%)), or in a box clipped to nothing.
  const containerStyleCache = new Map();
  // A transform or scale that draws the box with no area (scale(0),
  // scaleX(0)): nothing in it is seen. A browser gives the transform as a
  // matrix, jsdom as written.
  function scaledToNothing(cs) {
    if (!cs) return false;
    const scale = trim(cs.scale);
    if (scale && scale !== 'none' && scale.split(/\s+/).some((v) => Number.parseFloat(v) === 0))
      return true;
    const t = trim(cs.transform);
    if (!t || t === 'none') return false;
    const m = /^matrix(3d)?\(([^)]*)\)$/.exec(t);
    if (m) {
      const v = m[2].split(',').map((x) => Number.parseFloat(x));
      const [a, b, c, d] = m[1] ? [v[0], v[1], v[4], v[5]] : v;
      return [a, b, c, d].every(Number.isFinite) && a * d - b * c === 0;
    }
    return /\bscale[XY]?\(\s*-?0*\.?0+\s*[,)]/.test(t);
  }
  // A container's hints, split by what they reach. A clip, a clip-path or
  // a transform to nothing hides everything inside the container (`all`).
  // A position off screen moves, and overflow clips, only what the
  // container's containing-block chain runs through (`laidOut`): an
  // absolutely positioned box set against a box outside it, or a fixed one,
  // escapes it (helpers.containingBlockOf).
  function containerStyleHints(c) {
    if (!containerStyleCache.has(c)) {
      const cs = getComputedStyleSafe(c);
      const hs = hintsFromStyle(cs, c, c);
      const all = [];
      const laidOut = [];
      // A container at opacity 0 is left out: content faded in on scroll
      // is seen by the time a reader gets to it.
      if (hs.includes('offscreen')) laidOut.push('outOfReach');
      if (hs.includes('clipped') || scaledToNothing(cs)) all.push('containerClipped');
      if (hs.includes('zeroSizeOverflowHidden')) laidOut.push('containerClipped');
      containerStyleCache.set(c, { all, laidOut });
    }
    return containerStyleCache.get(c);
  }

  const parentOf = (n) =>
    helpers.flatParentElement ? helpers.flatParentElement(n) : dom.parentNode(n);
  const htmlEl = dom.documentElement(document);
  const bodyEl = dom.body(document);

  function containersOf(el) {
    const out = [];
    let c = parentOf(el);
    for (let steps = 0; c && c !== htmlEl && steps < 200; steps++) {
      if (dom.nodeType(c) === 1) out.push(c);
      c = parentOf(c);
    }
    return out;
  }

  // What an element's containers say, worked out once per container and
  // inherited by everything that container holds, so a page costs one pass
  // rather than one walk up the tree per focusable element: whether one is
  // positioned off screen (outOfReach) or clipped to nothing (clipped), the
  // outermost scroll container below <body> (box), and whether the chain
  // ends in a box fixed to the viewport (fixed). outOfReachBy and clippedBy
  // keep the outermost container that does it, for the message.
  //
  // Two chains are walked. What hides everything inside a container is
  // inherited down the DOM (domChainOf); what moves or clips only the boxes
  // laid out against a container is inherited down the containing-block
  // chain (layoutChainOf), which an absolutely positioned or fixed box may
  // leave: a link at position: absolute in a box of no height with
  // overflow: hidden, set against a box outside it, is drawn in full.
  const NO_CONTAINER = {
    outOfReach: false,
    clipped: false,
    outOfReachBy: null,
    clippedBy: null,
    box: null,
    fixed: false,
    clips: []
  };
  const scrolls = (v) => v === 'hidden' || v === 'auto' || v === 'scroll';
  // Walks `next` from `c` until a cached entry or the root, then folds the
  // boxes in outermost first, so an ancestor's container wins over a nearer
  // one.
  function chainWalk(c, next, cache, fold) {
    if (!c || c === htmlEl) return NO_CONTAINER;
    if (cache.has(c)) return cache.get(c);
    const pending = [];
    let n = c;
    while (n && n !== htmlEl && !cache.has(n) && pending.length < 200) {
      pending.push(n);
      n = next(n);
    }
    let acc = n && cache.has(n) ? cache.get(n) : NO_CONTAINER;
    for (let k = pending.length - 1; k >= 0; k--) {
      const e = pending[k];
      if (dom.nodeType(e) === 1) acc = fold(acc, e);
      cache.set(e, acc);
    }
    return acc;
  }
  const domChainCache = new Map();
  // A modal dialog, an open popover or a fullscreen element is drawn in the
  // top layer, out of reach of what its ancestors clip or scale away: only
  // its own styles and those of the boxes inside it apply.
  function domChainOf(c) {
    return chainWalk(c, parentOf, domChainCache, (acc, e) => {
      if (helpers.inTopLayer(e)) acc = NO_CONTAINER;
      const clipped = containerStyleHints(e).all.includes('containerClipped');
      if (!clipped || acc.clipped) return acc;
      return { ...acc, clipped: true, clippedBy: e };
    });
  }
  function containingBlockOf(el) {
    return helpers.containingBlockOf(el);
  }
  // Whether a box is position: fixed against the viewport, rather than in
  // a container that holds fixed boxes (a transform, a filter), which
  // scrolls with the page.
  function fixedToViewport(el, cs) {
    return !!cs && cs.position === 'fixed' && !containingBlockOf(el);
  }
  const layoutChainCache = new Map();
  function layoutChainOf(c) {
    return chainWalk(c, containingBlockOf, layoutChainCache, (acc, e) => {
      const own = containerStyleHints(e).laidOut;
      const cs = e === bodyEl ? null : getComputedStyleSafe(e);
      const clipping = !!cs && clipsOverflow(e);
      // A box with overflow: clip, which focus doesn't scroll: what lies
      // wholly outside it stays out of view.
      const clipX = clipping && cs.overflowX === 'clip';
      const clipY = clipping && cs.overflowY === 'clip';
      return {
        outOfReach: acc.outOfReach || own.includes('outOfReach'),
        clipped: acc.clipped || own.includes('containerClipped'),
        outOfReachBy: acc.outOfReachBy || (own.includes('outOfReach') ? e : null),
        clippedBy: acc.clippedBy || (own.includes('containerClipped') ? e : null),
        box: acc.box || (clipping && (scrolls(cs.overflowX) || scrolls(cs.overflowY)) ? e : null),
        fixed: acc.fixed || fixedToViewport(e, cs),
        clips: clipX || clipY ? acc.clips.concat([{ el: e, x: clipX, y: clipY }]) : acc.clips
      };
    });
  }
  // The element's containers: those that hide what is inside them, down
  // the DOM, and those its containing-block chain runs through.
  function chainOf(el) {
    const all = helpers.inTopLayer(el) ? NO_CONTAINER : domChainOf(parentOf(el));
    const laidOut = layoutChainOf(containingBlockOf(el));
    if (!all.clipped) return laidOut;
    return {
      ...laidOut,
      clipped: true,
      clippedBy: laidOut.clippedBy || all.clippedBy
    };
  }

  const view = (() => {
    try {
      return dom.defaultView(document) || null;
    } catch {
      return null;
    }
  })();
  // The page's own measures, read once: whether it has a layout at all, the
  // viewport, the scroll offset and extent, and its writing direction.
  let page = null;
  function pageGeometry() {
    if (page) return page;
    page = { layout: false };
    try {
      const r = dom.getBoundingClientRect(htmlEl);
      if (!view || !r || !(r.width > 0 || r.height > 0)) return page;
      const rootCs = getComputedStyleSafe(htmlEl);
      const quirks = dom.get(document, 'compatMode') === 'BackCompat';
      const se = quirks ? bodyEl : htmlEl;
      page = {
        layout: true,
        vw: Number(view.innerWidth) || 0,
        vh: Number(view.innerHeight) || 0,
        sx: Number(view.scrollX) || 0,
        sy: Number(view.scrollY) || 0,
        sw: Number(se && dom.get(se, 'scrollWidth')) || 0,
        sh: Number(se && dom.get(se, 'scrollHeight')) || 0,
        rtl: !!rootCs && rootCs.direction === 'rtl'
      };
    } catch {
      page = { layout: false };
    }
    return page;
  }

  // In a browser: whether the box focus would show lies where no scrolling
  // can bring it into view. Focus scrolls any scroll container the element
  // is in, so the box judged is that of the outermost one below <body>, or
  // the element's own when it is in none. A box fixed to the viewport is out
  // of reach when it is wholly outside the viewport; any other box when it
  // is wholly above or before the page's start (left of it, on a
  // left-to-right page) or past the extent the page scrolls to.
  function outOfReachByLayout(el, chain) {
    const g = pageGeometry();
    if (!g.layout) return false;
    const ownCs = getComputedStyleSafe(el);
    const box = chain.box || el;
    const fixed = chain.fixed || fixedToViewport(el, ownCs);
    let r;
    try {
      r = dom.getBoundingClientRect(box);
    } catch {
      return false;
    }
    if (!r) return false;
    // Wholly past an edge, and starting past it: a box with no width or
    // height that sits on the edge (an inline link around a block image, at
    // x = 0) is not out of reach.
    if (fixed) {
      if (!g.vw || !g.vh) return false;
      return (
        (r.right <= 0 && r.left < 0) ||
        (r.bottom <= 0 && r.top < 0) ||
        (r.left >= g.vw && r.right > g.vw) ||
        (r.top >= g.vh && r.bottom > g.vh)
      );
    }
    if (r.bottom + g.sy <= 0 && r.top + g.sy < 0) return true;
    if (g.sh && r.top + g.sy >= g.sh && r.bottom + g.sy > g.sh) return true;
    if (!g.rtl) {
      if (r.right + g.sx <= 0 && r.left + g.sx < 0) return true;
      if (g.sw && r.left + g.sx >= g.sw && r.right + g.sx > g.sw) return true;
    }
    return false;
  }

  // In a browser: whether the element lies wholly outside a container with
  // overflow: clip on that container's clipped axis.
  function outsideClipBox(el, chain) {
    if (!chain.clips.length || !pageGeometry().layout) return false;
    let r;
    try {
      r = dom.getBoundingClientRect(el);
    } catch {
      return false;
    }
    if (!r || (r.width === 0 && r.height === 0)) return false;
    return chain.clips.some((c) => {
      let b;
      try {
        b = dom.getBoundingClientRect(c.el);
      } catch {
        return false;
      }
      if (!b) return false;
      // An overflow-clip-margin shows what overflows up to that far past
      // the box.
      const o = helpers.overflowClipOutset(c.el);
      return (
        (c.x && (r.left >= b.right + o.r || r.right <= b.left - o.l)) ||
        (c.y && (r.top >= b.bottom + o.b || r.bottom <= b.top - o.t))
      );
    });
  }

  // The hints an element's containers give it; `containers` is listed only
  // when there are some, for containerShownOnFocus.
  function containerHints(el) {
    const chain = chainOf(el);
    const outOfReach = chain.outOfReach || outOfReachByLayout(el, chain);
    const hints = [];
    if (outOfReach) hints.push('outOfReach');
    if (chain.clipped || outsideClipBox(el, chain)) hints.push('containerClipped');
    return {
      hints,
      containers: hints.length ? containersOf(el) : [],
      cause: containerCause(chain)
    };
  }

  // The container that hides the element and the CSS that does it, as a
  // reader would find it in a stylesheet: { kind, container, css } or null.
  function containerCause(chain) {
    const px = (v) => {
      const m = String(v == null ? '' : v).match(/-?\d+(\.\d+)?/);
      return m ? Number.parseFloat(m[0]) : null;
    };
    if (chain.outOfReachBy) {
      const cs = getComputedStyleSafe(chain.outOfReachBy) || {};
      let css = '';
      for (const [prop, field] of [
        ['left', 'left'],
        ['top', 'top'],
        ['text-indent', 'textIndent']
      ]) {
        const n = px(cs[field]);
        if (n != null && n <= -5000) {
          css = `${prop}: ${trim(cs[field])}`;
          break;
        }
      }
      if (!css && lower(cs.position) === 'fixed') css = fixedBoxOutsideViewport(cs);
      return {
        kind: 'offscreen',
        container: helpers.describeElement(chain.outOfReachBy),
        css
      };
    }
    if (chain.clippedBy) {
      const cs = getComputedStyleSafe(chain.clippedBy) || {};
      let css = '';
      const clipPath = trim(cs.clipPath);
      const clip = trim(cs.clip);
      const ov = lower(cs.overflow);
      if (clipPath && clipPath !== 'none' && clipPath !== 'auto') css = `clip-path: ${clipPath}`;
      else if (clip && clip !== 'auto') css = `clip: ${clip}`;
      else if ((ov === 'hidden' || ov === 'clip') && px(cs.width) === 0) {
        css = `width: 0; overflow: ${ov}`;
      } else if ((ov === 'hidden' || ov === 'clip') && px(cs.height) === 0) {
        css = `height: 0; overflow: ${ov}`;
      } else if (trim(cs.scale) && trim(cs.scale) !== 'none') css = `scale: ${trim(cs.scale)}`;
      else if (trim(cs.transform) && trim(cs.transform) !== 'none') {
        css = `transform: ${trim(cs.transform)}`;
      }
      return { kind: 'clipped', container: helpers.describeElement(chain.clippedBy), css };
    }
    return null;
  }

  // A :focus-within rule that reaches a container (`.menu:focus-within`,
  // `.menu:focus-within .panel`, or one written `:not(:focus-within)`) may
  // bring it into view when the element takes focus. The engine can't tell
  // what it does, so the element is not asked about. A plain :focus rule
  // can't apply to a container while the element inside it has the focus.
  function containerShownOnFocus(containers) {
    const rules = getFocusRules().filter((r) => r.within);
    if (!rules.length) return false;
    return containers.some((c) => rules.some((r) => ruleReaches(c, r, r.base)));
  }

  function isTabbable(el, info) {
    const f = info || getFocusableInfoSafe(el);
    return !!(f && f.focusable && f.tabbable);
  }

  // Exclude elements that are not rendered / not in the visual rendering tree.
  function isRendered(el) {
    if (!isDomVisibleEligible) return true;
    try {
      const vis = isDomVisibleEligible(el, ctx, {
        visibilityMode: 'styleOnly',
        disableGeometry: true
      });
      if (vis && vis.eligible === false) {
        const rs = Array.isArray(vis.reasons) ? vis.reasons : [];
        // We *include* opacityZero in this rule. Everything else is treated as not rendered for this purpose.
        const nonOpacity = rs.filter((r) => String(r) !== 'opacityZero');
        if (nonOpacity.length) return false;
      }
    } catch {
      // If in doubt, keep deterministic behavior and consider it rendered.
    }
    return true;
  }
  // Whether a script reacts to the element taking focus: true when an
  // onfocus/onfocusin attribute or a listener the hook saw says so, false
  // when an early listener hook saw none, null when that can't be known.
  const FOCUS_EVENTS = ['focus', 'focusin'];
  function focusScripted(el) {
    const chain = [el, ...containersOf(el)];
    for (const a of chain) {
      try {
        if (dom.getAttribute(a, 'onfocus') != null || dom.getAttribute(a, 'onfocusin') != null)
          return true;
      } catch {}
    }
    if (typeof helpers.getEventListenerInfo !== 'function') return null;
    const view = dom.defaultView(document);
    let known = true;
    for (const t of [...chain, htmlEl, document, view]) {
      if (!t) continue;
      const info = helpers.getEventListenerInfo(t, FOCUS_EVENTS);
      if (info && info.listens) return true;
      if (!info || info.hook !== 'early') known = false;
    }
    return known ? false : null;
  }

  // Which way a finding out of view where it lies leans: fail, out of
  // reach (a container off screen, or a box the browser measured where no
  // scrolling reaches), positioned off screen by its own styles, or in a
  // container clipped to nothing, unless a script may react to the focus.
  // Hidden by opacity, a clip or no size doesn't lean: that is how a custom
  // checkbox or radio hides its input while a sibling shows the focus. A
  // checkbox or radio input never leans, as such a control may also move
  // its input off screen (left: -9999px) and show focus on its label.
  const LEAN_HINTS = ['outOfReach', 'containerClipped', 'offscreen'];
  function outOfViewLean(el, hintsArr) {
    const by =
      LEAN_HINTS.find(
        (h) =>
          hintsArr.includes(h) &&
          (h !== 'offscreen' || positionedOffscreen(getComputedStyleSafe(el)))
      ) || null;
    if (!by) return null;
    if (lower(dom.tagName(el)) === 'input') {
      const type = lower(dom.getAttribute(el, 'type'));
      if (type === 'checkbox' || type === 'radio') return null;
    }
    const scripted = focusScripted(el);
    if (scripted === true) return null;
    return {
      toward: 'fail',
      why: "When the element takes focus it stays out of view: it lies where scrolling can't reach, or in a container clipped to nothing, and no focus style brings it into view.",
      signals: [
        { signal: 'hidden-by', value: by },
        { signal: 'focus-style-reveals', value: false },
        { signal: 'focus-script', value: scripted }
      ],
      ...(scripted === null
        ? {
            caution:
              'A script may still show it when it takes focus; whether one listens could not be checked.'
          }
        : {}),
      i18n: {
        whyKey: 'cssHidden_focus_lean_why_container',
        ...(scripted === null ? { cautionKey: 'cssHidden_focus_lean_caution_script' } : {})
      }
    };
  }

  const candidates = qAll(
    'a[href],area[href],button,input,select,textarea,summary,[tabindex],[contenteditable]'
  );
  if (!candidates.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  const maxRuntimeProbeCount = 3;
  let runtimeProbeCount = 0;

  // Two passes: every element is measured first, and only then are the
  // flagged ones focused for the redirect probe. Focusing restyles the page,
  // so a measurement after it would make the browser lay the page out again.
  const flagged = [];
  for (const el of candidates) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    const finfo = getFocusableInfoSafe(el);
    if (!isTabbable(el, finfo)) continue;

    // Skip elements not rendered (display:none, visibility:hidden, [hidden], etc.)
    if (!isRendered(el)) continue;

    let hints = getVisibilityHints(el);
    let cause = null;
    let mayShow = false;
    if (hints.length) {
      // Brought back into view when it takes focus: visible while focused.
      const whenFocused = focusedVisibilityHints(el);
      if (whenFocused && !whenFocused.length) continue;
    } else {
      // Its own styles show it; a container may still hide it.
      const byContainer = containerHints(el);
      if (!byContainer.hints.length) continue; // <-- applicability gate
      if (containerShownOnFocus(byContainer.containers)) continue;
      // Its own focus rule may move it into view (a skip link slid in with
      // `:focus { transform: none }`), which its hints can't show, unless
      // an !important declaration keeps every property it sets: a look at it
      // while focused decides.
      const inlineHas = inlineHasOf(el);
      mayShow = getFocusRules().some(
        (r) =>
          ruleReaches(el, r, r.base) &&
          (r.kind !== 'focus' || r.props.some((p) => focusRuleSets(el, r, p, inlineHas)))
      );
      hints = byContainer.hints;
      cause = byContainer.cause;
    }
    flagged.push({ el, hints, cause, mayShow });
  }

  // Each look makes the browser lay the page out again, so they stop once
  // a few elements stayed hidden. A checkbox or radio input is not looked
  // at: a custom one stays hidden and shows focus on its label.
  const maxFocusLooks = 40;
  const maxFocusMisses = 4;
  let focusLooks = 0;
  let focusMisses = 0;
  // An element its own focus rule may show is asked about only when a look
  // finds it hidden. These looks are counted apart.
  const maxMayShowLooks = 10;
  let mayShowLooks = 0;
  const isCheckboxOrRadio = (el) =>
    lower(dom.tagName(el)) === 'input' &&
    /^(checkbox|radio)$/.test(lower(dom.getAttribute(el, 'type')));
  for (const { el, hints, cause, mayShow } of flagged) {
    if (mayShow) {
      if (mayShowLooks >= maxMayShowLooks || isCheckboxOrRadio(el)) continue;
      mayShowLooks++;
      if (lookWhileFocused(el) !== 'hidden') continue;
    } else if (
      focusLooks < maxFocusLooks &&
      focusMisses < maxFocusMisses &&
      !isCheckboxOrRadio(el)
    ) {
      focusLooks++;
      if (lookWhileFocused(el) === 'shown') continue;
      focusMisses++;
    }
    const tagName = (() => {
      try {
        return lower(dom.tagName(el) || '');
      } catch {
        return '';
      }
    })();

    const hintOrder = [
      'opacityZero',
      'offscreen',
      'clipped',
      'zeroSizeOverflowHidden',
      'outOfReach',
      'containerClipped'
    ];
    const hintsArr = [];
    for (const k of hintOrder) if (hints.includes(k)) hintsArr.push(k);

    const runtimeProbe =
      runtimeProbeCount < maxRuntimeProbeCount ? probeImmediateFocusRedirect(el) : null;
    if (runtimeProbeCount < maxRuntimeProbeCount) runtimeProbeCount += 1;
    const downgradedToRedirectReview = !!(runtimeProbe && runtimeProbe.redirected);
    // A container the rule found, named with its CSS.
    const byContainer = !downgradedToRedirectReview && cause && cause.css ? cause : null;
    const containerSummary = byContainer
      ? byContainer.kind === 'offscreen'
        ? `This focusable <${tagName}> can't be seen: its container ${byContainer.container} is positioned off screen (${byContainer.css}), and nothing brings it into view when the element takes focus.`
        : `This focusable <${tagName}> can't be seen: its container ${byContainer.container} is clipped to nothing (${byContainer.css}), and nothing shows it when the element takes focus.`
      : null;

    const lean = downgradedToRedirectReview ? null : outOfViewLean(el, hintsArr);

    const baseOccurrence = {
      ...(lean ? { lean } : {}),
      summary: downgradedToRedirectReview
        ? `This focusable <${tagName}> can't be seen, but focus moved straight on to another element, as a focus trap's sentinel does.`
        : containerSummary || `Focusable ${tagName} is visually hidden (${hintsArr.join(',')}).`,
      hint: downgradedToRedirectReview
        ? 'Check that this is a deliberate focus handoff, and that keyboard focus never stays on the hidden element.'
        : 'Make the element visible when it can receive keyboard focus, or remove it from the tab order until it is visible.',
      i18n: downgradedToRedirectReview
        ? {
            summaryKey: 'cssHidden_focus_summary_cantTell_redirect',
            hintKey: 'cssHidden_focus_hint_cantTell_redirect',
            params: { element: tagName }
          }
        : {
            summaryKey: byContainer
              ? byContainer.kind === 'offscreen'
                ? 'cssHidden_focus_summary_cantTell_containerOffscreen'
                : 'cssHidden_focus_summary_cantTell_containerClipped'
              : 'cssHidden_focus_summary_cantTell',
            hintKey: 'cssHidden_focus_hint_cantTell',
            // One flag per technique, so each locale words them as sentences
            // instead of showing the internal codes. visibilityHints stays
            // for callers that read params directly.
            params: {
              element: tagName,
              visibilityHints: hintsArr.join(','),
              opacityZero: hintsArr.includes('opacityZero'),
              offscreen: hintsArr.includes('offscreen'),
              clipped: hintsArr.includes('clipped'),
              zeroSizeOverflowHidden: hintsArr.includes('zeroSizeOverflowHidden'),
              outOfReach: hintsArr.includes('outOfReach'),
              containerClipped: hintsArr.includes('containerClipped'),
              ...(byContainer ? { container: byContainer.container, css: byContainer.css } : {})
            }
          },
      data: {
        details: {
          reasonCode: downgradedToRedirectReview
            ? 'cssHiddenTabbable_runtimeRedirect_needsReview'
            : 'cssHiddenTabbable_needsFocusStateVerification',
          metrics: { visibilityHints: hintsArr.slice(0) },
          ...(byContainer
            ? { hiddenByContainer: byContainer.container, containerCss: byContainer.css }
            : {}),
          runtimeProbe: runtimeProbe || null
        }
      }
    };

    occurrences.push(
      reportOccurrence
        ? reportOccurrence(el, baseOccurrence)
        : { __node: el, selector: '', html: '', ...baseOccurrence }
    );
  }

  // Manual rule + validator invariant: cantTell must have >= 1 occurrence
  if (!occurrences.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  return {
    ruleId: rule.ruleId,
    outcome: 'cantTell',
    severity: rule.defaultSeverity || 'serious',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
