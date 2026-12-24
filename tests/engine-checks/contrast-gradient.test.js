'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runa11yCoreOnHtml } = require('../../src/testing.js');
const { definePack } = require('../../src/pack.js');

const RULES = ['contrast-minimum', 'contrast-enhanced', 'contrast-computable'];

const page = (body) =>
  `<!doctype html><html lang="en"><head><title>t</title></head><body style="background:#fff">${body}</body></html>`;
const text = (color, background, more = '') =>
  `<p id="t" style="color:${color};background:${background};${more}">Hello world</p>`;

function outcomes(body, engineOptions = {}) {
  const r = runa11yCoreOnHtml(page(body), { runOnly: RULES, engineOptions });
  return RULES.map((id) => r.checksResults.find((c) => c.ruleId === id).outcome);
}

const ASKED = ['notApplicable', 'notApplicable', 'cantTell'];

for (const [name, body, expected] of [
  [
    'every color reaches AAA',
    text('#fff', 'linear-gradient(#000, #003)'),
    ['pass', 'pass', 'pass']
  ],
  [
    'every color reaches AA and none AAA',
    text('#fff', 'linear-gradient(90deg, #666, #707070)'),
    ['pass', 'fail', 'pass']
  ],
  ['no color reaches AA', text('#fff', 'linear-gradient(#ff9, #ffc)'), ['fail', 'fail', 'pass']],
  [
    'radial and repeating',
    text('#fff', 'repeating-radial-gradient(#000, #003 20px)'),
    ['pass', 'pass', 'pass']
  ],
  [
    'an ancestor’s gradient',
    `<div style="background:linear-gradient(#000, #003)">${text('#fff', 'none')}</div>`,
    ['pass', 'pass', 'pass']
  ],
  ['some colors reach AA', text('#fff', 'linear-gradient(#000, #fff)'), ASKED],
  [
    'the colors between two that pass do not',
    text('#757575', 'linear-gradient(#000, #fff)'),
    ['notApplicable', 'fail', 'cantTell']
  ],
  ['a see-through stop', text('#fff', 'linear-gradient(#000, rgba(0, 0, 0, 0.9))'), ASKED],
  ['an interpolation space', text('#fff', 'linear-gradient(in oklch, #000, #003)'), ASKED],
  ['an image over it', text('#fff', 'url(x.png), linear-gradient(#000, #003)'), ASKED],
  [
    'a see-through color over it',
    `<div style="background:linear-gradient(#000, #003)">${text('#fff', 'rgba(255, 255, 255, 0.6)')}</div>`,
    ASKED
  ],
  ['faded text', text('#fff', 'linear-gradient(#000, #003)', 'opacity:0.9'), ASKED],
  [
    'blended layers',
    text('#fff', 'linear-gradient(#000, #003)', 'background-blend-mode:screen'),
    ASKED
  ]
]) {
  test(`contrast on a gradient: ${name}`, () => {
    assert.deepEqual(outcomes(body), expected);
  });
}

test('contrast on a gradient: large text is held to its own ratios', () => {
  const gradient = 'linear-gradient(#707070, #858585)';
  assert.deepEqual(outcomes(text('#fff', gradient)), ASKED);
  assert.deepEqual(outcomes(text('#fff', gradient, 'font-size:24px')).slice(0, 1), [
    'notApplicable'
  ]);
  assert.deepEqual(outcomes(text('#fff', 'linear-gradient(#808080, #8a8a8a)', 'font-size:24px')), [
    'pass',
    'fail',
    'pass'
  ]);
});

test('contrast on a gradient: a failure gives the best ratio and says it is a gradient’s', () => {
  const r = runa11yCoreOnHtml(page(text('#fff', 'linear-gradient(#ff9, #cc0)')), {
    runOnly: RULES
  });
  const occ = r.checksResults.find((c) => c.ruleId === 'contrast-minimum').occurrences[0];
  assert.equal(occ.data.details.backgroundFillType, 'gradient');
  assert.equal(occ.data.details.colors.backgroundHex, '#cccc00');
});

test('contrast on a gradient: a variant’s ratio between its colors is asked about by the variant', () => {
  const variant = (config) =>
    definePack({
      name: 'ratios',
      version: '1.0.0',
      namespace: 'ratios',
      core: '*',
      rules: [
        {
          id: 'ratios-contrast',
          from: 'contrast-minimum',
          config,
          meta: {
            title: 'Contrast',
            tags: ['ratios'],
            i18n: { titleKey: 'ratiosContrast_title', descriptionKey: 'ratiosContrast_description' }
          }
        }
      ]
    });
  // From 4.98:1 to 5.74:1.
  const body = text('#fff', 'linear-gradient(#666, #707070)');
  for (const [normalTextRatio, outcome] of [
    [4.6, 'pass'],
    [5.3, 'cantTell'],
    [6, 'fail']
  ]) {
    const r = runa11yCoreOnHtml(page(body), {
      runOnly: ['ratios-contrast'],
      engineOptions: { packs: [variant({ normalTextRatio })] }
    });
    const rule = r.checksResults.find((c) => c.ruleId === 'ratios-contrast');
    assert.equal(rule.outcome, outcome, String(normalTextRatio));
    if (outcome === 'cantTell')
      assert.equal(rule.occurrences[0].data.details.reasonCode, 'BACKGROUND_IMAGE_OR_GRADIENT');
  }
});

test('contrast on a gradient: an AAA failure reports the color with the best contrast', () => {
  const r = runa11yCoreOnHtml(page(text('#fff', 'linear-gradient(#707070, #666)')), {
    runOnly: ['contrast-enhanced']
  });
  const [occ] = r.checksResults.find((c) => c.ruleId === 'contrast-enhanced').occurrences;
  assert.equal(occ.data.details.colors.backgroundHex, '#666666');
});

test('contrast on a gradient: text drawn by a shadow is not measured against what lies under it', () => {
  const drawn = 'text-shadow:0 0 4px #eee';
  for (const layer of ['linear-gradient(#000, #003)', 'url(x.png)'])
    assert.deepEqual(outcomes(text('#fff', layer, drawn)), ASKED, layer);
  assert.equal(outcomes(text('#fff', '#fff', drawn))[0], 'fail');
});
