/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * Rule variants: a rule that is another rule with different settings, written
 * as data rather than as a copy of its code.
 *
 *   module.exports = {
 *     id: 'acme-contrast-uniform',
 *     from: 'contrast-minimum',          // the base rule
 *     config: { largeTextRatio: 4.5 },   // settings the base declares
 *     meta: { ... }                      // the variant's own, as any rule's
 *   };
 *
 * The base rule exports `settings`, the names it reads from ctx.config with
 * their defaults (docs/RULE_AUTHORING.md, "Rule variants"). The variant runs
 * the base's runInPage and applicability, with its `config` in ctx.config,
 * under its own id, meta and messages: every message key of the base's that
 * starts with the base's prefix (its meta.i18n.titleKey without `_title`) is
 * read from the variant's prefix instead, so the variant's dictionary needs
 * the same keys under its own prefix (a pack's variant that leaves one out
 * reads the base's text: preparePacks in src/pack.js).
 */

function isVariant(mod) {
  return !!mod && typeof mod === 'object' && typeof mod.from === 'string';
}

// A rule's message prefix: its meta.i18n.titleKey without `_title`.
function messagePrefix(meta) {
  const key = meta && meta.i18n && meta.i18n.titleKey;
  return typeof key === 'string' && key.endsWith('_title') ? key.slice(0, -'_title'.length) : null;
}

// What is wrong with a variant's config for a base rule (named `from`) that
// declares `settings`, as messages. A setting is a threshold: one whose
// default is a number takes a finite number above 0, and one whose default is
// null (the rule's own value, as contrast-minimum's boldLargeMinPx) takes
// such a number or null; NaN, an infinity, 0 or a negative would otherwise
// be read as the default, or make the rule pass everything, without a word.
// A setting with a default of another type takes a value of that type, and
// one the base lists `values` for in its settingsInfo takes one of them.
function settingsProblems(from, settings, config, info) {
  const problems = [];
  const describe = (v) =>
    typeof v === 'number'
      ? String(v)
      : typeof v === 'string'
        ? JSON.stringify(v)
        : v === null
          ? 'null'
          : Array.isArray(v)
            ? 'an array'
            : 'a ' + typeof v;
  for (const [name, value] of Object.entries(config)) {
    if (!Object.prototype.hasOwnProperty.call(settings, name)) {
      problems.push(`${from} has no setting ${name} (it has: ${Object.keys(settings).join(', ')})`);
      continue;
    }
    const def = settings[name];
    if (def === null || typeof def === 'number') {
      if (def === null && value === null) continue;
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        problems.push(
          `setting ${name} must be a finite number above 0${def === null ? ', or null' : ''}, not ${describe(value)}`
        );
      }
    } else if (typeof value !== typeof def) {
      problems.push(`setting ${name} must be a ${typeof def}, not ${describe(value)}`);
    } else {
      const values =
        info && info[name] && Array.isArray(info[name].values) ? info[name].values : null;
      if (values && !values.includes(value)) {
        problems.push(
          `setting ${name} must be one of ${values.map(describe).join(', ')}, not ${describe(value)}`
        );
      }
    }
  }
  return problems;
}

// Resolve every variant among loaded modules ([{ file, mod }]) against its
// base. Returns { modules, problems }: `modules` in the same order, a variant
// replaced by a rule module with its base's runInPage and applicability and a
// `variant` field ({ of, file, config, messages: { from, to } }), where `file`
// is the base's; `problems` names every variant that cannot be resolved.
function resolveVariants(entries) {
  const byId = new Map();
  for (const e of entries) if (e.mod && typeof e.mod.id === 'string') byId.set(e.mod.id, e);
  const problems = [];
  const modules = entries.map((e) => {
    const mod = e.mod;
    if (!isVariant(mod)) return e;
    const where = `${mod.id || '(no id)'} (${e.file})`;
    const base = byId.get(mod.from);
    if (!base) {
      problems.push(`${where}: from names ${mod.from}, which is no rule`);
      return e;
    }
    if (isVariant(base.mod)) {
      problems.push(`${where}: ${mod.from} is itself a variant; derive from its base`);
      return e;
    }
    const settings =
      base.mod.settings && typeof base.mod.settings === 'object' ? base.mod.settings : null;
    if (!settings) {
      problems.push(
        `${where}: ${mod.from} declares no settings, so it has no variants` +
          (base.file && base.file !== e.file && /: /.test(String(base.file))
            ? ` (here ${mod.from} is ${String(base.file).split(': ')[0]}'s override, which declares none)`
            : '')
      );
      return e;
    }
    const config = mod.config && typeof mod.config === 'object' ? mod.config : {};
    for (const p of settingsProblems(mod.from, settings, config, base.mod.settingsInfo))
      problems.push(`${where}: ${p}`);
    const from = messagePrefix(base.mod.meta);
    const to = messagePrefix(mod.meta);
    if (!to) {
      const given = mod.meta && mod.meta.i18n && mod.meta.i18n.titleKey;
      problems.push(
        given
          ? `${where}: meta.i18n.titleKey must end in _title`
          : `${where}: a variant needs meta.i18n.titleKey, ending in _title: its messages' prefix`
      );
    }
    const severities = variantSeverities(base.mod.meta, mod.meta);
    for (const p of severities.problems) problems.push(`${where}: ${p}`);
    return {
      file: e.file,
      mod: {
        id: mod.id,
        meta: severities.list ? { ...mod.meta, severities: severities.list } : mod.meta,
        runInPage: base.mod.runInPage,
        ...(typeof base.mod.applicability === 'function'
          ? { applicability: base.mod.applicability }
          : {}),
        variant: { of: base.mod.id, file: base.file, config: { ...config }, messages: { from, to } }
      }
    };
  });
  return { modules, problems };
}

// A variant grades its findings as its base does: by the base's severities
// and their keys, so every language that translates the base reads them,
// unless it declares its own, which must name every key the base's code gives.
// One that sets a defaultSeverity other than its base's keeps that one severity.
function variantSeverities(baseMeta, meta) {
  const base = baseMeta && Array.isArray(baseMeta.severities) ? baseMeta.severities : null;
  if (!base) return { list: null, problems: [] };
  const ownDefault = meta && meta.defaultSeverity;
  if (
    !(meta && Array.isArray(meta.severities)) &&
    ownDefault !== undefined &&
    ownDefault !== baseMeta.defaultSeverity
  )
    return { list: null, problems: [] };
  const own = meta && Array.isArray(meta.severities) ? meta.severities : null;
  if (own) {
    const keys = new Set(own.map((g) => g && g.key));
    const missing = base.map((g) => g.key).filter((k) => !keys.has(k));
    return {
      list: null,
      problems: missing.length
        ? [`meta.severities leaves out ${missing.join(', ')}, which the base rule gives`]
        : []
    };
  }
  const list = base.map((g) => ({ ...g, ...(g.i18n ? { i18n: { ...g.i18n } } : {}) }));
  return { list, problems: [] };
}

// The settings a rule offers its variants, as the catalog lists them
// (getChecksCatalog()[i].variantSettings): each declared setting with its
// default and, from the rule's settingsInfo, the values it takes, what it
// changes and what in WCAG (or another standard) it stands on. [] for a rule
// with no settings.
function describeSettings(mod) {
  const settings = mod && mod.settings && typeof mod.settings === 'object' ? mod.settings : null;
  if (!settings) return [];
  const info = mod.settingsInfo && typeof mod.settingsInfo === 'object' ? mod.settingsInfo : {};
  return Object.keys(settings).map((name) => {
    const i = info[name] && typeof info[name] === 'object' ? info[name] : {};
    return {
      name,
      default: settings[name],
      values: Array.isArray(i.values) ? i.values.slice() : null,
      description: typeof i.description === 'string' ? i.description : '',
      basis: typeof i.basis === 'string' ? i.basis : ''
    };
  });
}

module.exports = { isVariant, messagePrefix, resolveVariants, settingsProblems, describeSettings };
