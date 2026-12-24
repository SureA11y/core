'use strict';

// A pack's standard says how a person assesses each of its requirements by
// hand (standard.procedures, docs/PROCEDURES.md): a requirement that
// restates a WCAG criterion takes its procedures ({ wcag }), one of its own
// gives its facets, in English. proceduresFor and proceduresFrom read them
// with the packs.

const test = require('node:test');
const assert = require('node:assert/strict');

const { checkPack, definePack, ruleMappedStandard } = require('../../src/pack.js');
const { listProcedures, proceduresFor, relatedRequirements } = require('../../src/index.js');
const { proceduresFrom } = require('../../src/procedures-core.js');

const requirements = {
  '1.0': { 'R-1.4.3': { title: 'Contrast', wcagSc: ['1.4.3'] } },
  '2.0': { 'R-1.4.3': { title: 'Contrast of text', wcagSc: ['1.4.3'] } }
};
const ruleMap = {
  '1.0': { 'contrast-minimum': { requirements: ['R-1.4.3'] } },
  '2.0': { 'contrast-minimum': { requirements: ['R-1.4.3'] } }
};

const OWN = {
  title: 'A text version of every form',
  facets: [
    {
      id: 'text-version',
      label: 'Each form can be had as a text document',
      tools: ['keyboard'],
      steps: ['Find each form on the page.', 'Look next to it for a link to a text version.'],
      passWhen: 'Every form has a text version.',
      failWhen: 'A form has no text version, which fails requirement R-9.'
    }
  ]
};

function packWith(procedures) {
  const std = ruleMappedStandard({
    standard: 'Std P',
    tag: 'stdp',
    versions: [
      { version: '1.0', wcagVersion: '2.2' },
      { version: '2.0', wcagVersion: '2.2' }
    ],
    requirements,
    ruleMap
  });
  return {
    name: 'stdp-pack',
    version: '1.0.0',
    namespace: 'stdp',
    core: '*',
    standard: {
      key: 'stdp',
      standard: 'Std P',
      versions: ['1.0', '2.0'],
      ruleTag: 'stdp',
      mappingsFor: std.mappingsFor,
      composites: std.composites,
      validate: std.validate,
      procedures
    }
  };
}

const pack = definePack(
  packWith({
    '1.0': { 'R-1.4.3': { title: 'Contrast', wcag: '1.4.3' } },
    '2.0': { 'R-1.4.3': { title: 'Contrast of text', wcag: '1.4.3' }, 'R-9': OWN }
  })
);

// A criterion's facets as a requirement restating it reads them: their
// general procedures say the requirement fails, where core's say WCAG's.
// Variants, a finding's steps, keep naming WCAG.
const under = (facets, criterion, label) =>
  facets.map((f) =>
    f.procedure
      ? {
          ...f,
          procedure: {
            ...f.procedure,
            failWhen: f.procedure.failWhen.replace(`WCAG ${criterion}`, label)
          }
        }
      : f
  );

test('a requirement that restates a criterion takes its procedures, naming the requirement', () => {
  const r = proceduresFor('R-1.4.3', { packs: [pack], standard: 'stdp' });
  const wcag = proceduresFor('1.4.3');
  assert.deepEqual(
    {
      standard: r.standard,
      id: r.id,
      version: r.version,
      title: r.title,
      level: r.level,
      wcag: r.wcag
    },
    {
      standard: 'Std P',
      id: 'R-1.4.3',
      version: '2.0',
      title: 'Contrast of text',
      level: null,
      wcag: '1.4.3'
    }
  );
  assert.deepEqual(r.facets, under(wcag.facets, '1.4.3', 'Std P R-1.4.3'));
  assert.match(r.facets[1].procedure.failWhen, /fails Std P R-1\.4\.3\.$/);
  assert.match(
    r.facets[1].variants.find((v) => v.reasonCode === 'CONTRAST_SWITCH_OFFERED').failWhen,
    /WCAG 1\.4\.3/
  );
  assert.deepEqual(r.rules, wcag.rules);
  assert.equal(r.complete, true);
  // An earlier version, by name.
  assert.equal(
    proceduresFor('R-1.4.3', { packs: [pack], standard: 'Std P', version: '1.0' }).title,
    'Contrast'
  );
  // In another locale, the criterion's procedures in it.
  assert.deepEqual(
    proceduresFor('R-1.4.3', { packs: [pack], locale: 'fr' }).facets,
    under(proceduresFor('1.4.3', { locale: 'fr' }).facets, '1.4.3', 'Std P R-1.4.3')
  );
});

test('a requirement of its own gives its facets, its text in English', () => {
  const r = proceduresFor('R-9', { packs: [pack], locale: 'de' });
  assert.equal(r.title, 'A text version of every form');
  assert.equal(r.complete, true);
  assert.deepEqual(r.rules, []);
  // Read in German, it says its own text is English.
  assert.equal(r.locale, 'de');
  assert.equal(r.titleLang, 'en');
  assert.deepEqual(r.facets, [
    {
      id: 'text-version',
      label: 'Each form can be had as a text document',
      lang: 'en',
      automation: 'manual',
      rules: [],
      // The tools' names are core's, in the reader's language.
      tools: [{ id: 'keyboard', label: 'Eine Tastatur' }],
      procedure: {
        steps: ['Find each form on the page.', 'Look next to it for a link to a text version.'],
        passWhen: 'Every form has a text version.',
        failWhen: 'A form has no text version, which fails requirement R-9.'
      },
      variants: []
    }
  ]);
  // Not in 1.0.
  assert.equal(proceduresFor('R-9', { packs: [pack], version: '1.0' }), null);
});

test('WCAG comes first, a standard by name reads only its packs, and none without packs', () => {
  assert.equal(proceduresFor('1.4.3', { packs: [pack] }).standard, 'wcag');
  assert.equal(proceduresFor('1.4.3', { packs: [pack], standard: 'stdp' }), null);
  assert.equal(proceduresFor('R-1.4.3'), null);
  assert.equal(proceduresFor('R-1.4.3', { packs: [pack], standard: 'other' }), null);
  assert.equal(proceduresFor('1.4.3', { standard: 'wcag' }).id, '1.4.3');
});

test('proceduresFrom reads a pack’s procedures as proceduresFor does', () => {
  const en = require('../../src/i18n/procedures/en.json');
  for (const [id, opts] of [
    ['R-1.4.3', { packs: [pack] }],
    ['R-9', { packs: [pack], standard: 'stdp' }]
  ]) {
    assert.deepEqual(proceduresFrom({ en }, id, opts), proceduresFor(id, opts));
  }
});

test('checkPack refuses procedures it can’t read', () => {
  const problems = (procedures) => checkPack(packWith(procedures));
  assert.deepEqual(problems({ '1.0': { 'R-1.4.3': { wcag: '1.4.3' } } }), []);
  assert.match(problems('x').join('\n'), /standard\.procedures must be/);
  assert.match(
    problems({ '3.0': { 'R-1.4.3': { wcag: '1.4.3' } } }).join('\n'),
    /"3\.0" is not one of the standard's versions/
  );
  assert.match(
    problems({ '1.0': { 'R-1.4.3': { wcag: '9.9.9' } } }).join('\n'),
    /wcag names no WCAG criterion/
  );
  assert.match(
    problems({ '1.0': { 'R-1.4.3': { wcag: '1.4.3', facets: [] } } }).join('\n'),
    /either wcag or facets/
  );
  const bad = { ...OWN.facets[0], tools: ['telescope'], steps: [], automation: 'some' };
  const found = problems({ '1.0': { 'R-9': { facets: [bad] } } }).join('\n');
  assert.match(found, /tools must list tools of/);
  assert.match(found, /steps must list 1 to 8 steps/);
  assert.match(found, /automation must be one of/);
  assert.throws(() => definePack(packWith({ '1.0': 'x' })), /standard\.procedures/);
});

const REPLACE = {
  'contrast-minimum-text': {
    tools: ['devtools', 'zoom'],
    steps: ['Measure the contrast of each text with the method of Std P, annex B.'],
    passWhen: 'Every text meets the ratio annex B gives.',
    failWhen: 'A text falls below the ratio, which fails requirement R-1.4.3.'
  }
};

test('a requirement that restates a criterion can replace its facets’ general procedures', () => {
  const own = definePack(packWith({ '1.0': { 'R-1.4.3': { wcag: '1.4.3', replace: REPLACE } } }));
  const r = proceduresFor('R-1.4.3', { packs: [own], locale: 'fr' });
  const wcag = proceduresFor('1.4.3', { packs: [own], locale: 'fr' });
  const [covered, text] = r.facets;
  // The technology facet and the criterion's rules are as WCAG's.
  assert.deepEqual(covered, wcag.facets[0]);
  assert.deepEqual(r.rules, wcag.rules);
  assert.equal(r.complete, true);
  const core = wcag.facets[1];
  assert.deepEqual(text, {
    ...core,
    tools: [
      { id: 'devtools', label: core.tools[0].label },
      {
        id: 'zoom',
        label: proceduresFor('1.4.4', { locale: 'fr' })
          .facets.flatMap((f) => f.tools)
          .find((t) => t.id === 'zoom').label
      }
    ],
    procedure: {
      steps: REPLACE['contrast-minimum-text'].steps,
      passWhen: REPLACE['contrast-minimum-text'].passWhen,
      failWhen: REPLACE['contrast-minimum-text'].failWhen
    },
    // The pack's procedure is in English, read in French.
    procedureLang: 'en',
    procedureFrom: 'stdp-pack'
  });
  // The variants stay: a finding shows its own steps.
  assert.ok(text.variants.length > 0);
  assert.deepEqual(text.variants, core.variants);
  // WCAG read by criterion keeps core's, with the pack or without.
  assert.deepEqual(wcag, proceduresFor('1.4.3', { locale: 'fr' }));
  // Without tools of its own, the facet's.
  const noTools = { ...REPLACE['contrast-minimum-text'] };
  delete noTools.tools;
  const plain = definePack(
    packWith({
      '1.0': { 'R-1.4.3': { wcag: '1.4.3', replace: { 'contrast-minimum-text': noTools } } }
    })
  );
  assert.deepEqual(
    proceduresFor('R-1.4.3', { packs: [plain] }).facets[1].tools,
    proceduresFor('1.4.3').facets[1].tools
  );
  const en = require('../../src/i18n/procedures/en.json');
  assert.deepEqual(
    proceduresFrom({ en }, 'R-1.4.3', { packs: [own] }),
    proceduresFor('R-1.4.3', { packs: [own] })
  );
});

test('a pack’s own procedures may name the requirement as core’s do', () => {
  const named = (failWhen) => ({ ...REPLACE['contrast-minimum-text'], failWhen });
  const own = definePack(
    packWith({
      '1.0': {
        'R-1.4.3': {
          wcag: '1.4.3',
          replace: {
            'contrast-minimum-text': named('A text is too faint, which fails {{requirement}}.')
          }
        },
        'R-9': {
          facets: [{ ...OWN.facets[0], failWhen: 'No text version: {{requirement}} fails.' }]
        }
      }
    })
  );
  assert.equal(
    proceduresFor('R-1.4.3', { packs: [own] }).facets[1].procedure.failWhen,
    'A text is too faint, which fails Std P R-1.4.3.'
  );
  assert.equal(
    proceduresFor('R-9', { packs: [own] }).facets[0].procedure.failWhen,
    'No text version: Std P R-9 fails.'
  );
});

test('checkPack refuses a replace it can’t read', () => {
  const problems = (entry) => checkPack(packWith({ '1.0': { 'R-1.4.3': entry } })).join('\n');
  assert.equal(problems({ wcag: '1.4.3', replace: REPLACE }), '');
  assert.match(problems({ wcag: '1.4.3', replace: {} }), /replace must be \{ facet/);
  assert.match(
    problems({ wcag: '1.4.3', replace: { 'link-text': REPLACE['contrast-minimum-text'] } }),
    /1\.4\.3 has no facet "link-text"/
  );
  assert.match(
    problems({
      wcag: '1.4.3',
      replace: { 'contrast-computability-143': REPLACE['contrast-minimum-text'] }
    }),
    /no procedure of its own; replace "contrast-minimum-text"'s/
  );
  const found = problems({
    wcag: '1.4.3',
    replace: { 'contrast-minimum-text': { tools: ['telescope'], steps: [], passWhen: '' } }
  });
  assert.match(found, /tools must list tools of/);
  assert.match(found, /steps must list 1 to 8 steps/);
  assert.match(found, /passWhen must be a non-empty string/);
  assert.match(found, /failWhen must be a non-empty string/);
  assert.match(problems({ ...OWN, replace: REPLACE }), /replace goes with wcag/);
});

test('ruleMappedStandard gives procedures for a standard that restates WCAG', () => {
  const kit = (applicability) =>
    ruleMappedStandard({
      standard: 'Std P',
      tag: 'stdp',
      versions: [{ version: '1.0', wcagVersion: '2.2' }],
      requirements: { '1.0': requirements['1.0'] },
      ruleMap: { '1.0': ruleMap['1.0'] },
      ...(applicability ? { applicability } : {})
    });
  assert.deepEqual(kit('wcag').procedures, {
    '1.0': { 'R-1.4.3': { title: 'Contrast', wcag: '1.4.3' } }
  });
  assert.equal(kit().procedures, undefined);
});

test('a requirement whose procedures give no title takes the one its rollups name it by', () => {
  const { title, ...own } = OWN;
  assert.ok(title);
  const untitled = definePack(
    packWith({
      '1.0': { 'R-1.4.3': { wcag: '1.4.3' } },
      '2.0': { 'R-1.4.3': { wcag: '1.4.3' }, 'R-9': own }
    })
  );
  const opts = (version) => ({ packs: [untitled], standard: 'stdp', version });
  // Each version's own title, as its rollup gives it.
  assert.equal(proceduresFor('R-1.4.3', opts('1.0')).title, 'Contrast');
  assert.equal(proceduresFor('R-1.4.3', opts('2.0')).title, 'Contrast of text');
  assert.deepEqual(
    listProcedures(opts('2.0')).requirements.map((r) => [r.id, r.title]),
    [
      ['R-1.4.3', 'Contrast of text'],
      // No rule checks R-9, so no rollup names it: no title to take.
      ['R-9', null]
    ]
  );
  assert.deepEqual(
    relatedRequirements('1.4.3', { packs: [untitled] }).map((r) => [r.id, r.title]),
    [['R-1.4.3', 'Contrast of text']]
  );
  // A title in the procedures comes first.
  assert.equal(
    proceduresFor('R-1.4.3', { packs: [pack], standard: 'stdp' }).title,
    'Contrast of text'
  );
});

test('a requirement its rollups name by two titles takes neither', () => {
  const base = packWith({ '1.0': { 'R-1.4.3': { wcag: '1.4.3' } } });
  const rollup = (n, title) => ({
    id: `stdp-r${n}`,
    checksIds: ['contrast-minimum'],
    meta: {
      title,
      tags: ['stdp'],
      standardMappings: [{ standard: 'Std P', version: '1.0', requirement: 'R-1.4.3', title }]
    }
  });
  const twice = (a, b) =>
    definePack({
      ...base,
      standard: { ...base.standard, composites: () => [rollup(1, a), rollup(2, b)] }
    });
  const read = (p) => proceduresFor('R-1.4.3', { packs: [p], standard: 'stdp', version: '1.0' });
  assert.equal(read(twice('Contrast', 'Contrast')).title, 'Contrast');
  assert.equal(read(twice('Contrast', 'Text contrast')).title, null);
});
