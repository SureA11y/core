/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check duplicate-id
 * @atomic true
 * @summary Every id value must be unique within its own tree
 * @standard WCAG 2.1
 * @sc 4.1.1
 * @applicability
 *   Applies to any element carrying a non-empty id attribute. Visibility
 *   is irrelevant. A duplicate id breaks the same lookups whether the
 *   element renders or not, which is why ACT 3ea0c8 evaluates hidden
 *   elements too.
 * @expectation
 *   No other element in the same tree carries the same id value, compared
 *   exactly as written (id="a " and id="a" are different ids). Ids are
 *   scoped per document tree and per shadow tree, so the same id inside
 *   two different shadow roots is not a duplicate.
 * @reports
 *   - `reasonCode`: `DUPLICATE_ID_IN_SHADOW_TREE` when the elements are in
 *     one shadow tree, which script builds and the page's served markup
 *     does not hold; `DUPLICATE_ID` otherwise. Both fail the same way.
 *   - `id`: the duplicated id.
 *   - `count`: how many elements in the same tree carry it.
 * @reason-codes
 *   - `DUPLICATE_ID` (fail, cantTell): two or more elements in the same tree
 *     have the same id; it is asked about under WCAG 2.2, which removed
 *     4.1.1, and under 2.0 and 2.1, whose 2023 errata count 4.1.1 as always
 *     satisfied for HTML and XML. It fails only under a standard's own
 *     profile that keeps 4.1.1's text (EN 301 549 V3.2.1).
 *     Basis: WCAG 4.1.1; WCAG 2.1 F77; ACT 3ea0c8; HTML id attribute (MUST).
 *   - `DUPLICATE_ID_IN_SHADOW_TREE` (fail, cantTell): two or more elements in
 *     one shadow tree have the same id; it is graded as DUPLICATE_ID is.
 *     Basis: WCAG 4.1.1; WCAG 2.1 F77; ACT 3ea0c8; HTML id attribute (MUST).
 * @implementation-notes
 * - WCAG-VERSION SCOPED. SC 4.1.1 Parsing was removed in WCAG 2.2, so this
 *   rule is tagged `wcag2a` (its 2.0/2.1 origin) plus `wcag22-removed`.
 *   The engine acts on that tag itself: under a 2.2 target, which is the
 *   default, this rule still runs and still reports every duplicate it
 *   finds, but its fail is coerced to `cantTell` with a `wcagVersionScope`
 *   field saying why (see scopeOutcomeToWcagVersion in
 *   `src/core/dom-runner.js`). A consumer targeting 2.0 or 2.1
 *   (`engineOptions.wcagVersion`, or a tag set that implies it) gets the
 *   same cantTell, by the 2023 errata to WCAG 2.0 and 2.1, which count 4.1.1
 *   as always satisfied for HTML and XML; only a standard's own profile
 *   that keeps 4.1.1's text gets a fail. One that would rather not see
 *   the rule at all still excludes it with `excludeTags: ['wcag22-removed']`.
 *   The alternative, dropping the SC mapping entirely, would have hidden
 *   the failure from a standard that keeps the criterion, and the finding
 *   from everyone. See `docs/ENGINE_OPTIONS.md` for the option
 *   and the tag, and `docs/DESIGN_CHALLENGES.md` for the decision history.
 * - The defect outlives its Success Criterion: a duplicate id breaks
 *   `<label for>` association, fragment navigation, `getElementById`, and
 *   every ID-reference attribute, none of which stopped mattering when
 *   4.1.1 was retired. The SC was removed because browsers recover from
 *   malformed markup, not because ids became free-form.
 * - Scoping is per ROOT NODE, not per document: `getRootNode()` groups
 *   light DOM against the document and each shadow tree against itself,
 *   matching the DOM's own id-lookup scope. Two components that each use
 *   `id="title"` inside their own shadow root are correct markup and are
 *   not reported.
 * - Overlaps `duplicate-id-aria` by design, and the two say different
 *   things. That rule reports a duplicate id that an ARIA attribute
 *   actually references, as a `cantTell` under 4.1.2, the reference
 *   resolves to the first match, so whether the right element was named is
 *   an authoring question. This one is the flat structural fact under
 *   4.1.1, for every id, referenced or not.
 * - Detection is document-wide while reporting follows the scanned scope,
 *   the same split `duplicate-id-aria` uses: a `contextSelector` narrows
 *   which duplicates get reported, never which ones count as duplicates.
 */

const id = 'duplicate-id';

const meta = {
  title: 'IDs must be unique',
  description:
    'Checks that every non-empty id attribute value is unique within its own document or shadow tree.',
  i18n: {
    titleKey: 'duplicateId_title',
    descriptionKey: 'duplicateId_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag411', 'wcag22-removed', 'structure', 'atomic', 'automatic'],
  wcagSc: ['4.1.1'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.1',
      requirement: '4.1.1',
      title: 'Parsing',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'sharedId',
      when: 'Two or more elements in the same tree have the same id.',
      why: 'Anything that refers to the id, such as a label, a description or an in-page link, reaches only the first of them, so a person may be pointed at the wrong element.',
      i18n: {
        whenKey: 'duplicateId_severity_sharedId_when',
        whyKey: 'duplicateId_severity_sharedId_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '4.1.1': ['id-unique-page-wide'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  // Detection spans the whole document; see the header comment on scope.
  const all = new Set();
  try {
    const nodes = dom.get(document, 'querySelectorAll')
      ? dom.querySelectorAll(document, '[id]')
      : [];
    for (const el of nodes) all.add(el);
  } catch {
    // no-throw: fall through to the helper-provided set below
  }

  const queryAllSmart =
    helpers && typeof helpers.queryAllSmart === 'function' ? helpers.queryAllSmart : null;

  // queryAllSmart reaches into open shadow roots when includeShadowDom is on,
  // which document.querySelectorAll never does. An inert duplicate breaks the
  // same lookups, so inert content stays in scope (isHiddenContent).
  let inScope = null;
  if (queryAllSmart) {
    try {
      const scoped = queryAllSmart('[id]', { inert: true });
      const list = Array.isArray(scoped) ? scoped : [...(scoped || [])];
      inScope = new Set(list);
      for (const el of list) all.add(el);
    } catch {
      inScope = null;
    }
  }

  // Ids resolve within their own tree, so group by root before comparing.
  function rootOf(el) {
    try {
      if (typeof dom.get(el, 'getRootNode') === 'function') return dom.getRootNode(el);
    } catch {
      // fall through
    }
    return document;
  }

  const byRootAndId = new Map(); // root -> Map(idValue -> element[])
  let applicableCount = 0;

  for (const el of all) {
    if (!el || dom.nodeType(el) !== 1 || !dom.get(el, 'getAttribute')) continue;
    // Compared as written: "a " and "a" are different ids in the DOM, and
    // getElementById does not trim. Whitespace inside an id is a separate
    // validity error, not a duplicate.
    const value = String(dom.getAttribute(el, 'id') || '');
    if (!value) continue;

    applicableCount += 1;

    const root = rootOf(el);
    let idMap = byRootAndId.get(root);
    if (!idMap) {
      idMap = new Map();
      byRootAndId.set(root, idMap);
    }
    const bucket = idMap.get(value);
    if (bucket) bucket.push(el);
    else idMap.set(value, [el]);
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];

  for (const [root, idMap] of byRootAndId) {
    // A shadow root is a fragment with a host; the document is neither.
    let inShadowTree = false;
    try {
      inShadowTree = dom.nodeType(root) === 11 && !!dom.host(root);
    } catch {
      // stays false
    }
    for (const [value, els] of idMap) {
      if (els.length <= 1) continue;

      for (const el of els) {
        if (inScope && !inScope.has(el)) continue;

        const eligInfo = helpers.getEligibilityInfo
          ? (() => {
              try {
                return helpers.getEligibilityInfo(el, ctx, { targetSet: 'dom' });
              } catch {
                return null;
              }
            })()
          : null;

        // The id as quoted, cut to 120 characters: a page's 200 KB id was
        // copied whole into the summary, its parameters and the details.
        const shownId = helpers.quoteText(value);
        occurrences.push(
          helpers.reportOccurrence(el, {
            summary: `The id "${shownId}" is used on ${els.length} elements in the same tree.`,
            hint: 'Give each element its own id. A duplicate breaks <label for>, fragment links, getElementById and every ID-reference attribute, all of which resolve to the first match only.',
            i18n: {
              summaryKey: 'duplicateId_summary_fail',
              hintKey: 'duplicateId_hint_fail',
              params: { id: shownId, count: String(els.length) }
            },
            data: {
              details: {
                reasonCode: inShadowTree ? 'DUPLICATE_ID_IN_SHADOW_TREE' : 'DUPLICATE_ID',
                id: shownId,
                count: els.length
              },
              visibilityFilter: eligInfo || { targetSet: 'dom', accEligible: null, reasons: [] }
            }
          })
        );
      }
    }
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
