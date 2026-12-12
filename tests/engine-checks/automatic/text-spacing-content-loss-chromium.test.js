'use strict';

/**
 * text-spacing-content-loss in a real browser: the spacing is applied, text
 * cut off by a clipping ancestor fails, text pushed out a little or made to
 * overlap is asked about, and the page is left as it was. Widths are sized
 * from the text's own measured width, so the cases hold whatever the fonts.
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

const RULE_ID = 'text-spacing-content-loss';
const { addBundle } = require('../../helpers/browserBundle');
const FIXTURE = fs.readFileSync(
  path.join(__dirname, '../../fixtures', `${RULE_ID}-all-scenarios.html`),
  'utf8'
);
const TEXT = 'Opening hours today';

// `.fit` boxes are sized in the page to the width of their text (or of
// `data-text`) plus `data-extra` px.
function page(css, body) {
  return `<!doctype html><html lang="en"><head><title>t</title><style>body{margin:20px;font:16px/20px sans-serif} .gap{margin-top:80px} ${css}</style></head><body>${body}</body></html>`;
}

test(`${RULE_ID} in Chromium`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  // `pageOptions` go to Playwright's newPage (viewport, colorScheme);
  // `setup` runs once the content is in, before the scan; `contextSelector`
  // scopes the scan.
  async function scan(
    html,
    engineOptions = { rules: { include: RULE_ID } },
    pageOptions = {},
    setup,
    contextSelector = null
  ) {
    const p = await browser.newPage(pageOptions);
    try {
      await p.setContent(html);
      if (setup) await setup(p);
      await p.evaluate(() => {
        for (const el of document.querySelectorAll('.fit')) {
          const probe = document.createElement('span');
          probe.textContent = el.dataset.text || el.textContent;
          probe.style.whiteSpace = 'nowrap';
          el.parentNode.insertBefore(probe, el);
          el.style.width =
            probe.getBoundingClientRect().width + Number(el.dataset.extra || 2) + 'px';
          probe.remove();
        }
      });
      await addBundle(p);
      const before = await p.evaluate(() => [document.head.innerHTML, window.scrollY]);
      const result = await p.evaluate(
        ([opts, scope]) => window.a11ycore.runa11yCoreInPage(null, scope, opts, null),
        [engineOptions, contextSelector]
      );
      const after = await p.evaluate(() => [document.head.innerHTML, window.scrollY]);
      assert.deepEqual(after, before, 'the spacing sheet is removed and the scroll put back');
      return result;
    } finally {
      await p.close();
    }
  }
  const findings = (result) =>
    (result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences || []).map((o) => [
      (String(o.html || '').match(/id="([^"]+)"/) || [])[1],
      o.occurrenceOutcome,
      o.data.details.reasonCode
    ]);
  const outcome = (result) => result.checksResults.find((r) => r.ruleId === RULE_ID).outcome;

  await t.test('the fixture', async () => {
    const result = await scan(FIXTURE);
    assert.deepEqual(findings(result), [
      ['tscl_case_01', 'fail', 'TEXT_CLIPPED'],
      ['tscl_case_02', 'cantTell', 'TEXT_OVERLAPS'],
      ['tscl_case_03', 'cantTell', 'STYLESHEET_IMPORTANT']
    ]);
    assert.equal(outcome(result), 'fail');
  });

  await t.test('a forced value is asked about only where it applies on screen', async () => {
    const forced = (sheet) =>
      page('', `<h1 id="h">Heading</h1>`).replace('</head>', `${sheet}</head>`);
    const ask = [['h', 'cantTell', 'STYLESHEET_IMPORTANT']];
    for (const [sheet, want] of [
      ['<style>h1{letter-spacing:0 !important}</style>', ask],
      ['<style>@media screen{h1{letter-spacing:0 !important}}</style>', ask],
      ['<style>@media (min-width:100px){h1{letter-spacing:0 !important}}</style>', ask],
      ['<style>@supports (display:grid){h1{letter-spacing:0 !important}}</style>', ask],
      [
        '<style>h1{letter-spacing:-0.03em} @media print{h1{letter-spacing:0 !important}}</style>',
        []
      ],
      ['<style>@media (max-width:100px){h1{letter-spacing:0 !important}}</style>', []],
      ['<style>@supports (display:no-such-value){h1{letter-spacing:0 !important}}</style>', []],
      ['<style>@media screen{@media print{h1{letter-spacing:0 !important}}}</style>', []],
      ['<style media="print">h1{letter-spacing:0 !important}</style>', []],
      ['<style>@starting-style{h1{letter-spacing:0 !important}}</style>', []]
    ]) {
      assert.deepEqual(findings(await scan(forced(sheet))), want, sheet);
    }
  });

  await t.test('a nested or scoped forced value reaches only the text it styles', async () => {
    const body =
      '<h1 id="out">Outside</h1><div class="card"><h1 id="in">Inside</h1>' +
      '<div class="stop"><h1 id="past">Past the limit</h1></div></div>';
    const html = (css) => page(css, body);
    for (const css of [
      '.card { & h1 { letter-spacing:0 !important } }',
      '.card { h1 { letter-spacing:0 !important } }',
      '@scope (.card) to (.stop) { h1 { letter-spacing:0 !important } }',
      '.card > h1 { @media screen { letter-spacing:0 !important } }'
    ]) {
      assert.deepEqual(
        findings(await scan(html(css))),
        [['in', 'cantTell', 'STYLESHEET_IMPORTANT']],
        css
      );
    }
    // The message names the selector as the author wrote it.
    const result = await scan(html('.card { & h1 { letter-spacing:0 !important } }'));
    const occ = result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences[0];
    assert.equal(occ.data.details.selector, '& h1');
  });

  await t.test('a forced value reaches only the elements of its own root', async () => {
    // A document rule doesn't style a shadow root's elements; a shadow
    // root's <style> or adopted sheet, and the document's adopted sheet, do.
    const setup = (p) =>
      p.evaluate(() => {
        const one = document.getElementById('one').attachShadow({ mode: 'open' });
        one.innerHTML =
          '<h2 id="shadowH2">Shadow h2</h2><h3 id="shadowH3">Shadow h3</h3>' +
          '<style>h3{letter-spacing:0 !important}</style>';
        const two = document.getElementById('two').attachShadow({ mode: 'open' });
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('h4{letter-spacing:0 !important}');
        two.adoptedStyleSheets = [sheet];
        two.innerHTML = '<h4 id="shadowH4">Adopted in a shadow root</h4>';
        const doc = new CSSStyleSheet();
        doc.replaceSync('#adopted{letter-spacing:0 !important}');
        document.adoptedStyleSheets = [doc];
      });
    const result = await scan(
      page(
        'h2{letter-spacing:0 !important}',
        '<div id="one"></div><div id="two"></div><h5 id="adopted">Adopted</h5>'
      ),
      undefined,
      {},
      setup
    );
    const ids = (result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences || [])
      .map((o) => o.selector || '')
      .sort();
    assert.deepEqual(ids, ['#adopted', '#shadowH3', '#shadowH4']);
  });

  await t.test("an @import's forced value is asked about", async () => {
    const sheet = 'data:text/css,' + encodeURIComponent('h1{letter-spacing:0 !important}');
    assert.deepEqual(
      findings(
        await scan(
          page('', '<h1 id="h">Heading</h1>').replace(
            '</head>',
            `<style>@import url("${sheet}");</style></head>`
          )
        )
      ),
      [['h', 'cantTell', 'STYLESHEET_IMPORTANT']]
    );
  });

  await t.test('a line pushed out of a clipping box fails, on either axis', async () => {
    for (const css of [
      // Wraps to a second line that sits wholly below the box.
      '#box{height:20px;overflow:hidden}',
      // Stays on one line that grows past the right edge.
      '#box{white-space:nowrap;overflow:hidden}',
      '#box{white-space:nowrap;overflow:clip}'
    ]) {
      const result = await scan(page(css, `<div class="fit" id="box">${TEXT}</div>`));
      assert.deepEqual(findings(result), [['box', 'fail', 'TEXT_CLIPPED']], css);
    }
  });

  await t.test('the fail names the edge the text crosses and the CSS that clips it', async () => {
    for (const [css, edge, clipCss] of [
      ['#box{height:20px;overflow:hidden}', 'bottom', 'height: 20px; overflow: hidden'],
      [
        '#box{white-space:nowrap;overflow:hidden}',
        'right',
        'white-space: nowrap; overflow: hidden'
      ],
      [
        '#box{overflow-x:clip}#run{white-space:nowrap}',
        'right',
        'white-space: nowrap; overflow-x: clip'
      ]
    ]) {
      const result = await scan(
        page(
          css,
          `<div class="fit" id="box" data-text="${TEXT}"><span id="run">${TEXT}</span></div>`
        )
      );
      const [occ] = result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences;
      assert.equal(occ.data.details.reasonCode, 'TEXT_CLIPPED', css);
      assert.equal(occ.data.details.edge, edge, css);
      assert.equal(occ.data.details.clipCss, clipCss, css);
      assert.equal(occ.i18n.params.clipCss, clipCss, css);
      assert.match(
        occ.summary,
        new RegExp(`px past its ${edge} edge\\)\\. The CSS that cuts it off: ${clipCss}\\.$`),
        css
      );
      assert.equal(
        occ.hint,
        `Let the container grow with its text: change ${clipCss}, or let it scroll.`
      );
    }
  });

  await t.test('a clipped line that a repeating animation moves is asked about', async () => {
    // A marquee: the text moves through the clipping box for ever, so one
    // frame can't tell whether any of it is lost. Moving it (transform)
    // counts; only fading it (a blinking cursor) does not.
    const marquee =
      '@keyframes slide{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
      '@keyframes blink{50%{opacity:0}}';
    const moving = await scan(
      page(
        marquee +
          '#box{white-space:nowrap;overflow:hidden} #run{display:inline-block;animation:slide 20s linear infinite}',
        `<div class="fit" id="box" data-text="${TEXT}"><span id="run">${TEXT}</span></div>`
      )
    );
    assert.deepEqual(findings(moving), [['box', 'cantTell', 'TEXT_CLIPPED_MOVING']]);
    const blinking = await scan(
      page(
        marquee +
          '#box{white-space:nowrap;overflow:hidden} #run{display:inline-block;animation:blink 1s step-end infinite}',
        `<div class="fit" id="box" data-text="${TEXT}"><span id="run">${TEXT}</span></div>`
      )
    );
    assert.deepEqual(findings(blinking), [['box', 'fail', 'TEXT_CLIPPED']]);
  });

  // A clamp that showed all its text before fails when the spacing cuts some
  // off; one that already cut its text short is left alone, as one text node
  // or many (#461).
  await t.test(
    'a line-clamped box fails when it cuts text it showed, and is left alone when it already cut',
    async () => {
      const CLAMP =
        '.c{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;width:200px}';
      const words = 'One two three four five six seven eight nine ten';
      const long = `${words} eleven twelve thirteen fourteen`;
      for (const [text, expected] of [
        [words, [['box', 'fail', 'TEXT_CLIPPED']]],
        [long, []],
        [
          long
            .split(' ')
            .map((w) => `<span>${w}</span>`)
            .join(' '),
          []
        ]
      ]) {
        const result = await scan(page(CLAMP, `<div class="c" id="box">${text}</div>`));
        assert.deepEqual(findings(result), expected, text);
      }
    }
  );

  await t.test(
    'a line-clamped excerpt its own height cap shows fewer lines of is asked about',
    async () => {
      const CLAMP =
        '.c{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;width:220px;max-height:60px}';
      const text =
        'Yearly review guidelines for the whole team, written down so that everyone knows what to expect from it and when';
      for (const body of [
        text,
        text
          .split(' ')
          .map((w) => `<span>${w}</span>`)
          .join(' ')
      ]) {
        const result = await scan(page(CLAMP, `<div class="c" id="box">${body}</div>`));
        assert.deepEqual(findings(result), [['box', 'cantTell', 'TEXT_CLIPPED_FURTHER']], body);
      }
    }
  );

  // The document's getAnimations() leaves out a component's animations, so
  // a marquee in an open shadow root was neither held still nor known to
  // move (round 9, V9-1).
  await t.test('a marquee in a component is asked about', async () => {
    const css =
      '@keyframes slide{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
      '#box{white-space:nowrap;overflow:hidden;width:150px} #run{display:inline-block;animation:slide 20s linear infinite}';
    const result = await scan(
      page(
        '',
        `<div id="host"></div><script>document.getElementById('host').attachShadow({mode:'open'}).innerHTML = '<style>${css}</style><div id="box"><span id="run">${TEXT}</span></div>';</script>`
      )
    );
    assert.deepEqual(findings(result), [['box', 'cantTell', 'TEXT_CLIPPED_MOVING']]);
  });

  // A <marquee> moves its text outside the Web Animations API, so the engine
  // can't hold it still: judged, this one's text failed while it bounced
  // near an edge and passed once it had moved away, depending only on when
  // the scan ran.
  await t.test('text inside a <marquee> is not judged, whenever the scan runs', async () => {
    for (const wait of [0, 1500]) {
      const result = await scan(
        page(
          '#box{width:200px}',
          `<marquee id="box" behavior="alternate" scrollamount="2">${TEXT}</marquee><p>${TEXT}</p>`
        ),
        undefined,
        {},
        (p) => p.waitForTimeout(wait)
      );
      assert.deepEqual(findings(result), [], `after ${wait} ms`);
      assert.equal(outcome(result), 'pass', `after ${wait} ms`);
    }
  });

  await t.test('<body> clips only when its overflow does not apply to the viewport', async () => {
    const bodyPage = (htmlCss, bodyCss) =>
      `<!doctype html><html lang="en" style="${htmlCss}"><head><title>t</title><style>body{margin:20px;font:16px/20px sans-serif;height:30px;overflow:hidden;${bodyCss}}</style></head><body id="b"><div class="fit" id="box">${TEXT}</div></body></html>`;
    for (const [htmlCss, bodyCss, expected] of [
      ['', '', []],
      ['overflow:clip visible', '', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['overflow:hidden', '', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['overflow:auto', '', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['', 'contain:paint', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['', 'contain:style', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['contain:layout', '', [['b', 'fail', 'TEXT_CLIPPED']]]
    ]) {
      const result = await scan(bodyPage(htmlCss, bodyCss));
      assert.deepEqual(findings(result), expected, `html{${htmlCss}} body{${bodyCss}}`);
    }
  });

  const small = { viewport: { width: 400, height: 300 } };
  const lines = (n) =>
    Array.from({ length: n }, (_, i) => `<p style="margin:0">Line ${i}</p>`).join('');
  const viewportPage = (css, body) =>
    `<!doctype html><html lang="en" id="r"><head><title>t</title><style>body{font:16px/20px sans-serif;margin:0} ${css}</style></head><body id="b">${body}</body></html>`;

  await t.test('text pushed out of a viewport that cannot scroll fails', async () => {
    for (const [css, expected] of [
      ['body{height:100vh;overflow:hidden}', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['html{height:100%} body{height:100%;overflow:hidden}', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['body{overflow:hidden}', [['b', 'fail', 'TEXT_CLIPPED']]],
      ['html{overflow:hidden}', [['r', 'fail', 'TEXT_CLIPPED']]],
      ['', []],
      ['html{overflow:auto} body{overflow:hidden}', []]
    ]) {
      const result = await scan(viewportPage(css, lines(15)), undefined, small);
      assert.deepEqual(findings(result), expected, css);
    }
  });

  await t.test(
    'text pushed out of a scroll-locked viewport that already overflowed is asked about',
    async () => {
      for (const css of ['body{overflow:hidden}', 'html,body{height:100%} body{overflow:hidden}']) {
        const result = await scan(viewportPage(css, lines(40)), undefined, small);
        assert.deepEqual(findings(result), [['b', 'cantTell', 'VIEWPORT_SCROLL_LOCKED']], css);
        const occ = result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences[0];
        assert.equal(occ.data.details.text, 'Line 6', css);
        assert.equal(outcome(result), 'cantTell', css);
      }
    }
  );

  await t.test('text a fixed box pushes out of the viewport fails', async () => {
    for (const [css, expected] of [
      ['#panel{position:fixed;top:0;left:0;right:0}', [['panel', 'fail', 'TEXT_CLIPPED']]],
      ['#panel{position:fixed;bottom:0;left:0;right:0}', [['panel', 'fail', 'TEXT_CLIPPED']]],
      ['#panel{position:fixed;top:0;left:0;right:0;height:100%;overflow:auto}', []],
      ['#panel{position:sticky;top:0}', []],
      ['#wrap{transform:translateX(0)} #panel{position:fixed;top:0;left:0;right:0}', []]
    ]) {
      const result = await scan(
        viewportPage(css, `<div id="wrap"><div id="panel">${lines(14)}</div></div>`),
        undefined,
        small
      );
      assert.deepEqual(findings(result), expected, css);
    }
  });

  // A body taken out of flow leaves the scroll size at the viewport's; a fixed
  // box can hold more than the viewport. Either way content already lay beyond.
  await t.test(
    'text pushed out of a fixed box already past the viewport is asked about',
    async () => {
      for (const [css, body, expected] of [
        [
          'body{position:fixed;overflow:hidden;width:100%}',
          lines(40),
          [['b', 'cantTell', 'VIEWPORT_SCROLL_LOCKED']]
        ],
        [
          '#panel{position:fixed;top:0;left:0;right:0;bottom:0}',
          `<div id="panel">${lines(40)}</div>`,
          [['panel', 'cantTell', 'VIEWPORT_SCROLL_LOCKED']]
        ],
        [
          '#panel{position:fixed;top:0;left:0;right:0}',
          `<div id="panel">${lines(40)}</div>`,
          [['panel', 'cantTell', 'VIEWPORT_SCROLL_LOCKED']]
        ]
      ]) {
        const result = await scan(viewportPage(css, body), undefined, small);
        assert.deepEqual(findings(result), expected, css);
      }
    }
  );

  await t.test('a viewport hidden on one axis only cuts off what goes past it there', async () => {
    const result = await scan(
      viewportPage(
        'body{overflow-x:hidden} #menu{position:absolute;left:100%;top:0;width:200px} #box{white-space:nowrap}',
        `<nav id="menu">Menu</nav>${lines(40)}<div id="box"><span id="t">${TEXT}</span></div>`
      ),
      undefined,
      small,
      async (p) => {
        const width = await p.evaluate(() => document.getElementById('t').offsetWidth);
        await p.setViewportSize({ width: width + 2, height: 300 });
      }
    );
    assert.deepEqual(findings(result), [['b', 'fail', 'TEXT_CLIPPED']]);
  });

  await t.test('a line pushed out by less than half an em is asked about', async () => {
    const result = await scan(
      page(
        '#box{white-space:nowrap;overflow:hidden}',
        '<div class="fit" id="box" data-extra="1">Ab</div>'
      )
    );
    assert.deepEqual(findings(result), [['box', 'cantTell', 'TEXT_CLIPPED_PARTLY']]);
  });

  await t.test('text that comes to overlap other text is asked about', async () => {
    const result = await scan(
      page(
        '#box{height:20px}',
        `<div class="fit" id="box">${TEXT}</div><div>Closed on Sundays</div>`
      )
    );
    assert.deepEqual(findings(result), [['box', 'cantTell', 'TEXT_OVERLAPS']]);
  });

  // A floating label drawn at scale(0.75) and cut off by its own max-width,
  // a share of its parent's width. Set from the label's measured width, as
  // Angular Material sets its notch, the page's script may set it again once
  // the label grows, so it is asked about; set otherwise, it fails.
  const notchPage = page(
    '.notch{position:relative;height:56px;margin-top:40px} .notch label{display:inline-block;white-space:nowrap;overflow:hidden;transform-origin:left top;transform:scale(.75);max-width:calc(133.333% + 1px)}',
    '<div class="notch" id="notch"><label id="label">Outline form field</label></div>'
  );
  // `target` is the element given the inline width: the label or its notch.
  // W is the label's width, X a width it was not measured from.
  const sizeNotch = (target, cls, width) => (p) =>
    p.evaluate(
      ([target, cls, width]) => {
        const w = document.getElementById('label').scrollWidth;
        const el = document.getElementById(target);
        if (cls) el.classList.add(cls);
        el.style.width = width.replace('W', String(w)).replace('X', String(w * 0.75 + 12));
      },
      [target, cls, width]
    );
  await t.test('a box sized by script to the text it cuts off is asked about', async () => {
    for (const [target, cls, width, expected] of [
      ['notch', '', 'Xpx', [['label', 'fail', 'TEXT_CLIPPED']]],
      ['label', '', 'Wpx', [['label', 'cantTell', 'TEXT_CLIPPED_SCRIPT_SIZED']]],
      [
        'notch',
        'mdc-notched-outline__notch',
        'calc(Wpx * var(--mat-mdc-form-field-floating-label-scale, 0.75) + 9px)',
        [['label', 'cantTell', 'TEXT_CLIPPED_SCRIPT_SIZED']]
      ]
    ]) {
      const result = await scan(notchPage, undefined, {}, sizeNotch(target, cls, width));
      assert.deepEqual(findings(result), expected, width);
      const [occ] = result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences;
      if (cls) {
        assert.equal(occ.lean.toward, 'pass');
        assert.equal(occ.lean.i18n.whyKey, 'textSpacingContentLoss_lean_why_scriptSized');
        assert.equal(occ.data.details.sizedBy.box, 'containing-block');
      } else {
        assert.equal(occ.lean, undefined, width);
      }
    }
  });

  // A fixed or sticky box lies over whatever scrolls under it: text it
  // comes to meet isn't an overlap the spacing made.
  await t.test('text that comes under a fixed bar is not asked about', async () => {
    const result = await scan(
      page(
        '#box{height:20px}',
        `<div class="fit" id="box">${TEXT}</div><div style="position:fixed;top:40px;left:20px">Closed on Sundays</div>`
      )
    );
    assert.deepEqual(findings(result), []);
  });

  // Text a list has scrolled out of view isn't painted where it would be.
  await t.test('text that meets what a list scrolled out of view is not asked about', async () => {
    const result = await scan(
      page(
        '#box{height:20px} #list{position:absolute;top:120px;left:20px;width:300px;height:60px;overflow:auto}',
        `<div class="fit" id="box">${TEXT}</div><div id="list">${'<div>Closed on Sundays</div>'.repeat(8)}</div>`
      ),
      undefined,
      {},
      (p) => p.evaluate(() => (document.getElementById('list').scrollTop = 120))
    );
    assert.deepEqual(findings(result), []);
  });

  // Lines in one band are compared only where their columns meet, not every
  // pair: a long row of short lines beside the overlap changes nothing.
  await t.test('an overlap in a band crowded with other lines is still found', async () => {
    const row = `<div id="row" style="position:absolute;top:20px;left:400px;white-space:nowrap">${'<span>ab </span>'.repeat(400)}</div>`;
    const result = await scan(
      page(
        '#box{height:20px}',
        `<div class="fit" id="box">${TEXT}</div><div>Closed on Sundays</div>${row}`
      )
    );
    assert.deepEqual(findings(result), [['box', 'cantTell', 'TEXT_OVERLAPS']]);
  });

  // Text its box already cut off before the spacing (#169): a fixed-height
  // excerpt that shows fewer of its lines in full once the spacing is
  // applied is asked about; a line-clamped one shows as many lines and is
  // left alone.
  await t.test('an excerpt that shows fewer lines with the spacing is asked about', async () => {
    const LONG =
      'Opening hours today are from nine in the morning until five in the afternoon, and on Saturdays from ten until two, closed on Sundays and public holidays throughout the year.';
    const excerpt = (css) =>
      page(`#box{width:320px;font:16px/1.2 sans-serif;${css}}`, `<div id="box">${LONG}</div>`);
    for (const css of ['height:3.6em;overflow:hidden', 'max-height:3.6em;overflow:hidden']) {
      const result = await scan(excerpt(css));
      assert.deepEqual(findings(result), [['box', 'cantTell', 'TEXT_CLIPPED_FURTHER']], css);
      const occ = result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences[0];
      assert.deepEqual(occ.data.details.lines, { shownBefore: 3, shownAfter: 2 }, css);
      assert.match(occ.summary, /shows 2 of the 3 lines of the text/);
    }
    const clamped = await scan(
      excerpt(
        'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden'
      )
    );
    assert.deepEqual(findings(clamped), []);
  });

  // Vertical lines are columns side by side: they are counted by column, not
  // by row, or every column shares one top and counts as one (round 12,
  // U12-4).
  await t.test('a vertical excerpt that shows fewer columns is asked about', async () => {
    const result = await scan(
      // Monospaced Latin letters, sideways in vertical lines, so the column
      // count does not depend on which CJK font the machine has: about 12
      // letters fit a 120px column (10 with the spacing), so 48 letters take
      // 4 columns of 19.2px (5 of 24px with the spacing), and 60px shows 3
      // of them before and 2 after.
      page(
        'body{font:16px/1.2 monospace} #box{writing-mode:vertical-rl;word-break:break-all;height:120px;width:60px;overflow:hidden}',
        '<div id="box">' + 'M'.repeat(48) + '</div>'
      )
    );
    assert.deepEqual(findings(result), [['box', 'cantTell', 'TEXT_CLIPPED_FURTHER']]);
    const occ = result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences[0];
    assert.deepEqual(occ.data.details.lines, { shownBefore: 3, shownAfter: 2 });
  });

  // Text its box already cut is still visible text that the rule measures:
  // a page whose only text is such a box passes when the spacing cuts no
  // more of it (round 12, U12-5). Text a box hides entirely is not visible.
  await t.test('a page whose only text is already cut passes', async () => {
    const cut = await scan(
      page(
        '',
        '<nav><a href="#" style="display:inline-block;width:110px;white-space:nowrap;overflow:hidden">Products &amp; services</a></nav>'
      )
    );
    assert.equal(outcome(cut), 'pass');
    const hidden = await scan(
      page(
        '',
        '<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">Skip to content</span>'
      )
    );
    assert.equal(outcome(hidden), 'notApplicable');
  });

  await t.test('room to grow, a scrolling box, or text already hidden before: pass', async () => {
    for (const [css, body] of [
      ['', `<p>${TEXT}, and the rest of the week from nine to five.</p>`],
      ['#box{height:20px;overflow:auto}', `<div class="fit" id="box">${TEXT}</div>`],
      // A second slide already outside the box before the spacing.
      [
        '#box{width:120px;overflow:hidden;white-space:nowrap} #box span{display:inline-block;width:120px}',
        '<div id="box"><span>One</span><span>Two</span></div>'
      ]
    ]) {
      assert.equal(outcome(await scan(page(css, body))), 'pass', css);
    }
  });

  const margin = (result) => result.checksResults.find((r) => r.ruleId === RULE_ID).margin;

  // The site team's case: a pass at one width and a fail at another said
  // nothing about how close the pass was. The margin names the text that came
  // closest to being cut off while still being kept in full.
  await t.test('a pass names the text that came closest to being cut off', async () => {
    const html = page(
      '.clip{white-space:nowrap;overflow:hidden} #tight{height:26px} #roomy{height:200px}',
      `<div class="clip" id="roomy">${TEXT}</div><div class="clip gap" id="tight">${TEXT}</div>`
    );
    const result = await scan(html);
    assert.equal(outcome(result), 'pass');
    const m = margin(result);
    assert.equal(m.measure, 'overflow-px');
    assert.equal(m.unit, 'px');
    assert.equal(m.limit, 'max');
    assert.equal(m.selector, '#tight');
    assert.equal(m.context.axis, 'y');
    assert.equal(m.context.text, TEXT);
    assert.equal(m.threshold, 2);
    assert.ok(m.headroom >= 0 && m.value <= m.threshold, JSON.stringify(m));
    assert.equal(m.headroom, Math.round((m.threshold - m.value) * 10) / 10);
    assert.ok(m.measuredCount >= 2, 'both boxes were compared');
    for (const n of [m.value, m.threshold, m.headroom]) {
      assert.equal(n, Math.round(n * 10) / 10, 'one decimal');
    }
    assert.deepEqual(margin(await scan(html)), m, 'the same page gives the same margin');
  });

  await t.test('a fail still names the closest text kept in full', async () => {
    const html = page(
      '#box{white-space:nowrap;overflow:hidden} @media (min-width:700px){#box{width:auto!important}} #kept{white-space:nowrap;overflow:hidden;height:24px}',
      `<div class="fit" id="box">${TEXT}</div><div class="gap" id="kept">${TEXT}</div>`
    );
    const wide = await scan(html, undefined, { viewport: { width: 1024, height: 600 } });
    const narrow = await scan(html, undefined, { viewport: { width: 500, height: 600 } });
    assert.equal(outcome(wide), 'pass');
    assert.ok(margin(wide), 'the pass has a margin');
    assert.equal(outcome(narrow), 'fail');
    assert.deepEqual(findings(narrow), [['box', 'fail', 'TEXT_CLIPPED']]);
    assert.equal(margin(narrow).selector, '#kept', 'the cut-off box is a finding, not the margin');
  });

  // The margin's limit is where a line starts to be partly cut off, 2px past
  // the edge, not half an em: a line under 1px out still passes with room to
  // spare, and one about 3px out, which the margin once showed as room, is a
  // finding.
  await t.test('the margin runs out where a line is partly cut off', async () => {
    const box = (extra) =>
      page(
        '#box{white-space:nowrap;overflow:hidden}',
        `<div class="fit" id="box" data-extra="${extra}">Ab</div>`
      );
    const near = await scan(box(3));
    assert.equal(outcome(near), 'pass');
    const m = margin(near);
    assert.equal(m.selector, '#box');
    assert.equal(m.context.axis, 'x');
    assert.equal(m.threshold, 2);
    assert.ok(m.value > 0 && m.value < 2 && m.headroom < 2, JSON.stringify(m));
    const out = await scan(box(1));
    assert.deepEqual(findings(out), [['box', 'cantTell', 'TEXT_CLIPPED_PARTLY']]);
    assert.equal(margin(out), undefined);
  });

  await t.test('the margin is measured where text grows, not at its start edge', async () => {
    // A block of auto height grows with the line height, so it can't cut the
    // text off vertically: only its width counts. Its width leaves the text a
    // few px of room, inside the margin's band (8px).
    const auto = margin(
      await scan(
        page(
          '#box{white-space:nowrap;overflow:hidden}',
          `<div class="fit" id="box" data-extra="44">${TEXT}</div>`
        )
      )
    );
    assert.equal(auto.context.axis, 'x');
    assert.ok(auto.value < 0, 'the room on the right, not the flush left edge');
    // Right-to-left text grows toward the left. The box leaves it 22px of
    // room, whichever font draws the Arabic.
    const rtl = margin(
      await scan(
        `<!doctype html><html lang="ar" dir="rtl"><head><title>t</title><style>body{margin:20px;font:16px/20px sans-serif} #w{white-space:nowrap;overflow:hidden}</style></head><body><div class="fit" id="w" data-extra="22">ساعات العمل اليوم من التاسعة</div></body></html>`
      )
    );
    assert.equal(rtl.selector, '#w');
    assert.equal(rtl.context.axis, 'x');
    assert.ok(rtl.value < 0 && rtl.headroom > rtl.threshold, JSON.stringify(rtl));
  });

  await t.test('text that no box clips gives no margin', async () => {
    const result = await scan(page('', `<p>${TEXT}</p>`));
    assert.equal(outcome(result), 'pass');
    assert.equal(margin(result), undefined);
  });

  // Both seen on a news site's home page, where they were reported as cut off.
  await t.test('a moving line with room to spare is not the margin', async () => {
    // Where a marquee's text stands depends on the point its animation was
    // held at, so how close it came says nothing about the layout.
    const result = await scan(
      page(
        '@keyframes slide{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
          '#box{white-space:nowrap;overflow:hidden} #run{display:inline-block;animation:slide 20s linear infinite}',
        `<div class="fit" id="box" data-text="${TEXT}" data-extra="200"><span id="run">${TEXT}</span></div>`
      )
    );
    assert.equal(outcome(result), 'pass');
    assert.equal(margin(result), undefined);
  });

  await t.test('a box that cuts off some of its text is not the margin', async () => {
    // The short line fits and is measured first, but the box cuts off the
    // long one: it is a finding, not text kept in full.
    const result = await scan(
      page(
        '#box{white-space:nowrap;overflow:hidden;height:200px} #kept{white-space:nowrap;overflow:hidden;height:24px}',
        `<div class="fit" id="box" data-text="${TEXT}"><div>Hi</div><span>${TEXT}</span></div>` +
          `<div class="gap" id="kept">${TEXT}</div>`
      )
    );
    assert.deepEqual(findings(result), [['box', 'fail', 'TEXT_CLIPPED']]);
    assert.equal(margin(result).selector, '#kept');
  });

  await t.test('text outside the scope, excluded or behind a modal is not judged', async () => {
    const clipped = (attrs) => `<div class="fit" ${attrs}>${TEXT}</div>`;
    const css = '.fit{white-space:nowrap;overflow:hidden}';

    // contextSelector: only the text inside the scope is judged.
    const scoped = await scan(
      page(css, `<main id="scope">${clipped('id="in"')}</main>${clipped('id="out"')}`),
      undefined,
      {},
      null,
      '#scope'
    );
    assert.deepEqual(findings(scoped), [['in', 'fail', 'TEXT_CLIPPED']]);

    // Text in scope can still come to overlap text outside it.
    const overlap = await scan(
      page(
        '#box{height:20px}',
        `<main id="scope"><div class="fit" id="box">${TEXT}</div></main><div>Closed on Sundays</div>`
      ),
      undefined,
      {},
      null,
      '#scope'
    );
    assert.deepEqual(findings(overlap), [['box', 'cantTell', 'TEXT_OVERLAPS']]);

    // Outside the scope, the margin is not taken either.
    const roomy =
      '<div class="gap" id="roomy" style="white-space:nowrap;overflow:hidden;height:200px">';
    const scopedPass = await scan(
      page('', `<main id="scope"><p>${TEXT}</p></main>${roomy}${TEXT}</div>`),
      undefined,
      {},
      null,
      '#scope'
    );
    assert.equal(outcome(scopedPass), 'pass');
    assert.equal(margin(scopedPass), undefined);

    // excludeSelectors: an excluded box is neither a finding nor the margin.
    const excluded = await scan(
      page(css, `<p>${TEXT}</p>${clipped('id="ex"')}${roomy}${TEXT}</div>`),
      { rules: { include: RULE_ID }, excludeSelectors: ['#ex', '#roomy'] }
    );
    assert.deepEqual(findings(excluded), []);
    assert.equal(margin(excluded), undefined);

    // An open modal dialog: the page behind it is inert, the dialog is judged.
    const modal = await scan(
      page(
        css,
        `${clipped('id="behind"')}${roomy}${TEXT}</div><dialog id="dialog">${clipped('id="inside"')}</dialog>`
      ),
      undefined,
      {},
      (p) => p.evaluate(() => document.getElementById('dialog').showModal())
    );
    assert.deepEqual(findings(modal), [['inside', 'fail', 'TEXT_CLIPPED']]);
    assert.equal(margin(modal), undefined);
  });

  await t.test('text hidden before, or reachable by scrolling, is not cut off', async () => {
    for (const [css, body] of [
      // Visually hidden text in a card that clips its content, sized so
      // the spaced-out text would reach past it.
      [
        '.card{position:relative;overflow:hidden;height:60px} .sr-only{position:absolute;top:0;left:0;width:1px;height:1px;overflow:hidden;clip:rect(1px,1px,1px,1px);white-space:nowrap}',
        `<div class="card fit" data-text="${TEXT}"><span class="sr-only">${TEXT}</span><p>Titre</p></div>`
      ],
      // A menu that scrolls sideways, inside a box sized to its text that
      // clips sideways: the spaced-out text can still be scrolled to.
      [
        '.wrap{overflow-x:hidden} .menu{overflow-x:auto;white-space:nowrap}',
        `<div class="wrap fit" data-text="${TEXT}"><div class="menu">${TEXT}</div></div>`
      ],
      // Text hidden by visibility or opacity does not overlap anything.
      [
        '.drop{position:absolute;top:20px;left:20px;visibility:hidden;width:200px} .op{opacity:0}',
        `<div class="drop">${TEXT} ${TEXT}</div><p class="op">${TEXT}</p><p>Texte visible ici</p>`
      ]
    ]) {
      assert.equal(outcome(await scan(page(css, body))), 'pass', css);
    }
  });

  const details = (result) =>
    result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences.map((o) => o.data.details);

  await t.test('a clipped line says how far it went, against what, and where', async () => {
    const viewport = { width: 800, height: 600 };
    const result = await scan(
      page('#box{white-space:nowrap;overflow:hidden}', `<div class="fit" id="box">${TEXT}</div>`),
      undefined,
      { viewport }
    );
    const [d] = details(result);
    assert.equal(d.reasonCode, 'TEXT_CLIPPED');
    assert.equal(d.text, TEXT);
    assert.equal(d.metrics.axis, 'x');
    // Half an em of the 16px text.
    assert.equal(d.metrics.thresholdPx, 8);
    assert.ok(d.metrics.overflowPx >= d.metrics.thresholdPx, JSON.stringify(d.metrics));
    assert.ok(d.container.widthPx > 0 && d.container.heightPx > 0, JSON.stringify(d.container));
    assert.deepEqual(d.viewport, viewport);

    const occ = result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences[0];
    const px = String(Math.round(d.metrics.overflowPx));
    assert.deepEqual(occ.i18n.params, {
      text: TEXT,
      overflowPx: px,
      viewportWidth: '800',
      edgeRight: true,
      clipCss: 'white-space: nowrap; overflow: hidden'
    });
    assert.match(
      occ.summary,
      new RegExp(`at a 800px-wide viewport, .* \\(${px}px past its right edge\\)`)
    );
  });

  await t.test('a line pushed out a little reports the same measurements', async () => {
    const result = await scan(
      page(
        '#box{white-space:nowrap;overflow:hidden}',
        '<div class="fit" id="box" data-extra="1">Ab</div>'
      )
    );
    const [d] = details(result);
    assert.equal(d.reasonCode, 'TEXT_CLIPPED_PARTLY');
    assert.equal(d.metrics.axis, 'x');
    assert.ok(d.metrics.overflowPx > 2 && d.metrics.overflowPx < d.metrics.thresholdPx);
  });

  await t.test('an overlap says the viewport it happened at', async () => {
    const viewport = { width: 700, height: 500 };
    const result = await scan(
      page(
        '#box{height:20px}',
        `<div class="fit" id="box">${TEXT}</div><div>Closed on Sundays</div>`
      ),
      undefined,
      { viewport }
    );
    const [d] = details(result);
    assert.equal(d.reasonCode, 'TEXT_OVERLAPS');
    assert.deepEqual(d.viewport, viewport);
    assert.equal(d.metrics, undefined);
  });

  // The case that made this worth recording: the box only gets narrow below
  // a breakpoint, so the same page passes at one width and fails at another.
  await t.test('same page, two widths: two outcomes, each with its own viewport', async () => {
    const html = page(
      '#box{white-space:nowrap;overflow:hidden} @media (min-width:700px){#box{width:auto!important}}',
      `<div class="fit" id="box">${TEXT}</div>`
    );
    const wide = await scan(html, undefined, { viewport: { width: 1024, height: 600 } });
    const narrow = await scan(html, undefined, { viewport: { width: 500, height: 600 } });
    assert.equal(outcome(wide), 'pass');
    assert.equal(outcome(narrow), 'fail');
    assert.deepEqual(wide.engine.environment.viewport, { width: 1024, height: 600 });
    assert.deepEqual(narrow.engine.environment.viewport, { width: 500, height: 600 });
    assert.deepEqual(details(narrow)[0].viewport, { width: 500, height: 600 });
  });

  await t.test('the run records the conditions the page was rendered under', async () => {
    const html = page('', `<p>${TEXT}</p>`);
    const light = await scan(html, undefined, { viewport: { width: 640, height: 480 } });
    assert.deepEqual(light.engine.environment, {
      layout: true,
      viewport: { width: 640, height: 480 },
      devicePixelRatio: 1,
      colorScheme: 'light',
      forcedColors: 'none',
      fonts: 'loaded',
      images: 'loaded',
      animationsSettled: 0
    });

    // An image whose request never answers is still loading at scan time.
    const waiting = await scan(html, undefined, {}, async (p) => {
      await p.route('https://images.example.test/never.png', () => {});
      await p.evaluate(() => {
        const i = document.createElement('img');
        i.src = 'https://images.example.test/never.png';
        i.alt = '';
        document.body.append(i);
      });
    });
    assert.equal(waiting.engine.environment.images, 'loading');

    const dark = await scan(html, undefined, { colorScheme: 'dark', deviceScaleFactor: 2 });
    assert.equal(dark.engine.environment.colorScheme, 'dark');
    assert.equal(dark.engine.environment.devicePixelRatio, 2);

    // A web font whose file never arrives keeps the page's fonts loading.
    const loading = await scan(html, undefined, {}, async (p) => {
      await p.route('https://fonts.example.test/**', () => {});
      await p.evaluate(() => {
        const face = new FontFace('Slow', 'url(https://fonts.example.test/slow.woff2)');
        document.fonts.add(face);
        face.load().catch(() => {});
      });
    });
    assert.equal(loading.engine.environment.fonts, 'loading');

    // The conditions are the ones the scan started from. A rule that makes
    // the page load a font while it runs does not change them.
    const lateFont = {
      id: 'loads-a-font',
      meta: { title: 'loads a font', tags: [], wcagSc: [], type: 'automatic' },
      runInPage: `function runInPage(ctx) {
        const face = new FontFace('Late', 'url(https://fonts.example.test/late.woff2)');
        ctx.document.fonts.add(face);
        face.load().catch(() => {});
        return { outcome: 'pass', occurrences: [] };
      }`
    };
    const during = await scan(
      html,
      { rules: { include: [RULE_ID, 'loads-a-font'] }, customRules: [lateFont] },
      {},
      (p) => p.route('https://fonts.example.test/**', () => {})
    );
    assert.equal(during.engine.environment.fonts, 'loaded');

    // Adding a cascade layer, as this rule does, leaves Chromium's
    // document.fonts.status at loading for a while although every face has
    // loaded. A scan straight after another must still see them loaded.
    const p = await browser.newPage();
    try {
      await p.setContent(
        page(
          "@font-face{font-family:Local;src:local('Arial')} body{font-family:Local}",
          `<p>${TEXT}</p>`
        )
      );
      await p.evaluate(() => document.fonts.ready);
      await addBundle(p);
      const [setStatus, second] = await p.evaluate(() => {
        const run = () => window.a11ycore.runa11yCoreInPage(null, null, {}, null);
        run();
        return [document.fonts.status, run().engine.environment.fonts];
      });
      assert.equal(
        setStatus,
        'loading',
        'Chromium still flags the set; if not, this test proves nothing'
      );
      assert.equal(second, 'loaded');
    } finally {
      await p.close();
    }
  });

  await t.test('the WCAG 1.4.12 rollup fails with it', async () => {
    const result = await scan(
      page('#box{height:20px;overflow:hidden}', `<div class="fit gap" id="box">${TEXT}</div>`),
      { profile: 'wcag22-aa' }
    );
    const rollup = (id) => result.rulesResults.find((r) => r.ruleId === id).outcome;
    assert.equal(rollup('wcag-1.4.12-text-spacing'), 'fail');
  });
});

// Leans on the measured findings.
test(`${RULE_ID} in Chromium: which way the measured findings lean`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  async function scan(html, pageOptions = {}) {
    const p = await browser.newPage(pageOptions);
    try {
      await p.setContent(html);
      await addBundle(p);
      const result = await p.evaluate(
        (id) => window.a11ycore.runa11yCoreInPage(null, null, { rules: { include: id } }, null),
        RULE_ID
      );
      return result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences;
    } finally {
      await p.close();
    }
  }
  const LONG =
    'Opening hours today are from nine in the morning until five in the afternoon, and on Saturdays from ten until two, closed on Sundays.';
  const excerpt = (height) =>
    page(
      `#box{width:320px;font:16px/1.25 sans-serif;height:${height};overflow:hidden}`,
      `<div id="box">${LONG}</div>`
    );

  await t.test('an excerpt that shows no line in full leans fail', async () => {
    const [none] = await scan(excerpt('18px'));
    assert.equal(none.data.details.reasonCode, 'TEXT_CLIPPED_FURTHER');
    assert.deepEqual(none.data.details.lines, { shownBefore: 1, shownAfter: 0 });
    assert.equal(none.lean.toward, 'fail');
    assert.equal(none.lean.i18n.whyKey, 'textSpacingContentLoss_lean_why_clippedFurther');

    const [fewer] = await scan(excerpt('2.5em'));
    assert.equal(fewer.data.details.reasonCode, 'TEXT_CLIPPED_FURTHER');
    assert.equal(fewer.lean, undefined);
  });

  await t.test('text drawn over most of another line leans fail', async () => {
    const [overlap] = await scan(
      page(
        '#box{height:20px;width:160px}',
        `<div id="box">${TEXT}</div><div>Closed on Sundays</div>`
      )
    );
    assert.equal(overlap.data.details.reasonCode, 'TEXT_OVERLAPS');
    assert.equal(overlap.lean.toward, 'fail');
    assert.equal(overlap.lean.i18n.whyKey, 'textSpacingContentLoss_lean_why_overlaps');
  });

  await t.test('a scroll lock behind a banner at the bottom leans pass', async () => {
    const lines = Array.from({ length: 40 }, (_, i) => `<p style="margin:0">Line ${i}</p>`).join(
      ''
    );
    const locked = (extra) =>
      `<!doctype html><html lang="en"><head><title>t</title><style>body{font:16px/20px sans-serif;margin:0;overflow:hidden} #c{position:fixed;bottom:0;left:0;right:0;background:#fff}</style></head><body id="b">${lines}${extra}</body></html>`;
    const small = { viewport: { width: 400, height: 300 } };
    const [banner] = await scan(
      locked('<div id="c">We use cookies. <button>Accept</button></div>'),
      small
    );
    assert.equal(banner.data.details.reasonCode, 'VIEWPORT_SCROLL_LOCKED');
    assert.equal(banner.lean.toward, 'pass');
    assert.equal(banner.lean.i18n.whyKey, 'textSpacingContentLoss_lean_why_scrollLocked');

    const [bare] = await scan(locked(''), small);
    assert.equal(bare.data.details.reasonCode, 'VIEWPORT_SCROLL_LOCKED');
    assert.equal(bare.lean, undefined);
  });
});

test(`${RULE_ID} in Chromium: the text a cut-off box hides`, { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  // `.fit` boxes are sized to their text plus `data-extra` px, by a style
  // sheet: an inline width set by script would make them script-sized.
  async function scan(html) {
    const p = await browser.newPage();
    try {
      await p.setContent(html);
      await p.evaluate(() => {
        for (const el of document.querySelectorAll('.fit')) {
          const probe = document.createElement('span');
          probe.textContent = el.textContent;
          probe.style.whiteSpace = 'nowrap';
          el.parentNode.insertBefore(probe, el);
          const width = probe.getBoundingClientRect().width + Number(el.dataset.extra || 2);
          probe.remove();
          const sheet = document.createElement('style');
          sheet.textContent = `#${el.id}{width:${width}px}`;
          document.head.appendChild(sheet);
        }
      });
      await addBundle(p);
      const result = await p.evaluate(
        (id) => window.a11ycore.runa11yCoreInPage(null, null, { rules: { include: id } }, null),
        RULE_ID
      );
      return result.checksResults.find((r) => r.ruleId === RULE_ID).occurrences;
    } finally {
      await p.close();
    }
  }
  async function scanResult(html) {
    const p = await browser.newPage();
    try {
      await p.setContent(html);
      await p.evaluate(() => {
        for (const el of document.querySelectorAll('.fit')) {
          const probe = document.createElement('span');
          probe.textContent = el.textContent;
          probe.style.whiteSpace = 'nowrap';
          el.parentNode.insertBefore(probe, el);
          const width = probe.getBoundingClientRect().width + Number(el.dataset.extra || 2);
          probe.remove();
          const sheet = document.createElement('style');
          sheet.textContent = `#${el.id}{width:${width}px}`;
          document.head.appendChild(sheet);
        }
      });
      await addBundle(p);
      return await p.evaluate(
        (id) => window.a11ycore.runa11yCoreInPage(null, null, { rules: { include: id } }, null),
        RULE_ID
      );
    } finally {
      await p.close();
    }
  }
  const hidden = (occurrences) =>
    occurrences.map((o) => [o.data.details.reasonCode, o.data.details.hiddenText]);

  await t.test('the end of a line cut off on the right', async () => {
    const [occ] = await scan(
      page(
        '#b{white-space:nowrap;overflow:hidden}',
        `<div class="fit" id="b" data-extra="1">Checkout now</div>`
      )
    );
    const { reasonCode, hiddenText } = occ.data.details;
    assert.equal(reasonCode, 'TEXT_CLIPPED');
    assert.ok(hiddenText && 'Checkout now'.endsWith(hiddenText), hiddenText);
    assert.ok(hiddenText.length < 'Checkout now'.length, hiddenText);
  });

  await t.test('the end of right-to-left text, cut off on the left', async () => {
    const text = 'שעות הפתיחה היום';
    const [occ] = await scan(
      page(
        '#b{white-space:nowrap;overflow:hidden}',
        `<div class="fit" id="b" dir="rtl" lang="he" data-extra="1">${text}</div>`
      )
    );
    const { reasonCode, edge, hiddenText } = occ.data.details;
    assert.equal(reasonCode, 'TEXT_CLIPPED');
    assert.equal(edge, 'left');
    assert.ok(hiddenText && text.replace(/\s+/g, ' ').endsWith(hiddenText), hiddenText);
  });

  await t.test('the lines pushed below a box of fixed height', async () => {
    const [occ] = await scan(
      page(
        '#b{width:300px;height:40px;overflow:hidden}',
        `<div id="b">Two lines of text that fit exactly in this box before the spacing is increased.</div>`
      )
    );
    const { reasonCode, edge, hiddenText } = occ.data.details;
    assert.equal(reasonCode, 'TEXT_CLIPPED');
    assert.equal(edge, 'bottom');
    assert.ok(hiddenText && / increased\.$/.test(hiddenText), hiddenText);
  });

  await t.test('a long text hidden whole is cut at 200 characters', async () => {
    const words = Array.from({ length: 300 }, (_, i) => `word${i}`).join(' ');
    const [occ] = await scan(
      page(
        '#b{white-space:nowrap;overflow:hidden}',
        `<div class="fit" id="b" data-extra="1">${words}</div>`
      )
    );
    const { reasonCode, hiddenText } = occ.data.details;
    assert.equal(reasonCode, 'TEXT_CLIPPED');
    assert.equal(hiddenText.length, 200);
    assert.ok(hiddenText.endsWith('\u2026'), hiddenText);
  });

  await t.test('the severity follows what is hidden', async () => {
    const box = (id, text) => `<div class="fit gap" id="${id}" data-extra="1">${text}</div>`;
    const occurrences = await scan(
      page(
        '.fit{white-space:nowrap;overflow:hidden}',
        box('word', 'Delhi Traffic advisory') +
          box('digits', 'Total due 1250') +
          box('whole', 'Open a')
      )
    );
    const byId = Object.fromEntries(
      occurrences.map((o) => [
        (String(o.html).match(/id="([^"]+)"/) || [])[1],
        [o.data.details.hiddenText, o.severity, o.severityBasis.key]
      ])
    );
    assert.equal(byId.word[1], 'moderate', JSON.stringify(byId.word));
    assert.equal(byId.word[2], 'wordEnd');
    assert.ok('advisory'.endsWith(byId.word[0]) && byId.word[0] !== 'advisory', byId.word[0]);
    assert.deepEqual(byId.digits.slice(1), ['serious', 'contentLost'], JSON.stringify(byId.digits));
    assert.deepEqual(byId.whole.slice(1), ['serious', 'contentLost'], JSON.stringify(byId.whole));
    for (const o of occurrences) assert.ok(o.severityBasis.why, o.severityBasis.key);
  });

  await t.test(
    'text written without spaces is split into words as the browser splits it',
    async () => {
      const occurrences = await scan(
        page(
          '.fit{white-space:nowrap;overflow:hidden}',
          '<div class="fit gap" id="thai" data-extra="1" lang="th">ภาษาไทยไม่มีช่องว่างระหว่างคำเลยครับ</div>'
        )
      );
      const [o] = occurrences;
      assert.ok(o.data.details.hiddenText.length > 1, o.data.details.hiddenText);
      assert.deepEqual([o.severity, o.severityBasis.key], ['serious', 'contentLost']);
    }
  );

  await t.test('Latin text cut off right after Chinese is a word of its own', async () => {
    const occurrences = await scan(
      page(
        '.fit{white-space:nowrap;overflow:hidden}',
        '<div class="fit gap" id="mixed" data-extra="1">東京東京東京ll</div>'
      )
    );
    const [o] = occurrences;
    assert.equal(o.data.details.hiddenText, 'll');
    assert.deepEqual([o.severity, o.severityBasis.key], ['serious', 'contentLost']);
  });

  await t.test(
    'boxes left unread once the measures run out are not checked, and serious',
    async () => {
      const boxes = Array.from(
        { length: 1500 },
        (_, i) =>
          `<div class="fit" id="b${i}" data-extra="1">Headline number ${i} about something</div>`
      ).join('');
      const occurrences = (
        await scan(page('.fit{white-space:nowrap;overflow:hidden}', boxes))
      ).filter((o) => o.data.details.reasonCode === 'TEXT_CLIPPED');
      const keys = new Set(occurrences.map((o) => o.severityBasis.key));
      assert.deepEqual([...keys].sort(), ['notChecked', 'wordEnd']);
      for (const o of occurrences) {
        assert.equal(o.severityBasis.key === 'notChecked', o.data.details.hiddenText === undefined);
      }
    }
  );

  await t.test('a page whose text loses only word ends is moderate', async () => {
    const result = await scanResult(
      page(
        '#b{white-space:nowrap;overflow:hidden}',
        '<div class="fit" id="b" data-extra="1">Delhi Traffic advisory</div>'
      )
    );
    const check = result.checksResults.find((r) => r.ruleId === RULE_ID);
    assert.equal(check.outcome, 'fail');
    assert.equal(check.severity, 'moderate');
  });

  await t.test('only on text cut off for certain', async () => {
    const occurrences = await scan(
      page(
        '#b{white-space:nowrap;overflow:hidden}',
        `<div class="fit" id="b" data-extra="30">Checkout</div><div class="gap" style="height:20px;width:160px">Opening hours today</div><div>Closed on Sundays</div>`
      )
    );
    const others = hidden(occurrences).filter(([code]) => code !== 'TEXT_CLIPPED');
    assert.ok(others.length, 'the page gives other findings');
    for (const [code, text] of others) assert.equal(text, undefined, code);
  });
});
