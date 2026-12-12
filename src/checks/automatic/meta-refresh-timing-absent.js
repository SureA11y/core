/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check meta-refresh-timing-absent
 * @atomic true
 * @summary <meta http-equiv="refresh"> must not impose a delayed page refresh
 * @standard WCAG 2.2
 * @sc 2.2.1, 2.2.4, 3.2.5
 * @applicability
 *   Applies to the first <meta http-equiv="refresh"> element, in document
 *   order, whose content attribute has a parseable leading delay value.
 *   Per HTML's shared declarative refresh steps, a document only ever
 *   acts on its first valid meta refresh; any later one (valid or not)
 *   is inert markup a browser never processes, so it is not evaluated.
 * @expectation
 *   The delay is 0 (an immediate redirect, which users cannot be caught by
 *   mid-read), or exceeds 20 hours. Any other positive delay refreshes or
 *   redirects the page on a timer the user did not initiate and cannot
 *   pause, stop, or extend, which WCAG 2.2.1 (Timing Adjustable) requires
 *   be possible.
 * @reports
 *   - `delay`: the time before the page refreshes or redirects, in
 *     seconds. A failure is above 0 and at most 72000 (20 hours).
 * @reason-codes
 *   - `META_REFRESH_DELAYED` (fail): the page's meta refresh reloads or
 *     redirects it after a delay above 0 and at most 20 hours, which the
 *     user cannot turn off, adjust or extend.
 *     Basis: WCAG 2.2.1; WCAG 2.2.4; WCAG 3.2.5; ACT bc659a; F40; F41;
 *     HTML meta refresh.
 * @implementation-notes
 * - An unparseable content value (no leading numeric delay) is not
 *   flagged, this rule only reports a clearly-detected timed refresh,
 *   matching this engine's no-false-positives policy.
 * - WCAG 2.2.1 Exception 3 exempts time limits longer than 20 hours (the
 *   rationale being that a delay this long gives users enough real-world
 *   time to act, so "adjustable" ceases to be a meaningful requirement).
 *   A delay over 72000 seconds is therefore not flagged.
 * - A <meta> nested inside <noscript> is excluded, see
 *   meta-refresh-no-exceptions's header comment for why.
 */

const id = 'meta-refresh-timing-absent';

const meta = {
  title: 'Page must not use a timed meta refresh',
  description:
    'Checks that <meta http-equiv="refresh"> does not impose a positive delay of 20 hours or less.',
  i18n: {
    titleKey: 'metaRefreshTimingAbsent_title',
    descriptionKey: 'metaRefreshTimingAbsent_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag2aaa', 'wcag221', 'wcag224', 'wcag325', 'structure', 'atomic', 'automatic'],
  wcagSc: ['2.2.1', '2.2.4', '3.2.5'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.2.1',
      title: 'Timing Adjustable',
      conformanceLevel: 'A'
    },
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.2.4',
      title: 'Interruptions',
      conformanceLevel: 'AAA'
    },
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '3.2.5',
      title: 'Change on Request',
      conformanceLevel: 'AAA'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'timedChange',
      when: "The page reloads or redirects itself after a delay above 0 and at most 20 hours, which the user can't turn off, adjust or extend.",
      why: 'People who read slowly or use a screen reader lose their place, or the page, before they finish, and nothing on the page lets them stop it.',
      i18n: {
        whenKey: 'metaRefreshTimingAbsent_severity_timedChange_when',
        whyKey: 'metaRefreshTimingAbsent_severity_timedChange_why'
      }
    }
  ],
  category: 'operable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {
    facetsBySc: {
      '2.2.1': ['meta-refresh-timing-absent'],
      '2.2.4': ['meta-refresh-timing-absent'],
      '3.2.5': ['meta-refresh-timing-absent']
    }
  }
};

// This check is inherently whole-document (does the PAGE have this
// property?), not evaluable per-subtree -- notApplicable when contextSelector
// scoped this run narrower than the whole document, or when
// engineOptions.fragment:true was set (see helpers.isWholeDocumentScope).
function applicability(ctx) {
  return ctx.helpers.isWholeDocumentScope ? ctx.helpers.isWholeDocumentScope() : true;
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  // WCAG 2.2.1 Exception 3: time limits longer than 20 hours are exempt.
  const EXEMPT_DELAY_SECONDS = 20 * 60 * 60;

  const nodes = dom.get(document, 'querySelectorAll')
    ? dom.querySelectorAll(document, 'meta[http-equiv="refresh" i]')
    : [];

  const occurrences = [];
  let applicableCount = 0;

  // HTML's shared declarative refresh steps. Returns the delay in seconds, or
  // null when the value is not a valid refresh directive, in which case the
  // browser never refreshes and there is nothing to report. Rejects a leading
  // sign ("+72001"), a non-numeric time ("foo"), and a separator other than
  // "," or ";" ("0:1"). Only ASCII whitespace is skipped, so a leading
  // no-break space makes the value invalid. A time with no digits before its
  // dot (".5") is 0, and the digits and dots after the integer are ignored
  // ("5.5.5" is 5). The URL part is not parsed.
  function parseRefreshDelay(input) {
    const s = String(input == null ? '' : input);
    const isSpace = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\f' || c === '\r';
    const isDigit = (c) => c >= '0' && c <= '9';
    let i = 0;
    while (i < s.length && isSpace(s[i])) i++;
    let digits = '';
    while (i < s.length && isDigit(s[i])) digits += s[i++];
    if (!digits && s[i] !== '.') return null;
    const time = digits ? parseInt(digits, 10) : 0;
    while (i < s.length && (isDigit(s[i]) || s[i] === '.')) i++;
    if (i >= s.length) return time;
    if (s[i] === ';' || s[i] === ',' || isSpace(s[i])) return time;
    return null;
  }

  // The URL a refresh directive goes to, '' when it reloads the page itself:
  // after the time and its separator, an optional "url=" and an optional
  // quote, as HTML's declarative refresh steps read it. Cut at 100
  // characters for a message.
  function parseRefreshTarget(input) {
    const s = String(input == null ? '' : input);
    const m =
      /^[\t\n\f\r ]*[0-9.]*[\t\n\f\r ]*[;,]?[\t\n\f\r ]*(?:url[\t\n\f\r ]*=[\t\n\f\r ]*)?(.*)$/is.exec(
        s
      );
    let url = m ? m[1].trim() : '';
    const q = url[0];
    if (q === '"' || q === "'") {
      const end = url.indexOf(q, 1);
      url = end === -1 ? url.slice(1) : url.slice(1, end);
    }
    url = url.trim();
    return url.length > 100 ? url.slice(0, 97) + '...' : url;
  }

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    if (dom.get(el, 'closest') && dom.closest(el, 'noscript')) continue; // never applies with scripting enabled, see meta-refresh-no-exceptions.js's header comment
    const raw = String(dom.getAttribute(el, 'content') || '');
    if (!raw) continue;

    const delay = parseRefreshDelay(raw);
    if (delay === null) continue;

    // Only the first valid meta refresh in document order is ever acted
    // on by a browser -- any later one is inert and stops being evaluated
    // entirely once a winner has been found.
    applicableCount += 1;

    if (!(delay > 0)) break;
    if (delay > EXEMPT_DELAY_SECONDS) break; // WCAG 2.2.1 Exception 3 (>20 hours)

    // A URL after the delay makes it a delayed redirect, not a refresh:
    // pausing or extending it is not the fix, redirecting at once is.
    const target = parseRefreshTarget(raw);

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: target
          ? `This page redirects to ${target} after ${delay} seconds.`
          : `This page refreshes itself automatically after ${delay} seconds.`,
        hint: target
          ? 'Redirect at once (a delay of 0, or a redirect from the server), or give users a link to follow instead of a timer.'
          : 'Remove the timed refresh, or let users turn it off, pause it or extend it before it happens.',
        i18n: {
          summaryKey: target
            ? 'metaRefreshTimingAbsent_summary_fail_redirect'
            : 'metaRefreshTimingAbsent_summary_fail',
          hintKey: target
            ? 'metaRefreshTimingAbsent_hint_fail_redirect'
            : 'metaRefreshTimingAbsent_hint_fail',
          params: { delay: String(delay), target }
        },
        data: {
          details: { reasonCode: 'META_REFRESH_DELAYED', delay, ...(target ? { target } : {}) }
        }
      })
    );
    break;
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'fail',
      severity: rule.defaultSeverity || 'serious',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage, applicability };
