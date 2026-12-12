/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check presentation-role-conflict
 * @atomic true
 * @summary role="presentation"/"none" must not be combined with a global ARIA naming attribute or focusability
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies to elements whose role attribute resolves to presentation or
 *   none (the first token naming a known role, matched case-insensitively,
 *   so role="foo none" and role="NONE" count), OR an <img alt=""> carrying
 *   no explicit role of its own (empty alt gives an <img> an implicit
 *   presentation role per HTML-AAM, even with no explicit role attribute at
 *   all: `img[alt=''], [role~="none" i], [role~="presentation" i]`).
 * @expectation
 *   The element does not also carry a WAI-ARIA *global* state/property
 *   (aria-label, aria-hidden, aria-describedby, aria-live, aria-current,
 *   ...; the full global-attribute set, not just the naming ones), AND
 *   is not focusable. Per the WAI-ARIA spec's Presentational Roles
 *   Conflict Resolution section, a presentational role is "restored" to
 *   the element's implicit semantic role when either condition holds:
 *   the presentation/none role silently stops working, contradicting the
 *   author's evident intent to hide the element from the accessibility
 *   tree.
 * @reports
 *   - `role`: the presentational role in effect: `presentation` or `none`.
 *     An <img alt=""> with no role of its own reports `presentation`.
 *   - `conflictingAttrs`: the global ARIA attributes the element carries,
 *     whatever their value. One item is an attribute name, such as
 *     `aria-label`. Empty when the element has `aria-hidden="true"` or only
 *     its focusability conflicts.
 *   - `focusable`: `true` when the element can take focus, which also
 *     restores its role.
 * @reason-codes
 *   - `PRESENTATION_ROLE_CONFLICT` (cantTell): an element with
 *     role="presentation" or "none", or an <img alt="">, that carries a global
 *     aria-* attribute or can take focus, so browsers expose its own role
 *     again.
 *     It leans fail when the element has a meaningful native role.
 *     Basis: WAI-ARIA 1.2 presentational roles conflict resolution (best
 *     practice); ACT 46ca7f; HTML-AAM img.
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent.
 * - `aria-hidden="true"` (the exact valid truthy value) on the
 *   presentational element itself is EXCLUDED as a trigger on purpose,
 *   even though it's a global ARIA attribute: it removes the element from
 *   the accessibility tree unconditionally, so the "role restoration"
 *   this rule warns about never actually reaches assistive tech, making a
 *   flag misleading. Any OTHER conflicting attribute present alongside
 *   `aria-hidden="true"` is equally inert for the same reason and is not
 *   flagged either. An `aria-hidden=""` (empty/invalid value, does NOT
 *   hide) still triggers normally. Focusability is unaffected by this
 *   exemption (see the code comment at the check site).
 * - The conflicting-attribute set is the full list of ARIA attributes
 *   marked `global: true`, not a narrower naming-only list.
 * - Not applying an implicit-role applicability gate on purpose, one that
 *   would make the check inapplicable to role="presentation" on elements
 *   with no native implicit role to suppress (e.g. `<div
 *   role="presentation" aria-hidden="true">`: a <div> has no native role,
 *   so there's nothing for the presentational role to "conflict" with).
 *   surea11y stays broader/more cautious here rather than narrower, which
 *   is the safer direction to diverge in. Adding that gate later would
 *   need a native-implicit-role table, which doesn't exist yet.
 * - Focusability is computed via helpers.getFocusableInfo (native +
 *   tabindex), same helper aria-hidden-focus already relies on. A
 *   `:disabled` or otherwise non-focusable element is not flagged.
 * - An `<img alt="">` carrying an explicit role of its own (e.g. `<img
 *   alt="" role="img" aria-label="Logo">`) is out of scope: the explicit
 *   role wins over the presentation role empty alt would otherwise confer,
 *   so nothing presentational is left to conflict with. An explicit role
 *   whose tokens are all unknown confers nothing either, and the empty alt
 *   still applies.
 */

const id = 'presentation-role-conflict';

const meta = {
  title: 'Presentational role must not conflict with a global ARIA attribute or focusability',
  description:
    'Checks that role="presentation"/"none" (including an <img alt=""> implicit presentation role) is not combined with a global ARIA attribute (aria-label, aria-hidden, aria-describedby, ...) or focusability (tabindex/native).',
  i18n: {
    titleKey: 'presentationRoleConflict_title',
    descriptionKey: 'presentationRoleConflict_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'aria', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'minor',
  severities: [
    {
      severity: 'minor',
      key: 'roleExposed',
      when: 'An element marked presentational is exposed with its own role, because it has a global ARIA attribute or can take focus.',
      why: 'Assistive technology announces a role the author meant to hide, which adds noise but takes nothing away.',
      i18n: {
        whenKey: 'presentationRoleConflict_severity_roleExposed_when',
        whyKey: 'presentationRoleConflict_severity_roleExposed_why'
      }
    }
  ],
  category: 'robust',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {}
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  // The full set of ARIA attributes marked `global: true` per the WAI-ARIA
  // spec. Any of these present on a presentational element restores its
  // implicit role, not just the naming ones.
  const CONFLICTING_ATTRS = [
    'aria-atomic',
    'aria-braillelabel',
    'aria-brailleroledescription',
    'aria-busy',
    'aria-controls',
    'aria-current',
    'aria-describedby',
    'aria-description',
    'aria-details',
    'aria-disabled',
    'aria-dropeffect',
    'aria-errormessage',
    'aria-flowto',
    'aria-grabbed',
    'aria-haspopup',
    'aria-hidden',
    'aria-invalid',
    'aria-keyshortcuts',
    'aria-label',
    'aria-labelledby',
    'aria-live',
    'aria-owns',
    'aria-relevant',
    'aria-roledescription'
  ];

  const getFocusableInfo =
    helpers && typeof helpers.getFocusableInfo === 'function' ? helpers.getFocusableInfo : null;

  const ariaHelpers = helpers && helpers.aria ? helpers.aria : null;

  // The role attribute holds a fallback list; the first token naming a real
  // role wins, case-insensitively, and unknown tokens are skipped over.
  // Returns '' when the element has no role attribute or none of its tokens
  // name a role: the cases where an <img alt=""> keeps the presentation role
  // empty alt gives it.
  function getEffectiveRoleToken(el) {
    return ariaHelpers ? ariaHelpers.getExplicitRole(el) : '';
  }

  // Token match, case-insensitive; the resolved-role check in the loop drops
  // fallback lists whose first known token is some other role.
  const selector = '[role~="presentation" i], [role~="none" i], img[alt=""]';
  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart(selector)
    : helpers.queryAll(selector);

  const occurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    // An explicit role other than presentation/none (e.g. role="link none",
    // or an <img alt=""> with role="img") overrides any presentation role,
    // leaving no presentational intent to conflict with.
    const roleToken = getEffectiveRoleToken(el);
    if (roleToken && roleToken !== 'presentation' && roleToken !== 'none') continue;

    applicableCount += 1;

    // Presence, not value truthiness: the WAI-ARIA role-conflict-resolution
    // rule triggers on a global ARIA attribute being SPECIFIED at all, even
    // with an empty value, e.g. <img alt="" aria-hidden="">, where
    // aria-hidden="" (empty string) is still a specified attribute. A
    // truthy-value check would miss this.
    let present = CONFLICTING_ATTRS.filter((attr) =>
      dom.get(el, 'hasAttribute') ? dom.hasAttribute(el, attr) : dom.getAttribute(el, attr) != null
    );

    // aria-hidden="true" (the exact, valid truthy value, not the
    // empty-string case above, which never actually hides anything) is a
    // special case: it removes the element and its subtree from the
    // accessibility tree unconditionally, independent of role. That makes
    // the "role restoration" this rule warns about ("...which restores its
    // implicit role and cancels the presentational intent") factually
    // inert. No AT will ever expose the restored role OR any of the other
    // conflicting attributes (aria-label, aria-describedby, ...) present
    // alongside it, since the whole element stays out of the tree
    // regardless. This pattern is extremely common (e.g. <svg
    // role="presentation" aria-hidden="true"> decorative icons, a
    // defensive belt-and-suspenders double-hide, not an authoring mistake).
    // Focusability is NOT covered by this exemption: a keyboard user can
    // still tab onto an aria-hidden="true" focusable element (the
    // aria-hidden-focus anti-pattern), a real, independent hazard
    // aria-hidden does nothing to prevent.
    if (dom.getAttribute(el, 'aria-hidden') === 'true') {
      present = [];
    }

    let isFocusable = false;
    if (getFocusableInfo) {
      try {
        const fi = getFocusableInfo(el, ctx);
        isFocusable = !!(fi && fi.focusable);
      } catch {
        isFocusable = false;
      }
    }

    if (!present.length && !isFocusable) continue;

    const parts = present.slice();

    // No role token means this matched via the img[alt=""]
    // implicit-presentation case: what marks it is its empty alt.
    const role = roleToken || 'presentation';
    const marker = roleToken ? `role="${roleToken}"` : 'alt=""';
    const attrs = parts.join(', ');
    const summary =
      parts.length && isFocusable
        ? `This element is marked ${marker} but also has ${attrs} and can take focus, so browsers ignore the marking and expose it anyway.`
        : parts.length
          ? `This element is marked ${marker} but also has ${attrs}, so browsers ignore the marking and expose it anyway.`
          : `This element is marked ${marker} but can take focus, so browsers ignore the marking and expose it anyway.`;
    const summaryKey =
      parts.length && isFocusable
        ? 'presentationRoleConflict_summary_cantTell_attrsFocusable'
        : parts.length
          ? 'presentationRoleConflict_summary_cantTell'
          : 'presentationRoleConflict_summary_cantTell_focusable';

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary,
        hint: 'If it should stay hidden from assistive technology, remove the naming attributes and make it unfocusable. If it should be exposed, remove role="presentation" or role="none".',
        i18n: {
          summaryKey,
          hintKey: 'presentationRoleConflict_hint_cantTell',
          params: { role, marker, attrs }
        },
        ...((() => {
          try {
            const nr = helpers.aria.getNativeRoleForElement(el);
            return !!nr && !['generic', 'none', 'presentation'].includes(nr);
          } catch {
            return false;
          }
        })()
          ? {
              lean: {
                toward: 'fail',
                why: "Browsers ignore the presentational role here and expose the element's own role.",
                signals: [{ signal: 'native-role-exposed', value: true }],
                i18n: { whyKey: 'presentationRoleConflict_lean_why' }
              }
            }
          : {}),
        data: {
          details: {
            reasonCode: 'PRESENTATION_ROLE_CONFLICT',
            role,
            conflictingAttrs: present,
            focusable: isFocusable
          }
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
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'minor',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
