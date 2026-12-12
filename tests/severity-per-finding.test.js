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
const { definePack, checkPack } = require('../src/pack.js');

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
      ['spacingBlocked', 'moderate'],
      ['notChecked', 'serious']
    ]
  );
  assert.match(builtin.severities[0].why, /Le mot se lit/);
  for (const r of main.getChecksCatalog()) assert.ok(r.severities.length, r.ruleId);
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

test('definePack refuses a malformed severity, naming it', () => {
  const pack = (severities, dictionaries) => ({
    name: '@acme/graded',
    version: '1.0.0',
    namespace: 'acme',
    core: '*',
    rules: [{ ...rule(), meta: { ...rule().meta, severities }, runInPage() {} }],
    ...(dictionaries ? { dictionaries } : {})
  });
  const { checkPack } = require('../src/pack.js');
  assert.deepEqual(checkPack(pack(SEVERITIES)), []);
  const problems = checkPack(
    pack([
      { severity: 'huge', key: 'a', when: 'w', why: 'y' },
      { severity: 'minor', key: 'Bad-key', when: 'w', why: 'y' },
      { severity: 'minor', key: 'b', when: '', why: 'y' },
      { severity: 'minor', key: 'b', when: 'w', why: 'y', i18n: { whyKey: 'acme_missing' } }
    ])
  ).join('\n');
  assert.match(problems, /severities\[0\]: severity must be one of/);
  assert.match(problems, /severities\[1\]: key must be camelCase/);
  assert.match(problems, /severities\[2\]: when must be a sentence/);
  assert.match(problems, /severities\[3\]: key b is given twice/);
  assert.match(problems, /severities\[3\]: i18n\.whyKey acme_missing is not in dictionaries\.en/);
  assert.match(checkPack(pack('moderate')).join(), /meta\.severities must be a list/);
});

test("a pack's variant of a graded rule grades its findings, in its base's words", () => {
  const base = rule().meta;
  const keyed = SEVERITIES.map((g) => ({
    ...g,
    i18n: {
      whenKey: `acmeGraded_severity_${g.key}_when`,
      whyKey: `acmeGraded_severity_${g.key}_why`
    }
  }));
  const en = { acmeGraded_title: 'Graded', acmeStrict_title: 'Graded, strict' };
  for (const g of SEVERITIES) {
    en[`acmeGraded_severity_${g.key}_when`] = g.when;
    en[`acmeGraded_severity_${g.key}_why`] = g.why;
  }
  const pack = definePack({
    name: '@acme/graded',
    version: '1.0.0',
    namespace: 'acme',
    core: '*',
    rules: [
      {
        id: 'acme-graded',
        meta: {
          ...base,
          tags: ['acme'],
          severities: keyed,
          i18n: { titleKey: 'acmeGraded_title' }
        },
        settings: { level: 1 },
        runInPage: new Function(`return ${RUN}`)()
      },
      {
        id: 'acme-strict',
        from: 'acme-graded',
        config: { level: 2 },
        meta: { title: 'Graded, strict', tags: ['acme'], i18n: { titleKey: 'acmeStrict_title' } }
      }
    ],
    dictionaries: { en }
  });
  const dom = new JSDOM(page('<p data-sev="big" data-tier="fail">a</p>'), {
    url: 'https://example.test/',
    pretendToBeVisual: true
  });
  global.window = dom.window;
  global.document = dom.window.document;
  try {
    const result = main.runDomRulesInPage('https://example.test/', null, {
      packs: [pack],
      runOnly: ['acme-strict']
    });
    const check = checkOf(result, 'acme-strict');
    assert.equal(check.severity, 'critical');
    assert.deepEqual(check.occurrences[0].severityBasis, {
      key: 'big',
      why: 'It blocks use.',
      i18n: { whyKey: 'acmeGraded_severity_big_why' }
    });
  } finally {
    dom.window.close();
  }
  const listed = main
    .getChecksCatalog({ packs: [pack] })
    .find((r) => r.ruleId === 'acme-strict').severities;
  assert.deepEqual(
    listed.map((g) => [g.key, g.why]),
    SEVERITIES.map((g) => [g.key, g.why])
  );
});

const CODED = `function (ctx) {
  const occurrences = [];
  for (const el of ctx.document.querySelectorAll('[data-code]')) {
    occurrences.push(ctx.helpers.reportOccurrence(el, {
      summary: 'Found.',
      hint: 'Fix it.',
      data: { details: { reasonCode: el.getAttribute('data-code') } }
    }));
  }
  return { ruleId: ctx.rule.ruleId, outcome: occurrences.length ? 'fail' : 'pass', occurrences };
}`;

for (const [name, entry] of [
  ['runa11yCoreInPage', main.runa11yCoreInPage],
  ['runDomRulesInPage', main.runDomRulesInPage]
]) {
  test(`${name}: a rule's only criterion is every finding's`, () => {
    const only = [{ severity: 'moderate', key: 'any', when: 'Always.', why: 'Because.' }];
    const check = checkOf(
      scan(entry, '<p data-code="A">a</p><p data-code="B">b</p>', {
        customRules: [{ ...rule({ severities: only }), runInPage: CODED }]
      })
    );
    assert.deepEqual(
      check.occurrences.map((o) => [o.severity, o.severityBasis.key, o.severityBasis.why]),
      [
        ['moderate', 'any', 'Because.'],
        ['moderate', 'any', 'Because.']
      ]
    );
    assert.equal(check.severity, 'moderate');
  });

  test(`${name}: a finding takes the criterion that lists its reason code`, () => {
    const coded = [
      { severity: 'minor', key: 'a', when: 'A.', why: 'Small.', reasonCodes: ['A'] },
      { severity: 'critical', key: 'b', when: 'B.', why: 'Big.', reasonCodes: ['B'] }
    ];
    const check = checkOf(
      scan(entry, '<p data-code="A">a</p><p data-code="B">b</p><p data-code="C">c</p>', {
        customRules: [{ ...rule({ severities: coded }), runInPage: CODED }]
      })
    );
    assert.deepEqual(
      check.occurrences.map((o) => o.severity),
      ['minor', 'critical', undefined]
    );
    assert.equal(check.severity, 'critical');
    assert.match(check.error, /No criterion of the rule covers reason code C/);
  });
}

test('the catalog lists the reason codes a criterion covers', () => {
  const coded = [
    { severity: 'minor', key: 'a', when: 'A.', why: 'Small.', reasonCodes: ['A', 7, ''] },
    { severity: 'critical', key: 'b', when: 'B.', why: 'Big.' }
  ];
  const listed = main
    .getChecksCatalog({ customRules: [rule({ severities: coded })] })
    .find((r) => r.ruleId === 'acme-graded').severities;
  assert.deepEqual(listed[0].reasonCodes, ['A']);
  assert.equal(listed[1].reasonCodes, undefined);
});

test("an override keeps core's lone criterion, and drops several its code can't name", () => {
  const override = (id, meta) =>
    definePack({
      name: 'regrade',
      version: '1.0.0',
      namespace: 'regrade',
      core: '*',
      overrides: [id],
      rules: [{ id, meta, runInPage: () => ({ outcome: 'pass' }) }]
    });
  const lone = main.getCheckDefById('aria-hidden-body');
  assert.equal(lone.severities.length, 1);
  assert.deepEqual(
    main.getCheckDefById('aria-hidden-body', { packs: [override('aria-hidden-body')] }).severities,
    lone.severities
  );
  const several = main.getCheckDefById('text-spacing-content-loss', {
    packs: [override('text-spacing-content-loss')]
  });
  assert.equal(several.severities, undefined);
  assert.equal(
    several.defaultSeverity,
    main.getCheckDefById('text-spacing-content-loss').defaultSeverity
  );
  const own = main.getCheckDefById('text-spacing-content-loss', {
    packs: [override('text-spacing-content-loss', { defaultSeverity: 'minor' })]
  });
  assert.equal(own.defaultSeverity, 'minor');
  assert.equal(own.severities, undefined);
  const graded = main.getCheckDefById('text-spacing-content-loss', {
    packs: [override('text-spacing-content-loss', { severities: SEVERITIES })]
  });
  assert.deepEqual(
    graded.severities.map((g) => g.key),
    SEVERITIES.map((g) => g.key)
  );
  assert.equal(graded.defaultSeverity, 'critical');
});

test('a drop-in fix of a graded rule reports as it did before grading', () => {
  const dom = new JSDOM(page('<p data-sev="x">a</p>'), {
    url: 'https://example.test/',
    pretendToBeVisual: true
  });
  global.window = dom.window;
  global.document = dom.window.document;
  try {
    const fix = (ctx) => ({
      ruleId: ctx.rule.ruleId,
      outcome: 'fail',
      severity: 'minor',
      occurrences: [
        ctx.helpers.reportOccurrence(ctx.document.querySelector('p'), {
          summary: 'S',
          hint: 'H',
          data: { details: { reasonCode: 'MINE' } }
        })
      ]
    });
    const pack = definePack({
      name: 'fix',
      version: '1.0.0',
      namespace: 'fix',
      core: '*',
      overrides: ['text-spacing-content-loss'],
      rules: [{ id: 'text-spacing-content-loss', runInPage: fix }]
    });
    const check = checkOf(
      main.runDomRulesInPage('https://example.test/', null, {
        packs: [pack],
        runOnly: ['text-spacing-content-loss']
      }),
      'text-spacing-content-loss'
    );
    assert.equal(check.severity, 'minor');
    assert.equal(check.error, undefined);
  } finally {
    dom.window.close();
  }
});

test('a rule that declares no levels keeps the severity it puts on its findings', () => {
  const run = `function (ctx) {
    const o = ctx.helpers.reportOccurrence(ctx.document.querySelector('p'), { summary: 'S', hint: 'H' });
    o.severity = 'critical';
    return { ruleId: ctx.rule.ruleId, outcome: 'fail', severity: 'minor', occurrences: [o] };
  }`;
  const check = checkOf(
    scan(main.runDomRulesInPage, '<p>a</p>', {
      customRules: [{ id: 'acme-graded', meta: { title: 'X' }, runInPage: run }]
    })
  );
  assert.equal(check.occurrences[0].severity, 'critical');
  assert.equal(check.severity, 'minor');
  assert.equal(check.error, undefined);
});

test('a rule that grades but names no default takes its highest level', () => {
  const def = main.getCheckDefById('acme-graded', {
    customRules: [rule({ defaultSeverity: undefined })]
  });
  assert.equal(def.defaultSeverity, 'critical');
});

test("the engine's own finding for a fail with none names no criterion and adds no note", () => {
  const run = `function (ctx) { return { ruleId: ctx.rule.ruleId, outcome: 'fail', occurrences: [] }; }`;
  const check = checkOf(
    scan(main.runDomRulesInPage, '<p>a</p>', {
      customRules: [{ ...rule(), runInPage: run }]
    })
  );
  assert.equal(check.outcome, 'fail');
  assert.ok(!/No criterion/.test(check.error || ''), check.error);
});

test('a pack may not give one reason code two criteria, or a code the rule does not give', () => {
  const pack = (severities) => ({
    name: 'codes',
    version: '1.0.0',
    namespace: 'codes',
    core: '*',
    dictionaries: { en: { codes_r_title: 'R', codes_r_description: 'D' } },
    rules: [
      {
        id: 'codes-r',
        meta: {
          title: 'R',
          description: 'D',
          i18n: { titleKey: 'codes_r_title', descriptionKey: 'codes_r_description' },
          defaultSeverity: 'serious',
          reasonCodes: ['A', 'B'],
          severities
        },
        runInPage: () => ({ outcome: 'pass' })
      }
    ]
  });
  const level = (key, severity, reasonCodes) => ({
    severity,
    key,
    when: 'W.',
    why: 'Y.',
    reasonCodes
  });
  assert.deepEqual(checkPack(pack([level('a', 'minor', ['A']), level('b', 'serious', ['B'])])), []);
  assert.match(
    checkPack(pack([level('a', 'minor', ['A']), level('b', 'serious', ['A', 'B'])])).join(' '),
    /reason code A is already in \[0\]/
  );
  assert.match(
    checkPack(pack([level('a', 'minor', ['A']), level('b', 'serious', ['Z'])])).join(' '),
    /reason code Z is not in the rule's meta\.reasonCodes/
  );
});

test('every severity text in the dictionaries is read by a rule', () => {
  const read = new Set();
  for (const r of main.getChecksCatalog())
    for (const s of r.severities || []) if (s.i18n) read.add(s.i18n.whenKey).add(s.i18n.whyKey);
  for (const locale of ['en', 'de', 'es', 'fr', 'ja']) {
    const unread = Object.keys(require(`../src/i18n/${locale}.json`)).filter(
      (k) => /_severity_\w+_(when|why)$/.test(k) && !read.has(k)
    );
    assert.deepEqual(unread, [], locale);
  }
});

test('findings a rule left unlisted grade the result by the levels it names', () => {
  const run = RUN.replace(
    "return { ruleId: ctx.rule.ruleId, outcome: fails ? 'fail' : 'cantTell', occurrences };",
    "return { ruleId: ctx.rule.ruleId, outcome: fails ? 'fail' : 'cantTell', occurrences, unlistedSeverity: JSON.parse(ctx.document.body.getAttribute('data-unlisted')) };"
  );
  assert.notEqual(run, RUN);
  const withUnlisted = (unlisted) => {
    const dom = new JSDOM(
      `<!doctype html><html lang="en"><head><title>t</title></head><body data-unlisted='${JSON.stringify(unlisted)}'><p data-sev="small" data-tier="fail">a</p></body></html>`,
      { url: 'https://example.test/', pretendToBeVisual: true }
    );
    global.window = dom.window;
    global.document = dom.window.document;
    try {
      return checkOf(
        main.runDomRulesInPage('https://example.test/', null, {
          customRules: [{ ...rule(), runInPage: run }],
          runOnly: ['acme-graded']
        })
      );
    } finally {
      dom.window.close();
    }
  };
  assert.equal(withUnlisted([{ outcome: 'fail', key: 'big' }]).severity, 'critical');
  assert.equal(withUnlisted([{ outcome: 'cantTell', key: 'big' }]).severity, 'minor');
  assert.equal(withUnlisted([{ outcome: 'fail', key: 'nope' }, null, 'x']).severity, 'minor');
  const check = withUnlisted([{ outcome: 'fail', key: 'middle' }]);
  assert.equal(check.severity, 'moderate');
  assert.equal(check.occurrences.length, 1);
  assert.ok(!('unlistedSeverity' in check));
});
