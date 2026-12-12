/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check aria-hidden-focus
 * @atomic true
 * @summary aria-hidden elements must not be focusable or contain focusable elements
 * @standard WCAG 2.2
 * @sc 4.1.2
 * @applicability
 *   Applies to elements that have aria-hidden="true", the value read in any
 *   case and with surrounding whitespace ignored (aria-hidden="TRUE" hides
 *   content in browsers too).
 * @expectation
 *   No element with aria-hidden="true" may itself be focusable, and no focusable element
 *   may exist within an aria-hidden="true" subtree.
 * @reports
 *   - `metrics.focusableTotal`: how many focusable elements the hidden
 *     element holds, counting itself if it is focusable.
 *   - `metrics.focusableDescendants`: how many of those are inside it.
 *   - `metrics.rootIsFocusable`: whether the hidden element itself can take
 *     focus.
 *   - `offenders`: up to 5 of the focusable elements. Each item gives its
 *     `tag`, its `tabindex`, its `href` (a link), its `type` (an input) and
 *     its `visibilityHints`. `metrics.offendersCaptured` is how many are
 *     listed.
 *   - `metrics.visibilityHints`: ways the focusable elements are made
 *     invisible while still taking focus: `opacityZero`, `offscreen`,
 *     `clipped`, `zeroSizeOverflowHidden`. Such an element is a focus stop
 *     a sighted keyboard user cannot see.
 *   - `metrics.modalOpen`: whether a modal dialog was open elsewhere on the
 *     page, which turns the finding into one to review.
 *   - `runtimeProbe`: `null` unless focusing the one focusable element
 *     moved focus straight out of the hidden element. Then it holds
 *     `redirected: true`, the tag and id of the element focus moved to
 *     (`redirectedToTag`, `redirectedToId`) and `focusTrace`, the elements
 *     focus passed through. A hidden focus sentinel that hands focus on like
 *     this is reported for review.
 * @reason-codes
 *   - `ariaHiddenSelfFocusable` (fail): an element with aria-hidden="true" can
 *     itself take keyboard focus, which screen readers then do not announce.
 *     Basis: WCAG 4.1.2; ACT 6cfa84; WAI-ARIA 1.2 aria-hidden.
 *   - `ariaHiddenContainsFocusable` (fail): an element with aria-hidden="true"
 *     contains elements that can take keyboard focus, which screen readers then
 *     do not announce.
 *     Basis: WCAG 4.1.2; ACT 6cfa84; WAI-ARIA 1.2 aria-hidden.
 *   - `ariaHiddenSelfAndDescendantsFocusable` (fail): an element with
 *     aria-hidden="true" can take keyboard focus and also contains other
 *     elements that can.
 *     Basis: WCAG 4.1.2; ACT 6cfa84; WAI-ARIA 1.2 aria-hidden.
 *   - `ariaHiddenFocusable_modalOpen_needsReview` (cantTell): focusable content
 *     inside aria-hidden="true" while a modal dialog is open elsewhere; it is
 *     fine if the dialog keeps focus inside it.
 *     Basis: WCAG 4.1.2 (not settled); ACT 6cfa84; WAI-ARIA 1.2 aria-modal.
 *   - `ariaHiddenFocusable_runtimeRedirect_needsReview` (cantTell): the one
 *     focusable element inside aria-hidden="true" passed focus straight on to
 *     another element when focused, as a focus trap sentinel does.
 *     Basis: WCAG 4.1.2 (not settled); ACT 6cfa84; WAI-ARIA 1.2 aria-hidden.
 * @implementation-notes
 * - Focusability is computed via ctx.helpers.getFocusableInfo (native + tabindex + contenteditable).
 * - Where the page is laid out, a scroll container whose content overflows
 *   and that holds nothing in the tab order counts as focusable too:
 *   Chromium (130 and later) and Firefox make it a tab stop so keyboard
 *   users can scroll it. jsdom measures no overflow, so there it does not
 *   count.
 * - Elements that are not rendered (e.g., display:none, visibility:hidden, [hidden]) are excluded.
 * - visibility:hidden is inherited, not absolute: an element set to
 *   visibility:visible inside a visibility:hidden aria-hidden root is drawn
 *   and takes focus, so it is reported. An aria-hidden root hidden that way
 *   alone makes the rule applicable only when it holds such an element.
 * - Disabled controls are not focusable, including those disabled by an ancestor
 *   <fieldset disabled> (matched with :disabled).
 * - <area href> has no box of its own, so it is judged by the <img usemap> that uses its
 *   <map>: it counts as focusable when such an image is rendered and not inert.
 * - Elements hidden via CSS in ways that still allow keyboard focus (e.g., opacity:0, off-screen, clip)
 *   remain in-scope and will be flagged when focusable.
 * - The focus probe (`runtimeProbe`) puts back what focusing moves: focus,
 *   followed into open shadow roots and same-origin frames, the selection
 *   of each document on the way (direction included, and no selection
 *   where there was none) and the selection or caret in a focused text
 *   field. Focus inside a closed shadow root is seen only as its host and
 *   couldn't be put back there, so then the probe is not run: focus stays
 *   where it is, and the hidden focusable elements are judged without it
 *   (reported, never passed on as sentinels). A focused custom element whose
 *   shadow root the engine can't read is taken as such a host, as is a
 *   focused div, span or other element attachShadow takes that can't take
 *   focus on its own.
 */

const id = 'aria-hidden-focus';

const meta = {
  title: 'ARIA hidden elements must not be focusable',
  description:
    'Checks that aria-hidden="true" elements are not focusable and do not contain focusable descendants.',
  i18n: {
    titleKey: 'ariaHidden_focus_title',
    descriptionKey: 'ariaHidden_focus_description'
  },
  helpUrl: null,
  // NOTE: taxonomy contract requires exactly one content category tag.
  // This rule is about ARIA subtree exposure / structural AT tree consistency.
  tags: ['wcag2a', 'wcag412', 'structure', 'aria', 'focus', 'atomic', 'automatic'],
  wcagSc: ['4.1.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '4.1.2',
      title: 'Name, Role, Value',
      conformanceLevel: 'A'
    }
  ],
  // Reason codes set through a variable (occReasonCode), which
  // scripts/generate-finding-ids.js can't read from the source.
  reasonCodes: [
    'ariaHiddenFocusable_modalOpen_needsReview',
    'ariaHiddenFocusable_runtimeRedirect_needsReview'
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'focusableHidden',
      when: 'An element that can take keyboard focus has aria-hidden="true", or is inside an element that has it.',
      why: 'Keyboard focus reaches it but screen readers announce nothing, so a screen reader user lands on something silent and has to work out what it is some other way.',
      i18n: {
        whenKey: 'ariaHidden_focus_severity_focusableHidden_when',
        whyKey: 'ariaHidden_focus_severity_focusableHidden_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '4.1.2': ['aria-hidden-focusable']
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

  // Used only to exclude non-rendered elements; we explicitly DO NOT exclude opacity:0.
  const isDomVisibleEligible =
    helpers && typeof helpers.isDomVisibleEligible === 'function'
      ? helpers.isDomVisibleEligible
      : null;

  const getEligibilityInfo =
    helpers && typeof helpers.getEligibilityInfo === 'function' ? helpers.getEligibilityInfo : null;

  // Prefer helper occurrence wrapper so the engine can attach selector/snippet later.
  const reportOccurrence =
    helpers && typeof helpers.reportOccurrence === 'function' ? helpers.reportOccurrence : null;

  const trim = (v) => (v == null ? '' : String(v)).trim();
  const lower = (v) => trim(v).toLowerCase();
  // tabindex as HTML parses it, or null when it has no digits.
  const parseTabindex = (v) => {
    if (helpers && typeof helpers.parseHtmlInteger === 'function')
      return helpers.parseHtmlInteger(v);
    const n = Number(trim(v));
    return trim(v) === '' || Number.isNaN(n) ? null : n;
  };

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

  // Flat-tree ancestor walk (assignedSlot wins over parentNode, then shadow
  // host), shared with every other rule via ctx.helpers.composedParent
  // (src/core/dom-helpers.js), not reimplemented here, so a fix to the one
  // canonical definition can't drift out of sync with this rule's copy.
  const composedParent =
    helpers && typeof helpers.composedParent === 'function'
      ? helpers.composedParent
      : function (n) {
          return n && dom.parentElement(n) ? dom.parentElement(n) : null;
        };

  function closestAriaHiddenTrue(node) {
    let cur = node;
    let guard = 0;
    while (cur && guard++ < 200) {
      try {
        if (dom.get(cur, 'getAttribute')) {
          const v = dom.getAttribute(cur, 'aria-hidden');
          if (v != null && lower(v) === 'true') return cur;
        }
      } catch {
        // ignore
      }
      cur = composedParent(cur);
    }
    return null;
  }

  function isWithinComposedSubtree(node, ancestor) {
    let cur = node;
    let guard = 0;
    while (cur && guard++ < 400) {
      if (cur === ancestor) return true;
      cur = composedParent(cur);
    }
    return false;
  }

  // An open modal is expected to trap focus, so a focusable background behind
  // it may be unreachable; that can't be proven statically, so the finding is
  // downgraded to cantTell instead of fail. A modal that is display:none is
  // not open, so it does not count.
  function isRenderedForModal(node) {
    if (!node) return false;
    if (!isDomVisibleEligible) return true;
    try {
      const vis = isDomVisibleEligible(node, ctx, {
        visibilityMode: 'styleOnly',
        disableGeometry: true
      });
      if (vis && vis.eligible === false) return false;
    } catch {
      // treat as rendered
    }
    return true;
  }

  // Native <dialog>, aria-modal="true", or a dialog/alertdialog role, so
  // libraries that leave aria-modal off (e.g. Angular Material defaults to
  // aria-modal="false") still count as an open modal. The role attribute is
  // a fallback list matched case-insensitively, so role="foo dialog" is a
  // dialog while role="region dialog" is not (the first real role wins).
  const MODAL_ROLES = new Set(['dialog', 'alertdialog']);
  function collectOpenModalCandidates() {
    const nodes = qAll(
      'dialog[open],[aria-modal="true"],[role~="dialog" i],[role~="alertdialog" i]'
    );
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || !dom.get(n, 'getAttribute')) continue;
      const byOther =
        (lower(dom.tagName(n)) === 'dialog' && dom.hasAttribute(n, 'open')) ||
        dom.getAttribute(n, 'aria-modal') === 'true';
      if (!byOther && !MODAL_ROLES.has(helpers.aria.getExplicitRole(n))) continue;
      if (!isRenderedForModal(n)) continue;
      out.push(n);
    }
    return out;
  }

  // Only a modal in a separate subtree is the "hidden background behind an
  // open dialog" case. A modal inside the aria-hidden subtree (or an
  // aria-hidden root inside the modal) is a genuine defect, so keep it a fail.
  function hasSeparateOpenModal(rootEl, candidates) {
    for (let i = 0; i < candidates.length; i++) {
      const m = candidates[i];
      if (!m || m === rootEl) continue;
      if (isWithinComposedSubtree(m, rootEl)) continue;
      if (isWithinComposedSubtree(rootEl, m)) continue;
      return true;
    }
    return false;
  }

  function getDeepActiveElement() {
    let cur = document && dom.activeElement(document) ? dom.activeElement(document) : null;
    let guard = 0;
    while (cur && dom.shadowRoot(cur) && dom.activeElement(dom.shadowRoot(cur)) && guard++ < 20) {
      cur = dom.activeElement(dom.shadowRoot(cur));
    }
    return cur;
  }

  // The element that has focus, followed into open shadow roots and into
  // same-origin frames, and the documents on the way: what the probe puts
  // back. A frame whose own document has nothing focused (its body) is the
  // frame element itself. A closed shadow root stops the walk at its host.
  function getFocusPath() {
    const docs = document ? [document] : [];
    let cur = getDeepActiveElement();
    let guard = 0;
    while (cur && guard++ < 20) {
      const tag = lower(dom.localName(cur) || '');
      if (tag !== 'iframe' && tag !== 'frame') break;
      let inner;
      let innerDoc = null;
      try {
        innerDoc = dom.contentDocument(cur);
        inner = innerDoc ? dom.activeElement(innerDoc) : null;
      } catch {
        inner = null;
      }
      if (!inner || inner === dom.body(innerDoc) || inner === dom.documentElement(innerDoc)) break;
      docs.push(innerDoc);
      cur = inner;
      let shadowGuard = 0;
      while (
        cur &&
        dom.shadowRoot(cur) &&
        dom.activeElement(dom.shadowRoot(cur)) &&
        shadowGuard++ < 20
      ) {
        cur = dom.activeElement(dom.shadowRoot(cur));
      }
    }
    return { el: cur, docs };
  }

  // Whether focus sits inside a shadow root the engine can't open, seen
  // only as its host: moving it away could not put it back. A host is a
  // custom element or one of the elements attachShadow takes; with no shadow
  // root the engine can read, a custom element is taken as such a host
  // (one with tabindex focused itself can't be told apart from one whose
  // closed root holds focus), and a div or span that can't take focus on its
  // own (no tabindex, not contenteditable) holds focus only that way. The
  // page's body and root are where focus is when nothing has it.
  function focusInClosedShadowRoot(el) {
    if (!el || el === dom.body(document) || el === dom.documentElement(document)) return false;
    if (dom.shadowRoot(el)) return false;
    const tag = lower(dom.localName(el) || '');
    if (!tag || tag === 'body' || tag === 'html') return false;
    if (tag.indexOf('-') !== -1) return true;
    const HOST_TAGS = [
      'article',
      'aside',
      'blockquote',
      'div',
      'footer',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'header',
      'main',
      'nav',
      'p',
      'section',
      'span'
    ];
    if (HOST_TAGS.indexOf(tag) === -1) return false;
    if (dom.hasAttribute(el, 'tabindex')) return false;
    const editable = dom.getAttribute(el, 'contenteditable');
    return editable === null || lower(editable) === 'false';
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

  // The page's selection, and the selection inside a focused text field.
  // Focusing an element moves the caret and replaces the selection (a
  // contenteditable puts the caret at its start), and putting focus back
  // does not bring either back, so the probe saves them first.
  function selectionOf(doc) {
    try {
      const sel = doc ? dom.getSelection(doc) : null;
      return sel && typeof sel.rangeCount === 'number' ? sel : null;
    } catch {
      return null;
    }
  }

  function readSelection(sel) {
    return {
      count: sel.rangeCount,
      anchorNode: sel.anchorNode,
      anchorOffset: sel.anchorOffset,
      focusNode: sel.focusNode,
      focusOffset: sel.focusOffset
    };
  }

  function saveSelections(focusPath) {
    const saved = { docs: [], field: null };
    const focused = focusPath.el;
    for (let i = 0; i < focusPath.docs.length; i++) {
      const sel = selectionOf(focusPath.docs[i]);
      if (sel) saved.docs.push({ sel, state: readSelection(sel) });
    }
    try {
      if (focused && typeof focused.selectionStart === 'number') {
        saved.field = {
          el: focused,
          start: focused.selectionStart,
          end: focused.selectionEnd,
          direction: focused.selectionDirection
        };
      }
    } catch {
      // An input type without a text selection.
    }
    return saved;
  }

  function sameSelection(a, b) {
    return (
      a.count === b.count &&
      (a.count === 0 ||
        (a.anchorNode === b.anchorNode &&
          a.anchorOffset === b.anchorOffset &&
          a.focusNode === b.focusNode &&
          a.focusOffset === b.focusOffset))
    );
  }

  function restoreSelections(saved) {
    if (!saved) return;
    const field = saved.field;
    if (field) {
      try {
        if (
          field.el.selectionStart !== field.start ||
          field.el.selectionEnd !== field.end ||
          field.el.selectionDirection !== field.direction
        ) {
          field.el.setSelectionRange(field.start, field.end, field.direction || undefined);
        }
      } catch {}
    }
    for (let i = 0; i < saved.docs.length; i++) {
      const { sel, state } = saved.docs[i];
      try {
        if (sameSelection(readSelection(sel), state)) continue;
        sel.removeAllRanges();
        if (state.count > 0 && state.anchorNode && state.focusNode) {
          sel.setBaseAndExtent(
            state.anchorNode,
            state.anchorOffset,
            state.focusNode,
            state.focusOffset
          );
        }
      } catch {}
    }
  }

  function buildNodeRef(node, rootEl) {
    if (!node) return null;
    const tag = (() => {
      try {
        return lower(dom.tagName(node) || '');
      } catch {
        return '';
      }
    })();
    const idVal = (() => {
      try {
        return trim(dom.get(node, 'getAttribute') && dom.getAttribute(node, 'id'));
      } catch {
        return '';
      }
    })();
    return {
      tag: tag || null,
      id: idVal || null,
      withinRoot: !!(rootEl && isWithinComposedSubtree(node, rootEl))
    };
  }

  function runFocusObservationWindow(fn) {
    const w =
      document && dom.defaultView(document)
        ? dom.defaultView(document)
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

      // Deterministic mini-window: microtasks -> rAF -> short timers (<=200ms).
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

  function probeImmediateFocusRedirect(entry) {
    // Conservative downgrade gate:
    // - only probe simple single-offender roots
    // - only downgrade when focus moves immediately OUTSIDE the aria-hidden subtree
    if (!entry || entry.count !== 1 || !entry.probeCandidates || !entry.probeCandidates.length)
      return null;
    const candidate = entry.probeCandidates[0];
    if (!candidate) return null;
    const focusPath = getFocusPath();
    // Focus inside a closed shadow root could not be put back: the probe is
    // skipped, and the element judged as without it (round 9, R9-2).
    if (focusInClosedShadowRoot(focusPath.el)) return null;
    const saved = saveSelections(focusPath);
    try {
      return probeFocus(entry, candidate, focusPath.el);
    } finally {
      restoreSelections(saved);
    }
  }

  function probeFocus(entry, candidate, restoreTo) {
    let focusedByEvent = false;
    const onFocusCapture = () => {
      focusedByEvent = true;
    };
    try {
      dom.addEventListener(candidate, 'focus', onFocusCapture, true);
    } catch {
      // ignore
    }

    const focusTrace = [];
    const onFocusInCapture = (ev) => {
      const n = ev && ev.target ? ev.target : null;
      const ref = buildNodeRef(n, entry.rootEl);
      if (ref) focusTrace.push(ref);
    };
    try {
      dom.addEventListener(document, 'focusin', onFocusInCapture, true);
    } catch {
      // ignore
    }

    const before = getDeepActiveElement();
    const beforeRef = buildNodeRef(before, entry.rootEl);
    if (beforeRef) focusTrace.push(beforeRef);

    let focused = false;
    runFocusObservationWindow(() => {
      focused = focusElementSafe(candidate);
    });

    try {
      dom.removeEventListener(document, 'focusin', onFocusInCapture, true);
    } catch {
      // ignore
    }

    try {
      dom.removeEventListener(candidate, 'focus', onFocusCapture, true);
    } catch {
      // ignore
    }
    if (!focused || !focusedByEvent) return null;

    const after = getDeepActiveElement();
    const afterRef = buildNodeRef(after, entry.rootEl);
    if (afterRef) focusTrace.push(afterRef);

    // Put focus back where it was, inside a same-origin frame too. With
    // nothing focused before (the body or the root), focusing that does
    // nothing, so the element that took focus is blurred instead: focus is
    // not left inside the hidden subtree.
    if (restoreTo !== getFocusPath().el) {
      const wasPage =
        !restoreTo ||
        restoreTo === dom.body(document) ||
        restoreTo === dom.documentElement(document);
      if (wasPage || !focusElementSafe(restoreTo) || getFocusPath().el !== restoreTo) {
        try {
          const now = getDeepActiveElement();
          if (now && now !== restoreTo) dom.blur(now);
        } catch {}
      }
    }

    if (!after || after === candidate) return null;
    if (isWithinComposedSubtree(after, entry.rootEl)) return null;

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
      redirectedToId: redirectedId || null,
      focusTrace
    };
  }

  // Lightweight "invisible but still focusable" hints.
  // Only computed for a capped set of offenders per aria-hidden root.
  function getVisibilityHints(el) {
    const out = [];
    if (!el) return out;

    let cs;
    try {
      const w =
        document && dom.defaultView(document)
          ? dom.defaultView(document)
          : typeof window !== 'undefined'
            ? window
            : null;
      cs = w && w.getComputedStyle ? w.getComputedStyle(el) : null;
    } catch {
      cs = null;
    }

    // opacity:0 (still focusable)
    try {
      const rawOp = cs && cs.opacity != null ? String(cs.opacity).trim() : '';
      const op = rawOp ? Number.parseFloat(rawOp) : 1;
      if (Number.isFinite(op) && op <= 0.0001) out.push('opacityZero');
    } catch {
      // ignore
    }

    // clip / clip-path (still focusable)
    try {
      const clipHidden =
        typeof helpers.isElementClipHidden === 'function'
          ? helpers.isElementClipHidden(el, cs)
          : helpers.isClipHidden(cs);
      if (clipHidden) out.push('clipped');
    } catch {}

    // zero-size + overflow hidden/clip (still focusable)
    try {
      const wv = cs && cs.width != null ? String(cs.width).trim() : '';
      const hv = cs && cs.height != null ? String(cs.height).trim() : '';
      const ov = cs && cs.overflow != null ? String(cs.overflow).trim().toLowerCase() : '';
      const isZeroW = wv === '0px' || wv === '0';
      const isZeroH = hv === '0px' || hv === '0';
      // Overflow clips nothing on an inline box or one with display:
      // contents, though its computed value reads as declared.
      const hidesOverflow =
        (ov === 'hidden' || ov === 'clip') &&
        (typeof helpers.overflowClipAxes !== 'function' || !!helpers.overflowClipAxes(el));
      if ((isZeroW || isZeroH) && hidesOverflow) out.push('zeroSizeOverflowHidden');
    } catch {
      // ignore
    }

    // Off-screen heuristic (still focusable)
    // Deterministic string parsing; does not require layout geometry.
    try {
      const pos = cs && cs.position != null ? String(cs.position).trim().toLowerCase() : '';
      const left = cs && cs.left != null ? String(cs.left).trim().toLowerCase() : '';
      const top = cs && cs.top != null ? String(cs.top).trim().toLowerCase() : '';
      const ti = cs && cs.textIndent != null ? String(cs.textIndent).trim().toLowerCase() : '';

      const parsePx = (s) => {
        if (!s || s === 'auto') return null;
        const m = String(s).match(/-?\d+(\.\d+)?/);
        if (!m) return null;
        const n = Number.parseFloat(m[0]);
        return Number.isFinite(n) ? n : null;
      };

      const l = parsePx(left);
      const t = parsePx(top);
      const ind = parsePx(ti);

      if (pos === 'absolute' || pos === 'fixed') {
        if ((l != null && l <= -5000) || (t != null && t <= -5000)) out.push('offscreen');
      }
      // Common text-indent technique
      if (ind != null && ind <= -5000) out.push('offscreen');
    } catch {
      // ignore
    }

    // Dedup while preserving stable order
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

  // DOM-visibility gate to avoid false positives:
  // Exclude structural/CSS hidden cases that prevent focus (display:none, visibility:hidden, hidden attr, etc.).
  // IMPORTANT: Do NOT exclude opacity-based invisibility; opacity:0 remains in-scope.
  // Style-only visibility gate. opacity:0 does not count as hidden: the
  // element can still take focus.
  function isRenderedForFocus(el) {
    if (!isDomVisibleEligible) return true;
    try {
      const vis = isDomVisibleEligible(el, ctx, {
        visibilityMode: 'styleOnly',
        disableGeometry: true
      });
      if (vis && vis.eligible === false) {
        const rs = Array.isArray(vis.reasons) ? vis.reasons : [];
        const nonOpacity = rs.filter((r) => String(r) !== 'opacityZero');
        if (nonOpacity.length) return false;
      }
    } catch {
      // ignore
    }
    return true;
  }

  // <area href> generates no box of its own (browsers give it display:none),
  // so the visibility gate cannot be applied to it. It takes focus when its
  // <map> is used by an <img usemap> that is rendered and not inert; judge it
  // by that image instead.
  function isFocusableArea(el) {
    if (!trim(dom.getAttribute(el, 'href'))) return false;
    let map;
    try {
      map = dom.get(el, 'closest') ? dom.closest(el, 'map') : null;
    } catch {
      map = null;
    }
    if (!map) return false;
    // helpers.getImagesUsingMap: HTML's hash-name reference, case-sensitive,
    // by the map's id or name.
    const imgs = helpers && helpers.getImagesUsingMap ? helpers.getImagesUsingMap(map) : [];
    for (const img of imgs) {
      if (hasInertAncestor(img)) continue;
      if (isRenderedForFocus(img)) return true;
    }
    return false;
  }

  function isActuallyFocusable(el) {
    if (!el || !dom.get(el, 'getAttribute')) return false;

    // An explicit negative tabindex takes the area out of the tab order too.
    if (lower(dom.tagName(el) || '') === 'area') {
      const ti = parseTabindex(dom.getAttribute(el, 'tabindex'));
      if (ti !== null && ti < 0) return false;
      return isFocusableArea(el);
    }

    // Hard blockers that should always win (even if fallback logic would say "focusable")
    if (hasInertAncestor(el)) return false;
    if (isDisabledFormControl(el)) return false;

    // An explicit negative tabindex removes the element from the keyboard
    // tab sequence entirely, regardless of tag. It's the standard,
    // WAI-recommended technique for safely hiding focusable content behind
    // aria-hidden (e.g. <button tabindex="-1"> / <a tabindex="-1"> inside
    // an aria-hidden container). This cares about tabbability, not raw
    // focusability. Such an element is still programmatically focusable
    // (script could call .focus()), but that's not what "no focusable
    // content behind aria-hidden" cares about.
    // Read as HTML reads it (helpers.parseHtmlInteger): "-1x" is -1.
    const explicitTabindex = parseTabindex(dom.getAttribute(el, 'tabindex'));
    if (explicitTabindex !== null && explicitTabindex < 0) {
      return false;
    }

    // 1) "DOM focusability" check (ignore aria-hidden)
    // Prefer helper for broad coverage, but do not let aria-hidden flip focusable->false.
    let helperInfo = null;
    if (getFocusableInfo) {
      try {
        helperInfo = getFocusableInfo(el, ctx);
      } catch {
        helperInfo = null;
      }
    }

    // Local fallback that does NOT care about aria-hidden
    const tag = lower(dom.tagName(el) || '');
    let fallbackFocusable = false;

    if (tag === 'a') {
      // An SVG <a> may carry its link as xlink:href.
      const href =
        trim(dom.getAttribute(el, 'href')) ||
        (dom.namespaceURI(el) === 'http://www.w3.org/2000/svg'
          ? trim(dom.getAttribute(el, 'xlink:href'))
          : '');
      fallbackFocusable = !!href;
    } else if (tag === 'button' || tag === 'select' || tag === 'textarea' || tag === 'summary') {
      fallbackFocusable = true;
    } else if (tag === 'input') {
      const type = lower(dom.getAttribute(el, 'type') || '');
      fallbackFocusable = type !== 'hidden';
    } else if (tag === 'iframe') {
      fallbackFocusable = true;
    } else if (
      (tag === 'audio' || tag === 'video') &&
      dom.get(el, 'hasAttribute') &&
      dom.hasAttribute(el, 'controls')
    ) {
      fallbackFocusable = true;
    } else if (dom.get(el, 'hasAttribute') && dom.hasAttribute(el, 'contenteditable')) {
      // contenteditable="false" explicitly disables the editing host and
      // does not by itself add the element to the tab order; only treat
      // presence/""/"true"/"plaintext-only" as focus-enabling.
      const ceVal = lower(trim(dom.getAttribute(el, 'contenteditable')));
      fallbackFocusable = ceVal !== 'false';
    } else {
      if (parseTabindex(dom.getAttribute(el, 'tabindex')) !== null) {
        fallbackFocusable = true; // tabindex makes it programmatically focusable
      }
    }

    // Use helper focusable if it says true; otherwise use fallback focusable.
    // This specifically prevents aria-hidden from suppressing "self focusable".
    const focusable =
      (helperInfo && helperInfo.focusable === true) || fallbackFocusable || isKeyboardScroller(el);
    if (!focusable) return false;

    // 2) exclude non-rendered / non-visible-by-style blockers
    // IMPORTANT: Do NOT exclude opacity-based invisibility; opacity:0 remains in-scope.
    return isRenderedForFocus(el);
  }

  // A scroll container whose content overflows and that holds nothing in
  // the tab order is a tab stop of its own in Chromium (130 and later) and
  // Firefox, so keyboard users can scroll it. Only where the page is laid
  // out: jsdom measures no overflow.
  const SCROLL_TAB_STOP_SELECTOR =
    'a[href], button, input, select, textarea, [tabindex], iframe, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"])';
  let layoutKnown = null;
  function hasLayout() {
    if (layoutKnown === null) {
      try {
        const probe = dom.documentElement(document);
        const r = probe && dom.getBoundingClientRect(probe);
        layoutKnown = !!r && (r.width > 0 || r.height > 0);
      } catch {
        layoutKnown = false;
      }
    }
    return layoutKnown;
  }
  function isKeyboardScroller(el) {
    if (!hasLayout() || dom.nodeType(el) !== 1) return false;
    try {
      const cs = helpers.computedStyle(el);
      if (!cs) return false;
      const sx = /^(auto|scroll)$/.test(String(cs.overflowX || ''));
      const sy = /^(auto|scroll)$/.test(String(cs.overflowY || ''));
      if (!sx && !sy) return false;
      const dx = sx ? Number(dom.get(el, 'scrollWidth')) - Number(dom.get(el, 'clientWidth')) : 0;
      const dy = sy ? Number(dom.get(el, 'scrollHeight')) - Number(dom.get(el, 'clientHeight')) : 0;
      if (!(dx > 0 || dy > 0)) return false;
      for (const d of dom.querySelectorAll(el, SCROLL_TAB_STOP_SELECTOR)) {
        const info = getFocusableInfo ? getFocusableInfo(d, ctx) : null;
        if (info && info.tabbable) return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function hasInertAncestor(el) {
    let cur = el;
    let guard = 0;
    while (cur && guard++ < 200) {
      try {
        if (
          dom.nodeType(cur) === 1 &&
          dom.get(cur, 'hasAttribute') &&
          dom.hasAttribute(cur, 'inert')
        )
          return true;
      } catch {
        // ignore
      }
      cur = composedParent(cur);
    }
    return false;
  }

  function isDisabledFormControl(el) {
    try {
      // :disabled also covers a control disabled by an ancestor
      // <fieldset disabled> (outside its first <legend>), which the
      // `disabled` IDL attribute does not reflect.
      if (typeof dom.get(el, 'matches') === 'function' && dom.matches(el, ':disabled')) return true;
    } catch {
      // ignore
    }
    try {
      // Covers button/input/select/textarea/option/optgroup/fieldset etc.
      if (typeof el.disabled === 'boolean' && el.disabled) return true;
    } catch {
      // ignore
    }
    try {
      const tag = lower(dom.tagName(el) || '');
      if (
        (tag === 'button' ||
          tag === 'input' ||
          tag === 'select' ||
          tag === 'textarea' ||
          tag === 'option' ||
          tag === 'optgroup') &&
        dom.get(el, 'hasAttribute') &&
        dom.hasAttribute(el, 'disabled')
      ) {
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }

  // 1) Find aria-hidden="true" roots, read as the ancestor walk below reads
  // them (any case, trimmed): browsers hide aria-hidden="TRUE" too, and a
  // page whose only roots were written that way was notApplicable.
  const isAriaHiddenTrue = (el) =>
    dom.get(el, 'getAttribute') && lower(dom.getAttribute(el, 'aria-hidden')) === 'true';
  const ariaHiddenRoots = qAll('[aria-hidden]').filter(isAriaHiddenTrue);
  // The query above leaves out hidden elements, a root with
  // visibility:hidden among them. But visibility is inherited, not
  // absolute: a descendant set to visibility:visible is drawn and takes
  // focus again, still inside the aria-hidden subtree. So when no rendered
  // root is found, roots hidden that way are looked for too; whether
  // anything under them can take focus is decided per element below.
  // Without a rendered root the rule stays notApplicable unless one of
  // them holds such an element.
  const sourceRoots =
    !ariaHiddenRoots.length && helpers && typeof helpers.queryAllSource === 'function'
      ? helpers.queryAllSource('[aria-hidden]').filter(isAriaHiddenTrue)
      : [];
  if (!ariaHiddenRoots.length && !sourceRoots.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // 2) Find focusable candidates once (performance) and bucket those inside aria-hidden.
  // Keep selector fairly small to avoid huge candidate sets while still covering the reference-engine cases.
  // a[*|href]: an SVG <a> may carry its link as xlink:href.
  // A copy: the list a query returns may be shared with other rules.
  const focusableCandidates = qAll(
    'a[*|href],area[href],button,input,select,textarea,summary,iframe,audio[controls],video[controls],[tabindex],[contenteditable]'
  ).slice();
  // A scroll container inside an aria-hidden root (or the root itself) can
  // be a tab stop too (isKeyboardScroller), though nothing in its markup
  // says so: looked for in those subtrees only, where the page is laid out.
  if (hasLayout()) {
    const seen = new Set(focusableCandidates);
    let budget = 5000;
    for (const hiddenRoot of ariaHiddenRoots.concat(sourceRoots)) {
      const els = [hiddenRoot].concat([...dom.querySelectorAll(hiddenRoot, '*')]);
      for (const el of els) {
        if (budget-- <= 0) break;
        if (seen.has(el)) continue;
        seen.add(el);
        if (isKeyboardScroller(el)) focusableCandidates.push(el);
      }
    }
  }

  const bucket = new Map(); // ariaHiddenRoot -> { rootEl, count, offenders: [], hints:Set, rootIsFocusable, probeCandidates: [] }
  const maxOffendersPerRoot = 5;
  const maxProbeCandidatesPerRoot = 3;

  for (let i = 0; i < focusableCandidates.length; i++) {
    const el = focusableCandidates[i];
    if (!el || !dom.get(el, 'getAttribute')) continue;

    // Cheap check first: a plain ancestor-attribute walk with no CSS
    // computation, vs. isActuallyFocusable's getComputedStyle-per-ancestor
    // cost. Both conditions are required (AND), so checking whichever is
    // cheaper first cannot change which elements end up in the bucket,
    // it only skips the expensive check for the (typically vast) majority
    // of focusable candidates that were never inside an aria-hidden root
    // in the first place. On pages with many focusable candidates and a
    // large stylesheet this is a big speedup, and a pure ordering change,
    // not a behavior change.
    const rootEl = closestAriaHiddenTrue(el);
    if (!rootEl) continue;

    if (!isActuallyFocusable(el)) continue;

    let entry = bucket.get(rootEl);
    if (!entry) {
      entry = {
        rootEl,
        count: 0,
        offenders: [],
        hints: new Set(),
        rootIsFocusable: false,
        probeCandidates: []
      };
      bucket.set(rootEl, entry);
    }
    entry.count += 1;
    if (entry.probeCandidates.length < maxProbeCandidatesPerRoot) entry.probeCandidates.push(el);

    // Capture a small, deterministic offender summary + visibility hints.
    if (entry.offenders.length < maxOffendersPerRoot) {
      let tag;
      let ti;
      let href;
      let type;

      try {
        tag = lower(dom.tagName(el) || '');
      } catch {
        tag = '';
      }
      try {
        ti = dom.getAttribute(el, 'tabindex');
      } catch {
        ti = null;
      }
      try {
        href = tag === 'a' || tag === 'area' ? trim(dom.getAttribute(el, 'href')) : null;
      } catch {
        href = null;
      }
      try {
        type = tag === 'input' ? lower(dom.getAttribute(el, 'type') || '') : null;
      } catch {
        type = null;
      }

      const hints = getVisibilityHints(el);
      for (const h of hints) entry.hints.add(h);

      // The element as the reader finds it in the markup, for the message
      // (helpers.describeMarkup): <a href="/promo"> "Read more".
      let description;
      try {
        description =
          typeof helpers.describeMarkup === 'function' ? helpers.describeMarkup(el) : '';
      } catch {
        description = '';
      }

      entry.offenders.push({
        tag: tag || null,
        tabindex: ti == null ? null : String(ti),
        href: href || null,
        type: type || null,
        visibilityHints: hints,
        ...(description ? { description, isRoot: el === rootEl } : {})
      });
    }
  }

  if (!bucket.size) {
    return {
      ruleId: rule.ruleId,
      outcome: ariaHiddenRoots.length ? 'pass' : 'notApplicable',
      severity: 'minor',
      occurrences: []
    };
  }

  // Ensure deterministic root focusability computation (done once per failing root).
  for (const [, entry] of bucket) {
    const el = entry.rootEl;
    entry.rootIsFocusable = isActuallyFocusable(el);
  }

  const modalCandidates = collectOpenModalCandidates();

  // The probe below focuses elements, and the page's own focus handlers can
  // react: a carousel moves aria-hidden to the slide that took focus. So
  // what each finding reports, its root's markup, selector and
  // eligibility, is read for every root first, as the page was found; the
  // per-run caches keep the markup and selector the engine adds later.
  const asFound = new Map();
  for (const [, entry] of bucket) {
    const el = entry.rootEl;
    try {
      if (helpers.getOuterHtmlSnippet) helpers.getOuterHtmlSnippet(el);
      if (helpers.buildSelector) helpers.buildSelector(el);
    } catch {}
    asFound.set(
      entry,
      getEligibilityInfo
        ? (() => {
            try {
              return getEligibilityInfo(el, ctx, { targetSet: 'acc' });
            } catch {
              return null;
            }
          })()
        : null
    );
  }

  // 3) Report one occurrence per aria-hidden root that contains focusable content.
  const failOccurrences = [];
  const uncertainOccurrences = [];
  for (const [, entry] of bucket) {
    const el = entry.rootEl;

    const eligInfo = asFound.get(entry);

    // stable visibility hint ordering
    const hintOrder = ['opacityZero', 'offscreen', 'clipped', 'zeroSizeOverflowHidden'];
    const hintsArr = [];
    for (const k of hintOrder) if (entry.hints.has(k)) hintsArr.push(k);

    const tagName = (() => {
      try {
        return lower(dom.tagName(el) || '');
      } catch {
        return '';
      }
    })();

    // Split counts deterministically
    const selfFocusable = !!entry.rootIsFocusable;
    const totalFocusable = entry.count;
    const descendantFocusable = selfFocusable ? Math.max(0, totalFocusable - 1) : totalFocusable;

    const summaryKey = selfFocusable
      ? descendantFocusable > 0
        ? 'ariaHidden_focus_summary_fail_self_and_desc'
        : 'ariaHidden_focus_summary_fail_self'
      : 'ariaHidden_focus_summary_fail_desc';

    const reasonCode = selfFocusable
      ? descendantFocusable > 0
        ? 'ariaHiddenSelfAndDescendantsFocusable'
        : 'ariaHiddenSelfFocusable'
      : 'ariaHiddenContainsFocusable';

    // The first focusable element inside, named in the summary so the
    // reader need not search a large hidden section for it.
    const firstInside = entry.offenders.find((o) => o.description && !o.isRoot);
    const named = !selfFocusable && !!firstInside;
    const moreCount = Math.max(0, totalFocusable - 1);
    let namedSummaryKey = '';
    let namedSummary = '';
    if (named) {
      namedSummaryKey =
        moreCount > 0
          ? 'ariaHidden_focus_summary_fail_desc_named'
          : 'ariaHidden_focus_summary_fail_desc_one';
      namedSummary =
        moreCount > 0
          ? `This aria-hidden <${tagName}> contains ${firstInside.description} and ${moreCount} more focusable element(s): keyboard users can reach them, but screen readers don't announce them.`
          : `This aria-hidden <${tagName}> contains a focusable element, ${firstInside.description}: keyboard users can reach it, but screen readers don't announce it.`;
    }

    // A focusable aria-hidden element itself, named as the reader finds it
    // in the markup.
    const rootOffender = entry.offenders.find((o) => o.description && o.isRoot);
    const selfNamed = selfFocusable && !!rootOffender;
    if (selfNamed) {
      namedSummaryKey =
        descendantFocusable > 0
          ? 'ariaHidden_focus_summary_fail_self_and_desc_named'
          : 'ariaHidden_focus_summary_fail_self_named';
      namedSummary =
        descendantFocusable > 0
          ? `This aria-hidden ${rootOffender.description} can take keyboard focus and contains ${descendantFocusable} more focusable element(s), none of which screen readers announce.`
          : `This aria-hidden ${rootOffender.description} can take keyboard focus, but screen readers don't announce it.`;
    }

    // A focusable element made invisible with opacity: 0 still takes focus:
    // the hint says so, as the reader may not find it on screen.
    const invisible = entry.offenders.find(
      (o) => o.description && (o.visibilityHints || []).indexOf('opacityZero') !== -1
    );

    const summaryText = selfFocusable
      ? descendantFocusable > 0
        ? `This aria-hidden <${tagName}> can take keyboard focus and contains ${descendantFocusable} more focusable element(s), none of which screen readers announce.`
        : `This aria-hidden <${tagName}> can take keyboard focus, but screen readers don't announce it.`
      : `This aria-hidden <${tagName}> contains ${totalFocusable} focusable element(s): keyboard users can reach them, but screen readers don't announce them.`;

    // A modal takes precedence over the redirect probe; skip the probe when a
    // modal already explains the background.
    const modalOpenOutside = modalCandidates.length
      ? hasSeparateOpenModal(el, modalCandidates)
      : false;

    const runtimeProbe = modalOpenOutside ? null : probeImmediateFocusRedirect(entry);
    const downgradedByRedirect = !!(runtimeProbe && runtimeProbe.redirected);
    const downgradedByModal = modalOpenOutside;
    const downgradedToCantTell = downgradedByModal || downgradedByRedirect;

    const cantTellRedirectSummary = `This aria-hidden <${tagName}> took focus, but focus moved straight on to another element, as a focus trap's sentinel does.`;
    const cantTellModalSummary = `This aria-hidden <${tagName}> contains ${totalFocusable} focusable element(s) while a modal dialog is open. They are fine if the dialog keeps focus inside it; check that focus can't reach them.`;

    let occSummary;
    let occHint;
    let occSummaryKey;
    let occHintKey;
    let occReasonCode;

    if (downgradedByModal) {
      occSummary = firstInside
        ? moreCount > 0
          ? `This aria-hidden <${tagName}> contains ${firstInside.description} and ${moreCount} more focusable element(s) while a modal dialog is open. They are fine if the dialog keeps focus inside it; check that focus can't reach them.`
          : `This aria-hidden <${tagName}> contains a focusable element, ${firstInside.description}, while a modal dialog is open. It is fine if the dialog keeps focus inside it; check that focus can't reach it.`
        : cantTellModalSummary;
      occHint =
        'Making the background inert, or opening a native <dialog> with showModal(), takes it out of the tab order. Then check that keyboard focus stays inside the dialog.';
      occSummaryKey = firstInside
        ? moreCount > 0
          ? 'ariaHidden_focus_summary_cantTell_modal_named'
          : 'ariaHidden_focus_summary_cantTell_modal_one'
        : 'ariaHidden_focus_summary_cantTell_modal';
      occHintKey = 'ariaHidden_focus_hint_cantTell_modal';
      occReasonCode = 'ariaHiddenFocusable_modalOpen_needsReview';
    } else if (downgradedByRedirect) {
      occSummary = cantTellRedirectSummary;
      occHint =
        'Check that this is a deliberate focus handoff, and that keyboard focus never stays on the hidden element.';
      occSummaryKey = 'ariaHidden_focus_summary_cantTell_redirect';
      occHintKey = 'ariaHidden_focus_hint_cantTell_redirect';
      occReasonCode = 'ariaHiddenFocusable_runtimeRedirect_needsReview';
    } else {
      occSummary = named || selfNamed ? namedSummary : summaryText;
      occHint = invisible
        ? `${invisible.description} is invisible (opacity: 0) but still takes focus, so keyboard focus lands on something no one can see. Remove aria-hidden, or take these elements out of the tab order (the inert attribute does this for a whole section).`
        : 'Remove aria-hidden, or take these elements out of the tab order (the inert attribute does this for a whole section), so nothing keyboard users can reach is hidden from screen readers.';
      occSummaryKey = named || selfNamed ? namedSummaryKey : summaryKey;
      occHintKey = invisible ? 'ariaHidden_focus_hint_fail_opacity' : 'ariaHidden_focus_hint_fail';
      occReasonCode = reasonCode;
    }

    const baseOccurrence = {
      summary: occSummary,
      hint: occHint,
      occurrenceOutcome: downgradedToCantTell ? 'cantTell' : 'fail',
      i18n: {
        summaryKey: occSummaryKey,
        hintKey: occHintKey,
        params: {
          element: tagName,
          focusableCount: String(totalFocusable),
          descendantFocusableCount: String(descendantFocusable),
          ...(firstInside ? { first: firstInside.description, moreCount: String(moreCount) } : {}),
          ...(selfNamed ? { self: rootOffender.description } : {}),
          ...(invisible && !downgradedToCantTell ? { invisible: invisible.description } : {}),
          redirectedToTag:
            runtimeProbe && runtimeProbe.redirectedToTag ? runtimeProbe.redirectedToTag : '',
          redirectedToId:
            runtimeProbe && runtimeProbe.redirectedToId ? runtimeProbe.redirectedToId : ''
        }
      },
      data: {
        details: {
          reasonCode: occReasonCode,
          metrics: {
            focusableTotal: totalFocusable,
            focusableDescendants: descendantFocusable,
            rootIsFocusable: selfFocusable,
            offendersCaptured: entry.offenders.length,
            visibilityHints: hintsArr.slice(0),
            modalOpen: !!downgradedByModal
          },
          runtimeProbe: runtimeProbe || null,
          offenders: entry.offenders.slice(0)
        },
        visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
      }
    };

    const occurrence = reportOccurrence
      ? reportOccurrence(el, baseOccurrence)
      : { __node: el, selector: '', html: '', ...baseOccurrence };

    if (downgradedToCantTell) uncertainOccurrences.push(occurrence);
    else failOccurrences.push(occurrence);
  }

  // See helpers.resolveTieredOutcome's own header comment (src/core/dom-helpers.js):
  // a fail-tier finding never silently discards cantTell-tier findings from
  // the same run, both are returned together when the outcome is 'fail'.
  const resolved = helpers.resolveTieredOutcome(
    failOccurrences,
    uncertainOccurrences,
    rule.defaultSeverity || 'serious'
  );
  return { ruleId: rule.ruleId, ...resolved };
}

module.exports = { id, meta, runInPage };
