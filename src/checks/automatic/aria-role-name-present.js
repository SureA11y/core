/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * Generic name-presence rule for the ARIA roles WAI-ARIA *requires* an
 * accessible name for.
 *
 * Notes:
 * - This rule intentionally focuses on author-provided naming mechanisms:
 *   aria-label, aria-labelledby, and title.
 * - It does NOT treat descendant text content as a valid name source for these roles
 *   (to avoid false passes from labelled children inside composite widgets).
 * - Eligibility is based on helpers.isAccTreeEligible(node, ctx) per engine checks.
 * - The role set is generated from aria-query by
 *   scripts/generate-aria-tables.js; see that script for why each role is in
 *   or out, and for the name-required roles no rule covers yet.
 *
 * @applicability
 *   Applies to elements whose role attribute resolves to one of grid,
 *   meter, progressbar, radiogroup or tree (its first token naming a known
 *   role, matched in any case: role="foo tree" and role="TREE" count,
 *   role="link tree" does not), and that are included in the
 *   accessibility tree. Membership is decided by WAI-ARIA's own "Accessible
 *   Name Required: True" characteristic, not by whether a role merely permits
 *   a name: tablist, toolbar, menu, menubar and scrollbar are name-from-author
 *   roles the spec does not require a name for, and are out of
 *   scope. meter and progressbar are also covered by meter-name-present and
 *   progressbar-name-present, which map to SC 1.1.1; this rule is what gives
 *   those two roles their 4.1.2 coverage.
 *   A custom element whose ElementInternals give it one of those roles
 *   (this.attachInternals().role), with no role attribute naming another, is
 *   in scope too: that is its default role, and no other rule checks it.
 *   A variant with the setting roles: 'all' also checks application,
 *   marquee, table, tabpanel and treegrid, the other name-from-author roles
 *   WAI-ARIA requires a name for: a standard for WAI-ARIA asks it, and a WCAG
 *   scan does not, as an unnamed table is common and usually no WCAG
 *   failure.
 * @expectation
 *   The element has a non-empty aria-label, an aria-labelledby that resolves
 *   to non-empty text, or a non-empty title. Every role in the set is
 *   name-from-author-only, so descendant text is not accepted:
 *   a labelled child inside a composite widget would otherwise pass the
 *   container that has no name of its own. The name the HTML host element
 *   gives itself counts too, since the browser still computes it under the
 *   role: the first child <legend> of a <fieldset>, the first child
 *   <caption> of a <table>, and an associated <label> on a labelable
 *   element such as <progress> or <meter>.
 *   A missing name is reported at CANTTELL, not FAIL. The requirement is
 *   WAI-ARIA's ("Accessible Name Required: True"), and none of these roles is
 *   by itself a user interface component in WCAG's sense, "a single control
 *   for a distinct function": a grid, tree or radiogroup is a container of
 *   controls (its cells, items or radios, each named by its own rule), and a
 *   meter or progressbar is no control at all. So a missing name proves the
 *   WAI-ARIA violation, not a failure of SC 4.1.2. It can still be one, or a
 *   failure of another criterion, depending on the page: a visible question
 *   above a radiogroup that is not tied to it, a visible title for a grid that
 *   is not tied to it. A person settles that. A meter or progressbar with no
 *   text alternative fails SC 1.1.1 through meter-name-present and
 *   progressbar-name-present.
 * @reports
 *   - `role`: the role that needs a name, one of `grid`, `meter`,
 *     `progressbar`, `radiogroup` and `tree`. A stable contract,
 *     unlike the rest of `data.details`.
 * @reason-codes
 *   - `name_missing` (cantTell): an element whose role requires an accessible
 *     name has none from aria-label, aria-labelledby, title or its host
 *     element. A WAI-ARIA violation; whether it also fails a WCAG criterion
 *     depends on what the page shows.
 *     Basis: WAI-ARIA 1.2 accessible name required (MUST); accname 1.2; WCAG
 *     4.1.2 (not settled).
 *   - `name_internals` (cantTell): the element is a custom element that may
 *     give itself a name through ElementInternals, which no script can read, so
 *     whether it has one could not be told.
 *     Basis: WCAG 4.1.2 (not settled); accname 1.2 (not settled).
 */

const id = 'aria-role-name-present';

const meta = {
  title: 'ARIA roles that require an accessible name have one',
  description:
    'Checks that the ARIA roles WAI-ARIA requires an accessible name for expose a non-empty one.',
  i18n: {
    titleKey: 'ariaRoleNamePresent_title',
    descriptionKey: 'ariaRoleNamePresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag412', 'aria', 'navigation', 'atomic', 'automatic', 'name'],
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
      key: 'choiceOrValueUnnamed',
      when: 'A radio group, meter or progress bar has no accessible name, or its name could not be read.',
      why: 'Screen reader users hear the choices or the value but not the question or what is measured, and must work it out from what is around it.',
      i18n: {
        whenKey: 'ariaRoleNamePresent_severity_choiceOrValueUnnamed_when',
        whyKey: 'ariaRoleNamePresent_severity_choiceOrValueUnnamed_why'
      }
    },
    {
      severity: 'moderate',
      key: 'containerUnnamed',
      when: 'A grid, tree or other container role WAI-ARIA requires a name for (table, treegrid, tabpanel, application or marquee) has no accessible name, or its name could not be read.',
      why: 'Screen reader users hear what kind of container it is but not what it holds; its items keep their own names, so its content usually tells them.',
      i18n: {
        whenKey: 'ariaRoleNamePresent_severity_containerUnnamed_when',
        whyKey: 'ariaRoleNamePresent_severity_containerUnnamed_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '4.1.2': ['aria-role-name-present']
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
      : (sel, rt) => {
          try {
            const scope = rt || safeRoot;
            return scope && dom.get(scope, 'querySelectorAll')
              ? [...dom.querySelectorAll(scope, sel)]
              : [];
          } catch {
            return [];
          }
        };

  const isAccTreeEligible =
    helpers && typeof helpers.isAccTreeEligible === 'function' ? helpers.isAccTreeEligible : null;

  const getEligibilityInfo =
    helpers && typeof helpers.getEligibilityInfo === 'function' ? helpers.getEligibilityInfo : null;

  const getAriaLabelledByInfo =
    helpers && typeof helpers.getAriaLabelledByInfo === 'function'
      ? helpers.getAriaLabelledByInfo
      : null;

  const normalizeWs = (s) =>
    String(s || '')
      .replace(/\s+/g, ' ')
      .trim();

  const getAttr = (el, name) => {
    try {
      if (!el || !dom.get(el, 'getAttribute')) return '';
      return normalizeWs(dom.getAttribute(el, name));
    } catch {
      return '';
    }
  };

  // aria-labelledby resolution: delegate to the shared helper (used by
  // button-name-present et al.), which correctly includes hidden/aria-hidden
  // referenced nodes per the Accessible Name and Description Computation
  // spec (a hidden node directly referenced by aria-labelledby still
  // supplies its text, this is a standard visually-hidden-label pattern).
  const resolveLabelledby = (el, maxRefs) => {
    if (!getAriaLabelledByInfo) return '';
    try {
      const info = getAriaLabelledByInfo(el, ctx, { maxRefs: Math.max(1, maxRefs || 8) });
      return info && info.present ? normalizeWs(info.value) : '';
    } catch {
      return '';
    }
  };

  const isEligible = (el) => {
    if (!isAccTreeEligible) return true;
    try {
      const r = isAccTreeEligible(el, ctx);
      if (typeof r === 'boolean') return r;
      return !!(r && r.eligible);
    } catch {
      return true;
    }
  };

  // Roles WAI-ARIA marks "Accessible Name Required: True" and names from the
  // author only. Generated from aria-query by scripts/generate-aria-tables.js:
  // a role that merely *allows* an author name (tablist, toolbar, menu,
  // menubar, scrollbar) is not a 4.1.2 failure when unnamed and is not listed.
  // <generated:aria-name-required-roles>
  const NAME_REQUIRED_ROLES = new Set(['grid', 'meter', 'progressbar', 'radiogroup', 'tree']);
  // </generated:aria-name-required-roles>

  // With the setting roles: 'all' (a variant's, docs/RULE_AUTHORING.md,
  // "Rule variants"), the other name-from-author roles WAI-ARIA 1.2 requires
  // a name for, which no WCAG rule owns: an unnamed table is common and
  // usually no WCAG failure, so a WCAG scan leaves them out.
  // <generated:aria-name-required-roles-all>
  const ALL_ONLY_NAME_REQUIRED_ROLES = new Set([
    'application',
    'marquee',
    'table',
    'tabpanel',
    'treegrid'
  ]);
  // </generated:aria-name-required-roles-all>
  const cfg = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
  if (cfg.roles === 'all') {
    for (const r of ALL_ONLY_NAME_REQUIRED_ROLES) NAME_REQUIRED_ROLES.add(r);
  }

  // Derived from the set above so the two cannot drift apart.
  // `~=` matches the token anywhere in the role fallback list; the loop
  // keeps only elements whose resolved explicit role (the first known token)
  // is in the set, so role="link tree" (a link) is left out.
  const selector = [...NAME_REQUIRED_ROLES].map((r) => `[role~="${r}" i]`).join(',');

  const nodes = (() => {
    try {
      return (
        (queryAllSmart
          ? queryAllSmart(selector, { internalsRoles: true })
          : queryAll(selector, safeRoot)) || []
      );
    } catch {
      return queryAll(selector, safeRoot);
    }
  })();

  if (!nodes.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // A radio group's question or what a meter measures is lost without a name;
  // the other roles hold items named on their own.
  const CHOICE_OR_VALUE_ROLES = new Set(['meter', 'progressbar', 'radiogroup']);
  const severityKeyOf = (role) =>
    CHOICE_OR_VALUE_ROLES.has(role) ? 'choiceOrValueUnnamed' : 'containerUnnamed';

  const occurrences = [];
  // Custom elements whose internals no script can read (internalsQuestion).
  const questions = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    // Resolved role (first known token of the fallback list, lower-cased,
    // or a custom element's role from its internals) + allowlist check.
    const role = (() => {
      try {
        return helpers && helpers.aria && typeof helpers.aria.getAuthorRole === 'function'
          ? helpers.aria.getAuthorRole(el)
          : '';
      } catch {
        return '';
      }
    })();
    if (!NAME_REQUIRED_ROLES.has(role)) continue;

    if (!isEligible(el)) continue;

    applicableCount += 1;

    const ariaLabel = getAttr(el, 'aria-label');
    const labelled = ariaLabel ? '' : resolveLabelledby(el, 8);

    const title = ariaLabel || labelled ? '' : getAttr(el, 'title');

    // The host's own HTML naming still applies under the role: the first
    // <legend> of <fieldset role="radiogroup">, the <caption> of
    // <table role="grid">, a <label> of <progress role="progressbar">.
    let hostName = '';
    if (!(ariaLabel || labelled || title) && helpers.getNativeHostNameInfo) {
      try {
        const host = helpers.getNativeHostNameInfo(el, ctx);
        hostName = host && host.present ? host.value : '';
      } catch {
        hostName = '';
      }
    }

    const ok = !!(ariaLabel || labelled || title || hostName);
    if (ok) continue;
    // A custom element may name itself through ElementInternals
    // (helpers.getInternalsNameInfo).
    const internalsName =
      typeof helpers.getInternalsNameInfo === 'function'
        ? helpers.getInternalsNameInfo(el, ctx)
        : null;
    if (internalsName && internalsName.status === 'named') continue;
    if (internalsName && internalsName.status === 'unknown') {
      questions.push(
        helpers.reportOccurrence(el, {
          ...helpers.internalsQuestion(el, 'name'),
          severityBasis: { key: severityKeyOf(role) }
        })
      );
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
    const baseOccurrence = {
      severityBasis: { key: severityKeyOf(role) },
      summary: `This ${role} element has no accessible name.`,
      hint: cause
        ? cause.hint
        : 'Name it with aria-label or aria-labelledby. A title attribute also works, but less reliably.',
      i18n: {
        summaryKey: 'ariaRoleNamePresent_summary_cantTell_role',
        hintKey: cause ? cause.hintKey : 'ariaRoleNamePresent_hint_fail',
        params: { role, ...(cause ? cause.params : {}) }
      },
      uncertainty: {
        code: 'spec-only',
        needed:
          'Whether the page shows a name or question for this element that people rely on, such as a visible title or group label not tied to it.',
        evidence: { role, source: 'WAI-ARIA 1.2, Accessible Name Required' }
      },
      data: {
        visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] },
        details: {
          reasonCode: 'name_missing',
          role,
          ...(cause ? { nameCause: cause.detail } : {}),
          nameSourcesChecked: ['aria-label', 'aria-labelledby', 'title']
        }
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

  if (!occurrences.length && !questions.length) {
    return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
  }
  // Every finding is a question: a missing name proves the WAI-ARIA
  // violation, not a WCAG failure (see @expectation).
  return {
    ruleId: rule.ruleId,
    ...helpers.resolveTieredOutcome(
      [],
      [...occurrences, ...questions],
      rule.defaultSeverity || 'serious'
    )
  };
}

// What a variant may change (docs/RULE_AUTHORING.md, "Rule variants"): which
// of the roles WAI-ARIA requires a name for the rule checks.
const settings = {
  roles: 'wcag'
};

// What each setting changes, for the catalog and docs/RULE_SETTINGS.md.
const settingsInfo = {
  roles: {
    values: ['wcag', 'all'],
    description:
      'The roles checked: wcag, grid, meter, progressbar, radiogroup and tree; or all, those and every other name-from-author role WAI-ARIA 1.2 requires a name for that no other rule owns (application, marquee, table, tabpanel and treegrid).',
    basis: 'WAI-ARIA 1.2, "Accessible Name Required: True"'
  }
};

module.exports = { id, meta, runInPage, settings, settingsInfo };
