/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check table-duplicate-name
 * @atomic true
 * @summary A table's caption must not duplicate its summary attribute
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies to <table> elements that have both a <caption> with text
 *   content and a (deprecated but still encountered) summary attribute.
 * @expectation
 *   The caption text and the summary attribute text are not identical
 *   (case-insensitive, normalized). When both are present and say the
 *   same thing, assistive technology that surfaces both announces the
 *   same text twice for one table.
 * @reason-codes
 *   - `TABLE_CAPTION_SUMMARY_DUPLICATE` (fail): the table's caption and
 *     its summary attribute say the same text, which may be announced twice.
 *     Basis: HTML table element summary attribute (best practice); H39.
 * @implementation-notes
 * - Best practice, with no WCAG mapping: it runs only when best practices
 *   are asked for, and fails no criterion.
 * - Narrowly scoped to caption-vs-summary duplication specifically, not a
 *   general "table name quality" check.
 */

const id = 'table-duplicate-name';

const meta = {
  title: 'Table caption must not duplicate its summary attribute',
  description:
    "Checks that a <table>'s <caption> text is not identical to its (deprecated) summary attribute.",
  i18n: {
    titleKey: 'tableDuplicateName_title',
    descriptionKey: 'tableDuplicateName_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'tables', 'structure', 'atomic', 'automatic'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'minor',
  severities: [
    {
      severity: 'minor',
      key: 'announcedTwice',
      when: "A table's caption and its summary attribute say the same text.",
      why: 'Screen reader users may hear the same text twice, which is redundant but takes nothing away.',
      i18n: {
        whenKey: 'tableDuplicateName_severity_announcedTwice_when',
        whyKey: 'tableDuplicateName_severity_announcedTwice_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {}
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  function normalizeWs(s) {
    return String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('table[summary]')
    : helpers.queryAll('table[summary]');

  const occurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    const summary = normalizeWs(dom.getAttribute(el, 'summary'));
    if (!summary) continue;

    // The table's own caption (its first <caption> child, HTML's
    // table.caption), not one of a table nested in its cells.
    const captionEl = dom.get(el, 'caption') || null;
    const captionText = captionEl ? normalizeWs(dom.textContent(captionEl)) : '';
    if (!captionText) continue;

    applicableCount += 1;

    if (captionText.toLowerCase() !== summary.toLowerCase()) continue;

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: "This table's caption duplicates its summary attribute.",
        hint: "Remove the summary attribute, or use it to say something the caption doesn't.",
        i18n: {
          summaryKey: 'tableDuplicateName_summary_cantTell',
          hintKey: 'tableDuplicateName_hint_cantTell',
          params: {}
        },
        data: {
          details: { reasonCode: 'TABLE_CAPTION_SUMMARY_DUPLICATE' }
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
      severity: rule.defaultSeverity || 'minor',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
