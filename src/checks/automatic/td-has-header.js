/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check td-has-header
 * @atomic true
 * @summary Data cells in tables must have an associated header
 * @standard WCAG 2.2
 * @sc 1.3.1
 * @applicability
 *   `<table>` elements with at least 2 rows and at least 2 columns as a
 *   reader meets them: rows shown that hold something, columns with
 *   something in some row (a single row or column has no rows and columns
 *   for a header to relate, and an empty or hidden row or an empty column
 *   doesn't make one a table of two). A table with header cells is checked
 *   only with NO `colspan`/`rowspan` anywhere in it (a `rowspan` of 0, which
 *   grows the cell to the end of its row group, is a span; a `colspan` of 0
 *   is 1, and so is a negative or unreadable value; a value past HTML's
 *   limit, 1000 for colspan and 65534 for rowspan, is clamped to it, as
 *   Chromium does, so it is a span); one with none is asked about, spans or
 *   not. A table whose role (the
 *   role attribute's first known, non-abstract token, in any case) is
 *   anything but table, grid or treegrid, such as a layout table with
 *   role="presentation", is left out: it has no data cells. A presentation
 *   or none role that browsers ignore, on a table with a global ARIA
 *   attribute or that can take focus, leaves it a table.
 * @expectation
 *   A table with no header cell at all is asked about once, on the table:
 *   markup can't tell a layout table, which needs no headers, from a data
 *   table without them. In a table with header cells, every non-empty
 *   `<td>` has an associated header, via one of:
 *     - a non-empty `headers` attribute (trusted here; whether it
 *       resolves to real `<th>` ids is `table-headers-attr-valid`'s
 *       concern, not this rule's), OR
 *     - an implicit column header: a header cell in the same column, in an
 *       earlier row, OR
 *     - an implicit row header: a header cell earlier in the same row.
 *   When every implicit header of a cell is empty (no text, no ARIA name or
 *   title, nothing inside that could name it), the empty header is asked about
 *   once, unless its cells hold only controls or images, or all the same text.
 *   A header cell is a `<th>` with no other role, or any cell with
 *   role="columnheader" or role="rowheader" (such a `<td>` is a header,
 *   not a data cell). A `<td>` with no text and no content that could carry
 *   a name (an image, a control, an element with an ARIA label) holds no
 *   data, so it needs no header; the empty corner cell above row headers is
 *   the usual case.
 * @reports
 *   - `row`, `column`: where the cell sits in the table, counting from 0:
 *     rows from the top, cells from the left within the row.
 * @reason-codes
 *   - `TD_NO_ASSOCIATED_HEADER` (fail): a non-empty data cell in a table
 *     that has header cells has no headers attribute and no header
 *     cell above it in its column or before it in its row.
 *     Basis: WCAG 1.3.1; H51; H43; HTML table model.
 *   - `TD_TABLE_NO_HEADERS` (cantTell): a table with data in it has
 *     no header cell at all; a person checks whether it holds data, which
 *     needs headers, or only lays out content, which needs none (F46).
 *     It leans fail when the table shows signs of data (most body cells
 *     numbers, a caption or thead, a first row or column bold apart from the
 *     rest) and none of layout; it leans pass when its cells hold a nested
 *     table, form controls, images or blocks of prose and nothing marks it
 *     as data; otherwise no lean.
 *     Basis: WCAG 1.3.1 (not settled); H51; F46.
 *   - `TD_HEADER_EMPTY` (cantTell): data cells have no header but an empty
 *     one, reported on that header; a person checks whether the cells label
 *     their rows, and should be row headers, or need the header named. It
 *     leans fail over a first column whose texts all differ and are not row
 *     numbers, as row labels do.
 *     Basis: WCAG 1.3.1 (not settled); H51; H63.
 * @implementation-notes
 * - Any size from 2 by 2, because F91 applies to all data tables: a small
 *   price list or timetable needs its headers as much as a large one, and
 *   a table without any is the kind authors make most in a content editor.
 *   Until 1.17.0 the rule only looked at tables of 4 by 4 or more.
 * - Closes the gap `table-th-has-data-cells` deferred (see
 *   that rule's own implementation notes): this is the fuller positional
 *   header-association algorithm, but still intentionally scoped,
 *   tables with header cells and any `colspan`/`rowspan` are skipped (marked
 *   `notApplicable`) rather than risk a wrong column-index computation
 *   producing a false `fail`. With no header cell there is no position to
 *   get wrong.
 * - The `headers`-attribute branch does not itself validate that the
 *   referenced ids exist or point at `<th>` elements, that's already
 *   `table-headers-attr-valid`'s job.
 */

const id = 'td-has-header';

const meta = {
  title: 'Data cells in tables must have an associated header',
  description:
    'Checks that every <td> in a simple (no colspan/rowspan) table of at least 2 rows and 2 columns has an associated header, via a headers attribute, an implicit column <th> above it, or an implicit row <th> to its left.',
  i18n: {
    titleKey: 'tdHasHeader_title',
    descriptionKey: 'tdHasHeader_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag131', 'structure', 'atomic', 'automatic'],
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
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'noHeader',
      when: 'A data cell has no header: no headers attribute, no header cell above it in its column or before it in its row, or none in the table at all.',
      why: "A screen reader user is not told the cell's headers, so what its value means must be worked out by moving along its row and column.",
      i18n: {
        whenKey: 'tdHasHeader_severity_noHeader_when',
        whyKey: 'tdHasHeader_severity_noHeader_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '1.3.1': ['td-has-header'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const MIN_SIZE = 2;

  function trim(v) {
    return (v == null ? '' : String(v)).trim();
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

  const TABLE_ROLES = ['table', 'grid', 'treegrid'];

  // The role the attribute resolves to: its first known, non-abstract token,
  // in any case ('' when none is), as user agents read the fallback list.
  function firstRole(el) {
    try {
      return helpers.aria.getExplicitRole(el);
    } catch {
      return '';
    }
  }

  // Content that can carry a name or a value even without text.
  const NAMED_CONTENT =
    'img, svg, canvas, input, select, textarea, button, object, embed, video, audio, iframe, meter, progress, [role], [aria-label], [aria-labelledby], [title]';

  function isEmptyCell(cell) {
    if (trim(dom.textContent(cell))) return false;
    try {
      return !dom.querySelector(cell, NAMED_CONTENT);
    } catch {
      return false;
    }
  }

  function isEmptyHeader(cell) {
    return (
      isEmptyCell(cell) &&
      !['aria-label', 'aria-labelledby', 'title'].some((a) => trim(dom.getAttribute(cell, a)))
    );
  }

  const CONTROLS = 'button, select, textarea, [role~="button" i]';

  // A cell's text without that of its controls: a column of buttons or
  // checkboxes holds no data to head.
  function dataText(cell) {
    let text = trim(String(dom.textContent(cell) || '').replace(/\s+/g, ' '));
    if (!text) return '';
    for (const control of dom.querySelectorAll(cell, CONTROLS) || []) {
      const role = firstRole(control);
      if (role && role !== 'button') continue;
      const own = trim(String(dom.textContent(control) || '').replace(/\s+/g, ' '));
      if (own) text = trim(text.replace(own, ''));
    }
    return text;
  }

  // Row numbers, counted from 0 or 1.
  function areRowNumbers(texts) {
    const first = parseInt(texts[0], 10);
    return (
      (first === 0 || first === 1) &&
      texts.every((t, i) => /^\d+[.)]?$/.test(t) && parseInt(t, 10) === first + i)
    );
  }

  // The question about an empty header that is the only one of `cells`, or
  // null when they hold no data, or the same text in every row ("Edit").
  function emptyHeaderQuestion(header, { cells, firstColumn }) {
    const texts = cells.map(dataText).filter(Boolean);
    const distinct = new Set(texts).size;
    if (!texts.length || (texts.length > 1 && distinct === 1)) return null;
    const labels =
      firstColumn && texts.length > 1 && distinct === texts.length && !areRowNumbers(texts);
    const text = texts[0].length > 40 ? `${texts[0].slice(0, 39)}…` : texts[0];
    return helpers.reportOccurrence(header, {
      summary: labels
        ? `This header cell is empty, and the cells below it, such as "${text}", look like row labels but are <td>.`
        : `This header cell is empty, so the cells it heads, such as "${text}", have no header a screen reader can read.`,
      hint: labels
        ? 'If the cells label their rows, make them <th scope="row">. If not, give the empty header text that says what they hold.'
        : 'Give the header text that says what its cells hold. The text can be visually hidden.',
      occurrenceOutcome: 'cantTell',
      i18n: {
        summaryKey: labels
          ? 'tdHasHeader_summary_cantTell_emptyHeaderLabels'
          : 'tdHasHeader_summary_cantTell_emptyHeader',
        hintKey: labels
          ? 'tdHasHeader_hint_cantTell_emptyHeaderLabels'
          : 'tdHasHeader_hint_cantTell_emptyHeader',
        params: { text }
      },
      uncertainty: {
        code: 'judgement-required',
        needed: 'Whether the cells label their rows, or are data that needs a named header.'
      },
      ...(labels
        ? {
            lean: {
              toward: 'fail',
              why: 'The empty header is above the first column, and each cell below it has its own text, as row labels do.',
              signals: [
                { signal: 'first-column', value: true },
                { signal: 'distinct-texts', value: distinct }
              ],
              caution: 'A first column can also hold plain data that labels nothing.',
              i18n: {
                whyKey: 'tdHasHeader_lean_why_rowLabels',
                cautionKey: 'tdHasHeader_lean_caution_rowLabels'
              }
            }
          }
        : {}),
      data: { details: { reasonCode: 'TD_HEADER_EMPTY' } }
    });
  }

  // What a table with no header cell holds, read from the page: signs of
  // data (numbers in most of its body, a caption or a thead, a first row or
  // column drawn bold when the rest is not) and signs of layout (a nested
  // table, form controls, images or blocks of prose in its cells). Only
  // one kind of sign gives a direction.
  const NUMBER =
    /^[-+\u2212]?[$\u20ac\u00a3\u00a5]?\s*\d[\d.,\s\u00a0\u202f]*\s*(?:%|[$\u20ac\u00a3\u00a5])?$/;
  const LAYOUT_CONTENT =
    'table, input:not([type="hidden" i]), select, textarea, button, img, p, ul, ol, dl, h1, h2, h3, h4, h5, h6, blockquote';
  const PROSE_LENGTH = 150;

  function weightBold(el) {
    try {
      const cs = helpers.computedStyle(el);
      const w = String((cs && cs.fontWeight) || '');
      return w === 'bold' || w === 'bolder' || Number(w) >= 600;
    } catch {
      return false;
    }
  }
  // A cell drawn bold, itself or through the one element holding its text
  // (<td><b>Name</b></td>).
  function isBold(cell) {
    if (weightBold(cell)) return true;
    const kids = [...(dom.children(cell) || [])];
    return (
      kids.length === 1 &&
      trim(dom.textContent(kids[0])) === trim(dom.textContent(cell)) &&
      weightBold(kids[0])
    );
  }
  // Every non-empty cell of `cells` bold, and none of `others`.
  function boldApart(cells, others) {
    const full = cells.filter((c) => trim(dom.textContent(c)));
    const rest = others.filter((c) => trim(dom.textContent(c)));
    return full.length >= 2 && rest.length > 0 && full.every(isBold) && !rest.some(isBold);
  }

  function tableKind(table, rowCells) {
    const body = [];
    rowCells.slice(1).forEach((cells) => body.push(...cells.slice(1)));
    const texts = body.map((c) => trim(dom.textContent(c))).filter(Boolean);
    const numericShare = texts.length
      ? texts.filter((t) => NUMBER.test(t)).length / texts.length
      : 0;
    let captionOrHead = false;
    try {
      captionOrHead = !!dom.querySelector(table, ':scope > caption, :scope > thead');
    } catch {}
    const firstColumn = rowCells.map((cells) => cells[0]).filter(Boolean);
    const headerStyled = boldApart(rowCells[0], body) || boldApart(firstColumn.slice(1), body);
    const data = numericShare >= 0.5 || captionOrHead || headerStyled;

    let layoutContent = false;
    for (const cells of rowCells) {
      for (const c of cells) {
        let hit = false;
        try {
          hit = !!dom.querySelector(c, LAYOUT_CONTENT);
        } catch {}
        if (hit || trim(dom.textContent(c)).length > PROSE_LENGTH) layoutContent = true;
      }
    }
    const signals = [
      { signal: 'numeric-cell-share', value: Math.round(numericShare * 100) / 100 },
      { signal: 'caption-or-thead', value: captionOrHead },
      { signal: 'header-styled-first-row-or-column', value: headerStyled },
      { signal: 'layout-content-in-cells', value: layoutContent }
    ];
    if (data && !layoutContent) return { toward: 'fail', signals };
    if (layoutContent && !data) return { toward: 'pass', signals };
    return null;
  }

  function cellText(cell) {
    const all = trim(String(dom.textContent(cell) || '').replace(/\s+/g, ' '));
    return all.length > 40 ? `${all.slice(0, 39)}…` : all;
  }

  // The message of a cell with no header, when a cell that looks like a
  // header is not counted as one: the cell itself (self), the first such
  // cell above it (col) or at the start of its row (row). null otherwise.
  function headerMessage(self, col, row) {
    if (self && self.kind === 'role') {
      const { role, text } = self;
      return {
        summary: `This <th> has role="${role}", which makes it an ordinary cell, so it heads nothing and has no header of its own.`,
        hint: `Remove role="${role}" from the <th> so it heads its column or row (or give it role="columnheader" or role="rowheader").`,
        summaryKey: 'tdHasHeader_summary_fail_thRole',
        hintKey: 'tdHasHeader_hint_fail_thRole',
        params: { role },
        detail: { cell: 'self', kind: 'role', role, text }
      };
    }
    if (self && self.kind === 'theadTd') {
      return {
        summary:
          "This cell is in the table's <thead> but is a <td>, so it heads nothing, and the cells below it have no column header.",
        hint: 'Make the cells of the header row <th>.',
        summaryKey: 'tdHasHeader_summary_fail_theadTd',
        hintKey: 'tdHasHeader_hint_fail_theadTd',
        params: {},
        detail: { cell: 'self', kind: 'theadTd', text: self.text }
      };
    }
    const near = col || row;
    if (!near) return null;
    const where = col ? 'col' : 'row';
    const { text } = near;
    const detail = { cell: where, ...near };
    if (near.kind === 'theadTd') {
      return {
        summary: `This data cell has no header: the cell above it in the <thead> ("${text}") is a <td>, not a <th>, so it heads nothing.`,
        hint: 'Make the cells of the header row <th>.',
        summaryKey: 'tdHasHeader_summary_fail_colTheadTd',
        hintKey: 'tdHasHeader_hint_fail_theadTd',
        params: { text },
        detail
      };
    }
    const place = col ? 'above it' : 'at the start of its row';
    if (near.kind === 'hidden') {
      const { hiddenBy } = near;
      return {
        summary: `This data cell has no header: the <th> ${place} ("${text}") is hidden from screen readers by ${hiddenBy}, so it heads nothing.`,
        hint: 'Let screen readers read the header cells, or give this cell a headers attribute that points at a header they read.',
        summaryKey: `tdHasHeader_summary_fail_${where}Hidden`,
        hintKey: 'tdHasHeader_hint_fail_hidden',
        params: { text, hiddenBy },
        detail
      };
    }
    const { role } = near;
    return {
      summary: `This data cell has no header: the <th> ${place} ("${text}") has role="${role}", which makes it an ordinary cell.`,
      hint: `Remove role="${role}" from the header cells, or give them role="${col ? 'columnheader' : 'rowheader'}".`,
      summaryKey: `tdHasHeader_summary_fail_${where}Role`,
      hintKey: `tdHasHeader_hint_fail_${where}Role`,
      params: { text, role },
      detail
    };
  }

  const tables = helpers.queryAllSmart ? helpers.queryAllSmart('table') : helpers.queryAll('table');

  const occurrences = [];
  const questions = [];
  let applicableCount = 0;

  for (const table of tables) {
    if (!table || !table.rows) continue;

    let tableRole = firstRole(table);
    // role="presentation" or "none" on a table with a global ARIA attribute
    // (aria-label) or that can take focus is ignored by browsers (WAI-ARIA's
    // presentational roles conflict resolution): it stays a table.
    if (
      (tableRole === 'presentation' || tableRole === 'none') &&
      typeof helpers.isPresentationalRoleIgnored === 'function' &&
      helpers.isPresentationalRoleIgnored(table)
    ) {
      tableRole = '';
    }
    if (tableRole && !TABLE_ROLES.includes(tableRole)) continue;

    const rows = [...table.rows];
    if (rows.length < MIN_SIZE) continue;

    const rowCells = rows.map((r) => [...(r.cells || [])]);
    const maxCols = rowCells.reduce((m, cells) => Math.max(m, cells.length), 0);
    if (maxCols < MIN_SIZE) continue;
    // Its size as a reader meets it: the rows shown with a cell that holds
    // something, and the columns with such a cell in some row. A spacer row,
    // a hidden template row or an empty column doesn't make a single row or
    // column a table of two.
    const shownRows = rowCells.filter(
      (cells, i) => isEligible(rows[i]) && cells.some((c) => !isEmptyCell(c))
    );
    const usedColumns = new Set();
    for (const cells of shownRows) cells.forEach((c, i) => !isEmptyCell(c) && usedColumns.add(i));
    if (shownRows.length < MIN_SIZE || usedColumns.size < MIN_SIZE) continue;

    // A rowspan of 0 spans too: the cell grows down to the end of its row
    // group (HTML, forming a table). A colspan of 0 is 1. The values are
    // read as HTML reads them (helpers.tableCellSpanOf): leading space and
    // trailing junk allowed (" 0 ", "0x"), a negative one is 1, a large
    // one clamped.
    const hasSpan = rowCells.some((cells) =>
      cells.some(
        (c) =>
          helpers.tableCellSpanOf(c, 'colspan') > 1 || helpers.tableCellSpanOf(c, 'rowspan') !== 1
      )
    );
    // An aria-hidden <th> is removed from the accessibility tree entirely
    // -- a screen reader never announces it, so it can't actually serve as
    // another cell's row/column header, even though it's still structurally
    // a <th>.
    function isHeaderCell(cell) {
      if (!cell || !dom.tagName(cell) || !isEligible(cell)) return false;
      const role = firstRole(cell);
      if (role === 'columnheader' || role === 'rowheader') return true;
      return dom.tagName(cell).toLowerCase() === 'th' && !role;
    }

    // "Was there a <th> above this cell's column" and "was there a <th>
    // earlier in this cell's row" are both prefix questions over a scan
    // already in progress (rows top to bottom, cells left to right within a
    // row), so each is tracked incrementally instead of rescanning the
    // rows/columns already passed for every cell: colHasHeaderAbove[c]
    // carries forward across rows, rowHasHeaderBefore resets at the start
    // of each row. One pass over every cell, not one rescan per cell.
    // A table with no header cell at all may be a layout table, which 1.3.1
    // asks no headers of, or a data table that lacks them: markup can't tell
    // which, so it is asked about once, on the table.
    const hasAnyHeader = rowCells.some((cells) => cells.some((c) => isHeaderCell(c)));
    // A span moves the cells after it, so a cell's headers can't be read from
    // its position; whether the table has any can.
    if (hasSpan && hasAnyHeader) continue;
    applicableCount += 1;
    if (!hasAnyHeader) {
      const hasData = rowCells.some((cells) => cells.some((c) => isEligible(c) && !isEmptyCell(c)));
      if (hasData) {
        const kind = tableKind(table, rowCells);
        // A cell that looks like a header but is not counted as one
        // (notHeader): the message names it.
        let looks = null;
        for (const cells of rowCells) {
          for (const c of cells) {
            looks = looks || notHeader(c);
          }
        }
        const lk = looks ? looks.kind : '';
        questions.push(
          helpers.reportOccurrence(table, {
            summary:
              lk === 'role'
                ? `This table has no header cells that count: its <th> ("${looks.text}") has role="${looks.role}", which makes it an ordinary cell. If it holds data, its cells have no headers.`
                : lk === 'hidden'
                  ? `This table has no header cells that count: its <th> ("${looks.text}") is hidden from screen readers by ${looks.hiddenBy}. If it holds data, its cells have no headers.`
                  : lk === 'theadTd'
                    ? `This table has no header cells: its <thead> holds <td> cells ("${looks.text}"), not <th>. If it holds data, its cells have no headers.`
                    : 'This table has no header cells. If it holds data, its cells have no headers.',
            hint:
              lk === 'role'
                ? `If the table holds data, remove role="${looks.role}" from its <th> cells (or give them role="columnheader" or role="rowheader"). If it only lays out content, give the table role="presentation".`
                : lk === 'hidden'
                  ? 'If the table holds data, let screen readers read its header cells. If it only lays out content, give the table role="presentation".'
                  : lk === 'theadTd'
                    ? 'If the table holds data, make the cells of its header row <th>. If it only lays out content, give the table role="presentation".'
                    : 'If the table holds data, mark its header cells with <th>, or give its cells a headers attribute. If it only lays out content, give it role="presentation".',
            occurrenceOutcome: 'cantTell',
            i18n: {
              summaryKey:
                lk === 'role'
                  ? 'tdHasHeader_summary_cantTell_noHeadersRole'
                  : lk === 'hidden'
                    ? 'tdHasHeader_summary_cantTell_noHeadersHidden'
                    : lk === 'theadTd'
                      ? 'tdHasHeader_summary_cantTell_noHeadersTheadTd'
                      : 'tdHasHeader_summary_cantTell_noHeaders',
              hintKey:
                lk === 'role'
                  ? 'tdHasHeader_hint_cantTell_noHeadersRole'
                  : lk === 'hidden'
                    ? 'tdHasHeader_hint_cantTell_noHeadersHidden'
                    : lk === 'theadTd'
                      ? 'tdHasHeader_hint_cantTell_noHeadersTheadTd'
                      : 'tdHasHeader_hint_cantTell_noHeaders',
              params: looks
                ? {
                    text: looks.text,
                    ...(looks.role ? { role: looks.role } : {}),
                    ...(looks.hiddenBy ? { hiddenBy: looks.hiddenBy } : {})
                  }
                : {}
            },
            uncertainty: {
              code: 'judgement-required',
              needed: 'Whether the table holds data, which needs headers, or only lays out content.'
            },
            ...(kind
              ? {
                  lean: {
                    toward: kind.toward,
                    why:
                      kind.toward === 'fail'
                        ? 'The table looks like data: most of its cells are numbers, or it has a caption, a table head, or a first row or column drawn as headers.'
                        : 'The table looks like layout: its cells hold a nested table, form controls, images or blocks of text, and nothing marks it as data.',
                    signals: kind.signals,
                    caution:
                      kind.toward === 'fail'
                        ? 'A layout table can also hold numbers, such as prices beside text.'
                        : 'A data table can hold images or controls in its cells, such as a product list.',
                    i18n: {
                      whyKey: `tdHasHeader_lean_why_${kind.toward === 'fail' ? 'data' : 'layout'}`,
                      cautionKey: `tdHasHeader_lean_caution_${kind.toward === 'fail' ? 'data' : 'layout'}`
                    }
                  }
                }
              : {}),
            data: {
              details: { reasonCode: 'TD_TABLE_NO_HEADERS', ...(looks ? { notHeader: looks } : {}) }
            }
          })
        );
      }
      continue;
    }

    // Why a cell that looks like a header is not counted as one, for the
    // message: a <th> with another role, a <th> hidden from assistive
    // technology, or a <td> in the table's <thead>. null for other cells.
    function notHeader(cell) {
      const tag = String(dom.tagName(cell) || '').toLowerCase();
      if (tag === 'th') {
        if (!isEligible(cell)) {
          const hid = typeof helpers.hiddenCause === 'function' ? helpers.hiddenCause(cell) : null;
          return hid ? { kind: 'hidden', text: cellText(cell), hiddenBy: hid.hiddenBy } : null;
        }
        const role = firstRole(cell);
        return role ? { kind: 'role', text: cellText(cell), role } : null;
      }
      const row = dom.parentElement(cell);
      const section = row ? dom.parentElement(row) : null;
      if (tag === 'td' && section && String(dom.tagName(section) || '').toLowerCase() === 'thead') {
        return { kind: 'theadTd', text: cellText(cell) };
      }
      return null;
    }

    const colHasHeaderAbove = new Array(maxCols).fill(false);
    const colHasNamedHeader = new Array(maxCols).fill(false);
    const colEmptyHeader = new Array(maxCols).fill(null);
    // Each empty header that is the only one of some data cells -> those cells.
    const onlyEmpty = new Map();
    // The first cell above, in each column, that looks like a header but is
    // not counted as one (notHeader).
    const colNotHeader = new Array(maxCols).fill(null);

    for (let r = 0; r < rowCells.length; r++) {
      const cells = rowCells[r];
      let rowHasHeaderBefore = false;
      let rowHasNamedHeader = false;
      let rowEmptyHeader = null;
      let rowNotHeader = null;

      for (let c = 0; c < cells.length; c++) {
        const cell = cells[c];
        if (!cell) continue;

        if (isHeaderCell(cell)) {
          colHasHeaderAbove[c] = true;
          rowHasHeaderBefore = true;
          if (isEmptyHeader(cell)) {
            colEmptyHeader[c] = colEmptyHeader[c] || cell;
            rowEmptyHeader = rowEmptyHeader || cell;
          } else {
            colHasNamedHeader[c] = true;
            rowHasNamedHeader = true;
          }
          continue;
        }
        const why = notHeader(cell);
        // Read before this cell is recorded, so a cell is not its own header.
        const colWhy = colNotHeader[c];
        const rowWhy = rowNotHeader;
        if (why && !colNotHeader[c]) colNotHeader[c] = why;
        if (why && why.kind !== 'theadTd' && !rowNotHeader) rowNotHeader = why;

        // An aria-hidden data cell isn't exposed to AT either, so it has
        // no need for an accessible header association.
        if (!isEligible(cell)) continue;

        const headersAttr = trim(dom.getAttribute(cell, 'headers'));
        if (headersAttr) continue;

        // An empty cell holds no data to associate with a header.
        if (isEmptyCell(cell)) continue;

        if (colHasHeaderAbove[c] || rowHasHeaderBefore) {
          if (!colHasNamedHeader[c] && !rowHasNamedHeader) {
            const header = colEmptyHeader[c] || rowEmptyHeader;
            const firstColumn = c === 0;
            if (!onlyEmpty.has(header)) onlyEmpty.set(header, { cells: [], firstColumn });
            onlyEmpty.get(header).cells.push(cell);
          }
          continue;
        }

        const msg = headerMessage(why, colWhy, rowWhy);
        occurrences.push(
          helpers.reportOccurrence(cell, {
            summary: msg
              ? msg.summary
              : 'This data cell has no associated header (no headers attribute, no column <th> above it, no row <th> to its left).',
            hint: msg
              ? msg.hint
              : "Add a headers attribute that points at the right <th> ids, or arrange the table so a <th> sits above this cell's column or at the start of its row.",
            occurrenceOutcome: 'fail',
            i18n: {
              summaryKey: msg ? msg.summaryKey : 'tdHasHeader_summary_fail',
              hintKey: msg ? msg.hintKey : 'tdHasHeader_hint_fail',
              params: { row: String(r), column: String(c), ...(msg ? msg.params : {}) }
            },
            data: {
              details: {
                reasonCode: 'TD_NO_ASSOCIATED_HEADER',
                row: r,
                column: c,
                ...(msg ? { notHeader: msg.detail } : {})
              }
            }
          })
        );
      }
    }

    for (const [header, headed] of onlyEmpty) {
      const question = emptyHeaderQuestion(header, headed);
      if (question) questions.push(question);
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  const resolved = helpers.resolveTieredOutcome(
    occurrences,
    questions,
    rule.defaultSeverity || 'serious'
  );
  return { ruleId: rule.ruleId, ...resolved };
}

module.exports = { id, meta, runInPage };
