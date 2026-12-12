/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check iframe-focusable-content
 * @atomic true
 * @summary <iframe>/<frame> elements with tabindex="-1" must not contain focusable content
 * @standard WCAG 2.2
 * @sc 2.1.1, 2.1.3
 * @applicability
 *   Applies to <iframe>/<frame> elements with an explicit negative
 *   tabindex, whose embedded document is same-origin and reachable via
 *   contentDocument. A cross-origin or otherwise unreachable frame can't
 *   be looked into, so nothing is asserted about it.
 * @expectation
 *   The frame's embedded document contains no element in its sequential
 *   focus navigation order. A negative tabindex on the <iframe> takes its
 *   whole browsing context out of the tab order: Tab skips everything
 *   inside, so a link or control there cannot be reached by keyboard (ACT
 *   akn7bn; in Chromium, Tab goes from the element before the frame to the
 *   one after it). An element is in the order by HTML's rules, read in the
 *   frame's own document: not when disabled (:disabled, which counts a
 *   disabled <fieldset> but not its first <legend>) or inert; a tabindex
 *   that parses as an integer decides, and an invalid one ("", "abc") is
 *   ignored; otherwise links with href, form controls but hidden inputs,
 *   frames, media with controls, an <area> of an image map a rendered
 *   <img> uses (usemap matched exactly), the first <summary> of a <details> and
 *   editing hosts (contenteditable "", "true" or "plaintext-only") are.
 *   Exception: an iframe with
 *   both a `width` and `height` HTML attribute of 2px or less (a common
 *   "tracking pixel" pattern) cannot render any perceptible content, so
 *   focusable content inside it never satisfies ACT akn7bn's "visible"
 *   requirement and doesn't count.
 * @reason-codes
 *   - `IFRAME_TABINDEX_NEGATIVE_CONTENT_FOCUSABLE` (fail): a frame with a
 *     negative tabindex holds content in the tab order, which Tab skips, so
 *     a keyboard user cannot reach it.
 *     Basis: WCAG 2.1.1; WCAG 2.1.3; ACT akn7bn; HTML sequential focus navigation.
 *   - `IFRAME_TABINDEX_NEGATIVE_CONTENT_RUNTIME_REDIRECT` (cantTell): a frame
 *     with a negative tabindex holds one focusable element, but focus moved
 *     straight on from it, so keyboard access is checked in a real browser.
 *     It leans pass when that element is an empty focus guard (a plain
 *     element made focusable by tabindex alone, with no text, content, name
 *     or role) and focus left the frame.
 *     Basis: WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); ACT akn7bn (not settled).
 * @implementation-notes
 * - Scoped to same-origin, currently-accessible content only
 *   (contentDocument access is wrapped in try/catch and treated as "no
 *   constraint asserted", not counted as applicable, when unreachable),
 *   matching this engine's established scope-limiting rationale (see
 *   src/core/aria-helpers.js file header) rather than guessing at
 *   cross-origin content.
 * - A `srcdoc` iframe's document is same-origin by definition, but some
 *   environments (notably jsdom, including this library's own Node/jsdom
 *   integration path, see docs/INTEGRATION.md) never populate
 *   `contentDocument` from the attribute. When the live document looks
 *   empty and a `srcdoc` attribute is present, its HTML string is parsed
 *   directly via DOMParser as a static fallback, no rendering pipeline
 *   needed, and a real browser's already-loaded contentDocument is always
 *   preferred untouched.
 * - Focusability inside the embedded document is checked by the rule's own
 *   reading of HTML's rules (above) rather than ctx.helpers.getFocusableInfo,
 *   since that helper is built for the outer document's realm/caches, not
 *   an embedded document that may be a distinct realm.
 */

const id = 'iframe-focusable-content';

const meta = {
  title: 'Frames with tabindex="-1" must not contain focusable content',
  description:
    'Checks that same-origin <iframe>/<frame> elements with tabindex="-1" do not contain focusable content, which keyboard users cannot reach: the negative tabindex takes the frame’s whole content out of the tab order.',
  i18n: {
    titleKey: 'iframeFocusableContent_title',
    descriptionKey: 'iframeFocusableContent_description'
  },
  helpUrl: null,
  tags: [
    'wcag2a',
    'wcag211',
    'wcag2aaa',
    'wcag213',
    'structure',
    'atomic',
    'automatic',
    'keyboard',
    'iframe'
  ],
  wcagSc: ['2.1.1', '2.1.3'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.1.1',
      title: 'Keyboard',
      conformanceLevel: 'A'
    },
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.1.3',
      title: 'Keyboard (No Exception)',
      conformanceLevel: 'AAA'
    }
  ],
  defaultSeverity: 'critical',
  severities: [
    {
      severity: 'critical',
      key: 'unreachable',
      when: 'A frame with a negative tabindex holds a link, a control or another element in the tab order.',
      why: "Tab skips everything in the frame, so a person using a keyboard can't reach or operate what it holds.",
      i18n: {
        whenKey: 'iframeFocusableContent_severity_unreachable_when',
        whyKey: 'iframeFocusableContent_severity_unreachable_why'
      }
    }
  ],
  category: 'operable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '2.1.1': ['iframe-tabindex-negative-content-not-focusable'],
      '2.1.3': ['iframe-tabindex-negative-content-not-focusable']
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule, document } = ctx;

  // Self-contained rendering check for the embedded document (a distinct
  // realm, see this rule's own header comment on why the outer
  // document's shared eligibility helpers can't be reused here).
  // Checks only genuine non-rendering (display:none,
  // visibility:hidden, the hidden attribute, the content of a closed
  // <details> and of content-visibility:hidden, hidden="until-found"
  // included) and inertness via the ancestor chain, NOT
  // aria-hidden: aria-hidden alone does not remove an element from a real
  // browser's native tab order (the same anti-pattern this engine's own
  // aria-hidden-focus rule exists to catch), so an aria-hidden-but-
  // visually-rendered focusable element inside the frame is still
  // reachable by keyboard and must stay flagged.
  function isRenderedInDoc(doc, el) {
    // An <area> has no box of its own, and browsers differ on what
    // checkVisibility() says of it (true in Chrome 151, false from 153): it is
    // drawn, and Tab reaches it, as part of the image that uses its map, whose
    // rendering decides. inert or hidden on the area or its map don't take it
    // out of the tab order in Chromium or Firefox (1.8.0).
    if (dom.localName(el) === 'area')
      return imagesUsingMap(doc, el).some((img) => isRenderedInDoc(doc, img));
    try {
      if (dom.get(el, 'closest') && dom.closest(el, '[inert]')) return false;
      if (typeof dom.get(el, 'checkVisibility') === 'function') {
        return dom.checkVisibility(el, { visibilityProperty: true });
      }
      const view = dom.defaultView(doc);
      if (!view || typeof view.getComputedStyle !== 'function') return true;
      let child = null;
      let node = el;
      // Bounded as a safety net only: a walk up a real tree always ends.
      for (let steps = 0; node && dom.nodeType(node) === 1 && steps < 100000; steps++) {
        if (dom.get(node, 'hasAttribute') && dom.hasAttribute(node, 'hidden')) {
          // hidden="until-found" hides the element's content, not itself.
          const v = String(dom.getAttribute(node, 'hidden') || '')
            .trim()
            .toLowerCase();
          if (v !== 'until-found' || child) return false;
        }
        // A closed <details> shows only its first <summary> child.
        if (child && dom.localName(node) === 'details' && !dom.hasAttribute(node, 'open')) {
          let first = dom.firstElementChild(node);
          while (first && dom.localName(first) !== 'summary') first = dom.nextElementSibling(first);
          if (child !== first) return false;
        }
        const cs = view.getComputedStyle(node);
        if (cs) {
          if (cs.display === 'none') return false;
          if (child && cs.contentVisibility === 'hidden') return false;
          if (!child && (cs.visibility === 'hidden' || cs.visibility === 'collapse')) return false;
        }
        child = node;
        node = dom.parentElement(node);
      }
      return true;
    } catch {
      return true;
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

  function runFocusObservationWindow(win, fn) {
    if (!win || typeof fn !== 'function') return;
    const originalSetTimeout =
      typeof win.setTimeout === 'function' ? win.setTimeout.bind(win) : null;
    const originalRequestAnimationFrame =
      typeof win.requestAnimationFrame === 'function' ? win.requestAnimationFrame.bind(win) : null;
    const originalQueueMicrotask =
      typeof win.queueMicrotask === 'function' ? win.queueMicrotask.bind(win) : null;

    const queuedMicrotasks = [];
    const queuedRaf = [];
    const queuedTimers = [];
    let fakeTimerId = 1;

    const patchedSetTimeout = function (cb, delay) {
      const d = Number.isFinite(Number(delay)) ? Number(delay) : 0;
      if (typeof cb === 'function' && d <= 200) {
        const args = [];
        for (let i = 2; i < arguments.length; i++) args.push(arguments[i]);
        queuedTimers.push({ delay: d, cb: () => cb.apply(win, args) });
        return fakeTimerId++;
      }
      if (originalSetTimeout) return originalSetTimeout.apply(win, arguments);
      return fakeTimerId++;
    };

    const patchedRaf = function (cb) {
      if (typeof cb === 'function') {
        queuedRaf.push(cb);
        return fakeTimerId++;
      }
      if (originalRequestAnimationFrame) return originalRequestAnimationFrame.apply(win, arguments);
      return fakeTimerId++;
    };

    const patchedQueueMicrotask = function (cb) {
      if (typeof cb === 'function') queuedMicrotasks.push(cb);
    };

    try {
      if (originalSetTimeout) win.setTimeout = patchedSetTimeout;
      if (originalRequestAnimationFrame) win.requestAnimationFrame = patchedRaf;
      if (originalQueueMicrotask) win.queueMicrotask = patchedQueueMicrotask;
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
      if (originalSetTimeout) win.setTimeout = originalSetTimeout;
      if (originalRequestAnimationFrame) win.requestAnimationFrame = originalRequestAnimationFrame;
      if (originalQueueMicrotask) win.queueMicrotask = originalQueueMicrotask;
    }
  }

  // A tabindex value read by HTML's rules for parsing integers: leading
  // white space, an optional sign, then digits, anything after them
  // ignored. null when there are no digits: the attribute is then ignored,
  // and the element keeps the focusability it has without one.
  function parseTabIndex(raw) {
    return helpers.parseHtmlInteger(raw);
  }

  // The <img> elements in the same document that use an <area>'s <map>: an
  // <area> is focusable only as part of an image map in use. A usemap is
  // "#" and the map's name (or id), matched exactly.
  function imagesUsingMap(doc, area) {
    const out = [];
    try {
      const map = dom.closest(area, 'map');
      if (!map) return out;
      for (const img of dom.querySelectorAll(doc, 'img[usemap]')) {
        const ref = String(dom.getAttribute(img, 'usemap') || '');
        if (ref.charAt(0) !== '#' || ref.length < 2) continue;
        const name = ref.slice(1);
        let target = null;
        for (const m of dom.querySelectorAll(doc, 'map')) {
          if (dom.getAttribute(m, 'id') === name || dom.getAttribute(m, 'name') === name) {
            target = m;
            break;
          }
        }
        if (target === map) out.push(img);
      }
    } catch {}
    return out;
  }
  const isAreaInUsedMap = (doc, area) => imagesUsingMap(doc, area).length > 0;

  // Whether an element is in its document's sequential focus navigation
  // order, by HTML's rules, read in the frame's own document: a disabled
  // control (:disabled, which counts a disabled <fieldset> ancestor, but not
  // from inside its first <legend>) is not; a valid tabindex decides; else
  // links, form controls, frames, media with controls, an <area> of a used
  // image map, the first <summary> of a <details> and editing hosts are.
  function isInFocusOrder(doc, el) {
    try {
      if (dom.matches(el, ':disabled')) return false;
      const raw = dom.getAttribute(el, 'tabindex');
      const index = raw == null ? null : parseTabIndex(raw);
      if (index !== null) return index >= 0;
      const tag = String(dom.localName(el) || '').toLowerCase();
      if (tag === 'a') return dom.hasAttribute(el, 'href');
      if (tag === 'area') return dom.hasAttribute(el, 'href') && isAreaInUsedMap(doc, el);
      if (tag === 'input')
        return String(dom.getAttribute(el, 'type') || '').toLowerCase() !== 'hidden';
      if (['button', 'select', 'textarea', 'iframe', 'frame'].includes(tag)) return true;
      if (tag === 'audio' || tag === 'video') return dom.hasAttribute(el, 'controls');
      if (tag === 'summary') {
        const details = dom.parentElement(el);
        if (!details || String(dom.localName(details)).toLowerCase() !== 'details') return false;
        let first = dom.firstElementChild(details);
        while (first && String(dom.localName(first)).toLowerCase() !== 'summary')
          first = dom.nextElementSibling(first);
        return first === el;
      }
      const editable = dom.getAttribute(el, 'contenteditable');
      if (editable != null) {
        return ['', 'true', 'plaintext-only'].includes(String(editable).trim().toLowerCase());
      }
    } catch {}
    return false;
  }

  function getFocusableCandidates(doc) {
    if (!doc || !dom.get(doc, 'querySelectorAll')) return [];
    let els;
    try {
      els = dom.querySelectorAll(
        doc,
        'a[href], area[href], button, input, select, textarea, iframe, frame, summary, ' +
          'audio[controls], video[controls], [contenteditable], [tabindex]'
      );
    } catch {
      return [];
    }
    const candidates = [];
    for (const el of els) {
      if (!el || !dom.get(el, 'getAttribute')) continue;
      if (!isInFocusOrder(doc, el)) continue;
      if (!isRenderedInDoc(doc, el)) continue; // display:none/visibility:hidden/[hidden]: never reachable at all
      candidates.push(el);
    }
    return candidates;
  }

  function probeImmediateFocusRedirect(frameEl, embeddedDoc, candidate) {
    if (!frameEl || !embeddedDoc || !candidate) return null;
    const embeddedWindow = dom.defaultView(embeddedDoc);
    if (!embeddedWindow) return null;

    let focusedByEvent = false;
    const onFocusCapture = () => {
      focusedByEvent = true;
    };
    try {
      dom.addEventListener(candidate, 'focus', onFocusCapture, true);
    } catch {}

    const innerFocusTrace = [];
    const outerFocusTrace = [];
    const onInnerFocusIn = (ev) => {
      if (ev && ev.target) innerFocusTrace.push(ev.target);
    };
    const onOuterFocusIn = (ev) => {
      if (ev && ev.target) outerFocusTrace.push(ev.target);
    };
    try {
      dom.addEventListener(embeddedDoc, 'focusin', onInnerFocusIn, true);
      dom.addEventListener(document, 'focusin', onOuterFocusIn, true);
    } catch {}

    const beforeInner = getDeepActiveElement(embeddedDoc);
    const beforeOuter = getDeepActiveElement(document);
    let focused = false;
    runFocusObservationWindow(embeddedWindow, () => {
      focused = focusElementSafe(candidate);
    });
    try {
      dom.removeEventListener(embeddedDoc, 'focusin', onInnerFocusIn, true);
      dom.removeEventListener(document, 'focusin', onOuterFocusIn, true);
    } catch {}
    try {
      dom.removeEventListener(candidate, 'focus', onFocusCapture, true);
    } catch {}

    if (!focused) return null;

    const afterInner = getDeepActiveElement(embeddedDoc);
    const afterOuter = getDeepActiveElement(document);
    const sawRedirectedInnerTrace = innerFocusTrace.some((n) => n && n !== candidate);
    const sawRedirectedOuterTrace = outerFocusTrace.some(
      (n) => n && n !== frameEl && n !== candidate
    );
    const redirectedWithinFrame =
      !!(afterInner && afterInner !== candidate) || sawRedirectedInnerTrace;
    const redirectedOutOfFrame =
      !!(afterOuter && afterOuter !== frameEl) || sawRedirectedOuterTrace;
    const sawCandidateFocus = focusedByEvent || innerFocusTrace.some((n) => n === candidate);

    if (beforeInner && beforeInner !== afterInner) focusElementSafe(beforeInner);
    if (beforeOuter && beforeOuter !== afterOuter) focusElementSafe(beforeOuter);

    if (!sawCandidateFocus) return null;
    if (!redirectedWithinFrame && !redirectedOutOfFrame) return null;

    return {
      redirected: true,
      redirectedWithinFrame,
      redirectedOutOfFrame
    };
  }

  // A focus guard: a plain element made focusable only by its tabindex,
  // with no text, no embedded content, no name and no role. Embedded
  // widgets put one at their edge to send focus on; it holds nothing a
  // user needs to reach.
  const GUARD_TAGS = new Set(['div', 'span']);
  function isFocusSentinel(el) {
    try {
      if (!GUARD_TAGS.has(String(dom.localName(el) || '').toLowerCase())) return false;
      const t = parseTabIndex(dom.getAttribute(el, 'tabindex'));
      if (t === null || t < 0) return false;
      for (const a of ['role', 'aria-label', 'aria-labelledby', 'title', 'contenteditable']) {
        if (dom.getAttribute(el, a) != null) return false;
      }
      if (/\S/.test(String(dom.textContent(el) || ''))) return false;
      return !dom.querySelector(
        el,
        'img, svg, canvas, picture, video, audio, object, embed, iframe, input, button, select, textarea, a[href]'
      );
    } catch {
      return false;
    }
  }

  function getNegativeTabIndex(el) {
    const raw = dom.getAttribute(el, 'tabindex');
    if (raw == null) return false;
    const n = parseTabIndex(raw);
    return n !== null && n < 0;
  }

  // A `srcdoc` iframe's embedded document is same-origin by definition, but
  // some environments (jsdom, notably) never populate `contentDocument`
  // from the attribute at all. Parsing the attribute's own HTML string is a
  // static, deterministic fallback that needs no rendering pipeline. It
  // only kicks in when the live document looks empty, so a real browser's
  // already-loaded contentDocument is always preferred untouched.
  function parseSrcdocFallback(el) {
    try {
      const raw = dom.getAttribute(el, 'srcdoc');
      if (raw == null) return null;
      const view = dom.ownerDocument(el) && dom.defaultView(dom.ownerDocument(el));
      const DOMParserCtor = view && view.DOMParser;
      if (!DOMParserCtor) return null;
      return new DOMParserCtor().parseFromString(raw, 'text/html');
    } catch {
      return null;
    }
  }

  // ACT akn7bn's own Expectation only cares about focusable content that is
  // also *visible*: a 1x1 (or similar tracking-pixel-sized) iframe cannot
  // render any perceptible content, whatever's focusable inside it. Scoped
  // to the iframe's own HTML width/height attributes, a static, always-
  // readable signal, unlike computed/rendered size, which needs real
  // layout jsdom doesn't have (see docs/LIMITATIONS.md).
  function isIframeVisiblyTiny(el) {
    try {
      const wAttr = dom.getAttribute(el, 'width');
      const hAttr = dom.getAttribute(el, 'height');
      if (wAttr == null || hAttr == null) return false;
      const w = Number(String(wAttr).trim());
      const h = Number(String(hAttr).trim());
      return Number.isFinite(w) && Number.isFinite(h) && w <= 2 && h <= 2;
    } catch {
      return false;
    }
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('iframe, frame')
    : helpers.queryAll('iframe, frame');

  const failOccurrences = [];
  const cantTellOccurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    if (!getNegativeTabIndex(el)) continue;

    let contentDoc;
    try {
      contentDoc = dom.contentDocument(el) || null;
    } catch {
      contentDoc = null;
    }
    const looksEmpty =
      !contentDoc || !dom.body(contentDoc) || !dom.hasChildNodes(dom.body(contentDoc));
    if (looksEmpty && dom.getAttribute(el, 'srcdoc') != null) {
      const parsed = parseSrcdocFallback(el);
      if (parsed) contentDoc = parsed;
    }
    if (!contentDoc || !dom.get(contentDoc, 'querySelectorAll')) continue; // cross-origin/unreachable: no constraint asserted

    applicableCount += 1;

    const candidates = getFocusableCandidates(contentDoc);
    if (!candidates.length) continue;
    if (isIframeVisiblyTiny(el)) continue; // ACT akn7bn: no visible content at all

    const tag = dom.tagName(el).toLowerCase();
    const shouldProbe = candidates.length === 1;
    const runtimeProbe = shouldProbe
      ? probeImmediateFocusRedirect(el, contentDoc, candidates[0])
      : null;

    if (runtimeProbe && runtimeProbe.redirected) {
      const sentinel = runtimeProbe.redirectedOutOfFrame && isFocusSentinel(candidates[0]);
      cantTellOccurrences.push(
        helpers.reportOccurrence(el, {
          ...(sentinel
            ? {
                lean: {
                  toward: 'pass',
                  why: 'The only focusable element in the frame is an empty focus guard that sends focus out of the frame, the usual pattern of embedded widgets; it holds nothing a user needs to reach.',
                  signals: [
                    { signal: 'focus-redirected-out-of-frame', value: true },
                    { signal: 'candidate-is-sentinel', value: true }
                  ],
                  caution:
                    'A script may still reveal real content behind the guard later; the probe only waits a short moment.',
                  i18n: {
                    whyKey: 'iframeFocusableContent_lean_why',
                    cautionKey: 'iframeFocusableContent_lean_caution'
                  }
                }
              }
            : {}),
          summary: `This <${tag}> has tabindex="-1" and focusable content, but focus moves straight on to another element. Check keyboard access in a real browser.`,
          hint: 'If this is a deliberate focus handoff, check that keyboard focus never gets stuck on content inside the frame.',
          i18n: {
            summaryKey: 'iframeFocusableContent_summary_cantTell_redirect',
            hintKey: 'iframeFocusableContent_hint_cantTell_redirect',
            params: { element: tag }
          },
          uncertainty: {
            code: 'runtime-dependent',
            needed: 'Whether a keyboard user can reach this frame’s content in a real browser.',
            evidence: { element: tag, focusRedirected: true }
          },
          data: {
            details: {
              reasonCode: 'IFRAME_TABINDEX_NEGATIVE_CONTENT_RUNTIME_REDIRECT',
              element: tag,
              runtimeProbe
            }
          }
        })
      );
      continue;
    }

    // The tabindex as written, and the first element it puts out of reach.
    const tabindex = String(dom.getAttribute(el, 'tabindex')).trim();
    const first =
      typeof helpers.describeElement === 'function'
        ? helpers.describeElement(candidates[0], { text: true })
        : '';
    const more = candidates.length - 1;
    failOccurrences.push(
      helpers.reportOccurrence(el, {
        summary: !first
          ? `This <${tag}> has tabindex="${tabindex}", so keyboard users can't reach the focusable elements inside it.`
          : more
            ? `This <${tag}> has tabindex="${tabindex}", so keyboard users can't reach the focusable elements inside it: ${first} and ${more} more.`
            : `This <${tag}> has tabindex="${tabindex}", so keyboard users can't reach the ${first} inside it.`,
        hint: `Remove focusable content from the frame, or remove tabindex="${tabindex}" if the frame is meant to be reachable.`,
        i18n: {
          summaryKey: !first
            ? 'iframeFocusableContent_summary_fail_value'
            : more
              ? 'iframeFocusableContent_summary_fail_namedMore'
              : 'iframeFocusableContent_summary_fail_named',
          hintKey: 'iframeFocusableContent_hint_fail_value',
          params: { element: tag, tabindex, ...(first ? { first, more: String(more) } : {}) }
        },
        data: {
          details: {
            reasonCode: 'IFRAME_TABINDEX_NEGATIVE_CONTENT_FOCUSABLE',
            element: tag,
            tabindex,
            focusableCount: candidates.length,
            ...(first ? { firstFocusable: first } : {})
          }
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  // helpers.resolveTieredOutcome is unconditionally provided by dom-helpers.js
  // (see its own header comment) -- no fallback needed, matching the same
  // cleanup already applied to aria-hidden-focus.js/aria-prohibited-attr.js/
  // target-size-minimum.js.
  const resolved = helpers.resolveTieredOutcome(
    failOccurrences,
    cantTellOccurrences,
    rule.defaultSeverity || 'critical'
  );
  return { ruleId: rule.ruleId, ...resolved };
}

module.exports = { id, meta, runInPage };
