/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check moving-content-pausable
 * @atomic true
 * @summary Content that moves by itself for more than five seconds should be possible to pause, stop or hide
 * @standard WCAG 2.2
 * @sc 2.2.2
 * @type manual
 * @applicability
 *   Elements with an animation running when the scan starts, a CSS
 *   animation, a CSS transition or one a script started, on a time-based
 *   timeline (not scroll-driven), that is rendered, and that lasts more than
 *   five seconds from its start (its delay and every iteration) or never
 *   ends, in the document or in an open shadow root (unless
 *   includeShadowDom is off). Such motion started without the user asking
 *   for it. Without a browser's getAnimations (jsdom) nothing is
 *   applicable.
 *   Motion nothing shows is left out: an animation whose keyframes change
 *   no property, or only custom properties (which show nothing by
 *   themselves), and one on an element that is not drawn while it runs.
 *   That is an element hidden by visibility or opacity 0 (unless the
 *   animation changes that property), or, when the animation changes only
 *   colors or moves the element by a translation, one clipped to nothing
 *   (its own clip or clip-path, or an ancestor's overflow clip with no
 *   width or height, or one it lies wholly outside of, however far the
 *   translation takes it), with no size and its overflow clipped, or
 *   wholly before the page's start (left of it on a left-to-right page, or
 *   above it), or past its right edge where the root clips overflow,
 *   wherever the translation takes it. An animation that changes another
 *   property (a size, an inset, a rotation) may bring the element into
 *   view, and is asked about as before.
 * @expectation
 *   WCAG 2.2.2 asks that moving, blinking or scrolling content that starts
 *   automatically, lasts more than five seconds and is shown beside other
 *   content can be paused, stopped or hidden, unless the movement is
 *   essential. Whether a control does that, and whether the movement is
 *   essential, is for a person to check, so each element is asked about
 *   (cantTell), once, however many animations it runs.
 * @reports
 *   - `reasonCode`: `MOVING_CONTENT_LOOPS` for an animation that never ends,
 *     `MOVING_CONTENT_OVER_5S` for one that ends after more than five
 *     seconds.
 *   - `animations`: the element's animations, up to five, each with its
 *     `kind` (`css-animation`, `css-transition` or `script`), `name` (the
 *     animation name or transitioned property, `''` when it has none) and
 *     `endTime`, in milliseconds from its start, `null` when it never ends.
 * @reason-codes
 *   - `MOVING_CONTENT_LOOPS` (cantTell): the element runs an animation that
 *     started by itself and never ends; whether it can be paused, stopped or
 *     hidden, or is essential, is for a person to check.
 *     Basis: WCAG 2.2.2 (not settled).
 *   - `MOVING_CONTENT_OVER_5S` (cantTell): the element runs an animation
 *     that started by itself and lasts more than five seconds; whether it
 *     can be paused, stopped or hidden, or is essential, is for a person to
 *     check.
 *     Basis: WCAG 2.2.2 (not settled).
 * @implementation-notes
 * - The engine moves every animation to a fixed point while the rules run
 *   (settleAnimations, src/core/dom-runner.js), and a finite one then no
 *   longer shows in getAnimations(). The rule reads the animations as they
 *   were before that, from helpers.animationsAtScanStart(), which also
 *   holds those of open shadow roots: the document's getAnimations() leaves
 *   them out. A closed shadow root's are not seen.
 * - An animation that already ended before the scan is not seen. Nor is
 *   motion a script makes by changing styles on a timer, which is not an
 *   animation to the browser, nor a video, a <canvas>, an animated image,
 *   or SVG's own animation elements (SMIL: <animate>, <animateTransform>,
 *   <animateMotion>), which getAnimations() does not list.
 * - Whether an element is drawn is read once the engine has moved its
 *   animations to their fixed point (an endless one to its start): a
 *   translation's reach is the spread of the values its keyframes take
 *   (helpers.animationsAtScanStart's `changes`). Keyframes that can't be
 *   read leave the animation asked about.
 * - A pseudo-element's animation is reported on its element.
 */

const id = 'moving-content-pausable';

const meta = {
  title: 'Content that moves by itself should be possible to pause, stop or hide',
  description:
    'Asks about elements animated when the page loads, for more than five seconds or without end, whether the movement can be paused, stopped or hidden.',
  i18n: {
    titleKey: 'movingContentPausable_title',
    descriptionKey: 'movingContentPausable_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag222', 'structure', 'atomic', 'manual'],
  wcagSc: ['2.2.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.2.2',
      title: 'Pause, Stop, Hide',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'cannotStop',
      when: "Content starts moving by itself, for more than five seconds or without end, and can't be paused, stopped or hidden.",
      why: 'Users who are easily distracted find the rest of the page harder to read, and the moving content is hard to read itself, though the page stays usable.',
      i18n: {
        whenKey: 'movingContentPausable_severity_cannotStop_when',
        whyKey: 'movingContentPausable_severity_cannotStop_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'low',
  coverage: {
    facetsBySc: {
      '2.2.2': ['auto-moving-content-pausable']
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  // WCAG 2.2.2: "lasts more than five seconds".
  const LIMIT_MS = 5000;
  const MAX_LISTED = 5;

  const started =
    helpers && typeof helpers.animationsAtScanStart === 'function'
      ? helpers.animationsAtScanStart()
      : [];

  // Whether the element is drawn, as the style hides it: visibility and
  // opacity 0 are left aside where the animation changes them.
  function shownByStyle(el, changes) {
    if (!helpers.isDomVisibleEligible) return true;
    const animated = changes || {};
    try {
      const info = helpers.isDomVisibleEligible(el, ctx, {
        visibilityMode: 'styleOnly',
        disableGeometry: true,
        ignoreOpacity: 'opacity' in animated
      });
      if (!info || info.eligible !== false) return true;
      return 'visibility' in animated && (info.reasons || []).includes('visibilityHidden');
    } catch {
      return true;
    }
  }

  // Properties whose change can't draw a box that isn't drawn: colours.
  // A translation moves what is drawn, and is weighed by how far it goes.
  const PAINT_ONLY =
    /^(color|backgroundColor|border(Top|Right|Bottom|Left|Block|Inline)?(Start|End)?Color|outlineColor|textDecorationColor|columnRuleColor|caretColor|accentColor|fill|stroke|stopColor|floodColor|lightingColor)$/;
  const view = dom.defaultView(document) || null;

  // How far the animation's translations take the element, left/right
  // and up/down: the spread of the values its keyframes give transform and
  // translate. null for one it can't tell (a rotation, a scale, a
  // percentage, a value it can't read).
  function translationReach(changes) {
    const reach = { x: 0, y: 0 };
    const Matrix = view && (view.DOMMatrixReadOnly || view.DOMMatrix);
    for (const prop of ['transform', 'translate']) {
      const values = changes[prop];
      if (!values) continue;
      if (!Matrix) return null;
      const xs = [];
      const ys = [];
      for (const raw of values) {
        const v = String(raw).trim();
        if (/%/.test(v)) return null;
        let m;
        try {
          if (prop === 'translate') {
            const parts = v === 'none' ? ['0px'] : v.split(/\s+/);
            m = new Matrix(`translate(${parts.slice(0, 2).join(', ')})`);
          } else {
            m = new Matrix(v === 'none' ? 'none' : v);
          }
        } catch {
          return null;
        }
        if (m.a !== 1 || m.b !== 0 || m.c !== 0 || m.d !== 1 || !m.is2D) return null;
        xs.push(m.e);
        ys.push(m.f);
      }
      reach.x += Math.max(...xs) - Math.min(...xs);
      reach.y += Math.max(...ys) - Math.min(...ys);
    }
    return reach;
  }

  const clipsOverflow = (v) => !!v && v !== 'visible';
  // Whether the element is not drawn while the animation runs, from its
  // box: clipped to nothing, no size with its overflow clipped, or off the
  // page, wherever its translation takes it. Only for an animation that
  // changes colours or translations: another change may bring it into view.
  // Whether <body>'s overflow passes to the viewport (CSS Overflow 3): the
  // root's is visible and neither has containment.
  let __bodyIsViewport;
  function bodyIsViewport() {
    if (__bodyIsViewport !== undefined) return __bodyIsViewport;
    const root = dom.documentElement(document);
    const body = dom.body(document);
    const rs = root ? helpers.computedStyle(root) : null;
    const bs = body ? helpers.computedStyle(body) : null;
    const contained = (cs) =>
      (!!cs.contain && cs.contain !== 'none') ||
      (!!cs.contentVisibility && cs.contentVisibility !== 'visible');
    __bodyIsViewport =
      !!rs &&
      !!bs &&
      dom.localName(body) === 'body' &&
      rs.overflowX === 'visible' &&
      rs.overflowY === 'visible' &&
      !contained(rs) &&
      !contained(bs);
    return __bodyIsViewport;
  }
  // The rectangle a box clips what it holds to, as { left, top, right,
  // bottom, width, height }: its padding box, or out to its clip margin
  // where overflow: clip and overflow-clip-margin draw overflow past it
  // (helpers.overflowClipRect). A box of no width with a 20px clip margin
  // still shows 20px of what it holds on either side.
  function clipRectOf(a, cs) {
    const r = dom.getBoundingClientRect(a);
    return typeof helpers.overflowClipRect === 'function' ? helpers.overflowClipRect(a, cs, r) : r;
  }
  function notDrawnByGeometry(el, changes) {
    if (!changes) return false;
    const props = Object.keys(changes);
    if (!props.every((p) => PAINT_ONLY.test(p) || p === 'transform' || p === 'translate'))
      return false;
    const reach = translationReach(changes);
    if (!reach) return false;
    try {
      const cs = helpers.computedStyle(el) || {};
      if (typeof helpers.isElementClipHidden === 'function' && helpers.isElementClipHidden(el, cs))
        return true;
      const r = dom.getBoundingClientRect(el);
      const own = helpers.overflowClipAxes(el, cs);
      const shows = own ? clipRectOf(el, cs) : r;
      if ((shows.width === 0 || shows.height === 0) && own && own.x && own.y) return true;
      // The box's reach: where the translation can take it.
      const box = {
        l: r.left - reach.x,
        r: r.right + reach.x,
        t: r.top - reach.y,
        b: r.bottom + reach.y
      };
      // An overflow clip on the box's containing-block chain: an absolutely
      // positioned box set against a box outside a clipping one, or a fixed
      // one, escapes it. An inline box or one with display: contents clips
      // nothing, though its computed overflow reads hidden and its rect is
      // empty.
      // A box that scrolls on an axis brings what it holds into its own box
      // as it is scrolled, whatever its scroll position at the scan: it
      // doesn't cut the moving box on that axis, and the boxes outside it
      // are judged against its box there, which scrolling doesn't move (a
      // slide past the edge of a scrolling row of slides is drawn; a row a
      // box outside it hides is not).
      const scrolls = (v) => v === 'auto' || v === 'scroll';
      for (let a = helpers.containingBlockOf(el), i = 0; a && i < 256; i++) {
        // The root's overflow, and the body's where it passes to the
        // viewport, belong to the viewport: what lies past them is scrolled
        // to, or judged off the page below.
        if (a === dom.documentElement(document) || (a === dom.body(document) && bodyIsViewport()))
          break;
        const acs = helpers.computedStyle(a) || {};
        const axes = helpers.overflowClipAxes(a, acs);
        if (axes) {
          const ar = clipRectOf(a, acs);
          if ((axes.x && ar.width === 0) || (axes.y && ar.height === 0)) return true;
          const sx = axes.x && scrolls(acs.overflowX);
          const sy = axes.y && scrolls(acs.overflowY);
          if (axes.x && !sx && (box.r <= ar.left || box.l >= ar.right)) return true;
          if (axes.y && !sy && (box.b <= ar.top || box.t >= ar.bottom)) return true;
          if (sx) {
            box.l = ar.left;
            box.r = ar.right;
          }
          if (sy) {
            box.t = ar.top;
            box.b = ar.bottom;
          }
        }
        a = helpers.containingBlockOf(a);
      }
      // Off the page: wholly before its start, which no scrolling reaches
      // (left of it on a left-to-right page, or above it), or past its
      // right edge where the root clips overflow. A fixed box is off the
      // viewport instead.
      if (!view) return false;
      const root = dom.documentElement(document);
      const rootCs = helpers.computedStyle(root) || {};
      if (cs.position === 'fixed') {
        return box.r <= 0 || box.b <= 0 || box.l >= view.innerWidth || box.t >= view.innerHeight;
      }
      const sx = Number(view.scrollX) || 0;
      const sy = Number(view.scrollY) || 0;
      if (box.b + sy <= 0) return true;
      if (rootCs.direction !== 'rtl') {
        if (box.r + sx <= 0) return true;
        const bodyCs = dom.body(document) ? helpers.computedStyle(dom.body(document)) || {} : {};
        if (
          (clipsOverflow(rootCs.overflowX) || clipsOverflow(bodyCs.overflowX)) &&
          box.l + sx >= Math.max(view.innerWidth, dom.clientWidth(root) || 0)
        )
          return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  const byElement = new Map();
  for (const a of started) {
    const el = a && a.target;
    if (!el || dom.nodeType(el) !== 1) continue;
    const loops = a.endTime === null;
    if (!loops && !(a.endTime > LIMIT_MS)) continue;
    if (helpers.isExcluded && helpers.isExcluded(el)) continue;
    // Keyframes that change nothing visible: no motion to show.
    const changes = a.changes && typeof a.changes === 'object' ? a.changes : null;
    if (changes && !Object.keys(changes).length) continue;
    if (!shownByStyle(el, changes)) continue;
    if (notDrawnByGeometry(el, changes)) continue;
    let entry = byElement.get(el);
    if (!entry) {
      entry = { loops: false, animations: [] };
      byElement.set(el, entry);
    }
    if (loops) entry.loops = true;
    if (entry.animations.length < MAX_LISTED)
      entry.animations.push({ kind: a.kind, name: a.name || '', endTime: a.endTime });
  }

  if (!byElement.size) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  for (const [el, entry] of byElement) {
    const tag = String(dom.tagName(el) || '').toLowerCase();
    const name = entry.animations.map((a) => a.name).filter(Boolean)[0] || '';
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: entry.loops
          ? `This <${tag}> moves by itself without end${name ? ` (animation "${name}")` : ''}.`
          : `This <${tag}> moves by itself for more than five seconds${name ? ` (animation "${name}")` : ''}.`,
        hint: 'Check that a control lets users pause, stop or hide this movement, unless it is essential. Movement that stops by itself within five seconds needs none.',
        i18n: {
          summaryKey: entry.loops
            ? 'movingContentPausable_summary_cantTell_loops'
            : 'movingContentPausable_summary_cantTell_long',
          hintKey: 'movingContentPausable_hint_cantTell',
          params: { element: tag, name }
        },
        uncertainty: {
          code: 'judgement-required',
          needed:
            'Whether a control pauses, stops or hides this movement, or the movement is essential.'
        },
        data: {
          details: {
            reasonCode: entry.loops ? 'MOVING_CONTENT_LOOPS' : 'MOVING_CONTENT_OVER_5S',
            animations: entry.animations
          }
        }
      })
    );
  }

  return {
    ruleId: rule.ruleId,
    outcome: 'cantTell',
    severity: rule.defaultSeverity || 'moderate',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
