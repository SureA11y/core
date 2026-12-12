/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check slider-name-present
 * @atomic true
 * @summary Elements with role="slider" must have an accessible name
 * @standard WCAG 2.2
 * @sc 4.1.2
 * @applicability
 *   Applies to elements whose role attribute resolves to slider (the
 *   attribute is a fallback list: its first known, non-abstract token, in
 *   any case, is the role, so role="foo slider" counts and role="link slider"
 *   does not) that are included in the accessibility tree. An element with the matching implicit role but no role attribute
 *   is out of scope. A native <input type="range"> without the role belongs
 *   to form-control-programmatic-label-present.
 *   A custom element whose ElementInternals give it the role
 *   (this.attachInternals().role), with no role attribute naming another, is
 *   in scope too: that is its default role, and no other rule checks it.
 * @expectation
 *   The element has a non-empty accessible name from aria-label, from an
 *   aria-labelledby that resolves to non-empty text, or from title.
 *   role="slider" is name-from-author-only, so subtree text is never
 *   accepted: text sitting inside a custom slider widget is not reliably
 *   exposed as its name. On a labelable element (<input role="slider">) an
 *   associated <label> counts as well.
 *   On a text-like <input> or a <textarea>, the placeholder counts last
 *   (HTML-AAM's final name source): a placeholder-only label is a 3.3.2
 *   question, not a missing name.
 * @reason-codes
 *   - `name_missing` (fail): the slider has no accessible name from
 *     aria-label, aria-labelledby, title or an associated label.
 *     Basis: WCAG 4.1.2; F68; accname 1.2; WAI-ARIA 1.2 slider role;
 *     ACT e086e5.
 *   - `name_internals` (cantTell): the element is a custom element that may
 *     give itself a name through ElementInternals, which no script can read, so
 *     whether it has one could not be told.
 *     Basis: WCAG 4.1.2 (not settled); accname 1.2 (not settled).
 */

const id = 'slider-name-present';

const meta = {
  title: 'Sliders have an accessible name',
  description:
    'Checks that elements with role="slider" expose a non-empty accessible name. A native <input type="range"> is checked by form-control-programmatic-label-present.',
  i18n: {
    titleKey: 'sliderNamePresent_title',
    descriptionKey: 'sliderNamePresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag412', 'forms', 'atomic', 'automatic', 'name', 'slider'],
  wcagSc: ['4.1.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '4.1.2',
      title: 'Name, Role, Value',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'nameMissing',
      when: 'The slider has no accessible name, or its name could not be read.',
      why: "Screen reader users can't tell what value the slider sets without working it out from what is around it, and speech input users can't call it by name.",
      i18n: {
        whenKey: 'sliderNamePresent_severity_nameMissing_when',
        whyKey: 'sliderNamePresent_severity_nameMissing_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '4.1.2': ['slider-name-present'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;
  const getEligibilityInfo =
    helpers && typeof helpers.getEligibilityInfo === 'function' ? helpers.getEligibilityInfo : null;

  function normalizeWs(s) {
    return String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getAttr(el, name) {
    try {
      if (!el || !dom.get(el, 'getAttribute')) return '';
      return normalizeWs(dom.getAttribute(el, name));
    } catch {
      return '';
    }
  }

  // The name the control's associated <label>s give it, in document order,
  // each read as accname reads a label (helpers.getAssociatedLabelsNameInfo).
  function getNativeLabelText(el) {
    if (!helpers || typeof helpers.getAssociatedLabelsNameInfo !== 'function') return '';
    try {
      const info = helpers.getAssociatedLabelsNameInfo(el, ctx);
      return normalizeWs(info && info.value);
    } catch {
      return '';
    }
  }

  function resolveAriaLabelledbyText(document, el, maxRefs) {
    const raw = getAttr(el, 'aria-labelledby');
    if (!raw) {
      // References a script set as elements (el.ariaLabelledByElements)
      // leave the attribute empty; the shared helper reads them.
      if (helpers.getAriaLabelledByInfo) {
        try {
          const info = helpers.getAriaLabelledByInfo(el, ctx, { maxRefs: maxRefs || 8 });
          return normalizeWs(info && info.value);
        } catch {}
      }
      return '';
    }
    // Delegates to the shared getTextFromIdRefs helper instead of computing
    // name-from-content of the referenced element, see dialog-name-
    // present.js's identical fix for the full rationale (an <iframe>
    // aria-labelledby target's only name source is its title attribute,
    // which name-from-content alone can never see).
    if (helpers.getTextFromIdRefs) {
      try {
        const r = helpers.getTextFromIdRefs(raw, ctx, { maxRefs: maxRefs || 8 }, el);
        return normalizeWs(r && r.text);
      } catch {}
    }
    return '';
  }

  // Naming rules apply only to elements included in the accessibility tree
  // (ACT c487ae and siblings), which excludes focusable aria-hidden content.
  // aria-hidden-focus (ACT 6cfa84) covers that markup instead.
  function isEligibleAcc(helpers, el, ctx) {
    const fn =
      helpers && typeof helpers.isIncludedInAccessibilityTree === 'function'
        ? helpers.isIncludedInAccessibilityTree
        : helpers && typeof helpers.isAccTreeEligible === 'function'
          ? helpers.isAccTreeEligible
          : null;
    if (!fn) return true;
    try {
      const r = fn(el, ctx);
      if (typeof r === 'boolean') return r;
      return !!(r && r.eligible);
    } catch {
      return true;
    }
  }

  const occurrences = [];
  // Custom elements whose internals no script can read (internalsQuestion).
  const questions = [];
  let applicableCount = 0;

  // Native input[type=range] belongs to
  // form-control-programmatic-label-present.
  // The role attribute is a fallback list matched in any case: select by
  // token, then keep the elements whose resolved role (the first known,
  // non-abstract token) is slider. role="foo slider" and role="SLIDER" count;
  // role="link slider" is a link.
  const selector = '[role~="slider" i]';
  const nodes = (
    helpers.queryAllSmart
      ? helpers.queryAllSmart(selector, { internalsRoles: true })
      : helpers.queryAll(selector)
  ).filter((el) => {
    try {
      return helpers.aria.getAuthorRole(el) === 'slider';
    } catch {
      return false;
    }
  });

  function evaluate(el, kind) {
    const ariaLabel = getAttr(el, 'aria-label');
    if (ariaLabel) return { ok: true, method: 'aria-label' };

    const ariaLabelledby = resolveAriaLabelledbyText(document, el, 8);
    if (ariaLabelledby) return { ok: true, method: 'aria-labelledby' };

    const title = getAttr(el, 'title');
    if (title) return { ok: true, method: 'title' };

    // An associated <label> names any labelable host, whether it is a
    // native <input type="range"> or carries role="slider"
    // (<input type="number" role="slider">); getAssociatedLabelElements
    // returns nothing for a non-labelable one.
    const lab = getNativeLabelText(el);
    if (lab) return { ok: true, method: 'label' };
    if (kind === 'native-slider') return { ok: false, method: 'none' };

    // HTML-AAM's last name source for a text-like <input> or a <textarea>,
    // after title: the placeholder. A placeholder-only label is a 3.3.2
    // question, not a missing name.
    if (helpers.getNativeHostNameInfo) {
      try {
        const host = helpers.getNativeHostNameInfo(el, ctx, { placeholder: true });
        if (host && host.present) return { ok: true, method: host.mechanism };
      } catch {}
    }

    // role="slider" is name-from-author-only per WAI-ARIA (unlike e.g.
    // role="option"/"tab"), so it must NOT fall back to subtree content,
    // visible text near/inside a custom slider widget is not reliably
    // exposed as its accessible name by assistive technologies.
    return { ok: false, method: 'none' };
  }

  for (const el of nodes) {
    if (!el) continue;
    if (!isEligibleAcc(helpers, el, ctx)) continue;

    const tag = (dom.tagName(el) || '').toLowerCase();
    const type = getAttr(el, 'type').toLowerCase();
    const role = helpers.aria.getAuthorRole(el);

    let kind;
    if (tag === 'input' && type === 'range') kind = 'native-slider';
    else if (role === 'slider') kind = 'aria-slider';
    else continue;

    applicableCount += 1;

    const res = evaluate(el, kind);
    if (res.ok) continue;
    // A custom element may name itself through ElementInternals
    // (helpers.getInternalsNameInfo).
    const internalsName =
      typeof helpers.getInternalsNameInfo === 'function'
        ? helpers.getInternalsNameInfo(el, ctx)
        : null;
    if (internalsName && internalsName.status === 'named') continue;
    if (internalsName && internalsName.status === 'unknown') {
      questions.push(helpers.reportOccurrence(el, helpers.internalsQuestion(el, 'name')));
      continue;
    }

    const eligInfo = getEligibilityInfo
      ? (() => {
          try {
            return getEligibilityInfo(el, ctx, { targetSet: 'acc' });
          } catch {
            return null;
          }
        })()
      : null;

    // Why it has none, where the page shows a cause the reader would not
    // see from the element alone (helpers.nameCause): the hint says so.
    const cause = helpers.nameCause ? helpers.nameCause(el, { content: false }) : null;
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: 'This slider has no accessible name.',
        hint: cause
          ? cause.hint
          : 'Provide a label, aria-label, or aria-labelledby so assistive technologies can identify the slider.',
        i18n: {
          summaryKey: 'sliderNamePresent_summary_fail',
          hintKey: cause ? cause.hintKey : 'sliderNamePresent_hint_fail',
          params: { kind, ...(cause ? cause.params : {}) }
        },
        data: {
          details: {
            reasonCode: 'name_missing',
            ...(cause ? { nameCause: cause.detail } : {}),
            controlType: kind,
            methodTried: res.method
          },
          visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  // Tiered only when there is a question, so a plain failure reads as before.
  if (questions.length) {
    return {
      ruleId: rule.ruleId,
      ...helpers.resolveTieredOutcome(occurrences, questions, rule.defaultSeverity || 'serious')
    };
  }
  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'fail',
      severity: rule.defaultSeverity || 'serious',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
