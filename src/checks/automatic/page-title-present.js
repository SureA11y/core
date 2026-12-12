/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check page-title-present
 * @atomic true
 * @summary The document must have a non-empty title
 * @standard WCAG 2.2
 * @sc 2.4.2
 * @applicability
 *   Applies to a run over a whole HTML document, one whose document element
 *   is <html>; an SVG document opened on its own is notApplicable. A run
 *   narrowed by contextSelector, or by engineOptions.fragment, is
 *   notApplicable: whether the page has a title is not a property any
 *   subtree can answer. A document shown in a frame (an <iframe> or <frame>
 *   of another page) is notApplicable too: it is no page of its own, and
 *   its frame is named by the <iframe> (iframe-name-present).
 * @expectation
 *   The document has a <title> element, and document.title with whitespace
 *   collapsed is non-empty. The element is looked for anywhere in the
 *   document, not only inside <head>: a <title> the parser leaves outside
 *   <head> is still the document title in every browser. Only an
 *   HTML-namespace <title> counts; the <title> of an inline <svg> names the
 *   graphic, so a page whose only <title> is inside an <svg> is missing its
 *   title element. Whether that title describes the page is
 *   page-title-patterns' question.
 * @reason-codes
 *   - `missingTitleElement` (fail): the page has no <title> element.
 *     Basis: WCAG 2.4.2; ACT 2779a5; H25.
 *   - `emptyTitleText` (fail): the page has a <title> element, but its text
 *     is empty or only whitespace.
 *     Basis: WCAG 2.4.2; ACT 2779a5; H25.
 */

const id = 'page-title-present';

const meta = {
  title: 'Page has a non-empty title',
  description: 'Checks that the page includes a non-empty <title> element.',
  i18n: {
    titleKey: 'pageTitlePresent_title',
    descriptionKey: 'pageTitlePresent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag242', 'titles', 'atomic', 'navigation', 'automatic'],
  wcagSc: ['2.4.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.4.2',
      title: 'Page Titled',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'noTitle',
      when: 'The page has no title element, or its title is empty or only white space.',
      why: 'A screen reader user hears no page name when it opens, and no one can tell it apart among tabs, windows or history, so finding and confirming the page means reading its content.',
      i18n: {
        whenKey: 'pageTitlePresent_severity_noTitle_when',
        whyKey: 'pageTitlePresent_severity_noTitle_why'
      }
    }
  ],
  category: 'operable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '2.4.2': ['page-title-present'] } }
};

// This check is inherently whole-document (does the PAGE have this
// property?), not evaluable per-subtree -- notApplicable when contextSelector
// scoped this run narrower than the whole document, or when
// engineOptions.fragment:true was set (see helpers.isWholeDocumentScope).
// A document shown in a frame is no page of its own: the page's title is
// the top document's, and the frame is named by its <iframe>
// (iframe-name-present), so it is notApplicable there too.
function applicability(ctx) {
  const { helpers } = ctx;
  if (helpers.isTopLevelDocument && !helpers.isTopLevelDocument()) return false;
  return helpers.isWholeDocumentScope ? helpers.isWholeDocumentScope() : true;
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  // The title of an HTML page (WCAG 2.4.2, ACT 2779a5): a document whose
  // element is not <html>, such as an SVG file opened on its own, takes
  // its title from its own <title> child and is not judged here.
  const HTML_NS = 'http://www.w3.org/1999/xhtml';
  const root = document && dom.documentElement(document);
  const rootNs = root ? dom.namespaceURI(root) : null;
  if (
    !root ||
    String(dom.tagName(root) || '').toLowerCase() !== 'html' ||
    (rootNs && rootNs !== HTML_NS)
  ) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const occurrences = [];
  let applicableCount = 1;

  // Not restricted to `head > title`: per HTML parsing, a <title> encountered
  // after <head> has closed is not re-parented into <head>, yet the browser
  // (and document.title, used below) still recognizes it as the document's
  // title, matching that here avoids a false "missing title" report for a
  // <title> that legitimately ended up outside <head>. Only an HTML-namespace
  // <title> counts: an inline <svg><title> names the graphic, not the page,
  // and document.title ignores it.
  let titleEl = null;
  // For the message: the first <title> with text inside an <svg>, and the
  // first HTML <title> with text after the one that counts.
  const textOf = (t) => {
    const all = String(dom.textContent(t) || '')
      .replace(/\s+/g, ' ')
      .trim();
    return all.length > 40 ? `${all.slice(0, 39)}…` : all;
  };
  let svgTitle = '';
  let laterTitle = '';
  for (const t of [...dom.getElementsByTagName(document, 'title')]) {
    if (!dom.namespaceURI(t) || dom.namespaceURI(t) === HTML_NS) {
      if (!titleEl) titleEl = t;
      else if (!laterTitle) laterTitle = textOf(t);
    } else if (!svgTitle) {
      svgTitle = textOf(t);
    }
    if (titleEl && laterTitle) break;
  }
  const titleText = (dom.get(document, 'title') || '').replace(/\s+/g, ' ').trim();

  const missingTitleEl = !titleEl;
  const emptyTitle = !missingTitleEl && titleText.length === 0;

  if (missingTitleEl || emptyTitle) {
    const reasonCode = missingTitleEl ? 'missingTitleElement' : 'emptyTitleText';

    // A <title> the reader finds in the markup that does not count: one
    // inside an <svg>, which names the graphic, or a later one, which
    // browsers ignore.
    const svgOnly = missingTitleEl && !!svgTitle;
    const later = emptyTitle && !!laterTitle;
    const occBase = {
      html: '',
      summary: svgOnly
        ? `This page has no <title> element of its own: the only <title> ("${svgTitle}") is inside an <svg>, where it names the graphic.`
        : missingTitleEl
          ? 'This page has no <title> element.'
          : "This page's <title> is empty.",
      hint: later
        ? `Browsers use the first <title>, which is empty; the later <title> ("${laterTitle}") is ignored. Remove the empty one, or put the title text in it.`
        : 'Provide a descriptive, non-empty <title> that identifies the page topic or purpose.',
      i18n: {
        summaryKey: svgOnly
          ? 'pageTitlePresent_summary_fail_svgOnly'
          : missingTitleEl
            ? 'pageTitlePresent_summary_fail_missing'
            : 'pageTitlePresent_summary_fail_empty',
        hintKey: later ? 'pageTitlePresent_hint_fail_laterTitle' : 'pageTitlePresent_hint_fail',
        params: svgOnly ? { svgTitle } : later ? { laterTitle } : {}
      },
      data: {
        details: {
          reasonCode,
          titleText,
          ...(svgOnly ? { svgTitle } : {}),
          ...(later ? { laterTitle } : {})
        },
        visibilityFilter: { targetSet: 'acc', accEligible: null, reasons: [] }
      }
    };

    if (!missingTitleEl && titleEl && helpers && typeof helpers.reportOccurrence === 'function') {
      // empty title: we have a node, so engine can attach html
      occurrences.push(helpers.reportOccurrence(titleEl, occBase));
    } else {
      // missing title element: no node exists, keep deterministic html string,
      // and point at where the title belongs: <head>, or <html> without one.
      let where = 'html';
      try {
        const head = dom.head(document);
        if (head && typeof helpers.buildSelector === 'function')
          where = helpers.buildSelector(head);
        else if (head) where = 'head';
      } catch {}
      occurrences.push({ ...occBase, selector: where, html: '<title>(missing)</title>' });
    }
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
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage, applicability };
