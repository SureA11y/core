/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * The rule docs core generates for its rules, for any set of rules: a pack's
 * as well as core's (scripts/generate-rule-catalog.js, generate-rule-
 * examples-coverage.js and generate-rule-examples-outcomes.js for core;
 * `surea11y-pack docs`, src/pack-docs.js, for a pack).
 *
 * - The rule catalog (RULE_CATALOG.md): a row per rule from the engine's own
 *   catalog, with the prose of each rule's source header (@applicability,
 *   @expectation, @reports).
 * - The examples (RULE_EXAMPLES.md), hand-written: which rules have none,
 *   and which examples give another outcome than their label says, each kept
 *   as a record that can only change on purpose.
 */

const fs = require('node:fs');
const path = require('node:path');
const { WCAG_CRITERIA } = require('./coverage/wcag-criteria.js');

// --- the rule catalog ---------------------------------------------------------

function levelFromTags(tags) {
  const t = Array.isArray(tags) ? tags : [];
  // A rule's level tag carries a version prefix matching the SC it belongs to
  // (wcag2* for WCAG 2.0 baseline, wcag21*/wcag22* for SCs introduced in 2.1/2.2 --
  // see src/coverage/wcag-version-map.js) -- never more than one prefix per rule,
  // so checking all three is safe and matches dom-runner.js's own synonym handling.
  if (t.includes('wcag2aaa') || t.includes('wcag21aaa') || t.includes('wcag22aaa')) return 'AAA';
  if (t.includes('wcag2aa') || t.includes('wcag21aa') || t.includes('wcag22aa')) return 'AA';
  if (t.includes('wcag2a') || t.includes('wcag21a') || t.includes('wcag22a')) return 'A';
  return '';
}

// Each criterion's own level, in the order of the WCAG SC column, so a rule
// mapped to 2.4.7 (AA) and 4.1.2 (A) reads "AA, A", not just its highest
// level. One level for all of them is written once. A criterion the table
// does not have takes the rule's level tag.
function levelsOf(wcagSc, tags) {
  const scs = Array.isArray(wcagSc) ? wcagSc : [];
  if (!scs.length) return levelFromTags(tags);
  const levels = scs.map((sc) => {
    const c = WCAG_CRITERIA.find((x) => x.sc === String(sc).trim());
    const l = c && (c.levels['2.2'] || c.levels['2.1'] || c.levels['2.0']);
    return l || levelFromTags(tags) || '—';
  });
  return new Set(levels).size === 1 ? levels[0] : levels.join(', ');
}

// Several rule titles and their prose legitimately contain literal HTML
// element names (<area>, <canvas>, <th>, <caption>, etc.), and left
// unescaped, a markdown-to-HTML renderer (GitHub, VS Code's preview, any
// HTML-aware viewer) parses them as real tags, not text. <th>/<caption> are
// the worst case: real table-structural elements nested inside a <td>, which
// can visibly corrupt the surrounding row.
// Outside code spans only: inside backticks markdown shows `<dt>` as it is,
// and would show an escape as the literal text `&lt;dt&gt;`.
function escapeAngles(s) {
  return String(s == null ? '' : s)
    .split(/(`[^`\n]*`)/)
    .map((part, i) => (i % 2 ? part : part.replace(/</g, '&lt;').replace(/>/g, '&gt;')))
    .join('');
}

// Same, plus the `|` cell delimiter, for text going into a markdown table.
// A backslash is escaped first, so one already before a `|` cannot undo it.
// A name written as plain Markdown text: angle brackets as entities, and
// the characters Markdown reads as markup (emphasis, code, links, a heading
// or a list at the start) escaped, so a pack's title reads as written.
function escapeText(s) {
  return String(s == null ? '' : s)
    .replace(/[\\`*_[\]#|]/g, (c) => '\\' + c)
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\r\n]+/g, ' ');
}

function escapePipes(s) {
  return escapeAngles(s).replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
}

function listRuleFiles(dirAbs) {
  if (!fs.existsSync(dirAbs)) return [];
  const out = [];
  for (const ent of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const full = path.join(dirAbs, ent.name);
    if (ent.isDirectory()) out.push(...listRuleFiles(full));
    else if (ent.isFile() && ent.name.endsWith('.js') && !ent.name.endsWith('.test.js'))
      out.push(full);
  }
  return out;
}

// Captures a tag's body, whether it starts on the tag line or the line after,
// up to the next tag or the end of the comment. Anchored at the start of a
// comment line, so an "@expectation" mentioned mid-sentence is not mistaken
// for the tag itself.
function jsdocTag(source, tag) {
  const start = new RegExp(`^[ \\t]*\\*[ \\t]*@${tag}\\b[ \\t]*(.*)$`, 'm').exec(source);
  if (!start) return '';

  const lines = [start[1]];

  for (const line of source
    .slice(start.index + start[0].length)
    .split('\n')
    .slice(1)) {
    // A tag starts at the comment's own column (`* @tag`); a wrapped line of
    // prose is indented past it, and may start with `@` (`@implementation-
    // notes` named mid-sentence) without ending the tag.
    if (/^[ \t]*\*[ \t]?@\w/.test(line) || /\*\//.test(line)) break;
    lines.push(line.replace(/^[ \t]*\*[ \t]?/, ''));
  }

  return reflow(lines);
}

// A rule's @reason-codes: one item per code it can give, with the outcome,
// what it means and the standards it rests on.
//
//   - `CODE` (fail): what the code means.
//     Basis: WAI-ARIA 1.2 aria-errormessage (MUST); WCAG 3.3.1.
//
// The outcome is fail, cantTell, pass or notApplicable, or several separated
// by commas when the code is given with more than one. Basis items are
// separated by semicolons; a parenthesis after one says how it applies (MUST,
// failure F24, sufficient G18, exception, not settled, best practice).
// Returns [{ code, outcomes: [], meaning, basis: [] }], or null when the rule has
// no such tag. An item that doesn't fit the shape keeps its text in `error`.
const REASON_CODE_ITEM =
  /^- `([A-Za-z][\w.-]*)` \(((?:fail|cantTell|pass|notApplicable)(?:, (?:fail|cantTell|pass|notApplicable))*)\): (.*)$/;
function parseReasonCodes(text) {
  if (!text) return null;
  // A rule that gives no reason code says so.
  if (text.trim() === 'none') return [];
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const m = REASON_CODE_ITEM.exec(line.trim());
    if (!m) {
      out.push({ error: line.trim() });
      continue;
    }
    const [, code, outcomeList, rest] = m;
    const outcomes = outcomeList.split(', ');
    const at = rest.search(/\bBasis:/);
    const meaning = (at === -1 ? rest : rest.slice(0, at)).trim();
    const basis =
      at === -1
        ? []
        : rest
            .slice(at + 'Basis:'.length)
            .split(';')
            .map((b) => b.trim().replace(/\.$/, ''))
            .filter(Boolean);
    out.push({ code, outcomes, meaning, basis });
  }
  return out;
}

// Rule prose is hard-wrapped to fit the source file, so continuation lines are
// joined back into the paragraph or list item they belong to. A line indented
// past the bullet above it continues that item; one that is not ends the list.
function reflow(lines) {
  const body = lines.filter((l) => l.trim());
  if (!body.length) return '';

  const indentOf = (l) => l.match(/^ */)[0].length;
  const isBullet = (l) => /^ *- /.test(l);

  const bullets = body.filter(isBullet);
  const bulletBase = bullets.length ? Math.min(...bullets.map(indentOf)) : 0;

  const items = [];
  let openItem = -1;

  for (const line of body) {
    const indent = indentOf(line);
    const text = line.trim();

    if (isBullet(line)) {
      items.push({ text: ' '.repeat(Math.max(0, indent - bulletBase)) + text, bullet: true });
      openItem = indent;
    } else if (openItem >= 0 && indent > openItem) {
      items[items.length - 1].text += ' ' + text;
    } else if (openItem >= 0) {
      items.push({ text, bullet: false });
      openItem = -1;
    } else if (items.length) {
      items[items.length - 1].text += ' ' + text;
    } else {
      items.push({ text, bullet: false });
    }
  }

  // Blank lines everywhere except between the items of one list, which stays
  // tight.
  const out = [];
  for (let i = 0; i < items.length; i++) {
    if (i && (!items[i].bullet || !items[i - 1].bullet)) out.push('');
    out.push(items[i].text);
  }

  return out.join('\n');
}

// The per-rule prose (@applicability/@expectation/@reports) lives only in each rule
// module's header comment. normalizeRuleMeta never copies it into meta, so
// the compiled catalog reports both as empty strings. Read it from source,
// keyed by the id the module actually exports.
function readRuleProse(rulesDir) {
  const prose = new Map();

  for (const file of listRuleFiles(rulesDir)) {
    let mod;
    try {
      mod = require(file);
    } catch {
      continue;
    }
    // A rule, or a variant of one (its own header documents it).
    const isRule = mod && (typeof mod.runInPage === 'function' || typeof mod.from === 'string');
    if (!isRule || typeof mod.id !== 'string') continue;

    const source = fs.readFileSync(file, 'utf8');
    prose.set(mod.id, {
      applicability: jsdocTag(source, 'applicability'),
      expectation: jsdocTag(source, 'expectation'),
      reports: jsdocTag(source, 'reports'),
      reasonCodes: parseReasonCodes(jsdocTag(source, 'reason-codes'))
    });
  }

  return prose;
}

// One catalog's rows: the catalog entries (getChecksCatalog()) of the rules
// it holds, with the prose of their source headers, sorted by id.
function catalogRows(catalog, ids, prose) {
  return catalog
    .filter((r) => ids.has(r.ruleId))
    .map((r) => ({
      ruleId: r.ruleId,
      title: r.title,
      description: r.description || '',
      type: r.type,
      wcagSc: Array.isArray(r.wcagSc) ? r.wcagSc.join(', ') : '',
      level: levelsOf(r.wcagSc, r.tags),
      confidence: r.defaultConfidence,
      severity: r.defaultSeverity,
      applicability: (prose.get(r.ruleId) || {}).applicability || '',
      expectation: (prose.get(r.ruleId) || {}).expectation || '',
      reasonCodes: (prose.get(r.ruleId) || {}).reasonCodes || null,
      reports: (prose.get(r.ruleId) || {}).reports || '',
      margin: r.margin || null,
      severities: Array.isArray(r.severities) ? r.severities : [],
      variantSettings: Array.isArray(r.variantSettings) ? r.variantSettings : []
    }))
    .sort((a, b) => a.ruleId.localeCompare(b.ruleId, 'en'));
}

const REGENERATE =
  'Run `node scripts/generate-rule-catalog.js` after `npm run build` to regenerate this file whenever rules change.';

// A setting's value as written in a variant's config.
function settingValue(v) {
  return v === null ? '`null`' : `\`${JSON.stringify(v)}\``;
}

// The settings of one rule as a table: name, default, the values it takes,
// what it changes and what it stands on.
function settingsTable(list) {
  const lines = [
    '| Setting | Default | Takes | What it changes | Basis |',
    '|---|---|---|---|---|'
  ];
  for (const s of list) {
    const takes = Array.isArray(s.values)
      ? s.values.map(settingValue).join(', ')
      : s.default === null
        ? 'a number above 0, or `null`'
        : typeof s.default === 'number'
          ? 'a number above 0'
          : `a ${typeof s.default}`;
    lines.push(
      `| \`${s.name}\` | ${settingValue(s.default)} | ${takes} | ${escapePipes(escapeAngles(s.description || '—'))} | ${escapePipes(escapeAngles(s.basis || '—'))} |`
    );
  }
  return lines.join('\n');
}

// docs/RULE_SETTINGS.md: every setting core's rules offer a pack's variants,
// rule by rule, from the catalog (getChecksCatalog()[i].variantSettings).
function renderSettingsIndex(catalog, { regenerate = REGENERATE } = {}) {
  const rules = catalog
    .filter((r) => Array.isArray(r.variantSettings) && r.variantSettings.length)
    .sort((a, b) => a.ruleId.localeCompare(b.ruleId, 'en'));
  const count = rules.reduce((n, r) => n + r.variantSettings.length, 0);
  const sections = rules.map(
    (r) =>
      `## \`${r.ruleId}\`\n\n${escapeAngles(r.title)}. [Rule reference](./RULE_CATALOG.md#${r.ruleId}).\n\n${settingsTable(r.variantSettings)}`
  );
  return `# Rule settings

Generated from the compiled engine's own catalog (\`getChecksCatalog()\`, each rule's \`variantSettings\`). ${regenerate} Do not hand-edit.

Some core rules can be run with other settings by a **variant**: a rule of a pack or profile that names the core rule in \`from\` and sets some of these in \`config\` ([\`PACKS.md\`](./PACKS.md), [\`RULE_AUTHORING.md\`](./RULE_AUTHORING.md#rule-variants)). That is how another standard's version of a requirement, or a choice WCAG leaves to the evaluator, runs on core's code: a fix to the core rule reaches every variant. A scan's caller can't change them: a result that names WCAG is decided at WCAG's values, the defaults below.

**${rules.length} rule${rules.length === 1 ? '' : 's'} offer${rules.length === 1 ? 's' : ''} ${count} setting${count === 1 ? '' : 's'}.** Semver covers them: a setting is not removed or renamed, and does not change meaning, before a major version. To ask for a new one, say which rule, what it should change and what in WCAG or the other standard it stands on.

\`\`\`js
// A pack's variant: core's rule, at the other standard's settings.
module.exports = {
  id: 'acme-contrast-uniform',
  from: 'contrast-minimum',
  config: { largeTextRatio: 4.5 },
  meta: { /* its own title, description, i18n, tags */ }
};
\`\`\`

${sections.join('\n\n')}
`;
}

// One catalog: the rules in rows; composites, core's only. coreDocs is the
// path (or URL) from the catalog's folder to core's docs, for the links. A
// pack's catalog gives its own intro, the command that regenerates it, and
// its standard's or checklist's rollups ({ id, title, checksIds }).
function renderCatalog(
  rows,
  composites,
  { isCore, name, coreDocs, intro: introText, regenerate = REGENERATE, rollups = [], profiles = [] }
) {
  const automatic = rows.filter((r) => r.type === 'automatic');
  const manual = rows.filter((r) => r.type === 'manual');
  const withSc = rows.filter((r) => r.wcagSc);
  const withProse = rows.filter((r) => r.applicability || r.expectation);
  const proseNote =
    withProse.length === rows.length
      ? 'what it applies to and what it expects'
      : `and, for the ${withProse.length} rules whose source documents them, what it applies to and what it expects`;

  function table(list) {
    const lines = [
      '| Rule ID | Title | WCAG SC | Level | Confidence | Default severity |',
      '|---|---|---|---|---|---|'
    ];
    for (const r of list) {
      lines.push(
        `| [\`${r.ruleId}\`](#${r.ruleId}) | ${escapePipes(r.title)} | ${r.wcagSc || '—'} | ${r.level || '—'} | ${r.confidence} | ${r.severity} |`
      );
    }
    return lines.join('\n');
  }

  // A label reads better on its own line when the prose runs to more than one
  // paragraph or carries a list, even a list of one item.
  function proseBlock(label, text) {
    if (!text) return '';
    const body = escapeAngles(text);
    return body.includes('\n') || body.startsWith('- ')
      ? `**${label}**\n\n${body}`
      : `**${label}** ${body}`;
  }

  // A rule that declares meta.margin reports how close its closest
  // measurement came to the threshold (OUTPUT_SCHEMA.md, check result).
  function marginLine(margin) {
    if (!margin) return '';
    const limit = margin.limit === 'min' ? 'must reach' : 'must stay under';
    const b = margin.band || {};
    const band =
      b.relative > 0
        ? `, if it is within ${Math.round(b.relative * 100)}% of the threshold`
        : b.absolute > 0
          ? `, if it is within ${b.absolute}${margin.unit === 'px' ? ' px' : ''} of the threshold`
          : '';
    return `**Margin.** \`${margin.measure}\`, in ${margin.unit === 'px' ? 'CSS pixels' : 'a ratio'}: the value ${limit} the threshold, and the result's \`margin\` names the element that came closest while meeting it${band}.`;
  }

  // The settings a pack's variant of the rule may change (RULE_SETTINGS.md).
  function settingsBlock(list) {
    if (!list || !list.length) return '';
    return `**Settings a variant can change.** See [\`RULE_SETTINGS.md\`](${coreDocs}/RULE_SETTINGS.md).\n\n${settingsTable(list)}`;
  }

  // The codes a rule's findings carry, from its @reason-codes.
  function reasonCodesBlock(list) {
    if (!list || !list.length) return '';
    const rows = list
      .filter((c) => c.code)
      .map(
        (c) =>
          `| \`${c.code}\` | ${c.outcomes.join(', ')} | ${escapePipes(escapeAngles(c.meaning.charAt(0).toUpperCase() + c.meaning.slice(1)))} | ${escapePipes(escapeAngles(c.basis.join('; ')))} |`
      );
    return `**Reason codes.**\n\n| Code | Outcome | Meaning | Basis |\n|---|---|---|---|\n${rows.join('\n')}`;
  }

  // The severities a rule grades its findings by (meta.severities).
  function severitiesBlock(list) {
    if (!list || !list.length) return '';
    const rows = list.map(
      (g) =>
        `| ${g.severity} | \`${g.key}\` | ${escapePipes(escapeAngles(g.when))} | ${escapePipes(escapeAngles(g.why))} |`
    );
    return `**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.\n\n| Severity | Key | When | Why |\n|---|---|---|---|\n${rows.join('\n')}`;
  }

  function reference(r) {
    const sc = r.wcagSc ? `WCAG ${r.wcagSc} (${r.level || '—'})` : 'no formal WCAG SC mapping';

    const parts = [
      `**${escapeAngles(r.title)}**`,
      `${r.type} · ${sc} · confidence ${r.confidence} · default severity ${r.severity}`,
      escapeAngles(r.description),
      proseBlock('Applies to.', r.applicability),
      proseBlock('Expectation.', r.expectation),
      proseBlock('What a finding reports.', r.reports),
      reasonCodesBlock(r.reasonCodes),
      severitiesBlock(r.severities),
      marginLine(r.margin),
      settingsBlock(r.variantSettings)
    ].filter(Boolean);

    return `### \`${r.ruleId}\`\n\n${parts.join('\n\n')}`;
  }

  const compositeLines = composites
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id, 'en'))
    .map(
      (c) =>
        `| \`${c.id}\` | ${escapePipes(c.meta && c.meta.title)} | ${escapePipes((c.meta && c.meta.description) || '')} | ${((c.meta && c.meta.wcagSc) || []).join(', ') || '—'} | ${(c.meta && c.meta.level) || '—'} | ${c.checksIds.length} |`
    );

  const intro = isCore
    ? ''
    : introText != null
      ? `${introText}\n\n`
      : `The rules of the ${name} profile, which a scan runs under its profile or when asked for by tag. Core's rules, and the WCAG rollups, are in core's [\`RULE_CATALOG.md\`](${coreDocs}/RULE_CATALOG.md).\n\n`;

  // A pack's profiles: { name, tags, mapped (the standard version whose
  // mapped rules it runs, or null), rules, exclude, severity, wcagVersion
  // (the WCAG version it names, or null) }. The WCAG version column shows
  // only when a profile names one, so a catalog without stays as it was.
  const ids = (list) => (list.length ? list.map((x) => `\`${x}\``).join(', ') : '—');
  const versioned = profiles.some((p) => p.wcagVersion);
  const profileSection = profiles.length
    ? `## Profiles (${profiles.length})

What a scan runs under each profile (\`engineOptions.profile\`): the rules its tags select, those its standard maps for its version, and those it names, less those it leaves out. A severity column gives a rule another severity under the profile.${
        versioned
          ? ' The WCAG version is the one its scans are judged by, where the profile names it; others take it from their tags.'
          : ''
      }

| Profile | Tags | Mapped rules | Rules by id | Leaves out | Severity |${versioned ? ' WCAG version |' : ''}
|---|---|---|---|---|---|${versioned ? '---|' : ''}
${profiles
  .map(
    (p) =>
      `| \`${p.name}\` | ${ids(p.tags)} | ${p.mapped ? `version ${p.mapped}` : '—'} | ${ids(p.rules)} | ${ids(p.exclude)} | ${
        Object.keys(p.severity).length
          ? Object.entries(p.severity)
              .map(([id, level]) => `\`${id}\`: ${level}`)
              .join(', ')
          : '—'
      } |${versioned ? ` ${p.wcagVersion || '—'} |` : ''}`
  )
  .join('\n')}

`
    : '';

  const compositeSection = isCore
    ? `## Composite (WCAG-SC rollup) rules (${composites.length})

Composite rules aren't individually authored. They're generated rollups over the atomic rules above, one per WCAG Success Criterion with automatable coverage. See [\`WCAG_CONFORMANCE.md\`](${coreDocs}/WCAG_CONFORMANCE.md) for rollup semantics.

| Composite ID | Title | Description | WCAG SC | Level | # atomic rules rolled up |
|---|---|---|---|---|---|
${compositeLines.join('\n')}

`
    : rollups.length
      ? `## Rollups (${rollups.length})

Each groups rules into one result, as a WCAG rollup does; the standard's own report sections show them.

| Rollup ID | Title | Rules |
|---|---|---|
${rollups
  .slice()
  .sort((a, b) => a.id.localeCompare(b.id, 'en'))
  .map(
    (c) =>
      `| \`${c.id}\` | ${escapePipes(c.title)} | ${c.checksIds.map((id) => `\`${id}\``).join(', ')} |`
  )
  .join('\n')}

`
      : '';

  return `# Rule catalog${isCore ? '' : `: ${name}`}

${intro}Generated from the compiled engine's own catalog (\`getChecksCatalog()\`/\`getRulesCatalog()\`) and each rule's source header. ${regenerate} Do not hand-edit.

**${rows.length} rules total: ${automatic.length} automatic (decide deterministically; can return \`fail\`${isCore ? ' when they check a WCAG requirement, or a best practice whose failure is itself a barrier' : ''}), ${manual.length} manual (a person judges what they find; never \`fail\`, and \`pass\` only when nothing needs judging). ${withSc.length} carry at least one formal WCAG Success Criterion mapping.**

The tables below are an index; [rule reference](#rule-reference) carries each rule's description, ${proseNote}.

A rule with a **Margin** line measures a value against a threshold, and its check result's \`margin\` says how close the closest element came while still meeting it (see [\`OUTPUT_SCHEMA.md\`](${coreDocs}/OUTPUT_SCHEMA.md#a-check-result-checksresultsi)). Unlike the fields below, it is a stable contract.

Under **What a finding reports**, a rule lists the fields its findings carry in \`data.details\` besides \`reasonCode\`, and what each one means. They help to read and reproduce a finding, but apart from \`reasonCode\` (and the few fields [\`API_STABILITY.md\`](${coreDocs}/API_STABILITY.md) names, such as the contrast size fields) they are not a stable contract (see [\`OUTPUT_SCHEMA.md\`](${coreDocs}/OUTPUT_SCHEMA.md#an-occurrence-occurrencesi)): a field may be renamed or dropped in a minor release, so do not build on them.

See [\`OUTPUT_SCHEMA.md\`](${coreDocs}/OUTPUT_SCHEMA.md) for what \`type\`/\`confidence\`/\`severity\` mean on a scan result, and [\`WCAG_CONFORMANCE.md\`](${coreDocs}/WCAG_CONFORMANCE.md) for how these roll up to an SC-level conformance claim.${isCore ? " For WCAG-facet-level coverage-gap tracking (which parts of an SC are and aren't automatable yet), see `coverage/coverage-report.md` instead: that one is organized by facet, this one by rule." : ''}

## Automatic rules (${automatic.length}), can return \`fail\`

${table(automatic)}

## Manual rules (${manual.length}), never \`fail\`

${table(manual)}

${profileSection}${compositeSection}## Rule reference

Every atomic rule, alphabetically. "Applies to" is the rule's precondition (when it returns \`notApplicable\`), and "Expectation" is the condition it decides once it does apply.

${rows.map(reference).join('\n\n')}
`;
}

// --- the examples: which rules have a section ------------------------------------

function readDocumentedRuleIds(examplesFile) {
  if (!fs.existsSync(examplesFile)) return new Set();
  const source = fs.readFileSync(examplesFile, 'utf8');
  const ids = new Set();
  const re = /^## (\S+)$/gm;
  let m;
  while ((m = re.exec(source)) !== null) ids.add(m[1]);
  return ids;
}

function describeList(label, ids) {
  const lines = [`${ids.length} ${label}:`];
  for (const id of ids) lines.push(`  ${id}`);
  return lines;
}

// The rules (ids, in catalog order) that RULE_EXAMPLES.md has no section
// for, and the sections that name no rule.
function examplesCoverage(ids, examplesFile) {
  const documented = readDocumentedRuleIds(examplesFile);
  const list = [...ids];
  const missing = list.filter((id) => !documented.has(id));
  const stale = [...documented].filter((id) => !list.includes(id)).sort();
  return { missing, stale };
}

// One source's gaps, and whether its baseline records them: lines describing
// any drift, empty when it is current. command is the one that rewrites the
// baseline.
function checkSource(
  repoRoot,
  examplesFile,
  outPath,
  fresh,
  command = 'npm run rule-examples:coverage'
) {
  const shownDoc = path.relative(repoRoot, examplesFile);
  const shownOut = path.relative(repoRoot, outPath);
  if (!fs.existsSync(outPath)) {
    return [`${shownOut} is missing -- run \`${command}\``];
  }
  const committed = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  const { missing, stale } = fresh;

  const newlyMissing = missing.filter((id) => !committed.missing.includes(id));
  const resolvedMissing = committed.missing.filter((id) => !missing.includes(id));
  const newlyStale = stale.filter((id) => !committed.stale.includes(id));
  const resolvedStale = committed.stale.filter((id) => !stale.includes(id));

  const lines = [];
  if (newlyMissing.length)
    lines.push(...describeList(`rule(s) have no ${shownDoc} section`, newlyMissing));
  if (resolvedMissing.length)
    lines.push(...describeList('rule(s) recorded as missing now have a section', resolvedMissing));
  if (newlyStale.length)
    lines.push(...describeList(`${shownDoc} section(s) that don't match its rule ids`, newlyStale));
  if (resolvedStale.length)
    lines.push(...describeList('recorded stale section(s) that are gone', resolvedStale));
  return lines;
}

// --- the examples: what each gives ------------------------------------------------

const LABELS = {
  Passed: 'pass',
  Failed: 'fail',
  'Flagged (cantTell)': 'cantTell',
  'Not applicable': 'notApplicable'
};
const MAX_SNIPPET = 100;

// Every example of a RULE_EXAMPLES.md: { ruleId, label, expected, html }.
// An unknown label is an example too, with expected null, so it is reported.
function readExamples(file) {
  if (!fs.existsSync(file)) return [];
  const out = [];
  const sections = fs.readFileSync(file, 'utf8').split(/^## /m).slice(1);
  for (const section of sections) {
    const ruleId = section.split('\n')[0].trim();
    // A label may have text after it on its line ("**Failed** (contrast)"),
    // and the fence's language any case (```HTML).
    const re = /^\*\*([^*\n]+)\*\*[^\n]*\n```html[ \t]*\n([\s\S]*?)```/gim;
    let m;
    while ((m = re.exec(section)) !== null) {
      const label = m[1].trim();
      // "(at 320 CSS pixels wide)" says, to the reader and to the run, the
      // width the page is laid out at (reflow is checked at 320).
      const at = label.match(/\s*\(at (\d+) CSS pixels wide\)$/);
      const outcome = label
        .replace(/\s*\(at \d+ CSS pixels wide\)$/, '')
        .replace(/\s*\(in a browser\)$/, '');
      out.push({
        ruleId,
        label,
        expected: LABELS[outcome] || null,
        html: m[2],
        ...(at ? { width: Number(at[1]) } : {})
      });
    }
  }
  return out;
}

function toPage(snippet) {
  if (/<html[\s>]/i.test(snippet)) return snippet;
  const head = (snippet.match(/<head[\s>][\s\S]*?<\/head>/i) || [''])[0];
  let rest = head ? snippet.replace(head, '') : snippet;
  const headInner = head.replace(/^<head[^>]*>|<\/head>$/gi, '');
  const leading = (rest.match(
    /^\s*(?:<(title|style)[\s\S]*?<\/\1>\s*|<(?:meta|link)\b[^>]*>\s*)+/i
  ) || [''])[0];
  rest = rest.slice(leading.length);
  const hasTitle = /<title[\s>]/i.test(headInner + leading);
  const body = /<body[\s>]/i.test(rest) ? rest : `<body>${rest}</body>`;
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    (hasTitle ? '' : '<title>Example page</title>') +
    headInner +
    leading +
    `</head>${body}</html>`
  );
}

function snippetLabel(html) {
  const one = html.replace(/\s+/g, ' ').trim();
  return one.length > MAX_SNIPPET ? one.slice(0, MAX_SNIPPET) + '…' : one;
}

// Runs each example in Chromium with the browser bundle (and whatever else it
// needs, a pack's script) and the rule alone selected. engineOptions are
// added to the scan's (a pack's names, under packs). A rule that didn't
// complete is recorded with its error. An example that can't be run (it
// doesn't load within `timeout` ms, or its page throws) doesn't stop the
// others: each is added to `errors`, { ruleId, label, example, message },
// or, without that list, they are thrown together once all have run.
async function collectDisagreements(
  examples,
  bundle,
  engineOptions = {},
  { errors = null, timeout = 15000 } = {}
) {
  const { chromium } = require('playwright');
  // CHROMIUM_EXECUTABLE_PATH runs another Chromium build than Playwright's
  // own, as core's tests do, where only that one is installed.
  const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH || undefined;
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const out = [];
  const failed = [];
  try {
    for (const ex of examples) {
      let engine;
      if (!ex.expected) {
        engine = 'unknown label';
      } else {
        const page = await context.newPage();
        try {
          if (ex.width) await page.setViewportSize({ width: ex.width, height: 900 });
          await page.setContent(toPage(ex.html), { timeout });
          await page.addScriptTag({ content: bundle });
          engine = await page.evaluate(
            ({ id, options }) => {
              const r = window.a11ycore.runa11yCoreInPage(
                location.href,
                null,
                { ...options, rules: { include: id } },
                null
              );
              const c = r.checksResults.find((x) => x.ruleId === id);
              if (!c) return 'absent';
              const unfinished =
                c.outcome === 'cantTell' &&
                !(c.occurrences && c.occurrences.length) &&
                typeof c.error === 'string' &&
                c.error.trim();
              return unfinished
                ? 'cantTell (the rule did not complete: ' + c.error.trim() + ')'
                : c.outcome;
            },
            { id: ex.ruleId, options: engineOptions }
          );
        } catch (err) {
          failed.push({
            ruleId: ex.ruleId,
            label: ex.label,
            example: snippetLabel(ex.html),
            message: String((err && err.message) || err).split('\n')[0]
          });
          continue;
        } finally {
          await page.close();
        }
      }
      if (engine !== ex.expected) {
        out.push({
          ruleId: ex.ruleId,
          label: ex.label,
          engine,
          example: snippetLabel(ex.html)
        });
      }
    }
  } finally {
    await browser.close();
  }
  if (failed.length) {
    if (errors) errors.push(...failed);
    else {
      throw new Error(
        `${failed.length} example(s) could not be run:\n` +
          failed.map((f) => `  ${f.ruleId} [${f.label}] ${f.example}: ${f.message}`).join('\n')
      );
    }
  }
  return out;
}

function keyOf(e) {
  return `${e.ruleId} [${e.label}] ${e.example}`;
}

// command is the one that rewrites the record.
function reportDrift(committed, fresh, command = 'npm run rule-examples:outcomes') {
  const before = new Set(committed.map(keyOf));
  const after = new Map(fresh.map((e) => [keyOf(e), e]));
  const lines = [];
  const added = fresh.filter((e) => !before.has(keyOf(e)));
  const resolved = committed.filter((e) => !after.has(keyOf(e)));
  const changed = committed.filter((e) => {
    const now = after.get(keyOf(e));
    return now && now.engine !== e.engine;
  });
  if (added.length) {
    lines.push(`${added.length} example(s) now give another outcome than their label:`);
    for (const e of added) lines.push(`  + ${keyOf(e)}: engine reports ${e.engine}`);
    lines.push('  Fix the example or its label, or the rule, whichever is wrong.');
  }
  if (resolved.length) {
    lines.push(`${resolved.length} recorded disagreement(s) no longer occur:`);
    for (const e of resolved) lines.push(`  - ${keyOf(e)}`);
  }
  if (changed.length) {
    lines.push(`${changed.length} recorded disagreement(s) changed:`);
    for (const e of changed) lines.push(`  ~ ${keyOf(e)}: now ${after.get(keyOf(e)).engine}`);
  }
  if (lines.length) lines.push(`Run \`${command}\` to rewrite the record.`);
  return lines.join('\n');
}

module.exports = {
  parseReasonCodes,
  escapeAngles,
  escapeText,
  escapePipes,
  jsdocTag,
  levelsOf,
  readRuleProse,
  catalogRows,
  renderCatalog,
  readDocumentedRuleIds,
  examplesCoverage,
  checkSource,
  readExamples,
  toPage,
  collectDisagreements,
  reportDrift,
  renderSettingsIndex,
  settingsTable
};
