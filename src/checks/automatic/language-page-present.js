/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check html-lang-attr-present
 * @atomic true
 * @summary The default language of the page must be programmatically declared
 * @standard WCAG 2.2
 * @sc 3.1.1
 *
 * @applicability
 *   Applies to HTML documents with a root <html> element.
 *   The rule evaluates the document element only and does not iterate over child nodes.
 *   Non-HTML documents or documents without a document element are not applicable.
 *   A document shown in a frame (an <iframe> or <frame> of another page) is
 *   not applicable: the page's language is the top document's.
 *
 * @expectation
 *   The <html> element has a lang attribute, or, in an XML document
 *   (XHTML served as application/xhtml+xml), an xml:lang attribute, which
 *   declares the language there as lang does in HTML.
 *   The lang attribute is not empty and its primary language subtag (the
 *   part before the first hyphen) is a registered language subtag, as ACT
 *   bf051a requires. A malformed later
 *   subtag (lang="fr-FR-!!") still identifies French, so it passes here;
 *   it is a markup validity error, not a missing language.
 *
 * @reports
 *   - `lang` (a language that is not valid): the `lang` attribute's value,
 *     as written.
 *
 * @outcomes
 *   Pass:
 *     The <html> element has a non-empty lang attribute whose primary subtag is valid.
 *
 *   Fail:
 *     The <html> element does not have a lang attribute.
 *     The <html> element has a lang attribute that is present but empty or whitespace.
 *     The <html> element has a lang attribute whose primary subtag is not a
 *     registered language subtag.
 *
 * @notes
 *   This rule does not verify that the declared language matches the actual language
 *   of the page content. Language correctness is out of scope for SC 3.1.1.
 *   Changes of language within the page are covered by SC 3.1.2.
 *
 * @reason-codes
 *   - `lang-missing` (fail): the <html> element has no lang attribute (nor,
 *     in an XML document, an xml:lang attribute), so the page's language is
 *     not declared.
 *     Basis: WCAG 3.1.1; ACT b5c3f8; H57; HTML lang attribute.
 *   - `lang-empty` (fail): the <html> element's lang attribute is empty or
 *     only whitespace, so it declares no language.
 *     Basis: WCAG 3.1.1; ACT b5c3f8; H57; HTML lang attribute.
 *   - `lang-invalid-bcp47` (fail): the primary subtag of the <html>
 *     element's lang attribute is not a registered language subtag.
 *     Basis: WCAG 3.1.1; ACT bf051a; H57; HTML lang attribute (MUST);
 *     BCP 47.
 */

const id = 'html-lang-attr-present';

const meta = {
  title: 'Page language is declared',
  description: 'Checks that the default language of the page is programmatically declared.',
  i18n: {
    titleKey: 'html_lang_attr_title',
    descriptionKey: 'html_lang_attr_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag311', 'structure', 'language', 'automatic', 'atomic'],
  wcagSc: ['3.1.1'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '3.1.1',
      title: 'Language of Page',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'noLanguage',
      when: 'The html element declares no language: no lang attribute, an empty one, or one whose primary subtag is not a registered language.',
      why: "Screen readers read the page in the user's default language, which mispronounces a page in any other, so a listener must switch the language by hand to follow it.",
      i18n: {
        whenKey: 'html_lang_attr_severity_noLanguage_when',
        whyKey: 'html_lang_attr_severity_noLanguage_why'
      }
    }
  ],
  category: 'understandable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '3.1.1': ['html-lang-attr-present']
    }
  }
};

// This check is inherently whole-document (does the PAGE have this
// property?), not evaluable per-subtree -- notApplicable when contextSelector
// scoped this run narrower than the whole document, or when
// engineOptions.fragment:true was set (see helpers.isWholeDocumentScope).
// A document shown in a frame is no page of its own: the page's language is
// the top document's, and the frame is named by its <iframe>
// (iframe-name-present), so it is notApplicable there too.
function applicability(ctx) {
  const { helpers } = ctx;
  if (helpers.isTopLevelDocument && !helpers.isTopLevelDocument()) return false;
  return helpers.isWholeDocumentScope ? helpers.isWholeDocumentScope() : true;
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, rule, helpers } = ctx;
  const html = document && dom.documentElement(document);

  const tag = html && dom.tagName(html) ? String(dom.tagName(html)).toLowerCase() : '';
  if (!html || tag !== 'html') {
    return {
      ruleId: rule.ruleId,
      outcome: 'notApplicable',
      severity: 'minor',
      occurrences: []
    };
  }

  const visibilityFilter = { targetSet: 'acc', accEligible: true, reasons: [] };

  function pushFail(summaryKey, hintKey, params, details) {
    const baseOccurrence = {
      summary: '',
      hint: '',
      i18n: {
        summaryKey,
        hintKey,
        params: params && typeof params === 'object' ? params : {}
      },
      data: {
        visibilityFilter,
        details: details && typeof details === 'object' ? details : {}
      }
    };

    if (helpers && typeof helpers.reportOccurrence === 'function') {
      return [helpers.reportOccurrence(html, baseOccurrence)];
    }

    // Never compute selector/snippet in the rule.
    return [{ selector: '', html: '', ...baseOccurrence }];
  }

  // In an XML document (XHTML served as application/xhtml+xml), xml:lang
  // declares the language as lang does in HTML, and wins over it (HTML,
  // "The lang and xml:lang attributes"): with no lang, it is the page's.
  // The HTML parser keeps it as a plain attribute that declares nothing.
  const isXmlDocument = (() => {
    try {
      const type = String(dom.get(document, 'contentType') || '').toLowerCase();
      return !!type && type !== 'text/html';
    } catch {
      return false;
    }
  })();
  const ownLang = dom.getAttribute(html, 'lang'); // null if missing
  const rawLang = ownLang === null && isXmlDocument ? dom.getAttribute(html, 'xml:lang') : ownLang;
  const lang = (rawLang || '').trim();

  if (rawLang === null) {
    // A language the markup has, but where it does not declare the page's:
    // xml:lang, which HTML ignores, or lang on <body>.
    const xmlLang = (dom.getAttribute(html, 'xml:lang') || '').trim();
    const body = dom.body(document);
    const bodyLang = body ? (dom.getAttribute(body, 'lang') || '').trim() : '';
    const hintKey = xmlLang
      ? 'html_lang_attr_hint_missing_xmlLang'
      : bodyLang
        ? 'html_lang_attr_hint_missing_bodyLang'
        : 'html_lang_attr_hint_missing_absent';
    return {
      ruleId: rule.ruleId,
      outcome: 'fail',
      severity: rule.defaultSeverity,
      occurrences: pushFail(
        'html_lang_attr_missing_absent',
        hintKey,
        xmlLang ? { xmlLang } : bodyLang ? { bodyLang } : {},
        {
          reasonCode: 'lang-missing',
          location: 'html',
          ...(xmlLang ? { xmlLang } : {}),
          ...(!xmlLang && bodyLang ? { bodyLang } : {})
        }
      )
    };
  }

  if (lang.length === 0) {
    return {
      ruleId: rule.ruleId,
      outcome: 'fail',
      severity: rule.defaultSeverity,
      occurrences: pushFail(
        'html_lang_attr_missing_empty',
        'html_lang_attr_hint_missing_empty',
        {},
        { reasonCode: 'lang-empty', location: 'html' }
      )
    };
  }

  // Only the primary subtag is judged (ACT bf051a); the shared helper checks
  // its shape and that the IANA registry lists it.
  const isValidTag =
    helpers && typeof helpers.isValidLanguageTag === 'function'
      ? helpers.isValidLanguageTag
      : (v) => /^[a-zA-Z]{2,3}$/.test(String(v || ''));
  if (!isValidTag(lang.split('-')[0])) {
    // An almost-right value (en_US, jp, eng): the hint gives the tag it was
    // meant to be (helpers.langTagFix).
    const fix =
      helpers && typeof helpers.langTagFix === 'function' ? helpers.langTagFix(lang) : null;
    return {
      ruleId: rule.ruleId,
      outcome: 'fail',
      severity: rule.defaultSeverity,
      occurrences: pushFail(
        'html_lang_attr_invalid',
        fix ? `html_lang_attr_hint_invalid_${fix.kind}` : 'html_lang_attr_hint_invalid',
        { lang, ...(fix ? { subtag: lang.split('-')[0], suggestion: fix.suggestion } : {}) },
        {
          reasonCode: 'lang-invalid-bcp47',
          lang,
          ...(fix ? { suggestion: fix.suggestion, fixKind: fix.kind } : {})
        }
      )
    };
  }

  return {
    ruleId: rule.ruleId,
    outcome: 'pass',
    severity: 'minor',
    occurrences: []
  };
}

module.exports = { id, meta, runInPage, applicability };
