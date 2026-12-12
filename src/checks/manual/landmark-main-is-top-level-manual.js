/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check landmark-main-is-top-level
 * @atomic true
 * @summary The main landmark must not be nested inside another landmark
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies whenever the page contains at least one main landmark
 *   (explicit role="main", or an implicit <main> element).
 *   A custom element whose ElementInternals give it a landmark role
 *   (this.attachInternals().role), with no role attribute naming another, is
 *   a landmark as a native element with that role is.
 * @expectation
 *   No main landmark has an ancestor that is itself any landmark region.
 *   A main region nested inside another landmark is not a top-level,
 *   whole-page main content area and confuses landmark-based navigation
 *   for assistive technology users.
 * @reports
 *   - `ancestorRole`, `ancestorElement`: the landmark it is nested in, its
 *     role and the element, as the message names it.
 * @reason-codes
 *   - `LANDMARK_MAIN_NOT_TOP_LEVEL` (cantTell): a main landmark sits inside
 *     another landmark instead of at the top level of the page.
 *     It leans fail: the page states it.
 *     Basis: WAI-ARIA 1.2 main role (best practice); HTML-AAM main element.
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent (this rule mirrors
 *   its structure with main in place of banner/header).
 * - Unlike landmark-banner-is-top-level/landmark-contentinfo-is-top-level
 *   (see that file's header comment), candidate selection here doesn't
 *   need to be unconditional: `<main>`'s implicit role is unconditional
 *   per HTML-AAM. Unlike `<header>`/`<footer>`, nesting never suppresses
 *   it, so a `<main>` candidate is never subject to
 *   the self-defeating candidate-selection problem those two rules guard
 *   against.
 */

const id = 'landmark-main-is-top-level';

const meta = {
  title: 'Main landmark must be top-level',
  description:
    'Checks that the main landmark (role="main" or <main>) is not nested inside another landmark region.',
  i18n: {
    titleKey: 'landmarkMainIsTopLevel_title',
    descriptionKey: 'landmarkMainIsTopLevel_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'landmarks', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'minor',
  severities: [
    {
      severity: 'minor',
      key: 'nested',
      when: 'The main landmark is inside another landmark.',
      why: 'Screen reader users can still jump to the main content; it is only listed in an unexpected place.',
      i18n: {
        whenKey: 'landmarkMainIsTopLevel_severity_nested_when',
        whyKey: 'landmarkMainIsTopLevel_severity_nested_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {}
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { root, helpers, rule } = ctx;

  // The nearest ancestor landmark, or null.
  function landmarkAncestorOf(el) {
    const scopeRoots = Array.isArray(root) ? root : root ? [root] : [];
    let p = dom.parentElement(el);
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (let steps = 0; p && steps < 100000; steps++) {
      if (helpers.getLandmarkRole(p, ctx)) return p;
      // Don't climb past the scanned scope -- see aria-helpers.js's
      // hasLandmarkScopingAncestor for the same fix and rationale.
      if (scopeRoots.includes(p)) break;
      p = dom.parentElement(p);
    }
    return null;
  }

  // queryAllSmart is shadow-DOM-aware, so a landmark a third-party widget
  // renders inside a shadow root counts too.
  let nodes;
  try {
    nodes = helpers.queryAllSmart(helpers.landmarkCandidateSelector, { internalsRoles: true });
  } catch {
    nodes = [];
  }

  const mains = [];
  const seen = new Set();
  for (const el of nodes) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (helpers.getLandmarkRole(el, ctx) !== 'main') continue;

    // An aria-hidden main candidate is removed from the accessibility
    // tree entirely -- it isn't part of the landmark structure assistive
    // technology users navigate at all, so it shouldn't be flagged as
    // "nested inside another landmark" (there's no real landmark there to
    // begin with, from AT's perspective). queryAllSmart's default hidden-
    // content policy only excludes "hard" CSS-based hiding (display:none,
    // etc.), not the softer aria-hidden exclusion, so this needs its own
    // check.
    if (helpers && typeof helpers.isAccTreeEligible === 'function') {
      const elig = (() => {
        try {
          return helpers.isAccTreeEligible(el, ctx);
        } catch {
          return { eligible: true, reasons: [] };
        }
      })();
      if (elig && elig.eligible === false) continue;
    }

    mains.push(el);
  }

  if (mains.length === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  for (const el of mains) {
    const ancestorEl = landmarkAncestorOf(el);
    if (!ancestorEl) continue;
    const ancestorRole = helpers.getLandmarkRole(ancestorEl, ctx);
    const ancestor = helpers.describeElement(ancestorEl, { role: true });

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: `This main landmark is nested inside the ${ancestorRole} landmark ${ancestor}.`,
        hint: 'Move the main landmark (<main> or role="main") out of the other landmark; main belongs at the top level of the page.',
        i18n: {
          summaryKey: 'landmarkMainIsTopLevel_summary_cantTell_inside',
          hintKey: 'landmarkMainIsTopLevel_hint_cantTell',
          params: { ancestorRole, ancestor }
        },
        lean: {
          toward: 'fail',
          why: 'The main landmark sits inside another landmark.',
          signals: [{ signal: 'landmark-ancestor', value: true }],
          i18n: { whyKey: 'landmarkMainIsTopLevel_lean_why' }
        },
        data: {
          details: {
            reasonCode: 'LANDMARK_MAIN_NOT_TOP_LEVEL',
            ancestorRole,
            ancestorElement: ancestor
          }
        }
      })
    );
  }

  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'minor',
      occurrences
    };
  }
  // A pass is a claim about the whole page, and a scoped scan saw only part
  // of it (RULE_AUTHORING.md §11.2); what it found inside the scope stands.
  return {
    ruleId: rule.ruleId,
    outcome: helpers.isWholeDocumentScope() ? 'pass' : 'notApplicable',
    severity: 'minor',
    occurrences: []
  };
}

module.exports = { id, meta, runInPage };
