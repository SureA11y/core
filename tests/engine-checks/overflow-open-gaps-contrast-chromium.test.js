'use strict';

/**
 * The gaps the overflow-clipping work of 1.18.2 left open in what the
 * contrast rules measure, in Chromium: what the top layer escapes (an
 * ancestor's opacity, clip, clip-path, filter, mask, blend mode and
 * transform don't reach a modal dialog or an open popover, which Chromium
 * draws in full) and overflow-clip-margin (with overflow: clip, a box
 * shows its overflow up to that margin past its padding box).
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

// Markup that opens the element with id "d" in the top layer: a modal
// dialog inside a wrapper with the given style, or an open popover.
const modal = (wrap, inner = '<p style="color:#000">Dialog text</p>') =>
  `<div style="${wrap}"><dialog id="d">${inner}</dialog></div><script>d.showModal()</script>`;
const popover = (wrap, inner = '<p style="color:#000">Popover text</p>') =>
  `<div style="${wrap}"><div id="d" popover>${inner}</div></div><script>d.showPopover()</script>`;

// White text over a black box positioned behind it.
const OVER_BLACK =
  '<div style="position:relative;width:200px;height:40px"><div style="position:absolute;inset:0;background:#000"></div><p style="position:relative;margin:0;color:#fff">Over black</p></div>';

// A black box set 4px below the top of the overflow-clip-margin of the
// 40px box that follows it.
const UNDER_MARGIN =
  '<div style="position:absolute;top:44px;left:0;width:300px;height:30px;background:#000"></div>';

// A #333 link without an underline in #000 text: told apart by color alone.
const COLOR_LINK =
  '<p style="color:#000">Read the <a href="#x" style="color:#333;text-decoration:none">policy link</a> in this paragraph text which is long enough.</p>';

// [rule, description, markup, the rule's outcome, and optionally its reason
// codes, sorted and joined with commas ('' for none), and the viewport width]
const CASES = [
  // An ancestor's opacity, filter, mask and blend mode don't reach the top
  // layer.
  [
    'contrast-minimum',
    'black text in a modal dialog inside a wrapper at opacity 0.2 is drawn in full',
    modal('opacity:0.2'),
    'pass'
  ],
  [
    'contrast-minimum',
    'black text in an open popover inside a wrapper at opacity 0.2 is drawn in full',
    popover('opacity:0.2'),
    'pass'
  ],
  [
    'contrast-minimum',
    'black text faded by a wrapper at opacity 0.2 outside the top layer fails',
    '<div style="opacity:0.2"><p style="color:#000">Faded text</p></div>',
    'fail'
  ],
  [
    'contrast-computable',
    'text in a modal dialog inside a wrapper with filter: invert(1) is not filtered',
    modal('filter:invert(1)'),
    'pass'
  ],
  [
    'contrast-computable',
    'text in a modal dialog inside a fully transparent mask is not masked',
    modal('mask-image:linear-gradient(transparent,transparent)'),
    'pass'
  ],
  [
    'contrast-computable',
    'text in a modal dialog inside a wrapper with a blend mode is not blended',
    modal('mix-blend-mode:difference;background:#fff'),
    'pass'
  ],
  [
    'contrast-computable',
    'text inside a wrapper with filter: invert(1) outside the top layer is filtered',
    '<div style="filter:invert(1)"><p style="color:#000">Inverted text</p></div>',
    'cantTell',
    'BACKGROUND_FILTER_OR_BACKDROP_FILTER'
  ],
  // Nor does an ancestor's opacity of 0 hide it.
  [
    'contrast-minimum',
    'text in a modal dialog inside a wrapper at opacity 0 is drawn',
    modal('opacity:0'),
    'pass'
  ],
  [
    'contrast-minimum',
    'text inside a wrapper at opacity 0 outside the top layer is not drawn',
    '<div style="opacity:0"><p style="color:#000">Hidden text</p></div>',
    'notApplicable'
  ],
  // An ancestor's clip and clip-path don't reach the top layer.
  [
    'contrast-minimum',
    'text in a modal dialog inside a wrapper with clip-path: inset(50%) is drawn',
    modal('clip-path:inset(50%)'),
    'pass'
  ],
  [
    'contrast-minimum',
    'text in a modal dialog inside a wrapper clipped by clip: rect(0 0 0 0) is drawn',
    modal('position:absolute;clip:rect(0 0 0 0)'),
    'pass'
  ],
  [
    'contrast-minimum',
    'text in an open popover inside a wrapper with clip-path: inset(50%) is drawn',
    popover('clip-path:inset(50%)'),
    'pass'
  ],
  [
    'contrast-minimum',
    'text inside a wrapper with clip-path: inset(50%) outside the top layer is not drawn',
    '<div style="clip-path:inset(50%)"><p style="color:#000">Hidden text</p></div>',
    'notApplicable'
  ],
  // An ancestor's transform doesn't reach the top layer.
  [
    'contrast-minimum',
    'text in a modal dialog inside a wrapper at scale(0.01) is drawn at full size',
    modal('transform:scale(0.01)'),
    'pass'
  ],
  [
    'contrast-minimum',
    '16px #888 text in a modal dialog inside a wrapper at scale(2) is not large text',
    modal('transform:scale(2)', '<p style="color:#888;font-size:16px">Dialog text</p>'),
    'fail'
  ],
  [
    'contrast-minimum',
    '16px #888 text inside a wrapper at scale(2) outside the top layer is large text',
    '<div style="transform:scale(2);transform-origin:0 0"><p style="color:#888;font-size:16px">Scaled text</p></div>',
    'pass'
  ],
  // Nor does an ancestor's opacity or filter reach a box painted behind
  // the text in the top layer.
  [
    'contrast-minimum',
    'white text over a black box in a modal dialog inside a wrapper at opacity 0.5 passes',
    modal('opacity:0.5', OVER_BLACK),
    'pass'
  ],
  [
    'contrast-minimum',
    'white text over a black box in a modal dialog inside a wrapper with filter: invert(1) passes',
    modal('filter:invert(1)', OVER_BLACK),
    'pass'
  ],
  [
    'contrast-minimum',
    'white text over a black box inside a wrapper at opacity 0.5 outside the top layer fails',
    `<div style="opacity:0.5">${OVER_BLACK}</div>`,
    'fail'
  ],
  // With overflow: clip, overflow-clip-margin shows the overflow up to
  // that margin past the padding box.
  [
    'contrast-minimum',
    'text overflowing a box with overflow: clip into its overflow-clip-margin is drawn',
    '<div style="height:20px;overflow:clip;overflow-clip-margin:40px"><p style="margin:0;padding-top:24px;color:#000">Clip margin text</p></div>',
    'pass'
  ],
  [
    'contrast-minimum',
    'text overflowing a box with overflow: hidden is clipped, whatever its overflow-clip-margin',
    '<div style="height:20px;overflow:hidden;overflow-clip-margin:40px"><p style="margin:0;padding-top:24px;color:#000">Clip margin text</p></div>',
    'notApplicable'
  ],
  // A box with overflow: clip doesn't scroll: text it cuts partly stays
  // where it is, over what lies there.
  [
    'contrast-minimum',
    "#777 text cut partly at its parent's overflow-clip-margin, over a black box beside the parent, passes",
    `<div style="position:relative">${UNDER_MARGIN}<div style="position:relative;height:40px;overflow:clip;overflow-clip-margin:10px"><p style="position:absolute;top:46px;left:0;margin:0;font:14px/16px sans-serif;color:#777">Grey text</p></div></div>`,
    'pass'
  ],
  [
    'contrast-minimum',
    "#777 text cut partly at its box's overflow-clip-margin, over a black child the box shows there, passes",
    '<div style="position:relative;height:40px;overflow:clip;overflow-clip-margin:10px"><div style="position:absolute;inset:-150px;background:#000"></div><p style="position:absolute;top:46px;left:0;margin:0;font:14px/16px sans-serif;color:#777">Grey text</p></div>',
    'pass'
  ],
  // A box clips its overflow at its padding box, inside its border; only
  // overflow-clip-margin: border-box moves the edge out to the border box.
  [
    'contrast-minimum',
    "text over a clipping box's 8px border, past its padding box, is clipped",
    '<div style="position:relative;width:200px;height:40px;border:8px solid #ccc;overflow:clip"><p style="position:absolute;top:4px;left:202px;margin:0;color:#000;white-space:nowrap">Over the border</p></div>',
    'notApplicable'
  ],
  // With overflow-clip-margin: border-box what shows of it lies over the
  // #ccc border, which the rules don't measure against: they ask.
  [
    'contrast-computable',
    "text over a clipping box's border is drawn with overflow-clip-margin: border-box, over the border",
    '<div style="position:relative;width:200px;height:40px;border:8px solid #ccc;overflow:clip;overflow-clip-margin:border-box"><p style="position:absolute;top:4px;left:202px;margin:0;color:#000;white-space:nowrap">Over the border</p></div>',
    'cantTell',
    'BACKGROUND_OVERLAP'
  ],
  // A line that starts 2px inside an 8px side border has its glyphs past it,
  // over the black box there: it is measured, not asked about.
  [
    'contrast-minimum',
    "#777 text starting 2px inside a box's right border, over a black box past it, passes",
    "<style>body{margin:0}#t{position:absolute;top:4px;left:206px;margin:0;font:14px/16px sans-serif;white-space:nowrap;color:#777777}</style><div id='c' style='position:absolute;left:100px;top:100px;width:200px;height:40px;box-sizing:content-box;border:8px solid #ccc;overflow-x:visible;overflow-y:clip;overflow-clip-margin:10px'><div style='position:absolute;left:-150px;top:-150px;width:600px;height:400px;background:#000'></div><p id='t'>Clip margin text</p></div>",
    'pass'
  ],
  [
    'contrast-minimum',
    'text overflowing a box with overflow: clip on one axis only is clipped, whatever its overflow-clip-margin',
    '<div style="height:20px;overflow-x:visible;overflow-y:clip;overflow-clip-margin:40px"><p style="margin:0;padding-top:24px;color:#000">Clip margin text</p></div>',
    'notApplicable'
  ],
  [
    'contrast-minimum',
    "white text over a black box shown in its parent's overflow-clip-margin passes",
    '<div style="position:relative"><div style="height:40px;overflow:clip;overflow-clip-margin:40px"><div style="height:80px;background:#000"></div></div><p style="position:absolute;top:50px;left:0;margin:0;color:#fff">White text</p></div>',
    'pass'
  ],
  [
    'contrast-minimum',
    'black text where overflow: hidden cuts a black box off is measured on white',
    '<div style="position:relative"><div style="height:40px;overflow:hidden;overflow-clip-margin:40px"><div style="height:80px;background:#000"></div></div><p style="position:absolute;top:50px;left:0;margin:0;color:#000">Black text</p></div>',
    'pass'
  ],
  [
    'contrast-minimum',
    "white text in its parent's overflow-clip-margin over a black box beside the parent passes",
    `<div style="position:relative">${UNDER_MARGIN}<div style="position:relative;height:40px;overflow:clip;overflow-clip-margin:40px"><p style="position:relative;margin:0;padding-top:46px;color:#fff">White text</p></div></div>`,
    'pass'
  ],
  [
    'contrast-minimum',
    "black text in its parent's overflow-clip-margin over a black box beside the parent is not seen",
    `<div style="position:relative">${UNDER_MARGIN}<div style="position:relative;height:40px;overflow:clip;overflow-clip-margin:40px"><p style="position:relative;margin:0;padding-top:46px;color:#000">Black text</p></div></div>`,
    'notApplicable'
  ],
  [
    'contrast-minimum',
    "white text in its parent's overflow-clip-margin over the parent's black ::before shown there passes",
    '<style>#h{position:relative;height:40px;overflow:clip;overflow-clip-margin:40px}#h::before{content:"";position:absolute;left:0;right:0;top:40px;height:40px;background:#000}</style><div id="h"><p style="position:absolute;top:50px;left:0;margin:0;color:#fff">White text</p></div>',
    'pass'
  ],
  [
    'contrast-minimum',
    "a #ccc outside marker shown in its item's overflow-clip-margin fails",
    '<style>li::marker{color:#ccc}</style><ol><li style="overflow:clip;overflow-clip-margin:40px;color:#000">Item text</li></ol>',
    'fail'
  ],
  [
    'contrast-minimum',
    'a #ccc outside marker of an item with overflow: hidden is not drawn',
    '<style>li::marker{color:#ccc}</style><ol><li style="overflow:hidden;overflow-clip-margin:40px;color:#000">Item text</li></ol>',
    'pass'
  ],
  // Nor does an ancestor's transform keep the boxes in the top layer from
  // being placed under the text.
  [
    'contrast-computable',
    'a black gradient layer under white text in a modal dialog inside a wrapper at scale(0.5) is placed',
    modal(
      'transform:scale(0.5)',
      '<p style="margin:0;padding-bottom:18px;line-height:18px;color:#fff;background:#fff linear-gradient(#000,#000) no-repeat;background-size:100% 50%">White text</p>'
    ),
    'pass'
  ],
  [
    'contrast-computable',
    'a black ::before under white text in a modal dialog inside a wrapper at scale(0.5) is placed',
    '<style>#p{position:relative;z-index:0;margin:0;padding-bottom:18px;line-height:18px;color:#fff;background:#fff}#p::before{content:"";position:absolute;left:0;right:0;top:0;height:18px;background:#000;z-index:-1}</style>' +
      modal('transform:scale(0.5)', '<p id="p">White text</p>'),
    'pass'
  ],
  [
    'contrast-computable',
    'a black ::before under white text inside a wrapper at scale(0.5) outside the top layer is not',
    '<style>#p{position:relative;z-index:0;margin:0;padding-bottom:18px;line-height:18px;color:#fff;background:#fff}#p::before{content:"";position:absolute;left:0;right:0;top:0;height:18px;background:#000;z-index:-1}</style><div style="transform:scale(0.5)"><p id="p">White text</p></div>',
    'cantTell',
    'BACKGROUND_OVERLAP'
  ],
  // link-in-text-block compares the colors the link and the text are drawn
  // in, which an ancestor's filter, blend mode or mask outside the top layer
  // doesn't change. The button takes the dialog's first focus, so the link
  // shows no focus ring.
  [
    'link-in-text-block',
    'a link told apart by color alone in a modal dialog inside a wrapper with filter: invert(1) fails',
    modal('filter:invert(1)', `<button autofocus>Close</button>${COLOR_LINK}`),
    'fail',
    'COLOR_ONLY_DIFFERENTIATION'
  ],
  [
    'link-in-text-block',
    'a link told apart by color alone in a modal dialog inside a wrapper with a blend mode fails',
    modal('mix-blend-mode:difference', `<button autofocus>Close</button>${COLOR_LINK}`),
    'fail',
    'COLOR_ONLY_DIFFERENTIATION'
  ],
  [
    'link-in-text-block',
    'a link told apart by color alone in a modal dialog inside a masked wrapper fails',
    modal('mask-image:linear-gradient(#000,#000)', `<button autofocus>Close</button>${COLOR_LINK}`),
    'fail',
    'COLOR_ONLY_DIFFERENTIATION'
  ],
  [
    'link-in-text-block',
    'a link inside a wrapper with filter: invert(1) outside the top layer is filtered',
    `<div style="filter:invert(1)">${COLOR_LINK}</div>`,
    'cantTell',
    'BACKGROUND_FILTER_OR_BACKDROP_FILTER'
  ]
];

test(
  'the gaps left open in what overflow clips, for the contrast rules, in Chromium',
  { skip },
  async (t) => {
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
  }
);
