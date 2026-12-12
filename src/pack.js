/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * Packs: rules, variants of core's rules, a standard and dictionaries that
 * come from outside core, passed to a scan as engineOptions.packs. A pack is a
 * plain object (definePack documents and checks its shape); a scan with packs
 * runs on an engine of its own, over core's catalog with the packs' added,
 * prepared by the same steps the build uses (src/core/prepare-catalog.js) and
 * kept for the next scan with the same packs.
 *
 *   const { definePack } = require('@surea11y/core/pack');
 *   module.exports = definePack({
 *     name: '@acme/a11y-rules',
 *     version: '1.2.0',
 *     namespace: 'acme',          // every rule id starts with 'acme-'
 *     core: '^1.11.0',            // the core versions it works with
 *     rules: [...],               // rule modules, as core's (a `from` makes a variant)
 *     standard: {...},            // a registry entry (src/coverage/standards.js)
 *     dictionaries: { en: {...}, fr: {...} }
 *   });
 */

const core = require('./core.js');
const { version: CORE_VERSION } = require('../package.json');
const { taggedTemplateSpans } = require('./tagged-template-spans.js');
const path = require('node:path');
const { experimentalUses } = require('./experimental.js');
const { checkStandardData, standardFromData, standardDataOf } = require('./standard-data.js');
const { deriveStandard } = require('./derive-standard.js');
const { standardLawProblems, lawOf } = require('./laws.js');
const { NORMATIVE_STANDARDS, createRegistry } = require('./coverage/standards.js');
const {
  languageProblems,
  languagesOf,
  packTranslationCoverage,
  withTitleKeys
} = require('./pack-languages.js');
const {
  prepareStandards,
  prepareRules,
  prepareComposites,
  prepareProfiles,
  optInOwnership,
  catalogHelpUrl,
  catalogData,
  toCheckDefs,
  validateCompositeMembers,
  mergeDictionaries
} = require('./core/prepare-catalog.js');
const { settingsProblems } = require('./core/rule-variants.js');
const { ruleMappedStandard } = require('./profile-kit.js');
const { wcagTags, WCAG_CRITERIA } = require('./wcag.js');
const { PROCEDURES, TOOLS } = require('./procedures/registry.js');
const { FACETS } = require('./coverage/wcag-facets.js');
const {
  claimsOf,
  ownRulesOf,
  prefixOfKey,
  sameReview,
  standardReviewKeys,
  standardReviewStem
} = require('./pack-review.js');
const { placeholderNames, placeholderProblems } = require('./review-placeholders.js');

const PACK_KEYS = [
  'name',
  'version',
  'namespace',
  'core',
  'title',
  'description',
  'rules',
  'variants',
  'overrides',
  'standard',
  'profiles',
  'rollups',
  'probes',
  'dictionaries',
  'uses'
];

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// The packs a pack uses (pack.uses): those it names, then the
// ones they use, each once, nearest first. A cycle stops the walk; usesProblems
// reports it.
function usedPacks(pack) {
  const out = [];
  const seen = new Set([pack]);
  const walk = (p) => {
    for (const used of Array.isArray(p.uses) ? p.uses : []) {
      if (!isObject(used) || seen.has(used)) continue;
      seen.add(used);
      out.push(used);
      walk(used);
    }
  };
  walk(pack);
  return out;
}

// What is wrong with pack.uses: not a list of packs, a pack that isn't
// valid, one that is the pack itself or uses it back (a cycle), or two
// versions of one pack along the chain.
function usesProblems(pack) {
  if (pack.uses === undefined) return [];
  if (!Array.isArray(pack.uses)) return ['uses must be a list of the packs it builds on'];
  // A cycle first: checking the packs of one would never end.
  const chain = usedPacks(pack);
  if (
    pack.uses.includes(pack) ||
    chain.some((p) => p.name === pack.name || usedPacks(p).includes(pack))
  ) {
    return ['uses goes round in a circle: a pack it uses uses it back, or is the pack itself'];
  }
  const problems = [];
  pack.uses.forEach((used, i) => {
    const at = `uses[${i}]`;
    if (!isObject(used)) return problems.push(`${at} must be a pack, not ${JSON.stringify(used)}`);
    const own = packProblems(used, false, false);
    if (own.length)
      problems.push(`${at} (${used.name || 'a pack'}) is not valid: ${own.join('; ')}`);
  });
  const byName = new Map();
  for (const p of chain) {
    const other = byName.get(p.name);
    if (other && other.version !== p.version) {
      problems.push(`uses reaches two versions of ${p.name}: ${other.version} and ${p.version}`);
    }
    byName.set(p.name, p);
  }
  return problems;
}

const ACTS = ['count', 'cantTell', 'fail', 'ignore'];

/**
 * Problems with a standard's rollup's meta.contributions, the rules it
 * judges by their findings: { [ruleId]: { default, codes, findings } }, each
 * act 'count', 'cantTell', 'fail' or 'ignore', or { act, requirements } naming
 * requirements of the rollup's own meta.standardMappings. `at` starts each
 * message.
 */
function contributionProblems(rollup, at) {
  const out = [];
  const contributions = rollup.meta.contributions;
  if (!isObject(contributions)) return [`${at}: contributions must be an object of rule ids`];
  const checksIds = Array.isArray(rollup.checksIds) ? rollup.checksIds : [];
  const own = new Set(
    (Array.isArray(rollup.meta.standardMappings) ? rollup.meta.standardMappings : [])
      .filter(isObject)
      .map((m) => String(m.requirement))
  );
  const actProblems = (act, where) => {
    const value = isObject(act) ? act.act : act;
    if (!ACTS.includes(value)) {
      return [`${where} must be ${ACTS.map((a) => `'${a}'`).join(', ')} or { act, requirements }`];
    }
    if (!isObject(act) || act.requirements === undefined) return [];
    if (!Array.isArray(act.requirements) || !act.requirements.length) {
      return [`${where}: requirements must name at least one of the rollup's requirements`];
    }
    return act.requirements
      .filter((id) => !own.has(String(id)))
      .map((id) => `${where}: requirements names ${id}, which the rollup does not`);
  };
  for (const [ruleId, c] of Object.entries(contributions)) {
    const where = `${at} contributions.${ruleId}`;
    if (!checksIds.includes(ruleId)) {
      out.push(`${where}: ${ruleId} is not one of its checksIds`);
      continue;
    }
    if (!isObject(c)) {
      out.push(`${where} must be { default, codes, findings }`);
      continue;
    }
    out.push(...actProblems(c.default, `${where}.default`));
    if (c.codes !== undefined) {
      if (!isObject(c.codes)) out.push(`${where}.codes must be an object of reason codes`);
      else
        for (const [code, act] of Object.entries(c.codes)) {
          out.push(...actProblems(act, `${where}.codes.${code}`));
        }
    }
    if (c.findings !== undefined) {
      if (!Array.isArray(c.findings)) {
        out.push(`${where}.findings must be a list`);
        continue;
      }
      c.findings.forEach((f, i) => {
        const fAt = `${where}.findings[${i}]`;
        if (!isObject(f) || !isObject(f.when) || !Object.keys(f.when).length) {
          out.push(`${fAt}: when must name at least one field`);
          return;
        }
        for (const [path, value] of Object.entries(f.when)) {
          if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) {
            out.push(`${fAt}: when.${path} must be a string, number, boolean or null`);
          }
        }
        out.push(...actProblems(f.act, `${fAt}.act`));
      });
    }
  }
  return out;
}

// What a pack's names and ids may be. Ids are core's shape: lowercase letters
// and digits in parts joined by "-", dots allowed within a part (sample-1.0);
// a rollup id may keep the capitals of its requirement's number (S1, A.1).
const ID = /^[a-z0-9]+(\.[a-z0-9]+)*(-[a-z0-9]+(\.[a-z0-9]+)*)*$/;

// What is wrong with a profile name: its namespace first, then the
// characters it may have, so the message names the problem it has.
function profileNameProblem(name, ns) {
  if (!name.startsWith(ns + '-')) return `profile name "${name}" must start with "${ns}-"`;
  return `profile name "${name}" may have only lowercase letters, digits, dots and hyphens, as "${ns}-1.0"`;
}
const ROLLUP_ID = /^[A-Za-z0-9]+(\.[A-Za-z0-9]+)*(-[A-Za-z0-9]+(\.[A-Za-z0-9]+)*)*$/;
// npm's rules for a package name: lowercase, a scope or none, no spaces.
const PACKAGE_NAME = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
// A whole version, as npm writes one: 1.0.0, 1.0.0-rc.1, 1.0.0+build.5.
const WHOLE_VERSION =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?(\+[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$/;
const WCAG_SC = new Set(WCAG_CRITERIA.map((c) => c.sc));

// --- core versions ------------------------------------------------------------

// Versions and ranges as npm reads them (node-semver, without its loose or
// includePrerelease options), so a pack's `core` means what it means in its
// package.json. One difference: an empty range, or an empty alternative of
// one ("^1.0.0 ||"), which npm reads as any version, is no range here.
const NUMERIC = '0|[1-9]\\d*';
const PRE_ID = `(?:${NUMERIC}|\\d*[A-Za-z-][0-9A-Za-z-]*)`;
const PRERELEASE = `(?:-(${PRE_ID}(?:\\.${PRE_ID})*))`;
const BUILD = '(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)';
const VERSION = new RegExp(`^v?(${NUMERIC})\\.(${NUMERIC})\\.(${NUMERIC})${PRERELEASE}?${BUILD}?$`);
const X_ID = `(?:x|X|\\*|${NUMERIC})`;
const PARTIAL = new RegExp(
  `^[v=]*(${X_ID})(?:\\.(${X_ID})(?:\\.(${X_ID})${PRERELEASE}?${BUILD}?)?)?$`
);
const WHOLE = /^v?\d/;
const BUILD_ANYWHERE = new RegExp(BUILD, 'g');
const OPERATORS = ['<=', '>=', '<', '>', '=', '~>', '~', '^'];

// [major, minor, patch, prerelease ids], or null.
function parseVersion(v) {
  const m = VERSION.exec(String(v).trim());
  if (!m) return null;
  const nums = [m[1], m[2], m[3]].map(Number);
  if (nums.some((n) => n > Number.MAX_SAFE_INTEGER)) return null;
  return [...nums, m[4] ? m[4].split('.') : []];
}

function comparePrerelease(a, b) {
  if (!a.length || !b.length) return a.length ? -1 : b.length ? 1 : 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i >= a.length) return -1;
    if (i >= b.length) return 1;
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) return Number(x) < Number(y) ? -1 : 1;
    if (xn !== yn) return xn ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

function compareVersions(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return comparePrerelease(a[3], b[3]);
}

const isX = (id) => id === undefined || id === 'x' || id === 'X' || id === '*';
const ANY = { any: true };
const NOTHING = { op: '<', v: [0, 0, 0, ['0']] };
const at = (op, M, m, p, pre = []) => ({ op, v: [Number(M), Number(m), Number(p), pre] });
const preOf = (s) => (s ? s.split('.') : []);

// The comparators one partial version with an operator stands for, or null.
function desugar(op, text) {
  const m = PARTIAL.exec(text);
  if (!m) return null;
  const [, M, mi, p, pr] = m;
  const xM = isX(M);
  const xm = xM || isX(mi);
  const xp = xm || isX(p);
  const up = (n) => Number(n) + 1;
  if (op === '^') {
    if (xM) return [ANY];
    if (xm) return [at('>=', M, 0, 0), at('<', up(M), 0, 0, ['0'])];
    if (xp) {
      return M === '0'
        ? [at('>=', M, mi, 0), at('<', M, up(mi), 0, ['0'])]
        : [at('>=', M, mi, 0), at('<', up(M), 0, 0, ['0'])];
    }
    const low = at('>=', M, mi, p, preOf(pr));
    if (M !== '0') return [low, at('<', up(M), 0, 0, ['0'])];
    if (mi !== '0') return [low, at('<', M, up(mi), 0, ['0'])];
    return [low, at('<', M, mi, up(p), ['0'])];
  }
  if (op === '~' || op === '~>') {
    if (xM) return [ANY];
    if (xm) return [at('>=', M, 0, 0), at('<', up(M), 0, 0, ['0'])];
    if (xp) return [at('>=', M, mi, 0), at('<', M, up(mi), 0, ['0'])];
    return [at('>=', M, mi, p, preOf(pr)), at('<', M, up(mi), 0, ['0'])];
  }
  // An x-range, alone or after <, <=, >, >= or =. A number after an x
  // (1.x.0, *.1) is none, as npm reads it.
  if ((isX(M) && !isX(mi)) || (isX(mi) && p !== undefined && !isX(p))) return null;
  let gtlt = op === '=' && xp ? '' : op;
  if (xM) return gtlt === '>' || gtlt === '<' ? [NOTHING] : [ANY];
  if (gtlt && xp) {
    let [vM, vm] = [Number(M), xm ? 0 : Number(mi)];
    let pre = [];
    if (gtlt === '>') {
      gtlt = '>=';
      if (xm) [vM, vm] = [vM + 1, 0];
      else vm += 1;
    } else if (gtlt === '<=') {
      gtlt = '<';
      if (xm) [vM, vm] = [vM + 1, 0];
      else vm += 1;
    }
    if (gtlt === '<') pre = ['0'];
    return [at(gtlt, vM, vm, 0, pre)];
  }
  if (xm) return [at('>=', M, 0, 0), at('<', up(M), 0, 0, ['0'])];
  if (xp) return [at('>=', M, mi, 0), at('<', M, up(mi), 0, ['0'])];
  // A whole version is kept as written, so only a "v" may lead it.
  if (!WHOLE.test(text)) return null;
  return [at(gtlt || '=', M, mi, p, preOf(pr))];
}

// The comparators of one alternative ("1.0.0 - 2.x", ">= 1.2 <2"), or null.
function parseAlternative(text) {
  const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(text);
  if (hyphen) {
    const from = PARTIAL.exec(hyphen[1]);
    const to = PARTIAL.exec(hyphen[2]);
    if (from && to) {
      const out = [];
      const [, fM, fm, fp, fpr] = from;
      if (!isX(fM)) {
        if (isX(fm)) out.push(at('>=', fM, 0, 0));
        else if (isX(fp)) out.push(at('>=', fM, fm, 0));
        else if (WHOLE.test(hyphen[1])) out.push(at('>=', fM, fm, fp, preOf(fpr)));
        else return null;
      }
      const [, tM, tm, tp, tpr] = to;
      if (!isX(tM)) {
        if (isX(tm)) out.push(at('<', Number(tM) + 1, 0, 0, ['0']));
        else if (isX(tp)) out.push(at('<', tM, Number(tm) + 1, 0, ['0']));
        else if (WHOLE.test(hyphen[2])) out.push(at('<=', tM, tm, tp, preOf(tpr)));
        else return null;
      }
      return out.length ? out : [ANY];
    }
  }
  // An operator may stand apart from its version (">= 1.2.3", "^ 1.2").
  const words = text.split(/\s+/);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    let word = words[i];
    if (OPERATORS.includes(word) && i + 1 < words.length) word += words[++i];
    const op = OPERATORS.find((o) => word.startsWith(o)) || '';
    const comparators = desugar(op, word.slice(op.length));
    if (!comparators) return null;
    out.push(...comparators);
  }
  return out;
}

function holds(c, v) {
  if (c.any) return true;
  const d = compareVersions(v, c.v);
  switch (c.op) {
    case '>=':
      return d >= 0;
    case '>':
      return d > 0;
    case '<=':
      return d <= 0;
    case '<':
      return d < 0;
    default:
      return d === 0;
  }
}

// Whether `version` is in `range`, as npm decides: alternatives joined by
// ||, each an x-range (1.x, 1.2, *), a caret or tilde range, a hyphen range
// (1.0.0 - 2.x) or comparisons (>=, >, <=, <, =) separated by spaces, all of
// which must hold. A prerelease version is in an alternative only when one of
// its comparators names a prerelease of the same version. Null for a range it
// can't read, or a version that isn't one.
function satisfiesRange(version, range) {
  const v = parseVersion(version);
  if (!v || typeof range !== 'string' || !range.trim()) return null;
  const alternatives = [];
  for (const alt of range.split('||')) {
    // Build metadata is dropped wherever it is, as npm drops it.
    const text = alt.replace(BUILD_ANYWHERE, '').trim();
    if (!text) return null;
    const comparators = parseAlternative(text);
    if (!comparators) return null;
    alternatives.push(comparators);
  }
  // An alternative that allows any version (*, x, >=0.0.0) makes the whole
  // range any version, as npm reads it: a prerelease then matches none.
  const isAny = (c) => c.any || (c.op === '>=' && !c.v[0] && !c.v[1] && !c.v[2] && !c.v[3].length);
  if (alternatives.length > 1 && alternatives.some((set) => set.every(isAny))) {
    return !v[3].length;
  }
  return alternatives.some((set) => {
    if (!set.every((c) => holds(c, v))) return false;
    if (!v[3].length) return true;
    return set.some(
      (c) => !c.any && c.v[3].length && c.v[0] === v[0] && c.v[1] === v[1] && c.v[2] === v[2]
    );
  });
}

// --- a pack's shape -------------------------------------------------------------

// What is wrong with a profile's exclude: { rules: [ruleId], criteria: [sc] },
// either list optional.
function excludeProblems(exclude, where) {
  if (exclude === undefined) return [];
  if (!isObject(exclude)) return [`${where}.exclude must be { rules: [...], criteria: [...] }`];
  const problems = [];
  for (const key of Object.keys(exclude)) {
    const list = exclude[key];
    if (key !== 'rules' && key !== 'criteria') {
      problems.push(`${where}.exclude takes rules and criteria, not ${key}`);
    } else if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) {
      problems.push(
        `${where}.exclude.${key} must be a list of ${key === 'rules' ? 'rule ids' : 'criteria'}`
      );
    }
  }
  return problems;
}

// What is wrong with a profile's wcagVersion: the WCAG version its scans are
// judged by, one of the versions engineOptions.wcagVersion takes.
const WCAG_VERSIONS = ['2.0', '2.1', '2.2'];
function wcagVersionProblems(wcagVersion, where) {
  if (wcagVersion === undefined || WCAG_VERSIONS.includes(wcagVersion)) return [];
  return [
    `${where}.wcagVersion must be one of ${WCAG_VERSIONS.join(', ')}, not ${JSON.stringify(wcagVersion)}`
  ];
}

// keepsParsing, when given, is true or false.
function keepsParsingProblems(keepsParsing, where) {
  if (keepsParsing === undefined || typeof keepsParsing === 'boolean') return [];
  return [`${where}.keepsParsing must be true or false, not ${JSON.stringify(keepsParsing)}`];
}

// What is wrong with a pack, as messages; none for a pack that can be
// prepared. Whether its rules, standard and dictionaries hold together with
// core's is found by preparing it, as a scan does (preparationProblems). It
// also reports what doesn't keep the pack from loading but reads wrong: a
// rule's steps that a dictionary translates only in part
// (reviewPartialProblems), a profile field no profile has, a tag that
// selects nothing.
function checkPack(pack) {
  return packProblems(pack, true, true, true);
}

// What keeps a pack from being loaded: checkPack's problems without those it
// only reports. A scan and describePacks go by it; a scan then prepares the
// pack itself (preparePacks).
function loadProblems(pack) {
  return packProblems(pack, true, false, false);
}

// The keys a profile has: a checklist's (pack.profiles), and a standard's,
// which adds the version it targets, its mapped rules and its law.
const CHECKLIST_PROFILE_KEYS = [
  'tags',
  'rules',
  'exclude',
  'severity',
  'wcagVersion',
  'keepsParsing'
];
const STANDARD_PROFILE_KEYS = CHECKLIST_PROFILE_KEYS.concat(['version', 'mappedRules', 'law']);

// What preparing a pack for a scan finds, as a scan prepares it, with the
// packs it uses: a variant whose from names no rule, or a rule without
// settings; a profile's rules, severity or exclude.rules naming no rule, or
// a severity no level; a rollup grouping no rule. A scan skips such a pack,
// so definePack and checkPack refuse it (round 9, A9-9). With withReported,
// it also reports what reads wrong: a profile key no profile has, and a tag
// in a profile's tags that no rule or rollup carries, which selects nothing.
function preparationProblems(pack, withReported) {
  let catalog;
  try {
    catalog = prepareCatalog([...usedPacks(pack).reverse(), pack]);
  } catch (e) {
    const message = e && e.message ? e.message : String(e);
    // "profiles:\n  a\n  b" is a list under its heading: a problem each.
    const [head, ...lines] = message.split('\n  ');
    if (!lines.length || !head.endsWith(':')) return [message];
    return lines.map((line) => `${head} ${line}`);
  }
  if (!withReported) return [];
  const problems = [];
  // The WCAG tags wcagTags gives are known whether or not a rule carries
  // one yet: a profile names a version and its levels by them.
  const tags = new Set(['2.0', '2.1', '2.2'].flatMap((v) => wcagTags(v, ['A', 'AA', 'AAA'])));
  for (const d of catalog.checkDefs.concat(catalog.composites)) {
    const own = d && (Array.isArray(d.tags) ? d.tags : d.meta && d.meta.tags);
    for (const t of Array.isArray(own) ? own : []) tags.add(t);
  }
  const groups = [
    ['profiles', pack.profiles, CHECKLIST_PROFILE_KEYS],
    [
      'standard.profiles',
      isObject(pack.standard) ? pack.standard.profiles : undefined,
      STANDARD_PROFILE_KEYS
    ]
  ];
  for (const [where, profiles, keys] of groups) {
    for (const [name, profile] of Object.entries(isObject(profiles) ? profiles : {})) {
      if (!isObject(profile)) continue;
      for (const key of Object.keys(profile)) {
        if (!keys.includes(key)) {
          problems.push(
            `${where}.${name} has no field "${key}"; a profile takes ${keys.join(', ')}`
          );
        }
      }
      for (const tag of Array.isArray(profile.tags) ? profile.tags : []) {
        if (typeof tag === 'string' && tag !== pack.namespace && !tags.has(tag)) {
          problems.push(`${where}.${name}: no rule carries the tag ${tag}, so it selects nothing`);
        }
      }
    }
  }
  return problems;
}

// What is wrong with a rule's meta.review, the steps a person follows to
// answer each of its undecided findings, by reason code: 1 to 6 steps, a
// passWhen and a failWhen, as core's own rules' (scripts/validate-rule.js),
// on a rule with a titleKey. A rule that declares its reason codes
// (meta.reasonCodes) gives steps only for a code it declares or its
// runInPage names; one that declares none is checked for shape alone, so
// codes built in a helper or another module need not be written into
// runInPage. A variant gives its base's codes, and is checked for shape.
function reviewProblems(rule, where) {
  const meta = isObject(rule.meta) ? rule.meta : null;
  if (!meta || meta.review === undefined) return [];
  const review = meta.review;
  if (!isObject(review)) {
    return [
      `${where}: ${rule.id}'s meta.review must be an object of reason code -> { steps, passWhen, failWhen }`
    ];
  }
  const problems = [];
  const titleKey = isObject(meta.i18n) ? meta.i18n.titleKey : undefined;
  if (typeof titleKey !== 'string' || !/^.+_title$/.test(titleKey)) {
    problems.push(
      `${where}: ${rule.id}'s meta.review needs meta.i18n.titleKey, ending in _title: its prefix keys the steps`
    );
  }
  const declared = Array.isArray(meta.reasonCodes)
    ? meta.reasonCodes.filter((c) => typeof c === 'string')
    : null;
  const source = typeof rule.runInPage === 'function' ? String(rule.runInPage) : '';
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  for (const [code, entry] of Object.entries(review)) {
    const at = `${where}: ${rule.id}'s meta.review.${code}`;
    if (!/^[A-Za-z0-9_]+$/.test(code)) {
      problems.push(`${at}: a reason code is letters, digits and _`);
      continue;
    }
    if (declared && !declared.includes(code) && !source.includes(code)) {
      problems.push(
        `${at}: "${code}" is not a reason code of this rule (not in its meta.reasonCodes, nor named in its runInPage)`
      );
    }
    if (!isObject(entry)) {
      problems.push(`${at} must be { steps, passWhen, failWhen }`);
      continue;
    }
    if (
      !Array.isArray(entry.steps) ||
      entry.steps.length < 1 ||
      entry.steps.length > 6 ||
      !entry.steps.every(text)
    ) {
      problems.push(`${at}.steps must list 1 to 6 steps, each a non-empty string`);
    }
    if (!text(entry.passWhen)) problems.push(`${at}.passWhen must be a non-empty string`);
    if (!text(entry.failWhen)) problems.push(`${at}.failWhen must be a non-empty string`);
    problems.push(...entryPlaceholderProblems(entry, at));
    problems.push(...filingProblems(rule, review, code, entry, at));
  }
  return problems;
}

// What is wrong with the placeholders ({{name|text}}) of a review entry's
// steps, passWhen and failWhen.
function entryPlaceholderProblems(entry, at) {
  const problems = [];
  const texts = [
    ...(Array.isArray(entry.steps) ? entry.steps.map((t, i) => [`steps[${i}]`, t]) : []),
    ['passWhen', entry.passWhen],
    ['failWhen', entry.failWhen]
  ];
  for (const [field, t] of texts) {
    for (const p of placeholderProblems(t)) problems.push(`${at}.${field}: ${p}`);
  }
  return problems;
}

// The codes of each core rule core gives steps for (src/procedures): the
// codes a finding of it can be undecided with, by rule id.
let coreReviewCodes = null;
function coreReviewCodesOf() {
  if (coreReviewCodes) return coreReviewCodes;
  coreReviewCodes = new Map();
  const visit = (node) => {
    if (!isObject(node)) return;
    if (isObject(node.variants)) {
      for (const [ruleId, codes] of Object.entries(node.variants)) {
        if (!coreReviewCodes.has(ruleId)) coreReviewCodes.set(ruleId, new Set());
        for (const code of Array.isArray(codes) ? codes : []) coreReviewCodes.get(ruleId).add(code);
      }
    }
    for (const [key, child] of Object.entries(node)) if (key !== 'variants') visit(child);
  };
  visit(PROCEDURES);
  return coreReviewCodes;
}

// standard.review: the standard's own steps for core rules' undecided
// codes, { ruleId: { CODE: { steps, passWhen, failWhen } } }, in English,
// read in place of core's for a finding only the standard's profiles ask
// about. Each rule is a core rule and each code one core gives steps for.
function standardReviewProblems(review) {
  if (review === undefined) return [];
  const shape = 'standard.review must be { ruleId: { CODE: { steps, passWhen, failWhen } } }';
  if (!isObject(review)) return [shape];
  const problems = [];
  const codes = coreReviewCodesOf();
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  for (const [ruleId, byCode] of Object.entries(review)) {
    if (!isObject(byCode)) {
      problems.push(shape);
      continue;
    }
    if (!codes.has(ruleId)) {
      problems.push(
        `standard.review.${ruleId}: no core rule of that id gives steps (src/procedures); a pack rule writes its own in meta.review`
      );
      continue;
    }
    for (const [code, entry] of Object.entries(byCode)) {
      const at = `standard.review.${ruleId}.${code}`;
      if (!codes.get(ruleId).has(code)) {
        problems.push(`${at}: "${code}" is not a code ${ruleId} gives steps for`);
        continue;
      }
      if (!isObject(entry)) {
        problems.push(`${at} must be { steps, passWhen, failWhen }`);
        continue;
      }
      if (
        !Array.isArray(entry.steps) ||
        entry.steps.length < 1 ||
        entry.steps.length > 6 ||
        !entry.steps.every(text)
      ) {
        problems.push(`${at}.steps must list 1 to 6 steps, each a non-empty string`);
      }
      if (!text(entry.passWhen)) problems.push(`${at}.passWhen must be a non-empty string`);
      if (!text(entry.failWhen)) problems.push(`${at}.failWhen must be a non-empty string`);
      problems.push(...entryPlaceholderProblems(entry, at));
    }
  }
  return problems;
}

// Where a reason code's steps go in the procedures (docs/PROCEDURES.md): its
// entry's facet, one the rule claims in meta.coverage, and criterion, the
// criterion or requirement it claims that facet under, where it claims it
// under several. A rule that names the facet of one code names every code's,
// where it claims several facets; one that names none files its codes under
// its one facet, or, claiming several, under none, as before facet existed.
function filingProblems(rule, review, code, entry, at) {
  const claims = claimsOf(rule);
  const list = (keys) => keys.map((k) => JSON.stringify(k)).join(', ');
  if (entry.facet === undefined) {
    if (entry.criterion !== undefined) return [`${at}.criterion needs the facet it is for`];
    const named = Object.values(review).some((e) => isObject(e) && e.facet !== undefined);
    return named && claims.length > 1
      ? [
          `${at} needs facet: ${rule.id} claims several facets and names the facet of its other codes`
        ]
      : [];
  }
  const under = claims.filter((c) => c.facet === entry.facet);
  if (typeof entry.facet !== 'string' || !under.length) {
    return [
      `${at}.facet ${JSON.stringify(entry.facet)} is not a facet ${rule.id} claims in meta.coverage`
    ];
  }
  if (entry.criterion === undefined) {
    return under.length > 1
      ? [
          `${at}.criterion must say which of ${list(under.map((c) => c.key))} the facet ${entry.facet} is under`
        ]
      : [];
  }
  return under.some((c) => c.key === entry.criterion)
    ? []
    : [
        `${at}.criterion ${JSON.stringify(entry.criterion)}: ${rule.id} claims ${entry.facet} under ${list(under.map((c) => c.key))}`
      ];
}

// meta.coverage.facetsByRequirement: the facets of its pack's own
// requirements a rule claims, by requirement, each one of the facets that
// requirement gives in standard.procedures (in any version).
function requirementClaimProblems(pack, rule, where) {
  const coverage = isObject(rule.meta) ? rule.meta.coverage : undefined;
  const claims = isObject(coverage) ? coverage.facetsByRequirement : undefined;
  if (claims === undefined) return [];
  const at = `${where}: ${rule.id}'s meta.coverage.facetsByRequirement`;
  if (!isObject(claims)) return [`${at} must be { requirement: [facet ids] }`];
  const st = isObject(pack.standard) ? pack.standard : null;
  if (!st || !isObject(st.procedures)) {
    return [
      `${at} needs the pack's standard to give its requirements' facets in standard.procedures`
    ];
  }
  const problems = [];
  for (const [id, facets] of Object.entries(claims)) {
    if (!Array.isArray(facets) || !facets.length || !facets.every((f) => typeof f === 'string')) {
      problems.push(`${at}[${JSON.stringify(id)}] must list facet ids`);
      continue;
    }
    const own = new Set();
    for (const requirements of Object.values(st.procedures)) {
      const entry = isObject(requirements) ? requirements[id] : null;
      if (isObject(entry) && Array.isArray(entry.facets)) {
        for (const f of entry.facets) if (isObject(f)) own.add(f.id);
      }
    }
    if (!own.size) {
      problems.push(
        `${at}: ${JSON.stringify(id)} is no requirement with facets of its own in standard.procedures`
      );
      continue;
    }
    for (const f of facets) {
      if (!own.has(f)) {
        problems.push(
          `${at}[${JSON.stringify(id)}]: ${JSON.stringify(f)} is not one of its facets`
        );
      }
    }
  }
  return problems;
}

// A rule's meta.severities (docs/RULE_AUTHORING.md): each entry a level, a
// camelCase key of its own, and when and why; a message key it names is in
// the pack's English dictionary. A scan would drop a malformed entry, and the
// findings that name it would lose their severity without a word.
const SEVERITY_LEVELS = ['minor', 'moderate', 'serious', 'critical'];
function severitiesProblems(pack, rule, where) {
  const list = isObject(rule.meta) ? rule.meta.severities : undefined;
  if (list === undefined) return [];
  if (!Array.isArray(list) || !list.length) {
    return [
      `${where}: ${rule.id}'s meta.severities must be a list of { severity, key, when, why }`
    ];
  }
  const problems = [];
  const english =
    isObject(pack.dictionaries) && isObject(pack.dictionaries.en) ? pack.dictionaries.en : {};
  const seen = new Set();
  const codeAt = new Map();
  const ownCodes =
    isObject(rule.meta) && Array.isArray(rule.meta.reasonCodes)
      ? new Set(rule.meta.reasonCodes)
      : null;
  list.forEach((g, i) => {
    const at = `${where}: ${rule.id}'s meta.severities[${i}]`;
    for (const c of isObject(g) && Array.isArray(g.reasonCodes) ? g.reasonCodes : []) {
      if (typeof c !== 'string' || !c) continue;
      if (codeAt.has(c)) problems.push(`${at}: reason code ${c} is already in [${codeAt.get(c)}]`);
      else codeAt.set(c, i);
      if (ownCodes && !ownCodes.has(c))
        problems.push(`${at}: reason code ${c} is not in the rule's meta.reasonCodes`);
    }
    if (!isObject(g)) return problems.push(`${at} must be { severity, key, when, why }`);
    if (!SEVERITY_LEVELS.includes(g.severity))
      problems.push(`${at}: severity must be one of ${SEVERITY_LEVELS.join(', ')}`);
    if (typeof g.key !== 'string' || !/^[a-z][A-Za-z0-9]*$/.test(g.key))
      problems.push(`${at}: key must be camelCase letters and digits`);
    else if (seen.has(g.key)) problems.push(`${at}: key ${g.key} is given twice`);
    else seen.add(g.key);
    for (const f of ['when', 'why']) {
      if (typeof g[f] !== 'string' || !g[f].trim()) problems.push(`${at}: ${f} must be a sentence`);
    }
    if (
      g.reasonCodes !== undefined &&
      (!Array.isArray(g.reasonCodes) || !g.reasonCodes.every((c) => typeof c === 'string' && c))
    ) {
      problems.push(`${at}: reasonCodes must be a list of reason codes`);
    }
    if (g.i18n !== undefined) {
      if (!isObject(g.i18n)) return problems.push(`${at}: i18n must be { whenKey, whyKey }`);
      for (const f of ['whenKey', 'whyKey']) {
        const key = g.i18n[f];
        if (key === undefined) continue;
        if (typeof key !== 'string') problems.push(`${at}: i18n.${f} must be a message key`);
        else if (!hasOwn(english, key))
          problems.push(`${at}: i18n.${f} ${key} is not in dictionaries.en`);
      }
    }
  });
  return problems;
}

// A pack's dictionary may translate its rules' steps under the keys their
// English has (`<prefix>_review_<CODE>_step<n>`, `_pass`, `_fail`): a code
// of the rule's meta.review, and no step its English lacks. The English is
// meta.review itself, so the English dictionary carries none.
const REVIEW_SUFFIX = /^(step([1-9][0-9]*)|pass|fail)$/;
function reviewKeyProblems(pack, locale, dict) {
  const problems = [];
  const rules = ownRulesOf(pack)
    .map((rule) => ({
      rule,
      prefix: prefixOfKey(
        isObject(rule.meta) && isObject(rule.meta.i18n) ? rule.meta.i18n.titleKey : null
      )
    }))
    .filter((r) => r.prefix);
  for (const key of Object.keys(dict)) {
    const owner = rules.find((r) => key.startsWith(`${r.prefix}_review_`));
    if (!owner) continue;
    const at = `dictionaries.${locale}: ${key}`;
    if (locale.toLowerCase() === 'en') {
      problems.push(`${at}: a rule's English steps are its meta.review, not a dictionary's`);
      continue;
    }
    const rest = key.slice(`${owner.prefix}_review_`.length);
    const sep = rest.lastIndexOf('_');
    const code = sep > 0 ? rest.slice(0, sep) : '';
    const suffix = REVIEW_SUFFIX.exec(sep > 0 ? rest.slice(sep + 1) : '');
    const review = isObject(owner.rule.meta) ? owner.rule.meta.review : null;
    const entry =
      isObject(review) && Object.prototype.hasOwnProperty.call(review, code) ? review[code] : null;
    if (!suffix) {
      problems.push(`${at}: a step's key ends in _step<n>, _pass or _fail`);
    } else if (!isObject(entry)) {
      problems.push(`${at}: ${owner.rule.id}'s meta.review has no ${JSON.stringify(code)}`);
    } else if (
      suffix[2] &&
      Number(suffix[2]) > (Array.isArray(entry.steps) ? entry.steps.length : 0)
    ) {
      problems.push(`${at}: ${owner.rule.id}'s meta.review.${code} has no step ${suffix[2]}`);
    }
  }
  return problems;
}

// A rule's steps that a dictionary translates in part: some of an entry's
// keys (`<prefix>_review_<CODE>_step<n>`, `_pass`, `_fail`) and not the
// others. The pack still loads, and each key the locale lacks is read in
// English, so a person reads the steps in two languages: checkPack reports
// it, naming the keys missing, and definePack and a scan accept it.
function reviewPartialProblems(pack, locale, dict) {
  if (locale.toLowerCase() === 'en') return [];
  const problems = [];
  for (const rule of ownRulesOf(pack)) {
    const meta = isObject(rule.meta) ? rule.meta : null;
    const prefix = prefixOfKey(meta && isObject(meta.i18n) ? meta.i18n.titleKey : null);
    if (!prefix || !isObject(meta.review)) continue;
    for (const [code, entry] of Object.entries(meta.review)) {
      if (!isObject(entry) || !Array.isArray(entry.steps)) continue;
      const stem = `${prefix}_review_${code}_`;
      const suffixes = entry.steps.map((_, i) => `step${i + 1}`).concat(['pass', 'fail']);
      const missing = suffixes.filter((x) => !hasOwn(dict, stem + x));
      if (missing.length && missing.length < suffixes.length) {
        problems.push(
          `dictionaries.${locale}: ${stem}*: translates only part of ${rule.id}'s meta.review.${code}, whose other keys are read in English; it lacks ${missing.join(', ')}`
        );
      }
    }
  }
  return problems;
}

// A pack's dictionary may translate its standard's own steps for core
// rules' codes (standard.review) under
// `<standard key>_standardReview_<rule id>_<CODE>_step<n>`, `_pass` and
// `_fail`: an entry standard.review has, as a whole, since a finding reads
// the entry in English where the locale lacks any of it, and with the
// placeholders the English names. The English is standard.review itself,
// so the English dictionary carries none.
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function standardReviewKeyProblems(pack, locale, dict) {
  const st = isObject(pack.standard) ? pack.standard : null;
  if (!st || typeof st.key !== 'string' || !st.key) return [];
  const start = `${st.key}_standardReview_`;
  const review = isObject(st.review) ? st.review : {};
  const entryOf = (ruleId, code) =>
    hasOwn(review, ruleId) && isObject(review[ruleId]) && hasOwn(review[ruleId], code)
      ? review[ruleId][code]
      : null;
  const problems = [];
  for (const key of Object.keys(dict)) {
    if (!key.startsWith(start)) continue;
    const at = `dictionaries.${locale}: ${key}`;
    if (locale.toLowerCase() === 'en') {
      problems.push(
        `${at}: the standard's English steps are its standard.review, not a dictionary's`
      );
      continue;
    }
    // <rule id>_<CODE>_<suffix>: a core rule's id has no _.
    const rest = key.slice(start.length);
    const first = rest.indexOf('_');
    const last = rest.lastIndexOf('_');
    const ruleId = first > 0 ? rest.slice(0, first) : '';
    const code = last > first + 1 ? rest.slice(first + 1, last) : '';
    const suffix = REVIEW_SUFFIX.exec(last > first + 1 ? rest.slice(last + 1) : '');
    const entry = entryOf(ruleId, code);
    if (!suffix) {
      problems.push(`${at}: a step's key ends in _step<n>, _pass or _fail`);
    } else if (!isObject(entry)) {
      problems.push(
        `${at}: standard.review has no ${JSON.stringify(code)} for ${JSON.stringify(ruleId)}`
      );
    } else if (
      suffix[2] &&
      Number(suffix[2]) > (Array.isArray(entry.steps) ? entry.steps.length : 0)
    ) {
      problems.push(`${at}: standard.review.${ruleId}.${code} has no step ${suffix[2]}`);
    }
  }
  if (locale.toLowerCase() === 'en') return problems;
  // Each entry translated as a whole, or not at all, with its placeholders.
  for (const [ruleId, byCode] of Object.entries(review)) {
    if (!isObject(byCode)) continue;
    for (const [code, entry] of Object.entries(byCode)) {
      if (
        !isObject(entry) ||
        !Array.isArray(entry.steps) ||
        !entry.steps.every((t) => typeof t === 'string')
      ) {
        continue;
      }
      const keys = standardReviewKeys(st.key, ruleId, code, entry);
      const english = [...entry.steps, entry.passWhen, entry.failWhen];
      const given = keys.filter((k) => hasOwn(dict, k));
      if (!given.length) continue;
      const stem = standardReviewStem(st.key, ruleId, code);
      if (given.length < keys.length) {
        const missing = keys.filter((k) => !hasOwn(dict, k)).map((k) => k.slice(stem.length));
        problems.push(
          `dictionaries.${locale}: ${stem}*: translates only part of standard.review.${ruleId}.${code}, which is then read in English; it lacks ${missing.join(', ')}`
        );
      }
      keys.forEach((k, i) => {
        if (!hasOwn(dict, k) || typeof dict[k] !== 'string') return;
        const where = `dictionaries.${locale}: ${k}`;
        if (!dict[k].trim()) problems.push(`${where} must be a non-empty string`);
        for (const p of placeholderProblems(dict[k])) problems.push(`${where}: ${p}`);
        const names = (t) => placeholderNames(t).sort().join(' ');
        if (typeof english[i] === 'string' && names(dict[k]) !== names(english[i])) {
          problems.push(`${where} must name the placeholders its English names`);
        }
      });
    }
  }
  return problems;
}

// The standardReview keys name no version of the standard: they translate
// standard.review's entry, and a version whose own steps replace it
// (standard.reviewByVersion) is read in English there. Reported, so a pack
// whose versions' steps differ, as RGAA 4's and 5's would, translates them
// by id (standard.texts) instead of finding them in English.
function standardReviewVersionProblems(pack, locale, dict) {
  const st = isObject(pack.standard) ? pack.standard : null;
  if (!st || typeof st.key !== 'string' || !st.key || locale.toLowerCase() === 'en') return [];
  if (!isObject(st.review) || !isObject(st.reviewByVersion)) return [];
  const problems = [];
  for (const [ruleId, byCode] of Object.entries(st.review)) {
    if (!isObject(byCode)) continue;
    for (const [code, entry] of Object.entries(byCode)) {
      if (!isObject(entry) || !Array.isArray(entry.steps)) continue;
      const keys = standardReviewKeys(st.key, ruleId, code, entry);
      if (!keys.some((k) => hasOwn(dict, k))) continue;
      for (const [version, table] of Object.entries(st.reviewByVersion)) {
        const own =
          isObject(table) &&
          hasOwn(table, ruleId) &&
          isObject(table[ruleId]) &&
          hasOwn(table[ruleId], code)
            ? table[ruleId][code]
            : null;
        if (!isObject(own) || sameReview(st.review, ruleId, code, own)) continue;
        problems.push(
          `dictionaries.${locale}: ${standardReviewStem(st.key, ruleId, code)}*: translates standard.review.${ruleId}.${code}, which version ${version} replaces with steps of its own (standard.reviewByVersion), read in English there; translate them by id (standard.texts, review.${ruleId}.${code})`
        );
      }
    }
  }
  return problems;
}

// standard.procedures: how a person assesses each requirement by hand
// (docs/PROCEDURES.md), by version and requirement. A requirement takes a
// WCAG criterion's procedures ({ wcag: '1.4.3' }), and may replace the
// general procedure of some of its facets with its own ({ wcag, replace:
// { facet: { tools, steps, passWhen, failWhen } } }), or gives its own
// facets, in English ({ title, facets: [{ id, label, automation, tools,
// steps, passWhen, failWhen }] }).
const AUTOMATION = ['full', 'partial', 'manual'];

// A procedure a pack writes: its tools, steps, passWhen and failWhen.
function packProcedureProblems(f, at) {
  const problems = [];
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  if (
    f.tools !== undefined &&
    (!Array.isArray(f.tools) || !f.tools.every((t) => TOOLS.includes(t)))
  ) {
    problems.push(`${at}.tools must list tools of ${TOOLS.join(', ')}`);
  }
  if (!Array.isArray(f.steps) || f.steps.length < 1 || f.steps.length > 8 || !f.steps.every(text)) {
    problems.push(`${at}.steps must list 1 to 8 steps, each a non-empty string`);
  }
  if (!text(f.passWhen)) problems.push(`${at}.passWhen must be a non-empty string`);
  if (!text(f.failWhen)) problems.push(`${at}.failWhen must be a non-empty string`);
  return problems;
}

// A requirement's replace: general procedures of its criterion's facets, by
// facet. A technology facet has none to replace: its coveredBy facet's
// procedure assesses it.
function replaceProblems(replace, criterion, where) {
  if (replace === undefined) return [];
  const at = `${where}.replace`;
  if (!isObject(replace) || !Object.keys(replace).length) {
    return [`${at} must be { facet: { steps, passWhen, failWhen } }`];
  }
  if (!WCAG_SC.has(criterion)) return [];
  const facets = (FACETS[criterion] && FACETS[criterion].facets) || [];
  const registry = PROCEDURES.wcag[criterion] || {};
  const problems = [];
  for (const [id, entry] of Object.entries(replace)) {
    const fa = `${at}[${JSON.stringify(id)}]`;
    if (!facets.some((f) => f.id === id)) {
      problems.push(`${fa}: ${criterion} has no facet ${JSON.stringify(id)}`);
      continue;
    }
    const coveredBy = registry[id] && registry[id].coveredBy;
    if (typeof coveredBy === 'string') {
      problems.push(
        `${fa}: ${JSON.stringify(id)} has no procedure of its own; replace ${JSON.stringify(coveredBy)}'s, which assesses it`
      );
      continue;
    }
    if (!isObject(entry)) {
      problems.push(`${fa} must be { steps, passWhen, failWhen }`);
      continue;
    }
    problems.push(...packProcedureProblems(entry, fa));
  }
  return problems;
}

// standard.notes: what the standard says of itself, by version, in English,
// for the header of a page of its procedures ({ version: ['...'] }).
function notesProblems(notes, versions) {
  if (notes === undefined) return [];
  const shape = "standard.notes must be { version: ['<text>'] }";
  if (!isObject(notes)) return [shape];
  const problems = [];
  for (const [version, list] of Object.entries(notes)) {
    const at = `standard.notes.${version}`;
    if (!versions.includes(version)) {
      problems.push(`${at}: ${JSON.stringify(version)} is not one of the standard's versions`);
    } else if (!Array.isArray(list) || list.some((n) => typeof n !== 'string' || !n.trim())) {
      problems.push(`${at} must be a list of texts`);
    }
  }
  return problems;
}

// standard.groups: how the standard groups its requirements, by version, as
// a list or a table of contents shows them ({ version: [{ id, title,
// requirements, groups }] }). Each requirement is one of the version's
// procedures, in one group at most.
function groupsProblems(groups, procedures, versions) {
  if (groups === undefined) return [];
  const shape = 'standard.groups must be { version: [{ id, title, requirements, groups }] }';
  if (!isObject(groups)) return [shape];
  if (!isObject(procedures)) return ['standard.groups needs standard.procedures, which it groups'];
  const problems = [];
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  for (const [version, list] of Object.entries(groups)) {
    const at = `standard.groups.${version}`;
    if (!versions.includes(version)) {
      problems.push(`${at}: ${JSON.stringify(version)} is not one of the standard's versions`);
      continue;
    }
    if (!Array.isArray(list)) {
      problems.push(shape);
      continue;
    }
    const known = isObject(procedures[version]) ? procedures[version] : {};
    const ids = new Set();
    const placed = new Set();
    const walk = (items, where) => {
      items.forEach((g, i) => {
        const ga = `${where}[${i}]`;
        if (!isObject(g)) {
          problems.push(`${ga} must be { id, title, requirements, groups }`);
          return;
        }
        if (!text(g.id) || ids.has(g.id))
          problems.push(`${ga}.id must be a non-empty string, unique in the version`);
        ids.add(g.id);
        if (!text(g.title)) problems.push(`${ga}.title must be a non-empty string`);
        if (g.requirements !== undefined && !Array.isArray(g.requirements)) {
          problems.push(`${ga}.requirements must list requirements`);
        }
        for (const id of Array.isArray(g.requirements) ? g.requirements : []) {
          if (!Object.prototype.hasOwnProperty.call(known, id)) {
            problems.push(
              `${ga}: ${JSON.stringify(id)} is no requirement of standard.procedures.${version}`
            );
          } else if (placed.has(id)) {
            problems.push(`${ga}: ${JSON.stringify(id)} is in another group already`);
          }
          placed.add(id);
        }
        if (g.groups !== undefined && !Array.isArray(g.groups)) {
          problems.push(`${ga}.groups must list groups`);
        } else if (g.groups) walk(g.groups, `${ga}.groups`);
      });
    };
    walk(list, at);
  }
  return problems;
}

function proceduresProblems(procedures, versions) {
  if (procedures === undefined) return [];
  const shape =
    "standard.procedures must be { version: { requirement: { wcag: '<criterion>' } or { facets } } }";
  if (!isObject(procedures)) return [shape];
  const problems = [];
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  for (const [version, requirements] of Object.entries(procedures)) {
    const at = `standard.procedures.${version}`;
    if (!versions.includes(version)) {
      problems.push(`${at}: ${JSON.stringify(version)} is not one of the standard's versions`);
      continue;
    }
    if (!isObject(requirements)) {
      problems.push(shape);
      continue;
    }
    for (const [id, entry] of Object.entries(requirements)) {
      const where = `${at}[${JSON.stringify(id)}]`;
      if (!isObject(entry)) {
        problems.push(`${where} must be { wcag } or { facets }`);
        continue;
      }
      if (entry.title !== undefined && !text(entry.title)) {
        problems.push(`${where}.title must be a non-empty string`);
      }
      if (entry.note !== undefined && !text(entry.note)) {
        problems.push(`${where}.note must be a non-empty string`);
      }
      // A requirement with nothing to assess, such as a clause the version
      // leaves void, says so in its note, with no wcag or facets.
      if (entry.wcag === undefined && entry.facets === undefined && text(entry.note)) {
        if (entry.relatesTo !== undefined || entry.replace !== undefined) {
          problems.push(`${where}: a requirement with only a note has no relatesTo or replace`);
        }
        continue;
      }
      if ((entry.wcag === undefined) === (entry.facets === undefined)) {
        problems.push(`${where} must give either wcag or facets, or only a note`);
        continue;
      }
      if (entry.wcag !== undefined) {
        if (entry.relatesTo !== undefined) {
          problems.push(`${where}.relatesTo goes with facets: a requirement with wcag restates it`);
        }
        if (!WCAG_SC.has(entry.wcag)) {
          problems.push(`${where}.wcag names no WCAG criterion: ${JSON.stringify(entry.wcag)}`);
        }
        problems.push(...replaceProblems(entry.replace, entry.wcag, where));
        continue;
      }
      if (entry.replace !== undefined) {
        problems.push(`${where}.replace goes with wcag: its own facets give their procedures`);
      }
      if (
        entry.relatesTo !== undefined &&
        (!Array.isArray(entry.relatesTo) || !entry.relatesTo.every((sc) => WCAG_SC.has(sc)))
      ) {
        problems.push(`${where}.relatesTo must list WCAG criteria ('1.3.1')`);
      }
      if (!Array.isArray(entry.facets) || !entry.facets.length) {
        problems.push(`${where}.facets must list its facets`);
        continue;
      }
      const ids = new Set();
      entry.facets.forEach((f, i) => {
        const fa = `${where}.facets[${i}]`;
        if (!isObject(f)) {
          problems.push(`${fa} must be { id, label, steps, passWhen, failWhen }`);
          return;
        }
        if (!text(f.id) || !ID.test(f.id) || ids.has(f.id)) {
          problems.push(`${fa}.id must be a lower-case id, unique in the requirement`);
        }
        ids.add(f.id);
        if (!text(f.label)) problems.push(`${fa}.label must be a non-empty string`);
        if (f.automation !== undefined && !AUTOMATION.includes(f.automation)) {
          problems.push(`${fa}.automation must be one of ${AUTOMATION.join(', ')}`);
        }
        // The requirement ids of the standard's mapping (its mappingsFor
        // entries' requirement) the facet assesses, such as a test of the
        // requirement: the core rules mapped to them are listed under it.
        if (
          f.mappedRequirements !== undefined &&
          (!Array.isArray(f.mappedRequirements) ||
            !f.mappedRequirements.length ||
            !f.mappedRequirements.every(text) ||
            new Set(f.mappedRequirements).size !== f.mappedRequirements.length)
        ) {
          problems.push(
            `${fa}.mappedRequirements must list requirement ids of the standard's mapping, each once`
          );
        }
        problems.push(...packProcedureProblems(f, fa));
      });
    }
  }
  return problems;
}

// What is wrong with a variant's config, against the settings of its base:
// the pack's own rule of that id, or core's. A base that is not there or
// declares no settings is left to preparing the pack, which says so.
function variantProblems(pack, rule, where) {
  if (rule.config === undefined) return [];
  if (!isObject(rule.config)) return [`${where}: ${rule.id}'s config must be an object`];
  const own = (Array.isArray(pack.rules) ? pack.rules : []).find(
    (r) => isObject(r) && r.id === rule.from
  );
  const coreBase = own ? null : coreRuleEntries().find((e) => e.mod && e.mod.id === rule.from);
  const base = own || (coreBase && coreBase.mod);
  if (!base || !isObject(base.settings)) return [];
  return settingsProblems(rule.from, base.settings, rule.config, base.settingsInfo).map(
    (p) => `${where}: ${rule.id}: ${p}`
  );
}

// withCoreVersion: whether this core's version must be in the pack's range.
// definePack leaves that to the scan, which skips the pack: a range that
// leaves out the core a host installed is no mistake in the pack, and must
// not stop the host from loading it. withReported: whether to include what
// checkPack reports but doesn't keep the pack from loading.
// A pack's name, read without letting a getter or a Proxy that throws
// escape: null when it can't be read or isn't a string.
function safePackName(pack) {
  try {
    return isObject(pack) && typeof pack.name === 'string' ? pack.name : null;
  } catch {
    return null;
  }
}

// What is wrong with a pack. One that throws while it is read (a getter, or
// a Proxy whose traps throw) is a problem, as PACKS.md promises checkPack
// reports problems without throwing: the scan skips it and describePacks
// lists it, rather than every one of them throwing.
function packProblems(pack, withCoreVersion, withReported, withPreparation) {
  try {
    const problems = readPackProblems(pack, withCoreVersion, withReported);
    // Only a pack whose shape is sound can be prepared: one with no problem,
    // or only with those that don't keep it from loading.
    const sound =
      !problems.length ||
      ((withCoreVersion || withReported) && !readPackProblems(pack, false, false).length);
    if (withPreparation && sound) problems.push(...preparationProblems(pack, withReported));
    return problems;
  } catch (e) {
    const name = safePackName(pack);
    const why = e && e.message ? e.message : String(e);
    return [`${name || 'a pack'} can't be read: ${why}`];
  }
}

function readPackProblems(pack, withCoreVersion, withReported) {
  if (typeof pack === 'string') {
    return [
      `"${pack}" is a pack's name: in Node, pass the pack itself; names are for a page where packScript registered it`
    ];
  }
  if (!isObject(pack)) return ['a pack must be an object'];
  const problems = [];
  for (const key of Object.keys(pack)) {
    if (!PACK_KEYS.includes(key)) problems.push(`it has no field "${key}"`);
  }
  if (typeof pack.name !== 'string' || !pack.name.trim()) {
    problems.push('name must be a non-empty string');
  } else if (pack.name.length > 214 || !PACKAGE_NAME.test(pack.name)) {
    problems.push(`name "${pack.name}" must be a package name, such as "@acme/a11y-pack"`);
  }
  if (typeof pack.version !== 'string' || !WHOLE_VERSION.test(pack.version)) {
    problems.push('version must be a version, such as "1.0.0"');
  }
  const ns = pack.namespace;
  if (typeof ns !== 'string' || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(ns)) {
    problems.push('namespace must be lowercase letters, digits and "-", starting with a letter');
  } else if (/^wcag/.test(ns) || ns === core.ENGINE_TAG) {
    problems.push(`namespace "${ns}" is core's`);
  } else {
    // A pack's ids start with its namespace and "-", so one that starts core's
    // rule ids could take an id core has, or adds later.
    const clash = coreRuleEntries()
      .map((e) => e.mod.id)
      .find((id) => id.startsWith(ns + '-'));
    if (clash) problems.push(`namespace "${ns}" starts core's rule ids, such as ${clash}`);
  }
  const fits = satisfiesRange(CORE_VERSION, pack.core);
  if (fits === null) {
    problems.push('core must be a range of core versions, such as "^1.11.0"');
  } else if (!fits && withCoreVersion) {
    problems.push(`it supports core ${pack.core}, and this is core ${CORE_VERSION}`);
  }
  // A pack that uses an experimental API (src/experimental.js) can't take
  // the next minor on trust: that minor may change what it uses. It is
  // reported, not refused: the pack works with the core it is checked with.
  if (fits !== null && withReported) {
    const uses = experimentalUses(pack);
    const [major, minor] = parseVersion(CORE_VERSION);
    // The next minor, or the next major, which may change it as well: a
    // range that takes either (`~1.17.0 || ^2.0.0`) is reported.
    const next = [`${major}.${minor + 1}.0`, `${major + 1}.0.0`].find((v) =>
      satisfiesRange(v, pack.core)
    );
    if (uses.length && next) {
      problems.push(
        `core ${pack.core} takes core ${next}, which may change the experimental ${uses
          .map((u) => u.id)
          .join(', ')} it uses: declare "~${major}.${minor}.0" until ${
          uses.length > 1 ? 'they are' : 'it is'
        } stable (docs/API_STABILITY.md, "Experimental")`
      );
    }
  }
  problems.push(...usesProblems(pack));
  // Core rules the pack's rules replace, by id (decision: explicit, never
  // inferred from a shared id).
  const overrides = Array.isArray(pack.overrides) ? pack.overrides : [];
  if (pack.overrides !== undefined && !Array.isArray(pack.overrides)) {
    problems.push('overrides must be an array of core rule ids');
  }
  const own = new Set(
    (Array.isArray(pack.rules) ? pack.rules : []).filter(isObject).map((r) => r.id)
  );
  for (const id of overrides) {
    if (typeof id !== 'string' || !id.trim()) problems.push('overrides must hold rule ids');
    else if (!own.has(id)) problems.push(`overrides names ${id}, but rules has no rule ${id}`);
  }
  const seenIds = new Set();
  for (const field of ['rules', 'variants']) {
    if (pack[field] === undefined) continue;
    if (!Array.isArray(pack[field])) {
      problems.push(`${field} must be an array`);
      continue;
    }
    pack[field].forEach((rule, i) => {
      const where = `${field}[${i}]`;
      if (!isObject(rule)) return problems.push(`${where} must be a rule module`);
      if (typeof rule.id !== 'string' || !rule.id.trim()) {
        return problems.push(`${where} has no id`);
      }
      const overriding = field === 'rules' && overrides.includes(rule.id);
      if (overriding && typeof rule.runInPage !== 'function') {
        problems.push(`${where}: ${rule.id} replaces a core rule, so it needs runInPage(ctx)`);
      }
      if (typeof ns === 'string' && !overriding && !rule.id.startsWith(ns + '-')) {
        problems.push(
          `${where}: rule id "${rule.id}" must start with "${ns}-" (or be listed in overrides, to replace the core rule ${rule.id})`
        );
      } else if (!overriding && (!ID.test(rule.id) || rule.id === ns)) {
        problems.push(
          `${where}: rule id "${rule.id}" must be lowercase letters and digits joined by "-", such as "${ns}-link-text"`
        );
      }
      if (seenIds.has(rule.id)) problems.push(`${where}: ${rule.id} is defined twice`);
      seenIds.add(rule.id);
      if (rule.meta !== undefined && !isObject(rule.meta)) {
        problems.push(`${where}: ${rule.id}'s meta must be an object`);
      } else if (rule.meta && rule.meta.wcagSc !== undefined) {
        const sc = rule.meta.wcagSc;
        const unknown = Array.isArray(sc) ? sc.filter((x) => !WCAG_SC.has(x)) : [sc];
        if (unknown.length) {
          problems.push(
            `${where}: ${rule.id}'s wcagSc names no WCAG criterion: ${unknown.map((x) => JSON.stringify(x)).join(', ')}`
          );
        }
      }
      if (typeof rule.from !== 'string' && typeof rule.runInPage !== 'function') {
        problems.push(`${where}: ${rule.id} needs runInPage(ctx), or from for a variant`);
      }
      if (typeof rule.from === 'string') problems.push(...variantProblems(pack, rule, where));
      problems.push(...reviewProblems(rule, where));
      problems.push(...severitiesProblems(pack, rule, where));
      problems.push(...requirementClaimProblems(pack, rule, where));
      problems.push(...pageCodeProblems(rule, where));
    });
  }
  if (pack.standard !== undefined && !isObject(pack.standard)) {
    problems.push('standard must be a registry entry (an object)');
  } else if (pack.standard !== undefined && typeof ns === 'string') {
    const st = pack.standard;
    // The fields the registry reads (src/coverage/standards.js).
    if (typeof st.standard !== 'string' || !st.standard.trim()) {
      problems.push('standard.standard must be its name, a non-empty string');
    }
    if (
      !Array.isArray(st.versions) ||
      !st.versions.length ||
      !st.versions.every((v) => typeof v === 'string' && v)
    ) {
      problems.push("standard.versions must be a list of the standard's versions");
    }
    if (st.profiles !== undefined && !isObject(st.profiles)) {
      problems.push('standard.profiles must be { name: { version, tags } }');
    }
    if (typeof st.mappingsFor !== 'function') {
      problems.push('standard.mappingsFor must be a function (ruleMappedStandard makes one)');
    }
    if (
      typeof st.key !== 'string' ||
      (st.key !== ns && !st.key.startsWith(ns + '-')) ||
      !ID.test(st.key)
    ) {
      problems.push(`standard.key must be the namespace "${ns}", or start with "${ns}-"`);
    }
    if (st.ruleTag !== undefined && st.ruleTag !== ns) {
      problems.push(`standard.ruleTag must be the namespace "${ns}"`);
    }
    const versions = Array.isArray(st.versions) ? st.versions : [];
    problems.push(...proceduresProblems(st.procedures, versions));
    problems.push(...groupsProblems(st.groups, st.procedures, versions));
    problems.push(...standardReviewProblems(st.review));
    if (st.reviewByVersion !== undefined) {
      if (!isObject(st.reviewByVersion)) {
        problems.push('standard.reviewByVersion must be { version: { ruleId: { CODE: entry } } }');
      } else {
        for (const [version, review] of Object.entries(st.reviewByVersion)) {
          if (!versions.includes(version)) {
            problems.push(`standard.reviewByVersion: the standard has no version ${version}`);
            continue;
          }
          problems.push(
            ...standardReviewProblems(review).map((p) =>
              p.replace(/^standard\.review/, `standard.reviewByVersion.${version}`)
            )
          );
        }
      }
    }
    problems.push(...notesProblems(st.notes, versions));
    problems.push(...languageProblems(st));
    problems.push(...standardLawProblems(st));
    for (const [name, profile] of Object.entries(isObject(st.profiles) ? st.profiles : {})) {
      if (!name.startsWith(ns + '-') || !ID.test(name)) {
        problems.push(`standard.profiles: ${profileNameProblem(name, ns)}`);
      }
      if (!isObject(profile)) continue;
      // A version the standard lacks maps no rule and makes no rollup.
      if (profile.version !== undefined && !versions.includes(profile.version)) {
        problems.push(
          `standard.profiles.${name}: version ${JSON.stringify(profile.version)} is not one of the standard's versions (${versions.map((v) => JSON.stringify(v)).join(', ')})`
        );
      }
      problems.push(...excludeProblems(profile.exclude, `standard.profiles.${name}`));
      problems.push(...wcagVersionProblems(profile.wcagVersion, `standard.profiles.${name}`));
      problems.push(...keepsParsingProblems(profile.keepsParsing, `standard.profiles.${name}`));
    }
    if (typeof st.composites === 'function') {
      let rollups = [];
      try {
        rollups = st.composites();
      } catch (e) {
        problems.push(`standard.composites() throws: ${e && e.message ? e.message : e}`);
      }
      // Each rollup's id once: the engine loads no pack whose rollups share
      // one, so a standard whose version and requirement ids join into the
      // same id (version 1 with a-b, version 1-a with b) is refused here.
      const seenIds = new Set();
      for (const r of Array.isArray(rollups) ? rollups : []) {
        const id = isObject(r) ? r.id : undefined;
        if (typeof id !== 'string' || !id.startsWith(ns + '-')) {
          problems.push(
            `standard.composites(): rollup id ${JSON.stringify(id)} must start with "${ns}-"`
          );
        } else if (!ROLLUP_ID.test(id)) {
          problems.push(
            `standard.composites(): rollup id ${JSON.stringify(id)} must be letters and digits joined by "-" and "."`
          );
        } else if (seenIds.has(id)) {
          problems.push(
            `standard.composites(): two rollups have the id ${JSON.stringify(id)}; give a version or requirement an id that doesn't join into another's`
          );
        }
        if (typeof id === 'string') seenIds.add(id);
        if (isObject(r) && isObject(r.meta) && r.meta.contributions !== undefined) {
          problems.push(...contributionProblems(r, `standard.composites(): ${id}`));
        }
        // How the rollup is judged (src/core/dom-runner.js): 'wcag' when it
        // restates WCAG criteria, and partial when its rules don't check all
        // its requirement asks, as ruleMappedStandard writes them.
        if (isObject(r) && isObject(r.meta)) {
          const { applicability, partial } = r.meta;
          if (applicability !== undefined && applicability !== 'wcag') {
            problems.push(
              `standard.composites(): ${id}: applicability must be 'wcag' or left out, not ${JSON.stringify(applicability)}`
            );
          }
          if (partial !== undefined && typeof partial !== 'boolean') {
            problems.push(
              `standard.composites(): ${id}: partial must be true or false, not ${JSON.stringify(partial)}`
            );
          }
        }
      }
    }
    // A standard mapped rule by rule checks its own tables against the
    // rules (validate, from ruleMappedStandard), as preparing the catalog
    // does for a scan, which skips a pack that fails it. checkPack also
    // gives it the rules' reason codes, so it reports a reasonCodes entry no
    // finding can match; that only reads wrong, so it never keeps the pack
    // from loading (definePack, a scan).
    if (typeof st.validate === 'function') {
      let found;
      try {
        found = st.validate(standardRules(pack, withReported));
      } catch (e) {
        found = [`validate() throws: ${e && e.message ? e.message : e}`];
      }
      for (const p of Array.isArray(found) ? found : []) problems.push(`standard: ${p}`);
    }
  }
  if (pack.title !== undefined && (typeof pack.title !== 'string' || !pack.title.trim())) {
    problems.push('title must be a non-empty string');
  }
  if ((pack.profiles !== undefined || pack.rollups !== undefined) && pack.standard !== undefined) {
    problems.push(
      'give profiles and rollups in standard, or a standard as profiles and rollups, not both'
    );
  }
  if (pack.profiles !== undefined) {
    if (!isObject(pack.profiles)) problems.push('profiles must be { name: { tags, exclude } }');
    else {
      for (const [name, profile] of Object.entries(pack.profiles)) {
        if (typeof ns === 'string' && (!name.startsWith(ns + '-') || !ID.test(name))) {
          problems.push(`profiles: ${profileNameProblem(name, ns)}`);
        }
        if (
          !isObject(profile) ||
          !Array.isArray(profile.tags) ||
          !profile.tags.every((t) => typeof t === 'string')
        ) {
          problems.push(`profiles.${name} must have tags, a list of rule tags`);
        } else if (
          profile.rules !== undefined &&
          (!Array.isArray(profile.rules) || !profile.rules.every((id) => typeof id === 'string'))
        ) {
          problems.push(`profiles.${name}.rules must be a list of rule ids`);
        } else if (profile.severity !== undefined && !isObject(profile.severity)) {
          problems.push(`profiles.${name}.severity must be { ruleId: severity }`);
        } else {
          problems.push(...excludeProblems(profile.exclude, `profiles.${name}`));
          problems.push(...wcagVersionProblems(profile.wcagVersion, `profiles.${name}`));
          problems.push(...keepsParsingProblems(profile.keepsParsing, `profiles.${name}`));
        }
      }
    }
  }
  if (pack.rollups !== undefined) {
    if (!Array.isArray(pack.rollups)) problems.push('rollups must be an array');
    else {
      const seen = new Set();
      pack.rollups.forEach((r, i) => {
        const where = `rollups[${i}]`;
        if (!isObject(r) || typeof r.id !== 'string') return problems.push(`${where} has no id`);
        if (typeof ns === 'string' && !r.id.startsWith(ns + '-')) {
          problems.push(`${where}: rollup id "${r.id}" must start with "${ns}-"`);
        } else if (!ROLLUP_ID.test(r.id) || r.id === ns) {
          problems.push(
            `${where}: rollup id "${r.id}" must be letters and digits joined by "-", such as "${ns}-images"`
          );
        }
        if (seen.has(r.id)) problems.push(`${where}: ${r.id} is listed twice`);
        seen.add(r.id);
        if (typeof r.title !== 'string' || !r.title.trim())
          problems.push(`${where}: ${r.id} has no title`);
        if (
          !Array.isArray(r.checksIds) ||
          !r.checksIds.length ||
          !r.checksIds.every((id) => typeof id === 'string')
        ) {
          problems.push(`${where}: ${r.id} needs checksIds, the rules it groups`);
        }
      });
    }
  }
  // The probes its rules read from engineOptions.probes, documented for the
  // host that supplies them: { 'crawl.skipLinks': { description, readBy } }.
  if (pack.probes !== undefined) {
    if (!isObject(pack.probes)) problems.push('probes must be { path: { description, readBy } }');
    else {
      const ids = new Set(
        []
          .concat(Array.isArray(pack.rules) ? pack.rules : [])
          .concat(Array.isArray(pack.variants) ? pack.variants : [])
          .filter(isObject)
          .map((r) => r.id)
      );
      for (const [path, probe] of Object.entries(pack.probes)) {
        if (!/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/.test(path)) {
          problems.push(`probes: "${path}" is not a path, such as "crawl.pageTitles"`);
        } else if (
          !isObject(probe) ||
          typeof probe.description !== 'string' ||
          !probe.description.trim()
        ) {
          problems.push(`probes.${path} must have a description`);
        } else {
          if (probe.readBy !== undefined && !Array.isArray(probe.readBy)) {
            problems.push(`probes.${path}.readBy must be a list of the pack's rule ids`);
          }
          for (const id of Array.isArray(probe.readBy) ? probe.readBy : []) {
            if (!ids.has(id))
              problems.push(`probes.${path}: readBy names ${id}, which is no rule of the pack`);
          }
        }
      }
    }
  }
  if (pack.dictionaries !== undefined) {
    if (!isObject(pack.dictionaries))
      problems.push('dictionaries must be { locale: { key: text } }');
    else {
      for (const [locale, dict] of Object.entries(pack.dictionaries)) {
        // A language and any subtags after it: fr, de-AT, zh-Hant-TW.
        if (!/^[a-z]{2,3}(-[A-Za-z0-9]{1,8})*$/.test(locale)) {
          problems.push(`dictionaries: "${locale}" is not a locale`);
        } else if (!isObject(dict) || Object.values(dict).some((t) => typeof t !== 'string')) {
          problems.push(`dictionaries.${locale} must map keys to strings`);
        } else {
          problems.push(...reviewKeyProblems(pack, locale, dict));
          problems.push(...standardReviewKeyProblems(pack, locale, dict));
          if (withReported) {
            problems.push(...reviewPartialProblems(pack, locale, dict));
            problems.push(...standardReviewVersionProblems(pack, locale, dict));
          }
        }
      }
    }
  }
  return problems;
}

// A pack, checked: returns it, or throws a TypeError listing what is wrong.
function definePack(pack) {
  const problems = packProblems(pack, false, false, true);
  if (problems.length) {
    const name = isObject(pack) && typeof pack.name === 'string' ? pack.name : 'pack';
    throw new TypeError(`${name}: ${problems.join('; ')}`);
  }
  return deepFreeze(pack);
}

// A scan keeps the engine it prepared for the same pack objects, so a pack
// must not change once made: definePack freezes it, with the lists and
// objects it holds (its functions excepted), and a change then throws in
// strict code instead of going unseen. Of a pack passed to a scan as a plain
// object, the engine uses a frozen copy (packCopyOf).
function deepFreeze(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (d && 'value' in d) deepFreeze(d.value, seen);
  }
  return Object.freeze(value);
}

const describePack = (pack) => `${pack.name}@${pack.version}`;

// What each pack brings, for a tool that lets its users choose packs: its
// identity, the ids of its rules, variants and overrides, its standard or
// checklist with their profiles and rollups, its locales and the probes its
// rules read. A pack that is not valid is described by its problems.
function describePacks(packs) {
  return (Array.isArray(packs) ? packs : [packs]).map((pack) => {
    const problems = loadProblems(pack);
    if (problems.length) {
      return { name: safePackName(pack), problems };
    }
    const ids = (list) => (list || []).map((r) => r.id);
    const overrides = (pack.overrides || []).slice();
    const standard = standardOf(pack);
    const experimental = experimentalUses(pack);
    return {
      name: pack.name,
      version: pack.version,
      namespace: pack.namespace,
      core: pack.core,
      ...(pack.title ? { title: pack.title } : {}),
      ...(pack.description ? { description: pack.description } : {}),
      rules: ids((pack.rules || []).filter((r) => typeof r.from !== 'string')).filter(
        (id) => !overrides.includes(id)
      ),
      variants: ids((pack.rules || []).filter((r) => typeof r.from === 'string')).concat(
        ids(pack.variants)
      ),
      overrides,
      // The packs it uses, as name@version.
      ...(Array.isArray(pack.uses) && pack.uses.length
        ? { uses: pack.uses.map(describePack) }
        : {}),
      standard: standard
        ? {
            key: standard.key,
            standard: standard.standard,
            versions: standard.versions.slice(),
            profiles: Object.keys(standard.profiles || {}),
            // Its laws as written, each with the profiles that serve it
            // (experimental), where it has any.
            ...(isObject(standard.laws) && Object.keys(standard.laws).length
              ? {
                  laws: Object.keys(standard.laws).map((id) => ({
                    ...lawOf(standard, id),
                    profiles: Object.entries(standard.profiles || {})
                      .filter(([, p]) => isObject(p) && p.law === id)
                      .map(([name]) => name)
                  }))
                }
              : {}),
            rollups:
              typeof standard.composites === 'function'
                ? standard.composites().map((c) => c.id)
                : []
          }
        : null,
      locales: Object.keys(pack.dictionaries || {}).sort(),
      probes: Object.entries(pack.probes || {}).map(([path, p]) => ({
        path,
        description: p.description,
        readBy: Array.isArray(p.readBy) ? p.readBy.slice() : []
      })),
      // The experimental APIs it uses, listed only when it uses one.
      ...(experimental.length ? { experimental } : {})
    };
  });
}

// A pack's own profiles and rollups (a checklist, say), as a standard: named
// by the pack's title, keyed and tagged by its namespace, at the pack's
// version. Its rollups carry that tag, so only its profiles produce them, and
// they show as a standard's own: their section of the HTML report, and
// result.standards. Each rule an item groups has an entry for that item, as
// a standard's rules have one for each requirement they check, so SARIF tags
// it and JUnit lists the item among its criterion's properties. A rollup
// names the item it is, and has no entry for another.
function checklistStandard(pack) {
  const key = pack.namespace;
  const name = pack.title || pack.name;
  const version = pack.version;
  const items = pack.rollups || [];
  return {
    key,
    standard: name,
    versions: [version],
    profiles: Object.fromEntries(
      Object.entries(pack.profiles || {}).map(([profile, p]) => [
        profile,
        {
          version,
          tags: p.tags.concat(p.tags.includes(key) ? [] : [key]),
          ...(p.rules ? { rules: p.rules.slice() } : {}),
          ...(p.exclude ? { exclude: p.exclude } : {}),
          ...(p.severity ? { severity: p.severity } : {}),
          ...(p.wcagVersion ? { wcagVersion: p.wcagVersion } : {}),
          ...(p.keepsParsing ? { keepsParsing: true } : {})
        }
      ])
    ),
    ruleTag: key,
    mappingsFor: ({ id, checksIds }) =>
      checksIds
        ? []
        : items
            .filter((r) => r.checksIds.includes(id))
            .map((r) => ({
              standard: name,
              version,
              requirement: r.id,
              title: r.title,
              wcagSc: []
            })),
    composites: () =>
      items.map((r) => ({
        id: r.id,
        checksIds: r.checksIds.slice(),
        meta: {
          title: r.title,
          description: typeof r.description === 'string' ? r.description : '',
          wcagSc: [],
          level: null,
          standard: name,
          version,
          criterion: r.id,
          tags: [key],
          standardMappings: [
            { standard: name, version, requirement: r.id, title: r.title, wcagSc: [] }
          ]
        }
      }))
  };
}

// The standard a pack brings: its own, or the one its profiles and rollups make.
const standardOf = (pack) =>
  pack.standard || (pack.profiles || pack.rollups ? checklistStandard(pack) : null);

// --- an engine with packs ---------------------------------------------------------

// Core's rule modules, as the build prepared them (src/core.js lists them).
let coreEntries = null;
// The rules a standard's tables are checked against: core's and the
// pack's own, as { ruleId, wcagSc }.
function standardRules(pack, withCodes = false) {
  const out = [];
  const coreCodes = withCodes ? coreReasonCodes() : new Map();
  for (const e of coreRuleEntries()) {
    if (e.mod && typeof e.mod.id === 'string') {
      out.push({
        ruleId: e.mod.id,
        wcagSc: (e.mod.meta && e.mod.meta.wcagSc) || [],
        ...(coreCodes.has(e.mod.id) ? { reasonCodes: coreCodes.get(e.mod.id) } : {})
      });
    }
  }
  // The pack's own rules, and those of the packs it uses (pack.uses), which
  // its standard may map as it maps core's.
  for (const p of [pack, ...usedPacks(pack)]) {
    for (const r of Array.isArray(p.rules) ? p.rules : []) {
      if (isObject(r) && typeof r.id === 'string') {
        const declared = isObject(r.meta) && r.meta.reasonCodes;
        out.push({
          ruleId: r.id,
          wcagSc: (isObject(r.meta) && r.meta.wcagSc) || [],
          ...(withCodes && Array.isArray(declared)
            ? { reasonCodes: declared.filter((c) => typeof c === 'string') }
            : {})
        });
      }
    }
  }
  return out;
}

// The reason codes each core rule gives, from its source header's
// @reason-codes (src/rule-docs.js reads them for the rule docs; a test keeps
// them complete). A rule whose header lists none is left out.
let coreCodesByRule = null;
function coreReasonCodes() {
  if (!coreCodesByRule) {
    coreCodesByRule = new Map();
    try {
      const { readRuleProse } = require('./rule-docs.js');
      for (const dir of ['automatic', 'manual']) {
        for (const [id, prose] of readRuleProse(path.join(__dirname, 'checks', dir))) {
          const codes = (prose.reasonCodes || []).map((c) => c.code).filter(Boolean);
          if (codes.length) coreCodesByRule.set(id, codes);
        }
      }
    } catch {
      coreCodesByRule = new Map();
    }
  }
  return coreCodesByRule;
}

function coreRuleEntries() {
  if (!coreEntries) {
    coreEntries = core.__internal.ruleModules.map((spec) => {
      const mod = require(spec);
      return { file: spec, mod: mod && mod.default && mod.default.id ? mod.default : mod };
    });
  }
  return coreEntries;
}

// meta.wcagSc names the WCAG criteria a pack's rule checks, as a custom
// rule's does: the criteria normativeMappings doesn't already give become
// WCAG entries (the same rule as withWcagScMappings in resolveCustomRules,
// src/core/dom-runner.js). A built-in rule states them in normativeMappings.
function withWcagSc(mod) {
  const meta = mod && mod.meta;
  if (!meta || !Array.isArray(meta.wcagSc)) return mod;
  if (meta.normativeMappings != null && !Array.isArray(meta.normativeMappings)) return mod;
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
      added.push({ standard: 'WCAG', requirement: sc });
    }
  }
  return added.length ? { ...mod, meta: { ...meta, normativeMappings: given.concat(added) } } : mod;
}

// An override as it is prepared: its module, with the meta it doesn't give
// taken from the core rule it replaces, so a drop-in fix runs where that rule
// would and says what it says. Related fields go together: its texts (title,
// description, i18n), its mapping (wcagSc, normativeMappings, coverage) and
// its tags are the core rule's only when it gives none of them; any other
// field is the core rule's when it doesn't give it.
const OVERRIDE_GROUPS = [
  ['title', 'description', 'i18n'],
  // An override's own grading replaces core's whole: core's criteria may
  // name codes its code never gives.
  ['severities', 'defaultSeverity'],
  ['wcagSc', 'normativeMappings', 'coverage'],
  ['tags']
];
function overrideOf(coreMod, mod) {
  const own = mod.meta || {};
  const meta = { ...(coreMod.meta || {}), ...own };
  for (const group of OVERRIDE_GROUPS) {
    if (!group.some((f) => own[f] !== undefined)) continue;
    for (const f of group) if (own[f] === undefined) delete meta[f];
  }
  // Core's code names the key of a criterion among several; an override's code doesn't.
  if (own.severities === undefined && Array.isArray(meta.severities) && meta.severities.length > 1)
    delete meta.severities;
  return { ...mod, meta };
}

// The WCAG rollups with the packs' rules where their mappings put them, as a
// custom rule counts (rollupMembers in src/core/dom-runner.js): a rule joins
// the rollup of each criterion it maps to, and an override leaves the
// rollups of criteria it no longer maps to. A WCAG rollup left with no rule
// goes; a standard's own rollups keep their lists. `rules` are the prepared
// pack rules that count: overrides, and rules without a standard's opt-in
// tag (those check what WCAG doesn't, so they never decide a WCAG verdict).
function withPackRules(composites, rules) {
  if (!rules.length) return composites;
  return composites
    .map((c) => {
      const criteria = (c.meta && !c.meta.standard && c.meta.wcagSc) || null;
      if (!criteria) return c;
      let ids = c.checksIds.slice();
      for (const r of rules) {
        const maps = (r.meta.wcagSc || []).some((sc) => criteria.includes(sc));
        if (ids.includes(r.ruleId) && !maps) ids = ids.filter((id) => id !== r.ruleId);
        else if (!ids.includes(r.ruleId) && maps) ids.push(r.ruleId);
      }
      return { ...c, checksIds: ids };
    })
    .filter((c) => c.checksIds.length);
}

// The catalog of core with the given packs, prepared as the build prepares
// core's. Throws when they do not hold together: an id or key two of them
// define, a variant of a rule that is not there, a standard whose tables do
// not match the rules.
function prepareCatalog(packs) {
  const built = core.__internal.catalog;
  // The reporters tell standards apart by name, so a pack's (its standard's,
  // or its checklist's title) is not one another standard of the scan has:
  // WCAG, a built-in one, or another pack's.
  //
  // A built-in standard on its way out of core (deprecated in the registry)
  // gives way to a pack whose standard has its key: the scan uses the pack's
  // entry instead, so a caller can switch before core drops its own.
  const packKeys = new Set(packs.map((p) => (standardOf(p) || {}).key).filter(Boolean));
  const builtIn = NORMATIVE_STANDARDS.filter((s) => !(s.deprecated && packKeys.has(s.key)));
  const names = new Map([['WCAG', 'core']]);
  for (const s of builtIn) names.set(s.standard, 'core');
  for (const p of packs) {
    const st = standardOf(p);
    if (!st) continue;
    const owner = names.get(st.standard);
    if (owner) {
      throw new Error(
        `${p.name}: its standard is named "${st.standard}", as ${owner === 'core' ? "one of core's is" : owner + "'s is"}: give it a name of its own (a checklist takes its pack's title)`
      );
    }
    names.set(st.standard, p.name);
  }
  // A standard whose translations give its rollups' titles names them by
  // keys, with the titles under them in each locale (docs/PACKS.md).
  const titled = new Map(
    packs.map((p) => [p, p.standard ? withTitleKeys(p.standard, p.namespace) : null])
  );
  // A standard whose pack uses others (pack.uses) may map their rules: by
  // its key, the rule tags of their standards.
  const uses = {};
  for (const p of packs) {
    const st = standardOf(p);
    const tags = usedPacks(p)
      .map((u) => standardOf(u))
      .filter((u) => u && u.ruleTag)
      .map((u) => u.ruleTag);
    if (st && tags.length) uses[st.key] = tags;
  }
  const registry = createRegistry(
    builtIn.concat(
      packs.map((p) => (titled.get(p) ? titled.get(p).standard : standardOf(p))).filter(Boolean)
    ),
    { uses }
  );
  // A rule a pack lists in `overrides` takes the core rule's place: the meta
  // fields it doesn't give are the core rule's, so it runs where that rule
  // would, until its own meta says otherwise.
  const coreById = new Map(coreRuleEntries().map((e) => [e.mod.id, e.mod]));
  const overridden = new Map();
  for (const p of packs) {
    for (const id of p.overrides || []) {
      if (!coreById.has(id)) throw new Error(`${p.name} overrides ${id}, which is no core rule`);
      if (overridden.has(id)) {
        throw new Error(`${overridden.get(id)} and ${p.name} both override ${id}`);
      }
      overridden.set(id, p.name);
    }
  }
  // An override is core's rule in its place: like core's own, it is never
  // the pack's opt-in rule, whatever tags it carries.
  const packEntries = packs.flatMap((p) =>
    (p.rules || []).concat(p.variants || []).map((mod) => {
      const override = (p.overrides || []).includes(mod.id);
      return {
        file: `${p.name}: ${mod.id}`,
        mod: withWcagSc(override ? overrideOf(coreById.get(mod.id), mod) : mod),
        core: override
      };
    })
  );
  const packRuleIds = new Set(packEntries.map((e) => e.mod.id));
  const coreKept = coreRuleEntries()
    .filter((e) => !overridden.has(e.mod.id))
    .map((e) => ({ ...e, core: true }));
  const mods = prepareRules(coreKept.concat(packEntries), {
    registry,
    engineTag: core.ENGINE_TAG
  });

  const standards = prepareStandards(registry);
  const ruleOptIn = optInOwnership(mods, [], standards);
  const composites = withPackRules(
    prepareComposites(
      built.composites.filter((c) => !(c.meta && c.meta.standard)),
      { registry }
    ),
    mods.filter(
      (m) => overridden.has(m.ruleId) || (packRuleIds.has(m.ruleId) && !ruleOptIn[m.ruleId])
    )
  );
  // A pack's rule links what it says; core's link its catalog section.
  const checkDefs = toCheckDefs(mods, {
    helpUrl: (id, meta) =>
      packRuleIds.has(id) ? meta.helpUrl : catalogHelpUrl(id, meta, CORE_VERSION)
  });
  validateCompositeMembers(checkDefs, composites);

  // Each rule's code: core's as built, a pack rule's own, a variant's base's.
  const modById = new Map(packEntries.map((e) => [e.mod.id, e.mod]));
  const implOf = (id) => {
    if (built.impls[id] && !packRuleIds.has(id)) return built.impls[id];
    const mod = modById.get(id);
    return {
      run: mod.runInPage,
      applicability: typeof mod.applicability === 'function' ? mod.applicability : null
    };
  };
  const impls = Object.fromEntries(
    mods.map((m) => [m.ruleId, implOf(m.variant ? m.variant.of : m.ruleId)])
  );
  // The rules that run a pack's own code, not core's: a scan runs them
  // after core's, with read-only helpers.
  const builtImpls = new Set(Object.values(built.impls));
  const packCodeRuleIds = mods
    .filter((m) => !builtImpls.has(impls[m.ruleId]))
    .map((m) => m.ruleId)
    .sort();

  // Core's dictionaries, then each pack's in order; a key two define throws.
  const i18n = mergeDictionaries(
    Object.entries(built.i18n)
      .map(([locale, dict]) => ({ locale, label: `core ${locale}`, dict }))
      .concat(
        packs.flatMap((p) =>
          Object.entries(p.dictionaries || {})
            .map(([locale, dict]) => ({ locale, label: `${p.name} ${locale}`, dict }))
            .concat(
              Object.entries(titled.get(p) ? titled.get(p).dictionaries : {}).map(
                ([locale, dict]) => ({ locale, label: `${p.name} titles ${locale}`, dict })
              )
            )
        )
      )
  );
  // A variant reads its base rule's messages under its own prefix. A key of
  // those its pack doesn't define reads the base rule's text in that locale,
  // so a message the pack didn't reword is the core rule's, not empty.
  for (const m of mods) {
    const messages = m.variant && m.variant.messages;
    if (!messages || !messages.from || !messages.to) continue;
    const from = messages.from + '_';
    const to = messages.to + '_';
    for (const dict of Object.values(i18n)) {
      for (const key of Object.keys(dict)) {
        if (!key.startsWith(from)) continue;
        const own = to + key.slice(from.length);
        if (!Object.prototype.hasOwnProperty.call(dict, own)) dict[own] = dict[key];
      }
    }
  }
  // A locale a pack has no dictionary for shows its messages in English, by
  // the pack's choice: they don't count as missing from that locale.
  const i18nLeftOut = JSON.parse(JSON.stringify(built.i18nLeftOut || {}));
  for (const p of packs) {
    for (const own of [p.dictionaries || {}, titled.get(p) ? titled.get(p).dictionaries : {}]) {
      const english = Object.keys(own.en || {});
      for (const locale of Object.keys(i18n)) {
        if (locale === 'en' || own[locale] || !english.length) continue;
        const left = (i18nLeftOut[locale] = i18nLeftOut[locale] || {});
        for (const key of english) left[key] = true;
      }
    }
  }
  const knownLocales = Array.from(new Set(built.knownLocales.concat(Object.keys(i18n)))).sort();

  return {
    checkDefs,
    composites,
    impls,
    // The packs it has: a scan on it says so, as its result can't be read
    // back from core's catalog alone.
    packs: packs.map(describePack),
    packCodeRuleIds,
    ...catalogData({
      standards,
      profiles: prepareProfiles(mods, composites, { registry }),
      optInOwned: optInOwnership(mods, composites, standards),
      i18n,
      i18nLeftOut,
      knownLocales
    })
  };
}

// The engines of the last sets of packs used, by the identity of their pack
// objects: a crawl that passes the same packs to every scan prepares them once.
const ENGINE_CACHE_SIZE = 16;
const engines = new Map();
const objectIds = new WeakMap();
let nextObjectId = 1;
const idOf = (o) => {
  if (!objectIds.has(o)) objectIds.set(o, nextObjectId++);
  return objectIds.get(o);
};

// An error in engineOptions.packs carries the code every other mistake in the
// engine options does, so a caller can tell it from a failing scan.
function packsError(Ctor, message, options) {
  const err = options ? new Ctor(message, options) : new Ctor(message);
  err.code = 'INVALID_ENGINE_OPTIONS';
  return err;
}

// A built-in standard a pack replaces (see prepareCatalog) may have a profile
// that keeps 4.1.1 Parsing (keepsParsing), as EN 301 549 V3.2.1 does. The
// pack's profile of that name replaces it, and only its own keepsParsing
// counts: without it, a duplicate id that fails with the built-in is asked
// about with the pack, under the same profile name. Said once per pack and
// profile in a process.
const keepsParsingWarned = new Set();
function warnLostKeepsParsing(packs) {
  for (const p of packs) {
    const st = standardOf(p);
    if (!st || !st.key) continue;
    const builtIn = NORMATIVE_STANDARDS.find((s) => s.deprecated && s.key === st.key);
    if (!builtIn) continue;
    for (const [name, profile] of Object.entries(builtIn.profiles || {})) {
      const own = isObject(st.profiles) ? st.profiles[name] : undefined;
      if (!profile.keepsParsing || !isObject(own) || own.keepsParsing === true) continue;
      const seen = `${p.name}|${name}`;
      if (keepsParsingWarned.has(seen)) continue;
      keepsParsingWarned.add(seen);
      try {
        console.warn(
          `[surea11y] ${describePack(p)}: its profile ${name} replaces core's, which keeps 4.1.1 Parsing (keepsParsing: true), and doesn't say keepsParsing itself: under it a duplicate id is asked about, not failed. Give the profile keepsParsing: true if its standard still requires 4.1.1.`
        );
      } catch {}
    }
  }
}

// The engine for a list of packs: { runtime, packs, skipped }. A pack that is
// invalid on its own, or does not hold together with core, is skipped and
// listed with the reason (thrown under strictOptions). Packs that do not hold
// together with each other, or a name passed twice, throw: any way of
// choosing between them would depend on the order they were passed in.
// A pack's data as the engine keeps it: plain objects and arrays copied,
// own keys and symbols with their attributes, and frozen; functions, objects
// frozen already and objects of other kinds (a Map, a class instance) kept as
// they are. `memo` keeps an object reached twice one copy.
// A plain object, from this realm or another (a frame's, a vm context's):
// its prototype is null or an Object.prototype, whose own prototype is null,
// or one whose constructor is named Object. Another realm's failed
// `proto === Object.prototype`, so a pack made there was neither copied nor
// frozen, and a later change to it went unseen (round 12, R12F-9).
function isPlainInAnyRealm(value, proto) {
  if (Object.prototype.toString.call(value) !== '[object Object]') return false;
  if (proto === null || Object.getPrototypeOf(proto) === null) return true;
  const d = Object.getOwnPropertyDescriptor(proto, 'constructor');
  return !!d && typeof d.value === 'function' && d.value.name === 'Object';
}

function frozenCopy(value, memo) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  if (memo.has(value)) return memo.get(value);
  const proto = Object.getPrototypeOf(value);
  const plain = Array.isArray(value) || isPlainInAnyRealm(value, proto);
  if (!plain) return value;
  const out = Array.isArray(value) ? [] : Object.create(proto);
  memo.set(value, out);
  for (const key of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (Object.prototype.hasOwnProperty.call(d, 'value')) d.value = frozenCopy(d.value, memo);
    Object.defineProperty(out, key, d);
  }
  return Object.freeze(out);
}

// Whether a pack's data is still what its copy holds: the same keys, each
// value the same (a copied object compared in turn, anything else by
// identity).
function sameAsCopy(value, copy, seen) {
  if (value === copy) return true;
  if (!value || !copy || typeof value !== 'object' || typeof copy !== 'object') return false;
  if (seen.has(value)) return seen.get(value) === copy;
  seen.set(value, copy);
  if (Array.isArray(value) !== Array.isArray(copy)) return false;
  const keys = Reflect.ownKeys(value);
  const copyKeys = Reflect.ownKeys(copy);
  if (keys.length !== copyKeys.length) return false;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i] !== copyKeys[i]) return false;
    const a = Object.getOwnPropertyDescriptor(value, keys[i]);
    const b = Object.getOwnPropertyDescriptor(copy, keys[i]);
    const hasValue = Object.prototype.hasOwnProperty.call(a, 'value');
    if (hasValue !== Object.prototype.hasOwnProperty.call(b, 'value')) return false;
    if (hasValue ? !sameAsCopy(a.value, b.value, seen) : a.get !== b.get || a.set !== b.set) {
      return false;
    }
  }
  return true;
}

// The frozen copy the engine uses of a pack passed as a plain object, made
// again when the pack has changed since. A pack that can't be copied (a
// Proxy that refuses) is used as it is.
const packCopies = new WeakMap();
function packCopyOf(pack) {
  try {
    const kept = packCopies.get(pack);
    if (kept && sameAsCopy(pack, kept, new Map())) return kept;
    const copy = frozenCopy(pack, new Map());
    packCopies.set(pack, copy);
    return copy;
  } catch {
    return pack;
  }
}

function preparePacks(list, { strict = false } = {}) {
  // The engine runs on packs that don't change. One from definePack is
  // frozen already. Of one passed as a plain object, the engine uses a
  // frozen copy of its data, its functions kept as they are: the caller's
  // objects stay as they were, objects of theirs the pack reaches included
  // (round 12, A12-15), and a later change to the pack makes a fresh copy,
  // and engine, rather than going unseen (round 8, PK-10).
  list = list.map((pack) => (isObject(pack) && !Object.isFrozen(pack) ? packCopyOf(pack) : pack));
  // Kept by the identity of the pack objects only: anything else in the list
  // is no pack, and is checked afresh every time, so the string "3" never
  // finds the engine of the pack that happened to get id 3.
  const key = list.every(isObject) ? list.map(idOf).join(',') : null;
  const cached = key === null ? null : engines.get(key);
  if (cached) {
    // A strict call throws for a pack the earlier call skipped, as it would
    // have on its own.
    if (strict && cached.skipped.length) {
      const { name, reason } = cached.skipped[0];
      throw packsError(TypeError, `engineOptions.packs: ${name || 'a pack'}: ${reason}`);
    }
    engines.delete(key);
    engines.set(key, cached);
    return cached;
  }

  const valid = [];
  const skipped = [];
  for (const pack of list) {
    let problems = loadProblems(pack);
    if (!problems.length) {
      try {
        // With the packs it uses, whose rules it may run.
        prepareCatalog([...usedPacks(pack).reverse(), pack]);
      } catch (e) {
        problems = [e && e.message ? e.message : String(e)];
      }
    }
    if (!problems.length) {
      valid.push(pack);
      continue;
    }
    const name = safePackName(pack);
    const reason = problems.join('; ');
    if (strict) throw packsError(TypeError, `engineOptions.packs: ${name || 'a pack'}: ${reason}`);
    skipped.push({ name, reason });
  }
  valid.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const twice = valid.find((p, i) => i > 0 && valid[i - 1].name === p.name);
  if (twice) throw packsError(Error, `engineOptions.packs: ${twice.name} is passed twice`);
  // Two packs own their namespaces apart: one that is another's, or starts
  // with it and "-", could take that pack's ids. The first by name is kept.
  for (let i = 0; i < valid.length; i++) {
    const ns = valid[i].namespace;
    const owner = valid
      .slice(0, i)
      .find(
        (p) =>
          p.namespace === ns || ns.startsWith(p.namespace + '-') || p.namespace.startsWith(ns + '-')
      );
    if (!owner) continue;
    const reason = `its namespace "${ns}" overlaps "${owner.namespace}", ${owner.name}'s`;
    if (strict) throw packsError(TypeError, `engineOptions.packs: ${valid[i].name}: ${reason}`);
    skipped.push({ name: valid[i].name, reason });
    valid.splice(i--, 1);
  }
  // A pack that uses others runs only with them in the scan, at the version
  // it was made with; otherwise it is skipped, and so is one that uses it.
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < valid.length; i++) {
      const missing = (valid[i].uses || []).find(
        (u) => !valid.some((p) => p.name === u.name && p.version === u.version)
      );
      if (!missing) continue;
      const reason = `it uses ${describePack(missing)}, which this scan doesn't have: pass it in the same packs`;
      if (strict) throw packsError(TypeError, `engineOptions.packs: ${valid[i].name}: ${reason}`);
      skipped.push({ name: valid[i].name, reason });
      valid.splice(i--, 1);
      changed = true;
    }
  }
  let catalog;
  try {
    catalog = prepareCatalog(valid);
  } catch (e) {
    throw packsError(
      Error,
      `engineOptions.packs: ${valid.map(describePack).join(', ')} do not hold together: ${e && e.message ? e.message : e}`,
      { cause: e }
    );
  }
  warnLostKeepsParsing(valid);
  // Skipped packs in name order, as the packs that run are, so the order
  // they were passed in doesn't change the result.
  const byName = (a, b) => {
    const x = String(a.name == null ? '' : a.name);
    const y = String(b.name == null ? '' : b.name);
    return x < y ? -1 : x > y ? 1 : a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : 0;
  };
  const engine = {
    runtime: core.__internal.createRuntime(catalog),
    catalog,
    packs: valid.map(describePack),
    // The core rules the packs replace, by id.
    overrides: valid.flatMap((p) => p.overrides || []).sort(),
    skipped: skipped.slice().sort(byName)
  };
  if (key !== null) {
    engines.set(key, engine);
    if (engines.size > ENGINE_CACHE_SIZE) engines.delete(engines.keys().next().value);
  }
  return engine;
}

// --- packs in a page ------------------------------------------------------------------

// A function's source as an expression: a method written as `runInPage(ctx)
// { ... }` is not one on its own, so it is read back from an object literal.
// The source is tried as an expression first: a regular expression can't
// tell an arrow function's parameters (ctx, o = String(1)) from a method's.
// A bound or built-in function has no source to read back: null.
function functionExpression(fn) {
  const src = Function.prototype.toString.call(fn);
  if (parses(`((${src}));`)) return `(${src})`;
  // A method (runInPage(ctx) { ... }) reads back inside an object, looked up
  // by its name. That holds only when the source starts with that name as a
  // plain identifier: a computed key ([key + 'X'](ctx) {}), a Symbol key, a
  // getter, or a method renamed after it was written parse there and give
  // something else, or nothing, so the rule vanished in the page.
  if (!isMethodNamed(src, fn.name)) return null;
  const expr = `({ ${src} })[${JSON.stringify(fn.name)}]`;
  return parses(`(${expr});`) ? expr : null;
}

function isMethodNamed(src, name) {
  if (typeof name !== 'string') return false;
  const head = src.replace(/^async\s+/, '').replace(/^\*\s*/, '');
  // Its name as written: an identifier, or a string literal in brackets
  // (['runInPage'](ctx) {}), which reads back the same.
  const written = [`['${name}']`, `["${name}"]`, `[\`${name}\`]`];
  if (/^[A-Za-z_$][\w$]*$/.test(name)) written.push(name);
  const key = written.find((k) => head.startsWith(k));
  return !!key && /^\s*\(/.test(head.slice(key.length));
}

// Whether text parses as a script: compiled, never run.
function parses(text) {
  try {
    new (require('node:vm').Script)(text);
    return true;
  } catch {
    return false;
  }
}

// What a page can't be given of a rule's code: a function with no source
// (bound, built in), or one that does not read back.
function pageCodeProblems(rule, where) {
  const problems = [];
  for (const field of ['runInPage', 'applicability']) {
    if (typeof rule[field] !== 'function') continue;
    if (functionExpression(rule[field]) === null) {
      problems.push(
        `${where}: ${rule.id}'s ${field} has no source a page can be given (a bound or built-in function, or a method with a computed or Symbol key, a getter, or one renamed after it was written?): write it as a function of its own`
      );
    }
  }
  return problems;
}

// Whether an inline script's text leaves HTML's tokenizer in the script
// data double escaped state, where "</script>" no longer ends the element:
// "<!--" then "<script" (escaped, then double escaped), with no "-->" or
// "</script" after. The states as HTML defines them: "<!-->" and "<!--->"
// end in plain script data whatever the state, as both end in "-->" ("--"
// then ">"): in script data they open and close at once, and in the
// escaped and double escaped states the "<!" is read as text and the rest
// ends the escape (round 12, A12-8). In the double escaped state "</script"
// goes back to the escaped state and "-->" to plain script data; "--!>",
// which ends a comment in markup, ends nothing in a script and is matched
// only to be skipped. Returns the "<script" that opened it, or null (round
// 8, NW-12).
function unclosedScriptInComment(text) {
  const re = /<!--->|<!-->|<!--|--!>|-->|<\/script(?=[\s/>])|<script(?=[\s/>])/gi;
  let state = 'data';
  let opener = null;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const t = m[0].toLowerCase();
    if (t === '--!>') continue;
    if (t === '<!--->' || t === '<!-->') {
      state = 'data';
    } else if (t === '<!--') {
      if (state === 'data') state = 'escaped';
    } else if (t === '-->') {
      state = 'data';
    } else if (t === '<script') {
      if (state === 'escaped') {
        state = 'double';
        opener = m[0];
      }
    } else if (state === 'double') {
      state = 'escaped';
    }
  }
  return state === 'double' ? opener : null;
}

// JSON as script text: "<" escaped so no "</script" can end an inline script,
// and U+2028 and U+2029, which end a line comment, escaped too.

// Non-ASCII as \\u escapes: a page script that is all ASCII travels to a
// browser as one-byte text.
const asciiEscape = (text) =>
  text.replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

const scriptJson = (value) => asciiEscape(JSON.stringify(value).replace(/</g, '\\u003c'));

// A rule's code with its non-ASCII escaped, which reads the same in strings,
// regular expressions, identifiers, comments and templates, except in a
// tagged template's literal text, whose raw form a tag reads: that is left as
// written. Code the lexer can't follow, or whose escaped form doesn't parse,
// is left as written whole.
function asciiCode(expr) {
  if (!/[\u0080-\uffff]/.test(expr)) return expr;
  const spans = taggedTemplateSpans(expr);
  if (!spans) return expr;
  let out = '';
  let at = 0;
  for (const [start, end] of spans) {
    out += asciiEscape(expr.slice(at, start)) + expr.slice(start, end);
    at = end;
  }
  out += asciiEscape(expr.slice(at));
  return parses(`(${out});`) ? out : expr;
}

const PACK_SCRIPT_ID = /^[^\n]*\n\/\/ @surea11y\/core pack script ([\w.+-]+)\n/;

// The id packScript wrote on a script: core's version and a hash of the
// script, so another core or other packs give another id. Null for a script
// with none.
function packScriptId(script) {
  const m = typeof script === 'string' ? PACK_SCRIPT_ID.exec(script) : null;
  return m ? m[1] : null;
}

// For a page: whether a pack script with this id has run in this document.
// Self-contained, so a driver can send it as a function.
function packScriptRegistered(id) {
  const registry = globalThis[Symbol.for('surea11y.packs')];
  if (!registry || typeof registry !== 'object') return false;
  for (const key of Object.keys(registry)) {
    if (registry[key] && registry[key].id === id) return true;
  }
  return false;
}

// A script that registers the packs in a page, after core's browser bundle or
// before a page.evaluate(runa11yCoreInPage, ...): runa11yCoreInPage then runs
// on their catalog when engineOptions.packs names them as name@version
// (engine.packs of a scan in Node lists the names). The catalog is prepared
// here, in Node; the page gets it as data and the packs' rules' code as
// functions written into the script, never as strings to evaluate, so it runs
// under a Content Security Policy that forbids eval. A rule's code must
// therefore be self-contained, as core's rules are. A pack that is not valid
// throws.
function packScript(packs) {
  const engine = preparePacks(Array.isArray(packs) ? packs : [packs], { strict: true });
  const { catalog } = engine;
  const built = core.__internal.catalog;
  const impls = Object.entries(catalog.impls).map(([id, impl]) => {
    const coreId = Object.keys(built.impls).find((k) => built.impls[k] === impl);
    const code = (fn) => {
      const expr = functionExpression(fn);
      // A script can be inlined in a <script> element (buildBrowserBundle), which
      // the first "</script" in it ends, whatever follows running as markup.
      if (/<\/script/i.test(expr)) {
        throw new Error(
          `${id}'s code contains "</script", which ends an inline <script> element: write it as '<' + '/script'`
        );
      }
      return asciiCode(expr);
    };
    const value = coreId
      ? JSON.stringify(coreId)
      : `{ run: ${code(impl.run)}, applicability: ${
          impl.applicability ? code(impl.applicability) : 'null'
        } }`;
    return `    ${JSON.stringify(id)}: ${value}`;
  });
  // The page has core's dictionaries; what the packs add to them (their
  // messages, and their variants' messages read from core's) is added there.
  const i18n = {};
  for (const [locale, dict] of Object.entries(catalog.i18n || {})) {
    const coreDict = (built.i18n && built.i18n[locale]) || {};
    for (const [key, text] of Object.entries(dict)) {
      if (Object.prototype.hasOwnProperty.call(coreDict, key) && coreDict[key] === text) continue;
      (i18n[locale] = i18n[locale] || {})[key] = text;
    }
  }
  const data = { ...catalog, i18n };
  delete data.impls;
  const key = engine.packs.slice().sort().join(',');
  const packProfiles = (Array.isArray(packs) ? packs : [packs]).map((pack) => [
    describePack(pack),
    Object.keys((standardOf(pack) || {}).profiles || {})
  ]);
  const lines = [
    // The names as data: written as text, a line break in one would end the
    // comment and the rest would run.
    `// Packs for @surea11y/core in a page: ${scriptJson(engine.packs)}.`,
    '// Generated by packScript (@surea11y/core/pack); name them in engineOptions.packs.',
    '(function (global) {',
    "  'use strict';",
    // Under a symbol, which no page markup or named access can produce, on
    // an object of its own: a page's global of any name can't take it over.
    "  const KEY = Symbol.for('surea11y.packs');",
    '  let registry = global[KEY];',
    "  if (!registry || typeof registry !== 'object') {",
    '    registry = Object.create(null);',
    '    try {',
    '      Object.defineProperty(global, KEY, { value: registry, configurable: true });',
    '    } catch (e) {',
    '      return;',
    '    }',
    '  }',
    `  const data = ${scriptJson(data)};`,
    // The core it was prepared with: a page running another refuses it.
    `  data.core = ${scriptJson(CORE_VERSION)};`,
    `  data.packs = ${scriptJson(engine.packs)};`,
    `  data.overrides = ${scriptJson(engine.overrides)};`,
    // Each pack's own profiles, by name@version: a scan that names some of
    // them, and so isn't run, tells their profiles from the others'.
    `  data.packProfiles = ${scriptJson(packProfiles)};`,
    '  data.impls = {',
    impls.join(',\n'),
    '  };',
    `  registry[${scriptJson(key)}] = data;`,
    "})(typeof globalThis !== 'undefined' ? globalThis : this);",
    ''
  ];
  const hash = require('node:crypto').createHash('sha256').update(lines.join('\n'));
  const id = `${CORE_VERSION}-${hash.digest('hex').slice(0, 16)}`;
  lines.splice(lines.length - 3, 0, `  data.id = ${scriptJson(id)};`);
  lines.splice(1, 0, `// @surea11y/core pack script ${id}`);
  const script = lines.join('\n');
  // Inline, after "<!--" then "<script" with no "-->" between them, HTML no
  // longer ends the element at "</script>", so the rest of the page would be
  // read as script. "<!--" alone, or closed by "-->" first (a rule that
  // strips comments with /<!--[\s\S]*?-->/), is harmless.
  const opened = unclosedScriptInComment(script);
  if (opened) {
    throw new Error(
      `packScript: the packs' code has "<!--" followed by "${opened}" with no "-->" or "</script" after it, which keeps an inline <script> element from ending: write one of them as '<' + '!--' or '<' + 'script'`
    );
  }
  // What is written must parse: a page that can't run it loses every pack in it.
  try {
    new (require('node:vm').Script)(script);
  } catch (e) {
    throw new Error(`packScript wrote a script that does not parse: ${e && e.message}`, {
      cause: e
    });
  }
  return script;
}

// Core's browser bundle with the packs registered after it: one file to inject
// into a page, for a product that ships its own bundle.
function buildBrowserBundle({ packs = [] } = {}) {
  const fs = require('fs');
  const bundle = fs.readFileSync(require.resolve('@surea11y/core/browser'), 'utf8');
  return packs.length ? `${bundle}\n${packScript(packs)}` : bundle;
}

module.exports = {
  definePack,
  checkPack,
  describePacks,
  packScript,
  packScriptId,
  packScriptRegistered,
  languagesOf,
  packTranslationCoverage,
  buildBrowserBundle,
  preparePacks,
  satisfiesRange,
  ruleMappedStandard,
  checkStandardData,
  standardFromData,
  standardDataOf,
  deriveStandard,
  lawOf,
  wcagTags
};
