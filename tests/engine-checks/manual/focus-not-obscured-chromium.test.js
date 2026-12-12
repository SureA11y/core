'use strict';

/**
 * focus-not-obscured-minimum (WCAG 2.4.11) and focus-not-obscured-enhanced
 * (2.4.12) in a real browser, the only place they can measure: which
 * elements in the tab order a box the page keeps in place can hide, given
 * the page's scroll-padding, confirmed by the browser's hit test, with the
 * page scrolled back where it was.
 *
 * Skipped when Playwright or its Chromium build is not installed. Set
 * CHROMIUM_EXECUTABLE_PATH to use another Chromium build.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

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

const RULE_ID = 'focus-not-obscured-minimum';
const ENHANCED = 'focus-not-obscured-enhanced';
const { addBundle } = require('../../helpers/browserBundle');

// Links far enough down the page to be scrolled anywhere in the window.
const LINKS = (n, prefix = 'Link') =>
  '<p style="height:900px;margin:0"></p>' +
  Array.from({ length: n }, (_, i) => `<p><a href="#${i}">${prefix} ${i}</a> text</p>`).join('') +
  '<p style="height:900px;margin:0"></p>';
const FOOTER = (css = '') =>
  `<div id="footer" style="position:fixed;bottom:0;left:0;right:0;height:80px;background:#fff;${css}">Footer</div>`;
const doc = (body, css = '') =>
  `<!doctype html><html lang="en"><head><title>t</title><style>body{margin:0}${css}</style></head><body>${body}</body></html>`;

test(`${RULE_ID} and ${ENHANCED} in Chromium`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  async function scan(html, { scrollY = 0 } = {}) {
    const p = await browser.newPage({ viewport: { width: 1024, height: 700 } });
    try {
      await p.setContent(html);
      await addBundle(p);
      return await p.evaluate(
        ([ids, y]) => {
          window.scrollTo(0, y);
          const before = window.scrollY;
          const r = window.a11ycore.runa11yCoreInPage(
            null,
            null,
            { rules: { include: ids } },
            null
          );
          const out = { restored: window.scrollY === before };
          for (const c of r.checksResults) {
            out[c.ruleId] = {
              outcome: c.outcome,
              error: c.error || null,
              details: (c.data && c.data.details) || null,
              findings: c.occurrences.map((o) => ({
                selector: o.selector,
                code: o.data.details.reasonCode,
                metrics: o.data.details.metrics,
                openedByUser: o.data.details.openedByUser,
                lean: o.lean ? o.lean.toward : null,
                whyKey: o.lean ? o.lean.i18n.whyKey : null,
                summaryKey: o.i18n.summaryKey,
                hintKey: o.i18n.hintKey,
                hint: o.hint,
                graded: `${o.severity} ${o.severityBasis && o.severityBasis.key}`
              })),
              severity: c.severity
            };
          }
          return out;
        },
        [[RULE_ID, ENHANCED], scrollY]
      );
    } finally {
      await p.close();
    }
  }
  const brief = (res, id) =>
    res[id].findings.map((f) => `${f.selector} ${f.code}${f.lean ? ' lean ' + f.lean : ''}`);

  await t.test('the fixture: each case as its title says', async () => {
    const html = fs.readFileSync(
      path.join(__dirname, '../..', 'fixtures', 'focus-not-obscured-all-scenarios.html'),
      'utf8'
    );
    const res = await scan(html);
    assert.equal(res[RULE_ID].outcome, 'cantTell');
    assert.deepEqual(brief(res, RULE_ID), [
      '#fno_case_01 FOCUS_OBSCURED_ENTIRELY lean fail',
      '#fno_case_04 FOCUS_OBSCURED_ENTIRELY'
    ]);
    assert.deepEqual(brief(res, ENHANCED), [
      '#fno_case_01 FOCUS_OBSCURED_ENTIRELY lean fail',
      '#fno_case_03 FOCUS_OBSCURED_PARTLY lean fail',
      '#fno_case_04 FOCUS_OBSCURED_ENTIRELY'
    ]);
    const first = res[RULE_ID].findings[0];
    assert.equal(first.metrics.entirelyCount, 6);
    assert.equal(first.metrics.side, 'bottom');
    assert.equal(first.metrics.paddingNeededPx, 60);
    assert.equal(first.whyKey, 'focusNotObscuredMinimum_lean_why_entirely');
    // The panel a button opened: no lean, and said so.
    assert.equal(res[RULE_ID].findings[1].openedByUser, true);
    // The variant reports in its own words; its lean keeps the base's keys.
    const enh = res[ENHANCED].findings[1];
    assert.equal(enh.summaryKey, 'focusNotObscuredEnhanced_summary_cantTell_partly');
    assert.equal(enh.hintKey, 'focusNotObscuredEnhanced_hint_cantTell_edge');
    assert.equal(enh.whyKey, 'focusNotObscuredMinimum_lean_why_partly');
    assert.equal(enh.metrics.partlyCount, 6);
    assert.ok(res.restored);
  });

  await t.test(
    'a scroll-padding as large as the box clears it; a smaller one does not',
    async () => {
      const enough = await scan(doc(LINKS(20) + FOOTER(), 'html{scroll-padding-bottom:80px}'));
      assert.equal(enough[RULE_ID].outcome, 'pass');
      assert.equal(enough[ENHANCED].outcome, 'pass');
      const short = await scan(doc(LINKS(20) + FOOTER(), 'html{scroll-padding-bottom:40px}'));
      assert.deepEqual(brief(short, RULE_ID), ['#footer FOCUS_OBSCURED_ENTIRELY lean fail']);
      const m = short[RULE_ID].findings[0].metrics;
      assert.equal(m.coverPx, 40);
      assert.equal(m.scrollPaddingPx, 40);
      assert.equal(m.paddingNeededPx, 80);
      assert.match(short[RULE_ID].findings[0].hint, /scroll-padding-bottom of at least 80px/);
    }
  );

  // What a box inside the header draws is cut by the header's overflow: the
  // header covers its own 50px, not its child's 400px.
  await t.test('a sticky header clipping a taller child covers its own height', async () => {
    const header =
      '<header id="head" style="position:sticky;top:0;height:50px;overflow:hidden"><div style="background:#fff;height:400px">Header</div></header>';
    const res = await scan(doc(header + LINKS(20)), { scrollY: 600 });
    assert.deepEqual(brief(res, RULE_ID), ['#head FOCUS_OBSCURED_ENTIRELY lean fail']);
    const m = res[RULE_ID].findings[0].metrics;
    assert.equal(m.side, 'top');
    assert.equal(m.coverPx, 50);
    assert.equal(m.paddingNeededPx, 50);
  });

  await t.test('stacked sticky bars: the padding asked for covers both', async () => {
    const bars =
      '<header id="head" style="position:sticky;top:0;height:56px;background:#fff;z-index:2">Site</header>' +
      '<div id="tools" style="position:sticky;top:56px;height:40px;background:#eef;z-index:1">Tools</div>';
    const res = await scan(doc(bars + LINKS(20)), { scrollY: 600 });
    assert.deepEqual(brief(res, RULE_ID), [
      '#head FOCUS_OBSCURED_ENTIRELY lean fail',
      '#tools FOCUS_OBSCURED_ENTIRELY lean fail'
    ]);
    assert.equal(res[RULE_ID].findings[0].metrics.side, 'top');
    assert.equal(res[RULE_ID].findings[1].metrics.paddingNeededPx, 96);
    assert.ok(res.restored, 'the page is scrolled back where it was');
    const cleared = await scan(doc(bars + LINKS(20), 'html{scroll-padding-top:96px}'), {
      scrollY: 600
    });
    assert.equal(cleared[RULE_ID].outcome, 'pass');
  });

  await t.test(
    'a script-made modal leaves the page focusable behind it; showModal() does not',
    async () => {
      const modal = (backdrop) =>
        doc(
          LINKS(5) +
            `<div id="backdrop" style="position:fixed;inset:0;background:${backdrop}">` +
            '<div role="dialog" aria-modal="true" aria-label="Offer" style="background:#fff;margin:60px;padding:20px">Offer <button>Close</button></div></div>'
        );
      // An opaque backdrop hides the page behind it entirely: 2.4.11 and 2.4.12.
      const scripted = await scan(modal('#333'));
      assert.deepEqual(brief(scripted, RULE_ID), [
        '#backdrop FOCUS_OBSCURED_BEHIND_MODAL lean fail'
      ]);
      assert.equal(
        scripted[RULE_ID].findings[0].whyKey,
        'focusNotObscuredMinimum_lean_why_behindModal'
      );
      assert.deepEqual(brief(scripted, ENHANCED), [
        '#backdrop FOCUS_OBSCURED_BEHIND_MODAL lean fail'
      ]);
      // A dimming one leaves it seen through: not entirely hidden (2.4.11
      // passes), but obscured (2.4.12).
      const dimmed = await scan(modal('rgba(0,0,0,.5)'));
      assert.equal(dimmed[RULE_ID].outcome, 'pass');
      assert.deepEqual(brief(dimmed, ENHANCED), [
        '#backdrop FOCUS_OBSCURED_BEHIND_MODAL lean fail'
      ]);
      const native = await scan(
        doc(
          LINKS(5) +
            '<dialog id="d">Offer <button>Close</button></dialog><script>document.getElementById("d").showModal()</script>'
        )
      );
      assert.notEqual(native[RULE_ID].outcome, 'cantTell');
    }
  );

  await t.test('the severity follows how much of the focused element is hidden', async () => {
    const graded = (res, id) => res[id].findings.map((f) => `${f.selector} ${f.graded}`);
    const fixture = await scan(
      fs.readFileSync(
        path.join(__dirname, '../..', 'fixtures', 'focus-not-obscured-all-scenarios.html'),
        'utf8'
      )
    );
    assert.deepEqual(graded(fixture, ENHANCED), [
      '#fno_case_01 serious entirely',
      '#fno_case_03 moderate partly',
      '#fno_case_04 serious entirely'
    ]);
    assert.equal(fixture[ENHANCED].severity, 'serious');
    const tall = await scan(
      doc(
        '<p style="height:900px;margin:0"></p><button style="display:block;height:120px;width:200px">Tall</button><p style="height:900px;margin:0"></p>' +
          FOOTER()
      )
    );
    assert.deepEqual(graded(tall, ENHANCED), ['#footer moderate partly']);
    assert.equal(tall[ENHANCED].severity, 'moderate');
    const modal = await scan(
      doc(
        LINKS(5) +
          '<div id="backdrop" style="position:fixed;inset:0;background:#333">' +
          '<div role="dialog" aria-modal="true" aria-label="Offer" style="background:#fff;margin:60px;padding:20px">Offer <button>Close</button></div></div>'
      )
    );
    assert.deepEqual(graded(modal, RULE_ID), ['#backdrop serious behindModal']);
    assert.deepEqual(graded(modal, ENHANCED), ['#backdrop serious behindModal']);
  });

  await t.test('what hides nothing is not asked about', async () => {
    for (const [name, html] of [
      ['a fixed box that draws nothing', doc(LINKS(20) + FOOTER('background:transparent'))],
      ['a fixed box at opacity 0', doc(LINKS(20) + FOOTER('opacity:0'))],
      [
        'links too high on the page to reach a bottom box',
        doc('<p><a href="#a">A</a></p><p><a href="#b">B</a></p>' + FOOTER())
      ],
      ['a page with no fixed or sticky box', doc(LINKS(20))]
    ]) {
      const res = await scan(html);
      assert.equal(res[RULE_ID].outcome, 'pass', name);
      assert.equal(res[ENHANCED].outcome, 'pass', name);
    }
  });

  await t.test('an element taller than the box is hidden in part only', async () => {
    const res = await scan(
      doc(
        '<p style="height:900px;margin:0"></p><button style="display:block;height:120px;width:200px">Tall</button><p style="height:900px;margin:0"></p>' +
          FOOTER()
      )
    );
    assert.equal(res[RULE_ID].outcome, 'pass');
    assert.deepEqual(brief(res, ENHANCED), ['#footer FOCUS_OBSCURED_PARTLY lean fail']);
  });

  await t.test(
    'a box in the middle of the window asks to move it, not to pad the page',
    async () => {
      const res = await scan(
        doc(
          LINKS(20) +
            '<div id="mid" style="position:fixed;top:300px;left:0;right:0;height:80px;background:#fff">Promo</div>'
        )
      );
      assert.deepEqual(brief(res, RULE_ID), ['#mid FOCUS_OBSCURED_ENTIRELY lean fail']);
      assert.equal(res[RULE_ID].findings[0].metrics.side, 'middle');
      assert.equal(
        res[RULE_ID].findings[0].hintKey,
        'focusNotObscuredMinimum_hint_cantTell_middle'
      );
    }
  );

  // Sections with a sticky heading each, and room below to scroll the last.
  const SECTIONS = (n, links = 4) =>
    Array.from(
      { length: n },
      (_, i) =>
        `<section id="s${i}"><h2 id="h${i}" style="position:sticky;top:0;height:40px;margin:0;background:#fff">Part ${i}</h2>` +
        Array.from(
          { length: links },
          (_, j) => `<p style="margin:0 0 200px"><a href="#">Link ${i}.${j}</a></p>`
        ).join('') +
        '</section>'
    ).join('') + '<p style="height:900px;margin:0"></p>';

  await t.test('a sticky heading hides only what is in its section', async () => {
    const res = await scan(doc(SECTIONS(3)));
    assert.deepEqual(brief(res, RULE_ID), [
      '#h0 FOCUS_OBSCURED_ENTIRELY lean fail',
      '#h1 FOCUS_OBSCURED_ENTIRELY lean fail',
      '#h2 FOCUS_OBSCURED_ENTIRELY lean fail'
    ]);
    // Its section's four links, not the twelve on the page.
    for (const f of res[RULE_ID].findings) assert.equal(f.metrics.entirelyCount, 4, f.selector);
    assert.equal(res[RULE_ID].details, null, 'nothing left unchecked');
  });

  await t.test('a sticky table header cell sticks over the whole table, not its row', async () => {
    const rows = Array.from(
      { length: 60 },
      (_, i) => `<tr><td><a href="#">Row ${i}</a></td></tr>`
    ).join('');
    const res = await scan(
      doc(
        `<table><thead><tr><th id="th" style="position:sticky;top:0;background:#fff">Name</th></tr></thead><tbody>${rows}</tbody></table>` +
          '<p style="height:900px;margin:0"></p>'
      )
    );
    assert.deepEqual(brief(res, RULE_ID), ['#th FOCUS_OBSCURED_ENTIRELY lean fail']);
  });

  await t.test('a page lists at most 50 boxes, and says how many it left unchecked', async () => {
    const res = await scan(doc(SECTIONS(60, 1)));
    assert.equal(res[RULE_ID].findings.length, 50);
    assert.equal(res[RULE_ID].findings[0].selector, '#h0');
    assert.deepEqual(res[RULE_ID].details, {
      boxCount: 60,
      reportedCount: 50,
      uncheckedCount: 10,
      maxOccurrences: 50,
      truncated: true
    });
  });

  await t.test(
    'what shows through a box is not entirely hidden (2.4.11), but obscured (2.4.12)',
    async () => {
      for (const [name, css] of [
        ['a footer at opacity 0.5', 'opacity:.5'],
        ['a footer with a translucent background', 'background:rgba(255,255,255,.6)'],
        ['a footer in a faded container', 'background:#fff']
      ]) {
        const footer =
          name === 'a footer in a faded container'
            ? `<div style="opacity:.6">${FOOTER(css)}</div>`
            : FOOTER(css);
        const res = await scan(doc(LINKS(20) + footer));
        assert.equal(res[RULE_ID].outcome, 'pass', name);
        // Seen through, it is obscured in part, never entirely hidden.
        assert.deepEqual(brief(res, ENHANCED), ['#footer FOCUS_OBSCURED_PARTLY lean fail'], name);
      }
    }
  );

  await t.test('the page is scrolled back where it was', async () => {
    const res = await scan(doc(LINKS(30) + FOOTER()), { scrollY: 450 });
    assert.equal(res[RULE_ID].outcome, 'cantTell');
    assert.ok(res.restored);
  });

  // Round 8, RO-2: the scroll the scan makes and takes back fires no scroll
  // or scrollend at the page's listeners; the reader's next scroll does.
  await t.test("the scan's scrolling doesn't reach the page's scroll listeners", async () => {
    const p = await browser.newPage({ viewport: { width: 1024, height: 700 } });
    try {
      await p.setContent(
        doc(
          LINKS(30) +
            FOOTER() +
            `<script>window.seen = []; for (const t of ['scroll', 'scrollend']) { window.addEventListener(t, () => seen.push('window ' + t)); document.addEventListener(t, () => seen.push('document ' + t)); }</script>`
        )
      );
      await addBundle(p);
      const outcome = await p.evaluate(
        (id) =>
          window.a11ycore
            .runa11yCoreInPage(null, null, { rules: { include: [id] } }, null)
            .checksResults.find((c) => c.ruleId === id).outcome,
        RULE_ID
      );
      assert.equal(outcome, 'cantTell');
      await p.waitForTimeout(700);
      assert.deepEqual(await p.evaluate(() => window.seen), []);
      await p.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
      await p.waitForTimeout(300);
      const after = await p.evaluate(() => window.seen);
      assert.ok(after.includes('window scroll'), JSON.stringify(after));
    } finally {
      await p.close();
    }
  });

  // Seventh stress test (VL-3, VL-4, VL-5 on audit/register).
  await t.test('a scroll-padding in percent or calc() clears the box, as px does', async () => {
    const header =
      '<header style="position:sticky;top:0;height:60px;background:#fff">Site</header>';
    for (const pad of ['10%', 'calc(10% + 2px)', '60px']) {
      const res = await scan(doc(header + LINKS(40), `html{scroll-padding-top:${pad}}`));
      assert.equal(res[RULE_ID].outcome, 'pass', pad);
    }
  });

  // Round 8, NW-9: Chromium keeps min(), max() and clamp() in the computed
  // value while a percentage is in them.
  await t.test('a scroll-padding in min(), max() or clamp() is worked out', async () => {
    const header =
      '<header style="position:sticky;top:0;height:60px;background:#fff">Site</header>';
    for (const pad of [
      'max(10%, 60px)',
      'min(20%, 70px)',
      'clamp(60px, 10%, 100px)',
      'calc(min(5%, 30px) + 40px)'
    ]) {
      const res = await scan(doc(header + LINKS(40), `html{scroll-padding-top:${pad}}`));
      assert.equal(res[RULE_ID].outcome, 'pass', pad);
    }
    // One that works out under the header's height still leaves it over focus.
    const res = await scan(doc(header + LINKS(40), 'html{scroll-padding-top:max(5%, 20px)}'));
    assert.equal(res[RULE_ID].outcome, 'cantTell');
    assert.equal(res[RULE_ID].findings[0].metrics.scrollPaddingPx, 35);
  });

  await t.test('without a doctype, the window is the viewport, not the document', async () => {
    const html = doc(LINKS(40) + FOOTER()).replace('<!doctype html>', '');
    const res = await scan(html);
    assert.equal(res[RULE_ID].outcome, 'cantTell');
    const f = res[RULE_ID].findings[0];
    assert.equal(f.code, 'FOCUS_OBSCURED_ENTIRELY');
    assert.ok(f.metrics.entirelyCount > 10, JSON.stringify(f.metrics));
  });

  await t.test('a header inside a shadow root covers as any other does', async () => {
    const res = await scan(
      doc(
        '<x-hd></x-hd><script>customElements.define("x-hd", class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<header style=\'position:fixed;top:0;left:0;right:0;height:60px;background:#fff\'>Site</header>"; } });</script>' +
          LINKS(40)
      )
    );
    assert.equal(res[RULE_ID].outcome, 'cantTell');
  });
  // A transform, filter, perspective, containment or will-change on an
  // ancestor makes it the containing block of the fixed boxes inside it,
  // which then scroll with it: the header isn't kept in place, whatever
  // the scroll position (round 9, V9-4).
  await t.test('a fixed box inside its containing block scrolls with the page', async () => {
    const header =
      '<header style="position:fixed;top:0;left:0;right:0;height:60px;background:#036">Site</header>';
    for (const wrap of [
      'transform:translateZ(0)',
      'translate:0 0',
      'filter:blur(0)',
      'backdrop-filter:blur(1px)',
      'perspective:100px',
      'will-change:transform',
      'contain:layout',
      'container-type:inline-size'
    ]) {
      for (const scrollY of [0, 900]) {
        const res = await scan(doc(`<div style="${wrap}">${header}</div>` + LINKS(40)), {
          scrollY
        });
        assert.equal(res[RULE_ID].outcome, 'pass', `${wrap} at ${scrollY}`);
        assert.equal(res[ENHANCED].outcome, 'pass', `${wrap} at ${scrollY}`);
      }
    }
    // A wrapper that holds none keeps it fixed.
    const res = await scan(doc(`<div style="opacity:.99">${header}</div>` + LINKS(40)));
    assert.equal(res[RULE_ID].outcome, 'cantTell');
  });
  // A header can be drawn by a ::before spread over it, or by an inset
  // shadow filling it, with no background of its own (round 9, V9-5).
  await t.test('a fixed box drawn by a ::before or an inset shadow is asked about', async () => {
    const header = (css) =>
      `<header class="h" style="position:fixed;top:0;left:0;right:0;height:60px;${css}">Site</header>`;
    for (const [name, css, style, want] of [
      [
        'a ::before over it',
        '.h::before{content:"";position:absolute;inset:0;background:#036}',
        '',
        'cantTell'
      ],
      ['an inset shadow filling it', '', 'box-shadow:inset 0 0 0 100px #036', 'cantTell'],
      [
        'a translucent ::before',
        '.h::before{content:"";position:absolute;inset:0;background:rgba(0,0,0,.5)}',
        '',
        'pass'
      ],
      [
        'a 4px ::after along its bottom',
        '.h::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:#036}',
        '',
        'pass'
      ],
      ['a 1px inset highlight', '', 'box-shadow:inset 0 -1px 0 #036', 'pass']
    ]) {
      const res = await scan(doc(header(style) + LINKS(40), css));
      assert.equal(res[RULE_ID].outcome, want, name);
      if (want === 'cantTell')
        assert.equal(res[RULE_ID].findings[0].code, 'FOCUS_OBSCURED_ENTIRELY', name);
    }
    // 2.4.12 asks about what shows through, and only where it is drawn.
    const translucent = await scan(
      doc(
        header('') + LINKS(40),
        '.h::before{content:"";position:absolute;inset:0;background:rgba(0,0,0,.5)}'
      )
    );
    assert.equal(translucent[ENHANCED].outcome, 'cantTell');
    const highlight = await scan(doc(header('box-shadow:inset 0 -1px 0 #036') + LINKS(40)));
    assert.equal(highlight[ENHANCED].outcome, 'pass');
  });
  // Round 8, NW-2: the hit test drills into shadow roots, and a point that
  // landed in a component the header holds wasn't counted as the header's.
  await t.test('an opaque sticky header holding a component is asked about', async () => {
    const links = Array.from(
      { length: 80 },
      (_, i) => `<p><a href="#" id="l${i}">Link ${i}</a></p>`
    ).join('');
    const res = await scan(
      '<!doctype html><html lang="en"><head><title>t</title><style>body{margin:0}</style></head><body>' +
        `<script>customElements.define('x-bar', class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<div style="height:60px;background:#fff">Site</div>'; } });</script>` +
        `<header style="position:sticky;top:0;height:60px;background:#fff"><x-bar></x-bar></header>${links}</body></html>`
    );
    assert.equal(res[RULE_ID].outcome, 'cantTell', JSON.stringify(res[RULE_ID]));
    assert.ok(res[RULE_ID].findings.some((f) => f.code === 'FOCUS_OBSCURED_ENTIRELY'));
  });
});
