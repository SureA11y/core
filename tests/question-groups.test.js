'use strict';

// questionGroups: the undecided findings of a result, one group per question.

const test = require('node:test');
const assert = require('node:assert/strict');

const { questionGroups } = require('../src/index.js');
const { makeOccurrence, makeCheckResult, makeScanResult } = require('./helpers/fake-result');
const { runa11yCoreOnHtml } = require('./helpers/runDomRulesOnHtml.js');

const page = (body) =>
  `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1>${body}</main></body></html>`;
const scan = (body, runOnly) => runa11yCoreOnHtml(page(body), { runOnly });
const sizes = (groups) => groups.map((g) => [g.ruleId, g.occurrences.length]);

const asked = (details, more = {}) =>
  makeOccurrence({ occurrenceOutcome: 'cantTell', data: { details }, ...more });
const check = (ruleId, occurrences, outcome = 'cantTell') =>
  makeCheckResult({ ruleId, outcome, occurrences });

test('links that share a name are one question', () => {
  const result = scan(
    '<a href="/a">More</a><a href="/b">More</a><a href="/c">More</a><a href="/d">Buy</a><a href="/e">Buy</a>',
    ['identical-links-same-purpose']
  );
  const before = structuredClone(result);
  const groups = questionGroups(result);
  assert.deepEqual(sizes(groups), [
    ['identical-links-same-purpose', 3],
    ['identical-links-same-purpose', 2]
  ]);
  assert.equal(groups[0].reasonCode, 'SAME_NAME_DIFFERENT_DESTINATION');
  assert.equal(groups[0].reviewGroup, 'leanFail');
  assert.equal(groups[1].reviewGroup, 'open');
  assert.ok(!('frame' in groups[0]));
  assert.deepEqual(result, before);
});

test('copies of one image are one question, and another image is its own', () => {
  const groups = questionGroups(
    scan('<img alt="" src="/i.png"><img alt="" src="/j.png"><img alt="" src="/i.png">', [
      'img-alt-decorative'
    ])
  );
  assert.deepEqual(sizes(groups), [
    ['img-alt-decorative', 2],
    ['img-alt-decorative', 1]
  ]);
});

test('a repeated id is one question', () => {
  const result = scan('<p id="a">1</p><p id="a">2</p><p id="b">3</p><p id="b">4</p>', [
    'duplicate-id'
  ]);
  const listed = result.checksResults[0].occurrences.length;
  const groups = questionGroups(result);
  assert.equal(groups.length, 2);
  assert.equal(
    groups.reduce((n, g) => n + g.occurrences.length, 0),
    listed
  );
});

test('landmarks with one role and name are one question', () => {
  const nav = (name) => `<nav aria-label="${name}"><a href="/">x</a></nav>`;
  const groups = questionGroups(
    scan(nav('A') + nav('a') + nav('B') + nav('B'), ['landmark-unique'])
  );
  assert.deepEqual(sizes(groups), [
    ['landmark-unique', 2],
    ['landmark-unique', 2]
  ]);
});

test('an attribute on one role is one question', () => {
  const groups = questionGroups(
    scan(
      '<button aria-posinset="1">a</button><button aria-posinset="2">b</button>' +
        '<button aria-setsize="2">c</button><a href="/" aria-posinset="1">d</a>',
      ['aria-allowed-attr']
    )
  );
  const roleless = questionGroups(
    scan('<div aria-expanded="true">a</div><div aria-expanded="true">b</div>', [
      'aria-allowed-attr'
    ])
  );
  assert.deepEqual(sizes(groups), [
    ['aria-allowed-attr', 2],
    ['aria-allowed-attr', 1],
    ['aria-allowed-attr', 1]
  ]);
  assert.deepEqual(sizes(roleless), [
    ['aria-allowed-attr', 1],
    ['aria-allowed-attr', 1]
  ]);
});

test('symbols in the same colors are one question', () => {
  const symbol = (symbols, foreground = '#999999', background = '#ffffff') =>
    asked({ symbols, foreground, background });
  const long = `${'★'.repeat(19)}…`;
  const groups = questionGroups(
    makeScanResult([
      check('symbol-graphic-contrast', [
        symbol('>'),
        symbol('>'),
        symbol('<'),
        symbol('>', '#aaaaaa'),
        symbol('>', '#999999', '#eeeeee'),
        symbol(long),
        symbol(long)
      ])
    ])
  );
  assert.deepEqual(
    groups.map((g) => g.occurrences.length),
    [2, 1, 1, 1, 1, 1]
  );
});

test('a different lean, reason code or rule is a different question', () => {
  const colors = { linkForegroundHex: '#00f', surroundingTextForegroundHex: '#000' };
  const code = 'LINK_COLOR_CONTRAST_ONLY';
  const lean = { toward: 'pass', why: 'w', signals: [] };
  const groups = questionGroups(
    makeScanResult([
      check('link-in-text-block', [
        asked({ reasonCode: code, colors }),
        asked({ reasonCode: code, colors }, { lean }),
        asked({ reasonCode: 'OTHER', colors }),
        asked({ reasonCode: code, colors })
      ]),
      check('duplicate-id', [asked({ id: 'x' })])
    ])
  );
  assert.deepEqual(
    groups.map((g) => [g.reasonCode, g.reviewGroup, g.occurrences.length]),
    [
      [code, 'open', 2],
      [code, 'leanPass', 1],
      ['OTHER', 'open', 1],
      ['DEFAULT', 'open', 1]
    ]
  );
});

test('a finding with nothing to share, a cut name or an unlisted rule stays alone', () => {
  const cut = 'x'.repeat(119) + '…';
  const groups = questionGroups(
    makeScanResult([
      check('identical-links-same-purpose', [
        asked({ name: cut }),
        asked({ name: cut }),
        asked({})
      ]),
      check('contrast-computable', [asked({ blockerValue: 'v' }), asked({ blockerValue: 'v' })]),
      check('toString', [asked({}), asked({})]),
      check('duplicate-id', [makeOccurrence({ occurrenceOutcome: 'cantTell', data: undefined })])
    ])
  );
  assert.deepEqual(
    groups.map((g) => g.occurrences.length),
    Array(8).fill(1)
  );
});

test('failures and passes are no question', () => {
  const groups = questionGroups(
    makeScanResult([
      check(
        'duplicate-id',
        [makeOccurrence({ occurrenceOutcome: 'fail' }), asked({ id: 'x' })],
        'fail'
      ),
      check('img-alt-present', [makeOccurrence({})], 'fail')
    ])
  );
  assert.deepEqual(sizes(groups), [['duplicate-id', 1]]);
});

test('a cross-frame result is grouped frame by frame', () => {
  const inner = makeScanResult([check('duplicate-id', [asked({ id: 'x' })])]);
  const outer = makeScanResult([check('duplicate-id', [asked({ id: 'x' }), asked({ id: 'x' })])]);
  const groups = questionGroups({
    topFrame: outer,
    frames: [{ selector: '#embed', topFrame: inner, frames: [] }]
  });
  assert.deepEqual(
    groups.map((g) => [g.occurrences.length, g.frame]),
    [
      [2, undefined],
      [1, ['#embed']]
    ]
  );
  assert.throws(() => questionGroups({}), TypeError);
});
