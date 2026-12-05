'use strict';

// Minified source as ASCII only: a driver carries a string with one non-ASCII
// character as two bytes a character.

const acorn = require('acorn');

function isAscii(text) {
  return !/[\u0080-￿]/.test(text);
}

const toUnicodeEscapes = (text) =>
  text.replace(/[\u0080-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// esbuild's ascii charset escapes strings but leaves regular expression
// literals as written. In a pattern, \uXXXX matches what the character does,
// a surrogate pair included, with or without the u flag. Non-ASCII anywhere
// else (a String.raw template) can't be escaped without changing its value.
function escapeRegExpLiterals(code) {
  let out = '';
  let last = 0;
  for (const token of acorn.tokenizer(code, { ecmaVersion: 'latest' })) {
    const text = code.slice(token.start, token.end);
    if (isAscii(text)) continue;
    if (token.type !== acorn.tokTypes.regexp) {
      throw new Error(`non-ASCII outside a regular expression: ${text.slice(0, 80)}`);
    }
    out += code.slice(last, token.start) + toUnicodeEscapes(text);
    last = token.end;
  }
  return out + code.slice(last);
}

module.exports = { isAscii, escapeRegExpLiterals };
