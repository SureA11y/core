/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check valid-lang
 * @atomic true
 * @summary Any element's lang attribute must be a syntactically valid language tag
 * @standard WCAG 2.2
 * @sc 3.1.2
 * @applicability
 *   Applies to any element other than the root <html> with a non-empty
 *   lang attribute AND at least some non-whitespace "governed text" that
 *   actually inherits its language from that element, per ACT de46e4:
 *   - Descendant text/alt is governed by the nearest lang-carrying
 *     ancestor only, a nested descendant with its own non-empty lang
 *     re-scopes everything inside it, so that subtree no longer counts
 *     toward the outer element's applicability (it counts toward the
 *     nested element's own, if that one is also being evaluated).
 *   - A non-empty alt attribute on img/area/input[type=image] counts as
 *     governed text, the same as a text node.
 *   - Text (or alt) that CSS keeps out of the render tree (display:none,
 *     the hidden attribute, ...) does not count. An <area> is drawn by the
 *     image that uses its map, so its own display and its map's don't
 *     keep its alt out. aria-hidden and
 *     offscreen positioning do NOT exempt text, per ACT's own failed
 *     examples for both, only actual non-rendering does.
 * @expectation
 *   The primary language subtag of the lang value (the part before the
 *   first hyphen) is a registered language subtag, as ACT de46e4 requires.
 *   WCAG 3.1.2 (Language of Parts)
 *   requires that when a passage's language differs from the page's
 *   default, it is identified programmatically. A tag whose primary subtag
 *   is unknown fails to identify a real language at all; a malformed later
 *   subtag (lang="en-US_x") still identifies English and passes here, since
 *   it is a markup validity error rather than a missing language.
 * @reports
 *   - `reasonCode`: `DEFAULT_LANG_INVALID` when no ancestor (through
 *     shadow hosts, <html> included) has a non-empty lang, so this one
 *     sets the language its text starts from, as `<body lang>` does on a
 *     page whose <html> has none; `ELEMENT_LANG_INVALID` when it changes
 *     an inherited language. Both fail 3.1.2, as ACT de46e4 does.
 *   - `value`: the lang attribute's value, with surrounding whitespace
 *     removed.
 * @reason-codes
 *   - `DEFAULT_LANG_INVALID` (fail): an element that sets the starting
 *     language of its text, with no lang above it, has a lang whose primary
 *     subtag is not a registered language subtag.
 *     Basis: WCAG 3.1.2; ACT de46e4; HTML lang attribute (MUST); BCP 47.
 *   - `ELEMENT_LANG_INVALID` (fail): an element that changes the inherited
 *     language has a lang whose primary subtag is not a registered language
 *     subtag.
 *     Basis: WCAG 3.1.2; ACT de46e4; H58; HTML lang attribute (MUST); BCP 47.
 * @implementation-notes
 * - Distinct, atomic decision from html-lang-attr-present (that
 *   rule covers the root <html> element only, for SC 3.1.1); this rule
 *   covers every other element, for SC 3.1.2.
 * - Same primary-subtag check as html-lang-attr-present: the shared
 *   helper checks the subtag's shape and that the IANA Language Subtag
 *   Registry lists it, so unregistered tags such as "xx-ZZ" or "eng" fail;
 *   the private-use range qaa to qtz, which the registry lists as one entry,
 *   passes, as ACT de46e4 counts it. Later subtags (region, script,
 *   variants) are not checked.
 * - A well-formed primary subtag that names no language ("eng") is
 *   said to name no known language, not to be malformed; both keep the
 *   reason code ELEMENT_LANG_INVALID.
 * - Its list of codes is a setting (`settings` below): a variant for a
 *   standard that accepts any ISO 639 code sets `codes: 'iso639'`, and the
 *   three-letter ISO 639-2 and 639-3 codes the registry leaves out (eng,
 *   fra, fre, ger…) then pass
 *   (helpers.isIso639LanguageCode). Without settings it is WCAG's, as ACT
 *   de46e4 reads it.
 */

const id = 'valid-lang';

const meta = {
  title: 'Element lang attribute must be syntactically valid',
  description:
    'Checks that any element (other than the root <html>) with a non-empty lang attribute uses a syntactically valid language tag.',
  i18n: {
    titleKey: 'validLang_title',
    descriptionKey: 'validLang_description'
  },
  helpUrl: null,
  tags: ['wcag2aa', 'wcag312', 'structure', 'language', 'atomic', 'automatic'],
  wcagSc: ['3.1.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '3.1.2',
      title: 'Language of Parts',
      conformanceLevel: 'AA'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'invalidLanguage',
      when: 'An element below html has a lang whose primary subtag is not an accepted language code.',
      why: 'The text it covers is read in the surrounding or default language and may be mispronounced, while the rest of the page is unaffected and context usually carries it.',
      i18n: {
        whenKey: 'validLang_severity_invalidLanguage_when',
        whyKey: 'validLang_severity_invalidLanguage_why'
      }
    }
  ],
  category: 'understandable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '3.1.2': ['element-lang-valid'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  // Shape alone accepts unregistered tags such as "eng" and "em-US", so the
  // primary subtag is checked against the IANA registry via the shared helper,
  // or against every ISO 639 code when a variant sets codes: 'iso639'
  // (`settings` below). Only the primary subtag is judged (see @expectation).
  const cfg = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
  const codes = cfg.codes === 'iso639' ? 'iso639' : 'registry';
  const BCP47_RE = /^[a-zA-Z]{2,3}$/;
  const isValidTag =
    typeof helpers.isValidLanguageTag === 'function'
      ? (v) => helpers.isValidLanguageTag(v, { codes })
      : (v) => BCP47_RE.test(String(v || ''));

  function isDomVisible(node) {
    if (!node) return false;
    if (helpers.isDomVisibleEligible)
      return !!helpers.isDomVisibleEligible(node, ctx, { targetSet: 'dom' }).eligible;
    if (helpers.getEligibilityInfo)
      return !!helpers.getEligibilityInfo(node, ctx, { targetSet: 'dom' }).eligible;
    return true;
  }

  function hasOwnNonEmptyLang(node) {
    try {
      const v = dom.get(node, 'getAttribute') ? dom.getAttribute(node, 'lang') : null;
      return v != null && v.trim() !== '';
    } catch {
      return false;
    }
  }

  function isAltBearing(node) {
    const tag = (dom.tagName(node) || '').toLowerCase();
    if (tag === 'img' || tag === 'area') return true;
    if (tag !== 'input') return false;
    try {
      return (dom.getAttribute(node, 'type') || '').toLowerCase() === 'image';
    } catch {
      return false;
    }
  }

  // "Governed text": non-whitespace text (or alt) that inherits its
  // language from `root`, per ACT de46e4, see @applicability above. Walks
  // the flat subtree, stopping at any descendant carrying its own non-empty
  // lang (that subtree governs itself, not `root`), and treating
  // display:none/hidden content as absent. Bails out as soon as any
  // qualifying text is found; a node-visit budget guards pathological
  // markup the same way other subtree walks in this engine do.
  const MAX_VISITS = 5000;
  function hasGovernedText(root) {
    let found = false;
    let visits = 0;

    // areasOnly: inside a <map> that is not rendered, whose areas still are
    // (the image using the map draws them, whatever the map's display), so
    // only an area's alt counts there.
    function walk(node, isRoot, areasOnly) {
      if (found || visits++ > MAX_VISITS) return;
      if (!node || dom.nodeType(node) !== 1) return;
      if (!isRoot && hasOwnNonEmptyLang(node)) return; // re-scoped to itself

      if (isAltBearing(node)) {
        if (areasOnly && (dom.tagName(node) || '').toLowerCase() !== 'area') return;
        const alt = dom.get(node, 'getAttribute') ? dom.getAttribute(node, 'alt') : null;
        if (alt != null && alt.trim() !== '' && isDomVisible(node)) found = true;
        return; // alt-bearing elements have no other text to walk into
      }

      if (!isDomVisible(node)) {
        if ((dom.tagName(node) || '').toLowerCase() !== 'map') return;
        areasOnly = true;
      }

      // The flat tree, as the page renders it (helpers.flatChildNodes): a
      // host's shadow content, slotted nodes in place, and no light-DOM
      // children a shadow root without a slot never renders.
      const kids = helpers.flatChildNodes
        ? helpers.flatChildNodes(node)
        : dom.childNodes(node)
          ? [...dom.childNodes(node)]
          : [];
      for (const kid of kids) {
        if (found) return;
        if (dom.nodeType(kid) === 3) {
          if (!areasOnly && String(dom.nodeValue(kid) || '').trim()) {
            found = true;
            return;
          }
        } else if (dom.nodeType(kid) === 1) {
          walk(kid, false, areasOnly);
        }
      }
    }

    walk(root, true, false);
    return found;
  }

  // True when no ancestor, up through shadow hosts and <html>, carries a
  // non-empty lang: this element's lang then sets the language its text
  // starts from rather than changing it, as on <body> of a page whose <html>
  // has none.
  function setsDefaultLanguage(el) {
    let n = dom.parentNode(el) || dom.host(el) || null;
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (let steps = 0; n && steps < 100000; steps++) {
      if (dom.nodeType(n) === 1 && hasOwnNonEmptyLang(n)) return false;
      n = dom.parentNode(n) || dom.host(n) || null;
    }
    return true;
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('[lang]')
    : helpers.queryAll('[lang]');

  const occurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    if (dom.tagName(el) && dom.tagName(el).toLowerCase() === 'html') continue;

    const rawAttr = dom.getAttribute(el, 'lang');
    if (rawAttr === null || rawAttr === '') continue; // ACT de46e4: empty is out of scope

    // The rule applies only where text actually inherits the language from
    // THIS element specifically, not merely where the subtree has any text
    // at all, which could all belong to a nested element's own (possibly
    // valid) lang instead. See hasGovernedText's doc comment.
    if (!hasGovernedText(el)) continue;

    applicableCount += 1;

    // A whitespace-only value is in scope and has no primary language tag.
    const raw = String(rawAttr).trim();
    const subtag = raw.split('-')[0];
    if (isValidTag(subtag)) continue;

    const tag = dom.tagName(el).toLowerCase();
    // A primary subtag of 2 to 8 letters is well formed (BCP 47); it fails
    // because it names no language ("eng"), which the message says rather
    // than calling it malformed.
    const wellFormed = /^[a-zA-Z]{2,8}$/.test(subtag);
    const setsDefault = setsDefaultLanguage(el);

    // An almost-right value (en_US, jp, eng): the hint gives the tag it was
    // meant to be (helpers.langTagFix).
    const fix = typeof helpers.langTagFix === 'function' ? helpers.langTagFix(raw) : null;
    // Page text quoted cut to 120 characters (helpers.quoteText): a 200 KB
    // value was copied whole into the summary, its parameters and details.
    const shownValue = helpers.quoteText(raw);
    const shownSubtag = helpers.quoteText(subtag);
    const fixHints = {
      underscore: `Language tags use a hyphen, not an underscore: lang="${fix && fix.suggestion}".`,
      country: `"${shownSubtag}" is a country code, not a language code: for the language, use lang="${fix && fix.suggestion}".`,
      alpha3: `"${shownSubtag}" is a three-letter ISO 639-2 code; a lang attribute uses the two-letter code for that language: lang="${fix && fix.suggestion}".`
    };
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: wellFormed
          ? `This lang attribute value ("${shownValue}") is well formed, but "${shownSubtag}" names no known language (it is not in the IANA Language Subtag Registry).`
          : `This lang value ("${shownValue}") is not a valid language tag.`,
        hint: fix ? fixHints[fix.kind] : 'Use a valid language tag, such as "fr" or "es-MX".',
        i18n: {
          summaryKey: wellFormed ? 'validLang_summary_unknown' : 'validLang_summary_fail',
          hintKey: fix ? `validLang_hint_fail_${fix.kind}` : 'validLang_hint_fail',
          params: {
            element: tag,
            value: shownValue,
            subtag: shownSubtag,
            ...(fix ? { suggestion: fix.suggestion } : {})
          }
        },
        data: {
          details: {
            reasonCode: setsDefault ? 'DEFAULT_LANG_INVALID' : 'ELEMENT_LANG_INVALID',
            element: tag,
            value: shownValue,
            ...(fix ? { suggestion: fix.suggestion, fixKind: fix.kind } : {})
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
      outcome: 'fail',
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

// The list of codes a variant may change (docs/RULE_AUTHORING.md, "Rule
// variants"), with WCAG's, the IANA registry ACT de46e4 checks, as default.
const settings = { codes: 'registry' };

// What each setting changes, for the catalog and docs/RULE_SETTINGS.md.
const settingsInfo = {
  codes: {
    values: ['registry', 'iso639'],
    description:
      'The codes a primary language subtag is checked against: registry, the IANA Language Subtag Registry, which lists a three-letter code only for a language with no two-letter one; or iso639, any ISO 639 code, which also accepts the three-letter ISO 639-2 and 639-3 codes of languages that have a two-letter one (eng, fra, fre, ger). Both accept the qaa to qtz range reserved for private use, which the registry lists.',
    basis:
      'BCP 47 and ACT de46e4 (registry); standards that accept any ISO 639 code, such as RGAA 4.1.2, glossary "Code de langue" (iso639)'
  }
};

module.exports = { id, meta, runInPage, settings, settingsInfo };
