'use strict';

// The engine source with each string literal it repeats written once: a
// driver sends the engine to every document it scans, so its length is most
// of what a first scan costs. Strings are values, so reading one from a table
// scans the same.

const acorn = require('acorn');

// Shorter strings save less than the table index costs.
const MIN_LENGTH = 10;

function stringLiterals(ast) {
  const found = [];
  const visit = (node, parent, field) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'Literal' && typeof node.value === 'string') {
      // A property name and a directive must stay literals.
      const isName =
        parent &&
        (parent.type === 'Property' ||
          parent.type === 'MethodDefinition' ||
          parent.type === 'PropertyDefinition') &&
        field === 'key' &&
        !parent.computed;
      const isDirective =
        parent && parent.type === 'ExpressionStatement' && typeof parent.directive === 'string';
      if (!isName && !isDirective) found.push(node);
      return;
    }
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (Array.isArray(value)) for (const child of value) visit(child, node, key);
      else if (value && typeof value.type === 'string') visit(value, node, key);
    }
  };
  visit(ast, null, null);
  return found;
}

// A name the source does not use anywhere, so no scope in it can shadow it.
function unusedName(source) {
  const used = new Set();
  for (const token of acorn.tokenizer(source, { ecmaVersion: 'latest' })) {
    if (token.type === acorn.tokTypes.name) used.add(token.value);
  }
  for (let i = 0; ; i++) {
    const name = '$s' + (i ? i.toString(36) : '');
    if (!used.has(name)) return name;
  }
}

/**
 * `source` is one parenthesized function expression; so is the result, which
 * evaluates to a function that scans the same. The table is the function's
 * first statement, so the source keeps the shape V8 compiles in one pass.
 */
function shareRepeatedStrings(source) {
  const ast = acorn.parse(source, { ecmaVersion: 'latest' });
  const statement = ast.body.length === 1 ? ast.body[0] : null;
  const fn = statement && statement.type === 'ExpressionStatement' ? statement.expression : null;
  if (!fn || fn.type !== 'FunctionExpression' || fn.start !== 1 || fn.end !== source.length - 1) {
    throw new Error(
      'shareRepeatedStrings: the source is not one parenthesized function expression'
    );
  }
  // After any directive, which must open the body.
  const firstStatement = fn.body.body.find((s) => typeof s.directive !== 'string');
  const tableAt = firstStatement ? firstStatement.start : fn.body.end - 1;
  // Only the body: a parameter's default runs before the table is made.
  const byText = new Map();
  for (const node of stringLiterals(fn.body)) {
    const text = source.slice(node.start, node.end);
    if (text.length < MIN_LENGTH) continue;
    if (!byText.has(text)) byText.set(text, []);
    byText.get(text).push(node);
  }
  const shared = [...byText.entries()]
    .filter(([, nodes]) => nodes.length > 1)
    .sort((a, b) => b[1].length * b[0].length - a[1].length * a[0].length);
  if (!shared.length) return source;
  const name = unusedName(source);
  const edits = [];
  shared.forEach(([, nodes], index) => {
    for (const node of nodes) {
      // Minified code runs a keyword into a string (case"x"): keep them apart.
      const glued = node.start > 0 && /[\w$]/.test(source[node.start - 1]);
      edits.push({
        start: node.start,
        end: node.end,
        text: `${glued ? ' ' : ''}${name}[${index}]`
      });
    }
  });
  const table = 'const ' + name + '=[' + shared.map(([text]) => text).join(',') + '];';
  edits.push({ start: tableAt, end: tableAt, text: table });
  edits.sort((a, b) => a.start - b.start || (a.end === a.start ? -1 : 1));
  let out = '';
  let last = 0;
  for (const edit of edits) {
    out += source.slice(last, edit.start) + edit.text;
    last = edit.end;
  }
  out += source.slice(last);
  return out;
}

module.exports = { shareRepeatedStrings };
