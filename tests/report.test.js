'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { renderHtmlReport } = require('../src/report.js');
const { runa11yCoreOnHtml } = require('./helpers/runDomRulesOnHtml.js');
const { makeOccurrence, makeCheckResult, makeScanResult } = require('./helpers/fake-result');

test('renderHtmlReport: self-contained HTML with no external resource references', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const result = runa11yCoreOnHtml(html, {});
  const report = renderHtmlReport(result);

  assert.match(report, /^<!doctype html>/);
  assert.doesNotMatch(report, /\ssrc=["']https?:/);
  assert.doesNotMatch(report, /<link[^>]+href=["']https?:/);
  assert.doesNotMatch(report, /<script[^>]+src=/);
});

test('renderHtmlReport: reflects real outcome counts and rule ids from a scan', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const result = runa11yCoreOnHtml(html, { runOnly: ['img-alt-present'] });
  const report = renderHtmlReport(result, { title: 'My Report' });

  assert.match(report, /My Report/);
  assert.match(report, /img-alt-present/);
  assert.match(report, /This &lt;img&gt; has no alt attribute/);
});

test('renderHtmlReport: a rule with zero occurrences produces no card', () => {
  const passCheck = makeCheckResult({ ruleId: 'clean-rule', outcome: 'pass', occurrences: [] });
  const result = makeScanResult([passCheck]);
  const report = renderHtmlReport(result);

  assert.doesNotMatch(report, /clean-rule/);
  assert.match(report, /No fail\/cantTell rules with occurrences/);
});

test('renderHtmlReport: mixed fail-rule occurrences preserve per-occurrence outcome in technical-data rows', () => {
  const check = makeCheckResult({
    ruleId: 'mixed-rule',
    outcome: 'fail',
    occurrences: [
      makeOccurrence({ selector: 'img.fail', occurrenceOutcome: 'fail' }),
      makeOccurrence({ selector: 'img.canttell', occurrenceOutcome: 'cantTell' })
    ]
  });
  const result = makeScanResult([check]);
  const report = renderHtmlReport(result);

  assert.match(report, /"selector":"img\.fail"/);
  assert.match(report, /"selector":"img\.canttell"/);
  assert.match(report, /"outcome":"cantTell"/);
});

test('renderHtmlReport: occurrence html/selector containing script-breaking content is safely escaped, never executes or breaks out of embedded JSON', () => {
  const maliciousOccurrence = makeOccurrence({
    selector: '<img src=x onerror=alert(1)>',
    html: '</script><script>window.__xss = true;</script>',
    summary: 'Has "quotes" & <angle> brackets'
  });
  const check = makeCheckResult({ ruleId: 'xss-rule', occurrences: [maliciousOccurrence] });
  const result = makeScanResult([check]);
  const report = renderHtmlReport(result);

  // Never literally breaks out of the embedded <script type="application/json"> block.
  assert.doesNotMatch(
    report,
    /<script type="application\/json"[^>]*>[^]*<\/script><script>window\.__xss/
  );
  // The raw unescaped payload should never appear verbatim in the cards' HTML context.
  assert.doesNotMatch(report, /<img src=x onerror=alert\(1\)>/);
  // But the underlying data should still be present, safely encoded, in the embedded JSON.
  assert.match(report, /onerror/);
});

test("renderHtmlReport: WCAG rollup section reflects a real composite rule's contributors/metrics", () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const result = runa11yCoreOnHtml(html, {});
  const composite = result.rulesResults.find((r) => r.ruleId === 'wcag-1.1.1-non-text-content');
  assert.ok(composite, 'fixture result includes the expected composite rule');

  const report = renderHtmlReport(result);
  const { failCount, passCount, cantTellCount, notApplicableCount } =
    composite.data.details.metrics;
  const expectedBreakdown = `${passCount} pass / ${failCount} fail / ${cantTellCount} needs review / ${notApplicableCount} n/a`;

  assert.match(report, /WCAG 1\.1\.1/);
  assert.ok(report.includes(expectedBreakdown), expectedBreakdown);
  assert.match(report, new RegExp(composite.data.details.checksIds[0]));
});

test('renderHtmlReport: meta bar reports the locale the scan resolved to', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const report = renderHtmlReport(runa11yCoreOnHtml(html, { engineOptions: { locale: 'de' } }));

  assert.match(report, /<b>de<\/b>Sprache/);
  // The procedures below may say "angefordert" in their own sentences.
  assert.doesNotMatch(report.split('<h2 id="manual-checks-heading">')[0], /angefordert/);
});

// A locale asked for in another case resolved to the same one: it is not a
// fallback, as docs/I18N.md says.
test('renderHtmlReport: a locale asked for in capitals is not shown as a fallback', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const report = renderHtmlReport(runa11yCoreOnHtml(html, { engineOptions: { locale: 'DE' } }));

  assert.match(report, /<b>de<\/b>Sprache/);
  // The procedures below may say "angefordert" in their own sentences.
  assert.doesNotMatch(report.split('<h2 id="manual-checks-heading">')[0], /angefordert/);
});

// Shares follow the report's language, as the counts and ratios do.
test('renderHtmlReport: percentages are written in the report’s locale', () => {
  const result = makeScanResult(
    Array.from({ length: 3 }, (_, i) => makeCheckResult({ ruleId: 'r' + i, outcome: 'pass' }))
  );
  result.engine = Object.assign({}, result.engine, {
    locale: { requested: 'de', resolved: 'de', reason: 'ok' }
  });
  const report = renderHtmlReport(result);
  // German puts a no-break space before the sign.
  assert.match(report, /3 \(100,0\u00a0%\)/, 'German hero legend');
  assert.match(report, /<div class="tile-pct">0,0\u00a0%<\/div>/, 'German scorecard');
  assert.ok(!/\d\.\d%/.test(report), 'no English-style share left');

  const en = renderHtmlReport(makeScanResult([makeCheckResult({ outcome: 'pass' })]));
  assert.ok(en.includes('1 (100.0%)'));
});

test('renderHtmlReport: meta bar names the requested locale when it fell back', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const report = renderHtmlReport(runa11yCoreOnHtml(html, { engineOptions: { locale: 'ko' } }));

  assert.match(report, /<b>en<\/b>locale \(requested ko\)/);
});

test('renderHtmlReport: a report for a shipped locale is written entirely in that language', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"><img src="y.png"></body></html>';
  const report = renderHtmlReport(runa11yCoreOnHtml(html, { engineOptions: { locale: 'ja' } }));

  assert.match(report, /<html lang="ja">/);
  assert.match(report, /<h2>確認が必要な項目<\/h2>/);
  assert.match(report, /<b>ja<\/b>ロケール/);
  assert.match(report, /\(不合格、重大度: 重大\)/);
  assert.match(report, /<div class="card-snippet">この &lt;img&gt; には alt 属性がありません。/);
  // Nothing is marked as another language: what's left for a person is in
  // Japanese too.
  const [own, manual] = report.split('<h2 id="manual-checks-heading">');
  assert.doesNotMatch(own, /<span lang=|<td lang=/);
  assert.doesNotMatch(manual, / lang="en"/);

  // Every label of the English page, none of which may survive in the
  // report's own text (a procedure only in English may say "prevent").
  for (const english of [
    'Worth reviewing',
    'WCAG rollup',
    'rules run',
    'total occurrences',
    'schema version',
    'Selector:',
    'Scorecard',
    'Needs review',
    'applicable checks',
    'Prev',
    'No matching occurrences',
    'Contributing rules',
    'surea11y scan report'
  ]) {
    assert.ok(!own.includes(english), `English label left in a Japanese report: ${english}`);
  }
});

test('renderHtmlReport: a dictionary supplied at scan time keeps English labels and tags the findings', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const result = runa11yCoreOnHtml(html, {
    engineOptions: {
      locale: 'nl',
      messages: { nl: { img_altPresent_summary_fail: 'Het alt-attribuut ontbreekt op <img>.' } }
    }
  });
  const report = renderHtmlReport(result);

  assert.equal(result.engine.locale.resolved, 'nl');
  assert.match(report, /<html lang="en">/);
  assert.match(report, /<h2>Worth reviewing<\/h2>/);
  // Only the string the dictionary translated is marked; its English hint,
  // other rules' English text and English rollup titles are not.
  assert.match(
    report,
    /<div class="card-snippet"><span lang="nl">Het alt-attribuut ontbreekt op &lt;img&gt;\.<\/span> — Add an alt attribute/
  );
  assert.doesNotMatch(report, /<td lang="nl">/);
  const json = report.match(
    /<script type="application\/json" id="report-data">([\s\S]*?)<\/script>/
  )[1];
  const marked = JSON.parse(json)
    .filter((row) => row.summaryLang)
    .map((row) => `${row.ruleId}:${row.summaryLang}`);
  assert.deepEqual([...new Set(marked)], ['img-alt-present:nl']);
});

test('renderHtmlReport: an English scan adds no lang attributes to rule text', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>T</title></head><body><img src="x.png"></body></html>';
  const report = renderHtmlReport(runa11yCoreOnHtml(html));

  assert.doesNotMatch(report, /class="card-snippet" lang=/);
  assert.doesNotMatch(report, /<span lang=|<td lang=|"summaryLang":"[a-z]/);
});

test('renderHtmlReport: a result from an engine without engine.locale gets no locale chip', () => {
  const check = makeCheckResult({ ruleId: 'some-rule', outcome: 'pass', occurrences: [] });
  const report = renderHtmlReport(makeScanResult([check]));

  assert.doesNotMatch(report, /<\/b>locale/);
});

test('renderHtmlReport: a hostile locale string cannot break out of the meta bar', () => {
  const check = makeCheckResult({ ruleId: 'some-rule', outcome: 'pass', occurrences: [] });
  const result = makeScanResult([check]);
  result.engine.locale = {
    requested: '<img src=x onerror=alert(1)>',
    resolved: 'en',
    reason: 'unknown-locale'
  };

  const report = renderHtmlReport(result);

  assert.doesNotMatch(report, /<img src=x onerror/);
  assert.match(report, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

// Escaping assertions prove the characters were transformed; this proves the
// result: the report is opened from disk, so nothing an occurrence carries may
// run when it is.
test('renderHtmlReport: adversarial occurrence content cannot execute when the report is opened', () => {
  const { JSDOM } = require('jsdom');

  const payloads = [
    '</script><script>window.__pwned=1</script>',
    '<img src=x onerror="window.__pwned=1">',
    '<svg onload="window.__pwned=1"></svg>',
    '" onmouseover="window.__pwned=1',
    '"}]</script><script>window.__pwned=1</script><script>[{"a":"',
    '\\"}]</script><script>window.__pwned=1</script>'
  ];

  for (const payload of payloads) {
    const occurrence = makeOccurrence({
      selector: payload,
      html: payload,
      summary: payload,
      hint: payload
    });
    const result = makeScanResult([makeCheckResult({ occurrences: [occurrence] })]);

    const dom = new JSDOM(renderHtmlReport(result), { runScripts: 'dangerously' });
    const handlers = [...dom.window.document.querySelectorAll('*')].filter((el) =>
      [...el.attributes].some((a) => /^on/i.test(a.name))
    );

    assert.equal(dom.window.__pwned, undefined, `payload executed: ${payload}`);
    assert.deepEqual(handlers, [], `payload produced an event handler: ${payload}`);
    dom.window.close();
  }
});

// --- hero headline, per scan shape -----------------------------------------
//
// The headline is the first (and for many readers only) sentence of the
// report, and it says something different for each shape a scan can come back
// in. Each shape is asserted here so a wording change cannot silently make one
// of them read wrong.

function scanWithOutcomes(outcomes) {
  return makeScanResult(
    outcomes.map((outcome, i) =>
      makeCheckResult({
        ruleId: `rule-${i}`,
        outcome,
        occurrences:
          outcome === 'fail' || outcome === 'cantTell'
            ? [makeOccurrence({ selector: `#el-${i}` })]
            : []
      })
    )
  );
}

test('renderHtmlReport: with failures, the headline counts them and points below', () => {
  const report = renderHtmlReport(scanWithOutcomes(['fail', 'fail', 'pass']));

  assert.match(report, /<strong>1<\/strong> of <strong>3<\/strong> applicable checks passed/);
  assert.match(report, /<strong>2<\/strong> failures need attention below/);
});

test('renderHtmlReport: a single failure is described in the singular', () => {
  const report = renderHtmlReport(scanWithOutcomes(['fail', 'pass']));

  assert.match(report, /<strong>1<\/strong> failure needs attention below/);
  assert.doesNotMatch(report, /failures need attention/);
});

test('renderHtmlReport: with no failures but open questions, the headline asks for review', () => {
  const report = renderHtmlReport(scanWithOutcomes(['cantTell', 'cantTell', 'pass']));

  assert.match(
    report,
    /<strong>1<\/strong> of <strong>3<\/strong> applicable checks passed, with <strong>2<\/strong> needing manual review/
  );
  assert.doesNotMatch(report, /need[s]? attention below/);
});

test('renderHtmlReport: a clean scan says so without qualification', () => {
  const report = renderHtmlReport(scanWithOutcomes(['pass', 'pass']));

  assert.match(report, /All <strong>2<\/strong> applicable checks passed\./);
});

// An empty findings table left its headers heading no cell (1.3.1).
test('renderHtmlReport: a findings table with no occurrence holds one cell saying so, in the report locale', () => {
  const page =
    '<!doctype html><html lang="en"><head><title>t</title></head><body><main><img src="a.png" alt="A cat"></main></body></html>';
  for (const [locale, text] of [
    ['en', 'This scan recorded no occurrences.'],
    ['fr', 'Cette analyse n’a relevé aucune occurrence.']
  ]) {
    const report = renderHtmlReport(
      runa11yCoreOnHtml(page, {
        runOnly: { includeRuleIds: ['img-alt-present'] },
        engineOptions: { locale }
      })
    );
    assert.ok(
      report.includes(
        `<tbody id="findings-body"><tr><td colspan="5" class="empty-row">${text}</td></tr></tbody>`
      ),
      locale
    );
  }
  // With occurrences, the rows come from the page's script.
  assert.match(
    renderHtmlReport(runa11yCoreOnHtml(page.replace(' alt="A cat"', ''))),
    /<tbody id="findings-body"><\/tbody>/
  );
});

test('renderHtmlReport: a scan where nothing applied says nothing applied', () => {
  const report = renderHtmlReport(scanWithOutcomes(['notApplicable', 'notApplicable']));

  assert.match(report, /No applicable checks ran for this scan\./);
  assert.doesNotMatch(report, /applicable checks passed/);
});

test('renderHtmlReport: a result with no checks at all still renders a report', () => {
  const report = renderHtmlReport(makeScanResult([]));

  assert.match(report, /^<!doctype html>/);
  assert.match(report, /No applicable checks ran for this scan\./);
});

// --- WCAG rollup section ---------------------------------------------------

function makeComposite(overrides = {}) {
  return {
    ruleId: 'wcag-1.1.1',
    outcome: 'fail',
    title: 'Non-text Content',
    meta: {
      normativeMappings: [{ standard: 'WCAG', requirement: '1.1.1', level: 'A' }]
    },
    data: {
      details: {
        metrics: { passCount: 1, failCount: 2, cantTellCount: 3, notApplicableCount: 4 },
        checksIds: ['img-alt-present', 'area-alt-present']
      }
    },
    ...overrides
  };
}

test('renderHtmlReport: the WCAG rollup names the EN 301 549 clause once per clause', () => {
  const result = makeScanResult([]);
  result.rulesResults = [
    makeComposite({
      meta: {
        normativeMappings: [
          { standard: 'WCAG', requirement: '1.1.1', level: 'A' },
          { standard: 'EN 301 549', version: 'V3.2.1', requirement: '9.1.1.1' },
          { standard: 'EN 301 549', version: 'V4.1.1', requirement: '9.1.1.1' }
        ]
      }
    })
  ];
  const report = renderHtmlReport(result);

  assert.strictEqual(report.match(/EN 301 549 9\.1\.1\.1/g).length, 1);
});

test('renderHtmlReport: a rollup row with no EN 301 549 clause gets no EN label', () => {
  const result = makeScanResult([]);
  result.rulesResults = [makeComposite({})];
  assert.doesNotMatch(renderHtmlReport(result), /EN 301 549/);
});

test('renderHtmlReport: the WCAG rollup groups composites under their conformance level', () => {
  const result = makeScanResult([]);
  result.rulesResults = [
    makeComposite({ ruleId: 'wcag-1.1.1' }),
    makeComposite({
      ruleId: 'wcag-1.4.3',
      title: 'Contrast (Minimum)',
      meta: { normativeMappings: [{ requirement: '1.4.3', level: 'AA' }] }
    }),
    makeComposite({
      ruleId: 'wcag-1.4.6',
      title: 'Contrast (Enhanced)',
      meta: { normativeMappings: [{ requirement: '1.4.6', level: 'AAA' }] }
    })
  ];

  const report = renderHtmlReport(result);

  for (const level of ['Level A', 'Level AA', 'Level AAA']) {
    assert.match(report, new RegExp(`wcag-level-heading">${level}<`));
  }
  assert.match(report, /WCAG 1\.4\.3/);
  assert.match(report, /1 pass \/ 2 fail \/ 3 needs review \/ 4 n\/a/);
  assert.match(report, /img-alt-present, area-alt-present/);
});

test('renderHtmlReport: a composite with no usable mapping lands in the unmapped section', () => {
  const result = makeScanResult([]);
  result.rulesResults = [
    makeComposite({ ruleId: 'no-meta', meta: null }),
    makeComposite({ ruleId: 'no-mappings', meta: { normativeMappings: null } }),
    makeComposite({ ruleId: 'empty-mappings', meta: { normativeMappings: [] } }),
    makeComposite({ ruleId: 'no-level', meta: { normativeMappings: [{ requirement: '9.9.9' }] } }),
    makeComposite({
      ruleId: 'unknown-level',
      meta: { normativeMappings: [{ requirement: '8.8.8', level: 'AAAA' }] }
    })
  ];

  const report = renderHtmlReport(result);

  assert.match(report, /wcag-level-heading">Level \(unmapped\)</);
  assert.match(report, /WCAG \(unmapped\)/);
  // A level the grouping does not know about still shows up rather than
  // vanishing from the rollup.
  assert.match(report, /WCAG 8\.8\.8/);
  assert.doesNotMatch(report, /wcag-level-heading">Level AAAA</);
});

test('renderHtmlReport: a composite with no title falls back to its id, and no metrics to zeroes', () => {
  const result = makeScanResult([]);
  result.rulesResults = [makeComposite({ ruleId: 'bare-composite', title: null, data: null })];

  const report = renderHtmlReport(result);

  assert.match(report, /bare-composite/);
  assert.match(report, /0 pass \/ 0 fail \/ 0 needs review \/ 0 n\/a/);
});

test('renderHtmlReport: a composite with an unrecognized outcome is chipped as not applicable', () => {
  const result = makeScanResult([]);
  result.rulesResults = [makeComposite({ outcome: 'something-new' })];

  const report = renderHtmlReport(result);
  assert.match(report, /wcag-table/);
});

test('renderHtmlReport: a scan with no composites says so instead of rendering an empty table', () => {
  const report = renderHtmlReport(makeScanResult([]));

  assert.match(report, /No WCAG composite rollups available for this scan/);
});

// --- cards -----------------------------------------------------------------

test('renderHtmlReport: a rule with one occurrence gets no count badge or representative note', () => {
  const check = makeCheckResult({ occurrences: [makeOccurrence({ selector: '#only' })] });
  const report = renderHtmlReport(makeScanResult([check]));

  assert.doesNotMatch(report, /card-count">×/);
  assert.doesNotMatch(report, /Selector\/summary above are from one representative occurrence/);
});

test('renderHtmlReport: a mixed-tier rule reports both tiers in its count badge', () => {
  const check = makeCheckResult({
    occurrences: [
      makeOccurrence({ selector: '#a', occurrenceOutcome: 'fail' }),
      makeOccurrence({ selector: '#b', occurrenceOutcome: 'fail' }),
      makeOccurrence({ selector: '#c', occurrenceOutcome: 'cantTell' })
    ]
  });

  const report = renderHtmlReport(makeScanResult([check]));

  assert.match(report, /× 3 \(2 fail \/ 1 needs review\)/);
  assert.match(report, /3 total on this rule/);
});

test('renderHtmlReport: a single-tier rule with many occurrences gets a plain count', () => {
  const check = makeCheckResult({
    occurrences: [makeOccurrence({ selector: '#a' }), makeOccurrence({ selector: '#b' })]
  });

  const report = renderHtmlReport(makeScanResult([check]));

  assert.match(report, /card-count">× 2</);
  assert.doesNotMatch(report, /needs review\)/);
});

test('renderHtmlReport: a card falls back to the first occurrence when none matches the card outcome', () => {
  // getCardOutcome returns the rule's own outcome when no occurrence carries a
  // fail/cantTell tier, so nothing in the list matches it.
  const check = makeCheckResult({
    outcome: 'cantTell',
    occurrences: [makeOccurrence({ selector: '#first', occurrenceOutcome: 'pass' })]
  });
  // Force the rule outcome past the tier resolution so the find() misses.
  check.occurrences[0].outcome = 'pass';
  check.outcome = 'fail';

  const report = renderHtmlReport(makeScanResult([check]));
  assert.match(report, /#first/);
});

test('renderHtmlReport: an occurrence with no selector or hint renders without them', () => {
  const check = makeCheckResult({
    occurrences: [
      makeOccurrence({ selector: null, hint: null, summary: 'Summary only.', html: null })
    ]
  });

  const report = renderHtmlReport(makeScanResult([check]));

  assert.match(report, /<code>\(none\)<\/code>/);
  assert.match(report, /Summary only\./);
});

test('renderHtmlReport: a rule with no normative mappings renders no WCAG chips', () => {
  for (const meta of [null, {}, { normativeMappings: null }]) {
    const check = makeCheckResult({ meta });
    const report = renderHtmlReport(makeScanResult([check]));
    assert.match(report, /card-meta"><\/div>/);
  }
});

test('renderHtmlReport: only WCAG Success Criteria are chipped as WCAG', () => {
  const check = makeCheckResult({
    meta: {
      normativeMappings: [
        { standard: 'WCAG', version: '2.2', requirement: '2.1.1', conformanceLevel: 'A' },
        { standard: 'WCAG', version: '2.2', type: 'Understanding', requirement: '2.1.1' },
        { standard: 'EN 301 549', version: 'V3.2.1', requirement: '9.2.1.1' }
      ]
    }
  });
  const report = renderHtmlReport(makeScanResult([check]));

  assert.strictEqual(report.match(/>WCAG 2\.1\.1</g).length, 1);
  assert.doesNotMatch(report, /WCAG 9\.2\.1\.1/);
});

test('renderHtmlReport: past the card cap, the rest are pointed at the technical data', () => {
  const checks = Array.from({ length: 30 }, (_, i) =>
    makeCheckResult({
      ruleId: `rule-${String(i).padStart(2, '0')}`,
      occurrences: [makeOccurrence({ selector: `#el-${i}` })]
    })
  );

  const report = renderHtmlReport(makeScanResult(checks));

  assert.match(report, /Showing the 24 highest-priority rules of 30 with issues/);
});

// --- flattened occurrence rows ---------------------------------------------

test('renderHtmlReport: a check with no occurrences array contributes no technical rows', () => {
  const check = makeCheckResult({ occurrences: 'not an array' });
  const report = renderHtmlReport(makeScanResult([check]));

  assert.match(report, /No fail\/cantTell rules with occurrences on this scan\./);
});

test('renderHtmlReport: occurrence fields that are missing become empty strings, not "undefined"', () => {
  const check = makeCheckResult({
    occurrences: [{ occurrenceOutcome: 'fail' }, { occurrenceOutcome: 'cantTell' }]
  });

  const report = renderHtmlReport(makeScanResult([check]));

  assert.doesNotMatch(report, /"selector":null/);
  assert.match(report, /"selector":""/);
  assert.match(report, /"html":""/);
  assert.match(report, /"summary":""/);
  assert.match(report, /"hint":""/);
});

test('renderHtmlReport: an occurrence with no tier of its own inherits the rule outcome in the rows', () => {
  const check = makeCheckResult({
    outcome: 'notApplicable',
    occurrences: [makeOccurrence({ selector: '#x', occurrenceOutcome: undefined })]
  });

  const report = renderHtmlReport(makeScanResult([check]));

  assert.match(report, /"outcome":"notApplicable"/);
});

// --- header and meta bar ---------------------------------------------------

test('renderHtmlReport: a missing result throws; one with no url, engine or rollups renders every section', () => {
  for (const bad of [null, undefined, {}, { checksResults: 'x', rulesResults: 'x' }]) {
    assert.throws(() => renderHtmlReport(bad), TypeError);
  }
  for (const bare of [{ checksResults: [] }, { checksResults: [], rulesResults: 'x' }]) {
    const report = renderHtmlReport(bare);

    assert.match(report, /^<!doctype html>/);
    assert.match(report, /\(no url\)/);
    assert.match(report, /<b>\?<\/b>engine/);
    assert.match(report, /<b>\?<\/b>schema version/);
  }
});

test('renderHtmlReport: an occurrence carrying `outcome` instead of `occurrenceOutcome` is tiered by it', () => {
  const check = makeCheckResult({
    outcome: 'fail',
    occurrences: [
      makeOccurrence({ selector: '#a', occurrenceOutcome: undefined, outcome: 'fail' }),
      makeOccurrence({ selector: '#b', occurrenceOutcome: undefined, outcome: 'cantTell' })
    ]
  });

  const report = renderHtmlReport(makeScanResult([check]));

  assert.match(report, /\u00d7 2 \(1 fail \/ 1 needs review\)/);
});

test('renderHtmlReport: the meta bar shows the WCAG target and profile when the result has them', () => {
  const result = makeScanResult([]);
  result.engine = { ...result.engine, wcagVersion: '2.1', profile: 'en301549-v3.2.1' };
  const report = renderHtmlReport(result);
  assert.match(report, /<b>WCAG 2\.1<\/b>target/);
  assert.match(report, /<b>en301549-v3\.2\.1<\/b>profile/);
});

test('renderHtmlReport: a result without a target or profile gets no chips for them', () => {
  const report = renderHtmlReport(makeScanResult([]));
  assert.doesNotMatch(report, /<\/b>target</);
  assert.doesNotMatch(report, /<\/b>profile</);
  assert.doesNotMatch(report, /<\/b>opt-in rules</);
});

test('renderHtmlReport: the meta bar names the opt-in rules a run added, in the report locale', () => {
  const result = makeScanResult([]);
  result.engine = { ...result.engine, wcagVersion: '2.2', optInRules: ['sample'] };
  assert.match(renderHtmlReport(result), /<b>sample<\/b>opt-in rules/);
  const fr = {
    ...result,
    engine: { ...result.engine, locale: { requested: 'fr', resolved: 'fr', reason: 'ok' } }
  };
  assert.match(renderHtmlReport(fr), /<b>sample<\/b>règles activées explicitement/);
  result.engine.optInRules = [];
  assert.doesNotMatch(renderHtmlReport(result), /opt-in rules/);
});

test('renderHtmlReport: the meta bar shows the conditions the page was rendered under', () => {
  const result = makeScanResult([]);
  result.engine = {
    ...result.engine,
    environment: {
      layout: true,
      viewport: { width: 1024, height: 900 },
      devicePixelRatio: 1,
      colorScheme: 'dark',
      fonts: 'loaded'
    }
  };
  let report = renderHtmlReport(result);
  assert.match(report, /<b>1024\u00d7900<\/b>viewport/);
  assert.match(report, /<b>dark<\/b>color scheme/);
  // Loaded fonts are the normal case and get no chip.
  assert.doesNotMatch(report, /web fonts/);

  result.engine.environment = {
    ...result.engine.environment,
    devicePixelRatio: 2,
    fonts: 'loading'
  };
  report = renderHtmlReport(result);
  assert.match(report, /<b>1024\u00d7900 @2x<\/b>viewport/);
  assert.match(report, /<b>loading<\/b>web fonts/);

  result.engine.environment = { layout: false };
  report = renderHtmlReport(result);
  assert.match(report, /<b>none<\/b>layout/);
  assert.doesNotMatch(report, /viewport</);

  delete result.engine.environment;
  assert.doesNotMatch(renderHtmlReport(result), /<\/b>(layout|viewport)</);
});

test('renderHtmlReport: cards cap a long selector and summary, the table keeps them whole', () => {
  const selector = `html > body > ${'div > '.repeat(60)}img`;
  const summary = `This <img> has no alt attribute. ${'Context. '.repeat(40)}`.trim();
  const result = {
    checksResults: [
      makeCheckResult({
        ruleId: 'img-alt-present',
        outcome: 'fail',
        occurrences: [{ selector, summary, hint: 'Add an alt attribute.', html: '<img>' }]
      })
    ],
    rulesResults: []
  };
  const report = renderHtmlReport(result);
  const card = report.slice(
    report.indexOf('<div class="card">'),
    report.indexOf('<h2>', report.indexOf('<div class="card">'))
  );

  assert.ok(!card.includes(selector), 'card shows the full selector');
  assert.match(card, /<code>html &gt; body &gt; (div &gt; )+[^<]*…<\/code>/);
  assert.match(
    card,
    /This &lt;img&gt; has no alt attribute\. (Context\. )+[^<]*… — Add an alt attribute\./
  );
  const data = JSON.parse(report.match(/id="report-data">(.*?)<\/script>/)[1]);
  assert.equal(data[0].selector, selector);
  assert.equal(data[0].summary, summary);
});

// "Closest to the limit": each measuring rule's margin, in whole pixels and
// two-decimal ratios, with "less than" when there is under one unit of room.
test('report: a margins table shows how close each measuring rule came', () => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head>
     <body style="background:#fff;color:#000"><p id="grey" style="color:#767676">Grey text</p></body></html>`
  );
  const contrast = result.checksResults.find((r) => r.ruleId === 'contrast-minimum');
  assert.ok(contrast.margin, 'the scan has a contrast margin');
  // A pixel margin added by hand: jsdom has no layout to measure one.
  result.checksResults.push({
    ...contrast,
    ruleId: 'target-size-minimum',
    margin: {
      measure: 'target-size-px',
      unit: 'px',
      limit: 'min',
      threshold: 24,
      value: 24.4,
      headroom: 0.4,
      measuredCount: 3,
      selector: '#snug'
    }
  });

  const report = renderHtmlReport(result);
  assert.match(report, /<h2 id="margins-heading">Closest to the limit<\/h2>/);
  assert.match(report, /4\.54:1<\/td>\s*<td>at least 4\.5:1<\/td>\s*<td>0\.04<\/td>/);
  assert.match(report, /24 px<\/td>\s*<td>at least 24 px<\/td>\s*<td>less than 1 px<\/td>/);
  assert.match(report, /<code>#snug<\/code>/);
  assert.ok(
    report.indexOf('Closest to the limit') > report.indexOf('Worth reviewing') &&
      report.indexOf('Closest to the limit') < report.indexOf('WCAG rollup'),
    'after the cards, before the rollup'
  );
});

test('report: no margins, no margins table', () => {
  const report = renderHtmlReport(makeScanResult([makeCheckResult()]));
  assert.ok(!report.includes('Closest to the limit'));
});

test('renderHtmlReport: a result with a timestamp renders the same page every time, dated by it', () => {
  const result = { ...makeScanResult([]), timestamp: '2026-10-05T12:34:56.000Z' };
  const first = renderHtmlReport(result);
  assert.equal(renderHtmlReport(result), first);
  assert.match(first, /<title>[^<]*2026[^<]*12:34:56[^<]*UTC[^<]*<\/title>/);
  // Without one, the time of rendering stands in, as before.
  assert.match(
    renderHtmlReport(makeScanResult([])),
    new RegExp(String(new Date().getUTCFullYear()))
  );
});

// The report's own text meets WCAG 1.4.3 (#137): its pass and fail chips
// were 3.0:1 and 4.1:1 on their tints.
test('renderHtmlReport: every inline text color meets 4.5:1 on its inline background', () => {
  const result = runa11yCoreOnHtml(
    '<!doctype html><html lang="en"><head><title>t</title></head><body><main><img src="a.png"><img src="b.png" alt="B"><p style="color:#bbb">Faint</p></main></body></html>'
  );
  const html = renderHtmlReport(result);
  const luminance = (hex) => {
    const n = hex.replace('#', '');
    const full = n.length === 3 ? n.replace(/./g, '$&$&') : n;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
    const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const pairs = [];
  for (const [, style] of html.matchAll(/style="([^"]*)"/g)) {
    const bg = style.match(/background:\s*(#[0-9a-f]{3,6})\b/i);
    const fg = style.match(/(?:^|;)\s*color:\s*(#[0-9a-f]{3,6})\b/i);
    if (bg && fg) pairs.push([fg[1], bg[1]]);
  }
  assert.ok(pairs.length >= 4, 'chips with inline colors were rendered');
  for (const [fg, bg] of pairs) {
    assert.ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}:1`);
  }
});

test('renderHtmlReport: cards go fail before cantTell, then most severe first, then by occurrence count', () => {
  const occ = (n) => Array.from({ length: n }, (_, i) => makeOccurrence({ selector: `#e${i}` }));
  const result = makeScanResult([
    makeCheckResult({
      ruleId: 'many-minor',
      outcome: 'fail',
      severity: 'minor',
      occurrences: occ(10)
    }),
    makeCheckResult({
      ruleId: 'one-critical',
      outcome: 'fail',
      severity: 'critical',
      occurrences: occ(1)
    }),
    makeCheckResult({
      ruleId: 'two-serious',
      outcome: 'fail',
      severity: 'serious',
      occurrences: occ(2)
    }),
    makeCheckResult({
      ruleId: 'three-serious',
      outcome: 'fail',
      severity: 'serious',
      occurrences: occ(3)
    }),
    makeCheckResult({
      ruleId: 'ask-critical',
      outcome: 'cantTell',
      severity: 'critical',
      occurrences: occ(1)
    })
  ]);
  const report = renderHtmlReport(result);
  const order = [...report.matchAll(/<span class="card-title"><strong>([^<]+)<\/strong>/g)].map(
    (m) => m[1]
  );
  assert.deepStrictEqual(order, [
    'one-critical',
    'three-serious',
    'two-serious',
    'many-minor',
    'ask-critical'
  ]);
});

test('renderHtmlReport: with no failure, the report says that is not a conformance claim', () => {
  const ask = makeScanResult([
    makeCheckResult({ ruleId: 'r1', outcome: 'pass', occurrences: [] }),
    makeCheckResult({ ruleId: 'r2', outcome: 'cantTell', occurrences: [makeOccurrence({})] })
  ]);
  assert.match(
    renderHtmlReport(ask),
    /<p class="hero-note">No rule failed, which is not a claim that the page conforms/
  );
  const failing = makeScanResult([
    makeCheckResult({ ruleId: 'r3', outcome: 'fail', occurrences: [makeOccurrence({})] })
  ]);
  assert.doesNotMatch(renderHtmlReport(failing), /<p class="hero-note">/);
  const nothing = makeScanResult([
    makeCheckResult({ ruleId: 'r4', outcome: 'notApplicable', occurrences: [] })
  ]);
  assert.doesNotMatch(
    renderHtmlReport(nothing),
    /<p class="hero-note">/,
    'nothing applied: nothing to qualify'
  );
  const french = Object.assign({}, ask, {
    engine: Object.assign({}, ask.engine, {
      locale: { requested: 'fr', resolved: 'fr', reason: 'ok' }
    })
  });
  assert.match(
    renderHtmlReport(french),
    /Aucune règle n’a échoué, ce qui ne signifie pas que la page est conforme/
  );
});

test("renderHtmlReport: two versions of a standard's rollups get a table each, naming the version", () => {
  const result = makeScanResult([makeCheckResult({})]);
  result.standards = [{ key: 'acme', standard: 'Acme Standard' }];
  const rollup = (version, criterion) => ({
    ruleId: `acme-${version}-${criterion}`,
    title: 'Images have a text alternative',
    outcome: 'fail',
    meta: {
      standard: 'Acme Standard',
      normativeMappings: [{ standard: 'Acme Standard', version, requirement: criterion }]
    },
    data: { details: { standard: 'Acme Standard', version, criterion, checksIds: [] } }
  });
  result.rulesResults = [rollup('V4', '1.1'), rollup('V3', '1.1'), rollup('V3', '1.2')];
  const report = renderHtmlReport(result);
  const headings = report.match(/<h2 id="standard-rollup-\d+">[^<]*/g).map((h) => h.split('>')[1]);
  assert.deepStrictEqual(headings, ['Acme Standard V3 rollup', 'Acme Standard V4 rollup']);
  const cells = (i) =>
    report
      .split(`id="standard-rollup-${i}"`)[1]
      .split('<h2')[0]
      .match(/<td class="sc-cell">[^<]*/g)
      .map((td) => td.split('>')[1]);
  assert.deepStrictEqual(cells(0), ['Acme Standard V3 1.1', 'Acme Standard V3 1.2']);
  assert.deepStrictEqual(cells(1), ['Acme Standard V4 1.1']);
  // One version: one table, as before.
  result.rulesResults = [rollup('V3', '1.1')];
  const one = renderHtmlReport(result);
  assert.match(one, /<h2 id="standard-rollup-0">Acme Standard rollup<\/h2>/);
  assert.match(one, /<td class="sc-cell">Acme Standard 1\.1/);
});

const linksCard = (html) => {
  const from = html.indexOf('<strong>identical-links-same-purpose</strong>');
  return html.slice(from, html.indexOf('<h2', from));
};
const linksReport = (occurrences, outcome = 'cantTell') =>
  linksCard(
    renderHtmlReport(
      makeScanResult([
        makeCheckResult({ ruleId: 'identical-links-same-purpose', outcome, occurrences })
      ])
    )
  );
const linkNamed = (name, n) =>
  Array.from({ length: n }, (_, i) =>
    makeOccurrence({
      occurrenceOutcome: 'cantTell',
      selector: `#${name}${i}`,
      html: `<a href="/${i}">${name}</a>`,
      data: { details: { name } }
    })
  );

test('renderHtmlReport: a review card lists the questions its elements share, largest first', () => {
  const card = linksReport([
    ...linkNamed('Buy', 2),
    ...linkNamed('More', 3),
    ...linkNamed('One', 1)
  ]);
  assert.match(card, /<summary>3 questions for 6 elements<\/summary>/);
  const items = card.match(/<li>.*?<\/li>/g);
  assert.equal(items.length, 3);
  assert.match(items[0], /&gt;More&lt;.*#More0.*× 3/);
  assert.match(items[1], /&gt;Buy&lt;.*× 2/);
  assert.match(items[2], /&gt;One&lt;.*× 1/);
});

test('renderHtmlReport: a review card with one question says so, and one with none shared says nothing', () => {
  assert.match(linksReport(linkNamed('More', 3)), /One question for these 3 elements/);
  const alone = linksReport([...linkNamed('A', 1), ...linkNamed('B', 1)]);
  assert.doesNotMatch(alone, /question/i);
});

test('renderHtmlReport: past ten questions, a review card counts the rest', () => {
  const names = (n) => Array.from({ length: n }, (_, i) => linkNamed(`n${i}x`, 2)).flat();
  const eleven = linksReport(names(11));
  assert.equal(eleven.match(/<li>/g).length, 10);
  assert.match(eleven, /\+1 more question:/);
  assert.match(linksReport(names(12)), /\+2 more questions:/);
});

test('renderHtmlReport: a failing card lists no questions', () => {
  const card = linksReport(
    [makeOccurrence({ occurrenceOutcome: 'fail' }), ...linkNamed('More', 3)],
    'fail'
  );
  assert.doesNotMatch(card, /questions? for/i);
});

const imageCheck = (ruleId, reasonCode, names, more = {}) =>
  makeCheckResult({
    ruleId,
    outcome: 'cantTell',
    occurrences: names.map((name) =>
      makeOccurrence({
        occurrenceOutcome: 'cantTell',
        selector: `#${name}`,
        html: `<img src="/${name}.png">`,
        data: { details: { reasonCode } }
      })
    ),
    ...more
  });
const names = (n) => Array.from({ length: n }, (_, i) => `i${i}`);
const taskCard = (html, title) => {
  const from = html.indexOf(`<strong>${title}</strong>`);
  assert.ok(from > 0, `no card "${title}"`);
  return html.slice(from, html.indexOf('</div>\n    </div>', from));
};

test('renderHtmlReport: image checks of several rules are one card that lists every image', () => {
  const html = renderHtmlReport(
    makeScanResult([
      imageCheck('img-alt-quality', 'TEXT_ALTERNATIVE_REVIEW', ['a', 'b']),
      imageCheck('svg-text-alternative-quality', 'TEXT_ALTERNATIVE_REVIEW', ['c'])
    ])
  );
  const card = taskCard(html, 'Images with a description');
  assert.deepEqual(card.match(/#[abc](?=<)/g), ['#a', '#b', '#c']);
  assert.match(card, /To check: 3/);
  assert.match(card, /Rules: img-alt-quality, svg-text-alternative-quality/);
  assert.doesNotMatch(card, /There may be more than these/);
  assert.doesNotMatch(html, /<strong>img-alt-quality<\/strong>/);
  assert.match(html, /Questions for a person: 1, about 3 elements/);
});

test('renderHtmlReport: an image with a sign of a problem keeps its rule card', () => {
  const check = imageCheck('img-alt-quality', 'TEXT_ALTERNATIVE_REVIEW', ['a', 'b']);
  check.occurrences[1].data.details.altSignal = 'file-name';
  check.occurrences[1].lean = { toward: 'fail', why: 'w', signals: [] };
  const html = renderHtmlReport(makeScanResult([check]));
  assert.doesNotMatch(taskCard(html, 'Images with a description'), /#b</);
  assert.match(html.slice(html.indexOf('<strong>img-alt-quality</strong>')), /#b</);
  assert.match(html, /Questions for a person: 2, about 2 elements/);
});

test('renderHtmlReport: a task card counts the images it does not show, and says when a rule left some out', () => {
  const html = renderHtmlReport(
    makeScanResult([
      imageCheck('img-alt-decorative', 'EXCLUDED_ELEMENT_REVIEW', names(103)),
      imageCheck('img-alt-quality', 'TEXT_ALTERNATIVE_REVIEW', ['a'], {
        data: { details: { truncated: true } }
      })
    ])
  );
  const hidden = taskCard(html, 'Images hidden from screen readers');
  assert.equal(hidden.match(/<li><code>/g).length, 100);
  assert.match(hidden, /Not shown here: 3\./);
  assert.match(taskCard(html, 'Images with a description'), /There may be more than these/);
});

test('renderHtmlReport: a report with only failures counts no questions', () => {
  const html = renderHtmlReport(
    makeScanResult([
      makeCheckResult({
        ruleId: 'img-alt-present',
        outcome: 'fail',
        occurrences: [makeOccurrence({ occurrenceOutcome: 'fail' })]
      })
    ])
  );
  assert.doesNotMatch(html, /Questions for a person/);
});

test('renderHtmlReport: a task card gives the description of an image with long markup', () => {
  const long = 'x'.repeat(300);
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1><img class="${long}" src="/a.png" alt="A red &amp; blue boat"><canvas class="${long}">Sales in May</canvas><img src="/b.png" alt=""></main></body></html>`,
    {
      runOnly: ['img-alt-quality', 'canvas-text-alternative-quality', 'img-alt-decorative']
    }
  );
  const html = renderHtmlReport(result);
  const card = taskCard(html, 'Images with a description');
  assert.match(card, /<li><strong>A red &amp; blue boat<\/strong> <code>/);
  assert.match(card, /<li><strong>Sales in May<\/strong> <code>/);
  assert.match(taskCard(html, 'Images hidden from screen readers'), /<li><code>/);
});

test('renderHtmlReport: contrast questions are a card per task, each text with what is behind it', () => {
  const asked = (id, reasonCode, details) =>
    makeOccurrence({
      occurrenceOutcome: 'cantTell',
      selector: `#${id}`,
      html: `<p id="${id}">t</p>`,
      howToCheck: { steps: [`steps for ${reasonCode}`] },
      data: { details: { reasonCode, ...details } }
    });
  const html = renderHtmlReport(
    makeScanResult([
      makeCheckResult({
        ruleId: 'contrast-computable',
        outcome: 'cantTell',
        occurrences: [
          asked('a', 'BACKGROUND_IMAGE_OR_GRADIENT', {
            blockerProperty: 'background-image',
            blockerValue: 'url("/sea.jpg")'
          }),
          asked('b', 'BACKGROUND_OVERLAP', {
            blockerProperty: 'element',
            blockerValue: 'img',
            blockerElement: '<img class="hero">'
          }),
          asked('c', 'TEXT_SHADOW', {
            blockerProperty: 'text-shadow',
            blockerValue: '0 0 1px red'
          }),
          asked('d', 'ELEMENT_OPACITY', { blockerProperty: 'opacity', blockerValue: '0.5' })
        ]
      })
    ])
  );
  assert.match(
    taskCard(html, 'Text over an image or gradient'),
    /#a<\/code> — <code>background-image: url\(&quot;\/sea\.jpg&quot;\)<\/code>/
  );
  assert.match(
    taskCard(html, 'Text over another element'),
    /#b<\/code> — <code>&lt;img class=&quot;hero&quot;&gt;<\/code>/
  );
  const effect = taskCard(html, 'Text with an effect');
  assert.match(effect, /How to check \(text-shadow\)<\/summary><ol><li>steps for TEXT_SHADOW/);
  assert.match(effect, /How to check \(opacity\)<\/summary><ol><li>steps for ELEMENT_OPACITY/);
  assert.doesNotMatch(html, /<strong>contrast-computable<\/strong>/);
  assert.match(html, /Questions for a person: 3, about 4 elements/);
});

test('renderHtmlReport: findings of a rule that lean the same way count as one question', () => {
  const html = renderHtmlReport(
    makeScanResult([
      makeCheckResult({
        ruleId: 'identical-links-same-purpose',
        outcome: 'cantTell',
        occurrences: [
          ...linkNamed('Buy', 2),
          ...linkNamed('More', 1),
          ...linkNamed('Go', 1).map((o) => ({
            ...o,
            lean: { toward: 'fail', why: 'w', signals: [] }
          }))
        ]
      })
    ])
  );
  assert.match(html, /Questions for a person: 2, about 4 elements/);
});
