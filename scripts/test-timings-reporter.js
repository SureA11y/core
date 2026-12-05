'use strict';

// A node:test reporter that writes each test file's time, in milliseconds, as
// one JSON object keyed by file. scripts/run-tests.js --record-timings uses it.
// The per-file summary is keyed by the file that ran, where a test's own
// events name the file that called test(), a helper for some.

module.exports = async function* timingsReporter(source) {
  const byFile = {};
  for await (const event of source) {
    if (event.type === 'test:summary' && event.data.file) {
      byFile[event.data.file] = event.data.duration_ms;
    }
  }
  yield JSON.stringify(byFile);
};
