'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const sha256 = (text) => require('node:crypto').createHash('sha256').update(text).digest('hex');

const { renderSarifReport } = require('../src/sarif.js');
const { computeBaselineKey, buildBaselineEntries } = require('../src/baseline.js');
const { runa11yCoreOnHtml } = require('./helpers/runDomRulesOnHtml.js');
const { makeOccurrence, makeCheckResult, makeScanResult } = require('./helpers/fake-result');

function parse(sarifString) {
  return JSON.parse(sarifString);
}

test('renderSarifReport: top-level SARIF 2.1.0 envelope', () => {
  const result = makeScanResult([makeCheckResult({})]);
  const sarif = parse(renderSarifReport(result, { toolVersion: '1.2.3' }));

  assert.strictEqual(sarif.version, '2.1.0');
  assert.match(sarif.$schema, /sarif-schema-2\.1\.0\.json$/);
  assert.strictEqual(sarif.runs.length, 1);
  assert.strictEqual(sarif.runs[0].tool.driver.name, 'surea11y');
  assert.strictEqual(sarif.runs[0].tool.driver.version, '1.2.3');
});

test('renderSarifReport: a fail occurrence becomes an "error"-level result', () => {
  const result = makeScanResult([makeCheckResult({})]);
  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(sarif.runs[0].results.length, 1);
  assert.strictEqual(sarif.runs[0].results[0].level, 'error');
  assert.strictEqual(sarif.runs[0].results[0].ruleId, 'img-alt-present');
});

test('renderSarifReport: a cantTell occurrence becomes a "warning"-level result', () => {
  const check = makeCheckResult({ ruleId: 'manual-rule', outcome: 'cantTell', type: 'manual' });
  const result = makeScanResult([check]);
  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(sarif.runs[0].results.length, 1);
  assert.strictEqual(sarif.runs[0].results[0].level, 'warning');
});

test('renderSarifReport: pass/notApplicable checks contribute no results, but still list the rule', () => {
  const passCheck = makeCheckResult({ ruleId: 'clean-rule', outcome: 'pass', occurrences: [] });
  const naCheck = makeCheckResult({ ruleId: 'na-rule', outcome: 'notApplicable', occurrences: [] });
  const result = makeScanResult([passCheck, naCheck]);
  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(sarif.runs[0].results.length, 0);
  const ruleIds = sarif.runs[0].tool.driver.rules.map((r) => r.id);
  assert.deepStrictEqual(ruleIds, ['clean-rule', 'na-rule']);
});

test("renderSarifReport: fail-first ordering, matching REPORT.md's own convention", () => {
  const cantTellCheck = makeCheckResult({
    ruleId: 'manual-rule',
    outcome: 'cantTell',
    type: 'manual'
  });
  const failCheck = makeCheckResult({ ruleId: 'img-alt-present' });
  const result = makeScanResult([cantTellCheck, failCheck]);
  const sarif = parse(renderSarifReport(result, {}));

  assert.deepStrictEqual(
    sarif.runs[0].results.map((r) => r.ruleId),
    ['img-alt-present', 'manual-rule']
  );
});

test('renderSarifReport: tool.driver.rules default level reflects rule type (automatic -> error, manual -> warning)', () => {
  const automaticCheck = makeCheckResult({ ruleId: 'auto-rule', type: 'automatic' });
  const manualCheck = makeCheckResult({
    ruleId: 'manual-rule',
    outcome: 'cantTell',
    type: 'manual'
  });
  const result = makeScanResult([automaticCheck, manualCheck]);
  const sarif = parse(renderSarifReport(result, {}));

  const byId = Object.fromEntries(sarif.runs[0].tool.driver.rules.map((r) => [r.id, r]));
  assert.strictEqual(byId['auto-rule'].defaultConfiguration.level, 'error');
  assert.strictEqual(byId['manual-rule'].defaultConfiguration.level, 'warning');
});

test('renderSarifReport: partialFingerprints reuse the same ruleId+reasonCode+html identity as the baseline mechanism', () => {
  const result = makeScanResult([makeCheckResult({})]);
  const sarif = parse(renderSarifReport(result, {}));

  // Written as the SHA-256 digest of that key (#172): a fixed size, no raw
  // separators, and the same for the same finding in every report.
  const expected = sha256(computeBaselineKey('img-alt-present', 'DEFAULT', '<img src="x.png">'));
  const fingerprints = sarif.runs[0].results[0].partialFingerprints;
  assert.strictEqual(fingerprints['surea11y/violation/v2'], expected);
  assert.match(expected, /^[0-9a-f]{64}$/);
  assert.equal('surea11y/violation/v1' in fingerprints, false);
  // GitHub's line hash is the digest's first 16 digits, as it always was.
  assert.strictEqual(fingerprints.primaryLocationLineHash, `${expected.slice(0, 16)}:1`);
  assert.deepStrictEqual(
    parse(renderSarifReport(result, {})).runs[0].results[0].partialFingerprints,
    fingerprints
  );
});

// GitHub matches results on primaryLocationLineHash alone. Without one, its
// upload action stored an empty hash for every result, and fixing one finding
// closed another's alert (checked against a real repository).
test('renderSarifReport: every result has a primaryLocationLineHash from its own identity', () => {
  const check = makeCheckResult({
    occurrences: [
      makeOccurrence({ html: '<img src="one.png">' }),
      makeOccurrence({ html: '<img src="two.png">' }),
      makeOccurrence({ html: '<img src="three.png">' })
    ]
  });
  const hashes = (occurrences) =>
    parse(
      renderSarifReport(makeScanResult([makeCheckResult({ occurrences })]), {})
    ).runs[0].results.map((r) => r.partialFingerprints.primaryLocationLineHash);
  const all = hashes(check.occurrences);
  assert.strictEqual(new Set(all).size, 3);
  for (const h of all) assert.match(h, /^[0-9a-f]{16}:1$/);
  // Fixing the middle one leaves the others' hashes as they were, so their
  // alerts stay open and only the fixed one closes.
  assert.deepStrictEqual(hashes([check.occurrences[0], check.occurrences[2]]), [all[0], all[2]]);
});

test('renderSarifReport: a finding repeated on the page is told apart by a count', () => {
  const twice = [makeOccurrence({}), makeOccurrence({})];
  const [a, b] = parse(
    renderSarifReport(makeScanResult([makeCheckResult({ occurrences: twice })]), {})
  ).runs[0].results.map((r) => r.partialFingerprints.primaryLocationLineHash);
  assert.strictEqual(a.split(':')[0], b.split(':')[0]);
  assert.deepStrictEqual([a.split(':')[1], b.split(':')[1]], ['1', '2']);
});

test('renderSarifReport: occurrence.selector is carried as a logical location', () => {
  const check = makeCheckResult({
    occurrences: [makeOccurrence({ selector: 'main > img:nth-child(2)' })]
  });
  const result = makeScanResult([check]);
  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(
    sarif.runs[0].results[0].locations[0].logicalLocations[0].fullyQualifiedName,
    'main > img:nth-child(2)'
  );
});

test('renderSarifReport: with a baseline, an already-known fail occurrence is omitted entirely (not downgraded)', () => {
  const check = makeCheckResult({});
  const result = makeScanResult([check]);
  const baselineEntries = buildBaselineEntries(result);

  const sarif = parse(renderSarifReport(result, { baselineEntries }));

  assert.strictEqual(sarif.runs[0].results.length, 0);
});

test('renderSarifReport: with a baseline, multiset matching still reports the actually new occurrence', () => {
  const check = makeCheckResult({
    occurrences: [
      makeOccurrence({ selector: 'main img:nth-child(1)' }),
      makeOccurrence({ selector: 'main img:nth-child(2)' })
    ]
  });
  const result = makeScanResult([check]);
  const baselineEntries = [
    {
      ruleId: 'img-alt-present',
      reasonCode: 'DEFAULT',
      selector: 'main img:nth-child(1)',
      html: '<img src="x.png">'
    }
  ];

  const sarif = parse(renderSarifReport(result, { baselineEntries }));

  assert.strictEqual(sarif.runs[0].results.length, 1);
});

test('renderSarifReport: a baseline never filters cantTell occurrences', () => {
  const check = makeCheckResult({ ruleId: 'manual-rule', outcome: 'cantTell', type: 'manual' });
  const result = makeScanResult([check]);
  // Even if some entry happened to match by identity, cantTell is out of scope for baseline filtering.
  const baselineEntries = [
    { ruleId: 'manual-rule', reasonCode: 'DEFAULT', selector: 'img', html: '<img src="x.png">' }
  ];

  const sarif = parse(renderSarifReport(result, { baselineEntries }));

  assert.strictEqual(sarif.runs[0].results.length, 1);
  assert.strictEqual(sarif.runs[0].results[0].level, 'warning');
});

test('renderSarifReport: mixed fail-rule occurrences honor per-occurrence outcome (fail=>error, cantTell=>warning)', () => {
  const check = makeCheckResult({
    ruleId: 'mixed-rule',
    outcome: 'fail',
    occurrences: [
      makeOccurrence({ selector: 'img.fail', occurrenceOutcome: 'fail' }),
      makeOccurrence({ selector: 'img.canttell', occurrenceOutcome: 'cantTell' })
    ]
  });
  const result = makeScanResult([check]);
  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(sarif.runs[0].results.length, 2);
  assert.deepStrictEqual(
    sarif.runs[0].results.map((r) => r.level),
    ['error', 'warning']
  );
});

test('renderSarifReport: baseline filtering applies only to fail-tier occurrences in a mixed fail rule', () => {
  const check = makeCheckResult({
    ruleId: 'mixed-rule',
    outcome: 'fail',
    occurrences: [
      makeOccurrence({ selector: 'img.fail', occurrenceOutcome: 'fail' }),
      makeOccurrence({ selector: 'img.canttell', occurrenceOutcome: 'cantTell' })
    ]
  });
  const result = makeScanResult([check]);
  const baselineEntries = buildBaselineEntries(result);
  const sarif = parse(renderSarifReport(result, { baselineEntries }));

  assert.strictEqual(sarif.runs[0].results.length, 1);
  assert.strictEqual(sarif.runs[0].results[0].level, 'warning');
  assert.strictEqual(
    sarif.runs[0].results[0].locations[0].logicalLocations[0].fullyQualifiedName,
    'img.canttell'
  );
});

test('renderSarifReport: does not mutate the input result', () => {
  const result = makeScanResult([makeCheckResult({})]);
  const before = JSON.stringify(result);

  renderSarifReport(result, { baselineEntries: buildBaselineEntries(result) });

  assert.strictEqual(JSON.stringify(result), before);
});

test('renderSarifReport: a file:// url becomes a cwd-relative artifact location', () => {
  const filePath = path.join(process.cwd(), 'fixture.html');
  const result = makeScanResult([makeCheckResult({})]);
  result.url = `file://${filePath}`;

  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(
    sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri,
    'fixture.html'
  );
});

test('renderSarifReport: an http(s) url is used as-is (no repo-relative path possible)', () => {
  const result = makeScanResult([makeCheckResult({})]);
  result.url = 'https://example.test/page';

  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(
    sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri,
    'https://example.test/page'
  );
});

// A url that isn't a file: URL was written as given, which isn't a URI when
// it holds a space, and a url that isn't a string threw a TypeError.
test('renderSarifReport: any url gives a URI, and one that is not a string gives the placeholder', () => {
  const uri = (url) => {
    const result = makeScanResult([makeCheckResult({})]);
    result.url = url;
    return parse(renderSarifReport(result, {})).runs[0].results[0].locations[0].physicalLocation
      .artifactLocation.uri;
  };
  assert.strictEqual(uri('dist/my page.html'), 'dist/my%20page.html');
  assert.strictEqual(uri('build out\\a b#1.html'), 'build%20out/a%20b%231.html');
  assert.strictEqual(uri('C:\\x y\\a.html'), 'file:///C:/x%20y/a.html');
  assert.strictEqual(uri('https://example.test/a b'), 'https://example.test/a%20b');
  assert.strictEqual(uri('about:srcdoc'), 'about:srcdoc');
  assert.strictEqual(uri(5), 'about:blank');
  assert.strictEqual(uri({ href: 'https://example.test/' }), 'about:blank');
});

test('renderSarifReport: a null url falls back to a placeholder artifact location', () => {
  const result = makeScanResult([makeCheckResult({})]);
  result.url = null;

  const sarif = parse(renderSarifReport(result, {}));

  assert.strictEqual(
    sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri,
    'about:blank'
  );
});

test('renderSarifReport: real scan end-to-end (img-alt-present) produces a well-formed SARIF result', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="logo.png"></body></html>';
  const result = runa11yCoreOnHtml(html, { runOnly: ['img-alt-present'] });

  const sarif = parse(
    renderSarifReport(result, { toolVersion: '1.2.3', informationUri: 'https://example.test/repo' })
  );

  assert.strictEqual(sarif.runs[0].tool.driver.informationUri, 'https://example.test/repo');
  const imgResult = sarif.runs[0].results.find((r) => r.ruleId === 'img-alt-present');
  assert.ok(imgResult, 'expected an img-alt-present SARIF result');
  assert.strictEqual(imgResult.level, 'error');
  assert.match(imgResult.message.text, /alt/i);
});

test('renderSarifReport: aria-prohibited-attr mixed-tier occurrences produce both error and warning results', () => {
  const html = `<!doctype html><html><body>
    <span id="roleless_canttell" aria-label="Custom label">Visible text</span>
    <span id="roleless_fail" tabindex="0" aria-label="icon-only"></span>
  </body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: ['aria-prohibited-attr'] });
  const sarif = parse(renderSarifReport(result, {}));
  const results = sarif.runs[0].results.filter((r) => r.ruleId === 'aria-prohibited-attr');

  assert.strictEqual(results.length, 2);
  assert.deepStrictEqual(results.map((r) => r.level).sort(), ['error', 'warning']);
});

// --- degraded and minimal inputs -------------------------------------------
//
// A SARIF log is written by CI, often from whatever a scan produced on a page
// nobody controls. These cover the shapes the well-formed fixtures above never
// produce -- a rule with no WCAG mapping, an occurrence with no hint, a result
// object that is missing pieces entirely -- where the requirement is a valid
// log, not an exception.

test('renderSarifReport: a rule with no normative mappings still gets the base tags', () => {
  for (const meta of [
    null,
    undefined,
    {},
    { normativeMappings: null },
    { normativeMappings: [] }
  ]) {
    const result = makeScanResult([makeCheckResult({ meta })]);
    const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
    assert.deepStrictEqual(rule.properties.tags, ['accessibility', 'automatic']);
  }
});

test('renderSarifReport: a malformed normative mapping is skipped, the valid ones are kept', () => {
  const result = makeScanResult([
    makeCheckResult({
      meta: { normativeMappings: [null, {}, { requirement: '' }, { requirement: '4.1.2' }] }
    })
  ]);

  const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
  assert.deepStrictEqual(rule.properties.tags, ['accessibility', 'automatic', 'wcag-4.1.2']);
});

test('renderSarifReport: only WCAG Success Criteria become wcag- tags; EN 301 549 clauses get their own', () => {
  // The shape manual-review carries: a criterion, its Understanding document,
  // and the matching EN 301 549 clause, all with a `requirement` of their own.
  const result = makeScanResult([
    makeCheckResult({
      meta: {
        normativeMappings: [
          { standard: 'WCAG', version: '2.2', requirement: '2.1.1', conformanceLevel: 'A' },
          { standard: 'WCAG', version: '2.2', type: 'Understanding', requirement: '2.1.1' },
          { standard: 'EN 301 549', version: 'V3.2.1', requirement: '9.2.1.1' }
        ]
      }
    })
  ]);

  const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
  assert.deepStrictEqual(rule.properties.tags, [
    'accessibility',
    'automatic',
    'wcag-2.1.1',
    'en301549-9.2.1.1'
  ]);
});

test('renderSarifReport: a clause in two EN 301 549 versions is tagged once', () => {
  const result = makeScanResult([
    makeCheckResult({
      meta: {
        normativeMappings: [
          { standard: 'WCAG', requirement: '1.4.3', conformanceLevel: 'AA' },
          { standard: 'EN 301 549', version: 'V3.2.1', requirement: '9.1.4.3' },
          { standard: 'EN 301 549', version: 'V4.1.1', requirement: '9.1.4.3' }
        ]
      }
    })
  ]);

  const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
  assert.deepStrictEqual(rule.properties.tags, [
    'accessibility',
    'automatic',
    'wcag-1.4.3',
    'en301549-9.1.4.3'
  ]);
});

test('renderSarifReport: manual-review is tagged with its WCAG criteria, not its Understanding entries, and its own tags', () => {
  const manualReview = require('../src/checks/manual-review.js');
  const result = makeScanResult([
    makeCheckResult({
      ruleId: 'manual-review',
      type: 'manual',
      outcome: 'cantTell',
      meta: manualReview.meta
    })
  ]);

  const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
  // The rule's own tags follow (#142), less the engine's bookkeeping
  // (atomic, manual already said) and its criterion tags (wcag211).
  assert.deepStrictEqual(rule.properties.tags, [
    'accessibility',
    'manual',
    'wcag-2.1.1',
    'wcag-2.4.3',
    'wcag-2.4.7',
    'wcag2a',
    'wcag2aa',
    'nontext'
  ]);
});

test('renderSarifReport: a manual rule is tagged manual', () => {
  const result = makeScanResult([makeCheckResult({ type: 'manual', outcome: 'cantTell' })]);
  const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
  assert.ok(rule.properties.tags.includes('manual'));
});

test('renderSarifReport: a rule with no title or description falls back to its id', () => {
  const result = makeScanResult([
    makeCheckResult({ ruleId: 'bare-rule', title: null, description: null })
  ]);

  const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
  assert.strictEqual(rule.shortDescription.text, 'bare-rule');
  assert.strictEqual(rule.fullDescription.text, 'bare-rule');
});

test('renderSarifReport: a rule with a title but no description reuses the title', () => {
  const result = makeScanResult([makeCheckResult({ title: 'Only a title', description: null })]);
  const rule = parse(renderSarifReport(result, {})).runs[0].tool.driver.rules[0];
  assert.strictEqual(rule.fullDescription.text, 'Only a title');
});

test('renderSarifReport: an occurrence with no hint uses the summary alone as the message', () => {
  const result = makeScanResult([
    makeCheckResult({ occurrences: [makeOccurrence({ summary: 'Missing alt.', hint: null })] })
  ]);

  const sarifResult = parse(renderSarifReport(result, {})).runs[0].results[0];
  assert.strictEqual(sarifResult.message.text, 'Missing alt.');
});

test('renderSarifReport: an occurrence with no selector gets no logical location', () => {
  const result = makeScanResult([
    makeCheckResult({ occurrences: [makeOccurrence({ selector: null })] })
  ]);

  const location = parse(renderSarifReport(result, {})).runs[0].results[0].locations[0];
  assert.strictEqual(location.logicalLocations, undefined);
  assert.ok(location.physicalLocation);
});

test('renderSarifReport: a non-string occurrence html is reported as an empty string', () => {
  const result = makeScanResult([
    makeCheckResult({ occurrences: [makeOccurrence({ html: undefined })] })
  ]);

  const sarifResult = parse(renderSarifReport(result, {})).runs[0].results[0];
  assert.strictEqual(sarifResult.properties.html, '');
  // With no markup, the selector names the finding (round 9, A9-10).
  const selector = sarifResult.locations[0].logicalLocations[0].fullyQualifiedName;
  assert.ok(selector);
  assert.strictEqual(
    sarifResult.partialFingerprints['surea11y/violation/v2'],
    sha256(computeBaselineKey('img-alt-present', 'DEFAULT', '', [], selector))
  );
});

test('renderSarifReport: the same rule reported twice is declared once', () => {
  const result = makeScanResult([
    makeCheckResult({ occurrences: [makeOccurrence({ selector: 'img.a' })] }),
    makeCheckResult({ occurrences: [makeOccurrence({ selector: 'img.b' })] })
  ]);

  const run = parse(renderSarifReport(result, {})).runs[0];
  assert.strictEqual(run.tool.driver.rules.length, 1);
  assert.strictEqual(run.results.length, 2);
});

test('renderSarifReport: checks and occurrences that are not usable are skipped, not fatal', () => {
  const result = makeScanResult([
    null,
    makeCheckResult({ ruleId: 'no-occurrences-array', occurrences: 'nope' }),
    makeCheckResult({ occurrences: [null, makeOccurrence()] })
  ]);

  const run = parse(renderSarifReport(result, {})).runs[0];
  assert.deepStrictEqual(
    run.tool.driver.rules.map((r) => r.id),
    ['img-alt-present'],
    'a check with no occurrences array is not even declared as a rule'
  );
  assert.strictEqual(run.results.length, 1);
});

test('renderSarifReport: a missing or malformed result throws; an empty one is a valid empty log', () => {
  for (const bad of [null, undefined, {}, { checksResults: null }, { checksResults: 'x' }]) {
    assert.throws(() => renderSarifReport(bad, {}), TypeError);
  }
  const sarif = parse(renderSarifReport({ checksResults: [] }, {}));
  assert.strictEqual(sarif.version, '2.1.0');
  assert.deepStrictEqual(sarif.runs[0].results, []);
  assert.deepStrictEqual(sarif.runs[0].tool.driver.rules, []);
});

test('renderSarifReport: called with no options at all still names the tool', () => {
  const driver = parse(renderSarifReport(makeScanResult([]))).runs[0].tool.driver;

  assert.strictEqual(driver.name, 'surea11y');
  assert.strictEqual(driver.version, '0.0.0');
  assert.strictEqual(driver.informationUri, 'https://github.com/SureA11y/core');
});

test('renderSarifReport: toolVersion and informationUri are carried through when given', () => {
  const driver = parse(
    renderSarifReport(makeScanResult([]), {
      toolVersion: '9.9.9',
      informationUri: 'https://example.test/tool'
    })
  ).runs[0].tool.driver;

  assert.strictEqual(driver.version, '9.9.9');
  assert.strictEqual(driver.informationUri, 'https://example.test/tool');
});

test('renderSarifReport: a file:// url pointing at the cwd itself is an absolute file URL', () => {
  const result = makeScanResult([makeCheckResult({})]);
  result.url = pathToFileURL(process.cwd()).href;

  const sarif = parse(renderSarifReport(result, {}));

  // path.relative(cwd, cwd) is '' -- not a usable URI, so the absolute file
  // URL stands in rather than an empty artifact location.
  assert.strictEqual(
    sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri,
    pathToFileURL(process.cwd()).href
  );
});

test('renderSarifReport: artifact locations are URIs, inside the repository or absolute', () => {
  const uri = (url) => {
    const result = makeScanResult([makeCheckResult({})]);
    result.url = url;
    return parse(renderSarifReport(result, {})).runs[0].results[0].locations[0].physicalLocation
      .artifactLocation.uri;
  };
  // Inside the working directory: relative, each segment percent-encoded.
  const inside = path.join(process.cwd(), 'build out', 'a b#1.html');
  assert.strictEqual(uri(pathToFileURL(inside).href), 'build%20out/a%20b%231.html');
  // Outside it: an absolute file URL, not a path climbing out with "../".
  const outside = path.join(path.dirname(process.cwd()), 'x y', 'a.html');
  assert.strictEqual(uri(pathToFileURL(outside).href), pathToFileURL(outside).href);
  assert.ok(!uri(pathToFileURL(outside).href).includes('..'));
});

test('renderSarifReport: a finding without a summary still has message text', () => {
  const check = makeCheckResult({
    title: 'Custom check',
    occurrences: [makeOccurrence({ summary: '', hint: '' })]
  });
  const noTitle = makeCheckResult({
    ruleId: 'acme-rule',
    title: '',
    occurrences: [makeOccurrence({ summary: undefined, hint: 'Fix it.' })]
  });
  const results = parse(renderSarifReport(makeScanResult([check, noTitle]), {})).runs[0].results;
  assert.deepStrictEqual(
    results.map((r) => r.message.text),
    ['Custom check', 'acme-rule Fix it.']
  );
});

test('renderSarifReport: a baseline entry with no reasonCode or html still filters its occurrence', () => {
  const result = makeScanResult([
    makeCheckResult({
      occurrences: [makeOccurrence({ html: '', data: { details: null } })]
    })
  ]);

  const sarif = parse(
    renderSarifReport(result, { baselineEntries: [{ ruleId: 'img-alt-present' }] })
  );

  assert.deepStrictEqual(sarif.runs[0].results, []);
});

test('renderSarifReport: no baselineEntries filters nothing, and a malformed one throws', () => {
  const result = makeScanResult([makeCheckResult({})]);

  for (const baselineEntries of [null, undefined]) {
    const sarif = parse(renderSarifReport(result, { baselineEntries }));
    assert.strictEqual(sarif.runs[0].results.length, 1);
  }
  for (const baselineEntries of ['x', {}]) {
    assert.throws(
      () => renderSarifReport(result, { baselineEntries }),
      (err) => err.code === 'INVALID_BASELINE'
    );
  }
});

test('renderSarifReport: an occurrence carrying `outcome` instead of `occurrenceOutcome` is tiered by it', () => {
  const result = makeScanResult([
    makeCheckResult({
      outcome: 'fail',
      occurrences: [
        makeOccurrence({ selector: '#a', occurrenceOutcome: undefined, outcome: 'fail' }),
        makeOccurrence({ selector: '#b', occurrenceOutcome: undefined, outcome: 'cantTell' })
      ]
    })
  ]);

  const results = parse(renderSarifReport(result, {})).runs[0].results;

  assert.deepStrictEqual(
    results.map((r) => r.level),
    ['error', 'warning']
  );
});

// Core's contrast rules used to explain a notApplicable with an occurrence;
// they no longer do, and the text they couldn't measure reaches SARIF as
// contrast-computable's results. A pack's or custom rule may still attach one.
test('text no contrast rule could measure reaches SARIF as contrast-computable results', () => {
  const result = runa11yCoreOnHtml(
    '<!doctype html><html lang="en"><head><title>t</title></head><body><p style="background-image:linear-gradient(#fff,#000)">Hello world</p></body></html>',
    { engineOptions: {} }
  );

  const contrast = result.checksResults.find((c) => c.ruleId === 'contrast-minimum');
  assert.strictEqual(contrast.outcome, 'notApplicable');
  assert.deepStrictEqual(contrast.occurrences, [], 'a notApplicable names no finding');

  const sarif = parse(renderSarifReport(result, { toolVersion: '1.2.3' }));
  const ids = sarif.runs[0].results.map((r) => r.ruleId);
  assert.ok(!ids.includes('contrast-minimum'), 'not evaluated is not a violation');
  assert.ok(
    ids.includes('contrast-computable'),
    'a SARIF-only consumer still learns contrast went unchecked'
  );
});

test('a rule that explains its notApplicable reaches SARIF as a notice, never as an alert', () => {
  const result = makeScanResult([
    makeCheckResult({
      ruleId: 'explaining-rule',
      outcome: 'notApplicable',
      occurrences: [makeOccurrence({ selector: '', summary: 'Nothing here could be measured.' })]
    })
  ]);
  const sarif = parse(renderSarifReport(result, { toolVersion: '1.2.3' }));

  assert.deepStrictEqual(sarif.runs[0].results, []);
  const notices = sarif.runs[0].invocations[0].toolExecutionNotifications;
  const notice = notices.find((n) => n.associatedRule.id === 'explaining-rule');
  assert.ok(notice, 'the explanation is carried, not dropped');
  assert.strictEqual(notice.level, 'note');
  assert.strictEqual(notice.message.text, 'Nothing here could be measured.');
  assert.strictEqual(sarif.runs[0].invocations[0].executionSuccessful, true);
});

test('a run with nothing to report carries no invocations block at all', () => {
  const result = makeScanResult([makeCheckResult({ outcome: 'pass', occurrences: [] })]);
  const sarif = parse(renderSarifReport(result, { toolVersion: '1.2.3' }));

  assert.strictEqual(sarif.runs[0].invocations, undefined);
});

// A passing contrast rule describes what it checked in an occurrence
// ("All computable text meets minimum contrast"), and that became a note,
// so every clean page got an invocations block.
test('a passing rule leaves no notice, so a clean run has no invocations block', () => {
  const result = runa11yCoreOnHtml(
    '<!doctype html><html lang="en"><head><title>t</title></head><body><main><p style="color:#000;background:#fff">Hi</p></main></body></html>',
    { runOnly: { includeRuleIds: ['contrast-minimum'] } }
  );
  const contrast = result.checksResults.find((c) => c.ruleId === 'contrast-minimum');
  assert.strictEqual(contrast.outcome, 'pass');
  assert.ok(
    contrast.occurrences.some((o) => o && o.summary),
    'the passing rule describes what it checked'
  );

  const sarif = parse(renderSarifReport(result, { toolVersion: '1.2.3' }));
  assert.strictEqual(sarif.runs[0].invocations, undefined);
});

test('an occurrence with no summary produces no notice', () => {
  const result = makeScanResult([
    makeCheckResult({
      ruleId: 'silent-rule',
      outcome: 'notApplicable',
      occurrences: [makeOccurrence({ summary: undefined })]
    })
  ]);
  const sarif = parse(renderSarifReport(result, { toolVersion: '1.2.3' }));

  assert.strictEqual(sarif.runs[0].invocations, undefined);
});

test('renderSarifReport: the run records the WCAG target and profile as properties', () => {
  const result = makeScanResult([makeCheckResult({})]);
  result.engine = { ...result.engine, wcagVersion: '2.1', profile: 'en301549-v3.2.1' };
  const run = parse(renderSarifReport(result, {})).runs[0];
  assert.deepStrictEqual(run.properties, { wcagVersion: '2.1', profile: 'en301549-v3.2.1' });
});

test('renderSarifReport: the run records the opt-in rules a scan added', () => {
  const result = makeScanResult([makeCheckResult({})]);
  result.engine = { ...result.engine, wcagVersion: '2.2', optInRules: ['sample'] };
  const run = parse(renderSarifReport(result, {})).runs[0];
  assert.deepStrictEqual(run.properties, { wcagVersion: '2.2', optInRules: ['sample'] });
});

test('renderSarifReport: the run records the conditions the page was rendered under', () => {
  const result = makeScanResult([makeCheckResult({})]);
  const environment = {
    layout: true,
    viewport: { width: 1024, height: 900 },
    devicePixelRatio: 1,
    colorScheme: 'light',
    fonts: 'loaded'
  };
  result.engine = { ...result.engine, wcagVersion: '2.2', environment };
  const run = parse(renderSarifReport(result, {})).runs[0];
  assert.deepStrictEqual(run.properties, { wcagVersion: '2.2', environment });
});

test('renderSarifReport: a category becomes the run automationDetails.id', () => {
  const result = makeScanResult([makeCheckResult({})]);
  const id = (options) => parse(renderSarifReport(result, options)).runs[0].automationDetails;
  // GitHub reads the category up to the last slash, so one is added.
  assert.deepStrictEqual(id({ category: 'a11y-1024x900' }), { id: 'a11y-1024x900/' });
  assert.deepStrictEqual(id({ category: 'a11y/mobile/' }), { id: 'a11y/mobile/' });
  assert.strictEqual(id({}), undefined);
  assert.strictEqual(id({ category: '  ' }), undefined);
});

test('renderSarifReport: a result from an older engine gets no run properties', () => {
  const run = parse(renderSarifReport(makeScanResult([makeCheckResult({})]), {})).runs[0];
  assert.strictEqual('properties' in run, false);
});

// Issue #219: a rule's wcag- tags came from its own mappings, so an AA scan
// tagged contrast-enhanced wcag-1.4.6, and duplicate-id named under 2.2 was
// tagged wcag-4.1.1. A criterion the scan's level and version leave out of
// rulesResults is not named; the rule and its results stay.
test("renderSarifReport: no wcag- tag names a criterion outside the scan's level or version", () => {
  const quiet = (fn) => {
    const { warn, info } = console;
    console.warn = console.info = () => {};
    try {
      return fn();
    } finally {
      console.warn = warn;
      console.info = info;
    }
  };
  const page = (body) =>
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`;
  const grey = page('<p style="color:#777;background:#fff">Grey text</p>');
  const dup = page('<div id="a"></div><div id="a"></div>');
  const wcagTags = (sarif, ruleId) =>
    sarif.runs[0].tool.driver.rules
      .find((r) => r.id === ruleId)
      .properties.tags.filter((t) => t.startsWith('wcag-'));

  const aa = parse(
    renderSarifReport(quiet(() => runa11yCoreOnHtml(grey, { engineOptions: { wcagLevel: 'AA' } })))
  );
  assert.deepStrictEqual(wcagTags(aa, 'contrast-enhanced'), []);
  assert.deepStrictEqual(wcagTags(aa, 'contrast-computable'), ['wcag-1.4.3']);
  // The failure is still a result, as a note that says why, so it doesn't
  // fail an AA build; and the run says the level.
  const enhanced = aa.runs[0].results.filter((r) => r.ruleId === 'contrast-enhanced');
  assert.ok(enhanced.length > 0);
  for (const r of enhanced) {
    assert.strictEqual(r.level, 'note');
    assert.deepStrictEqual(r.properties.outsideTarget, {
      criteria: ['1.4.6'],
      target: 'WCAG 2.2 AA'
    });
  }
  // A rule mapped to a criterion in scope as well keeps its level.
  for (const r of aa.runs[0].results.filter((r) => r.ruleId !== 'contrast-enhanced'))
    assert.notStrictEqual(r.level, 'note');
  assert.deepStrictEqual(
    [aa.runs[0].properties.wcagVersion, aa.runs[0].properties.wcagLevel],
    ['2.2', 'AA']
  );
  // Without the level, and with the rollup named by id, 1.4.6 is named.
  const all = parse(renderSarifReport(quiet(() => runa11yCoreOnHtml(grey))));
  assert.ok(wcagTags(all, 'contrast-enhanced').includes('wcag-1.4.6'));
  assert.strictEqual(all.runs[0].properties.wcagLevel, undefined);
  const named = quiet(() =>
    runa11yCoreOnHtml(grey, {
      engineOptions: { wcagLevel: 'AA' },
      runOnly: { includeRuleIds: ['wcag-1.4.6-contrast-enhanced'] }
    })
  );
  assert.ok(wcagTags(parse(renderSarifReport(named)), 'contrast-enhanced').includes('wcag-1.4.6'));

  const byId = (engineOptions) =>
    parse(
      renderSarifReport(
        quiet(() =>
          runa11yCoreOnHtml(dup, { engineOptions, runOnly: { includeRuleIds: ['duplicate-id'] } })
        )
      )
    );
  assert.ok(!wcagTags(byId({}), 'duplicate-id').includes('wcag-4.1.1'));
  assert.ok(wcagTags(byId({ wcagVersion: '2.1' }), 'duplicate-id').includes('wcag-4.1.1'));
  // A 2.2 scan that selects 4.1.1 reports it, and names it.
  const full = parse(renderSarifReport(quiet(() => runa11yCoreOnHtml(dup))));
  assert.ok(wcagTags(full, 'duplicate-id').includes('wcag-4.1.1'));

  // A result that records no level or version names every criterion.
  const old = makeScanResult([
    makeCheckResult({
      ruleId: 'contrast-enhanced',
      meta: {
        ruleId: 'contrast-enhanced',
        normativeMappings: [{ standard: 'WCAG', requirement: '1.4.6', conformanceLevel: 'AAA' }]
      }
    })
  ]);
  assert.deepStrictEqual(wcagTags(parse(renderSarifReport(old)), 'contrast-enhanced'), [
    'wcag-1.4.6'
  ]);
  old.engine = { ...old.engine, wcagVersion: '2.2', wcagLevel: 'AA' };
  assert.deepStrictEqual(wcagTags(parse(renderSarifReport(old)), 'contrast-enhanced'), []);
});

test('renderSarifReport: a scan of several profiles names them all in the run properties', () => {
  const result = makeScanResult([makeCheckResult({})]);
  result.engine = {
    ...result.engine,
    profile: 'wcag22-aa',
    profiles: ['wcag22-aa', 'en301549-v4.1.1']
  };
  const props = parse(renderSarifReport(result)).runs[0].properties;
  assert.strictEqual(props.profile, 'wcag22-aa');
  assert.deepStrictEqual(props.profiles, ['wcag22-aa', 'en301549-v4.1.1']);
  // One profile: profile alone, as before.
  delete result.engine.profiles;
  assert.strictEqual(parse(renderSarifReport(result)).runs[0].properties.profiles, undefined);
});

// An occurrence marked as passing, in a failing check (a custom or pack
// rule's, which may report them), is no failure: SARIF reported it as an
// error, JUnit counted it, and baselines took it in.
test('a pass-tier occurrence of a failing check is no error, failure or baseline entry', () => {
  const { runa11yCoreOnHtml } = require('./helpers/runDomRulesOnHtml.js');
  const { renderJunitReport } = require('../src/junit.js');
  const { buildBaselineEntries } = require('../src/baseline.js');
  const rule = {
    id: 'tiered-probe',
    meta: {
      title: 'Tiered',
      description: 'Reports one failing and one passing paragraph.',
      tags: ['best-practice'],
      wcagSc: []
    },
    runInPage:
      "function (ctx) { var d = ctx.document; return { ruleId: ctx.rule.ruleId, outcome: 'fail', occurrences: [ctx.helpers.reportOccurrence(d.getElementById('bad'), { summary: 'bad', occurrenceOutcome: 'fail' }), ctx.helpers.reportOccurrence(d.getElementById('good'), { summary: 'good', occurrenceOutcome: 'pass' })] }; }"
  };
  const result = runa11yCoreOnHtml(
    '<!doctype html><html lang="en"><head><title>T</title></head><body><p id="bad">Bad</p><p id="good">Good</p></body></html>',
    { runOnly: ['tiered-probe'], engineOptions: { customRules: [rule] } }
  );
  const sarif = renderSarifReport(result);
  const log = typeof sarif === 'string' ? JSON.parse(sarif) : sarif;
  const errors = log.runs[0].results.filter((r) => r.ruleId === 'tiered-probe');
  assert.strictEqual(errors.length, 1);
  assert.match(JSON.stringify(errors[0].locations), /bad/);
  assert.match(String(renderJunitReport(result)), /failures="1"/);
  assert.deepStrictEqual(
    buildBaselineEntries(result).map((e) => e.selector),
    ['#bad']
  );
});
