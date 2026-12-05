'use strict';

// The in-page engine for a driver to send to a page: runa11yCoreInPage,
// minified and ASCII only, English built in, other locales on demand.
const built = require('./in-page-engine/engine.js');

// The locale whose dictionary a scan in `locale` reads besides English, as
// the engine matches it: exact, then ignoring case, then the base language.
function builtInLocaleFor(locale) {
  if (typeof locale !== 'string') return null;
  const requested = locale.trim();
  if (!requested) return null;
  const find = (code) =>
    built.locales.find((l) => l === code) ||
    built.locales.find((l) => l.toLowerCase() === code.toLowerCase()) ||
    null;
  const found = find(requested) || find(requested.split('-')[0]);
  return found && found !== 'en' ? found : null;
}

const inPageEngine = {
  id: built.id,
  source() {
    return built.source;
  },
  localeSource(locale) {
    const found = builtInLocaleFor(locale);
    return found ? built.load[found]() : null;
  }
};

module.exports = { inPageEngine };
