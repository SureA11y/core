/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

// surea11y public API: the generated core surface verbatim, plus the
// helpers the reporters share for reading a result (a cross-frame result's
// frames, an occurrence's outcome, the findings that lean fail), and the
// hooks' scripts.
const core = require('./core');
const {
  flattenCrossFrameResult,
  occurrenceOutcome,
  occurrenceSeverity,
  reviewGroupOf,
  leaningFailures
} = require('./scan-result');
// The opt-in internals hook: a script an integrator runs in a page before
// its own scripts, so a scan can read the ElementInternals a custom element
// keeps private (src/core/internals-hook.js).
const { questionGroups } = require('./question-groups.js');
const { reviewTasks } = require('./review-tasks.js');
const { internalsHookScript } = require('./core/internals-hook.js');
// The opt-in listener hook: the same for the event listeners a page adds
// from script (src/core/listener-hook.js).
const { listenerHookScript } = require('./core/listener-hook.js');
// The opt-in live-region hook: records what a page's live regions are given
// (src/core/live-region-hook.js).
const { liveRegionHookScript } = require('./core/live-region-hook.js');
// Puts a page in the state a finding was made in, and out again, for a
// binding's screenshots (src/core/evidence-state.js).
const { evidenceState, EVIDENCE_STATES } = require('./core/evidence-state.js');
// The reason codes each hook decides or changes, for a binding's docs.
const { HOOK_REASON_CODES } = require('./hook-reason-codes.js');

// engineOptions.packs (src/pack.js): the Node entry points below run a scan,
// or answer a catalog question, on an engine prepared with the packs, with
// the rest of the options as given. Without packs they are core's own,
// called as they always were; src/pack.js is only loaded once packs are
// passed. runa11yCoreInPage stays core's: it is serialized into pages
// (page.evaluate), so it can't be wrapped.
// src/pack.js prepares packs with Node's own modules (fs, vm) and core's
// rule sources, so it is loaded through Node's require when packs are
// passed, out of a bundler's sight: a browser bundle of this entry (a
// Cypress spec) stays what it was without packs. Packs reach a page through
// packScript (@surea11y/core/pack), never through this entry.
function loadPacks() {
  const nodeRequire =
    typeof module === 'object' && module && typeof module.require === 'function'
      ? (id) => module.require(id)
      : null;
  if (!nodeRequire) {
    throw new Error(
      'engineOptions.packs needs Node: in a page, register the packs with packScript from @surea11y/core/pack and name them'
    );
  }
  return nodeRequire('./pack.js');
}

// An option of the caller's own, never one a page's script put on
// Object.prototype (round 12, R12F-1 to R12F-6).
function ownOption(engineOptions, key) {
  return engineOptions &&
    typeof engineOptions === 'object' &&
    Object.prototype.hasOwnProperty.call(engineOptions, key)
    ? engineOptions[key]
    : undefined;
}

function withPacks(engineOptions) {
  if (!engineOptions || typeof engineOptions !== 'object') return null;
  const packs = ownOption(engineOptions, 'packs');
  const { packs: given, ...rest } = engineOptions;
  void given;
  if (packs !== undefined && !Array.isArray(packs)) {
    const message =
      'engineOptions.packs must be a list of packs ([pack]), and is ' +
      (packs === null ? 'null' : typeof packs);
    if (require('./core/engine-options.js').strictOf(engineOptions)) {
      const err = new TypeError(message + ' (strictOptions)');
      err.code = 'INVALID_ENGINE_OPTIONS';
      throw err;
    }
    try {
      console.warn(`[surea11y] ${message}; it runs without packs.`);
    } catch {}
    return null;
  }
  if (!Array.isArray(packs) || !packs.length) return null;
  const engine = loadPacks().preparePacks(packs, {
    strict: require('./core/engine-options.js').strictOf(engineOptions)
  });
  for (const s of engine.skipped) {
    try {
      console.warn(`[surea11y] engineOptions.packs: ${s.name || 'a pack'} skipped: ${s.reason}`);
    } catch {}
  }
  return { engine, engineOptions: rest };
}

// A result of a scan with packs names them (engine.packs, as name@version),
// lists the core rules they replace with the overrides of customRules
// (overriddenBuiltinIds), and the packs it skipped (skippedPacks) when there
// are any.
function stampPacks(result, engine, given = []) {
  // The profiles of the packs it skipped: one a scan of several asked for
  // did not run because its pack was skipped, which the scan of each
  // profile, run before this stamp, could not tell from no such profile.
  const skippedNames = new Set(engine.skipped.map((s) => s && s.name).filter(Boolean));
  const skippedProfiles = new Set();
  for (const pack of Array.isArray(given) ? given : []) {
    // A pack that throws while read was skipped with its reason; reading it
    // again here must not throw out of the scan (round 8, NW-6).
    try {
      const named = pack && typeof pack === 'object' && pack.name;
      const id = named && pack.version ? `${pack.name}@${pack.version}` : named;
      if (!named || (!skippedNames.has(named) && !skippedNames.has(id))) continue;
      // A standard's profiles, or a checklist pack's own (its top-level
      // profiles, which its standard is made from).
      const profiles = pack.standard ? pack.standard.profiles : pack.profiles;
      for (const name of Object.keys(profiles && typeof profiles === 'object' ? profiles : {})) {
        skippedProfiles.add(String(name).replace(/[A-Z]/g, (c) => c.toLowerCase()));
      }
    } catch {
      continue;
    }
  }
  const notRun = (e) =>
    Array.isArray(ownOption(e, 'profilesNotRun')) && skippedProfiles.size
      ? {
          profilesNotRun: e.profilesNotRun.map((n) =>
            n &&
            n.reason === 'unknown-profile' &&
            skippedProfiles.has(String(n.profile).replace(/[A-Z]/g, (c) => c.toLowerCase()))
              ? { ...n, reason: 'pack-skipped' }
              : n
          )
        }
      : {};
  const stamp = (r) =>
    r && typeof r === 'object'
      ? {
          ...r,
          engine: { ...r.engine, packs: engine.packs.slice(), ...notRun(r.engine) },
          ...(engine.overrides.length
            ? {
                overriddenBuiltinIds: Array.from(
                  new Set((r.overriddenBuiltinIds || []).concat(engine.overrides))
                ).sort()
              }
            : {}),
          ...(engine.skipped.length ? { skippedPacks: engine.skipped.map((s) => ({ ...s })) } : {})
        }
      : r;
  return result && typeof result.then === 'function' ? result.then(stamp) : stamp(result);
}

// The steps for undecided findings (src/how-to-check.js) read core's review
// dictionaries from disk, so, as src/pack.js is, the module is loaded through
// Node's own require, which a browser bundle of this entry doesn't follow.
// There a result gets no steps from this entry: a binding whose code runs in
// a browser (a Cypress spec) calls applyHowToCheck from
// @surea11y/core/how-to-check with the dictionaries it imports. Asked for
// steps by name there, addHowToCheck and howToCheckFor say so once, since
// the caller expects steps and gets none; runDomRulesInPage, which adds them
// as a matter of course, stays silent, since a scan in a bundle is a
// legitimate use that never asked for them.
let howToCheckModule;
function loadHowToCheck() {
  if (howToCheckModule === undefined) {
    howToCheckModule = null;
    try {
      if (typeof module === 'object' && module && typeof module.require === 'function') {
        const id = './how-to-check.js';
        howToCheckModule = module.require(id);
      }
    } catch {
      howToCheckModule = null;
    }
  }
  return howToCheckModule;
}

let warnedNoHowToCheck = false;
function howToCheckOrWarn(name) {
  const m = loadHowToCheck();
  if (!m && !warnedNoHowToCheck) {
    warnedNoHowToCheck = true;
    try {
      console.warn(
        `[surea11y] ${name} adds no steps here: it reads the review dictionaries from disk, in Node. ` +
          'In a browser bundle, call applyHowToCheck(result, { en }) from @surea11y/core/how-to-check ' +
          'with the dictionaries from @surea11y/core/review/<locale>.'
      );
    } catch {}
  }
  return m;
}

function addHowToCheck(result, options) {
  const m = howToCheckOrWarn('addHowToCheck');
  return m ? m.addHowToCheck(result, options) : result;
}

function howToCheckFor(ruleId, reasonCode, locale, options) {
  const m = howToCheckOrWarn('howToCheckFor');
  return m ? m.howToCheckFor(ruleId, reasonCode, locale, options) : null;
}

// How a person assesses a criterion by hand (src/procedures.js) reads the
// procedures' dictionaries from disk, so it is loaded as the steps are, and
// in a browser bundle says once where to get it instead.
let proceduresModule;
let warnedNoProcedures = false;
function procedures(name, fallback) {
  if (proceduresModule === undefined) {
    proceduresModule = null;
    try {
      if (typeof module === 'object' && module && typeof module.require === 'function') {
        const id = './procedures.js';
        proceduresModule = module.require(id);
      }
    } catch {
      proceduresModule = null;
    }
  }
  if (proceduresModule) return proceduresModule[name];
  if (!warnedNoProcedures) {
    warnedNoProcedures = true;
    try {
      console.warn(
        `[surea11y] ${name} reads the procedures from disk, in Node. In a browser bundle, ` +
          'use @surea11y/core/procedures (proceduresFrom, listProceduresFrom, ' +
          'procedureChecklistFrom, procedureLanguagesFrom, relatedRequirements, renderProceduresFrom) with the dictionaries from ' +
          '@surea11y/core/procedures/<locale>.'
      );
    } catch {}
  }
  return () => fallback;
}

function proceduresFor(requirement, options) {
  return procedures('proceduresFor', null)(requirement, options);
}

function listProcedures(options) {
  return procedures('listProcedures', null)(options);
}

function procedureChecklist(options) {
  return procedures('procedureChecklist', null)(options);
}

function procedureLanguages(options) {
  return procedures('procedureLanguages', null)(options);
}

function relatedRequirements(requirement, options) {
  return procedures('relatedRequirements', [])(requirement, options);
}

function renderProcedures(input, options) {
  return procedures('renderProcedures', null)(input, options);
}

// A result gains its undecided findings' steps here, after the scan, with
// the packs it ran; a result that is a promise, once it settles. Without
// Node it is returned as it is, silently.
function withHowToCheck(result, engineOptions) {
  const packs = Array.isArray(ownOption(engineOptions, 'packs')) ? engineOptions.packs : null;
  const withSteps = (r) => {
    const m = loadHowToCheck();
    return m ? m.addHowToCheck(r, packs ? { packs } : undefined) : r;
  };
  return result && typeof result.then === 'function' ? result.then(withSteps) : withSteps(result);
}

function runDomRulesInPage(pageUrl, contextSelector, engineOptions, runOnly) {
  return withHowToCheck(
    scanInPage(pageUrl, contextSelector, engineOptions, runOnly),
    engineOptions
  );
}

function scanInPage(pageUrl, contextSelector, engineOptions, runOnly) {
  const p = withPacks(engineOptions);
  if (!p) {
    // packs: [] is a scan without packs, and reads as one: not echoed.
    let options = engineOptions;
    const packs = ownOption(options, 'packs');
    if (Array.isArray(packs) && !packs.length) {
      const { packs: none, ...rest } = options;
      void none;
      options = rest;
    }
    return core.runDomRulesInPage(pageUrl, contextSelector, options, runOnly);
  }
  return stampPacks(
    p.engine.runtime.runDomRulesInPage(pageUrl, contextSelector, p.engineOptions, runOnly),
    p.engine,
    ownOption(engineOptions, 'packs')
  );
}

function getCheckDefById(ruleId, engineOptions) {
  const p = withPacks(engineOptions);
  return p
    ? p.engine.runtime.getCheckDefById(ruleId, p.engineOptions)
    : core.getCheckDefById(ruleId, engineOptions);
}

function getChecksCatalog(engineOptions) {
  const p = withPacks(engineOptions);
  return p
    ? p.engine.runtime.getChecksCatalog(p.engineOptions)
    : core.getChecksCatalog(engineOptions);
}

function getRulesCatalog(engineOptions) {
  const p = withPacks(engineOptions);
  return p
    ? p.engine.runtime.getRulesCatalog(p.engineOptions)
    : core.getRulesCatalog(engineOptions);
}

function getCompositeRuleById(ruleId, engineOptions) {
  const p = withPacks(engineOptions);
  return p
    ? p.engine.runtime.getCompositeRuleById(ruleId, p.engineOptions)
    : core.getCompositeRuleById(ruleId, engineOptions);
}

function getChecksForRunOnly(runOnly, engineOptions) {
  const p = withPacks(engineOptions);
  return p
    ? p.engine.runtime.getChecksForRunOnly(runOnly, p.engineOptions)
    : core.getChecksForRunOnly(runOnly, engineOptions);
}

function getRulesForRunOnly(runOnly, engineOptions) {
  const p = withPacks(engineOptions);
  return p
    ? p.engine.runtime.getRulesForRunOnly(runOnly, p.engineOptions)
    : core.getRulesForRunOnly(runOnly, engineOptions);
}

function getTestsForRunOnly(runOnly, engineOptions) {
  const p = withPacks(engineOptions);
  return p
    ? p.engine.runtime.getTestsForRunOnly(runOnly, p.engineOptions)
    : core.getTestsForRunOnly(runOnly, engineOptions);
}

// Every name is listed, each as a plain identifier: Node's ESM loader finds
// a CommonJS module's named exports by reading this object literal, and a
// spread (...core) or a member (core.ENGINE_TAG) hides the names from it, so
// `import { CHECK_DEFS } from '@surea11y/core'` failed (round 9, A9-1).
const {
  ENGINE_TAG,
  SCHEMA_VERSION,
  DEFAULT_POLICY,
  POLICY_CONTRACTS,
  resolvePolicy,
  CHECK_DEFS,
  TEST_DEFS,
  COMPOSITE_RULES,
  getLocaleCoverage,
  getProfileWcagTarget,
  runa11yCoreInPage,
  runa11yCoreAcrossFrames,
  a11yCoreEnableFrameResponder,
  waitForPageReady,
  preloadStyleSheets,
  getMargins,
  getAnnouncements,
  __internal
} = core;

module.exports = {
  ENGINE_TAG,
  SCHEMA_VERSION,
  DEFAULT_POLICY,
  POLICY_CONTRACTS,
  resolvePolicy,
  CHECK_DEFS,
  TEST_DEFS,
  COMPOSITE_RULES,
  getLocaleCoverage,
  getProfileWcagTarget,
  runa11yCoreInPage,
  runa11yCoreAcrossFrames,
  a11yCoreEnableFrameResponder,
  waitForPageReady,
  preloadStyleSheets,
  getMargins,
  getAnnouncements,
  __internal,
  getCheckDefById,
  getChecksCatalog,
  getRulesCatalog,
  getCompositeRuleById,
  getChecksForRunOnly,
  getRulesForRunOnly,
  getTestsForRunOnly,
  runDomRulesInPage,
  addHowToCheck,
  howToCheckFor,
  proceduresFor,
  listProcedures,
  procedureChecklist,
  procedureLanguages,
  relatedRequirements,
  renderProcedures,
  flattenCrossFrameResult,
  occurrenceOutcome,
  occurrenceSeverity,
  reviewGroupOf,
  leaningFailures,
  questionGroups,
  reviewTasks,
  internalsHookScript,
  listenerHookScript,
  liveRegionHookScript,
  evidenceState,
  EVIDENCE_STATES,
  HOOK_REASON_CODES
};
