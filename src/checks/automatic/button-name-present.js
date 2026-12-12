/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check button-name-present
 * @atomic true
 * @summary Buttons must have an accessible name
 * @standard WCAG 2.2
 * @sc 4.1.2
 * @applicability
 *   Applies to <button>, <input type="button">, <input type="submit">,
 *   <input type="reset"> and elements whose role attribute resolves to
 *   button (its first known, non-abstract token, in any case, so
 *   role="foo button" counts and role="link button" does not), where the
 *   element is included in the accessibility tree. role="presentation"/"none" takes
 *   an element out of scope unless a global ARIA attribute or focusability
 *   restores its role, per presentational roles conflict resolution.
 *   A native button whose role attribute names another role whose name a
 *   rule of its own checks (link, tab, checkbox, radio, switch, menuitem,
 *   menuitemcheckbox, menuitemradio, option, combobox, listbox, searchbox,
 *   textbox, slider, spinbutton, treeitem, meter, progressbar, grid,
 *   radiogroup, tree, dialog, alertdialog, tooltip, form, region, heading,
 *   img, graphics-document, graphics-symbol) is left to that rule, as ACT
 *   97a4e1 applies to role button only. One given a role no rule names
 *   (gridcell, separator...) stays here, and its message names that role.
 *   A custom element whose ElementInternals give it the button role
 *   (this.attachInternals().role), with no role attribute naming another,
 *   counts as a native element with that role does.
 * @expectation
 *   The element has a non-empty accessible name. A programmatic name is
 *   taken first (aria-labelledby, aria-label, an associated <label>, title).
 *   Failing that, an <input> button falls back to its value attribute, and
 *   type="submit"/type="reset" fall back to the user agent's own
 *   "Submit"/"Reset" default, which is why those two are never nameless.
 *   Failing both, a button whose role is name-from-content falls back to its
 *   subtree text, counting each descendant's own name (an <img alt>,
 *   aria-label, an <svg>'s <title> child, or title) rather than only text
 *   nodes.
 * @reports
 *   - `refs.accessibleName`: what the lookup of a programmatic name
 *     (aria-labelledby, aria-label, <label>, title) found. Its `mechanism`
 *     is the source it stopped at, `none` when there was none, and its
 *     `flags` say why a naming attribute that is there gave no name, for
 *     example `aria-label-empty` or `aria-labelledby-empty-or-unresolvable`.
 * @reason-codes
 *   - `name_missing` (fail): the button has no accessible name from its naming
 *     attributes, a label, title, an input's value or its content.
 *     Basis: WCAG 4.1.2; F68; accname 1.2; HTML-AAM 4.1.1; ACT 97a4e1.
 *   - `name_closedContent` (cantTell): the button may take its name from
 *     content inside a closed shadow root, which no script can read, so
 *     whether it has a name could not be told.
 *     Basis: WCAG 4.1.2 (not settled); accname 1.2 (not settled).
 *   - `name_contentTooDeep` (cantTell): the button's content is nested too
 *     deeply for its name to be worked out, so whether it has a name could not
 *     be told.
 *     Basis: WCAG 4.1.2 (not settled); accname 1.2 (not settled).
 *   - `name_internals` (cantTell): the element is a custom element that may
 *     give itself a name through ElementInternals, which no script can read, so
 *     whether it has one could not be told.
 *     Basis: WCAG 4.1.2 (not settled); accname 1.2 (not settled).
 */

// NOTE: Repo ruleId contract requires ENGINE_TAG prefix in the rule id.
// File name intentionally has no prefix, per request.
const id = 'button-name-present';

const meta = {
  title: 'Buttons have an accessible name',
  description: 'Checks that buttons expose a non-empty accessible name.',
  i18n: {
    titleKey: 'buttonNamePresent_title',
    descriptionKey: 'buttonNamePresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag412', 'forms', 'atomic', 'automatic', 'buttons', 'name'],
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
  defaultSeverity: 'critical',
  severities: [
    {
      severity: 'critical',
      key: 'nameMissing',
      when: 'The button has no accessible name, or its name could not be read.',
      why: "The button has no name, so a screen reader user can't tell what it does before pressing it, and speech input users can't call it by name.",
      i18n: {
        whenKey: 'buttonNamePresent_severity_nameMissing_when',
        whyKey: 'buttonNamePresent_severity_nameMissing_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '4.1.2': ['button-name-present'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const occurrences = [];
  // A button whose name may sit in a component no script can read (a closed
  // shadow root): asked about, not failed, since the browser names it from
  // what is inside.
  const questions = [];
  let closedContent;
  // Content nested too deep for its name to be worked out (getContentNameInfo's
  // depth-limit): asked about, not failed.
  let tooDeep;
  let applicableCount = 0;

  function normalizeWs(s) {
    return String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getConservativeSubtreeText(container) {
    // "Name from content", recurses into descendants and uses each one's
    // own accessible name (img alt, aria-label/aria-labelledby, title) when
    // it has one, not just literal text nodes. See getContentNameInfo's
    // header comment in src/core/dom-helpers.js for the full rationale
    // (covers the common "<a><img alt='...'></a>" logo-link /
    // "<button><img alt='...'></button>" icon-button pattern).
    if (helpers.getContentNameInfo) {
      const info = helpers.getContentNameInfo(container, ctx);
      closedContent = !!(info && Array.isArray(info.flags) && info.flags.includes('closedContent'));
      tooDeep = !!(info && Array.isArray(info.flags) && info.flags.includes('depth-limit'));
      return info && info.present ? info.value : '';
    }
    const t = container && dom.textContent(container) ? String(dom.textContent(container)) : '';
    return t.replace(/\s+/g, ' ').trim();
  }

  function getInputButtonValueName(el) {
    try {
      const type = normalizeWs(
        dom.get(el, 'getAttribute') ? dom.getAttribute(el, 'type') : ''
      ).toLowerCase();
      if (type !== 'button' && type !== 'submit' && type !== 'reset') return '';
      const vAttr = dom.get(el, 'getAttribute') ? dom.getAttribute(el, 'value') : '';
      const explicit = normalizeWs(
        vAttr != null ? vAttr : typeof el.value === 'string' ? el.value : ''
      );
      if (explicit) return explicit;
      // HTML spec: input[type=submit]/[type=reset] with no `value` attribute
      // fall back to a UA-supplied default label ("Submit"/"Reset"), unlike
      // type=button, whose value defaults to "". A value attribute that is
      // there but empty or blank is the label, so the button has none
      // (Chromium names it "").
      if (vAttr != null) return '';
      if (type === 'submit') return 'Submit';
      if (type === 'reset') return 'Reset';
      return '';
    } catch {
      return '';
    }
  }

  // The element's explicit role as user agents resolve it: the first known,
  // non-abstract token of the role attribute, in any case ('' for none).
  function getExplicitRole(el) {
    try {
      return helpers.aria && typeof helpers.aria.getAuthorRole === 'function'
        ? helpers.aria.getAuthorRole(el)
        : '';
    } catch {
      return '';
    }
  }

  // The roles another rule checks the name of: link-name-present,
  // tab-name-present, binary-control-name-present (checkbox, radio, switch),
  // menuitem-name-present, option-name-present, combobox-name-present,
  // listbox-name-present, searchbox-name-present, textbox-name-present,
  // slider-name-present, spinbutton-name-present, treeitem-name-present,
  // meter-name-present, progressbar-name-present, aria-role-name-present
  // (grid, radiogroup, tree), dialog-name-present, tooltip-name-present,
  // landmark-role-name-present (form, region), empty-heading and
  // role-img-text-alternative-present (img, graphics-document,
  // graphics-symbol).
  const ROLES_NAMED_BY_OTHER_RULES = new Set([
    'alertdialog',
    'checkbox',
    'combobox',
    'dialog',
    'form',
    'graphics-document',
    'graphics-symbol',
    'grid',
    'heading',
    'img',
    'link',
    'listbox',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'meter',
    'option',
    'progressbar',
    'radio',
    'radiogroup',
    'region',
    'searchbox',
    'slider',
    'spinbutton',
    'switch',
    'tab',
    'textbox',
    'tooltip',
    'tree',
    'treeitem'
  ]);

  // The role attribute is a fallback list, so role="foo button" and
  // role="BUTTON" are buttons; role="link button" is a link. Select by token,
  // case-insensitively, then keep role-only candidates that resolve to button.
  const NATIVE_BUTTONS = 'button, input[type="button"], input[type="submit"], input[type="reset"]';
  const selector = `${NATIVE_BUTTONS}, [role~="button" i]`;
  const nodes = (
    helpers.queryAllSmart
      ? helpers.queryAllSmart(selector, { internalsRoles: true })
      : helpers.queryAll(selector)
  ).filter((el) => {
    try {
      if (dom.matches(el, NATIVE_BUTTONS)) return true;
    } catch {
      // fall through to the role check
    }
    return getExplicitRole(el) === 'button';
  });

  for (const el of nodes) {
    // isAccTreeEligible returns { eligible, reasons }, not a boolean.
    // Naming rules apply only to elements included in the accessibility tree
    // (ACT c487ae), which excludes focusable aria-hidden content;
    // aria-hidden-focus (ACT 6cfa84) covers that markup instead.
    const eligResult = helpers.isIncludedInAccessibilityTree
      ? helpers.isIncludedInAccessibilityTree(el, ctx)
      : helpers.isAccTreeEligible
        ? helpers.isAccTreeEligible(el, ctx)
        : true;
    const eligible =
      typeof eligResult === 'boolean' ? eligResult : !!(eligResult && eligResult.eligible);
    if (!eligible) continue;

    const tag = (dom.tagName(el) || '').toLowerCase();
    const role = getExplicitRole(el);
    const roleNorm = role;

    // A native button given another role is that role, not a button (ACT
    // 97a4e1 applies to role button only): the rule that checks that role's
    // name reports it, not this one as well.
    if (ROLES_NAMED_BY_OTHER_RULES.has(roleNorm)) continue;
    // The role the name is computed for: the explicit one, unless the
    // presentational-role conflict below restores the implicit role.
    let nameRole = roleNorm;

    // role="none"/"presentation" removes this element from the accessibility
    // tree as a button (WAI-ARIA Presentational Roles Conflict Resolution),
    // UNLESS a conflicting global ARIA attribute or focusability restores
    // its native/explicit role -- mirrors presentation-role-conflict-manual.js's
    // detection logic. Kept local to this rule rather than routed through
    // the shared eligibility helper: several other rules rely
    // on that helper staying permissive for role="none" wrappers they walk
    // through themselves (e.g. aria-prohibited-children's "transparent
    // wrapper" traversal).
    if (roleNorm === 'none' || roleNorm === 'presentation') {
      const ariaHiddenTrue =
        dom.get(el, 'getAttribute') && dom.getAttribute(el, 'aria-hidden') === 'true';
      if (!ariaHiddenTrue) {
        const GLOBAL_ARIA_ATTRS = [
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
        const hasConflict = GLOBAL_ARIA_ATTRS.some((a) =>
          dom.get(el, 'hasAttribute') ? dom.hasAttribute(el, a) : false
        );
        let isFocusable = false;
        if (!hasConflict && helpers.getFocusableInfo) {
          try {
            const fi = helpers.getFocusableInfo(el, ctx);
            isFocusable = !!(fi && fi.focusable);
          } catch {
            isFocusable = false;
          }
        }
        if (!hasConflict && !isFocusable) continue;
      }
      // The conflict restores the native role, a button, which takes its
      // name from its content: <button role="presentation">Save</button>
      // is a button named "Save".
      nameRole = '';
    }

    applicableCount += 1;

    const nameInfo = helpers.getAccessibleNameInfo ? helpers.getAccessibleNameInfo(el, ctx) : null;

    // getAccessibleNameInfo only resolves programmatic mechanisms (aria-labelledby,
    // aria-label, native <label> association, title), it never falls back to
    // subtree content, so it's safe to trust directly whenever present.
    const trustedProgrammaticName = normalizeWs(
      nameInfo && nameInfo.present && typeof nameInfo.value === 'string' ? nameInfo.value : ''
    );
    const explicitProg = !!trustedProgrammaticName;

    let inputValueName = '';
    if (!trustedProgrammaticName && tag === 'input') {
      inputValueName = getInputButtonValueName(el);
    }

    // ARIA 1.2 "Name From: author, contents". Every other known role is
    // name-from-author-only: <button role="combobox">List</button> exposes a
    // value, not a label. An unknown role falls back to the implicit role.
    // <generated:aria-name-from-content>
    const NAME_FROM_CONTENT_ROLES = [
      'button',
      'cell',
      'checkbox',
      'columnheader',
      'doc-backlink',
      'doc-biblioref',
      'doc-glossref',
      'doc-noteref',
      'graphics-object',
      'gridcell',
      'heading',
      'link',
      'menuitem',
      'menuitemcheckbox',
      'menuitemradio',
      'option',
      'radio',
      'row',
      'rowgroup',
      'rowheader',
      'switch',
      'tab',
      'tooltip',
      'treeitem'
    ];
    // </generated:aria-name-from-content>
    const isKnownRoleToken =
      helpers && helpers.aria && typeof helpers.aria.isKnownRole === 'function'
        ? (() => {
            try {
              return !!helpers.aria.isKnownRole(nameRole);
            } catch {
              return false;
            }
          })()
        : false;
    const isContentNameCandidate =
      (tag === 'button' || role === 'button') &&
      (!nameRole || !isKnownRoleToken || NAME_FROM_CONTENT_ROLES.includes(nameRole));
    closedContent = false;
    tooDeep = false;
    const contentName =
      !trustedProgrammaticName && !inputValueName && isContentNameCandidate
        ? getConservativeSubtreeText(el)
        : '';

    const finalName = normalizeWs(trustedProgrammaticName || inputValueName || contentName);

    if (!finalName) {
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
      if (tooDeep) {
        questions.push(
          helpers.reportOccurrence(el, {
            summary:
              "This button's content is nested too deeply to work out a name from, so whether it has one could not be told.",
            hint: "Check its name in the browser's accessibility tree; browsers stop reading content that deep too, so give the button an aria-label or visible text near its top.",
            i18n: {
              summaryKey: 'buttonNamePresent_summary_cantTell_contentTooDeep',
              hintKey: 'buttonNamePresent_hint_cantTell_contentTooDeep'
            },
            uncertainty: {
              code: 'not-computable',
              needed: "The button's name, from content nested too deep to read."
            },
            data: { details: { reasonCode: 'name_contentTooDeep' } }
          })
        );
        continue;
      }
      if (closedContent) {
        const tagName = (dom.tagName(el) || '').toLowerCase();
        questions.push(
          helpers.reportOccurrence(el, {
            summary:
              'This button may take its name from a component whose content no script can read (a closed shadow root), so whether it has one could not be told.',
            hint: "Check its name in the browser's accessibility tree or with a screen reader; if it has none, give it an aria-label or visible text.",
            i18n: {
              summaryKey: 'buttonNamePresent_summary_cantTell_closedContent',
              hintKey: 'buttonNamePresent_hint_cantTell_closedContent',
              params: { element: tagName }
            },
            uncertainty: {
              code: 'not-computable',
              needed: 'Whether the component inside gives the button a name.'
            },
            data: { details: { reasonCode: 'name_closedContent' } }
          })
        );
        continue;
      }
      // Only compute the richer eligibility-info payload (used solely for
      // the occurrence's visibilityFilter) once we know an occurrence is
      // actually being built, rather than for every applicable element.
      const eligInfo = helpers.getEligibilityInfo
        ? helpers.getEligibilityInfo(el, ctx, { targetSet: 'acc' })
        : null;

      // Why it has none, where the page shows a cause the reader would not
      // see from the element alone (helpers.nameCause): the hint says so.
      const cause = helpers.nameCause ? helpers.nameCause(el, { content: true }) : null;
      // A native button given a role no other rule names (gridcell,
      // separator...) is reported here, under the role it has.
      const otherRole = nameRole && nameRole !== 'button' ? nameRole : '';
      occurrences.push(
        helpers.reportOccurrence(el, {
          summary: otherRole
            ? `This <${tag}> has role ${otherRole} and no accessible name.`
            : 'This button has no accessible name.',
          hint: cause
            ? cause.hint
            : 'Give the button visible text, or name it with aria-label, so screen reader users know what it does.',
          i18n: {
            summaryKey: otherRole
              ? 'buttonNamePresent_summary_fail_otherRole'
              : 'buttonNamePresent_summary_fail',
            hintKey: cause ? cause.hintKey : 'buttonNamePresent_hint_fail',
            params: {
              element: tag,
              ...(otherRole ? { role: otherRole } : {}),
              ...(cause ? cause.params : {})
            }
          },
          data: {
            visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] },
            details: {
              reasonCode: 'name_missing',
              ...(cause ? { nameCause: cause.detail } : {}),
              metrics: {
                trustedProgrammaticNameLength: trustedProgrammaticName.length,
                inputValueNameLength: inputValueName.length,
                contentNameLength: contentName.length,
                explicitProgrammatic: explicitProg ? 1 : 0
              },
              refs: { accessibleName: nameInfo || null }
            }
          }
        })
      );
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  // Tiered only when there is a question, so a plain failure reads as before.
  if (questions.length) {
    return {
      ruleId: rule.ruleId,
      ...helpers.resolveTieredOutcome(occurrences, questions, rule.defaultSeverity || 'critical')
    };
  }
  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'fail',
      severity: rule.defaultSeverity || 'critical',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
