'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { shareRepeatedStrings } = require('../scripts/lib/shared-strings.js');

const run = (source) => (0, eval)(source);

test('a string written more than once is written once, and the function returns the same', () => {
  const source =
    '(function(a){switch(a){case"repeated string":return{x:"repeated string","repeated string":1};' +
    'default:return["repeated string".length,"once only here"]}})';
  const shared = shareRepeatedStrings(source);
  assert.equal(
    shared.split('"repeated string"').length - 1,
    2,
    'in the table, and as a property name'
  );
  assert.match(shared, /^\(function\(a\)\{const \$s=\[/);
  assert.ok(shared.endsWith('})'));
  for (const arg of ['repeated string', 'other']) {
    assert.deepEqual(run(shared)(arg), run(source)(arg));
  }
});

test('directives, property names, short strings and parameter defaults stay as written', () => {
  const withDefaults = '(function(a="a default value",b="a default value"){return[a,b]})';
  assert.equal(shareRepeatedStrings(withDefaults), withDefaults);
  const source =
    '(function(){"a directive here";"a directive here";' +
    'return[{"a long property name":1,"a long property name ":2},"short","short"]})';
  assert.equal(shareRepeatedStrings(source), source);
});

test('the table name is one the source does not use', () => {
  const source =
    '(function(){const $s="taken name";return["the same string","the same string",$s]})';
  const shared = shareRepeatedStrings(source);
  assert.match(shared, /^\(function\(\)\{const \$s1=\[/);
  assert.deepEqual(run(shared)(), run(source)());
});

test('anything but one parenthesized function expression is refused', () => {
  for (const source of ['function f(){}', '(()=>1)', '(function(){})()', '(function(){});1']) {
    assert.throws(() => shareRepeatedStrings(source), /one parenthesized function/, source);
  }
});
