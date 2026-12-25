'use strict';

/**
 * css-hidden-focus in a real browser, which restyles an element when it
 * takes focus: the rule's focus probe leaves focus where it found it, so
 * the rules after it and the next scan see the page as it was, and a
 * GOV.UK-style skip link, hidden by `:not(:focus):not(.\\:focus)`, is
 * recognised as revealed on focus.
 *
 * Skipped when Playwright or its Chromium build is not installed. Set
 * CHROMIUM_EXECUTABLE_PATH to use another Chromium build.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  chromium = null;
}

function findExecutable() {
  if (!chromium) return null;
  const candidates = [];
  try {
    candidates.push(chromium.executablePath());
  } catch {}
  if (process.env.CHROMIUM_EXECUTABLE_PATH) candidates.push(process.env.CHROMIUM_EXECUTABLE_PATH);
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

const executablePath = findExecutable();
const skip = !chromium
  ? 'playwright not installed'
  : !executablePath
    ? 'no Chromium build found (set CHROMIUM_EXECUTABLE_PATH)'
    : false;

const RULE_ID = 'css-hidden-focus';
const { addBundle } = require('../../helpers/browserBundle');

const HIDE =
  'position:absolute!important;width:1px!important;height:1px!important;margin:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;clip-path:inset(50%)!important';
const page = (selector) =>
  `<!doctype html><html lang="en"><head><title>t</title><style>${selector}{${HIDE}}</style></head><body>` +
  '<a id="skip" class="skip" href="#main">Skip to main content</a><main id="main"><h1>Title</h1></main></body></html>';

test(`${RULE_ID} in Chromium`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  async function open(html) {
    const p = await browser.newPage();
    await p.setContent(html);
    await addBundle(p);
    return p;
  }
  const scan = (p, engineOptions) =>
    p.evaluate(
      ([id, opts]) => {
        const r = window.a11ycore.runa11yCoreInPage(null, null, opts, null);
        const own = r.checksResults.find((c) => c.ruleId === id);
        return {
          findings: own ? own.occurrences.map((o) => o.selector) : null,
          focused: document.activeElement && document.activeElement.id
        };
      },
      [RULE_ID, engineOptions]
    );

  await t.test('focus is left where it was, so a second scan agrees with the first', async () => {
    // Hidden at rest, not revealed on focus by any rule: asked about.
    const p = await open(page('.skip'));
    try {
      const first = await scan(p, { rules: { include: RULE_ID } });
      assert.deepEqual(first.findings, ['#skip']);
      assert.equal(first.focused, '', 'nothing is left focused');
      assert.deepEqual(await scan(p, { rules: { include: RULE_ID } }), first);
      // A full scan leaves nothing focused either, for the rules after it.
      assert.equal((await scan(p, {})).focused, '');
    } finally {
      await p.close();
    }
  });

  // A link whose own styles show it, in a container that hides it.
  const hintsOf = (p) =>
    p.evaluate((id) => {
      const r = window.a11ycore.runa11yCoreInPage(null, null, { rules: { include: id } }, null);
      const own = r.checksResults.find((c) => c.ruleId === id);
      return Object.fromEntries(
        own.occurrences.map((o) => [o.selector, o.data.details.metrics.visibilityHints.join(',')])
      );
    }, RULE_ID);
  const doc = (css, body) =>
    `<!doctype html><html lang="en"><head><title>t</title><style>body{margin:0}${css}</style></head><body>${body}</body></html>`;
  const MENU = '<nav id="nav"><a id="in-menu" href="/a">Account</a></nav><main><p>Text</p></main>';

  for (const [name, css, expected] of [
    [
      'an off-canvas menu slid out of view',
      '#nav{position:fixed;top:0;left:0;width:300px;height:100%;overflow-y:auto;transform:translateX(-100%)}',
      { '#in-menu': 'outOfReach' }
    ],
    [
      'a menu slid off to the right',
      '#nav{position:fixed;top:0;right:0;width:300px;transform:translateX(100%)}',
      { '#in-menu': 'outOfReach' }
    ],
    [
      'a menu positioned left of the page',
      '#nav{position:absolute;left:-400px;width:300px}',
      { '#in-menu': 'outOfReach' }
    ],
    [
      'a menu in a container clipped to nothing',
      '#nav{position:absolute;clip:rect(0 0 0 0);clip-path:inset(50%)}',
      { '#in-menu': 'containerClipped' }
    ],
    ['an open off-canvas menu', '#nav{position:fixed;top:0;left:0;width:300px}', {}],
    [
      'a menu a :focus-within rule brings into view',
      '#nav{position:fixed;left:0;width:300px;transform:translateX(-100%)}#nav:focus-within{transform:none}',
      {}
    ],
    ['a menu scaled to nothing', '#nav{transform:scale(0)}', { '#in-menu': 'containerClipped' }],
    [
      'a menu a :has() rule brings into view',
      '#nav{position:fixed;left:0;width:300px;transform:translateX(-100%)}body:has(#nav a:focus) #nav{transform:none}',
      {}
    ],
    [
      'a menu a nested :focus-within rule brings into view',
      '#nav{position:fixed;left:0;width:300px;transform:translateX(-100%);&:focus-within{transform:none}}',
      {}
    ],
    [
      'a closed menu hidden with visibility',
      '#nav{position:fixed;left:0;width:300px;transform:translateX(-100%);visibility:hidden}',
      {}
    ],
    [
      'a fixed 1px bar above the viewport, hidden with visibility its links set back to visible',
      '#nav{overflow-y:hidden;position:fixed;height:1px;top:-1px;left:0;visibility:hidden}#nav a{visibility:visible}',
      { '#in-menu': 'outOfReach' }
    ]
  ]) {
    await t.test(`${name}: ${JSON.stringify(expected)}`, async () => {
      const p = await open(doc(css, MENU));
      try {
        assert.deepEqual(await hintsOf(p), expected);
      } finally {
        await p.close();
      }
    });
  }

  await t.test(
    'a carousel slide past the edge of its overflow:hidden track is not asked about',
    async () => {
      // Focus scrolls the track to the slide, so it comes into view.
      const p = await open(
        doc(
          '#track{width:300px;overflow:hidden;white-space:nowrap}.slide{display:inline-block;width:300px}',
          '<div id="track"><div class="slide"><a href="/1">One</a></div><div class="slide"><a href="/2">Two</a></div><div class="slide"><a href="/3">Three</a></div></div>'
        )
      );
      try {
        assert.deepEqual(await hintsOf(p), {});
      } finally {
        await p.close();
      }
    }
  );

  // Both seen on live pages: a link whose only content is absolutely
  // positioned has a box with no width at x = 0, and a skip link is slid in
  // by its own focus rule.
  await t.test('a box with no width on the page edge is not out of reach', async () => {
    const p = await open(
      doc(
        '#pic{position:absolute;left:300px;top:0;width:200px;height:50px}',
        '<div><a href="/x"><span id="pic"></span></a></div>'
      )
    );
    try {
      assert.deepEqual(await hintsOf(p), {});
    } finally {
      await p.close();
    }
  });

  await t.test('a skip link its own :focus rule slides into view is not asked about', async () => {
    const p = await open(
      doc(
        '.skip{position:absolute;top:0;transform:translateY(-200%)}.skip:focus{transform:none}',
        '<a class="skip" href="#m">Skip to content</a><main id="m">x</main>'
      )
    );
    try {
      assert.deepEqual(await hintsOf(p), {});
    } finally {
      await p.close();
    }
  });

  await t.test('a link further down a long page is not asked about', async () => {
    const p = await open(
      doc('#spacer{height:5000px}', '<div id="spacer"></div><a href="/x">End</a>')
    );
    try {
      assert.deepEqual(await hintsOf(p), {});
    } finally {
      await p.close();
    }
  });

  // A skip link moved out of view, with a focus rule to bring it back.
  const SKIP = '<a id="skip" href="#m">Skip</a><main id="m"><p>Text</p></main>';
  for (const [name, css, expected] of [
    ['revealed by :focus', '#skip{position:absolute;top:-40px}#skip:focus{top:0}', {}],
    ['revealed by a nested &:focus', '#skip{position:absolute;top:-40px;&:focus{top:0}}', {}],
    [
      'kept out of view by an !important rule its :focus rule cannot override',
      '#skip{position:absolute!important;top:-40px!important}#skip:focus{top:0}',
      { '#skip': 'outOfReach' }
    ],
    [
      'kept out of view by an !important rule for each property its :focus rule sets',
      '#skip{position:absolute;left:-999px!important}#skip{top:-40px!important}#skip:focus{left:0;top:0}',
      { '#skip': 'outOfReach' }
    ],
    [
      'its :focus rule moves only sideways',
      '#skip{position:absolute;top:-40px}#skip:focus{left:0}',
      { '#skip': 'outOfReach' }
    ],
    [
      'its :focus rule only widens',
      '#skip{position:absolute;top:-40px}#skip:focus{width:200px}',
      { '#skip': 'outOfReach' }
    ],
    [
      'an !important rule keeps out of view while :focus moves it sideways',
      '#skip{position:absolute;top:-40px!important}#skip:focus{left:0;top:0}',
      { '#skip': 'outOfReach' }
    ],
    [
      'slid in by a transition with a delay',
      '#skip{position:absolute;top:-40px;transition:top .3s .4s}#skip:focus{left:0;top:0}',
      {}
    ],
    [
      'brought in by a keyframe animation',
      '@keyframes in{to{top:0}}#skip{position:absolute;top:-40px}#skip:focus{left:0;animation:in .4s forwards}',
      {}
    ],
    [
      'revealed by an !important :focus rule',
      '#skip{position:absolute;top:-40px!important}#skip:focus{top:0!important}',
      {}
    ]
  ]) {
    await t.test(`a skip link ${name}: ${JSON.stringify(expected)}`, async () => {
      const p = await open(doc(css, SKIP));
      try {
        assert.deepEqual(await hintsOf(p), expected);
      } finally {
        await p.close();
      }
    });
  }

  // The :focus rule in an adopted sheet, or in the component's own shadow
  // root; a shadow root's rule doesn't reach a link outside it.
  const SKIP_CSS = '.skip{position:absolute;top:-40px}.skip:focus{top:0}';
  for (const [name, body, script, expected] of [
    [
      'in an adopted sheet',
      '<a class="skip" id="skip" href="#m">Skip</a><main id="m"><p>Text</p></main>',
      `const s = new CSSStyleSheet(); s.replaceSync('${SKIP_CSS}'); document.adoptedStyleSheets = [s];`,
      {}
    ],
    [
      "in a component's shadow root",
      '<x-skip></x-skip><main id="m"><p>Text</p></main>',
      `document.querySelector('x-skip').attachShadow({ mode: 'open' }).innerHTML = '<style>${SKIP_CSS}</style><a class="skip" href="#m">Skip</a>';`,
      {}
    ],
    [
      "only in another root, which doesn't reach it",
      '<a class="skip" id="skip" href="#m">Skip</a><x-other></x-other><main id="m"><p>Text</p></main>',
      `const s = new CSSStyleSheet(); s.replaceSync('.skip{position:absolute;top:-40px}'); document.adoptedStyleSheets = [s]; document.querySelector('x-other').attachShadow({ mode: 'open' }).innerHTML = '<style>.skip:focus{top:0}</style>';`,
      { '#skip': 'outOfReach' }
    ]
  ]) {
    await t.test(
      `a skip link revealed by a :focus rule ${name}: ${JSON.stringify(expected)}`,
      async () => {
        const p = await browser.newPage();
        try {
          await p.setContent(doc('', body));
          await p.evaluate(script);
          await addBundle(p);
          assert.deepEqual(await hintsOf(p), expected);
        } finally {
          await p.close();
        }
      }
    );
  }

  await t.test(
    'a link past an overflow: clip box, which focus does not scroll, is asked about',
    async () => {
      const p = await open(
        doc(
          '.track{overflow-x:clip;width:300px;white-space:nowrap}.slide{display:inline-block;width:300px}',
          '<div class="track"><div class="slide"><a id="one" href="/1">One</a></div><div class="slide"><a id="two" href="/2">Two</a></div></div>'
        )
      );
      try {
        assert.deepEqual(await hintsOf(p), { '#two': 'containerClipped' });
      } finally {
        await p.close();
      }
    }
  );

  // A shadow root shows a slotted skip link on focus with ::slotted(), and
  // an element scaled to nothing is hidden as a container so scaled is
  // (round 9, V9-13).
  await t.test('a skip link revealed by ::slotted(:focus) is not asked about', async () => {
    const shadow = (css) =>
      doc(
        '',
        `<div id="host"><a id="skip" href="#main">Skip</a></div><main id="main"><p>Text</p></main><script>document.getElementById('host').attachShadow({ mode: 'open' }).innerHTML = '<style>${css}</style><slot></slot>';</script>`
      );
    const p = await open(
      shadow('::slotted(a){position:absolute;left:-9999px} ::slotted(a:focus){left:0}')
    );
    const q = await open(shadow('slot::slotted(a){position:absolute;left:-9999px}'));
    try {
      assert.deepEqual((await scan(p, { rules: { include: RULE_ID } })).findings, []);
      assert.deepEqual((await scan(q, { rules: { include: RULE_ID } })).findings, ['#skip']);
    } finally {
      await p.close();
      await q.close();
    }
  });

  await t.test('a link scaled to nothing is asked about, unless focus shows it', async () => {
    const link = '<a id="t" href="/a">Account</a><main><p>Text</p></main>';
    const p = await open(doc('#t{display:inline-block;transform:scale(0)}', link));
    const q = await open(doc('#t{display:inline-block;scale:0} #t:focus{scale:1}', link));
    try {
      assert.deepEqual(await hintsOf(p), { '#t': 'clipped' });
      assert.deepEqual(await hintsOf(q), {});
    } finally {
      await p.close();
      await q.close();
    }
  });

  await t.test('a GOV.UK-style skip link revealed on focus is not asked about', async () => {
    const p = await open(page('.skip:not(:active):not(:focus):not(.\\:focus)'));
    try {
      assert.deepEqual(await scan(p, { rules: { include: RULE_ID } }), {
        findings: [],
        focused: ''
      });
    } finally {
      await p.close();
    }
  });

  await t.test(
    'a link off screen leans fail whether the browser measures it or its CSS says so',
    async () => {
      const p = await open(
        doc(
          '',
          '<a id="near" href="/a" style="position:absolute;left:-500px">Near</a>' +
            '<a id="far" href="/b" style="position:absolute;left:-9999px">Far</a>' +
            '<input id="cb" type="checkbox" style="position:absolute;left:-500px">'
        )
      );
      try {
        const leans = await p.evaluate((id) => {
          const r = window.a11ycore.runa11yCoreInPage(null, null, { rules: { include: id } }, null);
          const own = r.checksResults.find((c) => c.ruleId === id);
          return Object.fromEntries(
            own.occurrences.map((o) => [o.selector, o.lean ? o.lean.signals[0].value : null])
          );
        }, RULE_ID);
        assert.deepEqual(leans, { '#near': 'outOfReach', '#far': 'offscreen', '#cb': null });
      } finally {
        await p.close();
      }
    }
  );

  // The CSS comes from another origin, so its rules can't be read.
  const crossOrigin = async (css, body) => {
    const p = await browser.newPage();
    await p.route('**/*', (route) =>
      route.request().url().endsWith('.css')
        ? route.fulfill({ contentType: 'text/css', body: css })
        : route.fulfill({
            contentType: 'text/html',
            body: `<!doctype html><html lang="en"><head><title>t</title><link rel="stylesheet" href="https://cdn.test/a.css"></head><body>${body}</body></html>`
          })
    );
    await p.goto('https://page.test/');
    await addBundle(p);
    return p;
  };
  const LINK =
    '<div class="box"><a id="skip" class="skip" href="#main">Skip to main content</a></div>';
  const AWAY = '.skip{position:absolute;top:-200px;left:0}';
  const CLIPPED = '.skip{position:absolute;clip:rect(0 0 0 0)}';

  for (const [name, css, expected] of [
    ['moved into view', `${AWAY}.skip:focus{top:0}`, []],
    ['slid into view', `${AWAY}.skip{transition:top .5s}.skip:focus{top:0}`, []],
    ['no longer clipped', `${CLIPPED}.skip:focus{clip:auto}`, []],
    ['shown by its container', '.box{position:absolute;top:-200px}.box:focus-within{top:0}', []],
    ['given only a color', `${AWAY}.skip:focus{color:red}`, ['#skip']],
    ['moved but still see-through', `${AWAY}.skip{opacity:0}.skip:focus{top:0}`, ['#skip']],
    [
      'shown in a container that stays clipped',
      `.box{height:0;overflow:hidden;position:relative}${CLIPPED}.skip:focus{clip:auto}`,
      ['#skip']
    ]
  ]) {
    await t.test(`a link ${name} on focus by CSS that can't be read`, async () => {
      const p = await crossOrigin(css, LINK);
      try {
        assert.deepEqual(await scan(p, { rules: { include: RULE_ID } }), {
          findings: expected,
          focused: ''
        });
      } finally {
        await p.close();
      }
    });
  }

  await t.test("the page's focus listeners don't hear of a link that comes into view", async () => {
    const p = await crossOrigin(`${AWAY}.skip:focus{top:0}`, LINK);
    try {
      await p.evaluate(() => {
        window.heard = [];
        for (const type of ['focus', 'focusin', 'blur', 'focusout'])
          for (const target of [document, document.getElementById('skip')])
            target.addEventListener(type, () => window.heard.push(type), true);
      });
      await scan(p, { rules: { include: RULE_ID } });
      assert.deepEqual(await p.evaluate(() => window.heard), []);
    } finally {
      await p.close();
    }
  });
});
