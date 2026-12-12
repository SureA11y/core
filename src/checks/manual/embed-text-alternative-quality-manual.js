/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check embed-text-alternative-quality
 * @atomic true
 * @summary Manual review: text alternative appropriateness (WCAG 1.1.1)
 * @standard WCAG 2.2
 * @sc 1.1.1
 * @type manual
 * @applicability
 *   Applies to <embed> elements that already carry a text alternative: a
 *   non-empty aria-label, an aria-labelledby that resolves to non-empty
 *   text, or a non-empty title. An aria-labelledby pointing at a missing id
 *   resolves to nothing and so is not a text alternative to review; that
 *   element is embed-text-alternative-present's failure. The element must be
 *   included in the accessibility tree, and role="presentation"/"none" takes
 *   it out of scope unless it is focusable, which restores its role.
 * @expectation
 *   Human review is required to confirm that the provided text alternative is accurate and appropriate.
 * @reports
 *   - `reasonCode`: `TEXT_ALTERNATIVE_REVIEW`.
 *   - `ariaLabel`, `title`: the element's `aria-label` and `title`, or null
 *     when it has none.
 *   - `ariaLabelledBy`: the ids in the element's `aria-labelledby`, or null
 *     when it has none.
 *   - `ariaLabelledByText`: the text those ids point at, or null. Only
 *     looked up when the element has no `aria-label`, since `aria-label`
 *     then gives the name.
 * @reason-codes
 *   - `TEXT_ALTERNATIVE_REVIEW` (cantTell): an <embed> has a text
 *     alternative, and a person checks that it describes the embedded
 *     content.
 *     It leans fail when its name is the embedded file's name (or looks
 *     like a file name) or a placeholder word.
 *     Basis: WCAG 1.1.1 (not settled).
 */

const id = 'embed-text-alternative-quality';

const meta = {
  title: '<embed> text alternative must be appropriate (manual review)',
  description: 'Flags <embed> elements with a detected name for human review of appropriateness.',
  i18n: {
    titleKey: 'embed_textAltQuality_title',
    descriptionKey: 'embed_textAltQuality_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag111', 'nontext', 'embed', 'manual', 'atomic'],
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
      when: 'The text alternative of the embedded content does not say what it is.',
      why: "A person who can't see the embedded content is not told what it is, and has to explore it to find out, where it can be explored at all.",
      i18n: {
        whenKey: 'embed_textAltQuality_severity_notDescriptive_when',
        whyKey: 'embed_textAltQuality_severity_notDescriptive_why'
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

  const trim = (v) => (v == null ? '' : String(v)).trim();
  const getTextFromIdRefs =
    helpers && typeof helpers.getTextFromIdRefs === 'function' ? helpers.getTextFromIdRefs : null;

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

  const els = (() => {
    try {
      return [...((queryAllSmart ? queryAllSmart('embed') : queryAll('embed')) || [])];
    } catch {
      return queryAll('embed');
    }
  })();

  if (!els.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  let applicableCount = 0;

  for (const el of els) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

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

    if (isRolePresentationExcluded(el)) continue;

    let ariaLabel;
    let ariaLabelledBy;
    let title;
    try {
      ariaLabel = trim(dom.getAttribute(el, 'aria-label'));
      ariaLabelledBy = trim(dom.getAttribute(el, 'aria-labelledby'));
      title = trim(dom.getAttribute(el, 'title'));
    } catch {
      ariaLabel = '';
      ariaLabelledBy = '';
      title = '';
    }

    // Only resolve IDREF text if aria-labelledby is present and aria-label is not already sufficient
    let labelledByText = '';

    if (!ariaLabel && ariaLabelledBy && getTextFromIdRefs) {
      try {
        const t = getTextFromIdRefs(ariaLabelledBy, ctx, undefined, el);
        labelledByText = trim(t && t.text);
      } catch {
        labelledByText = '';
      }
    }

    // A broken/empty-resolving aria-labelledby (e.g. pointing at a
    // nonexistent id) is not a "detected" text alternative to review the
    // QUALITY of -- there's no text here at all, and this element's
    // sibling automatic rule (embed-text-alternative-present) already
    // reports it as a fail (no accessible name). Like object-/svg-/
    // canvas-text-alternative-quality-manual, require aria-labelledby to
    // actually resolve to non-empty text rather than merely being present
    // as an attribute; a present-but-broken aria-labelledby has no text
    // alternative to review.
    const hasNameMechanism = !!(ariaLabel || title || labelledByText);
    if (!hasNameMechanism) continue;

    const details = {
      reasonCode: 'TEXT_ALTERNATIVE_REVIEW',
      ariaLabel: ariaLabel || null,
      ariaLabelledBy: ariaLabelledBy || null,
      ariaLabelledByText: labelledByText || null,
      title: title || null
    };

    applicableCount += 1;

    const eligInfo = getEligibilityInfo ? getEligibilityInfo(el, ctx, { targetSet: 'acc' }) : null;

    // The name users get: aria-label, else aria-labelledby, else title. A
    // file name or a generic word says nothing of what is embedded (F30).
    const name = ariaLabel || labelledByText || title;
    const signal = (() => {
      try {
        return typeof helpers.getTextAlternativeSignal === 'function'
          ? helpers.getTextAlternativeSignal(el, name)
          : null;
      } catch {
        return null;
      }
    })();
    const lean =
      signal && (signal.altSignal === 'file-name' || signal.altSignal === 'placeholder')
        ? {
            toward: 'fail',
            why: 'A file name or a generic word does not say what is embedded.',
            signals: [{ signal: 'alt-signal', value: signal.altSignal }],
            caution: "A document's file name can be its real title.",
            i18n: {
              whyKey: 'embed_textAltQuality_lean_why',
              cautionKey: 'embed_textAltQuality_lean_caution'
            }
          }
        : null;

    // The name under review, quoted: from aria-labelledby it is not in the
    // snippet.
    const nameAll = name.replace(/\s+/g, ' ');
    const shownName = nameAll.length > 80 ? `${nameAll.slice(0, 79)}…` : nameAll;
    const ids =
      !ariaLabel && labelledByText
        ? ariaLabelledBy
            .split(/\s+/)
            .filter(Boolean)
            .map((x) => `#${x}`)
            .join(' ')
        : '';

    const baseOccurrence = {
      ...(lean ? { lean } : {}),
      summary: ids
        ? `Check that the text alternative of this <embed>, "${shownName}", taken from ${ids} by aria-labelledby, is accurate.`
        : `Check that the text alternative of this <embed>, "${shownName}", is accurate.`,
      hint: 'The ARIA name or title should say what is embedded.',
      i18n: {
        summaryKey: ids
          ? 'embed_textAltQuality_summary_cantTell_labelledby'
          : 'embed_textAltQuality_summary_cantTell_name',
        hintKey: 'embed_textAltQuality_hint_cantTell',
        params: {
          element: (dom.tagName(el) || '').toLowerCase(),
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
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  return { ruleId: rule.ruleId, outcome: 'cantTell', severity: 'minor', occurrences };
}

module.exports = { id, meta, runInPage };
