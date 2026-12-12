'use strict';

// Preloaded by `run-tests.js --jsdom=29`: every require of jsdom, from the
// tests and from the engine's own testing helpers, loads jsdom 29 instead,
// so the emulation is tested on the version before jsdom computed styles
// as a browser does.
const Module = require('node:module');

const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === 'jsdom' || request.startsWith('jsdom/')) {
    request = 'jsdom-29' + request.slice('jsdom'.length);
  }
  return resolve.call(this, request, ...rest);
};
