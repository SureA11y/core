/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check nested-interactive-controls-absent
 * @atomic true
 * @summary An interactive control must not contain another interactive control
 * @standard WCAG 2.2
 * @sc 4.1.2
 * @applicability
 *   Applies to elements matching the interactive-control set (native
 *   a[href], button, input (not hidden), select, textarea; or an explicit
 *   ARIA widget role: button, link, checkbox, radio, switch, tab, textbox,
 *   combobox, listbox, menuitem, menuitemcheckbox, menuitemradio, option,
 *   slider, spinbutton, searchbox, treeitem, taken from the role
 *   attribute's first token naming a known role, matched in any case, so
 *   role="foo button" and role="BUTTON" count and role="none button" does
 *   not). The container is applicable regardless of whether it is itself
 *   focusable, focusability is only used to decide whether a *descendant*
 *   nests an interactive control.
 *   A custom element whose ElementInternals give it one of those widget roles
 *   (this.attachInternals().role), with no role attribute naming another,
 *   counts as a native element with that role does.
 * @expectation
 *   The element does not contain, as a descendant, another *operable*
 *   interactive control (e.g. a <button> wrapping a <select>, or a link
 *   containing a checkbox). Nested interactive controls are not reliably
 *   announced or operable via assistive technology, activating the outer
 *   control and the inner one become ambiguous, and some AT only exposes
 *   one of the two.
 *   It FAILS where the outer control's role has presentational children
 *   (WAI-ARIA 1.2: button, checkbox, img, menuitemcheckbox, menuitemradio,
 *   meter, option, progressbar, radio, scrollbar, separator, slider, switch,
 *   tab): the nested control's role is removed there, so a control that is
 *   still in sequential focus navigation has no role to determine (SC 4.1.2,
 *   as ACT 307n5z has it). A nested control there with tabindex="-1" takes
 *   no tab stop and is not counted, as
 *   presentational-children-focusable-absent leaves it.
 *   Elsewhere (a link, textbox, combobox, listbox, menuitem, searchbox,
 *   spinbutton or treeitem holding a control) both keep their roles; HTML's
 *   content model forbids the nesting, but whether a name, role or value is
 *   lost depends on the page, so it is reported at CANTTELL.
 * @reports
 *   - `nestedElements`: the controls nested inside this one, one tag name
 *     per control.
 * @reason-codes
 *   - `NESTED_INTERACTIVE_CONTROL` (fail, cantTell): an interactive control
 *     contains another control that can take focus, such as a button inside a
 *     link. It fails where the outer control's role has presentational
 *     children (a button, tab, checkbox, option...), which removes the nested
 *     control's role, when the nested control is in the tab order (one with
 *     tabindex="-1" is not counted there), and is asked about otherwise (a control inside a link,
 *     textbox or tree item), where both keep their roles.
 *     Basis: WCAG 4.1.2; ACT 307n5z; HTML interactive content (MUST);
 *     WAI-ARIA 1.2 presentational children.
 * @implementation-notes
 * - A descendant counts as a nested interactive control only when it is both
 *   (a) a native interactive element or an explicit ARIA widget role and
 *   (b) operable: exposed to the accessibility tree and platform-focusable
 *   (natively focusable, or focusable via tabindex), per
 *   helpers.getFocusableInfo, which accounts for contenteditable, :disabled,
 *   inert, and invalid/negative tabindex.
 * - A widget-role child that its container drives rather than exposes as its
 *   own focus target creates no operability ambiguity and does not count:
 *   a role="option" inside a listbox/combobox, a role="tab" inside a tablist,
 *   a role="treeitem" inside a tree, a role="menuitem" inside a menu, or a
 *   role="radio" inside a radiogroup. Composites manage such children with one
 *   of two focus models, and both are exempt: aria-activedescendant (the child
 *   has no tabindex and is not focusable) and roving tabindex (the active
 *   child carries tabindex="0" and the rest tabindex="-1"). Under roving
 *   tabindex the owned child IS platform-focusable, so focusability alone
 *   cannot be the discriminator; membership in the container's owned-child set
 *   is what exempts it. A control that is itself focusable while nested in a
 *   control it does NOT belong to still counts: a <button> inside an <a href>,
 *   a focusable role="button" inside a link, an editable field inside a
 *   control, or an orphan role="option" with no owning listbox/combobox.
 * - Inside the button a customizable <select> draws itself with (its first
 *   element child), any focusable element counts, whatever its role: a
 *   tabindex span, an editable span, a <details>' summary, a media player
 *   with controls. That button is inert, so presentational-children-
 *   focusable-absent leaves it alone, and HTML allows no interactive content
 *   and no tabindex inside a button.
 *   The finding is the select's, a combobox or list box, which has no
 *   presentational children, so it is asked about (CANTTELL). A control
 *   inside one of its options is the select's finding too, an owned option
 *   not counting as a control of its own; the option's presentational
 *   children make it a failure, which
 *   presentational-children-focusable-absent reports.
 * - A disabled native control (<button disabled>, <input disabled>) and an
 *   inert descendant are not focusable, so they do not nest an interactive
 *   control; a display:none or aria-hidden descendant is not exposed to AT
 *   and is likewise out of scope. aria-disabled leaves an element focusable,
 *   so it still counts.
 * - Occurrences report the outer (containing) control, the fixable unit
 *   ("move the nested control outside this element"), not the descendant.
 * - Only the shallowest operable descendants are attributed to a container.
 *   In a chain A > B > C where all three are operable, A is reported for B
 *   and B for C; A is not reported for C, whose nesting belongs to its
 *   nearest operable ancestor B.
 */

const id = 'nested-interactive-controls-absent';

const meta = {
  title: 'Interactive controls must not be nested',
  description:
    'Checks that an interactive control (link, button, form control, or ARIA widget role) does not contain another interactive control.',
  i18n: {
    titleKey: 'nestedInteractiveControlsAbsent_title',
    descriptionKey: 'nestedInteractiveControlsAbsent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag412', 'structure', 'atomic', 'automatic'],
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
      key: 'nestedControl',
      when: 'An interactive control contains another control that can take focus, such as a button inside a link.',
      why: 'The inner control may be announced with no role, or only as part of the outer one, so a screen reader user may not know it is there or what it does.',
      i18n: {
        whenKey: 'nestedInteractiveControlsAbsent_severity_nestedControl_when',
        whyKey: 'nestedInteractiveControlsAbsent_severity_nestedControl_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '4.1.2': ['nested-interactive-controls-absent'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  // Declared inside runInPage, see scripts/build-core.js header
  // ("runInPage MUST be self-contained").
  const NATIVE_INTERACTIVE_SELECTOR = [
    'a[href]',
    'button',
    'input:not([type="hidden"])',
    'select',
    'textarea'
  ].join(', ');
  const WIDGET_ROLES = [
    'button',
    'link',
    'checkbox',
    'radio',
    'switch',
    'tab',
    'textbox',
    'combobox',
    'listbox',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'slider',
    'spinbutton',
    'searchbox',
    'treeitem'
  ];
  const WIDGET_ROLE_SET = new Set(WIDGET_ROLES);
  // role is a fallback list matched in any case, so select by token
  // (case-insensitive) and keep only elements whose resolved role is a
  // widget role (matchesInteractive): role="link button" is a link.
  const INTERACTIVE_SELECTOR = [NATIVE_INTERACTIVE_SELECTOR]
    .concat(WIDGET_ROLES.map((r) => `[role~="${r}" i]`))
    .join(', ');

  const isAccTreeEligible =
    helpers && typeof helpers.isAccTreeEligible === 'function' ? helpers.isAccTreeEligible : null;
  const getFocusableInfo =
    helpers && typeof helpers.getFocusableInfo === 'function' ? helpers.getFocusableInfo : null;

  function isEligible(node) {
    if (!isAccTreeEligible) return true;
    try {
      const r = isAccTreeEligible(node, ctx);
      return !!(r && r.eligible);
    } catch {
      return true;
    }
  }

  function matchesInteractive(node) {
    return !!(
      node &&
      dom.nodeType(node) === 1 &&
      typeof dom.get(node, 'matches') === 'function' &&
      (dom.matches(node, NATIVE_INTERACTIVE_SELECTOR) || WIDGET_ROLE_SET.has(getExplicitRole(node)))
    );
  }

  // A composite widget owns children of a fixed role and drives their focus
  // itself (via roving tabindex or aria-activedescendant). The roving-tabindex
  // model gives the active child tabindex="0" and the rest tabindex="-1", so
  // the owned children ARE platform-focusable even though the container, not
  // the child, is the operable unit. Such a child is part of the composite,
  // not a control nested inside another control, so it must not be reported
  // regardless of its tabindex. The map is keyed by the child role and lists
  // the container roles that legitimately own it.
  const COMPOSITE_CHILD_CONTAINERS = {
    option: ['listbox', 'combobox'],
    tab: ['tablist'],
    treeitem: ['tree'],
    menuitem: ['menu', 'menubar'],
    menuitemcheckbox: ['menu', 'menubar'],
    menuitemradio: ['menu', 'menubar'],
    radio: ['radiogroup']
  };

  // The resolved role: the first token naming a known role, lower-cased
  // (role is a fallback list), else the role a custom element's internals
  // give it, or ''.
  function getExplicitRole(node) {
    if (!node || dom.nodeType(node) !== 1) return '';
    return helpers.aria.getAuthorRole(node);
  }

  function parentElementOf(node) {
    if (!node) return null;
    if (dom.parentElement(node)) return dom.parentElement(node);
    const p = dom.parentNode(node);
    return p && dom.nodeType(p) === 1 ? p : null;
  }

  // True when `node` is an owned child of a composite widget: its role is a
  // composite-child role and a matching container role is present on one of
  // its ancestors. The roving tab stop (tabindex="0") such a container places
  // on its active child does not make that child an independently nested
  // control.
  function isManagedCompositeChild(node) {
    const role = getExplicitRole(node);
    const containers = COMPOSITE_CHILD_CONTAINERS[role];
    if (!containers) return false;
    let p = parentElementOf(node);
    while (p && dom.nodeType(p) === 1) {
      if (containers.indexOf(getExplicitRole(p)) !== -1) return true;
      p = parentElementOf(p);
    }
    return false;
  }

  // Operable = a native-interactive / ARIA-widget element that is exposed to
  // the accessibility tree and platform-focusable. A widget-role element with
  // no independent focus (e.g. a role="option" with no tabindex, driven by
  // its container via roving tabindex or aria-activedescendant) is not
  // operable and does not nest an interactive control. When no focus model is
  // available, role membership alone qualifies. (Composite-owned children are
  // handled earlier as attribution boundaries in collectNestedOperable, so
  // they never reach here.)
  function isOperableInteractive(node) {
    if (!matchesInteractive(node)) return false;
    if (!isEligible(node)) return false;
    if (!getFocusableInfo) return true;
    try {
      const info = getFocusableInfo(node, ctx);
      return !!(info && info.focusable);
    } catch {
      return true;
    }
  }

  // Shallowest operable interactive descendants of `root`. Traversal stops at
  // each counted node instead of descending into it, so a control nested
  // inside another operable control is attributed to its nearest operable
  // ancestor rather than to every enclosing container. Eligibility is applied
  // per node during the walk, so hidden or aria-hidden subtrees drop out.
  //
  // The walk follows the flat tree, as the page renders it: a shadow host's
  // children are its shadow root's, and a <slot> stands for the elements
  // assigned to it (its fallback content when none is). So a <button>
  // around a <slot> nests the link a page slots into it.
  // Sibling links, not node.children, which in jsdom stays live once read
  // and is rebuilt on every later change under a large parent.
  function flatChildren(node) {
    if (!node) return [];
    let assigned = null;
    if (
      String(dom.localName(node)) === 'slot' &&
      typeof dom.get(node, 'assignedElements') === 'function'
    ) {
      try {
        assigned = dom.assignedElements(node, { flatten: true });
      } catch {
        assigned = null;
      }
    }
    if (assigned && assigned.length) return assigned;
    const from = dom.shadowRoot(node) || node;
    const out = [];
    for (let c = dom.firstElementChild(from); c; c = dom.nextElementSibling(c)) out.push(c);
    return out;
  }

  // The button a <select> draws its closed control with (its first element
  // child, inert in HTML). A button may hold no interactive content and no
  // element with a tabindex, so anything focusable an author puts in it is
  // a nested control (DESIGN_CHALLENGES.md), whatever its role.
  function selectButtonOf(root) {
    if (String(dom.localName(root) || '') !== 'select') return null;
    const first = dom.firstElementChild(root);
    return first && String(dom.localName(first) || '') === 'button' ? first : null;
  }
  function focusableInSelectButton(node, button) {
    if (!button || node === button || !dom.contains(button, node) || !isEligible(node)) {
      return false;
    }
    try {
      const info = getFocusableInfo ? getFocusableInfo(node, ctx) : null;
      return !!(info && info.focusable);
    } catch {
      return false;
    }
  }

  function collectNestedOperable(root) {
    const out = [];
    const stack = flatChildren(root).reverse();
    if (!stack.length) return out;
    const selectButton = selectButtonOf(root);
    let guard = 0;
    while (stack.length && guard++ < 200000) {
      const node = stack.pop();
      if (node && dom.nodeType(node) === 1) {
        // A composite-owned child (option in a listbox/combobox, tab in a
        // tablist, ...) is not a nested interactive control: its container
        // owns it and drives its focus (roving tabindex or
        // aria-activedescendant). Treat it as an attribution boundary, do not
        // count it, and do not descend past it. Any control nested
        // inside it is attributed to the child itself (examined as its own
        // container in the main loop), keeping the report at the nearest
        // interactive ancestor rather than bubbling up to the composite.
        if (isManagedCompositeChild(node)) continue;
        if (isOperableInteractive(node) || focusableInSelectButton(node, selectButton)) {
          out.push(node);
          continue; // do not descend into a counted control
        }
      }
      const kids = flatChildren(node);
      for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
    }
    return out;
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart(INTERACTIVE_SELECTOR, { internalsRoles: true })
    : helpers.queryAll(INTERACTIVE_SELECTOR);

  const failOccurrences = [];
  const cantTellOccurrences = [];
  let applicableCount = 0;

  // The roles WAI-ARIA gives presentational children: inside one, the
  // nested control's own role is removed, so a control that still takes
  // focus there has no role that can be programmatically determined
  // (SC 4.1.2; ACT 307n5z makes the same call for any focusable content).
  const PRESENTATIONAL_CHILDREN_ROLES = new Set([
    'button',
    'checkbox',
    'img',
    'menuitemcheckbox',
    'menuitemradio',
    'meter',
    'option',
    'progressbar',
    'radio',
    'scrollbar',
    'separator',
    'slider',
    'switch',
    'tab'
  ]);
  // In sequential focus navigation (getFocusableInfo's `tabbable`). Without
  // a focus model every counted control is kept.
  function isTabbable(node) {
    if (!getFocusableInfo) return true;
    try {
      const info = getFocusableInfo(node, ctx);
      return !!(info && info.tabbable);
    } catch {
      return true;
    }
  }
  function effectiveRole(node) {
    const explicit = getExplicitRole(node);
    if (explicit) return explicit;
    try {
      return String(helpers.aria.getNativeRoleForElement(node) || '').toLowerCase();
    } catch {
      return '';
    }
  }

  for (const el of nodes) {
    if (!el || dom.nodeType(el) !== 1) continue;
    // The token selector also matches e.g. role="none button" (role none).
    if (!matchesInteractive(el)) continue;
    if (!isEligible(el)) continue;

    applicableCount += 1;

    const outerRole = effectiveRole(el);
    const fails = PRESENTATIONAL_CHILDREN_ROLES.has(outerRole);

    // Inside presentational children only content in sequential focus
    // navigation counts, as ACT 307n5z and presentational-children-focusable-
    // absent have it: a tabindex="-1" close button inside a tab takes no tab
    // stop, so it adds no focus stop whose role is lost.
    const nested = collectNestedOperable(el).filter((n) => !fails || isTabbable(n));
    if (!nested.length) continue;

    const nestedTags = nested.map((n) =>
      n && dom.tagName(n) ? dom.tagName(n).toLowerCase() : 'unknown'
    );
    const dedupedNestedTags = [...new Set(nestedTags)];

    const tag = dom.tagName(el).toLowerCase();

    // Inside a role with presentational children the nested control loses its
    // role: a FAIL. Anywhere else (a control inside a link, say) both keep
    // their roles; HTML's content model forbids the nesting, but whether a
    // name, role or value is lost depends on the page: asked about.

    // Each nested control as the reader finds it in the markup, with what
    // makes it focusable (helpers.describeMarkup): <span role="button"
    // tabindex="0"> "Fav". The first three, and how many more.
    const describe = (n) => {
      try {
        return typeof helpers.describeMarkup === 'function' ? helpers.describeMarkup(n) : '';
      } catch {
        return '';
      }
    };
    const described = nested.slice(0, 3).map(describe).filter(Boolean);
    const nestedList = described.length
      ? described.join(', ') + (nested.length > 3 ? ` (+${nested.length - 3})` : '')
      : '';
    const roleNamed = !!(outerRole && nestedList);

    (fails ? failOccurrences : cantTellOccurrences).push(
      helpers.reportOccurrence(el, {
        occurrenceOutcome: fails ? 'fail' : 'cantTell',
        ...(fails
          ? {}
          : {
              uncertainty: {
                code: 'spec-only',
                needed:
                  'Whether the nested control can be reached and operated on its own, and whether its name is swallowed by the outer control’s.',
                evidence: { element: tag, outerRole, nestedElements: nestedTags }
              }
            }),
        summary: !roleNamed
          ? 'This interactive control contains one or more other interactive controls.'
          : fails
            ? `This <${tag}> has role ${outerRole}, which makes its content presentational, and it contains ${nestedList}: the nested control loses its role but still takes focus.`
            : `This <${tag}> (${outerRole}) contains ${nestedList}. Both keep their roles, but a control inside another is hard to reach and operate, and its name may be swallowed by the outer one.`,
        hint: "Move the nested controls out of this element. Screen readers and keyboards often can't reach or operate a control placed inside another.",
        i18n: {
          summaryKey: !roleNamed
            ? 'nestedInteractiveControlsAbsent_summary_fail'
            : fails
              ? 'nestedInteractiveControlsAbsent_summary_fail_presentational'
              : 'nestedInteractiveControlsAbsent_summary_cantTell_nested',
          hintKey: 'nestedInteractiveControlsAbsent_hint_fail',
          params: {
            element: tag,
            nestedElements: dedupedNestedTags.join(', '),
            ...(roleNamed ? { outerRole, nestedList } : {})
          }
        },
        data: {
          details: {
            reasonCode: 'NESTED_INTERACTIVE_CONTROL',
            element: tag,
            nestedElements: nestedTags,
            ...(outerRole ? { outerRole } : {}),
            ...(described.length ? { nestedDescriptions: described } : {})
          }
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  return {
    ruleId: rule.ruleId,
    ...helpers.resolveTieredOutcome(
      failOccurrences,
      cantTellOccurrences,
      rule.defaultSeverity || 'serious'
    )
  };
}

module.exports = { id, meta, runInPage };
