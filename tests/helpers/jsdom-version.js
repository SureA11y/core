'use strict';

// The major version of the jsdom the tests run on. From 31, jsdom computes
// var(), em, calc() and flex blockification as a browser does, where 29
// leaves them to the engine's emulation.
const JSDOM_MAJOR = Number(require('jsdom/package.json').version.split('.')[0]);

module.exports = { JSDOM_MAJOR, COMPUTES_LIKE_BROWSER: JSDOM_MAJOR >= 31 };
