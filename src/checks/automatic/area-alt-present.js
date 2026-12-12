/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check area-alt-present
 * @atomic true
 * @summary Accessible <area> elements must have an alt attribute
 * @standard WCAG 2.2
 * @sc 1.1.1
 * @applicability
 *   Applies to <area> elements that:
 *   1) are in a <map> that is referenced by an <img usemap> (as HTML
 *      matches it: "#" and the map's id or name, case-sensitive), AND
 *   2) carry a non-empty href (an <area> with no href is not a hyperlink
 *      at all per the HTML spec, and has nothing for this rule to name), AND
 *   3) the referencing <img> is actually rendered (hidden/display:none/
 *      visibility exclude it; aria-hidden does not, since <area> is not a
 *      DOM descendant of <img>), AND
 *   4) the <area> itself is eligible in the accessibility tree. hidden,
 *      display:none and inert on the <area> or its <map> do not exclude it:
 *      neither element generates a box, so a real browser's image-map
 *      hit-testing ignores all three there (verified against Chromium and
 *      Firefox); only those mechanisms on a genuine ancestor of the whole
 *      <img>+<map> pairing do.
 * @expectation
 *   Each applicable <area> element has a non-empty accessible name, from alt,
 *   aria-label/aria-labelledby, or title. An <area> in a used map is always
 *   a link, so alt="" is not decorative here as it is on <img>: an empty alt
 *   fails the same as a missing one unless another mechanism names it.
 * @reason-codes
 *   - `TEXT_ALTERNATIVE_MISSING` (fail): an <area> link in an image map
 *     that is in use has no alt attribute and no name from aria-label,
 *     aria-labelledby or title.
 *     Basis: WCAG 1.1.1; H24; F65; HTML area alt (MUST).
 *   - `TEXT_ALTERNATIVE_EMPTY` (fail): an <area> link in an image map that
 *     is in use has an empty alt and no name from aria-label,
 *     aria-labelledby or title, so the link has no name.
 *     Basis: WCAG 1.1.1; H24; HTML area alt (MUST).
 */

const id = 'area-alt-present';

const meta = {
  title: '<area> must have an accessible name',
  description:
    'Checks that <area> elements have a non-empty accessible name via alt, aria-label/aria-labelledby, or title.',
  i18n: {
    titleKey: 'area_altPresent_title',
    descriptionKey: 'area_altPresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag111', 'nontext', 'images', 'imagemap', 'atomic', 'automatic'],
  wcagSc: ['1.1.1'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '1.1.1',
      title: 'Non-text Content',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'critical',
  severities: [
    {
      severity: 'critical',
      key: 'unnamedLink',
      when: 'A link area of an image map has no alt text and no name from aria-label, aria-labelledby or title.',
      why: 'The link has no name and no text of its own, so a screen reader user cannot tell where it leads or choose it from the other links.',
      i18n: {
        whenKey: 'area_altPresent_severity_unnamedLink_when',
        whyKey: 'area_altPresent_severity_unnamedLink_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '1.1.1': ['area-alt-attr-present']
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, root, helpers, rule } = ctx;
  const safeRoot = root || document;

  const queryAllSmart =
    helpers && typeof helpers.queryAllSmart === 'function' ? helpers.queryAllSmart : null;
  const queryAll =
    helpers && typeof helpers.queryAll === 'function'
      ? helpers.queryAll
      : (sel) => {
          try {
            return safeRoot && dom.get(safeRoot, 'querySelectorAll')
              ? [...dom.querySelectorAll(safeRoot, sel)]
              : [];
          } catch {
            return [];
          }
        };

  const getEligibilityInfo =
    helpers && typeof helpers.getEligibilityInfo === 'function' ? helpers.getEligibilityInfo : null;

  const isAccTreeEligible =
    helpers && typeof helpers.isAccTreeEligible === 'function' ? helpers.isAccTreeEligible : null;

  const isDomVisibleEligible =
    helpers && typeof helpers.isDomVisibleEligible === 'function'
      ? helpers.isDomVisibleEligible
      : null;

  const getAriaNameInfo =
    helpers && typeof helpers.getAriaNameInfo === 'function' ? helpers.getAriaNameInfo : null;

  // The first <img> using the area's <map>, or null when no image uses it
  // (helpers.getImagesUsingMap: HTML's hash-name reference, case-sensitive,
  // by the map's id or name).
  function getReferencingImgForArea(areaEl) {
    try {
      const map = dom.get(areaEl, 'closest') ? dom.closest(areaEl, 'map') : null;
      const imgs = map && helpers.getImagesUsingMap ? helpers.getImagesUsingMap(map) : [];
      return imgs[0] || null;
    } catch {
      return null;
    }
  }

  const areas = (() => {
    try {
      return [...((queryAllSmart ? queryAllSmart('area') : queryAll('area')) || [])];
    } catch {
      return queryAll('area');
    }
  })();

  if (!areas.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  let applicableCount = 0;

  for (const el of areas) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    // 0) Must belong to a *used* image map: an <img usemap> must reference its <map>.
    // If not used, <area> is not applicable (matches your observed focus behavior).
    const img = getReferencingImgForArea(el);
    if (!img) continue;

    // 0b) Without href an <area> is not a hyperlink at all per the HTML
    // spec -- just a shape with no associated action -- so it has nothing
    // for this rule to name.
    const hrefRaw = dom.getAttribute(el, 'href');
    if (!hrefRaw || !hrefRaw.trim()) continue;

    // 1) The referencing <img> must actually be rendered: a used map's
    // hotspots depend on the img's box, not its accessibility-tree
    // exposure. <area> is not a DOM descendant of <img> -- only linked by
    // the usemap IDREF -- so aria-hidden on the img has nothing to
    // propagate along (verified against Chromium and Firefox: the area
    // stays reachable regardless). hidden/display:none/visibility on the
    // img itself still excludes it, since that removes the box the
    // hotspot geometry depends on.
    if (isDomVisibleEligible) {
      const imgVis = (() => {
        try {
          return isDomVisibleEligible(img, ctx, {
            visibilityMode: 'styleOnly',
            disableGeometry: true
          });
        } catch {
          return { eligible: true, reasons: [] };
        }
      })();
      if (imgVis && imgVis.eligible === false) continue;
    }

    // 2) The <area> itself must be eligible (aria-hidden/inert exceptions handled by helper).
    if (isAccTreeEligible) {
      const elig = (() => {
        try {
          return isAccTreeEligible(el, ctx);
        } catch {
          return { eligible: true, reasons: [] };
        }
      })();
      if (elig && elig.eligible === false) continue;
    }

    // From here: applicable
    applicableCount += 1;

    let altRaw;
    try {
      altRaw = dom.getAttribute(el, 'alt');
    } catch {
      altRaw = null;
    }
    const hasAltAttr = altRaw !== null;
    const altGivesName = hasAltAttr && String(altRaw).trim() !== '';
    if (altGivesName) continue;

    // alt="" is not decorative on an <area>: a used map's area is always a
    // link, so it needs a name from elsewhere or it fails.

    // aria-label / aria-labelledby is also a valid, standards-recognized
    // text-alternative mechanism for <area> (HTML-AAM accessible name
    // computation includes ARIA naming before falling back to alt).
    if (getAriaNameInfo) {
      let ariaName;
      try {
        ariaName = getAriaNameInfo(el, ctx);
      } catch {
        ariaName = null;
      }
      if (ariaName && ariaName.present) continue;
    }

    // A non-empty title attribute is HTML-AAM's own next fallback naming
    // source once alt gives no name (missing or empty). Same gap
    // img-alt-present handles for <img title="..."> with no alt.
    const titleRaw = (() => {
      try {
        return dom.getAttribute(el, 'title');
      } catch {
        return null;
      }
    })();
    if (titleRaw !== null && String(titleRaw).trim()) continue;

    const eligInfo = getEligibilityInfo ? getEligibilityInfo(el, ctx, { targetSet: 'acc' }) : null;

    const baseOccurrence = hasAltAttr
      ? {
          // Leave selector/html empty so the engine can fill them from __node.
          selector: '',
          html: '',
          summary: 'Empty alt attribute leaves &lt;area&gt; link with no accessible name.',
          hint: "Say where the link leads in alt, or name it with aria-label or aria-labelledby. An <area> in a map that is in use is a link, so it can't be marked decorative.",
          i18n: {
            summaryKey: 'area_altPresent_summary_fail_empty',
            hintKey: 'area_altPresent_hint_fail_empty',
            params: { element: 'area' }
          },
          data: {
            details: { reasonCode: 'TEXT_ALTERNATIVE_EMPTY' },
            visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
          }
        }
      : {
          selector: '',
          html: '',
          summary: 'Missing alt attribute on &lt;area&gt;.',
          hint: "Add an alt attribute that says where the link leads. An <area> is a link, so it can't be marked decorative.",
          i18n: {
            summaryKey: 'area_altPresent_summary_fail',
            hintKey: 'area_altPresent_hint_fail',
            params: { element: 'area' }
          },
          data: {
            details: { reasonCode: 'TEXT_ALTERNATIVE_MISSING' },
            visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
          }
        };
    // Why it has no name from aria-labelledby or aria-label either, where
    // the page shows a cause (helpers.nameCause): the hint says so.
    const cause = helpers.nameCause ? helpers.nameCause(el, { content: false }) : null;
    if (cause) {
      baseOccurrence.hint = cause.hint;
      baseOccurrence.i18n.hintKey = cause.hintKey;
      Object.assign(baseOccurrence.i18n.params, cause.params);
      baseOccurrence.data.details.nameCause = cause.detail;
    }

    if (helpers && typeof helpers.reportOccurrence === 'function') {
      occurrences.push(helpers.reportOccurrence(el, baseOccurrence));
    } else {
      // Never compute selector/snippet in the rule.
      occurrences.push({ ...baseOccurrence });
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  if (!occurrences.length) {
    return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
  }

  return {
    ruleId: rule.ruleId,
    outcome: 'fail',
    severity: rule.defaultSeverity || 'critical',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
