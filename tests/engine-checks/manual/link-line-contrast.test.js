'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runa11yCoreOnHtml } = require('../../helpers/runDomRulesOnHtml.js');
const { questionGroups } = require('../../../src/index.js');

const RULE_ID = 'link-line-contrast';

const page = (link, { color = '#111', background = '#fff', around = true } = {}) =>
  `<!doctype html><html lang="en"><head><title>t</title></head><body style="background:${background};color:${color}"><p>${around ? 'Read ' : ''}${link}${around ? ' before you order.' : ''}</p></body></html>`;
const link = (style, text = 'the terms') =>
  `<a id="a" href="/terms" style="color:#111;${style}">${text}</a>`;
const GREY = 'text-decoration-line:underline;text-decoration-color:#ccc';

function scan(html) {
  const result = runa11yCoreOnHtml(html, { runOnly: [RULE_ID] });
  return { result, check: result.checksResults.find((r) => r.ruleId === RULE_ID) };
}

for (const [name, html, line, ratio] of [
  ['an underline', page(link(GREY)), 'underline', 1.6],
  ['a border', page(link('text-decoration:none;border-bottom:1px solid #9999cc')), 'border', 2.69],
  [
    'the underline of the failing example of Understanding 1.4.11',
    page(link('color:#fff;text-decoration-line:underline;text-decoration-color:#b1262b'), {
      color: '#fff',
      background: '#0d0f13'
    }),
    'underline',
    null
  ]
]) {
  test(`${RULE_ID}: cantTell, leaning fail, on ${name} under 3:1`, () => {
    const { check } = scan(html);
    assert.equal(check.outcome, 'cantTell');
    assert.equal(check.occurrences.length, 1);
    const [found] = check.occurrences;
    assert.equal(found.lean.toward, 'fail');
    assert.equal(found.data.details.reasonCode, 'LINK_LINE_BELOW_THRESHOLD');
    assert.equal(found.data.details.line, line);
    assert.ok(found.data.details.ratio < 3);
    if (ratio) assert.equal(found.data.details.ratio, ratio);
  });
}

test(`${RULE_ID}: pass where the line reaches 3:1, or a second one does`, () => {
  const one = page(link('text-decoration-line:underline;text-decoration-color:#767676'));
  const two = page(link(`${GREY};border-bottom:1px solid #767676`));
  for (const html of [one, two]) assert.equal(scan(html).check.outcome, 'pass');
});

for (const [name, html] of [
  ['the line is in the color of the text', page(link('text-decoration:underline'))],
  [
    'a faint border joins an underline in the color of the text',
    page(link('border-bottom:1px solid #ccc'))
  ],
  ['the link is bold', page(link(`${GREY};font-weight:700`))],
  ['the link is italic', page(link(`${GREY};font-style:italic`))],
  ['the text of the link is at 3:1 from the text around it', page(link(`${GREY};color:#4d7fff`))],
  ['the link has a background', page(link(`${GREY};background:#eee`))],
  ['the link holds an icon', page(link(GREY, 'the terms <svg width="9" height="9"></svg>'))],
  ['no text is around the link', page(link(GREY), { around: false })],
  [
    'the line has the color behind it',
    page(link('text-decoration:none;border-bottom:1px solid #fff'))
  ],
  [
    'the background is an image',
    `<div style="background:url(x.png)">${page(link(GREY))}</div>`.replace(
      '<p>',
      '<p style="background:url(x.png)">'
    )
  ]
]) {
  test(`${RULE_ID}: notApplicable when ${name}`, () => {
    assert.equal(scan(html).check.outcome, 'notApplicable');
  });
}

test(`${RULE_ID}: links whose line has the same colors ask one question`, () => {
  const html = page(`${link(GREY)} and ${link(GREY, 'the prices').replace('id="a"', 'id="b"')}`);
  const { result, check } = scan(html);
  assert.equal(check.occurrences.length, 2);
  assert.equal(questionGroups(result).filter((q) => q.ruleId === RULE_ID).length, 1);
});
