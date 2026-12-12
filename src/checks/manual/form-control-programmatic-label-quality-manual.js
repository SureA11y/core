/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check form-control-programmatic-label-quality
 * @atomic true
 * @summary Form controls should have a label shown on screen
 * @standard WCAG 2.2
 * @sc 3.3.2
 * @applicability
 *   Applies to labelable native form controls exposed to assistive technologies:
 *     - input (excluding type=hidden|submit|reset|button|image)
 *     - select
 *     - textarea
 *   role="presentation"/"none" are excluded only when not focusable.
 *   A control not drawn on screen is excluded: transparent (opacity 0, its
 *   own or an ancestor's) or clipped away (as visually hidden text is), as
 *   a checkbox hidden behind a styled toggle is. It has no visible label to
 *   judge; its visible stand-in does.
 *   Only controls that have a programmatic name count: a control with none
 *   is form-control-programmatic-label-present's finding, not
 *   a question about how good its name is.
 * @expectation
 *   If a control has a programmatic name, it should not come ONLY from:
 *     - placeholder (non-empty)
 *     - title (non-empty)
 *     - aria-label
 *     - aria-labelledby whose every referenced element is unrendered
 *       (hidden, display:none, visibility:hidden)
 *   Prefer an associated <label> or aria-labelledby pointing at visible text.
 * @reports
 *   - `labelMethod`: where the control's label comes from: `placeholder`,
 *     `title`, `aria-label` or `aria-labelledby`.
 *   - `reasonCode`: `label_from_placeholder_primary`, `label_from_title_primary`,
 *     `label_from_aria_label_only` or `label_from_hidden_labelledby`.
 *   - `sourceText`: the label text, up to 120 characters.
 *   - `labelledbyTargets` (`label_from_hidden_labelledby`): the elements
 *     aria-labelledby points at (`#id`), with `hiddenBy` and, when an
 *     ancestor carries it, `hiddenByElement`, for a single target.
 * @reason-codes
 *   - `label_from_aria_label_only` (cantTell): the field's name comes from
 *     aria-label, which is not shown on screen, so whether a visible label
 *     sits next to it needs checking.
 *     Basis: WCAG 3.3.2 (not settled); H44.
 *   - `label_from_hidden_labelledby` (cantTell): the field's name comes from
 *     aria-labelledby pointing only at hidden elements, so no label it names
 *     is shown on screen.
 *     Basis: WCAG 3.3.2 (not settled); H44.
 *   - `label_from_placeholder_primary` (cantTell): the field's only label is
 *     its placeholder, which disappears once someone types.
 *     Basis: WCAG 3.3.2 (not settled); H44; HTML-AAM 4.1.1.
 *   - `label_from_title_primary` (cantTell): the field's only label is its
 *     title, which is shown only on mouse hover.
 *     Basis: WCAG 3.3.2 (not settled); H44; HTML-AAM 4.1.1.
 * @note
 *   Mapped to SC 3.3.2 Labels or Instructions, not 4.1.2: a control named
 *   by title or placeholder has an accessible name, so 4.1.2 is met (WCAG
 *   lists title as sufficient technique H65), but 3.3.2's label is "presented
 *   to all users", which a title (shown only on hover) and a placeholder
 *   (gone once the user types) are not. It replaces label-title-only, whose
 *   findings were a subset of this rule's.
 *
 *   aria-label and aria-labelledby to hidden text are flagged as a
 *   potential issue: visible text beside the
 *   control that is not linked to it still meets 3.3.2, and markup can't
 *   tell. Two scope choices: a visually
 *   hidden (clipped) <label> or aria-labelledby target is not flagged, since
 *   that text was placed on purpose and often repeats a visible cue; and
 *   aria-labelledby with at least one rendered target is not flagged.
 */

const id = 'form-control-programmatic-label-quality';

const meta = {
  title: 'Form controls should have a label shown on screen',
  description:
    'Flags form controls whose accessible name comes from placeholder, title, aria-label, or aria-labelledby pointing only at hidden text, none of which is a label shown on screen. Prefer a visible <label>, or aria-labelledby pointing at visible text.',
  i18n: {
    titleKey: 'formControl_programmaticLabelQuality_title',
    descriptionKey: 'formControl_programmaticLabelQuality_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag332', 'forms', 'labels', 'quality', 'atomic', 'manual'],
  wcagSc: ['3.3.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '3.3.2',
      title: 'Labels or Instructions',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'moderate',
      key: 'placeholderOnly',
      when: "The field's only label is its placeholder, which disappears once someone types.",
      why: 'The label shows until someone types; after that, people who see the page must remember it or clear the field to read it again.',
      reasonCodes: ['label_from_placeholder_primary'],
      i18n: {
        whenKey: 'formControl_programmaticLabelQuality_severity_placeholderOnly_when',
        whyKey: 'formControl_programmaticLabelQuality_severity_placeholderOnly_why'
      }
    },
    {
      severity: 'serious',
      key: 'noVisibleLabel',
      when: 'The field shows no label: its name comes only from aria-label, hidden elements or a title.',
      why: 'Screen readers read its name, but people who see the page get no label and have to work out what to enter from what is around it.',
      reasonCodes: [
        'label_from_aria_label_only',
        'label_from_hidden_labelledby',
        'label_from_title_primary'
      ],
      i18n: {
        whenKey: 'formControl_programmaticLabelQuality_severity_noVisibleLabel_when',
        whyKey: 'formControl_programmaticLabelQuality_severity_noVisibleLabel_why'
      }
    }
  ],
  category: 'understandable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {
    facetsBySc: {
      '3.3.2': ['form-control-visible-label-quality']
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, root, helpers, rule } = ctx;
  const safeRoot = root || document;

  const queryAllSmart =
    helpers && typeof helpers.queryAllSmart === 'function' ? helpers.queryAllSmart : null;

  const isAccTreeEligible =
    helpers && typeof helpers.isAccTreeEligible === 'function' ? helpers.isAccTreeEligible : null;
  const getEligibilityInfo =
    helpers && typeof helpers.getEligibilityInfo === 'function' ? helpers.getEligibilityInfo : null;

  const isDomVisibleEligible =
    helpers && typeof helpers.isDomVisibleEligible === 'function'
      ? helpers.isDomVisibleEligible
      : null;

  const getFocusableInfo =
    helpers && typeof helpers.getFocusableInfo === 'function' ? helpers.getFocusableInfo : null;

  const getLabelMethod =
    helpers && typeof helpers.getLabelMethod === 'function' ? helpers.getLabelMethod : null;

  const trim = (v) => (v == null ? '' : String(v)).trim();

  const metrics = {
    applicableCount: 0,
    flaggedCount: 0,
    notShownCount: 0,
    byMethod: { label: 0, 'aria-labelledby': 0, 'aria-label': 0, title: 0, placeholder: 0, none: 0 }
  };

  function safeQueryAll(sel) {
    try {
      if (queryAllSmart) return [...(queryAllSmart(sel) || [])];
      return safeRoot && dom.get(safeRoot, 'querySelectorAll')
        ? [...dom.querySelectorAll(safeRoot, sel)]
        : [];
    } catch {
      return [];
    }
  }

  function isEligibleAcc(el) {
    if (!isAccTreeEligible) return true;
    try {
      const r = isAccTreeEligible(el, ctx);
      if (typeof r === 'boolean') return r;
      return !!(r && r.eligible);
    } catch {
      return true;
    }
  }

  // 3.3.2 is about the label people see, so a control that isn't drawn has
  // no visible label to judge: a checkbox made transparent or clipped away
  // behind a styled toggle, whose visible stand-in is labelled instead.
  // Style only (opacity, clip on the control or an ancestor), so the result
  // doesn't depend on layout.
  function isShownOnScreen(el) {
    try {
      if (isDomVisibleEligible) {
        const r = isDomVisibleEligible(el, ctx, { visibilityMode: 'styleOnly' });
        if (r && r.eligible === false) return false;
      }
      if (helpers && typeof helpers.isClipHidden === 'function') {
        const view = (dom.ownerDocument(el) && dom.defaultView(dom.ownerDocument(el))) || null;
        // Bounded as a safety net only: a walk up a real tree always ends.
        for (
          let n = el, i = 0;
          n && dom.nodeType(n) === 1 && i < 100000;
          n = dom.parentElement(n), i++
        ) {
          const cs = view && view.getComputedStyle ? view.getComputedStyle(n) : null;
          if (
            cs &&
            (typeof helpers.isElementClipHidden === 'function'
              ? helpers.isElementClipHidden(n, cs)
              : helpers.isClipHidden(cs))
          )
            return false;
          // jsdom neither computes clip nor keeps its value intact
          // (rect(0 0 0 0) reads back as rect(0px)), so read the declaration
          // as written in the style attribute too.
          const declared = String(dom.getAttribute(n, 'style') || '');
          const clip = /(?:^|;)\s*clip\s*:\s*([^;]+)/i.exec(declared);
          const clipPath = /(?:^|;)\s*clip-path\s*:\s*([^;]+)/i.exec(declared);
          if (
            cs &&
            (clip || clipPath) &&
            helpers.isClipHidden({
              position: cs.position,
              clip: clip ? clip[1].trim() : '',
              clipPath: clipPath ? clipPath[1].trim() : ''
            })
          )
            return false;
          // A modal dialog or an open popover is drawn in the top layer,
          // where its ancestors' clip and clip-path don't reach it.
          if (helpers.inTopLayer(n)) break;
        }
      }
    } catch {
      return true;
    }
    return true;
  }

  // getLabelMethod is provided by the shared dom-helpers bundle that
  // dom-runner.js always constructs for every rule execution (built-in or
  // custom); see createDomHelpers's own getLabelMethod, which implements
  // this exact <label>/aria-labelledby/aria-label/title/placeholder
  // priority order. No local reimplementation is needed as a fallback.
  function getLabelMethodSafe(el) {
    if (!getLabelMethod) return { method: 'none', value: '' };
    try {
      const r = getLabelMethod(el, ctx);
      const m = r && typeof r.method === 'string' ? r.method : 'none';
      const v = r && r.value != null ? trim(r.value) : '';
      if (!Object.prototype.hasOwnProperty.call(metrics.byMethod, m))
        return { method: 'none', value: '' };
      return { method: m, value: v };
    } catch {
      return { method: 'none', value: '' };
    }
  }

  // Whether any element aria-labelledby points at is rendered. Style only,
  // so visually hidden (clipped) text counts as rendered, as it does for a
  // visually hidden <label>: someone placed that text on purpose, and markup
  // can't tell whether it repeats a visible cue.
  // The references may be ids or elements set from script.
  function hasRenderedLabelledByRef(el) {
    for (const ref of helpers.getRefElements(el, 'aria-labelledby', ctx)) {
      if (!isDomVisibleEligible) return true;
      try {
        const r = isDomVisibleEligible(ref, ctx, {
          visibilityMode: 'styleOnly',
          ignoreOpacity: true
        });
        if (r && r.eligible) return true;
      } catch {
        return true;
      }
    }
    return false;
  }

  // The elements aria-labelledby points at, none of them rendered, and what
  // hides them, for the message: the target, its text, and the CSS or
  // attribute on it or on the ancestor that carries it.
  function hiddenLabelledby(el, text) {
    let refs;
    try {
      refs = [...helpers.getRefElements(el, 'aria-labelledby', ctx)];
    } catch {
      refs = [];
    }
    if (!refs.length) return null;
    const refName = (r) => {
      const rid = trim(dom.getAttribute(r, 'id') || '');
      return rid ? `#${rid}` : helpers.describeElement(r);
    };
    const target = refs.map(refName).join(' ');
    const name = text.length > 80 ? `${text.slice(0, 79)}…` : text;
    const cause =
      refs.length === 1 && typeof helpers.hiddenCause === 'function'
        ? helpers.hiddenCause(refs[0])
        : null;
    // aria-hidden leaves the text on screen: it is not what hides it here.
    if (!cause || cause.hiddenBy === 'aria-hidden="true"') {
      return {
        summary: `This form field's name, "${name}", comes from aria-labelledby pointing at ${target}, which is not shown on screen.`,
        summaryKey: 'formControl_programmaticLabelQuality_summary_labelledbyHidden',
        params: { name, target },
        detail: { labelledbyTargets: target }
      };
    }
    if (cause.element === refs[0]) {
      return {
        summary: `This form field's name, "${name}", comes from aria-labelledby pointing at ${target}, which has ${cause.hiddenBy}, so no label is shown on screen.`,
        summaryKey: 'formControl_programmaticLabelQuality_summary_labelledbyHiddenOwn',
        params: { name, target, hiddenBy: cause.hiddenBy },
        detail: { labelledbyTargets: target, hiddenBy: cause.hiddenBy }
      };
    }
    const ancestor = helpers.describeElement(cause.element);
    return {
      summary: `This form field's name, "${name}", comes from aria-labelledby pointing at ${target}, whose ancestor ${ancestor} has ${cause.hiddenBy}, so no label is shown on screen.`,
      summaryKey: 'formControl_programmaticLabelQuality_summary_labelledbyHiddenAncestor',
      params: { name, target, hiddenBy: cause.hiddenBy, ancestor },
      detail: { labelledbyTargets: target, hiddenBy: cause.hiddenBy, hiddenByElement: ancestor }
    };
  }

  // Native controls only
  const selector =
    'input:not([type="hidden"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="image"]),select,textarea';

  const nodes = safeQueryAll(selector);

  if (!nodes.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'notApplicable',
      severity: 'minor',
      occurrences: [],
      data: { details: { metrics } }
    };
  }

  const occurrences = [];

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    if (!isEligibleAcc(el)) continue;
    if (!isShownOnScreen(el)) {
      metrics.notShownCount += 1;
      continue;
    }

    // The resolved role: the first token naming a known role, in any case.
    const role = (() => {
      try {
        return helpers.aria.getExplicitRole(el);
      } catch {
        return '';
      }
    })();

    let fi = null;
    if (getFocusableInfo) {
      try {
        fi = getFocusableInfo(el, ctx);
      } catch {
        fi = null;
      }
    }
    const tabbable = !!(fi && fi.tabbable);

    if ((role === 'presentation' || role === 'none') && !tabbable) continue;

    const label = getLabelMethodSafe(el);
    const method = label && typeof label.method === 'string' ? label.method : 'none';
    if (Object.prototype.hasOwnProperty.call(metrics.byMethod, method))
      metrics.byMethod[method] += 1;
    else metrics.byMethod.none += 1;
    if (method === 'none') continue;

    metrics.applicableCount += 1;

    const isWeakPrimary = method === 'title' || method === 'placeholder';
    const isUnseenName =
      method === 'aria-label' || (method === 'aria-labelledby' && !hasRenderedLabelledByRef(el));
    if (!isWeakPrimary && !isUnseenName) continue;

    metrics.flaggedCount += 1;

    const vf = getEligibilityInfo ? getEligibilityInfo(el, ctx, { targetSet: 'acc' }) : null;
    const element = (dom.tagName(el) || '').toLowerCase();
    const sourceText = label && label.value ? String(label.value).slice(0, 120) : '';

    let reasonCode;
    let message;
    if (isWeakPrimary) {
      reasonCode =
        method === 'title' ? 'label_from_title_primary' : 'label_from_placeholder_primary';
      message = {
        summary: `This form field is labelled only by its ${method} attribute.`,
        hint: 'Give it a <label> that stays visible, or point aria-labelledby at visible text. A placeholder disappears once someone types, and a title shows only on hover.',
        summaryKey: 'formControl_programmaticLabelQuality_summary_cantTell',
        hintKey: 'formControl_programmaticLabelQuality_hint_cantTell'
      };
    } else {
      reasonCode =
        method === 'aria-label' ? 'label_from_aria_label_only' : 'label_from_hidden_labelledby';
      message = {
        summary: `This form field's name comes from ${method}, which is not shown on screen.`,
        hint: 'Check that a visible label or instruction sits next to the control. If there is none, add a <label> or point aria-labelledby at visible text.',
        summaryKey: 'formControl_programmaticLabelQuality_summary_unseenName',
        hintKey: 'formControl_programmaticLabelQuality_hint_unseenName'
      };
      if (method === 'aria-labelledby') {
        const hidden = hiddenLabelledby(el, sourceText);
        if (hidden) {
          message.summary = hidden.summary;
          message.summaryKey = hidden.summaryKey;
          message.params = hidden.params;
          message.detail = hidden.detail;
        }
      }
    }

    const baseOccurrence = {
      summary: message.summary,
      hint: message.hint,
      i18n: {
        summaryKey: message.summaryKey,
        hintKey: message.hintKey,
        params: { element, method, ...(message.params || {}) }
      },
      data: {
        visibilityFilter: vf || { targetSet: 'acc', accEligible: null, reasons: [] },
        details: {
          reasonCode,
          labelMethod: method,
          labelStrength: isWeakPrimary ? 'weak' : 'medium',
          recommendedMethods: ['label', 'aria-labelledby'],
          sourceText,
          ...(message.detail || {})
        }
      }
    };

    if (helpers && typeof helpers.reportOccurrence === 'function') {
      occurrences.push(helpers.reportOccurrence(el, baseOccurrence));
    } else {
      occurrences.push({ selector: '', html: '', ...baseOccurrence });
    }
  }

  if (metrics.applicableCount === 0) {
    return {
      ruleId: rule.ruleId,
      outcome: 'notApplicable',
      severity: 'minor',
      occurrences: [],
      data: { details: { metrics } }
    };
  }

  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'serious',
      occurrences,
      data: { details: { metrics } }
    };
  }

  // No named control relies on title or placeholder as its primary label.
  return {
    ruleId: rule.ruleId,
    outcome: 'pass',
    severity: 'minor',
    occurrences: [],
    data: { details: { metrics } }
  };
}

module.exports = { id, meta, runInPage };
