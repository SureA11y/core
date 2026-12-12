/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check input-image-alt-present
 * @atomic true
 * @summary Accessible <input type="image"> elements must have an alt attribute
 * @standard WCAG 2.2
 * @sc 1.1.1, 4.1.2
 * @applicability
 *   Applies to <input type="image"> elements included in the accessibility tree.
 * @expectation
 *   Each applicable <input type="image"> element has a non-empty accessible
 *   name from aria-labelledby, aria-label, alt or title. An empty name
 *   fails, whether alt is missing or empty (alt="").
 *   An author-supplied name that equals a browser default for an image
 *   button ("Submit", "Submit Query") is not an empty name: it may describe
 *   the button, so it is reported as cantTell for a person to judge.
 * @reason-codes
 *   - `missing_alt` (fail): an image button has no alt attribute and no
 *     name from aria-label, aria-labelledby or title.
 *     Basis: WCAG 1.1.1; WCAG 4.1.2; H36; F65; ACT 59796f; HTML input
 *     type=image alt (MUST).
 *   - `empty_alt` (fail): an image button has an empty alt and no name from
 *     aria-label, aria-labelledby or title, so the button has no name.
 *     Basis: WCAG 1.1.1; WCAG 4.1.2; H36; ACT 59796f; HTML input type=image
 *     alt (MUST).
 *   - `default_name` (cantTell): an image button's author-given name is a
 *     browser default ("Submit" or "Submit Query"), and a person checks
 *     that it says what the button does.
 *     Basis: WCAG 1.1.1 (not settled); HTML-AAM input type=image.
 */

const id = 'input-image-alt-present';

const meta = {
  title: '<input type="image"> must have an alt attribute',
  description:
    'Checks that <input type="image"> elements provide an alt attribute to support a text alternative mechanism.',
  i18n: {
    titleKey: 'inputImage_altPresent_title',
    descriptionKey: 'inputImage_altPresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag111', 'wcag412', 'nontext', 'images', 'atomic', 'automatic'],
  wcagSc: ['1.1.1', '4.1.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '1.1.1',
      title: 'Non-text Content',
      conformanceLevel: 'A'
    },
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '4.1.2',
      title: 'Name, Role, Value',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'critical',
  severities: [
    {
      severity: 'moderate',
      key: 'defaultName',
      reasonCodes: ['default_name'],
      when: 'An image button\'s name is a browser default, "Submit" or "Submit Query", that does not say what the button does.',
      why: 'The button can still be found and pressed, but a screen reader user hears a generic name and has to work out its purpose from the form around it.',
      i18n: {
        whenKey: 'inputImage_altPresent_severity_defaultName_when',
        whyKey: 'inputImage_altPresent_severity_defaultName_why'
      }
    },
    {
      severity: 'critical',
      key: 'unnamedButton',
      reasonCodes: ['missing_alt', 'empty_alt'],
      when: 'An image button has no alt text, or an empty one, and no name from aria-label, aria-labelledby or title.',
      why: 'The button has no name and no text of its own, so a screen reader user cannot tell what it does before pressing it.',
      i18n: {
        whenKey: 'inputImage_altPresent_severity_unnamedButton_when',
        whyKey: 'inputImage_altPresent_severity_unnamedButton_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '1.1.1': ['input-image-alt-attr-present'],
      '4.1.2': ['input-image-name-present']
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

  // ACT 59796f applies to image buttons included in the accessibility tree,
  // which excludes focusable content inside aria-hidden.
  const isEligibleHelper =
    helpers && typeof helpers.isIncludedInAccessibilityTree === 'function'
      ? helpers.isIncludedInAccessibilityTree
      : helpers && typeof helpers.isAccTreeEligible === 'function'
        ? helpers.isAccTreeEligible
        : null;

  const getAriaNameInfo =
    helpers && typeof helpers.getAriaNameInfo === 'function' ? helpers.getAriaNameInfo : null;

  const inputs = (() => {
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

  if (!inputs.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  const cantTellOccurrences = [];
  let applicableCount = 0;

  for (const el of inputs) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    if (isEligibleHelper) {
      const elig = (() => {
        try {
          return isEligibleHelper(el, ctx);
        } catch {
          return true;
        }
      })();
      const eligible = typeof elig === 'boolean' ? elig : !(elig && elig.eligible === false);
      if (!eligible) continue;
    }

    applicableCount += 1;

    // An author-supplied name equal to the browser's own fallback name for an
    // image button ("Submit Query" from HTML-AAM, "Submit" from Chrome) may
    // be the browser default copied by hand, or may describe a submit button
    // accurately. It is a name, so ACT 59796f passes it; whether it conveys
    // the button's purpose is asked, not failed. Only the English defaults
    // are recognised. With no author name at all the control fails below.
    const effectiveName = (() => {
      let v = '';
      if (getAriaNameInfo) {
        try {
          const aria = getAriaNameInfo(el, ctx);
          if (aria && aria.present && aria.value) v = String(aria.value);
        } catch {
          v = '';
        }
      }
      if (!v) {
        const alt = dom.getAttribute(el, 'alt');
        if (alt != null && String(alt).trim()) v = String(alt);
      }
      if (!v) {
        const t = dom.getAttribute(el, 'title');
        if (t != null && String(t).trim()) v = String(t);
      }
      return v.trim().toLowerCase();
    })();

    if (effectiveName === 'submit query' || effectiveName === 'submit') {
      const eligInfoDefault = getEligibilityInfo
        ? getEligibilityInfo(el, ctx, { targetSet: 'acc' })
        : null;
      const defaultNameOccurrence = {
        summary:
          'The accessible name matches the browser default for an image button; check that it describes what the button does.',
        hint: 'If the name does not say what the button does, replace it with text that does, for example "Search".',
        occurrenceOutcome: 'cantTell',
        i18n: {
          summaryKey: 'inputImage_altPresent_summary_cantTell_defaultName',
          hintKey: 'inputImage_altPresent_hint_cantTell_defaultName',
          params: { element: 'input[type=image]' }
        },
        uncertainty: {
          code: 'judgement-required',
          needed: 'Whether this default-looking name describes what the button does.',
          evidence: { name: effectiveName }
        },
        data: {
          visibilityFilter: eligInfoDefault || { targetSet: 'acc', accEligible: null, reasons: [] },
          details: { reasonCode: 'default_name' }
        }
      };
      cantTellOccurrences.push(
        helpers && typeof helpers.reportOccurrence === 'function'
          ? helpers.reportOccurrence(el, defaultNameOccurrence)
          : { selector: '', html: '', ...defaultNameOccurrence }
      );
      continue;
    }

    // effectiveName already covers the naming sources HTML-AAM allows here,
    // in order: aria-label/aria-labelledby, then alt, then title.
    if (effectiveName) continue;

    // An image button is a control, so an empty name fails whether alt is
    // absent or present-but-empty. alt="" marks a decorative image, and an
    // image button is never decorative.
    const emptyAlt = dom.getAttribute(el, 'alt') !== null;

    const eligInfo = getEligibilityInfo ? getEligibilityInfo(el, ctx, { targetSet: 'acc' }) : null;

    // A value attribute, which names a submit button but not an image
    // button: the hint says so, and so does an aria-labelledby that names
    // nothing or a blank aria-label (helpers.nameCause).
    const valueCause = (() => {
      const raw = String(dom.getAttribute(el, 'value') || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!/[\p{L}\p{N}]/u.test(raw)) return null;
      const value = raw.length > 40 ? `${raw.slice(0, 39)}…` : raw;
      return {
        hint: `Its value="${value}" is not used as an image button's name. Put the text in alt: alt="${value}".`,
        hintKey: 'inputImage_altPresent_hint_fail_value',
        params: { value },
        detail: { cause: 'valueNotName', value }
      };
    })();
    const cause =
      (helpers.nameCause ? helpers.nameCause(el, { content: false }) : null) || valueCause;
    const baseOccurrence = emptyAlt
      ? {
          summary: 'This <input type="image"> has an empty alt="", so the button has no name.',
          hint: cause
            ? cause.hint
            : 'Say what the button does in alt, or name it with aria-label or aria-labelledby. A button is never decorative.',
          i18n: {
            summaryKey: 'inputImage_altPresent_summary_emptyAlt',
            hintKey: cause ? cause.hintKey : 'inputImage_altPresent_hint_emptyAlt',
            params: { element: 'input[type=image]', ...(cause ? cause.params : {}) }
          },
          data: {
            visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] },
            details: { reasonCode: 'empty_alt', ...(cause ? { nameCause: cause.detail } : {}) }
          }
        }
      : {
          summary: 'This <input type="image"> has no alt attribute, so the button has no name.',
          hint: cause
            ? cause.hint
            : 'Add an alt attribute that says what the button does, for example alt="Search".',
          i18n: {
            summaryKey: 'inputImage_altPresent_summary_fail',
            hintKey: cause ? cause.hintKey : 'inputImage_altPresent_hint_fail',
            params: { element: 'input[type=image]', ...(cause ? cause.params : {}) }
          },
          data: {
            visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] },
            details: { reasonCode: 'missing_alt', ...(cause ? { nameCause: cause.detail } : {}) }
          }
        };

    if (helpers && typeof helpers.reportOccurrence === 'function') {
      occurrences.push(helpers.reportOccurrence(el, baseOccurrence));
    } else {
      // Never compute selector/snippet in the rule.
      occurrences.push({ selector: '', html: '', ...baseOccurrence });
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  if (!occurrences.length && !cantTellOccurrences.length) {
    return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
  }

  const resolved = helpers.resolveTieredOutcome(
    occurrences,
    cantTellOccurrences,
    rule.defaultSeverity || 'critical'
  );
  return { ruleId: rule.ruleId, ...resolved };
}

module.exports = { id, meta, runInPage };
