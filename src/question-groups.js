/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * Groups a result's undecided findings by the question they ask, so a person
 * can answer the links named "Read more" once and not link by link.
 */

const { framesOf, reasonCodeOf } = require('./scan-result.js');
const { reviewGroupOf } = require('./occurrence-outcome.js');

// What makes two findings of a rule one question, read from data.details. A
// rule not listed asks about each element on its own: the contrast of two
// texts over one picture, say, can differ.
const SHARED = {
  // What a generic element is for differs from one to the next.
  'aria-allowed-attr': (d) =>
    whole(d.attr) && whole(d.role) && d.role !== 'generic'
      ? [d.attr, d.role, !!d.implicitRole, d.roleTypo, d.substitute]
      : null,
  'css-focus-indicator-suppressed': (d) =>
    Array.isArray(d.suppressingSelectors) && d.suppressingSelectors.length
      ? [d.suppressingSelectors, d.styleSheet, d.styleElementIndex]
      : null,
  'duplicate-id': (d) => (whole(d.id) ? [d.id] : null),
  'identical-links-same-purpose': (d) => (whole(d.name) ? [d.name] : null),
  'img-alt-decorative': (d) => (Number.isInteger(d.sameImageGroup) ? [d.sameImageGroup] : null),
  'landmark-unique': (d) =>
    typeof d.role === 'string' && (d.name === '' || whole(d.name))
      ? [d.role, d.name.toLowerCase()]
      : null,
  'link-in-text-block': (d) =>
    d.colors && d.colors.linkForegroundHex && d.colors.surroundingTextForegroundHex
      ? [d.colors.linkForegroundHex, d.colors.surroundingTextForegroundHex, d.fontWeights]
      : null,
  'link-line-contrast': (d) =>
    d.line && d.lineColor && d.background ? [d.line, d.lineColor, d.background] : null,
  'symbol-graphic-contrast': (d) =>
    whole(d.symbols) && d.foreground && d.background
      ? [d.symbols, d.foreground, d.background]
      : null
};

// A text the rule did not cut: two long names can share their first
// characters.
function whole(text) {
  return typeof text === 'string' && text !== '' && !text.endsWith('…');
}

function sharedKeyOf(ruleId, occurrence) {
  const details = occurrence.data && occurrence.data.details;
  if (!details || !Object.prototype.hasOwnProperty.call(SHARED, ruleId)) return null;
  return SHARED[ruleId](details);
}

// The questions some of a check result's occurrences ask.
function questionsOf(check, occurrences) {
  const out = [];
  const byKey = new Map();
  for (const occurrence of occurrences) {
    const reviewGroup = reviewGroupOf(check, occurrence);
    if (!reviewGroup || reviewGroup === 'fail') continue;
    const reasonCode = reasonCodeOf(occurrence);
    const shared = sharedKeyOf(check.ruleId, occurrence);
    const key = shared && JSON.stringify([reasonCode, reviewGroup, ...shared]);
    const known = key && byKey.get(key);
    if (known) {
      known.occurrences.push(occurrence);
      continue;
    }
    const group = { ruleId: check.ruleId, reasonCode, reviewGroup, occurrences: [occurrence] };
    if (key) byKey.set(key, group);
    out.push(group);
  }
  return out;
}

// The questions a result (or every frame of a cross-frame result) asks, in
// the order it lists them: [{ ruleId, reasonCode, reviewGroup, occurrences,
// frame? }]. Every undecided finding is in exactly one.
function questionGroups(result) {
  const out = [];
  for (const { frame, result: frameResult } of framesOf(result, 'questionGroups')) {
    if (!frameResult) continue;
    for (const check of frameResult.checksResults || []) {
      for (const group of questionsOf(check, check.occurrences || [])) {
        out.push({ ...group, ...(frame.path.length ? { frame: frame.path.slice() } : {}) });
      }
    }
  }
  return out;
}

module.exports = { questionGroups, questionsOf };
