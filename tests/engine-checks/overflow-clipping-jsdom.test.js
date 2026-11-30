'use strict';

/**
 * What overflow clips, without layout (jsdom). jsdom's computed display
 * leaves an inline element inline where a browser makes it a block: as a
 * flex or grid item, or when absolutely positioned or floated. Such a box
 * clips its overflow, as in a browser, though jsdom reads it as inline.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { runa11yCoreOnHtml } = require('../helpers/runDomRulesOnHtml.js');

const outcome = (html, ruleId) => {
  const result = runa11yCoreOnHtml(`<!doctype html><html lang="en"><body>${html}</body></html>`, {
    runOnly: [ruleId]
  });
  return result.checksResults.find((c) => c.ruleId === ruleId).outcome;
};

const CASES = [
  [
    'css-hidden-focus',
    'a flex item of no width that hides its overflow hides its link',
    '<div style="display:flex"><a href="#a" style="width:0;overflow:hidden">Link</a></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a flex item of no width that hides its overflow hides the link in it',
    '<div style="display:flex"><span style="width:0;overflow:hidden"><a href="#a">Link</a></span></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a grid item of no height that hides its overflow hides its link',
    '<div style="display:grid"><a href="#a" style="height:0;overflow:hidden">Link</a></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'a flex item under display: contents is still a flex item',
    '<div style="display:flex"><div style="display:contents"><a href="#a" style="width:0;overflow:hidden">Link</a></div></div>',
    'cantTell'
  ],
  [
    'css-hidden-focus',
    'an inline span of no width clips none of its link',
    '<p><span style="width:0;overflow:hidden"><a href="#a">Link</a></span></p>',
    'notApplicable'
  ],
  [
    'p-as-heading',
    'a 1px flex item that hides its overflow hides a bold paragraph in it',
    '<div style="display:flex"><span style="width:1px;height:1px;overflow:hidden"><p style="font-weight:bold;font-size:22px">Opening hours</p></span></div><p>Body text that follows the line.</p>',
    'notApplicable'
  ]
];

for (const [ruleId, description, html, expected] of CASES) {
  test(`${ruleId}: ${description}`, () => {
    assert.equal(outcome(html, ruleId), expected);
  });
}
