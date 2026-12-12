/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check page-title-patterns
 * @atomic true
 * @summary Manual review: page titles that may not describe their page
 * @standard WCAG 2.2
 * @sc 2.4.2
 * @applicability
 *   Applies to a run over a whole document whose <title> resolves to
 *   non-empty text, and that is a page of its own: a document shown in a
 *   frame is not applicable, as its frame is named by its <iframe>. The title element is the first HTML <title> anywhere in
 *   the document, as for document.title, so one the parser left in <body>
 *   counts; a missing or empty title is page-title-present's
 *   failure, not a pattern to review. A run narrowed by contextSelector or
 *   by engineOptions.fragment is notApplicable.
 * @expectation
 *   The title carries none of the conservative low-descriptiveness signals:
 *   one of the generic titles home, homepage, welcome, untitled, page or
 *   document (and their equivalents in the page's language); a default
 *   title an editor, a starter template or a CMS gives an unnamed page in
 *   any of the engine's languages ("Untitled", "Sin título", "Ohne Titel",
 *   "Sans titre", "無題", "Document", "New page", "React App", "My
 *   WordPress Website", or WordPress's "Just another WordPress site" or
 *   "Sample Page", or a translation of one, as one part of the title); a
 *   placeholder left in it, in clear cases only ("undefined",
 *   "null", "NaN", "[object Object]", "{title}", "${...}" or "<%= title
 *   %>" as the title or one part of it, "[title]" as the whole title, or
 *   anywhere a double-brace token "{{title}}", a template literal of one
 *   JavaScript name or dotted path "${page.title}", a WordPress SEO
 *   variable left unreplaced "%%title%%", or "%s" or "%d"; a placeholder
 *   leans fail); fewer than eight characters; or a template shape pairing
 *   a generic token with a brand, such as "Home | Brand". When the
 *   crawl.pageTitles probe supplies at least ten pages, cross-page signals
 *   are used instead: one title repeated across distinct URLs, or a prefix
 *   or suffix of twelve characters or more shared across the set. Every
 *   signal is reported as cantTell: whether a title describes its page is a
 *   judgment, so the rule never fails on a pattern alone. A title with none
 *   of the signals is asked about too (`titleReview`): its presence, which
 *   page-title-present checks, says nothing of whether it describes the
 *   page, so the 2.4.2 rollup claims no more than that.
 * @reports
 *   - `titleText` (a single-page signal: `placeholderTitle`,
 *     `genericTitle`, `veryShortTitle`, `templateLikeTitle`, or
 *     `titleReview` for a title with none): the page title, with spacing
 *     collapsed.
 *   - `placeholderToken` (`placeholderTitle`): the placeholder found, as
 *     written.
 *   - `metrics.pagesAnalyzed` (a cross-page signal): how many pages with a
 *     URL and a title were compared.
 *   - `metrics.duplicateGroups` (a cross-page signal): how many titles are
 *     used by two or more URLs, compared without regard to case.
 *   - `metrics.largestDuplicateGroupSize` (a cross-page signal): how many
 *     URLs share the most-repeated title. 0 when no title repeats.
 *   - `metrics.sharedPrefix`, `metrics.sharedSuffix` (a cross-page
 *     signal): the start or end of the title that every page shares, when
 *     it is 12 characters or more. Empty otherwise.
 *   - `refs.exampleDuplicateTitles` (a cross-page signal): up to three
 *     repeated titles. One item is the `title` and up to five of the `urls`
 *     that use it.
 * @reason-codes
 *   - `placeholderTitle` (cantTell): the page title holds a placeholder a
 *     template or a script left unfilled ("undefined", "{{title}}",
 *     "%%title%%"). It
 *     leans fail: such a title names nothing about the page. Only clear
 *     cases count: a single-brace word or an odd template literal among
 *     other words ("{Fancy} Brackets: a CSS guide", "Template literals
 *     ${...} explained") may be the page's subject, and is `titleReview`.
 *     Basis: WCAG 2.4.2 (not settled); F25 (not settled).
 *   - `genericTitle` (cantTell): the page title is a generic word such as
 *     home, welcome or untitled, or the default title an editor, a starter
 *     template or a CMS gives an unnamed page, in any of the engine's
 *     languages; whether it describes the page is for a person to judge.
 *     Basis: WCAG 2.4.2 (not settled); F25 (not settled).
 *   - `veryShortTitle` (cantTell): the page title is under eight characters;
 *     whether so short a title describes the page is for a person to judge.
 *     Basis: WCAG 2.4.2 (not settled).
 *   - `templateLikeTitle` (cantTell): the page title pairs a site name with
 *     a generic word such as home or welcome, so it may be a template's.
 *     Basis: WCAG 2.4.2 (not settled); F25 (not settled).
 *   - `duplicateTitlesAcrossPages` (cantTell): several pages of the scan
 *     share the same title, which may not tell them apart.
 *     Basis: WCAG 2.4.2 (not settled); F25 (not settled).
 *   - `templatedTitlesAcrossPages` (cantTell): the pages' titles share a long
 *     common start or end, so the part that names each page may be small.
 *     Basis: WCAG 2.4.2 (not settled).
 *   - `titleReview` (cantTell): the page has a title with none of the signals
 *     above; whether it describes the page's topic or purpose is for a person
 *     to judge.
 *     Basis: WCAG 2.4.2 (not settled); G88.
 */

const id = 'page-title-patterns';

const meta = {
  title: 'Page title patterns that may be insufficiently descriptive',
  description:
    'Identifies page title patterns that may indicate low descriptiveness, such as generic, duplicated, or overly templated titles. This rule provides review signals and does not fail automatically.',
  i18n: {
    titleKey: 'pageTitlePatterns_title',
    descriptionKey: 'pageTitlePatterns_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag242', 'titles', 'atomic', 'navigation', 'manual'],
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
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'titleNotDescriptive',
      when: "The page's title doesn't say what the page is: a placeholder, a generic word, a site name alone, or a title other pages share.",
      why: "Users who move between tabs or windows, or hear the title first with a screen reader, can't tell which page they are on without reading it.",
      i18n: {
        whenKey: 'pageTitlePatterns_severity_titleNotDescriptive_when',
        whyKey: 'pageTitlePatterns_severity_titleNotDescriptive_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: { facetsBySc: { '2.4.2': ['page-title-patterns'] } }
};

// This check is inherently whole-document (does the PAGE have this
// property?), not evaluable per-subtree -- notApplicable when contextSelector
// scoped this run narrower than the whole document, or when
// engineOptions.fragment:true was set (see helpers.isWholeDocumentScope).
// A document shown in a frame is no page of its own: the page's title is the top document's, and the frame is named by its <iframe>.
function applicability(ctx) {
  const { helpers } = ctx;
  if (helpers.isTopLevelDocument && !helpers.isTopLevelDocument()) return false;
  return helpers.isWholeDocumentScope ? helpers.isWholeDocumentScope() : true;
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;
  const probes =
    ctx && ctx.inputs && ctx.inputs.probes && typeof ctx.inputs.probes === 'object'
      ? ctx.inputs.probes
      : null;

  const pageTitlesProbe =
    probes && probes['crawl.pageTitles'] && typeof probes['crawl.pageTitles'] === 'object'
      ? probes['crawl.pageTitles']
      : null;

  const occurrences = [];
  let applicableCount = 1;

  // The document's title element, found as page-title-present finds it: the
  // first HTML-namespace <title> anywhere in the document, since a <title>
  // the parser leaves in <body> is still what document.title reads. An inline
  // <svg><title> is not the page title.
  const HTML_NS = 'http://www.w3.org/1999/xhtml';
  let titleEl = null;
  for (const t of [...dom.getElementsByTagName(document, 'title')]) {
    if (!dom.namespaceURI(t) || dom.namespaceURI(t) === HTML_NS) {
      titleEl = t;
      break;
    }
  }
  // The selector of the title element itself, which the engine builds for
  // the node (a second <title> makes `head > title` name both); without one,
  // where the title belongs: <head>, or <html> without one.
  let titleSelector;
  if (!titleEl) {
    titleSelector = 'html';
    try {
      const head = dom.head(document);
      if (head && typeof helpers.buildSelector === 'function')
        titleSelector = helpers.buildSelector(head);
      else if (head) titleSelector = 'head';
    } catch {}
  }
  const rawTitle = dom.get(document, 'title') || '';
  const titleText = rawTitle.replace(/\s+/g, ' ').trim();
  const titleLc = titleText.toLowerCase();
  // =========================
  // Cross-page pattern analysis (preferred) if crawl.pageTitles probe is provided
  // =========================
  if (pageTitlesProbe && Array.isArray(pageTitlesProbe.pages)) {
    const pages = pageTitlesProbe.pages.filter((p) => p && typeof p === 'object');

    // Require enough data to avoid noisy conclusions
    const MIN_PAGES = 10;
    const analyzable = pages
      .map((p) => ({
        url: p.url ? String(p.url) : null,
        title: typeof p.title === 'string' ? p.title.replace(/\s+/g, ' ').trim() : ''
      }))
      .filter((p) => p.url && p.title);

    if (analyzable.length >= MIN_PAGES) {
      // Build normalized title groups (case-insensitive)
      const groups = new Map(); // normTitle -> { title, urls: [] }
      for (const p of analyzable) {
        const norm = p.title.toLowerCase();
        if (!groups.has(norm)) groups.set(norm, { title: p.title, urls: [] });
        groups.get(norm).urls.push(p.url);
      }

      // Duplicate titles across distinct URLs is a strong "review" signal (not a guaranteed failure)
      const dupGroups = [...groups.values()].filter((g) => g.urls.length >= 2);

      // Boilerplate-ish: detect a long common suffix/prefix across most titles.
      // Keep conservative: only flag if the common part is long and shared by many.
      const titles = analyzable.map((p) => p.title);
      function commonPrefix(a, b) {
        const n = Math.min(a.length, b.length);
        let i = 0;
        for (; i < n; i++) if (a[i] !== b[i]) break;
        return a.slice(0, i);
      }
      function commonSuffix(a, b) {
        const ra = a.split('').reverse().join('');
        const rb = b.split('').reverse().join('');
        return commonPrefix(ra, rb).split('').reverse().join('');
      }

      let sharedPrefix = titles[0] || '';
      let sharedSuffix = titles[0] || '';
      for (let i = 1; i < titles.length; i++) {
        sharedPrefix = commonPrefix(sharedPrefix, titles[i]);
        sharedSuffix = commonSuffix(sharedSuffix, titles[i]);
        if (sharedPrefix.length === 0 && sharedSuffix.length === 0) break;
      }

      const prefixLen = sharedPrefix.trim().length;
      const suffixLen = sharedSuffix.trim().length;

      const hasStrongTemplateSignal =
        (prefixLen >= 12 || suffixLen >= 12) &&
        (prefixLen >= 12 ? sharedPrefix.trim().length : 0) +
          (suffixLen >= 12 ? sharedSuffix.trim().length : 0) >=
          12;

      // If any cross-page signal exists, emit cantTell occurrence(s)
      if (dupGroups.length || hasStrongTemplateSignal) {
        const reasonCode = dupGroups.length
          ? 'duplicateTitlesAcrossPages'
          : 'templatedTitlesAcrossPages';

        // Deterministic example title for i18n params (lexicographic, case-insensitive)
        const exampleTitle = dupGroups.length
          ? dupGroups
              .map((g) =>
                String(g.title || '')
                  .replace(/\s+/g, ' ')
                  .trim()
              )
              .filter(Boolean)
              .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))[0] || ''
          : '';

        const summaryKey = dupGroups.length
          ? 'pageTitlePatterns_summary_cantTell_duplicateAcrossPages'
          : 'pageTitlePatterns_summary_cantTell_templatedAcrossPages';

        const i18nParams = dupGroups.length
          ? {
              reasonCode,
              pagesAnalyzed: analyzable.length,
              duplicateGroups: dupGroups.length,
              exampleTitle
            }
          : {
              reasonCode,
              pagesAnalyzed: analyzable.length
            };

        const occBase = {
          selector: titleSelector,
          html: '',
          summary:
            'The set of page titles may not be descriptive enough to distinguish pages by topic or purpose.',
          hint: 'Ensure each page title is sufficiently descriptive and helps users distinguish pages (avoid identical or overly templated titles across many pages).',
          i18n: {
            summaryKey,
            hintKey: 'pageTitlePatterns_hint_cantTell',
            params: i18nParams
          },
          data: {
            details: {
              reasonCode,
              metrics: {
                pagesAnalyzed: analyzable.length,
                duplicateGroups: dupGroups.length,
                largestDuplicateGroupSize: dupGroups.length
                  ? Math.max(...dupGroups.map((g) => g.urls.length))
                  : 0,
                sharedPrefix: prefixLen >= 12 ? sharedPrefix.trim() : '',
                sharedSuffix: suffixLen >= 12 ? sharedSuffix.trim() : ''
              },
              refs: {
                exampleDuplicateTitles: dupGroups.slice(0, 3).map((g) => ({
                  title: g.title,
                  urls: g.urls.slice(0, 5)
                }))
              }
            },
            visibilityFilter: { targetSet: 'acc', accEligible: null, reasons: [] }
          }
        };

        if (titleEl && helpers && typeof helpers.reportOccurrence === 'function') {
          occurrences.push(helpers.reportOccurrence(titleEl, occBase));
        } else {
          // No node available: keep deterministic fallback snippet (no helper calls).
          occurrences.push({
            ...occBase,
            html:
              titleEl && dom.outerHTML(titleEl)
                ? String(dom.outerHTML(titleEl)).slice(0, 2000)
                : '<title>(unknown)</title>'
          });
        }

        // Cross-page analysis is authoritative when present; do not also run single-page heuristics.
        return {
          ruleId: rule.ruleId,
          outcome: 'cantTell',
          severity: rule.defaultSeverity || 'moderate',
          occurrences
        };
      }

      // No cross-page signal: the page's own title is still for a person to
      // judge, below.
    }

    // Not enough analyzable pages -> notApplicable for cross-page patterns, fall back to single-page logic.
  }

  // If there's no title (or empty), defer to the hard-fail rule.
  if (!titleEl || titleText.length === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  const GENERIC_TITLES = {
    en: new Set(['home', 'homepage', 'welcome', 'untitled', 'page', 'document']),
    de: new Set(['startseite', 'willkommen', 'unbenannt', 'ohne titel', 'seite', 'dokument']),
    es: new Set([
      'inicio',
      'página de inicio',
      'bienvenido',
      'bienvenida',
      'sin título',
      'página',
      'documento'
    ]),
    fr: new Set(['accueil', "page d'accueil", 'bienvenue', 'sans titre', 'page', 'document']),
    ja: new Set(['ホーム', 'トップページ', 'トップ', 'ようこそ', '無題', 'ページ', 'ドキュメント'])
  };

  // The page-specific half of "Brand | Home" in languages other than
  // English. English keeps its word-boundary patterns below.
  const TEMPLATE_TOKENS = {
    de: ['startseite', 'willkommen'],
    es: ['inicio', 'página de inicio', 'bienvenido', 'bienvenida'],
    fr: ['accueil', "page d'accueil", 'bienvenue'],
    ja: ['ホーム', 'トップページ', 'トップ', 'ようこそ']
  };

  const htmlEl = dom.documentElement(document);
  const pageLang =
    htmlEl && dom.get(htmlEl, 'getAttribute') && dom.getAttribute(htmlEl, 'lang')
      ? dom.getAttribute(htmlEl, 'lang').trim().split('-')[0].toLowerCase()
      : '';
  const titleNorm = titleLc.normalize('NFKC').replace(/[\u2018\u2019]/g, "'");

  // Chinese, Japanese and Korean characters each carry roughly a word, so
  // they count double: 「お問い合わせ」 is a full title in six characters.
  function effectiveLength(s) {
    let n = 0;
    for (const ch of s)
      n += /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff]/.test(ch) ? 2 : 1;
    return n;
  }

  // The default titles an editor, a starter template or a CMS gives a page
  // that nobody named, in the five languages the engine ships, read as
  // generic whatever the page's language: a German "Ohne Titel" on a page
  // marked lang="en" is still a default (round 10, S10-8).
  const DEFAULT_TITLES = new Set([
    // en
    'untitled',
    'untitled document',
    'untitled page',
    'document',
    'new page',
    'new document',
    'page title',
    'site title',
    'your title here',
    'react app',
    'vite app',
    'vite + react',
    'vite + react + ts',
    'vite + vue',
    'vite + vue + ts',
    'my wordpress website',
    'my wordpress blog',
    'just another wordpress site',
    'sample page',
    // es
    'sin título',
    'sin titulo',
    'documento sin título',
    'página sin título',
    'documento',
    'nueva página',
    'nuevo documento',
    'otro sitio realizado con wordpress',
    'página de ejemplo',
    // de
    'ohne titel',
    'unbenannt',
    'unbenanntes dokument',
    'unbenannte seite',
    'dokument',
    'neue seite',
    'neues dokument',
    'eine weitere wordpress-website',
    'beispiel-seite',
    // fr
    'sans titre',
    'document sans titre',
    'page sans titre',
    'nouvelle page',
    'nouveau document',
    'un site utilisant wordpress',
    "page d'exemple",
    // ja
    '無題',
    '無題のドキュメント',
    '無題のページ',
    'タイトルなし',
    'ドキュメント',
    '新しいページ',
    '新規ページ',
    'サンプルページ'
  ]);
  // A CMS's default site name, tagline or page title is generic as one part
  // of a title too: "Sample Page – Just another WordPress site", "Sample
  // Page – My Shop". WordPress names its sample page "Sample Page", and in
  // its Spanish, German, French and Japanese translations "Página de
  // ejemplo", "Beispiel-Seite", "Page d'exemple" and "サンプルページ"
  // (round 12, R12F-14; the translations are not verified against
  // translate.wordpress.org).
  const DEFAULT_TITLE_PARTS = new Set([
    'sample page',
    'página de ejemplo',
    'beispiel-seite',
    "page d'exemple",
    'サンプルページ',
    'my wordpress website',
    'my wordpress blog',
    'just another wordpress site',
    'otro sitio realizado con wordpress',
    'eine weitere wordpress-website',
    'un site utilisant wordpress'
  ]);
  const TITLE_SEPARATOR = /\s+[|\-—–·:]\s+|\s*[|—–·]\s*/;
  const titleParts = titleNorm.split(TITLE_SEPARATOR).filter(Boolean);

  // A placeholder a template or a script left in the title instead of the
  // page's name. Only clear cases count, and they lean fail:
  // - anywhere in the title: a double-brace token ("{{title}}"), a
  //   template literal of one JavaScript name or dotted path ("${title}",
  //   "${page.title}"), a WordPress SEO variable left unreplaced
  //   ("%%title%% %%sep%% %%sitename%%": any "%%word%%" token, round 12,
  //   R12F-14), or a format token ("%s", "%d");
  // - as the whole title or one part of it: a value never set
  //   ("undefined", "null", "NaN", "[object Object]"), a single-brace token
  //   ("{title}"), any template literal ("${...}") or a server tag
  //   ("<%= title %>");
  // - as the whole title: a bracketed name ("[title]"), which as one part
  //   of a title is often a real tag ("[Draft] - Acme").
  // A single-brace word or an odd template literal among other words ("{Fancy}
  // Brackets: a CSS guide", "Template literals ${...} explained") may be the
  // page's own subject, and is asked about as any other title is.
  const placeholderToken = (() => {
    const m =
      /\{\{[^{}]*\}\}|%%[A-Za-z_]\w*%%|\$\{\s*[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\s*\}|(?:^|[^%\w])(%[sd])(?![\w])/.exec(
        titleText
      );
    if (m) return m[1] || m[0];
    const whole = titleText.trim();
    if (/^\[[A-Za-z_][\w.-]*\]$/.test(whole)) return whole;
    const raw = titleText
      .split(TITLE_SEPARATOR)
      .map((part) => part.trim())
      .filter(Boolean);
    return (
      raw.find(
        (part) =>
          part === 'undefined' ||
          part === 'null' ||
          part === 'NaN' ||
          /^\[object [A-Za-z]+\]$/.test(part) ||
          /^\{[A-Za-z_][\w.-]*\}$/.test(part) ||
          /^\$\{[^{}]*\}$/.test(part) ||
          /^<%=?[^%]*%>$/.test(part)
      ) || ''
    );
  })();

  // Conservative signals:
  // - very short title (likely non-descriptive)
  // - title is one of a small set of generic titles
  const isVeryShort = titleText.length > 0 && effectiveLength(titleText) < 8;
  const isGeneric =
    GENERIC_TITLES.en.has(titleNorm) ||
    DEFAULT_TITLES.has(titleNorm) ||
    titleParts.some((part) => DEFAULT_TITLE_PARTS.has(part)) ||
    !!(
      pageLang &&
      Object.prototype.hasOwnProperty.call(GENERIC_TITLES, pageLang) &&
      GENERIC_TITLES[pageLang].has(titleNorm)
    );

  function isLocalTemplate(title) {
    const tokens = Object.prototype.hasOwnProperty.call(TEMPLATE_TOKENS, pageLang)
      ? TEMPLATE_TOKENS[pageLang]
      : null;
    if (!tokens) return false;
    const parts = title.split(/\s*(?:\||-|—|:)\s*/).filter(Boolean);
    if (parts.length < 2) return false;
    return tokens.includes(parts[0]) || tokens.includes(parts[parts.length - 1]);
  }

  // Template-like: "Brand | Home" or "Home - Brand" where the page-specific part is a generic token.
  const templateLike =
    /\b(home|homepage|welcome)\b\s*(\||-|—|:)\s*.+/i.test(titleText) ||
    // The title's whitespace is collapsed to single spaces, so one character
    // before the separator is what ".+\s*" asked for, without trying every
    // start against the rest of a long title.
    /.(\||-|—|:) ?\b(home|homepage|welcome)\b/i.test(titleText) ||
    isLocalTemplate(titleNorm);

  // Whether a title describes its page is a judgment (WCAG 2.4.2): a title
  // with none of the signals is asked about too, so that the title's
  // presence (page-title-present) is all that is claimed of it.
  {
    const reasonCode = placeholderToken
      ? 'placeholderTitle'
      : isGeneric
        ? 'genericTitle'
        : isVeryShort
          ? 'veryShortTitle'
          : templateLike
            ? 'templateLikeTitle'
            : 'titleReview';

    const summaryKey =
      reasonCode === 'placeholderTitle'
        ? 'pageTitlePatterns_summary_cantTell_placeholder'
        : reasonCode === 'genericTitle'
          ? 'pageTitlePatterns_summary_cantTell_generic'
          : reasonCode === 'veryShortTitle'
            ? 'pageTitlePatterns_summary_cantTell_veryShort'
            : reasonCode === 'templateLikeTitle'
              ? 'pageTitlePatterns_summary_cantTell_templateLike'
              : 'pageTitlePatterns_summary_cantTell_review';
    const review = reasonCode === 'titleReview';
    const shownTitle = titleText.length > 80 ? `${titleText.slice(0, 79)}…` : titleText;
    // The generic word of a templated title, as written: "Home" in "Acme | Home".
    const templateWord = (() => {
      if (reasonCode !== 'templateLikeTitle') return '';
      let m = /\b(home|homepage|welcome)\b\s*(?:\||-|—|:)\s*./i.exec(titleText);
      if (m) return m[1];
      m = /.(?:\||-|—|:) ?\b(home|homepage|welcome)\b/i.exec(titleText);
      if (m) return m[1];
      const tokens = Object.prototype.hasOwnProperty.call(TEMPLATE_TOKENS, pageLang)
        ? TEMPLATE_TOKENS[pageLang]
        : [];
      const parts = titleText.split(/\s*(?:\||-|—|:)\s*/).filter(Boolean);
      const normPart = (x) =>
        x
          .toLowerCase()
          .normalize('NFKC')
          .replace(/[\u2018\u2019]/g, "'");
      if (parts.length < 2) return '';
      if (tokens.includes(normPart(parts[0]))) return parts[0];
      const last = parts[parts.length - 1];
      return tokens.includes(normPart(last)) ? last : '';
    })();
    const occBase = {
      selector: titleSelector,
      html: '',
      summary:
        reasonCode === 'placeholderTitle'
          ? `The page title “${shownTitle}” holds “${placeholderToken}”, a placeholder or a value a script left unset, and may not say what the page is about.`
          : reasonCode === 'genericTitle'
            ? `The page title “${shownTitle}” is generic and may not say what the page is about.`
            : reasonCode === 'veryShortTitle'
              ? `The page title “${shownTitle}” is very short and may not say what the page is about.`
              : reasonCode === 'templateLikeTitle' && templateWord
                ? `The page title “${shownTitle}” pairs a site name with the generic word “${templateWord}”, and may not say what the page is about.`
                : `Check that the page title, “${shownTitle}”, says what the page is about.`,
      hint: "Check that the title says what the page is about or what it is for, and sets it apart from the site's other pages.",
      i18n: {
        summaryKey:
          reasonCode === 'templateLikeTitle' && !templateWord
            ? 'pageTitlePatterns_summary_cantTell_review'
            : summaryKey,
        hintKey: 'pageTitlePatterns_hint_cantTell',
        params: {
          titleText: shownTitle,
          ...(templateWord ? { word: templateWord } : {}),
          ...(placeholderToken ? { token: placeholderToken } : {})
        }
      },
      ...(placeholderToken
        ? {
            lean: {
              toward: 'fail',
              why: 'The title holds a template placeholder or a value a script left unset, not words about the page.',
              signals: [{ signal: 'placeholder-token', value: placeholderToken }],
              i18n: { whyKey: 'pageTitlePatterns_lean_why_placeholder' }
            }
          }
        : {}),
      data: {
        details: {
          reasonCode,
          titleText,
          ...(placeholderToken ? { placeholderToken } : {})
        },
        visibilityFilter: { targetSet: 'acc', accEligible: null, reasons: [] }
      }
    };

    if (titleEl && helpers && typeof helpers.reportOccurrence === 'function') {
      occurrences.push(helpers.reportOccurrence(titleEl, occBase));
    } else {
      occurrences.push({
        ...occBase,
        html:
          titleEl && dom.outerHTML(titleEl)
            ? String(dom.outerHTML(titleEl)).slice(0, 2000)
            : '<title>(unknown)</title>'
      });
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  if (occurrences.length) {
    // Patterns are review signals: cantTell rather than fail.
    return {
      ruleId: rule.ruleId,
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }

  return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage, applicability };
