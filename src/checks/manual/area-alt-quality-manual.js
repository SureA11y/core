/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check area-alt-quality
 * @atomic true
 * @summary Manual review: text alternative appropriateness (WCAG 1.1.1)
 * @standard WCAG 2.2
 * @sc 1.1.1
 * @type manual
 * @applicability
 *   Applies to <area> elements that get a non-empty text alternative from any
 *   source: aria-labelledby (resolving to text), aria-label, alt or title.
 *   The <area> must carry a non-empty href (otherwise it is not a hyperlink
 *   at all per the HTML spec) and belong to a <map> that an <img usemap>
 *   actually references ("#" and the map's id or name, case-sensitive, as
 *   HTML matches it); an <area> in an unused map is out of scope. The
 *   referencing <img> must actually be rendered (hidden/display:none/
 *   visibility exclude it; aria-hidden does not, since <area> is not a DOM
 *   descendant of <img>), and the <area> itself must be eligible: hidden,
 *   display:none and inert on the <area> or its <map> do not exclude it,
 *   since neither generates a box and a real browser's image-map
 *   hit-testing ignores all three there (verified against Chromium and
 *   Firefox); only those mechanisms on a genuine ancestor of the whole
 *   <img>+<map> pairing do. role="presentation"/"none" takes an element out
 *   unless it is focusable.
 * @expectation
 *   Human review is required to confirm that the provided text alternative is
 *   accurate and appropriate. Each occurrence lists every source present
 *   (data.details.sources), so the reviewer checks each one: a title or
 *   aria-label that is not the name still reaches some users.
 *   The name is also checked for what the img-alt-quality rule checks in
 *   an alt (helpers.getTextAlternativeSignal): a file name, a web address,
 *   only symbols, a placeholder or generic word, an opening that says it
 *   is an image, or more than 150 characters. Such a name gets its own summary and hint;
 *   the finding stays `cantTell`.
 * @reports
 *   - `reasonCode`: `TEXT_ALTERNATIVE_REVIEW`, whatever the signal.
 *   - `name`: the text alternative the area ends up with, taken from the
 *     first source in `sources`.
 *   - `sources`: each source of text the area has, in the order they are
 *     used for the name: `aria-labelledby`, `aria-label`, `alt`, `title`.
 *   - `altSignal`, and `length` and `limit` for `too-long`: what made the
 *     name look like something other than a description, as for
 *     img-alt-quality. Absent when the name is ordinary.
 *   - `alt` (an area with an alt attribute): the alt text.
 * @reason-codes
 *   - `TEXT_ALTERNATIVE_REVIEW` (cantTell): an <area> link has a text
 *     alternative, and a person checks that it says where the link leads.
 *     It leans fail when the name is a file name or a placeholder word.
 *     Basis: WCAG 1.1.1 (not settled); H24.
 * @implementation-notes
 * - A page reports at most 50 elements with an ordinary text alternative
 *   and, on top, at most 50 whose text alternative has a signal, each in
 *   document order, as img-alt-quality does. The rule's own `data.details`
 *   counts both (`applicableCount`, `suspiciousCount`) and says whether any
 *   were left out (`truncated`).
 */

const id = 'area-alt-quality';

const meta = {
  title: '<area> text alternative must be appropriate (manual review)',
  description:
    'Flags <area> elements with a non-empty text alternative (alt, aria-label, aria-labelledby or title) for human review of appropriateness. Says when the name looks like a file name, a web address, a placeholder, an "image of" opening or is very long.',
  i18n: {
    titleKey: 'area_altQuality_title',
    descriptionKey: 'area_altQuality_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag111', 'nontext', 'images', 'imagemap', 'manual', 'atomic'],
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
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'notDescriptive',
      when: "The link's text alternative does not say where the link leads.",
      why: "A screen reader user can't tell where the link goes, or tell it from the map's other links, without following it.",
      i18n: {
        whenKey: 'area_altQuality_severity_notDescriptive_when',
        whyKey: 'area_altQuality_severity_notDescriptive_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {
    facetsBySc: {
      '1.1.1': ['text-alternative-quality']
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

  const __accEligCache = new WeakMap();
  function accEligibleCached(node) {
    if (!isAccTreeEligible) return { eligible: true, reasons: [] };
    if (!node || typeof node !== 'object') return { eligible: true, reasons: [] };
    const c = __accEligCache.get(node);
    if (c) return c;
    let r;
    try {
      r = isAccTreeEligible(node, ctx);
    } catch {
      r = { eligible: true, reasons: [] };
    }
    r = r && typeof r === 'object' ? r : { eligible: !!r, reasons: [] };
    __accEligCache.set(node, r);
    return r;
  }

  const __domVisCache = new WeakMap();
  function domVisibleCached(node) {
    if (!isDomVisibleEligible) return { eligible: true, reasons: [] };
    if (!node || typeof node !== 'object') return { eligible: true, reasons: [] };
    const c = __domVisCache.get(node);
    if (c) return c;
    let r;
    try {
      r = isDomVisibleEligible(node, ctx, { visibilityMode: 'styleOnly', disableGeometry: true });
    } catch {
      r = { eligible: true, reasons: [] };
    }
    r = r && typeof r === 'object' ? r : { eligible: !!r, reasons: [] };
    __domVisCache.set(node, r);
    return r;
  }

  const getFocusableInfo =
    helpers && typeof helpers.getFocusableInfo === 'function' ? helpers.getFocusableInfo : null;

  function isRolePresentationExcluded(el) {
    // The role attribute is a fallback list: the first token naming a real
    // role wins, in any case (role="foo none" and role="NONE" both apply).
    const role = (() => {
      try {
        return helpers.aria.getExplicitRole(el);
      } catch {
        return '';
      }
    })();
    if (role !== 'presentation' && role !== 'none') return false;

    // Exclude only when NOT focusable (mirrors img-alt-present policy)
    let focusable;
    if (getFocusableInfo) {
      const fi = (() => {
        try {
          return getFocusableInfo(el, ctx);
        } catch {
          return null;
        }
      })();
      focusable = !!(fi && fi.focusable);
    } else {
      const tabindex = dom.getAttribute(el, 'tabindex');
      focusable = tabindex != null && ctx.helpers.parseHtmlInteger(tabindex) !== null;
    }
    return !focusable;
  }

  const getAriaNameInfo =
    helpers && typeof helpers.getAriaNameInfo === 'function' ? helpers.getAriaNameInfo : null;

  // Every non-empty text-alternative source on the element, in accessible-name
  // order: aria-labelledby (when it resolves to text), aria-label, alt, title.
  // aria-labelledby wins over aria-label in the name, but a present aria-label
  // is still listed, so each attribute present is asked about.
  function collectTextAlternativeSources(el) {
    const attr = (name) => {
      try {
        const v = dom.getAttribute(el, name);
        return v == null ? '' : String(v).trim();
      } catch {
        return '';
      }
    };
    const sources = [];
    let name = '';
    let aria = null;
    if (getAriaNameInfo) {
      try {
        aria = getAriaNameInfo(el, ctx);
      } catch {
        aria = null;
      }
    }
    if (aria && aria.present && aria.value) {
      name = String(aria.value).trim();
      sources.push(aria.mechanism);
      if (aria.mechanism === 'aria-labelledby' && attr('aria-label')) sources.push('aria-label');
    } else if (!getAriaNameInfo && attr('aria-label')) {
      name = attr('aria-label');
      sources.push('aria-label');
    }
    const altText = attr('alt');
    if (altText) {
      sources.push('alt');
      if (!name) name = altText;
    }
    const titleText = attr('title');
    if (titleText) {
      sources.push('title');
      if (!name) name = titleText;
    }
    return { sources, name, alt: altText };
  }

  const els = (() => {
    try {
      return [...((queryAllSmart ? queryAllSmart('area') : queryAll('area')) || [])];
    } catch {
      return queryAll('area');
    }
  })();

  if (!els.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  let applicableCount = 0;
  // At most 50 elements with an ordinary text alternative and, on top, at
  // most 50 whose text alternative has a signal, in document order, as in
  // img-alt-quality: a large page stays fast, and a run of ordinary ones
  // early on can't hide a suspicious one further down.
  const MAX_OCCURRENCES = 50;
  const MAX_SUSPICIOUS = 50;
  let ordinaryReported = 0;
  let suspiciousReported = 0;
  let suspiciousCount = 0;

  for (const el of els) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    // Must belong to a *used* image map (referenced by an <img usemap>). If unused, not applicable.
    // helpers.getImagesUsingMap: HTML's hash-name reference, case-sensitive,
    // by the map's id or name, as in area-alt-present.
    let img;
    try {
      const map = dom.get(el, 'closest') && dom.closest(el, 'map');
      img = (map && helpers.getImagesUsingMap ? helpers.getImagesUsingMap(map) : [])[0] || null;
    } catch {
      img = null;
    }
    if (!img) continue;

    // Without href an <area> is not a hyperlink at all per the HTML spec,
    // so there is nothing here for this rule to review.
    const hrefRaw = dom.getAttribute(el, 'href');
    if (!hrefRaw || !hrefRaw.trim()) continue;

    // The referencing <img> must actually be rendered. <area> is not a DOM
    // descendant of <img>, so aria-hidden on the img has nothing to
    // propagate along; hidden/display:none/visibility on the img still
    // excludes it, since that removes the box the hotspot depends on.
    if (isDomVisibleEligible) {
      const imgVis = domVisibleCached(img);
      if (imgVis && imgVis.eligible === false) continue;
    }

    if (isAccTreeEligible) {
      const elig = accEligibleCached(el);
      if (elig && elig.eligible === false) continue;
    }

    if (isRolePresentationExcluded(el)) continue;

    // Applies when any text-alternative source gives the area a non-empty
    // name; each present source is listed so the reviewer checks all of them.
    const alt = collectTextAlternativeSources(el);
    if (!alt.sources.length) continue;

    applicableCount += 1;

    // A name that looks like something other than a description gets the
    // shared message for its signal (helpers.getTextAlternativeSignal).
    const signal = (() => {
      try {
        return helpers && typeof helpers.getTextAlternativeSignal === 'function'
          ? helpers.getTextAlternativeSignal(el, alt.name)
          : null;
      } catch {
        return null;
      }
    })();
    if (signal) suspiciousCount += 1;
    if (signal ? suspiciousReported >= MAX_SUSPICIOUS : ordinaryReported >= MAX_OCCURRENCES) {
      continue;
    }

    const eligInfo = getEligibilityInfo ? getEligibilityInfo(el, ctx, { targetSet: 'acc' }) : null;
    const sourcesText = alt.sources.join(', ');
    // The name screen readers announce, quoted: from aria-labelledby it is
    // not in the snippet.
    const nameAll = alt.name.replace(/\s+/g, ' ');
    const shownName = nameAll.length > 80 ? `${nameAll.slice(0, 79)}…` : nameAll;
    const ids =
      alt.sources[0] === 'aria-labelledby'
        ? String(dom.getAttribute(el, 'aria-labelledby') || '')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((x) => `#${x}`)
            .join(' ')
        : '';

    const details = { name: alt.name, sources: alt.sources.slice() };
    if (alt.alt) details.alt = alt.alt;
    const message =
      signal && typeof helpers.describeTextAlternativeSignal === 'function'
        ? helpers.describeTextAlternativeSignal(signal, 'area', alt.name)
        : null;
    if (message) Object.assign(details, signal);
    // One code whatever the signal, which changes the message only.
    details.reasonCode = 'TEXT_ALTERNATIVE_REVIEW';

    // A file name or a generic word says nothing of where the link leads
    // (F30). An address does, so it gets no lean.
    const lean =
      signal && (signal.altSignal === 'file-name' || signal.altSignal === 'placeholder')
        ? {
            toward: 'fail',
            why: 'A file name or a generic word does not say where the link leads.',
            signals: [{ signal: 'alt-signal', value: signal.altSignal }],
            caution: 'The word may be all the area of the image shows.',
            i18n: { whyKey: 'area_altQuality_lean_why', cautionKey: 'area_altQuality_lean_caution' }
          }
        : null;

    const baseOccurrence = {
      ...(lean ? { lean } : {}),
      summary: message
        ? message.summary
        : ids
          ? `Check that the text alternative of this <area> (${sourcesText}) is accurate; screen readers announce "${shownName}", taken from ${ids} by aria-labelledby.`
          : `Check that the text alternative of this <area> (${sourcesText}) is accurate; screen readers announce "${shownName}".`,
      hint: message
        ? message.hint
        : 'Each text alternative listed should say where this area of the image map leads or what it does.',
      i18n: message
        ? message.i18n
        : {
            summaryKey: ids
              ? 'area_altQuality_summary_cantTell_labelledby'
              : 'area_altQuality_summary_cantTell_name',
            hintKey: 'area_altQuality_hint_cantTell',
            params: {
              element: (dom.tagName(el) || '').toLowerCase(),
              sources: sourcesText,
              name: shownName,
              ...(ids ? { ids } : {})
            }
          },
      data: {
        visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] },
        details
      }
    };

    if (helpers && typeof helpers.reportOccurrence === 'function') {
      occurrences.push(helpers.reportOccurrence(el, baseOccurrence));
    } else {
      occurrences.push({ selector: '', html: '', ...baseOccurrence });
    }
    if (signal) suspiciousReported += 1;
    else ordinaryReported += 1;
  }

  const ruleDetails = {
    applicableCount,
    reportedCount: ordinaryReported + suspiciousReported,
    maxOccurrences: MAX_OCCURRENCES,
    suspiciousCount,
    maxSuspicious: MAX_SUSPICIOUS,
    truncated: applicableCount > ordinaryReported + suspiciousReported
  };

  if (applicableCount === 0) {
    return {
      ruleId: rule.ruleId,
      outcome: 'notApplicable',
      severity: 'minor',
      occurrences: [],
      data: { details: ruleDetails }
    };
  }

  return {
    ruleId: rule.ruleId,
    outcome: 'cantTell',
    severity: 'minor',
    occurrences,
    data: { details: ruleDetails }
  };
}

module.exports = { id, meta, runInPage };
