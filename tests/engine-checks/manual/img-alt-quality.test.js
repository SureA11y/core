'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('../../helpers/assertRule.js');
const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');

const RULE_ID = 'img-alt-quality';

function hasOccurrenceForId(rule, id) {
  return (rule.occurrences || []).some(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

test(`${RULE_ID}: notApplicable when no matching elements`, () => {
  const html = `<!doctype html><html><body><p>None</p></body></html>`;
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: cantTell when at least one applicable element triggers manual review`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'img-alt-quality-manual-all-scenarios.html'
  );
  const html = fs.readFileSync(fixturePath, 'utf8');

  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 19, maxOccurrences: 19 });

  const expected = ['img_q_01', 'img_q_02', 'img_q_07', 'img_q_10'];
  for (let n = 13; n <= 27; n++) expected.push('img_q_' + n);
  const notExpected = [
    'img_q_03',
    'img_q_04',
    'img_q_05',
    'img_q_06',
    'img_q_08',
    'img_q_09',
    'img_q_11',
    'img_q_12'
  ];

  for (const id of expected) {
    assert.ok(hasOccurrenceForId(rule, id), `Expected occurrence for id="${id}"`);
  }
  for (const id of notExpected) {
    assert.ok(!hasOccurrenceForId(rule, id), `Did not expect occurrence for id="${id}"`);
  }
});

test(`${RULE_ID}: i18n (fr) rule title/description are localized`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'img-alt-quality-manual-all-scenarios.html'
  );
  const html = fs.readFileSync(fixturePath, 'utf8');

  const result = runa11yCoreOnHtml(html, {
    runOnly: [RULE_ID],
    engineOptions: { locale: 'fr' }
  });

  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });

  assert.strictEqual(
    rule.title,
    'Le texte alt de <img> doit \u00eatre appropri\u00e9 (v\u00e9rification manuelle)'
  );
  assert.strictEqual(
    rule.description,
    'Signale les \u00e9l\u00e9ments <img> dont l\u2019attribut alt n\u2019est pas vide afin de v\u00e9rifier manuellement sa pertinence, et indique quand le texte alt ressemble \u00e0 un nom de fichier, \u00e0 une adresse web ou \u00e0 un texte provisoire, commence par \u00ab image de \u00bb ou est tr\u00e8s long.'
  );

  const occ = rule.occurrences[0];
  assert.strictEqual(
    occ.summary,
    'V\u00e9rifiez que le texte alt de cette image est exact et adapt\u00e9 \u00e0 son contexte.'
  );
  assert.strictEqual(
    occ.hint,
    'Le texte alt devrait donner l\u2019information ou la fonction de l\u2019image sur cette page, sans r\u00e9p\u00e9ter le texte voisin ni ressembler \u00e0 un nom de fichier.'
  );
});

// role="presentation"/"none" exclusion (mirrors img-alt-present policy: exclude
// only when the element is NOT focusable, since a focusable element stays in
// the tab order and still needs a usable name). An <img> is not focusable on its own, so the exclusion applies until a tabindex puts it in the tab order.

test(`${RULE_ID}: a non-focusable role="presentation" img is excluded from review`, () => {
  const applicable = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><img id="img1" src="x.png" alt="Company logo"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(applicable, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });

  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><img id="img1" src="x.png" alt="Company logo" role="presentation"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: role="none" excludes the same way role="presentation" does`, () => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><img id="img1" src="x.png" alt="Company logo" role="none"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(result, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
});

test(`${RULE_ID}: a focusable role="presentation" img is still reviewed`, () => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><img id="img1" src="x.png" alt="Company logo" role="presentation" tabindex="0"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.ok(hasOccurrenceForId(rule, 'img1'));
});

// Alt that looks like something other than a description gets its own
// message and data.details.altSignal. The finding stays cantTell, and carries
// no reasonCode: its identity is what it was before the signals existed.

function occurrenceFor(rule, id) {
  return (rule.occurrences || []).find(
    (o) => typeof o.html === 'string' && o.html.includes(`id="${id}"`)
  );
}

function fixtureRule(locale) {
  const html = fs.readFileSync(
    path.join(__dirname, '../..', 'fixtures', 'img-alt-quality-manual-all-scenarios.html'),
    'utf8'
  );
  const result = runa11yCoreOnHtml(html, {
    runOnly: [RULE_ID],
    engineOptions: locale ? { locale } : {}
  });
  return assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1 });
}

test(`${RULE_ID}: each suspicious alt reports its signal and its own message`, () => {
  const rule = fixtureRule();
  const expected = {
    img_q_13: ['file-name', 'looks like a file name'],
    img_q_14: ['file-name', 'looks like a file name'],
    img_q_15: ['file-name', 'looks like a file name'],
    img_q_16: ['url', 'is a web address'],
    img_q_17: ['placeholder', 'placeholder or a generic word'],
    img_q_18: ['placeholder', 'placeholder or a generic word'],
    img_q_19: ['symbols', 'made only of symbols'],
    img_q_20: ['redundant-prefix', 'starts by saying it is an image'],
    img_q_21: ['too-long', 'characters long'],
    img_q_25: ['placeholder', 'placeholder or a generic word'],
    img_q_26: ['redundant-prefix', 'starts by saying it is an image'],
    img_q_27: ['redundant-prefix', 'starts by saying it is an image']
  };
  for (const [id, [signal, words]] of Object.entries(expected)) {
    const o = occurrenceFor(rule, id);
    assert.ok(o, id);
    assert.strictEqual(o.data.details.altSignal, signal, id);
    assert.ok(o.summary.includes(words), `${id}: ${o.summary}`);
    // A signal changes the message, not the finding's identity.
    assert.strictEqual(o.data.details.reasonCode, 'TEXT_ALTERNATIVE_REVIEW', id);
    const suffix = o.i18n.summaryKey
      .replace('textAlternative_summary_cantTell', '')
      .replace(/Quoted$/, '');
    assert.ok(suffix.length > 0 && suffix !== o.i18n.summaryKey, `${id} uses a signal message`);
    assert.strictEqual(o.i18n.hintKey, 'textAlternative_hint_cantTell' + suffix, id);
    assert.strictEqual(o.i18n.params.element, 'img', id);
  }
});

test(`${RULE_ID}: too-long says how long the alt is and where the limit is`, () => {
  const o = occurrenceFor(fixtureRule(), 'img_q_21');
  const [, alt] = o.html.match(/alt="([^"]*)"/);
  const length = Array.from(alt).length;
  assert.deepStrictEqual(o.data.details, {
    alt,
    altSignal: 'too-long',
    length,
    limit: 150,
    reasonCode: 'TEXT_ALTERNATIVE_REVIEW'
  });
  assert.strictEqual(o.i18n.params.length, length);
  assert.strictEqual(o.summary, `The text alternative of this <img> is ${length} characters long.`);

  const at = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><body><img src="x.png" alt="${'a'.repeat(150)}"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(at, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.deepStrictEqual(
    rule.occurrences[0].data.details,
    { alt: 'a'.repeat(150), reasonCode: 'TEXT_ALTERNATIVE_REVIEW' },
    '150 characters is not too long'
  );
});

test(`${RULE_ID}: ordinary alt keeps the original message, and details with the alt and its reason code only`, () => {
  const rule = fixtureRule();
  const alts = {
    img_q_01: 'Company logo',
    img_q_02: 'Search',
    img_q_22: 'Search',
    img_q_23: 'E-mail',
    img_q_24: 'Bild'
  };
  for (const [id, alt] of Object.entries(alts)) {
    const o = occurrenceFor(rule, id);
    assert.ok(o, id);
    assert.deepStrictEqual(o.data.details, { alt, reasonCode: 'TEXT_ALTERNATIVE_REVIEW' }, id);
    assert.strictEqual(o.i18n.summaryKey, 'img_altQuality_summary_cantTell', id);
    assert.strictEqual(o.i18n.hintKey, 'img_altQuality_hint_cantTell', id);
  }
});

test(`${RULE_ID}: the first signal in order wins when several apply`, () => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><body>
      <img id="a" src="x.png" alt="image.png">
      <img id="b" src="image.png" alt="image.png">
      <img id="c" src="x.png" alt="Photo of ${'a'.repeat(160)}">
    </body></html>`,
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 3, maxOccurrences: 3 });
  assert.strictEqual(occurrenceFor(rule, 'a').data.details.altSignal, 'file-name');
  assert.strictEqual(occurrenceFor(rule, 'b').data.details.altSignal, 'file-name');
  assert.strictEqual(occurrenceFor(rule, 'c').data.details.altSignal, 'redundant-prefix');
});

test(`${RULE_ID}: punctuation, case and full-width forms do not hide a placeholder`, () => {
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><body>
      <img id="a" src="x.png" alt="Logo.">
      <img id="b" src="x.png" alt="  PHOTO  ">
      <img id="c" src="x.png" alt="ＩＭＡＧＥ">
    </body></html>`,
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 3, maxOccurrences: 3 });
  for (const id of ['a', 'b', 'c']) {
    assert.strictEqual(occurrenceFor(rule, id).data.details.altSignal, 'placeholder', id);
  }
});

test(`${RULE_ID}: a word list applies only in its own language`, () => {
  const html = (lang) =>
    `<!doctype html><html lang="${lang}"><body><img id="a" src="x.png" alt="Imagen de un perro"></body></html>`;
  const es = assertRule(runa11yCoreOnHtml(html('es'), { runOnly: [RULE_ID] }), RULE_ID, 'cantTell');
  assert.strictEqual(occurrenceFor(es, 'a').data.details.altSignal, 'redundant-prefix');
  const en = assertRule(runa11yCoreOnHtml(html('en'), { runOnly: [RULE_ID] }), RULE_ID, 'cantTell');
  assert.deepStrictEqual(occurrenceFor(en, 'a').data.details, {
    alt: 'Imagen de un perro',
    reasonCode: 'TEXT_ALTERNATIVE_REVIEW'
  });
});

test(`${RULE_ID}: signal messages are translated in every shipped locale`, () => {
  const en = fixtureRule();
  for (const locale of ['de', 'es', 'fr', 'ja']) {
    const rule = fixtureRule(locale);
    for (const id of ['img_q_13', 'img_q_16', 'img_q_17', 'img_q_20', 'img_q_21']) {
      const o = occurrenceFor(rule, id);
      const e = occurrenceFor(en, id);
      assert.notStrictEqual(o.summary, e.summary, `${locale} ${id} summary`);
      assert.notStrictEqual(o.hint, e.hint, `${locale} ${id} hint`);
      assert.ok(!o.summary.includes('{{'), `${locale} ${id}: ${o.summary}`);
    }
  }
});

test(`${RULE_ID}: suspicious alt has its own allowance, so 50 ordinary images can't hide it`, () => {
  const ordinary = Array.from(
    { length: 60 },
    (_, i) => `<img src="p${i}.png" alt="A photo caption number ${i}">`
  ).join('');
  const result = runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><body>${ordinary}<img id="late" src="x.png" alt="IMG_1234.jpg"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 51, maxOccurrences: 51 });
  const late = rule.occurrences.find((o) => o.html.includes('id="late"'));
  assert.ok(late, 'the file-name alt after 60 ordinary images is still reported');
  assert.equal(late.data.details.altSignal, 'file-name');
  assert.deepEqual(
    {
      applicableCount: rule.data.details.applicableCount,
      reportedCount: rule.data.details.reportedCount,
      suspiciousCount: rule.data.details.suspiciousCount,
      truncated: rule.data.details.truncated
    },
    { applicableCount: 61, reportedCount: 51, suspiciousCount: 1, truncated: true }
  );
});

// The role attribute is a fallback list (#91): the first token naming a known
// role wins, matched case-insensitively; no known token leaves the native role.
test(`${RULE_ID}: role="foo none" and role="PRESENTATION" take an <img> out of scope, role="foo" does not`, () => {
  const excluded = runa11yCoreOnHtml(
    `<!doctype html><html><body><img src="a.png" alt="Sales chart" role="foo none"><img src="b.png" alt="Sales chart" role="PRESENTATION"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(excluded, RULE_ID, 'notApplicable', { minOccurrences: 0, maxOccurrences: 0 });
  const kept = runa11yCoreOnHtml(
    `<!doctype html><html><body><img src="a.png" alt="Sales chart" role="foo"></body></html>`,
    { runOnly: [RULE_ID] }
  );
  assertRule(kept, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
});

// Alt made only of symbols is read symbol by symbol, or not at all; it is
// no placeholder word, and the message says what it is (#157).
test('img-alt-quality: alt made only of symbols gets its own message', () => {
  const result = runa11yCoreOnHtml(
    '<!doctype html><html lang="en"><head><title>t</title></head><body><main><img src="r.png" alt="★★★★☆"></main></body></html>',
    { runOnly: ['img-alt-quality'] }
  );
  const occ = result.checksResults.find((r) => r.ruleId === 'img-alt-quality').occurrences[0];
  assert.strictEqual(occ.data.details.altSignal, 'symbols');
  assert.match(occ.summary, /made only of symbols/);
  assert.doesNotMatch(occ.summary, /placeholder/);
});

// A file name, an address or a generic word is the page's own text and says
// nothing of what the image shows (F30): those findings lean fail. Ordinary
// alt, and the signals that can be right (symbols, "image of", length), get
// no lean: whether alt describes its image is a person's call.
test(`${RULE_ID}: leans fail on a file name, an address or a placeholder only`, () => {
  const html = (body) =>
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`;
  const run = (body) =>
    runa11yCoreOnHtml(html(body), { runOnly: [RULE_ID] }).checksResults.find(
      (r) => r.ruleId === RULE_ID
    ).occurrences[0];
  for (const [alt, signal] of [
    ['IMG_1234.jpg', 'file-name'],
    ['https://example.com/team', 'url'],
    ['image', 'placeholder']
  ]) {
    const o = run(`<img src="a.png" alt="${alt}">`);
    assert.strictEqual(o.lean.toward, 'fail', alt);
    assert.strictEqual(o.lean.i18n.whyKey, 'img_altQuality_lean_why', alt);
    assert.deepStrictEqual(o.lean.signals, [{ signal: 'alt-signal', value: signal }], alt);
  }
  for (const alt of ['Sales rose 20% in 2024', '★★★★☆', 'Image of a cat on a sofa']) {
    const o = run(`<img src="a.png" alt="${alt}">`);
    assert.strictEqual(o.lean, undefined, alt);
  }
});

test(`${RULE_ID}: an image that is a link's only content leans fail on a file name, not an address`, () => {
  const run = (alt) =>
    runa11yCoreOnHtml(
      `<!doctype html><html lang="en"><body><a href="/x"><img src="a.png" alt="${alt}"></a></body></html>`,
      { runOnly: [RULE_ID] }
    ).checksResults.find((r) => r.ruleId === RULE_ID).occurrences[0];
  const o = run('icon_home_32.png');
  assert.strictEqual(o.data.details.reasonCode, 'IMAGE_ONLY_CONTROL_CONTENT');
  assert.strictEqual(o.lean.toward, 'fail');
  assert.strictEqual(o.lean.i18n.whyKey, 'img_altQuality_lean_why_control');
  // An address says where the link leads.
  assert.strictEqual(run('https://example.com/').lean, undefined);
  assert.strictEqual(run('Home').lean, undefined);
});

test(`${RULE_ID}: quotes the name that overrides the alt, not the alt nobody hears`, () => {
  const html = `<!doctype html><html><body>
    <img id="a" src="a.png" alt="image" aria-label="Acme company logo">
    <p id="c">Chart 3</p><img id="b" src="b.png" alt="x" aria-labelledby="c">
  </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell');
  const byId = (id) => rule.occurrences.find((o) => o.html.includes(`id="${id}"`));

  const a = byId('a');
  assert.strictEqual(
    a.summary,
    'This image\'s name comes from aria-label ("Acme company logo"), which overrides its alt "image". Check that "Acme company logo" says what the image shows.'
  );
  assert.strictEqual(a.i18n.summaryKey, 'img_altQuality_summary_nameFromAriaLabel');
  assert.strictEqual(a.i18n.hintKey, 'img_altQuality_hint_nameOverridesAlt');
  assert.strictEqual(a.lean.i18n.whyKey, 'img_altQuality_lean_why_overridden');
  assert.strictEqual(a.data.details.nameSource, 'aria-label');
  assert.strictEqual(a.data.details.altSignal, 'placeholder');
  assert.strictEqual(a.data.details.reasonCode, 'TEXT_ALTERNATIVE_REVIEW');

  const b = byId('b');
  assert.strictEqual(
    b.summary,
    'This image\'s name comes from aria-labelledby ("Chart 3", from #c), which overrides its alt "x". Check that "Chart 3" says what the image shows.'
  );
  assert.strictEqual(b.i18n.params.ids, '#c');
  assert.strictEqual(b.data.details.name, 'Chart 3');
});

test(`${RULE_ID}: the lean on an overridden alt quotes the alt it judged`, () => {
  const html = `<!doctype html><html><body>
    <img id="a" src="a.png" alt="image" aria-label="Acme company logo">
    <img id="b" src="b.png" alt="IMG_0001.jpg">
  </body></html>`;
  const rule = assertRule(runa11yCoreOnHtml(html, { runOnly: [RULE_ID] }), RULE_ID, 'cantTell');
  const byId = (id) => rule.occurrences.find((o) => o.html.includes(`id="${id}"`));

  const a = byId('a');
  assert.strictEqual(
    a.lean.why,
    'The alt text "image", not the name, is a file name, a web address or a generic word. aria-label or aria-labelledby names the image instead, but browsers still show the alt when the image does not load.'
  );
  assert.deepStrictEqual(a.lean.i18n.params, { alt: 'image' });

  const b = byId('b');
  assert.strictEqual(
    b.summary,
    'The text alternative of this <img>, "IMG_0001.jpg", looks like a file name.'
  );
  assert.strictEqual(b.i18n.summaryKey, 'textAlternative_summary_cantTellFileNameQuoted');
});
