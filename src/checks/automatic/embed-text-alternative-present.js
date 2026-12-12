/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check embed-text-alternative-present
 * @atomic true
 * @summary Accessible <embed> elements must provide a text alternative
 * @standard WCAG 2.2
 * @sc 1.1.1
 * @applicability
 *   Applies to <embed> elements that are exposed to assistive technologies.
 *   Elements otherwise hidden from the accessibility tree remain applicable
 *   if they are tabbable or referenced by IDREF relationships (per engine eligibility checks).
 *   role="presentation"/role="none" are excluded only when not focusable.
 *   An embed whose `type` attribute, or failing that its `src` URL's file
 *   extension, names a resource that is not an image, audio or video (an
 *   HTML page, a PDF, plain text) is excluded too: it renders no non-text
 *   content, so 1.1.1 asks nothing of it (ACT 8fc3b6's applicability, as
 *   object-text-alternative-present applies it to <object>). A Flash embed
 *   (`type="application/x-shockwave-flash"`, or with no type a `src` URL
 *   ending in `.swf`) is excluded for the same reason: no current browser
 *   runs Flash (support ended in 2021), so it draws nothing. An embed whose
 *   type cannot be told from markup stays in scope. The classification is
 *   the shared `helpers.embedsNonMedia`, the object rule's.
 * @expectation
 *   Each applicable <embed> provides a text alternative via:
 *   - an accessible name (aria-labelledby/aria-label), OR
 *   - a title attribute (best-effort fallback).
 *
 * Note: <embed> does not support fallback content in HTML, so this rule does not check children.
 * @reason-codes
 *   - `TEXT_ALTERNATIVE_MISSING` (fail): an <embed> has no name from
 *     aria-label, aria-labelledby or title.
 *     Basis: WCAG 1.1.1; accname 1.2.
 */

const id = 'embed-text-alternative-present';

const meta = {
  title: '<embed> must provide a text alternative',
  description: 'Checks that <embed> elements provide a text alternative via an accessible name.',
  i18n: {
    titleKey: 'embed_textAltPresent_title',
    descriptionKey: 'embed_textAltPresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag111', 'nontext', 'embed', 'atomic', 'automatic'],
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
      key: 'noTextAlternative',
      when: 'An <embed> that may show an image, audio or video has no name from aria-label, aria-labelledby or title.',
      why: 'A screen reader user gets no text for what the embedded content shows, so it is lost to them unless nearby text says the same.',
      i18n: {
        whenKey: 'embed_textAltPresent_severity_noTextAlternative_when',
        whyKey: 'embed_textAltPresent_severity_noTextAlternative_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '1.1.1': ['embed-text-alternative-present'] } }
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

  const getFocusableInfo =
    helpers && typeof helpers.getFocusableInfo === 'function' ? helpers.getFocusableInfo : null;

  const getAriaNameInfo =
    helpers && typeof helpers.getAriaNameInfo === 'function' ? helpers.getAriaNameInfo : null;

  const embeds = (() => {
    try {
      return [...((queryAllSmart ? queryAllSmart('embed') : queryAll('embed')) || [])];
    } catch {
      return queryAll('embed');
    }
  })();

  if (!embeds.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  let applicableCount = 0;

  const trim = (v) => (v == null ? '' : String(v)).trim();

  function computeNameInfo(el) {
    // For <embed>, treat ARIA name as primary. Do not accept HTML <label> associations.
    const flags = [];
    let aria = null;

    if (getAriaNameInfo) {
      aria = (() => {
        try {
          return getAriaNameInfo(el, ctx);
        } catch {
          return null;
        }
      })();
    }

    if (aria && aria.present && trim(aria.value)) {
      return {
        present: true,
        value: trim(aria.value),
        mechanism: aria.mechanism || 'aria',
        flags: (aria.flags || []).slice(0)
      };
    }

    const title = trim(dom.get(el, 'getAttribute') && dom.getAttribute(el, 'title'));
    if (title) {
      flags.push('title-used');
      return { present: true, value: title, mechanism: 'title', flags };
    }

    if (aria && aria.flags && aria.flags.length) {
      for (const f of aria.flags) flags.push(f);
    }

    return { present: false, value: '', mechanism: 'none', flags };
  }

  // `title` is a weaker text-alternative mechanism than aria-label/
  // aria-labelledby, it is not reliably exposed to assistive technology
  // in every context (e.g. touch/mobile), so a pass achieved only via
  // `title` is reported at reduced confidence rather than the rule's
  // default `high`.
  let anyPassedViaWeakMechanism = false;

  for (const el of embeds) {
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

    // role presentation/none exclusion only when not focusable
    // The resolved role: the attribute's first known, non-abstract token,
    // in any case (role="foo NONE" is none; role="foo" is no role at all).
    const role = (() => {
      try {
        return helpers && helpers.aria && typeof helpers.aria.getExplicitRole === 'function'
          ? helpers.aria.getExplicitRole(el)
          : '';
      } catch {
        return '';
      }
    })();
    if (role === 'presentation' || role === 'none') {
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
      // A global ARIA attribute keeps its role too (presentational roles
      // conflict resolution), as being focusable does.
      const keptByGlobal =
        typeof helpers.isPresentationalRoleIgnored === 'function' &&
        helpers.isPresentationalRoleIgnored(el);
      if (!focusable && !keptByGlobal) continue;
    }

    // A page, a document or Flash renders no non-text content (header).
    if (
      typeof helpers.embedsNonMedia === 'function' &&
      helpers.embedsNonMedia(dom.getAttribute(el, 'type'), dom.getAttribute(el, 'src'))
    )
      continue;

    applicableCount += 1;

    const name = computeNameInfo(el);
    if (name.present) {
      if (name.mechanism === 'title') anyPassedViaWeakMechanism = true;
      continue;
    }

    const eligInfo = getEligibilityInfo ? getEligibilityInfo(el, ctx, { targetSet: 'acc' }) : null;

    // Why it has none, where the page shows a cause the reader would not
    // see from the element alone (helpers.nameCause), or an alt attribute,
    // which an <embed> does not have: the hint says so.
    const embedCause = (() => {
      const raw = String(dom.getAttribute(el, 'alt') || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!raw) return null;
      const alt = raw.length > 40 ? `${raw.slice(0, 39)}…` : raw;
      return {
        hint: `Its alt="${alt}" is not read: an <embed> has no alt attribute. Move the text to aria-label.`,
        hintKey: 'embed_textAltPresent_hint_fail_alt',
        params: { alt },
        detail: { cause: 'altOnEmbed', alt }
      };
    })();
    const cause =
      (helpers.nameCause ? helpers.nameCause(el, { content: false }) : null) || embedCause;
    const baseOccurrence = {
      summary: 'This <embed> has no text alternative.',
      hint: cause
        ? cause.hint
        : 'Name it with aria-label or aria-labelledby. A title attribute also works, but less reliably.',
      i18n: {
        summaryKey: 'embed_textAltPresent_summary_fail',
        hintKey: cause ? cause.hintKey : 'embed_textAltPresent_hint_fail',
        params: { element: 'embed', ...(cause ? cause.params : {}) }
      },
      data: {
        details: {
          reasonCode: 'TEXT_ALTERNATIVE_MISSING',
          ...(cause ? { nameCause: cause.detail } : {})
        },
        visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] },
        name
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

  if (!occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'pass',
      severity: 'minor',
      confidence: anyPassedViaWeakMechanism ? 'medium' : 'high',
      occurrences: []
    };
  }

  return {
    ruleId: rule.ruleId,
    outcome: 'fail',
    severity: rule.defaultSeverity || 'serious',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
