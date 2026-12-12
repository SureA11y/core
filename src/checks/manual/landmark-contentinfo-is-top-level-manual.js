/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check landmark-contentinfo-is-top-level
 * @atomic true
 * @summary The contentinfo landmark must not be nested inside another landmark
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies whenever the page contains at least one contentinfo
 *   candidate: explicit role="contentinfo", OR a <footer> with NO role
 *   attribute at all, regardless of nesting.
 *   A custom element whose ElementInternals give it a landmark role
 *   (this.attachInternals().role), with no role attribute naming another, is
 *   a landmark as a native element with that role is.
 * @expectation
 *   No contentinfo candidate has an ancestor that is itself any landmark
 *   region. A contentinfo nested inside another landmark is not a
 *   top-level, whole-page footer region and confuses landmark-based
 *   navigation for assistive technology users.
 * @reports
 *   - `ancestorRole`, `ancestorElement`: the landmark it is nested in, its
 *     role and the element, as the message names it.
 * @reason-codes
 *   - `LANDMARK_CONTENTINFO_NOT_TOP_LEVEL` (cantTell): a contentinfo landmark
 *     sits inside another landmark instead of at the top level of the page.
 *     It leans fail: the page states it.
 *     Basis: WAI-ARIA 1.2 contentinfo role (best practice); HTML-AAM footer
 *     element.
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent (this rule mirrors
 *   its structure with contentinfo/footer in place of banner/header).
 * - Candidate selection (`isContentinfoCandidate`) requires the element to
 *   really carry the contentinfo role, same reasoning as
 *   landmark-banner-is-top-level.
 */

const id = 'landmark-contentinfo-is-top-level';

const meta = {
  title: 'Contentinfo landmark must be top-level',
  description:
    'Checks that the contentinfo landmark (role="contentinfo" or a non-nested <footer>) is not nested inside another landmark region.',
  i18n: {
    titleKey: 'landmarkContentinfoIsTopLevel_title',
    descriptionKey: 'landmarkContentinfoIsTopLevel_description'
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
      when: 'The contentinfo landmark is inside another landmark.',
      why: 'Screen reader users can still reach it by landmark; it is only listed in an unexpected place.',
      i18n: {
        whenKey: 'landmarkContentinfoIsTopLevel_severity_nested_when',
        whyKey: 'landmarkContentinfoIsTopLevel_severity_nested_why'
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

  // A candidate must actually have the contentinfo role: a <footer> inside
  // article/aside/main/nav/section is not one, so flagging it as nested
  // would report a landmark that does not exist.
  function isContentinfoCandidate(el) {
    return helpers.getLandmarkRole(el, ctx) === 'contentinfo';
  }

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

  const contentinfos = [];
  const seen = new Set();
  for (const el of nodes) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (!isContentinfoCandidate(el)) continue;

    // An aria-hidden contentinfo candidate is removed from the
    // accessibility tree entirely -- it isn't part of the landmark
    // structure assistive technology users navigate at all, so it
    // shouldn't be flagged as "nested inside another landmark" (there's
    // no real landmark there to begin with, from AT's perspective).
    // queryAllSmart's default hidden-content policy only excludes "hard"
    // CSS-based hiding (display:none, etc.), not the softer aria-hidden
    // exclusion, so this needs its own check.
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

    contentinfos.push(el);
  }

  if (contentinfos.length === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  for (const el of contentinfos) {
    const ancestorEl = landmarkAncestorOf(el);
    if (!ancestorEl) continue;
    const ancestorRole = helpers.getLandmarkRole(ancestorEl, ctx);
    const ancestor = helpers.describeElement(ancestorEl, { role: true });

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: `This contentinfo landmark is nested inside the ${ancestorRole} landmark ${ancestor}.`,
        hint: 'Move the contentinfo landmark (<footer> or role="contentinfo") out of the other landmark; contentinfo belongs at the top level of the page.',
        i18n: {
          summaryKey: 'landmarkContentinfoIsTopLevel_summary_cantTell_inside',
          hintKey: 'landmarkContentinfoIsTopLevel_hint_cantTell',
          params: { ancestorRole, ancestor }
        },
        lean: {
          toward: 'fail',
          why: 'The contentinfo landmark sits inside another landmark.',
          signals: [{ signal: 'landmark-ancestor', value: true }],
          i18n: { whyKey: 'landmarkContentinfoIsTopLevel_lean_why' }
        },
        data: {
          details: {
            reasonCode: 'LANDMARK_CONTENTINFO_NOT_TOP_LEVEL',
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
