/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check landmark-banner-is-top-level
 * @atomic true
 * @summary The banner landmark must not be nested inside another landmark
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies whenever the page contains at least one banner candidate:
 *   explicit role="banner", OR a <header> with NO role attribute at all,
 *   regardless of nesting.
 *   A custom element whose ElementInternals give it a landmark role
 *   (this.attachInternals().role), with no role attribute naming another, is
 *   a landmark as a native element with that role is.
 * @expectation
 *   No banner candidate has an ancestor that is itself any landmark
 *   region. A banner nested inside another landmark is not a top-level,
 *   whole-page banner and confuses landmark-based navigation for
 *   assistive technology users.
 * @reports
 *   - `ancestorRole`, `ancestorElement`: the landmark it is nested in, its
 *     role and the element, as the message names it.
 * @reason-codes
 *   - `LANDMARK_BANNER_NOT_TOP_LEVEL` (cantTell): a banner landmark sits
 *     inside another landmark instead of at the top level of the page.
 *     It leans fail: the page states it.
 *     Basis: WAI-ARIA 1.2 banner role (best practice); HTML-AAM header
 *     element.
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule per the design doc's policy model
 *   ("Advisory / best-practice rules may exist, but must not produce
 *   `fail`"). Deterministic DOM analysis: a banner that is nested is
 *   `cantTell`, never `fail`, and banners that are all top-level are
 *   `pass`, since that needs no judgment (docs/RULE_TAXONOMY.md 1.1).
 * - Landmark detection is `helpers.getLandmarkRole`, shared by every
 *   landmark rule: HTML-AAM's implicit roles, an explicit role's first
 *   token, and region/form only when named (Core-AAM). See its header
 *   comment in src/core/dom-helpers.js.
 * - Candidate selection (`isBannerCandidate`) requires the element to really
 *   carry the banner role, so a nested `<header>` is not a candidate. The
 *   two ancestor sets differ, so this does not make the rule vacuous: the
 *   suppression set is the sectioning tags plus `<main>`, while the blocking
 *   set is any landmark role, so a `<header>` inside `role="region"`,
 *   `<form>` or `<footer>` is still caught, and an explicit `role="banner"`
 *   is a candidate wherever it sits.
 */

const id = 'landmark-banner-is-top-level';

const meta = {
  title: 'Banner landmark must be top-level',
  description:
    'Checks that the banner landmark (role="banner" or a non-nested <header>) is not nested inside another landmark region.',
  i18n: {
    titleKey: 'landmarkBannerIsTopLevel_title',
    descriptionKey: 'landmarkBannerIsTopLevel_description'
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
      when: 'The banner landmark is inside another landmark.',
      why: 'Screen reader users can still reach it by landmark; it is only listed in an unexpected place.',
      i18n: {
        whenKey: 'landmarkBannerIsTopLevel_severity_nested_when',
        whyKey: 'landmarkBannerIsTopLevel_severity_nested_why'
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

  // A candidate must actually have the banner role. Per HTML-AAM a <header>
  // descended from article/aside/main/nav/section is not a banner at all, so
  // flagging it as a nested banner reports a landmark that does not exist.
  function isBannerCandidate(el) {
    return helpers.getLandmarkRole(el, ctx) === 'banner';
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

  const banners = [];
  const seen = new Set();
  for (const el of nodes) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (!isBannerCandidate(el)) continue;

    // An aria-hidden banner candidate is removed from the accessibility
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

    banners.push(el);
  }

  if (banners.length === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  for (const el of banners) {
    const ancestorEl = landmarkAncestorOf(el);
    if (!ancestorEl) continue;
    const ancestorRole = helpers.getLandmarkRole(ancestorEl, ctx);
    const ancestor = helpers.describeElement(ancestorEl, { role: true });

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: `This banner landmark is nested inside the ${ancestorRole} landmark ${ancestor}.`,
        hint: 'Move the banner landmark (<header> or role="banner") out of the other landmark; a banner belongs at the top level of the page.',
        i18n: {
          summaryKey: 'landmarkBannerIsTopLevel_summary_cantTell_inside',
          hintKey: 'landmarkBannerIsTopLevel_hint_cantTell',
          params: { ancestorRole, ancestor }
        },
        lean: {
          toward: 'fail',
          why: 'The banner landmark sits inside another landmark.',
          signals: [{ signal: 'landmark-ancestor', value: true }],
          i18n: { whyKey: 'landmarkBannerIsTopLevel_lean_why' }
        },
        data: {
          details: {
            reasonCode: 'LANDMARK_BANNER_NOT_TOP_LEVEL',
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
