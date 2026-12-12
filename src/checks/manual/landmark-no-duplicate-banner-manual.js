/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check landmark-no-duplicate-banner
 * @atomic true
 * @summary A page must not have more than one banner landmark
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies whenever the page contains at least one banner landmark
 *   (explicit role="banner", or an implicit, non-nested <header>, found
 *   the same way as in landmark-banner-is-top-level).
 *   A custom element whose ElementInternals give it a landmark role
 *   (this.attachInternals().role), with no role attribute naming another, is
 *   a landmark as a native element with that role is.
 * @expectation
 *   At most one banner landmark exists on the page. Per WAI-ARIA
 *   Authoring Practices, the banner landmark represents site-oriented
 *   content that identifies the page as a whole, so having more than one
 *   is ambiguous for assistive technology users navigating by landmark.
 * @reports
 *   - `count`: how many banner landmarks the page exposes to assistive
 *     technology, against a limit of 1.
 *   - `others`: the other landmarks of this role, as the message names
 *     them, with their text (`<div role="banner" class="cookie"> "Cookies"`).
 * @reason-codes
 *   - `LANDMARK_DUPLICATE_BANNER` (cantTell): the page exposes more than one
 *     banner landmark; each one is reported.
 *     It leans fail: the page states it.
 *     Basis: WAI-ARIA 1.2 banner role (SHOULD).
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent.
 * - Flags every banner instance (not just the "extra" ones) when more
 *   than one exists, since which instance is "correct" is ambiguous.
 * - Only landmarks actually exposed to assistive technology can collide.
 *   Without this, a responsive layout rendering both a visible and a
 *   CSS-hidden duplicate `<header>` (a desktop/mobile header pair) is
 *   flagged as a duplicate landmark even though the hidden copy is never
 *   reachable by AT.
 */

const id = 'landmark-no-duplicate-banner';

const meta = {
  title: 'Page must not have more than one banner landmark',
  description:
    'Checks that at most one banner landmark (role="banner" or a non-nested <header>) exists on the page.',
  i18n: {
    titleKey: 'landmarkNoDuplicateBanner_title',
    descriptionKey: 'landmarkNoDuplicateBanner_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'landmarks', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'minor',
  severities: [
    {
      severity: 'minor',
      key: 'duplicate',
      when: 'The page has more than one banner landmark.',
      why: 'Screen reader users looking for the banner find more than one and have to tell them apart: a small detour.',
      i18n: {
        whenKey: 'landmarkNoDuplicateBanner_severity_duplicate_when',
        whyKey: 'landmarkNoDuplicateBanner_severity_duplicate_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {}
};

function runInPage(ctx) {
  const { helpers, rule } = ctx;

  // queryAllSmart is shadow-DOM-aware, so a landmark a third-party widget
  // renders inside a shadow root counts too.
  let nodes;
  try {
    nodes = helpers.queryAllSmart(helpers.landmarkCandidateSelector, { internalsRoles: true });
  } catch {
    nodes = [];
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

  const banners = [];
  const seen = new Set();
  for (const el of nodes) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (!isExposedToAt(el)) continue;
    if (helpers.getLandmarkRole(el, ctx) === 'banner') banners.push(el);
  }

  if (banners.length === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  if (banners.length === 1) {
    // A pass is a claim about the whole page, and a scoped scan saw only part
    // of it (RULE_AUTHORING.md §11.2); what it found inside the scope stands.
    return {
      ruleId: rule.ruleId,
      outcome: helpers.isWholeDocumentScope() ? 'pass' : 'notApplicable',
      severity: 'minor',
      occurrences: []
    };
  }

  // The others, named, so a reviewer finds the one they did not expect.
  const described = (el) => helpers.describeElement(el, { role: true, text: true });
  const occurrences = banners.map((el) => {
    const otherEls = banners.filter((o) => o !== el);
    const named = otherEls.slice(0, 3).map(described);
    const others = otherEls.length > 3 ? `${named.join(', ')}, …` : named.join(', ');
    return helpers.reportOccurrence(el, {
      summary: `This page has ${banners.length} banner landmarks: this one and ${others}.`,
      hint: 'Keep only one banner landmark (<header> or role="banner") on the page.',
      i18n: {
        summaryKey: 'landmarkNoDuplicateBanner_summary_cantTell_others',
        hintKey: 'landmarkNoDuplicateBanner_hint_cantTell',
        params: { count: String(banners.length), others }
      },
      lean: {
        toward: 'fail',
        why: 'The page exposes more than one banner landmark.',
        signals: [{ signal: 'landmark-repeated', value: true }],
        i18n: { whyKey: 'landmarkNoDuplicateBanner_lean_why' }
      },
      data: {
        details: {
          reasonCode: 'LANDMARK_DUPLICATE_BANNER',
          count: banners.length,
          others: otherEls.map(described)
        }
      }
    });
  });

  return {
    ruleId: rule.ruleId,
    outcome: 'cantTell',
    severity: rule.defaultSeverity || 'minor',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
