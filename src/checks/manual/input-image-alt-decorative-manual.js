/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check input-image-alt-decorative
 * @atomic true
 * @summary Manual review: text alternative appropriateness (WCAG 1.1.1)
 * @standard WCAG 2.2
 * @sc 1.1.1
 * @type manual
 * @applicability
 *   Applies to <input type="image"> elements whose alt attribute is present
 *   but empty once trimmed, and which still carry a name from another
 *   source: an ARIA name resolving to non-empty text, or a title. Without
 *   that other name there is nothing to weigh the empty alt against, and the
 *   control is input-image-alt-present's failure instead. The element must
 *   be included in the accessibility tree, and role="presentation"/"none"
 *   takes it out of scope unless it is focusable, which restores its role.
 * @expectation
 *   Human review is required to confirm that the provided text alternative is accurate and appropriate.
 * @reports
 *   - `name`, `nameSource`: the name the input takes in place of its
 *     alt, and where from (`aria-labelledby`, with `labelledbyIds`,
 *     `aria-label`, `internals` or `title`).
 * @reason-codes
 *   - `NAME_FROM_ELSEWHERE_REVIEW` (cantTell): an image button has alt=""
 *     but takes a name from aria-label, aria-labelledby or title, and a
 *     person checks that the name says what the button does.
 *     It leans fail when that name is a file name, a web address or a
 *     placeholder word.
 *     Basis: WCAG 1.1.1 (not settled); H36; HTML-AAM input type=image.
 */

const id = 'input-image-alt-decorative';

const meta = {
  title: '<input type="image"> with alt="" must be appropriate (manual review)',
  description:
    'Flags <input type="image"> elements with empty alt for human review (usually not appropriate for functional controls).',
  i18n: {
    titleKey: 'inputImage_altDecorative_title',
    descriptionKey: 'inputImage_altDecorative_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag111', 'forms', 'images', 'manual', 'atomic'],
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
      when: "The image button's name, from aria-label, aria-labelledby or title, does not say what the button does.",
      why: "A screen reader user can't tell what the button does without trying it.",
      i18n: {
        whenKey: 'inputImage_altDecorative_severity_notDescriptive_when',
        whyKey: 'inputImage_altDecorative_severity_notDescriptive_why'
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

  const getAriaNameInfo =
    helpers && typeof helpers.getAriaNameInfo === 'function' ? helpers.getAriaNameInfo : null;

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

  // alt="" plus a name from aria-label/aria-labelledby/title is the judgement
  // call this rule reviews. alt="" with no other source leaves the control
  // unnamed, which input-image-alt-present fails outright.
  // The name, '' when there is none: the ARIA name wins over title.
  // The name and where it comes from: { name, source, ids }, source one of
  // 'aria-labelledby', 'aria-label', 'internals' or 'title'.
  function nameFromOtherSource(el) {
    if (getAriaNameInfo) {
      try {
        const aria = getAriaNameInfo(el, ctx);
        if (aria && aria.present && String(aria.value || '').trim()) {
          const source = aria.mechanism || '';
          const ids =
            source === 'aria-labelledby'
              ? String(dom.getAttribute(el, 'aria-labelledby') || '')
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((x) => `#${x}`)
                  .join(' ')
              : '';
          return { name: String(aria.value).trim(), source, ids };
        }
      } catch {
        // fall through to title
      }
    }
    try {
      return { name: String(dom.getAttribute(el, 'title') || '').trim(), source: 'title', ids: '' };
    } catch {
      return { name: '', source: '', ids: '' };
    }
  }

  // The signals a lean fail rests on: a name that is not a label (F30).
  const LEAN_SIGNALS = new Set(['file-name', 'url', 'placeholder']);

  const els = (() => {
    try {
      return [
        ...((queryAllSmart
          ? queryAllSmart('input[type="image"]')
          : queryAll('input[type="image"]')) || [])
      ];
    } catch {
      return queryAll('input[type="image"]');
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

    // Rule-specific applicability (only elements that already have a text alternative mechanism)
    if (!(dom.getAttribute(el, 'alt') != null && String(dom.getAttribute(el, 'alt')).trim() === ''))
      continue;
    const named = nameFromOtherSource(el);
    const name = named.name;
    if (!name) continue;
    const shownName = name.length > 80 ? `${name.slice(0, 79)}…` : name;
    const sourceMessage = {
      'aria-labelledby': {
        summary: `This <input type="image"> has alt="" and takes its name, "${shownName}", from aria-labelledby (${named.ids}).`,
        summaryKey: 'inputImage_altDecorative_summary_fromLabelledby'
      },
      'aria-label': {
        summary: `This <input type="image"> has alt="" and takes its name, "${shownName}", from aria-label.`,
        summaryKey: 'inputImage_altDecorative_summary_fromAriaLabel'
      },
      title: {
        summary: `This <input type="image"> has alt="" and takes its name, "${shownName}", from its title attribute.`,
        summaryKey: 'inputImage_altDecorative_summary_fromTitle'
      }
    }[named.source];

    applicableCount += 1;

    const eligInfo = getEligibilityInfo ? getEligibilityInfo(el, ctx, { targetSet: 'acc' }) : null;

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
      signal && LEAN_SIGNALS.has(signal.altSignal)
        ? {
            toward: 'fail',
            why: 'Its name is a file name, a web address or a generic word, which does not say what the button does.',
            signals: [{ signal: 'name-signal', value: signal.altSignal }],
            i18n: { whyKey: 'inputImage_altDecorative_lean_why' }
          }
        : null;

    const baseOccurrence = {
      ...(lean ? { lean } : {}),
      summary: sourceMessage
        ? sourceMessage.summary
        : 'This <input type="image"> has alt="" and takes its name from elsewhere.',
      hint: "Check that this name says what the button does. A button is never decorative, so if the name doesn't fit, say what it does in alt.",
      i18n: {
        summaryKey: sourceMessage
          ? sourceMessage.summaryKey
          : 'inputImage_altDecorative_summary_cantTell',
        hintKey: 'inputImage_altDecorative_hint_cantTell',
        params: { element: 'input[type=image]', name: shownName, ids: named.ids }
      },
      data: {
        visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] },
        details: {
          reasonCode: 'NAME_FROM_ELSEWHERE_REVIEW',
          name,
          nameSource: named.source,
          ...(named.ids ? { labelledbyIds: named.ids } : {})
        }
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
