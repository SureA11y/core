'use strict';

/**
 * Build the generated core (src/core.js) from rule modules under src/checks
 * and under each profile's rules folder (scripts/lib/rule-dirs.js).
 *
 * IMPORTANT DESIGN GOAL:
 * - The exported `runa11yCoreInPage` MUST be self-contained (no free vars),
 *   because consumers execute it via `page.evaluate(runa11yCoreInPage, ...)`.
 *
 * Non-public engine: we DO NOT preserve legacy/back-compat paths here.
 *
 * Supported rule module shape (only):
 *   module.exports = {
 *     id: 'myRule',
 *     meta: { ... },
 *     runInPage(ctx) { ... },
 *     applicability?(ctx) { return boolean | { applicable:boolean, reason?:string } }
 *   }
 *
 * * runOnly supports (legacy + extended):
 *  * - legacy reference-engine-like: { type:'tag', values:[...] }
 *  * - { includeMode?: 'and'|'or' }
 *  * - { tags?: string[] }                 (include tags)
 *  * - { excludeTags?: string[] }
 *  * - { includeRuleIds?: string[] }       (can include composite ids)
 *  * - { excludeRuleIds?: string[] }       (can exclude composite ids)
 *  * - { includeTestIds?: string[] }       (atomic test ids)
 *  * - { excludeTestIds?: string[] }
 */

const fs = require('fs');
const path = require('path');

const { POLICY_CONTRACTS } = require('../src/policy/contracts');
const { resolvePolicy } = require('../src/policy/resolvePolicy');
const {
  normalizeSelectorList,
  describeOptionValue,
  resolveContextRoots,
  createDomHelpers
} = require('../src/core/dom-helpers');
const {
  isIsoDateTime,
  closestOptionKey,
  engineOptionSpec,
  checkEngineOptions,
  enforceEngineOptions,
  strictOf,
  switchOf,
  ownOptions,
  plainOptions
} = require('../src/core/engine-options');
const {
  isThenable,
  assertPageBuiltins,
  assertArrayFromFor,
  resolveCustomRules,
  runCore,
  runCoreSettled,
  setOwnKey,
  ownKeyOf,
  settleAnimations,
  holdPageColors,
  layOutSkippedContent,
  rollupCompositeResults,
  noteEmptySelection,
  rollupMembers,
  normalizeWcagLevel,
  normalizeWcagVersion,
  targetWcagVersionOf,
  targetWcagLevelOf,
  warnIgnoredWcagTarget,
  readRenderingEnvironment,
  unknownOptInRulesMessage,
  unknownMappingsMessage,
  readRuleSettings,
  unknownRuleSettingsMessage,
  invalidExcludeSelectors,
  invalidExcludeSelectorsMessage,
  rootCanvasFallbackIsOpaque,
  rootCanvasFallbackMessage
} = require('../src/core/dom-runner');
const {
  profileNamesOf,
  profileOptionsOf,
  mayBeSkippedPackProfile,
  runProfiles,
  runProfilesUncapped,
  capOccurrences,
  withOwnVerdicts,
  lowerAscii,
  ownField,
  policyAllowsFail,
  capToPolicy,
  mergeProfileResults,
  noteProfileNotApplied
} = require('../src/core/multi-profile');
const {
  createSafeDom,
  SAFE_DOM_GETTERS,
  SAFE_DOM_METHODS,
  SAFE_DOM_OTHER_NAMES
} = require('../src/core/safe-dom');
const { createContrastHelpers } = require('../src/core/contrast-helpers');
const { readInternalsHook } = require('../src/core/internals-hook');
const { readListenerHook } = require('../src/core/listener-hook');
const { readLiveRegionHook, selectAnnouncements } = require('../src/core/live-region-hook');
const { createAriaHelpers } = require('../src/core/aria-helpers');
const { normalizeRuleMeta } = require('../src/core/rule-meta');
const { NORMATIVE_STANDARDS, createRegistry } = require('../src/coverage/standards');
const {
  WCAG_PROFILE_TAGS,
  DEPRECATED_PROFILES,
  prepareStandards,
  prepareRules,
  prepareComposites,
  prepareProfiles,
  catalogHelpUrl,
  catalogData,
  optInOwnership,
  toCheckDefs,
  validateCompositeMembers
} = require('../src/core/prepare-catalog');
const {
  UNCERTAINTY_CODE_VALUES,
  isUncertaintyCode,
  normalizeUncertainty
} = require('../src/core/uncertainty');
const { LEAN_DIRECTIONS, SIGNAL_NAME, signalValue, normalizeLean } = require('../src/core/lean');
// How often each lean agreed with the ACT test cases (scripts/measure-leans.js),
// embedded below as LEAN_MEASURES. Absent before a first measurement. A lean
// carries its counts only from minCases cases up: fewer say too little.
const LEAN_MEASURES = (() => {
  try {
    const { corpus, coreVersion, minCases, leans } = require('./data/lean-measures.json');
    return {
      corpus,
      coreVersion,
      minCases: Number.isInteger(minCases) && minCases > 0 ? minCases : 5,
      leans: leans || {}
    };
  } catch {
    return { corpus: null, coreVersion: null, minCases: 5, leans: {} };
  }
})();
const { resolveMargin, getMargins } = require('../src/core/margin');
const { formatLocaleDecimal, localizeNumberParams } = require('../src/core/number-format');
const {
  FRAME_RPC_CHANNEL,
  getFrameRpcRegistry,
  installFrameRpcListener,
  nextFrameRpcRequestId,
  pingFrame,
  sendFrameRunCommand,
  enableFrameRpcResponder
} = require('../src/core/frame-messaging');
const {
  findChildFrameElements,
  engineOptionsForFrames,
  isFrameShown,
  isFrameExcluded,
  isFrameAriaHidden,
  isFrameInert,
  isFrameBehindModal,
  frameAncestors,
  getFrameElementSelector,
  describeFrameElement,
  getFrameElementUrl,
  frameTimeBudgetOf,
  frameOptionOf,
  budgetedOptions,
  withScanBudget,
  scanAcrossFrames,
  runa11yCoreAcrossFrames,
  a11yCoreEnableFrameResponder
} = require('../src/core/frame-scan');
const { waitForPageReady } = require('../src/core/page-ready');
const { preloadStyleSheets } = require('../src/core/stylesheet-preload');
const { ruleDirs, CORE_RULES_DIR } = require('./lib/rule-dirs');
const { loadDictionaries, keysLeftOut } = require('./lib/dictionaries');

const ENGINE_TAG = 'a11ycore';
const SCHEMA_VERSION = '1.0.0';
// The package version, baked in at build time so a result says which release
// produced it (engine.version). A version bump needs a rebuild; a test checks
// the two agree.
const ENGINE_VERSION = require('../package.json').version;

// A rule's help link (catalogHelpUrl in src/core/prepare-catalog.js), at this
// version's release tag.
const helpUrlOf = (ruleId, meta) => catalogHelpUrl(ruleId, meta, ENGINE_VERSION);
const { WCAG_CRITERIA, wcagLinks, wcagTitle } = require('../src/coverage/wcag-criteria');
const {
  COMPLETE_APPLICABILITY,
  COMPLETE_CHECK
} = require('../src/coverage/complete-applicability');

// The built-in registry (src/coverage/standards.js) and its tables, emitted
// into the generated core: the standards engineOptions.mappings can switch on,
// and the conformance profiles they bring. See resolveMappingSelection and
// CONFORMANCE_PROFILES there.
const REGISTRY = createRegistry(NORMATIVE_STANDARDS);
const STANDARDS = prepareStandards(REGISTRY, { where: '[build-core]' });
// Each criterion's level in WCAG 2.0, 2.1 and 2.2, null where that version
// does not have it, which also says when it was added and removed.
const WCAG_LEVELS_BY_SC = Object.fromEntries(
  WCAG_CRITERIA.map((c) => [c.sc, ['2.0', '2.1', '2.2'].map((v) => c.levels[v] || null)])
);
// The WCAG entry a custom rule's meta.wcagSc stands for, in the latest
// version that has the criterion, as a built-in rule states it: version,
// title, level and links.
const WCAG_MAPPING_BY_SC = Object.fromEntries(
  WCAG_CRITERIA.map((c) => {
    const version = c.levels['2.2'] ? '2.2' : c.levels['2.1'] ? '2.1' : '2.0';
    const links = wcagLinks(c.sc, version) || {};
    return [
      c.sc,
      {
        version,
        title: wcagTitle(c.sc, version),
        conformanceLevel: c.levels[version],
        ...(links.url ? { url: links.url, understandingUrl: links.understandingUrl } : {})
      }
    ];
  })
);

const ROOT_DIR = path.join(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const RULES_DIRS = ruleDirs();
const OUTPUT_FILE = path.join(SRC_DIR, 'core.js');

const CATALOGS_DIR = path.join(SRC_DIR, 'catalogs');
const COMPOSITE_RULES_FILE = path.join(CATALOGS_DIR, 'composites.wcag.js');

function loadCompositeRulesCatalog() {
  if (!fs.existsSync(COMPOSITE_RULES_FILE)) return [];

  const raw = require(COMPOSITE_RULES_FILE);

  if (!Array.isArray(raw)) {
    throw new Error(
      `[build-core] ${path.relative(ROOT_DIR, COMPOSITE_RULES_FILE)} must export an array`
    );
  }

  return prepareComposites(raw, { registry: REGISTRY, where: '[build-core]' });
}

// Core's dictionaries and each profile's, merged per locale
// (scripts/lib/dictionaries.js). A key two of them define fails the build.
function loadAllTranslations() {
  return loadDictionaries();
}

// The keys each locale leaves out by a folder's choice, as the generated code
// reads them: { locale: { key: true } }.
function leftOutMap(leftOut) {
  const out = {};
  for (const [locale, keys] of Object.entries(leftOut || {})) {
    out[locale] = Object.fromEntries(keys.map((k) => [k, true]));
  }
  return out;
}

function isRuleFileName(fullPath) {
  const base = path.basename(fullPath);

  // Exclude ONLY a rules folder's top-level index (src/checks/index.*),
  // but allow nested index.js (e.g. src/checks/manual-review/index.js)
  const isTopLevelIndex =
    RULES_DIRS.includes(path.dirname(fullPath)) &&
    (base === 'index.js' || base === 'index.cjs' || base === 'index.mjs');

  if (isTopLevelIndex) return false;

  if (base.endsWith('.test.js') || base.endsWith('.test.cjs') || base.endsWith('.test.mjs'))
    return false;

  return base.endsWith('.js') || base.endsWith('.cjs');
}

function listRuleFilesRecursive(dirAbs) {
  if (!fs.existsSync(dirAbs)) return [];
  const out = [];
  const entries = fs.readdirSync(dirAbs, { withFileTypes: true });

  for (const ent of entries) {
    const full = path.join(dirAbs, ent.name);
    if (ent.isDirectory()) out.push(...listRuleFilesRecursive(full));
    else if (ent.isFile() && isRuleFileName(full)) out.push(full);
  }

  return out;
}

function safeRequire(file) {
  try {
    return require(file);
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    e.message = `Failed to require rule module: ${file}\n${e.message}`;
    throw e;
  }
}

function inlineConstFunction(name, fn) {
  if (typeof fn !== 'function') throw new Error(`${name} must be a function`);
  const src = fn.toString();
  if (!src.includes('{') || src.includes('[native code]')) {
    throw new Error(`${name} is not serializable to source`);
  }
  return `const ${name} = (${src});`;
}

// Emitted into the driver build's runner: a dictionary sent with the scan
// joins the built-in ones, copied, in the order a full build keeps them.
function loadedLocaleSource(loadableLocales) {
  return `
  if (
    builtInLocale &&
    typeof builtInLocale === 'object' &&
    typeof builtInLocale.locale === 'string' &&
    builtInLocale.messages &&
    typeof builtInLocale.messages === 'object' &&
    !Array.isArray(builtInLocale.messages)
  ) {
    const order = ${jsStringify(loadableLocales)};
    const builtIn = BUILT_IN_CATALOG.i18n;
    if (order.indexOf(builtInLocale.locale) !== -1 && !Object.prototype.hasOwnProperty.call(builtIn, builtInLocale.locale)) {
      const i18n = {};
      for (const locale of order) {
        if (Object.prototype.hasOwnProperty.call(builtIn, locale)) i18n[locale] = builtIn[locale];
        else if (locale === builtInLocale.locale) i18n[locale] = Object.assign({}, builtInLocale.messages);
      }
      BUILT_IN_CATALOG.i18n = i18n;
    }
  }
`;
}

function unwrapModule(mod) {
  // Helps with transpiled/ESM-interop outputs that put the object under "default".
  if (mod && typeof mod === 'object' && mod.default && typeof mod.default === 'object') {
    const looksLikeRule =
      typeof mod.id === 'string' || typeof mod.runInPage === 'function'
        ? true
        : typeof mod.default.id === 'string' && typeof mod.default.runInPage === 'function';
    return looksLikeRule && typeof mod.default.id === 'string' ? mod.default : mod;
  }
  return mod;
}

// Every rule module in the given rules folders (core's and each profile's by
// default), as prepareRules takes them: [{ file, mod }].
// core: the rule is core's own, from src/checks, not a profile's.
function ruleModuleEntries(dirs = RULES_DIRS) {
  return dirs.flatMap((dir) =>
    listRuleFilesRecursive(dir).map((file) => ({
      file,
      mod: unwrapModule(safeRequire(file)),
      core: path.resolve(dir) === path.resolve(CORE_RULES_DIR)
    }))
  );
}

// Every rule in the given rules folders, prepared (src/core/prepare-catalog.js).
// A rule id defined twice fails the build, naming both files: the engine would
// otherwise list and run both under one id.
function loadRuleModules(dirs = RULES_DIRS) {
  return prepareRules(ruleModuleEntries(dirs), {
    registry: REGISTRY,
    engineTag: ENGINE_TAG,
    where: '[build-core]',
    describeFile: (file) => path.relative(ROOT_DIR, file)
  });
}

function jsStringify(obj) {
  return JSON.stringify(obj, null, 2);
}

/**
 * Generate src/core.js as a single CommonJS module.
 */
// `loadableLocales` (the driver build, scripts/build-in-page-engine.js): every locale
// in the full build's order. The runner then takes a fifth argument, one
// locale's dictionary, and reads it as if it were built in.
function generateCore(
  mods,
  i18nAll,
  compositeRulesCatalog,
  knownLocalesArg,
  leftOutArg,
  options = {}
) {
  const loadableLocales = options.loadableLocales || null;
  // Defaults to the inlined set; the browser build inlines only en but still
  // passes the full list, so an omitted table reports dictionary-not-loaded
  // rather than pretending the language does not exist.
  const knownLocales = (knownLocalesArg || Object.keys(i18nAll || { en: {} })).slice().sort();

  // Rules a profile runs by id on top of its tags (see mappedRules in the
  // registry), and what each profile with `exclude` leaves out, as rule and
  // rollup ids; unknown names fail the build.
  const profiles = prepareProfiles(mods, compositeRulesCatalog, {
    registry: REGISTRY,
    where: '[build-core]'
  });

  const defs = toCheckDefs(mods, { helpUrl: helpUrlOf });

  // The page's copy leaves out a criterion's English text where the built-in
  // English dictionary holds it under its key: t() reads it from there.
  const enMessages = (i18nAll && i18nAll.en) || {};
  const inPageDefs = defs.map((d) =>
    !Array.isArray(d.severities)
      ? d
      : {
          ...d,
          severities: d.severities.map((g) => {
            const keys = g.i18n || {};
            const out = { ...g };
            if (keys.whenKey && enMessages[keys.whenKey] === g.when) delete out.when;
            if (keys.whyKey && enMessages[keys.whyKey] === g.why) delete out.why;
            return out;
          })
        }
  );

  const COMPOSITE_RULES = Array.isArray(compositeRulesCatalog) ? compositeRulesCatalog : [];

  // The catalog's data besides the rules and rollups: what the shared runtime
  // reads as CATALOG.* (createRuntime in the Node module, and the in-page
  // runner's own copy).
  const data = catalogData({
    standards: STANDARDS,
    profiles,
    optInOwned: optInOwnership(mods, COMPOSITE_RULES, STANDARDS),
    i18n: i18nAll,
    i18nLeftOut: leftOutMap(leftOutArg),
    knownLocales
  });

  // Validate composite checks against the loaded atomic checks (fail fast at build time)
  validateCompositeMembers(defs, COMPOSITE_RULES, { where: '[build-core]' });

  // Node/runtime implementations (require at runtime in Node, used by checks and server-side use).
  // Normalize to a single shape: { run, applicability }
  const implEntries = mods.map((m) => {
    const rel = path.relative(SRC_DIR, m.codeFile || m.file).replace(/\\/g, '/');
    const spec = rel.startsWith('.') ? rel : './' + rel;
    return `  ${jsStringify(m.ruleId)}: { run: require(${jsStringify(spec)}).runInPage, applicability: require(${jsStringify(spec)}).applicability || null }`;
  });

  const specOf = (file) => {
    const rel = path.relative(SRC_DIR, file).replace(/\\/g, '/');
    return rel.startsWith('.') ? rel : './' + rel;
  };
  const ruleModuleSpecs = mods.map((m) => specOf(m.file));

  // In-page implementations (inline function sources; used ONLY by runa11yCoreInPage).
  // Same normalized shape: { run, applicability }
  const implEntriesInPage = mods.map((m) => {
    const app = m.applicabilityFnSource ? `(${m.applicabilityFnSource})` : 'null';
    return `    ${jsStringify(m.ruleId)}: { run: (${m.runFnSource}), applicability: ${app} }`;
  });

  const runnersSharedSource = `
const DEFAULT_POLICY = {
  allowedOutcomes: ['fail', 'pass', 'cantTell', 'notApplicable'],
  allowedConfidence: ['high', 'medium', 'low'],
  coerceManualFailToCantTell: true
};

// Built-in message catalogs (inlined at build time)
const I18N = CATALOG.i18n;

// Per locale, the keys a dictionary folder leaves out by having no file for
// that locale (a profile that does not offer the language): they show in
// English, and do not make the locale's dictionary look incomplete.
const I18N_LEFT_OUT = CATALOG.i18nLeftOut;

// Every locale the project ships, whether or not its table was inlined here.
// Lets an absent dictionary be told apart from a language that does not exist.
const KNOWN_LOCALES = CATALOG.knownLocales;

// A key of an object's own, never one a page's script put on
// Object.prototype (round 12, R12F-1 to R12F-6): the options a result
// echoes, a rule's result and its occurrences are plain objects.
function ownValue(object, key) {
  return object && typeof object === 'object' && Object.prototype.hasOwnProperty.call(object, key)
    ? object[key]
    : undefined;
}

function normalizeLocale(locale) {
  if (typeof locale !== 'string') return 'en';
  const s = locale.trim();
  return s ? s : 'en';
}

// Dictionaries supplied by the caller. This function is serialized into the
// page, so a table that was not compiled in can only arrive as data.
function getSuppliedMessages(engineOptions) {
  const supplied = ownValue(engineOptions, 'messages');
  return (supplied && typeof supplied === 'object' && !Array.isArray(supplied)) ? supplied : null;
}

// Own properties only. A bare lookup would accept inherited names, so
// { locale: 'constructor' } or '__proto__' would resolve to something that is
// not a dictionary and get reported as the locale in use.
function ownDict(table, locale) {
  if (!table || !Object.prototype.hasOwnProperty.call(table, locale)) return null;

  const dict = table[locale];
  return (dict && typeof dict === 'object' && !Array.isArray(dict)) ? dict : null;
}

function lookupDict(locale, engineOptions) {
  return ownDict(getSuppliedMessages(engineOptions), locale) || ownDict(I18N, locale);
}

// Locale codes are case-insensitive, so pt-br has to find pt-BR. Only reached
// when the exact lookup misses, and the tables hold one entry per language.
function matchIgnoringCase(table, locale) {
  if (!table) return null;

  const lower = locale.toLowerCase();
  for (const key in table) {
    if (key.toLowerCase() === lower && ownDict(table, key)) return key;
  }
  return null;
}

// A table's dictionary for a locale its key may write in another case: the
// caller's messages and the built-in tables are matched each on its own, so
// messages: { DE: ... } layers over the built-in de, and locale 'DE' with
// messages: { De: ... } keeps the built-in German under it (round 9, A9-3).
function dictIgnoringCase(table, locale) {
  return ownDict(table, locale) || ownDict(table, matchIgnoringCase(table, locale));
}

function findLocaleKey(locale, engineOptions) {
  if (lookupDict(locale, engineOptions)) return locale;

  return (
    matchIgnoringCase(getSuppliedMessages(engineOptions), locale) ||
    matchIgnoringCase(I18N, locale)
  );
}

// Exact code first, then its primary subtag, so de-DE uses de when no de-DE
// table exists. t() runs this per string, and an exact hit returns before any
// allocation or scan.
function matchLocale(requested, engineOptions) {
  const direct = findLocaleKey(requested, engineOptions);
  if (direct) return direct;

  const primary = requested.split('-')[0];
  return primary.toLowerCase() === requested.toLowerCase()
    ? null
    : findLocaleKey(primary, engineOptions);
}

function getLocaleDict(engineOptions) {
  const requested = normalizeLocale(ownValue(engineOptions, 'locale'));
  const matched = matchLocale(requested, engineOptions);

  return matched
    ? dictIgnoringCase(getSuppliedMessages(engineOptions), matched) || dictIgnoringCase(I18N, matched)
    : (I18N && I18N.en ? I18N.en : {});
}

function ownString(dict, key) {
  if (!dict || !Object.prototype.hasOwnProperty.call(dict, key)) return null;
  return (typeof dict[key] === 'string' && dict[key]) ? dict[key] : null;
}

// The locales a string is looked for in, most specific first: the code
// asked for, then its base language when it carries a subtag. English comes
// after these, in t().
function localeChain(requested) {
  const primary = requested.split('-')[0];
  return primary.toLowerCase() === requested.toLowerCase() ? [requested] : [requested, primary];
}

// One locale's string: the caller's dictionary for it first, then the
// built-in one, each matched without regard to case.
function messageIn(locale, key, engineOptions) {
  return (
    ownString(dictIgnoringCase(getSuppliedMessages(engineOptions), locale), key) ||
    ownString(dictIgnoringCase(I18N, locale), key)
  );
}

// A caller-supplied dictionary layers over the built-in one for the same
// locale rather than replacing it, so overriding one string does not cost the
// caller every other string in that language. A regional code then falls back
// to its base language, string by string: messages: { 'de-AT': { one key } }
// keeps the rest of the German, the caller's de and then the built-in de,
// before English (round 9, A9-4). An exact hit returns before any allocation.
function localeMessage(key, engineOptions) {
  const requested = normalizeLocale(ownValue(engineOptions, 'locale'));
  const direct = messageIn(requested, key, engineOptions);
  if (direct) return direct;

  const chain = localeChain(requested);
  return chain.length > 1 ? messageIn(chain[1], key, engineOptions) : null;
}

function isKnownLocale(locale) {
  if (KNOWN_LOCALES.indexOf(locale) !== -1) return true;

  const primary = locale.split('-')[0].toLowerCase();
  return primary !== locale && KNOWN_LOCALES.indexOf(primary) !== -1;
}

// Reports which dictionary the run actually used, so a locale that fell back
// is visible in the result rather than only in the wording. Shares matchLocale
// with getLocaleDict, so the reported locale and the strings cannot disagree.
function resolveLocale(engineOptions) {
  const requested = normalizeLocale(ownValue(engineOptions, 'locale'));
  const matched = matchLocale(requested, engineOptions);

  if (!matched) {
    return {
      requested: requested,
      resolved: 'en',
      reason: isKnownLocale(requested) ? 'dictionary-not-loaded' : 'unknown-locale'
    };
  }

  const en = (I18N && I18N.en) ? I18N.en : {};
  const dict = lookupDict(matched, engineOptions);

  if (!dict) return { requested: requested, resolved: 'en', reason: 'unknown-locale' };

  if (dict !== en) {
    // Every locale a string can come from before English, as localeMessage
    // looks: a regional dictionary missing a key the base language has is
    // not partial, since that string shows in the language asked for.
    const chain = localeChain(requested);
    const leftOut = {};
    for (const locale of chain) {
      const builtInKey = ownDict(I18N, locale) ? locale : matchIgnoringCase(I18N, locale);
      const own =
        builtInKey && Object.prototype.hasOwnProperty.call(I18N_LEFT_OUT, builtInKey)
          ? I18N_LEFT_OUT[builtInKey]
          : null;
      if (own) Object.assign(leftOut, own);
    }

    for (const key in en) {
      if (leftOut[key] === true) continue;
      const found = chain.some(function (locale) {
        return messageIn(locale, key, engineOptions);
      });
      if (!found) {
        return { requested: requested, resolved: matched, reason: 'partial-dictionary' };
      }
    }
  }

  // Differing only in case is not a fallback -- the caller got the language
  // they asked for.
  return {
    requested: requested,
    resolved: matched,
    reason: matched.toLowerCase() === requested.toLowerCase() ? 'ok' : 'primary-subtag'
  };
}

  function isTruthyMustache(val) {
    if (val === false || val === null || val === undefined) return false;
    if (typeof val === 'number') return val !== 0 && !Number.isNaN(val);
    if (typeof val === 'string') return val.length > 0;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  }

  function renderMustacheLite(template, params) {
    const str = (typeof template === 'string') ? template : '';
    const ctx = (params && typeof params === 'object') ? params : null;
    if (!str || !ctx) return str;

    // Tokenize: {{...}}. A key never contains a brace; leaving braces out of
    // it keeps a long run of them from making the match slow.
    const tagRe = /\\{\\{\\s*([#^/]?)([^{}\\s]+)\\s*\\}\\}/g;

    // We render by building an AST-like stack of frames (small + deterministic).
    const root = { type: 'root', key: null, inverted: false, parts: [] };
    const stack = [root];

    let lastIndex = 0;
    let m;

    while ((m = tagRe.exec(str)) !== null) {
      const before = str.slice(lastIndex, m.index);
      if (before) stack[stack.length - 1].parts.push({ type: 'text', value: before });

      const sigil = m[1];           // '', '#', '^', '/'
      const rawKey = m[2] || '';
      const key = String(rawKey).trim();

      if (!key) {
        // Treat empty tags as literal text (no-throw).
        stack[stack.length - 1].parts.push({ type: 'text', value: m[0] });
        lastIndex = tagRe.lastIndex;
        continue;
      }

      if (sigil === '#') {
        const frame = { type: 'section', key, inverted: false, parts: [] };
        stack[stack.length - 1].parts.push(frame);
        stack.push(frame);
      } else if (sigil === '^') {
        const frame = { type: 'section', key, inverted: true, parts: [] };
        stack[stack.length - 1].parts.push(frame);
        stack.push(frame);
      } else if (sigil === '/') {
        // Close section if it matches; otherwise treat as literal.
        const top = stack[stack.length - 1];
        if (top && top.type === 'section' && top.key === key) {
          stack.pop();
        } else {
          stack[stack.length - 1].parts.push({ type: 'text', value: m[0] });
        }
      } else {
        // Variable
        stack[stack.length - 1].parts.push({ type: 'var', key });
      }

      lastIndex = tagRe.lastIndex;
    }

    // Tail text
    const tail = str.slice(lastIndex);
    if (tail) stack[stack.length - 1].parts.push({ type: 'text', value: tail });

    // If we have unclosed sections, we *don’t throw*; we just render them as literal
    // by flattening them with their original markers removed. (Deterministic.)
    function evalParts(parts) {
      let out = '';
      for (const p of parts) {
        if (!p || typeof p !== 'object') continue;
        if (p.type === 'text') out += p.value || '';
        else if (p.type === 'var') {
          const v = Object.prototype.hasOwnProperty.call(ctx, p.key) ? ctx[p.key] : '';
          out += (v === null || v === undefined) ? '' : String(v);
        } else if (p.type === 'section') {
          const v = Object.prototype.hasOwnProperty.call(ctx, p.key) ? ctx[p.key] : undefined;
          const ok = isTruthyMustache(v);
          const shouldRender = p.inverted ? !ok : ok;
          if (shouldRender) out += evalParts(p.parts || []);
        }
      }
      return out;
    }

    return evalParts(root.parts);
  }

  function applyI18nParams(str, params) {
    return renderMustacheLite(str, params);
  }


function t(key, fallback, params, engineOptions) {
  if (typeof key !== 'string' || !key.trim()) return typeof fallback === 'string' ? fallback : '';

  const v = localeMessage(key, engineOptions);

  // fallback to English if missing in requested locale: the caller's own
  // English (engineOptions.messages.en) first, as for any locale, then the
  // built-in one. Without it, a custom rule's keys given only in English
  // showed empty under another locale.
  const vEn =
    ownString(dictIgnoringCase(getSuppliedMessages(engineOptions), 'en'), key) ||
    ownString(I18N && I18N.en, key);

  const base = v || vEn || (typeof fallback === 'string' ? fallback : '');

  // Decimals read as the language of the text written ("1,36:1" in French):
  // the language of the locale asked for where its string was found, English
  // otherwise. The language, not the region: en-ZA reads English text, so it
  // writes "2.85:1", as the text's own decimals do, and fr-CA "2,85:1". The
  // params themselves keep plain numbers.
  const numberLocale = v
    ? normalizeLocale(ownValue(engineOptions, 'locale')).split('-')[0].toLowerCase()
    : 'en';
  return applyI18nParams(base, localizeNumberParams(params, numberLocale));
}

function resolveRuleDefI18n(def, engineOptions) {
  if (!def || typeof def !== 'object') return def;
  // With no prototype: a field a rule doesn't declare (variant, settings,
  // margin) is never read from Object.prototype.
  const out = Object.assign(Object.create(null), def);
  if (out.i18n && typeof out.i18n === 'object') {
    out.title = t(out.i18n.titleKey, out.title, null, engineOptions);
    out.description = t(out.i18n.descriptionKey, out.description, null, engineOptions);
  }
  return out;
}

const POLICY_CONTRACTS = ${jsStringify(POLICY_CONTRACTS)};

// This is the single source of truth, inlined from src/policy/resolvePolicy.js
${inlineConstFunction('resolvePolicy', resolvePolicy)}

// An option value as text, or '' for one that has none (an object without a
// prototype, a Symbol), which a list then leaves out instead of the scan
// failing on it.
function optionText(value) {
  try {
    return String(value);
  } catch {
    return '';
  }
}

// Rule ids, tags and profile names are matched ignoring case in ASCII only:
// a full Unicode fold reads the Kelvin sign (U+212A) as "k", so
// "linK-name-present" written with it would select link-name-present.
function asciiLowerChar(c) {
  return c.toLowerCase();
}

function parseCommaList(value, { lower = false } = {}) {
  if (value == null) return [];
  // A Set of names is read as the list it holds (by its type tag, so a
  // page's Set read by the bundle in another realm counts too).
  if (typeof value === 'object' && Object.prototype.toString.call(value) === '[object Set]') {
    value = [...value];
  }
  if (Array.isArray(value)) {
    const arr = value.map(optionText).map((s) => s.trim()).filter(Boolean);
    const norm = lower ? arr.map((s) => s.replace(/[A-Z]/g, asciiLowerChar)) : arr.slice();
    // de-dupe while preserving first-seen order (deterministic)
    const seen = new Set();
    const out = [];
    for (const v of norm) {
      if (!seen.has(v)) { seen.add(v); out.push(v); }
    }
    return out;
  }
  if (typeof value !== 'string') return [];
  const raw = value.split(',').map((s) => String(s).trim()).filter(Boolean);
  const norm = lower ? raw.map((s) => s.replace(/[A-Z]/g, asciiLowerChar)) : raw.slice();
  const seen = new Set();
  const out = [];
  for (const v of norm) {
    if (!seen.has(v)) { seen.add(v); out.push(v); }
  }
  return out;
}

function normalizeIncludeMode(mode) {
  const m = typeof mode === 'string' ? mode.trim().replace(/[A-Z]/g, asciiLowerChar) : '';
  return m === 'or' ? 'or' : 'and';
}

function hasAnyRunOnlyKeys(runOnly) {
  if (!runOnly || typeof runOnly !== 'object') return false;

  // legacy reference-engine-like: { type:'tag', values:[...] }
  const hasLegacyTag =
    runOnly.type === 'tag' && Array.isArray(runOnly.values) && runOnly.values.length > 0;

  // parseCommaList accepts an array or a comma-separated string, so this gate
  // has to as well -- ENGINE_OPTIONS.md states these fields mirror their
  // engineOptions counterparts, which have always taken a string.
  const hasEntries = (value) => parseCommaList(value).length > 0;

  const hasAnyFilters =
    hasLegacyTag ||
    (runOnly.wcag !== undefined && runOnly.wcag !== null) ||
    runOnly.bestPractices === true ||
    hasEntries(runOnly.tags) ||
    hasEntries(runOnly.excludeTags) ||
    hasEntries(runOnly.includeRuleIds) ||
    hasEntries(runOnly.excludeRuleIds) ||
    hasEntries(runOnly.includeTestIds) ||
    hasEntries(runOnly.excludeTestIds);

  // IMPORTANT: includeMode by itself should NOT cause runOnly to take precedence.
  return hasAnyFilters;
}

/**
 * Normalize the selection object used at runtime.
 *
 * Supported inputs:
 * - legacy runOnly object (arrays)
 * - legacy reference-engine-like runOnly: { type:'tag', values:[...] }
 * - extended runOnly: { includeMode:'and'|'or', excludeTags:[...] }
 *
 * Output shape:
 * { includeMode, tags, excludeTags, includeRuleIds, excludeRuleIds, includeTestIds, excludeTestIds }
 */
function normalizeRunOnly(runOnly) {
  // With no prototype, and read from a copy with none (ownOptions): no
  // value on Object.prototype is read as part of a selection (round 12,
  // R12F-1 to R12F-6).
  runOnly = ownOptions(runOnly);
  const out = Object.assign(Object.create(null), {
    includeMode: 'and',
    tags: [],
    excludeTags: [],
    includeRuleIds: [],
    excludeRuleIds: [],
    includeTestIds: [],
    excludeTestIds: [],
    optInTags: [],
    ownTags: [],
    excludeRollupIds: [],
    standardRuleIds: [],
    wcag: null,
    bestPractices: false
  });
  if (!runOnly || typeof runOnly !== 'object') return out;

  // A WCAG conformance target, { version, level }, checked by
  // resolveEffectiveRunOnly (checkWcagTarget).
  out.wcag = normalizeWcagTarget(runOnly.wcag);
  // The best-practice rules, those that name no WCAG criterion.
  out.bestPractices = runOnly.bestPractices === true;

  out.includeMode = normalizeIncludeMode(runOnly.includeMode);
  // The opt-in rule tags engineOptions.optInRules unlocked, carried by a
  // selection resolveEffectiveRunOnly built.
  out.optInTags = parseCommaList(runOnly.optInTags, { lower: true }).filter((t) =>
    OPT_IN_RULE_TAGS.includes(t)
  );
  // A standard profile's own tag, set by applyProfile.
  out.ownTags = parseCommaList(runOnly.ownTags, { lower: true }).filter((t) =>
    OPT_IN_RULE_TAGS.includes(t)
  );
  // The rollups of the criteria a profile waives, set by applyProfile: they
  // leave the rollups out, not their rules.
  out.excludeRollupIds = parseCommaList(runOnly.excludeRollupIds, { lower: false });
  // The rules a standard's profile runs because its standard maps them, set
  // by applyProfile: named for that standard, not on their own.
  out.standardRuleIds = parseCommaList(runOnly.standardRuleIds, { lower: false });

  // legacy reference-engine-like: { type:'tag', values:[...] }
  if (runOnly.type === 'tag' && Array.isArray(runOnly.values)) {
    out.tags = parseCommaList(runOnly.values, { lower: true });
    return out;
  }

  out.tags = parseCommaList(runOnly.tags, { lower: true });
  out.excludeTags = parseCommaList(runOnly.excludeTags, { lower: true });

  out.includeRuleIds = parseCommaList(runOnly.includeRuleIds, { lower: false });
  out.excludeRuleIds = parseCommaList(runOnly.excludeRuleIds, { lower: false });
  
  out.includeTestIds = parseCommaList(runOnly.includeTestIds, { lower: false });
  out.excludeTestIds = parseCommaList(runOnly.excludeTestIds, { lower: false });

  return out;
}

// normalizeRunOnly for the checks that only read the result. During a scan
// (runCore) each selection is normalized once, not once per rule; the
// selection a scan runs on is the engine's own and nothing changes it.
function selectionOf(runOnly) {
  const memo = ownKeyOf(selectionOf, 'scanMemo');
  if (!memo || !runOnly || typeof runOnly !== 'object') return normalizeRunOnly(runOnly);
  let norm = memo.get(runOnly);
  if (!norm) {
    norm = normalizeRunOnly(runOnly);
    memo.set(runOnly, norm);
  }
  return norm;
}

/**
 * Named conformance targets for engineOptions.profile, each the version-origin
 * tag set a caller would otherwise have to spell out (level tags do not nest,
 * see docs/WCAG_CONFORMANCE.md). The WCAG target version then follows from the
 * tags the usual way, so a profile needs no version of its own.
 *
 * - wcag20-a, wcag20-aa, wcag20-aaa: WCAG 2.0 up to Level A, AA or AAA.
 * - wcag21-a, wcag21-aa, wcag21-aaa: WCAG 2.1 up to Level A, AA or AAA.
 * - wcag22-a, wcag22-aa, wcag22-aaa: WCAG 2.2 up to Level A, AA or AAA.
 * - section508: deprecated, WCAG 2.0 A and AA under another name
 *   (DEPRECATED_PROFILES).
 * - plus the profiles a registered standard brings (src/coverage/standards.js),
 *   such as en301549-v4.1.1 and en301549-v3.2.1.
 *
 * Core's own are built in src/core/prepare-catalog.js (WCAG_PROFILE_TAGS).
 * A profile only selects which rules run. It is not a claim that passing them
 * satisfies the standard it is named after.
 */
const CONFORMANCE_PROFILES = {
  ...${JSON.stringify(WCAG_PROFILE_TAGS)},
  ...CATALOG.profileTags
};

// Core's profiles on their way out, { [name]: { replacedBy, removal } }.
const DEPRECATED_PROFILES = ${JSON.stringify(DEPRECATED_PROFILES)};

// A deprecated profile of core's says so the first time a scan names it, once
// per process, as a deprecated standard does (warnDeprecatedStandards): the
// record lives on the global object, made only when a scan names one.
function warnDeprecatedProfile(name) {
  const key = normalizeProfileName(name);
  if (!key || !Object.prototype.hasOwnProperty.call(DEPRECATED_PROFILES, key)) return;
  let warned;
  try {
    const slot = Symbol.for('surea11y.deprecatedProfilesWarned');
    warned = globalThis[slot] || (globalThis[slot] = new Set());
  } catch {
    warned = new Set();
  }
  if (warned.has(key)) return;
  warned.add(key);
  const d = DEPRECATED_PROFILES[key];
  try {
    console.warn(
      '[surea11y] engineOptions.profile "' + key + '" is deprecated and goes in ' + d.removal +
        ': use "' + d.replacedBy + '", which runs the same rules and gives the same results. Shown once.'
    );
  } catch {}
}

// The WCAG target each profile's tag set comes to, { version, level }, for a
// caller that selects by runOnly.wcag instead: { 'wcag22-aa': { version:
// '2.2', level: 'AA' }, ... }. A profile still selects by its tags.
const PROFILE_WCAG_TARGETS = Object.freeze(
  Object.fromEntries(
    Object.entries(CATALOG.profileWcagTargets).map(([name, target]) => [name, Object.freeze(target)])
  )
);

// The WCAG target a conformance profile comes to, { version, level }, or null
// for a name that is no profile or a profile that is no WCAG version and
// level: getProfileWcagTarget('wcag22-aa') is { version: '2.2', level: 'AA' }.
function getProfileWcagTarget(profile) {
  const name = normalizeProfileName(profile);
  return Object.prototype.hasOwnProperty.call(PROFILE_WCAG_TARGETS, name)
    ? { ...PROFILE_WCAG_TARGETS[name] }
    : null;
}

// WCAG's success criteria by number (src/coverage/wcag-criteria.js), each
// with its level in WCAG 2.0, 2.1 and 2.2, null where that version does not
// have it (not yet added, or removed). runOnly.wcag selects rules by it.
const WCAG_LEVELS_BY_SC = ${JSON.stringify(WCAG_LEVELS_BY_SC)};
// The criteria whose rules find every case they apply to
// (src/coverage/complete-applicability.js): only their rollups can be
// notApplicable.
const COMPLETE_APPLICABILITY_SCS = ${JSON.stringify(Object.keys(COMPLETE_APPLICABILITY))};
// The criteria whose rules check all they ask (the same file): only their
// rollups can pass.
const COMPLETE_CHECK_SCS = ${JSON.stringify(Object.keys(COMPLETE_CHECK))};
const WCAG_MAPPING_BY_SC = ${JSON.stringify(WCAG_MAPPING_BY_SC)};
// A criterion's tag is its number without dots: wcag1412 for 1.4.12.
const WCAG_SC_BY_TAG = Object.fromEntries(
  Object.keys(WCAG_LEVELS_BY_SC).map((sc) => ['wcag' + sc.split('.').join(''), sc])
);
const WCAG_TARGET_VERSIONS = ['2.0', '2.1', '2.2'];
// The tag of the rules runOnly.bestPractices selects.
const BEST_PRACTICE_TAG = 'best-practice';
const WCAG_TARGET_LEVELS = ['A', 'AA', 'AAA'];

// The nine WCAG version/level tags, wcag2a to wcag22aaa, each a version and
// a level. Known whether or not a rule carries one: a tag no rule carries
// names criteria the engine has no rule for, not a typo.
const WCAG_LEVEL_TAGS = (function () {
  const out = Object.create(null);
  const prefix = { '2.0': 'wcag2', '2.1': 'wcag21', '2.2': 'wcag22' };
  for (const version of WCAG_TARGET_VERSIONS) {
    for (const level of WCAG_TARGET_LEVELS) out[prefix[version] + level.replace(/[A-Z]/g, asciiLowerChar)] = { version, level };
  }
  return out;
})();

// Whether a tag is one of WCAG's: a version/level tag (wcag2aa), a
// criterion's tag (wcag1412), or wcag22-removed, which marks a criterion
// WCAG 2.2 removed. A custom tag that only starts with "wcag" (wcagteam) is
// none of them.
function isWcagTag(tag) {
  const t = String(tag).replace(/[A-Z]/g, asciiLowerChar);
  return (
    t === 'wcag22-removed' ||
    Object.prototype.hasOwnProperty.call(WCAG_LEVEL_TAGS, t) ||
    Object.prototype.hasOwnProperty.call(WCAG_SC_BY_TAG, t)
  );
}

// runOnly.wcag as given, { version, level }, checked: anything else throws.
// The level is matched case-insensitively.
function checkWcagTarget(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalidRunOnly('runOnly.wcag must be an object { version, level }, not ' + optionValueText(value) + '.');
  }
  const version = typeof value.version === 'string' ? value.version.trim() : value.version;
  if (!WCAG_TARGET_VERSIONS.includes(version)) {
    throw invalidRunOnly(
      'runOnly.wcag.version must be "2.0", "2.1" or "2.2", ' +
        (value.version === undefined ? 'and is missing.' : 'not ' + optionValueText(value.version) + '.')
    );
  }
  const level = typeof value.level === 'string' ? value.level.trim().toUpperCase() : value.level;
  if (!WCAG_TARGET_LEVELS.includes(level)) {
    throw invalidRunOnly(
      'runOnly.wcag.level must be "A", "AA" or "AAA", ' +
        (value.level === undefined ? 'and is missing.' : 'not ' + optionValueText(value.level) + '.')
    );
  }
  return { version, level };
}

// The same, for a selection already checked: a valid target, or null.
function normalizeWcagTarget(value) {
  try {
    return value == null ? null : checkWcagTarget(value);
  } catch {
    return null;
  }
}

// Whether a criterion is part of a WCAG target: in force in its version (added
// in it or before, not removed in it or before), at its level or below, by
// the level the criterion has in that version.
function criterionInWcagTarget(sc, target) {
  const levels = Object.prototype.hasOwnProperty.call(WCAG_LEVELS_BY_SC, sc) ? WCAG_LEVELS_BY_SC[sc] : null;
  const level = levels && levels[WCAG_TARGET_VERSIONS.indexOf(target.version)];
  return !!level && WCAG_TARGET_LEVELS.indexOf(level) <= WCAG_TARGET_LEVELS.indexOf(target.level);
}

// The criteria a rule names: its criterion tags (wcag1412), and its wcagSc,
// which a rollup names its criteria by.
function wcagCriteriaOfDef(def) {
  const out = [];
  for (const t of Array.isArray(def.tags) ? def.tags : []) {
    const tag = String(t).replace(/[A-Z]/g, asciiLowerChar);
    if (Object.prototype.hasOwnProperty.call(WCAG_SC_BY_TAG, tag)) out.push(WCAG_SC_BY_TAG[tag]);
  }
  const details = def.data && def.data.details;
  for (const list of [def.wcagSc, details && details.wcagSc]) {
    for (const sc of Array.isArray(list) ? list : []) out.push(String(sc).trim());
  }
  return out;
}

function normalizeProfileName(v) {
  return typeof v === 'string' ? v.trim().replace(/[A-Z]/g, asciiLowerChar) : '';
}

/**
 * Standards engineOptions.mappings can add to a result's normativeMappings
 * next to WCAG, keyed by the name a caller writes, with the \`standard\` their
 * entries carry and the versions the engine has a table for. A result carries
 * only the WCAG entries unless one is asked for: a clause of a standard the
 * caller does not audit against is noise in every report.
 */
const NORMATIVE_MAPPING_STANDARDS = CATALOG.normativeMappingStandards;

// A built-in standard on its way out of core (deprecated in the registry)
// says so the first time a scan names it, once per process: a scan given the
// pack that replaces it uses the pack's entry, which carries no such mark.
// The record lives on the global object: the in-page runner is rebuilt for
// every call, and the generated core holds two runners, so module state would
// warn on every scan. It is made only when a scan names such a standard: in a
// browser the global object is the page's window, which a scan leaves as it
// found it.
function warnDeprecatedStandards(tokens) {
  let warnedDeprecatedStandards = null;
  for (const token of Array.isArray(tokens) ? tokens : []) {
    const key = String(token).split(':')[0];
    const std = Object.prototype.hasOwnProperty.call(NORMATIVE_MAPPING_STANDARDS, key)
      ? NORMATIVE_MAPPING_STANDARDS[key]
      : null;
    if (!std || !std.deprecated) continue;
    if (!warnedDeprecatedStandards) {
      try {
        const slot = Symbol.for('surea11y.deprecatedStandardsWarned');
        warnedDeprecatedStandards = globalThis[slot] || (globalThis[slot] = new Set());
      } catch {
        warnedDeprecatedStandards = new Set();
      }
    }
    if (warnedDeprecatedStandards.has(key)) continue;
    warnedDeprecatedStandards.add(key);
    try {
      console.warn(
        '[surea11y] ' +
          std.standard +
          ' built into core is deprecated and goes in ' +
          std.deprecated.removal +
          ': install ' +
          std.deprecated.replacedBy +
          ' and pass it in engineOptions.packs, with the same profiles and mappings. ' +
          'Shown once.'
      );
    } catch {}
  }
}

// A profile a standard brings switches that standard's mappings on, for the
// version it targets, so asking for the target is enough.
// Standards whose entries come from each rule (ruleMapped in the registry),
// by the name their entries carry. A rollup keeps only the entries of the
// rules that produced its outcome (rollupCompositeResults).
const RULE_MAPPED_STANDARDS = CATALOG.ruleMappedStandards;

// For a rule-mapped standard, the prefixes of its requirements that restate a
// WCAG criterion one for one (restatedPrefixes in the registry): a rollup names
// those whatever rule decided it.
const RESTATED_PREFIXES = CATALOG.restatedPrefixes;

// What a reporter needs to show each registered standard, in registry order:
// { key, standard, titleLang?, noteKey? }. A result carries those of the
// standards it names, its note in the scan's language (result.standards).
const STANDARD_REPORTS = CATALOG.standardReports;

// Rules tagged with one of these check a standard's own requirements, ones
// WCAG does not make (src/coverage/standards.js, ruleTag). They are opt-in:
// ruleMatchesRunOnly selects them only when the selection names the tag or
// the rule itself, which a standard's profile does.
const OPT_IN_RULE_TAGS = CATALOG.optInRuleTags;
// The rules and rollups those tags make opt-in, by id: the ones a standard
// brings. A core rule carrying a tag of the same name isn't one of them.
const OPT_IN_OWNED = CATALOG.optInOwned || {};
// A standard profile's own rule tag, which selects that standard's rules and
// rollups only, kept out of the tags it selects by.
const PROFILE_OWN_TAGS = CATALOG.profileOwnTags || {};

// The opt-in tags of a rule or rollup: those of the standard that brought it,
// or, for a custom rule, the opt-in tags it carries.
function optInTagsOf(def) {
  if (def && def.custom) {
    const tags = Array.isArray(def.tags) ? def.tags.map((t) => String(t).replace(/[A-Z]/g, asciiLowerChar)) : [];
    return tags.filter((t) => OPT_IN_RULE_TAGS.includes(t));
  }
  const id = def && typeof def.ruleId === 'string' ? def.ruleId : '';
  return Object.prototype.hasOwnProperty.call(OPT_IN_OWNED, id) ? OPT_IN_OWNED[id] : [];
}

// Rules a profile also runs by id, whatever their tags: every rule its
// standard maps for the profile's version (mappedRules in the registry).
const PROFILE_RULES = CATALOG.profileRules;

// Of those, the rules a profile runs only because its standard maps them: the
// selection names them for that standard, so they add its requirements to the
// result and none of their other criteria (ruleNamedOnItsOwn).
const PROFILE_MAPPED_RULES = CATALOG.profileMappedRules || {};

// What a profile leaves out (exclude in the registry): { rules, criteria }
// as declared, and the rule and rollup ids they come to. Applied with the
// profile, as its own exclusions, so the scan and the catalog agree.
const PROFILE_EXCLUDES = CATALOG.profileExcludes;

// The severity a profile gives a rule in place of the rule's own (severity in
// a profile of the registry), by profile and rule id.
const PROFILE_SEVERITY = CATALOG.profileSeverity || {};

// The WCAG version a profile's scans are judged by, where the profile says
// it (wcagVersion in a profile of the registry), by profile. A profile that
// doesn't say takes the version its tags imply.
const PROFILE_WCAG_VERSIONS = CATALOG.profileWcagVersions || {};

const PROFILE_MAPPINGS = CATALOG.profileMappings;

// The standard and version each standard's profile targets. Under one, that
// standard's own rollups are its version's only: a standard with two
// versions has a rollup per requirement in each.
const PROFILE_TARGETS = CATALOG.profileTargets;

// What a rule sees as ctx.standard: the standard and version the run's
// profile targets, { key, name, version }, or null when no standard's
// profile selected the run (no profile, a WCAG one, or tags alone).
function profileStandardOf(profile) {
  const target =
    typeof profile === 'string' && Object.prototype.hasOwnProperty.call(PROFILE_TARGETS, profile)
      ? PROFILE_TARGETS[profile]
      : null;
  return target
    ? Object.freeze({ key: target.key, name: target.standard, version: target.version })
    : null;
}

// Whether a standard's own rollup belongs to the version the selection's
// profile targets. A rollup of another standard, or a selection with no
// standard's profile, is not concerned.
function rollupInProfileVersion(standard, version, selection) {
  const profile = selection && typeof selection.profile === 'string' ? selection.profile : null;
  const target =
    profile && Object.prototype.hasOwnProperty.call(PROFILE_TARGETS, profile)
      ? PROFILE_TARGETS[profile]
      : null;
  if (!target || !standard || standard !== target.standard) return true;
  return !version || version === target.version;
}

/**
 * Resolve engineOptions.mappings (an array or comma-separated string of
 * "name" or "name:version", names and versions matched case-insensitively)
 * plus whatever the applied profile implies.
 *
 * Returns { tokens, unknown }: tokens are the canonical selections in table
 * order ("en301549" for every version, or "en301549:V3.2.1" for one), with a
 * version dropped when its whole standard is also selected; unknown lists
 * what the caller wrote that names no standard or version the engine has.
 */
function resolveMappingSelection(engineOptions, appliedProfile) {
  const eo = engineOptions && typeof engineOptions === 'object' ? engineOptions : {};
  const requested = parseCommaList(eo.mappings, { lower: false });
  if (appliedProfile && Object.prototype.hasOwnProperty.call(PROFILE_MAPPINGS, appliedProfile)) {
    requested.push(...PROFILE_MAPPINGS[appliedProfile]);
  }

  const whole = new Set();
  const versions = Object.create(null);
  const unknown = [];
  for (const token of requested) {
    const sep = token.indexOf(':');
    const name = (sep < 0 ? token : token.slice(0, sep)).trim().replace(/[A-Z]/g, asciiLowerChar);
    const std = Object.prototype.hasOwnProperty.call(NORMATIVE_MAPPING_STANDARDS, name)
      ? NORMATIVE_MAPPING_STANDARDS[name]
      : null;
    if (!std) {
      unknown.push(token);
      continue;
    }
    if (sep < 0) {
      whole.add(name);
      continue;
    }
    const wanted = token.slice(sep + 1).trim().replace(/[A-Z]/g, asciiLowerChar);
    const version = std.versions.find((v) => v.replace(/[A-Z]/g, asciiLowerChar) === wanted);
    if (!version) {
      unknown.push(token);
      continue;
    }
    (versions[name] = versions[name] || new Set()).add(version);
  }

  const tokens = [];
  for (const name of Object.keys(NORMATIVE_MAPPING_STANDARDS)) {
    if (whole.has(name)) tokens.push(name);
    else if (versions[name]) {
      for (const v of NORMATIVE_MAPPING_STANDARDS[name].versions) {
        if (versions[name].has(v)) tokens.push(name + ':' + v);
      }
    }
  }
  return { tokens, unknown };
}

// A normativeMappings list with the entries of every optional standard the
// selection does not ask for removed. WCAG entries, and entries for any
// standard the engine does not add itself, always stay.
function filterNormativeMappings(list, tokens) {
  if (!Array.isArray(list)) return list;
  const keep = Object.create(null);
  for (const token of tokens) {
    const sep = token.indexOf(':');
    const name = sep < 0 ? token : token.slice(0, sep);
    const std = NORMATIVE_MAPPING_STANDARDS[name];
    if (!std) continue;
    keep[std.standard] = keep[std.standard] || new Set();
    for (const v of sep < 0 ? std.versions : [token.slice(sep + 1)]) keep[std.standard].add(v);
  }
  const optional = new Set(
    Object.keys(NORMATIVE_MAPPING_STANDARDS).map((k) => NORMATIVE_MAPPING_STANDARDS[k].standard)
  );
  return list.filter((m) => {
    if (!m || typeof m !== 'object' || !optional.has(m.standard)) return true;
    return !!(keep[m.standard] && keep[m.standard].has(m.version));
  });
}

// A profile supplies the include tags of a selection that includes nothing
// of its own. Excludes are left alone, whichever route they came by, so a
// runOnly that only excludes (a binding's disableTags(), say) narrows the
// profile rather than replacing it, and runOnly.bestPractices adds the
// best-practice rules to it.
function applyProfile(selection, requestedProfile) {
  if (!requestedProfile) return selection;
  const profileTags = Object.prototype.hasOwnProperty.call(CONFORMANCE_PROFILES, requestedProfile)
    ? CONFORMANCE_PROFILES[requestedProfile]
    : null;
  if (!profileTags) {
    selection.profileNotApplied = 'unknown';
  } else if (
    // runOnly.bestPractices is no such include: it adds the best-practice
    // rules to what the rest selects, the profile here.
    selection.wcag ||
    selection.tags.length ||
    selection.includeRuleIds.length ||
    selection.includeTestIds.length
  ) {
    selection.profileNotApplied = 'overridden';
  } else {
    const ownTags = Object.prototype.hasOwnProperty.call(PROFILE_OWN_TAGS, requestedProfile)
      ? PROFILE_OWN_TAGS[requestedProfile]
      : [];
    selection.tags = profileTags.filter((t) => !ownTags.includes(t));
    selection.ownTags = ownTags.slice();
    // A profile that also names rules selects a rule matching either.
    if (Object.prototype.hasOwnProperty.call(PROFILE_RULES, requestedProfile)) {
      selection.includeRuleIds = PROFILE_RULES[requestedProfile].slice();
      selection.includeMode = 'or';
      if (Object.prototype.hasOwnProperty.call(PROFILE_MAPPED_RULES, requestedProfile)) {
        selection.standardRuleIds = PROFILE_MAPPED_RULES[requestedProfile].slice();
      }
    }
    if (Object.prototype.hasOwnProperty.call(PROFILE_EXCLUDES, requestedProfile)) {
      const ex = PROFILE_EXCLUDES[requestedProfile];
      // The rules it leaves out (those it names, and those whose every
      // criterion it waives) are excluded as rules. The rollups of the
      // criteria it waives are kept apart: a rollup id among excludeRuleIds
      // excludes every rule of the rollup, and a rule that also checks a
      // criterion the profile keeps must still run.
      selection.excludeRuleIds = selection.excludeRuleIds.concat(
        ex.ruleIds.filter((id) => !selection.excludeRuleIds.includes(id))
      );
      selection.excludeRollupIds = ex.rollupIds.slice();
      // The requirements its law doesn't ask for (standard.procedures'
      // laws, experimental): their rollups are left out, as listProcedures
      // leaves them out of the list.
      const byLaw = Array.isArray(ex.requirements) ? ex.requirements : [];
      if (ex.rules.length || ex.criteria.length || byLaw.length) {
        selection.profileExcludes = {
          rules: ex.rules.slice(),
          criteria: ex.criteria.slice(),
          ...(byLaw.length ? { requirements: byLaw.slice() } : {})
        };
      }
    }
    selection.profile = requestedProfile;
  }
  return selection;
}

// engineOptions.optInRules unlocks opt-in rules outside their standard's
// profile: 'all' for every opt-in rule tag, or a list of tags. It
// only opens the gate in ruleMatchesRunOnly; the rest of the selection still
// decides, so a default run then runs every rule and a WCAG profile still
// runs WCAG rules only. What it names that is no opt-in tag is kept as
// "optInTagsUnknown" for the runner to warn about.
function applyOptInRules(selection, requested) {
  if (requested == null || requested === false) return selection;
  const list = parseCommaList(requested, { lower: true });
  if (!list.length) {
    // An empty string or list asks for nothing; any other value is not a tag list.
    if (typeof requested !== 'string' && !Array.isArray(requested)) {
      selection.optInTagsUnknown = [optionText(requested)];
    }
    return selection;
  }
  const all = list.includes('all');
  const unknown = list.filter((t) => t !== 'all' && !OPT_IN_RULE_TAGS.includes(t));
  selection.optInTags = all
    ? OPT_IN_RULE_TAGS.slice()
    : OPT_IN_RULE_TAGS.filter((t) => list.includes(t));
  if (unknown.length) selection.optInTagsUnknown = unknown;
  return selection;
}

/**
 * Resolve effective selection from engineOptions (preferred) or runOnly (legacy).
 *
 * Precedence:
 * - If runOnly is provided and non-empty => use it (legacy behavior, plus extended fields)
 * - Else => derive from engineOptions.rules/tags/includeMode (comma-separated strings)
 * - engineOptions.profile supplies the include tags only when the winning
 *   selection includes nothing; its excludes still apply on top of it.
 *
 * When a profile was requested, the result carries either "profile" (the one
 * applied) or "profileNotApplied" ('unknown' | 'overridden') so the runner
 * can report which.
 */
// runOnly given as a bare array or string: rule ids
// (built-in, composite or engineOptions.customRules) select those rules, and
// anything else is read as tags. A mix, or a value that is neither a known
// rule id nor a known tag, is an error, so a typo can't quietly run every
// rule or none.
// The rule ids (built-in, composite or engineOptions.customRules) and tags a
// selection can name, as two tests.
function knownSelectionNames(engineOptions) {
  const customRules = engineOptions ? engineOptions.customRules : undefined;
  const ruleIds = new Set();
  const tags = new Set();
  for (const d of CHECK_DEFS) {
    if (d && d.ruleId) ruleIds.add(String(d.ruleId));
    for (const t of (d && Array.isArray(d.tags) ? d.tags : [])) tags.add(String(t).replace(/[A-Z]/g, asciiLowerChar));
  }
  // A standard's own rollups carry its rule tag, which selects them, even
  // when the standard brings no rule of its own to carry it too.
  for (const entry of Array.isArray(COMPOSITE_RULES) ? COMPOSITE_RULES : []) {
    const metaTags = entry && entry.meta && Array.isArray(entry.meta.tags) ? entry.meta.tags : [];
    for (const t of metaTags) {
      const tag = String(t).trim().replace(/[A-Z]/g, asciiLowerChar);
      if (tag) tags.add(tag);
    }
  }
  // The custom rules the scan would run, read as the runner reads them
  // (resolveCustomRules: ids trimmed, tags as given). A rule it would skip
  // names nothing, and says why.
  const resolved = resolveCustomRules(customRules, CHECK_DEFS, COMPOSITE_RULES, ENGINE_TAG);
  for (const d of resolved.defs.values()) {
    ruleIds.add(d.ruleId);
    for (const t of Array.isArray(d.tags) ? d.tags : []) tags.add(String(t).replace(/[A-Z]/g, asciiLowerChar));
  }
  const skippedReasons = new Map();
  for (const sk of resolved.skipped) if (sk.id && !skippedReasons.has(sk.id)) skippedReasons.set(sk.id, sk.reason);
  // Rule ids that differ only in case name the same rule (the runner skips a
  // custom rule spelt like another in another case), so IMG-ALT-PRESENT is
  // img-alt-present, as tags and engineOptions.rules[ruleId] are read.
  const prefix = String(ENGINE_TAG).replace(/[A-Z]/g, asciiLowerChar) + '-';
  const byLower = new Map();
  for (const id of [...ruleIds, ...Object.keys(COMPOSITE_RULE_INDEX)]) {
    if (!byLower.has(id.replace(/[A-Z]/g, asciiLowerChar))) byLower.set(id.replace(/[A-Z]/g, asciiLowerChar), id);
  }
  const isRuleId = (v) =>
    !!compositeIdOf(v) || [...ruleIds].some((id) => ruleIdMatches(v, id, ENGINE_TAG));
  return {
    // '"acme-x"', or with why a custom rule of that id was skipped.
    describe: (v) =>
      '"' + v + '"' +
      (skippedReasons.has(String(v).trim()) && !ruleIds.has(String(v).trim())
        ? ' (a custom rule that was skipped: ' + skippedReasons.get(String(v).trim()) + ')'
        : ''),
    isRuleId,
    isTag: (v) => tags.has(String(v).replace(/[A-Z]/g, asciiLowerChar)),
    // A rule id as the engine spells it, for one given in another case; any
    // other value as given.
    canonical: (v) => {
      if (typeof v !== 'string' || isRuleId(v)) return v;
      let lower = v.trim().replace(/[A-Z]/g, asciiLowerChar);
      if (!byLower.has(lower) && lower.startsWith(prefix)) lower = lower.slice(prefix.length);
      return byLower.get(lower) || v;
    },
    // A WCAG version/level tag no rule carries: a real tag, for criteria the
    // engine has no rule for, not a typo.
    isUntestedWcagTag: (v) => {
      const t = String(v).replace(/[A-Z]/g, asciiLowerChar);
      return !tags.has(t) && Object.prototype.hasOwnProperty.call(WCAG_LEVEL_TAGS, t);
    }
  };
}

// 'WCAG 2.2 Level A ("wcag22a")', for messages.
function describeWcagLevelTag(tag) {
  const t = WCAG_LEVEL_TAGS[String(tag).replace(/[A-Z]/g, asciiLowerChar)];
  return 'WCAG ' + t.version + ' Level ' + t.level + ' ("' + tag + '")';
}

// A value given for an option, for the message that refuses it: as JSON
// where it has some, and named otherwise, never throwing. A BigInt threw a
// bare TypeError from the message itself (round 12, A12-9).
function optionValueText(value) {
  if (typeof value === 'bigint') return String(value) + 'n';
  let shown;
  try {
    shown = JSON.stringify(value);
  } catch {
    shown = undefined;
  }
  if (typeof shown === 'string') return shown;
  return value !== null && typeof value === 'object' ? 'an object' : 'a ' + typeof value;
}

function invalidRunOnly(message) {
  const err = new Error(message);
  err.code = 'INVALID_RUN_ONLY';
  return err;
}

function expandRunOnlyShorthand(runOnly, engineOptions) {
  if (!Array.isArray(runOnly) && typeof runOnly !== 'string') return runOnly;
  let values = parseCommaList(runOnly, { lower: false });
  if (!values.length) return null;

  const { isRuleId, isTag, isUntestedWcagTag, describe, canonical } = knownSelectionNames(engineOptions);
  values = values.map((v) => (isTag(v) ? v : canonical(v)));
  const asRules = values.filter(isRuleId);
  const unknown = values.filter((v) => !isRuleId(v) && !isTag(v) && !isUntestedWcagTag(v));
  if (unknown.length) {
    throw invalidRunOnly(
      'runOnly: no rule or tag named ' + unknown.map(describe).join(', ') + '.'
    );
  }
  if (asRules.length === values.length) return { includeRuleIds: values };
  if (asRules.length === 0) return { tags: values.map((v) => v.replace(/[A-Z]/g, asciiLowerChar)) };
  throw invalidRunOnly(
    'runOnly: an array lists either rule ids or tags, not both; use { includeRuleIds, tags } to combine them.'
  );
}

// The object form of runOnly, and engineOptions.rules / .tags, name rules and
// tags in lists. An include list that names only things that don't exist
// selects nothing from it, so a typo could run no rule and pass a CI gate:
// that throws, as the bare-array form does. A name that doesn't exist beside
// ones that do is warned about, and an unknown name in an exclude list too.
// A WCAG version/level tag no rule carries (wcag22a) is no such name: in an
// include list it is noted with console.info, which
// engineOptions.logUntestedWcag: false leaves out, and in an exclude list it
// is left alone.
// A selection's rule and test ids, each spelt as the engine spells it.
function canonicalizeRuleIds(selection, engineOptions) {
  const fields = ['includeRuleIds', 'excludeRuleIds', 'includeTestIds', 'excludeTestIds'];
  if (!fields.some((f) => Array.isArray(selection[f]) && selection[f].length)) return;
  const { canonical } = knownSelectionNames(engineOptions);
  for (const f of fields) {
    if (Array.isArray(selection[f])) selection[f] = selection[f].map(canonical);
  }
}

function checkSelectionNames(lists, engineOptions, { otherIncludes = false } = {}) {
  let known = null;
  for (const { field, values, kind, include } of lists) {
    if (!Array.isArray(values) || !values.length) continue;
    known = known || knownSelectionNames(engineOptions);
    const test = kind === 'rule' ? known.isRuleId : known.isTag;
    const missing = values.filter((v) => !test(v));
    if (!missing.length) continue;
    // A WCAG version/level tag no rule carries selects nothing either, but it
    // is no typo: it is said so, and never warned about as one.
    const untested = kind === 'tag' ? missing.filter(known.isUntestedWcagTag) : [];
    const unknown = missing.filter((v) => !untested.includes(v));
    const names = unknown.map(known.describe).join(', ');
    const levels = untested.map(describeWcagLevelTag).join(' or ');
    // A WCAG target (runOnly.wcag) or runOnly.bestPractices selects rules of
    // its own, so tags that select none are not a run of no rules there; a
    // typo still is.
    if (include && missing.length === values.length && !(otherIncludes && !unknown.length)) {
      if (!untested.length) throw invalidRunOnly(field + ': no ' + kind + ' named ' + names + '.');
      throw invalidRunOnly(
        field +
          ': ' +
          (unknown.length ? 'no ' + kind + ' named ' + names + ', and ' : '') +
          'no rules for ' +
          levels +
          ', so no rule would run; ' +
          (untested.length > 1 ? 'their' : 'its') +
          ' criteria need manual review.'
      );
    }
    if (unknown.length) {
      try {
        console.warn('[surea11y] ' + field + ': no ' + kind + ' named ' + names + '; ignored.');
      } catch {}
    }
    if (include && untested.length && !(engineOptions && engineOptions.logUntestedWcag === false)) {
      try {
        console.info(
          '[surea11y] ' +
            field +
            ': no rules for ' +
            levels +
            '; ' +
            (untested.length > 1 ? 'their' : 'its') +
            ' criteria need manual review.'
        );
      } catch {}
    }
  }
}

// The keys the object form of runOnly reads. optInTags is not one: only
// engineOptions.optInRules unlocks opt-in rules, so a caller's optInTags
// would be dropped (resolveEffectiveRunOnly).
const RUN_ONLY_KEYS = ['type', 'values', 'wcag', 'bestPractices', 'tags', 'excludeTags', 'includeRuleIds', 'excludeRuleIds', 'includeTestIds', 'excludeTestIds', 'includeMode'];

// Under strictOptions, a profile the engine doesn't have is an error, as
// other invalid options are: the scan would otherwise run every rule, which
// reads as a conformance scan of a target nobody asked for. Without it, the
// runner says so (runCore) and runs without a profile.
function enforceKnownProfile(selection, eo) {
  if (!selection || selection.profileNotApplied !== 'unknown' || !strictOf(eo)) return selection;
  const err = new Error(
    'engineOptions.profile: no profile named ' + JSON.stringify(String(eo.profile)) +
      '; the profiles are ' + Object.keys(CONFORMANCE_PROFILES).sort().join(', ') + '. (strictOptions)'
  );
  err.code = 'INVALID_ENGINE_OPTIONS';
  err.knownProfiles = Object.keys(CONFORMANCE_PROFILES).sort();
  throw err;
}

// engineOptions.rules, .tags and .tests as a filter: { include, exclude },
// or a bare list or string as the include list, as runOnly takes one. Null
// when the option is not a filter.
function includeExcludeOf(v) {
  return Array.isArray(v) || typeof v === 'string' || Object.prototype.toString.call(v) === '[object Set]'
    ? Object.assign(Object.create(null), { include: typeof v === 'string' ? [v] : [...v] })
    : (v && typeof v === 'object' ? ownOptions(v) : null);
}

// runOnly with a filter wins over engineOptions' rules, tags and tests
// filters, which are then not read: said so, as other options left unread
// are, and an error under strictOptions (round 9, A9-14). A rules entry for
// one rule's settings is no filter, and is still read.
function warnFiltersBesideRunOnly(eo) {
  const given = ['rules', 'tags', 'tests'].filter((name) => {
    const filter = includeExcludeOf(eo[name]);
    return !!filter && (
      parseCommaList(filter.include, { lower: false }).length > 0 ||
      parseCommaList(filter.exclude, { lower: false }).length > 0
    );
  });
  if (!given.length) return;
  const message =
    given.map((name) => 'engineOptions.' + name).join(', ') +
    ': runOnly has a filter, which wins over ' + (given.length > 1 ? 'them' : 'it');
  if (strictOf(eo)) {
    const err = new Error(message + '. (strictOptions)');
    err.code = 'INVALID_ENGINE_OPTIONS';
    err.problems = given.map((name) => ({
      path: name,
      kind: 'invalid',
      suggestion: null,
      message: 'engineOptions.' + name + ': runOnly has a filter, which wins over it'
    }));
    throw err;
  }
  try {
    console.warn('[surea11y] ' + message + '; ignored.');
  } catch {}
}

// A rule or tag list given empty ([], '', a Set with nothing in it) selects
// nothing, and every rule runs, as with no runOnly: a list built by a filter
// that came out empty got a full scan without a word (round 12, A12-12). It
// is said, and under strictOptions refused.
function warnEmptyRunOnly(runOnly, eo) {
  const empty = (v) =>
    (Array.isArray(v) && v.length === 0) ||
    (typeof v === 'string' && !v.trim()) ||
    (Object.prototype.toString.call(v) === '[object Set]' && v.size === 0);
  const named = [];
  if (Array.isArray(runOnly) || typeof runOnly === 'string') {
    if (empty(runOnly)) named.push('runOnly');
  } else if (runOnly && typeof runOnly === 'object') {
    for (const key of ['values', 'tags', 'includeRuleIds', 'includeTestIds']) {
      if (Object.prototype.hasOwnProperty.call(runOnly, key) && empty(runOnly[key])) {
        named.push('runOnly.' + key);
      }
    }
    // { type } with no values names no rule or tag, and {} names nothing
    // (round 12, R12F-10).
    const keys = Object.keys(runOnly);
    if (!keys.length) {
      emptyRunOnlyWarning('runOnly is an empty object', eo);
      return;
    }
    if (
      Object.prototype.hasOwnProperty.call(runOnly, 'type') &&
      !Object.prototype.hasOwnProperty.call(runOnly, 'values') &&
      keys.every((k) => k === 'type' || k === 'includeMode')
    ) {
      emptyRunOnlyWarning('runOnly.type has no values', eo);
      return;
    }
  }
  if (!named.length) return;
  emptyRunOnlyWarning(
    named.join(', ') + (named.length === 1 ? ' is an empty list' : ' are empty lists'),
    eo
  );
}

// An include list of engineOptions.rules, .tags or .tests given empty
// ([], '', { include: [] }) selects nothing, and every rule runs, as with no
// filter: said, and under strictOptions refused, as for runOnly (round 12,
// R12F-10). Read only where runOnly has no filter, which wins over them.
function warnEmptyOptionFilters(eo) {
  const empty = (v) =>
    (Array.isArray(v) && v.length === 0) ||
    (typeof v === 'string' && !v.trim()) ||
    (Object.prototype.toString.call(v) === '[object Set]' && v.size === 0);
  const named = [];
  for (const name of ['rules', 'tags', 'tests']) {
    const v = Object.prototype.hasOwnProperty.call(eo, name) ? eo[name] : undefined;
    if (empty(v)) named.push('engineOptions.' + name);
    else if (
      v &&
      typeof v === 'object' &&
      Object.prototype.hasOwnProperty.call(v, 'include') &&
      empty(v.include)
    ) {
      named.push('engineOptions.' + name + '.include');
    }
  }
  if (!named.length) return;
  emptyRunOnlyWarning(
    named.join(', ') + (named.length === 1 ? ' is an empty list' : ' are empty lists'),
    eo
  );
}

function emptyRunOnlyWarning(what, eo) {
  const message = what + ': it selects no rule, so every rule runs';
  if (strictOf(eo)) {
    const err = new Error(message + '. (strictOptions)');
    err.code = 'INVALID_ENGINE_OPTIONS';
    throw err;
  }
  try {
    console.warn('[surea11y] ' + message + '.');
  } catch {}
}

function resolveEffectiveRunOnly(engineOptions, runOnly) {
  // The options' and runOnly's own keys only (ownOptions).
  const eo = (engineOptions && typeof engineOptions === 'object') ? ownOptions(engineOptions) : Object.create(null);
  runOnly = ownOptions(runOnly);
  // A number or a boolean, and an object none of whose keys the engine
  // reads ({ includeRuleId: [...] }), used to run every rule, as no runOnly
  // does: a typo that looks like a full scan.
  if (runOnly !== null && runOnly !== undefined && typeof runOnly !== 'string' && typeof runOnly !== 'object') {
    throw invalidRunOnly('runOnly must be an array, a string or an object, not ' + typeof runOnly + '.');
  }
  // A Set of names is the list it holds; as an object it has no keys, which
  // read as no selection and ran every rule.
  if (Object.prototype.toString.call(runOnly) === '[object Set]') runOnly = [...runOnly];
  warnEmptyRunOnly(runOnly, eo);
  // Another kind of object (a Map, a Date) has no keys a selection reads,
  // and ran every rule.
  // By its type tag, which holds across realms (a page's object, read by
  // the bundle in another).
  if (runOnly && typeof runOnly === 'object' && !Array.isArray(runOnly)) {
    const kind = Object.prototype.toString.call(runOnly).slice(8, -1);
    if (kind !== 'Object') {
      throw invalidRunOnly('runOnly must be an array, a string or a plain object, not ' + kind + '.');
    }
  }
  if (runOnly && typeof runOnly === 'object' && !Array.isArray(runOnly)) {
    const keys = Object.keys(runOnly);
    const unknownKeys = keys.filter((k) => !RUN_ONLY_KEYS.includes(k));
    // optInTags looks like the way to unlock opt-in rules, which is
    // engineOptions.optInRules.
    const optInHint = unknownKeys.includes('optInTags')
      ? ' To unlock opt-in rules, use engineOptions.optInRules.'
      : '';
    if (unknownKeys.length && unknownKeys.length === keys.length) {
      throw invalidRunOnly('runOnly: no key named ' + unknownKeys.map((k) => '"' + k + '"').join(', ') + '; use ' + RUN_ONLY_KEYS.join(', ') + '.' + optInHint);
    }
    // Beside keys it reads, an unknown one is left out, and said so.
    if (unknownKeys.length) {
      try {
        console.warn('[surea11y] runOnly: no key named ' + unknownKeys.map((k) => '"' + k + '"').join(', ') + '; ignored.' + optInHint);
      } catch {}
    }
  }
  // runOnly as { type, values }: 'rule'/'rules' names rules, 'tag'/'tags'
  // tags, as a list or a comma-separated string. Its values are checked like
  // any rule ids or tags, and the other keys beside it (excludeTags,
  // excludeRuleIds...) still apply.
  if (runOnly && typeof runOnly === 'object' && !Array.isArray(runOnly) && runOnly.type !== undefined) {
    const kind = String(runOnly.type).trim().replace(/[A-Z]/g, asciiLowerChar);
    const rest = Object.assign(Object.create(null), runOnly);
    delete rest.type;
    delete rest.values;
    // A Set of names is read as the list it holds; passed on as it is, the
    // checks below took it for no list and ran every rule.
    const values =
      runOnly.values && typeof runOnly.values === 'object' && Object.prototype.toString.call(runOnly.values) === '[object Set]'
        ? [...runOnly.values]
        : runOnly.values;
    if (kind === 'rule' || kind === 'rules') runOnly = Object.assign(rest, { includeRuleIds: values });
    else if (kind === 'tag' || kind === 'tags') runOnly = Object.assign(rest, { tags: values });
    else throw invalidRunOnly('runOnly.type must be "rule" or "tag", not ' + optionValueText(runOnly.type) + '.');
  }
  runOnly = ownOptions(expandRunOnlyShorthand(runOnly, eo));
  // includeMode is 'and' or 'or'; anything else was read as 'and' without a
  // word, which can select nothing.
  for (const [field, value] of [
    ['runOnly.includeMode', runOnly && typeof runOnly === 'object' && !Array.isArray(runOnly) ? runOnly.includeMode : undefined],
    ['engineOptions.includeMode', eo.includeMode]
  ]) {
    if (value === undefined || value === null) continue;
    const mode = typeof value === 'string' ? value.trim().replace(/[A-Z]/g, asciiLowerChar) : '';
    if (mode === 'and' || mode === 'or') continue;
    const message = field + ' must be "and" or "or", not ' + optionValueText(value) + '; read as "and".';
    if (strictOf(eo)) throw invalidRunOnly(message);
    try {
      console.warn('[surea11y] ' + message);
    } catch {}
  }
  if (runOnly && typeof runOnly === 'object' && !Array.isArray(runOnly)) {
    if (runOnly.wcag != null) checkWcagTarget(runOnly.wcag);
    if (runOnly.bestPractices !== undefined && typeof runOnly.bestPractices !== 'boolean') {
      throw invalidRunOnly(
        'runOnly.bestPractices must be true or false, not ' + optionValueText(runOnly.bestPractices) + '.'
      );
    }
  }
  const requestedProfile = normalizeProfileName(eo.profile);

  if (hasAnyRunOnlyKeys(runOnly)) {
    warnFiltersBesideRunOnly(eo);
    const selection = normalizeRunOnly(runOnly);
    canonicalizeRuleIds(selection, eo);
    checkSelectionNames(
      [
        { field: 'runOnly.includeRuleIds', values: selection.includeRuleIds, kind: 'rule', include: true },
        { field: 'runOnly.tags', values: selection.tags, kind: 'tag', include: true },
        { field: 'runOnly.includeTestIds', values: selection.includeTestIds, kind: 'rule', include: true },
        { field: 'runOnly.excludeRuleIds', values: selection.excludeRuleIds, kind: 'rule' },
        { field: 'runOnly.excludeTestIds', values: selection.excludeTestIds, kind: 'rule' },
        { field: 'runOnly.excludeTags', values: selection.excludeTags, kind: 'tag' }
      ],
      eo,
      { otherIncludes: !!(selection.wcag || selection.bestPractices) }
    );
    // Only engineOptions.optInRules unlocks, and only a profile names its own
    // tag, waives a criterion's rollup or runs rules for its standard; a
    // caller's runOnly does none of these.
    selection.optInTags = [];
    selection.ownTags = [];
    selection.excludeRollupIds = [];
    selection.standardRuleIds = [];
    return applyOptInRules(enforceKnownProfile(applyProfile(selection, requestedProfile), eo), eo.optInRules);
  }

  warnEmptyOptionFilters(eo);
  const mode = normalizeIncludeMode(eo.includeMode);

  // { include, exclude }; a bare list or string is the include list, as
  // runOnly takes one. As an object with neither key it ran every rule.
  const includeExclude = includeExcludeOf;
  const rules = includeExclude(eo.rules);
  const tags = includeExclude(eo.tags);
  const tests = includeExclude(eo.tests);

  const includeRuleIds = parseCommaList(rules && rules.include, { lower: false });
  const excludeRuleIds = parseCommaList(rules && rules.exclude, { lower: false });

  const includeTags = parseCommaList(tags && tags.include, { lower: true });
  const excludeTags = parseCommaList(tags && tags.exclude, { lower: true });

  const includeTestIds = parseCommaList(tests && tests.include, { lower: false });
  const excludeTestIds = parseCommaList(tests && tests.exclude, { lower: false });

  const out = Object.assign(Object.create(null), {
    includeMode: mode,
    tags: includeTags,
    excludeTags,
    includeRuleIds,
    excludeRuleIds,
    includeTestIds,
    excludeTestIds
  });
  canonicalizeRuleIds(out, eo);
  checkSelectionNames(
    [
      { field: 'engineOptions.rules.include', values: out.includeRuleIds, kind: 'rule', include: true },
      { field: 'engineOptions.tags.include', values: includeTags, kind: 'tag', include: true },
      { field: 'engineOptions.tests.include', values: out.includeTestIds, kind: 'rule', include: true },
      { field: 'engineOptions.rules.exclude', values: out.excludeRuleIds, kind: 'rule' },
      { field: 'engineOptions.tests.exclude', values: out.excludeTestIds, kind: 'rule' },
      { field: 'engineOptions.tags.exclude', values: excludeTags, kind: 'tag' }
    ],
    eo
  );

  return applyOptInRules(enforceKnownProfile(applyProfile(out, requestedProfile), eo), eo.optInRules);
}

function ruleIdMatches(candidate, ruleId, engineTag) {
  if (!candidate || !ruleId) return false;
  if (candidate === ruleId) return true;

  const prefix = (engineTag ? String(engineTag) : '') + '-';
  if (ruleId.startsWith(prefix) && candidate === ruleId.slice(prefix.length)) return true;
  if (candidate.startsWith(prefix) && candidate.slice(prefix.length) === ruleId) return true;

  return false;
}

function buildCompositeRuleIndex() {
  const idx = Object.create(null);
  if (!Array.isArray(COMPOSITE_RULES)) return idx;

  for (const entry of COMPOSITE_RULES) {
    if (!entry || typeof entry !== 'object') continue;
    const id = typeof entry.id === 'string' ? entry.id.trim() : String(entry.id || '').trim();
    if (!id) continue;

    const checksIds = Array.isArray(entry.checksIds)
      ? entry.checksIds.map(String).map((s) => s.trim()).filter(Boolean)
      : [];

    if (checksIds.length) idx[id] = checksIds;
  }

  return idx;
}

const COMPOSITE_RULE_INDEX = buildCompositeRuleIndex();

// The criteria of each WCAG rollup, by id: a custom rule mapped to one of
// them is one of its rules (rollupMembers, #179). A standard's own rollups
// aren't listed.
function buildCompositeWcagScIndex() {
  const idx = Object.create(null);
  if (!Array.isArray(COMPOSITE_RULES)) return idx;
  for (const entry of COMPOSITE_RULES) {
    const id = entry && typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!id || (entry.meta && entry.meta.standard)) continue;
    const sc = entry.meta && Array.isArray(entry.meta.wcagSc) ? entry.meta.wcagSc.map(String) : [];
    if (sc.length) idx[id] = sc;
  }
  return idx;
}

const COMPOSITE_WCAG_SC_INDEX = buildCompositeWcagScIndex();

// The opt-in tags each standard's own rollup carries (its standard's rule
// tag), by rollup id. Naming such a rollup asks for its
// standard, so it unlocks the opt-in rules it groups.
function buildOptInCompositeTags() {
  const out = Object.create(null);
  if (!Array.isArray(COMPOSITE_RULES)) return out;
  for (const entry of COMPOSITE_RULES) {
    const id = entry && typeof entry.id === 'string' ? entry.id.trim() : '';
    const optIn = id ? optInTagsOf({ ruleId: id }) : [];
    if (optIn.length) out[id] = optIn;
  }
  return out;
}

const OPT_IN_COMPOSITE_TAGS = buildOptInCompositeTags();

// A composite id, with or without the engine's legacy "<tag>-" prefix, as an
// atomic rule id may carry it.
function compositeIdOf(candidateId) {
  const id = typeof candidateId === 'string' ? candidateId.trim() : '';
  if (!id) return '';
  if (COMPOSITE_RULE_INDEX[id]) return id;
  const prefix = String(ENGINE_TAG) + '-';
  return id.startsWith(prefix) && COMPOSITE_RULE_INDEX[id.slice(prefix.length)] ? id.slice(prefix.length) : '';
}

function expandCompositeRuleId(candidateId) {
  const id = compositeIdOf(candidateId);
  if (!id) return null;
  const checksIds = COMPOSITE_RULE_INDEX[id];
  return Array.isArray(checksIds) && checksIds.length ? checksIds : null;
}

// Whether def is one of the rules of the rollup a composite id names: on its
// list, or a custom rule mapped to one of its criteria.
function isCompositeMember(candidateId, def) {
  const expanded = expandCompositeRuleId(candidateId);
  if (!expanded) return false;
  if (expanded.includes(def.ruleId)) return true;
  const sc = COMPOSITE_WCAG_SC_INDEX[compositeIdOf(candidateId)];
  return (
    !!def.custom && !!sc && Array.isArray(def.wcagSc) && def.wcagSc.some((x) => sc.includes(x))
  );
}

function ruleMatchesRunOnly(def, runOnly, engineTag) {
  const norm = selectionOf(runOnly);
  const includeMode = normalizeIncludeMode(norm.includeMode);

  const defTags = Array.isArray(def.tags) ? def.tags.map((t) => String(t).replace(/[A-Z]/g, asciiLowerChar)) : [];

  const hasRuleInclude = norm.includeRuleIds.length > 0;
  const hasTestInclude = norm.includeTestIds.length > 0;
  const hasTagInclude = norm.tags.length > 0 || norm.ownTags.length > 0;

  // An opt-in rule runs only when asked for: its tag is among the include
  // tags, its id is included directly, a rollup of its own standard that
  // groups it is included by id, or engineOptions.optInRules unlocked its
  // tag. Nothing else selects it, not a default run, a WCAG tag set or a WCAG
  // rollup id, so a scan that does not target the standard never reports a
  // failure only that standard defines.
  const optInTags = optInTagsOf(def);
  if (optInTags.length) {
    const askedByTag = optInTags.some(
      (t) => norm.tags.includes(t) || norm.ownTags.includes(t) || norm.optInTags.includes(t)
    );
    const askedById = norm.includeRuleIds
      .concat(norm.includeTestIds)
      .some((id) => ruleIdMatches(id, def.ruleId, engineTag || ENGINE_TAG));
    const askedByRollup = norm.includeRuleIds.some((id) => {
      // Read through the legacy prefix, as expandCompositeRuleId does.
      const rollupTags = OPT_IN_COMPOSITE_TAGS[compositeIdOf(String(id))];
      const expanded = rollupTags ? expandCompositeRuleId(id) : null;
      return !!expanded && expanded.includes(def.ruleId) && rollupTags.some((t) => optInTags.includes(t));
    });
    if (!askedByTag && !askedById && !askedByRollup) return false;
  }

  let idMatch = true;
  let tagMatch = true;

  if (hasRuleInclude) {
    idMatch = norm.includeRuleIds.some((ruleId) => {
      // 1) Direct match always wins (this allows selecting the composite itself)
      if (ruleIdMatches(ruleId, def.ruleId, engineTag || ENGINE_TAG)) return true;
      
      // 2) If candidate is a composite id, include atomic children as well
      if (expandCompositeRuleId(ruleId)) return isCompositeMember(ruleId, def);
      
      return false;
    });
  }

  if (hasTestInclude) {
    const testMatch = norm.includeTestIds.some((id) => ruleIdMatches(id, def.ruleId, engineTag || ENGINE_TAG));
    idMatch = hasRuleInclude ? (idMatch && testMatch) : testMatch;
  }

  if (hasTagInclude) {
    // A profile's own tag matches only the rules and rollups its standard
    // brings.
    tagMatch =
      defTags.some((t) => norm.tags.includes(t)) ||
      optInTags.some((t) => norm.ownTags.includes(t));
  }

  // Includes
  const hasAnyIdInclude = hasRuleInclude || hasTestInclude;

  // A selection that includes nothing runs every rule but the best-practice
  // ones, which run only when asked for. A custom rule, or an opt-in one that
  // got here, was asked for.
  let included =
    !!def.custom || optInTags.length > 0 || !defTags.includes(BEST_PRACTICE_TAG);
  if (hasAnyIdInclude || hasTagInclude) {
    if (includeMode === 'or' && hasAnyIdInclude && hasTagInclude) {
      included = idMatch || tagMatch;
    } else {
      // 'and' semantics (or only one include dimension present)
      included = (!hasAnyIdInclude || idMatch) && (!hasTagInclude || tagMatch);
    }
  }

  // A WCAG target (runOnly.wcag) adds the rules for its criteria to what the
  // ids and tags include, and runOnly.bestPractices the best-practice rules:
  // the union of them all. A rule naming no criterion is not part of a
  // target; the best-practice rules are those.
  if (norm.wcag || norm.bestPractices) {
    const inTarget =
      !!norm.wcag && wcagCriteriaOfDef(def).some((sc) => criterionInWcagTarget(sc, norm.wcag));
    const isBestPractice = norm.bestPractices && defTags.includes(BEST_PRACTICE_TAG);
    included = inTarget || isBestPractice || ((hasAnyIdInclude || hasTagInclude) && included);
  }
  if (!included) return false;

  // Excludes (always subtractive; apply after include)
  return !ruleExcludedByRunOnly(def, runOnly, engineTag);
}

// Whether the selection's excludes leave def out: its id, a rollup's id that
// groups it, or one of its tags. A profile's exclusions are among them
// (applyProfile).
function ruleExcludedByRunOnly(def, runOnly, engineTag) {
  const norm = selectionOf(runOnly);
  // A rollup a profile waives, by its own id only.
  if (norm.excludeRollupIds.some((id) => ruleIdMatches(id, def.ruleId, engineTag || ENGINE_TAG))) {
    return true;
  }
  if (norm.excludeRuleIds.length) {
    const blocked = norm.excludeRuleIds.some((ruleId) => {
      // 1) Direct match excludes the composite itself (and any atomic with same id)
      if (ruleIdMatches(ruleId, def.ruleId, engineTag || ENGINE_TAG)) return true;
  
      // 2) If candidate is a composite id, exclude its atomic children too
      if (expandCompositeRuleId(ruleId)) return isCompositeMember(ruleId, def);
  
      return false;
    });
    if (blocked) return true;
  }

  if (norm.excludeTestIds.length) {
    const blocked = norm.excludeTestIds.some((id) => ruleIdMatches(id, def.ruleId, engineTag || ENGINE_TAG));
    if (blocked) return true;
  }

  if (norm.excludeTags.length) {
    const defTags = Array.isArray(def.tags) ? def.tags.map((t) => String(t).replace(/[A-Z]/g, asciiLowerChar)) : [];
    if (defTags.some((t) => norm.excludeTags.includes(t))) return true;
  }

  return false;
}

// Whether the selection names a rule on its own, rather than through a
// criterion it selects: by the rule's id (a profile's rule list included), by
// a tag that is no WCAG tag (a standard's or checklist's own, say), by the
// opt-in tags of a standard's profile or of engineOptions.optInRules, or as a
// best-practice rule. A rule brought in by a rollup's id, a version or level
// tag, a WCAG target or a WCAG profile is not: those select its criteria. Nor
// is one a standard's profile runs only because its standard maps it: the
// profile names it for that standard, whose requirements the scan reports.
// The scan reports the criteria of a rule named on its own that ran, whether
// or not the selection selects them (rollupCompositeResults).
function ruleNamedOnItsOwn(def, runOnly, engineTag) {
  const norm = selectionOf(runOnly);
  const tag = String(engineTag || ENGINE_TAG);
  const forStandard = norm.standardRuleIds.some((id) => ruleIdMatches(id, def.ruleId, tag));
  if (
    !forStandard &&
    norm.includeRuleIds.concat(norm.includeTestIds).some((id) => ruleIdMatches(id, def.ruleId, tag))
  ) {
    return true;
  }
  const defTags = Array.isArray(def.tags) ? def.tags.map((t) => String(t).replace(/[A-Z]/g, asciiLowerChar)) : [];
  // The engine's own tag is on every rule and rollup, so it names them all.
  const namesCriteria = (t) => isWcagTag(t) || t === tag.replace(/[A-Z]/g, asciiLowerChar);
  if (defTags.some((t) => norm.tags.includes(t) && !namesCriteria(t))) return true;
  if (optInTagsOf(def).some((t) => norm.ownTags.includes(t) || norm.optInTags.includes(t))) return true;
  return norm.bestPractices && defTags.includes(BEST_PRACTICE_TAG);
}

// The criteria whose tags (wcag244) select a rule: no rollup carries one, so
// the selection names the rule for those criteria, and the scan reports them
// (rollupCompositeResults), not the rule's other criteria.
function criteriaNamingRule(def, runOnly) {
  const norm = selectionOf(runOnly);
  const defTags = Array.isArray(def.tags) ? def.tags.map((t) => String(t).replace(/[A-Z]/g, asciiLowerChar)) : [];
  return defTags
    .filter((t) => norm.tags.includes(t) && Object.prototype.hasOwnProperty.call(WCAG_SC_BY_TAG, t))
    .map((t) => WCAG_SC_BY_TAG[t]);
}

function normalizeRuleResult(def, raw, schemaVersion, policy, helpers, excluding) {
  if (!policy || typeof policy !== 'object') {
    throw new Error('normalizeRuleResult requires a resolved policy');
  }
  const pol = policy;
  // The rule's result and its occurrences are worked on as copies with no
  // prototype, so a field the rule left out is never read from, nor refused
  // by, Object.prototype (round 12, R12F-1 to R12F-6); they are handed back
  // as plain objects.
  const bare = (x) => Object.assign(Object.create(null), x);
  const out = bare(raw && typeof raw === 'object' ? raw : null);
  if (Array.isArray(out.occurrences)) {
    out.occurrences = out.occurrences.map((o) =>
      o && typeof o === 'object' && !Array.isArray(o) ? bare(o) : o
    );
  }
  out.ruleId = def.ruleId;
  
  // NOTE: title and description are included here (already localized)
  // so consumers do not need to rejoin with the rule catalog.
  out.title = def.title;
  out.description = def.description;
  out.i18n = def.i18n || null;
  // A variant (src/core/rule-variants.js) names the rule it runs, and that
  // rule's titleKey, whose prefix keys the base's messages and steps.
  const variant = def.variant && typeof def.variant === 'object' ? def.variant : null;
  // A rule's own result can't claim one, nor what the engine says of the
  // walk up from its elements (ancestorWalkLimit) or of what it dropped in
  // excluded areas (excludedOccurrences), below.
  delete out.variantOf;
  delete out.ancestorWalkLimit;
  delete out.excludedOccurrences;
  if (variant && typeof variant.of === 'string' && variant.of) {
    out.variantOf = variant.of;
    if (out.i18n && variant.messages && typeof variant.messages.from === 'string') {
      out.i18n = { ...out.i18n, variantOfTitleKey: variant.messages.from + '_title' };
    }
  }

  // An occurrence's tier is fail, cantTell or pass, read in any case
  // ('FAIL' is fail). Any other value is dropped, so the occurrence takes
  // the rule's outcome, and said in error: a custom rule's 'bogus' reached
  // every reporter as it was.
  if (Array.isArray(out.occurrences)) {
    const TIERS = { fail: 'fail', canttell: 'cantTell', pass: 'pass' };
    const unread = [];
    out.occurrences = out.occurrences.map((o) => {
      if (!o || typeof o !== 'object' || o.occurrenceOutcome === undefined || o.occurrenceOutcome === null) return o;
      const given = o.occurrenceOutcome;
      const key = typeof given === 'string' ? given.trim().replace(/[A-Z]/g, asciiLowerChar) : '';
      const tier = Object.prototype.hasOwnProperty.call(TIERS, key) ? TIERS[key] : null;
      if (tier === given) return o;
      const next = bare(o);
      if (tier) next.occurrenceOutcome = tier;
      else {
        delete next.occurrenceOutcome;
        unread.push(given);
      }
      return next;
    });
    if (unread.length) {
      let named = '';
      for (const v of unread.filter((v, i) => unread.indexOf(v) === i)) {
        let text;
        try {
          text = JSON.stringify(v);
        } catch {
          text = undefined;
        }
        named += (named ? ', ' : '') + (text === undefined ? typeof v : text);
      }
      out.error =
        (out.error ? String(out.error) + ' | ' : '') +
        'The rule returned occurrenceOutcome ' + named + ', which is not one of fail, cantTell, pass; those occurrences take the outcome of the rule.';
    }
  }

  if (!pol.allowedOutcomes.includes(out.outcome)) {
    if (['fail', 'pass', 'cantTell', 'notApplicable'].includes(out.outcome)) {
      // An outcome the policy doesn't allow: the rule completed, and a person
      // is asked instead. policyOutcome keeps what the rule found.
      out.policyOutcome = out.outcome;
    } else {
      // Say why, so a custom rule returning 'failed' or 'inapplicable' finds
      // out instead of reading an unexplained cantTell.
      const given = out.outcome === undefined ? 'no outcome' : 'outcome ' + JSON.stringify(out.outcome);
      out.error = (out.error ? String(out.error) + ' | ' : '') + 'The rule returned ' + given + ', which is not one of ' + pol.allowedOutcomes.join(', ') + '; reported as cantTell.';
    }
    out.outcome = 'cantTell';
  }

  // Nothing is reported on an element the caller left out
  // (engineOptions.excludeSelectors, global or for this rule): core's rules
  // skip them, and a rule that walks the document itself and forgets is held
  // to it here. What was dropped is said beside the result and in error, so
  // the rule's author finds out; a rule left with no occurrence found
  // nothing outside those areas, so it is notApplicable, as core can't tell
  // whether the rest of the page passed. A result left with occurrences
  // takes the outcome they say: a fail whose fail-tier occurrences were all
  // dropped is no longer a fail (cantTell while a question is left, pass when
  // only passes are), and a cantTell left with only passes passes. An
  // occurrence with no tier takes the outcome the rule gave. Nothing to do
  // without exclusions: isExcluded answers at once, from a cache, for each
  // occurrence.
  if (
    Array.isArray(out.occurrences) &&
    out.occurrences.length &&
    helpers &&
    (typeof helpers.isOccurrenceExcluded === 'function' || typeof helpers.isExcluded === 'function')
  ) {
    // An occurrence named only by a selector that matches several elements
    // is dropped only when every one of them is excluded: read as its first
    // match, it was dropped whatever element the rule meant. One some of
    // whose matches are excluded is kept, and said to be ambiguous (round
    // 12, A12-16).
    let ambiguous = 0;
    const matchesOf = (o) => {
      if (o.__node || typeof o.selector !== 'string' || !o.selector) return null;
      if (Array.isArray(o.shadowHostSelectors) && o.shadowHostSelectors.length) return null;
      if (typeof document === 'undefined' || !document) return null;
      try {
        const found = [...createSafeDom().querySelectorAll(document, o.selector)];
        return found.length > 1 ? found : null;
      } catch {
        return null;
      }
    };
    const kept = out.occurrences.filter((o) => {
      if (!o || typeof o !== 'object') return true;
      try {
        if (typeof helpers.isOccurrenceExcluded === 'function') {
          // Looked up only while an area is left out for the rule: a
          // selector can be slow to match, and every scan has none.
          const matches = excluding === true ? matchesOf(o) : null;
          if (matches) {
            let excluded = 0;
            for (const el of matches) if (helpers.isOccurrenceExcluded({ __node: el }) === true) excluded++;
            if (excluded === matches.length) return false;
            if (excluded) ambiguous++;
            return true;
          }
          return helpers.isOccurrenceExcluded(o) !== true;
        }
        return !o.__node || helpers.isExcluded(o.__node) !== true;
      } catch {
        return true;
      }
    });
    if (ambiguous) {
      out.error =
        (out.error ? String(out.error) + ' | ' : '') +
        'The rule reported ' + ambiguous + ' occurrence' + (ambiguous === 1 ? '' : 's') +
        ' by a selector alone that matches elements both inside and outside the areas left out with excludeSelectors; kept, as which element was meant is ambiguous. Report the element (__node) instead.';
    }
    const dropped = out.occurrences.length - kept.length;
    if (dropped > 0) {
      const given = out.outcome;
      const tierOf = (o) =>
        o && typeof o === 'object' && typeof o.occurrenceOutcome === 'string' ? o.occurrenceOutcome : given;
      out.occurrences = kept;
      out.excludedOccurrences = { dropped };
      let outcome = given;
      if (given === 'fail' || given === 'cantTell' || given === 'pass') {
        if (!kept.length) {
          outcome = 'notApplicable';
        } else {
          const tiers = kept.map(tierOf);
          if (tiers.includes('fail')) outcome = given === 'fail' ? 'fail' : given;
          else if (tiers.includes('cantTell')) outcome = given === 'pass' ? 'pass' : 'cantTell';
          else if (tiers.every((x) => x === 'pass')) outcome = 'pass';
        }
      }
      // What the rule could have reported: a manual rule's fail is a
      // cantTell (below), so it never claims to have been a fail.
      const reported =
        given === 'fail' && pol.coerceManualFailToCantTell && def.type === 'manual' ? 'cantTell' : given;
      if (outcome !== given) {
        if (outcome !== reported) out.excludedOccurrences.coercedFrom = reported;
        out.outcome = outcome;
        delete out.policyOutcome;
      } else if (out.policyOutcome === 'fail' && !kept.some((o) => tierOf(o) === 'fail')) {
        // A fail the policy turned into a question, whose failures were all
        // dropped: there is no fail left to keep.
        delete out.policyOutcome;
      }
      out.error =
        (out.error ? String(out.error) + ' | ' : '') +
        'The rule reported ' + dropped + ' occurrence' + (dropped === 1 ? '' : 's') +
        ' on elements left out with excludeSelectors; dropped. A rule that walks the document itself should skip them (helpers.isExcluded).';
    }
  }

  // The outcome agrees with its occurrences' tiers, which are the more
  // specific: a fail-tier occurrence makes it fail, and a fail whose
  // occurrences are all cantTell-tier is cantTell. The reporters read
  // different layers (SARIF and JUnit the tiers, EARL and baselines the
  // outcome), so a rule returning them at odds was a failure to one and not
  // to another. Core's rules never return them at odds; a custom or pack
  // rule can. An occurrence with no tier takes the outcome's.
  {
    const tiers = Array.isArray(out.occurrences)
      ? out.occurrences.map((o) => (o && typeof o === 'object' ? o.occurrenceOutcome : undefined))
      : [];
    // An occurrence with no tier has the outcome's. The outcome is the
    // worst of them: fail if any fails, cantTell if any asks, pass when all
    // pass; the same table the exclusion filter above settles by.
    const eff = tiers.map((x) => x || out.outcome);
    if (eff.includes('fail')) out.outcome = 'fail';
    else if (eff.includes('cantTell')) out.outcome = 'cantTell';
    else if (eff.length && eff.every((x) => x === 'pass')) out.outcome = 'pass';
    // A fail the policy doesn't allow stays cantTell, whichever layer said
    // fail, and its fail-tier occurrences go with it, as a manual rule's do:
    // otherwise the tiers would undo the policy above.
    if (out.outcome === 'fail' && !pol.allowedOutcomes.includes('fail')) {
      out.policyOutcome = 'fail';
      out.outcome = 'cantTell';
      if (Array.isArray(out.occurrences)) out.occurrences = out.occurrences.map((o) =>
        o && typeof o === 'object' && o.occurrenceOutcome === 'fail' ? Object.assign(bare(o), { occurrenceOutcome: 'cantTell' }) : o
      );
    }
  }

  out.outcomeNormalized =
    out.outcome === 'notApplicable' ? 'inapplicable' : out.outcome;
    
    const echoedOutput = ownValue(out.engineOptions, 'output');
    const output = (echoedOutput && typeof echoedOutput === 'object') ? echoedOutput : null;

  const includeSelector = !(output && switchOf(ownValue(output, 'includeSelector')) === false);
  const includeHtml = !(output && switchOf(ownValue(output, 'includeHtml')) === false);

  const needsDetails = (out.outcome === 'fail' || out.outcome === 'cantTell');

  // Manual rules must never "fail" automatically
  if (pol.coerceManualFailToCantTell && def.type === 'manual' && out.outcome === 'fail') {
    out.outcome = 'cantTell';
    out.outcomeNormalized = 'cantTell';
    // Its fail-tier occurrences go with it, or the reporters that read tiers
    // would still count a failure.
    if (Array.isArray(out.occurrences)) {
      out.occurrences = out.occurrences.map((o) =>
        o && typeof o === 'object' && o.occurrenceOutcome === 'fail' ? Object.assign(bare(o), { occurrenceOutcome: 'cantTell' }) : o
      );
    }
    out.error = (out.error ? String(out.error) + ' | ' : '') + 'Manual rules cannot return outcome=fail; coerced to cantTell.';
  }

  // A severity outside the documented set falls back to the rule's own.
  if (out.severity && !['minor', 'moderate', 'serious', 'critical'].includes(out.severity)) {
    out.error = (out.error ? String(out.error) + ' | ' : '') + 'The rule returned severity ' + JSON.stringify(out.severity) + ', which is not one of minor, moderate, serious, critical; reported with its default severity.';
    out.severity = def.defaultSeverity;
  }
  out.severity = out.severity || def.defaultSeverity;

  let conf = out.confidence;
  if (!pol.allowedConfidence.includes(conf)) conf = def.defaultConfidence;
  out.confidence = conf;

  out.type = def.type;

  // Standards-only metadata passthrough for traceability
  out.meta = {
    ruleId: def.ruleId,
    ruleInterfaceVersion: def.ruleInterfaceVersion,
    ruleVersion: def.ruleVersion,
    normative: def.normative,
    atomic: def.atomic,
    deprecated: !!def.deprecated,
    deprecation: def.deprecation || null,
    category: def.category || null,
    // Where to read how to fix it, and the rule's tags (its own and the
    // engine's): reporters show both, a custom rule's included.
    helpUrl: typeof def.helpUrl === 'string' ? def.helpUrl : '',
    tags: Array.isArray(def.tags) ? def.tags.slice() : [],
    normativeMappings: Array.isArray(def.normativeMappings) ? def.normativeMappings.map((o) => ({ ...o })) : [],
    standard: def.standard || null,
    applicability: def.applicability || '',
    expectation: def.expectation || '',
    references: Array.isArray(def.references) ? def.references.slice() : [],
    requirements: def.requirements || null,
    mappings: def.mappings || null
  };

  out.schemaVersion = schemaVersion;

  // A rule that declares meta.margin hands over the elements that met its
  // threshold; the closest becomes the result's margin (src/core/margin.js).
  // Whatever a rule put in these fields itself, only the resolved one stays.
  const resolvedMargin = def.margin
    ? resolveMargin(def.margin, out.marginCandidates, out.measuredCount, helpers, { includeSelector })
    : null;
  delete out.marginCandidates;
  delete out.measuredCount;
  if (resolvedMargin) out.margin = resolvedMargin;
  else delete out.margin;

  const occ = Array.isArray(out.occurrences) ? out.occurrences : [];
  // Fail-tier occurrences made questions because the walk up from their
  // element stopped at its limit (helpers.hasTruncatedAncestorWalk).
  let __beyondWalkLimit = 0;
  const __walkLimit =
    helpers && typeof helpers.hasTruncatedAncestorWalk === 'function'
      ? helpers.hasTruncatedAncestorWalk.limit
      : null;
  // Uncertainty codes outside the closed set, dropped and noted in error.
  const __invalidUncertaintyCodes = [];
  const __unknownSeverityKeys = [];
  const __unmatchedSeverityCodes = [];
  // Each criterion translated once per result, not once per finding.
  const __severityBands = new Map();
  const bandFor = (key) => {
    if (!__severityBands.has(key)) {
      const g = def.severities.find((x) => x.key === key) || null;
      __severityBands.set(key, g ? { g, entry: severityEntry(g, out.engineOptions || null) } : null);
    }
    return __severityBands.get(key);
  };
  const byReasonCode = new Map();
  if (Array.isArray(def.severities)) {
    for (const g of def.severities) {
      for (const c of Array.isArray(g.reasonCodes) ? g.reasonCodes : []) byReasonCode.set(c, g.key);
    }
  }
  out.occurrences = occ.map((item) => {
    const o = bare(item && typeof item === 'object' ? item : null);

    // Engine-side finalization (only if rule reported a node)
    const node = o.__node || null;
    if (node) delete o.__node;

    // An element nested deeper than the walk up from it goes: the engine has
    // not seen every element around it, any of which may hide it, so a fail
    // on it becomes a question. The rule's verdict on every other element
    // stands.
    if (
      node &&
      out.outcome === 'fail' &&
      o.occurrenceOutcome !== 'cantTell' &&
      typeof __walkLimit === 'number'
    ) {
      let beyond = false;
      try {
        beyond = helpers.hasTruncatedAncestorWalk(node) === true;
      } catch {}
      if (beyond) {
        __beyondWalkLimit += 1;
        o.occurrenceOutcome = 'cantTell';
        o.uncertainty = {
          code: 'not-computable',
          needed:
            'Whether this element is exposed: it is nested deeper than the ' +
            __walkLimit +
            ' ancestors the engine reads, so it could not check the elements around it.',
          evidence: { ancestorWalkLimit: __walkLimit }
        };
        delete o.lean;
        const eo = out.engineOptions || null;
        const key = 'engine_review_ancestorWalkLimit_';
        o.howToCheck = {
          steps: [1, 2, 3].map((n) => t(key + 'step' + n, '', null, eo)),
          passWhen: t(key + 'pass', '', null, eo),
          failWhen: t(key + 'fail', '', null, eo)
        };
      }
    }

    if (needsDetails && node && helpers && typeof helpers === 'object') {
      if (includeSelector && (!o.selector || typeof o.selector !== 'string')) {
        try {
          o.selector = (typeof helpers.buildSelector === 'function') ? String(helpers.buildSelector(node) || '') : '';
        } catch {
          o.selector = '';
        }
      }
      if (includeHtml && (!o.html || typeof o.html !== 'string')) {
        try {
          o.html = (typeof helpers.getOuterHtmlSnippet === 'function') ? String(helpers.getOuterHtmlSnippet(node) || '') : '';
        } catch {
          o.html = '';
        }
      }
      // An element in a shadow tree: its selector holds inside its shadow
      // root, and these lead there from the document.
      if (includeSelector && typeof helpers.buildShadowHostSelectors === 'function') {
        try {
          const hostSelectors = helpers.buildShadowHostSelectors(node);
          if (hostSelectors) o.shadowHostSelectors = hostSelectors;
        } catch {}
      }
    }

    // A more robust element-identity mechanism than the CSS selector string
    // alone (see dom-helpers.js's buildStructuralPath for the full
    // rationale) -- computed centrally here, for every occurrence, rather
    // than requiring each of the ~124 rules to compute it themselves.
    // Prefers the actual element reference (node, when the rule reported
    // one); falls back to re-resolving via the occurrence's own selector
    // otherwise, same as buildStructuralPath already does internally.
    if (needsDetails && helpers && typeof helpers.buildStructuralPath === 'function') {
      try {
        o.structuralPath = helpers.buildStructuralPath(node, o.selector);
      } catch {
        o.structuralPath = null;
      }
    } else {
      o.structuralPath = null;
    }

    // Enforce string types (deterministic / no-throw)
    if (typeof o.selector !== 'string') o.selector = '';
    if (typeof o.summary !== 'string') o.summary = '';
    if (typeof o.hint !== 'string') o.hint = '';
    if (typeof o.html !== 'string') o.html = '';

    // Uncertainty describes a cantTell-tier finding; on a fail-tier occurrence
    // it would claim the rule both decided and did not, so it is dropped.
    const occTier =
      (o.occurrenceOutcome === 'fail' || o.occurrenceOutcome === 'cantTell')
        ? o.occurrenceOutcome
        : out.outcome;
    const normalizedUncertainty =
      occTier === 'cantTell' ? normalizeUncertainty(o.uncertainty) : null;
    if (normalizedUncertainty) o.uncertainty = normalizedUncertainty;
    else {
      if (occTier === 'cantTell' && o.uncertainty && typeof o.uncertainty === 'object') {
        const code = JSON.stringify(o.uncertainty.code === undefined ? null : o.uncertainty.code);
        if (!__invalidUncertaintyCodes.includes(code)) __invalidUncertaintyCodes.push(code);
      }
      delete o.uncertainty;
    }

    // A lean says which way a cantTell points; on a decided occurrence it has
    // nothing to say, so it is dropped there, as uncertainty is.
    const normalizedLean = occTier === 'cantTell' ? normalizeLean(o.lean) : null;
    if (normalizedLean) {
      const li = normalizedLean.i18n;
      const params = (li && li.params) || {};
      if (li && li.whyKey) normalizedLean.why = t(li.whyKey, normalizedLean.why, params, out.engineOptions || null);
      if (li && li.cautionKey && normalizedLean.caution)
        normalizedLean.caution = t(li.cautionKey, normalizedLean.caution, params, out.engineOptions || null);
      // How often a lean of this rule, code and direction was right, where
      // it was counted against enough ACT test cases (scripts/measure-leans.js).
      if (!normalizedLean.measured) {
        const details = o.data && o.data.details;
        const code = details && typeof details.reasonCode === 'string' && details.reasonCode ? details.reasonCode : 'DEFAULT';
        const byCode = Object.prototype.hasOwnProperty.call(LEAN_MEASURES.leans, out.ruleId) ? LEAN_MEASURES.leans[out.ruleId] : null;
        const byToward = byCode && Object.prototype.hasOwnProperty.call(byCode, code) ? byCode[code] : null;
        const m = byToward && Object.prototype.hasOwnProperty.call(byToward, normalizedLean.toward) ? byToward[normalizedLean.toward] : null;
        if (m && m.cases >= LEAN_MEASURES.minCases) {
          normalizedLean.measured = { agreed: m.agreed, cases: m.cases };
          if (LEAN_MEASURES.corpus) normalizedLean.measured.corpus = LEAN_MEASURES.corpus;
          if (LEAN_MEASURES.coreVersion) normalizedLean.measured.coreVersion = LEAN_MEASURES.coreVersion;
        }
      }
      o.lean = normalizedLean;
    } else delete o.lean;

    // A rule that grades its findings (meta.severities) names the criterion
    // each one meets, or lets the engine pick it: a rule's only criterion, or
    // the one whose reasonCodes hold the finding's. The finding takes its
    // severity and its reason. Only a failing or undecided finding has one.
    const named =
      o.severityBasis && typeof o.severityBasis === 'object' && typeof o.severityBasis.key === 'string'
        ? o.severityBasis.key
        : null;
    const graded = o.occurrenceOutcome !== 'pass' && (occTier === 'fail' || occTier === 'cantTell');
    const findingCode = o.data && o.data.details && typeof o.data.details.reasonCode === 'string'
      ? o.data.details.reasonCode
      : null;
    let basisKey = named;
    if (!basisKey && graded && Array.isArray(def.severities)) {
      if (def.severities.length === 1) basisKey = def.severities[0].key;
      else {
        const byCode = findingCode ? byReasonCode.get(findingCode) : null;
        if (byCode) basisKey = byCode;
        else if (findingCode !== 'FAIL_WITHOUT_OCCURRENCE' && !__unmatchedSeverityCodes.includes(findingCode || '(none)')) {
          __unmatchedSeverityCodes.push(findingCode || '(none)');
        }
      }
    }
    const cached = graded && basisKey && Array.isArray(def.severities) ? bandFor(basisKey) : null;
    if (cached) {
      const { g: band, entry } = cached;
      o.severity = entry.severity;
      o.severityBasis = {
        key: entry.key,
        why: entry.why,
        ...(band.i18n && band.i18n.whyKey ? { i18n: { whyKey: band.i18n.whyKey } } : {})
      };
    } else {
      if (basisKey && graded && Array.isArray(def.severities) && !__unknownSeverityKeys.includes(basisKey)) {
        __unknownSeverityKeys.push(basisKey);
      }
      // A rule that declares no levels keeps what it put on its findings, but a variant's
      // keys are its base's code's, not its own.
      if (Array.isArray(def.severities)) {
        delete o.severity;
        delete o.severityBasis;
      } else if (def.variant) {
        delete o.severityBasis;
      }
    }

    // Existing i18n normalization/resolution (leave as-is, shown shortened here)
    if (o.i18n && typeof o.i18n === 'object' && !Array.isArray(o.i18n)) {
      const ii = { ...o.i18n };
      if (typeof ii.summaryKey !== 'string') ii.summaryKey = '';
      if (typeof ii.hintKey !== 'string') ii.hintKey = '';
      if (ii.params && typeof ii.params === 'object' && !Array.isArray(ii.params)) {
        ii.params = { ...ii.params };
      } else {
        ii.params = {};
      }
      o.i18n = ii;

      if (ii.summaryKey) o.summary = t(ii.summaryKey, o.summary, ii.params, out.engineOptions || null);
      if (ii.hintKey) o.hint = t(ii.hintKey, o.hint, ii.params, out.engineOptions || null);
    } else {
      o.i18n = null;
    }

    return { ...o };
  });

  // Said beside the result, not in error: the rule completed. The result is
  // a question only when no fail-tier occurrence is left.
  if (__beyondWalkLimit > 0) {
    out.ancestorWalkLimit = { limit: __walkLimit, occurrences: __beyondWalkLimit };
    if (!out.occurrences.some((o) => (o.occurrenceOutcome || out.outcome) === 'fail')) {
      out.outcome = 'cantTell';
      out.outcomeNormalized = 'cantTell';
      out.ancestorWalkLimit.coercedFrom = 'fail';
    }
  }

  // A graded rule's result takes the highest severity among its findings of
  // the result's own tier: its failures, or its questions when none fails.
  if (Array.isArray(def.severities) && (out.outcome === 'fail' || out.outcome === 'cantTell')) {
    const ranks = ['minor', 'moderate', 'serious', 'critical'];
    let highest = -1;
    for (const o of out.occurrences) {
      if (!o || typeof o !== 'object' || o.occurrenceOutcome === 'pass') continue;
      const tier = o.occurrenceOutcome === 'fail' || o.occurrenceOutcome === 'cantTell' ? o.occurrenceOutcome : out.outcome;
      if (tier !== out.outcome) continue;
      const rank = ranks.indexOf(o.severity || def.defaultSeverity);
      if (rank > highest) highest = rank;
    }
    // Findings a rule counted past its own cap still grade the result: it names their levels.
    for (const u of Array.isArray(out.unlistedSeverity) ? out.unlistedSeverity : []) {
      if (!u || typeof u !== 'object' || u.outcome !== out.outcome) continue;
      const key =
        typeof u.key === 'string' ? u.key : typeof u.reasonCode === 'string' ? byReasonCode.get(u.reasonCode) : null;
      const g = key ? def.severities.find((x) => x.key === key) : null;
      const rank = g ? ranks.indexOf(g.severity) : -1;
      if (rank > highest) highest = rank;
    }
    if (highest >= 0) out.severity = ranks[highest];
  }
  delete out.unlistedSeverity;

  if (__unmatchedSeverityCodes.length) {
    out.error =
      (out.error ? String(out.error) + ' | ' : '') +
      'No criterion of the rule covers reason code ' + __unmatchedSeverityCodes.join(', ') +
      '; those findings keep the severity of the rule.';
  }

  if (__unknownSeverityKeys.length) {
    out.error =
      (out.error ? String(out.error) + ' | ' : '') +
      'The rule named severity ' + __unknownSeverityKeys.join(', ') +
      ', which its meta.severities does not list; those findings keep the severity of the rule.';
  }

  if (__invalidUncertaintyCodes.length) {
    out.error =
      (out.error ? String(out.error) + ' | ' : '') +
      'The rule returned uncertainty code ' + __invalidUncertaintyCodes.join(', ') +
      ', which is not one of ' + UNCERTAINTY_CODE_VALUES.join(', ') + '; the uncertainty was left out.';
  }

  // The rule's own error comes first, then each note the engine added:
  // neither replaces the other.
  if (out.error != null && typeof out.error !== 'string') out.error = String(out.error);

  return { ...out };
}

// The standards a catalog entry names for these options, chosen exactly as for
// a scan result: engineOptions.mappings, plus what a profile adds when it
// would apply to this selection. With no options that is WCAG alone.
// A list of profiles names the standards of each profile its scan applies
// (catalogProfileRuns), as the merged result's mappings do.
function catalogMappingTokens(engineOptions, runOnly) {
  const tokens = [];
  for (const run of catalogProfileRuns(engineOptions, runOnly)) {
    for (const token of resolveMappingSelection(run.eo, run.selection.profile || null).tokens) {
      if (!tokens.includes(token)) tokens.push(token);
    }
  }
  return tokens;
}

// The scans a scan with these options runs, each with its options and its
// selection: one per profile engineOptions.profile lists (runProfiles), or
// the one. A profile its scan doesn't apply in a scan of several (no such
// profile, a runOnly that selects the rules instead) adds nothing to the
// merged result, so it is left out; with none applied the merged result is
// the first scan's, and so is the catalog's.
function catalogProfileRuns(engineOptions, runOnly) {
  const runs = profileOptionsOf(engineOptions).map((eo) => ({
    eo,
    selection: resolveEffectiveRunOnly(eo, runOnly)
  }));
  if (runs.length < 2) return runs;
  const applied = runs.filter((r) => !r.selection.profileNotApplied);
  return applied.length ? applied : runs.slice(0, 1);
}

// A severity a rule grades by, its criterion and reason translated.
function severityEntry(g, engineOptions) {
  const keys = g.i18n || {};
  return {
    severity: g.severity,
    key: g.key,
    when: keys.whenKey ? t(keys.whenKey, g.when, null, engineOptions) : g.when,
    why: keys.whyKey ? t(keys.whyKey, g.why, null, engineOptions) : g.why,
    ...(Array.isArray(g.reasonCodes) ? { reasonCodes: g.reasonCodes.slice() } : {}),
    ...(g.i18n ? { i18n: { ...g.i18n } } : {})
  };
}

function toCatalogEntry(r, engineOptions, mappingTokens) {
  const tokens = Array.isArray(mappingTokens) ? mappingTokens : catalogMappingTokens(engineOptions, null);
  return {
    ruleId: r.ruleId,
    title: (r && r.i18n ? t(r.i18n.titleKey, r.title, null, engineOptions) : r.title),
    description: (r && r.i18n ? t(r.i18n.descriptionKey, r.description, null, engineOptions) : r.description),
    i18n: r.i18n || null,
    helpUrl: r.helpUrl,
    tags: Array.isArray(r.tags) ? r.tags.slice() : [],
    wcagSc: Array.isArray(r.wcagSc) ? r.wcagSc.slice() : [],
    normativeMappings: Array.isArray(r.normativeMappings)
      ? filterNormativeMappings(r.normativeMappings, tokens).map((o) => ({ ...o }))
      : [],
    defaultSeverity: r.defaultSeverity,
    defaultConfidence: r.defaultConfidence,
    type: r.type,
    coverage: r.coverage || null,

    data: (r.data === undefined ? null : r.data),

    ruleInterfaceVersion: r.ruleInterfaceVersion,
    ruleVersion: r.ruleVersion,
    normative: r.normative,
    atomic: r.atomic,
    deprecated: !!r.deprecated,
    deprecation: r.deprecation || null,
    category: r.category || null,
    standard: r.standard || null,
    applicability: r.applicability || '',
    expectation: r.expectation || '',
    references: Array.isArray(r.references) ? r.references.slice() : [],
    requirements: r.requirements || null,
    mappings: r.mappings || null,
    margin: r.margin
      ? { ...r.margin, ...(r.margin.band ? { band: { ...r.margin.band } } : {}) }
      : null,
    // The severities it grades its findings by, translated; absent when it
    // gives every finding its defaultSeverity.
    ...(Array.isArray(r.severities) && r.severities.length
      ? { severities: r.severities.map((g) => severityEntry(g, engineOptions)) }
      : {}),
    // The settings it offers a pack's variant, described; absent when none.
    ...(Array.isArray(r.variantSettings) && r.variantSettings.length
      ? {
          variantSettings: r.variantSettings.map((s) => ({
            ...s,
            values: Array.isArray(s.values) ? s.values.slice() : null
          }))
        }
      : {})
  };
}

// Inlined from src/core/safe-dom.js -- DOM reads a page's named form
// controls and images can't redirect.
const SAFE_DOM_GETTERS = ${jsStringify(SAFE_DOM_GETTERS)};
const SAFE_DOM_METHODS = ${jsStringify(SAFE_DOM_METHODS)};
const SAFE_DOM_OTHER_NAMES = ${jsStringify(SAFE_DOM_OTHER_NAMES)};
${inlineConstFunction('createSafeDom', createSafeDom)}

// Inlined from src/core/contrast-helpers.js
${inlineConstFunction('createContrastHelpers', createContrastHelpers)}

// Inlined from src/core/aria-helpers.js
${inlineConstFunction('createAriaHelpers', createAriaHelpers)}

// Inlined from src/core/internals-hook.js -- the registry the opt-in
// internals hook leaves in a page, read by createDomHelpers and
// readRenderingEnvironment.
${inlineConstFunction('readInternalsHook', readInternalsHook)}

// Inlined from src/core/listener-hook.js -- the registry the opt-in
// listener hook leaves in a page, read by createDomHelpers and
// readRenderingEnvironment.
${inlineConstFunction('readListenerHook', readListenerHook)}

// Inlined from src/core/live-region-hook.js -- the registry the opt-in
// live-region hook leaves in a page, read by createDomHelpers,
// readRenderingEnvironment and getAnnouncements.
${inlineConstFunction('readLiveRegionHook', readLiveRegionHook)}

// Inlined from src/core/dom-helpers.js
${inlineConstFunction('normalizeSelectorList', normalizeSelectorList)}
${inlineConstFunction('describeOptionValue', describeOptionValue)}
${inlineConstFunction('isIsoDateTime', isIsoDateTime)}
${inlineConstFunction('closestOptionKey', closestOptionKey)}
${inlineConstFunction('engineOptionSpec', engineOptionSpec)}
${inlineConstFunction('checkEngineOptions', checkEngineOptions)}
${inlineConstFunction('enforceEngineOptions', enforceEngineOptions)}
${inlineConstFunction('strictOf', strictOf)}
${inlineConstFunction('ownOptions', ownOptions)}
${inlineConstFunction('plainOptions', plainOptions)}
${inlineConstFunction('switchOf', switchOf)}
${inlineConstFunction('resolveContextRoots', resolveContextRoots)}
${inlineConstFunction('createDomHelpers', createDomHelpers)}

// Inlined from src/core/uncertainty.js -- the cantTell vocabulary, emitted so
// normalizeRuleResult can validate an occurrence's uncertainty in-page.
const UNCERTAINTY_CODE_VALUES = ${jsStringify(UNCERTAINTY_CODE_VALUES)};
${inlineConstFunction('isUncertaintyCode', isUncertaintyCode)}
${inlineConstFunction('normalizeUncertainty', normalizeUncertainty)}

// Inlined from src/core/lean.js -- which way a cantTell finding points.
const LEAN_DIRECTIONS = ${jsStringify(LEAN_DIRECTIONS)};
// From scripts/data/lean-measures.json -- how often each lean was right.
const LEAN_MEASURES = ${jsStringify(LEAN_MEASURES)};
const SIGNAL_NAME = ${SIGNAL_NAME.toString()};
${inlineConstFunction('signalValue', signalValue)}
${inlineConstFunction('normalizeLean', normalizeLean)}

// Inlined from src/core/number-format.js -- t() writes a message's decimals
// as its language does.
${inlineConstFunction('formatLocaleDecimal', formatLocaleDecimal)}
${inlineConstFunction('localizeNumberParams', localizeNumberParams)}

// Inlined from src/core/margin.js -- normalizeRuleResult turns a rule's
// margin candidates into the result's margin in-page.
${inlineConstFunction('resolveMargin', resolveMargin)}

// Inlined from src/core/rule-meta.js (also used at build time by loadRuleModules
// above -- single source of truth -- and here so runtime-registered custom
// rules via engineOptions.customRules get identical meta defaulting/validation
// to build-time rules; see runCore's own customRules handling)
${inlineConstFunction('normalizeRuleMeta', normalizeRuleMeta)}

// Inlined from src/core/dom-runner.js
${inlineConstFunction('setOwnKey', setOwnKey)}
${inlineConstFunction('ownKeyOf', ownKeyOf)}
${inlineConstFunction('normalizeWcagLevel', normalizeWcagLevel)}
${inlineConstFunction('normalizeWcagVersion', normalizeWcagVersion)}
${inlineConstFunction('targetWcagVersionOf', targetWcagVersionOf)}
${inlineConstFunction('targetWcagLevelOf', targetWcagLevelOf)}
${inlineConstFunction('warnIgnoredWcagTarget', warnIgnoredWcagTarget)}
${inlineConstFunction('rollupMembers', rollupMembers)}
${inlineConstFunction('rollupCompositeResults', rollupCompositeResults)}
${inlineConstFunction('noteEmptySelection', noteEmptySelection)}
${inlineConstFunction('unknownOptInRulesMessage', unknownOptInRulesMessage)}
${inlineConstFunction('unknownMappingsMessage', unknownMappingsMessage)}
${inlineConstFunction('readRuleSettings', readRuleSettings)}
${inlineConstFunction('unknownRuleSettingsMessage', unknownRuleSettingsMessage)}
${inlineConstFunction('invalidExcludeSelectors', invalidExcludeSelectors)}
${inlineConstFunction('invalidExcludeSelectorsMessage', invalidExcludeSelectorsMessage)}
${inlineConstFunction('rootCanvasFallbackIsOpaque', rootCanvasFallbackIsOpaque)}
${inlineConstFunction('rootCanvasFallbackMessage', rootCanvasFallbackMessage)}

${inlineConstFunction('readRenderingEnvironment', readRenderingEnvironment)}

${inlineConstFunction('settleAnimations', settleAnimations)}
${inlineConstFunction('holdPageColors', holdPageColors)}
${inlineConstFunction('layOutSkippedContent', layOutSkippedContent)}
${inlineConstFunction('resolveCustomRules', resolveCustomRules)}
${inlineConstFunction('runCoreSettled', runCoreSettled)}
${inlineConstFunction('isThenable', isThenable)}
${inlineConstFunction('assertPageBuiltins', assertPageBuiltins)}
${inlineConstFunction('assertArrayFromFor', assertArrayFromFor)}
${inlineConstFunction('runCore', runCore)}

// Inlined from src/core/frame-messaging.js -- postMessage RPC used by
// runa11yCoreAcrossFrames/a11yCoreEnableFrameResponder below (browser-only
// cross-frame scanning for the "plain script injection" consumption mode).
const FRAME_RPC_CHANNEL = ${jsStringify(FRAME_RPC_CHANNEL)};
${inlineConstFunction('getFrameRpcRegistry', getFrameRpcRegistry)}
${inlineConstFunction('installFrameRpcListener', installFrameRpcListener)}
${inlineConstFunction('nextFrameRpcRequestId', nextFrameRpcRequestId)}
${inlineConstFunction('pingFrame', pingFrame)}
${inlineConstFunction('sendFrameRunCommand', sendFrameRunCommand)}
${inlineConstFunction('enableFrameRpcResponder', enableFrameRpcResponder)}

// Inlined from src/core/multi-profile.js -- a scan of several profiles at
// once, engineOptions.profile as a list.
${inlineConstFunction('profileNamesOf', profileNamesOf)}
${inlineConstFunction('profileOptionsOf', profileOptionsOf)}
${inlineConstFunction('mayBeSkippedPackProfile', mayBeSkippedPackProfile)}
${inlineConstFunction('runProfiles', runProfiles)}
${inlineConstFunction('runProfilesUncapped', runProfilesUncapped)}
${inlineConstFunction('capOccurrences', capOccurrences)}
${inlineConstFunction('withOwnVerdicts', withOwnVerdicts)}
${inlineConstFunction('lowerAscii', lowerAscii)}
${inlineConstFunction('ownField', ownField)}
${inlineConstFunction('policyAllowsFail', policyAllowsFail)}
${inlineConstFunction('capToPolicy', capToPolicy)}
${inlineConstFunction('mergeProfileResults', mergeProfileResults)}
${inlineConstFunction('noteProfileNotApplied', noteProfileNotApplied)}
`.trim();

  const inPageRunnerSource = `
function runa11yCoreInPage(pageUrl, contextSelector, engineOptions, runOnly${loadableLocales ? ', builtInLocale' : ''}) {
  // Before anything reads the page's built-ins (see assertPageBuiltins).
  ${inlineConstFunction('assertPageBuiltinsFirst', assertPageBuiltins)}
  assertPageBuiltinsFirst();
  // The options' own keys only, with no prototype, before anything reads
  // them (ownOptions).
  ${inlineConstFunction('ownOptionsFirst', ownOptions)}
  engineOptions = ownOptionsFirst(engineOptions);
  const ENGINE_TAG = ${jsStringify(ENGINE_TAG)};
  const SCHEMA_VERSION = ${jsStringify(SCHEMA_VERSION)};
  const ENGINE_VERSION = ${jsStringify(ENGINE_VERSION)};

  // The catalog built in: the rules (data only), their code, the rollups, and
  // the rest of the data the shared runtime below reads.
  const BUILT_IN_CATALOG = {
    checkDefs: ${jsStringify(inPageDefs)},
    composites: ${jsStringify(COMPOSITE_RULES)},
    impls: {
${implEntriesInPage.join(',\n')}
    },
    ...${jsStringify(data)}
  };
${loadableLocales ? loadedLocaleSource(loadableLocales) : ''}
  // Packs prepared in Node and registered in this page by their script
  // (packScript in src/pack.js), named in engineOptions.packs as
  // name@version: the scan runs on the catalog they were prepared with. A
  // pack rule's code is the pack's; a rule it doesn't change keeps the code
  // built in, and core's dictionaries get the packs' messages added.
  function packCatalog(builtIn, entry) {
    const impls = {};
    for (const id of Object.keys(entry.impls)) {
      const impl = entry.impls[id];
      impls[id] = typeof impl === 'string' ? builtIn.impls[impl] : impl;
    }
    const i18n = {};
    for (const locale of Object.keys(builtIn.i18n)) i18n[locale] = { ...builtIn.i18n[locale] };
    for (const locale of Object.keys(entry.i18n || {})) {
      i18n[locale] = { ...i18n[locale], ...entry.i18n[locale] };
    }
    return { ...entry, impls, i18n };
  }
  // In a page a pack is named (name@version): beside names, an item of the
  // list that is no name is left out, with a warning, and the named packs
  // run as named, or are skipped and said to be, rather than all dropped
  // unnoticed. A list of no names (packs themselves) is a Node scan's, and
  // the runner says so.
  if (
    engineOptions &&
    typeof engineOptions === 'object' &&
    Array.isArray(engineOptions.packs) &&
    engineOptions.packs.some((p) => typeof p === 'string') &&
    engineOptions.packs.some((p) => typeof p !== 'string')
  ) {
    const left = engineOptions.packs.filter((p) => typeof p !== 'string').length;
    try {
      console.warn(
        '[surea11y] engineOptions.packs: ' +
          left +
          (left === 1 ? ' item is' : ' items are') +
          ' not a pack name (name@version) and left out; in a page, packs are named as packScript registered them.'
      );
    } catch {}
    engineOptions = Object.assign(Object.create(null), engineOptions, {
      packs: engineOptions.packs.filter((p) => typeof p === 'string')
    });
  }
  const packNames =
    engineOptions &&
    Array.isArray(engineOptions.packs) &&
    engineOptions.packs.length &&
    engineOptions.packs.every((p) => typeof p === 'string')
      ? engineOptions.packs.slice().sort()
      : null;
  // Where packScript registers packs: a symbol no page can take over.
  const packRegistry =
    typeof globalThis !== 'undefined' ? globalThis[Symbol.for('surea11y.packs')] : null;
  // The registered packs run only as one packScript call registered them,
  // with the core they were prepared with: their catalog is core's with
  // those packs, checked against each other in Node, and can't be combined
  // or split here. Packs named otherwise are not run, and the result lists
  // them in skippedPacks with the reason, as a scan in Node does.
  let PACK_ENTRY = null;
  let packProblem = '';
  if (packNames) {
    const registry = packRegistry && typeof packRegistry === 'object' ? packRegistry : null;
    const key = packNames.join(',');
    // Its own key only: "__proto__" or "toString" names no registered set.
    // Read as its own keys only, with no prototype: a page's value on
    // Object.prototype (overrides, impls) is never read as part of a set of
    // packs (round 12, R12F-1 to R12F-6).
    const entry =
      registry && Object.prototype.hasOwnProperty.call(registry, key) && registry[key]
        ? Object.assign(Object.create(null), registry[key])
        : null;
    // A name given twice is one pack named twice, as it is in Node.
    const twice = packNames.find((name, i) => i > 0 && packNames[i - 1] === name);
    if (twice) {
      packProblem = twice + ' is named twice; name each pack once';
    } else if (!entry) {
      const sets = registry ? Object.keys(registry) : [];
      packProblem =
        'no packScript in this page registered exactly these packs (' +
        (sets.length
          ? 'registered: ' + sets.map((k) => '[' + k.split(',').join(', ') + ']').join(', ')
          : 'none is registered') +
        '); name the packs of one packScript call, or prepare all of them in one';
    } else if (entry.core !== ENGINE_VERSION) {
      packProblem =
        'their script was prepared for core ' +
        (typeof entry.core === 'string' ? entry.core : 'of another version') +
        ', and this page runs core ' +
        ENGINE_VERSION +
        '; prepare it with the core the page runs';
    } else {
      const missing = Object.keys(entry.impls || {}).filter(
        (id) =>
          typeof entry.impls[id] === 'string' &&
          !Object.prototype.hasOwnProperty.call(BUILT_IN_CATALOG.impls, entry.impls[id])
      );
      if (missing.length) {
        packProblem =
          "their script uses core rules this page's core does not have: " + missing.join(', ');
      } else PACK_ENTRY = entry;
    }
  }

  // Its own keys only (createRuntime).
  const CATALOG = Object.assign(
    Object.create(null),
    PACK_ENTRY ? packCatalog(BUILT_IN_CATALOG, PACK_ENTRY) : BUILT_IN_CATALOG
  );

  // Rule catalog (data only)
  const CHECK_DEFS = CATALOG.checkDefs;

  // Tests catalog (alias of CHECK_DEFS; tests are the atomic executable units)
  const TEST_DEFS = CHECK_DEFS;

  // Composite rules catalog (data only)
  const COMPOSITE_RULES = CATALOG.composites;

  const RULE_IMPLS = CATALOG.impls;

  ${runnersSharedSource}

  // Under strictOptions the options are checked before the selection is
  // worked out from them, as they are said to be.
  if (strictOf(engineOptions)) enforceEngineOptions(engineOptions);
  // Packs given as something other than a list run no pack, and say so;
  // under strictOptions the option check throws.
  if (
    engineOptions &&
    typeof engineOptions === 'object' &&
    engineOptions.packs !== undefined &&
    !Array.isArray(engineOptions.packs) &&
    !strictOf(engineOptions)
  ) {
    try {
      console.warn(
        '[surea11y] engineOptions.packs must be a list of pack names (name@version), and is ' +
          (engineOptions.packs === null ? 'null' : typeof engineOptions.packs) +
          '; it runs without packs.'
      );
    } catch {}
  }
  // What runs once the engine is set up. The browser bundle calls it after
  // this function has returned (scripts/build-browser.js).
  function startScan() {
    if (packProblem) {
      const named = engineOptions.packs.filter((n, i) => engineOptions.packs.indexOf(n) === i);
      const message = 'engineOptions.packs: ' + named.join(', ') + ' not run: ' + packProblem;
      if (strictOf(engineOptions)) {
        const err = new Error(message + '. (strictOptions)');
        err.code = 'INVALID_ENGINE_OPTIONS';
        throw err;
      }
      try {
        console.warn('[surea11y] ' + message + '.');
      } catch {}
      const withoutPacks = Object.assign(Object.create(null), engineOptions);
      delete withoutPacks.packs;
      const note = (r) =>
        r && typeof r === 'object'
          ? {
              ...r,
              skippedPacks: named.map((name) => ({ name: name, reason: packProblem }))
            }
          : r;
      // The profiles the skipped packs declare, where a packScript in the
      // page registered them in some other set: those not built in, of the
      // skipped packs themselves and not of the others in that set. A set
      // that doesn't say which pack has which (a script of an older core)
      // gives its profiles for a set of one pack only; for the others the
      // packs' namespaces are all there is to go by.
      const declared = [];
      const sets = packRegistry && typeof packRegistry === 'object' ? packRegistry : {};
      for (const key of Object.keys(sets)) {
        const entry = sets[key] && typeof sets[key] === 'object' ? Object.assign(Object.create(null), sets[key]) : null;
        if (!entry || !Array.isArray(entry.packs) || !entry.packs.some((n) => named.includes(n))) continue;
        const own = Array.isArray(entry.packProfiles)
          ? entry.packProfiles
              .filter((p) => Array.isArray(p) && named.includes(p[0]) && Array.isArray(p[1]))
              .flatMap((p) => p[1])
          : entry.packs.length === 1
            ? Object.keys(entry.profileTags || {})
            : [];
        for (const name of own) {
          if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(entry.profileTags || {}, name)) continue;
          if (Object.prototype.hasOwnProperty.call(BUILT_IN_CATALOG.profileTags || {}, name)) continue;
          if (!declared.includes(name.toLowerCase())) declared.push(name.toLowerCase());
        }
      }
      // Each profile scanned as without the packs (a list of them too), each
      // result naming the packs skipped, so a scan of several says which of
      // its profiles did not run because of them: one a skipped pack may
      // have, and not any name no profile has.
      return runProfiles(withoutPacks, (eo) => {
        const selection = resolveEffectiveRunOnly(eo, runOnly);
        const one = runCore(pageUrl, contextSelector, eo, selection, CHECK_DEFS, RULE_IMPLS, ENGINE_TAG, SCHEMA_VERSION, COMPOSITE_RULES);
        const why = selection && selection.profileNotApplied;
        return noteProfileNotApplied(
          isThenable(one) ? one.then(note) : note(one),
          why === 'unknown' && mayBeSkippedPackProfile(eo && eo.profile, named, declared) ? 'pack-skipped' : why
        );
      });
    }
    if (!PACK_ENTRY) {
      return runProfiles(engineOptions, (eo) => {
        const selection = resolveEffectiveRunOnly(eo, runOnly);
        return noteProfileNotApplied(
          runCore(pageUrl, contextSelector, eo, selection, CHECK_DEFS, RULE_IMPLS, ENGINE_TAG, SCHEMA_VERSION, COMPOSITE_RULES),
          selection && selection.profileNotApplied
        );
      }
      );
    }
    // A scan with registered packs: the options without them, and a result
    // that names them and lists the core rules they replace.
    const scanOptions = Object.assign(Object.create(null), engineOptions);
    delete scanOptions.packs;
    const result = runProfiles(scanOptions, (eo) => {
      const selection = resolveEffectiveRunOnly(eo, runOnly);
      return noteProfileNotApplied(
        runCore(pageUrl, contextSelector, eo, selection, CHECK_DEFS, RULE_IMPLS, ENGINE_TAG, SCHEMA_VERSION, COMPOSITE_RULES),
        selection && selection.profileNotApplied
      );
    }
    );
    const stamp = (r) => {
      if (!r || typeof r !== 'object') return r;
      const out = { ...r, engine: { ...r.engine, packs: PACK_ENTRY.packs.slice() } };
      if (PACK_ENTRY.overrides.length) {
        const ids = (Array.isArray(r.overriddenBuiltinIds) ? r.overriddenBuiltinIds : []).concat(PACK_ENTRY.overrides);
        out.overriddenBuiltinIds = ids.filter((id, i) => ids.indexOf(id) === i).sort();
      }
      return out;
    };
    return isThenable(result) ? result.then(stamp) : stamp(result);
  }
  return startScan();
}
`.trim();

  // Cross-frame scanning for the "plain script injection" consumption mode
  // (surea11y loaded directly into a page with no automation driver -- see
  // docs/INTEGRATION.md's "Browser extension context" section). Browser-only;
  // not needed for a Playwright-driven scan, which reaches cross-origin
  // frames unconditionally via CDP already (see @surea11y/playwright's
  // ROADMAP.md gap #1) -- strictly better than what this cooperative
  // postMessage protocol can achieve, which requires the child frame to
  // also call a11yCoreEnableFrameResponder().
  //
  // Wrapped in its own private IIFE carrying only the postMessage helpers it
  // needs. The local frame is scanned through runa11yCoreInPage, emitted
  // above, which is self-contained and require-free -- so this stays usable
  // the same bundler-free way that function is (raw source injected into a
  // page -- a bookmarklet, a content script with no build step -- rather
  // than requiring a real bundler to resolve require() calls first), without
  // a second copy of the rule catalog and the shared runner block, which
  // together are about half of the generated file.
  //
  // The IIFE assigns onto `window` directly (not just returning a value to
  // a const) so these two functions remain callable from a LATER, SEPARATE
  // script evaluation in the same page -- a real, common browser-extension
  // pattern ("inject once at page load via a content script, invoke later
  // on demand via chrome.scripting.executeScript"). Verified empirically:
  // top-level const/let bindings from an earlier <script>/eval do not
  // reliably survive into a later, separately-evaluated script in the same
  // page (a known V8 Inspector/DevTools-protocol quirk around per-evaluate
  // declarative environments), but explicit assignment onto the global
  // object does, exactly like a plain top-level function declaration
  // already does for runa11yCoreInPage/runDomRulesInPage.
  const crossFrameRunnerSource = `
const __a11yCoreCrossFrameApi = (function () {
  const FRAME_RPC_CHANNEL = ${jsStringify(FRAME_RPC_CHANNEL)};
  const SAFE_DOM_GETTERS = ${jsStringify(SAFE_DOM_GETTERS)};
  const SAFE_DOM_METHODS = ${jsStringify(SAFE_DOM_METHODS)};
const SAFE_DOM_OTHER_NAMES = ${jsStringify(SAFE_DOM_OTHER_NAMES)};
${inlineConstFunction('createSafeDom', createSafeDom)}
${inlineConstFunction('getFrameRpcRegistry', getFrameRpcRegistry)}
${inlineConstFunction('installFrameRpcListener', installFrameRpcListener)}
${inlineConstFunction('nextFrameRpcRequestId', nextFrameRpcRequestId)}
${inlineConstFunction('pingFrame', pingFrame)}
${inlineConstFunction('sendFrameRunCommand', sendFrameRunCommand)}
${inlineConstFunction('enableFrameRpcResponder', enableFrameRpcResponder)}
${inlineConstFunction('normalizeSelectorList', normalizeSelectorList)}
${inlineConstFunction('describeOptionValue', describeOptionValue)}
${inlineConstFunction('resolveContextRoots', resolveContextRoots)}

${findChildFrameElements.toString()}

${engineOptionsForFrames.toString()}

${isFrameShown.toString()}

${isFrameExcluded.toString()}

${frameAncestors.toString()}

${isFrameAriaHidden.toString()}

${isFrameInert.toString()}

${isFrameBehindModal.toString()}

${getFrameElementSelector.toString()}

${describeFrameElement.toString()}

${getFrameElementUrl.toString()}

${frameTimeBudgetOf.toString()}

${frameOptionOf.toString()}

${budgetedOptions.toString()}

${withScanBudget.toString()}

${scanAcrossFrames.toString()}

${runa11yCoreAcrossFrames.toString()}

${a11yCoreEnableFrameResponder.toString()}

  if (typeof window !== 'undefined') {
    window.runa11yCoreAcrossFrames = runa11yCoreAcrossFrames;
    window.a11yCoreEnableFrameResponder = a11yCoreEnableFrameResponder;
  }

  return { runa11yCoreAcrossFrames: runa11yCoreAcrossFrames, a11yCoreEnableFrameResponder: a11yCoreEnableFrameResponder };
})();
const runa11yCoreAcrossFrames = __a11yCoreCrossFrameApi.runa11yCoreAcrossFrames;
const a11yCoreEnableFrameResponder = __a11yCoreCrossFrameApi.a11yCoreEnableFrameResponder;

// Waits for the page to load before a scan; the scan itself never calls it
// (src/core/page-ready.js).
${waitForPageReady.toString()}

// Fetches the style sheets a page can't read, for engineOptions.styleSheets
// (src/core/stylesheet-preload.js).
${preloadStyleSheets.toString()}

// Every margin in a scan result, for tools that read them (src/core/margin.js).
${getMargins.toString()}

// What the page's live regions were given while shown and reachable, by the
// live-region hook (src/core/live-region-hook.js): [{ text, politeness,
// time, order, behindModal, element }], or null when the window has no hook.
// getAnnouncements([win], [options]) or getAnnouncements(options); options
// { includeBehindModal: true } adds the texts given to a region behind an
// open modal dialog. Self-contained: bindings serialize it into pages.
function getAnnouncements(win, options) {
  const read = ${readLiveRegionHook.toString()};
  const select = ${selectAnnouncements.toString()};
  return select(read, typeof window !== 'undefined' ? window : null, win, options);
}
`.trim();

  return `'use strict';

const ENGINE_TAG = ${jsStringify(ENGINE_TAG)};
const SCHEMA_VERSION = ${jsStringify(SCHEMA_VERSION)};
const ENGINE_VERSION = ${jsStringify(ENGINE_VERSION)};

/**
 * The engine over one catalog: its rules (checkDefs), their code (impls),
 * its rollups (composites), and the rest of its data (dictionaries, the
 * standards and their profiles; see catalogData in src/core/prepare-catalog.js).
 * The package's engine is the one over the catalog built in below; a catalog
 * prepared with more rules and standards (src/core/prepare-catalog.js) gets
 * an engine of its own the same way.
 */
function createRuntime(catalog) {
// Its own keys only: a catalog without packs has no packCodeRuleIds, and
// one on Object.prototype is never read (round 12, R12F-1 to R12F-6).
const CATALOG = Object.assign(Object.create(null), catalog);
// Rule catalog (data only)
const CHECK_DEFS = CATALOG.checkDefs;

// Tests catalog (alias of CHECK_DEFS; tests are the atomic executable units)
const TEST_DEFS = CHECK_DEFS;

// Composite rules catalog (data only)
const COMPOSITE_RULES = CATALOG.composites;

// Rule implementations, by rule id: { run, applicability }
const RULE_IMPLS = CATALOG.impls;

${runnersSharedSource}

// The rules a scan with these engineOptions has: the built-in ones, with
// the valid engineOptions.customRules added and the ones they override
// replaced, checked by the scan's own resolveCustomRules.
function catalogCheckDefs(engineOptions) {
  const eo = engineOptions && typeof engineOptions === 'object' ? engineOptions : {};
  const custom = resolveCustomRules(eo.customRules, CHECK_DEFS, COMPOSITE_RULES, ENGINE_TAG);
  if (!custom.defs.size) return { defs: CHECK_DEFS, overridden: [] };
  return {
    defs: CHECK_DEFS.filter((d) => !custom.defs.has(d.ruleId)).concat([...custom.defs.values()]),
    overridden: custom.overriddenBuiltinIds
  };
}

// A catalog function takes the options a scan takes, and checks them as a
// scan does: under strictOptions an invalid one throws INVALID_ENGINE_OPTIONS
// before anything is read from them, and otherwise it is said, and read as
// not given. A wcagLevel or wcagVersion that names none is said in the
// scan's own words. getRulesForRunOnly with wcagLevel: 'AA+' listed every
// level without a word.
function checkCatalogOptions(engineOptions, runOnly) {
  enforceEngineOptions(engineOptions);
  const eo = engineOptions && typeof engineOptions === 'object' ? engineOptions : {};
  if (strictOf(eo)) refuseCatalogOptions(eo, runOnly);
  warnIgnoredWcagTarget(eo, () =>
    targetWcagVersionOf(eo, resolveEffectiveRunOnly(engineOptions, runOnly))
  );
}

// Under strictOptions, what a scan with these options refuses before it
// runs, in its words (the shared helpers of src/core/dom-runner.js): a
// profile, opt-in tag or standard that names none, settings for a rule that
// isn't there, a policyContract or contrast.rootCanvasFallback the scan
// can't read, and an excludeSelectors that isn't CSS. A catalog function
// listed rules for options its scan would throw on (round 8, PK-5).
// Selectors are tested against the page's document where there is one (a
// jsdom window set as global); without one, the scan tests them.
function refuseCatalogOptions(eo, runOnly) {
  const fail = (message) => {
    const err = new Error(message + '. (strictOptions)');
    err.code = 'INVALID_ENGINE_OPTIONS';
    throw err;
  };
  const runs = catalogProfileRuns(eo, runOnly);
  resolvePolicy(POLICY_CONTRACTS, eo, true);
  for (const run of runs) {
    const optIn = unknownOptInRulesMessage(run.selection);
    if (optIn) fail(optIn);
    const profile = run.selection && typeof run.selection.profile === 'string' ? run.selection.profile : null;
    const mappings = unknownMappingsMessage(resolveMappingSelection(run.eo, profile));
    if (mappings) fail(mappings);
  }
  const knownIds = catalogCheckDefs(eo)
    .defs.map((d) => d.ruleId)
    .concat((Array.isArray(COMPOSITE_RULES) ? COMPOSITE_RULES : []).map((c) => c && c.id));
  const rules = unknownRuleSettingsMessage(readRuleSettings(eo.rules, knownIds, ENGINE_TAG));
  if (rules) fail(rules);
  const dom = createSafeDom();
  let probe = null;
  try {
    probe = typeof document !== 'undefined' && document ? dom.get(document, 'documentElement') : null;
  } catch {
    probe = null;
  }
  const contrast = eo.contrast && typeof eo.contrast === 'object' ? eo.contrast : null;
  const canvas = contrast && typeof contrast.rootCanvasFallback === 'string' ? contrast.rootCanvasFallback.trim() : '';
  // A color the parser can't read (a named one) is read as the page's
  // browser computes it where there is a page, as the scan does.
  const computeColor = probe
    ? (text) => {
        const span = dom.createElement(document, 'span');
        span.style.color = text;
        // A value the platform rejects leaves the property unset, and the
        // span would report the color it inherits.
        if (!span.style.color) return '';
        dom.appendChild(probe, span);
        const computed = dom.defaultView(document).getComputedStyle(span).color;
        dom.removeChild(probe, span);
        // A page that computes nothing (a closed window) can't tell.
        return computed || null;
      }
    : null;
  const view = probe ? dom.defaultView(document) : null;
  if (canvas && !rootCanvasFallbackIsOpaque(canvas, catalogColorParser(view), computeColor)) {
    fail(rootCanvasFallbackMessage(canvas));
  }
  if (probe) {
    const selectors = invalidExcludeSelectorsMessage(
      invalidExcludeSelectors(eo, (sel) => dom.matches(probe, sel))
    );
    if (selectors) fail(selectors);
  }
}

// The contrast helpers' color parser, which reads a named color through
// the page's window where there is one, or null where they can't be made.
function catalogColorParser(view) {
  try {
    const helpers = createContrastHelpers({ window: view || null }, { trim: (v) => String(v == null ? '' : v).trim() });
    return helpers && typeof helpers.parseCssColorToRgba === 'function' ? helpers.parseCssColorToRgba : null;
  } catch {
    return null;
  }
}

function getCheckDefById(ruleId, engineOptions) {
  checkCatalogOptions(engineOptions, null);
  const r = catalogCheckDefs(engineOptions).defs.find((x) => x.ruleId === ruleId) || null;
  return r ? toCatalogEntry(r, engineOptions) : null;
}

function getChecksCatalog(engineOptions) {
  // Tests are the atomic executable units (currently stored in CHECK_DEFS).
  // We return the same catalog entries shape as rules for now.
  checkCatalogOptions(engineOptions, null);
  const tokens = catalogMappingTokens(engineOptions, null);
  return catalogCheckDefs(engineOptions).defs.map((r) => toCatalogEntry(r, engineOptions, tokens));
}

// A composite's catalog entry, with the other-standard entries of its rules
// filtered the same way as a rule's. Its title and description are in the
// options' locale, at the top as a rule's are, and in its meta (round 9,
// A9-7); i18n names their keys, as in the scan's rulesResults.
function toCompositeCatalogEntry(x, tokens, customDefs, engineOptions) {
  const keyOf = (name) =>
    x.meta && typeof x.meta[name] === 'string' && x.meta[name].trim() ? x.meta[name].trim() : '';
  const titleKey = keyOf('titleKey');
  const descriptionKey = keyOf('descriptionKey');
  const textOf = (key, given) =>
    key ? t(key, typeof given === 'string' ? given : '', null, engineOptions) : given;
  const title = x.meta ? textOf(titleKey, x.meta.title) : undefined;
  const description = x.meta ? textOf(descriptionKey, x.meta.description) : undefined;
  const meta = x.meta && typeof x.meta === 'object'
    ? {
        ...x.meta,
        ...(titleKey ? { title } : {}),
        ...(descriptionKey ? { description } : {}),
        standardMappings: Array.isArray(x.meta.standardMappings)
          ? filterNormativeMappings(x.meta.standardMappings, tokens).map((o) => ({ ...o }))
          : []
      }
    : x.meta;
  // A WCAG rollup's rules include the custom rules mapped to its criteria.
  const members =
    x.meta && x.meta.standard
      ? null
      : rollupMembers(x.checksIds, x.meta && x.meta.wcagSc, customDefs);
  return {
    ...x,
    title: typeof title === 'string' ? title : '',
    description: typeof description === 'string' ? description : '',
    i18n: titleKey || descriptionKey ? { titleKey, descriptionKey } : null,
    checksIds: members ? members.ids : Array.isArray(x.checksIds) ? x.checksIds.slice() : [],
    ...(members && members.customIds.length ? { customChecksIds: members.customIds } : {}),
    meta
  };
}

// The custom rules a scan with these options has, for the rollups' lists.
function catalogCustomDefs(engineOptions) {
  const eo = engineOptions && typeof engineOptions === 'object' ? engineOptions : {};
  return resolveCustomRules(eo.customRules, CHECK_DEFS, COMPOSITE_RULES, ENGINE_TAG).defs;
}

// A standard's own rollup is opt-in like that standard's rules: listed only
// when the selection names its tag (as the standard's profile does) or its
// id, or unlocks its tag through engineOptions.optInRules and includes
// nothing else, so the catalog lists what a scan with the same options would
// produce.
function isCompositeListed(x, selection) {
  // An excluded rollup, by the caller or by a profile's exclude, is not
  // produced, so it is not listed.
  const excluded = (selection.excludeRuleIds || []).concat(selection.excludeRollupIds || []);
  if (excluded.some((id) => ruleIdMatches(id, x.id, ENGINE_TAG))) return false;
  const optIn = optInTagsOf({ ruleId: x.id });
  if (!optIn.length) return true;
  if (!rollupInProfileVersion(x.meta.standard, x.meta.version, selection)) return false;
  // Unlocked alone does not select it: like the run, an include of other
  // tags or ids (a WCAG profile's, say) still leaves it out.
  const includesNothing =
    !selection.wcag &&
    !selection.bestPractices &&
    !selection.tags.length &&
    !(selection.ownTags || []).length &&
    !selection.includeRuleIds.length &&
    !selection.includeTestIds.length;
  const unlocked = includesNothing && optIn.some((t) => (selection.optInTags || []).includes(t));
  return (
    unlocked ||
    optIn.some((t) => selection.tags.includes(t) || (selection.ownTags || []).includes(t)) ||
    selection.includeRuleIds.some((id) => ruleIdMatches(id, x.id, ENGINE_TAG))
  );
}

function getRulesCatalog(engineOptions) {
  checkCatalogOptions(engineOptions, null);
  const tokens = catalogMappingTokens(engineOptions, null);
  const selections = catalogProfileRuns(engineOptions, null).map((r) => r.selection);
  const customDefs = catalogCustomDefs(engineOptions);
  return Array.isArray(COMPOSITE_RULES)
    ? COMPOSITE_RULES.filter((x) => selections.some((selection) => isCompositeListed(x, selection))).map((x) =>
        toCompositeCatalogEntry(x, tokens, customDefs, engineOptions)
      )
    : [];
}

function getCompositeRuleById(ruleId, engineOptions) {
  checkCatalogOptions(engineOptions, null);
  if (!Array.isArray(COMPOSITE_RULES)) return null;
  const found = COMPOSITE_RULES.find((x) => x && typeof x === 'object' && x.id === ruleId) || null;
  if (!found) return null;
  return toCompositeCatalogEntry(
    found,
    catalogMappingTokens(engineOptions, null),
    catalogCustomDefs(engineOptions),
    engineOptions
  );
}

function getChecksForRunOnly(runOnly, engineOptions) {
  checkCatalogOptions(engineOptions, runOnly);
  // A list of profiles lists the rules of each, as its scan runs them.
  const runs = catalogProfileRuns(engineOptions, runOnly);
  const tokens = catalogMappingTokens(engineOptions, runOnly);
  const { defs, overridden } = catalogCheckDefs(engineOptions);
  // As in a scan, an override is selected wherever its built-in would be.
  const selectedBy = (r, selection) =>
    ruleMatchesRunOnly(r, selection, ENGINE_TAG) ||
    (overridden.includes(r.ruleId) &&
      CHECK_DEFS.some((d) => d.ruleId === r.ruleId && ruleMatchesRunOnly(d, selection, ENGINE_TAG)));
  const chosen = defs.filter((r) => runs.some((run) => selectedBy(r, run.selection)));
  // A selection that cancels itself is said so, as a scan says it.
  if (!chosen.length && defs.length) noteEmptySelection(runs[0].selection, engineOptions);
  return chosen.map((r) => toCatalogEntry(r, engineOptions, tokens));
}

// The rollups a scan with this selection and these options reports: those the
// selection selects, and those of the criteria a rule it named on its own
// checks. The scan's own rollup step works them out, over the rules
// getChecksForRunOnly lists, so the list and the scan agree.
function getRulesForRunOnly(runOnly, engineOptions) {
  checkCatalogOptions(engineOptions, runOnly);
  const tokens = catalogMappingTokens(engineOptions, runOnly);
  const { defs, overridden } = catalogCheckDefs(engineOptions);
  const customDefs = catalogCustomDefs(engineOptions);
  // A list of profiles reports the rollups of each, as its scan does.
  const ids = new Set();
  const runs = catalogProfileRuns(engineOptions, runOnly);
  let empty = 0;
  for (const run of runs) {
    const rolled = rollupsForSelection(run.selection, run.eo, defs, overridden, customDefs);
    if (!rolled.selected) empty++;
    for (const id of rolled.ids) ids.add(id);
  }
  if (empty === runs.length && defs.length) noteEmptySelection(runs[0].selection, engineOptions);
  return COMPOSITE_RULES.filter((x) => x && ids.has(x.id)).map((x) =>
    toCompositeCatalogEntry(x, tokens, customDefs, engineOptions)
  );
}

// The ids of the rollups one scan with this selection and these options
// reports, and how many rules it selects.
function rollupsForSelection(selection, engineOptions, defs, overridden, customDefs) {
  const eo = engineOptions && typeof engineOptions === 'object' ? engineOptions : {};
  const selectedIds = new Set();
  const namedIds = new Set();
  const namedCriteria = new Map();
  for (const r of defs) {
    // As in a scan, an override is selected wherever its built-in would be.
    const builtin = overridden.includes(r.ruleId) ? CHECK_DEFS.find((d) => d.ruleId === r.ruleId) : null;
    const either = (test) => test(r, selection, ENGINE_TAG) || (!!builtin && test(builtin, selection, ENGINE_TAG));
    if (!either(ruleMatchesRunOnly)) continue;
    selectedIds.add(r.ruleId);
    if (either(ruleNamedOnItsOwn)) namedIds.add(r.ruleId);
    const criteria = criteriaNamingRule(r, selection).concat(builtin ? criteriaNamingRule(builtin, selection) : []);
    if (criteria.length) namedCriteria.set(r.ruleId, criteria);
  }
  // Every rule selected gives a result, whatever its outcome; the outcome
  // doesn't decide which rollups are reported.
  const ran = [...selectedIds].map((ruleId) => ({ ruleId, outcome: 'notApplicable' }));
  const rolled = rollupCompositeResults(
    ran,
    COMPOSITE_RULES,
    selection,
    eo,
    resolvePolicy(POLICY_CONTRACTS, eo, strictOf(eo)),
    null,
    ENGINE_TAG,
    SCHEMA_VERSION,
    customDefs,
    { wcagVersion: targetWcagVersionOf(eo, selection), selectedIds, namedIds, namedCriteria }
  );
  return { ids: rolled.map((x) => x.ruleId), selected: selectedIds.size };
}

function getTestsForRunOnly(runOnly, engineOptions) {
  // Tests are the atomic executable units; selection semantics live in ruleMatchesRunOnly.
  return getChecksForRunOnly(runOnly, engineOptions);
}

/**
 * Node/runtime runner.
 */
function runDomRulesInPage(pageUrl, contextSelector, engineOptions, runOnly) {
  assertPageBuiltins();
  // The options' own keys only, with no prototype (ownOptions).
  engineOptions = ownOptions(engineOptions);
  // Under strictOptions the options are checked before the selection is
  // worked out from them, as they are said to be.
  if (strictOf(engineOptions)) enforceEngineOptions(engineOptions);
  return runProfiles(engineOptions, (eo) => {
    const selection = resolveEffectiveRunOnly(eo, runOnly);
    return noteProfileNotApplied(
      runCore(pageUrl, contextSelector, eo, selection, CHECK_DEFS, RULE_IMPLS, ENGINE_TAG, SCHEMA_VERSION, COMPOSITE_RULES),
      selection && selection.profileNotApplied
    );
  }
  );
}

// How far each shipped translation covers the English dictionary, computed
// from the dictionaries inlined above, so it describes exactly what this
// package ships. Keys a profile leaves out of a locale on purpose (shown in
// English by choice) are not counted. See docs/I18N.md.
function getLocaleCoverage() {
  const { computeLocaleReport, sameAsEnglishFor } = require('./i18n-coverage.js');
  const source = I18N.en || {};
  const locales = Object.keys(I18N)
    .filter((locale) => locale !== 'en')
    .sort()
    .map((locale) => ({
      locale,
      ...computeLocaleReport(
        source,
        I18N[locale] || {},
        I18N_LEFT_OUT[locale],
        sameAsEnglishFor(locale)
      )
    }));
  return { sourceLocale: 'en', totalKeys: Object.keys(source).length, locales };
}

return {
  DEFAULT_POLICY,
  POLICY_CONTRACTS,
  resolvePolicy,
  CHECK_DEFS,
  TEST_DEFS,
  COMPOSITE_RULES,
  getCheckDefById,
  getChecksCatalog,
  getRulesCatalog,
  getLocaleCoverage,
  getCompositeRuleById,
  getProfileWcagTarget,
  getChecksForRunOnly,
  getRulesForRunOnly,
  getTestsForRunOnly,
  runDomRulesInPage,
  // translate/resolveLocale let src/report.js label its own page from the
  // same dictionaries as the findings, without a second table to maintain.
  __internal: {
    normalizeRuleResult,
    translate: (key, fallback, params, locale) => t(key, fallback, params, { locale }),
    resolveLocale: (locale) => resolveLocale({ locale })
  }
};
}

// The package's engine: core's rules, rollups and data, each rule's code
// required from its module.
const RUNTIME_CATALOG = {
  checkDefs: ${jsStringify(defs)},
  composites: ${jsStringify(COMPOSITE_RULES)},
  impls: {
${implEntries.join(',\n')}
  },
  ...${jsStringify(data)}
};
const RUNTIME = createRuntime(RUNTIME_CATALOG);

// Every rule module the package's catalog was prepared from, relative to this
// file: a scan with packs prepares its catalog from them and the packs'
// (src/pack.js).
const RULE_MODULES = ${jsStringify(ruleModuleSpecs)};

// =======================
// SELF-CONTAINED in-page runner for page.evaluate
// =======================
${inPageRunnerSource}

// =======================
// SELF-CONTAINED cross-frame scanning for the "plain script injection"
// consumption mode (see the comment above crossFrameRunnerSource's own
// definition earlier in this file for the full reasoning).
// =======================
${crossFrameRunnerSource}

module.exports = {
  ENGINE_TAG,
  SCHEMA_VERSION,
  DEFAULT_POLICY: RUNTIME.DEFAULT_POLICY,
  POLICY_CONTRACTS: RUNTIME.POLICY_CONTRACTS,
  resolvePolicy: RUNTIME.resolvePolicy,
  CHECK_DEFS: RUNTIME.CHECK_DEFS,
  TEST_DEFS: RUNTIME.TEST_DEFS,
  COMPOSITE_RULES: RUNTIME.COMPOSITE_RULES,
  getCheckDefById: RUNTIME.getCheckDefById,
  getChecksCatalog: RUNTIME.getChecksCatalog,
  getRulesCatalog: RUNTIME.getRulesCatalog,
  getLocaleCoverage: RUNTIME.getLocaleCoverage,
  getCompositeRuleById: RUNTIME.getCompositeRuleById,
  getProfileWcagTarget: RUNTIME.getProfileWcagTarget,
  getChecksForRunOnly: RUNTIME.getChecksForRunOnly,
  getRulesForRunOnly: RUNTIME.getRulesForRunOnly,
  getTestsForRunOnly: RUNTIME.getTestsForRunOnly,
  runDomRulesInPage: RUNTIME.runDomRulesInPage,
  runa11yCoreInPage,
  runa11yCoreAcrossFrames,
  a11yCoreEnableFrameResponder,
  waitForPageReady,
  preloadStyleSheets,
  getMargins,
  getAnnouncements,
  __internal: { ...RUNTIME.__internal, createRuntime, catalog: RUNTIME_CATALOG, ruleModules: RULE_MODULES }
};
`;
}

function main() {
  const mods = loadRuleModules();
  const i18nAll = loadAllTranslations();

  const compositeRulesCatalog = loadCompositeRulesCatalog();

  const out = generateCore(
    mods,
    i18nAll,
    compositeRulesCatalog,
    Object.keys(i18nAll),
    keysLeftOut()
  );

  fs.writeFileSync(OUTPUT_FILE, `/* SPDX-License-Identifier: MPL-2.0 */\n\n${out}`, 'utf8');

  console.log(`[build-core] wrote ${path.relative(ROOT_DIR, OUTPUT_FILE)} (${mods.length} rules)`);
}

module.exports = {
  ruleModuleEntries,
  loadRuleModules,
  loadAllTranslations,
  keysLeftOut,
  loadCompositeRulesCatalog,
  generateCore
};

if (require.main === module) {
  main();
}
