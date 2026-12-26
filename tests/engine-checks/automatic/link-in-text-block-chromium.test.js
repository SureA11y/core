'use strict';

/**
 * link-in-text-block in a real browser, where a page that sets no
 * background leaves the colors uncomputable in strict mode: an underline,
 * a non-color cue, must still settle the link without them.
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

const RULE_ID = 'link-in-text-block';
const { addBundle } = require('../../helpers/browserBundle');

test(`${RULE_ID} in Chromium`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  async function scan(body, bodyStyle = '') {
    const p = await browser.newPage();
    try {
      await p.setContent(
        `<!doctype html><html lang="en"><head><title>t</title></head><body style="${bodyStyle}">${body}</body></html>`
      );
      await addBundle(p);
      return await p.evaluate((id) => {
        const r = window.a11ycore.runa11yCoreInPage(
          location.href,
          null,
          { rules: { include: id } },
          null
        );
        const c = r.checksResults.find((x) => x.ruleId === id);
        return [
          c.outcome,
          c.occurrences.map((o) => o.data && o.data.details && o.data.details.reasonCode)
        ];
      }, RULE_ID);
    } finally {
      await p.close();
    }
  }

  await t.test('an underlined link passes on a page that sets no background', async () => {
    const [outcome] = await scan(
      '<p>Read <a href="/pricing" style="text-decoration:underline">our pricing</a> first.</p>'
    );
    assert.equal(outcome, 'pass');
  });

  await t.test(
    'a link set apart by color only fails there, on the canvas, as on a set background',
    async () => {
      const body =
        '<p style="color:#222222">Read <a href="/pricing" style="text-decoration:none;color:#2a2a2a">our pricing</a> first.</p>';
      // The page sets no background: the colors are measured on the canvas
      // the browser paints behind it.
      assert.deepEqual(await scan(body), ['fail', ['COLOR_ONLY_DIFFERENTIATION']]);
      assert.deepEqual(await scan(body, 'background:#ffffff'), [
        'fail',
        ['COLOR_ONLY_DIFFERENTIATION']
      ]);
    }
  );

  await t.test('an underlined link beside code chips and an underlined abbr passes', async () => {
    const chips = 'code{display:inline-block;padding:2px 4px;background:#efedf1;color:#b62323}';
    const body =
      '<ul><li><code>&lt;b&gt;</code> <abbr title="versus">vs.</abbr> <code>&lt;strong&gt;</code>: ' +
      '<a href="https://example.com/strong#b_vs._strong" style="color:#375ca8">https://example.com/strong#b_vs._strong</a></li></ul>';
    const page = (css) => scan(`<style>${css}</style>${body}`, 'background:#fff;color:#1b1b1f');
    assert.deepEqual(await page(chips), ['pass', []]);
    // With the text around the link all underlined, it sets nothing apart.
    assert.equal(
      (
        await scan(
          '<p style="text-decoration:underline;color:#1b1b1f">Read <a href="/a" style="color:#375ca8">this</a> now.</p>',
          'background:#fff'
        )
      )[0],
      'fail'
    );
  });

  // A hover and focus cue counts only where its rule reaches the link: a
  // nested `&:hover` under a parent the link isn't in, or one only print
  // media gets, is no cue, and the link leans fail.
  await t.test('hover and focus cues come only from rules that reach the link', async () => {
    const p = await browser.newPage();
    try {
      await p.setContent(
        '<!doctype html><html lang="en"><head><title>t</title><style>body{color:#000;background:#fff} a{text-decoration:none;color:#cc0000}' +
          ' nav a { &:hover, &:focus { text-decoration: underline } }' +
          ' @media print { a.print:hover, a.print:focus { text-decoration: underline } }' +
          '</style></head><body>' +
          '<nav><p>Read <a id="nav" href="#a">the guide</a> first.</p></nav>' +
          '<p>Then <a id="out" href="#b">the notes</a> below.</p>' +
          '<p>And <a id="print" class="print" href="#c">the archive</a> too.</p></body></html>'
      );
      await addBundle(p);
      const leans = await p.evaluate((id) => {
        const res = window.a11ycore.runa11yCoreInPage(null, null, { rules: { include: id } }, null);
        const rule = res.checksResults.find((x) => x.ruleId === id);
        return Object.fromEntries(
          rule.occurrences.map((o) => [
            (String(o.html).match(/id="([^"]+)"/) || [])[1],
            o.lean && o.lean.toward
          ])
        );
      }, RULE_ID);
      assert.deepEqual(leans, { nav: 'pass', out: 'fail', print: 'fail' });
    } finally {
      await p.close();
    }
  });

  // Links told apart by color alone that reach 3:1 are asked about (the hover
  // and focus cue); the closest to 3:1 is the margin, on a fail result too.
  await t.test('the color-only link closest to 3:1 is the margin', async () => {
    const p = await browser.newPage();
    try {
      await p.setContent(
        '<!doctype html><html lang="en"><head><title>t</title><style>body{color:#000;background:#fff} a{text-decoration:none}</style></head><body>' +
          '<p>Read <a id="far" href="#a" style="color:#888">the guide</a> first.</p>' +
          '<p>Then <a id="near" href="#b" style="color:#5c5c5c">the notes</a> below.</p>' +
          '<p>And <a id="low" href="#c" style="color:#444">the archive</a> too.</p></body></html>'
      );
      await addBundle(p);
      const r = await p.evaluate((id) => {
        const res = window.a11ycore.runa11yCoreInPage(null, null, { rules: { include: id } }, null);
        return res.checksResults.find((x) => x.ruleId === id);
      }, RULE_ID);
      assert.equal(r.outcome, 'fail', '#444 against black is under 3:1');
      const m = r.margin;
      assert.equal(m.measure, 'contrast-ratio');
      assert.equal(m.selector, '#near');
      assert.equal(m.threshold, 3);
      assert.ok(m.value > 3 && m.value < 3.3, String(m.value));
      assert.equal(m.headroom, m.value - 3);
      assert.equal(m.measuredCount, 3);
    } finally {
      await p.close();
    }
  });
});

test(
  `${RULE_ID} in Chromium: cues on the link's content, wrappers and transparent lines`,
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    t.after(() => browser.close());
    const A = 'href="/" style="text-decoration:none;color:#222"';
    async function outcome(paragraph) {
      const p = await browser.newPage();
      try {
        await p.setContent(
          '<!doctype html><html lang="en"><head><title>t</title><style>html{background:#fff}</style></head>' +
            `<body><main><p style="color:#000">Read the ${paragraph} today.</p></main></body></html>`
        );
        await addBundle(p);
        return await p.evaluate(
          (id) => window.a11ycore.runa11yCoreInPage(null, null, {}, [id]).checksResults[0].outcome,
          RULE_ID
        );
      } finally {
        await p.close();
      }
    }
    // The cue sits on an element inside the link.
    assert.equal(await outcome(`<a ${A}><strong>guide</strong></a>`), 'pass');
    assert.equal(await outcome(`<a ${A}><em>guide</em></a>`), 'pass');
    assert.equal(
      await outcome(`<a ${A}><span style="text-decoration:underline">guide</span></a>`),
      'pass'
    );
    // A wrapper holding only the link takes its parent's text, unless the
    // wrapper sets the link apart itself, as a footnote's <sup> does.
    assert.equal(await outcome(`<span><a ${A}>guide</a></span>`), 'fail');
    assert.equal(await outcome(`<sup><a ${A}>[1]</a></sup>`), 'notApplicable');
    // A line in a transparent color shows nothing.
    assert.equal(
      await outcome(
        '<a href="/" style="color:#222;text-decoration:underline;text-decoration-color:transparent">guide</a>'
      ),
      'fail'
    );
    assert.equal(
      await outcome(
        '<a href="/" style="color:#222;text-decoration:none;border-bottom:1px solid transparent">guide</a>'
      ),
      'fail'
    );
    // A background layer in the color already behind the link shows nothing;
    // a 1px layer in the link's color is an underline.
    assert.equal(
      await outcome(`<a ${A.slice(0, -1)};background-image:linear-gradient(#fff,#fff)">guide</a>`),
      'fail'
    );
    assert.equal(
      await outcome(
        `<a ${A.slice(0, -1)};background:linear-gradient(#fff,#fff) 0 50%/100% 40% no-repeat">guide</a>`
      ),
      'cantTell'
    );
    assert.equal(
      await outcome(
        `<a ${A.slice(0, -1)};background:linear-gradient(currentColor,currentColor) 0 100%/100% 1px no-repeat">guide</a>`
      ),
      'pass'
    );
    // A band of color is a cue by its color alone: #eee is 1.16:1 from the
    // white behind it, too faint to count (round 9, V9-7); #888 counts.
    assert.equal(
      await outcome(
        `<a ${A.slice(0, -1)};background:linear-gradient(#eee,#eee) 0 50%/100% 40% no-repeat">guide</a>`
      ),
      'cantTell'
    );
    assert.equal(
      await outcome(
        `<a ${A.slice(0, -1)};background:linear-gradient(#888,#888) 0 50%/100% 40% no-repeat">guide</a>`
      ),
      'pass'
    );
  }
);

// What a ::before/::after draws counts as a cue, read from its computed
// style: an empty-content box that paints a line is an underline (#107). On
// the link's content, a chip's background and a raised <sup> are cues too.
// The link is #2b5797, 2.9:1 against the black text, without underline.
test(
  `${RULE_ID} in Chromium: what pseudo-elements and the link's content draw (#107)`,
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    t.after(() => browser.close());

    const BAR = 'content:"";position:absolute;left:0;right:0;bottom:0';
    // [description, CSS, the link's content, outcome]
    const CASES = [
      ['color alone', '', 'guide', 'fail'],
      [
        'an empty ::after drawing a 1px bar',
        `a::after{${BAR};height:1px;background:#2b5797}`,
        'guide',
        'pass'
      ],
      [
        'an empty ::after drawing a bottom border',
        `a::after{${BAR};border-bottom:1px solid #2b5797}`,
        'guide',
        'pass'
      ],
      [
        'an empty ::before drawing a bar',
        `a::before{${BAR};height:2px;background:#000}`,
        'guide',
        'pass'
      ],
      ['an empty ::after that draws nothing', `a::after{${BAR}}`, 'guide', 'fail'],
      [
        'an empty ::after with a transparent bar',
        `a::after{${BAR};height:1px;background:transparent}`,
        'guide',
        'fail'
      ],
      [
        'an empty ::after in the background color',
        `a::after{${BAR};height:1px;background:#fff}`,
        'guide',
        'fail'
      ],
      [
        'a shadow of an empty, flat ::after',
        `a::after{${BAR};height:0;box-shadow:0 1px 0 #2b5797}`,
        'guide',
        'fail'
      ],
      [
        'an empty ::after hidden',
        `a::after{${BAR};height:1px;background:#2b5797;visibility:hidden}`,
        'guide',
        'fail'
      ],
      ['a code chip inside the link', '', '<code style="background:#888">fetch()</code>', 'pass'],
      // A highlight counts by 3:1 from the background around it: <mark>'s
      // default yellow is 1.07:1 from white (round 9, V9-7).
      ['a <mark> inside the link', '', '<mark>guide</mark>', 'fail'],
      ['a dark <mark> inside the link', '', '<mark style="background:#444">guide</mark>', 'pass'],
      ['a footnote <sup> inside the link', '', '<sup>1</sup>', 'pass'],
      [
        'a background inside the link like the page',
        '',
        '<span style="background:#fff">guide</span>',
        'fail'
      ],
      // Marks that draw nothing (round 9, V9-7).
      ['a transparent outline', 'a{outline:2px solid transparent}', 'guide', 'fail'],
      ['an outline that shows', 'a{outline:1px solid #2b5797}', 'guide', 'pass'],
      [
        'an underline in the background color',
        'a{text-decoration:underline;text-decoration-color:#fff}',
        'guide',
        'fail'
      ],
      [
        'a bottom border in the background color',
        'a{border-bottom:1px solid #fff}',
        'guide',
        'fail'
      ],
      ['a bottom border that shows', 'a{border-bottom:1px solid #2b5797}', 'guide', 'pass'],
      ['a ::before of white space only', 'a::before{content:" "}', 'guide', 'fail'],
      ['a ::before with a character', 'a::before{content:"> "}', 'guide', 'pass'],
      ['a 0x0 <svg> inside the link', '', 'guide<svg width="0" height="0"></svg>', 'fail'],
      [
        'an <svg> icon inside the link',
        '',
        'guide<svg width="10" height="10"><rect width="10" height="10"/></svg>',
        'pass'
      ]
    ];

    for (const [description, css, inner, outcome] of CASES) {
      await t.test(description, async () => {
        const p = await browser.newPage();
        try {
          await p.setContent(
            `<!doctype html><html lang="en"><head><title>t</title><style>body{background:#fff} p{color:#000;font:16px/1.5 sans-serif} a{color:#2b5797;text-decoration:none;position:relative} ${css}</style></head><body><p>Read the <a href="/x">${inner}</a> before you start.</p></body></html>`
          );
          await addBundle(p);
          const r = await p.evaluate(
            (id) =>
              window.a11ycore
                .runa11yCoreInPage(null, null, { rules: { include: id } }, null)
                .checksResults.find((x) => x.ruleId === id).outcome,
            RULE_ID
          );
          assert.equal(r, outcome);
        } finally {
          await p.close();
        }
      });
    }
  }
);

// A link that draws nothing, no text or no box with area, can't be told from
// the text around it by color; link-name-present reports an empty one. A
// display: contents link has no box of its own, but its text has.
test(`${RULE_ID} in Chromium: a link that draws nothing is not applicable`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  async function outcome(link) {
    const p = await browser.newPage();
    try {
      await p.setContent(
        '<!doctype html><html lang="en"><head><title>t</title><style>html{background:#fff}</style></head>' +
          `<body><main><p style="color:#000">Read the ${link} now and also more words here.</p></main></body></html>`
      );
      await addBundle(p);
      return await p.evaluate(
        (id) => window.a11ycore.runa11yCoreInPage(null, null, {}, [id]).checksResults[0].outcome,
        RULE_ID
      );
    } finally {
      await p.close();
    }
  }
  const S = 'color:#000;text-decoration:none';
  assert.equal(await outcome(`<a href="#z" style="${S}"></a>`), 'notApplicable');
  assert.equal(await outcome(`<a href="#z" style="${S}"> </a>`), 'notApplicable');
  assert.equal(await outcome(`<a href="#z" style="${S};font-size:0">guide</a>`), 'notApplicable');
  assert.equal(await outcome(`<a href="#z" style="${S}">guide</a>`), 'cantTell');
  assert.equal(await outcome(`<a href="#z" style="${S};display:contents">guide</a>`), 'cantTell');
});

// Round 11's underline cases, as Chromium draws them (the jsdom tests run
// them too).
test(`${RULE_ID} in Chromium: round 11's underline cases`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  for (const [label, head, body, expected] of require('./link-in-text-block-round-11-cases.js')) {
    const p = await browser.newPage();
    try {
      await p.setContent(
        `<!doctype html><html lang="en"><head><title>t</title>${head}</head><body><main>${body}</main></body></html>`
      );
      await addBundle(p);
      const outcome = await p.evaluate(
        (id) => window.a11ycore.runa11yCoreInPage(null, null, {}, [id]).checksResults[0].outcome,
        RULE_ID
      );
      assert.equal(outcome, expected, label);
    } finally {
      await p.close();
    }
  }
});

test(
  `${RULE_ID} in Chromium: a mark on a link over a picture that is not its ancestor`,
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    t.after(() => browser.close());
    const picture =
      "<img alt='' style='position:absolute;inset:0;width:100%;height:100%' src=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9'%3E%3Crect width='9' height='9' fill='%230e396a'/%3E%3C/svg%3E\">";
    const block = (link, under) =>
      `<section style="background:#fcfbf8"><div style="position:relative;padding:20px">${under}<p style="position:relative;color:#fcfbf8">${link} No credit card required</p></div></section>`;
    const link = (style, inner = 'Sign up with email') =>
      `<a href="/x" style="color:inherit;${style}">${inner}</a>`;
    const NONE = 'text-decoration:none';
    for (const [label, body, expected] of [
      ['an underline', block(link(''), picture), 'pass'],
      [
        'an underline on its content',
        block(link(NONE, '<span style="text-decoration:underline">Sign up</span>'), picture),
        'pass'
      ],
      ['a border', block(link(`${NONE};border-bottom:1px solid #fcfbf8`), picture), 'pass'],
      [
        'a transparent underline',
        block(link('text-decoration:underline transparent'), picture),
        'cantTell'
      ],
      ['no mark', block(link(NONE), picture), 'cantTell'],
      ['an underline in the background color, no picture', block(link(''), ''), 'cantTell']
    ]) {
      const p = await browser.newPage();
      try {
        await p.setContent(
          `<!doctype html><html lang="en"><head><title>t</title></head><body><main>${body}</main></body></html>`
        );
        await addBundle(p);
        const outcome = await p.evaluate(
          (id) => window.a11ycore.runa11yCoreInPage(null, null, {}, [id]).checksResults[0].outcome,
          RULE_ID
        );
        assert.equal(outcome, expected, label);
      } finally {
        await p.close();
      }
    }
  }
);
