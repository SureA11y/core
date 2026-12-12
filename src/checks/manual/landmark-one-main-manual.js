/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check landmark-one-main
 * @atomic true
 * @summary The page should have a main landmark
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applicable to any HTML document with a <body> element that is a page
 *   of its own (a document shown in a frame is not):
 *   "does the page have a main landmark" is a whole-page concern,
 *   matching bypass-blocks-present's pattern of evaluating the
 *   document directly.
 *   Not while a modal dialog is open: the rest of the page is inert then,
 *   so the scan sees the dialog, not the page.
 *   A custom element whose ElementInternals give it a landmark role
 *   (this.attachInternals().role), with no role attribute naming another, is
 *   a landmark as a native element with that role is.
 * @expectation
 *   At least one main landmark (role="main" or <main>), exposed to
 *   assistive technology, exists on the page. A page with none gives
 *   AT users no landmark to jump straight to for the primary content.
 * @reason-codes
 *   - `LANDMARK_MAIN_MISSING` (cantTell): the page exposes no main landmark
 *     to assistive technology.
 *     It leans fail: the page states it.
 *     Basis: WAI-ARIA 1.2 main role (best practice).
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent.
 * - Presence-only: a plain descendant-exists test. It does NOT flag more
 *   than one main. "More than one main" is a separate rule,
 *   `landmark-no-duplicate-main`, already implemented and not
 *   duplicated here, since a page can legitimately have two visible `<main>`
 *   elements, which is out of scope for "does a main landmark exist," not
 *   a violation this rule should report.
 * - Filters candidates through `isAccTreeEligible` (hidden/aria-hidden/
 *   display:none/inert elements don't count as "a main landmark exists"),
 *   matching `landmark-no-duplicate-main`'s own precedent.
 */

const id = 'landmark-one-main';

const meta = {
  title: 'Page should have a main landmark',
  description: 'Checks that the page has at least one main landmark (role="main" or <main>).',
  i18n: {
    titleKey: 'landmarkOneMain_title',
    descriptionKey: 'landmarkOneMain_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'landmarks', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'minor',
  severities: [
    {
      severity: 'minor',
      key: 'mainMissing',
      when: 'The page exposes no main landmark.',
      why: "Screen reader users can't jump to the main content by landmark, but can still reach it by its headings or by reading on.",
      i18n: {
        whenKey: 'landmarkOneMain_severity_mainMissing_when',
        whyKey: 'landmarkOneMain_severity_mainMissing_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {}
};

// This check is inherently whole-document (does the PAGE have this
// property?), not evaluable per-subtree -- notApplicable when contextSelector
// scoped this run narrower than the whole document, or when
// engineOptions.fragment:true was set (see helpers.isWholeDocumentScope).
//
// Also notApplicable while a modal dialog is open: the rest of the page is
// inert then, so the scan saw the dialog, not the page's structure.
// A document shown in a frame is no page of its own: the page's main landmark is the top document's.
function applicability(ctx) {
  const { helpers } = ctx;
  if (helpers.isTopLevelDocument && !helpers.isTopLevelDocument()) return false;
  if (helpers.isWholeDocumentScope && !helpers.isWholeDocumentScope()) return false;
  return !(helpers.isModalDialogOpen && helpers.isModalDialogOpen());
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  const body = document && dom.body(document) ? dom.body(document) : null;
  if (!body) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const isAccTreeEligible =
    helpers && typeof helpers.isAccTreeEligible === 'function' ? helpers.isAccTreeEligible : null;

  function isExposedToAt(el) {
    if (!isAccTreeEligible) return true;
    try {
      const r = isAccTreeEligible(el, ctx);
      if (typeof r === 'boolean') return r;
      return !!(r && r.eligible);
    } catch {
      return true;
    }
  }

  // queryAllSmart is shadow-DOM-aware, so a <main> a third-party widget
  // renders inside a shadow root counts too.
  let nodes;
  try {
    // An excluded area is still part of the page (excludeSelectors): a main
    // landmark in it is the page's main.
    nodes = helpers.queryAllSmart('main, [role]', { internalsRoles: true, excluded: true });
  } catch {
    nodes = [];
  }

  let hasMain = false;
  const seen = new Set();
  for (const el of nodes) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (helpers.getLandmarkRole(el, ctx) !== 'main') continue;
    if (!isExposedToAt(el)) continue;
    hasMain = true;
    break;
  }

  if (hasMain) {
    return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
  }

  // A main landmark in the markup that is hidden (an app root left
  // aria-hidden after a dialog closed): adding a second one would not help.
  function hiddenMain() {
    let all;
    try {
      all =
        typeof helpers.queryAllDeep === 'function'
          ? helpers.queryAllDeep('main, [role]')
          : dom.querySelectorAll(document, 'main, [role]');
    } catch {
      all = [];
    }
    for (const el of all) {
      if (!el || helpers.getLandmarkRole(el, ctx) !== 'main') continue;
      const tag = dom.tagName(el).toLowerCase();
      const described = helpers.describeElement(el);
      const main = tag === 'main' || described !== `<${tag}>` ? described : `<${tag} role="main">`;
      const cause = typeof helpers.hiddenCause === 'function' ? helpers.hiddenCause(el) : null;
      if (!cause) {
        return {
          summary: `This page's main landmark ${main} is hidden from screen readers, so the page has no main landmark they can reach.`,
          summaryKey: 'landmarkOneMain_summary_cantTell_hidden',
          params: { main },
          detail: { main }
        };
      }
      if (cause.element === el) {
        return {
          summary: `This page's main landmark ${main} is hidden from screen readers by ${cause.hiddenBy}, so the page has no main landmark they can reach.`,
          summaryKey: 'landmarkOneMain_summary_cantTell_hiddenOwn',
          params: { main, hiddenBy: cause.hiddenBy },
          detail: { main, hiddenBy: cause.hiddenBy }
        };
      }
      const ancestor = helpers.describeElement(cause.element);
      return {
        summary: `This page's main landmark ${main} is hidden from screen readers by ${cause.hiddenBy} on its ancestor ${ancestor}, so the page has no main landmark they can reach.`,
        summaryKey: 'landmarkOneMain_summary_cantTell_hiddenAncestor',
        params: { main, hiddenBy: cause.hiddenBy, ancestor },
        detail: { main, hiddenBy: cause.hiddenBy, hiddenByElement: ancestor }
      };
    }
    return null;
  }
  const hidden = hiddenMain();

  return {
    ruleId: rule.ruleId,
    outcome: 'cantTell',
    severity: rule.defaultSeverity || 'minor',
    occurrences: [
      helpers.reportOccurrence(body, {
        summary: hidden ? hidden.summary : 'This page has no main landmark.',
        hint: hidden
          ? 'Let screen readers reach the main landmark: remove what hides it (aria-hidden, inert or display: none on it or a container), unless a dialog is open. Adding a second main landmark would not help.'
          : 'Add a main landmark (<main> or role="main") around the page\'s primary content.',
        i18n: {
          summaryKey: hidden ? hidden.summaryKey : 'landmarkOneMain_summary_cantTell_missing',
          hintKey: hidden
            ? 'landmarkOneMain_hint_cantTell_hidden'
            : 'landmarkOneMain_hint_cantTell_missing',
          params: hidden ? hidden.params : {}
        },
        lean: {
          toward: 'fail',
          why: hidden
            ? "The page's main landmark is hidden from screen readers."
            : 'The page has no main landmark.',
          signals: [{ signal: 'main-landmark-absent', value: true }],
          i18n: { whyKey: hidden ? 'landmarkOneMain_lean_why_hidden' : 'landmarkOneMain_lean_why' }
        },
        data: {
          details: {
            reasonCode: 'LANDMARK_MAIN_MISSING',
            ...(hidden ? { hiddenMain: hidden.detail } : {})
          }
        }
      })
    ]
  };
}

module.exports = { id, meta, runInPage, applicability };
