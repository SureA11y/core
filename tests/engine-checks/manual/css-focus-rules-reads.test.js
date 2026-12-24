'use strict';

// css-focus-indicator-suppressed and css-hidden-focus read a style rule's
// declarations only where they can count: counted, not timed.

const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const { runa11yCoreOnDom } = require('../../../src/testing.js');

const page = (rules) =>
  `<!doctype html><html lang="en"><head><title>t</title><style>
  a:focus { outline: none }
  .skip { position: absolute; left: -9999px }
  .skip:focus { left: 0 }
  ${Array.from({ length: rules }, (_, i) => `.u${i} { color: red; font-size: 1${i % 9}px }`).join('\n')}
  </style></head><body><main><a class="skip" href="#x">Skip</a><p id="x">Text</p></main></body></html>`;

// How often `property`, which no rule on the page declares, is asked for.
function propertyReads(ruleId, property, rules) {
  const dom = new JSDOM(page(rules));
  const probe = dom.window.document.styleSheets[0].cssRules[0].style;
  let proto = Object.getPrototypeOf(probe);
  while (!Object.prototype.hasOwnProperty.call(proto, 'getPropertyValue'))
    proto = Object.getPrototypeOf(proto);
  const read = proto.getPropertyValue;
  let reads = 0;
  proto.getPropertyValue = function (name) {
    if (name === property) reads++;
    return read.call(this, name);
  };
  try {
    runa11yCoreOnDom(dom, { runOnly: [ruleId], entryPointParity: false });
  } finally {
    proto.getPropertyValue = read;
  }
  return reads;
}

for (const [ruleId, property] of [
  ['css-focus-indicator-suppressed', 'box-shadow'],
  ['css-hidden-focus', 'text-indent']
]) {
  test(`${ruleId} reads ${property} only from rules it can count for`, () => {
    const few = propertyReads(ruleId, property, 20);
    assert.ok(few > 0, 'the focus rules are read');
    assert.equal(propertyReads(ruleId, property, 200), few);
  });
}
