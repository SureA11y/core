/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check aria-required-parent
 * @atomic true
 * @summary Roles that require a specific ancestor/owner context role must have one
 * @standard WCAG 2.2
 * @sc 1.3.1
 * @applicability
 *   Applies to elements with an explicit, valid, non-abstract role that is
 *   also one of the roles with a documented, non-empty "required context
 *   role" entry (listitem, option, menuitem, menuitemcheckbox,
 *   menuitemradio, tab, treeitem, row, cell, gridcell, columnheader,
 *   rowheader, rowgroup).
 *   The element needs its explicit role, but its context may take its role
 *   from a custom element's ElementInternals (this.attachInternals().role),
 *   as a native context takes its tag's.
 * @expectation
 *   The element has an ancestor (DOM containment) or owner (via that
 *   ancestor/owner's aria-owns) whose effective role is one of the
 *   acceptable context roles for this element's role.
 * @reports
 *   - `role`: the element's role.
 *   - `requiredContextRoles`: the roles one of which it must sit inside, or
 *     be owned by. Each item is a role name.
 * @reason-codes
 *   - `ARIA_REQUIRED_PARENT_MISSING` (fail): an element whose role needs a
 *     context role, such as a list item outside a list, has no ancestor or
 *     owner with one.
 *     Basis: WCAG 1.3.1; ACT ff89c9; WAI-ARIA 1.2 required context role (MUST).
 * @implementation-notes
 * - Scoped to REQUIRED_CONTEXT_ROLE in src/core/aria-helpers.js
 *   (see that file's header for the conservative-scope rationale); roles
 *   with an explicitly empty entry (e.g. tabpanel) are left unconstrained.
 * - Context-role matching uses ariaHelpers.getContainmentRole, which
 *   combines explicit role="" attributes with a small, curated native-HTML-
 *   tag mapping, so a native ancestor (e.g. <table>/<tr>/<select>) without
 *   an explicit role still satisfies the requirement. A native element with
 *   a role of its own (an <h3>, an <article>, a <nav>) between the element
 *   and its context is not transparent: it is the element's parent, as a
 *   <div role="heading"> would be.
 * - Ancestor search walks the flat/composed tree (helpers.composedParent:
 *   assignedSlot, then parentNode, then shadow host), not raw parentElement,
 *   so a slotted element's real rendered ancestor context (e.g. a shadow-
 *   tree role="list" wrapper around its <slot>) is found even though it's
 *   invisible to plain DOM containment; aria-owns is checked as a second,
 *   independent path via a reverse lookup over the search root. An element
 *   on the way up that another element's aria-owns names is that owner's
 *   child (`helpers.ariaOwnersOf`), so the walk goes on from the owner. A
 *   roleless wrapper an owner moved gives no context: browsers take the role
 *   from the items inside it, so the walk stops there.
 * - Gated on isIncludedInAccessibilityTree for the element itself (ACT
 *   scopes the rule to elements included in the accessibility tree). The
 *   ancestor-role
 *   walk itself doesn't care about visibility (a hidden ancestor's role is
 *   still found by plain DOM/composed-tree containment, so a
 *   correctly-nested-but-hidden widget was never at risk here), the
 *   remaining false-positive shape is an element whose required ancestor
 *   context doesn't exist YET because it (and its wrapping context) are
 *   assembled together at reveal time (e.g. a portal-rendered item staged
 *   outside the live menu until opened). Same category of fix as
 *   aria-required-children/aria-prohibited-children, applied for
 *   consistency; an element that isn't currently exposed to the
 *   accessibility tree is skipped (notApplicable), not failed.
 * - Also honors WAI-ARIA's escape hatch for a widget script has not
 *   finished assembling: "When a widget is missing required owned elements due to
 *   script execution or loading, authors MUST mark a containing element
 *   with aria-busy equal to true." aria-required-children reads that from
 *   the container it is checking; read from the item's side it is an
 *   ancestor, so the walk looks up rather than at the element itself, and
 *   only the exact string "true" counts. It also outranks the
 *   roleless-generic-parent rule below, since aria-busy is itself a global
 *   ARIA attribute and would otherwise block the context search and fail
 *   the very markup the spec says to mark.
 */

const id = 'aria-required-parent';

const meta = {
  title: 'Roles requiring a specific context role must be in that context',
  description:
    'Checks that roles with a documented "required context role" entry (listitem, option, tab, treeitem, row, cell, ...) have an ancestor or aria-owns owner with an acceptable context role.',
  i18n: {
    titleKey: 'ariaRequiredParent_title',
    descriptionKey: 'ariaRequiredParent_description'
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
      key: 'requiredParentMissing',
      when: 'An element whose role needs a context role, such as a list item, has no ancestor or owner with one.',
      why: 'A screen reader user loses the group the element belongs to, such as a list and its count, though its content stays reachable.',
      i18n: {
        whenKey: 'ariaRequiredParent_severity_requiredParentMissing_when',
        whyKey: 'ariaRequiredParent_severity_requiredParentMissing_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'medium',
  coverage: { facetsBySc: { '1.3.1': ['aria-role-required-context-parent'] } }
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

  // Roles that may host a nested listitem/treeitem group without breaking
  // the required-context chain, the group role is transparent for exactly
  // these two roles.
  const GROUP_TRANSPARENT_FOR_ROLES = new Set(['listitem', 'treeitem']);

  // The WAI-ARIA "Global States and Properties" set (same list as
  // aria-prohibited-children.js's GLOBAL_ARIA_ATTRS, duplicated, not
  // imported, since runInPage must be self-contained per
  // scripts/build-core.js). A roleless ancestor carrying any of these is
  // still "included in the accessibility tree" and is therefore a real
  // (generic) parent, not a transparent one: ACT's ff89c9 test corpus
  // covers exactly this with role="listitem" whose actual DOM parent is a
  // roleless <div aria-live="polite">, itself inside a role="list", the
  // required-context chain is broken by that included-but-roleless div,
  // even though a role="list" ancestor does exist further up.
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

  function hasGlobalAriaAttr(el) {
    for (const attr of GLOBAL_ARIA_ATTRS) {
      if (dom.get(el, 'getAttribute') && dom.getAttribute(el, attr) != null) return true;
    }
    return false;
  }

  // A real ancestor role, not "no role at all" and not the two roles that
  // strip an element from the accessibility tree's parent/child chain
  // entirely (presentation/none), stops the search. This is stricter than
  // "any ancestor with the right role anywhere up the tree": the
  // required-context relationship is about the accessibility tree's actual
  // PARENT, so an intervening ancestor with its OWN distinct real role
  // (e.g. a plain <li>'s native "listitem" role) blocks the search even if
  // a further-up ancestor has the correct role. E.g. a <button role="tab">
  // inside a plain <li> (native listitem) inside <ul role="tablist"> fails:
  // the tablist is never the tab's accessible-tree parent, the listitem is.
  //
  // A roleless ancestor is normally transparent (it isn't a node in the
  // accessibility tree at all), UNLESS it carries a global ARIA attribute
  // -- that alone includes it in the tree as a real, roleless (generic)
  // parent, which still blocks the search the same way a distinct real
  // role would.
  function getRealContextRole(el) {
    const role = ariaHelpers.getContainmentRole(el);
    if (!role || role === 'presentation' || role === 'none') {
      return hasGlobalAriaAttr(el) ? 'generic' : '';
    }
    return role;
  }

  // Flat-tree ancestor walk (ctx.helpers.composedParent, assignedSlot wins
  // over parentNode, then shadow host). A slotted light-DOM element's real
  // rendered ancestor is whatever the shadow tree wraps its <slot> in (e.g.
  // a role="list" container), not its own light-DOM parentElement.
  // composedParent can return a non-Element node (a ShadowRoot, nodeType
  // 11) when climbing out of a shadow tree that has no further light-DOM
  // parent, skip those and keep climbing rather than treating them as a
  // (roleless) context.
  const getComposedParent =
    helpers && typeof helpers.composedParent === 'function'
      ? helpers.composedParent
      : function (n) {
          return n && dom.parentElement(n) ? dom.parentElement(n) : null;
        };

  // The escape hatch marks the container being assembled, not the item inside
  // it, so this walks up instead of reading the element's own attribute.
  function hasBusyAncestor(el) {
    let cur = getComposedParent(el);
    let guard = 0;
    while (cur && guard++ < 200) {
      if (dom.nodeType(cur) === 1 && dom.get(cur, 'getAttribute')) {
        const v = dom.getAttribute(cur, 'aria-busy');
        if (v != null && String(v).trim().toLowerCase() === 'true') return true;
      }
      cur = getComposedParent(cur);
    }
    return false;
  }

  // What stopped the ancestor walk short, for the message: the ancestor
  // whose own role blocked it, and an ancestor whose role attribute names
  // no ARIA role (helpers.roleTypo), which the walk passes as roleless.
  let walkNote = null;

  // The parent an element has in the accessibility tree: the first owner,
  // by tree order, the tree includes (helpers.ariaOwnersOf), else its composed parent.
  function ownerOf(n) {
    const owners =
      typeof helpers.ariaOwnersOf === 'function' && dom.nodeType(n) === 1
        ? helpers.ariaOwnersOf(n).filter(isEligibleAcc)
        : [];
    return owners.length ? owners[0] : null;
  }
  function parentInTree(n) {
    return ownerOf(n) || getComposedParent(n);
  }

  function hasAcceptableAncestorContext(el, acceptableRoles, ownRole) {
    walkNote = { blocker: null, blockerRole: '', typoEl: null, typo: null };
    const allowsGroup = acceptableRoles.has('group');
    let cur = parentInTree(el);
    let guard = 0;
    // Mutable working copy: passing a transparent "group" ancestor also
    // makes the element's OWN role an acceptable context from that point on
    // (a nested treeitem-under-group-under-treeitem chain is a normal,
    // arbitrarily-deep ARIA tree/list, not just one level). Cloned lazily
    // so the caller's Set (built once per element in runInPage) is never
    // mutated.
    let roles = acceptableRoles;
    while (cur && guard++ < 200) {
      if (dom.nodeType(cur) !== 1) {
        cur = parentInTree(cur);
        continue;
      }
      const role = getRealContextRole(cur);
      if (!walkNote.typo && typeof helpers.roleTypo === 'function') {
        const typo = helpers.roleTypo(cur);
        if (typo) {
          walkNote.typo = typo;
          walkNote.typoEl = cur;
        }
      }
      if (!role) {
        // Browsers give no context through a roleless wrapper an owner moved:
        // the items in it lose their role.
        if (ownerOf(cur)) return false;
        cur = parentInTree(cur);
        continue;
      }
      if (role === 'group' && allowsGroup && GROUP_TRANSPARENT_FOR_ROLES.has(ownRole)) {
        if (roles === acceptableRoles) roles = new Set(acceptableRoles);
        roles.add(ownRole);
        cur = parentInTree(cur);
        continue;
      }
      if (!roles.has(role)) {
        walkNote.blocker = cur;
        walkNote.blockerRole = role;
        return false;
      }
      return true;
    }
    return false;
  }

  // The nearest ancestor above a blocking one whose role the element
  // needs: the parent it was meant to have.
  function acceptableAbove(blocker, acceptableRoles) {
    let cur = parentInTree(blocker);
    let guard = 0;
    while (cur && guard++ < 200) {
      if (dom.nodeType(cur) === 1) {
        const role = ariaHelpers.getContainmentRole(cur);
        if (role && acceptableRoles.has(role)) return { el: cur, role };
      }
      cur = parentInTree(cur);
    }
    return null;
  }

  const tagOf = (n) => String(dom.tagName(n) || '').toLowerCase();

  // The elements with aria-owns, by each id they name, in tree order. Built
  // once, the first time an element needs it: looking through every owner
  // for every element took time in items times owners (4,000 owned items
  // took about 9 s in a browser).
  let ownersById = null;
  function ownersNaming(idTok) {
    if (!ownersById) {
      ownersById = new Map();
      const owners = helpers.queryAllSmart
        ? helpers.queryAllSmart('[aria-owns]')
        : helpers.queryAll('[aria-owns]');
      for (const owner of owners) {
        if (!owner || !dom.get(owner, 'getAttribute')) continue;
        const tokens = new Set(
          String(dom.getAttribute(owner, 'aria-owns') || '')
            .split(/\s+/)
            .filter(Boolean)
        );
        for (const tok of tokens) {
          const list = ownersById.get(tok);
          if (list) list.push(owner);
          else ownersById.set(tok, [owner]);
        }
      }
    }
    return ownersById.get(idTok) || [];
  }

  function hasAcceptableOwnerContext(el, acceptableRoles) {
    const elId = dom.getAttribute(el, 'id');
    const idTok = elId && String(elId).trim();
    if (!idTok) return false;

    for (const owner of ownersNaming(idTok)) {
      // The reference resolves in the owner's own tree: the shadow root
      // or document both must share.
      if (helpers.getElementByIdInTree(owner, idTok) !== el) continue;

      const role = ariaHelpers.getContainmentRole(owner);
      if (role && acceptableRoles.has(role)) return true;
    }
    return false;
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('[role]')
    : helpers.queryAll('[role]');

  const occurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    const role = ariaHelpers.getExplicitRole(el);
    if (!role || !ariaHelpers.isValidConcreteRole(role)) continue; // aria-roles-valid's concern

    const requiredContext = ariaHelpers.getRequiredContextRoles(role);
    if (!requiredContext || !requiredContext.length) continue; // no entry, or explicitly unconstrained

    if (!isEligibleAcc(el)) continue; // not currently exposed to the accessibility tree
    if (hasBusyAncestor(el)) continue; // author has signaled transient incompleteness per WAI-ARIA

    applicableCount += 1;

    const acceptableRoles = new Set(requiredContext);
    const hasContext =
      hasAcceptableAncestorContext(el, acceptableRoles, role) ||
      hasAcceptableOwnerContext(el, acceptableRoles);

    if (hasContext) continue;

    // A deprecated context role (directory) is accepted, not advised.
    const requiredRoles = requiredContext
      .filter((r) => !ariaHelpers.isDeprecatedRole(r))
      .join(', ');

    // Why none was found, where the page shows it: an ancestor with the
    // role it needs sits above another one that has a role of its own (a
    // plain <li> between a menu and its menuitem), or an ancestor's role
    // attribute names no ARIA role (role="lisbox"), so it has none.
    const note = walkNote || {};
    const above =
      note.blocker && note.blockerRole !== 'generic'
        ? acceptableAbove(note.blocker, acceptableRoles)
        : null;
    const typo = note.typo;
    const typoFirst = typo && typo.suggestion && acceptableRoles.has(typo.suggestion);
    let summary = 'This role requires a specific ancestor/owner context role, which was not found.';
    let hint =
      'Place it inside an element with one of these roles, or have that element reference it with aria-owns.';
    let summaryKey = 'ariaRequiredParent_summary_fail';
    let hintKey = 'ariaRequiredParent_hint_fail';
    let params = { role, requiredRoles };
    let cause = null;
    if (typo && (typoFirst || !above)) {
      const parentElement = tagOf(note.typoEl);
      summary = `role="${role}" must sit inside an element with one of these roles: ${requiredRoles}. An ancestor <${parentElement}> has role "${typo.written}", which is not an ARIA role, so it has none.`;
      if (typo.suggestion) {
        hint = `Did you mean role="${typo.suggestion}"? Fix the ancestor’s role.`;
        hintKey = 'ariaRequiredParent_hint_fail_typoNear';
      }
      summaryKey = 'ariaRequiredParent_summary_fail_typo';
      params = { ...params, parentElement, written: typo.written, suggestion: typo.suggestion };
      cause = { cause: 'ancestorRoleTypo', element: parentElement, roleTypo: typo };
    } else if (above) {
      const blocker = tagOf(note.blocker);
      const parentElement = tagOf(above.el);
      summary = `role="${role}" must sit directly inside one of these roles: ${requiredRoles}. A ${above.role} (<${parentElement}>) is above it, but the <${blocker}> between them has role ${note.blockerRole}, so the ${above.role} is not its parent.`;
      hint = `Give the <${blocker}> role="none" so the ${role} belongs to the ${above.role}, or move the ${role} directly inside the ${above.role}.`;
      summaryKey = 'ariaRequiredParent_summary_fail_blocked';
      hintKey = 'ariaRequiredParent_hint_fail_blocked';
      params = {
        ...params,
        parentRole: above.role,
        parentElement,
        blocker,
        blockerRole: note.blockerRole
      };
      cause = {
        cause: 'blockedByAncestor',
        blocker,
        blockerRole: note.blockerRole,
        parentElement,
        parentRole: above.role
      };
    }

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary,
        hint,
        i18n: { summaryKey, hintKey, params },
        data: {
          details: {
            reasonCode: 'ARIA_REQUIRED_PARENT_MISSING',
            role,
            requiredContextRoles: requiredContext,
            ...(cause ? { parentCause: cause } : {})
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
      outcome: 'fail',
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
