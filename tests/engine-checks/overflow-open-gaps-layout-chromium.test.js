'use strict';

/**
 * The gaps the overflow-clipping work of 1.18.2 left open, in the rules
 * that measure layout (target size, text spacing, reflow and the like), in
 * Chromium: overflow-clip-margin (with overflow: clip, a box shows its
 * overflow up to that margin past its padding box, where overflow: hidden
 * ignores it) and the top layer (an ancestor's opacity, clip, clip-path,
 * filter, mask and transform don't reach a modal dialog or an open
 * popover).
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

const MODAL = '<script>document.getElementById("d").showModal()</script>';
// A 24px target the undersized one is too close to, at 100,100.
const NEIGHBOUR =
  '<button style="position:absolute;top:95px;left:115px;width:24px;height:24px;padding:0;border:0">n</button>';
// A 300px box of one 18px line of text, styled from a style sheet (an
// inline size near the text's own reads as one a script fitted to it).
const textBox = (css) =>
  `<style>.b{width:300px;${css};font-size:16px;line-height:18px}.b p{margin:0}</style>` +
  '<div class="b"><p>Some words that wrap onto a second line here.</p></div>';
// A 200px box holding a line of about 400px on one line.
const lineBox = (css) =>
  `<style>.l{width:200px;${css};white-space:nowrap;font-size:16px}</style>` +
  '<div class="l">Some words that run past the right edge of this box</div>';
// A line of about 180px, and the same cut by a 100px box.
const LINE = '<span>Words that run on past here</span>';
const CUT_LINE = `<div style="width:100px;overflow:hidden;white-space:nowrap">${LINE}</div>`;
// A colour change, and a 5px slide.
const KEYFRAMES =
  '<style>@keyframes colour{from{color:red}to{color:blue}}@keyframes slide{from{translate:0 0}to{translate:5px 0}}</style>';
// A skip link to #main, before a navigation.
const SKIP = '<a href="#main">Skip to main content</a><nav><a href="/a">A</a></nav>';
// An animation that moves a box for ever.
const MOVER =
  '<style>@keyframes move{from{transform:translateX(0)}to{transform:translateX(100px)}}</style>';

// [rule, description, markup, the rule's outcome, and optionally its reason
// codes, sorted and joined with commas ('' for none), and the viewport width]
const CASES = [
  // target-size-minimum: overflow-clip-margin.
  [
    'target-size-minimum',
    'a 10px link with overflow: clip and a 20px clip margin lets its 30px content take the pointer',
    '<a href="#" style="position:absolute;top:100px;left:100px;display:block;width:10px;height:10px;overflow:clip;overflow-clip-margin:20px"><span style="display:block;width:30px;height:30px;margin:-10px 0 0 -10px"></span></a>' +
      NEIGHBOUR,
    'pass'
  ],
  [
    'target-size-minimum',
    'with overflow: hidden the clip margin is ignored and the link is 10px',
    '<a href="#" style="position:absolute;top:100px;left:100px;display:block;width:10px;height:10px;overflow:hidden;overflow-clip-margin:20px"><span style="display:block;width:30px;height:30px;margin:-10px 0 0 -10px"></span></a>' +
      NEIGHBOUR,
    'fail',
    'undersized-and-too-close'
  ],
  // A box with overflow: clip never scrolls: it cuts a target where the
  // target is, not to the box's size from wherever the target starts.
  [
    'target-size-minimum',
    'a 40px button 15px into a 30px box with overflow: clip shows 15px of itself, too close to the next',
    '<div style="position:relative;height:40px"><div style="position:absolute;left:0;top:0;width:30px;height:30px;overflow:clip"><button style="position:relative;left:15px;top:15px;display:block;width:40px;height:40px;padding:0;border:0">A</button></div><button style="position:absolute;left:34px;top:4px;width:24px;height:24px;padding:0;border:0">B</button></div>',
    'fail',
    'undersized-and-too-close'
  ],
  [
    'target-size-minimum',
    'with overflow: hidden the box scrolls: the button is judged scrolled in, 30px of it',
    '<div style="position:relative;height:40px"><div style="position:absolute;left:0;top:0;width:30px;height:30px;overflow:hidden"><button style="position:relative;left:15px;top:15px;display:block;width:40px;height:40px;padding:0;border:0">A</button></div><button style="position:absolute;left:34px;top:4px;width:24px;height:24px;padding:0;border:0">B</button></div>',
    'pass'
  ],
  [
    'target-size-minimum',
    'a 40px button in a 10px box with overflow: clip and a 20px clip margin shows more than 10px of itself',
    '<div style="position:absolute;top:100px;left:100px;width:10px;height:40px;overflow:clip;overflow-clip-margin:20px"><button style="display:block;width:40px;height:40px;padding:0;border:0">x</button></div>' +
      NEIGHBOUR,
    'pass'
  ],
  [
    'target-size-minimum',
    'a button drawn in the clip margin of its box is seen beside the button next to it',
    '<div style="position:absolute;top:10px;left:10px;width:100px;height:20px;overflow:clip;overflow-clip-margin:20px"><button style="position:relative;left:105px;display:block;width:10px;height:10px;padding:0;border:0">x</button></div><button style="position:absolute;top:10px;left:128px;width:10px;height:10px;padding:0;border:0">y</button>',
    'fail',
    'undersized-and-too-close'
  ],
  [
    'target-size-minimum',
    'with overflow: hidden the button past its box is scrolled out of it, not beside the other',
    '<div style="position:absolute;top:10px;left:10px;width:100px;height:20px;overflow:hidden;overflow-clip-margin:20px"><button style="position:relative;left:105px;display:block;width:10px;height:10px;padding:0;border:0">x</button></div><button style="position:absolute;top:10px;left:128px;width:10px;height:10px;padding:0;border:0">y</button>',
    'pass'
  ],
  // target-size-minimum: the top layer.
  [
    'target-size-minimum',
    "a modal dialog's buttons escape an ancestor's clip-path",
    '<div style="height:10px;clip-path:inset(0)"><dialog id="d"><button style="width:16px;height:16px;padding:0;border:0">x</button><button style="width:16px;height:16px;padding:0;border:0">y</button></dialog></div>' +
      MODAL,
    'fail',
    'undersized-and-too-close'
  ],
  [
    'target-size-minimum',
    "a modal dialog's buttons are targets though an ancestor's clip-path hides all",
    '<div style="clip-path:inset(50%)"><dialog id="d"><button style="width:16px;height:16px;padding:0;border:0">x</button><button style="width:16px;height:16px;padding:0;border:0">y</button></dialog></div>' +
      MODAL,
    'fail',
    'undersized-and-too-close'
  ],
  [
    'target-size-minimum',
    "a modal dialog's buttons are targets inside a screen-reader-only box",
    '<div style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap"><dialog id="d"><button style="width:16px;height:16px;padding:0;border:0">x</button><button style="width:16px;height:16px;padding:0;border:0">y</button></dialog></div>' +
      MODAL,
    'fail',
    'undersized-and-too-close'
  ],
  [
    'target-size-minimum',
    "a dialog open but not modal is cut by its ancestor's clip-path",
    '<div style="height:10px;clip-path:inset(0)"><dialog open><button style="width:16px;height:16px;padding:0;border:0">x</button><button style="width:16px;height:16px;padding:0;border:0">y</button></dialog></div>',
    'notApplicable'
  ],
  [
    'target-size-minimum',
    "a round button in a modal dialog is measured without an ancestor's scale",
    '<div style="transform:scale(0.5)"><dialog id="d"><button style="width:30px;height:30px;border-radius:15px;padding:0;border:0">x</button><button style="width:24px;height:24px;margin-left:-6px;padding:0;border:0">y</button></dialog></div>' +
      MODAL,
    'fail',
    'undersized-and-too-close'
  ],
  // text-spacing-content-loss: one line that wraps onto two of 24px under
  // the spacing, in a box that clips it.
  [
    'text-spacing-content-loss',
    'a line pushed 8px past a box with overflow: clip and a 20px clip margin is still drawn',
    textBox('height:40px;overflow:clip;overflow-clip-margin:20px'),
    'pass'
  ],
  [
    'text-spacing-content-loss',
    'with overflow: hidden the line pushed 8px past the box is cut',
    textBox('height:40px;overflow:hidden;overflow-clip-margin:20px'),
    'cantTell',
    'TEXT_CLIPPED_PARTLY'
  ],
  [
    'text-spacing-content-loss',
    'text shown in the clip margin of a 10px box before the spacing is cut after it',
    textBox('height:10px;overflow:clip;overflow-clip-margin:20px'),
    'fail',
    'TEXT_CLIPPED'
  ],
  [
    'text-spacing-content-loss',
    'with overflow: hidden the text was never shown in the 10px box',
    textBox('height:10px;overflow:hidden;overflow-clip-margin:20px'),
    'pass'
  ],
  [
    'text-spacing-content-loss',
    'text in a modal dialog is shown though an ancestor has opacity: 0',
    `<div style="opacity:0"><dialog id="d">${textBox('height:20px;overflow:hidden')}</dialog></div>${MODAL}`,
    'fail',
    'TEXT_CLIPPED'
  ],
  [
    'text-spacing-content-loss',
    'text in a dialog open but not modal is hidden by the ancestor with opacity: 0',
    `<div style="opacity:0"><dialog open>${textBox('height:20px;overflow:hidden')}</dialog></div>`,
    'notApplicable'
  ],
  // resize-text-content-loss, at 640px: a line of about 400px in a 200px
  // box that keeps it on one line.
  [
    'resize-text-content-loss',
    'a line past a box with overflow: clip and a 200px clip margin is drawn whole',
    lineBox('overflow:clip;overflow-clip-margin:200px'),
    'pass',
    '',
    640
  ],
  [
    'resize-text-content-loss',
    'with overflow: hidden the line is cut at the box',
    lineBox('overflow:hidden;overflow-clip-margin:200px'),
    'cantTell',
    'TEXT_CLIPPED_AT_640',
    640
  ],
  [
    'resize-text-content-loss',
    'text cut in a modal dialog is shown though an ancestor has opacity: 0',
    `<div style="opacity:0"><dialog id="d">${lineBox('overflow:hidden')}</dialog></div>${MODAL}`,
    'cantTell',
    'TEXT_CLIPPED_AT_640',
    640
  ],
  [
    'resize-text-content-loss',
    'text in a dialog open but not modal is hidden by the ancestor with opacity: 0',
    `<div style="opacity:0"><dialog open>${lineBox('overflow:hidden')}</dialog></div>`,
    'notApplicable',
    '',
    640
  ],
  [
    'resize-text-content-loss',
    'text in a modal dialog is not moved by an animation that moves an ancestor for ever',
    `${MOVER}<div style="animation:move 2s infinite"><dialog id="d">${lineBox('overflow:hidden')}</dialog></div>${MODAL}`,
    'cantTell',
    'TEXT_CLIPPED_AT_640',
    640
  ],
  [
    'resize-text-content-loss',
    'text in a dialog open but not modal moves with its ancestor',
    `${MOVER}<div style="animation:move 2s infinite"><dialog open>${lineBox('overflow:hidden')}</dialog></div>`,
    'notApplicable',
    '',
    640
  ],
  // reflow-horizontal-scroll, at 320px: a line of about 180px.
  [
    'reflow-horizontal-scroll',
    'a line past a 100px box with contain: paint and a 150px clip margin is drawn whole',
    `<div style="width:100px;contain:paint;overflow-clip-margin:150px;white-space:nowrap">${LINE}</div>`,
    'pass',
    '',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'a clip margin from the content box ends inside the padding: the line is cut',
    '<div style="width:100px;padding:0 40px;overflow:clip;overflow-clip-margin:content-box 30px;white-space:nowrap">Words that run on past</div>',
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'the same clip margin from the padding box shows the line whole',
    '<div style="width:100px;padding:0 40px;overflow:clip;overflow-clip-margin:30px;white-space:nowrap">Words that run on past</div>',
    'pass',
    '',
    320
  ],
  [
    'reflow-horizontal-scroll',
    "a clip margin ending inside the box's border still shows the line past the padding box",
    '<div style="width:100px;border-right:80px solid #eee;overflow:clip;overflow-clip-margin:60px;white-space:nowrap">Words that run on past</div>',
    'pass',
    '',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'a line below a 20px box, in its 30px clip margin, is shown and cut sideways',
    `<div style="width:100px;height:20px;overflow:clip;overflow-clip-margin:30px;white-space:nowrap"><div style="height:25px"></div>${LINE}</div>`,
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'with overflow: hidden the line below the box is hidden on purpose',
    `<div style="width:100px;height:20px;overflow:hidden;overflow-clip-margin:30px;white-space:nowrap"><div style="height:25px"></div>${LINE}</div>`,
    'pass',
    '',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'a line cut in a modal dialog is drawn though an ancestor has opacity: 0',
    `<div style="opacity:0"><dialog id="d">${CUT_LINE}</dialog></div>${MODAL}`,
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    'a line cut in a dialog open but not modal is not drawn under the ancestor with opacity: 0',
    `<div style="opacity:0"><dialog open>${CUT_LINE}</dialog></div>`,
    'pass',
    '',
    320
  ],
  [
    'reflow-horizontal-scroll',
    "a line cut in a modal dialog is drawn though an ancestor's clip-path hides all",
    `<div style="clip-path:inset(50%)"><dialog id="d">${CUT_LINE}</dialog></div>${MODAL}`,
    'cantTell',
    'CLIPPED_BY_CONTAINER',
    320
  ],
  [
    'reflow-horizontal-scroll',
    "a line cut in a dialog open but not modal is hidden by the ancestor's clip-path",
    `<div style="clip-path:inset(50%)"><dialog open>${CUT_LINE}</dialog></div>`,
    'pass',
    '',
    320
  ],
  // moving-content-pausable: an animation of colour, or a short
  // translation, on content a box with overflow: clip shows in its clip
  // margin.
  [
    'moving-content-pausable',
    'a colour animation in a box of no width with a 20px clip margin is drawn',
    `${KEYFRAMES}<div style="width:0;height:20px;overflow:clip;overflow-clip-margin:20px"><span style="display:inline-block;animation:colour 1s infinite">Hi</span></div>`,
    'cantTell',
    'MOVING_CONTENT_LOOPS'
  ],
  [
    'moving-content-pausable',
    'with overflow: hidden the box of no width shows nothing of it',
    `${KEYFRAMES}<div style="width:0;height:20px;overflow:hidden;overflow-clip-margin:20px"><span style="display:inline-block;animation:colour 1s infinite">Hi</span></div>`,
    'notApplicable'
  ],
  [
    'moving-content-pausable',
    'a sliding element just past a box, in its clip margin, is drawn',
    `${KEYFRAMES}<div style="width:100px;height:20px;overflow:clip;overflow-clip-margin:20px"><span style="position:relative;left:105px;display:inline-block;animation:slide 1s infinite">x</span></div>`,
    'cantTell',
    'MOVING_CONTENT_LOOPS'
  ],
  [
    'moving-content-pausable',
    'with overflow: hidden the sliding element past the box is never drawn',
    `${KEYFRAMES}<div style="width:100px;height:20px;overflow:hidden;overflow-clip-margin:20px"><span style="position:relative;left:105px;display:inline-block;animation:slide 1s infinite">x</span></div>`,
    'notApplicable'
  ],
  [
    'moving-content-pausable',
    "a sliding element in a clipping box's 20px border, past its padding box, is never drawn",
    `${KEYFRAMES}<div style="width:100px;height:20px;border-right:20px solid #eee;overflow:clip"><span style="position:relative;left:110px;display:inline-block;animation:slide 1s infinite">x</span></div>`,
    'notApplicable'
  ],
  [
    'moving-content-pausable',
    'a box of no width with a 20px clip margin draws its own animated text',
    `${KEYFRAMES}<div style="width:0;height:20px;overflow:clip;overflow-clip-margin:20px;animation:colour 1s infinite">Hi</div>`,
    'cantTell',
    'MOVING_CONTENT_LOOPS'
  ],
  [
    'moving-content-pausable',
    'with overflow: hidden the box of no width draws none of its text',
    `${KEYFRAMES}<div style="width:0;height:20px;overflow:hidden;animation:colour 1s infinite">Hi</div>`,
    'notApplicable'
  ],
  // avoid-inline-spacing: a modal dialog is laid out apart from a box that
  // scrolls sideways around it, so its text is judged as on its own.
  [
    'avoid-inline-spacing',
    'a paragraph in a modal dialog inside a sideways scroller is not taken for scrolled',
    '<div style="overflow-x:auto;width:300px"><dialog id="d"><p style="width:600px;letter-spacing:0 !important">Some paragraph text here that is long enough to wrap.</p></dialog></div>' +
      MODAL,
    'fail',
    'INLINE_SPACING_IMPORTANT'
  ],
  [
    'avoid-inline-spacing',
    'the same paragraph in the sideways scroller is asked about',
    '<div style="overflow-x:auto;width:300px"><p style="width:600px;letter-spacing:0 !important">Some paragraph text here that is long enough to wrap.</p></div>',
    'cantTell',
    'INLINE_SPACING_NO_SOFT_WRAP'
  ],
  // skip-link: a target a box with overflow: clip shows in its clip margin.
  [
    'skip-link',
    'a target in a box of no height with a 20px clip margin is drawn',
    `${SKIP}<div style="height:0;overflow:clip;overflow-clip-margin:20px"><span id="main">Main content</span></div>`,
    'pass',
    ''
  ],
  [
    'skip-link',
    'with overflow: hidden the box of no height cuts the target to nothing',
    `${SKIP}<div style="height:0;overflow:hidden;overflow-clip-margin:20px"><span id="main">Main content</span></div>`,
    'cantTell',
    'SKIP_LINK_TARGET_UNUSABLE'
  ],
  [
    'skip-link',
    'a target just past a box, in its clip margin, is drawn',
    `${SKIP}<div style="width:100px;overflow:clip;overflow-clip-margin:20px"><span id="main" style="position:relative;left:105px">Main</span></div>`,
    'pass',
    ''
  ],
  [
    'skip-link',
    'without the clip margin the target past the box is cut away',
    `${SKIP}<div style="width:100px;overflow:clip"><span id="main" style="position:relative;left:105px">Main</span></div>`,
    'cantTell',
    'SKIP_LINK_TARGET_UNUSABLE'
  ],
  // aria-expanded-state-mismatch: a panel of no height that shows a line
  // in its clip margin is not collapsed.
  [
    'aria-expanded-state-mismatch',
    'a collapsed control over a panel of no height with a 20px clip margin is asked about',
    '<button aria-expanded="false" aria-controls="p">Toggle</button><div id="p" style="height:0;overflow:clip;overflow-clip-margin:20px">Panel text</div>',
    'cantTell',
    'EXPANDED_FALSE_CONTROLLED_SHOWN'
  ],
  [
    'aria-expanded-state-mismatch',
    'with overflow: hidden the panel of no height is collapsed',
    '<button aria-expanded="false" aria-controls="p">Toggle</button><div id="p" style="height:0;overflow:hidden;overflow-clip-margin:20px">Panel text</div>',
    'pass',
    ''
  ],
  [
    'aria-expanded-state-mismatch',
    'an expanded control over a panel of no height with a 20px clip margin passes',
    '<button aria-expanded="true" aria-controls="p">Toggle</button><div id="p" style="height:0;overflow:clip;overflow-clip-margin:20px">Panel text</div>',
    'pass',
    ''
  ]
];

test(
  'the gaps left open in what overflow clips, in the layout rules, in Chromium',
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
