/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check aria-owns-valid
 * @atomic true
 * @summary aria-owns must give each element one owner, and never an ancestor of the owner
 * @standard WCAG 2.2
 * @sc 1.3.1
 * @applicability
 *   Elements the page shows with an `aria-owns` naming at least one
 *   element in the same tree.
 * @expectation
 *   WAI-ARIA: an element has only one owner, so its id is in no more than
 *   one `aria-owns`, and an element cannot own one that contains it.
 *   - An element named by two or more `aria-owns`: fail
 *     (`ARIA_OWNS_DUPLICATE`), reported on the element owned. The browser
 *     gives it to one owner, by order, so the structure the other owners
 *     state is lost.
 *   - An `aria-owns` naming the element itself or one of its ancestors, or
 *     one that closes a cycle (the element named, what it contains and
 *     what they own in turn come back, through aria-owns, to own the owner,
 *     directly or not, which makes the owner a descendant of it):
 *     cantTell (`ARIA_OWNS_ANCESTOR`), reported on the owner. The
 *     ownership is impossible (it would make a cycle) and is ignored, so the
 *     structure the document itself states still stands: the WAI-ARIA
 *     violation is certain, but a relationship the page shows is lost only
 *     if it differs from that structure, which a person settles.
 *   - Otherwise: pass.
 * @reports
 *   - `ownerCount`: for `ARIA_OWNS_DUPLICATE`, how many elements name the
 *     owned element in `aria-owns`.
 *   - `ownedId`: the id named.
 *   - `cycle`: for `ARIA_OWNS_ANCESTOR`, `true` when the ownership closes a
 *     cycle through aria-owns rather than naming a document ancestor.
 * @reason-codes
 *   - `ARIA_OWNS_DUPLICATE` (fail): an element named in the aria-owns of two or
 *     more elements, so the browser gives it to one owner and the structure the
 *     others state is lost.
 *     Basis: WCAG 1.3.1; WAI-ARIA 1.2 aria-owns (MUST).
 *   - `ARIA_OWNS_ANCESTOR` (cantTell): an aria-owns that names the element
 *     itself or one of its ancestors, in the document or through a cycle of
 *     aria-owns, an ownership that is ignored, leaving
 *     the document's own structure. A WAI-ARIA violation; whether it also
 *     fails SC 1.3.1 depends on the relationship the page shows.
 *     Basis: WAI-ARIA 1.2 aria-owns (MUST); WCAG 1.3.1 (not settled).
 * @implementation-notes
 * - Chromium, checked: an element named by two owners is a child of one of
 *   them only, and an owner naming its ancestor gets no such child. Of two
 *   elements owning each other, it keeps the first ownership; both are
 *   reported, as which one a page means is for a person to say.
 * - Each `aria-owns` is resolved once (`resolveIdRefs`, cached per tree);
 *   the conflicts are then found in one pass over the owners.
 */

const id = 'aria-owns-valid';

const meta = {
  title: 'aria-owns must give each element one owner, and never an ancestor of the owner',
  description:
    'Checks that no element is named by more than one aria-owns, and that no aria-owns names the element itself or one of its ancestors.',
  i18n: {
    titleKey: 'ariaOwnsValid_title',
    descriptionKey: 'ariaOwnsValid_description'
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
      key: 'ownershipLost',
      when: 'An element is named in two or more aria-owns, or an aria-owns names its own element or an ancestor of it.',
      why: 'The browser drops the stated ownership, so a screen reader user meets the element under another parent than the one meant, though its content stays reachable.',
      i18n: {
        whenKey: 'ariaOwnsValid_severity_ownershipLost_when',
        whyKey: 'ariaOwnsValid_severity_ownershipLost_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '1.3.1': ['aria-owns-valid']
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  function trim(v) {
    return (v == null ? '' : String(v)).trim();
  }
  function visibility(el) {
    try {
      return helpers.getEligibilityInfo(el, ctx, { targetSet: 'acc' });
    } catch {
      return null;
    }
  }

  const fails = [];
  const questions = [];
  let applicableCount = 0;
  // Each owned element, with the owners that name it, in document order.
  const ownersOf = new Map();
  // Each ownership that is not of the owner itself or an ancestor, and each
  // owner with the elements it owns.
  const edges = [];
  const ownedBy = new Map();

  for (const owner of helpers.queryAllSmart('[aria-owns]')) {
    if (!owner) continue;
    const value = dom.getAttribute(owner, 'aria-owns');
    if (!trim(value)) continue;
    const refs = helpers.resolveIdRefs(value, ctx, {}, owner).refs;
    if (!refs.length) continue;
    applicableCount += 1;

    for (const ref of refs) {
      if (ref === owner || dom.contains(ref, owner)) {
        const ownedId = trim(dom.get(ref, 'id'));
        // The ownership is impossible, so the markup's own structure still
        // stands: a WAI-ARIA violation whose WCAG effect depends on whether
        // the page shows the relationship the author tried to state.
        // An element naming its own id is said so, rather than as an
        // ancestor that contains it.
        const self = ref === owner;
        questions.push(
          helpers.reportOccurrence(owner, {
            summary: self
              ? `This element’s aria-owns names its own id, ${ownedId}.`
              : `This element’s aria-owns names ${ownedId}, which contains the element itself.`,
            hint: self
              ? 'Remove its own id from aria-owns: an element cannot own itself, and the browser ignores it.'
              : 'Remove that id from aria-owns: an element cannot own one of its ancestors, and the browser ignores it.',
            i18n: {
              summaryKey: self
                ? 'ariaOwnsValid_summary_cantTell_self'
                : 'ariaOwnsValid_summary_fail_ancestor',
              hintKey: self
                ? 'ariaOwnsValid_hint_cantTell_self'
                : 'ariaOwnsValid_hint_fail_ancestor',
              params: { id: ownedId }
            },
            uncertainty: {
              code: 'spec-only',
              needed:
                'Whether the page shows a relationship between the two elements that their place in the document does not already state.',
              evidence: { ownedId, relation: 'ancestor-or-self' }
            },
            data: {
              details: { reasonCode: 'ARIA_OWNS_ANCESTOR', ownedId },
              visibilityFilter: visibility(owner) || {
                targetSet: 'acc',
                accEligible: null,
                reasons: []
              }
            }
          })
        );
        continue;
      }
      const list = ownersOf.get(ref);
      if (list) list.push(owner);
      else ownersOf.set(ref, [owner]);
      edges.push([owner, ref]);
      const owned = ownedBy.get(owner);
      if (owned) owned.push(ref);
      else ownedBy.set(owner, [ref]);
    }
  }

  // An ownership that closes a cycle: the element owned, what it contains,
  // and what they own in turn, followed through aria-owns, come back to
  // the owner. The owner is then, through aria-owns, a descendant of the
  // element it names, which it cannot own, as it cannot own an ancestor in
  // the document (Chromium keeps one ownership of a cycle and ignores the
  // other). Followed with a budget, as each step may test every owner.
  const owners = [...ownedBy.keys()];
  function comesBackTo(owner, start) {
    const seen = new Set([start]);
    const queue = [start];
    let budget = 20000;
    while (queue.length && budget > 0) {
      const root = queue.shift();
      if (dom.contains(root, owner)) return true;
      for (const o of owners) {
        if (budget-- <= 0) break;
        if (o === owner || !dom.contains(root, o)) continue;
        for (const next of ownedBy.get(o)) {
          if (!seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
      }
    }
    return false;
  }
  for (const [owner, ref] of edges) {
    if (!comesBackTo(owner, ref)) continue;
    const ownedId = trim(dom.get(ref, 'id'));
    questions.push(
      helpers.reportOccurrence(owner, {
        summary: `This element’s aria-owns names ${ownedId}, which through aria-owns comes back to own this element: a cycle.`,
        hint: 'Remove one of the ids that make the cycle from aria-owns: an element cannot own one of its owners, and the browser ignores one of them.',
        i18n: {
          summaryKey: 'ariaOwnsValid_summary_cantTell_cycle',
          hintKey: 'ariaOwnsValid_hint_cantTell_cycle',
          params: { id: ownedId }
        },
        uncertainty: {
          code: 'spec-only',
          needed:
            'Whether the page shows a relationship between the two elements that their place in the document does not already state.',
          evidence: { ownedId, relation: 'cycle' }
        },
        data: {
          details: { reasonCode: 'ARIA_OWNS_ANCESTOR', ownedId, cycle: true },
          visibilityFilter: visibility(owner) || {
            targetSet: 'acc',
            accEligible: null,
            reasons: []
          }
        }
      })
    );
  }

  for (const [owned, owners] of ownersOf) {
    if (owners.length < 2) continue;
    const ownedId = trim(dom.get(owned, 'id'));
    // The competing owners, as the reader finds them in the markup: the
    // first three, in document order.
    const ownerNames = owners
      .slice(0, 3)
      .map((o) => helpers.describeElement(o, { role: true }))
      .filter(Boolean);
    const ownersText =
      ownerNames.length === Math.min(owners.length, 3)
        ? ownerNames.join(', ') + (owners.length > 3 ? ', …' : '')
        : '';
    fails.push(
      helpers.reportOccurrence(owned, {
        summary: ownersText
          ? `This element is named in the aria-owns of ${owners.length} elements (${ownersText}), but it can have only one owner.`
          : `This element is named in the aria-owns of ${owners.length} elements, but it can have only one owner.`,
        hint: 'Keep its id in one aria-owns; the browser gives it to only one of them.',
        i18n: {
          summaryKey: ownersText
            ? 'ariaOwnsValid_summary_fail_duplicateNamed'
            : 'ariaOwnsValid_summary_fail_duplicate',
          hintKey: 'ariaOwnsValid_hint_fail_duplicate',
          params: { count: String(owners.length), id: ownedId, owners: ownersText }
        },
        data: {
          details: {
            reasonCode: 'ARIA_OWNS_DUPLICATE',
            ownerCount: owners.length,
            ownedId,
            owners: ownerNames
          },
          visibilityFilter: visibility(owned) || {
            targetSet: 'acc',
            accEligible: null,
            reasons: []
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
    ...helpers.resolveTieredOutcome(fails, questions, rule.defaultSeverity || 'moderate')
  };
}

module.exports = { id, meta, runInPage };
