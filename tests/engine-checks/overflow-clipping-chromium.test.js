'use strict';

/**
 * What a box's overflow clips, across the rules that ask. A box clips only
 * what its containing-block chain runs through (CSS Overflow 3): an
 * absolutely positioned box set against a box outside it, or a fixed one,
 * escapes it. Overflow and paint containment do nothing on an inline box or
 * a box with display: contents, though their computed values still read as
 * declared. And a box of no width or height still draws what overflows it,
 * unless it clips on that axis. Each case is checked in Chromium, where
 * these are laid out.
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

const BUNDLE = fs.readFileSync(path.join(__dirname, '../../surea11y.browser.js'), 'utf8');

// [rule, description, markup, the rule's outcome, and optionally its
// reason codes, sorted and joined with commas ('' for none), and the
// viewport's width (1280 when left out)]
const CASES = [
  [
    'contrast-minimum',
    'text overflowing a box of no height is drawn',
    '<div style="height:0;color:#ccc;background:#fff">Low contrast text</div>',
    'fail'
  ],
  [
    'symbol-graphic-contrast',
    'overflow: hidden on a 1px inline span hides none of its text',
    '<p style="color:#ddd">★★★★☆ <span style="overflow:hidden;width:1px;height:1px">Rated 4 of 5</span></p>',
    'notApplicable'
  ],
  // text-spacing-content-loss: an inline span's overflow cuts nothing, so
  // the text the block around it cuts fails as it does without the span's.
  [
    'text-spacing-content-loss',
    'overflow: hidden on an inline span is no clip of its own',
    '<div style="width:150px;height:40px;line-height:20px;overflow:hidden"><span style="overflow:hidden">one two three four five six seven</span></div>',
    'fail',
    'TEXT_CLIPPED'
  ],
  [
    'text-spacing-content-loss',
    'the same text without the span overflow',
    '<div style="width:150px;height:40px;line-height:20px;overflow:hidden"><span>one two three four five six seven</span></div>',
    'fail',
    'TEXT_CLIPPED'
  ],
  // skip-link: an inline box with overflow: hidden, whose client size is
  // 0, does not clip the target to nothing.
  [
    'skip-link',
    'a target in an inline box with overflow: hidden is usable',
    '<a href="#main">Skip to main content</a><nav><a href="/a">A</a></nav><div><span style="overflow:hidden"><span id="main">Main content</span></span></div>',
    'pass',
    ''
  ],
  [
    'skip-link',
    'the same target without the overflow',
    '<a href="#main">Skip to main content</a><nav><a href="/a">A</a></nav><div><span><span id="main">Main content</span></span></div>',
    'pass',
    ''
  ],
  // aria-expanded-state-mismatch: an inline panel with overflow: hidden
  // has a client height of 0 but is not collapsed.
  [
    'aria-expanded-state-mismatch',
    'a collapsed control over an inline panel with overflow: hidden is asked about',
    '<button aria-expanded="false" aria-controls="p">More</button> <span id="p" style="overflow:hidden">Extra text shown</span>',
    'cantTell',
    'EXPANDED_FALSE_CONTROLLED_SHOWN'
  ],
  [
    'aria-expanded-state-mismatch',
    'the same over a block panel',
    '<button aria-expanded="false" aria-controls="p">More</button> <div id="p" style="overflow:hidden">Extra text shown</div>',
    'cantTell',
    'EXPANDED_FALSE_CONTROLLED_SHOWN'
  ],
  [
    'aria-expanded-state-mismatch',
    'an expanded control over an inline panel with overflow: hidden shows it',
    '<button aria-expanded="true" aria-controls="p">More</button> <span id="p" style="overflow:hidden;max-height:0">Extra text shown</span>',
    'pass',
    ''
  ],
  // moving-content-pausable: a display: contents or inline ancestor with
  // overflow: hidden draws its content, so the ticker is asked about.
  [
    'moving-content-pausable',
    'moving content under display: contents with overflow: hidden is drawn',
    '<style>@keyframes x{from{transform:translateX(0)}to{transform:translateX(100px)}}</style><div style="display:contents;overflow:hidden"><div style="animation:x 2s linear infinite">News ticker</div></div>',
    'cantTell',
    'MOVING_CONTENT_LOOPS'
  ],
  [
    'moving-content-pausable',
    'moving content under an inline box with overflow: hidden is drawn',
    '<style>@keyframes x{from{transform:translateX(0)}to{transform:translateX(100px)}}</style><span style="overflow:hidden"><span style="display:inline-block;animation:x 2s linear infinite">News ticker</span></span>',
    'cantTell',
    'MOVING_CONTENT_LOOPS'
  ],
  [
    'moving-content-pausable',
    'the same moving content with no clipping ancestor',
    '<style>@keyframes x{from{transform:translateX(0)}to{transform:translateX(100px)}}</style><div><div style="animation:x 2s linear infinite">News ticker</div></div>',
    'cantTell',
    'MOVING_CONTENT_LOOPS'
  ],
  // avoid-inline-spacing: a box that scrolls only vertically computes
  // overflow-x: auto but doesn't scroll sideways; an inline box doesn't
  // scroll at all; an absolutely positioned box set against a box above
  // the scroller escapes it.
  [
    'avoid-inline-spacing',
    'a fixed-width paragraph in a vertical scroller can wrap',
    `<div style="overflow-y:auto;max-height:400px"><p style="width:600px;letter-spacing:0.05em !important">${'Long wrapping text that runs well past a single line. '.repeat(4)}</p></div>`,
    'fail',
    'INLINE_SPACING_IMPORTANT'
  ],
  [
    'avoid-inline-spacing',
    'a fixed-width paragraph in an inline box with overflow-x: auto can wrap',
    `<span style="overflow-x:auto"><p style="width:600px;letter-spacing:0.05em !important">${'Long wrapping text that runs well past a single line. '.repeat(4)}</p></span>`,
    'fail',
    'INLINE_SPACING_IMPORTANT'
  ],
  [
    'avoid-inline-spacing',
    'a fixed-width paragraph positioned against a box above the scroller can wrap',
    `<div style="position:relative"><div style="overflow-x:auto"><p style="position:absolute;width:600px;letter-spacing:0.05em !important">${'Long wrapping text that runs well past a single line. '.repeat(4)}</p></div></div>`,
    'fail',
    'INLINE_SPACING_IMPORTANT'
  ],
  [
    'avoid-inline-spacing',
    'a fixed-width paragraph in a horizontal scroller may not wrap',
    `<div style="overflow-x:auto"><p style="width:600px;letter-spacing:0.05em !important">${'Long wrapping text that runs well past a single line. '.repeat(4)}</p></div>`,
    'cantTell',
    'INLINE_SPACING_NO_SOFT_WRAP'
  ],
  // target-size-minimum: a target at the top of a shadow tree is laid out
  // in its host's box, and clipped by the boxes around the host.
  [
    'target-size-minimum',
    'a button at the top of a shadow tree is cut by the box that clips its host',
    '<div style="position:absolute;top:100px;left:100px;width:10px;height:10px;overflow:hidden"><div id="host"></div></div><button style="position:absolute;top:100px;left:115px;width:24px;height:24px;padding:0;border:0">n</button><script>document.getElementById("host").attachShadow({ mode: "open" }).innerHTML = "<button style=\\"display:block;width:40px;height:40px;padding:0;border:0\\">x</button>"</script>',
    'fail'
  ],
  // An <svg> is a replaced element: it clips what it draws to its viewport
  // whatever its display, so a path larger than the icon takes no pointer
  // and paints nothing past it.
  [
    'target-size-minimum',
    'an inline svg clips its path to the 16px icon',
    '<button style="position:absolute;top:100px;left:100px;width:16px;height:16px;padding:0;border:0;background:none"><svg width="16" height="16" viewBox="0 0 16 16" style="display:inline;vertical-align:top"><rect width="200" height="200"></rect></svg></button><button style="position:absolute;top:100px;left:118px;width:24px;height:24px;padding:0;border:0">n</button>',
    'fail'
  ],
  [
    'contrast-computable',
    'a path a 0px inline svg clips away is painted under no text',
    '<div style="background:#fff"><span><svg width="0" height="0" style="display:inline"><path d="M0 0H600V300H0Z"></path></svg></span><p style="color:#000">Plain text</p></div>',
    'pass'
  ],
  // The top layer (a modal dialog, an open popover) is laid out against the
  // viewport: no ancestor's overflow, transform or containment clips it.
  [
    'contrast-minimum',
    'a modal dialog in a content-visibility: auto section is not clipped by it',
    '<section style="content-visibility:auto;contain-intrinsic-size:auto 40px"><p>ok</p><dialog id="d" style="background:#fff"><p style="color:#aaa">Low contrast dialog text</p></dialog></section><script>document.getElementById("d").showModal()</script>',
    'fail'
  ],
  [
    'contrast-minimum',
    'an open popover in a contain: paint box is not clipped by it',
    '<div style="contain:paint;height:20px"><div popover id="d" style="position:fixed;top:200px;color:#aaa;background:#fff">Low contrast popover text</div></div><script>document.getElementById("d").showPopover()</script>',
    'fail'
  ],
  // transform-style: preserve-3d holds fixed boxes, so its overflow clips them.
  [
    'css-hidden-focus',
    'a fixed link held by a preserve-3d box inside a container of no height is clipped by it',
    '<div style="height:0;overflow:hidden"><div style="transform-style:preserve-3d"><a href="#" style="position:fixed;top:10px;left:10px">Hidden link</a></div></div>',
    'cantTell'
  ],
  // The body's overflow passes to the viewport: it clips nothing as a box.
  [
    'moving-content-pausable',
    "moving content past the box of a positioned body whose overflow is the viewport's is drawn",
    '<style>html,body{margin:0}body{position:relative;overflow-x:hidden;height:100px}@keyframes m{from{transform:translateX(0)}to{transform:translateX(100px)}}</style><div style="position:absolute;top:300px;animation:m 5s infinite linear">Moving news ticker text</div>',
    'cantTell'
  ],
  // A row of slides that scrolls brings each into view: a slide past its
  // edge, inside a box that hides its overflow, is drawn once scrolled to.
  [
    'moving-content-pausable',
    'a moving slide past the edge of a scrolling row is drawn when scrolled to',
    '<style>@keyframes mv{from{transform:translateX(0)}to{transform:translateX(30px)}}</style><div style="overflow-x:hidden;width:320px"><ul style="overflow-x:scroll;display:flex;width:300px;list-style:none;padding:0;margin:0"><li style="flex:0 0 400px"><p>First slide</p></li><li style="flex:0 0 200px"><div style="animation:mv 2s infinite">Second slide</div></li></ul></div>',
    'cantTell'
  ],
  [
    'moving-content-pausable',
    'a scrolling row that a box outside it hides is not drawn',
    '<style>@keyframes m{from{transform:translateX(0)}to{transform:translateX(20px)}}</style><div style="overflow:hidden;width:100px;height:100px"><div style="margin-left:500px;overflow-x:auto;width:200px"><div style="animation:m 5s infinite linear">Ticker text</div></div></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'an object showing its fallback is an inline box that clips none of its link',
    '<p>Get <object data="missing.pdf" type="application/pdf" style="width:0;height:0"><a href="#a">the PDF</a></object></p>',
    'notApplicable'
  ],
  // contrast
  [
    'contrast-minimum',
    'a fixed box escapes the overflow of the boxes around it',
    '<div style="height:0;overflow:hidden"><span style="position:fixed;top:10px;color:#ccc;background:#fff">Low</span></div>',
    'fail'
  ],
  [
    'contrast-minimum',
    'an absolute box set against a contain: layout box inside a clip is clipped',
    '<div style="position:relative;height:100px"><div style="overflow:hidden;height:0"><div style="contain:layout"><span style="position:absolute;color:#ccc">Hidden text</span></div></div></div>',
    'notApplicable'
  ],
  [
    'contrast-minimum',
    'an absolute box set against a translated box inside a clip is clipped',
    '<div style="position:relative;height:100px"><div style="overflow:hidden;height:0"><div style="translate:1px"><span style="position:absolute;color:#ccc">Hidden text</span></div></div></div>',
    'notApplicable'
  ],
  [
    'contrast-minimum',
    'an absolute box set against a will-change: transform box inside a clip is clipped',
    '<div style="position:relative;height:100px"><div style="overflow:hidden;height:0"><div style="will-change:transform"><span style="position:absolute;color:#ccc">Hidden text</span></div></div></div>',
    'notApplicable'
  ],
  [
    'contrast-minimum',
    'a fixed box held by a transformed box inside a clip is clipped',
    '<div style="overflow:hidden;height:0"><div style="transform:translateZ(0)"><div style="position:fixed"><p style="color:#ccc">Hidden text</p></div></div></div>',
    'notApplicable'
  ],
  [
    'contrast-minimum',
    'contain: paint clips like overflow: hidden',
    '<div style="contain:paint;height:0"><p style="color:#ccc">Hidden text</p></div>',
    'notApplicable'
  ],
  [
    'contrast-minimum',
    'a box positioned against a clipping transformed box is clipped away behind other text',
    '<div style="position:relative;height:200px"><div style="transform:translateZ(0);overflow:hidden;height:0"><div style="position:absolute;width:400px;height:100px;background:#000"></div></div><p style="position:relative;color:#333">Dark text</p></div>',
    'pass'
  ],
  [
    'contrast-minimum',
    'a fixed box held by a clipping transformed box is clipped away behind other text',
    '<div style="position:relative;height:200px"><div style="transform:translateZ(0);overflow:hidden;height:0"><div style="position:fixed;width:400px;height:100px;background:#000"></div></div><p style="position:relative;color:#333">Dark text</p></div>',
    'pass'
  ],
  [
    'contrast-minimum',
    'an absolute tooltip escaping a scroller is read on the background it lands on',
    '<div style="position:relative;background:#000;height:200px"><div style="overflow:hidden;height:20px;background:#fff"><span style="position:absolute;top:60px;color:#777">Tooltip</span></div></div>',
    'pass'
  ],
  // symbol-graphic-contrast: a box hides by its overflow only what its
  // containing-block chain runs through; a clip hides all it holds.
  [
    'symbol-graphic-contrast',
    'text set against a box outside a box of no width is seen beside the symbols',
    '<p style="color:#ddd;position:relative">★★★★☆<span style="display:inline-block;width:0;overflow:hidden"><span style="position:absolute;top:30px">Rated 4 of 5</span></span></p>',
    'notApplicable'
  ],
  [
    'symbol-graphic-contrast',
    'text in flow in a box of no width is hidden',
    '<p style="color:#ddd;position:relative">★★★★☆<span style="display:inline-block;width:0;overflow:hidden"><span>Rated 4 of 5</span></span></p>',
    'cantTell'
  ],
  [
    'symbol-graphic-contrast',
    'fixed text escapes a 1px box that hides its overflow',
    '<p style="color:#ddd;position:relative">★★★★☆<span style="position:absolute;width:1px;height:1px;overflow:hidden"><span style="position:fixed;top:30px;left:0">Rated 4 of 5</span></span></p>',
    'notApplicable'
  ],
  [
    'symbol-graphic-contrast',
    'text in flow in a 1px box that hides its overflow is hidden',
    '<p style="color:#ddd;position:relative">★★★★☆<span style="position:absolute;width:1px;height:1px;overflow:hidden"><span>Rated 4 of 5</span></span></p>',
    'cantTell'
  ],
  [
    'symbol-graphic-contrast',
    'a clip hides fixed text in it too',
    '<p style="color:#ddd;position:relative">★★★★☆<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"><span style="position:fixed;top:30px;left:0">Rated 4 of 5</span></span></p>',
    'cantTell'
  ],
  // p-as-heading: a screen-reader-only box's position and overflow reach
  // only what its containing-block chain runs through; a clip hides all.
  [
    'p-as-heading',
    'a fixed bold paragraph escapes a box moved off screen',
    '<div style="position:absolute;left:-9999px"><p style="position:fixed;top:0;left:0;font-weight:bold;font-size:22px">Opening hours</p></div><p>We open every day from nine.</p>',
    'cantTell'
  ],
  [
    'p-as-heading',
    'a fixed bold paragraph escapes a 1px box that hides its overflow',
    '<div style="position:absolute;width:1px;height:1px;overflow:hidden"><p style="position:fixed;top:0;left:0;font-weight:bold;font-size:22px">Opening hours</p></div><p>We open every day from nine.</p>',
    'cantTell'
  ],
  [
    'p-as-heading',
    'a bold paragraph in flow moves off screen with its box',
    '<div style="position:absolute;left:-9999px"><p style="font-weight:bold;font-size:22px">Opening hours</p></div><p>We open every day from nine.</p>',
    'notApplicable'
  ],
  [
    'p-as-heading',
    'a clip hides a fixed bold paragraph in it too',
    '<div style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"><p style="position:fixed;top:0;left:0;font-weight:bold;font-size:22px">Opening hours</p></div><p>We open every day from nine.</p>',
    'notApplicable'
  ],
  // css-hidden-focus: a container's position and overflow reach only what
  // its containing-block chain runs through.
  [
    'css-hidden-focus',
    'an absolute link set against a box outside a container of no height escapes its overflow',
    '<div style="position:relative;height:100px"><div style="height:0;overflow:hidden"><a href="#" style="position:absolute;top:0">Visible link</a></div></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a fixed link escapes the overflow of a container of no height',
    '<div style="height:0;overflow:hidden"><a href="#" style="position:fixed;top:0">Visible link</a></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a fixed link escapes the position of a container moved off screen',
    '<div style="position:absolute;left:-9999px"><a href="#" style="position:fixed;left:0;top:0">Link</a></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'overflow: hidden on an inline span of no width clips none of its link',
    '<p><span style="width:0;overflow:hidden"><a href="#">Link</a></span></p>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a fixed link in a transformed box scrolls with it, so focus reaches it',
    '<div style="transform:translateZ(0);margin-top:3000px"><a href="#" style="position:fixed;top:0">Link</a></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'an absolute link set against a box outside an overflow: clip box escapes it',
    '<div style="position:relative;height:100px"><div style="height:20px;overflow:clip"><a href="#" style="position:absolute;top:50px">Link</a></div></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a link in flow past the edge of an overflow: clip box is cut off',
    '<div style="height:20px;overflow:clip"><div style="height:40px"></div><a href="#">Link</a></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'an absolute link set against the container of no height is clipped by it',
    '<div style="position:relative;height:0;overflow:hidden"><a href="#" style="position:absolute;top:0">Hidden link</a></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a fixed link in a transformed container of no height is clipped by it',
    '<div style="height:0;overflow:hidden;transform:translateZ(0)"><a href="#" style="position:fixed;top:0">Hidden link</a></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a fixed link in a transformed container moved off screen moves with it',
    '<div style="position:absolute;left:-9999px;transform:translateZ(0)"><a href="#" style="position:fixed;left:0;top:0">Link</a></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a link at the top of a shadow tree is laid out in its host, in a box of no height',
    '<div style="height:0;overflow:hidden"><div id="host"></div></div><script>document.getElementById("host").attachShadow({ mode: "open" }).innerHTML = "<a href=\\"#\\">Hidden link</a>"</script>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a clip-path hides a fixed link inside it too',
    '<div style="clip-path:inset(50%)"><a href="#" style="position:fixed;left:0;top:0">Link</a></div>',
    'cantTell'
  ],
  // reflow-horizontal-scroll: a box cuts, or scrolls, only what its
  // containing-block chain runs through; what escapes a nearer box is
  // judged by the next one out.
  [
    'reflow-horizontal-scroll',
    'text that escapes a nearer box is cut by the box it is set against',
    '<div style="width:200px;height:60px;overflow:hidden;position:relative"><div style="width:100px;overflow:hidden"><span style="position:absolute;left:100px;top:0;white-space:nowrap">Some important text cut</span></div></div>',
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'text set against a box that cuts it, with no nearer box',
    '<div style="width:200px;height:60px;overflow:hidden;position:relative"><div style="width:100px"><span style="position:absolute;left:100px;top:0;white-space:nowrap">Some important text cut</span></div></div>',
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'text that escapes a nearer box sticks out of the scrolling box it is set against',
    '<div style="width:200px;height:60px;overflow-x:auto;position:relative"><div style="width:100px;overflow:hidden"><span style="position:absolute;left:100px;top:0;white-space:nowrap">Some important text that runs on</span></div></div>',
    'cantTell',
    'SCROLLS_IN_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'a fixed box in a rotated box that cuts it is cut by it',
    '<div style="width:100px;height:40px;overflow:hidden;rotate:0deg"><span style="position:fixed;left:50px;top:0;white-space:nowrap">Some important text cut</span></div>',
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'the top of a shadow tree is laid out in its host, inside a box that cuts it',
    '<div style="width:200px;height:60px;overflow:hidden"><div id="host"></div></div><script>document.getElementById("host").attachShadow({ mode: "open" }).innerHTML = "<p style=\\"width:600px\\">Some text cut by the box</p>"</script>',
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'a fixed box escapes a box that would cut it',
    '<div style="width:100px;height:40px;overflow:hidden"><span style="position:fixed;left:50px;top:0;white-space:nowrap">Some important text</span></div>',
    'pass',
    '',
    320
  ]
];

test('what overflow clips, in Chromium', { skip }, async (t) => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());

  for (const [rule, description, markup, outcome, codes, width = 1280] of CASES) {
    await t.test(`${rule}: ${description}`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 720 } });
      try {
        await page.setContent(
          `<!doctype html><html lang="en"><head><title>Overflow</title></head><body><main>${markup}</main></body></html>`
        );
        await page.evaluate(BUNDLE);
        const r = await page.evaluate((ruleId) => {
          const res = window.a11ycore.runa11yCoreInPage(location.href, null, {}, [ruleId]);
          const c = res.checksResults.find((x) => x.ruleId === ruleId);
          const all = (c.occurrences || [])
            .map((o) => o.reasonCode || (o.data && o.data.details && o.data.details.reasonCode))
            .filter(Boolean);
          return { outcome: c.outcome, codes: [...new Set(all)].sort().join(',') };
        }, rule);
        assert.equal(r.outcome, outcome);
        if (codes !== undefined) assert.equal(r.codes, codes);
      } finally {
        await page.close();
      }
    });
  }
});
