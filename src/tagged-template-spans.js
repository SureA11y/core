'use strict';

// Where a tagged template's literal text is in JavaScript source, as
// [start, end) offsets, found by a lexer that knows only strings, comments,
// regular expressions and templates; null where it can't follow the source.
// packScript escapes non-ASCII everywhere else, where the value can't change.

// Keywords after which an expression starts: `/` there begins a regular
// expression, and a template is not tagged.
const BEFORE_EXPRESSION = new Set([
  'return',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'throw',
  'case',
  'do',
  'else',
  'yield',
  'await',
  'extends'
]);
const NAME_CHAR = /[\w$\\\u0080-￿]/;

function taggedTemplateSpans(src) {
  const spans = [];
  // Open template substitutions: whether the template is tagged, and the
  // depth of braces opened inside the substitution.
  const frames = [];
  let prev = null;
  let i = 0;
  const n = src.length;

  const expressionNext = () =>
    !prev ||
    (prev.type === 'name' && BEFORE_EXPRESSION.has(prev.value)) ||
    (prev.type === 'punc' && !/^(\)|\]|\}|\+\+|--)$/.test(prev.value));

  // Reads template text from i (just past "`" or "}") to its end: past the
  // closing "`", or past "${" with a frame pushed. False if unterminated.
  const templateText = (tagged) => {
    const start = i;
    while (i < n) {
      const c = src[i];
      if (c === '\\') {
        i += 2;
      } else if (c === '`') {
        if (tagged) spans.push([start, i]);
        i++;
        prev = { type: 'tpl' };
        return true;
      } else if (c === '$' && src[i + 1] === '{') {
        if (tagged) spans.push([start, i]);
        i += 2;
        frames.push({ tagged, depth: 0 });
        prev = { type: 'punc', value: '${' };
        return true;
      } else {
        i++;
      }
    }
    return false;
  };

  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n' && src[i] !== '\r') i++;
    } else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end === -1) return null;
      i = end + 2;
    } else if (c === '"' || c === "'") {
      i++;
      while (i < n && src[i] !== c) {
        if (src[i] === '\\') i++;
        else if (src[i] === '\n' || src[i] === '\r') return null;
        i++;
      }
      if (i >= n) return null;
      i++;
      prev = { type: 'str' };
    } else if (c === '`') {
      const tagged =
        !!prev &&
        ((prev.type === 'name' && !BEFORE_EXPRESSION.has(prev.value)) ||
          prev.type === 'tpl' ||
          (prev.type === 'punc' && /^(\)|\]|\})$/.test(prev.value)));
      i++;
      if (!templateText(tagged)) return null;
    } else if (c === '/' && expressionNext()) {
      // A regular expression: "/" inside a class doesn't end it.
      i++;
      let inClass = false;
      for (;;) {
        if (i >= n || src[i] === '\n' || src[i] === '\r') return null;
        const r = src[i];
        if (r === '\\') i++;
        else if (r === '[') inClass = true;
        else if (r === ']') inClass = false;
        else if (r === '/' && !inClass) break;
        i++;
      }
      i++;
      while (i < n && /[a-z]/i.test(src[i])) i++;
      prev = { type: 'regex' };
    } else if (NAME_CHAR.test(c)) {
      const start = i;
      while (i < n && NAME_CHAR.test(src[i])) i += src[i] === '\\' ? 2 : 1;
      const value = src.slice(start, i);
      prev = /^\d/.test(value) ? { type: 'num' } : { type: 'name', value };
    } else if (c === '{') {
      if (frames.length) frames[frames.length - 1].depth++;
      i++;
      prev = { type: 'punc', value: '{' };
    } else if (c === '}') {
      const top = frames[frames.length - 1];
      i++;
      if (top && top.depth === 0) {
        frames.pop();
        if (!templateText(top.tagged)) return null;
      } else {
        if (top) top.depth--;
        prev = { type: 'punc', value: '}' };
      }
    } else if ((c === '+' || c === '-') && src[i + 1] === c) {
      i += 2;
      prev = { type: 'punc', value: c + c };
    } else {
      i++;
      prev = { type: 'punc', value: c };
    }
  }
  return frames.length ? null : spans;
}

module.exports = { taggedTemplateSpans };
