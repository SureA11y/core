'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'meta-refresh-no-exceptions';

test(`${RULE_ID}: notApplicable when there is no meta refresh tag`, () => {
  const html = `<!doctype html><html><head></head><body></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: pass when delay is 0 (immediate redirect, not a timed interruption -- ACT bisz58)`, () => {
  const html = `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=https://example.com"></head><body></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'pass', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: fail when delay is positive`, () => {
  const html = `<!doctype html><html><head><meta http-equiv="refresh" content="5"></head><body></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
});

test(`${RULE_ID}: the severity follows the delay, with 20 hours as the boundary`, () => {
  for (const [delay, severity, key] of [
    ['1', 'serious', 'withinTwentyHours'],
    ['72000', 'serious', 'withinTwentyHours'],
    ['72001', 'minor', 'overTwentyHours']
  ]) {
    const html = `<!doctype html><html><head><meta http-equiv="refresh" content="${delay}"></head><body></body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
    const o = rule.occurrences[0];
    assert.deepEqual([o.severity, o.severityBasis.key], [severity, key], delay);
    assert.ok(o.severityBasis.why, delay);
    assert.equal(rule.severity, severity, delay);
  }
});

test(`${RULE_ID}: notApplicable for a meta refresh nested inside noscript`, () => {
  // Regression for a false positive: a meta refresh nested inside <noscript>,
  // e.g. <noscript><meta http-equiv="refresh" content="0; URL=/?nojsmode=1"></noscript>,
  // a JS-disabled fallback that never takes effect for any context capable
  // of running accessibility tooling in the first place.
  const html = `<!doctype html><html><head><noscript><meta http-equiv="refresh" content="0; URL=/?nojsmode=1"></noscript></head><body></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: i18n default is English`, () => {
  const html = `<!doctype html><html><head><meta http-equiv="refresh" content="5"></head><body></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1 });
  assert.strictEqual(rule.title, 'Page must not use a timed meta refresh (AAA)');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/meta-refresh-no-exceptions-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'meta-refresh-no-exceptions-all-scenarios.html'
  );
  const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');
  const result = runa11yCoreOnHtml(fixtureHtml, { runOnly: [RULE_ID] });

  const rule = assertRule(result, RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.equal(rule.occurrences[0].data.details.reasonCode, 'META_REFRESH_PRESENT');
});

test(`meta-refresh-no-exceptions: notApplicable when contextSelector scopes narrower than the whole document (fragment-scan applicability)`, () => {
  const html = `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=https://example.com"></head><body></body></html>`;
  const result = runa11yCoreOnHtml(html, {
    runOnly: ['meta-refresh-no-exceptions'],
    contextSelector: 'body'
  });
  assertRule(result, 'meta-refresh-no-exceptions', 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
});

test(`meta-refresh-no-exceptions: notApplicable when engineOptions.fragment is true, even unscoped`, () => {
  const html = `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=https://example.com"></head><body></body></html>`;
  const result = runa11yCoreOnHtml(html, {
    runOnly: ['meta-refresh-no-exceptions'],
    engineOptions: { fragment: true }
  });
  assertRule(result, 'meta-refresh-no-exceptions', 'notApplicable', {
    minOccurrences: 0,
    maxOccurrences: 0
  });
});

// An invalid refresh directive never refreshes, so there is nothing to report.
test(`${RULE_ID}: notApplicable for content that is not a valid refresh directive`, () => {
  for (const content of ['foo; URL=/x', '+72001; /x', '-00.12 foo', '0:1', '; 72001']) {
    const html = `<!doctype html><html><head><meta http-equiv="refresh" content="${content}"></head><body>x</body></html>`;
    const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
    assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  }
});

// HTML's shared declarative refresh steps (#151): a time with no digits
// before its dot is 0, the digits and dots after the integer are ignored,
// and only ASCII whitespace is skipped, so a leading no-break space makes
// the value invalid. The first valid meta refresh is the one obeyed.
test(`${RULE_ID}: the refresh time is read as HTML reads it`, () => {
  const doc = (...contents) =>
    `<!doctype html><html lang="en"><head><title>t</title>${contents
      .map((c) => `<meta http-equiv="refresh" content="${c}">`)
      .join('')}</head><body><main>x</main></body></html>`;
  const outcome = (html) =>
    runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }).checksResults.find((r) => r.ruleId === RULE_ID)
      .outcome;
  assert.strictEqual(outcome(doc('.5; url=/a')), 'pass');
  assert.strictEqual(outcome(doc('.5; url=/a', '30')), 'pass');
  assert.strictEqual(outcome(doc('5.5.5')), 'fail');
  assert.strictEqual(outcome(doc(' 5; url=/a')), 'notApplicable');
  assert.strictEqual(outcome(doc(' 5; url=/a', '30')), 'fail');
  assert.strictEqual(outcome(doc(' 5; url=/a')), 'fail');
  assert.strictEqual(outcome(doc('5x; url=/a')), 'notApplicable');
});

// The summary gives the delay and where the refresh goes; a delayed
// redirect is told to redirect at once, which this rule passes.
test(`${RULE_ID}: names the delay and target, and the redirect fix`, () => {
  const page = (content) =>
    `<!doctype html><html><head><meta http-equiv="refresh" content="${content}"><title>t</title></head><body></body></html>`;
  const occOf = (content) =>
    assertRule(runa11yCoreOnHtml(page(content), { runOnly: [RULE_ID] }), RULE_ID, 'fail', {
      minOccurrences: 1,
      maxOccurrences: 1
    }).occurrences[0];

  const redirect = occOf('5; url=/new-page');
  assert.strictEqual(redirect.i18n.summaryKey, 'metaRefreshNoExceptions_summary_fail_redirect');
  assert.strictEqual(
    redirect.summary,
    'This page redirects to /new-page after 5 seconds, without the user asking.'
  );
  assert.strictEqual(
    redirect.hint,
    'Redirect at once (content="0; url=/new-page", or a redirect from the server), or let the user follow a link.'
  );
  assert.strictEqual(redirect.data.details.target, '/new-page');
  assert.strictEqual(redirect.data.details.delay, 5);

  const daily = occOf('86400');
  assert.strictEqual(daily.i18n.summaryKey, 'metaRefreshNoExceptions_summary_fail');
  assert.strictEqual(
    daily.summary,
    'This page reloads itself every 86400 seconds (24 hours), without the user asking. At AAA any delay fails, even one over 20 hours that the Level A rule allows.'
  );

  const quoted = occOf("30; URL='https://example.com/x'");
  assert.strictEqual(quoted.i18n.params.target, 'https://example.com/x');
  assert.doesNotMatch(occOf('30').summary, /hours|AAA/);
});
