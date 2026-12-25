'use strict';

// reviewTasks: a result's questions, by task or by rule and lean.

const test = require('node:test');
const assert = require('node:assert/strict');

const { questionGroups, reviewTasks } = require('../src/index.js');
const { makeOccurrence, makeCheckResult, makeScanResult } = require('./helpers/fake-result');
const { runa11yCoreOnHtml } = require('./helpers/runDomRulesOnHtml.js');

const RULES = [
  'area-alt-quality',
  'canvas-text-alternative-quality',
  'img-alt-decorative',
  'img-alt-quality',
  'input-image-alt-quality',
  'svg-text-alternative-quality'
];
const scan = (body, engineOptions = {}) =>
  runa11yCoreOnHtml(
    `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>t</h1>${body}</main></body></html>`,
    { runOnly: RULES, ...engineOptions }
  );
const asked = (ruleId, details, more = {}) =>
  makeCheckResult({
    ruleId,
    outcome: 'cantTell',
    occurrences: [makeOccurrence({ occurrenceOutcome: 'cantTell', data: { details }, ...more })]
  });
const images = (entry) => entry.questions.flatMap((q) => q.occurrences.map((o) => o.html));
const byTask = (entries) =>
  Object.fromEntries(entries.filter((e) => e.task).map((e) => [e.task, images(e)]));

test('images go to a task by the question they ask', () => {
  const tasks = byTask(
    reviewTasks(
      scan(
        '<img src="/a.png" alt=""><img src="/b.png" alt="">' +
          '<img src="/c.png" alt="A red boat"><canvas aria-label="Sales"></canvas>' +
          '<svg role="img" aria-label="Costs"></svg>' +
          '<a href="/d"><img src="/d.png" alt="Our history"></a>' +
          '<input type="image" src="/e.png" alt="Find a shop">' +
          '<img src="/m.png" usemap="#m" alt="A map"><map name="m"><area href="/n" alt="The north" shape="rect" coords="0,0,9,9"></map>'
      )
    )
  );
  assert.deepEqual(Object.keys(tasks), ['images-hidden', 'images-described', 'images-in-controls']);
  assert.equal(tasks['images-hidden'].length, 2);
  assert.equal(tasks['images-described'].length, 4);
  assert.deepEqual(tasks['images-in-controls'].map((html) => /^<(\w+)/.exec(html)[1]).sort(), [
    'area',
    'img',
    'input'
  ]);
});

test('an image with a sign of a problem is a question of its own, before the tasks', () => {
  const entries = reviewTasks(
    scan(
      '<img src="/c.png" alt="A red boat"><img src="/f.png" alt="photo.png">' +
        '<a href="/g"><img src="/g.png" alt=""></a>'
    )
  );
  assert.deepEqual(
    entries.map((e) => [e.task, e.reviewGroup, e.questions.length]),
    [
      [null, 'leanFail', 1],
      [null, 'leanFail', 1],
      ['images-described', 'open', 1]
    ]
  );
});

test('a sign with no lean keeps an image out of the tasks, a note does not', () => {
  const reasonCode = 'TEXT_ALTERNATIVE_REVIEW';
  const entries = reviewTasks(
    makeScanResult([
      asked('area-alt-quality', { reasonCode, altSignal: 'url' }),
      asked('canvas-text-alternative-quality', { reasonCode, flags: ['FALLBACK'] })
    ])
  );
  assert.deepEqual(
    entries.map((e) => e.task),
    [null, 'images-described']
  );
});

test('every question is in exactly one entry, and the result is unchanged', () => {
  const result = scan(
    '<img src="/a.png" alt=""><img src="/a.png" alt=""><img src="/c.png" alt="A red boat">' +
      '<img src="/f.png" alt="photo.png"><p id="x">1</p><p id="x">2</p>',
    { runOnly: [...RULES, 'duplicate-id'] }
  );
  const before = structuredClone(result);
  const entries = reviewTasks(result);
  const listed = entries.flatMap((e) => e.questions.flatMap((q) => q.occurrences));
  const all = questionGroups(result).flatMap((q) => q.occurrences);
  assert.ok(all.length > 0);
  assert.equal(listed.length, all.length);
  assert.deepEqual(new Set(listed), new Set(all));
  assert.deepEqual(result, before);
});

test('a task says when images were left out of it', () => {
  const many = Array.from({ length: 51 }, (_, i) => `<img src="/${i}.png" alt="Boat ${i}">`);
  const hidden = '<img src="/a.png" alt=""><img src="/b.png" alt="">';
  const complete = (result) =>
    Object.fromEntries(reviewTasks(result).map((e) => [e.task, e.complete]));
  assert.deepEqual(complete(scan(many.slice(1).join('') + hidden)), {
    'images-hidden': true,
    'images-described': true
  });
  assert.deepEqual(complete(scan(many.join('') + hidden)), {
    'images-hidden': true,
    'images-described': false
  });
  assert.deepEqual(
    complete(scan(hidden, { engineOptions: { output: { maxOccurrencesPerRule: 1 } } })),
    {
      'images-hidden': false
    }
  );
});

test('a task takes in the images of every frame', () => {
  const inner = scan('<img src="/a.png" alt="">');
  const entries = reviewTasks({
    topFrame: scan('<img src="/a.png" alt="">'),
    frames: [{ selector: '#embed', topFrame: inner, frames: [] }]
  });
  assert.equal(entries.length, 1);
  assert.deepEqual(
    entries[0].questions.map((q) => q.frame),
    [undefined, ['#embed']]
  );
  assert.throws(() => reviewTasks({}), TypeError);
});

test('a rule named after an object property is in no task', () => {
  const entries = reviewTasks(
    makeScanResult([
      asked('constructor', { reasonCode: 'name' }),
      asked('img-alt-quality', { reasonCode: 'toString' })
    ])
  );
  assert.deepEqual(
    entries.map((e) => e.task),
    [null, null]
  );
});

test('nothing to review is an empty list', () => {
  assert.deepEqual(reviewTasks(makeScanResult([])), []);
});

test('contrast questions go to a task by what stops the measure', () => {
  const contrast = (reasonCode, more) => asked('contrast-computable', { reasonCode }, more);
  const entries = reviewTasks(
    makeScanResult([
      contrast('BACKGROUND_IMAGE_OR_GRADIENT'),
      contrast('BACKGROUND_OVERLAP'),
      contrast('TEXT_SHADOW'),
      contrast('MIX_BLEND_MODE'),
      contrast('GENERATED_TEXT_UNREADABLE'),
      contrast('SELECT_OPTION_COLOR'),
      contrast('BACKGROUND_OVERLAP', { lean: { toward: 'pass', why: 'w', signals: [] } })
    ])
  );
  assert.deepEqual(
    entries.map((e) => [e.task, e.questions.map((q) => q.reasonCode)]),
    [
      [null, ['GENERATED_TEXT_UNREADABLE', 'SELECT_OPTION_COLOR']],
      [null, ['BACKGROUND_OVERLAP']],
      ['text-over-image', ['BACKGROUND_IMAGE_OR_GRADIENT']],
      ['text-over-element', ['BACKGROUND_OVERLAP']],
      ['text-with-effect', ['TEXT_SHADOW', 'MIX_BLEND_MODE']]
    ]
  );
});

test('the questions of a rule are one entry for each lean', () => {
  const lean = (toward) => ({ lean: { toward, why: 'w', signals: [] } });
  const heading = (more) => asked('p-as-heading', { reasonCode: 'BOLD_LARGE_DIV' }, more);
  const entries = reviewTasks({
    topFrame: makeScanResult([
      heading(),
      asked('duplicate-id', { id: 'x' }),
      heading(lean('fail')),
      heading()
    ]),
    frames: [{ selector: '#embed', topFrame: makeScanResult([heading()]), frames: [] }]
  });
  assert.deepEqual(
    entries.map((e) => [e.task, e.ruleId, e.reviewGroup, e.questions.length, e.complete]),
    [
      [null, 'p-as-heading', 'open', 3, true],
      [null, 'duplicate-id', 'open', 1, true],
      [null, 'p-as-heading', 'leanFail', 1, true]
    ]
  );
});

test('a rule entry says when findings were left out of it, and a task names no rule', () => {
  const capped = asked('p-as-heading', { reasonCode: 'BOLD_LARGE_DIV' });
  capped.occurrencesOmitted = 4;
  const entries = reviewTasks(
    makeScanResult([capped, asked('img-alt-decorative', { reasonCode: 'EXCLUDED_ELEMENT_REVIEW' })])
  );
  assert.deepEqual(
    entries.map((e) => [e.task, e.ruleId, e.complete]),
    [
      [null, 'p-as-heading', false],
      ['images-hidden', null, true]
    ]
  );
});
