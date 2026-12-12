/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check iframe-name-present
 * @atomic true
 * @summary <iframe>/<frame> elements must have an accessible name
 * @standard WCAG 2.2
 * @sc 4.1.2
 * @applicability
 *   Applies to <iframe>/<frame> elements that are eligible for the
 *   accessibility tree (isAccTreeEligible) AND reachable by sequential
 *   focus navigation, both conditions required, and that the author has
 *   not marked as decorative with role="none"/"presentation".
 * @expectation
 *   The element has a non-empty accessible name via aria-labelledby,
 *   aria-label, or the title attribute. Unlike most interactive elements,
 *   an iframe's name is never derived from its rendered content (the
 *   embedded document is a separate browsing context), this mirrors
 *   dialog-name-present's "name-from-author-only" reasoning.
 * @reason-codes
 *   - `IFRAME_NAME_MISSING` (fail): a focusable iframe or frame has no
 *     accessible name from aria-labelledby, aria-label or title.
 *     Basis: WCAG 4.1.2; H64; ACT cae760; HTML-AAM iframe element; accname
 *     1.2.
 * @implementation-notes
 * - Uses helpers.getAccessibleNameInfo, which already stops at
 *   aria-label/aria-labelledby/label[for]/title without falling back to
 *   subtree text content, the right shape for this element.
 * - Per ACT cae760's own Applicability text, an iframe is only in scope
 *   when it is BOTH accessibility-tree-eligible AND reachable by
 *   sequential focus navigation, unconditionally, not only as a
 *   role="none"/"presentation" exception. Unlike most elements,
 *   <iframe>/<frame> are natively focusable by default (no tabindex
 *   needed), so `tabindex="-1"` (or any negative tabindex) exempts a
 *   frame regardless of whether it also carries a role, a plain
 *   `<iframe tabindex="-1">` with no role at all is just as out of scope
 *   as `<iframe role="none" tabindex="-1">`; ACT cae760's own passed
 *   example is the roleless case. A focusable role="none"/"presentation"
 *   frame is left out too, as the comment below says: its decorative role
 *   and the focus it keeps contradict each other, which
 *   presentation-role-conflict asks about.
 *   helpers.getFocusableInfo doesn't model iframe/frame's native
 *   focusability at all, so it's computed locally here instead.
 */

// - A frame marked as decorative (role="none"/"presentation") is out of
//   scope even while it stays focusable, as the current version of ACT
//   cae760 has it: browsers disagree on whether such a frame is exposed, and
//   the contradiction between the decorative role and the focus it keeps is
//   presentation-role-conflict's to report, not this rule's.

const id = 'iframe-name-present';

const meta = {
  title: 'Frames have an accessible name',
  description:
    'Checks that <iframe>/<frame> elements expose a non-empty accessible name via aria-label, aria-labelledby, or the title attribute.',
  i18n: {
    titleKey: 'iframeNamePresent_title',
    descriptionKey: 'iframeNamePresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag412', 'structure', 'atomic', 'automatic', 'name', 'iframe'],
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
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'nameMissing',
      when: 'A focusable frame has no accessible name.',
      why: 'Screen reader users reach the frame without knowing what it holds, and must enter it and read its content to find out.',
      i18n: {
        whenKey: 'iframeNamePresent_severity_nameMissing_when',
        whyKey: 'iframeNamePresent_severity_nameMissing_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '4.1.2': ['iframe-name-present'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('iframe, frame')
    : helpers.queryAll('iframe, frame');

  const occurrences = [];
  let applicableCount = 0;

  // <iframe>/<frame> are natively focusable by default (no tabindex
  // needed), unlike most elements, only an explicit negative tabindex
  // removes them from the tab order.
  function isFrameFocusable(el) {
    try {
      const tabindexRaw = dom.get(el, 'getAttribute') ? dom.getAttribute(el, 'tabindex') : null;
      if (tabindexRaw == null) return true;
      const n = helpers.parseHtmlInteger(tabindexRaw);
      if (n !== null && n < 0) return false;
      return true;
    } catch {
      return true;
    }
  }

  for (const el of nodes) {
    if (!el || !dom.tagName(el)) continue;

    if (!isFrameFocusable(el)) continue;

    const explicitRole =
      helpers.aria && typeof helpers.aria.getExplicitRole === 'function'
        ? helpers.aria.getExplicitRole(el)
        : '';
    if (explicitRole === 'none' || explicitRole === 'presentation') continue;

    if (helpers.isAccTreeEligible) {
      const elig = helpers.isAccTreeEligible(el);
      const isEligible = typeof elig === 'boolean' ? elig : !!(elig && elig.eligible);
      if (!isEligible) continue;
    }

    applicableCount += 1;

    const nameInfo = helpers.getAccessibleNameInfo
      ? helpers.getAccessibleNameInfo(el, ctx, { maxRefs: 8 })
      : null;
    if (nameInfo && nameInfo.present && nameInfo.value) continue;

    const eligInfo = helpers.getEligibilityInfo
      ? (() => {
          try {
            return helpers.getEligibilityInfo(el, ctx, { targetSet: 'acc' });
          } catch {
            return null;
          }
        })()
      : null;
    const tag = dom.tagName(el).toLowerCase();

    // Why it has none, where the page shows a cause the reader would not
    // see from the element alone (helpers.nameCause): the hint says so.
    // A name attribute, a target for links and forms, reads like a name
    // but gives none.
    const frameCause = (() => {
      const raw = String(dom.getAttribute(el, 'name') || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!/[\p{L}\p{N}]/u.test(raw)) return null;
      const frameName = raw.length > 40 ? `${raw.slice(0, 39)}…` : raw;
      return {
        hint: `Its name="${frameName}" is a target for links and forms, not a name screen readers read. Put the text in a title attribute.`,
        hintKey: 'iframeNamePresent_hint_fail_nameAttr',
        params: { frameName },
        detail: { cause: 'nameAttribute', name: frameName }
      };
    })();
    const cause =
      (helpers.nameCause ? helpers.nameCause(el, { content: false }) : null) || frameCause;
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: 'This frame has no accessible name.',
        hint: cause
          ? cause.hint
          : 'Add a title attribute, aria-label or aria-labelledby that says what the frame contains.',
        i18n: {
          summaryKey: 'iframeNamePresent_summary_fail',
          hintKey: cause ? cause.hintKey : 'iframeNamePresent_hint_fail',
          params: { element: tag, ...(cause ? cause.params : {}) }
        },
        data: {
          details: {
            reasonCode: 'IFRAME_NAME_MISSING',
            ...(cause ? { nameCause: cause.detail } : {}),
            element: tag
          },
          visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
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
      outcome: 'fail',
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
