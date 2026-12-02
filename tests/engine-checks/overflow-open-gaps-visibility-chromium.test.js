'use strict';

/**
 * What the top layer escapes, and what overflow-clip-margin shows, as the
 * rules that judge whether something is seen read it, in Chromium. A modal
 * dialog, an open popover or a fullscreen element is drawn in the top
 * layer, where an ancestor's opacity, clip, clip-path, filter, mask and
 * transform don't reach it (an ancestor's display: none still hides it).
 * With overflow: clip, overflow-clip-margin shows the overflow up to that
 * margin past the padding box; overflow: hidden ignores it.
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

// A popover pinned over the top 300px of the window, drawn opaque.
const POPOVER =
  '<div id="p" popover style="position:fixed;inset:0 0 auto 0;margin:0;padding:0;border:0;width:100%;height:300px;background:#fff">Menu</div>';

// [rule, description, markup, the rule's outcome, and optionally its reason
// codes, sorted and joined with commas ('' for none), and the viewport width]
const CASES = [
  // css-hidden-focus
  [
    'css-hidden-focus',
    'a link in a modal dialog is drawn though a container clips the dialog to nothing',
    '<div style="clip-path:inset(50%)"><dialog id="d"><a href="#x">Link in dialog</a></dialog></div><script>d.showModal()</script>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a modal dialog that takes focus is drawn though a container scales it to nothing',
    '<div style="transform:scale(0)"><dialog id="d" tabindex="0">Dialog</dialog></div><script>d.showModal()</script>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a link in an open popover is drawn though a container clips the popover to nothing',
    '<div style="position:absolute;clip:rect(0 0 0 0)"><div id="p" popover><a href="#x">Link in popover</a></div></div><script>p.showPopover()</script>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a link in a dialog that is open but not modal is clipped with its container',
    '<div style="clip-path:inset(50%)"><dialog open><a href="#x">Link in dialog</a></dialog></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a modal dialog clipped to nothing by its own clip-path still hides its link',
    '<dialog id="d" style="clip-path:inset(50%)"><a href="#x">Link in dialog</a></dialog><script>d.showModal()</script>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a link in a box of no height with overflow: clip shows within its overflow-clip-margin',
    '<div style="height:0;overflow:clip;overflow-clip-margin:40px"><a href="#x">Link</a></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a clip margin smaller than the border still opens a window in a box of no height',
    '<div style="height:0;border:10px solid transparent;overflow:clip;overflow-clip-margin:4px"><a href="#x">Link</a></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a link in a box of no height with overflow: hidden is clipped whatever its overflow-clip-margin',
    '<div style="height:0;overflow:hidden;overflow-clip-margin:40px"><a href="#x">Link</a></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a link moved past a box with overflow: clip shows within its overflow-clip-margin',
    '<div style="height:20px;overflow:clip;overflow-clip-margin:40px"><a href="#x" style="display:block;position:relative;top:30px">Link</a></div>',
    'notApplicable'
  ],
  [
    'css-hidden-focus',
    'a link moved past the overflow-clip-margin of a box with overflow: clip is clipped',
    '<div style="height:20px;overflow:clip;overflow-clip-margin:5px"><a href="#x" style="display:block;position:relative;top:30px">Link</a></div>',
    'cantTell'
  ],
  // focus-not-obscured-minimum: a popover pinned over the top of the
  // window hides a link there.
  [
    'focus-not-obscured-minimum',
    'an open popover over a link hides it',
    `<div style="height:3000px"><a href="#x" style="display:block;margin-top:100px">Link</a></div><div>${POPOVER}</div><script>p.showPopover()</script>`,
    'cantTell',
    'FOCUS_OBSCURED_ENTIRELY'
  ],
  [
    'focus-not-obscured-minimum',
    'an open popover over a link hides it though a container is at opacity 0',
    `<div style="height:3000px"><a href="#x" style="display:block;margin-top:100px">Link</a></div><div style="opacity:0">${POPOVER}</div><script>p.showPopover()</script>`,
    'cantTell',
    'FOCUS_OBSCURED_ENTIRELY'
  ],
  [
    'focus-not-obscured-minimum',
    'an open popover over a link hides it though a container is at opacity 0.5',
    `<div style="height:3000px"><a href="#x" style="display:block;margin-top:100px">Link</a></div><div style="opacity:0.5">${POPOVER}</div><script>p.showPopover()</script>`,
    'cantTell',
    'FOCUS_OBSCURED_ENTIRELY'
  ],
  [
    'focus-not-obscured-minimum',
    'an open popover over a link stays pinned to the window though a container is transformed',
    `<div style="height:3000px"><a href="#x" style="display:block;margin-top:100px">Link</a></div><div style="transform:translateX(0)">${POPOVER}</div><script>p.showPopover()</script>`,
    'cantTell',
    'FOCUS_OBSCURED_ENTIRELY'
  ],
  [
    'focus-not-obscured-minimum',
    'a fixed header of no height with overflow: clip draws its content within its overflow-clip-margin',
    '<div style="height:3000px"><a href="#x" style="display:block;margin-top:100px">Link</a></div><header style="position:fixed;top:0;left:0;right:0;height:0;overflow:clip;overflow-clip-margin:100px"><div style="height:300px;background:#fff">Menu</div></header>',
    'cantTell',
    'FOCUS_OBSCURED_ENTIRELY'
  ],
  [
    'focus-not-obscured-minimum',
    'a fixed header of no height with overflow: hidden draws nothing whatever its overflow-clip-margin',
    '<div style="height:3000px"><a href="#x" style="display:block;margin-top:100px">Link</a></div><header style="position:fixed;top:0;left:0;right:0;height:0;overflow:hidden;overflow-clip-margin:100px"><div style="height:300px;background:#fff">Menu</div></header>',
    'pass'
  ],
  // symbol-graphic-contrast: a text drawn beside the symbols makes them
  // text, which the text-contrast rules judge.
  [
    'symbol-graphic-contrast',
    'stars with the text of an open popover are text',
    '<p style="color:#ccc">★★★☆☆<span id="p" popover>Rated 3 of 5</span></p><script>p.showPopover()</script>',
    'notApplicable'
  ],
  [
    'symbol-graphic-contrast',
    'stars with the text of an open popover are text though a box at opacity 0 holds the popover',
    '<p style="color:#ccc">★★★☆☆<span style="opacity:0"><span id="p" popover>Rated 3 of 5</span></span></p><script>p.showPopover()</script>',
    'notApplicable'
  ],
  [
    'symbol-graphic-contrast',
    'stars with the text of an open popover are text though a box clipped to nothing holds the popover',
    '<p style="color:#ccc">★★★☆☆<span style="position:absolute;clip:rect(0 0 0 0)"><span id="p" popover>Rated 3 of 5</span></span></p><script>p.showPopover()</script>',
    'notApplicable'
  ],
  [
    'symbol-graphic-contrast',
    'stars with a text clipped to nothing are symbols',
    '<p style="color:#ccc">★★★☆☆<span style="position:absolute;clip:rect(0 0 0 0)"><span>Rated 3 of 5</span></span></p>',
    'cantTell'
  ],
  [
    'symbol-graphic-contrast',
    'stars with a text shown within the overflow-clip-margin of a box of no width are text',
    '<p style="color:#ccc">★★★☆☆ <span style="display:inline-block;width:0;overflow:clip;overflow-clip-margin:200px;white-space:nowrap;vertical-align:top">Rated 3 of 5</span></p>',
    'notApplicable'
  ],
  [
    'symbol-graphic-contrast',
    'stars with a text in a box of no width with overflow: hidden are symbols whatever its overflow-clip-margin',
    '<p style="color:#ccc">★★★☆☆ <span style="display:inline-block;width:0;overflow:hidden;overflow-clip-margin:200px;white-space:nowrap;vertical-align:top">Rated 3 of 5</span></p>',
    'cantTell'
  ],
  [
    'symbol-graphic-contrast',
    'stars with a text shown within the overflow-clip-margin of a 1px box are text',
    '<p style="color:#ccc">★★★☆☆ <span style="position:absolute;width:1px;height:1px;overflow:clip;overflow-clip-margin:200px;white-space:nowrap">Rated 3 of 5</span></p>',
    'notApplicable'
  ],
  // p-as-heading: a box clipped to nothing hides a bold paragraph in it,
  // unless the top layer draws the paragraph.
  [
    'p-as-heading',
    'a bold paragraph in a modal dialog is seen though a container clips the dialog to nothing',
    '<div style="position:absolute;clip:rect(0 0 0 0)"><dialog id="d"><p style="font-weight:bold;font-size:22px">Opening hours</p><p>We open every day from nine.</p></dialog></div><script>d.showModal()</script>',
    'cantTell',
    'BOLD_LARGE_PARAGRAPH'
  ],
  [
    'p-as-heading',
    'a bold paragraph in a modal dialog is seen though a container clip-path hides the dialog',
    '<div style="clip-path:inset(50%)"><dialog id="d"><p style="font-weight:bold;font-size:22px">Opening hours</p><p>We open every day from nine.</p></dialog></div><script>d.showModal()</script>',
    'cantTell',
    'BOLD_LARGE_PARAGRAPH'
  ],
  [
    'p-as-heading',
    'a bold paragraph in a dialog open but not modal is clipped with its container',
    '<div style="position:absolute;clip:rect(0 0 0 0)"><dialog open><p style="font-weight:bold;font-size:22px">Opening hours</p><p>We open every day from nine.</p></dialog></div>',
    'notApplicable'
  ],
  [
    'p-as-heading',
    'a bold paragraph shown within the overflow-clip-margin of a 1px box is seen',
    '<div style="position:absolute;width:1px;height:1px;overflow:clip;overflow-clip-margin:300px"><p style="font-weight:bold;font-size:22px;margin:0;white-space:nowrap">Opening hours</p></div><p>We open every day from nine.</p>',
    'cantTell',
    'BOLD_LARGE_PARAGRAPH'
  ],
  [
    'p-as-heading',
    'a bold paragraph in a 1px box with overflow: hidden is screen-reader-only whatever its overflow-clip-margin',
    '<div style="position:absolute;width:1px;height:1px;overflow:hidden;overflow-clip-margin:300px"><p style="font-weight:bold;font-size:22px;margin:0;white-space:nowrap">Opening hours</p></div><p>We open every day from nine.</p>',
    'notApplicable'
  ],
  // label-in-name: the text of an open popover in a button is part of its
  // visible label, as drawn.
  [
    'label-in-name',
    'the text of an open popover in a button is part of its label',
    '<button aria-label="Save">Save <span id="p" popover>draft now</span></button><script>p.showPopover()</script>',
    'fail'
  ],
  [
    'label-in-name',
    'the text of an open popover in a button is part of its label though a box clipped to nothing holds it',
    '<button aria-label="Save">Save <span style="position:absolute;clip:rect(0 0 0 0)"><span id="p" popover>draft now</span></span></button><script>p.showPopover()</script>',
    'fail'
  ],
  [
    'label-in-name',
    'the text of an open popover in a button is part of its label though a box at opacity 0 holds it',
    '<button aria-label="Save">Save <span style="opacity:0"><span id="p" popover>draft now</span></span></button><script>p.showPopover()</script>',
    'fail'
  ],
  [
    'label-in-name',
    'text in a box clipped to nothing is not part of a button label',
    '<button aria-label="Save">Save <span style="position:absolute;clip:rect(0 0 0 0)"><span>draft now</span></span></button>',
    'pass'
  ],
  // A 1px box with overflow: clip shows its text in its overflow-clip-margin;
  // with overflow: hidden the margin does nothing and the text is hidden.
  [
    'label-in-name',
    'text a 1px box shows in its overflow-clip-margin is part of a button label',
    '<button aria-label="Save">Save <span style="position:absolute;width:1px;height:1px;overflow:clip;overflow-clip-margin:200px;white-space:nowrap">draft now</span></button>',
    'fail'
  ],
  [
    'label-in-name',
    'text in a 1px box with overflow: hidden is not part of a button label, whatever its overflow-clip-margin',
    '<button aria-label="Save">Save <span style="position:absolute;width:1px;height:1px;overflow:hidden;overflow-clip-margin:200px;white-space:nowrap">draft now</span></button>',
    'pass'
  ],
  // The margin shows only with overflow: clip on both axes (or paint
  // containment): with overflow-y: clip alone, the 1px box cuts its text.
  [
    'label-in-name',
    'text in a 1px box with overflow: clip on one axis only is not part of a button label, whatever its overflow-clip-margin',
    '<button aria-label="Save">Save <span style="position:absolute;width:1px;height:1px;overflow-x:visible;overflow-y:clip;overflow-clip-margin:200px;white-space:nowrap">draft now</span></button>',
    'pass'
  ],
  // A margin too small to show a line of text shows nothing readable: a 1px
  // box with a 3px margin shows a 7px window, where Chromium draws no glyph.
  [
    'label-in-name',
    'text in a 1px box whose overflow-clip-margin is too small for a line of text is not part of a button label',
    '<button aria-label="Save">Save <span style="position:absolute;width:1px;height:1px;overflow:clip;overflow-clip-margin:3px;white-space:nowrap">draft now</span></button>',
    'pass'
  ],
  // form-control-programmatic-label-quality: a control clipped away has
  // no visible label to judge, unless the top layer draws it.
  [
    'form-control-programmatic-label-quality',
    'a field in a modal dialog is drawn though a container clips the dialog to nothing',
    '<div style="position:absolute;clip:rect(0 0 0 0)"><dialog id="d"><input type="text" aria-label="Email address"></dialog></div><script>d.showModal()</script>',
    'cantTell'
  ],
  [
    'form-control-programmatic-label-quality',
    'a field in a modal dialog is drawn though a container clip-path hides the dialog',
    '<div style="clip-path:inset(50%)"><dialog id="d"><input type="text" aria-label="Email address"></dialog></div><script>d.showModal()</script>',
    'cantTell'
  ],
  [
    'form-control-programmatic-label-quality',
    'a field in a dialog open but not modal is clipped with its container',
    '<div style="clip-path:inset(50%)"><dialog open><input type="text" aria-label="Email address"></dialog></div>',
    'notApplicable'
  ]
];

test(
  'what the top layer escapes and overflow-clip-margin shows, in Chromium',
  { skip },
  async (t) => {
    const browser = await chromium.launch({ executablePath });
    t.after(() => browser.close());

    for (const [rule, description, markup, outcome, codes, width = 1280] of CASES) {
      await t.test(`${rule}: ${description}`, async () => {
        const page = await browser.newPage({ viewport: { width, height: 720 } });
        try {
          await page.setContent(
            `<!doctype html><html lang="en"><head><title>Top layer</title></head><body><main>${markup}</main></body></html>`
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
