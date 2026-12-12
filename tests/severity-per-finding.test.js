'use strict';

/**
 * A rule that grades its findings (meta.severities): each failing or
 * undecided finding carries the severity of the criterion it names in
 * severityBasis, with that criterion's reason; the result takes the highest
 * of its own tier; a profile's severity replaces both. Both entry points.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const main = require('../src/index.js');
const { definePack } = require('../src/pack.js');

const SEVERITIES = [
  { severity: 'minor', key: 'small', when: 'A small thing.', why: 'It hardly matters.' },
  { severity: 'moderate', key: 'middle', when: 'A middling thing.', why: 'It gets in the way.' },
  { severity: 'critical', key: 'big', when: 'A big thing.', why: 'It blocks use.' }
];

// Reports each [data-sev] element with that key, in the tier its
// data-tier names; outcome fail when one is fail-tier, else cantTell.
const RUN = `function (ctx) {
  const occurrences = [];
  for (const el of ctx.document.querySelectorAll('[data-sev]')) {
    occurrences.push(ctx.helpers.reportOccurrence(el, {
      summary: 'Found.',
      hint: 'Fix it.',
      occurrenceOutcome: el.getAttribute('data-tier'),
      severityBasis: { key: el.getAttribute('data-sev') }
    }));
  }
  if (!occurrences.length) return { ruleId: ctx.rule.ruleId, outcome: 'pass', occurrences };
  const fails = occurrences.some((o) => o.occurrenceOutcome === 'fail');
  return { ruleId: ctx.rule.ruleId, outcome: fails ? 'fail' : 'cantTell', occurrences };
}`;

const rule = (meta = {}) => ({
  id: 'acme-graded',
  meta: { title: 'Graded', defaultSeverity: 'serious', severities: SEVERITIES, ...meta },
  runInPage: RUN
});

const page = (body) =>
  `<!doctype html><html lang="en"><head><title>t</title></head><body>${body}</body></html>`;

function scan(entry, body, engineOptions = {}) {
  const dom = new JSDOM(page(body), { url: 'https://example.test/', pretendToBeVisual: true });
  global.window = dom.window;
  global.document = dom.window.document;
  try {
    return entry('https://example.test/', null, {
      customRules: [rule()],
      runOnly: ['acme-graded'],
      ...engineOptions
    });
  } finally {
    dom.window.close();
  }
}

const checkOf = (result, id = 'acme-graded') => result.checksResults.find((c) => c.ruleId === id);
const graded = (check) =>
  check.occurrences.map((o) => [
    o.occurrenceOutcome,
    o.severity,
    o.severityBasis && o.severityBasis.key
  ]);

for (const [name, entry] of [
  ['runa11yCoreInPage', main.runa11yCoreInPage],
  ['runDomRulesInPage', main.runDomRulesInPage]
]) {
  test(`${name}: each finding takes its criterion's severity and reason`, () => {
    const check = checkOf(
      scan(
        entry,
        '<p data-sev="small" data-tier="fail">a</p><p data-sev="big" data-tier="fail">b</p>'
      )
    );
    assert.deepEqual(graded(check), [
      ['fail', 'minor', 'small'],
      ['fail', 'critical', 'big']
    ]);
    assert.deepEqual(check.occurrences[1].severityBasis, { key: 'big', why: 'It blocks use.' });
    assert.equal(check.severity, 'critical');
  });

  test(`${name}: the result takes the highest of its own tier`, () => {
    const failing = checkOf(
      scan(
        entry,
        '<p data-sev="small" data-tier="fail">a</p><p data-sev="big" data-tier="cantTell">b</p>'
      )
    );
    assert.equal(failing.outcome, 'fail');
    assert.equal(failing.severity, 'minor');
    const asking = checkOf(
      scan(
        entry,
        '<p data-sev="middle" data-tier="cantTell">a</p><p data-sev="small" data-tier="cantTell">b</p>'
      )
    );
    assert.equal(asking.outcome, 'cantTell');
    assert.equal(asking.severity, 'moderate');
  });

  test(`${name}: a key the rule doesn't list gives no severity, and is noted`, () => {
    const check = checkOf(
      scan(
        entry,
        '<p data-sev="huge" data-tier="fail">a</p><p data-sev="small" data-tier="fail">b</p>'
      )
    );
    assert.equal(check.occurrences[0].severity, undefined);
    assert.equal(check.occurrences[0].severityBasis, undefined);
    assert.equal(check.severity, 'serious');
    assert.match(check.error, /named severity huge, which its meta\.severities does not list/);
  });

  test(`${name}: a passing finding carries none`, () => {
    const check = checkOf(
      scan(
        entry,
        '<p data-sev="big" data-tier="pass">a</p><p data-sev="small" data-tier="fail">b</p>'
      )
    );
    assert.deepEqual(graded(check), [
      ['pass', undefined, undefined],
      ['fail', 'minor', 'small']
    ]);
    assert.equal(check.severity, 'minor');
  });

  test(`${name}: a rule that doesn't grade keeps one severity`, () => {
    const check = checkOf(
      scan(entry, '<p data-sev="big" data-tier="fail">a</p>', {
        customRules: [rule({ severities: undefined })]
      })
    );
    assert.equal(check.occurrences[0].severity, undefined);
    assert.equal(check.severity, 'serious');
  });
}

test('both entry points give the same findings', () => {
  const body =
    '<p data-sev="small" data-tier="fail">a</p><p data-sev="big" data-tier="cantTell">b</p>' +
    '<p data-sev="huge" data-tier="fail">c</p>';
  const strip = (check) => ({
    severity: check.severity,
    error: check.error,
    occurrences: check.occurrences.map((o) => ({
      severity: o.severity,
      severityBasis: o.severityBasis
    }))
  });
  assert.deepEqual(
    strip(checkOf(scan(main.runDomRulesInPage, body))),
    strip(checkOf(scan(main.runa11yCoreInPage, body)))
  );
});

test('the catalog lists the severities, translated', () => {
  const entry = main
    .getChecksCatalog({ customRules: [rule()] })
    .find((r) => r.ruleId === 'acme-graded');
  assert.deepEqual(entry.severities, SEVERITIES);
  const builtin = main
    .getChecksCatalog({ locale: 'fr' })
    .find((r) => r.ruleId === 'text-spacing-content-loss');
  assert.deepEqual(
    builtin.severities.map((s) => [s.key, s.severity]),
    [
      ['wordEnd', 'moderate'],
      ['partlyCut', 'moderate'],
      ['contentLost', 'serious'],
      ['spacingBlocked', 'serious'],
      ['notChecked', 'serious']
    ]
  );
  assert.match(builtin.severities[0].why, /Le mot se lit/);
  assert.equal(
    main.getChecksCatalog().find((r) => r.ruleId === 'img-alt-present').severities,
    undefined
  );
});

test('a malformed severity is left out of the meta', () => {
  const entry = main
    .getChecksCatalog({
      customRules: [
        rule({
          severities: [
            ...SEVERITIES,
            { severity: 'huge', key: 'x', when: 'w', why: 'y' },
            { severity: 'minor', key: 'small', when: 'Again.', why: 'Twice.' },
            { severity: 'minor', key: 'Bad-key', when: 'w', why: 'y' },
            { severity: 'minor', key: 'noWhy', when: 'w' }
          ]
        })
      ]
    })
    .find((r) => r.ruleId === 'acme-graded');
  assert.deepEqual(entry.severities, SEVERITIES);
});

test("a profile's severity replaces each finding's, which keeps its own", () => {
  const pack = definePack({
    name: '@acme/strict',
    version: '1.0.0',
    namespace: 'acme',
    core: '*',
    rules: [
      {
        ...rule(),
        meta: { ...rule().meta, tags: ['acme'] },
        runInPage: new Function(`return ${RUN}`)()
      }
    ],
    profiles: {
      'acme-1': { tags: [], rules: ['acme-graded'], severity: { 'acme-graded': 'critical' } }
    }
  });
  const dom = new JSDOM(page('<p data-sev="small" data-tier="fail">a</p>'), {
    url: 'https://example.test/',
    pretendToBeVisual: true
  });
  global.window = dom.window;
  global.document = dom.window.document;
  try {
    const check = checkOf(
      main.runDomRulesInPage('https://example.test/', null, { packs: [pack], profile: 'acme-1' })
    );
    assert.equal(check.severity, 'critical');
    assert.equal(check.ruleSeverity, 'minor');
    const [occ] = check.occurrences;
    assert.equal(occ.severity, 'critical');
    assert.equal(occ.ruleSeverity, 'minor');
    assert.equal(occ.severityBasis.key, 'small');
  } finally {
    dom.window.close();
  }
});

test('occurrenceSeverity and leaningFailures read a finding its own severity', () => {
  const check = { ruleId: 'r', outcome: 'cantTell', severity: 'serious', occurrences: [] };
  assert.equal(main.occurrenceSeverity(check, { severity: 'moderate' }), 'moderate');
  assert.equal(main.occurrenceSeverity(check, {}), 'serious');
  assert.equal(main.occurrenceSeverity({ severity: 'odd' }, { severity: 'odder' }), null);
  const occurrence = {
    occurrenceOutcome: 'cantTell',
    severity: 'moderate',
    lean: { toward: 'fail', why: 'w', signals: [] },
    data: { details: { reasonCode: 'X' } }
  };
  const [failure] = main.leaningFailures({
    checksResults: [{ ...check, occurrences: [occurrence] }]
  });
  assert.equal(failure.severity, 'moderate');
});
