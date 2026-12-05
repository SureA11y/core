'use strict';

// Every path in a value whose value is undefined, as `a.b[0].c`.
function undefinedPaths(value, at = 'result', seen = new Set(), out = []) {
  if (value === null || typeof value !== 'object' || seen.has(value)) return out;
  seen.add(value);
  for (const key of Object.keys(value)) {
    const path = Array.isArray(value) ? `${at}[${key}]` : `${at}.${key}`;
    if (value[key] === undefined) out.push(path);
    else undefinedPaths(value[key], path, seen, out);
  }
  return out;
}

module.exports = { undefinedPaths };
