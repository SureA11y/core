/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check svg-text-alternative-present
 * @atomic true
 * @summary Accessible <svg> elements must provide a text alternative
 * @standard WCAG 2.2
 * @sc 1.1.1
 * @applicability
 *   Applies to inline <svg> elements that are exposed to assistive technologies AND appear intended to be conveyed.
 *   "Intended to be conveyed" is approximated deterministically by at least one of:
 *     - role="img" or role="graphics-symbol" on the SVG root element
 *       itself (the WAI-ARIA Graphics Module role, alongside img).
 *       role="graphics-document" is the <svg>'s implicit role (SVG-AAM),
 *       so restating it signals nothing: such an <svg> is judged as a
 *       plain one, as Chromium exposes it. Does NOT extend to arbitrary
 *       role="img"/"graphics-symbol"/"graphics-document" descendants
 *       nested inside an <svg>. This check's scope is the <svg> root
 *       only; role-img-text-alternative-present covers those same three
 *       roles on any other element, including nested SVG shapes (ACT
 *       7d6734's own failed example: a bare `<svg>` root with a nested
 *       `<circle role="graphics-symbol">`).
 *     - a non-blank aria-label / aria-labelledby (aria-label="" names
 *       nothing and signals no intent)
 *     - <title> or <desc> present as a direct child, wherever it is among the
 *       children (SVG-AAM); the first of each counts (desc alone is an
 *       applicability signal only, see @expectation)
 *     - focusable/tabbable (e.g., tabindex, native focusability)
 *
 *   Images with role="presentation" or role="none" are excluded only when they are not focusable.
 *   Elements otherwise hidden from the accessibility tree remain applicable
 *   if they are tabbable-focusable or referenced by IDREF relationships (per engine eligibility checks).
 * @expectation
 *   Each applicable <svg> element provides a text alternative via:
 *     - non-empty text in its first direct child <title>, wherever it is
 *       among the children (an empty first <title> names nothing), OR
 *     - an ARIA name (aria-label / aria-labelledby).
 *   A <desc> element alone does NOT satisfy this, per the SVG Accessibility
 *   API Mappings spec §7.1, <desc> only ever contributes to the accessible
 *   DESCRIPTION, never the accessible NAME. An <svg> with only a
 *   <desc> and no <title>/ARIA name is still "applicable" (desc signals
 *   authorial intent) but fails.
 * @reason-codes
 *   - `TEXT_ALTERNATIVE_MISSING` (fail): an <svg> that appears meant to
 *     convey something has no <title> child with text and no name from
 *     aria-label or aria-labelledby.
 *     Basis: WCAG 1.1.1; ACT 7d6734; SVG-AAM; accname 1.2.
 */

const id = 'svg-text-alternative-present';

const meta = {
  title: '<svg> must provide a text alternative',
  description:
    'Checks that inline <svg> elements provide a text alternative via a <title> element or an ARIA name (a <desc> element alone does not count).',
  i18n: {
    titleKey: 'svg_textAltPresent_title',
    descriptionKey: 'svg_textAltPresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag111', 'svg', 'nontext', 'images', 'atomic', 'automatic'],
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
      when: 'An <svg> that appears meant to convey something has no <title> child with text and no name from aria-label or aria-labelledby.',
      why: 'A screen reader user gets no text for what the image shows, so its content is lost to them unless nearby text says the same.',
      i18n: {
        whenKey: 'svg_textAltPresent_severity_noTextAlternative_when',
        whyKey: 'svg_textAltPresent_severity_noTextAlternative_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '1.1.1': ['svg-text-alternative-present']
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

  const getFocusableInfo =
    helpers && typeof helpers.getFocusableInfo === 'function' ? helpers.getFocusableInfo : null;

  const getAriaNameInfo =
    helpers && typeof helpers.getAriaNameInfo === 'function' ? helpers.getAriaNameInfo : null;

  function trim(v) {
    try {
      return (v == null ? '' : String(v)).trim();
    } catch {
      return '';
    }
  }

  // An SVG element's first direct child <title> or <desc>, wherever it is
  // among the children (SVG-AAM: "a direct child title element", "a direct
  // child desc element"; helpers.getSvgChildText).
  function svgChildText(svg, tag) {
    try {
      return helpers && typeof helpers.getSvgChildText === 'function'
        ? helpers.getSvgChildText(svg, tag)
        : '';
    } catch {
      return '';
    }
  }

  function nonEmptyTitleText(svg) {
    return svgChildText(svg, 'title');
  }

  function nonEmptyDescText(svg) {
    return svgChildText(svg, 'desc');
  }

  function isFocusable(svg) {
    if (getFocusableInfo) {
      const fi = (() => {
        try {
          return getFocusableInfo(svg, ctx);
        } catch {
          return null;
        }
      })();
      return !!(fi && fi.focusable);
    }
    // deterministic fallback: tabindex presence/valid number
    try {
      const tabindex =
        svg && dom.get(svg, 'getAttribute') ? dom.getAttribute(svg, 'tabindex') : null;
      return tabindex != null && ctx.helpers.parseHtmlInteger(tabindex) !== null;
    } catch {
      return false;
    }
  }

  const svgs = (() => {
    try {
      return [...((queryAllSmart ? queryAllSmart('svg') : queryAll('svg')) || [])];
    } catch {
      return queryAll('svg');
    }
  })();

  if (!svgs.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  let applicableCount = 0;

  for (const el of svgs) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    // Applicability step 1: only acc-tree eligible nodes (with helper exceptions)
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

    // Applicability step 2: role (presentation/none) exclusion only when not focusable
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

    const focusable = isFocusable(el);

    if (role === 'presentation' || role === 'none') {
      // A global ARIA attribute keeps its role too (presentational roles
      // conflict resolution), as being focusable does.
      const keptByGlobal =
        typeof helpers.isPresentationalRoleIgnored === 'function' &&
        helpers.isPresentationalRoleIgnored(el);
      if (!focusable && !keptByGlobal) continue;
    }

    // Applicability step 3: intent signal gating (computed once per element)
    // A blank aria-label or aria-labelledby names nothing, so it signals no
    // intent to convey: <svg aria-label=""> is not taken for an image. References
    // a script set as elements (el.ariaLabelledByElements) leave the attribute
    // empty and still name it.
    let hasAriaNamingAttr = false;
    try {
      hasAriaNamingAttr =
        !!trim(dom.getAttribute(el, 'aria-label')) ||
        !!trim(dom.getAttribute(el, 'aria-labelledby')) ||
        (typeof helpers.getReflectedRefs === 'function' &&
          helpers.getReflectedRefs(el, 'aria-labelledby').length > 0);
    } catch {}

    const titleText = nonEmptyTitleText(el);
    const descText = titleText ? '' : nonEmptyDescText(el); // avoid second scan if title already passes
    const hasTitleOrDesc = !!(titleText || descText);

    // role="graphics-document" restates the <svg>'s implicit role: no intent.
    const hasIntent =
      role === 'img' ||
      role === 'graphics-symbol' ||
      hasAriaNamingAttr ||
      hasTitleOrDesc ||
      focusable;

    if (!hasIntent) continue;

    applicableCount += 1;

    // Expectation: non-empty title/desc OR ARIA name (but only resolve name if attrs exist)
    let hasAriaName = false;
    if (hasAriaNamingAttr) {
      if (getAriaNameInfo) {
        const info = (() => {
          try {
            return getAriaNameInfo(el, ctx);
          } catch {
            return null;
          }
        })();
        hasAriaName = !!(info && info.present && trim(info.value));
      } else {
        // minimal deterministic fallback
        const ariaLabel = trim(
          (() => {
            try {
              return dom.getAttribute(el, 'aria-label');
            } catch {
              return '';
            }
          })()
        );
        const ariaLabelledby = trim(
          (() => {
            try {
              return dom.getAttribute(el, 'aria-labelledby');
            } catch {
              return '';
            }
          })()
        );
        hasAriaName = !!(ariaLabel || ariaLabelledby);
      }
    }

    // Per SVG-AAM §7.1: <desc> contributes only to the accessible
    // DESCRIPTION, never the accessible NAME, so descText does not
    // count here even though it does count toward applicability above.
    const ok = !!titleText || hasAriaName;
    if (ok) continue;

    let eligInfo = null;
    if (getEligibilityInfo) {
      try {
        eligInfo = getEligibilityInfo(el, ctx, { targetSet: 'acc' });
      } catch {
        eligInfo = null;
      }
    }

    // The hint names what the author put in place of a name, where the
    // markup shows it: a missing or empty aria-labelledby target or a blank
    // aria-label (helpers.nameCause), an alt, a <title> that is not a direct
    // child (only those are read) or is empty, or <text> drawn in it.
    const short = (v) => {
      const t = trim(String(v || '').replace(/\s+/g, ' '));
      return t.length > 40 ? `${t.slice(0, 39)}…` : t;
    };
    const svgCause = (() => {
      const alt = short(dom.getAttribute(el, 'alt'));
      if (alt) {
        return {
          hint: `Its alt="${alt}" does nothing: an <svg> has no alt attribute. Add a <title> child with that text, or aria-label="${alt}".`,
          hintKey: 'svg_textAltPresent_hint_fail_alt',
          params: { alt },
          detail: { cause: 'altOnSvg', alt }
        };
      }
      for (const t of dom.querySelectorAll(el, 'title')) {
        const parent = dom.parentElement(t);
        if (parent === el) continue;
        const text = short(dom.textContent(t));
        if (!text) continue;
        const parentTag = String(dom.tagName(parent) || '').toLowerCase();
        return {
          hint: `Its <title> ("${text}") is inside a <${parentTag}>, where it names that element, not the <svg>: only a <title> that is a direct child of the <svg> names it. Move it there.`,
          hintKey: 'svg_textAltPresent_hint_fail_nestedTitle',
          params: { text, parentTag },
          detail: { cause: 'nestedTitle', text, parent: parentTag }
        };
      }
      let emptyTitle = false;
      for (let c = dom.firstElementChild(el); c; c = dom.nextElementSibling(c)) {
        if (String(dom.localName(c) || '').toLowerCase() === 'title') emptyTitle = true;
      }
      if (emptyTitle) {
        const desc = short(descText);
        return desc
          ? {
              hint: `Its <title> is empty, and the <desc> ("${desc}") gives a description, not a name. Put the name in the <title>.`,
              hintKey: 'svg_textAltPresent_hint_fail_emptyTitleDesc',
              params: { desc },
              detail: { cause: 'emptyTitle', desc }
            }
          : {
              hint: 'Its <title> is empty, so it gives no name. Put the name in it.',
              hintKey: 'svg_textAltPresent_hint_fail_emptyTitle',
              params: {},
              detail: { cause: 'emptyTitle', desc: null }
            };
      }
      const drawn = short(
        [...dom.querySelectorAll(el, 'text')].map((t) => dom.textContent(t) || '').join(' ')
      );
      if (/[\p{L}\p{N}]/u.test(drawn)) {
        return {
          hint: `Its <text> "${drawn}" is drawn on screen, but text inside an <svg> does not name it. Add a <title> or aria-label with that text.`,
          hintKey: 'svg_textAltPresent_hint_fail_textInside',
          params: { text: drawn },
          detail: { cause: 'textInside', text: drawn }
        };
      }
      return null;
    })();
    const cause =
      (helpers.nameCause ? helpers.nameCause(el, { content: false }) : null) || svgCause;
    const baseOccurrence = {
      summary: 'This <svg> has no text alternative.',
      hint: cause
        ? cause.hint
        : 'Add a <title> with text, or name it with aria-label or aria-labelledby. A <desc> alone does not give it a name.',
      i18n: {
        summaryKey: 'svg_textAltPresent_summary_fail',
        hintKey: cause ? cause.hintKey : 'svg_textAltPresent_hint_fail',
        params: { element: 'svg', ...(cause ? cause.params : {}) }
      },
      data: {
        details: {
          reasonCode: 'TEXT_ALTERNATIVE_MISSING',
          ...(cause ? { nameCause: cause.detail } : {})
        },
        visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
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

  if (!occurrences.length) {
    return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
  }

  return {
    ruleId: rule.ruleId,
    outcome: 'fail',
    severity: rule.defaultSeverity || 'serious',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
