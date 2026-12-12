/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check tabindex
 * @atomic true
 * @summary tabindex should not be greater than 0
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies to elements with a tabindex attribute whose value HTML's rules
 *   for parsing integers read as a number, as a browser does ("1.5" is 1,
 *   "2abc" is 2, "0x1" is 0).
 * @expectation
 *   The tabindex value is 0 or negative. A positive tabindex reorders
 *   keyboard tab order explicitly, which is fragile to maintain as a
 *   page changes and usually indicates the natural DOM order should be
 *   fixed instead.
 * @reports
 *   - `value`: the `tabindex` value, a whole number above 0.
 *   - `skippedCount`, `firstSkipped`: when Tab reaches it before tab stops
 *     earlier in the document, how many, and the first, as the message
 *     names it (`<a> "Home"`).
 * @reason-codes
 *   - `TABINDEX_POSITIVE` (cantTell): the element has a tabindex above 0,
 *     which moves it ahead of the page's natural tab order.
 *     It leans fail when Tab reaches the element before a tab stop that
 *     comes earlier in the document, and pass when the page's tab order is
 *     its document order all the same (the positive tabindex values are on
 *     its first tab stops, in increasing order).
 *     Basis: WCAG 2.4.3 (best practice); F44 (not settled).
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent.
 */

const id = 'tabindex';

const meta = {
  title: 'tabindex should not be greater than 0',
  description: 'Checks that tabindex values are 0 or negative, not a positive number.',
  i18n: {
    titleKey: 'tabindex_title',
    descriptionKey: 'tabindex_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'keyboard', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'orderChanged',
      when: "A positive tabindex moves the element ahead of the page's natural tab order, so focus leaves the reading order.",
      why: 'Keyboard users meet controls in an unexpected order and must work out where focus went, though they can still reach everything.',
      i18n: {
        whenKey: 'tabindex_severity_orderChanged_when',
        whyKey: 'tabindex_severity_orderChanged_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {}
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('[tabindex]')
    : helpers.queryAll('[tabindex]');

  const occurrences = [];
  let applicableCount = 0;

  // The document's tab stops, in document order and in the order Tab
  // visits them (positive tabindex first, by value, then the rest), worked
  // out once, when a positive tabindex is found. Light DOM only: a shadow
  // tree has its own order.
  const TAB_CANDIDATES =
    'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [tabindex], [contenteditable]';
  let order = null;
  function tabOrder() {
    if (order) return order;
    const stops = [];
    try {
      const doc = ctx.document;
      for (const d of dom.querySelectorAll(doc, TAB_CANDIDATES)) {
        let info = null;
        try {
          info = helpers.getFocusableInfo(d, ctx);
        } catch {}
        if (!info || !info.tabbable) continue;
        if (helpers.isHiddenContent && helpers.isHiddenContent(d)) continue;
        const t = helpers.parseHtmlInteger(dom.getAttribute(d, 'tabindex'));
        stops.push({ el: d, value: t !== null && t > 0 ? t : 0 });
      }
    } catch {}
    const visit = stops
      .map((s, i) => ({ ...s, i }))
      .sort((a, b) => {
        if (a.value > 0 && b.value > 0) return a.value - b.value || a.i - b.i;
        if (a.value > 0) return -1;
        if (b.value > 0) return 1;
        return a.i - b.i;
      });
    const position = new Map();
    visit.forEach((s, k) => position.set(s.el, k));
    order = { stops, position, reordered: visit.some((s, k) => s.i !== k) };
    return order;
  }
  // Whether Tab reaches el before a tab stop that comes earlier in the
  // document. null when el is not a tab stop of the document.
  function jumpsAhead(el) {
    const o = tabOrder();
    if (!o.position.has(el)) return null;
    return skippedBy(el).length > 0;
  }
  // The tab stops earlier in the document that Tab reaches after el.
  function skippedBy(el) {
    const o = tabOrder();
    const out = [];
    if (!o.position.has(el)) return out;
    const mine = o.position.get(el);
    for (const s of o.stops) {
      if (s.el === el) break;
      if (o.position.get(s.el) > mine) out.push(s.el);
    }
    return out;
  }

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    // Read as HTML's rules for parsing integers read it, as a browser
    // does: "1.5" is 1, "2abc" is 2, "0x1" is 0, "1e3" is 1.
    const raw = String(dom.getAttribute(el, 'tabindex'));
    const n = helpers.parseHtmlInteger(raw);
    if (n === null) continue;

    applicableCount += 1;

    if (n <= 0) continue;

    const jumps = jumpsAhead(el);
    let lean;
    if (jumps === true) {
      lean = {
        toward: 'fail',
        why: 'Tab reaches this element before tab stops that come earlier in the page, so focus jumps out of document order.',
        signals: [
          { signal: 'tabindex-value', value: n },
          { signal: 'tab-order-matches-dom-order', value: false }
        ],
        caution: 'The page may lay its content out in an order that differs from the document.',
        i18n: {
          whyKey: 'tabindex_lean_why_reordered',
          cautionKey: 'tabindex_lean_caution_reordered'
        }
      };
    } else if (jumps === false && !tabOrder().reordered) {
      lean = {
        toward: 'pass',
        why: 'The positive tabindex values leave the tab order as the document order: they are on the page’s first tab stops, in increasing order.',
        signals: [
          { signal: 'tabindex-value', value: n },
          { signal: 'tab-order-matches-dom-order', value: true }
        ],
        caution:
          'A positive tabindex stays fragile: content added before these elements will be visited after them.',
        i18n: {
          whyKey: 'tabindex_lean_why_inOrder',
          cautionKey: 'tabindex_lean_caution_inOrder'
        }
      };
    }
    // The tab stops it jumps ahead of, the first named, for the message.
    const skipped = jumps === true ? skippedBy(el) : [];
    const first = skipped.length ? helpers.describeElement(skipped[0], { text: true }) : '';
    // The attribute as written, capped as page text quoted in a message is.
    const quoted = helpers.quoteText(raw);
    occurrences.push(
      helpers.reportOccurrence(el, {
        ...(lean ? { lean } : {}),
        summary: skipped.length
          ? `This element has tabindex="${quoted}", so Tab reaches it before earlier tab stops in the page (${skipped.length}, starting with ${first}).`
          : `This element has tabindex="${quoted}", overriding the natural tab order.`,
        hint: 'Use tabindex="0" to add the element to the tab order, or a negative value to take it out. If the tab order needs to change, change the order of the content instead.',
        i18n: {
          summaryKey: skipped.length
            ? 'tabindex_summary_cantTell_jumpsAhead'
            : 'tabindex_summary_cantTell_value',
          hintKey: 'tabindex_hint_cantTell',
          // The attribute as written, capped; details.value is the number read.
          params: { value: quoted, skippedCount: String(skipped.length), first }
        },
        data: {
          details: {
            reasonCode: 'TABINDEX_POSITIVE',
            value: n,
            ...(skipped.length ? { skippedCount: skipped.length, firstSkipped: first } : {})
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
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
