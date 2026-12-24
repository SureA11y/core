/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check link-line-contrast
 * @atomic true
 * @summary The line that sets a link apart from the text around it should have a contrast of at least 3:1
 * @standard WCAG 2.2
 * @sc 1.4.11
 * @applicability
 *   Links with visible text, on a line with other text, that an underline or
 *   a bottom border sets apart and nothing else does: the line is in a color
 *   other than the link's text, the link's text is under 3:1 from the text
 *   around it, and the link has the same weight and style as that text and no
 *   image, shadow, generated content or background of its own. Left out:
 *   - a line in the color of the link's text: the text-contrast rules judge
 *     that color, at a higher ratio;
 *   - a line nobody can see, transparent or in the color behind it:
 *     link-in-text-block fails that link, as told apart by color alone;
 *   - a link whose colors can't be measured (a background image, a gradient,
 *     a filter: the reasons the text-contrast rules give).
 * @expectation
 *   Such a line is what identifies the link, so WCAG 1.4.11 asks 3:1 of it
 *   against the color beside it. Under 3:1 it is asked about (cantTell),
 *   leaning fail: whether something else on the page shows that the text is a
 *   link is for a person to judge. At 3:1 or more, pass.
 * @reports
 *   - `line`: `underline` or `border`.
 *   - `ratio`: the line's contrast against the background, to two decimals.
 *   - `lineColor`, `background`: the colors measured, as hex.
 *   - `textRatio`: the contrast between the link's text and the text around
 *     it.
 *   - `threshold`: 3.
 * @reason-codes
 *   - `LINK_LINE_BELOW_THRESHOLD` (cantTell): the only mark that sets a link
 *     apart from the text around it is a line under 3:1 against the
 *     background. It leans fail.
 *     Basis: WCAG 1.4.11 (not settled).
 * @implementation-notes
 * - link-in-text-block judges the same links under WCAG 1.4.1, where any line
 *   that can be seen is a cue other than color: such a link passes there and
 *   is asked about here.
 * - jsdom 29 doesn't compute text-decoration as a browser does. Where its
 *   shorthand and longhand disagree on an underline, the link is left out.
 * - Where a link has both lines, the one with more contrast is measured.
 */

const id = 'link-line-contrast';

const meta = {
  title: 'The line that sets a link apart should have a contrast of at least 3:1',
  description:
    'Asks about links in text that only a faint underline or border sets apart from the text around them: a line under the 3:1 that what identifies a control must reach.',
  i18n: {
    titleKey: 'linkLineContrast_title',
    descriptionKey: 'linkLineContrast_description'
  },
  helpUrl: null,
  tags: ['wcag21aa', 'wcag1411', 'nontext', 'contrast', 'links', 'atomic', 'manual'],
  wcagSc: ['1.4.11'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '1.4.11',
      title: 'Non-text Contrast',
      conformanceLevel: 'AA'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'faintLine',
      when: 'A link is set apart from the text around it only by a line under 3:1.',
      why: 'Users with low vision may not notice that the text is a link; they can still find it by pointing at it or tabbing to it.',
      i18n: {
        whenKey: 'linkLineContrast_severity_faintLine_when',
        whyKey: 'linkLineContrast_severity_faintLine_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: { facetsBySc: { '1.4.11': ['link-line-contrast-evidence'] } }
};

function runInPage(ctx) {
  const { helpers, rule } = ctx;
  const dom = helpers.dom;
  const c = helpers.contrast;
  const notApplicable = {
    ruleId: rule.ruleId,
    outcome: 'notApplicable',
    severity: 'minor',
    occurrences: []
  };
  if (!c || typeof c.computeEffectiveBackground !== 'function') return notApplicable;

  const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
  // isLink picks the links: jsdom is slow with [role~="link" i].
  const LINKS = 'a[href],[role]';
  const MAX_TEXT_NODES = 400;

  function isLink(el) {
    const role = helpers.aria.getExplicitRole(el);
    return role ? role === 'link' : dom.localName(el) === 'a' && dom.hasAttribute(el, 'href');
  }

  function shown(el) {
    const vis = helpers.isDomVisibleEligible(el, null, { visibilityMode: 'styleOnly' });
    return !(vis && vis.eligible === false) && !helpers.isVisuallyHidden(el);
  }

  const sameColor = (a, b) => ['r', 'g', 'b', 'a'].every((k) => a[k] === b[k]);

  // The visible lines under a link in a color other than its text's; null
  // where one is in the text's color, which needs no measuring, or where the
  // two properties disagree on an underline, as under jsdom 29.
  function linesOf(cs) {
    const found = [];
    const line = String(cs.textDecorationLine || cs.textDecoration || '');
    const underlined = line.includes('underline');
    if (!isLaidOut() && underlined !== String(cs.textDecoration || line).includes('underline')) {
      return null;
    }
    if (underlined) {
      found.push(['underline', cs.textDecorationColor]);
    }
    if (
      !/^(none|hidden|)$/.test(String(cs.borderBottomStyle || '')) &&
      Number.parseFloat(cs.borderBottomWidth) > 0
    ) {
      found.push(['border', cs.borderBottomColor]);
    }
    if (!found.length) return null;
    const text = c.parseCssColorToRgba(String(cs.color || ''));
    if (!text) return null;
    const lines = [];
    for (const [line, value] of found) {
      const color = /^(currentcolor|)$/i.test(String(value || ''))
        ? text
        : c.parseCssColorToRgba(String(value));
      if (!color || sameColor(color, text)) return null;
      if (color.a > 0) lines.push({ line, color });
    }
    return lines.length ? lines : null;
  }

  // The box whose lines hold el: its nearest ancestor that is not inline.
  function blockOf(el) {
    let n = dom.parentElement(el);
    while (n) {
      const cs = helpers.computedStyle(n);
      if (!cs || !/^(inline|contents)$/.test(String(cs.display || ''))) return n;
      n = dom.parentElement(n);
    }
    return null;
  }

  // Whether block has text of its own lines outside any link.
  const blocksWithText = new Map();
  function hasTextOutsideLinks(block) {
    if (blocksWithText.has(block)) return blocksWithText.get(block);
    let budget = MAX_TEXT_NODES;
    const walk = (node) => {
      for (let n = dom.firstChild(node); n && budget > 0; n = dom.nextSibling(n)) {
        budget -= 1;
        const type = dom.nodeType(n);
        if (type === 3) {
          if (LETTER_OR_DIGIT.test(String(dom.nodeValue(n) || ''))) return true;
        } else if (type === 1 && !isLink(n)) {
          const cs = helpers.computedStyle(n);
          if (cs && /^(inline|contents)$/.test(String(cs.display || '')) && shown(n) && walk(n)) {
            return true;
          }
        }
      }
      return false;
    };
    const has = walk(block);
    blocksWithText.set(block, has);
    return has;
  }

  const isBold = (cs) => c.normalizeFontWeight(cs.fontWeight) >= 600;

  // Whether something besides color and the line sets the link apart.
  function hasOtherCue(el, cs, blockCs) {
    if (isBold(cs) !== isBold(blockCs)) return true;
    if (String(cs.fontStyle || 'normal') !== String(blockCs.fontStyle || 'normal')) return true;
    if (!/^(none|)$/.test(String(cs.boxShadow || ''))) return true;
    if (!/^(none|)$/.test(String(cs.backgroundImage || ''))) return true;
    const own = c.parseCssColorToRgba(String(cs.backgroundColor || ''));
    if (own && own.a > 0) return true;
    if (dom.querySelector(el, 'img,svg,picture,canvas,video')) return true;
    const inner = dom.querySelector(el, 'b,strong,em,i,code,kbd,mark');
    return !!inner || drawsGeneratedContent(el);
  }

  // Whether the page is laid out: it is not in jsdom.
  let laidOut = null;
  function isLaidOut() {
    if (laidOut === null) laidOut = !!dom.getClientRects(dom.documentElement(ctx.document)).length;
    return laidOut;
  }

  // Whether ::before or ::after draws something, read where the page is laid
  // out: jsdom computes no style for them.
  function drawsGeneratedContent(el) {
    if (!isLaidOut()) return false;
    const view = dom.defaultView(dom.ownerDocument(el));
    return ['::before', '::after'].some((which) => {
      const content = String(view.getComputedStyle(el, which).content || '').trim();
      return !/^(none|normal|""|'')?$/.test(content);
    });
  }

  function opaque(color, under) {
    return color.a < 1 ? { ...c.compositeRgba(color, under), a: 1 } : color;
  }

  // The link's line with the most contrast, or null where the link is out of
  // scope.
  function measure(el) {
    const cs = helpers.computedStyle(el);
    const lines = cs && linesOf(cs);
    if (!lines || !shown(el)) return null;
    if (!LETTER_OR_DIGIT.test(String(dom.textContent(el) || ''))) return null;
    if (!/^(inline|contents)$/.test(String(cs.display || ''))) return null;
    const block = blockOf(el);
    const blockCs = block && helpers.computedStyle(block);
    if (!blockCs || !hasTextOutsideLinks(block)) return null;
    const blocker = c.getComputabilityBlocker(el);
    if (blocker && blocker.ok === false) return null;
    const bg = c.computeEffectiveBackground(el, {
      contrast: { mode: 'strictConformance' },
      collectStack: false
    });
    const link = c.computeEffectiveForeground(el);
    const text = c.computeEffectiveForeground(block);
    if (!bg || !bg.ok || !bg.rgba || !link || !link.rgba || !text || !text.rgba) return null;
    const back = { ...bg.rgba, a: 1 };
    const textRatio = c.contrastRatio(opaque(link.rgba, back), opaque(text.rgba, back));
    if (!(textRatio < 3) || hasOtherCue(el, cs, blockCs)) return null;
    let best = null;
    for (const { line, color } of lines) {
      const drawn = opaque(color, back);
      if (c.rgbToHex(drawn) === c.rgbToHex(back)) continue;
      const ratio = c.contrastRatio(drawn, back);
      if (!best || ratio > best.ratio) best = { line, ratio, drawn, back, textRatio };
    }
    return best;
  }

  const round2 = (n) => Math.floor(n * 100) / 100;
  const occurrences = [];
  let applicableCount = 0;

  for (const el of helpers.queryAllSmart(LINKS)) {
    if (!isLink(el)) continue;
    let found;
    try {
      found = measure(el);
    } catch {
      found = null;
    }
    if (!found) continue;
    applicableCount += 1;
    if (found.ratio >= 3) continue;
    const ratio = round2(found.ratio);
    const lineColor = c.rgbToHex(found.drawn);
    const background = c.rgbToHex(found.back);
    const border = found.line === 'border';
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: border
          ? `Only a border sets this link apart from the text around it, and its contrast is ${ratio}:1 against the background, under 3:1.`
          : `Only an underline sets this link apart from the text around it, and its contrast is ${ratio}:1 against the background, under 3:1.`,
        hint: 'Give the line a color that reaches 3:1 against the background, such as the color of the link’s text.',
        i18n: {
          summaryKey: border
            ? 'linkLineContrast_summary_cantTell_border'
            : 'linkLineContrast_summary_cantTell_underline',
          hintKey: 'linkLineContrast_hint_cantTell',
          params: { ratio, lineColor, background }
        },
        lean: {
          toward: 'fail',
          why: 'The line is the only mark that sets the link apart, and it is under 3:1 against the background.',
          signals: [
            { signal: 'contrast-ratio', value: ratio },
            { signal: 'link-to-text-ratio', value: round2(found.textRatio) }
          ],
          caution: 'The link’s color, or something else on the page, may show that it is a link.',
          i18n: {
            whyKey: 'linkLineContrast_lean_why',
            cautionKey: 'linkLineContrast_lean_caution'
          }
        },
        data: {
          details: {
            reasonCode: 'LINK_LINE_BELOW_THRESHOLD',
            line: found.line,
            ratio,
            lineColor,
            background,
            textRatio: round2(found.textRatio),
            threshold: 3
          }
        }
      })
    );
  }

  if (!applicableCount) return notApplicable;
  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
