/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check aria-expanded-state-mismatch
 * @atomic true
 * @summary aria-expanded should match whether the content it controls is shown
 * @standard WCAG 2.2
 * @sc 4.1.2
 * @applicability
 *   Elements the page shows with `aria-expanded="true"` or
 *   `aria-expanded="false"` and an `aria-controls` that names at least one
 *   element in the same tree. Left out:
 *   - a combobox, whose `aria-controls` names its popup, often kept in the
 *     page while it is collapsed;
 *   - controlled elements that contain the element itself (a tree item
 *     naming its own group's parent).
 * @expectation
 *   `aria-expanded` tells assistive technology whether the content the
 *   element controls is shown. When it says the opposite of what the page
 *   shows, a screen reader user is told a panel is closed while it is open,
 *   or the other way round.
 *   - `aria-expanded="false"`, and every element `aria-controls` names is
 *     shown: cantTell (`EXPANDED_FALSE_CONTROLLED_SHOWN`).
 *   - `aria-expanded="true"`, and every element `aria-controls` names is
 *     hidden: cantTell (`EXPANDED_TRUE_CONTROLLED_HIDDEN`).
 *   - Otherwise: pass.
 *
 *   An element counts as hidden when it is out of the accessibility tree:
 *   `display: none`, `visibility: hidden`, `hidden`, a closed `<details>`,
 *   `content-visibility: hidden`, `inert` or `aria-hidden="true"` on it or
 *   an ancestor, and, in a browser, a box of its own collapsed to no height
 *   or width with its overflow clipped (an accordion panel animated with
 *   `height: 0`). A panel collapsed some other way (a transform, an
 *   ancestor's height) counts as shown, and the content a control expands may stay
 *   in view while collapsed (a paragraph cut to two lines by
 *   `line-clamp`), which is why a finding is a question.
 * @reports
 *   - `ariaExpanded`: `true` or `false`, as the attribute says.
 *   - `controlledCount`: how many elements `aria-controls` names that were
 *     compared.
 *   - `controlled`: each of them, `{ element }` (`#menu`), and for hidden
 *     content what hides it, `hiddenBy` (`display: none`, `hidden`,
 *     `aria-hidden="true"`...) with `hiddenByElement` when an ancestor
 *     carries it.
 * @reason-codes
 *   - `EXPANDED_FALSE_CONTROLLED_SHOWN` (cantTell): an element says
 *     aria-expanded="false" while every element its aria-controls names is
 *     shown.
 *     It leans fail when the element is not visually hidden and each element
 *     it controls is shown in full: not clamped, cut by a max-height, moved by
 *     a transform, visually hidden or, in a browser, off screen to the side.
 *     Basis: WAI-ARIA 1.2 aria-expanded; WCAG 4.1.2 (not settled).
 *   - `EXPANDED_TRUE_CONTROLLED_HIDDEN` (cantTell): an element says
 *     aria-expanded="true" while every element its aria-controls names is
 *     hidden.
 *     It leans fail when each element it controls is not displayed at all
 *     (display: none or the hidden attribute), which no animation is midway
 *     through.
 *     Basis: WAI-ARIA 1.2 aria-expanded; WCAG 4.1.2 (not settled).
 * @implementation-notes
 * - ARIA 1.2: `aria-expanded` "indicates if a grouping element owned or
 *   controlled by this element is expanded or collapsed". WCAG 4.1.2 asks
 *   that states be programmatically determinable; a state that contradicts
 *   what is shown fails that in effect, but static markup may catch a
 *   panel mid-transition or a script that hasn't run yet, so the rule is
 *   manual.
 * - Visibility is the engine's accessibility-tree eligibility, cached per
 *   run, and read the same way under `includeHiddenElements`. Only the
 *   controlled elements' own boxes are measured, and only when the page
 *   has a layout, probed once per run.
 * - Other values (`undefined`, a typo) are aria-valid-attr-value's.
 */

const id = 'aria-expanded-state-mismatch';

const meta = {
  title: 'aria-expanded should match whether the controlled content is shown',
  description:
    'Flags an element whose aria-expanded value disagrees with whether the elements its aria-controls names are shown, for manual review.',
  i18n: {
    titleKey: 'ariaExpandedStateMismatch_title',
    descriptionKey: 'ariaExpandedStateMismatch_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag412', 'aria', 'structure', 'atomic', 'manual'],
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
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'stateMismatch',
      when: 'aria-expanded says the opposite of whether the content it controls is shown.',
      why: 'A screen reader user is told the content is open when it is not, or closed when it is, and has to look for it, though it can still be reached.',
      i18n: {
        whenKey: 'ariaExpandedStateMismatch_severity_stateMismatch_when',
        whyKey: 'ariaExpandedStateMismatch_severity_stateMismatch_why'
      }
    }
  ],
  category: 'robust',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: { facetsBySc: { '4.1.2': ['aria-expanded-state-mismatch'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  function trim(v) {
    return (v == null ? '' : String(v)).trim();
  }
  // Whether the page has a layout to measure (not jsdom), probed once.
  let layout = null;
  function hasLayout() {
    if (layout === null) {
      try {
        const r = dom.getBoundingClientRect(dom.documentElement(document));
        layout = !!r && (r.width > 0 || r.height > 0);
      } catch {
        layout = false;
      }
    }
    return layout;
  }
  // A box collapsed to no height or no width that clips its overflow, as
  // an accordion panel animated with height: 0 is: its clip rect, the
  // padding box or out to its overflow-clip-margin (helpers.overflowClipOutset),
  // has no size on that axis. An inline panel clips nothing, though its
  // computed overflow reads hidden and its client size is always 0. A panel
  // of no height with overflow: clip and a 20px clip margin still shows a
  // line.
  function isCollapsedBox(el) {
    if (!hasLayout()) return false;
    try {
      const cs = helpers.computedStyle(el);
      const axes = helpers.overflowClipAxes(el, cs);
      if (!axes) return false;
      // The clip rect's size, untransformed as the client size is: the
      // padding box, plus the borders, plus where the clip edge lies from
      // the border box (helpers.overflowClipOutset, negative by the border
      // where no margin shows).
      const o =
        typeof helpers.overflowClipOutset === 'function'
          ? helpers.overflowClipOutset(el, cs)
          : null;
      const px = (v) => Number.parseFloat(v) || 0;
      const h = o
        ? (Number(dom.get(el, 'clientHeight')) || 0) +
          px(cs.borderTopWidth) +
          px(cs.borderBottomWidth) +
          o.t +
          o.b
        : Number(dom.get(el, 'clientHeight')) || 0;
      const w = o
        ? (Number(dom.get(el, 'clientWidth')) || 0) +
          px(cs.borderLeftWidth) +
          px(cs.borderRightWidth) +
          o.l +
          o.r
        : Number(dom.get(el, 'clientWidth')) || 0;
      if (axes.y && h <= 0) return true;
      if (axes.x && w <= 0) return true;
    } catch {}
    return false;
  }
  // content-visibility: hidden on the panel itself keeps its box and skips
  // its contents, so nothing in it is shown; an inline or display: contents
  // box can't take it.
  function skipsContents(el) {
    try {
      const cs = helpers.computedStyle(el);
      const display = String((cs && cs.display) || '');
      return (
        !!cs && cs.contentVisibility === 'hidden' && display !== 'inline' && display !== 'contents'
      );
    } catch {
      return false;
    }
  }
  function isHidden(el) {
    try {
      const info = helpers.isAccTreeEligible(el);
      if (info && info.eligible === false) return true;
    } catch {}
    return skipsContents(el) || isCollapsedBox(el);
  }

  // Whether a panel is shown in full: not cut to a few lines by line-clamp
  // or a max-height that clips, not moved by a transform, not visually
  // hidden and, where the page has a layout, drawn with an area and not
  // off screen to the side (an off-canvas drawer).
  function shownInFull(ref) {
    try {
      const cs = helpers.computedStyle(ref) || {};
      const clamp = String(cs.webkitLineClamp || cs.lineClamp || cs['-webkit-line-clamp'] || '');
      if (clamp && clamp !== 'none') return false;
      // Neither max-height nor overflow applies to an inline panel.
      const maxHeight = String(cs.maxHeight || '');
      const axes = helpers.overflowClipAxes(ref, cs);
      if (maxHeight && maxHeight !== 'none' && axes && axes.y) return false;
      const transform = String(cs.transform || '');
      if (transform && transform !== 'none') return false;
      if (typeof helpers.isVisuallyHidden === 'function' && helpers.isVisuallyHidden(ref))
        return false;
      if (hasLayout()) {
        const r = dom.getBoundingClientRect(ref);
        const win = dom.defaultView(document);
        const width = win ? Number(win.innerWidth) : 0;
        if (!r || r.width <= 0 || r.height <= 0) return false;
        if (r.right <= 0 || (width > 0 && r.left >= width)) return false;
      }
      return true;
    } catch {
      return false;
    }
  }
  function toggleVisible(el) {
    try {
      return !(typeof helpers.isVisuallyHidden === 'function' && helpers.isVisuallyHidden(el));
    } catch {
      return false;
    }
  }
  // Whether a panel is not displayed at all: display: none or the hidden
  // attribute, on it or above it.
  function notDisplayed(ref) {
    try {
      const info = helpers.isAccTreeEligible(ref);
      const reasons = info && info.eligible === false ? info.reasons || [] : [];
      return reasons.includes('displayNone') || reasons.includes('hiddenAttr');
    } catch {
      return false;
    }
  }

  // Which way a contradiction between aria-expanded and the panels points.
  function leanFor(el, collapsed, refs) {
    if (collapsed) {
      if (!toggleVisible(el) || !refs.every(shownInFull)) return null;
      return {
        toward: 'fail',
        why: 'The content it controls is shown in full, not clipped or moved away, while the element says it is collapsed.',
        signals: [
          { signal: 'controlled-all-shown', value: true },
          { signal: 'panel-clamped', value: false },
          { signal: 'controller-visible', value: true }
        ],
        caution: 'The content may be a preview the element expands further.',
        i18n: {
          whyKey: 'ariaExpandedStateMismatch_lean_why_collapsedShown',
          cautionKey: 'ariaExpandedStateMismatch_lean_caution_collapsedShown'
        }
      };
    }
    if (!refs.every(notDisplayed)) return null;
    return {
      toward: 'fail',
      why: 'The content it controls is not displayed at all (display: none or the hidden attribute), while the element says it is expanded.',
      signals: [{ signal: 'hidden-by-display', value: true }],
      caution: 'A script may be about to show the content.',
      i18n: {
        whyKey: 'ariaExpandedStateMismatch_lean_why_expandedHidden',
        cautionKey: 'ariaExpandedStateMismatch_lean_caution_expandedHidden'
      }
    };
  }

  const occurrences = [];
  let applicableCount = 0;

  for (const el of helpers.queryAllSmart('[aria-expanded][aria-controls]')) {
    if (!el) continue;
    const expanded = trim(dom.getAttribute(el, 'aria-expanded')).toLowerCase();
    if (expanded !== 'true' && expanded !== 'false') continue;

    let role = '';
    try {
      role = trim(helpers.aria.getAuthorRole(el)).toLowerCase();
    } catch {}
    if (role === 'combobox') continue;

    // Ids, or element references set from script (ariaControlsElements).
    const refs = helpers
      .getRefElements(el, 'aria-controls', ctx)
      .filter((ref) => ref !== el && !dom.contains(ref, el));
    if (!refs.length) continue;
    applicableCount += 1;

    const hiddenCount = refs.filter(isHidden).length;
    let reasonCode = null;
    if (expanded === 'false' && hiddenCount === 0) reasonCode = 'EXPANDED_FALSE_CONTROLLED_SHOWN';
    else if (expanded === 'true' && hiddenCount === refs.length)
      reasonCode = 'EXPANDED_TRUE_CONTROLLED_HIDDEN';
    if (!reasonCode) continue;

    let eligInfo = null;
    try {
      eligInfo = helpers.getEligibilityInfo(el, ctx, { targetSet: 'acc' });
    } catch {}

    const collapsed = expanded === 'false';
    const lean = leanFor(el, collapsed, refs);
    // The controlled elements, named, and for hidden ones what hides them.
    const refName = (r) => {
      const rid = trim(dom.getAttribute(r, 'id'));
      return rid ? `#${rid}` : helpers.describeElement(r);
    };
    const controlledInfo = refs.map((r) => {
      const cause =
        collapsed || typeof helpers.hiddenCause !== 'function' ? null : helpers.hiddenCause(r);
      return {
        element: refName(r),
        ...(cause ? { hiddenBy: cause.hiddenBy } : {}),
        ...(cause && cause.element !== r
          ? { hiddenByElement: helpers.describeElement(cause.element) }
          : {})
      };
    });
    const listed = controlledInfo.slice(0, 3);
    const more = controlledInfo.length > 3 ? ', …' : '';
    const controlled = listed.map((c) => c.element).join(', ') + more;
    const causes =
      listed.map((c) => (c.hiddenBy ? `${c.element} (${c.hiddenBy})` : c.element)).join(', ') +
      more;
    // One panel hidden by an ancestor: the message names the ancestor, which
    // the panel's own markup does not show.
    const byAncestor =
      !collapsed && controlledInfo.length === 1 && controlledInfo[0].hiddenByElement
        ? controlledInfo[0]
        : null;
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: collapsed
          ? `aria-expanded="false" says the content it controls (${controlled}) is collapsed, but it is shown.`
          : byAncestor
            ? `aria-expanded="true" says the content it controls (${controlled}) is expanded, but its ancestor ${byAncestor.hiddenByElement} hides it with ${byAncestor.hiddenBy}.`
            : `aria-expanded="true" says the content it controls is expanded, but it is hidden: ${causes}.`,
        hint: collapsed
          ? 'Check whether the content is open; if it is, set aria-expanded="true", or hide the content while collapsed.'
          : 'Check whether the content is open; if it is not, set aria-expanded="false", or show the content while expanded.',
        i18n: {
          summaryKey: collapsed
            ? 'ariaExpandedStateMismatch_summary_cantTell_collapsedShownNamed'
            : byAncestor
              ? 'ariaExpandedStateMismatch_summary_cantTell_expandedHiddenByAncestor'
              : 'ariaExpandedStateMismatch_summary_cantTell_expandedHiddenNamed',
          hintKey: collapsed
            ? 'ariaExpandedStateMismatch_hint_cantTell_collapsedShown'
            : 'ariaExpandedStateMismatch_hint_cantTell_expandedHidden',
          params: {
            controlled,
            causes,
            ...(byAncestor
              ? { ancestor: byAncestor.hiddenByElement, hiddenBy: byAncestor.hiddenBy }
              : {})
          }
        },
        ...(lean ? { lean } : {}),
        data: {
          details: {
            reasonCode,
            ariaExpanded: expanded,
            controlledCount: refs.length,
            controlled: controlledInfo
          },
          visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
