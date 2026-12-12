/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check aria-prohibited-children
 * @atomic true
 * @summary Container roles must not own an accessible-tree child with a disallowed role
 * @standard WCAG 2.2
 * @sc 1.3.1
 * @applicability
 *   Applies to elements with an explicit, valid role that is one of the
 *   container roles with a documented "required owned elements" entry
 *   (the same table aria-required-children uses).
 * @expectation
 *   Every accessible-tree-owned descendant of the container (after
 *   pruning role="none"/"presentation" elements, and any "group"/
 *   "rowgroup" wrapper the container's own required-owned set names, as
 *   transparent for owned-element matching per WAI-ARIA) has a role
 *   from that same required-owned set. Nothing else is a structurally
 *   valid direct child of a composite/container role, where "allowed" is
 *   the container's required-owned roles plus a small set of roles it
 *   may own without being required to (a separator between menu items, a
 *   submenu's role="menu" in a menu or menubar, a caption on a grid).
 *   The owned elements are the container's children in the accessibility
 *   tree: its children in the flat tree, looking through generic wrappers
 *   (no role, no name, not focusable), and the elements its aria-owns
 *   references. As in aria-required-children, unless the scan leaves shadow
 *   DOM out, an element's open shadow root stands in for its light
 *   children, and a <slot> for the elements assigned to it; a closed shadow
 *   root stays unseen. A roleless wrapper with a name (a title) is a
 *   node of its own; it is still descended into to reach the items a
 *   component library buries inside it, but once one is found there the
 *   rest of that wrapper's subtree is not judged against the container.
 * @reports
 *   - `containerRole`: the container's role.
 *   - `containerSelector`: a selector for the container.
 *   - `allowedOwnedRoles`: the roles the container may own. Each item is a
 *     role name.
 *   - `childRole` (a child with a role): the child's role, which is not one
 *     of them; for a link, a button or another control focusable by
 *     itself, the role its element has (`link`, `button`). `null` on a
 *     child with no role.
 *   - `attr` (a child with no role, or one focusable by itself): what
 *     makes it a node of its own: the global aria-* attribute it carries,
 *     `tabindex`, or `nativeFocusable` when it can take focus without one
 *     (a link, a button).
 * @reason-codes
 *   - `ARIA_PROHIBITED_CHILD` (fail): a container role other than radiogroup
 *     owns a child whose role is not one the container may own, such as a
 *     button among list items.
 *     Basis: WCAG 1.3.1; ACT bc4a75; WAI-ARIA 1.2 required owned elements.
 *   - `ARIA_PROHIBITED_CHILD_ROLELESS` (fail): a container role other than
 *     radiogroup owns a child with no role that is still a node of its own,
 *     because it carries a global aria-* attribute or can take focus.
 *     Basis: WCAG 1.3.1; ACT bc4a75; WAI-ARIA 1.2 required owned elements.
 *   - `ARIA_PROHIBITED_CHILD_RADIOGROUP` (cantTell): a role="radiogroup" owns
 *     a child that is not a radio, with or without a role of its own. ACT
 *     bc4a75 reads WAI-ARIA 1.2's required owned elements as the only roles a
 *     container may own; WAI-ARIA 1.2 itself only requires one radio, and
 *     WAI-ARIA 1.3 gives radiogroup no allowed child roles and says it can
 *     contain other content. Whether the content breaks the group is a
 *     person's to check.
 *     Basis: WAI-ARIA 1.3 radiogroup; ACT bc4a75; WCAG 1.3.1 (not settled).
 * @implementation-notes
 * - A distinct atomic decision from aria-required-children (see that
 *   rule): "does at least one required child exist" vs "is every owned
 *   child one of the allowed roles", split per this repo's "one rule =
 *   one normative decision" principle.
 * - The "allowed owned roles" set is REQUIRED_OWNED_ROLES plus
 *   ALLOWED_EXTRA_OWNED_ROLES, because WAI-ARIA's "Required Owned
 *   Elements" says what a container MUST contain, not the exhaustive list
 *   of what it MAY contain. The extra table is kept small, and each entry
 *   needs a source: ARIA giving the child a Required Context Role that
 *   names this container (caption in table/grid), or the child role's own
 *   definition or the W3C Authoring Practices pattern placing it there
 *   (separator, and a submenu's menu, in menu/menubar). Recorded and
 *   validated in scripts/generate-aria-tables.js. The two sets are
 *   used for different questions: only a REQUIRED role makes a roleless
 *   wrapper an item wrapper, while the allowed set decides the verdict.
 * - A ROLELESS descendant that has any global WAI-ARIA attribute or is
 *   focusable is also flagged: it's treated as an owned entry with
 *   `role: null`, which can never match a container's required-owned-roles
 *   set, so it's always "unallowed". Both signals
 *   (global-attribute presence, focusability via the shared
 *   `helpers.getFocusableInfo`) are static, declarative markup facts with
 *   no live-DOM/hydration risk, unlike e.g.
 *   `aria-checked-state-mismatch`'s DOM-property comparison.
 *   `helpers.getFocusableInfo`'s `mechanism` field ('tabindex' | 'native' |
 *   ...) distinguishes an explicit `tabindex` attribute from native
 *   focusability (e.g. an `<a href>`), so the reported `data.details.attr`
 *   and message correctly say `nativeFocusable` rather than claiming a
 *   tabindex attribute that isn't actually present in the markup.
 * - A roleless wrapper with no name, no global aria-* attribute and no
 *   focus is a generic element the accessibility tree leaves out
 *   (WAI-ARIA 1.2 generic; Chromium marks it ignored), so its children are
 *   the container's children: `role="tablist"` > `div` > `role="tab"` +
 *   `role="button"` exposes the same tree as the markup without the
 *   wrapper, and fails the same way (ACT bc4a75). This includes component
 *   markup such as a card that holds a radio and, beside it, a
 *   role="separator": the separator is not inside the radio, so the
 *   radiogroup owns it. A roleless wrapper with a name of its own (a
 *   `title`) is exposed as a named generic node, so strictly nothing
 *   inside it is the container's child; the walk descends anyway to reach
 *   the items a component library buries there, and, when it holds an
 *   item, collects only the items, so the named wrapper's other content
 *   is not attributed to the container.
 * - The elements the container's aria-owns references are owned children
 *   too (WAI-ARIA 1.2 aria-owns; ACT bc4a75 Failed Example 5), judged the
 *   same way as its DOM children and resolved with `helpers.resolveIdRefs`
 *   as aria-required-children resolves them. An element both in the DOM
 *   subtree and referenced is judged once. A DOM child another element's
 *   aria-owns names is that owner's child, as browsers build the tree, and
 *   is left out, with what it holds (`helpers.ariaOwnersOf`).
 * - Recursion stops at the first non-transparent role boundary: a nested
 *   container with its own real role
 *   (e.g. a `<div role="listbox">` inside a menubar) is evaluated as its
 *   own owned-role entry against the outer container (and, separately,
 *   gets its own applicability pass as a container in the same rule run),
 *   so its descendants are never misattributed to the outer container.
 *   "group"/"rowgroup" are transparent only where the container's
 *   required-owned set names them (listbox, menu, menubar and tree own a
 *   group of their items; table, grid and treegrid a rowgroup of rows):
 *   there the group is looked through, so its own children must be the
 *   container's items. Anywhere else a group is an owned child like any
 *   other, and one a `role="list"` owns is reported, as WAI-ARIA 1.2 lists
 *   only listitem for list and as W3C's ACT bc4a75 (Failed Example 7) has
 *   it. An earlier version of bc4a75 passed that shape.
 * - Child-role resolution uses `ariaHelpers.getContainmentRole` (explicit
 *   role, falling back to the native-tag map: li/tr/td/th/tbody/ul/ol/
 *   table/select/input[type=radio]), the same resolution
 *   aria-required-children's descendant matching uses, not
 *   `getExplicitRole`, which only sees an explicit role="" attribute. A
 *   bare `<li>` with no role="" (the common CSS-reset workaround
 *   `<ul role="list"><li>...</li></ul>`) must still resolve to the
 *   implicit listitem role so the walk stops at that boundary instead of
 *   recursing straight through it into the listitem's own subtree; the
 *   same applies to every container role in REQUIRED_OWNED_ROLES whose
 *   native-tag counterpart the child map covers (e.g. a bare
 *   `<tr>`/`<td>` under a role="table"/"grid"/"row" container).
 * - Gated on isIncludedInAccessibilityTree for the container itself (ACT
 *   scopes the rule to elements included in the accessibility tree), matching
 *   aria-required-children: a closed dialog/flyout menu populated on open
 *   is a real false-positive shape otherwise. The descendant-level
 *   eligibility gate alone would make the container-level gate redundant
 *   for correctness (an ineligible container has no eligible descendants
 *   either, so `owned` ends up empty and nothing fails), but skipping the
 *   container up front reports `notApplicable` instead of a vacuous
 *   `pass`, the more accurate outcome for a container that isn't
 *   currently exposed at all, and avoids walking a subtree whose result
 *   is already known.
 * - No aria-busy exemption here (unlike aria-required-children): the
 *   WAI-ARIA spec's aria-busy escape hatch is specifically about a
 *   container missing its required owned elements while loading, not
 *   about a container that already has extra/disallowed owned elements.
 *   That scenario isn't this rule's concern.
 */

const id = 'aria-prohibited-children';

const meta = {
  title: 'Container roles must not own a child with a disallowed role',
  description:
    "Checks that every accessible-tree-owned child of a container role (list, listbox, menu, menubar, radiogroup, rowgroup, table, grid, treegrid, tablist, tree, row) has one of that role's allowed owned roles.",
  i18n: {
    titleKey: 'ariaProhibitedChildren_title',
    descriptionKey: 'ariaProhibitedChildren_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag131', 'aria', 'structure', 'atomic', 'automatic'],
  wcagSc: ['1.3.1'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '1.3.1',
      title: 'Info and Relationships',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'childNotAllowed',
      when: 'A container role owns a child that is not one of the roles it may own, with or without a role of its own.',
      why: "A screen reader user may get a wrong count or lose the group's structure, though each item's content stays reachable.",
      i18n: {
        whenKey: 'ariaProhibitedChildren_severity_childNotAllowed_when',
        whyKey: 'ariaProhibitedChildren_severity_childNotAllowed_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'medium',
  coverage: { facetsBySc: { '1.3.1': ['aria-role-owned-children-allowed'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const ariaHelpers = helpers && helpers.aria ? helpers.aria : null;
  if (!ariaHelpers) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  function isEligibleAcc(el) {
    // ACT scopes these rules to elements included in the accessibility
    // tree: hidden content stays out even where an aria-labelledby uses its
    // text, or it is focusable (aria-hidden-focus asks about that).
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

  // The WAI-ARIA "Global States and Properties" set (same list as
  // aria-allowed-attr.js's GLOBAL_ATTRS, duplicated rather than imported, since
  // runInPage must be self-contained per scripts/build-core.js). A
  // roleless descendant carrying any of these is a real accessible-tree
  // node, not a transparent wrapper.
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

  function getGlobalAriaAttr(el) {
    for (const attr of GLOBAL_ARIA_ATTRS) {
      const v = dom.get(el, 'getAttribute') ? dom.getAttribute(el, attr) : null;
      if (v != null) return attr;
    }
    return null;
  }

  // Roles a container may own beyond its REQUIRED owned elements. WAI-ARIA's
  // "Required Owned Elements" says what a container must contain, not the
  // exhaustive list of what it may contain; using the required set as both
  // reported a separator between menu items, and a caption on a grid, as
  // prohibited children. Generated from scripts/generate-aria-tables.js, which
  // documents the source for every entry and validates each against
  // aria-query's Required Context Role data.
  // <generated:aria-allowed-extra-owned-roles>
  const ALLOWED_EXTRA_OWNED_ROLES = {
    grid: ['caption'],
    menu: ['menu', 'separator'],
    menubar: ['menu', 'separator'],
    table: ['caption']
  };
  // </generated:aria-allowed-extra-owned-roles>

  const MAX_DEPTH = 40;

  // Collects this container's owned-role entries, pruning role="none"/
  // "presentation" and "group"/"rowgroup" wrappers as transparent
  // (recursing through them unconditionally, see header comment), and
  // stopping at the first non-transparent role boundary otherwise. A
  // roleless wrapper is transparent too, but only as a way to reach the
  // items buried inside it: once one is found there, the rest of that
  // wrapper's subtree belongs to the item, not to this container (see the
  // roleless branch below). A roleless descendant is a non-transparent
  // boundary (an owned entry with role: null, which can never satisfy a
  // required-role set) when it carries a global aria-* attribute or is
  // focusable.
  // kidRole comes from getContainmentRole, not getExplicitRole: "roleless"
  // here means neither an explicit role="" NOR one of the native
  // containment tags (li, tr, td, ...) NOR a native element with a role of
  // its own (h1-h6, article, nav...), so a bare <li>/<tr>/<h3> is a real
  // listitem/row/heading boundary, not a transparent wrapper the walk should
  // pass through.
  // An element's child elements by sibling links, not el.children: in jsdom
  // that collection stays live once read, and each later change under a
  // large parent (a list of thousands of items) rebuilds it.
  //
  // The children are those of the flat tree, as aria-required-children reads
  // them: unless the scan leaves shadow DOM out, an element's open shadow
  // root stands in for its light children, and a <slot> for the elements
  // assigned to it, or for its fallback content when nothing is assigned
  // (assignedElements with flatten returns that fallback).
  const deepShadow = (ctx.engineOptions || {}).includeShadowDom !== false;
  function openShadowRoot(node) {
    if (!deepShadow) return null;
    try {
      return dom.nodeType(node) === 1 ? dom.shadowRoot(node) || null : null;
    } catch {
      return null;
    }
  }
  function childElementsOf(el) {
    const out = [];
    const from = el ? openShadowRoot(el) || el : null;
    for (let c = from ? dom.firstElementChild(from) : null; c; c = dom.nextElementSibling(c)) {
      if (
        (dom.tagName(c) || '').toLowerCase() === 'slot' &&
        typeof dom.get(c, 'assignedElements') === 'function'
      ) {
        let assigned;
        try {
          assigned = dom.assignedElements(c, { flatten: true }) || [];
        } catch {
          assigned = [];
        }
        for (const a of assigned) out.push(a);
        continue;
      }
      out.push(c);
    }
    return out;
  }

  // A child another element's aria-owns moves is that owner's child, not
  // el's (helpers.ariaOwnersOf); what a wrapper owns is its own.
  // An owner the accessibility tree leaves out takes nothing, as browsers do.
  const ownersOf = (el) =>
    typeof helpers.ariaOwnersOf === 'function'
      ? helpers.ariaOwnersOf(el).filter(isEligibleAcc)
      : [];
  const movedByOwns = (el) => ownersOf(el).length > 0;
  function ownedRefsOf(el) {
    const ownsAttr = dom.getAttribute(el, 'aria-owns');
    if (!ownsAttr || !helpers.resolveIdRefs) return [];
    const resolved = helpers.resolveIdRefs(ownsAttr, ctx, { maxRefs: 50 }, el);
    return (resolved.refs || []).filter((ref) => ref && ref !== el && !dom.contains(ref, el));
  }
  function collectOwnedRoles(el, out, depth, requiredSet) {
    const kids = childElementsOf(el).filter((kid) => !movedByOwns(kid));
    // The container's own aria-owns is read after the walk.
    if (depth > 0) for (const ref of ownedRefsOf(el)) if (!kids.includes(ref)) kids.push(ref);
    collectFromKids(kids, out, depth, requiredSet);
  }

  function collectFromKids(kids, out, depth, requiredSet) {
    if (depth > MAX_DEPTH) return;
    for (const kid of kids) {
      if (!kid || dom.nodeType(kid) !== 1) continue;
      if (!isEligibleAcc(kid)) continue;

      const kidRole = ariaHelpers.getContainmentRole(kid);
      const isPresentational = kidRole === 'presentation' || kidRole === 'none';
      const isTransparentGroup =
        (kidRole === 'group' || kidRole === 'rowgroup') && requiredSet.has(kidRole);

      if (!kidRole && !isPresentational) {
        const globalAttr = getGlobalAriaAttr(kid);
        let mechanism;
        try {
          const fi =
            helpers && typeof helpers.getFocusableInfo === 'function'
              ? helpers.getFocusableInfo(kid, ctx)
              : null;
          mechanism = (fi && fi.focusable && fi.mechanism) || 'none';
        } catch {
          mechanism = 'none';
        }
        if (globalAttr || mechanism !== 'none') {
          // `mechanism` distinguishes an actual tabindex="" attribute from
          // native focusability (e.g. <a href>, <button>, <input>): these
          // are different facts and must not be reported as the same
          // "carries tabindex" claim (a native anchor with no tabindex
          // attribute at all is not "carrying tabindex").
          const attr = globalAttr || (mechanism === 'tabindex' ? 'tabindex' : 'nativeFocusable');
          // A natively focusable element has a role of its own (a <button>
          // is a button), which the containment table leaves out: name it.
          let nativeRole = null;
          if (attr === 'nativeFocusable') {
            try {
              const info = helpers.getRoleInfo ? helpers.getRoleInfo(kid, ctx) : null;
              nativeRole = (info && info.role) || ariaHelpers.getNativeRoleForElement(kid) || null;
            } catch {
              nativeRole = null;
            }
          }
          out.push({ el: kid, role: nativeRole, attr, native: !!nativeRole });
          continue; // real accessible-tree node: stop here, do not recurse further
        }
      }

      if (isPresentational || isTransparentGroup) {
        // role="none"/"presentation" really is removed from the accessibility
        // tree, and its children are promoted to this container, so whatever
        // is inside becomes an owned child in its own right. A group/rowgroup
        // the container owns is looked through to the items it groups (header
        // comment).
        collectOwnedRoles(kid, out, depth + 1, requiredSet);
        continue;
      }

      if (!kidRole) {
        // A roleless wrapper with no name (no aria-* attribute, which the
        // branch above reports, and no title) and no focus is a generic
        // element the accessibility tree leaves out, so whatever it holds is
        // this container's child: everything found in it is collected
        // (header comment; ACT bc4a75).
        const nested = [];
        collectOwnedRoles(kid, nested, depth + 1, requiredSet);
        const title = dom.getAttribute(kid, 'title');
        if (title == null || !String(title).trim()) {
          for (const entry of nested) out.push(entry);
          continue;
        }
        // A wrapper with a title is exposed as a named generic node: strictly
        // nothing in it is this container's child. The walk still descends
        // to reach the items a component library buries there, and when it
        // holds one, only the items are collected; one holding no item is
        // interposed content, and everything in it is reported.
        const items = nested.filter((entry) => entry.role && requiredSet.has(entry.role));
        for (const entry of items.length ? items : nested) out.push(entry);
        continue;
      }

      if (!ariaHelpers.isValidConcreteRole(kidRole)) continue; // aria-roles-valid's concern

      out.push({ el: kid, role: kidRole });
      // Stop here: a real, non-transparent role is its own semantic unit.
    }
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('[role]')
    : helpers.queryAll('[role]');

  const failOccurrences = [];
  const cantTellOccurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    const role = ariaHelpers.getExplicitRole(el);
    if (!role || !ariaHelpers.isValidConcreteRole(role)) continue;

    const requiredOwned = ariaHelpers.getRequiredOwnedRoles(role);
    if (!requiredOwned || !requiredOwned.length) continue;

    if (!isEligibleAcc(el)) continue; // not currently exposed to the accessibility tree

    applicableCount += 1;

    // Two different sets on purpose. requiredSet drives the item-wrapper
    // detection in collectOwnedRoles: only a REQUIRED role makes a roleless
    // wrapper an item wrapper, so a wrapper holding nothing but a separator is
    // still interposed content. allowedRoles decides the verdict, and includes
    // the roles a container may own without being required to.
    const requiredSet = new Set(requiredOwned);
    const allowedRoles = requiredOwned.concat(ALLOWED_EXTRA_OWNED_ROLES[role] || []);
    const allowedSet = new Set(allowedRoles);
    const owned = [];
    collectOwnedRoles(el, owned, 0, requiredSet);
    // The elements aria-owns adds to the container are its children too
    // (header comment); one already found in the DOM subtree counts once.
    const seen = new Set(owned.map((entry) => entry.el));
    collectFromKids(
      ownedRefsOf(el).filter((ref) => !seen.has(ref)),
      owned,
      0,
      requiredSet
    );

    for (const entry of owned) {
      if (entry.role && allowedSet.has(entry.role)) continue;

      const containerSelector = helpers.buildSelector ? helpers.buildSelector(el) : 'html';

      const isRoleless = !entry.role;
      const isNativeFocusable = entry.attr === 'nativeFocusable';

      const childElement = String(dom.tagName(entry.el) || '').toLowerCase();

      // WAI-ARIA 1.3 gives radiogroup no allowed child roles: "a radiogroup
      // can contain other non-radio button elements". ACT bc4a75 still reads
      // WAI-ARIA 1.2's required owned radio as the only child allowed, so a
      // child that is not a radio is asked about, not failed (header comment).
      if (role === 'radiogroup') {
        cantTellOccurrences.push(
          helpers.reportOccurrence(entry.el, {
            occurrenceOutcome: 'cantTell',
            summary: `This <${childElement}> is in a role="radiogroup" but is not a radio. WAI-ARIA 1.3 lets a radiogroup hold other content; ACT bc4a75, on WAI-ARIA 1.2, allows only radios there.`,
            hint: 'Check with a screen reader that each radio is still announced with its label and its place in the group. If this content only decorates, hide it from assistive technology, such as with alt="" on an image; otherwise move it out of the radiogroup if it gets in the way.',
            i18n: {
              summaryKey: 'ariaProhibitedChildren_summary_cantTell_radiogroup',
              hintKey: 'ariaProhibitedChildren_hint_cantTell_radiogroup',
              params: { element: childElement, containerRole: role }
            },
            uncertainty: {
              code: 'spec-only',
              needed:
                'Whether the content beside the radios keeps each radio announced with its label and its place in the group. WAI-ARIA 1.3 allows a radiogroup to hold other content.',
              evidence: { childRole: entry.role, element: childElement }
            },
            data: {
              details: {
                reasonCode: 'ARIA_PROHIBITED_CHILD_RADIOGROUP',
                childRole: entry.role,
                ...(entry.attr ? { attr: entry.attr } : {}),
                containerRole: role,
                containerSelector,
                allowedOwnedRoles: allowedRoles
              }
            }
          })
        );
        continue;
      }

      let summary;
      let hint;
      let summaryKey;
      let hintKey;
      // A role the child has by its tag (a plain <li> is a listitem) has no
      // attribute to remove or change: the message names the element, and a
      // role attribute that names no ARIA role (helpers.roleTypo) is said.
      const implicit =
        !!entry.role && !entry.native && ariaHelpers.getExplicitRole(entry.el) !== entry.role;
      const typo =
        implicit && typeof helpers.roleTypo === 'function' ? helpers.roleTypo(entry.el) : null;
      if (entry.native) {
        summary = `This element is a ${entry.role}, which isn't allowed directly inside a role="${role}" container.`;
        hint = `Move it out of the ${role} container, or use one of the roles the container allows (${allowedRoles.join(', ')}). A focusable element keeps its role even with role="none".`;
        summaryKey = 'ariaProhibitedChildren_summary_fail_native_role';
        hintKey = 'ariaProhibitedChildren_hint_fail_native_role';
      } else if (isNativeFocusable) {
        summary = `This element has no role but can take focus, so assistive technology exposes it, and it isn't allowed directly inside a role="${role}" container.`;
        hint = `Make it unfocusable, for example by removing its href or tabindex, or move it out of the ${role} container. A focusable element keeps its role even with role="none".`;
        summaryKey = 'ariaProhibitedChildren_summary_fail_native_focusable';
        hintKey = 'ariaProhibitedChildren_hint_fail_native_focusable';
      } else if (isRoleless) {
        summary = `This element has no role, but its ${entry.attr} makes assistive technology expose it, and it isn't allowed directly inside a role="${role}" container.`;
        hint = `Remove ${entry.attr}, give the element role="none" if it isn't meant to be exposed on its own, or move it out of the ${role} container.`;
        summaryKey = 'ariaProhibitedChildren_summary_fail_roleless';
        hintKey = 'ariaProhibitedChildren_hint_fail_roleless';
      } else if (typo) {
        summary = `This <${childElement}>’s role "${typo.written}" is not an ARIA role, so it stays a ${entry.role}, which isn't allowed directly inside a role="${role}" container.`;
        hint = typo.suggestion
          ? `Did you mean role="${typo.suggestion}"? Otherwise give it one of the roles the container allows (${allowedRoles.join(', ')}), or role="none".`
          : `Give the <${childElement}> one of the roles the container allows (${allowedRoles.join(', ')}), or role="none" so what it holds belongs to the ${role}.`;
        summaryKey = 'ariaProhibitedChildren_summary_fail_typo';
        hintKey = typo.suggestion
          ? 'ariaProhibitedChildren_hint_fail_typoNear'
          : 'ariaProhibitedChildren_hint_fail_implicit';
      } else if (implicit) {
        summary = `This <${childElement}> has the implicit role ${entry.role}, which isn't allowed directly inside a role="${role}" container.`;
        hint = `Give the <${childElement}> one of the roles the container allows (${allowedRoles.join(', ')}), or role="none" so what it holds belongs to the ${role}.`;
        summaryKey = 'ariaProhibitedChildren_summary_fail_implicit';
        hintKey = 'ariaProhibitedChildren_hint_fail_implicit';
      } else {
        summary = `This element has role="${entry.role}", which isn't allowed directly inside a role="${role}" container.`;
        hint = `Remove or change this role so it matches one of the container's allowed owned roles (${allowedRoles.join(', ')}), or move this element outside the ${role} container.`;
        summaryKey = 'ariaProhibitedChildren_summary_fail';
        hintKey = 'ariaProhibitedChildren_hint_fail';
      }

      failOccurrences.push(
        helpers.reportOccurrence(entry.el, {
          occurrenceOutcome: 'fail',
          summary,
          hint,
          i18n: {
            summaryKey,
            hintKey,
            params: isRoleless
              ? { attr: entry.attr, containerRole: role }
              : {
                  childRole: entry.role,
                  containerRole: role,
                  allowedRoles: allowedRoles.join(', '),
                  element: childElement,
                  ...(typo ? { written: typo.written, suggestion: typo.suggestion } : {})
                }
          },
          data: {
            details: {
              reasonCode: isRoleless ? 'ARIA_PROHIBITED_CHILD_ROLELESS' : 'ARIA_PROHIBITED_CHILD',
              childRole: entry.role,
              ...(entry.attr ? { attr: entry.attr } : {}),
              containerRole: role,
              containerSelector,
              allowedOwnedRoles: allowedRoles,
              ...(implicit ? { implicitRole: true } : {}),
              ...(typo ? { roleTypo: typo } : {})
            }
          }
        })
      );
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  // A fail-tier finding keeps the cantTell-tier ones beside it
  // (helpers.resolveTieredOutcome, src/core/dom-helpers.js).
  const resolved = helpers.resolveTieredOutcome(
    failOccurrences,
    cantTellOccurrences,
    rule.defaultSeverity || 'moderate'
  );
  return { ruleId: rule.ruleId, ...resolved };
}

module.exports = { id, meta, runInPage };
