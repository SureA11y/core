/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check target-size-minimum
 * @atomic true
 * @summary Pointer-operable targets should be at least 24×24 CSS px (or meet an exception)
 * @standard WCAG 2.2
 * @sc 2.5.8
 * @applicability
 *   Applies to <button>, <summary>, <a href>, <area href>, <input>,
 *   <select>, <textarea> and elements whose role resolves to button, link or
 *   another interactive widget role (checkbox, combobox, menuitem,
 *   menuitemcheckbox, menuitemradio, option, radio, scrollbar, searchbox,
 *   slider, spinbutton, switch, tab, textbox, treeitem, and gridcell where
 *   it has a tabindex) (the first real role in the role attribute, in any
 *   case) that are
 *   pointer-reachable: rendered, not suppressed by pointer-events:none, and
 *   with something left for a pointer to hit (a target clipped away is none;
 *   one with display: contents is its content). Accessibility-tree exclusion isn't a filter here: an
 *   aria-hidden control is still a target a pointer can hit.
 *   <area> is matched but never actually evaluated: it has no box of its own
 *   to measure.
 *   A custom element whose ElementInternals give it one of those roles
 *   (this.attachInternals().role), with no role attribute naming another,
 *   counts as a native element with that role does.
 * @expectation
 *   Each target is at least 24 by 24 CSS pixels, or meets one of the SC
 *   2.5.8 exceptions this rule can establish from geometry. A target is the
 *   region a pointer can hit: its border box with its rounded corners and
 *   2D transforms, clipped by clip and clip-path: inset() on its
 *   containing-block chain and no larger than a box there that clips its
 *   overflow, with content sticking out of it. What is painted over a
 *   target takes nothing from it, another target included: whether a
 *   decorative layer, an overlay or a pinned row covers a target depends
 *   on the moment and the scroll position of the scan, so it says nothing
 *   about the target's size, and 2.5.8 measures the target itself. Two
 *   targets that overlap are within each other's circle, so an undersized
 *   one is still too close.
 *   A box that clips its overflow (overflow other than visible, or contain:
 *   paint), scrolled by the reader or by a script, doesn't cut it where its
 *   edge is now: the target is measured whole, as scrolled into it, no
 *   larger than the box, and only the boxes and targets inside the box are
 *   near a target it keeps out of view.
 *   It is large enough when a 24 by 24 square aligned to the page fits in
 *   that region, as Understanding 2.5.8 measures it. The exceptions: spacing
 *   (a 24px-diameter circle centred on the region's bounding box reaches no
 *   unrelated target's region, nor the circle of another undersized one),
 *   the inline exception for a target in a sentence, a link or a button
 *   written into the text (the stretch of its block
 *   container between line breaks holds text outside any target with a
 *   letter or a digit in it), or user-agent sizing (an unstyled native
 *   form control other than a button: a checkbox, radio, range, color,
 *   file, date or text input, or a drop-down select, with its appearance
 *   not reset to none, no CSS zoom on it or an ancestor, and drawn at the
 *   size the browser draws it at unstyled: the author's declarations count
 *   only where they change that size). An undersized target too close to
 *   a neighbour fails. Where an
 *   exception may apply but cannot be confirmed (two inline links crowding
 *   each other between separators alone, as in "Edit | Delete", or a target
 *   inside an SVG, canvas or image map that may be essential), the result is
 *   cantTell rather than a guess.
 *   Targets are spaced only against the targets that move with them as the
 *   page scrolls, so the verdict is the same at any scroll position: those
 *   in a position: fixed box placed against the viewport against each other
 *   (all such boxes are one layer, still against each other), those in one
 *   position: sticky box against each other, and the page's against the
 *   page's. An undersized fixed or sticky target clear of its own layer's
 *   targets is asked about where the page's undersized targets can pass
 *   within its reach as the page scrolls (its circle reaching one's region,
 *   or their centres under 24px apart): for a fixed one, any the page's
 *   scroll range can bring there, for a sticky one, any in the box that
 *   holds it, which it moves through on the axes it has an inset on (`top`
 *   or `bottom` down the page, `left` or `right` across). A page target counts only at scroll
 *   positions where it is not wholly under the background the pinned box
 *   paints around the target (the bar's background hides it there, a
 *   question for focus-not-obscured); a bar that paints none shows it. On a
 *   page whose root doesn't scroll, nothing moves, and every target is the
 *   page's.
 *   Settings, for a variant: `minSizePx`, the size needed (24), and
 *   `spacingException`, `'none'` to drop the spacing exception, so that
 *   every target under the size that no other exception covers fails
 *   (`undersized`), however far it is from others. target-size-enhanced is
 *   this rule at 2.5.5's 44px with none.
 *   Margin (`target-size-px`): of the targets that are at least 24 by 24,
 *   the smallest, as the side of the largest square that fits in it against
 *   24 (for a rectangle, the smaller of its width and height);
 *   `context.widthPx` and `context.heightPx` give its extent. A target under
 *   24 that passes through the spacing exception is not a candidate. Only a
 *   target within 6px of 24 (up to 30) counts as close, so a page whose
 *   smallest target is larger gives no margin. `measuredCount` counts every
 *   target measured.
 * @reports
 *   - `metrics.widthPx`, `metrics.heightPx`: the extent of the region a
 *     pointer can hit, in CSS pixels; `metrics.squarePx`: the side of the
 *     largest square that fits in it, against `metrics.minSizePx` (24).
 *     Rounded to a tenth, but down where that would reach the limit, so a
 *     size under 24 never reads as 24.
 *   - `metrics.decidedBy`: what found the target too close to another:
 *     `centerDistance`, the circle of another undersized target, or
 *     `regionDistance`, another target's region within the circle.
 *   - `metrics.centerDistancePx`, `metrics.minDistancePx` (`centerDistance`):
 *     the distance from the target's centre to its neighbour's, against the
 *     24px it needs.
 *   - `metrics.regionDistancePx`, `metrics.minDistancePx`
 *     (`regionDistance`): how far the neighbour's region is from the
 *     target's centre, against the circle's 12px radius.
 *   - `conflictWith`: a selector for the neighbour it is too close to.
 *   - `clippedBy`, `clipProperty`: where the region is smaller than the
 *     target's box, the ancestor that clips it, as `<div class="toolbar">`,
 *     and the CSS that does, as `overflow: hidden`.
 *   - The fail hint (`targetSizeMinimum_hint_fail_centerDistance` or
 *     `targetSizeMinimum_hint_fail_regionDistance`, by `decidedBy`) states
 *     the same distance: `i18n.params.distancePx` against
 *     `i18n.params.minDistancePx`, and `i18n.params.shortfallPx`, how much
 *     further apart the two need to be, rounded up to a tenth.
 *   - `measured.width`, `measured.height`, `measured.square`: the region's
 *     extent and the largest square, unrounded.
 *   - `viewport.width`, `viewport.height`: the viewport the page was laid
 *     out in, in CSS pixels. A responsive page can size or place a target
 *     differently at another width.
 * @reason-codes
 *   - `undersized-and-too-close` (fail): a target smaller than 24 by 24 CSS
 *     pixels is too close to another target for the spacing exception, and
 *     no other exception applies.
 *     Basis: WCAG 2.5.8.
 *   - `undersized` (fail): under `spacingException: 'none'` (a variant's
 *     setting, as target-size-enhanced's), a target smaller than the size
 *     needed, with no exception that applies; spacing excuses none.
 *     Basis: WCAG 2.5.5.
 *   - `undersized-inline-link-run` (cantTell): an undersized inline link is
 *     too close only to another inline link in a run with separators but no
 *     words, as in "Edit | Delete"; whether the inline exception covers it
 *     is for a person to judge.
 *     Basis: WCAG 2.5.8 (exception: inline).
 *   - `undersized-pinned-over-page` (cantTell): an undersized target in a
 *     fixed or sticky box, clear of the targets that move with it, over a
 *     page whose undersized targets pass within its reach as the page
 *     scrolls, at a scroll position where they are not wholly under the
 *     background the pinned box paints around it; whether one comes too
 *     close where both are shown depends on the scroll position, and is for
 *     a person to check. A page target within reach only while it passes
 *     under that background is hidden, which focus-not-obscured asks about.
 *     Basis: WCAG 2.5.8 (exception: spacing).
 *   - `undersized-plausibly-essential` (cantTell): an undersized target too
 *     close to another (or, under `spacingException: 'none'`, any
 *     undersized target) sits inside an SVG, a canvas or an image map,
 *     where its size may be essential.
 *     Basis: WCAG 2.5.8 (exception: essential).
 * @implementation-notes
 * - Under a scoped scan (contextSelector), only targets in scope are
 *   judged, but their neighbours are taken from the whole document: the
 *   spacing exception depends on what the page puts next to a target, not
 *   on where the scan's scope ends. A neighbour inside a shadow root outside
 *   the scope is not found.
 * Notes (engine intent):
 * - This rule is DOM-based and measures pointer hit regions available to sighted pointer users.
 * - Elements can be "pointer-operable" even if excluded from the accessibility tree (e.g. aria-hidden="true").
 * - Excludes targets that are not pointer-reachable due to rendering suppression (display:none, etc.),
 *   or pointer suppression (pointer-events:none), or zero geometry (e.g. scale(0) -> zero rects),
 *   or a clip that leaves nothing visible (`clip: rect(0 0 0 0)`, `clip-path: inset(50%)`, on the
 *   element or an ancestor), as visually hidden skip links and labels use. A target covered
 *   by other boxes when the page is scanned is still measured: what covers it depends on the
 *   moment and the scroll position.
 * - The region is worked out from the layout, so targets below the fold are measured as those
 *   in view, and so are targets scrolled out of a box that clips its overflow. It ends where the page does: what lies before its start, where scrolling can't
 *   reach (a skip link at left: -9999px), or a fixed box outside the viewport, is no target. Left as their bounding box: 3D transforms, clip-path shapes other than inset(),
 *   and an ancestor's rounded clipping. A square has to fit in one piece of a region (a box, a
 *   line of an inline link, a child sticking out), not across two.
 * - A neighbour found by the centre-distance check counts only if the browser shows it somewhere
 *   near the target: one covered there by something else, such as a page link under a fixed
 *   cookie banner, cannot be hit by a pointer aiming at the target.
 *
 * WCAG 2.5.8 exceptions implemented, and how:
 * - Spacing: a 24px-diameter circle centered on an undersized target's region
 *   must not intersect another (unrelated) target's region or another
 *   undersized target's own circle. Both are tested exactly: the distance
 *   from the circle's centre to the neighbour's region (its polygons)
 *   against 12px, and between the two centres against
 *   24px; a circle that only touches passes. Ancestor/descendant relationships between
 *   the target and the "other" element are never treated as a conflict (see
 *   isRelated): a nested-interactive shape, a small control inside its own
 *   wrapping link/button, is one visual region, not two independent targets.
 *   That pattern is nested-interactive-controls-absent's concern, not a
 *   spacing one.
 * - Inline: a target in a sentence passes outright, and is no neighbour of other
 *   targets (isInlineTextExceptionTarget): its block container, found from
 *   the computed display, holds text outside any target with a letter or a
 *   digit in the stretch between line breaks around it. Pagination, lists of
 *   links and a link alone in a paragraph are judged like other targets. An
 *   inline link whose only spacing conflict is another inline link of a
 *   stretch with separators but no words is reported as cantTell
 *   (textAround), since the inline exception may cover it.
 * - User Agent Control: an unstyled native form control (a checkbox,
 *   radio, range, color, file, date or text input, or a drop-down select):
 *   `appearance` not reset to `none`, no CSS zoom on it or an ancestor,
 *   its box, and for a control drawn around text its font size, within
 *   what browsers draw it at, and a size the author has not modified. Where
 *   the page is laid out, the box is compared with an unstyled twin of the
 *   control drawn in the same document, out of the page's styles, so a
 *   reset that leaves the size alone (normalize.css, `* { padding: 0 }`)
 *   keeps the exception. Without a layout, the author's declarations of
 *   the size on the control are read instead, less those that can't
 *   change a checkbox's or radio's size (see userAgentSizedControls). A
 *   button is left out: its size follows the author's text.
 * - Essential/Equivalent: only a narrow, high-confidence subset is asserted
 *   (SVG/canvas/map-embedded controls, see isPlausiblyEssentialOrEquivalent);
 *   anything else defers to cantTell rather than guessing "essential" from a
 *   layout container.
 *
 * Known gap, left unimplemented on purpose: `<area>` (image-map hotspot)
 * elements are not evaluated at all. `area[href]` is in CANDIDATE_SELECTOR
 * for forward-compatibility, but it's currently a no-op. `<area>` has no
 * CSS box of its own (`display: none` by the HTML spec's default UA
 * stylesheet, confirmed against the spec rather than a jsdom quirk), so
 * `getBoundingClientRect()` always reports zero geometry and
 * `isPointerReachable`'s existing `display:none` check rejects it before any
 * size/exception logic runs. A real `<area>` hit-region is computed by the
 * browser from its `shape`/`coords` attributes against the associated
 * `<img>`'s *rendered* size, an entirely different measurement path than
 * every other candidate here. Implementing that properly (parsing `coords`,
 * resolving the owning `<img>` via its `usemap`, accounting for the image's
 * CSS-scaled render size) is a separate, larger feature, not attempted in
 * this pass.
 *
 * This is an automatic, deterministic approximation intended to be:
 * - strict on clear failures,
 * - conservative when exceptions cannot be determined reliably.
 */

const id = 'target-size-minimum';

const meta = {
  title:
    'Pointer targets must be at least 24x24px large, or leave sufficient distance to other targets',
  description:
    'Checks that pointer-operable targets have an effective hit region of at least 24 by 24 CSS pixels, or meet an allowed exception (e.g. sufficient spacing).',
  i18n: {
    titleKey: 'targetSizeMinimum_title',
    descriptionKey: 'targetSizeMinimum_description'
  },
  helpUrl: null,
  tags: [
    'wcag22aa',
    'wcag258',
    'navigation',
    'operable',
    'pointer',
    'target-size',
    'atomic',
    'automatic',
    'dom'
  ],
  wcagSc: ['2.5.8'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.5.8',
      title: 'Target Size (Minimum)',
      conformanceLevel: 'AA'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'underMinimum',
      when: 'The target fits no 24 by 24 CSS px square and is too close to another target for the spacing exception.',
      why: 'People with a tremor or limited precision often miss it or hit the target next to it, and need several tries to use it.',
      i18n: {
        whenKey: 'targetSizeMinimum_severity_underMinimum_when',
        whyKey: 'targetSizeMinimum_severity_underMinimum_why'
      }
    },
    {
      severity: 'minor',
      key: 'meetsMinimum',
      when: 'The target fits a 24 by 24 CSS px square, as WCAG 2.5.8 asks, but not the larger size the rule is set to require.',
      why: 'Most people, those with limited precision included, can hit a target of the size WCAG asks at level AA; a larger one only makes it easier.',
      i18n: {
        whenKey: 'targetSizeMinimum_severity_meetsMinimum_when',
        whyKey: 'targetSizeMinimum_severity_meetsMinimum_why'
      }
    }
  ],
  category: 'operable',
  type: 'automatic',
  defaultConfidence: 'medium',
  coverage: {
    facetsBySc: {
      '2.5.8': ['target-size-minimum-pointer']
    }
  },
  margin: { measure: 'target-size-px', unit: 'px', limit: 'min', band: { absolute: 6 } },
  // undersized is given only under a variant's setting (spacingException:
  // 'none'), which the fixture never runs.
  reasonCodes: [
    'undersized-and-too-close',
    'undersized',
    'undersized-inline-link-run',
    'undersized-plausibly-essential'
  ]
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  ('use strict');

  const { document, helpers, rule } = ctx;

  const RULE_ID = (rule && rule.ruleId) || 'target-size-minimum';
  // Settings (see `settings` below): WCAG 2.5.8's by default. A variant,
  // such as target-size-enhanced for 2.5.5, passes its own in ctx.config
  // (docs/RULE_AUTHORING.md, "Rule variants").
  const cfg = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
  // The size a target needs: a square this many CSS px on a side fits in it.
  const MIN =
    typeof cfg.minSizePx === 'number' && Number.isFinite(cfg.minSizePx) && cfg.minSizePx > 0
      ? cfg.minSizePx
      : 24;
  // Whether an undersized target passes when it is far enough from others
  // (2.5.8's spacing exception, 'apply'), or fails on its size alone ('none',
  // as 2.5.5 has no such exception).
  const SPACING_APPLIES = cfg.spacingException !== 'none';
  // The spacing exception's circle is 24px across, whatever size is needed.
  const SPACING = 24;
  const RADIUS = SPACING / 2;
  // The criterion of meta.severities a finding meets: under 2.5.8's 24, or
  // meeting it but under a variant's larger size.
  const AA_SIZE = 24;
  const severityBasisOf = (it) => ({
    key: MIN > AA_SIZE && it.square >= AA_SIZE - 1e-3 ? 'meetsMinimum' : 'underMinimum'
  });

  // What doesn't depend on the settings (whether a target can be hit, where
  // it can be hit at most, its region, the text around it) is kept for the
  // scan, keyed by element, so a variant run in the same scan
  // (target-size-enhanced) reads it instead of measuring again.
  const memoOf = (name) =>
    (typeof helpers.runMemo === 'function' && helpers.runMemo('target-size-minimum:' + name)) ||
    new WeakMap();
  const memoized = (map, fn) => (el) => {
    if (map.has(el)) return map.get(el);
    const value = fn(el);
    map.set(el, value);
    return value;
  };
  const isPointerReachable = memoized(memoOf('reachable'), pointerReachable);
  const measure = memoized(memoOf('measure'), measureTarget);
  const extentOf = memoized(memoOf('extent'), extentOfTarget);

  // --- tiny safe helpers (never throw) ---
  // Goes through helpers.queryAllSmart/queryAll (multi-root and shadow-DOM
  // aware, cached) rather than a raw root/safeRoot DOM query -- ctx.root is
  // an array (multi-region contextSelector support), not a single element
  // with its own .querySelectorAll to call directly.
  function qsa(sel, opts) {
    try {
      if (helpers && typeof helpers.queryAllSmart === 'function')
        return [...(helpers.queryAllSmart(sel, opts) || [])];
      if (helpers && typeof helpers.queryAll === 'function')
        return [...(helpers.queryAll(sel) || [])];
      return [];
    } catch {
      return [];
    }
  }

  function buildSelector(el) {
    try {
      if (helpers && typeof helpers.buildSelector === 'function') return helpers.buildSelector(el);
    } catch {}
    // Without the engine's builder, the id, escaped as CSS reads it, where
    // the selector so made names the element.
    try {
      const elId = el ? dom.getAttribute(el, 'id') : '';
      const view = dom.defaultView(dom.ownerDocument(el));
      const esc =
        helpers && typeof helpers.cssEscape === 'function'
          ? helpers.cssEscape
          : view && view.CSS && typeof view.CSS.escape === 'function'
            ? (s) => view.CSS.escape(s)
            : null;
      const sel = elId && esc ? '#' + esc(elId) : '';
      if (sel && dom.matches(el, sel)) return sel;
    } catch {}
    return 'html';
  }

  // The element's role: the first token of its role attribute that names a
  // real role, in any case (role="foo link" and role="LINK" are both links),
  // else the role a custom element's internals give it, or '' for neither.
  function getExplicitRole(el) {
    try {
      return helpers && helpers.aria ? helpers.aria.getAuthorRole(el) : '';
    } catch {
      return '';
    }
  }

  // A link: a[href] or role="link".
  function isLinkLike(el) {
    try {
      const tag = (dom.tagName(el) || '').toLowerCase();
      return (
        !!(tag === 'a' && dom.get(el, 'getAttribute') && dom.getAttribute(el, 'href')) ||
        getExplicitRole(el) === 'link'
      );
    } catch {
      return false;
    }
  }

  // A target rendered inline/inline-* and carrying visible text: a link, or
  // a button or other control written into the text. This is the shape the
  // SC 2.5.8 inline exception is about ("The target is in a sentence"),
  // without the surrounding-container requirement. Called for the rule's
  // targets only.
  function isInlineTextTarget(el) {
    try {
      if (!el || dom.nodeType(el) !== 1) return false;

      const cs = getStyle(el);
      const display = cs && cs.display ? String(cs.display) : '';
      // Many design systems use inline-block for links, so treat the
      // inline-block variants as inline here too.
      const isInline =
        display === 'inline' ||
        display === 'inline-block' ||
        display === 'inline-flex' ||
        display === 'inline-grid' ||
        display === 'inline-table';
      if (!isInline) return false;

      return (dom.textContent(el) || '').trim().length > 0;
    } catch {
      return false;
    }
  }

  // SC 2.5.8's inline exception: an inline target "in a sentence" (#106). It
  // is in one when the stretch of its block container between line breaks
  // (a <br>, an <hr>, or a box that isn't inline) holds text outside any
  // target with a letter or a digit in it. Separators alone (|, ›, ·) make
  // no sentence: links between them are judged, and where they crowd only
  // each other the inline-link-run cantTell below applies.
  // Asked for each target's every neighbour, so the answer is kept.
  const __inlineException = new WeakMap();
  function isInlineTextExceptionTarget(el) {
    if (el && typeof el === 'object' && __inlineException.has(el)) return __inlineException.get(el);
    const around = textAround(el);
    const out = !!around && around.words;
    if (el && typeof el === 'object') __inlineException.set(el, out);
    return out;
  }
  // The stretch of text an inline target is in, as { words, symbols }: text
  // with a letter or digit in it, and other text that isn't white space.
  // null for a target that isn't inline.
  function textAround(el) {
    try {
      if (!isInlineTextTarget(el)) return null;
      if (!__textAround.has(el)) {
        stretchesOf(blockContainerOf(el));
        if (!__textAround.has(el)) __textAround.set(el, null);
      }
      return __textAround.get(el);
    } catch {
      return null;
    }
  }
  // Inline boxes and boxes with display: contents lay their content out
  // in their parent's lines; an inline-block lays out lines of its own.
  const isInlineBox = (cs) => !!cs && /^inline/.test(String(cs.display || ''));
  function blockContainerOf(el) {
    let cur = helpers.composedParent(el);
    for (let i = 0; cur && dom.nodeType(cur) === 1 && i < 100000; i++) {
      const cs = getStyle(cur);
      if (!cs || (cs.display !== 'contents' && !isInlineFlow(cs))) return cur;
      cur = helpers.composedParent(cur);
    }
    return cur;
  }
  // The nodes a box lays out: its shadow root's in place of its own, and
  // a slot's assigned nodes in place of its fallback.
  function renderedChildren(node) {
    try {
      if (dom.nodeType(node) === 1) {
        const sr = dom.shadowRoot(node);
        if (sr) return [...dom.childNodes(sr)];
        if (String(dom.localName(node) || '').toLowerCase() === 'slot') {
          const assigned = dom.assignedNodes(node, { flatten: true });
          if (assigned && assigned.length) return [...assigned];
        }
      }
      return [...dom.childNodes(node)];
    } catch {
      return [];
    }
  }
  // Walks a block container once and settles, for every inline target in it,
  // the text of its stretch.
  const __textAround = memoOf('textAround');
  const HAS_WORD = /[\p{L}\p{N}]/u;
  function stretchesOf(container) {
    if (!container) return;
    let stretch = { words: false, symbols: false };
    let links = [];
    const close = () => {
      for (const l of links) __textAround.set(l, stretch);
      stretch = { words: false, symbols: false };
      links = [];
    };
    const walk = (node) => {
      for (const child of renderedChildren(node)) {
        const type = dom.nodeType(child);
        if (type === 3) {
          const text = String(dom.nodeValue(child) || '');
          if (HAS_WORD.test(text)) stretch.words = true;
          else if (text.trim()) stretch.symbols = true;
          continue;
        }
        if (type !== 1) continue;
        const tag = String(dom.localName(child) || '').toLowerCase();
        if (tag === 'br' || tag === 'hr') {
          close();
          continue;
        }
        const cs = getStyle(child);
        if (!cs || cs.display === 'none') continue;
        if (cs.display !== 'contents' && !isInlineBox(cs)) {
          close();
          continue;
        }
        if (isCandidate(child)) {
          // A target's own text is no sentence around it.
          if (isInlineTextTarget(child)) links.push(child);
          continue;
        }
        walk(child);
      }
    };
    walk(container);
    close();
  }

  function getRects(el) {
    try {
      if (!el || typeof dom.get(el, 'getClientRects') !== 'function') return [];
      const r = dom.getClientRects(el);
      return r ? [...r] : [];
    } catch {
      return [];
    }
  }

  function getBcr(el) {
    try {
      if (!el || typeof dom.get(el, 'getBoundingClientRect') !== 'function') return null;
      return dom.getBoundingClientRect(el);
    } catch {
      return null;
    }
  }

  function hasHiddenAttr(el) {
    try {
      return !!(el && dom.get(el, 'hasAttribute') && dom.hasAttribute(el, 'hidden'));
    } catch {
      return false;
    }
  }

  function closest(el, sel) {
    try {
      return el && typeof dom.get(el, 'closest') === 'function' ? dom.closest(el, sel) : null;
    } catch {
      return null;
    }
  }

  // A closed <details> shows only its first <summary> child, which stays
  // operable as the toggle, with whatever is inside it. Everything else in
  // it is suppressed, an open <details> nested in it included. The walk
  // crosses shadow boundaries and slots.
  function inClosedDetails(el) {
    try {
      let child = el;
      let cur = helpers.composedParent(el);
      for (let guard = 0; cur && guard < 1000; guard++) {
        if (
          dom.nodeType(cur) === 1 &&
          String(dom.localName(cur) || '').toLowerCase() === 'details' &&
          !dom.hasAttribute(cur, 'open')
        ) {
          let first = dom.firstElementChild(cur);
          while (first && String(dom.localName(first) || '').toLowerCase() !== 'summary') {
            first = dom.nextElementSibling(first);
          }
          if (child !== first) return true;
        }
        child = cur;
        cur = helpers.composedParent(cur);
      }
    } catch {}
    return false;
  }

  function inInertSubtree(el) {
    // Any ancestor with [inert] suppresses, including self.
    try {
      return !!closest(el, '[inert]');
    } catch {
      return false;
    }
  }

  // Per-run memoization: getComputedStyle is a real, non-trivial cost in an
  // actual browser (unlike jsdom, which no-ops it), and hasSpacingConflict
  // below calls getStyle on the SAME candidate element repeatedly -- once
  // per undersized target it's compared against, via
  // isInlineTextExceptionTarget/isInlineTextTarget -- so with U undersized
  // targets and N total candidates this was an uncached O(U * N)
  // getComputedStyle call count. The page's DOM is read-only for the rest
  // of this rule's run (the one write, the twins of userAgentSizedControls,
  // is in a closed shadow root and taken out at once), so caching per
  // element here is safe -- style cannot change mid-run.
  const __styleCache = new WeakMap();
  function getStyle(el) {
    if (__styleCache.has(el)) return __styleCache.get(el);
    let cs;
    try {
      // The scan's shared reading (helpers.computedStyle): it stands in for
      // a style jsdom can't compute (an element of a formula), and is an
      // empty object where there is none, which is null here.
      if (typeof helpers.computedStyle === 'function') {
        cs = helpers.computedStyle(el);
        if (cs && Object.getPrototypeOf(cs) === Object.prototype && Object.keys(cs).length === 0) {
          cs = null;
        }
      } else {
        cs =
          document && dom.defaultView(document) && dom.defaultView(document).getComputedStyle
            ? dom.defaultView(document).getComputedStyle(el)
            : null;
      }
    } catch {
      cs = null;
    }
    __styleCache.set(el, cs);
    return cs;
  }

  // Visually hidden: the element, or an ancestor, is clipped to nothing, as
  // the usual screen-reader-only pattern does. A pointer cannot hit any of
  // it, so it is not a target, however small its box (helpers.isClipHidden).
  // The top layer draws a modal dialog or an open popover apart from its
  // ancestors' clip: the walk stops at it, whose own clip still counts.
  function isClippedAway(el) {
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (
      let a = el, i = 0;
      a && dom.nodeType(a) === 1 && i < 100000;
      a = dom.parentElement(a), i++
    ) {
      const cs = getStyle(a);
      if (cs && helpers.isClipHidden(cs)) return true;
      if (inTopLayer(a)) break;
    }
    return false;
  }

  // --- The region a pointer can hit (#105) ---
  // A target is the "region of the display that will accept a pointer
  // action" (WCAG 2.2, target), and it is large enough when a 24 by 24
  // square aligned to the page fits inside it (Understanding 2.5.8), so
  // rounded corners and a rotation count. The region is worked out from the
  // layout: the border box with its rounded corners and 2D transforms,
  // clipped by overflow, clip and clip-path: inset() on its containing-block
  // chain, plus descendants that stick out of it. Nothing painted over it
  // is taken away: what covers a target at the moment of a scan (an overlay,
  // a pinned row, another target the scroll position brings over it) is no
  // measure of the target. It is a list of convex polygons (`pieces`), in
  // viewport coordinates. Left as their bounding box: 3D transforms, other clip-path
  // shapes, and rounded clipping by an ancestor.
  const EPS = 1e-7;
  const HTML_NS = 'http://www.w3.org/1999/xhtml';
  const px = (v) => {
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  };
  const NO_CLIP = { l: -Infinity, t: -Infinity, r: Infinity, b: Infinity };
  // sw and sh: the smallest box a reader scrolls the region through, on
  // each axis (see overflowClip).
  const meet = (a, b) => ({
    l: Math.max(a.l, b.l),
    t: Math.max(a.t, b.t),
    r: Math.min(a.r, b.r),
    b: Math.min(a.b, b.b),
    sw: Math.min(a.sw === undefined ? Infinity : a.sw, b.sw === undefined ? Infinity : b.sw),
    sh: Math.min(a.sh === undefined ? Infinity : a.sh, b.sh === undefined ? Infinity : b.sh)
  });
  const rectPoly = (l, t, r, b) => [
    { x: l, y: t },
    { x: r, y: t },
    { x: r, y: b },
    { x: l, y: b }
  ];
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  function area(poly) {
    let s = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      s += a.x * b.y - b.x * a.y;
    }
    return s / 2;
  }
  // Polygons are kept with a positive signed area, so a point is inside
  // when it is on the left of every edge.
  const oriented = (poly) => (area(poly) < 0 ? poly.slice().reverse() : poly);
  // Polygons are never changed once made, so their bounds are kept.
  const __boundsCache = new WeakMap();
  function boundsOf(poly) {
    let bb = __boundsCache.get(poly);
    if (!bb) {
      bb = measureBounds(poly);
      __boundsCache.set(poly, bb);
    }
    return bb;
  }
  function measureBounds(poly) {
    let l = Infinity;
    let t = Infinity;
    let r = -Infinity;
    let b = -Infinity;
    for (const p of poly) {
      if (p.x < l) l = p.x;
      if (p.x > r) r = p.x;
      if (p.y < t) t = p.y;
      if (p.y > b) b = p.y;
    }
    return { l, t, r, b };
  }
  // Sutherland-Hodgman: the part of a convex polygon where keep(p) >= 0,
  // for keep linear along each edge.
  function clipBy(poly, keep) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const ka = keep(a);
      const kb = keep(b);
      if (ka >= -EPS) out.push(a);
      if (ka >= -EPS !== kb >= -EPS) {
        const t = ka / (ka - kb);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return out;
  }
  function clipToRect(poly, c) {
    let p = poly;
    if (c.l > -Infinity) p = clipBy(p, (q) => q.x - c.l);
    if (p.length && c.r < Infinity) p = clipBy(p, (q) => c.r - q.x);
    if (p.length && c.t > -Infinity) p = clipBy(p, (q) => q.y - c.t);
    if (p.length && c.b < Infinity) p = clipBy(p, (q) => c.b - q.y);
    return p;
  }
  function clipToPoly(poly, clip) {
    let p = poly;
    for (let i = 0; i < clip.length && p.length; i++) {
      const a = clip[i];
      const b = clip[(i + 1) % clip.length];
      p = clipBy(p, (q) => cross(a, b, q));
    }
    return p;
  }
  // Bounds first: a polygon squeezed to a segment or a point (a square that
  // just fits) has every point of its line on the left of its edges.
  function inPoly(poly, p) {
    const bb = boundsOf(poly);
    if (p.x < bb.l - 1e-6 || p.x > bb.r + 1e-6 || p.y < bb.t - 1e-6 || p.y > bb.b + 1e-6)
      return false;
    for (let i = 0; i < poly.length; i++) {
      if (cross(poly[i], poly[(i + 1) % poly.length], p) < -1e-6) return false;
    }
    return true;
  }
  const edgesOf = (poly) => poly.map((a, i) => [a, poly[(i + 1) % poly.length]]);
  function pieceBounds(piece) {
    return boundsOf(piece.poly);
  }
  // Whether a square of side s fits in the piece: some top-left corner p
  // has all four corners of the square in the polygon (which, being convex,
  // then holds the square).
  function squareFits(piece, s) {
    let f = piece.poly;
    for (const [dx, dy] of [
      [s, 0],
      [0, s],
      [s, s]
    ]) {
      if (!f.length) return false;
      f = clipToPoly(
        f,
        piece.poly.map((q) => ({ x: q.x - dx, y: q.y - dy }))
      );
    }
    return f.length > 0;
  }
  // The largest square in a piece where it needs no search, else null: a
  // rectangle's smaller side, or for a whole box, rounded or turned, which
  // is symmetric about its centre as the largest square in it is, the side
  // whose corners, centred there, stay inside every edge (the centre's
  // distance from an edge over the edge's |dx| + |dy| bounds the half-side).
  function plainSquare(piece) {
    const bb = boundsOf(piece.poly);
    const hi = Math.min(bb.r - bb.l, bb.b - bb.t);
    if (piece.rect) return hi;
    if (!piece.symmetric) return null;
    const c = { x: (bb.l + bb.r) / 2, y: (bb.t + bb.b) / 2 };
    let h = Infinity;
    for (const [a, b] of edgesOf(piece.poly)) {
      const run = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      if (run > EPS) h = Math.min(h, cross(a, b, c) / run);
    }
    return Math.max(0, Math.min(hi, 2 * h));
  }
  function largestSquare(piece) {
    const plain = plainSquare(piece);
    if (plain !== null) return plain;
    const bb = boundsOf(piece.poly);
    const hi = Math.min(bb.r - bb.l, bb.b - bb.t);
    if (!(hi > 0)) return 0;
    if (squareFits(piece, hi)) return hi;
    let lo = 0;
    let top = hi;
    while (top - lo > 1e-5) {
      const mid = (lo + top) / 2;
      if (squareFits(piece, mid)) lo = mid;
      else top = mid;
    }
    return lo;
  }
  function segmentDistance(c, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    let t = len > 0 ? ((c.x - a.x) * dx + (c.y - a.y) * dy) / len : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(c.x - (a.x + dx * t), c.y - (a.y + dy * t));
  }
  // How far point c is from the piece: 0 inside it, else the distance to
  // the nearest point of its outline.
  function pieceDistance(piece, c) {
    if (inPoly(piece.poly, c)) return 0;
    let near = Infinity;
    for (const [a, b] of edgesOf(piece.poly)) near = Math.min(near, segmentDistance(c, a, b));
    return near;
  }

  // The 2D linear part of the transforms on el and its ancestors, as
  // { a, b, c, d } (x' = a x + c y, y' = b x + d y), or null for a 3D one.
  // The individual translate, rotate and scale properties apply before
  // transform; translations move a box without changing its shape.
  const __linearCache = new WeakMap();
  const IDENTITY = { a: 1, b: 0, c: 0, d: 1 };
  const mul = (m, n) =>
    m &&
    n && {
      a: m.a * n.a + m.c * n.b,
      b: m.b * n.a + m.d * n.b,
      c: m.a * n.c + m.c * n.d,
      d: m.b * n.c + m.d * n.d
    };
  function angleOf(token) {
    const m = /^(-?[\d.]+(?:e-?\d+)?)(deg|rad|grad|turn)$/.exec(String(token || ''));
    if (!m) return null;
    const v = Number(m[1]);
    if (m[2] === 'rad') return v;
    if (m[2] === 'grad') return (v * Math.PI) / 200;
    if (m[2] === 'turn') return v * 2 * Math.PI;
    return (v * Math.PI) / 180;
  }
  function ownLinear(cs) {
    let m = IDENTITY;
    const rotate = String((cs && cs.rotate) || 'none').trim();
    if (rotate && rotate !== 'none') {
      const parts = rotate.split(/\s+/);
      const angle = angleOf(parts[parts.length - 1]);
      const axis = parts.slice(0, -1);
      const aboutZ =
        !axis.length ||
        (axis.length === 1 && axis[0] === 'z') ||
        (axis.length === 3 && px(axis[0]) === 0 && px(axis[1]) === 0 && px(axis[2]) > 0);
      if (angle === null || !aboutZ) return null;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      m = mul(m, { a: cos, b: sin, c: -sin, d: cos });
    }
    const scale = String((cs && cs.scale) || 'none').trim();
    if (scale && scale !== 'none') {
      const f = scale.split(/\s+/).map((v) => (/%$/.test(v) ? px(v) / 100 : px(v)));
      m = mul(m, { a: f[0], b: 0, c: 0, d: f.length > 1 ? f[1] : f[0] });
    }
    const t = String((cs && cs.transform) || 'none').trim();
    if (t && t !== 'none') {
      const v = (/^matrix(3d)?\(([^)]*)\)$/.exec(t) || [])[2];
      if (!v) return null;
      const n = v.split(',').map(Number);
      if (n.length === 6) m = mul(m, { a: n[0], b: n[1], c: n[2], d: n[3] });
      else if (n.length === 16) {
        const flat = [2, 3, 6, 7, 8, 9, 11, 14].every((i) => Math.abs(n[i]) < 1e-9);
        if (!flat || Math.abs(n[10] - 1) > 1e-9 || Math.abs(n[15] - 1) > 1e-9) return null;
        m = mul(m, { a: n[0], b: n[1], c: n[4], d: n[5] });
      } else return null;
    }
    return m;
  }
  // Transforms apply to boxes, not to the fragments of an inline box.
  const isInlineFlow = (cs) => !!cs && /^inline$|^ruby/.test(String(cs.display || ''));
  // An element in the top layer (a modal dialog, an open popover) is drawn
  // against the viewport: no transform, clip or clip-path of an ancestor
  // reaches it.
  const inTopLayer = (el) => typeof helpers.inTopLayer === 'function' && helpers.inTopLayer(el);
  function linearOf(el) {
    if (!el || dom.nodeType(el) !== 1) return IDENTITY;
    if (__linearCache.has(el)) return __linearCache.get(el);
    const cs = getStyle(el);
    const own = isInlineFlow(cs) ? IDENTITY : ownLinear(cs);
    const m = mul(inTopLayer(el) ? IDENTITY : linearOf(helpers.composedParent(el)), own);
    __linearCache.set(el, m || null);
    return m || null;
  }
  const isAxisAligned = (m) => !!m && Math.abs(m.b) < 1e-9 && Math.abs(m.c) < 1e-9;

  // The containing block a box is clipped through (helpers.containingBlockOf):
  // its parent box in flow, the nearest positioned ancestor when absolutely
  // positioned, and null for the viewport.
  const containingBlockOf = (el) => helpers.containingBlockOf(el);
  const __boxCache = new WeakMap();
  function boxOf(el) {
    if (__boxCache.has(el)) return __boxCache.get(el);
    const r = getBcr(el);
    __boxCache.set(el, r);
    return r;
  }
  // Whether a clips its overflow on an axis (helpers.overflowClipAxes): any
  // overflow but visible, or paint containment, on a box they apply to.
  const clipsOn = (a, cs, axis) => {
    const c = cs ? helpers.overflowClipAxes(a, cs) : null;
    return !!c && (axis === 'overflowX' ? c.x : c.y);
  };
  // Where each side of a's clip edge lies from its border box, in viewport
  // px (helpers.overflowClipOutset): the padding box, minus the border, or
  // with overflow: clip and overflow-clip-margin, out to that margin, which
  // draws (and lets the pointer hit) the overflow there. 0 on a side that
  // clips nothing.
  const NO_OUTSET = { l: 0, t: 0, r: 0, b: 0 };
  function clipOutsetOf(a, cs) {
    const o =
      cs && typeof helpers.overflowClipOutset === 'function'
        ? helpers.overflowClipOutset(a, cs)
        : null;
    if (!o || !(o.l || o.t || o.r || o.b)) return NO_OUTSET;
    const m = linearOf(a);
    const sx = isAxisAligned(m) ? Math.abs(m.a) : 1;
    const sy = isAxisAligned(m) ? Math.abs(m.d) : 1;
    return { l: o.l * sx, t: o.t * sy, r: o.r * sx, b: o.b * sy };
  }
  // a's border box moved to its clip edge: where its overflow is cut.
  function clipBoxOf(a, cs) {
    const r = boxOf(a);
    if (!r) return null;
    const o = clipOutsetOf(a, cs);
    if (o === NO_OUTSET) return r;
    return {
      left: r.left - o.l,
      top: r.top - o.t,
      width: r.width + o.l + o.r,
      height: r.height + o.t + o.b
    };
  }
  // What a's overflow (or contain: paint) does to the boxes inside it: the
  // root's and the body's belong to the viewport. A box that clips its
  // overflow doesn't cut a target where its edge is at the scan's scroll
  // position: whether it scrolls with auto or scroll, or with hidden and a
  // script (a custom scrollbar, a virtual list), a reader sees the target
  // whole once it is scrolled in, as the page's own scrolling shows what
  // lies below the fold. It only bounds the target's size by its padding
  // box's (sw, sh), which regionOf applies at the target, so a 40px button
  // in a 10px box is still measured as 10px. With overflow: clip and
  // overflow-clip-margin the box shows its overflow out to that margin, so
  // the size grows by it on each side: a 40px button at the start of a
  // 10px box with a 20px margin shows 30px of itself, and is no longer
  // measured as 10px.
  function overflowClip(a, cs) {
    const tag = String(dom.localName(a) || '').toLowerCase();
    if (!cs || tag === 'html' || tag === 'body') return null;
    const axes = helpers.overflowClipAxes(a, cs);
    if (!axes) return null;
    const clipX = axes.x;
    const clipY = axes.y;
    const r = boxOf(a);
    if (!r) return null;
    const m = linearOf(a);
    const sx = isAxisAligned(m) ? Math.abs(m.a) : 0;
    const sy = isAxisAligned(m) ? Math.abs(m.d) : 0;
    // Each side's edge, from the border box: the padding box's, or the clip
    // margin's where there is one (clipOutsetOf, scaled as the box is drawn).
    const raw =
      typeof helpers.overflowClipOutset === 'function'
        ? helpers.overflowClipOutset(a, cs)
        : {
            l: -px(cs.borderLeftWidth),
            t: -px(cs.borderTopWidth),
            r: -px(cs.borderRightWidth),
            b: -px(cs.borderBottomWidth)
          };
    const w = r.width + (raw.l + raw.r) * sx;
    const h = r.height + (raw.t + raw.b) * sy;
    const c = { ...NO_CLIP, sw: Infinity, sh: Infinity };
    // An axis that scrolls (hidden, auto, scroll) bounds the target's size
    // by its window, wherever the target lies now. One that never scrolls
    // (overflow: clip, or paint containment with overflow visible) cuts it
    // where it is, at the clip edge: a 40px button 25px into a 30px box
    // with overflow: clip shows 30px of itself, not the box's 30px from its
    // start wherever that is.
    const scrolls = (v) => /^(hidden|auto|scroll)$/.test(String(v || '').trim());
    const edge =
      (clipX && !scrolls(cs.overflowX)) || (clipY && !scrolls(cs.overflowY))
        ? clipBoxOf(a, cs)
        : null;
    if (clipX) {
      if (scrolls(cs.overflowX) || !edge) c.sw = Math.max(0, w);
      else {
        c.l = edge.left;
        c.r = edge.left + Math.max(0, edge.width);
      }
    }
    if (clipY) {
      if (scrolls(cs.overflowY) || !edge) c.sh = Math.max(0, h);
      else {
        c.t = edge.top;
        c.b = edge.top + Math.max(0, edge.height);
      }
    }
    return c;
  }
  // The innermost box on el's containing-block chain that clips its overflow
  // and keeps el's box partly or wholly out of view, or null; a target larger
  // than the box never fits in it, and isn't out of view but cut to it. Such a
  // target is seen scrolled into it, where what lies outside it now, the
  // boxes over it and the targets near it, is not. A box with overflow: clip
  // and overflow-clip-margin shows what lies within that margin past it
  // (clipBoxOf).
  const __scrolledOutCache = new WeakMap();
  function scrolledOutOf(el) {
    if (__scrolledOutCache.has(el)) return __scrolledOutCache.get(el);
    let found = null;
    const r = boxOf(el);
    for (let a = r ? containingBlockOf(el) : null, i = 0; a && i < 100000; i++) {
      const tag = String(dom.localName(a) || '').toLowerCase();
      if (tag === 'html' || tag === 'body') break;
      const cs = getStyle(a);
      const sx = clipsOn(a, cs, 'overflowX');
      const sy = clipsOn(a, cs, 'overflowY');
      const ar = sx || sy ? clipBoxOf(a, cs) : null;
      if (
        ar &&
        ((sx &&
          r.width <= ar.width + EPS &&
          (r.left < ar.left - EPS || r.left + r.width > ar.left + ar.width + EPS)) ||
          (sy &&
            r.height <= ar.height + EPS &&
            (r.top < ar.top - EPS || r.top + r.height > ar.top + ar.height + EPS)))
      ) {
        found = a;
        break;
      }
      a = containingBlockOf(a);
    }
    __scrolledOutCache.set(el, found);
    return found;
  }
  // Whether a and b can be seen side by side: neither is scrolled out of a
  // box the other isn't in.
  function seenTogether(a, b) {
    const sa = scrolledOutOf(a);
    const sb = scrolledOutOf(b);
    return (!sa || isComposedInside(b, sa)) && (!sb || isComposedInside(a, sb));
  }
  // What clip-path: inset() and clip: rect() clip a and everything inside
  // it to. Other shapes are left out.
  function lengthIn(v, ref) {
    const s = String(v || '').trim();
    return /%$/.test(s) ? (px(s) / 100) * ref : px(s);
  }
  function subtreeClipOf(a, cs) {
    if (!cs) return null;
    const cp = String(cs.clipPath || 'none').trim();
    const clip = String(cs.clip || 'auto').trim();
    if (cp === 'none' && clip === 'auto') return null;
    const r = boxOf(a);
    if (!r || !isAxisAligned(linearOf(a))) return null;
    let c = null;
    const inset = /^inset\(([^)]*)\)(?:\s+border-box)?$/.exec(cp);
    if (inset) {
      const v = inset[1]
        .split(/\s+round\s+/)[0]
        .trim()
        .split(/\s+/);
      const [t, rt, b, l] = [v[0], v[1] || v[0], v[2] || v[0], v[3] || v[1] || v[0]];
      c = {
        l: r.left + lengthIn(l, r.width),
        t: r.top + lengthIn(t, r.height),
        r: r.left + r.width - lengthIn(rt, r.width),
        b: r.top + r.height - lengthIn(b, r.height)
      };
    }
    const pos = String(cs.position || '');
    const rect = /^rect\(([^)]*)\)$/.exec(clip);
    if (rect && (pos === 'absolute' || pos === 'fixed')) {
      const v = rect[1].split(/\s*,\s*|\s+/);
      const side = (s, auto) => (s === 'auto' ? auto : px(s));
      const k = {
        l: r.left + side(v[3], 0),
        t: r.top + side(v[0], 0),
        r: r.left + side(v[1], r.width),
        b: r.top + side(v[2], r.height)
      };
      c = c ? meet(c, k) : k;
    }
    return c;
  }
  // Past the last containing block: the page, which scrolls to anything
  // after its start but to nothing before it (as with a skip link at
  // left: -9999px), or, for a fixed box, the viewport. A right-to-left page
  // scrolls left of its start, so only its top bounds it here.
  function outerClip(cs) {
    const view = dom.defaultView(document);
    if (!view) return NO_CLIP;
    if (cs && cs.position === 'fixed')
      return { l: 0, t: 0, r: view.innerWidth, b: view.innerHeight };
    const rootCs = getStyle(dom.documentElement(document));
    const rtl = !!rootCs && rootCs.direction === 'rtl';
    return {
      l: rtl ? -Infinity : -(Number(view.scrollX) || 0),
      t: -(Number(view.scrollY) || 0),
      r: Infinity,
      b: Infinity
    };
  }
  const __cbClipCache = new WeakMap();
  // The clip of everything whose containing block chain runs through a.
  function chainClip(a) {
    if (__cbClipCache.has(a)) return __cbClipCache.get(a);
    __cbClipCache.set(a, NO_CLIP);
    const cs = getStyle(a);
    const own = overflowClip(a, cs);
    const cb = containingBlockOf(a);
    let up = cb ? chainClip(cb) : outerClip(cs);
    // What is outside a (the page's start, an outer box's edge) cuts a, not
    // what a scrolls: content a box scrolls past the top of the page comes
    // back when it is scrolled.
    if (own && own.sw < Infinity) up = { ...up, l: -Infinity, r: Infinity };
    if (own && own.sh < Infinity) up = { ...up, t: -Infinity, b: Infinity };
    const c = own ? meet(own, up) : up;
    __cbClipCache.set(a, c);
    return c;
  }
  const __subtreeClipCache = new WeakMap();
  function inheritedClip(a) {
    if (!a || dom.nodeType(a) !== 1) return NO_CLIP;
    if (__subtreeClipCache.has(a)) return __subtreeClipCache.get(a);
    const own = subtreeClipOf(a, getStyle(a));
    const up = inTopLayer(a) ? NO_CLIP : inheritedClip(helpers.composedParent(a));
    const c = own ? meet(own, up) : up;
    __subtreeClipCache.set(a, c);
    return c;
  }
  function clipOf(el) {
    const cs = getStyle(el);
    const cb = containingBlockOf(el);
    return meet(inheritedClip(el), cb ? chainClip(cb) : outerClip(cs));
  }

  // The border box as a polygon: its rounded corners (see roundedRect)
  // under its transforms. null where the box is better left as its bounding box.
  function radiiOf(cs, w, h) {
    const corner = (v) => {
      const parts = String(v || '0')
        .trim()
        .split(/\s+/);
      return [lengthIn(parts[0], w), lengthIn(parts[1] || parts[0], h)];
    };
    const r = [
      corner(cs.borderTopLeftRadius),
      corner(cs.borderTopRightRadius),
      corner(cs.borderBottomRightRadius),
      corner(cs.borderBottomLeftRadius)
    ];
    // Radii that overlap are scaled down together (CSS Backgrounds 3).
    const f = Math.min(
      1,
      w / (r[0][0] + r[1][0] || Infinity),
      w / (r[3][0] + r[2][0] || Infinity),
      h / (r[0][1] + r[3][1] || Infinity),
      h / (r[1][1] + r[2][1] || Infinity)
    );
    return r.map(([x, y]) => [Math.max(0, x * f), Math.max(0, y * f)]);
  }
  // Each corner's arc as 8 chords, inside it by at most 0.5% of the radius.
  // A square in a round shape touches it at 45 degrees, where a chord ends
  // on the arc, so the square is exact.
  const ARC_STEPS = 8;
  function roundedRect(w, h, radii) {
    const pts = [];
    const corners = [
      [radii[0], radii[0][0], radii[0][1], Math.PI],
      [radii[1], w - radii[1][0], radii[1][1], 1.5 * Math.PI],
      [radii[2], w - radii[2][0], h - radii[2][1], 0],
      [radii[3], radii[3][0], h - radii[3][1], 0.5 * Math.PI]
    ];
    for (const [[rx, ry], cx, cy, start] of corners) {
      if (!(rx > 0 && ry > 0)) {
        pts.push({ x: cx, y: cy });
        continue;
      }
      for (let i = 0; i <= ARC_STEPS; i++) {
        const t = start + (i / ARC_STEPS) * (Math.PI / 2);
        pts.push({ x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) });
      }
    }
    return pts;
  }
  function boxPolygon(el, cs, r) {
    const m = linearOf(el);
    if (!m) return null;
    if (isAxisAligned(m)) {
      const sx = Math.abs(m.a);
      const sy = Math.abs(m.d);
      if (!(sx > 0 && sy > 0)) return null;
      const radii = radiiOf(cs, r.width / sx, r.height / sy).map(([x, y]) => [x * sx, y * sy]);
      if (radii.every(([x, y]) => !(x > 0 && y > 0))) return null;
      return roundedRect(r.width, r.height, radii).map((p) => ({
        x: r.left + p.x,
        y: r.top + p.y
      }));
    }
    // Rotated or skewed: the untransformed border box, from the used size,
    // must agree with the bounding box the browser reports.
    const border = cs.boxSizing === 'border-box';
    const w =
      px(cs.width) +
      (border
        ? 0
        : px(cs.paddingLeft) +
          px(cs.paddingRight) +
          px(cs.borderLeftWidth) +
          px(cs.borderRightWidth));
    const h =
      px(cs.height) +
      (border
        ? 0
        : px(cs.paddingTop) +
          px(cs.paddingBottom) +
          px(cs.borderTopWidth) +
          px(cs.borderBottomWidth));
    if (!(w > 0 && h > 0)) return null;
    const local = roundedRect(w, h, radiiOf(cs, w, h));
    const poly = local.map((p) => ({ x: m.a * p.x + m.c * p.y, y: m.b * p.x + m.d * p.y }));
    const bb = boundsOf(
      rectPoly(0, 0, w, h).map((p) => ({ x: m.a * p.x + m.c * p.y, y: m.b * p.x + m.d * p.y }))
    );
    if (Math.abs(bb.r - bb.l - r.width) > 0.5 || Math.abs(bb.b - bb.t - r.height) > 0.5)
      return null;
    return poly.map((p) => ({ x: p.x - bb.l + r.left, y: p.y - bb.t + r.top }));
  }

  function isComposedInside(node, container) {
    for (let cur = node, i = 0; cur && i < 100000; cur = helpers.composedParent(cur), i++) {
      if (cur === container) return true;
    }
    return false;
  }
  // The rectangles of a box with display: contents: what its content
  // lays out.
  function contentsRects(el) {
    try {
      const range = dom.createRange(document);
      range.selectNodeContents(el);
      return [...dom.getClientRects(range)];
    } catch {
      return [];
    }
  }

  // The elements inside el that are not targets themselves, up to 500.
  const __contentCache = new WeakMap();
  function contentOf(el) {
    let list = __contentCache.get(el);
    if (!list) {
      try {
        list = [...dom.querySelectorAll(el, '*')].slice(0, 500).filter((d) => !isCandidate(d));
      } catch {
        list = [];
      }
      __contentCache.set(el, list);
    }
    return list;
  }

  // Where the boxes on d's containing-block chain up to el, el included,
  // that clip their overflow cut d: a rectangle, unbounded on an axis none
  // of them clips. What overflow hides, or scrolls out of sight, doesn't
  // take the pointer: a screenshot taller than the button that clips it is
  // not the button's reach down the page. A box clips only what its
  // containing-block chain runs through (CSS Overflow 3), so content
  // positioned against a box outside el, as a stretched link's cover is
  // against its card, escapes el's overflow and is cut by none of it.
  // (overflowClip keeps the scan's scroll position out of the clip of a box;
  // here the box is the target's own, and what its overflow leaves out is
  // outside the target at every scroll position.) A box with overflow: clip
  // and overflow-clip-margin cuts at that margin past it (clipBoxOf).
  function overflowCutOf(d, el) {
    const cut = { l: -Infinity, t: -Infinity, r: Infinity, b: Infinity };
    for (let a = containingBlockOf(d), i = 0; a && i < 100000; i++) {
      // Past el without running through it: el doesn't clip d.
      if (a !== el && !isComposedInside(a, el)) break;
      const cs = getStyle(a);
      const clipX = clipsOn(a, cs, 'overflowX');
      const clipY = clipsOn(a, cs, 'overflowY');
      const r = clipX || clipY ? clipBoxOf(a, cs) : null;
      if (r) {
        if (clipX) {
          cut.l = Math.max(cut.l, r.left);
          cut.r = Math.min(cut.r, r.left + r.width);
        }
        if (clipY) {
          cut.t = Math.max(cut.t, r.top);
          cut.b = Math.min(cut.b, r.top + r.height);
        }
      }
      if (a === el) break;
      a = containingBlockOf(a);
    }
    return cut;
  }

  // The region of el a pointer can hit, as { pieces, bounds, square,
  // rectangle }, or null when nothing of it is left.
  function regionOf(el) {
    const cs = getStyle(el);
    let clip = clipOf(el);
    // Scrolled into view, a target larger than the box it scrolls in shows
    // that box's size of it at most, from its start.
    if (clip.sw < Infinity || clip.sh < Infinity) {
      const r = boxOf(el);
      if (r) {
        const l = Math.max(r.left, clip.l);
        const t = Math.max(r.top, clip.t);
        clip = meet(clip, { l, t, r: l + clip.sw, b: t + clip.sh });
      }
    }
    const polys = [];
    const asRect = (q) => {
      const p = clipToRect(rectPoly(q.left, q.top, q.left + q.width, q.top + q.height), clip);
      if (p.length >= 3 && Math.abs(area(p)) > EPS) polys.push({ poly: oriented(p), rect: true });
    };
    if (cs && cs.display === 'contents') {
      for (const q of contentsRects(el)) asRect(q);
    } else {
      if (isInlineFlow(cs)) {
        for (const q of getRects(el)) asRect(q);
      } else {
        const r = boxOf(el);
        if (!r) return null;
        const shaped = dom.namespaceURI(el) === HTML_NS && cs ? boxPolygon(el, cs, r) : null;
        if (shaped) {
          const bb = boundsOf(shaped);
          const whole = bb.l >= clip.l && bb.t >= clip.t && bb.r <= clip.r && bb.b <= clip.b;
          const p = whole ? shaped : clipToRect(oriented(shaped), clip);
          if (p.length >= 3 && Math.abs(area(p)) > EPS)
            polys.push({ poly: oriented(p), rect: false, symmetric: whole });
        } else asRect(r);
      }
      // Content sticking out of the box takes the pointer for el too, as an
      // image does out of the line of the link around it.
      const own = polys.slice();
      for (const d of contentOf(el)) {
        const dr = boxOf(d);
        if (!dr || !(dr.width > 0) || !(dr.height > 0)) continue;
        const corners = rectPoly(dr.left, dr.top, dr.left + dr.width, dr.top + dr.height);
        if (own.some((o) => corners.every((p) => inPoly(o.poly, p)))) continue;
        const dcs = getStyle(d);
        if (!dcs || dcs.pointerEvents === 'none' || dcs.visibility !== 'visible') continue;
        const dclip = meet(clipOf(d), overflowCutOf(d, el));
        for (const q of isInlineFlow(dcs) ? getRects(d) : [dr]) {
          const p = clipToRect(rectPoly(q.left, q.top, q.left + q.width, q.top + q.height), dclip);
          if (p.length >= 3 && Math.abs(area(p)) > EPS)
            polys.push({ poly: oriented(p), rect: true });
        }
      }
    }
    const pieces = polys;
    if (!pieces.length) return null;
    let bounds = null;
    for (const piece of pieces) {
      const b = pieceBounds(piece);
      bounds = bounds
        ? {
            l: Math.min(bounds.l, b.l),
            t: Math.min(bounds.t, b.t),
            r: Math.max(bounds.r, b.r),
            b: Math.max(bounds.b, b.b)
          }
        : b;
    }
    if (!(bounds.r - bounds.l > 0) || !(bounds.b - bounds.t > 0)) return null;
    return {
      pieces,
      bounds,
      rectangle: pieces.length === 1 && pieces[0].rect
    };
  }
  // The side of the largest square in the region, searched for only when
  // asked: deciding whether 24 fits takes one test.
  // Pieces are searched from the largest bound down, and the search stops
  // at a piece whose bound can't beat the square found: a link's own box
  // usually settles it before the boxes of its content are searched.
  function squareOf(region) {
    if (region.square === undefined) {
      const ranked = region.pieces
        .map((piece) => ({ piece, bound: pieceSquareBound(piece) }))
        .sort((a, b) => b.bound - a.bound);
      let s = 0;
      for (const { piece, bound } of ranked) {
        if (bound <= s) break;
        s = Math.max(s, largestSquare(piece));
      }
      region.square = s;
    }
    return region.square;
  }
  // At least the largest square in a piece, without a search: exact where
  // no search is needed, else its bounding box's smaller side.
  function pieceSquareBound(piece) {
    const plain = plainSquare(piece);
    if (plain !== null) return plain;
    const bb = boundsOf(piece.poly);
    return Math.min(bb.r - bb.l, bb.b - bb.t);
  }
  // At least the largest square, without a search.
  function squareBound(region) {
    let s = 0;
    for (const piece of region.pieces) s = Math.max(s, pieceSquareBound(piece));
    return s;
  }
  // Whether a 24 by 24 square fits in some piece: exactly in a rectangle,
  // and within a thousandth of a pixel where the region is worked out by
  // search rather than read off a box.
  // Kept on the region by size, as a variant in the same scan reads the
  // same region (memoOf) with a size of its own.
  function fitsMin(region) {
    const fits = region.fits || (region.fits = Object.create(null));
    if (fits[MIN] === undefined) {
      fits[MIN] = region.pieces.some((piece) => {
        const plain = plainSquare(piece);
        if (plain !== null) return plain >= (piece.rect ? MIN : MIN - 1e-3);
        return squareFits(piece, MIN - 1e-3);
      });
    }
    return fits[MIN];
  }
  function regionDistance(region, c) {
    let best = Infinity;
    for (const piece of region.pieces) best = Math.min(best, pieceDistance(piece, c));
    return best;
  }

  function pointerReachable(el) {
    // Match test expectations:
    // - exclude display:none
    // - exclude [hidden]
    // - exclude content-visibility:hidden
    // - exclude visibility hidden/collapse
    // - exclude pointer-events:none
    // - exclude inert subtree
    // - exclude elements inside closed details (except summary)
    // - exclude elements with no client rects
    // - DO NOT exclude aria-hidden or opacity:0
    if (!el || dom.nodeType(el) !== 1) return false;

    if (hasHiddenAttr(el)) return false;
    if (inInertSubtree(el)) return false;
    if (inClosedDetails(el)) return false;
    const cs = getStyle(el);
    // With display: contents, el has no box of its own, and its content is
    // what a pointer hits (#105).
    const contents = !!cs && cs.display === 'contents';
    // Under a hidden ancestor (display:none, hidden="until-found",
    // content-visibility:hidden): the element keeps a box in Chromium, but
    // nothing of it is drawn for a pointer to hit.
    try {
      if (
        !contents &&
        typeof dom.get(el, 'checkVisibility') === 'function' &&
        !dom.checkVisibility(el)
      )
        return false;
    } catch {}
    if (helpers.isHiddenContent && helpers.isHiddenContent(el)) return false;

    // Not operable => exclude
    try {
      if (typeof dom.get(el, 'matches') === 'function' && dom.matches(el, ':disabled'))
        return false;
    } catch {}

    // aria-disabled elements are typically treated as not operable
    try {
      const ad =
        dom.get(el, 'getAttribute') &&
        String(dom.getAttribute(el, 'aria-disabled') || '')
          .trim()
          .toLowerCase();
      if (ad === 'true') return false;
    } catch {}

    const rects = contents ? contentsRects(el) : getRects(el);
    if (!rects || rects.length === 0) return false;

    const display = cs && cs.display ? String(cs.display) : 'block';
    const visibility = cs && cs.visibility ? String(cs.visibility) : 'visible';
    const contentVisibility = cs && cs.contentVisibility ? String(cs.contentVisibility) : 'visible';
    const pointerEvents = cs && cs.pointerEvents ? String(cs.pointerEvents) : 'auto';

    if (display === 'none') return false;
    if (visibility === 'hidden' || visibility === 'collapse') return false;
    if (contentVisibility === 'hidden') return false;
    if (pointerEvents === 'none') return false;
    if (isClippedAway(el)) return false;

    return true;
  }

  function centerOfRect(r) {
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }

  function dist(a, b) {
    const dx = a.cx - b.cx;
    const dy = a.cy - b.cy;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // The element drawn at a point, through open shadow roots: the document
  // answers with a shadow host, and the host's root with what it holds.
  function elementFromPoint(x, y) {
    try {
      if (!document || typeof dom.get(document, 'elementFromPoint') !== 'function') return null;
      let hit = dom.elementFromPoint(document, x, y);
      for (let depth = 0; hit && depth < 32; depth++) {
        const root = dom.shadowRoot(hit);
        if (!root || typeof dom.get(root, 'elementFromPoint') !== 'function') break;
        const inner = dom.elementFromPoint(root, x, y);
        if (!inner || inner === hit) break;
        hit = inner;
      }
      return hit;
    } catch {}
    return null;
  }

  // Bidirectional containment check: true when `a` and `b` are the same
  // element, or either one is an ancestor of the other. A nested-interactive
  // pattern (e.g. a small <button> inside a wrapping <a href>, or vice
  // versa) is a single visual/interactive region, not two independently
  // placed targets. The spacing exception's "does the circle intersect
  // ANOTHER target" language is about separate targets, not an element and
  // its own container. (Nested interactive controls are their own,
  // separately-flagged anti-pattern, nested-interactive-controls-absent,
  // not a target-size spacing concern.)
  function isRelated(a, b) {
    try {
      if (!a || !b) return false;
      if (a === b) return true;
      if (typeof dom.get(a, 'contains') === 'function' && dom.contains(a, b)) return true;
      if (typeof dom.get(b, 'contains') === 'function' && dom.contains(b, a)) return true;
      return false;
    } catch {
      return false;
    }
  }

  const NATIVE_CANDIDATE_SELECTOR = 'button, summary, a[href], area[href], input, select, textarea';
  // The roles of a control a pointer operates: a button or a link, and each
  // interactive widget role. A gridcell is one only where the grid makes it
  // focusable (a tabindex), as a date picker's day is; a cell of a grid read
  // as a table is not. Containers (tablist, menu, listbox, grid...) are not
  // targets: their items are.
  const TARGET_ROLES = new Set([
    'button',
    'link',
    'checkbox',
    'combobox',
    'gridcell',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'radio',
    'scrollbar',
    'searchbox',
    'slider',
    'spinbutton',
    'switch',
    'tab',
    'textbox',
    'treeitem'
  ]);
  // Any element with a role, and the resolved role is checked below
  // (role="tooltip button" is a tooltip, not a target). One [role] costs a
  // selector engine far less than a [role~="x" i] for each target role,
  // which made jsdom match every element against each of them.
  const CANDIDATE_SELECTOR = NATIVE_CANDIDATE_SELECTOR + ', [role]';

  function isCandidate(el) {
    try {
      if (
        typeof dom.get(el, 'matches') === 'function' &&
        dom.matches(el, NATIVE_CANDIDATE_SELECTOR)
      )
        return true;
    } catch {}
    const role = getExplicitRole(el);
    if (role === 'gridcell') {
      try {
        return dom.hasAttribute(el, 'tabindex');
      } catch {
        return false;
      }
    }
    return TARGET_ROLES.has(role);
  }

  // --- candidate collection ---
  const candidates = qsa(CANDIDATE_SELECTOR, { internalsRoles: true }).filter(isCandidate);

  const applicable = [];
  for (const el of candidates) {
    if (isPointerReachable(el)) applicable.push(el);
  }

  if (applicable.length === 0) {
    return { ruleId: RULE_ID, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // A target's region, its bounding box (`rect`), on whose centre the
  // spacing circle sits, and the largest square that fits in it (`square`),
  // or null for a target with nothing left to hit, clipped away.
  function measureTarget(el) {
    let region;
    try {
      region = regionOf(el);
    } catch {
      region = null;
    }
    if (!region) return null;
    const { l, t, r, b } = region.bounds;
    const w = r - l;
    const h = b - t;
    if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
    if (w <= 0 || h <= 0) return null;
    return {
      el,
      region,
      get square() {
        return squareOf(region);
      },
      rect: { left: l, top: t, width: w, height: h, right: r, bottom: b },
      center: centerOfRect({ left: l, top: t, width: w, height: h })
    };
  }

  // Where a target can be hit at most: its own boxes (with display:
  // contents, its content's) and those of the content inside it. Its region
  // lies within, since clips only take away. Cheap
  // next to the region, it tells which targets need one.
  function extentOfTarget(el) {
    const cs = getStyle(el);
    const rects =
      cs && cs.display === 'contents'
        ? contentsRects(el)
        : isInlineFlow(cs)
          ? getRects(el)
          : [boxOf(el)];
    for (const d of contentOf(el)) rects.push(boxOf(d));
    let e = null;
    for (const q of rects) {
      if (!q || !(q.width > 0) || !(q.height > 0)) continue;
      const k = { l: q.left, t: q.top, r: q.left + q.width, b: q.top + q.height };
      e = e
        ? {
            l: Math.min(e.l, k.l),
            t: Math.min(e.t, k.t),
            r: Math.max(e.r, k.r),
            b: Math.max(e.b, k.b)
          }
        : k;
    }
    return e;
  }

  // Each target in scope, with its extent. Under a scoped scan the targets
  // judged are the ones in scope, but their neighbours are whatever the page
  // puts next to them: a target crowded by a button just outside the scope
  // fails the spacing exception all the same. So the neighbours come from
  // the whole document (light DOM; a neighbour in a shadow root outside the
  // scope is not found), once the helpers they are found with are defined
  // below: those close enough to a target in scope to matter.
  const entry = (el, inScope) => {
    const extent = extentOf(el);
    return extent && { el, extent, inScope, exempt: isInlineTextExceptionTarget(el) };
  };
  const entries = [];
  for (const el of applicable) {
    const e = entry(el, true);
    if (e) entries.push(e);
  }

  // Only a target with another one within 24px of it, extent to extent, can
  // fail, or be what another one fails against: the spacing circle reaches
  // 12px from a centre inside the extent, and two undersized targets'
  // circles meet only with their centres under 24px apart. Those targets'
  // regions are worked out; any other passes whatever its size, and is
  // measured only if the margin asks. Inline links in text are left out of
  // both sides, as the spacing check leaves them.
  const GRID = 64;
  function gridOf(list, boxOfEntry) {
    const cells = new Map(); // "cx,cy" -> entry[]
    for (const it of list) {
      const q = boxOfEntry(it);
      const x1 = Math.floor(q.r / GRID);
      const y1 = Math.floor(q.b / GRID);
      for (let cx = Math.floor(q.l / GRID); cx <= x1; cx++) {
        for (let cy = Math.floor(q.t / GRID); cy <= y1; cy++) {
          const key = cx + ',' + cy;
          const bucket = cells.get(key);
          if (bucket) bucket.push(it);
          else cells.set(key, [it]);
        }
      }
    }
    return cells;
  }
  function around(cells, q, reach) {
    const out = new Set();
    const x1 = Math.floor((q.r + reach) / GRID);
    const y1 = Math.floor((q.b + reach) / GRID);
    for (let cx = Math.floor((q.l - reach) / GRID); cx <= x1; cx++) {
      for (let cy = Math.floor((q.t - reach) / GRID); cy <= y1; cy++) {
        for (const it of cells.get(cx + ',' + cy) || []) out.add(it);
      }
    }
    return out;
  }
  const gap = (p, q) =>
    Math.hypot(Math.max(0, p.l - q.r, q.l - p.r), Math.max(0, p.t - q.b, q.t - p.b));
  // The box layer a target moves with as the page scrolls: the viewport
  // for one in a position: fixed box placed against it (PINNED_VIEWPORT),
  // the sticky box for one in a position: sticky box, null for the page.
  // Targets are spaced only against those of their own layer: where a
  // pinned target lies against the page's targets depends on the scroll
  // position, and the verdict must not. Where the page doesn't scroll,
  // nothing moves, and every target is the page's.
  const PINNED_VIEWPORT = { viewport: true };
  const pageScroll = (() => {
    try {
      const se = dom.get(document, 'scrollingElement') || dom.documentElement(document);
      const win = dom.defaultView(document);
      const size = (name) => Number(dom.get(se, name)) || 0;
      const maxX = Math.max(0, size('scrollWidth') - size('clientWidth'));
      const maxY = Math.max(0, size('scrollHeight') - size('clientHeight'));
      const rootCs = getStyle(dom.documentElement(document));
      const rtl = !!rootCs && rootCs.direction === 'rtl';
      return {
        sx: (win && Number(win.scrollX)) || 0,
        sy: (win && Number(win.scrollY)) || 0,
        x0: rtl ? -maxX : 0,
        x1: rtl ? 0 : maxX,
        y0: 0,
        y1: maxY,
        scrolls: maxX > 0 || maxY > 0
      };
    } catch {
      return { sx: 0, sy: 0, x0: 0, x1: 0, y0: 0, y1: 0, scrolls: false };
    }
  })();
  const __layer = new WeakMap();
  function layerOf(el) {
    if (!pageScroll.scrolls || !el) return null;
    if (__layer.has(el)) return __layer.get(el);
    let out = null;
    for (let a = el, i = 0; a && i < 10000; a = helpers.flatParentElement(a), i++) {
      const cs = getStyle(a);
      if (!cs) continue;
      if (cs.position === 'fixed' && !containingBlockOf(a)) {
        out = PINNED_VIEWPORT;
        break;
      }
      if (cs.position === 'sticky') {
        out = a;
        break;
      }
    }
    __layer.set(el, out);
    return out;
  }
  const sameLayer = (a, b) => layerOf(a) === layerOf(b);
  // Where a pinned target's centre can be against the page as it scrolls,
  // as a box of viewport positions at the scroll position now: a fixed
  // one's centre stays where it is while the page moves under it by any
  // scroll offset the page allows; a sticky one's ranges over the box that
  // holds it (its parent), which scrolls with the page. Each is turned into
  // { l, t, r, b } offsets for the page's targets, or the sticky's span.
  function pinnedPath(e) {
    const layer = layerOf(e.el);
    const c = { x: (e.extent.l + e.extent.r) / 2, y: (e.extent.t + e.extent.b) / 2 };
    if (layer === PINNED_VIEWPORT) {
      // The page's targets move by the scroll offset: now - any other.
      const ox0 = pageScroll.sx - pageScroll.x1;
      const ox1 = pageScroll.sx - pageScroll.x0;
      const oy0 = pageScroll.sy - pageScroll.y1;
      const oy1 = pageScroll.sy - pageScroll.y0;
      return { l: c.x - ox1, r: c.x - ox0, t: c.y - oy1, b: c.y - oy0 };
    }
    const holder = layer && helpers.flatParentElement(layer);
    const box = holder ? dom.getBoundingClientRect(holder) : null;
    if (!box) return { l: c.x, r: c.x, t: c.y, b: c.y };
    const hw = (e.extent.r - e.extent.l) / 2;
    const hh = (e.extent.b - e.extent.t) / 2;
    // A sticky box moves only on an axis it has an inset on: `top: 0`
    // holds it down the page, never across.
    const cs = getStyle(layer) || {};
    const inset = (side) => !!cs[side] && cs[side] !== 'auto';
    const acrossX = inset('left') || inset('right');
    const acrossY = inset('top') || inset('bottom');
    return {
      l: acrossX ? Math.min(c.x, box.left + hw) : c.x,
      r: acrossX ? Math.max(c.x, box.right - hw) : c.x,
      t: acrossY ? Math.min(c.y, box.top + hh) : c.y,
      b: acrossY ? Math.max(c.y, box.bottom - hh) : c.y
    };
  }
  // Without the spacing exception a target's own size decides it, so its
  // neighbours are never asked about and need not be found.
  if (
    SPACING_APPLIES &&
    helpers &&
    typeof helpers.isWholeDocumentScope === 'function' &&
    !helpers.isWholeDocumentScope()
  ) {
    const inScope = new Set(applicable);
    let all;
    try {
      all = [...dom.querySelectorAll(document, CANDIDATE_SELECTOR)];
    } catch {
      all = [];
    }
    // Only a target within SPACING of a target in scope can decide one, so
    // its extent is compared first, and the costlier checks are left for
    // the few that come close. A pinned target in scope sweeps the page as
    // it scrolls, and keeps every target as a neighbour.
    const scoped = entries.slice();
    const sweeps = scoped.some((e) => layerOf(e.el));
    const closeToScope = (extent) => sweeps || scoped.some((e) => gap(e.extent, extent) < SPACING);
    for (const el of all) {
      if (inScope.has(el)) continue;
      const extent = extentOf(el);
      if (!extent || !closeToScope(extent)) continue;
      if (!isCandidate(el) || !isPointerReachable(el)) continue;
      const e = entry(el, false);
      if (e) entries.push(e);
    }
  }
  const spaced = entries.filter((e) => !e.exempt);
  const extentCells = gridOf(spaced, (e) => e.extent);
  const pageSpaced = spaced.filter((e) => !layerOf(e.el));
  for (const e of spaced) {
    // With no spacing exception, every target's size decides it.
    if (!SPACING_APPLIES) {
      e.near = true;
      continue;
    }
    for (const f of around(extentCells, e.extent, SPACING)) {
      if (f === e || isRelated(e.el, f.el) || !sameLayer(e.el, f.el)) continue;
      if (gap(e.extent, f.extent) >= SPACING) continue;
      e.near = true;
      break;
    }
    // A pinned target in scope, with the page's targets its scroll path
    // can bring within reach: those are its neighbours at some scroll
    // position, so it is measured, and they are, to be asked about.
    if (!e.inScope || !layerOf(e.el)) continue;
    // The area its extent sweeps over the page.
    const path = pinnedPath(e);
    const hw = (e.extent.r - e.extent.l) / 2;
    const hh = (e.extent.b - e.extent.t) / 2;
    const sweep = { l: path.l - hw, r: path.r + hw, t: path.t - hh, b: path.b + hh };
    e.pagePath = path;
    e.pageNear = pageSpaced.filter((f) => !isRelated(e.el, f.el) && gap(sweep, f.extent) < SPACING);
    if (e.pageNear.length) e.near = true;
  }
  for (const e of entries) if (e.near) e.item = measure(e.el);

  const items = entries.filter((e) => e.inScope && (!e.near || e.item));
  if (items.length === 0) {
    // had “applicable” but no measurable geometry
    return { ruleId: RULE_ID, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // No 24 by 24 square fits in the target.
  const isUndersized = (it) => !fitsMin(it.region);
  const undersized = items.filter((e) => e.item && isUndersized(e.item)).map((e) => e.item);

  // Spatial grid over the measured neighbours' bounding boxes, so
  // hasSpacingConflict looks only at the neighbours near a target. A
  // neighbour can conflict only if its region comes within 12px of the
  // target's centre, or, undersized, its centre within 24px; both lie in its
  // bounding box, so the cells within 24px of the centre hold every
  // neighbour that can. This changes performance only, never which targets
  // conflict.
  const neighbours = entries.filter((e) => e.item).map((e) => e.item);
  const regionCells = gridOf(neighbours, (it) => ({
    l: it.rect.left,
    t: it.rect.top,
    r: it.rect.right,
    b: it.rect.bottom
  }));
  function nearbyItems(center) {
    return around(regionCells, { l: center.cx, t: center.cy, r: center.cx, b: center.cy }, SPACING);
  }

  // Whether the browser reports something else on top of `other` everywhere
  // near `target`: a link under a fixed cookie banner, say, which a pointer
  // near the banner's own button cannot reach. Points in `other`'s box within
  // 24px of the target's centre are hit-tested. A point outside the viewport
  // hits nothing, which proves nothing, so `other` counts as covered only when
  // a point did hit something and no point hit `other`.
  // The window's size, read once: the layout viewport's, scroll bars
  // included, which bounds every point elementFromPoint can answer for.
  let __viewportSize;
  function viewportSize() {
    if (__viewportSize === undefined) {
      __viewportSize = null;
      try {
        const win = dom.defaultView(document);
        const w = win && Number(win.innerWidth);
        const h = win && Number(win.innerHeight);
        if (w > 0 && h > 0) __viewportSize = { w, h };
      } catch {}
    }
    return __viewportSize;
  }
  const COVER_STEPS = [0.1, 0.3, 0.5, 0.7, 0.9];
  const COVER_POINTS = COVER_STEPS.flatMap((fx) => COVER_STEPS.map((fy) => [fx, fy])).sort(
    (a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5)
  );
  function isCoveredNear(other, target) {
    // Out of view, neither is where a pointer would find it.
    if (scrolledOutOf(other.el) || scrolledOutOf(target.el)) return false;
    const r = other.rect;
    const x0 = Math.max(r.left, target.center.cx - SPACING);
    const x1 = Math.min(r.right, target.center.cx + SPACING);
    const y0 = Math.max(r.top, target.center.cy - SPACING);
    const y1 = Math.min(r.bottom, target.center.cy + SPACING);
    if (x1 <= x0 || y1 <= y0) return false;
    // A point outside the viewport hits nothing (CSSOM View's
    // elementFromPoint), so it isn't asked: on a long page, most targets'
    // neighbours lie below the fold, where all 25 points came back empty.
    const vp = viewportSize();
    if (vp && (x0 > vp.w || y0 > vp.h || x1 < 0 || y1 < 0)) return false;
    // The target itself is covered too (a consent backdrop over both, at the
    // moment of the scan): the cover hides both, and says nothing of how
    // close they are once it is gone.
    if (coveredAtCentre(target)) return false;
    // The points nearest the middle first: a point that hits `other`
    // settles it, and one usually does at once. The answer doesn't depend
    // on the order.
    let answered = false;
    for (const [fx, fy] of COVER_POINTS) {
      const x = x0 + (x1 - x0) * fx;
      const y = y0 + (y1 - y0) * fy;
      if (vp && (x < 0 || y < 0 || x > vp.w || y > vp.h)) continue;
      const hit = elementFromPoint(x, y);
      if (!hit) continue;
      answered = true;
      try {
        // The hit test drills into shadow roots, so what it finds may be
        // inside a component that `other` holds: contains() stops at the
        // shadow boundary, and `other` would read as covered.
        if (hit === other.el || isComposedInside(hit, other.el)) return false;
      } catch {
        return false;
      }
    }
    return answered;
  }

  // Whether something else is drawn at the target's centre. Asked for each
  // neighbour of the target, so the answer is kept.
  const __coveredAtCentre = new WeakMap();
  function coveredAtCentre(target) {
    if (__coveredAtCentre.has(target)) return __coveredAtCentre.get(target);
    let out = false;
    const hit = elementFromPoint(target.center.cx, target.center.cy);
    if (hit) {
      try {
        out = !(
          hit === target.el ||
          isComposedInside(hit, target.el) ||
          isComposedInside(target.el, hit)
        );
      } catch {
        out = false;
      }
    }
    __coveredAtCentre.set(target, out);
    return out;
  }

  // --- spacing evaluation ---
  // WCAG 2.5.8's spacing exception, exactly: the 24px circle centred on the
  // target's region must not intersect another target's region, nor the
  // circle of another undersized target (their centres 24px apart or more).
  // A circle that only touches passes.
  function hasSpacingConflict(target) {
    const c = { x: target.center.cx, y: target.center.cy };
    for (const other of nearbyItems(target.center)) {
      if (!other || !other.el || isRelated(target.el, other.el)) continue;
      if (!sameLayer(target.el, other.el)) continue;
      if (!seenTogether(target.el, other.el)) continue;

      // Ignore inline-text exception targets when evaluating spacing conflicts.
      // (Inline links in text are exempt and should not invalidate spacing.)
      if (isInlineTextExceptionTarget(other.el)) continue;

      const d = dist(target.center, other.center);
      if (isUndersized(other) && d < SPACING - EPS) {
        if (isCoveredNear(other, target)) continue;
        // Moving the two apart lengthens both distances alike: the move
        // that clears the spacing is the larger of the two shortfalls.
        const reachToo = regionDistance(other.region, c);
        return {
          conflict: true,
          conflictEl: other.el,
          decidedBy: 'centerDistance',
          distancePx: d,
          needPx: Math.max(SPACING - d, RADIUS - reachToo)
        };
      }
      const reach = regionDistance(other.region, c);
      if (reach < RADIUS - EPS) {
        if (isCoveredNear(other, target)) continue;
        return {
          conflict: true,
          conflictEl: other.el,
          decidedBy: 'regionDistance',
          distancePx: reach
        };
      }
    }
    return { conflict: false, conflictEl: null };
  }

  // WCAG 2.5.8 "User Agent Control" exception: the target's size requirement
  // does not apply at all when its size is determined by the user agent and
  // not modified by the author. It covers a native form control the browser
  // draws at its own size: a checkbox or radio (browsers draw these well
  // under 24px), a range, color, file, date or text input, or a drop-down
  // <select>. A button is left out: its size follows the text the author
  // wrote in it.
  //
  // Unstyled, as the exception needs, means:
  // - `appearance` (or the legacy `-webkit-appearance`) not reset to `none`,
  //   the near-universal first step of styling a control (a file input,
  //   which Chromium computes as `none` by default, aside);
  // - no CSS zoom on the control or an ancestor: zoom is the author's
  //   change of size, as a transform is (a transform shows in the box, and
  //   so takes it out of the sizes below);
  // - the box within the sizes browsers draw the control at, by type
  //   (Chromium's in brackets, checked in a scan; the ranges leave room
  //   for other browsers, not verified): a checkbox or radio 12 to 16 px
  //   (13 by 13), a range 100 to 180 wide and 12 to 26 high (129 by 16), a
  //   color input 40 to 70 by 20 to 34 (50 by 27), and a file, date or
  //   text input or a drop-down <select> 18 to 26 high (21, 19 for a
  //   select), its width following its text;
  // - for the controls drawn around text (all but the checkbox, radio and
  //   range), the font size browsers give them, 10.5 to 14 px (13.33):
  //   another was set by the author, and changes the size.
  // - its size not modified by the author (round 12, R12F-11 and F12-1).
  //   The exception is about the size the control is drawn at, so a
  //   declaration counts only where it changes that size:
  //   - where the page is laid out, the control's box is compared with
  //     the box of an unstyled twin of the same kind (same type, size and
  //     multiple attributes, a select's options), drawn in the same
  //     document inside a closed shadow root, where no page style reaches
  //     it. Any difference is the author's: a text input given `height:
  //     20px`, a checkbox given `width: 16px`. A reset that leaves the size
  //     alone (normalize.css's `font-size: 100%; line-height: 1.15` on a
  //     checkbox, `* { padding: 0 }`, `max-width: 100%`, `width: 13px`, a
  //     translate) doesn't count. The twins are drawn once a scan, all
  //     together, and taken out at once.
  //   - where there is no layout (jsdom), the declarations on the control
  //     itself, in its style attribute or a matching rule, of a property
  //     that sets its size: width, height, their logical forms and min-/
  //     max- forms, padding, font-size, line-height, zoom or transform.
  //     Padding, font-size and line-height don't change the drawn size of
  //     a checkbox or radio button and are not read for them, and a value
  //     of the property's initial value (`width: auto`, `transform: none`)
  //     or of inherit, initial, unset or revert is not counted. Where the
  //     rules can't be read (another origin's sheet), the sizes above
  //     decide alone.
  // A control outside these was resized by the author, which the exception
  // doesn't cover. The sizes are checked first: a control they rule out
  // needs neither a twin nor a declaration read.
  const SIZE_PROPS = [
    'width',
    'height',
    'inline-size',
    'block-size',
    'min-width',
    'min-height',
    'min-inline-size',
    'min-block-size',
    'max-width',
    'max-height',
    'max-inline-size',
    'max-block-size',
    'zoom',
    'transform'
  ];
  // Read for every control but a checkbox or radio button.
  const TEXT_SIZE_PROPS = [
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
    'padding-block-start',
    'padding-block-end',
    'padding-inline-start',
    'padding-inline-end',
    'font-size',
    'line-height'
  ];
  const KEEPS_SIZE = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer']);
  function keepsSize(prop, value) {
    const v = String(value || '')
      .trim()
      .toLowerCase();
    if (!v || KEEPS_SIZE.has(v)) return true;
    if (prop.startsWith('max-') || prop === 'transform') return v === 'none';
    if (prop === 'line-height') return v === 'normal';
    if (prop === 'zoom') return v === '1' || v === '100%' || v === 'normal';
    if (/^(min-)?(width|height|inline-size|block-size)$/.test(prop)) return v === 'auto';
    return false;
  }
  function declaredResized(el, kind) {
    const c = helpers.contrast;
    if (!c || typeof c.authorDeclarationOf !== 'function') return false;
    const props = kind === 'box' ? SIZE_PROPS : SIZE_PROPS.concat(TEXT_SIZE_PROPS);
    for (const prop of props) {
      let d;
      try {
        d = c.authorDeclarationOf(el, prop);
      } catch {
        d = null;
      }
      if (d && !d.unknown && !keepsSize(prop, d.value)) return true;
    }
    return false;
  }
  const UA_TEXT_INPUT_TYPES = new Set([
    'text',
    'search',
    'email',
    'url',
    'tel',
    'password',
    'number',
    'date',
    'time',
    'datetime-local',
    'month',
    'week',
    'file'
  ]);
  const upOf = (a) =>
    typeof helpers.flatParentElement === 'function'
      ? helpers.flatParentElement(a)
      : dom.parentElement(a);
  function cssZoomOf(el) {
    const own = Number(dom.get(el, 'currentCSSZoom'));
    if (Number.isFinite(own) && own > 0) return own;
    let zoom = 1;
    for (let a = el, i = 0; a && dom.nodeType(a) === 1 && i < 1000; a = upOf(a), i++) {
      const z = Number.parseFloat((getStyle(a) || {}).zoom || '1');
      if (Number.isFinite(z) && z > 0) zoom *= z;
    }
    return zoom;
  }
  // What a native control is, and whether its box, its appearance and its
  // zoom leave it as the browser draws it: { kind, type, box } for one
  // that may be sized by the browser, or null (see above).
  function userAgentShape(el) {
    try {
      if (!el || dom.nodeType(el) !== 1) return null;
      const tag = (dom.tagName(el) || '').toLowerCase();
      let kind = '';
      let type = '';
      if (tag === 'select') {
        // A list box (multiple, or more than one row) is not a drop-down.
        if (dom.hasAttribute(el, 'multiple')) return null;
        const rows = helpers.parseHtmlInteger
          ? helpers.parseHtmlInteger(String(dom.getAttribute(el, 'size') || ''))
          : null;
        if (typeof rows === 'number' && rows > 1) return null;
        kind = 'text';
      } else if (tag === 'input') {
        type = String(dom.getAttribute(el, 'type') || 'text')
          .trim()
          .toLowerCase();
        if (type === 'checkbox' || type === 'radio') kind = 'box';
        else if (type === 'range' || type === 'color') kind = type;
        else if (UA_TEXT_INPUT_TYPES.has(type)) kind = type === 'file' ? 'file' : 'text';
        else if (!dom.hasAttribute(el, 'type') || type === '') {
          kind = 'text';
          type = 'text';
        } else return null;
      } else return null;

      const cs = getStyle(el);
      let appearance = '';
      try {
        if (cs && typeof cs.getPropertyValue === 'function') {
          appearance =
            cs.getPropertyValue('appearance') || cs.getPropertyValue('-webkit-appearance') || '';
        } else if (cs) {
          appearance = cs.appearance || cs.webkitAppearance || '';
        }
      } catch {}
      appearance = String(appearance).trim().toLowerCase();

      // Author has reset the native chrome => size is now author-controlled;
      // the exception no longer applies, evaluate normally.
      if (appearance === 'none' && kind !== 'file') return null;

      // Zoomed by the author, on the control or an ancestor.
      if (Math.abs(cssZoomOf(el) - 1) > 0.01) return null;

      const box = dom.getBoundingClientRect(el);
      const w = box.width;
      const h = box.height;
      const within = (v, lo, hi) => v >= lo - EPS && v <= hi + EPS;
      let fits;
      if (kind === 'box') fits = within(w, 12, 16) && within(h, 12, 16);
      else if (kind === 'range') fits = within(w, 100, 180) && within(h, 12, 26);
      else {
        const fontSize = Number.parseFloat((cs && cs.fontSize) || '');
        if (!within(fontSize, 10.5, 14)) return null;
        if (kind === 'color') fits = within(w, 40, 70) && within(h, 20, 34);
        else fits = w >= 20 - EPS && within(h, 18, 26);
      }
      return fits ? { tag, kind, type, w, h } : null;
    } catch {
      return null;
    }
  }

  // The unstyled twin of a control: the same element and type, with the
  // attributes that set its drawn size (a text input's size, a file
  // input's multiple, a select's options), and nothing else.
  function twinSpecOf(el, shape) {
    if (shape.tag === 'select') {
      const labels = [];
      for (const o of qsaIn(el, 'option')) labels.push(String(dom.get(o, 'label') || ''));
      return { key: 'select\n' + labels.join('\n'), tag: 'select', labels };
    }
    const attrs = [['type', shape.type]];
    for (const name of ['size', 'multiple']) {
      if (dom.hasAttribute(el, name)) attrs.push([name, String(dom.getAttribute(el, name))]);
    }
    return { key: 'input\n' + JSON.stringify(attrs), tag: 'input', attrs };
  }
  function qsaIn(el, sel) {
    try {
      return [...dom.querySelectorAll(el, sel)];
    } catch {
      return [];
    }
  }
  // The size each twin is drawn at, by key, for the document (kept for the
  // scan, so target-size-enhanced reads it): { w, h }, or null where the
  // twin has no box (no layout, as in jsdom). The twins are drawn all at
  // once in one host: a closed shadow root keeps the page's styles out,
  // and the host's own inline !important declarations keep its rules off
  // the host.
  const twinMemo = memoOf('twins');
  function measureTwins(doc, specs) {
    let sizes = twinMemo.get(doc);
    if (!sizes) {
      sizes = new Map();
      twinMemo.set(doc, sizes);
    }
    const todo = specs.filter((s) => !sizes.has(s.key));
    if (!todo.length) return sizes;
    let host = null;
    try {
      const html = dom.documentElement(doc);
      host = dom.createElement(doc, 'surea11y-probe');
      dom.setAttribute(
        host,
        'style',
        'all:initial!important;display:block!important;position:absolute!important;' +
          'left:0!important;top:0!important;visibility:hidden!important;' +
          'zoom:1!important;pointer-events:none!important'
      );
      const root = dom.call(host, 'attachShadow', { mode: 'closed' });
      const twins = [];
      for (const s of todo) {
        const twin = dom.createElement(doc, s.tag);
        if (s.tag === 'select') {
          for (const label of s.labels) {
            const o = dom.createElement(doc, 'option');
            o.textContent = label;
            dom.appendChild(twin, o);
          }
        } else {
          for (const [name, value] of s.attrs) dom.setAttribute(twin, name, value);
        }
        dom.appendChild(root, twin);
        twins.push(twin);
      }
      dom.appendChild(html, host);
      todo.forEach((s, i) => {
        const r = dom.getBoundingClientRect(twins[i]);
        sizes.set(s.key, r && r.width > 0 && r.height > 0 ? { w: r.width, h: r.height } : null);
      });
    } catch {
      for (const s of todo) if (!sizes.has(s.key)) sizes.set(s.key, null);
    }
    try {
      if (host && dom.parentNode(host)) dom.removeChild(dom.parentNode(host), host);
    } catch {}
    return sizes;
  }

  // The controls among els sized by the browser (see above), decided for
  // all at once.
  function userAgentSizedControls(els) {
    const out = new Set();
    const found = [];
    for (const el of els) {
      const shape = userAgentShape(el);
      if (shape) found.push({ el, shape, spec: twinSpecOf(el, shape) });
    }
    const byDoc = new Map();
    for (const f of found) {
      const doc = dom.ownerDocument(f.el);
      if (!byDoc.has(doc)) byDoc.set(doc, []);
      byDoc.get(doc).push(f.spec);
    }
    const sizesOf = new Map();
    for (const [doc, specs] of byDoc) sizesOf.set(doc, measureTwins(doc, specs));
    const SAME = 0.05;
    for (const { el, shape, spec } of found) {
      const twin = sizesOf.get(dom.ownerDocument(el)).get(spec.key);
      if (twin) {
        if (Math.abs(shape.w - twin.w) <= SAME && Math.abs(shape.h - twin.h) <= SAME) out.add(el);
      } else if (!declaredResized(el, shape.kind)) out.add(el);
    }
    return out;
  }

  function isPlausiblyEssentialOrEquivalent(el) {
    try {
      if (!el || dom.nodeType(el) !== 1) return false;

      const tag = (dom.tagName(el) || '').toLowerCase();

      // Image map targets are often constrained by the underlying image.
      // Currently unreachable in practice: <area> never becomes a
      // measurable candidate at all (see the file header's "Known,
      // unimplemented gap" note). Kept for forward compatibility if that
      // gap is closed later.
      if (tag === 'area') return true;

      // Graphics / spatial interaction regions are commonly essential by design.
      if (closest(el, 'svg, canvas, map')) return true;

      // Otherwise: do NOT guess "essential/equivalent" from layout containers.
      return false;
    } catch {
      return false; // conservative: don't mask failures as cantTell
    }
  }

  const failOccurrences = [];
  const cantTellOccurrences = [];

  // What decided a finding, measured against what it was held to, and the
  // viewport it was measured at: a responsive page can size or place a
  // target differently at another width. A conflict between two undersized
  // targets reports the distance between their centres against the 24px
  // their circles need; one with another target's region reports how far
  // that region comes from the target's centre, against the circle's 12px
  // radius. Values are rounded to a tenth of a pixel, but down where
  // rounding would reach what they are held to, so a target under 24 never
  // reads as 24 (#105).
  const round1 = (n, limit = MIN) => {
    const r = Math.round(n * 10) / 10;
    return n < limit && r >= limit ? Math.floor(n * 10) / 10 : r;
  };
  const view = dom.defaultView(document) || null;
  const viewport = view ? { width: view.innerWidth, height: view.innerHeight } : null;
  function measurements(it, info) {
    const metrics = {
      widthPx: round1(it.rect.width),
      heightPx: round1(it.rect.height),
      squarePx: round1(it.square),
      minSizePx: MIN,
      decidedBy: info.decidedBy || null
    };
    if (info.decidedBy === 'centerDistance') {
      metrics.centerDistancePx = round1(info.distancePx, SPACING);
      metrics.minDistancePx = SPACING;
    } else if (info.decidedBy === 'regionDistance') {
      metrics.regionDistancePx = round1(info.distancePx, RADIUS);
      metrics.minDistancePx = RADIUS;
    }
    return { metrics, viewport };
  }
  function measuredOf(it) {
    return { width: it.rect.width, height: it.rect.height, square: it.square };
  }
  // A target whose region isn't a plain rectangle (rounded, rotated, partly
  // covered) is described by its extent and the square that fits in it.
  function sizeParams(it) {
    return {
      widthPx: String(round1(it.rect.width)),
      heightPx: String(round1(it.rect.height)),
      squarePx: String(round1(it.square)),
      viewportWidth: String(viewport && viewport.width)
    };
  }
  function sizeText(it, size) {
    return it.region.rectangle
      ? `Target is ${size.widthPx}×${size.heightPx} CSS px`
      : `The part of this target a pointer can hit spans ${size.widthPx}×${size.heightPx} CSS px but fits only a ${size.squarePx}×${size.squarePx} square`;
  }
  const keyFor = (it, key) => (it.region.rectangle ? key : `${key}_shape`);
  // The neighbour a target is too close to, as a reader finds it in the
  // markup: <a href="/next"> "Next" (helpers.describeMarkup).
  function neighbourOf(other) {
    try {
      return other && typeof helpers.describeMarkup === 'function'
        ? helpers.describeMarkup(other)
        : '';
    } catch {
      return '';
    }
  }
  // The ancestor whose clip cuts a target's box down to the region
  // measured, and the CSS that does it, where the region is smaller than
  // the box: { clippedBy, clipProperty }, or {}. Overflow (and contain:
  // paint) on the containing-block chain first, then clip-path: inset()
  // and clip: rect() on its ancestors.
  function clipParams(it) {
    try {
      const r = boxOf(it.el);
      if (!r) return {};
      const cutW = it.rect.width < r.width - 0.5;
      const cutH = it.rect.height < r.height - 0.5;
      if (!cutW && !cutH) return {};
      const name = (a) =>
        typeof helpers.describeElement === 'function' ? helpers.describeElement(a) : '';
      for (let a = containingBlockOf(it.el), i = 0; a && i < 1000; a = containingBlockOf(a), i++) {
        const cs = getStyle(a);
        const oc = overflowClip(a, cs);
        const ar = oc ? clipBoxOf(a, cs) : null;
        if (!ar) continue;
        // Cut by the window it scrolls in (sw, sh) or, on an axis that
        // never scrolls, by its clip edge (l, r, t, b).
        const cutX =
          (oc.sw < Infinity || oc.l > -Infinity) &&
          (oc.sw < r.width - 0.5 ||
            r.left < ar.left - 0.5 ||
            r.left + r.width > ar.left + ar.width + 0.5);
        const cutY =
          (oc.sh < Infinity || oc.t > -Infinity) &&
          (oc.sh < r.height - 0.5 ||
            r.top < ar.top - 0.5 ||
            r.top + r.height > ar.top + ar.height + 0.5);
        if (!(cutX && cutW) && !(cutY && cutH)) continue;
        const contain = String(cs.contain || '');
        let property;
        if (/\b(paint|strict|content)\b/.test(contain)) property = `contain: ${contain}`;
        else if (cs.overflowX === cs.overflowY) property = `overflow: ${cs.overflowX}`;
        else
          property = cutY && cutH ? `overflow-y: ${cs.overflowY}` : `overflow-x: ${cs.overflowX}`;
        const clippedBy = name(a);
        return clippedBy ? { clippedBy, clipProperty: property } : {};
      }
      const top = inTopLayer(it.el);
      for (let a = top ? null : helpers.composedParent(it.el), i = 0; a && i < 1000; i++) {
        if (dom.nodeType(a) !== 1) break;
        const cs = getStyle(a);
        const c = subtreeClipOf(a, cs);
        if (
          c &&
          (c.l > r.left + 0.5 ||
            c.t > r.top + 0.5 ||
            c.r < r.left + r.width - 0.5 ||
            c.b < r.top + r.height - 0.5)
        ) {
          const cp = String(cs.clipPath || 'none').trim();
          const clippedBy = name(a);
          return clippedBy
            ? {
                clippedBy,
                clipProperty: cp !== 'none' ? `clip-path: ${cp}` : `clip: ${cs.clip}`
              }
            : {};
        }
        if (inTopLayer(a)) break;
        a = helpers.composedParent(a);
      }
      return {};
    } catch {
      return {};
    }
  }
  function clipText(c) {
    return c.clippedBy
      ? ` Its ancestor ${c.clippedBy} cuts it to that size with ${c.clipProperty}.`
      : '';
  }
  // How far the conflict leaves the target from passing the spacing
  // exception, for the hint: the distance measured, the distance the test
  // holds it to, and the gap between them. The distance is rounded as
  // metrics rounds it, and the gap up, so the two together never fall short
  // of what is needed.
  function spacingParams(info) {
    const limit = info.decidedBy === 'centerDistance' ? SPACING : RADIUS;
    return {
      distancePx: String(round1(info.distancePx, limit)),
      minDistancePx: String(limit),
      shortfallPx: String(
        Math.ceil(
          (Number.isFinite(info.needPx) ? info.needPx : limit - info.distancePx) * 10 - 1e-6
        ) / 10
      )
    };
  }
  function spacingHint(decidedBy, s) {
    return decidedBy === 'centerDistance'
      ? `Its centre is ${s.distancePx} px from the centre of another target under 24×24, and the two need ${s.minDistancePx} px. Make the target at least 24×24 CSS px, or move the two at least ${s.shortfallPx} px further apart.`
      : `Another target comes within ${s.distancePx} px of its centre, and a 24 px circle centred on it needs ${s.minDistancePx} px clear. Make the target at least 24×24 CSS px, or move it at least ${s.shortfallPx} px further from that target.`;
  }

  // An undersized page target that a pinned target's circle can reach at
  // some scroll position, the target's own centre path being worked out
  // from its extent's (pinnedPath): the region within 12px, or the centre
  // within 24px. A page target that is within reach only while it passes
  // under the pinned box, behind the background the box paints around the
  // target, is hidden there (focus-not-obscured's concern), not too close.
  // The first found, or null.
  const entryOf = new Map(entries.map((e) => [e.el, e]));
  // Whether an element paints a background that hides what passes under it.
  function paintsBackground(el) {
    const cs = getStyle(el);
    if (!cs) return false;
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
    const c = helpers.contrast;
    const bg =
      c && typeof c.parseCssColorToRgba === 'function'
        ? c.parseCssColorToRgba(cs.backgroundColor)
        : null;
    return !!bg && bg.a > 0.5;
  }
  // The pinned box's background around a target, as a rectangle now: the
  // outermost element from the target up to its fixed or sticky box that
  // paints one; null where none does (a transparent bar shows the page).
  function coverOf(el) {
    let found = null;
    for (let a = helpers.flatParentElement(el), i = 0; a && i < 10000; i++) {
      const cs = getStyle(a);
      if (paintsBackground(a)) found = a;
      if (cs && (cs.position === 'fixed' || cs.position === 'sticky')) break;
      a = helpers.flatParentElement(a);
    }
    if (!found) return null;
    const r = dom.getBoundingClientRect(found);
    return r ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null;
  }
  function pageTargetInPath(it) {
    const e = entryOf.get(it.el);
    if (!e || !e.pageNear || !e.pageNear.length) return null;
    const dx = it.center.cx - (e.extent.l + e.extent.r) / 2;
    const dy = it.center.cy - (e.extent.t + e.extent.b) / 2;
    const path = {
      l: e.pagePath.l + dx,
      r: e.pagePath.r + dx,
      t: e.pagePath.t + dy,
      b: e.pagePath.b + dy
    };
    let cover;
    for (const f of e.pageNear) {
      if (f.item === undefined) f.item = measure(f.el);
      const o = f.item;
      if (!o || !isUndersized(o)) continue;
      const region = { l: o.rect.left, t: o.rect.top, r: o.rect.right, b: o.rect.bottom };
      const centre = { l: o.center.cx, r: o.center.cx, t: o.center.cy, b: o.center.cy };
      const reaches = (q) => gap(q, region) < RADIUS - EPS || gap(q, centre) < SPACING - EPS;
      if (!reaches(path)) continue;
      if (cover === undefined) cover = coverOf(it.el);
      if (!cover) return o.el;
      // The centre positions along the path within reach of the target,
      // sampled on a grid of at most about 2,500 points, edges included:
      // one where the target is not wholly under the cover shows it close.
      const L = Math.max(path.l, region.l - SPACING);
      const R = Math.min(path.r, region.r + SPACING);
      const T = Math.max(path.t, region.t - SPACING);
      const B = Math.min(path.b, region.b + SPACING);
      if (L > R + EPS || T > B + EPS) continue;
      const step = Math.max(1, Math.sqrt(((R - L + 1) * (B - T + 1)) / 2500));
      const along = (lo, hi) => {
        const out = [];
        for (let v = lo; v < hi; v += step) out.push(v);
        out.push(hi);
        return out;
      };
      const xs = along(L, R);
      const ys = along(T, B);
      for (const x of xs) {
        for (const y of ys) {
          if (!reaches({ l: x, r: x, t: y, b: y })) continue;
          const vx = x - it.center.cx;
          const vy = y - it.center.cy;
          const under =
            region.l >= cover.l + vx - EPS &&
            region.r <= cover.r + vx + EPS &&
            region.t >= cover.t + vy - EPS &&
            region.b <= cover.b + vy + EPS;
          if (!under) return o.el;
        }
      }
    }
    return null;
  }

  // The controls sized by the browser, read for all targets at once: the
  // spacing checks below can leave the style to be recomputed, and a style
  // read between them would wait for that each time. The browser's own
  // sizes are read here too, from twins drawn and taken out before any
  // hit test.
  const userAgentSized = userAgentSizedControls(undersized.map((it) => it.el));

  for (const it of undersized) {
    // Inline-text exception: do not fail purely on size/spacing for inline targets in text.
    if (isInlineTextExceptionTarget(it.el)) {
      continue; // pass by exception (no occurrence)
    }

    // User Agent Control exception: size isn't the author's choice, so the
    // size requirement (and therefore any spacing conflict stemming from
    // it) doesn't apply at all. Skip straight to pass, no need to even
    // evaluate spacing.
    if (userAgentSized.has(it.el)) {
      continue;
    }

    const info = hasSpacingConflict(it);
    const size = sizeParams(it);
    const sized = sizeText(it, size);

    // A pinned target clear of its own layer's targets, over a page whose
    // undersized targets pass within its reach as the page scrolls: whether
    // it is too close depends on the scroll position, so it is asked about,
    // the same at any.
    if (SPACING_APPLIES && !info.conflict) {
      const crossed = pageTargetInPath(it);
      if (crossed) {
        const pageNeighbour = neighbourOf(crossed);
        const clipped = clipParams(it);
        cantTellOccurrences.push(
          helpers.reportOccurrence(it.el, {
            severityBasis: severityBasisOf(it),
            occurrenceOutcome: 'cantTell',
            summary: `${sized} at a ${size.viewportWidth}px-wide viewport, smaller than ${MIN}×${MIN}, in a box that stays in place as the page scrolls, and the page's targets under ${MIN}×${MIN}${pageNeighbour ? `, such as ${pageNeighbour},` : ''} pass within its reach as it scrolls.${clipText(clipped)}`,
            hint: `Scroll the page and check whether another target comes so close that a ${SPACING} px circle centred on this one reaches it, or its own circle. If one does, make the target at least ${MIN}×${MIN} CSS px or keep it clear of the page's targets.`,
            i18n: {
              summaryKey: keyFor(it, 'targetSizeMinimum_summary_cantTell_pinnedOverPage'),
              hintKey: 'targetSizeMinimum_hint_cantTell_pinnedOverPage',
              params: {
                ...size,
                ...(pageNeighbour ? { neighbour: pageNeighbour } : {}),
                ...clipped
              }
            },
            uncertainty: {
              code: 'judgement-required',
              needed:
                'Whether a target of the page comes too close to this one at a scroll position where both are shown.',
              evidence: { measured: measuredOf(it) }
            },
            data: {
              details: {
                measured: measuredOf(it),
                reasonCode: 'undersized-pinned-over-page',
                conflictWith: buildSelector(crossed),
                ...clipped,
                ...measurements(it, info)
              }
            }
          })
        );
        continue;
      }
    }
    // Without the spacing exception the size alone decides, and the distance
    // to a neighbour is reported only where it is why the target is asked
    // about (the inline link run below).
    const shown = SPACING_APPLIES ? info : { conflict: false, conflictEl: null };
    // The neighbour it is too close to, and what clips it, named.
    const neighbour = neighbourOf(shown.conflictEl);
    const clip = clipParams(it);
    const tooClose = SPACING_APPLIES
      ? `, and too close to another target${neighbour ? ` (${neighbour})` : ''}`
      : '';

    if (info.conflict || !SPACING_APPLIES) {
      if (isPlausiblyEssentialOrEquivalent(it.el)) {
        // Confident spacing conflict, but the target may be exempt as part
        // of an essential graphic/image-map region, so report it as
        // cantTell rather than dropping it.
        cantTellOccurrences.push(
          helpers.reportOccurrence(it.el, {
            severityBasis: severityBasisOf(it),
            occurrenceOutcome: 'cantTell',
            summary: `${sized} at a ${size.viewportWidth}px-wide viewport, under ${MIN}×${MIN}${tooClose}, but may be exempt as part of an essential graphic or image-map region.${clipText(clip)}`,
            hint: 'Check whether this size is essential, as it can be for a region of a map or a diagram. If not, make the target larger or give it more space.',
            i18n: {
              summaryKey: keyFor(it, 'targetSizeMinimum_summary_cantTell_plausiblyEssential'),
              hintKey: 'targetSizeMinimum_hint_cantTell_plausiblyEssential',
              params: { ...size, ...(neighbour ? { neighbour } : {}), ...clip }
            },
            uncertainty: {
              code: 'judgement-required',
              needed: 'Whether this target’s size is essential, which WCAG exempts.',
              evidence: {
                measured: measuredOf(it)
              }
            },
            data: {
              details: {
                measured: measuredOf(it),
                reasonCode: 'undersized-plausibly-essential',
                conflictWith: shown.conflictEl ? buildSelector(shown.conflictEl) : null,
                ...clip,
                ...measurements(it, shown)
              }
            }
          })
        );
        continue;
      }

      // This target and its conflicting neighbor are both inline links in
      // one stretch of text that has separators but no words ("Edit |
      // Delete"), where the SC 2.5.8 inline exception may apply. That can't
      // be decided from the page, so defer to manual review. Links with no
      // text around them at all are in no text to be exempt in.
      const around = isLinkLike(it.el) ? textAround(it.el) : null;
      if (around && around.symbols && info.conflictEl && textAround(info.conflictEl) === around) {
        const linkNeighbour = neighbourOf(info.conflictEl);
        cantTellOccurrences.push(
          helpers.reportOccurrence(it.el, {
            severityBasis: severityBasisOf(it),
            occurrenceOutcome: 'cantTell',
            summary: `${sized} at a ${size.viewportWidth}px-wide viewport, smaller than ${MIN}×${MIN}, and close to another inline link${linkNeighbour ? ` (${linkNeighbour})` : ''} in the same run of text, where the inline exception may apply.${clipText(clip)}`,
            hint: `Check whether these links sit inside a sentence or paragraph, which is exempt. If not, make the target at least ${MIN}×${MIN} CSS px or give it more space.`,
            i18n: {
              summaryKey: keyFor(it, 'targetSizeMinimum_summary_cantTell_inlineLinkRun'),
              hintKey: 'targetSizeMinimum_hint_cantTell_inlineLinkRun',
              params: { ...size, ...(linkNeighbour ? { neighbour: linkNeighbour } : {}), ...clip }
            },
            uncertainty: {
              code: 'judgement-required',
              needed: 'Whether this target is a link in a sentence, which WCAG exempts.',
              evidence: {
                measured: measuredOf(it)
              }
            },
            data: {
              details: {
                measured: measuredOf(it),
                reasonCode: 'undersized-inline-link-run',
                conflictWith: info.conflictEl ? buildSelector(info.conflictEl) : null,
                ...clip,
                ...measurements(it, info)
              }
            }
          })
        );
        continue;
      }

      // Too small with nothing to except it: with the spacing exception, the
      // hint says how far the target is from passing it; without one, how
      // large it needs to be.
      const spacing = SPACING_APPLIES ? spacingParams(info) : { minSizePx: String(MIN) };
      failOccurrences.push(
        helpers.reportOccurrence(it.el, {
          severityBasis: severityBasisOf(it),
          occurrenceOutcome: 'fail',
          summary: `${sized} at a ${size.viewportWidth}px-wide viewport, under ${MIN}×${MIN}${
            SPACING_APPLIES
              ? `${tooClose}: ${spacing.distancePx} px where ${spacing.minDistancePx} px is needed`
              : ''
          }.${clipText(clip)}`,
          hint: SPACING_APPLIES
            ? spacingHint(info.decidedBy, spacing)
            : `Make the target at least ${MIN}×${MIN} CSS px.`,
          i18n: {
            summaryKey: keyFor(it, 'targetSizeMinimum_summary_fail'),
            hintKey: SPACING_APPLIES
              ? `targetSizeMinimum_hint_fail_${info.decidedBy}`
              : 'targetSizeMinimum_hint_fail_size',
            params: { ...size, ...spacing, ...(neighbour ? { neighbour } : {}), ...clip }
          },
          data: {
            details: {
              measured: measuredOf(it),
              reasonCode: SPACING_APPLIES ? 'undersized-and-too-close' : 'undersized',
              conflictWith: shown.conflictEl ? buildSelector(shown.conflictEl) : null,
              ...clip,
              ...measurements(it, shown)
            }
          }
        })
      );
    }
  }

  // See helpers.resolveTieredOutcome's own header comment (src/core/dom-helpers.js):
  // a fail-tier finding never silently discards cantTell-tier findings from
  // the same run. Both are returned together when the outcome is 'fail'.
  const resolved = helpers.resolveTieredOutcome(
    failOccurrences,
    cantTellOccurrences,
    (rule && rule.defaultSeverity) || 'minor'
  );
  // The smallest target that is at least 24 by 24 on its own, reported as
  // the result's margin whatever the outcome. A target under 24 that passes
  // through the spacing exception is not a size candidate.
  // Only the smallest can be the margin, so targets are taken from the
  // smallest bound up (a target not measured yet is bounded by its extent,
  // and measured now), and the search stops at one whose bound exceeds the
  // smallest square found (a bound equal to it may tie, and is kept).
  const marginCandidates = [];
  const sized = items
    .map((e) => ({
      e,
      bound: e.item
        ? squareBound(e.item.region)
        : Math.min(e.extent.r - e.extent.l, e.extent.b - e.extent.t)
    }))
    .filter(({ bound }) => bound >= MIN - 1e-3)
    .sort((a, b) => a.bound - b.bound);
  let smallest = Infinity;
  for (const { e, bound } of sized) {
    if (bound > smallest) break;
    if (!e.near && e.item === undefined) e.item = measure(e.el);
    const it = e.item;
    if (!it || isUndersized(it)) continue;
    smallest = Math.min(smallest, it.square);
    marginCandidates.push({
      el: it.el,
      value: it.square,
      threshold: MIN,
      context: { widthPx: round1(it.rect.width), heightPx: round1(it.rect.height) }
    });
  }
  return { ruleId: RULE_ID, ...resolved, marginCandidates, measuredCount: items.length };
}

// Settings a variant can change (docs/RULE_AUTHORING.md, "Rule variants"),
// with WCAG 2.5.8's as defaults. target-size-enhanced (2.5.5) is this rule at
// 44px with no spacing exception.
const settings = {
  minSizePx: 24,
  spacingException: 'apply'
};

// What each setting changes, for the catalog and docs/RULE_SETTINGS.md.
const settingsInfo = {
  minSizePx: {
    description:
      'The size a target needs, in CSS pixels: a square this size on a side fits in the region a pointer can hit.',
    basis: 'WCAG 2.5.8: 24 (2.5.5: 44)'
  },
  spacingException: {
    values: ['apply', 'none'],
    description:
      "Whether an undersized target passes when a 24px circle centred on it reaches no other target ('apply'), or fails on its size alone, reported as undersized ('none').",
    basis: 'WCAG 2.5.8 exception: Spacing (2.5.5 has none)'
  }
};

module.exports = { id, meta, runInPage, settings, settingsInfo };
