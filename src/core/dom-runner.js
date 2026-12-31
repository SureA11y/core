/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * DOM runner implementation.
 *
 * IMPORTANT:
 * - This function is inlined into generated core.js (Node + in-page runner).
 * - It intentionally references shared runtime helpers that core.js defines:
 *   resolvePolicy, POLICY_CONTRACTS, resolveRuleDefI18n, ruleMatchesRunOnly,
 *   normalizeRuleResult, normalizeLocale, resolveLocale, createDomHelpers, normalizeSelectorList,
 *   resolveContextRoots (src/core/dom-helpers.js -- also used by frame-scan.js),
 *   normalizeRuleMeta (src/core/rule-meta.js -- used for engineOptions.customRules),
 *   resolveMappingSelection, filterNormativeMappings (engineOptions.mappings),
 *   warnDeprecatedStandards (a deprecated built-in standard's notice, once),
 *   warnDeprecatedProfile (a deprecated profile of core's notice, once),
 *   RULE_MAPPED_STANDARDS (standards mapped rule by rule, for rollups),
 *   RESTATED_PREFIXES (their requirements that restate a WCAG criterion),
 *   OPT_IN_RULE_TAGS (for the engineOptions.optInRules warning),
 *   describeOptionValue (src/core/dom-helpers.js -- names a value of the wrong type),
 *   enforceEngineOptions (src/core/engine-options.js -- unknown or invalid options),
 *   engineOptionSpec (src/core/engine-options.js -- what probes may hold),
 *   rollupInProfileVersion (a standard's rollups under one of its profiles),
 *   profileStandardOf (ctx.standard: the standard a profile targets),
 *   ENGINE_VERSION (the package version, baked in at build time),
 *   STANDARD_REPORTS, t (what result.standards says of each standard),
 *   PROFILE_SEVERITY (the severity a profile gives a rule),
 *   PROFILE_WCAG_VERSIONS (the WCAG version a profile's scans are judged by),
 *   selectionOf, ruleExcludedByRunOnly, ruleNamedOnItsOwn, criteriaNamingRule, optInTagsOf,
 *   ruleIdMatches,
 *   criterionInWcagTarget, PROFILE_TARGETS, PROFILE_EXCLUDES (the rollups a
 *   scan adds for the rules it named on its own),
 *   COMPLETE_APPLICABILITY_SCS (the criteria whose rollups can be notApplicable),
 *   COMPLETE_CHECK_SCS (the criteria whose rollups can pass).
 */

// The only modules required here: self-contained ones, inlined into the
// page bundle next to these functions.
const { createSafeDom } = require('./safe-dom');
const { readInternalsHook } = require('./internals-hook');
const { readListenerHook } = require('./listener-hook');
const { readLiveRegionHook } = require('./live-region-hook');

/* global resolvePolicy, POLICY_CONTRACTS, resolveRuleDefI18n, ruleMatchesRunOnly,
   normalizeRuleResult, normalizeLocale, resolveLocale, createDomHelpers, normalizeSelectorList,
   resolveContextRoots, normalizeRuleMeta, resolveMappingSelection, filterNormativeMappings,
   warnDeprecatedStandards, warnDeprecatedProfile, RULE_MAPPED_STANDARDS, RESTATED_PREFIXES, OPT_IN_RULE_TAGS, rollupInProfileVersion,
   profileStandardOf, ENGINE_VERSION, describeOptionValue, enforceEngineOptions, engineOptionSpec, strictOf,
   STANDARD_REPORTS, t, PROFILE_SEVERITY, PROFILE_WCAG_VERSIONS, CATALOG, switchOf,
   WCAG_MAPPING_BY_SC, selectionOf, ruleExcludedByRunOnly, ruleNamedOnItsOwn,
   criteriaNamingRule, optInTagsOf, ruleIdMatches,
   criterionInWcagTarget, PROFILE_TARGETS, PROFILE_EXCLUDES, COMPLETE_APPLICABILITY_SCS,
   COMPLETE_CHECK_SCS, WCAG_LEVELS_BY_SC, isIsoDateTime, ownOptions, plainOptions */

// A WCAG conformance level as the engine names it ('aa' is 'AA'), or null.
// A key the engine sets on its own objects and functions, defined rather
// than assigned, and read as their own: a value of that name a page's
// script put on Object.prototype, read-only or not, is neither read nor
// refuses the key (round 12, F12-4).
function setOwnKey(o, key, value) {
  Object.defineProperty(o, key, { value, writable: true, enumerable: true, configurable: true });
  return value;
}
function ownKeyOf(o, key) {
  return o != null && Object.prototype.hasOwnProperty.call(o, key) ? o[key] : undefined;
}

function normalizeWcagLevel(v) {
  const s = typeof v === 'string' ? v.trim().toUpperCase() : '';
  return s === 'A' || s === 'AA' || s === 'AAA' ? s : null;
}

// A WCAG version as the engine names it, or null.
function normalizeWcagVersion(v) {
  const s = typeof v === 'string' ? v.trim() : '';
  return s === '2.0' || s === '2.1' || s === '2.2' ? s : null;
}

/**
 * The WCAG version a run is judged by, for a selection resolved from these
 * options. The scan reports it as engine.wcagVersion, and getRulesForRunOnly
 * reads it for the criteria it lists, so both resolve it here.
 *
 * Resolution order: an explicit engineOptions.wcagVersion, then the version
 * the run's profile says (wcagVersion in a pack's profile), then whatever the
 * caller's own version tag set implies (the ready-made sets in
 * docs/ENGINE_OPTIONS.md), then this engine's default target of 2.2. A
 * profile says it when its tags can't: a standard built on WCAG 2.1 whose
 * profile runs only the rules it maps selects no WCAG tag, and would
 * otherwise be judged by 2.2, which dropped 4.1.1 Parsing.
 */
function targetWcagVersionOf(engineOptions, runOnly) {
  // Only the nine version-origin tags carry version intent. An SC tag
  // (`wcag411`), a level tag on its own or `best-practice` says nothing
  // about which version the caller is conformance-testing against, so a
  // run filtered by those falls through to the default.
  function inferFromRunOnly(runOnly2) {
    // A WCAG target (runOnly.wcag) names its version.
    if (runOnly2 && runOnly2.wcag && runOnly2.wcag.version) return runOnly2.wcag.version;
    const tags = runOnly2 && Array.isArray(runOnly2.tags) ? runOnly2.tags : [];
    if (!tags.length) return null;
    if (tags.includes('wcag22a') || tags.includes('wcag22aa') || tags.includes('wcag22aaa'))
      return '2.2';
    if (tags.includes('wcag21a') || tags.includes('wcag21aa') || tags.includes('wcag21aaa'))
      return '2.1';
    if (tags.includes('wcag2a') || tags.includes('wcag2aa') || tags.includes('wcag2aaa'))
      return '2.0';
    return null;
  }

  // The profile that took effect (resolveEffectiveRunOnly sets it only then).
  function profileVersionOf(runOnly2) {
    const name = runOnly2 && typeof runOnly2.profile === 'string' ? runOnly2.profile : null;
    return name && Object.prototype.hasOwnProperty.call(PROFILE_WCAG_VERSIONS, name)
      ? normalizeWcagVersion(PROFILE_WCAG_VERSIONS[name])
      : null;
  }

  return (
    normalizeWcagVersion(engineOptions && engineOptions.wcagVersion) ||
    profileVersionOf(runOnly) ||
    inferFromRunOnly(runOnly) ||
    '2.2'
  );
}

/**
 * The WCAG level a run's criteria are gated by, for a selection resolved
 * from these options, or null when none is: the scan reports it as
 * engine.wcagLevel, and its rollup step gates the WCAG rollups by it.
 *
 * engineOptions.wcagLevel, when given, wins over the level the selection
 * implies, as an explicit wcagVersion is the run's version. A WCAG target
 * (runOnly.wcag) names its level; with level tags beside it, the higher of
 * the two, as the rules selected are the union of both. Without either, no
 * level: every criterion is reported.
 */
function targetWcagLevelOf(engineOptions, runOnly) {
  const RANK = { A: 1, AA: 2, AAA: 3 };
  // Tags are already lowercase.
  function inferFromTags(runOnly2) {
    const tags = runOnly2 && Array.isArray(runOnly2.tags) ? runOnly2.tags : [];
    if (tags.includes('wcag2aaa') || tags.includes('wcag22aaa') || tags.includes('wcag21aaa'))
      return 'AAA';
    if (tags.includes('wcag2aa') || tags.includes('wcag22aa') || tags.includes('wcag21aa'))
      return 'AA';
    if (tags.includes('wcag2a') || tags.includes('wcag22a') || tags.includes('wcag21a')) return 'A';
    return null;
  }
  function inferFromRunOnly(runOnly2) {
    const fromTags = inferFromTags(runOnly2);
    const fromWcag =
      runOnly2 && runOnly2.wcag && typeof runOnly2.wcag === 'object'
        ? normalizeWcagLevel(runOnly2.wcag.level)
        : null;
    if (!fromWcag) return fromTags;
    return fromTags && RANK[fromTags] > RANK[fromWcag] ? fromTags : fromWcag;
  }
  return (
    normalizeWcagLevel(engineOptions && engineOptions.wcagLevel) ||
    inferFromRunOnly(runOnly) ||
    null
  );
}

/**
 * Says an engineOptions.wcagLevel or wcagVersion that names no level or
 * version: it is ignored, and the warning says what is read instead. A scan
 * says it, and so does a catalog function given the same options, in the
 * same words. `versionOf` gives the version the run targets, worked out
 * only when it is said.
 */
function warnIgnoredWcagTarget(engineOptions, versionOf) {
  const eo = engineOptions && typeof engineOptions === 'object' ? engineOptions : {};
  const warn = (name, value, expected, fallback) => {
    try {
      console.warn(
        '[surea11y] ' +
          name +
          ': ignoring ' +
          describeOptionValue(value) +
          '; ' +
          expected +
          '. ' +
          fallback
      );
    } catch {}
  };
  if (eo.wcagLevel != null && !normalizeWcagLevel(eo.wcagLevel)) {
    warn(
      'engineOptions.wcagLevel',
      eo.wcagLevel,
      'use "A", "AA" or "AAA"',
      'The criteria reported are gated by the level the selection gives, if any.'
    );
  }
  if (eo.wcagVersion != null && !normalizeWcagVersion(eo.wcagVersion)) {
    warn(
      'engineOptions.wcagVersion',
      eo.wcagVersion,
      'use "2.0", "2.1" or "2.2"',
      'The run targets WCAG ' + versionOf() + '.'
    );
  }
}

/**
 * The rules a WCAG rollup takes in, given the scan's custom rules (#179): its
 * own list, and every custom rule mapped to one of its criteria, as a
 * built-in rule listed there is. An override of a listed built-in stays in
 * its place when it maps there too, and leaves the rollup when it doesn't.
 * `added` are the custom rules not on the list, which count only when they
 * ran; `left`, the overrides that left it. A standard's own rollup keeps its
 * list.
 */
function rollupMembers(checksIds, wcagSc, customDefs) {
  const listed = Array.isArray(checksIds) ? checksIds : [];
  const criteria = Array.isArray(wcagSc) ? wcagSc : [];
  const defs = customDefs instanceof Map ? customDefs : null;
  if (!defs || !defs.size || !criteria.length) {
    return { ids: listed.slice(), customIds: [], added: [], left: [] };
  }
  const maps = (def) =>
    !!def && Array.isArray(def.wcagSc) && def.wcagSc.some((sc) => criteria.includes(sc));
  const ids = [];
  const left = [];
  for (const id of listed) {
    if (defs.has(id) && !maps(defs.get(id))) left.push(id);
    else ids.push(id);
  }
  const added = [];
  for (const [id, def] of defs) {
    if (!listed.includes(id) && maps(def)) {
      ids.push(id);
      added.push(id);
    }
  }
  return { ids, customIds: ids.filter((id) => defs.has(id)), added, left };
}

// A selection whose includes and excludes cancel each other (a rule both
// included and excluded, an 'and' of rules and tags no rule has both of)
// runs no rule, and its result reads as a clean pass: JUnit tests="0",
// SARIF with no result. Said so, and an error under strictOptions, as an
// include naming nothing already is. The scan and the catalog functions
// (getChecksForRunOnly, getRulesForRunOnly) say it alike.
function noteEmptySelection(runOnly, engineOptions) {
  const parts = [];
  const sel = runOnly && typeof runOnly === 'object' ? runOnly : {};
  for (const k of [
    'tags',
    'excludeTags',
    'includeRuleIds',
    'excludeRuleIds',
    'includeTestIds',
    'excludeTestIds'
  ]) {
    if (Array.isArray(sel[k]) && sel[k].length) parts.push(k + ' ' + JSON.stringify(sel[k]));
  }
  if (sel.wcag) parts.push('wcag ' + JSON.stringify(sel.wcag));
  if (sel.profile) parts.push('profile ' + JSON.stringify(sel.profile));
  if (parts.length && sel.includeMode) parts.push('includeMode ' + JSON.stringify(sel.includeMode));
  const message =
    'The rule selection runs no rule' +
    (parts.length ? ' (' + parts.join(', ') + ')' : '') +
    ': what it includes is excluded, or its parts have no rule in common, so the result reads as a clean pass though nothing was checked';
  if (strictOf(engineOptions)) {
    const err = new Error(message + '. (strictOptions)');
    err.code = 'INVALID_RUN_ONLY';
    throw err;
  }
  try {
    console.warn('[surea11y] ' + message + '.');
  } catch {}
}

// =========================
// Option values a strict scan refuses
// =========================
// Each is worded once here and read by the scan (runCoreSettled) and by the
// catalog functions (checkCatalogOptions in scripts/build-core.js), so a
// catalog call under strictOptions refuses what the scan refuses, in the
// same words.

// engineOptions.optInRules: the tags it names that no opt-in rule has, as
// the selection (normalizeRunOnly) found them, or null.
function unknownOptInRulesMessage(selection) {
  const unknown =
    selection && Array.isArray(selection.optInTagsUnknown) ? selection.optInTagsUnknown : [];
  if (!unknown.length) return null;
  return (
    'engineOptions.optInRules: ' +
    unknown.map((s) => '"' + s + '"').join(', ') +
    ', no such opt-in rule tag (' +
    (OPT_IN_RULE_TAGS.length
      ? 'use "all" or one of: ' + OPT_IN_RULE_TAGS.join(', ')
      : 'this version has none') +
    ')'
  );
}

// engineOptions.mappings: the standards it names that the engine doesn't
// have, from resolveMappingSelection, or null.
function unknownMappingsMessage(mappingSelection) {
  if (!mappingSelection || !mappingSelection.unknown.length) return null;
  return (
    'engineOptions.mappings: ' +
    mappingSelection.unknown.map((s) => '"' + s + '"').join(', ') +
    ', no such standard or version'
  );
}

// engineOptions.rules: each rule's settings by the id they name, and the
// keys that name no rule. An exact id wins over one that matches it in
// another case or with the legacy engine prefix. `knownIds` are the rule and
// rollup ids of the run.
function readRuleSettings(rulesOption, knownIds, engineTag) {
  const config = Object.create(null);
  const unknown = [];
  const byLower = new Map();
  // ASCII case only, as the selection matches ids (asciiLowerChar).
  const lowerAscii = (v) => v.replace(/[A-Z]/g, (c) => c.toLowerCase());
  for (const id of knownIds) if (typeof id === 'string') byLower.set(lowerAscii(id), id);
  if (!rulesOption || typeof rulesOption !== 'object' || Array.isArray(rulesOption)) {
    return { config, unknown, byLower };
  }
  const legacy = String(engineTag || 'a11ycore').toLowerCase() + '-';
  const keys = Object.keys(rulesOption).filter((k) => k !== 'include' && k !== 'exclude');
  for (const exact of [true, false]) {
    for (const key of keys) {
      const value = rulesOption[key];
      if (!value || typeof value !== 'object') continue;
      const lower = lowerAscii(key.trim());
      let id = exact ? (byLower.get(key) === key ? key : null) : byLower.get(lower);
      if (!exact && !id && lower.startsWith(legacy)) id = byLower.get(lower.slice(legacy.length));
      if (exact) {
        if (id) config[id] = value;
      } else if (!id) {
        unknown.push(key);
      } else if (!(id in config)) {
        config[id] = value;
      }
    }
  }
  return { config, unknown, byLower };
}

// The message for engineOptions.rules keys that name no rule, each with the
// closest id by edit distance when it is close, or null.
function unknownRuleSettingsMessage(read) {
  if (!read || !read.unknown.length) return null;
  const closestId = (key) => {
    const a = key.toLowerCase();
    let best = null;
    let bestD = Infinity;
    for (const id of read.byLower.keys()) {
      if (Math.abs(id.length - a.length) > 3) continue;
      const prev = [];
      for (let j = 0; j <= id.length; j++) prev[j] = j;
      for (let i = 1; i <= a.length; i++) {
        let diag = prev[0];
        prev[0] = i;
        for (let j = 1; j <= id.length; j++) {
          const up = prev[j];
          prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === id[j - 1] ? 0 : 1));
          diag = up;
        }
      }
      if (prev[id.length] < bestD) {
        bestD = prev[id.length];
        best = read.byLower.get(id);
      }
    }
    return bestD <= 3 ? best : null;
  };
  return (
    'engineOptions.rules: ' +
    read.unknown
      .map((k) => {
        const near = closestId(k);
        return 'no rule named "' + k + '"' + (near ? ' (did you mean "' + near + '"?)' : '');
      })
      .join('; ')
  );
}

// The excludeSelectors, global and per rule (engineOptions.rules[id]), that
// aren't valid CSS, as "excludeSelectors: ..." parts of a message. `matches`
// tests a selector against an element, and throws for one that isn't CSS.
function invalidExcludeSelectors(engineOptions, matches) {
  const invalid = (list) =>
    normalizeSelectorList(list).filter((sel) => {
      try {
        matches(sel);
        return false;
      } catch {
        return true;
      }
    });
  const bad = invalid(engineOptions && engineOptions.excludeSelectors).map(
    (sel) => 'excludeSelectors: "' + sel + '"'
  );
  const ruleSettings =
    engineOptions &&
    engineOptions.rules &&
    typeof engineOptions.rules === 'object' &&
    !Array.isArray(engineOptions.rules)
      ? engineOptions.rules
      : null;
  if (ruleSettings) {
    for (const id of Object.keys(ruleSettings)) {
      const own = ruleSettings[id];
      if (!own || typeof own !== 'object' || own.excludeSelectors == null) continue;
      for (const sel of invalid(own.excludeSelectors)) {
        bad.push('rules.' + id + '.excludeSelectors: "' + sel + '"');
      }
    }
  }
  return bad;
}

function invalidExcludeSelectorsMessage(bad) {
  if (!bad.length) return null;
  return (
    'engineOptions.' +
    bad.join('; engineOptions.') +
    (bad.length > 1 ? ' are' : ' is') +
    ' not valid CSS, and would exclude nothing'
  );
}

// Whether contrast.rootCanvasFallback, as given, is an opaque color. The
// color parser (`parse`, the contrast helpers') reads computed styles,
// which the browser has already checked, so it is lenient: a keyword that
// depends on the page (inherit, currentColor) or rgb() with a wrong number
// of values would pass. A color the caller writes is checked as CSS would
// check it: by the browser where it can say (CSS.supports), else by the
// forms of rgb() and hsl(), and a valid color the parser can't read (none,
// a relative color) is read as the browser computes it (`computeColor`,
// where there is a page and the platform takes it; round 8, NW-13).
// Without a page (`computeColor` null), a color the parser can't read is
// left for the scan to judge.
function rootCanvasFallbackIsOpaque(given, parse, computeColor) {
  let rgba;
  try {
    rgba = typeof parse === 'function' ? parse(given) : { a: 1 };
  } catch {
    rgba = { a: 1 };
  }
  const text = String(given).trim();
  const lower = text.toLowerCase();
  const KEYWORDS = ['inherit', 'initial', 'unset', 'revert', 'revert-layer', 'currentcolor'];
  let supported = null;
  try {
    const css = typeof window !== 'undefined' && window ? window.CSS : null;
    if (css && typeof css.supports === 'function') supported = !!css.supports('color', text);
  } catch {
    supported = null;
  }
  const fn = /^(rgba?|hsla?)\((.*)\)$/.exec(lower);
  const formBad = () => {
    if (!fn) return false;
    const body = fn[2].trim();
    if (/^from\s/.test(body)) return false;
    if (body.includes(',')) {
      // The legacy form: three or four values, commas only.
      const parts = body.split(',').map((x) => x.trim());
      return body.includes('/') || parts.length < 3 || parts.length > 4 || parts.some((x) => !x);
    }
    // The modern form: three values, then "/ alpha" optionally.
    const [main, alpha, extra] = body.split('/');
    const values = main.trim().split(/\s+/).filter(Boolean);
    return values.length !== 3 || extra !== undefined || (alpha !== undefined && !alpha.trim());
  };
  const badSyntax = KEYWORDS.includes(lower) || (supported === null ? formBad() : !supported);
  if (badSyntax) rgba = null;
  else if (!rgba && computeColor === null) return true;
  else if (!rgba && supported !== false && typeof computeColor === 'function') {
    // Valid, but not a form the parser reads: as the browser computes it.
    try {
      const computed = computeColor(text);
      if (computed === null) return true;
      rgba = typeof parse === 'function' ? parse(computed) : null;
    } catch {
      rgba = null;
    }
  }
  return !!rgba && rgba.a >= 1;
}

function rootCanvasFallbackMessage(given) {
  return (
    'engineOptions.contrast.rootCanvasFallback must be an opaque color, not ' +
    JSON.stringify(given)
  );
}

/**
 * Rolls the atomic results up to one result per WCAG Success Criterion.
 *
 * Split out of runCore so a run assembled in pieces can reach it: a chunked
 * run only has every atomic result once its last chunk is done, and a
 * composite is meaningless over a subset of its own contributors.
 *
 * Reads nothing from the DOM -- given the same atomic results it returns the
 * same rollups.
 *
 * `scope` adds the rollups of the criteria the selection did not select but
 * a rule it named on its own checks: { wcagVersion, selectedIds, namedIds,
 * namedCriteria }, the run's WCAG version, the ids of the rules the selection
 * selects and of those it named on its own (ruleNamedOnItsOwn), and the
 * criteria a criterion tag names a rule for, by rule id (criteriaNamingRule).
 * Without it, only the rollups the selection selects are rolled up.
 */
function rollupCompositeResults(
  checksResults,
  COMPOSITE_RULES,
  runOnly,
  engineOptionsResolved,
  policy,
  sharedHelpers,
  ENGINE_TAG,
  SCHEMA_VERSION,
  customDefs,
  scope
) {
  // =========================
  // Composite rule aggregation (data-only rollups)
  // =========================
  const rulesResults = [];
  try {
    const composites = Array.isArray(COMPOSITE_RULES) ? COMPOSITE_RULES : [];
    // What each rollup echoes: the options as plain objects (plainOptions).
    const echoedOptions = plainOptions(engineOptionsResolved || {});

    const LEVEL_RANK = { A: 1, AA: 2, AAA: 3 };

    function normalizeLevel(s) {
      const v = typeof s === 'string' ? s.trim().toUpperCase() : '';
      return v === 'A' || v === 'AA' || v === 'AAA' ? v : null;
    }

    function isAllowedByTargetLevel(compositeLevel, targetLevel) {
      if (!targetLevel) return true;
      const c = LEVEL_RANK[compositeLevel];
      const t = LEVEL_RANK[targetLevel];
      if (!c || !t) return false; // unknown level => safest: exclude
      return c <= t;
    }

    // The level the criteria are gated by (targetWcagLevelOf). It gates what
    // is reported, never what runs.
    const explicitLevel = normalizeWcagLevel(
      engineOptionsResolved && engineOptionsResolved.wcagLevel
    );
    const targetLevel = targetWcagLevelOf(engineOptionsResolved, runOnly);
    // A rollup the selection names by id is reported as named, whatever
    // wcagLevel says: the option says which criteria to report, not to drop
    // one the caller asked for. A level the selection's own tags imply gates
    // it, as before.
    const namedRollupIds = (() => {
      const norm = selectionOf(runOnly);
      return norm.includeRuleIds.concat(norm.includeTestIds);
    })();
    const namedById = (id) =>
      namedRollupIds.some((candidate) => ruleIdMatches(candidate, id, ENGINE_TAG));

    // What adding a rollup the selection did not select needs: see `scope`
    // above, and addedRollup below.
    const inSet = (list, id) =>
      list instanceof Set ? list.has(id) : Array.isArray(list) && list.includes(id);
    const adding = scope && typeof scope === 'object' ? scope : null;
    const selection = adding ? selectionOf(runOnly) : null;
    const profile = runOnly && typeof runOnly.profile === 'string' ? runOnly.profile : null;
    const profileTarget =
      profile && Object.prototype.hasOwnProperty.call(PROFILE_TARGETS, profile)
        ? PROFILE_TARGETS[profile]
        : null;
    // The rules the profile leaves out: they narrow a criterion, which is not
    // the same as a scan that did not select them.
    const profileExcluded =
      profile && Object.prototype.hasOwnProperty.call(PROFILE_EXCLUDES, profile)
        ? PROFILE_EXCLUDES[profile].ruleIds
        : [];

    // Severity rollup (deterministic)
    const SEVERITY_RANK = { minor: 1, moderate: 2, serious: 3, critical: 4 };

    function normalizeSeverity(s) {
      const v = typeof s === 'string' ? s.trim().toLowerCase() : '';
      return SEVERITY_RANK[v] ? v : null;
    }

    function maxSeverity(a, b) {
      if (!a) return b || null;
      if (!b) return a || null;
      return SEVERITY_RANK[b] > SEVERITY_RANK[a] ? b : a;
    }

    // Index atomic results by ruleId (deterministic)
    const byRuleId = Object.create(null);
    for (const rr of checksResults) {
      if (rr && typeof rr === 'object' && typeof rr.ruleId === 'string' && rr.ruleId) {
        byRuleId[rr.ruleId] = rr;
      }
    }

    function isNonEmptyString(s) {
      return typeof s === 'string' && !!s.trim();
    }

    function buildCompositeDef(entry) {
      if (!entry || typeof entry !== 'object') return null;

      const ruleId = isNonEmptyString(entry.id) ? entry.id.trim() : String(entry.id || '').trim();
      if (!ruleId) return null;

      // Its own keys only (round 12, R12F-1 to R12F-6).
      const metaIn = Object.assign(
        Object.create(null),
        entry.meta && typeof entry.meta === 'object' && !Array.isArray(entry.meta)
          ? entry.meta
          : null
      );

      const titleKey =
        typeof metaIn.titleKey === 'string' && metaIn.titleKey.trim() ? metaIn.titleKey.trim() : '';
      const descriptionKey =
        typeof metaIn.descriptionKey === 'string' && metaIn.descriptionKey.trim()
          ? metaIn.descriptionKey.trim()
          : '';

      const wcagSc = Array.isArray(metaIn.wcagSc)
        ? metaIn.wcagSc
            .map(String)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const tags = [];
      tags.push(String(ENGINE_TAG || 'a11ycore').toLowerCase());
      tags.push('composite');
      // A standard's own rollup (one per requirement, say) carries its rule tag,
      // which makes it opt-in the same way as that standard's rules.
      if (Array.isArray(metaIn.tags)) {
        for (const t of metaIn.tags) {
          const tag = String(t).trim().toLowerCase();
          if (tag && !tags.includes(tag)) tags.push(tag);
        }
      }
      const ownStandard =
        typeof metaIn.standard === 'string' && metaIn.standard.trim()
          ? metaIn.standard.trim()
          : null;

      // Fixed WCAG-version-introduction lists (2.1 and 2.2 additions only -- every other
      // SC, including all pre-2.1 ones, is WCAG 2.0 baseline). Keep in sync with
      // src/coverage/wcag-version-map.js (the canonical copy the rule-authoring
      // consistency test checks against) -- this one has to stay a self-contained
      // literal since runCore is inlined via .toString() with no module access at runtime.
      const WCAG21_NEW_SCS = [
        '1.3.4',
        '1.3.5',
        '1.3.6',
        '1.4.10',
        '1.4.11',
        '1.4.12',
        '1.4.13',
        '2.1.4',
        '2.2.6',
        '2.3.3',
        '2.5.1',
        '2.5.2',
        '2.5.3',
        '2.5.4',
        '2.5.5',
        '2.5.6',
        '4.1.3'
      ];
      const WCAG22_NEW_SCS = [
        '2.4.11',
        '2.4.12',
        '2.4.13',
        '2.5.7',
        '2.5.8',
        '3.2.6',
        '3.3.7',
        '3.3.8',
        '3.3.9'
      ];
      const isWcag22Sc = wcagSc.some((sc) => WCAG22_NEW_SCS.includes(sc));
      const isWcag21Sc = !isWcag22Sc && wcagSc.some((sc) => WCAG21_NEW_SCS.includes(sc));
      const versionTagPrefix = isWcag22Sc ? 'wcag22' : isWcag21Sc ? 'wcag21' : 'wcag2';

      const lvl = typeof metaIn.level === 'string' ? metaIn.level.trim().toUpperCase() : '';
      if (lvl === 'A') {
        tags.push(versionTagPrefix + 'a');
      } else if (lvl === 'AA') {
        tags.push(versionTagPrefix + 'a', versionTagPrefix + 'aa');
      } else if (lvl === 'AAA') {
        tags.push(versionTagPrefix + 'a', versionTagPrefix + 'aa', versionTagPrefix + 'aaa');
      }

      // Build normativeMappings so downstream consumers (like adapters) can derive WCAG SC/level
      const normativeMappingsFromMeta = wcagSc.map((sc) => {
        const m = { standard: 'WCAG', requirement: sc };
        if (lvl === 'A' || lvl === 'AA' || lvl === 'AAA') m.level = lvl;
        return m;
      });
      // Other standards' entries for those criteria, precomputed at build time
      // into meta.standardMappings (scripts/build-core.js, from the registry in
      // src/coverage/standards.js), since this function is inlined and cannot
      // load the tables itself.
      if (Array.isArray(metaIn.standardMappings)) {
        for (const m of metaIn.standardMappings) {
          if (m && typeof m === 'object' && !Array.isArray(m))
            normativeMappingsFromMeta.push({ ...m });
        }
      }

      const checksIds = Array.isArray(entry.checksIds)
        ? entry.checksIds
            .map(String)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      return Object.assign(Object.create(null), {
        ruleId,
        title: metaIn.title || ruleId,
        description: metaIn.description || '',

        i18n:
          titleKey || descriptionKey
            ? { titleKey: titleKey || '', descriptionKey: descriptionKey || '' }
            : null,

        helpUrl: '',
        tags,

        normativeMappings: normativeMappingsFromMeta,

        defaultSeverity: 'serious',
        defaultConfidence: 'medium',
        type: 'automatic',
        coverage: null,

        ruleInterfaceVersion: '1.0.0',
        ruleVersion: '0.0.0',
        normative: true,
        atomic: false,
        deprecated: false,
        deprecation: null,
        category: null,
        standard: ownStandard,
        applicability: '',
        expectation: '',
        references: [],
        requirements: null,
        mappings: null,

        // optional catalog meta passthrough
        data: {
          details: {
            kind: 'compositeRule',
            ...(ownStandard
              ? {
                  standard: ownStandard,
                  version: metaIn.version || null,
                  criterion: metaIn.criterion || null
                }
              : {}),
            wcagSc,
            level:
              typeof metaIn.level === 'string' && metaIn.level.trim() ? metaIn.level.trim() : null
          }
        },

        __checksIds: checksIds,
        // A standard's rollup that judges some rules by their findings'
        // reason codes (src/profile-kit.js, ruleMap reasonCodes).
        __contributions:
          ownStandard && metaIn.contributions && typeof metaIn.contributions === 'object'
            ? metaIn.contributions
            : null,
        // A standard's rollup that restates WCAG criteria (ruleMappedStandard
        // applicability 'wcag'): those criteria, judged as WCAG's own rollup.
        __restatesWcag:
          ownStandard && metaIn.applicability === 'wcag' && Array.isArray(metaIn.standardMappings)
            ? metaIn.standardMappings.flatMap((m) => (m && Array.isArray(m.wcagSc) ? m.wcagSc : []))
            : null,
        // A standard's requirement its rules don't check in full
        // (ruleMappedStandard requirements' partial).
        __partial: !!ownStandard && metaIn.partial === true
      });
    }

    // Whether a finding's data.details has every value `when` gives, each
    // field named by its dotted path ('typography.isBold').
    function findingMatches(details, when) {
      for (const [path, value] of Object.entries(when || {})) {
        let at = details;
        for (const key of path.split('.')) {
          at = at && typeof at === 'object' ? at[key] : undefined;
        }
        if (at !== value) return false;
      }
      return true;
    }

    // An act of a contribution: 'count', 'cantTell', 'fail' or 'ignore', or
    // { act, requirements } naming the rollup's requirements the finding
    // counts toward. null requirements: those of the rule, as without them.
    function readAct(a) {
      if (a && typeof a === 'object' && !Array.isArray(a)) {
        return {
          act: a.act,
          requirements: Array.isArray(a.requirements) ? a.requirements.map(String) : null
        };
      }
      return { act: a, requirements: null };
    }

    // A check's outcome for one rollup of a standard whose mapping sends
    // findings elsewhere: each finding is counted, made a question
    // ('cantTell'), made a failure ('fail': the standard is certain where the
    // rule asks) or left out ('ignore') by the first of
    // contribution.findings it matches, else by its code
    // (contribution.codes), else contribution.default. A fail or cantTell
    // whose findings all go elsewhere is a pass here: the rule found nothing
    // this rollup is about. `named` gives, for the findings that make it a
    // fail and for those that make it a question, the requirements they
    // count toward, or null where one of them names none (the rule's own
    // then stand).
    function outcomeByReasonCode(child, contribution) {
      const outcome = child.outcome;
      const named = { fail: [], cantTell: [] };
      if (outcome !== 'fail' && outcome !== 'cantTell') return { outcome, named };
      const occurrences = Array.isArray(child.occurrences) ? child.occurrences : [];
      if (!occurrences.length) return { outcome, named: { fail: null, cantTell: null } };
      let fail = false;
      let ask = false;
      // What this rollup makes of each finding, in order: 'fail',
      // 'cantTell', or null for one it doesn't count.
      const findings = [];
      const name = (tier, requirements) => {
        if (named[tier] === null) return;
        if (!requirements) named[tier] = null;
        else for (const r of requirements) if (!named[tier].includes(r)) named[tier].push(r);
      };
      for (const o of occurrences) {
        const details = o && o.data && o.data.details ? o.data.details : undefined;
        const code = details ? details.reasonCode : undefined;
        const matched = Array.isArray(contribution.findings)
          ? contribution.findings.find((f) => f && findingMatches(details, f.when))
          : undefined;
        const { act, requirements } = readAct(
          matched
            ? matched.act
            : code && Object.prototype.hasOwnProperty.call(contribution.codes || {}, code)
              ? contribution.codes[code]
              : contribution.default
        );
        if (act === 'ignore') {
          findings.push(null);
          continue;
        }
        const tier = (o && o.occurrenceOutcome) || outcome;
        if ((tier === 'fail' && act !== 'cantTell') || act === 'fail') {
          fail = true;
          findings.push('fail');
          name('fail', requirements);
        } else {
          ask = true;
          findings.push('cantTell');
          name('cantTell', requirements);
        }
      }
      return { outcome: fail ? 'fail' : ask ? 'cantTell' : 'pass', named, findings };
    }

    // Whether to report a rollup the selection does not select: true when a
    // rule the selection named on its own ran and is one of its rules, the
    // selection's excludes leave it in, and it passes the gates below;
    // false otherwise.
    function addedRollup(cDef, cDefResolved, checksIds) {
      if (!adding) return false;
      const wcagSc =
        (!cDef.standard && cDef.data && cDef.data.details && cDef.data.details.wcagSc) || [];
      const named = (id) => {
        if (inSet(adding.namedIds, id)) return true;
        const criteria = adding.namedCriteria instanceof Map ? adding.namedCriteria.get(id) : null;
        return !!criteria && criteria.some((sc) => wcagSc.includes(sc));
      };
      if (!checksIds.some((id) => !!byRuleId[id] && named(id))) return false;
      if (ruleExcludedByRunOnly(cDefResolved, runOnly, ENGINE_TAG)) return false;
      if (cDef.standard) {
        // A standard's own rollup, only when the standard is in play: the
        // run's profile targets it, or the selection names or unlocks its tag.
        // A WCAG scan never shows the requirements of a standard nobody asked
        // for, though one of its rules ran.
        if (profileTarget && profileTarget.standard === cDef.standard) return true;
        return optInTagsOf(cDefResolved).some(
          (t) =>
            selection.tags.includes(t) ||
            selection.ownTags.includes(t) ||
            selection.optInTags.includes(t)
        );
      }
      // A WCAG rollup, only for a criterion in force in the run's version, at
      // its level or below when the selection gives one, as a target would.
      const wcagTarget = { version: adding.wcagVersion, level: targetLevel || 'AAA' };
      return wcagSc.some((sc) => criterionInWcagTarget(sc, wcagTarget));
    }

    for (let i = 0; i < composites.length; i++) {
      const entry = composites[i];
      const cDef0 = buildCompositeDef(entry);
      if (!cDef0) continue;

      // Conformance-level gate: if scan is AA, suppress AAA composites even if tags match
      const compositeLevel =
        cDef0 && cDef0.data && cDef0.data.details && normalizeLevel(cDef0.data.details.level);

      // The WCAG level gate applies to WCAG rollups only; a standard's own
      // rollup has no WCAG level and is selected by its tag instead.
      if (
        !cDef0.standard &&
        !isAllowedByTargetLevel(compositeLevel, targetLevel) &&
        !(explicitLevel && namedById(cDef0.ruleId))
      ) {
        continue;
      }

      // Localize title/description (uses def.i18n.* keys)
      const cDefResolved = resolveRuleDefI18n(cDef0, engineOptionsResolved);

      // Under a standard's profile, that standard's own rollups are the
      // profile's version only.
      const details = cDef0.data && cDef0.data.details;
      if (!rollupInProfileVersion(cDef0.standard, details && details.version, runOnly)) continue;

      const listedIds = Array.isArray(cDef0.__checksIds) ? cDef0.__checksIds : [];
      // A WCAG rollup takes in the custom rules mapped to its criteria; one
      // that didn't run (skipped, or not selected) doesn't count.
      const members = cDef0.standard
        ? { ids: listedIds, customIds: [], added: [] }
        : rollupMembers(listedIds, cDef0.data.details.wcagSc, customDefs);
      const checksIds = members.ids.filter((id) => !members.added.includes(id) || !!byRuleId[id]);
      const customIds = members.customIds.filter((id) => checksIds.includes(id));

      // Apply same selection logic to composites. A rollup the selection does
      // not select is reported all the same when a rule the selection named
      // on its own ran and checks its criterion: the scan checked part of it.
      const selected = ruleMatchesRunOnly(cDefResolved, runOnly, ENGINE_TAG);
      const added = !selected && addedRollup(cDef0, cDefResolved, checksIds);
      if (!selected && !added) continue;

      // rollup metrics (stable order)
      let failCount = 0;
      let cantTellCount = 0;
      let notApplicableCount = 0;
      let passCount = 0;
      let missingCount = 0;
      let notSelectedCount = 0;

      const contributors = [];
      // The rules this rollup judged by their findings, by id: their outcome
      // here and the requirements their findings name.
      const routedById = {};

      let rolledFailSeverity = null; // max severity among FAIL contributors
      let rolledCantTellSeverity = null; // max severity among CANTTELL contributors (optional)

      for (let j = 0; j < checksIds.length; j++) {
        const tid = checksIds[j];
        const child = tid ? byRuleId[tid] : null;

        const custom = customIds.includes(tid) ? { custom: true } : {};
        if (!child) {
          missingCount += 1;
          // In a rollup the selection did not select, a rule it did not
          // select either: the criterion was checked in part.
          const unselected =
            added && !inSet(adding.selectedIds, tid) && !profileExcluded.includes(tid);
          if (unselected) notSelectedCount += 1;
          // Selected and not started: the scan's time budget ran out.
          const notRun = !!adding && inSet(adding.notRunIds, tid);
          contributors.push({
            testId: tid,
            outcome: 'missing',
            ...custom,
            ...(unselected ? { notSelected: true } : {}),
            ...(notRun ? { notRun: 'timeBudget' } : {})
          });
          continue;
        }

        // A rule this rollup judges by its findings' reason codes counts only
        // the findings that belong to its requirement, a failing one as a
        // question where the mapping says so.
        const contribution =
          cDef0.__contributions && cDef0.__contributions[tid] ? cDef0.__contributions[tid] : null;
        const routed = contribution ? outcomeByReasonCode(child, contribution) : null;
        const out = routed ? routed.outcome : child.outcome;
        const childSev = normalizeSeverity(child && child.severity);
        if (routed) routedById[tid] = routed;
        // The requirements its counted findings name, when they all name some.
        const routedNames = routed && (out === 'fail' || out === 'cantTell') && routed.named[out];

        contributors.push({
          testId: tid,
          outcome: out,
          severity: childSev || null,
          ...custom,
          ...(contribution ? { byReasonCode: true, checkOutcome: child.outcome } : {}),
          // Per finding, what the rollup made of it: what a scan of several
          // profiles reads each finding's verdict by (src/core/multi-profile.js).
          ...(routed && routed.findings ? { findingOutcomes: routed.findings.slice() } : {}),
          ...(routedNames && routedNames.length ? { requirements: routedNames.slice() } : {})
        });

        if (out === 'fail' && childSev) {
          rolledFailSeverity = maxSeverity(rolledFailSeverity, childSev);
        } else if (out === 'cantTell' && childSev) {
          rolledCantTellSeverity = maxSeverity(rolledCantTellSeverity, childSev);
        }

        if (out === 'fail') failCount += 1;
        else if (out === 'cantTell') cantTellCount += 1;
        else if (out === 'notApplicable') notApplicableCount += 1;
        else if (out === 'pass') passCount += 1;
      }

      // outcome precedence:
      // fail if any fail
      // cantTell if any cantTell OR missing and none fail
      // notApplicable if all notApplicable (and there is at least one test)
      // pass otherwise, where the rules check all the criterion asks
      let outcome = 'pass';
      let reasonCode = 'composite.rollup.pass.otherwise';

      // The WCAG criteria the rollup judges: a standard's rollup only when it
      // restates WCAG criteria (__restatesWcag); its own requirements are
      // its to judge, except one its rules don't check in full (__partial).
      const sc = cDef0.standard
        ? cDef0.__restatesWcag || []
        : details && Array.isArray(details.wcagSc)
          ? details.wcagSc
          : [];
      const coveredBy = (list) =>
        !cDef0.__partial &&
        (typeof list === 'undefined' || !sc.length || sc.every((n) => list.includes(n)));

      if (failCount > 0) {
        outcome = 'fail';
        reasonCode = 'composite.rollup.fail.anyFail';
      } else if (cantTellCount > 0) {
        outcome = 'cantTell';
        reasonCode = 'composite.rollup.cantTell.anyCantTell';
      } else if (missingCount > 0) {
        outcome = 'cantTell';
        reasonCode =
          notSelectedCount > 0
            ? 'composite.rollup.cantTell.notSelectedChild'
            : 'composite.rollup.cantTell.missingChild';
      } else if (checksIds.length > 0 && notApplicableCount === checksIds.length) {
        // A WCAG criterion is notApplicable only when its rules find every
        // case it applies to (src/coverage/complete-applicability.js);
        // otherwise they only found none of the cases they look for.
        if (
          coveredBy(
            typeof COMPLETE_APPLICABILITY_SCS === 'undefined'
              ? undefined
              : COMPLETE_APPLICABILITY_SCS
          )
        ) {
          outcome = 'notApplicable';
          reasonCode = 'composite.rollup.notApplicable.allInapplicable';
        } else {
          outcome = 'cantTell';
          reasonCode = 'composite.rollup.cantTell.partialCoverage';
        }
      } else if (checksIds.length === 0) {
        outcome = 'cantTell';
        reasonCode = 'composite.rollup.cantTell.emptyComposite';
      } else if (
        !coveredBy(typeof COMPLETE_CHECK_SCS === 'undefined' ? undefined : COMPLETE_CHECK_SCS)
      ) {
        // A WCAG criterion passes only when its rules check all it asks (the
        // same file); otherwise they passed only the parts they check, and a
        // person checks the rest.
        outcome = 'cantTell';
        reasonCode = 'composite.rollup.cantTell.partialCheck';
      }

      // With no prototype, so no key set below is refused by a read-only
      // value on Object.prototype (round 12, R12F-6).
      const raw = Object.assign(Object.create(null), {
        outcome,
        occurrences: [],

        // REQUIRED by your reporting schema (top-level)
        summaryKey: 'Composite rule rollup',
        i18nKey: 'composite_rollup_summary',
        i18nParams: { reasonCode, testCount: String(checksIds.length) },

        // REQUIRED by your reporting schema (machine-readable payload)
        data: {
          details: {
            reasonCode,
            // The WCAG criteria a standard's rollup restates, when it says
            // so: what reading it back judges coverage by.
            ...(cDef0.__restatesWcag ? { restatesWcag: cDef0.__restatesWcag.slice() } : {}),
            // A requirement its rules don't check in full: what reading it
            // back judges coverage by.
            ...(cDef0.__partial ? { partial: true } : {}),
            ...(cDef0.standard
              ? {
                  standard: cDef0.data.details.standard,
                  version: cDef0.data.details.version,
                  criterion: cDef0.data.details.criterion
                }
              : {}),
            checksIds: checksIds.slice(),
            // The custom rules among them: a reader can see when one decided
            // the outcome.
            ...(customIds.length ? { customChecksIds: customIds.slice() } : {}),
            contributors,
            metrics: {
              failCount,
              cantTellCount,
              notApplicableCount,
              passCount,
              missingCount
            }
          }
        },

        engineOptions: {
          ...echoedOptions,
          locale: normalizeLocale(engineOptionsResolved && engineOptionsResolved.locale)
        }
      });

      // Promote composite severity based on contributors (deterministic).
      // - If composite fails: use max severity among failing children.
      // - If composite cantTell: use max severity among cantTell children (fallback to failing if you prefer).
      if (outcome === 'fail' && rolledFailSeverity) {
        raw.severity = rolledFailSeverity;
      } else if (outcome === 'cantTell' && rolledCantTellSeverity) {
        raw.severity = rolledCantTellSeverity;
      }

      const rolled = normalizeRuleResult(cDefResolved, raw, SCHEMA_VERSION, policy, sharedHelpers);

      // A standard mapped rule by rule is named on the rollup only for
      // the rules that produced its outcome: the failing ones for a fail, the
      // undecided ones for cantTell, the passing ones for a pass, none for
      // notApplicable, each by its outcome in this rollup. The rollup's
      // catalog entry lists every rule's tests, most of which say nothing
      // about this page. A rule judged by its findings names the
      // requirements those that decided count toward, when they name them.
      // A rollup cantTell because its rules check only part of the criterion
      // is decided by the passing ones.
      const deciding =
        outcome === 'notApplicable'
          ? null
          : reasonCode === 'composite.rollup.cantTell.partialCheck'
            ? 'pass'
            : outcome;
      const ruleMapped = Array.isArray(RULE_MAPPED_STANDARDS) ? RULE_MAPPED_STANDARDS : [];
      if (ruleMapped.length && rolled.meta && Array.isArray(rolled.meta.normativeMappings)) {
        const keyOf = (m) => m.standard + '|' + m.version + '|' + m.requirement;
        const produced = new Set();
        const own = details || {};
        for (const tid of checksIds) {
          const child = byRuleId[tid];
          const routed = routedById[tid];
          if (!child || (routed ? routed.outcome : child.outcome) !== deciding) continue;
          const names = routed && deciding !== 'pass' ? routed.named[deciding] : null;
          if (names) {
            for (const id of names) {
              produced.add(
                keyOf({ standard: own.standard, version: own.version, requirement: id })
              );
            }
            continue;
          }
          if (!child.meta) continue;
          for (const m of child.meta.normativeMappings || []) {
            if (m && ruleMapped.includes(m.standard)) produced.add(keyOf(m));
          }
        }
        // A rollup cantTell because its rules found nothing they look for,
        // and they check only part of the requirement: no rule decided it,
        // and the rollup still judged its own requirement, a person's to
        // answer.
        if (reasonCode === 'composite.rollup.cantTell.partialCoverage' && own.standard) {
          produced.add(
            keyOf({ standard: own.standard, version: own.version, requirement: own.criterion })
          );
        }
        // A requirement that restates the WCAG criterion is named whatever decided.
        const restated = (m) => {
          const prefixes =
            RESTATED_PREFIXES && Object.prototype.hasOwnProperty.call(RESTATED_PREFIXES, m.standard)
              ? RESTATED_PREFIXES[m.standard]
              : [];
          return prefixes.some((p) => String(m.requirement).indexOf(p) === 0);
        };
        rolled.meta.normativeMappings = rolled.meta.normativeMappings.filter(
          (m) => !m || !ruleMapped.includes(m.standard) || restated(m) || produced.has(keyOf(m))
        );
      }

      rulesResults.push(rolled);
    }
  } catch {
    // no-throws: omit rulesResults if anything goes wrong
  }

  return rulesResults;
}

/**
 * The conditions the page was rendered under, read from the page itself.
 *
 * A rule that measures the layout (text spacing, target size) can give
 * another outcome for the same markup at another viewport width, or while
 * the web fonts are still loading. Reporting them is what makes such a
 * finding reproducible. It reads input, as reading the DOM does, so the
 * same page rendered the same way still gives the same result.
 *
 * Without a layout (jsdom, any DOM emulator) a viewport or a color scheme
 * describes nothing that was measured, so only `layout: false` is reported.
 */
function readRenderingEnvironment(win, doc) {
  // Whether the document's style sheets, its own and adopted ones, hold a
  // forced-colors media query or a system color.
  const SYSTEM_COLOR =
    /(?:^|[\s:,(])(?:accentcolor|accentcolortext|activetext|buttonborder|buttonface|buttontext|canvas|canvastext|field|fieldtext|graytext|highlight|highlighttext|linktext|mark|marktext|selecteditem|selecteditemtext|visitedtext)(?=[\s;,)!]|$)/i;
  function cssReactsToForcedColors(doc, dom) {
    const stack = [];
    for (const name of ['styleSheets', 'adoptedStyleSheets']) {
      try {
        for (const sheet of dom.get(doc, name) || []) {
          try {
            stack.push(sheet.cssRules || []);
          } catch {
            // another origin's: not readable
          }
        }
      } catch {}
    }
    for (let guard = 0; stack.length && guard < 10000; guard++) {
      for (const rule of stack.pop()) {
        if (!rule) continue;
        const condition = String(rule.conditionText || (rule.media && rule.media.mediaText) || '');
        if (/forced-colors/i.test(condition)) return true;
        if (rule.style && SYSTEM_COLOR.test(String(rule.style.cssText || ''))) return true;
        if (rule.cssRules && rule.cssRules.length) stack.push(rule.cssRules);
      }
    }
    return false;
  }
  const dom = createSafeDom();
  let layout;
  try {
    const root = doc && dom.documentElement(doc);
    const rects =
      root && typeof dom.get(root, 'getClientRects') === 'function'
        ? dom.getClientRects(root)
        : null;
    layout = !!(
      win &&
      rects &&
      rects.length > 0 &&
      typeof dom.get(doc, 'createRange') === 'function'
    );
  } catch {
    layout = false;
  }
  // Whether the page runs the internals hook (internalsHookScript), and
  // whether it was installed before the page's scripts: what the name rules
  // could read of custom elements' internals. Left out without one.
  const hook = readInternalsHook(win);
  // Filled with no prototype, so a read-only value on Object.prototype
  // refuses no key; handed back plain (round 12, R12F-6).
  const internalsHook = Object.create(null);
  if (hook) internalsHook.internalsHook = hook.early ? 'early' : 'late';
  // The same for the listener hook (listenerHookScript): which event
  // listeners added from script the keyboard rules could see.
  const listeners = readListenerHook(win);
  if (listeners) internalsHook.listenerHook = listeners.early ? 'early' : 'late';
  // And for the live-region hook (liveRegionHookScript): what the page's
  // live regions were given while it ran.
  const liveRegions = readLiveRegionHook(win);
  if (liveRegions) internalsHook.liveRegionHook = liveRegions.early ? 'early' : 'late';
  if (!layout) return { layout: false, ...internalsHook };

  const env = Object.create(null);
  env.layout = true;
  const width = Number(win.innerWidth);
  const height = Number(win.innerHeight);
  if (Number.isFinite(width) && Number.isFinite(height)) env.viewport = { width, height };
  const dpr = Number(win.devicePixelRatio);
  if (Number.isFinite(dpr) && dpr > 0) env.devicePixelRatio = dpr;
  try {
    if (typeof win.matchMedia === 'function') {
      env.colorScheme = dom.get(win.matchMedia('(prefers-color-scheme: dark)'), 'matches')
        ? 'dark'
        : 'light';
    }
  } catch {}
  // Whether the page was shown in forced colors (Windows high contrast, or
  // Chromium's emulated forced-colors: active): the browser then paints
  // its own colors over the page's, which the contrast rules measure
  // partly, so a contrast finding is read with it.
  try {
    if (typeof win.matchMedia === 'function') {
      env.forcedColors = dom.get(win.matchMedia('(forced-colors: active)'), 'matches')
        ? 'active'
        : 'none';
    }
  } catch {}
  // The scan holds the page in its own colors, but its own CSS can still
  // react to forced colors: a forced-colors media query still matches, and
  // a system color (GrayText, Canvas...) still takes the forced palette's.
  // Then the contrast rules measure colors the page has only under forced
  // colors, so the results can differ from a scan with them off.
  if (env.forcedColors === 'active' && cssReactsToForcedColors(doc, dom))
    env.forcedColorsCss = true;
  // Whether a font face is still loading, asked of each face rather than of
  // document.fonts.status: Chromium reports the set as loading for a while
  // after a style sheet adds a cascade layer, as text-spacing-content-loss
  // does, while every face is loaded and nothing is fetched. A second scan
  // straight after a first would otherwise say its fonts were loading.
  try {
    const fonts = dom.fonts(doc);
    if (fonts && typeof fonts.forEach === 'function') {
      let loading = false;
      fonts.forEach((face) => {
        if (face && face.status === 'loading') loading = true;
      });
      env.fonts = loading ? 'loading' : 'loaded';
    }
  } catch {}
  // Whether an image is still loading, for the same reason: the box it
  // arrives in can move what a layout rule measured. An image loaded lazily
  // (loading="lazy") is left out, since it waits for the reader to scroll
  // and may never load in a scan. Queried rather than read from
  // document.images, which is a live collection.
  try {
    if (typeof dom.get(doc, 'querySelectorAll') === 'function') {
      let loading = false;
      for (const img of dom.querySelectorAll(doc, 'img')) {
        const lazy = String(dom.getAttribute(img, 'loading') || '').toLowerCase() === 'lazy';
        if (!img.complete && !lazy) loading = true;
      }
      env.images = loading ? 'loading' : 'loaded';
    }
  } catch {}
  return { ...env, ...internalsHook };
}

/**
 * Moves each running animation and transition to a fixed point for the scan,
 * then back to exactly where it was.
 *
 * A scan reads the page as it is at that moment, so a rule measuring a
 * fade-in or a marquee gave another outcome on every run: text measured at
 * 20% opacity failed contrast, and text-spacing-content-loss compared boxes
 * that had scrolled. A finite animation is moved to its end, the state the
 * page settles in; an infinite one (a marquee, a blinking cursor) to its
 * start, a state it returns to. Neither can be told apart from the page at
 * rest any other way, and the result no longer depends on when the scan ran.
 *
 * Only currentTime is set: a scan is one synchronous task, during which no
 * animation's time advances, so setting it back afterwards restores the
 * animation exactly, and the browser never paints the moved state. pause()
 * and play() are not used, since play() on a CSS animation would pin it as
 * playing over a later animation-play-state from the page. Animations on
 * another timeline (scroll-driven) are not time-based and are left alone.
 * Without getAnimations (jsdom) there is nothing to settle. Open shadow
 * roots give their own animations, which the document's leave out; with
 * includeShadowDom off they are left alone.
 */
function settleAnimations(doc, includeShadowDom) {
  // One running animation as rules read it: its element, what it is, and its
  // timing in milliseconds; endTime is null for one that never ends.
  function describeAnimation(anim, timing) {
    const effect = anim.effect || null;
    const kind =
      typeof anim.animationName === 'string'
        ? 'css-animation'
        : typeof anim.transitionProperty === 'string'
          ? 'css-transition'
          : 'script';
    const ms = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    return {
      target: effect && effect.target ? effect.target : null,
      pseudoElement: (effect && effect.pseudoElement) || null,
      kind,
      name:
        kind === 'css-animation'
          ? anim.animationName
          : kind === 'css-transition'
            ? anim.transitionProperty
            : String(anim.id || ''),
      currentTime: ms(anim.currentTime),
      delay: ms(timing && timing.delay),
      duration: ms(timing && timing.duration),
      iterations: timing && Number.isFinite(timing.iterations) ? timing.iterations : null,
      endTime: ms(timing && timing.endTime),
      changes: keyframeChanges(effect)
    };
  }
  // The properties an animation's keyframes change, each with the values it
  // takes (up to eight): {} for keyframes that change nothing (the same
  // value throughout, or only custom properties, which show nothing by
  // themselves), null where they can't be read. A property missing from
  // the first or last keyframe, or one added to the value under it, changes.
  function keyframeChanges(effect) {
    try {
      if (!effect || typeof effect.getKeyframes !== 'function') return null;
      const frames = effect.getKeyframes();
      const adds =
        effect.composite === 'add' ||
        effect.composite === 'accumulate' ||
        effect.iterationComposite === 'accumulate';
      const NOT_PROPERTIES = new Set(['offset', 'computedOffset', 'easing', 'composite']);
      const seen = new Map();
      for (const frame of frames) {
        const offset = Number(frame.computedOffset);
        const frameAdds = frame.composite === 'add' || frame.composite === 'accumulate';
        for (const key of Object.keys(frame)) {
          if (NOT_PROPERTIES.has(key) || key.startsWith('--')) continue;
          let entry = seen.get(key);
          if (!entry) {
            entry = { values: new Set(), first: false, last: false, adds: false };
            seen.set(key, entry);
          }
          entry.values.add(String(frame[key]));
          if (offset === 0) entry.first = true;
          if (offset === 1) entry.last = true;
          if (frameAdds) entry.adds = true;
        }
      }
      const out = {};
      for (const [key, entry] of seen) {
        if (entry.values.size > 1 || !entry.first || !entry.last || entry.adds || adds)
          out[key] = [...entry.values].slice(0, 8);
      }
      return out;
    } catch {
      return null;
    }
  }

  const dom = createSafeDom();
  let animations = [];
  try {
    if (doc && typeof dom.get(doc, 'getAnimations') === 'function')
      animations = dom.getAnimations(doc);
  } catch {
    animations = [];
  }
  // The document's getAnimations() leaves out the animations of elements in
  // shadow trees: each open shadow root, nested ones included, gives its
  // own. Without them a fade in a component was measured wherever it had
  // got to, and its motion never reported. Left out with includeShadowDom
  // off, as the rest of the scan leaves those elements out.
  if (includeShadowDom !== false) {
    try {
      const docEl =
        doc && typeof dom.get(doc, 'getAnimations') === 'function'
          ? dom.documentElement(doc)
          : null;
      const tops = docEl ? [docEl] : [];
      const seen = new Set(animations);
      for (let i = 0; i < tops.length; i++) {
        const walker = dom.createTreeWalker(doc, tops[i], 1);
        for (let el = walker.currentNode; el; el = walker.nextNode()) {
          const shadow = dom.nodeType(el) === 1 ? dom.shadowRoot(el) : null;
          if (!shadow) continue;
          tops.push(shadow);
          let own = [];
          try {
            own =
              typeof dom.get(shadow, 'getAnimations') === 'function'
                ? dom.getAnimations(shadow)
                : [];
          } catch {}
          for (const a of own) {
            if (seen.has(a)) continue;
            seen.add(a);
            animations.push(a);
          }
        }
      }
    } catch {}
  }
  // Every animation is read before any is moved: setting currentTime makes
  // the next read update the page's style, so reading and moving one at a
  // time cost a style update per animation, quadratic in their number (4,000
  // animations took about 10 s).
  const plan = [];
  const running = [];
  const docTimeline = dom.timeline(doc);
  for (const anim of animations) {
    try {
      if (!anim || anim.playState !== 'running') continue;
      if (dom.timeline(anim) && docTimeline && dom.timeline(anim) !== docTimeline) continue;
      const currentTime = anim.currentTime;
      if (typeof currentTime !== 'number') continue;
      const timing =
        anim.effect && typeof anim.effect.getComputedTiming === 'function'
          ? anim.effect.getComputedTiming()
          : null;
      // As it was, for the rules about moving content (2.2.2), before the
      // move below hides it from getAnimations().
      running.push(describeAnimation(anim, timing));
      const end = timing ? Number(timing.endTime) : NaN;
      const forward = !(Number(anim.playbackRate) < 0);
      plan.push({ anim, currentTime, to: Number.isFinite(end) && forward ? end : 0 });
    } catch {}
  }
  const moved = [];
  for (const { anim, currentTime, to } of plan) {
    try {
      anim.currentTime = to;
      moved.push({ anim, currentTime });
    } catch {}
  }
  return {
    count: moved.length,
    running,
    restore() {
      for (const { anim, currentTime } of moved) {
        try {
          anim.currentTime = currentTime;
        } catch {}
      }
    }
  };
}

/**
 * Under forced colors, keeps the page in its own colors for the scan, then
 * takes that off again.
 *
 * Under forced colors (Windows high contrast, or Chromium's emulated
 * forced-colors: active) the browser paints the user's colors over the
 * page's. It forces color and background-color in the computed style but
 * not -webkit-text-fill-color, the text color the contrast rules read, so
 * they measured the page's text on a background it did not choose: dark
 * gray text on the page's black background, which fails, was measured on
 * white and passed. WCAG judges the page's own colors, and the rules that
 * read colors measure them whatever the user's setting.
 *
 * `forced-color-adjust: none` keeps an element out of forced colors, and it
 * is inherited, so a style sheet giving it to every element, `!important`,
 * holds the page in its colors: one adopted by the document and by each open
 * shadow root, whose own sheets could set it back to auto. Pseudo-elements
 * and closed shadow roots inherit it from their element. The sheet names no
 * pseudo-element, since the contrast rules read the page's sheets to find
 * the ::before and ::after they measure. Where a document can't adopt one,
 * a <style> element at the start of its head does it; a shadow root is left
 * to inheritance then, since a child added to it could change what its
 * selectors match. Nothing of the page's own is changed, and restore()
 * takes out exactly what was added. As with settleAnimations, a scan is one
 * synchronous task, so the browser never paints the held colors.
 *
 * Nothing is done without forced colors, or where nothing answers the media
 * query (jsdom).
 */
function holdPageColors(doc) {
  const dom = createSafeDom();
  const nothing = { restore() {} };
  let view;
  try {
    view = doc ? dom.defaultView(doc) : null;
    if (!view || typeof view.matchMedia !== 'function') return nothing;
    if (!dom.get(view.matchMedia('(forced-colors: active)'), 'matches')) return nothing;
  } catch {
    return nothing;
  }
  const css = '* { forced-color-adjust: none !important; }';
  let sheet = null;
  try {
    const Sheet = view.CSSStyleSheet;
    if (typeof Sheet === 'function') {
      sheet = new Sheet();
      sheet.replaceSync(css);
    }
  } catch {
    sheet = null;
  }
  // The documents and shadow roots that adopted the sheet, and the <style>
  // added in its place.
  const adopters = [];
  let style = null;
  function adopt(root) {
    if (!sheet) return false;
    try {
      const sheets = dom.get(root, 'adoptedStyleSheets');
      if (!Array.isArray(sheets)) return false;
      root.adoptedStyleSheets = sheets.concat([sheet]);
      adopters.push(root);
      return true;
    } catch {
      return false;
    }
  }
  if (!adopt(doc)) {
    try {
      style = dom.createElement(doc, 'style');
      style.textContent = css;
      const head = dom.head(doc) || dom.documentElement(doc);
      dom.insertBefore(head, style, dom.firstChild(head));
    } catch {}
  }
  // Each open shadow root, nested ones included.
  try {
    const docEl = dom.documentElement(doc);
    const roots = docEl ? [docEl] : [];
    for (let i = 0; i < roots.length; i++) {
      const walker = dom.createTreeWalker(doc, roots[i], 1);
      for (let el = walker.currentNode; el; el = walker.nextNode()) {
        const shadow = dom.nodeType(el) === 1 ? dom.shadowRoot(el) : null;
        if (!shadow) continue;
        adopt(shadow);
        roots.push(shadow);
      }
    }
  } catch {}
  return {
    restore() {
      for (const root of adopters) {
        try {
          root.adoptedStyleSheets = dom.get(root, 'adoptedStyleSheets').filter((s) => s !== sheet);
        } catch {}
      }
      if (style) {
        try {
          if (dom.parentNode(style)) dom.removeChild(dom.parentNode(style), style);
        } catch {}
        try {
          if (dom.parentNode(style)) style.remove();
        } catch {}
      }
    }
  };
}

/**
 * Lays out, for the scan, the content `content-visibility: auto` lets the
 * browser skip, then lets the browser skip it again.
 *
 * An element with `content-visibility: auto` that isn't near the viewport
 * skips its content: the element keeps the size `contain-intrinsic-size`
 * gives it (or the size it last had), and the content, which script can
 * still measure, is laid out spilling out of a box of that size, over
 * whatever follows. No reader ever sees that: once the element nears the
 * viewport, the browser lays it out at its real size. Measured as skipped,
 * a long card under a 200px placeholder came to overlap the next card's
 * text under the WCAG text spacing, its last button lay past the end of the
 * page, where scrolling can't bring it, and its text sat over the next
 * card's background.
 *
 * So each such element is laid out as it is once near the viewport:
 * `content-visibility: visible` with the layout, style and paint
 * containment `auto` gives it (CSS Contain 2, added to its own `contain`),
 * set in its style attribute with `!important`. That is how the browser
 * renders it whether its content is skipped or not, so every element with
 * `auto` is set, nested ones included, and an element already near the
 * viewport is measured as before. No style sheet selects elements by their
 * computed `content-visibility`, hence the style attribute: restore() sets
 * back the attribute's own text, or takes it off where there was none. As
 * with settleAnimations, a scan is one synchronous task, so the browser
 * never paints the change, and the skipping resumes at the next frame.
 * Elements in open shadow roots are reached; those in closed ones are not.
 *
 * `count` is how many of them had their content skipped, where the browser
 * can say (checkVisibility with contentVisibilityAuto). `paintContained` is
 * those whose own `contain` had no paint containment: what they clip, they
 * clip for `content-visibility: auto`, which a rule reading their computed
 * style during the scan, `visible` by then, can't tell. Without a layout
 * (jsdom) nothing is read or done.
 */
function layOutSkippedContent(doc) {
  const dom = createSafeDom();
  const nothing = { count: 0, paintContained: new Set(), restore() {} };
  let view;
  try {
    view = doc ? dom.defaultView(doc) : null;
    if (!view || typeof view.getComputedStyle !== 'function') return nothing;
    // Only with a layout, as readRenderingEnvironment tells one. jsdom
    // computes content-visibility too, but reading any computed style
    // before the rules changes what it computes later: the text-shadow of
    // an inline style read as transparent, and a shadowed text that
    // contrast-minimum asks about was failed.
    const root = dom.documentElement(doc);
    const rects =
      root && typeof dom.get(root, 'getClientRects') === 'function'
        ? dom.getClientRects(root)
        : null;
    if (!rects || !rects.length) return nothing;
    if (typeof view.getComputedStyle(root).contentVisibility !== 'string') return nothing;
  } catch {
    return nothing;
  }
  // The document and its open shadow roots, and whether a style attribute
  // or a style sheet of theirs names content-visibility. Computed styles
  // are read only where one does, or a sheet can't be read (another
  // origin's): most pages never set it, and reading every element's
  // computed style cost about 50 ms on a page of 40,000.
  const elements = [];
  const roots = [doc];
  let named = false;
  const NAME = /content-visibility/i;
  try {
    const docEl = dom.documentElement(doc);
    const tops = docEl ? [docEl] : [];
    for (let i = 0; i < tops.length; i++) {
      const walker = dom.createTreeWalker(doc, tops[i], 1);
      for (let el = walker.currentNode; el; el = walker.nextNode()) {
        if (dom.nodeType(el) !== 1) continue;
        elements.push(el);
        if (!named && NAME.test(String(dom.getAttribute(el, 'style') || ''))) named = true;
        const shadow = dom.shadowRoot(el);
        if (shadow) {
          tops.push(shadow);
          roots.push(shadow);
        }
      }
    }
  } catch {}
  const sheetNames = (sheet, depth) => {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      return true;
    }
    if (!rules) return true;
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      if (NAME.test(String(rule.cssText || ''))) return true;
      if (rule.styleSheet && depth < 10 && sheetNames(rule.styleSheet, depth + 1)) return true;
    }
    return false;
  };
  // Reading a rule's text costs about as much as an element's computed style:
  // with far fewer elements than rules, the elements are read directly.
  let rulesLeft = elements.length * 4;
  for (let i = 0; !named && i < roots.length; i++) {
    try {
      const own = [...(dom.styleSheets(roots[i]) || [])];
      const adopted = [...(dom.get(roots[i], 'adoptedStyleSheets') || [])];
      const sheets = own.concat(adopted);
      for (const sheet of sheets) rulesLeft -= sheet.cssRules.length;
      if (rulesLeft < 0) {
        named = true;
        break;
      }
      for (const sheet of sheets) {
        if (sheetNames(sheet, 0)) {
          named = true;
          break;
        }
      }
    } catch {
      named = true;
    }
  }
  if (!named) return nothing;
  // Every element with content-visibility: auto, read before any is changed,
  // so laying out one doesn't make the next read update the page's layout.
  const found = [];
  for (const el of elements) {
    let cs;
    try {
      cs = view.getComputedStyle(el);
    } catch {
      continue;
    }
    if (!cs || cs.contentVisibility !== 'auto') continue;
    found.push({ el, contain: String(cs.contain || 'none') });
  }
  if (!found.length) return nothing;
  // Whether an element's content is skipped: a child the browser renders
  // that checkVisibility counts as hidden only once skipped content counts.
  let count = 0;
  for (const { el } of found) {
    try {
      const child = dom.firstElementChild(el);
      if (
        child &&
        typeof dom.get(child, 'checkVisibility') === 'function' &&
        dom.checkVisibility(child) &&
        !dom.checkVisibility(child, { contentVisibilityAuto: true })
      )
        count++;
    } catch {}
  }
  // Its own containment, with what content-visibility: auto adds to it.
  // (`content` is layout, paint and style; `strict` adds size.)
  const containOf = (contain) => {
    const words = contain.trim().split(/\s+/);
    if (words.includes('strict')) return 'strict';
    const kept = words.filter((w) => w && w !== 'none' && w !== 'content');
    return kept.concat(['layout', 'style', 'paint'].filter((w) => !kept.includes(w))).join(' ');
  };
  const changed = [];
  const paintContained = new Set();
  for (const { el, contain } of found) {
    try {
      const had = dom.hasAttribute(el, 'style');
      const text = had ? dom.getAttribute(el, 'style') : null;
      const style = el.style;
      if (!style || typeof style.setProperty !== 'function') continue;
      changed.push({ el, had, text });
      style.setProperty('content-visibility', 'visible', 'important');
      style.setProperty('contain', containOf(contain), 'important');
      if (!/\b(paint|strict|content)\b/.test(contain)) paintContained.add(el);
    } catch {}
  }
  return {
    count,
    paintContained,
    restore() {
      for (const { el, had, text } of changed) {
        try {
          // Chromium writes a style changed through el.style into the
          // attribute only when the attribute is next read; removed before
          // that, the attribute came back empty (style="").
          dom.getAttribute(el, 'style');
          if (had) dom.setAttribute(el, 'style', text);
          else dom.removeAttribute(el, 'style');
        } catch {}
      }
    }
  };
}

/**
 * engineOptions.customRules, checked as a scan checks them: the valid rules'
 * definitions (by id, in the catalog's shape) and implementations, the
 * entries that are not valid with the reason, and the built-in ids the
 * valid ones override. Shared by the scan and the catalog functions
 * (getChecksCatalog, getCheckDefById, getChecksForRunOnly), so both list
 * the same rules. Logs nothing; the scan says what it skipped.
 */
function resolveCustomRules(customRules, CHECK_DEFS, COMPOSITE_RULES, ENGINE_TAG) {
  const defs = new Map();
  // No prototype: a rule with the id "__proto__" is a rule like any other.
  const impls = Object.create(null);
  const skipped = [];
  const overriddenBuiltinIds = [];
  // Custom rules given a built-in's id in another case: { given, builtin }.
  const respelt = [];
  const raw = Array.isArray(customRules) ? customRules : [];
  // customRules is a list. One rule given on its own is not run, and says so
  // rather than vanish.
  if (customRules != null && !Array.isArray(customRules)) {
    const id =
      customRules && typeof customRules === 'object' && typeof customRules.id === 'string'
        ? customRules.id.trim()
        : '';
    skipped.push({
      id: id || null,
      reason: 'customRules is not an array; give the rules as a list, such as [rule]'
    });
  }

  // Whether the last source string could not be evaluated at all because
  // the page's Content Security Policy forbids it (no 'unsafe-eval').
  let evalBlocked = false;
  const isEvalBlocked = (e) =>
    !!e &&
    (e.name === 'EvalError' || /unsafe-eval|Content Security Policy/i.test(String(e.message)));

  function reviveRuleFn(value) {
    evalBlocked = false;
    if (typeof value === 'function') return value;
    if (typeof value === 'string' && value.trim()) {
      try {
        const fn = new Function('return (' + value + ')')();
        if (typeof fn === 'function') return fn;
      } catch (e) {
        if (isEvalBlocked(e)) {
          evalBlocked = true;
          return null;
        }
      }
      // A method's source, from a method shorthand or a class
      // (`runInPage(ctx) {...}`, `async runInPage(ctx) {...}`), is not an
      // expression on its own; inside an object literal it is.
      try {
        const holder = new Function('return ({' + value + '})')();
        const keys = holder && typeof holder === 'object' ? Object.keys(holder) : [];
        const desc = keys.length === 1 ? Object.getOwnPropertyDescriptor(holder, keys[0]) : null;
        if (desc && typeof desc.value === 'function') return desc.value;
      } catch {}
    }
    return null;
  }

  const skip = (id, reason) => skipped.push({ id: id || null, reason });

  // meta.wcagSc names the WCAG criteria a rule checks, as a built-in rule's
  // does; they are its WCAG mappings where normativeMappings doesn't
  // already give them. They were dropped.
  function withWcagScMappings(meta) {
    if (!meta || typeof meta !== 'object' || !Array.isArray(meta.wcagSc)) return meta;
    if (meta.normativeMappings != null && !Array.isArray(meta.normativeMappings)) return meta;
    const given = meta.normativeMappings || [];
    const have = new Set(
      given
        .filter((m) => m && String(m.standard || '').toUpperCase() === 'WCAG')
        .map((m) => String(m.requirement || '').trim())
    );
    const added = [];
    for (const v of meta.wcagSc) {
      const sc = String(v).trim();
      if (sc && !have.has(sc)) {
        have.add(sc);
        // As a built-in rule states it: version, title, level and links.
        const known =
          typeof WCAG_MAPPING_BY_SC !== 'undefined' &&
          Object.prototype.hasOwnProperty.call(WCAG_MAPPING_BY_SC, sc)
            ? WCAG_MAPPING_BY_SC[sc]
            : null;
        added.push(
          known
            ? {
                standard: 'WCAG',
                version: known.version,
                requirement: sc,
                title: known.title,
                conformanceLevel: known.conformanceLevel,
                ...(known.url ? { url: known.url, understandingUrl: known.understandingUrl } : {})
              }
            : { standard: 'WCAG', requirement: sc }
        );
      }
    }
    return added.length ? { ...meta, normativeMappings: given.concat(added) } : meta;
  }

  for (const c of raw) {
    if (!c || typeof c !== 'object') {
      skip('', 'not an object');
      continue;
    }
    let ruleId = typeof c.id === 'string' ? c.id.trim() : '';
    if (!ruleId) {
      skip('', 'no id');
      continue;
    }
    // Ids that differ only in case name the same rule: two of them can't be
    // told apart in a report, and IMG-ALT-PRESENT is most likely meant as
    // img-alt-present. A custom rule spelt like a built-in in another case
    // overrides it, under the built-in's id, and is said so.
    const sameId = (a, b) =>
      typeof b === 'string' &&
      a.replace(/[A-Z]/g, (c) => c.toLowerCase()) === b.replace(/[A-Z]/g, (c) => c.toLowerCase());
    const earlier = [...defs.keys()].find((k) => sameId(ruleId, k));
    // A second rule with the same id would silently replace the first; a
    // composite's id would put one id in both checksResults and
    // rulesResults.
    if (earlier) {
      skip(
        ruleId,
        earlier === ruleId
          ? 'another custom rule already has this id'
          : 'another custom rule already has this id, as "' + earlier + '"'
      );
      continue;
    }
    if (
      Array.isArray(COMPOSITE_RULES) &&
      COMPOSITE_RULES.some((x) => x && typeof x === 'object' && sameId(ruleId, x.id))
    ) {
      skip(ruleId, "the id is a composite rule's");
      continue;
    }
    // An invalid custom rule is skipped, not a crash.
    const runFn = reviveRuleFn(c.runInPage);
    if (typeof runFn !== 'function') {
      skip(
        ruleId,
        typeof c.runInPage === 'string'
          ? evalBlocked
            ? "runInPage source could not be turned back into a function: the page's Content Security Policy does not allow evaluating source ('unsafe-eval'). Pass runInPage as a function where it can be, or allow 'unsafe-eval'"
            : 'runInPage source could not be turned back into a function'
          : 'runInPage is not a function'
      );
      continue;
    }

    // An applicability that was given but can't be used would otherwise make
    // the rule apply everywhere: the rule is skipped, as for runInPage.
    const applicabilityFn = reviveRuleFn(c.applicability);
    const hasApplicability =
      c.applicability != null && !(typeof c.applicability === 'string' && !c.applicability.trim());
    if (hasApplicability && typeof applicabilityFn !== 'function') {
      skip(
        ruleId,
        typeof c.applicability === 'string'
          ? evalBlocked
            ? "applicability source could not be turned back into a function: the page's Content Security Policy does not allow evaluating source ('unsafe-eval'). Pass applicability as a function where it can be, or allow 'unsafe-eval'"
            : 'applicability source could not be turned back into a function'
          : 'applicability is not a function'
      );
      continue;
    }
    // A wcagSc entry that names no WCAG criterion ('9.9.9') would reach the
    // result and SARIF as a criterion; definePack refuses the pack for it,
    // and a custom rule is skipped for it, as for any other invalid meta.
    const givenSc = c.meta && typeof c.meta === 'object' ? c.meta.wcagSc : undefined;
    if (Array.isArray(givenSc)) {
      const unknownSc = givenSc.filter(
        (v) =>
          !(
            typeof v === 'string' &&
            Object.prototype.hasOwnProperty.call(WCAG_LEVELS_BY_SC, v.trim())
          )
      );
      if (unknownSc.length) {
        let named = '';
        for (const v of unknownSc) {
          let text;
          try {
            text = JSON.stringify(v);
          } catch {
            text = undefined;
          }
          named += (named ? ', ' : '') + (text === undefined ? typeof v : text);
        }
        skip(ruleId, 'invalid meta: wcagSc names no WCAG criterion: ' + named);
        continue;
      }
    }
    let normalizedMeta;
    try {
      normalizedMeta = normalizeRuleMeta(ruleId, ruleId, withWcagScMappings(c.meta), ENGINE_TAG);
    } catch (e) {
      skip(ruleId, 'invalid meta: ' + String((e && e.message) || e));
      continue;
    }

    const builtin = CHECK_DEFS.find((d) => d && sameId(ruleId, d.ruleId));
    if (builtin) {
      if (builtin.ruleId !== ruleId) {
        respelt.push({ given: ruleId, builtin: builtin.ruleId });
        ruleId = builtin.ruleId;
      }
      overriddenBuiltinIds.push(ruleId);
    }

    defs.set(ruleId, {
      ruleId,
      title: normalizedMeta.title,
      description: normalizedMeta.description,
      i18n: normalizedMeta.i18n,
      helpUrl: normalizedMeta.helpUrl,
      tags: normalizedMeta.tags,
      wcagSc: normalizedMeta.wcagSc,
      normativeMappings: normalizedMeta.normativeMappings,
      defaultSeverity: normalizedMeta.defaultSeverity,
      defaultConfidence: normalizedMeta.defaultConfidence,
      type: normalizedMeta.type,
      coverage: normalizedMeta.coverage,
      data: c.data === undefined ? null : c.data,
      ruleInterfaceVersion: normalizedMeta.ruleInterfaceVersion,
      ruleVersion: normalizedMeta.ruleVersion,
      normative: normalizedMeta.normative,
      atomic: normalizedMeta.atomic,
      deprecated: normalizedMeta.deprecated,
      deprecation: normalizedMeta.deprecation,
      category: normalizedMeta.category,
      standard: normalizedMeta.standard,
      applicability: normalizedMeta.applicability,
      expectation: normalizedMeta.expectation,
      references: normalizedMeta.references,
      requirements: normalizedMeta.requirements,
      mappings: normalizedMeta.mappings,
      margin: normalizedMeta.margin,
      severities: normalizedMeta.severities,
      // Read by selection and the rollups, never copied to a result.
      custom: true
    });
    impls[ruleId] = { run: runFn, applicability: applicabilityFn || null };
  }

  return { defs, impls, skipped, overriddenBuiltinIds, respelt };
}

// Whether a value is a Promise (or another thenable): its `then` is a
// function of its own or of its class, not one a page put on
// Object.prototype, which would make every plain object look like one.
function isThenable(value) {
  if (!value || (typeof value !== 'object' && typeof value !== 'function')) return false;
  const then = value.then;
  return typeof then === 'function' && then !== Object.prototype.then;
}

// The engine runs on the page's own JavaScript built-ins. A page that has
// broken one it relies on (Array.prototype.filter returning its input, a
// Map that doesn't keep what it is given) would give a result that reads
// well and is wrong, an empty one even; so the scan stops instead, with a
// coded error naming each. Core's own code makes arrays with spread, not
// Array.from, which old libraries replace with one that drops Sets, Map
// iterators and the mapping function; assertArrayFromFor checks Array.from
// for the rules of a pack or caller that use it.
function assertPageBuiltins() {
  // The check itself runs on the built-ins it checks: one broken so badly
  // that the check throws outside a probe (a throwing RegExp constructor,
  // a getter on Object.prototype) stops the scan with the same code, not
  // the page's own error.
  let ours = null;
  try {
    // Recorded by index and joined by hand, as push or join may be what is
    // broken.
    const broken = [];
    const check = (name, works) => {
      let ok;
      try {
        ok = !!works();
      } catch {
        ok = false;
      }
      if (!ok) broken[broken.length] = name;
    };
    check('Array.prototype.filter', () => [1, 2, 3].filter((x) => x > 1).length === 2);
    check('Array.prototype.map', () => [1, 2].map((x) => x * 2)[1] === 4);
    check('Array.prototype.push', () => {
      const a = [];
      a.push(1);
      return a.length === 1 && a[0] === 1;
    });
    check('Array.prototype.includes', () => [1, 2].includes(2) && ![1, 2].includes(3));
    check('Array iteration', () => {
      let sum = 0;
      for (const x of [1, 2]) sum += x;
      return sum === 3;
    });
    check('Set iteration', () => [...new Set([1, 2])].length === 2);
    check('Map iteration', () => {
      const [entry] = [...new Map([['a', 1]])];
      return entry[0] === 'a' && entry[1] === 1 && [...new Map([['a', 1]]).values()][0] === 1;
    });
    // Built at run time: a bundle loaded without its charset would read the
    // character in a literal as several.
    check('String iteration', () => [...('a' + String.fromCodePoint(0x1f600))].length === 2);
    check('NodeList iteration', () => {
      if (typeof Node === 'undefined' || typeof document === 'undefined' || !document) return true;
      // Read from Node.prototype: a named element could stand in for
      // document.childNodes.
      const nodes = Object.getOwnPropertyDescriptor(Node.prototype, 'childNodes').get.call(
        document
      );
      return [...nodes].length === nodes.length;
    });
    check('Map', () => {
      const m = new Map();
      m.set('a', 1);
      return m.get('a') === 1 && m.has('a') && m.size === 1;
    });
    check('Set', () => {
      const s = new Set();
      s.add(1);
      return s.has(1) && s.size === 1;
    });
    check('WeakMap', () => {
      const k = {};
      const m = new WeakMap();
      m.set(k, 1);
      return m.get(k) === 1;
    });
    check('Object.keys', () => Object.keys({ a: 1, b: 2 }).join() === 'a,b');
    check('Object.assign', () => Object.assign({}, { a: 1 }).a === 1);
    check('JSON.stringify', () => JSON.stringify({ a: [1, 'b'] }) === '{"a":[1,"b"]}');
    check('RegExp.prototype.exec', () => {
      const m = /b(c)/.exec('abc');
      return !!m && m.index === 1 && m[1] === 'c';
    });
    check('String.prototype.trim', () => '  a '.trim() === 'a');
    check('String.prototype.toLowerCase', () => 'AbC'.toLowerCase() === 'abc');
    check('String.prototype.startsWith', () => 'abc'.startsWith('b', 1) && !'abc'.startsWith('b'));
    check('Number.isFinite', () => Number.isFinite(1) && !Number.isFinite(Infinity));
    // Each of these, replaced, changed what rules report without a word
    // (round 8, PK-6 and RO-5): a probe of what each one does.
    check('Array.isArray', () => Array.isArray([]) && !Array.isArray({ length: 0 }));
    check('Array.prototype.slice', () => {
      const a = [1, 2, 3].slice(1);
      return a.length === 2 && a[0] === 2 && a[1] === 3;
    });
    check('Array.prototype.concat', () => {
      const a = [1].concat([2], 3);
      return a.length === 3 && a[1] === 2 && a[2] === 3;
    });
    check('Array.prototype.forEach', () => {
      let sum = 0;
      [1, 2].forEach((x) => {
        sum += x;
      });
      return sum === 3;
    });
    check(
      'Array.prototype.some',
      () => [1, 2].some((x) => x === 2) && ![1, 2].some((x) => x === 3)
    );
    check('Array.prototype.every', () => [1, 2].every((x) => x > 0) && ![1, 2].every((x) => x > 1));
    check('Array.prototype.find', () => [1, 2, 3].find((x) => x > 1) === 2);
    check('Array.prototype.findIndex', () => [1, 2, 3].findIndex((x) => x > 1) === 1);
    check('Array.prototype.reduce', () => [1, 2, 3].reduce((a, b) => a + b, 0) === 6);
    check(
      'Object.prototype.hasOwnProperty',
      // eslint-disable-next-line no-prototype-builtins -- the check is of the method itself
      () => ({ a: 1 }).hasOwnProperty('a') && !{}.hasOwnProperty('a')
    );
    check('String.prototype.split', () => {
      const parts = 'a,b'.split(',');
      return parts.length === 2 && parts[1] === 'b';
    });
    check(
      'String.prototype.replace',
      () => 'abc'.replace('b', 'x') === 'axc' && 'aba'.replace(/a/g, 'c') === 'cbc'
    );
    check('RegExp.prototype.test', () => /b/.test('abc') && !/d/.test('abc'));
    check('RegExp', () => new RegExp('b+', 'g').exec('abbc')[0] === 'bb');
    check('Math.round', () => Math.round(1.5) === 2 && Math.round(-0.4) === 0);
    check('Math.abs', () => Math.abs(-2) === 2);
    // With more than two arguments too: a replacement that reads only two
    // gave the wrong extreme of a list (round 9, R9-10).
    check('Math.max', () => Math.max(1, 3) === 3 && Math.max(1, 3, 5) === 5);
    check('Math.min', () => Math.min(1, 3) === 1 && Math.min(5, 3, 1) === 1);
    check('parseFloat', () => parseFloat('1.5px') === 1.5 && Number.parseFloat('2.5') === 2.5);
    // Each of these, replaced, changed what rules report without a word
    // (round 9, R9-10). A shift or pop that takes nothing out hung the scan
    // in a loop that empties a list, so they are checked before it starts.
    check(
      'String.prototype.indexOf',
      () => 'abcb'.indexOf('b') === 1 && 'abcb'.indexOf('b', 2) === 3 && 'abc'.indexOf('d') === -1
    );
    check('String.prototype.includes', () => 'abc'.includes('b') && !'abc'.includes('d'));
    check('String.prototype.slice', () => 'abcd'.slice(1, 3) === 'bc' && 'abc'.slice(-1) === 'c');
    check('String.prototype.charAt', () => 'abc'.charAt(1) === 'b');
    check('String.prototype.match', () => {
      const m = 'a1b2'.match(/\d/g);
      return !!m && m.length === 2 && m[1] === '2' && 'abc'.match(/c/).index === 2;
    });
    check('RegExp.prototype[Symbol.match]', () => {
      const m = /b/[Symbol.match]('abc');
      return !!m && m[0] === 'b';
    });
    check('RegExp.prototype[Symbol.split]', () => {
      const parts = /\d/[Symbol.split]('a1b2c');
      return parts.length === 3 && parts[2] === 'c';
    });
    check('Array.prototype.join', () => [1, 2].join('-') === '1-2' && [1, 2].join() === '1,2');
    check('Array.prototype.sort', () => {
      const a = [3, 1, 2].sort();
      const b = [1, 3, 2].sort((x, y) => y - x);
      return a[0] === 1 && a[2] === 3 && b[0] === 3 && b[2] === 1;
    });
    check('Array.prototype.shift', () => {
      const a = [1, 2];
      return a.shift() === 1 && a.length === 1 && a[0] === 2;
    });
    check('Array.prototype.pop', () => {
      const a = [1, 2];
      return a.pop() === 2 && a.length === 1;
    });
    check('Set.prototype.delete', () => {
      const s = new Set([1]);
      return s.delete(1) === true && !s.has(1) && s.size === 0;
    });
    check('WeakMap.prototype.has', () => {
      const k = {};
      const m = new WeakMap();
      m.set(k, 1);
      return m.has(k) && !m.has({});
    });
    check('parseInt', () => parseInt('12px', 10) === 12 && Number.parseInt('7') === 7);
    check('Math.floor', () => Math.floor(1.7) === 1 && Math.floor(-1.2) === -2);
    check('Math.pow', () => Math.pow(2, 10) === 1024);
    check('URL', () => new URL('b#c', 'https://a.test/x/').href === 'https://a.test/x/b#c');
    check('NodeFilter', () => {
      if (typeof NodeFilter === 'undefined') return true;
      return (
        NodeFilter.SHOW_ELEMENT === 1 &&
        NodeFilter.SHOW_TEXT === 4 &&
        NodeFilter.FILTER_ACCEPT === 1 &&
        NodeFilter.FILTER_REJECT === 2 &&
        NodeFilter.FILTER_SKIP === 3
      );
    });
    // A getter a page puts on Object.prototype is read for every key a plain
    // object lacks: one that throws, or answers, changes what the engine
    // reads of its own objects (result.type, options.contrast). A method put
    // there (then, as a library may) is not read as a value, and is allowed.
    const protoNames = Object.getOwnPropertyNames(Object.prototype);
    for (let i = 0; i < protoNames.length; i++) {
      const name = protoNames[i];
      if (name === '__proto__') continue;
      const d = Object.getOwnPropertyDescriptor(Object.prototype, name);
      if (!d || typeof d.get !== 'function') continue;
      check('Object.prototype.' + name, () => d.get.call({}) === undefined);
    }
    if (!broken.length) return;
    let names = '';
    for (let i = 0; i < broken.length; i++) names += (i ? ', ' : '') + broken[i];
    const err = new Error(
      'The page has changed JavaScript built-ins the engine relies on (' +
        names +
        "), so a scan of it can't be trusted. Scan it before its scripts change them."
    );
    err.code = 'PAGE_BUILTINS_BROKEN';
    err.broken = broken;
    ours = err;
    throw err;
  } catch (e) {
    if (e === ours) throw e;
    const err = new Error(
      "The page has changed JavaScript built-ins the engine relies on, so a scan of it can't be trusted. Scan it before its scripts change them."
    );
    err.code = 'PAGE_BUILTINS_BROKEN';
    err.broken = [];
    throw err;
  }
}

// Whether Array.from works as the language defines it, for the rules of a
// pack or caller that use it: on a page whose scripts replaced it (Prototype
// gives an empty list for a Set or a Map iterator and ignores the mapping
// function; others wrap anything that is not an array in one), such a rule
// would give a result that reads well and is wrong, so the scan stops, as
// for any other broken built-in. Core's own rules don't use it, and a scan
// that runs no rule using it goes ahead. fns: the rules' functions.
function assertArrayFromFor(fns) {
  let works;
  /* eslint-disable no-restricted-properties -- the check is of Array.from itself */
  try {
    const mapped = Array.from(new Set([1, 2]), (x) => x * 2);
    works =
      mapped.length === 2 &&
      mapped[1] === 4 &&
      Array.from(new Map([['a', 1]]).values())[0] === 1 &&
      Array.from('a' + String.fromCodePoint(0x1f600)).length === 2 &&
      Array.from({ length: 1, 0: 'a' })[0] === 'a';
  } catch {
    works = false;
  }
  /* eslint-enable no-restricted-properties */
  if (works) return;
  const toSource = Function.prototype.toString;
  for (let i = 0; i < fns.length; i++) {
    let source;
    try {
      source = typeof fns[i] === 'function' ? toSource.call(fns[i]) : '';
    } catch {
      source = '';
    }
    if (source.indexOf('Array.from') === -1) continue;
    const err = new Error(
      'The page has changed JavaScript built-ins the engine relies on (Array.from), ' +
        "so a scan of it can't be trusted. Scan it before its scripts change them."
    );
    err.code = 'PAGE_BUILTINS_BROKEN';
    err.broken = ['Array.from'];
    throw err;
  }
}

function runCore(
  pageUrl,
  contextSelector,
  engineOptions,
  runOnly,
  CHECK_DEFS,
  RULE_IMPLS,
  ENGINE_TAG,
  SCHEMA_VERSION,
  COMPOSITE_RULES
) {
  // Plain reads unless this page has an element named after a DOM property,
  // which could override what the engine reads (src/core/safe-dom.js).
  const restoreDomProtection = createSafeDom().protectFor(
    typeof document !== 'undefined' ? document : null
  );
  // The scan's normalized selections (selectionOf), kept for its length.
  const outerSelections = ownKeyOf(selectionOf, 'scanMemo');
  setOwnKey(selectionOf, 'scanMemo', new WeakMap());
  try {
    // Shadow trees as the scan reads them: on unless includeShadowDom is off.
    const shadowDom = !(
      engineOptions &&
      typeof engineOptions === 'object' &&
      switchOf(engineOptions.includeShadowDom) === false
    );
    const settled = settleAnimations(typeof document !== 'undefined' ? document : null, shadowDom);
    // The animations as they were before settling, for helpers.animationsAtScanStart.
    setOwnKey(settleAnimations, 'atScanStart', settled.running);
    // Under forced colors, the page's own colors, which the rules measure.
    const colorsHeld = holdPageColors(typeof document !== 'undefined' ? document : null);
    // Content content-visibility: auto skips, laid out as a reader sees it.
    const laidOut = layOutSkippedContent(typeof document !== 'undefined' ? document : null);
    // For helpers.paintContainedByContentVisibility.
    setOwnKey(layOutSkippedContent, 'paintContained', laidOut.paintContained);
    try {
      const result = runCoreSettled(
        pageUrl,
        contextSelector,
        engineOptions,
        runOnly,
        CHECK_DEFS,
        RULE_IMPLS,
        ENGINE_TAG,
        SCHEMA_VERSION,
        COMPOSITE_RULES
      );
      try {
        const env = result && result.engine && result.engine.environment;
        if (env && env.layout) {
          env.animationsSettled = settled.count;
          if (laidOut.count) env.contentVisibilitySkipped = laidOut.count;
        }
      } catch {}
      return result;
    } finally {
      laidOut.restore();
      setOwnKey(layOutSkippedContent, 'paintContained', null);
      colorsHeld.restore();
      settled.restore();
      setOwnKey(settleAnimations, 'atScanStart', []);
    }
  } finally {
    setOwnKey(selectionOf, 'scanMemo', outerSelections);
    restoreDomProtection();
    // The run's element-keyed caches (set up in createDomHelpers and
    // createContrastHelpers) go with it: left on the window, they kept every
    // scanned element, and the strings read from it, alive until the next
    // scan, even after the page removed them.
    try {
      const dom = createSafeDom();
      const w =
        typeof window !== 'undefined'
          ? window
          : typeof document !== 'undefined' && document
            ? dom.defaultView(document)
            : null;
      // The contrast helpers' blank frames, kept for the run
      // (__openProbeFrame), go with it.
      const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k) && o[k];
      const shared = own(w, '__a11ycoreSharedCache');
      const frames = own(own(shared, 'contrast'), 'probeFrames');
      if (Array.isArray(frames)) {
        for (const entry of frames) {
          try {
            const parent = entry && entry.holder ? dom.parentNode(entry.holder) : null;
            if (parent) dom.removeChild(parent, entry.holder);
          } catch {}
        }
      }
      if (shared) delete w.__a11ycoreSharedCache;
    } catch {}
  }
}

function runCoreSettled(
  pageUrl,
  contextSelector,
  engineOptions,
  runOnly,
  CHECK_DEFS,
  RULE_IMPLS,
  ENGINE_TAG,
  SCHEMA_VERSION,
  COMPOSITE_RULES
) {
  const dom = createSafeDom();
  // The options' own keys only, with no prototype, so a value a page's
  // script put on Object.prototype is never read as an option (ownOptions).
  engineOptions = ownOptions(engineOptions);
  // engineOptions.timeBudgetMs: once the scan has spent this long, it starts
  // no more rules, and lists those it didn't start (notRun). Read only when
  // it is a number above 0; enforceEngineOptions says anything else.
  const scanStartMs = nowMs();
  const timeBudgetMs =
    engineOptions &&
    typeof engineOptions === 'object' &&
    typeof engineOptions.timeBudgetMs === 'number' &&
    Number.isFinite(engineOptions.timeBudgetMs) &&
    engineOptions.timeBudgetMs > 0
      ? engineOptions.timeBudgetMs
      : null;
  // A scan of several profiles whose budget ran out before this profile's
  // scan started asks it to start no rule, so it lists its selection in
  // notRun (runProfilesUncapped), as a cross-frame scan does of a frame it
  // reached with none left (frame-scan.js). Set by the engine only, not
  // enumerable.
  const budgetSpent = !!(
    engineOptions &&
    typeof engineOptions === 'object' &&
    Object.prototype.hasOwnProperty.call(engineOptions, '__budgetSpent') &&
    engineOptions.__budgetSpent === true &&
    !Object.prototype.propertyIsEnumerable.call(engineOptions, '__budgetSpent')
  );
  const notRunRules = [];
  // Unknown or invalid options: an error under strictOptions, and a warning
  // for a key that looks like a typo of a known one.
  enforceEngineOptions(engineOptions);
  // engineOptions.packs run on an engine prepared with them (src/pack.js),
  // which runDomRulesInPage in Node uses, or on the catalog of packs
  // registered in the page, which runa11yCoreInPage uses when they are
  // named. A runner reaching here with packs has only the catalog it was
  // built with: an error under strictOptions, and a warning otherwise, so the
  // packs are never dropped unnoticed.
  if (engineOptions && Array.isArray(engineOptions.packs) && engineOptions.packs.length) {
    const message =
      'engineOptions.packs: this runner has only the rules it was built with; ' +
      'run packs through runDomRulesInPage in Node, or register them in the page ' +
      '(packScript in @surea11y/core/pack) and name them as name@version';
    if (strictOf(engineOptions)) {
      const err = new Error(message + '. (strictOptions)');
      err.code = 'INVALID_ENGINE_OPTIONS';
      throw err;
    }
    try {
      console.warn('[surea11y] ' + message + '; ignored.');
    } catch {}
  }
  // Normalize contrast options without mutating caller-provided engineOptions.
  function __normalizeContrastOptions(engineOptions2) {
    const eo =
      engineOptions2 && typeof engineOptions2 === 'object' ? engineOptions2 : Object.create(null);
    const c = eo.contrast && typeof eo.contrast === 'object' ? eo.contrast : Object.create(null);
    const mode = c.mode === 'auditorAssist' ? 'auditorAssist' : 'strictConformance';
    const rootCanvasFallback =
      typeof c.rootCanvasFallback === 'string' && c.rootCanvasFallback.trim()
        ? c.rootCanvasFallback.trim()
        : '#ffffff';
    // Set below, once the color is known to be usable. With no prototype,
    // as the options it comes from.
    return Object.assign(Object.create(null), {
      mode,
      rootCanvasFallback,
      rootCanvasFallbackSet: false
    });
  }

  // Whether the caller gave contrast.rootCanvasFallback, rather than the
  // engine filling in white. An echoed result's options passed back say
  // rootCanvasFallbackSet: false for a white the engine filled in.
  function __canvasGiven(engineOptions2) {
    const c =
      engineOptions2 && typeof engineOptions2 === 'object' && engineOptions2.contrast
        ? engineOptions2.contrast
        : null;
    return (
      !!c &&
      typeof c === 'object' &&
      typeof c.rootCanvasFallback === 'string' &&
      !!c.rootCanvasFallback.trim() &&
      switchOf(c.rootCanvasFallbackSet) !== false
    );
  }

  const engineOptionsResolved = Object.assign(
    Object.create(null),
    engineOptions && typeof engineOptions === 'object' ? engineOptions : null,
    { contrast: __normalizeContrastOptions(engineOptions) }
  );

  const policy = resolvePolicy(POLICY_CONTRACTS, engineOptionsResolved, strictOf(engineOptions));

  // contextSelector accepts a single selector string (which may itself be a
  // comma-separated selector list -- ordinary CSS union semantics) OR an
  // array of selector strings for scanning multiple, possibly disjoint
  // regions in one run. Both forms resolve via querySelectorAll, not
  // querySelector, so "matches this selector" means all matches, not just
  // the first. Shared with frame-scan.js (same resolution used to discover
  // which child <iframe>/<frame> elements fall within the same scan scope).
  // An unparseable selector throws here, before any rule runs.
  const { ctxSelector, roots, unmatchedSelectors } = resolveContextRoots(document, contextSelector);
  // An empty selector or list ('', [], ['  ']) names no scope, so the whole
  // page is scanned, as with null; it may be a list built empty by mistake,
  // which a caller would read as "nothing to scan". Said so, and thrown
  // under strictOptions.
  if (contextSelector != null && !ctxSelector) {
    const message =
      'contextSelector: ' +
      (Array.isArray(contextSelector) ? 'an empty list' : 'an empty selector') +
      ' names no part of the page; pass null to scan the whole page, or a selector';
    if (strictOf(engineOptions)) {
      const err = new Error(message + '. (strictOptions)');
      err.code = 'INVALID_CONTEXT_SELECTOR';
      throw err;
    }
    try {
      console.warn('[surea11y] ' + message + '; the whole page was scanned.');
    } catch {}
  }
  // Reported on the result whenever a selector was given, so a caller can
  // tell a scope that matched nothing (every rule notApplicable) from a clean
  // scan of what it asked for.
  const contextMatch = ctxSelector
    ? { elementCount: roots.length, unmatchedSelectors: unmatchedSelectors.slice() }
    : null;
  const scopeIsEmpty = !!contextMatch && contextMatch.elementCount === 0;
  if (scopeIsEmpty) {
    try {
      console.warn(
        '[surea11y] contextSelector matched no element (' +
          unmatchedSelectors.map((s) => '"' + s + '"').join(', ') +
          '); nothing was scanned and every rule reports notApplicable.'
      );
    } catch {}
  }

  // Default on: opt OUT with `includeShadowDom: false`, not opt in.
  const includeShadowDom = !(
    engineOptionsResolved && switchOf(engineOptionsResolved.includeShadowDom) === false
  );
  // Default off: hidden/collapsed content is excluded from rule evaluation
  // unless the caller explicitly opts in.
  const includeHiddenElements = !!(
    engineOptionsResolved && switchOf(engineOptionsResolved.includeHiddenElements) === true
  );
  const excludeSelectors = normalizeSelectorList(
    engineOptionsResolved && engineOptionsResolved.excludeSelectors
  );
  // Under strictOptions, a selector that isn't valid CSS, which would
  // exclude nothing, is refused before anything runs: globally and for each
  // rule (engineOptions.rules[id].excludeSelectors). Otherwise it is warned
  // about where it is used, and the other selectors still apply.
  if (strictOf(engineOptionsResolved)) {
    const probe = dom.get(document, 'documentElement');
    const message = invalidExcludeSelectorsMessage(
      invalidExcludeSelectors(engineOptionsResolved, (sel) => {
        if (probe) dom.matches(probe, sel);
      })
    );
    if (message) {
      const err = new Error(message + '. (strictOptions)');
      err.code = 'INVALID_ENGINE_OPTIONS';
      throw err;
    }
  }
  // Default off: explicit opt-in for "this scan target was never meant to
  // represent a real page" -- see helpers.isWholeDocumentScope().
  const fragment = !!(engineOptionsResolved && switchOf(engineOptionsResolved.fragment) === true);

  // An option of the wrong type is ignored, and said so: read as if it
  // were missing, it would change the result without a word.
  function warnIgnoredOption(name, value, expected, fallback) {
    try {
      console.warn(
        '[surea11y] ' +
          name +
          ': ignoring ' +
          describeOptionValue(value) +
          '; ' +
          expected +
          '. ' +
          fallback
      );
    } catch {}
  }

  if (pageUrl != null && typeof pageUrl !== 'string') {
    warnIgnoredOption('pageUrl', pageUrl, 'pass a string', "The result's url is the document's.");
  }
  const url =
    (typeof pageUrl === 'string' && pageUrl) ||
    (document.location && document.location.href) ||
    null;
  const title = dom.get(document, 'title') || null;
  // Deterministic timestamp: only use host-provided value (no time-based logic).
  const rawTimestamp = engineOptionsResolved && engineOptionsResolved.timestamp;
  if (rawTimestamp != null && typeof rawTimestamp !== 'string') {
    warnIgnoredOption(
      'engineOptions.timestamp',
      rawTimestamp,
      'pass a string, such as new Date().toISOString()',
      "The result's timestamp is null."
    );
  }
  // Text that isn't an ISO 8601 date and time ('yesterday') is dropped, and
  // said so; strictOptions refused it already (engineOptionSpec).
  const givenTimestamp =
    typeof rawTimestamp === 'string' && rawTimestamp.trim() ? rawTimestamp.trim() : null;
  if (givenTimestamp && !isIsoDateTime(givenTimestamp)) {
    warnIgnoredOption(
      'engineOptions.timestamp',
      rawTimestamp,
      'pass an ISO 8601 date and time, such as new Date().toISOString()',
      "The result's timestamp is null."
    );
  }
  const timestamp = givenTimestamp && isIsoDateTime(givenTimestamp) ? givenTimestamp : null;

  // Read before any rule runs: some change the page while they measure it.
  const environment = readRenderingEnvironment(dom.defaultView(document) || window, document);

  // createDomHelpers()/createContrastHelpers() persist their element-keyed
  // caches (outerHtmlCache, selectorCache, etc.) on window.__a11ycoreSharedCache
  // so multiple helper instances created *within this run* can share them
  // deterministically. But a window/document is frequently reused across
  // SEPARATE runs -- e.g. Jest's jsdom environment creates one window per
  // test file, and mutating document.body between it() blocks is standard.
  // Those caches are keyed by element reference, not content, so a run that
  // reuses an already-cached element (document.body never changes identity)
  // would otherwise read stale data cached by an earlier, unrelated run on
  // the same window. Clearing at the start of every run keeps sharing scoped
  // to "this run" as intended, without leaking across runs.
  try {
    if (window && Object.prototype.hasOwnProperty.call(window, '__a11ycoreSharedCache')) {
      // The window's own key: set as it is, never through Object.prototype.
      window.__a11ycoreSharedCache = Object.create(null);
    }
  } catch {}

  const sharedHelpers = createDomHelpers({
    document,
    window,
    root: roots,
    includeShadowDom,
    includeHiddenElements,
    excludeSelectors,
    fragment,
    embeddedAriaHidden: !!(
      engineOptionsResolved && engineOptionsResolved.embeddedAriaHidden === true
    ),
    embeddedInert: !!(engineOptionsResolved && engineOptionsResolved.embeddedInert === true),
    assumeModal: !!(engineOptionsResolved && switchOf(engineOptionsResolved.assumeModal) === true),
    topLevelDocument:
      engineOptionsResolved && typeof engineOptionsResolved.topLevelDocument === 'boolean'
        ? engineOptionsResolved.topLevelDocument
        : null,
    styleSheetTexts: engineOptionsResolved && engineOptionsResolved.styleSheetTexts,
    // Optional perf counters (bench/debug only). Deterministic and per-run.
    perfStats: !!(engineOptionsResolved && switchOf(engineOptionsResolved.perfStats) === true)
  });
  // The animations running when the scan started, before they were settled:
  // [] where there are none or no getAnimations (jsdom).
  {
    const startedWith = Array.isArray(ownKeyOf(settleAnimations, 'atScanStart'))
      ? settleAnimations.atScanStart
      : [];
    setOwnKey(sharedHelpers, 'animationsAtScanStart', () => startedWith.map((a) => ({ ...a })));
  }
  // The elements whose box clips its content only for content-visibility:
  // auto, as the scan lays them out (layOutSkippedContent).
  {
    const paintContained =
      ownKeyOf(layOutSkippedContent, 'paintContained') instanceof Set
        ? layOutSkippedContent.paintContained
        : new Set();
    setOwnKey(sharedHelpers, 'paintContainedByContentVisibility', (el) => paintContained.has(el));
  }

  // contrast.rootCanvasFallback is the color behind a page that paints
  // none: an opaque color. Another value (one no color, or a transparent
  // one, which can't be a canvas) is measured as white, as the default, and
  // the result echoes white; it is said, and thrown under strictOptions.
  {
    const given = engineOptionsResolved.contrast.rootCanvasFallback;
    const parse = sharedHelpers.contrast && sharedHelpers.contrast.parseCssColorToRgba;
    const computeColor = (text) => {
      const probe = dom.createElement(document, 'span');
      probe.style.color = text;
      // A value the platform rejects leaves the property unset, and the
      // probe would report the color it inherits.
      if (!probe.style.color) return '';
      dom.appendChild(dom.documentElement(document), probe);
      const computed = dom.defaultView(document).getComputedStyle(probe).color;
      dom.removeChild(dom.documentElement(document), probe);
      // A page that computes nothing (a closed window) can't tell.
      return computed || null;
    };
    if (!rootCanvasFallbackIsOpaque(given, parse, computeColor)) {
      const message = rootCanvasFallbackMessage(given);
      if (strictOf(engineOptionsResolved)) {
        const err = new Error(message + '. (strictOptions)');
        err.code = 'INVALID_ENGINE_OPTIONS';
        throw err;
      }
      try {
        console.warn('[surea11y] ' + message + '; white is used.');
      } catch {}
      engineOptionsResolved.contrast.rootCanvasFallback = '#ffffff';
    } else if (__canvasGiven(engineOptions)) {
      // A canvas the caller named, white included, which a rule may decide
      // by where it would only lean on the default; the result echoes it.
      engineOptionsResolved.contrast.rootCanvasFallbackSet = true;
      // The contrast rules measure text on it in place of the page's own
      // canvas (contrast-helpers, __canvasFor).
      try {
        if (sharedHelpers.contrast && typeof sharedHelpers.contrast.useNamedCanvas === 'function')
          sharedHelpers.contrast.useNamedCanvas(given);
      } catch {}
    }
  }

  const profileRules = !!(
    engineOptionsResolved && switchOf(engineOptionsResolved.profileRules) === true
  );
  const ruleTimings = profileRules ? Object.create(null) : null;

  function nowMs() {
    // performance.now() if available, else Date.now()
    try {
      if (
        typeof performance !== 'undefined' &&
        performance &&
        typeof performance.now === 'function'
      ) {
        return performance.now();
      }
    } catch {}
    return Date.now();
  }

  // =========================
  // Probes (optional evidence fed by the host app)
  // Keep deterministic + serializable + no-throws.
  // =========================
  function sanitizeProbeValue(v, depth) {
    // depth-bounded, JSON-safe sanitizer
    if (depth <= 0) return null;
    if (v == null) return null;

    const t = typeof v;
    if (t === 'string') return v.length > 2000 ? v.slice(0, 2000) : v;
    if (t === 'number') return Number.isFinite(v) ? v : null;
    if (t === 'boolean') return v;
    if (t === 'function') return null;

    if (Array.isArray(v)) {
      // cap arrays to avoid huge payloads
      const out = [];
      const n = Math.min(v.length, 200);
      for (let i = 0; i < n; i++) out.push(sanitizeProbeValue(v[i], depth - 1));
      return out;
    }

    if (t === 'object') {
      // Filled with no prototype, so no key is refused by a read-only value
      // on Object.prototype; handed back plain.
      const out = Object.create(null);
      const keys = Object.keys(v).sort();
      // cap object keys
      const n = Math.min(keys.length, 50);
      for (let i = 0; i < n; i++) {
        const k = keys[i];
        // only allow string keys
        if (typeof k !== 'string') continue;
        out[k] = sanitizeProbeValue(v[k], depth - 1);
      }
      return { ...out };
    }

    return null;
  }

  let probes;
  try {
    // JSON-safe data only, as enforceEngineOptions says (round 12, A12-13).
    const rawProbes =
      engineOptionsResolved &&
      typeof engineOptionsResolved.probes === 'object' &&
      engineOptionSpec().probes.test(engineOptionsResolved.probes)
        ? engineOptionsResolved.probes
        : null;
    probes = rawProbes ? sanitizeProbeValue(rawProbes, 6) : null;
    if (!probes || typeof probes !== 'object' || Array.isArray(probes)) probes = null;
  } catch {
    probes = null;
  }

  // =========================
  // Runtime custom rules (engineOptions.customRules)
  // =========================
  // Same module shape as an internal rule file: { id, meta, runInPage, applicability?, data? }.
  // runInPage/applicability may be a real function (fine for same-realm/Node/jsdom callers)
  // or a function-source string (required for cross-realm callers, e.g. a Playwright
  // page.evaluate(runa11yCoreInPage, { engineOptions }) call -- engineOptions crosses a
  // structured-clone/JSON boundary there, so a live Function reference can't survive it,
  // but a string can). Reconstructed via `new Function`, matching exactly how build-core.js
  // already embeds each built-in rule's own runInPage source into the in-page runner.
  // Scan-scoped only (not added to the static CHECK_DEFS/getRulesCatalog()
  // catalog) -- matches surea11y's "fresh engineOptions per call, no
  // mutable global config" design (see ROADMAP.md).
  let effectiveCheckDefs = CHECK_DEFS;
  let effectiveRuleImpls = RULE_IMPLS;
  // Custom rules that were not run, and why: { id, reason }.
  const skippedCustomRules = [];
  const customRuleIds = new Set();
  const resolvedCustom = resolveCustomRules(
    engineOptionsResolved.customRules,
    CHECK_DEFS,
    COMPOSITE_RULES,
    ENGINE_TAG
  );
  for (const skipped of resolvedCustom.skipped) {
    skippedCustomRules.push(skipped);
    try {
      console.warn(
        '[surea11y] customRules: skipped ' +
          (skipped.id ? 'rule "' + skipped.id + '"' : 'a rule') +
          ' (' +
          skipped.reason +
          '); the rest of the scan runs as usual.'
      );
    } catch {}
  }
  const overriddenBuiltinIds = resolvedCustom.overriddenBuiltinIds;
  for (const id of resolvedCustom.defs.keys()) customRuleIds.add(id);
  if (resolvedCustom.defs.size) {
    effectiveCheckDefs = CHECK_DEFS.filter((d) => !resolvedCustom.defs.has(d.ruleId)).concat([
      ...resolvedCustom.defs.values()
    ]);
    effectiveRuleImpls = { ...RULE_IMPLS, ...resolvedCustom.impls };
  }
  if (overriddenBuiltinIds.length) {
    // Overriding a built-in rule id is supported (see docs/ENGINE_OPTIONS.md),
    // but a same-named custom rule is just as likely to be an accidental
    // collision (a generic name like "region" or "tabindex" picked without
    // realizing it's already a built-in id) as a deliberate override -- so
    // surface it either way rather than silently swapping the rule out.
    try {
      console.warn(
        '[surea11y] customRules overriding built-in rule id(s) for this scan: ' +
          overriddenBuiltinIds.join(', ')
      );
    } catch {}
  }
  // An override counts toward a WCAG rollup only where it maps (#179): one
  // that maps to none of the criteria its built-in counts toward leaves
  // those rollups, and is said so.
  if (overriddenBuiltinIds.length && Array.isArray(COMPOSITE_RULES)) {
    const leftBy = new Map();
    for (const c of COMPOSITE_RULES) {
      if (!c || typeof c !== 'object' || (c.meta && c.meta.standard)) continue;
      const m = rollupMembers(c.checksIds, c.meta && c.meta.wcagSc, resolvedCustom.defs);
      for (const id of m.left) leftBy.set(id, (leftBy.get(id) || []).concat(c.id));
    }
    for (const [id, rollups] of leftBy) {
      try {
        console.warn(
          '[surea11y] customRules: "' +
            id +
            '" overrides a built-in rule but maps to none of the criteria of ' +
            rollups.join(', ') +
            ', so it no longer counts toward ' +
            (rollups.length > 1 ? 'them' : 'it') +
            '; give it meta.wcagSc to keep it there.'
        );
      } catch {}
    }
  }
  for (const r of resolvedCustom.respelt) {
    try {
      console.warn(
        '[surea11y] customRules: "' +
          r.given +
          '" differs from the built-in rule "' +
          r.builtin +
          '" only in case; it overrides it, as "' +
          r.builtin +
          '".'
      );
    } catch {}
  }

  // =========================
  // WCAG version scoping
  // =========================
  // Every WCAG version so far is additive except for one criterion: 4.1.1
  // Parsing, which 2.2 removed. A rule mapped only to a removed criterion
  // still reports something real -- a duplicate id breaks `<label for>`,
  // fragment links and getElementById whatever the standard says -- but it
  // cannot be a conformance FAILURE under a target version that no longer
  // contains the criterion. So the rule keeps running and its fail is
  // coerced to cantTell there: the finding stays visible for human review
  // instead of gating a 2.2 run, and nobody has to remember to exclude it.
  // The version is resolved by targetWcagVersionOf.
  const WCAG_REMOVED_SC_TAG = 'wcag22-removed';

  const targetWcagVersion = targetWcagVersionOf(engineOptionsResolved, runOnly);
  // The level the reported criteria are gated by: engineOptions.wcagLevel,
  // or else the one the selection gives. The result records it, so a
  // reporter gates by the level the rollups were gated by.
  const wcagLevel = targetWcagLevelOf(engineOptionsResolved, runOnly);
  warnIgnoredWcagTarget(engineOptionsResolved, () => targetWcagVersion);

  // engineOptions.profile is resolved with the rest of the selection, before
  // runCore (resolveEffectiveRunOnly in scripts/build-core.js). A profile that
  // did not take effect is not an error, matching how other option values
  // fall back, but a caller who asked for a conformance target and silently
  // got a full run would read the result wrongly, so say so.
  const appliedProfile = runOnly && typeof runOnly.profile === 'string' ? runOnly.profile : null;
  // A rule whose behaviour differs between versions of its standard reads
  // which one the run targets here (ctx.standard).
  const runStandard = profileStandardOf(appliedProfile);
  const profileNotApplied = runOnly && runOnly.profileNotApplied;
  const requestedProfile = engineOptionsResolved.profile;
  if (requestedProfile != null && typeof requestedProfile !== 'string') {
    warnIgnoredOption(
      'engineOptions.profile',
      requestedProfile,
      'name a profile with a string, such as "wcag22-aa"',
      'No profile was applied.'
    );
  } else if (profileNotApplied) {
    try {
      console.warn(
        '[surea11y] engineOptions.profile "' +
          String(engineOptionsResolved.profile) +
          '" was not applied: ' +
          (profileNotApplied === 'unknown'
            ? 'no such profile.'
            : 'an include in runOnly (wcag, tags or rule ids) or engineOptions (rules, tags or tests) selects the rules instead.')
      );
    } catch {}
  }
  // A deprecated profile of core's (section508) still runs, and says so once.
  if (typeof requestedProfile === 'string') warnDeprecatedProfile(requestedProfile);

  // engineOptions.optInRules: the opt-in rule tags unlocked for this run.
  // The result names those that added a rule the rest of the selection would
  // not have run (optInRulesRan, filled in the rule loop), so a reader knows
  // the run goes beyond the targeted standard. A WCAG profile unlocks without
  // running any, and a standard's profile runs its rules without the unlock.
  const optInUnlocked =
    runOnly && Array.isArray(runOnly.optInTags) ? runOnly.optInTags.slice() : [];
  const withoutUnlock = optInUnlocked.length ? { ...runOnly, optInTags: [] } : null;
  const optInRulesRan = new Set();
  const optInMessage = unknownOptInRulesMessage(runOnly);
  if (optInMessage) {
    const message = optInMessage;
    if (strictOf(engineOptionsResolved)) {
      const err = new Error(message + '. (strictOptions)');
      err.code = 'INVALID_ENGINE_OPTIONS';
      throw err;
    }
    try {
      console.warn('[surea11y] ' + message.replace(': ', ': ignoring ') + '.');
    } catch {}
  }

  // engineOptions.mappings: which standards besides WCAG a result's
  // normativeMappings name. The catalog carries every one of them; a scan
  // result carries only those asked for, or implied by the applied profile.
  const mappingSelection = resolveMappingSelection(engineOptionsResolved, appliedProfile);
  const mappingsMessage = unknownMappingsMessage(mappingSelection);
  if (mappingsMessage) {
    if (strictOf(engineOptionsResolved)) {
      const err = new Error(mappingsMessage + '. (strictOptions)');
      err.code = 'INVALID_ENGINE_OPTIONS';
      throw err;
    }
    try {
      console.warn('[surea11y] ' + mappingsMessage.replace(': ', ': ignoring ') + '.');
    } catch {}
  }
  warnDeprecatedStandards(mappingSelection.tokens);

  // W3C's 2023 errata to WCAG 2.0 and 2.1 count 4.1.1 as always satisfied
  // for content in HTML or XML, so a 2.0 or 2.1 target is treated as 2.2 is.
  // A profile whose standard keeps the criterion's text (keepsParsing in the
  // registry: EN 301 549 V3.2.1) keeps the fail.
  function removesParsing() {
    if (targetWcagVersion === '2.2') return 'removed';
    const keeps = (CATALOG && CATALOG.profileKeepsParsing) || [];
    return appliedProfile && keeps.includes(appliedProfile) ? null : 'errata';
  }

  // The WCAG criteria a rule names: its wcagSc, and the requirements of its
  // WCAG normativeMappings.
  function wcagCriteriaOfDef(def) {
    const out = [];
    if (!def || typeof def !== 'object') return out;
    const add = (sc) => {
      const text = typeof sc === 'string' ? sc.trim() : '';
      if (text && !out.includes(text)) out.push(text);
    };
    if (Array.isArray(def.wcagSc)) def.wcagSc.forEach(add);
    const maps = Array.isArray(def.normativeMappings)
      ? def.normativeMappings
      : def.meta && Array.isArray(def.meta.normativeMappings)
        ? def.meta.normativeMappings
        : [];
    for (const m of maps) {
      if (m && typeof m === 'object' && String(m.standard).trim().toUpperCase() === 'WCAG')
        add(m.requirement);
    }
    return out;
  }

  // A criterion an earlier WCAG version has and 2.2 removed (4.1.1 Parsing).
  function isRemovedWcagSc(sc) {
    const levels = Object.prototype.hasOwnProperty.call(WCAG_LEVELS_BY_SC, sc)
      ? WCAG_LEVELS_BY_SC[sc]
      : null;
    return !!levels && levels[2] === null && (levels[0] !== null || levels[1] !== null);
  }

  function scopeOutcomeToWcagVersion(def, result) {
    const why = removesParsing();
    if (!why) return result;
    if (!result || typeof result !== 'object' || result.outcome !== 'fail') return result;

    const defTags = def && Array.isArray(def.tags) ? def.tags : [];
    // A rule is scoped by its tag, or by the criteria it names: a custom or
    // pack rule mapped only to 4.1.1 rarely carries the tag, and without it
    // its fail gated a 2.2 run on a criterion 2.2 does not contain.
    const criteria = wcagCriteriaOfDef(def);
    const tagged = defTags.some((tag) => String(tag).toLowerCase() === WCAG_REMOVED_SC_TAG);
    const onlyRemoved = criteria.length > 0 && criteria.every(isRemovedWcagSc);
    if (!tagged && !onlyRemoved) return result;

    const removedSc =
      def && Array.isArray(def.wcagSc) && def.wcagSc.length ? def.wcagSc.slice() : criteria;

    // Every occurrence becomes cantTell-tier here, so each one states why: the
    // finding stands, the criterion it was made against does not.
    const occurrences = Array.isArray(result.occurrences)
      ? result.occurrences.map((occ) => {
          if (!occ || typeof occ !== 'object' || Array.isArray(occ)) return occ;
          // With no prototype, as the result (round 12, R12F-1 to R12F-6).
          const next = Object.assign(
            Object.create(null),
            occ,
            Object.prototype.hasOwnProperty.call(occ, 'occurrenceOutcome') &&
              occ.occurrenceOutcome === 'fail'
              ? { occurrenceOutcome: 'cantTell' }
              : null
          );
          if (!next.uncertainty) {
            next.uncertainty = {
              code: 'out-of-scope',
              needed:
                why === 'removed'
                  ? `Whether this still matters under WCAG ${targetWcagVersion}, which removed the criterion it was found against.`
                  : `Whether this still matters under WCAG ${targetWcagVersion}: its 2023 errata count the criterion it was found against as always satisfied for HTML and XML.`,
              evidence: { removedSc, target: targetWcagVersion, findingStands: true }
            };
          }
          // Under the target the criterion is met, by its removal or by the
          // errata: the finding still stands, as a defect of its own.
          if (!next.lean) {
            next.lean = {
              toward: 'pass',
              why:
                why === 'removed'
                  ? `WCAG ${targetWcagVersion} removed the criterion this was found against.`
                  : `WCAG ${targetWcagVersion}'s 2023 errata count the criterion this was found against as satisfied for HTML and XML.`,
              signals: [
                { signal: 'target-wcag-version', value: targetWcagVersion },
                { signal: 'criterion-scope', value: why }
              ],
              caution:
                'The defect itself still breaks what relies on it, and a standard that keeps the criterion fails it.',
              i18n: {
                whyKey: why === 'removed' ? 'engine_lean_why_removedSc' : 'engine_lean_why_errata',
                cautionKey: 'engine_lean_caution_scopedSc',
                params: { version: targetWcagVersion }
              }
            };
          }
          return next;
        })
      : result.occurrences;

    // Deliberately NOT reported through `error`: nothing went wrong here,
    // and consumers read a non-empty `error` as "this rule threw".
    return Object.assign(Object.create(null), result, {
      outcome: 'cantTell',
      occurrences,
      wcagVersionScope: {
        target: targetWcagVersion,
        removedSc,
        coercedFrom: 'fail',
        ...(why === 'errata' ? { by: 'errata' } : {})
      }
    });
  }

  const checksResults = [];
  // Custom rules the run's selection leaves out, said once after the loop.
  const unselectedCustomRules = [];
  // Custom rules the selection's excludes leave out: listed, not warned
  // about, since the caller asked for it.
  const excludedCustomRules = [];

  // Per-rule timings: the shared caches (computed styles, eligibility) are
  // filled first, for every element in scope, and timed apart, so their
  // cost is not charged to whichever rule happens to walk the page first.
  let warmUpMs = null;
  if (ruleTimings) {
    const tWarm = nowMs();
    try {
      const all = sharedHelpers.queryAllSmart
        ? sharedHelpers.queryAllSmart('*')
        : sharedHelpers.queryAll('*');
      const roots = new Set();
      for (const el of all) {
        try {
          sharedHelpers.isAccTreeEligible(el);
          // Reads each root's style sheets once for its ::before/::after hosts.
          const root = dom.getRootNode(el);
          if (!roots.has(root)) {
            roots.add(root);
            sharedHelpers.contrast.isGeneratedNameHost(el);
          }
        } catch {
          // an element that can't be judged fills nothing
        }
      }
    } catch {
      // nothing to warm
    }
    warmUpMs = nowMs() - tWarm;
  }

  // How many rules the selection kept: none is no scan at all, however
  // clean its result reads.
  let selectedRuleCount = 0;
  // The rules the selection selects, and those it named on its own, whose
  // criteria the rollups report though the selection names none of them.
  const selectedIds = new Set();
  const namedIds = new Set();
  const namedCriteria = new Map();

  // engineOptions.rules[ruleId]: the caller's settings for a rule, under its
  // id in any case or with the engine's legacy "<tag>-" prefix, as a rule id
  // is matched elsewhere; an exact id comes first. A key that names no rule
  // or rollup of this run is said, with the closest id, and thrown under
  // strictOptions: its settings would otherwise never apply.
  const callerRuleConfig = Object.create(null);
  const rulesOption = engineOptionsResolved && engineOptionsResolved.rules;
  if (rulesOption && typeof rulesOption === 'object' && !Array.isArray(rulesOption)) {
    const knownIds = effectiveCheckDefs
      .map((d) => d.ruleId)
      .concat((Array.isArray(COMPOSITE_RULES) ? COMPOSITE_RULES : []).map((c) => c && c.id));
    const read = readRuleSettings(rulesOption, knownIds, ENGINE_TAG);
    for (const id of Object.keys(read.config)) callerRuleConfig[id] = read.config[id];
    if (read.unknown.length) {
      const message = unknownRuleSettingsMessage(read);
      if (strictOf(engineOptionsResolved)) {
        const err = new Error(message + '. (strictOptions)');
        err.code = 'INVALID_ENGINE_OPTIONS';
        throw err;
      }
      try {
        console.warn('[surea11y] ' + message + '; its settings are ignored.');
      } catch {}
    }
  }

  // A read-only view of an object a rule is given: reading works as on the
  // object, and setting, defining or deleting a property throws a TypeError
  // saying so, on it and on the plain objects and arrays it holds. Functions, and objects of any other kind (a Map, a DOM node),
  // are given as they are. One view per object, kept in `views`.
  function readOnlyView(value, views) {
    if (!value || typeof value !== 'object' || typeof Proxy !== 'function') return value;
    const proto = Object.getPrototypeOf(value);
    if (proto !== null && proto !== Object.prototype && !Array.isArray(value)) return value;
    if (views.has(value)) return views.get(value);
    const refuse = (target, key) => {
      throw new TypeError(
        'Cannot change "' +
          String(key) +
          '": what a rule is given is read-only, so it cannot change what the rules after it see'
      );
    };
    const view = new Proxy(value, {
      get(target, key) {
        const v = target[key];
        // A frozen property must read as itself.
        const d = Object.getOwnPropertyDescriptor(target, key);
        if (d && d.configurable === false && d.writable === false) return v;
        return readOnlyView(v, views);
      },
      set: refuse,
      defineProperty: refuse,
      deleteProperty: refuse,
      setPrototypeOf: refuse
    });
    views.set(value, view);
    return view;
  }

  // What a rule threw, as text: its message, or the value itself as a
  // string. A value that can't be turned into text (its toString throws)
  // is named as such, so the rule is reported instead of the scan failing.
  function describeThrown(err) {
    try {
      if (err && err.message) return String(err.message);
    } catch {}
    try {
      return String(err);
    } catch {}
    return "The rule threw a value that can't be described";
  }

  // A pack's or caller's rule's result as plain data a result can carry
  // (JSON.stringify, structuredClone): a BigInt as its digits, a node as
  // its tag ("<img>"), a Map as its entries, a Set as its values, a value
  // with toJSON (a Date) as what that gives, a circular reference as
  // "[circular]", and functions and Symbols left out, as JSON leaves them.
  // The nodes the engine locates stay nodes: an occurrence's __node, and a
  // margin candidate's el. A
  // result that can't be read (a getter or a Proxy that throws) is
  // reported as cantTell for that rule. Core's rules return plain data.
  const PROMISE_RETURNED =
    'runInPage returned a Promise; rules run synchronously, so it must return a result object';
  function plainData(v, path) {
    const t = typeof v;
    if (v == null || t === 'string' || t === 'boolean' || t === 'number') return v;
    if (t === 'bigint') return String(v);
    if (t !== 'object') return undefined;
    if (path.has(v)) return '[circular]';
    if (path.size > 64) return '[too deep]';
    const nodeType = dom.nodeType(v);
    const nodeName = typeof nodeType === 'number' ? dom.nodeName(v) : null;
    if (typeof nodeName === 'string') {
      return nodeType === 1 ? '<' + nodeName.toLowerCase() + '>' : nodeName;
    }
    path.add(v);
    try {
      const kind = Object.prototype.toString.call(v);
      if (Array.isArray(v)) {
        const out = [];
        for (let i = 0; i < v.length; i++) out.push(plainData(v[i], path));
        return out;
      }
      if (kind === '[object Map]') {
        return [...v.entries()].map(([k, x]) => [plainData(k, path), plainData(x, path)]);
      }
      if (kind === '[object Set]') return [...v.values()].map((x) => plainData(x, path));
      if (typeof v.toJSON === 'function') return plainData(v.toJSON(), path);
      // Each key defined, not assigned: a read-only value of that name on
      // Object.prototype (__node) refuses none (round 12, R12F-6).
      const out = {};
      const put = (key, value) =>
        Object.defineProperty(out, key, {
          value,
          writable: true,
          enumerable: true,
          configurable: true
        });
      for (const key of Object.keys(v)) {
        const x = v[key];
        if (key === '__node') {
          put(key, x);
          continue;
        }
        const plain = plainData(x, path);
        if (plain !== undefined) put(key, plain);
      }
      return out;
    } finally {
      path.delete(v);
    }
  }
  function plainRuleOutput(result) {
    try {
      if (!result || (typeof result !== 'object' && typeof result !== 'function')) return result;
      if (isThenable(result)) {
        try {
          if (typeof result.catch === 'function') result.catch(() => {});
        } catch {}
        return { outcome: 'cantTell', occurrences: [], error: PROMISE_RETURNED };
      }
      if (typeof result !== 'object') return result;
      const plain = plainData(result, new Set());
      const candidates = result.marginCandidates;
      if (plain && Array.isArray(plain.marginCandidates) && Array.isArray(candidates)) {
        plain.marginCandidates.forEach((c, i) => {
          const own = candidates[i];
          if (c && typeof c === 'object' && own && typeof own === 'object') c.el = own.el;
        });
      }
      return plain;
    } catch (err) {
      return {
        outcome: 'cantTell',
        occurrences: [],
        error: "The rule's result could not be read: " + describeThrown(err)
      };
    }
  }

  // Watches the document for changes while a rule runs: returns a function
  // that stops watching and gives the number of changes, or null where the
  // page has no MutationObserver. A rule runs synchronously, so every change
  // recorded is its own.
  // The open shadow roots of the page, nested ones included, found once
  // per scan when the first such rule runs: an observer on the document
  // does not see inside them.
  let watchedShadowRoots = null;
  function openShadowRootsOf(doc) {
    if (watchedShadowRoots) return watchedShadowRoots;
    const found = [];
    try {
      const queue = [doc];
      for (let i = 0; i < queue.length && i < 10000; i++) {
        for (const el of dom.querySelectorAll(queue[i], '*')) {
          const sr = dom.shadowRoot(el);
          if (sr) {
            found.push(sr);
            queue.push(sr);
          }
        }
      }
    } catch {
      // the roots found so far are watched
    }
    watchedShadowRoots = found;
    return found;
  }

  function watchPage(doc) {
    let observer = null;
    try {
      const view = doc ? dom.defaultView(doc) : null;
      const MO = view && view.MutationObserver;
      if (typeof MO !== 'function') return null;
      observer = new MO(() => {});
      const what = { subtree: true, childList: true, attributes: true, characterData: true };
      observer.observe(doc, what);
      for (const root of openShadowRootsOf(doc)) observer.observe(root, what);
    } catch {
      return null;
    }
    // A node added and removed again while the rule ran (a helper's probe,
    // such as the color parser's) left nothing behind: its changes are not
    // counted.
    return () => {
      try {
        const records = observer.takeRecords();
        observer.disconnect();
        const added = new Set();
        const removed = new Set();
        for (const r of records) {
          for (const n of [...(r.addedNodes || [])]) added.add(n);
          for (const n of [...(r.removedNodes || [])]) removed.add(n);
        }
        const transient = (n) => added.has(n) && removed.has(n);
        let n = 0;
        for (const r of records) {
          if (r.type === 'childList') {
            const nodes = [...(r.addedNodes || [])].concat([...(r.removedNodes || [])]);
            if (nodes.length && nodes.every(transient)) continue;
          } else if (transient(r.target)) {
            continue;
          }
          n += 1;
        }
        return n;
      } catch {
        return 0;
      }
    };
  }

  // A pack's or a caller's own code (a custom rule, a pack rule, an
  // override) runs after core's rules, and sees the helpers, options and
  // probes through read-only views: whatever it does can't change what
  // core's rules find. Results keep the catalog's order.
  const foreignCode = new Set(customRuleIds);
  if (typeof CATALOG !== 'undefined' && CATALOG && Array.isArray(CATALOG.packCodeRuleIds)) {
    for (const id of CATALOG.packCodeRuleIds) foreignCode.add(id);
  }
  const runOrder = foreignCode.size
    ? effectiveCheckDefs
        .filter((d) => !foreignCode.has(d.ruleId))
        .concat(effectiveCheckDefs.filter((d) => foreignCode.has(d.ruleId)))
    : effectiveCheckDefs;
  // The pack's and caller's rules this selection runs, an override where its
  // built-in would: those that use Array.from need it to work.
  if (foreignCode.size) {
    const foreignFns = [];
    for (const def of runOrder) {
      if (!foreignCode.has(def.ruleId)) continue;
      const selected =
        ruleMatchesRunOnly(resolveRuleDefI18n(def, engineOptionsResolved), runOnly, ENGINE_TAG) ||
        (overriddenBuiltinIds.includes(def.ruleId) &&
          CHECK_DEFS.some(
            (d) =>
              d &&
              d.ruleId === def.ruleId &&
              ruleMatchesRunOnly(resolveRuleDefI18n(d, engineOptionsResolved), runOnly, ENGINE_TAG)
          ));
      const impl = selected ? effectiveRuleImpls[def.ruleId] : null;
      if (impl) foreignFns.push(impl.run, impl.applicability);
    }
    assertArrayFromFor(foreignFns);
  }
  const readOnlyViews = new WeakMap();
  const ruleEngineOptions =
    engineOptionsResolved && typeof engineOptionsResolved === 'object'
      ? engineOptionsResolved
      : Object.create(null);
  // What each result echoes: the same options, as plain objects.
  const echoedEngineOptions = plainOptions(ruleEngineOptions);
  // Changes a pack's or caller's rule made to the page, by rule id.
  const pageChangedBy = [];
  for (const def of runOrder) {
    const t0 = ruleTimings ? nowMs() : 0;
    const defResolved = resolveRuleDefI18n(def, engineOptionsResolved);
    if (!ruleMatchesRunOnly(defResolved, runOnly, ENGINE_TAG)) {
      // An override takes its built-in's place, so it runs wherever the
      // built-in would have, whatever tags it declares; leaving it out
      // would remove the built-in from the run.
      const builtin = overriddenBuiltinIds.includes(def.ruleId)
        ? CHECK_DEFS.find((d) => d && d.ruleId === def.ruleId)
        : null;
      const builtinSelected =
        !!builtin &&
        ruleMatchesRunOnly(resolveRuleDefI18n(builtin, engineOptionsResolved), runOnly, ENGINE_TAG);
      if (!builtinSelected) {
        // A custom rule left out by the selection is listed, not dropped
        // without a trace: under a profile or a WCAG target, a rule tagged
        // best-practice, or with no WCAG tag, is not part of the run.
        if (customRuleIds.has(def.ruleId)) {
          if (ruleExcludedByRunOnly(defResolved, runOnly, ENGINE_TAG)) {
            excludedCustomRules.push(def.ruleId);
          } else {
            unselectedCustomRules.push(def.ruleId);
          }
        }
        continue;
      }
    }
    selectedRuleCount += 1;
    selectedIds.add(defResolved.ruleId);
    const overriddenBuiltin = overriddenBuiltinIds.includes(def.ruleId)
      ? CHECK_DEFS.find((d) => d && d.ruleId === def.ruleId)
      : null;
    if (
      ruleNamedOnItsOwn(defResolved, runOnly, ENGINE_TAG) ||
      (!!overriddenBuiltin && ruleNamedOnItsOwn(overriddenBuiltin, runOnly, ENGINE_TAG))
    ) {
      namedIds.add(defResolved.ruleId);
    }
    const criteria = criteriaNamingRule(defResolved, runOnly).concat(
      overriddenBuiltin ? criteriaNamingRule(overriddenBuiltin, runOnly) : []
    );
    if (criteria.length) namedCriteria.set(defResolved.ruleId, criteria);
    if (
      withoutUnlock &&
      Array.isArray(defResolved.tags) &&
      !ruleMatchesRunOnly(defResolved, withoutUnlock, ENGINE_TAG)
    ) {
      for (const t of defResolved.tags) {
        const tag = String(t).toLowerCase();
        if (optInUnlocked.includes(tag)) optInRulesRan.add(tag);
      }
    }

    const implEntry = effectiveRuleImpls[defResolved.ruleId];
    const impl = implEntry && typeof implEntry.run === 'function' ? implEntry.run : null;
    const applicabilityFn =
      implEntry && typeof implEntry.applicability === 'function' ? implEntry.applicability : null;
    if (typeof impl !== 'function') continue;
    // Past the time budget, a rule is not started: listed, so the scan never
    // reads as one that checked it.
    if (budgetSpent || (timeBudgetMs !== null && nowMs() - scanStartMs >= timeBudgetMs)) {
      notRunRules.push({ ruleId: defResolved.ruleId, reason: 'timeBudget' });
      continue;
    }

    const callerConfig = callerRuleConfig[defResolved.ruleId] || null;
    // A rule's declared settings (contrast-minimum's thresholds) are its
    // standard's, not the caller's: a result that names WCAG 1.4.3 is decided
    // at WCAG's 4.5:1. So a caller's value for one is dropped, and a variant,
    // which is another rule under its own id, supplies its own. The caller's
    // other config (excludeSelectors) still applies.
    const settingNames = Array.isArray(defResolved.settings) ? defResolved.settings : [];
    let ruleConfig = callerConfig;
    if (ruleConfig && settingNames.length) {
      ruleConfig = Object.assign(Object.create(null), ruleConfig);
      for (const name of settingNames) delete ruleConfig[name];
    }
    const variant =
      defResolved.variant && typeof defResolved.variant === 'object' ? defResolved.variant : null;
    // With no prototype, as the caller's settings are (ownOptions): a
    // variant's config never reads excludeSelectors from Object.prototype.
    if (variant && variant.config) {
      ruleConfig = Object.assign(Object.create(null), ruleConfig, variant.config);
    }

    // Rule-scoped excludeSelectors (engineOptions.rules[ruleId].excludeSelectors)
    // apply on top of the global excludeSelectors for exactly this rule's
    // applicability check + run, then are cleared once this rule is done.
    // Safe because rule execution below is synchronous and one rule at a
    // time -- sharedHelpers is reused across all rules in this loop.
    if (typeof sharedHelpers.__setActiveRuleExcludeSelectors === 'function') {
      sharedHelpers.__setActiveRuleExcludeSelectors(ruleConfig && ruleConfig.excludeSelectors);
    }
    // Whether any area is left out for this rule: only then does
    // normalizeRuleResult look up every element a selector-only occurrence
    // matches (round 12, A12-16).
    const excluding =
      excludeSelectors.length > 0 ||
      normalizeSelectorList(ruleConfig && ruleConfig.excludeSelectors).length > 0;

    const foreign = foreignCode.has(defResolved.ruleId);
    const ctx = {
      document,
      window,
      root: roots,
      rule: defResolved,
      config: ruleConfig,
      // The standard and version the run's profile targets, or null.
      standard: runStandard,
      helpers: foreign ? readOnlyView(sharedHelpers, readOnlyViews) : sharedHelpers,
      engineTag: ENGINE_TAG,
      contextSelector: ctxSelector,
      engineOptions: foreign ? readOnlyView(ruleEngineOptions, readOnlyViews) : ruleEngineOptions,

      // Optional evidence channel provided by host app
      inputs: {
        probes: foreign ? readOnlyView(probes, readOnlyViews) : probes
      }
    };

    // A scope that matched nothing has nothing for any rule to judge, the
    // page-level rules included: they would otherwise read the document the
    // caller scoped away from.
    if (scopeIsEmpty) {
      checksResults.push(
        normalizeRuleResult(
          defResolved,
          {
            outcome: 'notApplicable',
            occurrences: [],
            engineOptions: {
              ...echoedEngineOptions,
              locale: normalizeLocale(engineOptionsResolved && engineOptionsResolved.locale)
            }
          },
          SCHEMA_VERSION,
          policy,
          sharedHelpers,
          excluding
        )
      );
      if (ruleTimings)
        ruleTimings[defResolved.ruleId] = (ruleTimings[defResolved.ruleId] || 0) + (nowMs() - t0);
      continue;
    }

    if (typeof applicabilityFn === 'function') {
      let applicable;
      try {
        const res = applicabilityFn(ctx);
        // Rules run synchronously: a Promise is truthy, and would have
        // counted as applicable whatever it resolved to.
        if (isThenable(res)) {
          if (typeof res.catch === 'function') res.catch(() => {});
          throw new Error(
            'applicability returned a Promise; rules run synchronously, so it must return a boolean'
          );
        }
        if (typeof res === 'boolean') applicable = res;
        else if (res && typeof res === 'object' && typeof res.applicable === 'boolean')
          applicable = res.applicable;
        else {
          // undefined (a forgotten return), 0, null or 'false' ran the rule
          // everywhere: what was meant can't be known, so the rule says so.
          throw new Error(
            'applicability returned ' +
              // "a undefined" read badly (round 12, A12-11).
              (res === undefined ? 'undefined (no value)' : describeOptionValue(res)) +
              '; it must return true or false (or { applicable: true | false })'
          );
        }
      } catch (err) {
        const raw = {
          outcome: 'cantTell',
          occurrences: [],
          error: describeThrown(err),
          engineOptions: {
            ...echoedEngineOptions,
            locale: normalizeLocale(engineOptionsResolved && engineOptionsResolved.locale)
          }
        };
        checksResults.push(
          normalizeRuleResult(defResolved, raw, SCHEMA_VERSION, policy, sharedHelpers, excluding)
        );
        if (ruleTimings)
          ruleTimings[defResolved.ruleId] = (ruleTimings[defResolved.ruleId] || 0) + (nowMs() - t0);
        continue;
      }

      if (!applicable) {
        const raw = {
          outcome: 'notApplicable',
          occurrences: [],
          engineOptions: {
            ...echoedEngineOptions,
            locale: normalizeLocale(engineOptionsResolved && engineOptionsResolved.locale)
          }
        };
        checksResults.push(
          normalizeRuleResult(defResolved, raw, SCHEMA_VERSION, policy, sharedHelpers, excluding)
        );
        if (ruleTimings)
          ruleTimings[defResolved.ruleId] = (ruleTimings[defResolved.ruleId] || 0) + (nowMs() - t0);
        continue;
      }
    }

    let result;
    // A pack's or caller's rule is watched for changes to the page: core
    // can't undo one, but says which rule made it.
    const watch = foreign ? watchPage(document) : null;
    try {
      result = impl(ctx);
    } catch (err) {
      result = {
        outcome: 'cantTell',
        occurrences: [],
        error: describeThrown(err),
        engineOptions: {
          ...echoedEngineOptions,
          locale: normalizeLocale(engineOptionsResolved && engineOptionsResolved.locale)
        }
      };
    }

    if (watch) {
      const changes = watch();
      if (changes) pageChangedBy.push({ ruleId: defResolved.ruleId, changes });
    }
    if (foreign) result = plainRuleOutput(result);
    // Read with no prototype from here: a field the rule left out is never
    // read from Object.prototype (round 12, R12F-1 to R12F-6).
    if (result && typeof result === 'object' && !isThenable(result)) {
      result = Object.assign(Object.create(null), result);
    }

    // A rule that returned nothing usable is reported, not dropped: a
    // missing result would read as a rule that never existed.
    const unusable = isThenable(result)
      ? 'runInPage returned a Promise; rules run synchronously, so it must return a result object'
      : !result || typeof result !== 'object'
        ? 'runInPage returned ' +
          (result === null ? 'null' : typeof result) +
          ' instead of a result object'
        : '';
    if (unusable) {
      if (result && typeof result.catch === 'function') result.catch(() => {});
      result = {
        outcome: 'cantTell',
        occurrences: [],
        error: unusable,
        engineOptions: {
          ...echoedEngineOptions,
          locale: normalizeLocale(engineOptionsResolved && engineOptionsResolved.locale)
        }
      };
    }
    // A rule's type is its meta's: a different one in its return changes
    // neither how it is judged nor what the result says, and is noted.
    if (result && Object.prototype.hasOwnProperty.call(result, 'type')) {
      const returnedType = result.type;
      result = Object.assign(Object.create(null), result);
      delete result.type;
      if (returnedType !== undefined && returnedType !== defResolved.type) {
        result.error =
          (result.error ? String(result.error) + ' | ' : '') +
          'The rule returned type ' +
          JSON.stringify(returnedType) +
          "; a rule's type comes from its meta (" +
          JSON.stringify(defResolved.type) +
          ').';
      }
    }

    // An occurrence is an object: anything else in the list (null, a string,
    // a number, an array) names no element and says nothing, and counted as
    // a finding it would read as one. It is left out, and noted.
    if (Array.isArray(result.occurrences)) {
      let dropped = 0;
      const kept = [];
      for (const o of result.occurrences) {
        if (o && typeof o === 'object' && !Array.isArray(o)) kept.push(o);
        else dropped += 1;
      }
      if (dropped) {
        result = Object.assign(Object.create(null), result, {
          occurrences: kept,
          error:
            (result.error ? String(result.error) + ' | ' : '') +
            'The rule returned ' +
            dropped +
            (dropped === 1 ? ' occurrence that is' : ' occurrences that are') +
            ' not an object; left out.'
        });
      }
    }

    // What a profile or the policy made of a result is the engine's to say:
    // a policyOutcome or ruleSeverity in a rule's return is not taken.
    {
      const owned = ['policyOutcome', 'ruleSeverity'].filter((key) =>
        Object.prototype.hasOwnProperty.call(result, key)
      );
      if (owned.length) {
        result = Object.assign(Object.create(null), result);
        for (const key of owned) delete result[key];
        result.error =
          (result.error ? String(result.error) + ' | ' : '') +
          'The rule returned ' +
          owned.join(' and ') +
          ', which the engine sets; not taken.';
      }
    }

    // A fail names what failed (a built-in rule's always does). One that
    // names nothing, from a custom rule judging the whole page, is reported
    // on the document element, so every reporter shows it as a failure
    // rather than as a rule that found nothing.
    if (
      result.outcome === 'fail' &&
      !(Array.isArray(result.occurrences) && result.occurrences.length)
    ) {
      result = Object.assign(Object.create(null), result, {
        occurrences: [
          {
            __node: dom.documentElement(document),
            summary: 'The rule failed for the page without naming an element.',
            hint: "Review the page against the rule's description. A custom rule can name the element that fails by reporting it as an occurrence.",
            i18n: {
              summaryKey: 'engine_failWithoutOccurrence_summary',
              hintKey: 'engine_failWithoutOccurrence_hint'
            },
            data: { details: { reasonCode: 'FAIL_WITHOUT_OCCURRENCE' } }
          }
        ]
      });
    }

    // A variant reports in its own words: a message key of its base rule's
    // reads from the variant's prefix instead.
    if (variant && variant.messages && variant.messages.from && variant.messages.to) {
      const from = variant.messages.from + '_';
      const to = variant.messages.to + '_';
      // Only a key the result has is rewritten, so none is added as undefined.
      const remap = (obj, field) => {
        const key = obj[field];
        if (typeof key === 'string' && key.indexOf(from) === 0)
          obj[field] = to + key.slice(from.length);
      };
      for (const o of Array.isArray(result.occurrences) ? result.occurrences : []) {
        if (o && o.i18n && typeof o.i18n === 'object') {
          remap(o.i18n, 'summaryKey');
          remap(o.i18n, 'hintKey');
        }
      }
      if (result.i18n && typeof result.i18n === 'object') {
        remap(result.i18n, 'summaryKey');
        remap(result.i18n, 'hintKey');
      }
      remap(result, 'summaryKey');
      remap(result, 'i18nKey');
    }
    // The scan's options and the WCAG scope are the engine's to state: an
    // engineOptions or wcagVersionScope in a rule's return is not taken (a
    // returned engineOptions.output could switch off the rule's selectors).
    result = Object.assign(Object.create(null), result, {
      engineOptions: {
        ...echoedEngineOptions,
        locale: normalizeLocale(engineOptionsResolved && engineOptionsResolved.locale)
      }
    });
    delete result.wcagVersionScope;
    checksResults.push(
      normalizeRuleResult(
        defResolved,
        scopeOutcomeToWcagVersion(defResolved, result),
        SCHEMA_VERSION,
        policy,
        sharedHelpers,
        excluding
      )
    );
    if (ruleTimings)
      ruleTimings[defResolved.ruleId] = (ruleTimings[defResolved.ruleId] || 0) + (nowMs() - t0);
  }

  if (runOrder !== effectiveCheckDefs) {
    const position = new Map(effectiveCheckDefs.map((d, i) => [d.ruleId, i]));
    const at = (r) => (r && position.has(r.ruleId) ? position.get(r.ruleId) : Infinity);
    checksResults.sort((a, b) => at(a) - at(b));
  }
  for (const { ruleId, changes } of pageChangedBy) {
    try {
      console.warn(
        '[surea11y] Rule "' +
          ruleId +
          '" changed the page while it ran (' +
          changes +
          ' change' +
          (changes === 1 ? '' : 's') +
          "); a rule must only read the page. Core's rules ran before it, but rules after it, and the page, keep the change."
      );
    } catch {}
  }

  // Composite rollups below carry no occurrences/nodes of their own, so
  // they never exercise rule-scoped excludes -- but clear the "active
  // rule" state on sharedHelpers regardless, so nothing after this point
  // (composite aggregation, perf stats) can observe a stale rule's excludes.
  if (typeof sharedHelpers.__setActiveRuleExcludeSelectors === 'function') {
    sharedHelpers.__setActiveRuleExcludeSelectors(null);
  }

  // The severity the applied profile gives a rule replaces the rule's own,
  // which the result keeps as ruleSeverity; the rollups take the profile's.
  // A graded finding's severity is replaced too, and kept as its
  // ruleSeverity, which its severityBasis explains.
  const profileSeverity =
    appliedProfile && typeof PROFILE_SEVERITY === 'object' && PROFILE_SEVERITY
      ? PROFILE_SEVERITY[appliedProfile]
      : null;
  if (profileSeverity) {
    for (let i = 0; i < checksResults.length; i++) {
      const c = checksResults[i];
      const level = c && profileSeverity[c.ruleId];
      if (level && level !== c.severity) {
        checksResults[i] = { ...c, severity: level, ruleSeverity: c.severity };
      }
      if (level && Array.isArray(c.occurrences) && c.occurrences.some((o) => o && o.severity)) {
        checksResults[i] = {
          ...checksResults[i],
          occurrences: c.occurrences.map((o) =>
            o && o.severity && o.severity !== level
              ? { ...o, severity: level, ruleSeverity: o.severity }
              : o
          )
        };
      }
    }
  }

  if (!selectedRuleCount && effectiveCheckDefs.length) {
    noteEmptySelection(runOnly, engineOptionsResolved);
  }

  const rulesResults = rollupCompositeResults(
    checksResults,
    COMPOSITE_RULES,
    runOnly,
    engineOptionsResolved,
    policy,
    sharedHelpers,
    ENGINE_TAG,
    SCHEMA_VERSION,
    resolvedCustom.defs,
    {
      wcagVersion: targetWcagVersion,
      selectedIds,
      namedIds,
      namedCriteria,
      notRunIds: notRunRules.map((n) => n.ruleId)
    }
  );
  // The budget the scan was given, not what was left of it when this
  // profile, frame or rule phase started (__scanTimeBudgetMs, set by the
  // engine only) (round 12, A12-5).
  const __flagOf = (key) =>
    engineOptions != null &&
    Object.prototype.hasOwnProperty.call(engineOptions, key) &&
    !Object.prototype.propertyIsEnumerable.call(engineOptions, key)
      ? engineOptions[key]
      : undefined;
  const scanTimeBudgetMs =
    typeof __flagOf('__scanTimeBudgetMs') === 'number'
      ? __flagOf('__scanTimeBudgetMs')
      : timeBudgetMs;
  if (notRunRules.length) {
    // In whole ms, or tenths below 10.
    const given = scanTimeBudgetMs;
    const budgetText =
      typeof given === 'number' && Number.isFinite(given)
        ? ' of ' + (given >= 10 ? Math.round(given) : Math.round(given * 10) / 10) + ' ms'
        : '';
    try {
      console.warn(
        '[surea11y] engineOptions.timeBudgetMs: the scan reached its time budget' +
          budgetText +
          (budgetSpent
            ? __flagOf('__budgetSpentAt') === 'profile' && typeof engineOptions.profile === 'string'
              ? ' before profile "' + engineOptions.profile + '" started, so it'
              : __flagOf('__budgetSpentAt') === 'styleSheets'
                ? " fetching the style sheets the page can't read, before any rule started, so it"
                : " before this frame's scan started, so it"
            : ' and') +
          ' did not run ' +
          notRunRules.length +
          ' rule' +
          (notRunRules.length === 1 ? '' : 's') +
          ' (result.notRun); its result is incomplete.'
      );
    } catch {}
  }

  // A custom rule keeps exactly the mappings it declares; every other result
  // drops the standards this run did not ask for.
  for (const r of checksResults.concat(rulesResults)) {
    if (!r || !r.meta || customRuleIds.has(r.ruleId)) continue;
    r.meta.normativeMappings = filterNormativeMappings(
      r.meta.normativeMappings,
      mappingSelection.tokens
    );
  }

  // Every result echoes the options it ran with, and translation reads its
  // dictionaries from that echo while each result is built. Once all of them
  // are, the dictionaries (engineOptions.messages: a locale side file in the
  // browser bundle, or a caller's own strings) are dropped from the echo: they
  // are data the run read, not a setting, and repeating them on every result
  // made a scan with a loaded locale tens of megabytes. engine.locale says
  // which dictionary the run used.
  // Two more options are echoed as the rules saw them rather than as given,
  // so a result stays plain data that JSON.stringify and structuredClone
  // (postMessage to an extension or a worker) can carry: `probes` as the
  // capped copy rules read (the raw object could be circular, or megabytes
  // repeated on every result), and `customRules` as their ids (the rules'
  // functions cannot be cloned, and their source repeated on every result).
  // `styleSheetTexts` is echoed as the sheets' hrefs: their text is data the
  // run read, as the dictionaries are, and a page's CSS repeated on every
  // result multiplied it by the number of rules.
  const rawCustomRules = Array.isArray(engineOptionsResolved.customRules)
    ? engineOptionsResolved.customRules
    : [];
  const echoedCustomRules = rawCustomRules
    .filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && c.id.trim())
    .map((c) => ({ id: c.id.trim() }));
  const echoedStyleSheets = Array.isArray(engineOptionsResolved.styleSheetTexts)
    ? engineOptionsResolved.styleSheetTexts
        .filter((s) => s && typeof s === 'object' && typeof s.href === 'string')
        .map((s) => ({ href: s.href }))
    : [];
  for (const r of checksResults.concat(rulesResults)) {
    if (!r || !r.engineOptions || typeof r.engineOptions !== 'object') continue;
    const eo = r.engineOptions;
    // Its own keys, not ones on Object.prototype.
    const has = (key) => Object.prototype.hasOwnProperty.call(eo, key);
    if (!has('messages') && !has('probes') && !has('customRules') && !has('styleSheetTexts')) {
      continue;
    }
    const echoed = { ...eo };
    delete echoed.messages;
    if (has('probes')) echoed.probes = probes;
    if (has('customRules')) echoed.customRules = echoedCustomRules;
    if (has('styleSheetTexts')) echoed.styleSheetTexts = echoedStyleSheets;
    r.engineOptions = echoed;
  }

  // Each rule result names the rollups that group it in this run. An empty
  // list means its findings appear in no rollup, so a consumer that reads only
  // rulesResults would miss them.
  const rollupIdsByRule = Object.create(null);
  for (const rolled of rulesResults) {
    const ids =
      rolled && rolled.data && rolled.data.details && Array.isArray(rolled.data.details.checksIds)
        ? rolled.data.details.checksIds
        : [];
    for (const tid of ids) (rollupIdsByRule[tid] = rollupIdsByRule[tid] || []).push(rolled.ruleId);
  }
  for (const r of checksResults) {
    if (r && typeof r === 'object')
      setOwnKey(r, 'rollupIds', (rollupIdsByRule[r.ruleId] || []).slice());
  }

  // Optional perf counters passthrough (only when enabled). Deterministic.
  let perfStats = null;
  try {
    if (
      engineOptionsResolved &&
      switchOf(engineOptionsResolved.perfStats) === true &&
      sharedHelpers &&
      typeof sharedHelpers.getPerfStats === 'function'
    ) {
      perfStats = sharedHelpers.getPerfStats();
    }
  } catch {
    perfStats = null;
  }

  if (ruleTimings) {
    if (perfStats && profileRules) {
      perfStats.ruleTimings = ruleTimings;
      // Filling the shared caches before the first rule (see the rule loop).
      perfStats.warmUpMs = warmUpMs;
    }
  }

  for (const id of excludedCustomRules) {
    // Marked, so a tool tells the caller's choice from a gap without
    // reading the reason.
    skippedCustomRules.push({ id, reason: 'excluded by the selection.', excluded: true });
  }
  if (unselectedCustomRules.length) {
    // Naming a rule in runOnly selects instead of a profile, so under one
    // the way in is the profile's own: the tags of the criteria the rule
    // checks, or runOnly.bestPractices for a best-practice rule.
    const selection = appliedProfile ? 'profile "' + appliedProfile + '"' : 'selection';
    const remedy = appliedProfile
      ? "tag it with the WCAG criteria it checks (as 'wcag111'), or add runOnly.bestPractices for a best-practice rule"
      : 'name its id or one of its tags in runOnly';
    for (const id of unselectedCustomRules) {
      skippedCustomRules.push({
        id,
        reason: "not selected by the run's " + selection + '; to run it, ' + remedy + '.'
      });
    }
    try {
      console.warn(
        "[surea11y] customRules: not run, since the run's " +
          selection +
          ' does not select them: ' +
          unselectedCustomRules.join(', ') +
          '. To run one, ' +
          remedy +
          '.'
      );
    } catch {}
  }

  // The registered standards the result names besides WCAG, in registry
  // order, with what a reporter needs to show them: a stored result then
  // renders anywhere, whether or not the standard is known where it renders.
  // A standard only a custom rule names is not registered, so not listed.
  const named = new Set();
  const nameStandards = (list) => {
    for (const m of Array.isArray(list) ? list : []) {
      if (m && !m.type && m.standard && m.standard !== 'WCAG') named.add(m.standard);
    }
  };
  for (const c of checksResults) nameStandards(c && c.meta && c.meta.normativeMappings);
  for (const r of rulesResults) {
    if (!r || !r.meta) continue;
    nameStandards(r.meta.normativeMappings);
    if (r.meta.standard) named.add(r.meta.standard);
  }
  // A standard that declares its languages shows its rollups' titles in the
  // scan's locale where it has that locale, and in its own otherwise: its
  // titleLang then says which, where it isn't the scan's.
  const scanLocale = String(resolveLocale(engineOptionsResolved).resolved || 'en').toLowerCase();
  const baseOf = (tag) => String(tag).toLowerCase().split('-')[0];
  const titleLangOf = (s) => {
    if (!Array.isArray(s.locales)) return s.titleLang;
    if (s.locales.includes(scanLocale) || s.locales.includes(baseOf(scanLocale))) return null;
    // Another locale reads the English dictionary: the standard's English
    // translation, where it has one, or else its own text.
    const shown = s.locales.includes('en') ? 'en' : s.lang;
    return baseOf(shown) === baseOf(scanLocale) ? null : shown;
  };
  const standards = (Array.isArray(STANDARD_REPORTS) ? STANDARD_REPORTS : [])
    .filter((s) => named.has(s.standard))
    .map((s) => {
      const note = s.noteKey ? t(s.noteKey, '', null, engineOptionsResolved) : '';
      const titleLang = titleLangOf(s);
      return {
        key: s.key,
        standard: s.standard,
        ...(titleLang ? { titleLang } : {}),
        ...(note ? { note } : {})
      };
    });

  // output.detail: 'findings' keeps whole only the results that report
  // something: fail and cantTell, and a pass or notApplicable that lists
  // occurrences. Any other keeps its rule, outcome and type, and its margin
  // or error when it has one; its metadata is the catalog's, the same on
  // every page. The rollups were built from the whole results above, so no
  // verdict changes.
  // A reader puts the metadata back from core's own catalog, which has
  // neither a pack's rules nor a custom rule, and words them without the
  // messages a caller passed. A result it could not put back as it was is
  // kept whole: every rule of a scan with packs, a custom rule, and a rule
  // whose title or description the caller's messages changed.
  const findingsOnly = !!(
    engineOptionsResolved.output && engineOptionsResolved.output.detail === 'findings'
  );
  const withPacks =
    typeof CATALOG !== 'undefined' &&
    !!CATALOG &&
    Array.isArray(CATALOG.packs) &&
    CATALOG.packs.length > 0;
  let coreWording = null;
  if (Object.prototype.hasOwnProperty.call(engineOptionsResolved, 'messages')) {
    coreWording = Object.assign(Object.create(null), engineOptionsResolved);
    delete coreWording.messages;
  }
  const restorable = (c) => {
    if (withPacks || customRuleIds.has(c.ruleId)) return false;
    if (!coreWording) return true;
    const def = effectiveCheckDefs.find((d) => d.ruleId === c.ruleId);
    if (!def) return false;
    const plain = resolveRuleDefI18n(def, coreWording);
    return plain.title === c.title && plain.description === c.description;
  };
  const reportedChecks = findingsOnly
    ? checksResults.map((c) => {
        if (!c || (c.outcome !== 'pass' && c.outcome !== 'notApplicable')) return c;
        if (Array.isArray(c.occurrences) && c.occurrences.length) return c;
        if (!restorable(c)) return c;
        const kept = { ruleId: c.ruleId, outcome: c.outcome, type: c.type };
        if (c.margin) kept.margin = c.margin;
        if (c.error != null) kept.error = c.error;
        return kept;
      })
    : checksResults;

  return {
    engine: {
      tag: ENGINE_TAG,
      version: ENGINE_VERSION,
      schemaVersion: SCHEMA_VERSION,
      locale: resolveLocale(engineOptionsResolved),
      wcagVersion: targetWcagVersion,
      ...(wcagLevel ? { wcagLevel } : {}),
      ...(appliedProfile ? { profile: appliedProfile } : {}),
      // The law the profile serves (standard.laws).
      ...(appliedProfile &&
      Object.prototype.hasOwnProperty.call(PROFILE_TARGETS, appliedProfile) &&
      PROFILE_TARGETS[appliedProfile].law
        ? { law: { ...PROFILE_TARGETS[appliedProfile].law } }
        : {}),
      // What the profile left out, when it excludes anything.
      ...(appliedProfile && runOnly && runOnly.profileExcludes
        ? { profileExcludes: runOnly.profileExcludes }
        : {}),
      ...(optInRulesRan.size
        ? { optInRules: optInUnlocked.filter((t) => optInRulesRan.has(t)) }
        : {}),
      ...(mappingSelection.tokens.length ? { mappings: mappingSelection.tokens.slice() } : {}),
      ...(findingsOnly ? { outputDetail: 'findings' } : {}),
      // A scan that did not run every rule it selected: never a clean one.
      ...(notRunRules.length
        ? {
            incomplete: {
              reason: 'timeBudget',
              timeBudgetMs: scanTimeBudgetMs,
              rulesNotRun: notRunRules.length
            }
          }
        : {}),
      environment
    },
    url,
    title,
    timestamp,
    perfStats,
    contextSelector: ctxSelector,
    contextMatch,
    checksResults: reportedChecks,
    rulesResults,
    ...(standards.length ? { standards } : {}),
    overriddenBuiltinIds,
    skippedCustomRules,
    ...(notRunRules.length ? { notRun: notRunRules } : {})
  };
}

module.exports = {
  setOwnKey,
  ownKeyOf,
  isThenable,
  assertPageBuiltins,
  assertArrayFromFor,
  resolveCustomRules,
  runCore,
  runCoreSettled,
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
};
