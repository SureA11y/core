/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check autocomplete-valid
 * @atomic true
 * @summary A non-empty autocomplete attribute must follow the WHATWG autofill grammar
 * @standard WCAG 2.2
 * @sc 1.3.5
 * @applicability
 *   Applies to form controls (input, select, textarea) with a non-empty
 *   autocomplete attribute. Disabled controls (the disabled attribute,
 *   including a control disabled by a disabled fieldset ancestor, or
 *   aria-disabled="true") and input types with a fixed value are exempt,
 *   as in ACT 73f2c2. So, as there, is a field that is neither visible nor
 *   in the accessibility tree, such as a honeypot field a form hides from
 *   people to catch bots: out of the accessibility tree (aria-hidden, and
 *   not in the tab order) and not visible (not rendered; transparent,
 *   clipped away or screen-reader-only, itself or by an ancestor; or
 *   positioned far off the page).
 * @expectation
 *   The value is "on"/"off" alone, or a well-formed autofill detail
 *   token list: an optional "section-*" token, then an optional
 *   "shipping"/"billing" token, then an optional contact-modality token
 *   (home/work/mobile/fax/pager), then exactly one recognized
 *   field-name token (name, email, street-address, cc-number, tel, ...),
 *   optionally followed by "webauthn". A malformed value means the field
 *   is not reliably identified for assistive technology that relies on
 *   autocomplete to describe the expected input purpose.
 * @reports
 *   - `value`: the autocomplete value as written, trimmed.
 * @reason-codes
 *   - `AUTOCOMPLETE_VALUE_INVALID` (fail): the autocomplete value is neither
 *     "on"/"off" nor a well-formed list of autofill tokens, so the field's
 *     input purpose is not identified.
 *     Basis: WCAG 1.3.5; HTML autocomplete (MUST); H98; F107; ACT 73f2c2.
 * @implementation-notes
 * - Implements the structural shape of the WHATWG autofill grammar
 *   (section/mode/contact-modality prefixes + one field-name token, in
 *   order) with the fixed field-name vocabulary from the HTML Standard,
 *   rather than validating every field-specific constraint (e.g. which
 *   contact-modality tokens are legal for which field names), matches
 *   this engine's established "scoped" precedent (see aria-helpers.js)
 *   for keeping high-confidence fail without reimplementing the entire
 *   spec.
 * - A field name that does not suit its control (bday-day on type=tel)
 *   passes: browsers still derive the purpose from it, and ACT 73f2c2
 *   leaves contextual appropriateness out of scope.
 */

const id = 'autocomplete-valid';

const meta = {
  title: 'autocomplete attribute must be a valid autofill value',
  description:
    'Checks that a non-empty autocomplete attribute is "on"/"off" or a well-formed autofill detail token list.',
  i18n: {
    titleKey: 'autocompleteValid_title',
    descriptionKey: 'autocompleteValid_description'
  },
  helpUrl: null,
  tags: ['wcag21aa', 'wcag135', 'forms', 'atomic', 'automatic'],
  wcagSc: ['1.3.5'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '1.3.5',
      title: 'Identify Input Purpose',
      conformanceLevel: 'AA'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'purposeUnknown',
      when: "A field's autocomplete value is not on, off or a valid list of autofill tokens.",
      why: "The browser can't fill the field in or tell what it asks for, so a person who relies on autofill must type it all, which takes more effort but stays possible.",
      i18n: {
        whenKey: 'autocompleteValid_severity_purposeUnknown_when',
        whyKey: 'autocompleteValid_severity_purposeUnknown_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '1.3.5': ['autocomplete-valid'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  // Declared inside runInPage, see scripts/build-core.js header
  // ("runInPage MUST be self-contained").
  const FIELD_NAMES = new Set([
    'name',
    'honorific-prefix',
    'given-name',
    'additional-name',
    'family-name',
    'honorific-suffix',
    'nickname',
    'username',
    'new-password',
    'current-password',
    'one-time-code',
    'organization-title',
    'organization',
    'street-address',
    'address-line1',
    'address-line2',
    'address-line3',
    'address-level4',
    'address-level3',
    'address-level2',
    'address-level1',
    'country',
    'country-name',
    'postal-code',
    'cc-name',
    'cc-given-name',
    'cc-additional-name',
    'cc-family-name',
    'cc-number',
    'cc-exp',
    'cc-exp-month',
    'cc-exp-year',
    'cc-csc',
    'cc-type',
    'transaction-currency',
    'transaction-amount',
    'language',
    'bday',
    'bday-day',
    'bday-month',
    'bday-year',
    'sex',
    'tel',
    'tel-country-code',
    'tel-national',
    'tel-area-code',
    'tel-local',
    'tel-local-prefix',
    'tel-local-suffix',
    'tel-extension',
    'email',
    'impp',
    'url',
    'photo'
  ]);
  const CONTACT_MODALITY = new Set(['home', 'work', 'mobile', 'fax', 'pager']);

  // HTML splits the value on ASCII whitespace only: a no-break space is part
  // of a token, so "email\u00a0" is no field name.
  const ASCII_WS = /[\t\n\f\r ]+/;
  // Trims ASCII whitespace by stepping in from each end: the regex
  // /^[ws]+|[ws]+$/g retries a run of spaces from every position in it,
  // which took seconds on a long value.
  const ASCII_WS_CHARS = '\t\n\f\r ';
  const trimAsciiWs = (s) => {
    let start = 0;
    let end = s.length;
    while (start < end && ASCII_WS_CHARS.includes(s[start])) start++;
    while (end > start && ASCII_WS_CHARS.includes(s[end - 1])) end--;
    return s.slice(start, end);
  };
  const tokensOf = (raw) => trimAsciiWs(String(raw)).toLowerCase().split(ASCII_WS).filter(Boolean);

  // True when the value is a well-formed autofill detail token list.
  function isValidAutocomplete(raw) {
    const tokens = tokensOf(raw);
    if (!tokens.length) return false;

    let i = 0;
    // "A token whose first eight characters are an ASCII case-insensitive
    // match for the string "section-"": "section-" alone is one.
    if (tokens[i] && tokens[i].startsWith('section-')) i += 1;
    if (tokens[i] === 'shipping' || tokens[i] === 'billing') i += 1;
    // A contact modality token is only allowed when the field that follows is
    // a contact field, so "work photo" is invalid while "work email" is not.
    if (CONTACT_MODALITY.has(tokens[i])) {
      const next = tokens[i + 1];
      const isContactField =
        next === 'email' || next === 'impp' || next === 'tel' || (next || '').startsWith('tel-');
      if (!isContactField) return false;
      i += 1;
    }

    let end = tokens.length;
    if (tokens[end - 1] === 'webauthn') end -= 1;

    const remaining = tokens.slice(i, end);
    if (remaining.length !== 1) return false;
    return FIELD_NAMES.has(remaining[0]);
  }

  // What is wrong with an invalid value, so the hint can name it: a token
  // that is no autofill token (with the field name one or two letters from
  // it, as a typo), a contact modality before a field that is no contact
  // field, or known tokens in an order or number autofill doesn't take.
  function editDistance(a, b) {
    let prev = [];
    for (let j = 0; j <= b.length; j++) prev.push(j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(
          prev[j] + 1,
          cur[j - 1] + 1,
          prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
      prev = cur;
    }
    return prev[b.length];
  }
  function diagnose(raw) {
    const tokens = tokensOf(raw);
    const known = (t) =>
      FIELD_NAMES.has(t) ||
      t.startsWith('section-') ||
      t === 'shipping' ||
      t === 'billing' ||
      t === 'webauthn' ||
      CONTACT_MODALITY.has(t);
    const unknown = tokens.find((t) => !known(t));
    if (unknown) {
      let suggestion = '';
      let best = 3;
      for (const name of FIELD_NAMES) {
        if (Math.abs(name.length - unknown.length) >= best) continue;
        const d = editDistance(unknown, name);
        if (d < best) {
          best = d;
          suggestion = name;
        }
      }
      return {
        kind: suggestion ? 'unknownToken_suggestion' : 'unknownToken',
        token: unknown,
        suggestion
      };
    }
    const at = tokens.findIndex((t) => CONTACT_MODALITY.has(t));
    if (at >= 0) {
      const next = tokens[at + 1] || '';
      const isContactField =
        next === 'email' || next === 'impp' || next === 'tel' || next.startsWith('tel-');
      if (!isContactField) return { kind: 'modality', token: tokens[at], field: next };
    }
    return { kind: 'order' };
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('input, select, textarea')
    : helpers.queryAll('input, select, textarea');

  const occurrences = [];
  let applicableCount = 0;

  // ACT 73f2c2 exempts controls where the attribute cannot describe an input
  // purpose: the on/off toggle, disabled controls, input types with a fixed
  // value, and controls that take no input.
  const FIXED_VALUE_TYPES = new Set([
    'button',
    'checkbox',
    'file',
    'image',
    'radio',
    'reset',
    'submit'
  ]);

  function isExempt(el) {
    const tag = String(dom.tagName(el) || '').toLowerCase();
    if (tag === 'input') {
      const type = String(dom.getAttribute(el, 'type') || 'text').toLowerCase();
      if (FIXED_VALUE_TYPES.has(type)) return true;
    }
    if (dom.get(el, 'hasAttribute') && dom.hasAttribute(el, 'disabled')) return true;
    // A control inside a disabled fieldset (outside its first legend) is
    // disabled too.
    try {
      if (dom.get(el, 'matches') && dom.matches(el, ':disabled')) return true;
    } catch {
      /* selector unsupported */
    }
    if (String(dom.getAttribute(el, 'aria-disabled') || '').toLowerCase() === 'true') return true;
    return false;
  }

  // ACT 73f2c2 leaves out a field that is neither visible nor in the
  // accessibility tree: no one meets it, as a honeypot field a form hides
  // from people to catch bots (aria-hidden, tabindex="-1", moved far off
  // the page). Out of the tree is read as every rule reads it
  // (helpers.isAccTreeEligible, which keeps an aria-hidden field that
  // takes a tab stop in it). Not visible is not rendered, or drawn where
  // nothing of it can be seen, on it or an ancestor: transparent, clipped
  // away, a screen-reader-only box (helpers.isVisuallyHidden), or
  // positioned far off the page (the offscreen hint), or, with layout, a
  // box wholly left of or above the page.
  const composedParent =
    typeof helpers.composedParent === 'function'
      ? helpers.composedParent
      : (n) => (n && dom.parentElement(n) ? dom.parentElement(n) : null);
  function seenByNoOne(el) {
    try {
      const tree = helpers.isAccTreeEligible(el, ctx);
      if (typeof tree === 'boolean' ? tree : tree && tree.eligible) return false;
      if (helpers.getFocusableInfo(el).tabbable) return false;
      if (!helpers.isDomVisibleEligible(el, ctx, { targetSet: 'dom' }).eligible) return true;
      let guard = 0;
      for (let a = el; a && dom.nodeType(a) === 1 && guard++ < 500; a = composedParent(a)) {
        if (helpers.isVisuallyHidden(a)) return true;
        const hints = (helpers.getVisibilityHintsInfo(a) || {}).hints || [];
        if (hints.indexOf('offscreen') !== -1) return true;
      }
      const docEl = dom.documentElement(dom.ownerDocument(el));
      const page = docEl ? dom.getBoundingClientRect(docEl) : null;
      if (page && (page.width > 0 || page.height > 0)) {
        const r = dom.getBoundingClientRect(el);
        if (r.right <= page.left || r.bottom <= page.top) return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    const raw = String(dom.getAttribute(el, 'autocomplete') || '');
    const value = trimAsciiWs(raw);
    const tokens = tokensOf(raw);
    if (!tokens.length) continue;

    if (tokens.length === 1 && (tokens[0] === 'on' || tokens[0] === 'off')) continue;
    if (isExempt(el)) continue;
    if (seenByNoOne(el)) continue;

    applicableCount += 1;

    if (isValidAutocomplete(raw)) continue;

    const tag = dom.tagName(el).toLowerCase();

    // Page text quoted cut to 120 characters (helpers.quoteText): a 200 KB
    // value was copied whole into the hint, its parameters and the details.
    const why = { ...diagnose(raw) };
    for (const k of ['token', 'field']) {
      if (typeof why[k] === 'string') why[k] = helpers.quoteText(why[k]);
    }
    const shownValue = helpers.quoteText(value);
    const hint = {
      unknownToken_suggestion: `"${why.token}" is not an autofill token. Did you mean "${why.suggestion}"?`,
      unknownToken: `"${why.token}" is not an autofill token. Use a field name such as "email", "tel" or "postal-code", after "shipping" or "billing" where it applies.`,
      modality: `"${why.token}" can come only before a contact field (email, tel, impp), not "${why.field}".`,
      order:
        'Its tokens are autofill tokens, but not in an order or number autofill accepts: an optional section-*, then shipping or billing, then home, work, mobile, fax or pager before a contact field, then one field name, then webauthn.'
    }[why.kind];

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: 'This autocomplete value is not one that browsers recognize for autofill.',
        hint,
        i18n: {
          summaryKey: 'autocompleteValid_summary_fail',
          hintKey: `autocompleteValid_hint_fail_${why.kind}`,
          params: {
            element: tag,
            value: shownValue,
            token: why.token || '',
            suggestion: why.suggestion || '',
            field: why.field || ''
          }
        },
        data: {
          details: {
            reasonCode: 'AUTOCOMPLETE_VALUE_INVALID',
            element: tag,
            value: shownValue,
            problem: why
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

module.exports = { id, meta, runInPage };
