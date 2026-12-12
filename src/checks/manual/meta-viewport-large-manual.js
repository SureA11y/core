/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check meta-viewport-large
 * @atomic true
 * @summary Viewport meta tag should allow zooming up to 500% (AAA-level)
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies to <meta name="viewport"> elements that carry a non-empty
 *   content attribute, in a page of its own: browsers ignore one in a
 *   document shown in a frame.
 * @expectation
 *   The content attribute does not block zoom with user-scalable, and does
 *   not set maximum-scale below 5 (500%), read as browsers read it, the same
 *   way meta-viewport-zoom-enabled reads it. This is the AAA-level,
 *   stricter counterpart of meta-viewport-zoom-enabled (which
 *   enforces the AA 200% minimum as a hard, WCAG-normative fail); this
 *   rule is advisory best-practice guidance toward the higher AAA bar.
 * @reports
 *   - `reasons`: each setting in the content attribute that limits zoom,
 *     as written there in lowercase, such as `user-scalable=no` or
 *     `maximum-scale=2` (below 5).
 * @reason-codes
 *   - `VIEWPORT_ZOOM_BELOW_500` (cantTell): the viewport meta tag blocks
 *     zoom or caps it below 500%.
 *     It leans fail: the page states it.
 *     Basis: WCAG 1.4.4 (best practice); CSS Viewport meta viewport.
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent.
 * - Distinct, atomic decision from meta-viewport-zoom-enabled
 *   (that rule is the hard-fail 200% floor; this one is the softer 500%
 *   best-practice ceiling target).
 */

const id = 'meta-viewport-large';

const meta = {
  title: 'Viewport meta tag should allow zooming up to 500%',
  description:
    'Checks that <meta name="viewport"> does not set user-scalable=no or maximum-scale below 5 (500%).',
  i18n: {
    titleKey: 'metaViewportLarge_title',
    descriptionKey: 'metaViewportLarge_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'minor',
      key: 'zoomLimited',
      when: 'The tag caps zoom at 200% or more but below 500%: a maximum-scale from 2 to under 5.',
      why: "People who need to zoom well past 200% can't enlarge the page as far as they need.",
      i18n: {
        whenKey: 'metaViewportLarge_severity_zoomLimited_when',
        whyKey: 'metaViewportLarge_severity_zoomLimited_why'
      }
    },
    {
      severity: 'moderate',
      key: 'zoomCapped',
      when: 'The tag allows zoom but caps it above 100% and below 200%: a maximum-scale over 1 and under 2.',
      why: 'People with low vision can enlarge the page, but not to the 200% WCAG asks, so some text may stay too small for them.',
      i18n: {
        whenKey: 'metaViewportLarge_severity_zoomCapped_when',
        whyKey: 'metaViewportLarge_severity_zoomCapped_why'
      }
    },
    {
      severity: 'serious',
      key: 'zoomDisabled',
      when: 'The tag turns zoom off: user-scalable=no, or a maximum-scale of 1 or less.',
      why: 'People with low vision cannot enlarge the page at all with pinch-zoom, and must rely on browser settings that may not override it.',
      i18n: {
        whenKey: 'metaViewportLarge_severity_zoomDisabled_when',
        whyKey: 'metaViewportLarge_severity_zoomDisabled_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {}
};

// This check is inherently whole-document (does the PAGE have this
// property?), not evaluable per-subtree -- notApplicable when contextSelector
// scoped this run narrower than the whole document, or when
// engineOptions.fragment:true was set (see helpers.isWholeDocumentScope).
// A document shown in a frame is no page of its own: a browser ignores its
// viewport meta.
function applicability(ctx) {
  const { helpers } = ctx;
  if (helpers.isTopLevelDocument && !helpers.isTopLevelDocument()) return false;
  return helpers.isWholeDocumentScope ? helpers.isWholeDocumentScope() : true;
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  const nodes = dom.get(document, 'querySelectorAll')
    ? dom.querySelectorAll(document, 'meta[name="viewport" i]')
    : [];

  const occurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    const raw = String(dom.getAttribute(el, 'content') || '').trim();
    if (!raw) continue;

    applicableCount += 1;

    const viewport = helpers.readViewportContent(raw);
    const { values } = viewport;
    const reasons = [];
    if (viewport.userScalable === false) reasons.push('user-scalable=' + values['user-scalable']);
    if (typeof viewport.maximumScale === 'number' && viewport.maximumScale < 5) {
      reasons.push('maximum-scale=' + values['maximum-scale']);
    }

    if (!reasons.length) continue;
    // Zoom turned off, capped short of 200%, or short of 500% (meta.severities).
    const severityKey =
      viewport.userScalable === false || viewport.maximumScale <= 1
        ? 'zoomDisabled'
        : viewport.maximumScale < 2
          ? 'zoomCapped'
          : 'zoomLimited';

    occurrences.push(
      helpers.reportOccurrence(el, {
        severityBasis: { key: severityKey },
        summary: 'This viewport meta tag keeps users from zooming in to 500%, as recommended.',
        hint: 'Remove user-scalable=no, and set maximum-scale to at least 5 or leave it out.',
        i18n: {
          summaryKey: 'metaViewportLarge_summary_cantTell',
          hintKey: 'metaViewportLarge_hint_cantTell',
          params: { reasons: reasons.join(', ') }
        },
        lean: {
          toward: 'fail',
          why: 'The viewport meta tag keeps zoom below 500%.',
          signals: [{ signal: 'zoom-limited', value: true }],
          i18n: { whyKey: 'metaViewportLarge_lean_why' }
        },
        data: {
          details: { reasonCode: 'VIEWPORT_ZOOM_BELOW_500', reasons }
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
      severity: rule.defaultSeverity || 'serious',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage, applicability };
