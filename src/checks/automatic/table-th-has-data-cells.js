/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check table-th-has-data-cells
 * @atomic true
 * @summary <th> elements must describe at least one data cell
 * @standard WCAG 2.2
 * @sc 1.3.1
 * @applicability
 *   Applies to <table> elements that keep their table semantics and are included
 *   in the accessibility tree, and that contain at least one <th> which is
 *   visible, included in the accessibility tree, and not overridden by an
 *   explicit role other than rowheader/columnheader. Also applies to the
 *   ARIA-only equivalent: an element whose role resolves to grid/treegrid
 *   (no native <table> involved) that contains at least one in-scope
 *   columnheader/rowheader-role element. Roles are resolved as user agents
 *   do: the first token of the role attribute naming a known role, matched
 *   in any case; a role attribute with no known token leaves the implicit
 *   role in place.
 *   In the ARIA-only form, a custom element whose ElementInternals give it
 *   the grid, treegrid, header or cell role (this.attachInternals().role),
 *   with no role attribute naming another, counts as one with that role
 *   attribute does.
 * @expectation
 *   The table also contains at least one <td> somewhere in it, and, in a
 *   table with no colspan or rowspan (or a grid with no aria-colspan,
 *   aria-rowspan or aria-colindex), each header cell has a data cell
 *   assigned to it by the HTML table model: one after it in its column or
 *   row, as its scope allows, with no headers attribute, or one whose
 *   headers attribute names it.
 * @reports
 *   - `row`, `column`: where an unassigned header sits, counting from 0:
 *     rows from the top, cells from the left within the row.
 * @reason-codes
 *   - `TABLE_TH_NO_DATA_CELLS` (fail): the table has header cells but no
 *     data cell at all, so no header describes anything.
 *     Basis: WCAG 1.3.1; H51; ACT d0f69e; HTML table model.
 *   - `TABLE_TH_NO_ASSIGNED_CELL` (fail, cantTell): no data cell is assigned
 *     to the header, so it describes nothing. It fails where every cell of
 *     the header's column (or row) is a data cell whose headers attribute
 *     names other headers of the table and leaves this one out. Otherwise a
 *     person checks whether the table lacks the cells or leaves them out on
 *     purpose. A header with scope rowgroup or colgroup is left out, and so
 *     is the corner where a row of headers meets a column of them.
 *     It leans fail when no cell follows the header at all where its scope
 *     looks (short rows) and no cell in the table has a headers attribute;
 *     otherwise no lean.
 *     Basis: WCAG 1.3.1; F90; H51; H43; ACT d0f69e; HTML table model.
 * @implementation-notes
 * - SCOPED (see aria-helpers.js file header for the same
 *   conservative-scope rationale used throughout this engine): this rule
 *   does NOT implement the full HTML5 header-association algorithm
 *   (resolving which specific data cells a given <th scope="row"|"col">
 *   describes, accounting for colspan/rowspan and default-scope
 *   inference). That algorithm is one of the more error-prone parts of
 *   the HTML spec to reimplement correctly, and a wrong positional match
 *   would risk a false `fail`, unacceptable for this engine's fail-
 *   integrity bar.
 * - Instead, it fails two unambiguous cases. A table that has <th>
 *   elements but ZERO <td> elements anywhere: every <th> in it trivially
 *   describes no data cell. And, in a table with no spans, a header whose
 *   whole column or row of data cells names other headers (F90).
 * - The second case stays a question where the header is empty, a named
 *   header has the same text (a repeated header row), the cells show no
 *   text, or the header could head either its row or its column.
 * - In a table with no spans, where a cell's column is its index in its
 *   row, it asks about a header no data cell is assigned to
 *   (TABLE_TH_NO_ASSIGNED_CELL). The HTML model assigns a cell without a
 *   headers attribute to headers it finds scanning up its column and left
 *   along its row, so a header with no such cell below it or after it has
 *   none; the model's rules that stop a scan only remove assignments, so
 *   this never asks about an assigned header. It passed such a table
 *   before, claiming every header describes a cell, which it hadn't
 *   checked. A table with spans is not read this way, and passes when it
 *   has a data cell.
 * - Applicability IS gated, because the zero-<td> case above turns any
 *   over-broad scope straight into a false fail: a layout table marked
 *   role="presentation" with a stray <th> and no <td> was being failed,
 *   as were tables whose only header was hidden or carried role="cell".
 */

const id = 'table-th-has-data-cells';

const meta = {
  title: '<th> elements must describe at least one data cell',
  description:
    'Checks that a table containing <th> elements also contains at least one <td> data cell for those headers to describe.',
  i18n: {
    titleKey: 'tableThHasDataCells_title',
    descriptionKey: 'tableThHasDataCells_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag131', 'structure', 'atomic', 'automatic', 'table'],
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
      key: 'describesNothing',
      when: 'A header cell has no data cell to describe: the table has none, or none is assigned to the header.',
      why: 'A screen reader user hears a header that labels nothing, which misrepresents how the table is built, though all its content can still be read.',
      i18n: {
        whenKey: 'tableThHasDataCells_severity_describesNothing_when',
        whyKey: 'tableThHasDataCells_severity_describesNothing_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '1.3.1': ['table-th-has-data-cells'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const tables = helpers.queryAllSmart ? helpers.queryAllSmart('table') : helpers.queryAll('table');

  const occurrences = [];
  const askOccurrences = [];
  let applicableCount = 0;

  // The resolved role: the first token of the role fallback list that names
  // a known role, lower-cased, else the role a custom element's internals give
  // it, or '' for neither (the element then keeps its implicit role).
  function explicitRole(el) {
    try {
      return el && helpers.aria && typeof helpers.aria.getAuthorRole === 'function'
        ? helpers.aria.getAuthorRole(el)
        : '';
    } catch {
      return '';
    }
  }

  // Elements under `scope` matching `selector` (token, case-insensitive role
  // selectors) whose resolved explicit role is in `roles`: `[role~="x" i]`
  // alone also matches role="link x", which is a link. Custom elements whose
  // internals give them one of `roles` are found too, in `scope` as well.
  function queryByRole(scope, selector, roles) {
    let found;
    try {
      found = scope
        ? [...dom.querySelectorAll(scope, selector)]
        : [
            ...((helpers.queryAllSmart
              ? helpers.queryAllSmart(selector, { internalsRoles: true })
              : helpers.queryAll(selector)) || [])
          ];
      if (scope && typeof helpers.getInternalsRoleElements === 'function') {
        for (const { el, role } of helpers.getInternalsRoleElements()) {
          if (el !== scope && roles.includes(role) && dom.contains(scope, el)) found.push(el);
        }
      }
    } catch {
      found = [];
    }
    return found.filter((el) => roles.includes(explicitRole(el)));
  }

  function isIncludedInTree(el) {
    const fn =
      helpers && typeof helpers.isIncludedInAccessibilityTree === 'function'
        ? helpers.isIncludedInAccessibilityTree
        : null;
    if (!fn) return true;
    try {
      const r = fn(el, ctx);
      return typeof r === 'boolean' ? r : !!(r && r.eligible);
    } catch {
      return true;
    }
  }

  // role="presentation"/"none" removes the table role, and with it every
  // header cell the role would have implied. A table is not focusable, so
  // presentational role conflict resolution does not restore it.
  function hasTableSemantics(table) {
    const role = explicitRole(table);
    if (role === 'presentation' || role === 'none') return false;
    if (role && role !== 'table' && role !== 'grid' && role !== 'treegrid') return false;
    return isIncludedInTree(table);
  }

  // A <th> only carries a rowheader/columnheader role while nothing overrides
  // it, and a hidden header describes nothing to a screen reader either way.
  function isHeaderCellInScope(th) {
    if (!th) return false;
    const role = explicitRole(th);
    if (role && role !== 'rowheader' && role !== 'columnheader') return false;
    return isShown(th);
  }

  function isShown(cell) {
    if (helpers.isDomVisibleEligible) {
      try {
        if (!helpers.isDomVisibleEligible(cell, ctx, { targetSet: 'dom' }).eligible) return false;
      } catch {
        // fall through to the tree check
      }
    }
    return isIncludedInTree(cell);
  }

  // A header no data cell is assigned to, by the HTML table model: a cell's
  // headers attribute assigns it to the headers it names and to no other;
  // a cell without one, to the headers above it in its column and before it
  // in its row (scope="col" only the former, scope="row" only the latter).
  // So a header with no such cell after it, and named by no headers
  // attribute, describes nothing (ACT d0f69e). Read only in a table with no
  // colspan or rowspan, where a cell's column is its index in its row, as
  // td-has-header does; a header with scope rowgroup or colgroup is left
  // out, as is a corner header (below). A question where the table may lack
  // the cells by mistake or the column may be meant to be empty; a failure
  // where its cells name other headers (cellsNameOthers).
  const DATA_ROLES = ['cell', 'gridcell'];
  const HEADER_ROLES = ['columnheader', 'rowheader'];

  // colspan and rowspan as HTML reads them (helpers.tableCellSpanOf);
  // aria-colspan and aria-rowspan as integers, 1 where there is none.
  function spanOf(cell, attr) {
    if (attr === 'colspan' || attr === 'rowspan') return helpers.tableCellSpanOf(cell, attr);
    const n = Number.parseInt(dom.getAttribute(cell, attr) || '1', 10);
    return Number.isFinite(n) ? n : 1;
  }

  // The hint of an unassigned header, by why (askUnassignedIn): its scope
  // looks away from the cells there are, or the cells where it looks list
  // their headers in a headers attribute that leaves it out. null otherwise.
  function unassignedHint(th, why) {
    if (!why) return null;
    if (why.kind === 'scope') {
      const scopeValue = String(dom.getAttribute(th, 'scope') || '')
        .trim()
        .toLowerCase();
      const scopeAttr =
        scopeValue === why.scope
          ? `scope="${why.scope}"`
          : `role="${why.scope === 'row' ? 'rowheader' : 'columnheader'}"`;
      return why.scope === 'row'
        ? {
            hint: `Its ${scopeAttr} makes it head the cells to its right, but there are none; the cells are below it. If it heads that column, use scope="col".`,
            hintKey: 'tableThHasDataCells_hint_cantTell_scopeRow',
            params: { scopeAttr }
          }
        : {
            hint: `Its ${scopeAttr} makes it head the cells below it, but there are none; the cells are to its right. If it heads that row, use scope="row".`,
            hintKey: 'tableThHasDataCells_hint_cantTell_scopeCol',
            params: { scopeAttr }
          };
    }
    const base =
      'The cells it would head list their headers in a headers attribute, which replaces the lookup by position,';
    return why.id
      ? {
          hint: `${base} and none lists this header's id, "${why.id}". Add "${why.id}" to the headers attribute of the cells it heads.`,
          hintKey: 'tableThHasDataCells_hint_cantTell_headersOmit',
          params: { id: why.id }
        }
      : {
          hint: `${base} and this header has no id for them to list. Give it an id and add that id to the headers attribute of the cells it heads.`,
          hintKey: 'tableThHasDataCells_hint_cantTell_headersOmitNoId',
          params: {}
        };
  }

  const textOf = (el) =>
    String(dom.textContent(el) || '')
      .replace(/\s+/g, ' ')
      .trim();

  // Whether `cells`, all of the header's column or row, are data cells that
  // each name a header of this table other than `th` (F90).
  function cellsNameOthers(th, cells, headersById, isData) {
    const own = textOf(th);
    if (!own || !cells.length) return false;
    let shown = false;
    for (const cell of cells) {
      const role = explicitRole(cell);
      if (!isData(cell) || (role && !DATA_ROLES.includes(role))) return false;
      const others = String(dom.getAttribute(cell, 'headers') || '')
        .split(/\s+/)
        .map((ref) => headersById.get(ref))
        .filter(Boolean);
      if (!others.length || others.some((other) => textOf(other) === own)) return false;
      shown = shown || (!!textOf(cell) && isShown(cell));
    }
    return shown;
  }

  function reportUnassigned(th, row, column, why) {
    const cause = unassignedHint(th, why);
    occurrences.push(
      helpers.reportOccurrence(th, {
        summary: 'No data cell in this table is assigned to this header cell.',
        hint: cause.hint,
        occurrenceOutcome: 'fail',
        i18n: {
          summaryKey: 'tableThHasDataCells_summary_cantTell_unassigned',
          hintKey: cause.hintKey,
          params: cause.params
        },
        data: {
          details: {
            reasonCode: 'TABLE_TH_NO_ASSIGNED_CELL',
            row,
            column,
            unassignedCause: why
          }
        }
      })
    );
  }

  function askUnassigned(th, row, column, ragged, why) {
    const cause = unassignedHint(th, why);
    askOccurrences.push(
      helpers.reportOccurrence(th, {
        summary: 'No data cell in this table is assigned to this header cell.',
        hint: cause
          ? cause.hint
          : 'Check whether the table is missing the cells this header describes. Where cells name their headers with a headers attribute, include this header in those it applies to.',
        occurrenceOutcome: 'cantTell',
        i18n: {
          summaryKey: 'tableThHasDataCells_summary_cantTell_unassigned',
          hintKey: cause ? cause.hintKey : 'tableThHasDataCells_hint_cantTell_unassigned',
          params: cause ? cause.params : {}
        },
        uncertainty: {
          code: 'judgement-required',
          needed:
            'Whether the table lacks the cells this header describes, or leaves them out on purpose.',
          evidence: { row, column }
        },
        // A table whose cells name no headers places every cell by
        // position, so a header with no cell at all after it, where its
        // scope looks, is short of the cells it heads.
        ...(ragged
          ? {
              lean: {
                toward: 'fail',
                why: 'No cell follows this header where it applies, and no cell in the table names its headers, so the header describes nothing.',
                signals: [
                  { signal: 'no-cells-after-header', value: true },
                  { signal: 'table-uses-headers-attr', value: false }
                ],
                caution: 'A script may add the missing cells later.',
                i18n: {
                  whyKey: 'tableThHasDataCells_lean_why_unassigned',
                  cautionKey: 'tableThHasDataCells_lean_caution_unassigned'
                }
              }
            }
          : {}),
        data: {
          details: {
            reasonCode: 'TABLE_TH_NO_ASSIGNED_CELL',
            row,
            column,
            ...(why ? { unassignedCause: why } : {})
          }
        }
      })
    );
  }

  // `rowCells`: each row's cells, in order. `isHeader` and `isData` tell
  // them apart; `scopeOf(header)` is 'row', 'col', '' for both, or null to
  // leave it out; `named`: the ids headers attributes name.
  function askUnassignedIn(rowCells, inScope, isHeader, isData, scopeOf, named) {
    // A cell with a headers attribute is assigned only to those it names.
    const free = (cell) => !!cell && isData(cell) && !dom.getAttribute(cell, 'headers');
    // What lies after each cell in its row and below it in its column, read
    // once per table rather than once per header: how many cells, whether
    // one is free, and whether all are headers.
    const kinds = rowCells.map((cells) =>
      cells.map((cell) => ({ header: isHeader(cell), free: free(cell) }))
    );
    const after = kinds.map((cells) => {
      const out = new Array(cells.length);
      let count = 0;
      let anyFree = false;
      let allHeaders = true;
      for (let c = cells.length - 1; c >= 0; c--) {
        out[c] = { count, anyFree, allHeaders };
        count += 1;
        anyFree = anyFree || cells[c].free;
        allHeaders = allHeaders && cells[c].header;
      }
      return out;
    });
    // The table's headers by id, the first of each, as an id resolves.
    let byId = null;
    const headersById = () => {
      if (byId) return byId;
      byId = new Map();
      for (const cell of rowCells.flat()) {
        const cellId = isHeader(cell) ? dom.getAttribute(cell, 'id') : null;
        if (cellId && !byId.has(cellId)) byId.set(cellId, cell);
      }
      return byId;
    };
    const below = new Array(rowCells.length);
    const columns = [];
    for (let r = rowCells.length - 1; r >= 0; r--) {
      below[r] = kinds[r].map(
        (_, c) => columns[c] || { count: 0, anyFree: false, allHeaders: true }
      );
      kinds[r].forEach((kind, c) => {
        const col = columns[c] || { count: 0, anyFree: false, allHeaders: true };
        columns[c] = {
          count: col.count + 1,
          anyFree: col.anyFree || kind.free,
          allHeaders: col.allHeaders && kind.header
        };
      });
    }
    for (let r = 0; r < rowCells.length; r++) {
      for (let c = 0; c < rowCells[r].length; c++) {
        const th = rowCells[r][c];
        if (!kinds[r][c].header || !inScope.has(th)) continue;
        const scope = scopeOf(th);
        if (scope === null) continue;
        const headerId = dom.getAttribute(th, 'id');
        if (headerId && named.has(headerId)) continue;
        const inRowAfter = after[r][c];
        const inColumnBelow = below[r][c];
        // The corner where a row of headers meets a column of them labels
        // the headers, as tables often do; it is left out.
        if (
          inRowAfter.count &&
          inColumnBelow.count &&
          inRowAfter.allHeaders &&
          inColumnBelow.allHeaders
        )
          continue;
        const inRow = scope !== 'col' && inRowAfter.anyFree;
        const inColumn = scope !== 'row' && inColumnBelow.anyFree;
        if (!inRow && !inColumn) {
          // No cell at all where the header looks: the row ends, or the
          // rows below are shorter, rather than cells marked up as headers.
          const ragged =
            named.size === 0 &&
            (scope === 'col'
              ? !inColumnBelow.count
              : scope === 'row'
                ? !inRowAfter.count
                : !inRowAfter.count && !inColumnBelow.count);
          // Why, where the markup shows it: the scope looks away from the
          // cells there are, or every cell where it looks lists its headers
          // in a headers attribute that leaves this one out.
          let why = null;
          if (scope === 'row' && inColumnBelow.anyFree) why = { kind: 'scope', scope: 'row' };
          else if (scope === 'col' && inRowAfter.anyFree) why = { kind: 'scope', scope: 'col' };
          else if (
            named.size &&
            ((scope !== 'col' && inRowAfter.count && !inRowAfter.allHeaders) ||
              (scope !== 'row' && inColumnBelow.count && !inColumnBelow.allHeaders))
          ) {
            why = { kind: 'headersAttr', id: headerId || null };
          }
          if (why && why.kind === 'headersAttr') {
            const right = rowCells[r].slice(c + 1);
            const under = rowCells
              .slice(r + 1)
              .map((cells) => cells[c])
              .filter(Boolean);
            const headed =
              scope === 'col' || (scope === '' && !right.some(isData))
                ? under
                : scope === 'row' || !under.some(isData)
                  ? right
                  : [];
            if (cellsNameOthers(th, headed, headersById(), isData)) {
              reportUnassigned(th, r, c, why);
              continue;
            }
          }
          askUnassigned(th, r, c, ragged, why);
        }
      }
    }
  }

  // table.rows, by walking the table's children: in its order (the rows of
  // a thead, then those of the table itself and its tbodys, then those of a
  // tfoot, each in tree order). jsdom answers each read of table.rows, or of
  // any element's children, in time that grows with the index, so reading
  // them cost rows x rows.
  function rowsOf(table) {
    const HTML_NS = 'http://www.w3.org/1999/xhtml';
    const isHtml = (el, name) =>
      String(dom.localName(el) || '') === name && dom.namespaceURI(el) === HTML_NS;
    const head = [];
    const body = [];
    const foot = [];
    for (let child = dom.firstElementChild(table); child; child = dom.nextElementSibling(child)) {
      if (isHtml(child, 'tr')) {
        body.push(child);
        continue;
      }
      const list = isHtml(child, 'thead')
        ? head
        : isHtml(child, 'tbody')
          ? body
          : isHtml(child, 'tfoot')
            ? foot
            : null;
      if (!list) continue;
      for (let row = dom.firstElementChild(child); row; row = dom.nextElementSibling(row)) {
        if (isHtml(row, 'tr')) list.push(row);
      }
    }
    return head.concat(body, foot);
  }

  function askUnassignedInTable(table, headers) {
    const rowCells = rowsOf(table).map((row) => [...(row.cells || [])]);
    // A rowspan of 0 spans too, as in td-has-header.
    const spans = rowCells.some((cells) =>
      cells.some((c) => spanOf(c, 'colspan') > 1 || spanOf(c, 'rowspan') !== 1)
    );
    if (spans) return;
    const named = new Set();
    for (const cells of rowCells) {
      for (const cell of cells) {
        for (const ref of String(dom.getAttribute(cell, 'headers') || '').split(/\s+/)) {
          if (ref) named.add(ref);
        }
      }
    }
    const tag = (cell) => String(dom.localName(cell) || '').toLowerCase();
    const scopeOf = (th) => {
      const role = explicitRole(th);
      if (role === 'columnheader') return 'col';
      if (role === 'rowheader') return 'row';
      const scope = String(dom.getAttribute(th, 'scope') || '')
        .trim()
        .toLowerCase();
      if (scope === 'row' || scope === 'col') return scope;
      if (scope === 'rowgroup' || scope === 'colgroup') return null;
      return '';
    };
    askUnassignedIn(
      rowCells,
      new Set(headers),
      (cell) => tag(cell) === 'th',
      (cell) => tag(cell) === 'td' && !HEADER_ROLES.includes(explicitRole(cell)),
      scopeOf,
      named
    );
  }

  // The grid, treegrid or table a row belongs to: the nearest around it.
  function nearestGrid(el) {
    for (let cur = dom.parentElement(el); cur; cur = dom.parentElement(cur)) {
      const role = explicitRole(cur);
      if (role === 'grid' || role === 'treegrid' || role === 'table') return cur;
      if (String(dom.localName(cur) || '').toLowerCase() === 'table') return cur;
    }
    return null;
  }

  // An ARIA grid is read only when each of its rows holds only cells and
  // headers, as its own children, and nothing spans, is placed by index or
  // is owned from elsewhere.
  function askUnassignedInGrid(grid, headers) {
    const rows = queryByRole(grid, '[role~="row" i]', ['row']).filter(
      (row) => nearestGrid(row) === grid
    );
    const rowCells = [];
    for (const row of rows) {
      const cells = [...(dom.children(row) || [])];
      const simple = cells.every((cell) => {
        const role = explicitRole(cell);
        return (
          (DATA_ROLES.includes(role) || HEADER_ROLES.includes(role)) &&
          !dom.getAttribute(cell, 'aria-colindex') &&
          spanOf(cell, 'aria-colspan') === 1 &&
          spanOf(cell, 'aria-rowspan') === 1
        );
      });
      if (!simple || dom.getAttribute(row, 'aria-owns')) return;
      rowCells.push(cells);
    }
    askUnassignedIn(
      rowCells,
      new Set(headers),
      (cell) => HEADER_ROLES.includes(explicitRole(cell)),
      (cell) => DATA_ROLES.includes(explicitRole(cell)),
      (cell) => (explicitRole(cell) === 'columnheader' ? 'col' : 'row'),
      new Set()
    );
  }

  for (const table of tables) {
    if (!table || !dom.get(table, 'querySelectorAll')) continue;

    // A table stripped of its semantics has no header cells to describe
    // anything, so nothing in it is in scope.
    if (!hasTableSemantics(table)) continue;

    let ths;
    try {
      ths = dom.querySelectorAll(table, 'th');
    } catch {
      ths = [];
    }

    const headers = [...ths].filter(isHeaderCellInScope);
    if (!headers.length) continue;

    applicableCount += 1;

    let hasDataCell;
    try {
      hasDataCell = dom.querySelectorAll(table, 'td').length > 0;
    } catch {
      hasDataCell = false;
    }
    if (hasDataCell) {
      askUnassignedInTable(table, headers);
      continue;
    }

    for (const th of headers) {
      if (!th) continue;

      occurrences.push(
        helpers.reportOccurrence(th, {
          summary: 'This table has header cells but no data cells for them to describe.',
          hint: 'Add data cells (<td>) to the table, or remove the header cells if the table has no data.',
          i18n: {
            summaryKey: 'tableThHasDataCells_summary_fail',
            hintKey: 'tableThHasDataCells_hint_fail',
            params: {}
          },
          occurrenceOutcome: 'fail',
          data: {
            details: { reasonCode: 'TABLE_TH_NO_DATA_CELLS' }
          }
        })
      );
    }
  }

  // ARIA-only equivalent: a role="grid"/"treegrid" container with no
  // backing <table> at all. Same trivial "zero data cells anywhere" check,
  // just keyed off ARIA roles instead of native tags -- a genuine
  // columnheader/rowheader with zero gridcell/cell-role elements anywhere
  // in the container is exactly as unambiguous as a <th>-only <table>.
  const grids = queryByRole(null, '[role~="grid" i], [role~="treegrid" i]', ['grid', 'treegrid']);

  for (const grid of grids) {
    if (!grid || !dom.get(grid, 'querySelectorAll')) continue;
    if (dom.tagName(grid) && dom.tagName(grid).toLowerCase() === 'table') continue; // already handled above
    if (!isIncludedInTree(grid)) continue;

    const headerNodes = queryByRole(grid, '[role~="columnheader" i], [role~="rowheader" i]', [
      'columnheader',
      'rowheader'
    ]);
    const headers = headerNodes.filter(isHeaderCellInScope);
    if (!headers.length) continue;

    applicableCount += 1;

    const hasDataCell =
      queryByRole(grid, '[role~="gridcell" i], [role~="cell" i]', ['gridcell', 'cell']).length > 0;
    if (hasDataCell) {
      askUnassignedInGrid(grid, headers);
      continue;
    }

    for (const th of headers) {
      if (!th) continue;

      occurrences.push(
        helpers.reportOccurrence(th, {
          summary: 'This table has header cells but no data cells for them to describe.',
          hint: 'Add data cells (<td>) to the table, or remove the header cells if the table has no data.',
          i18n: {
            summaryKey: 'tableThHasDataCells_summary_fail',
            hintKey: 'tableThHasDataCells_hint_fail',
            params: {}
          },
          occurrenceOutcome: 'fail',
          data: {
            details: { reasonCode: 'TABLE_TH_NO_DATA_CELLS' }
          }
        })
      );
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  const resolved = helpers.resolveTieredOutcome(
    occurrences,
    askOccurrences,
    rule.defaultSeverity || 'moderate'
  );
  return { ruleId: rule.ruleId, ...resolved };
}

module.exports = { id, meta, runInPage };
