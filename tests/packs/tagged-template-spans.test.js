'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const acorn = require('acorn');

const { taggedTemplateSpans } = require('../../src/tagged-template-spans.js');

const texts = (src) => (taggedTemplateSpans(src) || []).map(([a, b]) => src.slice(a, b));

test('finds the literal text of tagged templates only', () => {
  assert.deepEqual(texts('String.raw`a${x}b`'), ['a', 'b']);
  assert.deepEqual(texts('tag`x`; f()`y`; a[0]`z`'), ['x', 'y', 'z']);
  assert.deepEqual(texts('const s = `é`; return `ü`; x = typeof `a`'), []);
  assert.deepEqual(texts('tag`a${`inner ${tag2`deep`}`}b`'), ['a', 'deep', 'b']);
  assert.deepEqual(texts('const o = { a: 1 }; tag`${{ k: 1 }.k}x`'), ['', 'x']);
});

test('strings, comments and regular expressions hide backticks', () => {
  assert.deepEqual(texts("const a = '`'; // tag`x`\n/* t`y` */ b = /`[/`]/g; c = a / 2 / tag`z`"), [
    'z'
  ]);
  assert.deepEqual(texts('x = a++ / 2; y = tag`k`'), ['k']);
});

test('gives up on source it cannot follow', () => {
  assert.equal(taggedTemplateSpans('tag`never closed'), null);
  assert.equal(taggedTemplateSpans("'open string"), null);
  assert.equal(taggedTemplateSpans('/* open comment'), null);
});

test('agrees with a JavaScript parser on core and its tests', () => {
  const root = path.join(__dirname, '..', '..');
  const files = ['src', 'scripts', 'tests', 'profiles'].flatMap((dir) =>
    fs
      .readdirSync(path.join(root, dir), { recursive: true })
      .filter((f) => f.endsWith('.js'))
      .map((f) => path.join(root, dir, f))
  );
  const differ = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    let ast;
    try {
      ast = acorn.parse(src, {
        ecmaVersion: 'latest',
        allowHashBang: true,
        allowReturnOutsideFunction: true,
        allowAwaitOutsideFunction: true
      });
    } catch {
      continue;
    }
    const want = [];
    const visit = (node) => {
      if (!node || typeof node.type !== 'string') return;
      if (node.type === 'TaggedTemplateExpression')
        for (const q of node.quasi.quasis) want.push(`${q.start}:${q.end}`);
      for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(visit);
        else if (value && typeof value.type === 'string') visit(value);
      }
    };
    visit(ast);
    const got = taggedTemplateSpans(src);
    if (!got || got.map(([a, b]) => `${a}:${b}`).join() !== want.join())
      differ.push(path.relative(root, file));
  }
  assert.deepEqual(differ, []);
});
