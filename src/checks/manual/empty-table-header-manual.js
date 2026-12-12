/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check empty-table-header
 * @atomic true
 * @summary Table header cells must not be empty
 * @standard Best Practices (no formal WCAG Success Criterion)
 * @applicability
 *   Applies to <th> elements that don't carry a conflicting explicit role,
 *   plus any element (native <th> or not) whose role resolves to
 *   columnheader or rowheader. The role attribute is a fallback list: its
 *   first known, non-abstract token, in any case, is the role, so
 *   role="foo columnheader" counts, and a <th role="foo"> (no known token)
 *   keeps its implicit header role. A <th> that explicitly restates
 *   role="columnheader"/"rowheader" is still covered, but a
 *   <th role="presentation"> (no longer
 *   meaningfully a header) is correctly excluded, and an ARIA-role-only header
 *   (e.g. a <div role="columnheader"> in a role="grid"/role="table" widget) is
 *   caught too.
 *   A custom element whose ElementInternals give it the columnheader or
 *   rowheader role (this.attachInternals().role), with no role attribute
 *   naming another, counts as a native element with that role does.
 * @expectation
 *   The header cell has visible text content. A <th> named only via
 *   aria-label/aria-labelledby (no visible text) is ALSO flagged, not
 *   treated as equivalent: aria-label support on <th> is inconsistent
 *   in practice. NVDA+Firefox and iOS VoiceOver+Safari ignore
 *   it entirely (only visible text is announced), JAWS+Chrome/IE11 also only
 *   announce visible text in the header cell itself. Visible text is the one
 *   mechanism confirmed to work across every tested combination. See
 *   https://html5accessibility.com/stuff/2024/05/22/not-so-short-note-on-aria-label-usage-big-table-edition/.
 * @reports
 *   - `ariaName` (`TABLE_HEADER_NAME_NOT_VISIBLE_TEXT`): the name the header
 *     cell gets from `aria-label` or `aria-labelledby` instead of visible
 *     text.
 * @reason-codes
 *   - `TABLE_HEADER_EMPTY` (cantTell): a header cell has no visible text and
 *     no name from aria-label or aria-labelledby. When a control or image
 *     inside it still names it from its content (a "Select all rows"
 *     checkbox), the message quotes that name rather than call the cell
 *     nameless.
 *     It leans fail when the cell is a <th> holding nothing that could name
 *     it (an svg, an element with an ARIA name or title, a control), is not
 *     the top-left corner above a column of row headers, and has a data cell
 *     with text below it or after it in a table with no spans; otherwise no
 *     lean.
 *     Basis: HTML table model th element (best practice); WAI-ARIA 1.2
 *     columnheader role (best practice).
 *   - `TABLE_HEADER_NAME_NOT_VISIBLE_TEXT` (cantTell): a header cell has no
 *     visible text and is named only by aria-label or aria-labelledby, which
 *     some screen readers do not read on header cells.
 *     It leans fail: the page states it.
 *     Basis: accname 1.2 (best practice).
 * @implementation-notes
 * - Not WCAG-normative, authored as an advisory, cantTell-capped
 *   `type: 'manual'` rule; see landmark-banner-is-top-level's
 *   header comment for the shared rationale/precedent.
 * - Two distinct reasonCodes: TABLE_HEADER_EMPTY (no visible text and no
 *   ARIA name) vs. TABLE_HEADER_NAME_NOT_VISIBLE_TEXT (has aria-label/
 *   aria-labelledby but no visible text), the latter gets a different
 *   summary/hint explaining the AT-support gap, since the header isn't
 *   literally nameless, just unreliably named in practice.
 */

const id = 'empty-table-header';

const meta = {
  title: 'Table header cells must not be empty',
  description:
    'Checks that table header cells (<th>, or any element with role="columnheader"/"rowheader") have visible text content. A header named only via aria-label/aria-labelledby is also flagged, since real screen-reader/browser support for that is inconsistent.',
  i18n: {
    titleKey: 'emptyTableHeader_title',
    descriptionKey: 'emptyTableHeader_description'
  },
  helpUrl: null,
  tags: ['best-practice', 'tables', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'unnamed',
      when: 'The header cell has no name, or only an ARIA name, which some screen readers ignore on header cells.',
      why: 'A screen reader user hears the cells under it without the header that says what they are, and has to work it out from the data.',
      i18n: {
        whenKey: 'emptyTableHeader_severity_unnamed_when',
        whyKey: 'emptyTableHeader_severity_unnamed_why'
      }
    },
    {
      severity: 'minor',
      key: 'namedByContent',
      when: 'The header cell shows no text, but a control or image in it gives it a name.',
      why: 'Screen readers announce the header by that name; only the visible text is missing, which matters little to access.',
      i18n: {
        whenKey: 'emptyTableHeader_severity_namedByContent_when',
        whyKey: 'emptyTableHeader_severity_namedByContent_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'manual',
  defaultConfidence: 'medium',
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

  const isAccTreeEligible =
    helpers && typeof helpers.isAccTreeEligible === 'function' ? helpers.isAccTreeEligible : null;

  function isEligible(node) {
    if (!isAccTreeEligible) return true;
    try {
      const r = isAccTreeEligible(node, ctx);
      return !!(r && r.eligible);
    } catch {
      return true;
    }
  }

  // Plain el.textContent includes text from aria-hidden descendants, which
  // a real screen reader never announces. A <th> whose only text comes from
  // an aria-hidden descendant (e.g. <th><span aria-hidden="true">Name</span
  // ></th>) would otherwise be treated as having visible text, even though
  // AT announces nothing for it.
  function getVisibleText(el) {
    function walk(node) {
      if (dom.nodeType(node) === 3) return dom.nodeValue(node) || '';
      if (dom.nodeType(node) !== 1) return '';
      if (!isEligible(node)) return '';
      // An image shows its text: its alt (or, for role="img", its ARIA name)
      // is what a screen reader reads and what the picture says, so a header
      // holding <img alt="Price"> is not empty.
      const tag = String(dom.tagName(node) || '').toLowerCase();
      const type = String(dom.getAttribute(node, 'type') || '').toLowerCase();
      if (tag === 'img' || (tag === 'input' && type === 'image')) {
        return ' ' + String(dom.getAttribute(node, 'alt') || '') + ' ';
      }
      // An <svg> or role="img" element is named as an image is: by its ARIA
      // name, or an <svg>'s own <title>.
      if (tag === 'svg' || (helpers.aria && helpers.aria.getExplicitRole(node) === 'img')) {
        let name;
        try {
          const info = helpers.getAccessibleNameInfo(node, ctx);
          name = info && info.present ? String(info.value || '') : '';
        } catch {
          name = '';
        }
        if (!name && tag === 'svg') {
          const title = [...(dom.childNodes(node) || [])].find(
            (c) => dom.nodeType(c) === 1 && String(dom.tagName(c) || '').toLowerCase() === 'title'
          );
          name = title ? String(dom.textContent(title) || '') : '';
        }
        return ' ' + name + ' ';
      }
      let text = '';
      for (const child of dom.childNodes(node) || []) text += walk(child);
      return text;
    }
    let text = '';
    for (const child of dom.childNodes(el) || []) text += walk(child);
    return normalizeWs(text);
  }

  function getAriaOnlyName(el) {
    const al = normalizeWs(dom.get(el, 'getAttribute') && dom.getAttribute(el, 'aria-label'));
    if (al) return al;
    const alb = normalizeWs(dom.get(el, 'getAttribute') && dom.getAttribute(el, 'aria-labelledby'));
    if (alb) {
      const parts = [];
      for (const refId of alb.split(/\s+/).filter(Boolean)) {
        try {
          const ref = helpers.getElementByIdInTree(el, refId);
          if (ref) {
            const t = normalizeWs(dom.textContent(ref));
            if (t) parts.push(t);
          }
        } catch {}
      }
      const joined = normalizeWs(parts.join(' '));
      if (joined) return joined;
    }
    return '';
  }

  // A <th> with no conflicting explicit role, plus any element carrying an
  // explicit columnheader/rowheader role (native or not). The role attribute
  // is a fallback list read in any case, so roles are selected by token and
  // then resolved: the first known, non-abstract token is the role, and a
  // <th role="foo"> (no known token) keeps its implicit header role. A custom
  // element's internals may make it a header cell too.
  const HEADER_ROLES = ['columnheader', 'rowheader'];
  const selector = 'th, [role~="columnheader" i], [role~="rowheader" i]';
  const nodes = (
    helpers.queryAllSmart
      ? helpers.queryAllSmart(selector, { internalsRoles: true })
      : helpers.queryAll(selector)
  ).filter((el) => {
    let role;
    try {
      role = helpers.aria.getAuthorRole(el);
    } catch {
      role = '';
    }
    if (HEADER_ROLES.includes(role)) return true;
    return !role && String(dom.tagName(el) || '').toLowerCase() === 'th';
  });

  // Which way an empty native header cell points. Content that may name
  // it without text (an svg, an element with an ARIA name or a title, a
  // control) gives no direction, nor does the corner cell above a column
  // of row headers, the usual empty top-left cell. Otherwise a header with
  // a data cell with text below it or after it in its row heads data and
  // says nothing about it.
  const MAY_NAME =
    'svg, img, canvas, object, embed, input, select, textarea, button, [role], [aria-label], [aria-labelledby], [title]';
  function emptyHeaderLean(th) {
    if (String(dom.localName(th) || '').toLowerCase() !== 'th') return null;
    try {
      if (dom.querySelector(th, MAY_NAME)) return null;
    } catch {
      return null;
    }
    const row = dom.parentElement(th);
    const table = row ? dom.closest(row, 'table') : null;
    if (!table || !table.rows) return null;
    const rows = [...table.rows].map((tr) => [...(tr.cells || [])]);
    const r = rows.findIndex((cells) => cells.indexOf(th) !== -1);
    if (r === -1) return null;
    const c = rows[r].indexOf(th);
    const spans = rows.some((cells) =>
      cells.some(
        (x) =>
          helpers.tableCellSpanOf(x, 'colspan') > 1 || helpers.tableCellSpanOf(x, 'rowspan') !== 1
      )
    );
    if (spans) return null;
    const isTh = (x) => !!x && String(dom.localName(x) || '').toLowerCase() === 'th';
    if (r === 0 && c === 0 && rows.length > 1 && rows.slice(1).every((cells) => isTh(cells[0])))
      return null;
    const dataWithText = (x) =>
      !!x &&
      String(dom.localName(x) || '').toLowerCase() === 'td' &&
      normalizeWs(dom.textContent(x)) !== '';
    const hasData =
      rows[r].slice(c + 1).some(dataWithText) ||
      rows.slice(r + 1).some((cells) => dataWithText(cells[c]));
    if (!hasData) return null;
    return {
      toward: 'fail',
      why: 'The header cell is empty, holds nothing that could name it, and heads data cells with text.',
      signals: [
        { signal: 'named-content', value: false },
        { signal: 'corner-cell', value: false },
        { signal: 'heads-data-cells', value: true }
      ],
      caution:
        'A header drawn only through CSS (a background image or generated content) has no text in the page.',
      i18n: {
        whyKey: 'emptyTableHeader_lean_why_empty',
        cautionKey: 'emptyTableHeader_lean_caution_empty'
      }
    };
  }

  const occurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el) continue;

    // A fully aria-hidden header cell isn't part of the AT-perceived
    // table structure at all -- queryAllSmart's default hidden-content
    // policy only excludes "hard" CSS-based hiding, not aria-hidden.
    if (!isEligible(el)) continue;

    applicableCount += 1;

    if (getVisibleText(el)) continue;

    const ariaName = getAriaOnlyName(el);
    if (ariaName) {
      occurrences.push(
        helpers.reportOccurrence(el, {
          severityBasis: { key: 'unnamed' },
          summary:
            'This table header cell has no visible text. Its only name comes from aria-label or aria-labelledby, which some screen reader and browser pairs, such as NVDA with Firefox and VoiceOver on iOS, ignore on <th>.',
          hint: 'Add visible text to the header cell, alongside or instead of the ARIA name. Visible text is the only name every tested screen reader reads.',
          i18n: {
            summaryKey: 'emptyTableHeader_summary_cantTell_ariaOnly',
            hintKey: 'emptyTableHeader_hint_cantTell_ariaOnly',
            params: {}
          },
          lean: {
            toward: 'fail',
            why: 'The header cell has no visible text; its only name is an ARIA one, which some screen readers ignore on header cells.',
            signals: [{ signal: 'visible-text-absent', value: true }],
            i18n: { whyKey: 'emptyTableHeader_lean_why_notVisible' }
          },
          data: {
            details: { reasonCode: 'TABLE_HEADER_NAME_NOT_VISIBLE_TEXT', ariaName }
          }
        })
      );
      continue;
    }

    // A header holding a named control or image is named from its content
    // (a "Select all rows" checkbox), though it shows no text: say so rather
    // than call it nameless.
    let contentName;
    try {
      const info = helpers.getContentNameInfo(el, ctx);
      contentName = info && info.present ? normalizeWs(info.value) : '';
    } catch {
      contentName = '';
    }
    if (contentName) {
      occurrences.push(
        helpers.reportOccurrence(el, {
          severityBasis: { key: 'namedByContent' },
          summary: `This table header cell has no visible text. Its only name, "${contentName}", comes from what it holds, such as a control or an image.`,
          hint: "Give the header cell text, or name it with aria-label or aria-labelledby; remove it if it isn't needed.",
          i18n: {
            summaryKey: 'emptyTableHeader_summary_cantTell_contentName',
            hintKey: 'emptyTableHeader_hint_cantTell',
            params: { name: contentName }
          },
          data: {
            details: { reasonCode: 'TABLE_HEADER_EMPTY' }
          }
        })
      );
      continue;
    }

    let lean = null;
    try {
      lean = emptyHeaderLean(el);
    } catch {}
    occurrences.push(
      helpers.reportOccurrence(el, {
        ...(lean ? { lean } : {}),
        severityBasis: { key: 'unnamed' },
        summary: 'This table header cell has no accessible name.',
        hint: "Give the header cell text, or name it with aria-label or aria-labelledby; remove it if it isn't needed.",
        i18n: {
          summaryKey: 'emptyTableHeader_summary_cantTell',
          hintKey: 'emptyTableHeader_hint_cantTell',
          params: {}
        },
        data: {
          details: { reasonCode: 'TABLE_HEADER_EMPTY' }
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
