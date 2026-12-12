'use strict';

/**
 * a11yCore automatic rule validator (contract + safety + i18n + determinism)
 *
 * Usage:
 *   node validate-rule.js path/to/rule.js
 *
 * Intended to be placed at:
 *   scripts/validate-rule.js
 *
 * This validator is repo-faithful:
 * - validates rule module exports + meta contract
 * - validates runInPage serialization safety (no outer-scope refs)
 * - runs rule through engine (runOnly) on probe HTML
 * - asserts allowed outcomes + occurrence invariants
 * - checks determinism (deep equality over JSON-clone)
 * - verifies required i18n keys exist in the English dictionary (src/i18n/en.json
 *   and each profile's en.json)
 * - enforces expected tag conventions (atomic + type + wcag sc tags)
 *
 * Rule validation policy:
 *
 * - automatic checks (meta.type === 'automatic'):
 *   - wcagSc and normativeMappings MUST be non-empty, unless the rule is tagged
 *     'best-practice' or carries a standard's rule tag
 *   - outcomes: pass | fail | cantTell | notApplicable
 *
 * - manual checks (meta.type === 'manual'):
 *   - wcagSc and normativeMappings MAY be non-empty
 *   - outcomes: pass | cantTell | notApplicable (never fail)
 *
 * - every rule:
 *   - wcagSc and normativeMappings are both empty or both non-empty, and each
 *     wcagSc entry has a mapping with the same requirement
 *   - a rule with no wcagSc is tagged 'best-practice' or a standard's rule tag
 *   - fail and cantTell carry >= 1 occurrence; pass and notApplicable carry none
 */

const assert = require('node:assert');
const fs = require('node:fs');
const { MARGIN_UNITS, MARGIN_LIMITS } = require('../src/core/margin');
const path = require('node:path');

// Adjust these imports to match your repo layout if needed
const { runa11yCoreOnHtml } = require('../tests/helpers/runDomRulesOnHtml.js');
const { versionTagPrefixForScs } = require('../src/coverage/wcag-version-map.js');
const { CORE_I18N_DIR, i18nDirs, loadDictionaries } = require('./lib/dictionaries');
const { isOptInRule, runOnlyForRule } = require('./lib/rule-run-selection.js');
const { ruleDirs } = require('./lib/rule-dirs');
const { isVariant, resolveVariants } = require('../src/core/rule-variants');
const { parseReasonCodes, jsdocTag } = require('../src/rule-docs');

// The file of the rule with this id, in any rules folder.
function findRuleFile(id) {
  const walk = (dir) =>
    fs.existsSync(dir)
      ? fs
          .readdirSync(dir, { withFileTypes: true })
          .flatMap((e) =>
            e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
          )
          .filter((f) => f.endsWith('.js'))
      : [];
  return (
    ruleDirs()
      .flatMap(walk)
      .find((file) => {
        try {
          return require(file).id === id;
        } catch {
          return false;
        }
      }) || null
  );
}
const { UNCERTAINTY_CODE_VALUES, isUncertaintyCode } = require('../src/core/uncertainty.js');

function loadWcagFacetsRegistry(repoRoot) {
  const p = path.join(repoRoot, 'src', 'coverage', 'wcag-facets.js');
  assert.ok(fs.existsSync(p), `Expected WCAG facets registry at ${p}`);

  const mod = require(p);
  const FACETS = mod && (mod.FACETS || (mod.default && mod.default.FACETS));
  assert.ok(FACETS && typeof FACETS === 'object', `wcag-facets.js must export { FACETS }: ${p}`);

  const byId = new Map();
  const all = [];

  for (const [sc, bucket] of Object.entries(FACETS)) {
    assert.ok(bucket && typeof bucket === 'object', `FACETS["${sc}"] must be an object (${p})`);
    assert.ok(isNonEmptyString(bucket.title), `FACETS["${sc}"].title must be non-empty (${p})`);
    assert.ok(Array.isArray(bucket.facets), `FACETS["${sc}"].facets must be an array (${p})`);

    const seenInThisSc = new Set();
    for (const f of bucket.facets) {
      assert.ok(f && typeof f === 'object', `Facet entries must be objects (${p})`);
      assert.ok(isNonEmptyString(f.id), `Facet.id must be non-empty (${p})`);
      assert.ok(isNonEmptyString(f.label), `Facet.label must be non-empty (${p})`);
      assert.ok(isNonEmptyString(f.automation), `Facet.automation must be non-empty (${p})`);

      // Uniqueness within this SC's own facets array only. The same facet id
      // legitimately repeats ACROSS different SCs when one rule/facet actually
      // satisfies multiple SCs at once (e.g. scrollable-region-focusable-evidence
      // under both 2.1.1 and 2.1.3, mirroring the rule's own dual-mapped
      // coverage.facetsBySc). That's intentional dual-mapping, not a data bug.
      assert.ok(
        !seenInThisSc.has(f.id),
        `Duplicate facet id "${f.id}" listed twice within SC ${sc} in ${p}`
      );
      seenInThisSc.add(f.id);

      if (!byId.has(f.id)) byId.set(f.id, { ...f, sc });
      all.push({ ...f, sc });
    }
  }

  return { FACETS, byId, all, path: p };
}

function validateFacetLabelsNoHtmlEscaping(allFacets, registryPath) {
  const bad = ['&lt;', '&gt;', '&quot;', '&#34;', '&#39;', '&apos;'];
  for (const f of allFacets) {
    for (const token of bad) {
      assert.ok(
        !f.label.includes(token),
        `Facet label appears HTML-escaped (${token}). Use literal characters instead. Facet: ${f.id} (SC ${f.sc}) in ${registryPath}`
      );
    }
  }
}

function validateRuleFacetsExistInRegistry(meta, facetsById, registryPath, rulePath) {
  for (const sc of meta.wcagSc) {
    const facets = meta.coverage.facetsBySc[sc] || [];
    for (const facetId of facets) {
      assert.ok(
        facetsById.has(facetId),
        `Rule (${rulePath}) references unknown facet id "${facetId}" for SC ${sc}. Add it to ${registryPath} or fix typo.`
      );
    }
  }
}

function validateRuleDoesNotUseMacroFacets(meta, facetsById, registryPath, rulePath) {
  if (meta.type !== 'automatic') return; // allow manual checks
  for (const sc of meta.wcagSc) {
    const usedFacets = meta.coverage.facetsBySc[sc] || [];
    for (const facetId of usedFacets) {
      const facet = facetsById.get(facetId);
      if (!facet) continue; // already validated elsewhere

      if (facet.macro === true) {
        assert.fail(
          `Rule (${rulePath}) references macro facet "${facetId}" for SC ${sc}.\n` +
            `Macro facets are coverage-level only and MUST NOT be referenced from rule meta.\n` +
            `Facet registry: ${registryPath}`
        );
      }
    }
  }
}

function isNonEmptyString(x) {
  return typeof x === 'string' && x.trim().length > 0;
}
function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}
function deepCloneJson(x) {
  return JSON.parse(JSON.stringify(x));
}

function normalizeScTag(sc) {
  // e.g. "1.1.1" -> "wcag111"
  return `wcag${String(sc).replace(/\./g, '')}`;
}

function expectedLevelTagFromMappings(mappings, informativeReferences, wcagSc) {
  // Observed tags in this repo follow wcag2a / wcag2aa / wcag2aaa for WCAG-2.0-baseline
  // SCs, and wcag21a/wcag21aa/wcag21aaa or wcag22a/wcag22aa/wcag22aaa (never a plain
  // wcag2* alongside) for SCs introduced in WCAG 2.1/2.2 -- see
  // src/coverage/wcag-version-map.js, the canonical source for which SCs are which.
  // Automatic checks: derive from normativeMappings.conformanceLevel.
  // Manual checks: normativeMappings is empty by design; derive from informativeReferences if present, else default to level A.
  const list =
    Array.isArray(mappings) && mappings.length > 0
      ? mappings
      : Array.isArray(informativeReferences)
        ? informativeReferences
        : [];

  const levels = new Set(
    list.map((m) => String((m && m.conformanceLevel) || '').toUpperCase()).filter(Boolean)
  );
  const prefix = versionTagPrefixForScs(wcagSc);
  if (levels.has('AAA')) return `${prefix}aaa`;
  if (levels.has('AA')) return `${prefix}aa`;
  // Default (also matches the majority of existing tags)
  return `${prefix}a`;
}

// The English dictionary the engine is built with: src/i18n/en.json and
// each profile's en.json (scripts/lib/dictionaries.js).
function loadEnDictionary(repoRoot) {
  const dir = path.join(repoRoot, 'src', 'i18n');
  assert.ok(fs.existsSync(dir), `Expected i18n directory at ${dir}`);

  const enPath = path.join(dir, 'en.json');
  assert.ok(fs.existsSync(enPath), `No English dictionary found at ${enPath}`);

  const dirs = [dir].concat(i18nDirs().filter((d) => d !== CORE_I18N_DIR));
  const enPaths = dirs.map((d) => path.join(d, 'en.json')).filter((p) => fs.existsSync(p));
  return { dict: loadDictionaries(dirs).en, enPaths };
}

function validateI18nKeyExists(dict, key, context) {
  assert.ok(isNonEmptyString(key), `${context}: i18n key must be non-empty string`);
  assert.ok(hasOwn(dict, key), `${context}: i18n key not found in English dictionary: ${key}`);
  assert.ok(
    typeof dict[key] === 'string',
    `${context}: English dictionary value must be a string for key: ${key}`
  );
}

// The catalog (docs/RULE_CATALOG.md, getChecksCatalog()) publishes the
// dictionary text, while meta.title/meta.description are only the fallback for
// a locale that has no entry. Letting the two say different things means the
// fallback quietly describes a different rule than the one consumers read
// about, which is how several rules ended up documented as "Accessible name is
// present" in source and role-specific in the catalog.
function validateI18nMatchesMeta(dict, key, value, context) {
  assert.strictEqual(
    value,
    dict[key],
    `${context}: must match the English dictionary text for ${key}. ` +
      `Update whichever is wrong (and the other locales, if the English text changed).`
  );
}

// How a person checks each undecided finding, by reason code: a core rule's
// steps are in src/procedures (registry.js files each code under a facet,
// src/i18n/procedures/<locale>.json holds the text), never in meta.review,
// which only a pack's rule writes. Each code the registry lists for the rule
// is one the rule gives (it appears in the rule's source), with 1 to 6 steps,
// a pass and a fail in English, under <prefix>_review_<code>_step<n>, _pass
// and _fail.
function validateReview(dict, meta, ruleId, runFilePath) {
  assert.ok(
    meta.review === undefined,
    "meta.review: a core rule's steps live in src/procedures and src/i18n/procedures (docs/RULE_AUTHORING.md §8.6)"
  );
  const prefix = String(meta.i18n.titleKey).replace(/_title$/, '');
  const src = fs.readFileSync(runFilePath, 'utf8');
  const { variants } = require('./generate-procedures.js');
  for (const { code } of variants().filter((v) => v.ruleId === ruleId)) {
    assert.ok(
      src.includes(`'${code}'`) || src.includes('`' + code + '`'),
      `src/procedures/registry.js: "${code}" is not a reason code of ${ruleId}`
    );
    const key = `${prefix}_review_${code}_`;
    let n = 0;
    while (typeof dict[`${key}step${n + 1}`] === 'string') n++;
    assert.ok(n >= 1 && n <= 6, `${key}step<n>: ${code} must have 1 to 6 steps, not ${n}`);
    assert.ok(typeof dict[`${key}pass`] === 'string', `${key}pass is missing`);
    assert.ok(typeof dict[`${key}fail`] === 'string', `${key}fail is missing`);
  }
}

function extractI18nKeysFromSource(runFilePath) {
  // Conservative extraction: find string literals assigned to *Key properties.
  // This catches the real-world pattern used in your rule family:
  //   titleKey: '...'
  //   descriptionKey: '...'
  //   summaryKey: '...'
  //   hintKey: '...'
  const src = fs.readFileSync(runFilePath, 'utf8');
  const keys = new Set();

  const re = /\b(?:titleKey|descriptionKey|summaryKey|hintKey)\s*:\s*(['"])(.*?)\1/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    if (m[2]) keys.add(m[2]);
  }
  return { keys: Array.from(keys), src };
}

function extractUncertaintyCodesFromSource(runFilePath) {
  // Conservative extraction, same shape as the i18n key scan above. The engine
  // drops an unrecognised code at normalization, so an invented one would vanish
  // from the output rather than surface as a typo -- source is where it shows.
  const src = fs.readFileSync(runFilePath, 'utf8');
  const codes = [];

  const blockRe = /\buncertainty\s*:/g;
  let m;
  while ((m = blockRe.exec(src)) !== null) {
    // Bound the window at the sibling `data:` key, which every occurrence carries
    // after its uncertainty payload; the character cap covers a rule without one.
    const window = src.slice(m.index, m.index + 1200).split(/\bdata\s*:/)[0];
    const codeRe = /\bcode\s*:\s*(['"])(.*?)\1/g;
    let c;
    while ((c = codeRe.exec(window)) !== null) {
      if (c[2]) codes.push(c[2]);
    }
  }
  return codes;
}

// meta.reasonCodes lists the reason codes a rule builds at runtime, which a
// read of its source can't see (scripts/generate-finding-ids.js). Each has to
// appear as a string in the rule's source, or in the shared helpers' for a
// code the rule passes on from one, so a typo can't register a code nothing
// reports.
let helperSources = null;
function readHelperSources() {
  if (helperSources === null) {
    const dir = path.join(__dirname, '..', 'src', 'core');
    helperSources = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.js'))
      .map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
      .join('\n');
  }
  return helperSources;
}
function validateDeclaredReasonCodes(meta, runFilePath) {
  if (!meta || meta.reasonCodes === undefined) return;
  assert.ok(
    Array.isArray(meta.reasonCodes) && meta.reasonCodes.length > 0,
    'meta.reasonCodes, when given, must be a non-empty array'
  );
  // The declaration itself doesn't count as the rule reporting a code.
  const src = fs.readFileSync(runFilePath, 'utf8').replace(/\breasonCodes\s*:\s*\[[^\]]*\]/, '');
  for (const code of meta.reasonCodes) {
    assert.ok(
      typeof code === 'string' && /^[A-Za-z][\w.-]*$/.test(code),
      `meta.reasonCodes: "${code}" is not a reason code`
    );
    const quoted = (text) => text.includes(`'${code}'`) || text.includes(`"${code}"`);
    assert.ok(
      quoted(src) || quoted(readHelperSources()),
      `meta.reasonCodes: "${code}" does not appear in the rule's source or the shared helpers'`
    );
  }
}

// meta.margin declares what a rule measures against a threshold (see
// src/core/margin.js). A malformed one would silently report no margin, so a
// built-in rule's has to be complete, and its source has to hand candidates
// over, or the declaration promises a field the rule never fills.
function validateMarginDeclaration(meta, runFilePath) {
  if (!meta || meta.margin === undefined) return;
  const g = meta.margin;
  assert.ok(g && typeof g === 'object' && !Array.isArray(g), 'meta.margin must be an object');
  assert.ok(
    typeof g.measure === 'string' && /^[a-z][a-z0-9-]*$/.test(g.measure),
    `meta.margin.measure must be a lowercase, hyphenated name, got ${JSON.stringify(g.measure)}`
  );
  assert.ok(
    MARGIN_UNITS.includes(g.unit),
    `meta.margin.unit must be one of ${MARGIN_UNITS.join(', ')}, got ${JSON.stringify(g.unit)}`
  );
  assert.ok(
    MARGIN_LIMITS.includes(g.limit),
    `meta.margin.limit must be one of ${MARGIN_LIMITS.join(', ')}, got ${JSON.stringify(g.limit)}`
  );
  if (g.band !== undefined) {
    const b = g.band;
    const keys = b && typeof b === 'object' && !Array.isArray(b) ? Object.keys(b) : [];
    assert.ok(
      keys.length === 1 && (keys[0] === 'relative' || keys[0] === 'absolute'),
      `meta.margin.band must be { relative } or { absolute }, got ${JSON.stringify(b)}`
    );
    if (keys[0] === 'relative') {
      assert.ok(
        typeof b.relative === 'number' && b.relative > 0 && b.relative <= 1,
        `meta.margin.band.relative must be a number above 0 and at most 1, got ${JSON.stringify(b.relative)}`
      );
    } else {
      assert.ok(
        typeof b.absolute === 'number' && b.absolute > 0 && Number.isFinite(b.absolute),
        `meta.margin.band.absolute must be a finite number above 0, got ${JSON.stringify(b.absolute)}`
      );
    }
  }
  const src = fs.readFileSync(runFilePath, 'utf8');
  assert.ok(
    /\bmarginCandidates\b/.test(src.replace(/\bmargin\s*:\s*\{(?:[^{}]|\{[^{}]*\})*\}/, '')),
    "meta.margin is declared but the rule's source never returns marginCandidates"
  );
}

// meta.severities lists the severities a rule grades its findings by. Each
// is translated through its i18n keys, whose English must be the text the
// meta gives, so the catalog, the docs and the findings say the same; and
// each key appears in the source outside the meta, or nothing gives it.
// Every rule declares how its findings are graded (meta.severities), save
// those scripts/data/severities-pending.json still lists. A rule with one
// criterion gives it to every finding; one with several names a finding's in
// severityBasis, or lists the reason codes each covers, all its failing and
// undecided codes covered.
const SEVERITIES_PENDING = new Set(
  JSON.parse(fs.readFileSync(path.join(__dirname, 'data/severities-pending.json'), 'utf8')).rules
);
function validateSeverities(meta, enDict, runFilePath, ruleId) {
  const pending = SEVERITIES_PENDING.has(ruleId);
  if (!meta || meta.severities === undefined) {
    assert.ok(
      pending,
      'meta.severities is required: the criteria for the severity of each finding'
    );
    return;
  }
  assert.ok(
    !pending,
    `meta.severities is declared: remove ${ruleId} from scripts/data/severities-pending.json`
  );
  const list = meta.severities;
  assert.ok(Array.isArray(list) && list.length, 'meta.severities must be a non-empty array');
  const src = fs.readFileSync(runFilePath, 'utf8');
  const declared = (parseReasonCodes(jsdocTag(src, 'reason-codes')) || []).filter((c) => c.code);
  const declaredCodes = new Set(declared.map((c) => c.code).concat(meta.reasonCodes || []));
  const namesKeys = /severityBasis/.test(src);
  const keys = new Set();
  const covered = new Set();
  for (const g of list) {
    const at = `meta.severities ${JSON.stringify(g && g.key)}`;
    assert.ok(
      ['minor', 'moderate', 'serious', 'critical'].includes(g.severity),
      `${at}: severity must be minor, moderate, serious or critical`
    );
    assert.ok(
      typeof g.key === 'string' && /^[a-z][A-Za-z0-9]*$/.test(g.key),
      `${at}: key must be a camelCase name`
    );
    assert.ok(!keys.has(g.key), `${at}: key listed twice`);
    keys.add(g.key);
    for (const field of ['when', 'why']) {
      assert.ok(typeof g[field] === 'string' && g[field].trim(), `${at}: ${field} must be text`);
      const i18nKey = g.i18n && g.i18n[`${field}Key`];
      assert.ok(typeof i18nKey === 'string' && i18nKey, `${at}: i18n.${field}Key is required`);
      validateI18nKeyExists(enDict, i18nKey, `${at} ${field}`);
      assert.equal(enDict[i18nKey], g[field], `${at}: ${field} differs from ${i18nKey} in English`);
    }
    if (g.reasonCodes !== undefined) {
      assert.ok(
        Array.isArray(g.reasonCodes) && g.reasonCodes.length,
        `${at}: reasonCodes must be a non-empty list`
      );
      for (const code of g.reasonCodes) {
        assert.ok(declaredCodes.has(code), `${at}: ${code} is not one of the rule's reason codes`);
        assert.ok(!covered.has(code), `${at}: ${code} is covered by two criteria`);
        covered.add(code);
      }
    } else if (list.length > 1) {
      const uses = src.split(`'${g.key}'`).length - 1;
      assert.ok(
        uses >= 2,
        `${at}: the rule never gives this key in severityBasis, and lists no reasonCodes`
      );
    }
  }
  const ranks = ['minor', 'moderate', 'serious', 'critical'];
  const highest = ranks[Math.max(...list.map((g) => ranks.indexOf(g.severity)))];
  assert.equal(
    meta.defaultSeverity,
    highest,
    `meta.defaultSeverity must be the highest severity meta.severities declares (${highest})`
  );
  if (list.length > 1 && !namesKeys) {
    for (const c of declared) {
      if (!c.outcomes.some((o) => o === 'fail' || o === 'cantTell')) continue;
      assert.ok(covered.has(c.code), `meta.severities: no criterion covers ${c.code}`);
    }
  }
}

function validateUncertaintyCodes(runFilePath) {
  const codes = extractUncertaintyCodesFromSource(runFilePath);
  for (const code of codes) {
    assert.ok(
      isUncertaintyCode(code),
      `uncertainty.code "${code}" is not in the vocabulary (${UNCERTAINTY_CODE_VALUES.join(', ')})`
    );
  }
  return codes;
}

function validateMeta(meta) {
  const required = [
    'title',
    'description',
    'i18n',
    'helpUrl',
    'tags',
    'wcagSc',
    'normativeMappings',
    'defaultSeverity',
    'category',
    'type',
    'defaultConfidence',
    'coverage'
  ];
  for (const k of required) {
    assert.ok(hasOwn(meta, k), `meta missing required key: ${k}`);
  }

  assert.ok(isNonEmptyString(meta.title), 'meta.title must be non-empty string');
  assert.ok(isNonEmptyString(meta.description), 'meta.description must be non-empty string');

  assert.ok(meta.i18n && typeof meta.i18n === 'object', 'meta.i18n must be object');
  assert.ok(isNonEmptyString(meta.i18n.titleKey), 'meta.i18n.titleKey must be non-empty string');
  assert.ok(
    isNonEmptyString(meta.i18n.descriptionKey),
    'meta.i18n.descriptionKey must be non-empty string'
  );

  assert.ok(Array.isArray(meta.tags) && meta.tags.length > 0, 'meta.tags must be non-empty array');

  // wcagSc: a rule that claims a Success Criterion must declare at least one, whatever
  // its type. A rule tagged 'best-practice' claims none and declares nothing
  // (wcagSc: [], normativeMappings: [], coverage: {}); deciding deterministically while
  // claiming no criterion is its own case in RULE_TAXONOMY.md 1.1, so this is open to
  // automatic rules and not only to advisory ones.
  assert.ok(Array.isArray(meta.wcagSc), 'meta.wcagSc must be an array');
  const claimsNoCriterion =
    Array.isArray(meta.tags) &&
    (meta.tags.map(String).includes('best-practice') || isOptInRule(meta.tags));
  if (meta.type === 'automatic' && !claimsNoCriterion) {
    assert.ok(meta.wcagSc.length > 0, 'meta.wcagSc must be non-empty array for automatic checks');
  }

  assert.ok(Array.isArray(meta.normativeMappings), 'meta.normativeMappings must be an array');

  if (meta.type === 'automatic' || meta.type === 'manual') {
    if (meta.type === 'automatic' && !claimsNoCriterion) {
      assert.ok(
        meta.normativeMappings.length > 0,
        'meta.normativeMappings must be non-empty array for automatic checks'
      );
    }
    // wcagSc and normativeMappings must be consistently empty or both populated -- a
    // Tier 1b advisory rule declares neither; every other rule (automatic, or a manual
    // quality-review rule) declares both, aligned 1:1 below.
    assert.ok(
      (meta.wcagSc.length === 0) === (meta.normativeMappings.length === 0),
      'meta.wcagSc and meta.normativeMappings must be consistently empty or both non-empty'
    );
    for (const mm of meta.normativeMappings) {
      assert.ok(mm && typeof mm === 'object', 'normativeMappings entries must be objects');
      for (const kk of ['standard', 'version', 'requirement', 'title', 'conformanceLevel']) {
        assert.ok(isNonEmptyString(mm[kk]), `normativeMappings entry missing/empty: ${kk}`);
      }
    }
    // Ensure mappings align with wcagSc
    for (const sc of meta.wcagSc) {
      assert.ok(
        meta.normativeMappings.some((mm) => mm.requirement === sc),
        `meta.normativeMappings must include requirement matching wcagSc: ${sc}`
      );
    }
  } else {
    assert.fail(`meta.type must be "automatic" or "manual" (got: ${meta.type})`);
  }

  // coverage facets (only applies to SC-tied rules; a Tier 1b wcagSc:[] rule has none --
  // its coverage is legitimately {}, since coverage.facetsBySc is WCAG-SC-keyed only)
  assert.ok(meta.coverage && typeof meta.coverage === 'object', 'meta.coverage must be object');
  if (meta.wcagSc.length > 0) {
    assert.ok(
      meta.coverage.facetsBySc && typeof meta.coverage.facetsBySc === 'object',
      'meta.coverage.facetsBySc must be object'
    );
    for (const sc of meta.wcagSc) {
      const facets = meta.coverage.facetsBySc[sc];
      assert.ok(
        Array.isArray(facets) && facets.length > 0,
        `coverage.facetsBySc must include non-empty facets array for SC ${sc}`
      );
    }
  }
}

function validateTags(meta) {
  const tags = new Set(meta.tags.map(String));

  // Required repo conventions
  assert.ok(tags.has('atomic'), 'meta.tags must include "atomic"');
  assert.ok(tags.has(meta.type), `meta.tags must include "${meta.type}"`);

  if (meta.wcagSc.length === 0) {
    // Tier 1b: a pure "Best Practice" advisory rule with no WCAG SC at all carries
    // 'best-practice' instead of any wcag2*/wcag21*/wcag22* level tag. A rule for
    // another standard's own requirement carries that standard's rule tag instead.
    assert.ok(
      tags.has('best-practice') || isOptInRule(meta.tags),
      'meta.tags must include "best-practice" (or a standard\'s rule tag) for a rule with no wcagSc'
    );
    return;
  }

  // WCAG level tag derived from mappings (automatic) or informative refs (manual) or default.
  const expectedLevel = expectedLevelTagFromMappings(
    meta.normativeMappings,
    meta.informativeReferences,
    meta.wcagSc
  );
  assert.ok(
    tags.has(expectedLevel),
    `meta.tags must include conformance level tag "${expectedLevel}" derived from mappings/references`
  );

  // SC tags derived from wcagSc (applies to both automatic and manual)
  for (const sc of meta.wcagSc) {
    const scTag = normalizeScTag(sc);
    assert.ok(
      tags.has(scTag),
      `meta.tags must include SC tag "${scTag}" derived from wcagSc (${sc})`
    );
  }
}

function validateRunInPageSerialization(runInPage) {
  assert.equal(typeof runInPage, 'function', 'runInPage must be a function');

  const src = Function.prototype.toString.call(runInPage);

  // IMPORTANT: Avoid false positives for common DOM usage like:
  //   el.id, getAttribute("id"), html snippets containing `id="..."`, etc.
  //
  // Strategy:
  // 1) Strip comments
  // 2) Strip string/template literals (replace their contents with blanks)
  // 3) Then scan for forbidden identifiers as standalone tokens (not property access)
  function stripCommentsAndStrings(code) {
    let out = code;

    // Remove block comments /* ... */
    out = out.replace(/\/\*[\s\S]*?\*\//g, ' ');
    // Remove line comments // ...
    out = out.replace(/(^|[^:])\/\/.*$/gm, '$1 ');

    // Regex literals go first: one can contain a quote (/"/g) that would
    // otherwise open a phantom string. Only a slash in expression position
    // counts, so a division and a // comment are both left alone.
    out = out.replace(
      /(^|[=(,:[!&|?{};+\-*%~^]|\breturn\b|\btypeof\b)(\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+\/[gimsuy]*/g,
      '$1$2/ /'
    );

    // Then all three string forms in one pass, so whichever quote opens first
    // also closes the literal. Stripping them in sequence lets an apostrophe
    // inside a double-quoted string swallow the code after it.
    out = out.replace(/`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, ' "" ');

    return out;
  }

  const scan = stripCommentsAndStrings(src);

  // Forbidden patterns (standalone identifiers, not property access)
  // - meta: would indicate outer-scope meta reference
  // - id: would indicate outer-scope id reference
  //
  // We intentionally allow `.id` property access, strings containing "id", and
  // `id: ...`/`meta: ...` used as an object-literal property KEY (a common,
  // safe pattern for reporting e.g. `data: { details: { id: refId } }`). A
  // property key is never evaluated as an outer-scope variable reference,
  // unlike a bare `id`/`meta` token or the `{ id }` shorthand (still caught,
  // since it isn't followed by a colon).
  const forbidden = [
    { re: /(?<![.\w$])meta(?![\w$])(?!\s*:)/g, name: 'meta' },
    { re: /(?<![.\w$])id(?![\w$])(?!\s*:)/g, name: 'id' },
    { re: /\brequire\s*\(/g, name: 'require(' },
    { re: /\bimport\b/g, name: 'import' }
  ];

  for (const { re, name } of forbidden) {
    assert.ok(!re.test(scan), `runInPage source appears to reference forbidden token: ${name}`);
  }
}

function validateOccurrencesShape(ruleResult) {
  const occs = ruleResult.occurrences || [];
  for (const o of occs) {
    assert.ok(typeof o === 'object' && o, 'occurrence must be object');
    assert.ok(typeof o.html === 'string', 'occurrence.html must be string');
    assert.ok(typeof o.summary === 'string', 'occurrence.summary must be string');
    assert.ok(typeof o.hint === 'string', 'occurrence.hint must be string');

    if (o.i18n != null) {
      assert.ok(typeof o.i18n === 'object', 'occurrence.i18n must be object or null');
      assert.ok(
        isNonEmptyString(o.i18n.summaryKey),
        'occurrence.i18n.summaryKey must be non-empty'
      );
      assert.ok(isNonEmptyString(o.i18n.hintKey), 'occurrence.i18n.hintKey must be non-empty');
      if (o.i18n.params != null) {
        assert.ok(
          typeof o.i18n.params === 'object',
          'occurrence.i18n.params must be object when present'
        );
      }
    }

    assert.ok(o.data && typeof o.data === 'object', 'occurrence.data must exist');
    // data.visibilityFilter is documented as optional (docs/OUTPUT_SCHEMA.md: "Present on
    // most occurrences" -- not a universal requirement, e.g. rules with no single
    // accessibility-tree-eligibility-relevant target element legitimately omit it).
    // Validate its shape only when the rule actually provided one.
    if (o.data.visibilityFilter != null) {
      const vf = o.data.visibilityFilter;
      assert.ok(
        typeof vf === 'object',
        'occurrence.data.visibilityFilter must be object when present'
      );
      assert.ok('targetSet' in vf, 'visibilityFilter.targetSet required');
      assert.ok('accEligible' in vf, 'visibilityFilter.accEligible required');
      assert.ok('reasons' in vf, 'visibilityFilter.reasons required');
    }
  }
}

function validateOutcomeOccurrenceInvariants(ruleResult, isAutomatic) {
  const occCount = (ruleResult.occurrences || []).length;

  if (isAutomatic) {
    // An automatic rule may ask (cantTell) where it cannot decide, as
    // RULE_AUTHORING.md's outcome contract allows, always with the
    // occurrences that need review.
    const ok = new Set(['pass', 'fail', 'cantTell', 'notApplicable']);
    assert.ok(
      ok.has(ruleResult.outcome),
      `automatic rule outcome must be one of ${Array.from(ok).join(', ')}`
    );

    if (ruleResult.outcome === 'fail' || ruleResult.outcome === 'cantTell') {
      assert.ok(occCount >= 1, `${ruleResult.outcome} outcome must include >= 1 occurrence`);
    } else {
      // In this ruleset, pass and notApplicable are expected to carry no occurrences
      assert.ok(occCount === 0, `${ruleResult.outcome} outcome must include 0 occurrences`);
    }
  } else {
    // A manual rule asks (cantTell) and never fails. It passes when it
    // applied and the answer that needs no judgment is the one it found
    // (RULE_TAXONOMY.md §1.1, RULE_AUTHORING.md §8.3).
    const ok = new Set(['pass', 'cantTell', 'notApplicable']);
    assert.ok(
      ok.has(ruleResult.outcome),
      `manual rule outcome must be one of ${Array.from(ok).join(', ')}`
    );

    if (ruleResult.outcome === 'cantTell') {
      assert.ok(occCount >= 1, 'cantTell outcome must include >= 1 occurrence');
    } else {
      assert.ok(occCount === 0, `${ruleResult.outcome} outcome must include 0 occurrences`);
    }
  }
}

function validateDeterminism(runFn, ruleIdForFocus) {
  function sanitizeEngineOutput(x) {
    const y = deepCloneJson(x);

    // Engine-level dynamic fields
    if (y && typeof y === 'object') {
      if ('timestamp' in y) delete y.timestamp;
      if ('durationMs' in y) delete y.durationMs;
      if ('duration' in y) delete y.duration;
      if ('timings' in y) delete y.timings;
    }

    // Focus determinism on a single rule when requested to avoid unrelated rule noise.
    if (ruleIdForFocus) {
      const r = getRuleResultFromEngineOutput(y, ruleIdForFocus);
      return r ? deepCloneJson(r) : null;
    }

    return y;
  }

  const r1 = sanitizeEngineOutput(runFn());
  const r2 = sanitizeEngineOutput(runFn());

  assert.deepStrictEqual(
    r1,
    r2,
    'engine output must be deterministic (deepStrictEqual after sanitizing expected dynamic fields like timestamp)'
  );
}

function getRuleResultFromEngineOutput(engineOutput, ruleId) {
  if (!engineOutput) return null;

  // Your engine outputs results in these arrays:
  // - rulesResults: automatic + manual rule results
  // - checksResults: (sometimes) check-like results
  const arrays = [
    engineOutput.rulesResults,
    engineOutput.checksResults,
    engineOutput.rules, // legacy / other shapes
    engineOutput.results, // generic
    engineOutput.ruleResults // generic
  ];

  for (const arr of arrays) {
    if (Array.isArray(arr)) {
      const found = arr.find((r) => r && (r.ruleId === ruleId || r.id === ruleId));
      if (found) return found;
    }
  }

  // Map-style containers (just in case)
  const maps = [engineOutput.byRuleId, engineOutput.resultsByRuleId, engineOutput.ruleResultsById];
  for (const m of maps) {
    if (m && typeof m === 'object' && m[ruleId]) return m[ruleId];
  }

  return null;
}

// The catalog generators (src/rule-docs.js,
// scripts/lib/rule-review-data.js) end a tag's text at the first line that
// starts with `@`, so prose that wraps an `@word` onto the start of a line is
// silently cut off there. A tag sits one space after the `*`; anything else
// starting a line with `@` is a continuation line read as a tag.
function assertHeaderTagsWellFormed(source) {
  const header = /\/\*\*[\s\S]*?\*\//.exec(source);
  if (!header) return;
  for (const line of header[0].split('\n')) {
    const m = /^[ \t]*\*([ \t]*)@(\S*)/.exec(line);
    if (!m) continue;
    assert.ok(
      m[1] === ' ' && /^[\w-]+$/.test(m[2]),
      `rule header line starts with "@" but is not a tag (rewrap it): ${line.trim()}`
    );
  }
}

// The tags the rule catalog and the docs site publish can't send a reader to
// what only the source shows: the implementation notes, or code.
const PUBLISHED_TAGS = ['summary', 'applicability', 'expectation', 'reports'];
const UNSEEN_REFERENCE =
  /implementation[- ]notes|\bsee\s+(?:the\s+)?(?:[\w./-]+\.js\b|helpers\.|[A-Z][A-Z0-9]*_[A-Z0-9_]+)/i;

function assertPublishedTagsSelfContained(source) {
  const header = /\/\*\*[\s\S]*?\*\//.exec(source);
  if (!header) return;
  const tags = {};
  let tag = null;
  for (const line of header[0].split('\n')) {
    const text = line.replace(/^[ \t]*\*+\/?[ \t]?/, '');
    const m = /^@([\w-]+)\s*(.*)$/.exec(text);
    if (m) {
      tag = m[1];
      tags[tag] = m[2];
    } else if (tag) {
      tags[tag] += ' ' + text.trim();
    }
  }
  for (const name of PUBLISHED_TAGS) {
    const hit = UNSEEN_REFERENCE.exec(tags[name] || '');
    assert.ok(
      !hit,
      `@${name} refers to what readers of the rule catalog can't see ("${hit && hit[0]}"): say it in place`
    );
  }
}

function main() {
  const rulePathArg = process.argv[2];
  if (!rulePathArg) {
    console.error('Usage: node validate-rule.js path/to/rule.js');
    process.exit(2);
  }

  const ruleAbsPath = path.resolve(rulePathArg);
  const repoRoot = process.cwd();

  // Load module
  let mod = require(ruleAbsPath);
  assert.ok(mod && typeof mod === 'object', 'rule module must export an object');
  assertHeaderTagsWellFormed(fs.readFileSync(ruleAbsPath, 'utf8'));
  assertPublishedTagsSelfContained(fs.readFileSync(ruleAbsPath, 'utf8'));

  // A variant (src/core/rule-variants.js) has no code of its own: it is
  // checked as its base rule's code run under its own id, meta and messages.
  let codePath = ruleAbsPath;
  let ownKey = (key) => key;
  if (isVariant(mod)) {
    const extra = Object.keys(mod)
      .filter((k) => !['id', 'from', 'config', 'meta'].includes(k))
      .sort();
    assert.deepStrictEqual(
      extra,
      [],
      `a variant exports only id, from, config, meta (got: ${extra.join(', ')})`
    );
    const baseFile = findRuleFile(mod.from);
    assert.ok(baseFile, `variant ${mod.id}: from names ${mod.from}, which is no rule`);
    const { modules, problems } = resolveVariants([
      { file: baseFile, mod: require(baseFile) },
      { file: ruleAbsPath, mod }
    ]);
    assert.deepStrictEqual(problems, [], `variant ${mod.id}: ${problems.join('; ')}`);
    mod = modules[1].mod;
    codePath = baseFile;
    const { from, to } = mod.variant.messages;
    ownKey = (key) => (key.startsWith(from + '_') ? to + key.slice(from.length) : key);
  }

  // Exports
  for (const k of ['id', 'meta', 'runInPage']) {
    assert.ok(hasOwn(mod, k), `module missing export: ${k}`);
  }

  // applicability, settings (the names a variant may change) and settingsInfo
  // (what each changes) are optional parts of the contract; anything else is
  // a typo or a helper that should live inside runInPage.
  const allowed = new Set([
    'id',
    'meta',
    'runInPage',
    'applicability',
    'settings',
    'settingsInfo',
    'variant'
  ]);
  const unexpected = Object.keys(mod)
    .filter((k) => !allowed.has(k))
    .sort();
  assert.deepStrictEqual(
    unexpected,
    [],
    `module exports more than id, meta, runInPage, applicability, settings, settingsInfo (got: ${unexpected.join(', ')})`
  );
  if (hasOwn(mod, 'settings')) {
    assert.ok(
      mod.settings && typeof mod.settings === 'object' && !Array.isArray(mod.settings),
      'settings, when exported, must be an object of setting names and defaults'
    );
  }
  // settingsInfo describes the settings, one entry each, for the catalog and
  // docs/RULE_SETTINGS.md; a choice lists the values it takes, its default
  // among them.
  if (hasOwn(mod, 'settingsInfo')) {
    assert.ok(hasOwn(mod, 'settings'), 'settingsInfo describes settings, which this rule lacks');
    for (const name of Object.keys(mod.settingsInfo)) {
      assert.ok(hasOwn(mod.settings, name), `settingsInfo.${name} describes no setting`);
      const info = mod.settingsInfo[name];
      assert.ok(isNonEmptyString(info.description), `settingsInfo.${name} needs a description`);
      assert.ok(isNonEmptyString(info.basis), `settingsInfo.${name} needs a basis`);
      if (info.values !== undefined) {
        assert.ok(
          Array.isArray(info.values) && info.values.includes(mod.settings[name]),
          `settingsInfo.${name}.values must be a list holding its default`
        );
      }
    }
  }

  if (hasOwn(mod, 'applicability')) {
    assert.ok(
      typeof mod.applicability === 'function',
      'applicability, when exported, must be a function'
    );
  }

  // id
  assert.ok(isNonEmptyString(mod.id), 'id must be non-empty string');
  assert.ok(mod.id.startsWith(''), 'id must start with ');

  // meta + tags
  validateMeta(mod.meta);

  // Facet registry checks (coverage contract)
  const {
    byId: facetById,
    all: allFacets,
    path: facetRegistryPath
  } = loadWcagFacetsRegistry(repoRoot);

  validateFacetLabelsNoHtmlEscaping(allFacets, facetRegistryPath);
  validateRuleFacetsExistInRegistry(mod.meta, facetById, facetRegistryPath, ruleAbsPath);
  validateRuleDoesNotUseMacroFacets(mod.meta, facetById, facetRegistryPath, ruleAbsPath);

  const isAutomatic = mod.meta.type === 'automatic';
  const isManual = mod.meta.type === 'manual';
  assert.ok(isAutomatic || isManual, 'meta.type must be "automatic" or "manual"');

  validateTags(mod.meta);

  // runInPage serialization safety
  validateRunInPageSerialization(mod.runInPage);

  // i18n dictionary loading
  const { dict: enDict, enPaths } = loadEnDictionary(repoRoot);

  // Validate meta i18n keys exist
  validateI18nKeyExists(enDict, mod.meta.i18n.titleKey, 'meta.i18n.titleKey');
  validateI18nKeyExists(enDict, mod.meta.i18n.descriptionKey, 'meta.i18n.descriptionKey');

  validateI18nMatchesMeta(enDict, mod.meta.i18n.titleKey, mod.meta.title, 'meta.title');
  validateI18nMatchesMeta(
    enDict,
    mod.meta.i18n.descriptionKey,
    mod.meta.description,
    'meta.description'
  );

  validateReview(
    JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/i18n/procedures/en.json'), 'utf8')),
    mod.meta,
    mod.id,
    codePath
  );

  // Validate i18n keys referenced in source (static extraction)
  // (a variant's: its base's keys, read from the variant's own prefix)
  const { keys: staticKeys } = extractI18nKeysFromSource(codePath);
  for (const k of staticKeys) {
    validateI18nKeyExists(enDict, ownKey(k), 'static i18n key');
  }

  // Keep the cantTell vocabulary closed (static extraction)
  validateUncertaintyCodes(codePath);
  validateDeclaredReasonCodes(mod.meta, codePath);
  validateMarginDeclaration(mod.meta, codePath);
  validateSeverities(mod.meta, enDict, codePath, mod.id);

  // Runtime validation via engine
  const RULE_ID = mod.id;
  console.log('RULE_ID:', RULE_ID);

  // Probe HTML inputs (rule-specific checks should still exist; this is a safety harness)
  const htmlNoTargets = '<!doctype html><html><body><p>none</p></body></html>';

  // A generic probe that tends to provide at least one element for image-related checks.
  // For non-image checks, you should still rely on the rule’s dedicated .test.js, but this should not throw.
  const htmlProbe =
    '<!doctype html><html><body>' +
    '<img id="probe_img_ok" src="x.png" alt="ok">' +
    '<img id="probe_img_missing" src="x.png">' +
    '<map name="m"><area id="probe_area" href="#x"></area></map>' +
    '<input id="probe_input_image" type="image" src="x.png">' +
    '<canvas id="probe_canvas"></canvas>' +
    '<object id="probe_object" data="x.swf"></object>' +
    '<embed id="probe_embed" src="x.swf">' +
    '<svg id="probe_svg" xmlns="http://www.w3.org/2000/svg"></svg>' +
    '<video id="probe_video" poster="x.png"></video>' +
    '</body></html>';

  const runOn = (html) =>
    runa11yCoreOnHtml(html, { runOnly: runOnlyForRule(RULE_ID, mod.meta.tags) });

  // No-throws + determinism
  validateDeterminism(() => runOn(htmlNoTargets), RULE_ID);
  validateDeterminism(() => runOn(htmlProbe), RULE_ID);

  // Extract rule result and validate shape + outcome invariants
  const out = runOn(htmlProbe);
  const ruleRes = getRuleResultFromEngineOutput(out, RULE_ID);
  assert.ok(ruleRes, `engine output must include rule result for ${RULE_ID}`);

  validateOccurrencesShape(ruleRes);
  validateOutcomeOccurrenceInvariants(ruleRes, isAutomatic);

  // Validate runtime occurrence i18n keys exist in en dict (for occurrences produced by the probe)
  for (const o of ruleRes.occurrences || []) {
    if (o && o.i18n) {
      validateI18nKeyExists(enDict, o.i18n.summaryKey, 'occurrence.i18n.summaryKey');
      validateI18nKeyExists(enDict, o.i18n.hintKey, 'occurrence.i18n.hintKey');
    }
  }

  console.log(`✅ Rule validated: ${RULE_ID}`);
  console.log(`   English dictionaries: ${enPaths.join(', ')}`);
}

// Run as a script; required (tests/validate-rule.test.js), expose the checks
// that need no rule file.
if (require.main === module) {
  main();
} else {
  module.exports = { validateOutcomeOccurrenceInvariants };
}
