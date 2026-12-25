/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * Renders one scan result into a single, self-contained HTML report (no
 * external CSS/JS/fonts -- opens straight from disk, no server, no network).
 *
 * Self-contained single file: hero bar + legend, grouped "worth reviewing"
 * cards with an overflow cap, collapsible "full technical data" with a
 * scorecard + searchable/filterable/paginated table, dark-mode CSS.
 */

const {
  framesOf,
  framePathText,
  locationText,
  ruleErrorOf,
  helpLinkOf,
  standardsInfoOf,
  standardOfEntryIn,
  textOf,
  occurrenceOutcome,
  reviewGroupOf,
  reporterOptions,
  notRunOf,
  timeBudgetOf,
  packsOf,
  omittedOf,
  reporterStrict,
  reporterSwitch,
  reporterText
} = require('./scan-result.js');
const { esc, jsonForScript } = require('./html-text.js');

// One status palette, mapped 1:1 onto this engine's own 4 outcomes. Each
// color is also the text of a chip or a tile on its own bg, so each meets
// 4.5:1 on that bg (WCAG 1.4.3), and on white: the pass green is 4.8:1 on
// its bg, the fail orange 5.0:1, the review amber 4.9:1, the grey 5.4:1.
// Chips and tiles keep these light surfaces in dark mode too.
const STATUS = {
  good: { color: '#0b7d0b', bg: '#e9f7e9', icon: '✓' },
  serious: { color: '#b0441f', bg: '#fdece5', icon: '⚠' },
  warning: { color: '#8a6400', bg: '#fdf3d9', icon: 'ℹ' },
  neutral: { color: '#5f6368', bg: '#f1f2f3', icon: '–' }
};

// fail first: a QA tester scanning a report wants violations up front,
// not passes.
const OUTCOME_ORDER = ['fail', 'cantTell', 'pass', 'notApplicable'];
// The findings table's columns: rule, outcome, severity, selector, summary.
const FINDINGS_COLUMNS = 5;
const OUTCOME_STATUS = {
  fail: { status: 'serious', defaultOn: true },
  cantTell: { status: 'warning', defaultOn: true },
  pass: { status: 'good', defaultOn: false },
  notApplicable: { status: 'neutral', defaultOn: false }
};

// Every word on the page comes from the engine's dictionaries (report_*
// keys), so a report reads in the language its scan resolved to and a new
// locale needs no change here. Loaded on first use: rendering a saved result
// should not cost a scan's worth of setup until a report is asked for.
let translator = null;
function getTranslator() {
  if (!translator) translator = require('./core.js').__internal;
  return translator;
}

// docs/LEANS.md promises a "How to check" section on every card that needs
// review, so a result that comes without the steps (a binding's, from
// runa11yCoreInPage) gains them here, in Node: surea11y.report.js, the
// report in a browser, shows the steps a result already carries.
const { withHowToCheck } = require('./how-to-check-lazy.js');
const { questionsOf } = require('./question-groups.js');
const { TASKS, incompleteTasks, taskOf } = require('./review-tasks.js');

// What the scan leaves to a person: the standard's procedures for what no
// rule decides in full, read in Node only, as the steps are.
const { leftToAPerson, criterionTitles } = require('./manual-checks-lazy.js');

// The page speaks the locale the scan resolved to when the engine carries
// it. A dictionary the caller supplied at scan time is not in the result, so
// such a report falls back to English labels and marks the findings with
// their own language instead.
function createUi(engine) {
  const core = getTranslator();
  const locale = engine && engine.locale;
  const contentLocale =
    locale && typeof locale.resolved === 'string' && locale.resolved ? locale.resolved : 'en';
  const uiLocale = core.resolveLocale(contentLocale).resolved;

  const tr = (key, params) => core.translate(key, '', params || null, uiLocale);

  let numberFormat;
  try {
    numberFormat = new Intl.NumberFormat(uiLocale);
  } catch {
    numberFormat = new Intl.NumberFormat('en-US');
  }
  const num = (n) => numberFormat.format(Number(n) || 0);
  // Shares, to one decimal in the report's own convention: "4.5%" in
  // English, "4,5 %" in German.
  let percentFormat;
  const percentOptions = { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 };
  try {
    percentFormat = new Intl.NumberFormat(uiLocale, percentOptions);
  } catch {
    percentFormat = new Intl.NumberFormat('en-US', percentOptions);
  }
  const pct = (share) => percentFormat.format(Number(share) || 0);

  // Escapes the translated sentence, then puts the numbers back in bold.
  // Dictionaries hold plain text; markup never goes through them.
  function trStrong(key, params) {
    const marked = {};
    const values = [];
    for (const name of Object.keys(params)) {
      marked[name] = `\uE000${values.length}\uE000`;
      values.push(params[name]);
    }
    return esc(tr(key, marked)).replace(
      /\uE000(\d+)\uE000/g,
      (m, i) => `<strong>${num(values[Number(i)])}</strong>`
    );
  }

  const outcomeInfo = {};
  for (const code of OUTCOME_ORDER) {
    outcomeInfo[code] = {
      label: tr(`report_outcome_${code}`),
      defaultOn: OUTCOME_STATUS[code].defaultOn,
      ...STATUS[OUTCOME_STATUS[code].status]
    };
  }

  const severity = (s) => {
    const label = typeof s === 'string' ? tr(`report_severity_${s}`) : '';
    return label || String(s || '');
  };

  // The English text a message key renders to, for telling a translated
  // string from one that fell back to English.
  const english = (key, params) => (key ? core.translate(key, '', params || null, 'en') : null);

  // A WCAG criterion's title in the report's language, where core's
  // procedures dictionaries give it (Node), and its language.
  const criterionTitle = criterionTitles(String(uiLocale).toLowerCase());

  return {
    tr,
    trStrong,
    num,
    pct,
    outcomeInfo,
    severity,
    uiLocale,
    contentLocale,
    english,
    criterionTitle
  };
}

// A rollup's rules as a list, whatever a stored result holds there.
function idList(value) {
  return Array.isArray(value) ? value.map(String) : typeof value === 'string' ? [value] : [];
}

function fmtPct(n, total, ui) {
  return ui.pct(total ? n / total : 0);
}

function countByOutcome(checksResults) {
  const counts = { pass: 0, fail: 0, cantTell: 0, notApplicable: 0 };
  for (const r of checksResults) {
    if (Object.prototype.hasOwnProperty.call(counts, r.outcome)) counts[r.outcome] += 1;
  }
  return counts;
}

function getCardOutcome(ruleResult) {
  if (!ruleResult || !Array.isArray(ruleResult.occurrences)) return ruleResult.outcome;
  let hasCantTell = false;
  for (const occ of ruleResult.occurrences) {
    const outcome = occurrenceOutcome(ruleResult, occ);
    if (outcome === 'fail') return 'fail';
    if (outcome === 'cantTell') hasCantTell = true;
  }
  return hasCantTell ? 'cantTell' : ruleResult.outcome;
}

// Same test as src/sarif.js: other standards (EN 301 549, say) and WCAG's
// non-normative documents (`type: 'Understanding'`) share `requirement`
// with a Success Criterion, and chipping them as "WCAG" mislabels or repeats it.
function isWcagCriterion(m) {
  return !!(m && m.requirement && (m.standard == null || m.standard === 'WCAG') && !m.type);
}

// What the scan was tested against, and any opt-in rules it added. A result
// from an engine older than the WCAG-version target carries none of these
// fields and gets no chips.
function renderTargetChips(engine, ui, profileResults, result) {
  if (!engine) return '';
  const chips = [];
  if (engine.wcagVersion)
    chips.push(
      `<div><b>WCAG ${esc(engine.wcagVersion)}</b>${esc(ui.tr('report_meta_target'))}</div>`
    );
  // A scan of several profiles names each (engine.profiles), not only the
  // first, which engine.profile keeps for code that reads one.
  const profiles =
    Array.isArray(engine.profiles) && engine.profiles.length
      ? engine.profiles
      : engine.profile
        ? [engine.profile]
        : [];
  if (profiles.length)
    chips.push(
      `<div><b>${esc(profiles.join(' + '))}</b>${esc(ui.tr('report_meta_profile'))}</div>`
    );
  // The laws the profiles serve (standard.laws), each once, in the
  // standard's language, marked as such where it isn't the report's (WCAG
  // 3.1.2). A scan of several profiles names each profile's.
  const isLaw = (l) => !!l && typeof l === 'object' && typeof l.name === 'string' && l.name;
  const laws = [];
  const seen = new Set();
  const lawsOf = [engine.law, ...Object.values(profileResults || {}).map((p) => p && p.law)];
  for (const l of lawsOf) {
    if (!isLaw(l) || seen.has(l.id || l.name)) continue;
    seen.add(l.id || l.name);
    laws.push(l);
  }
  if (laws.length) {
    const base = (l) =>
      String(l || '')
        .toLowerCase()
        .split('-')[0];
    const named = laws.map((law) => {
      const lang =
        law.lang && base(law.lang) !== base(ui.uiLocale) ? ` lang="${esc(law.lang)}"` : '';
      const where =
        typeof law.jurisdiction === 'string' && law.jurisdiction ? ` (${law.jurisdiction})` : '';
      return `<span${lang}>${esc(law.name + where)}</span>`;
    });
    chips.push(`<div><b>${named.join(' + ')}</b>${esc(ui.tr('report_meta_law'))}</div>`);
  }
  // The profiles a scan of several asked for that did not run.
  const notRun = Array.isArray(engine.profilesNotRun)
    ? engine.profilesNotRun.map((p) => p && p.profile).filter(Boolean)
    : [];
  if (notRun.length)
    chips.push(
      `<div><b>${esc(notRun.join(', '))}</b>${esc(ui.tr('report_meta_profileNotRun'))}</div>`
    );
  // Rules the scan's time budget left unstarted (result.notRun), each
  // counted once: a scan of several profiles lists a rule once for each
  // profile it did not run in, and engine.incomplete.rulesNotRun counts
  // those entries (round 12, A12-6).
  // No chip for none: a scan whose every rule ran is incomplete only for
  // the style sheets it did not read (R12F-8).
  if (engine.incomplete && Number.isFinite(engine.incomplete.rulesNotRun)) {
    const ids = new Set(notRunOf(result).map((n) => n.ruleId));
    if (ids.size)
      chips.push(
        `<div><b>${esc(ui.num(ids.size))}</b>${esc(ui.tr('report_meta_rulesNotRun'))}</div>`
      );
  }
  // The style sheets runa11yCoreInPageAsync had not fetched when its share
  // of the time budget ran out (engine.incomplete.styleSheetsNotRead): the
  // rules ran without them (round 12, R12F-8).
  const sheetsNotRead =
    engine.incomplete && Array.isArray(engine.incomplete.styleSheetsNotRead)
      ? engine.incomplete.styleSheetsNotRead.filter((u) => typeof u === 'string')
      : [];
  if (sheetsNotRead.length)
    chips.push(
      `<div><b>${esc(ui.num(sheetsNotRead.length))}</b>${esc(ui.tr('report_meta_styleSheetsNotRead'))}</div>`
    );
  // Rules beyond the targeted standard ran (engineOptions.optInRules).
  if (Array.isArray(engine.optInRules) && engine.optInRules.length)
    chips.push(
      `<div><b>${esc(engine.optInRules.join(', '))}</b>${esc(ui.tr('report_meta_optInRules'))}</div>`
    );
  return chips.join('\n  ');
}

// The packs the scan ran with (engine.packs), each by its name and version,
// beside the engine that ran them.
function renderPacksChip(result, ui) {
  const packs = packsOf(result);
  if (!packs.length) return '';
  const named = packs.map((p) => (p.version ? `${p.name} ${p.version}` : p.name)).join(', ');
  return `<div><b>${esc(named)}</b>${esc(ui.tr('report_meta_packs'))}</div>`;
}

// A scan its time budget cut short (engineOptions.timeBudgetMs): the rules
// it did not start checked nothing, so the report says so before anything
// it found, and no headline below reads as a pass of them. `results` are
// the results of the scan's frames: the budget is the whole scan's, so a
// frame the scan reached with none left makes the page's scan incomplete
// too (round 10, S10-5).
function renderIncomplete(results, ui) {
  const list = (Array.isArray(results) ? results : [results]).filter(Boolean);
  const ids = [...new Set(list.flatMap((r) => notRunOf(r).map((n) => n.ruleId)))];
  const profiles = [
    ...new Set(
      list.flatMap((r) =>
        (r.engine && Array.isArray(r.engine.profilesNotRun) ? r.engine.profilesNotRun : [])
          .filter((p) => p && p.reason === 'timeBudget')
          .map((p) => p.profile)
      )
    )
  ];
  if (!ids.length && !profiles.length) return '';
  const budget = list.map(timeBudgetOf).find((b) => b !== null);
  // The rules, each once, and apart from them the profiles the budget left
  // unstarted, whose rules are among them: a profile is no rule (round 12,
  // A12-6).
  let text = ui.tr('report_incomplete_timeBudget', {
    budget: budget !== undefined ? ui.num(budget) : '?',
    count: ui.num(ids.length),
    rules: ids.join(', ')
  });
  if (profiles.length)
    text += ' ' + ui.tr('report_incomplete_profilesNotRun', { profiles: profiles.join(', ') });
  return `<p class="incomplete" role="note">${esc(text)}</p>`;
}

// The conditions the page was rendered under. A layout-dependent finding
// can come and go with the viewport width, so the report says which width
// it describes; color scheme and loading fonts change contrast and text
// measurements too. Fonts get a chip only while still loading, the case
// that makes results differ between runs. A result from an older engine has
// no engine.environment and gets no chips.
function renderEnvironmentChips(engine, ui) {
  const env = engine && engine.environment;
  if (!env || typeof env !== 'object') return '';
  if (env.layout === false)
    return `<div><b>${esc(ui.tr('report_meta_noLayout'))}</b>${esc(ui.tr('report_meta_layout'))}</div>`;
  const chips = [];
  const vp = env.viewport;
  if (vp && Number.isFinite(vp.width) && Number.isFinite(vp.height)) {
    const dpr = env.devicePixelRatio;
    const scale = Number.isFinite(dpr) && dpr !== 1 ? ` @${dpr}x` : '';
    chips.push(
      `<div><b>${esc(`${vp.width}\u00d7${vp.height}${scale}`)}</b>${esc(ui.tr('report_meta_viewport'))}</div>`
    );
  }
  if (env.colorScheme)
    chips.push(`<div><b>${esc(env.colorScheme)}</b>${esc(ui.tr('report_meta_colorScheme'))}</div>`);
  if (env.fonts === 'loading')
    chips.push(`<div><b>${esc(env.fonts)}</b>${esc(ui.tr('report_meta_fonts'))}</div>`);
  return chips.join('\n  ');
}

// Locale fallback is per-string and silent in the text itself, so a report
// generated in a locale the engine does not carry reads as a normal English
// one. A result from an older engine has no engine.locale and gets no chip.
function renderLocaleChip(engine, ui) {
  const locale = engine && engine.locale;
  if (!locale || typeof locale.resolved !== 'string' || !locale.resolved) return '';

  // A difference in case alone is not a fallback: 'DE' resolves to 'de'.
  // Read as text once, so a stored value of another type can't stop the page.
  const requested = textOf(locale.requested);
  const fellBack = requested.toLowerCase() !== locale.resolved.toLowerCase();
  const label = esc(
    fellBack ? ui.tr('report_meta_localeRequested', { requested }) : ui.tr('report_meta_locale')
  );

  return `<div><b>${esc(locale.resolved)}</b>${label}</div>`;
}

// Rule titles, summaries and hints arrive in the scan's locale. When the
// page's own labels are in a different language (a caller-supplied
// dictionary the engine does not carry), those parts are marked with their
// language so a screen reader switches voice for them (WCAG 3.1.2).
const LANG_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/;
function contentLang(ui) {
  const lang = ui.contentLocale;
  if (!LANG_TAG.test(lang) || lang.toLowerCase() === ui.uiLocale.toLowerCase()) return '';
  return lang;
}

// The language one string is in: the scan's, unless the dictionary had no
// entry for its key and it came out as the English text, which the English
// page around it already covers. '' when no attribute is needed.
function textLang(ui, text, key, params) {
  const lang = contentLang(ui);
  if (!lang || !text) return '';
  return key && ui.english(key, params) === text ? '' : lang;
}

function langAttr(lang) {
  return lang ? ` lang="${esc(lang)}"` : '';
}

// One plain-language headline + one horizontal stacked bar + a legend with
// icon+label+count (status color is never the only signal) -- the first
// thing a reader sees; exhaustive detail lives in the collapsed
// "full technical data" section further down.
function renderHeroBar(byOutcome, ui) {
  const OUTCOME_INFO = ui.outcomeInfo;
  const total = OUTCOME_ORDER.reduce((sum, c) => sum + byOutcome[c], 0) || 1;
  const applicable = byOutcome.pass + byOutcome.fail + byOutcome.cantTell;

  const segments = OUTCOME_ORDER.filter((c) => byOutcome[c] > 0)
    .map((c) => {
      const n = byOutcome[c];
      const pct = (n / total) * 100;
      const info = OUTCOME_INFO[c];
      return `<div class="hero-bar-seg" style="width:${pct}%; background:${info.color}" title="${esc(info.label)}: ${ui.num(n)} (${ui.pct(n / total)})"></div>`;
    })
    .join('');

  const legend = OUTCOME_ORDER.map((c) => {
    const n = byOutcome[c];
    const info = OUTCOME_INFO[c];
    return `<div class="hero-legend-item">
        <span class="hero-legend-swatch" style="background:${info.color}">${info.icon}</span>
        <span class="hero-legend-label">${esc(info.label)}</span>
        <span class="hero-legend-count">${ui.num(n)} (${fmtPct(n, total, ui)})</span>
      </div>`;
  }).join('\n');

  let headline;
  if (byOutcome.fail > 0) {
    headline = ui.trStrong(
      byOutcome.fail === 1 ? 'report_hero_failures_one' : 'report_hero_failures_other',
      { passed: byOutcome.pass, applicable, failed: byOutcome.fail }
    );
  } else if (byOutcome.cantTell > 0) {
    headline = ui.trStrong('report_hero_review', {
      passed: byOutcome.pass,
      applicable,
      review: byOutcome.cantTell
    });
  } else if (applicable > 0) {
    headline = ui.trStrong('report_hero_allPassed', { applicable });
  } else {
    headline = esc(ui.tr('report_hero_none'));
  }

  // No failure is not conformance: what the rules can't judge is left to a
  // person, and the report says so where the good news is.
  const note =
    byOutcome.fail === 0 && applicable > 0
      ? `\n    <p class="hero-note">${esc(ui.tr('report_hero_notConformance'))}</p>`
      : '';

  return `<div class="hero">
    <p class="hero-headline">${headline}</p>${note}
    <div class="hero-bar">${segments}</div>
    <div class="hero-legend">${legend}</div>
  </div>`;
}

function renderScorecard(byOutcome, ui) {
  const OUTCOME_INFO = ui.outcomeInfo;
  const total = OUTCOME_ORDER.reduce((sum, c) => sum + byOutcome[c], 0);
  const tiles = OUTCOME_ORDER.map((c) => {
    const n = byOutcome[c];
    const info = OUTCOME_INFO[c];
    return `<div class="tile" style="border-color:${info.color}; background:${info.bg}">
      <div class="tile-num" style="color:${info.color}">${ui.num(n)}</div>
      <div class="tile-pct">${fmtPct(n, total, ui)}</div>
      <div class="tile-label">${esc(info.label)}</div>
    </div>`;
  }).join('\n');
  return `<div class="scorecard">${tiles}</div>`;
}

// The line under a rollup's breakdown when the criterion was checked in part:
// its rules check only part of what it asks (partialCheck), or the scan
// selected only some of them (contributors marked notSelected).
function partlyCheckedNote(details, ui) {
  if (details && details.reasonCode === 'composite.rollup.cantTell.partialCheck')
    return `<br>${esc(ui.tr('report_rollup_partialCheck'))}`;
  const contributors = Array.isArray(details && details.contributors) ? details.contributors : [];
  const count = contributors.filter((c) => c && c.notSelected === true).length;
  if (!count) return '';
  return `<br>${esc(
    ui.tr(count === 1 ? 'report_rollup_notSelected_one' : 'report_rollup_notSelected', {
      count: ui.num(count),
      total: ui.num(contributors.length)
    })
  )}`;
}

// WCAG rollup -- straight from the engine's own rulesResults (one composite
// entry per Success Criterion, docs/WCAG_CONFORMANCE.md), not an invented
// grouping. Grouped by conformance level (A / AA / AAA) since that's the
// axis a compliance-minded reader actually cares about.
function renderWcagRollup(rulesResults, standards, ui) {
  const OUTCOME_INFO = ui.outcomeInfo;
  if (!Array.isArray(rulesResults) || !rulesResults.length) {
    return `<p class="note">${esc(ui.tr('report_rollup_none'))}</p>`;
  }

  const byLevel = { A: [], AA: [], AAA: [], other: [] };
  for (const r of rulesResults) {
    // The row is labelled by its WCAG entry; a rollup with none is labelled
    // by its own standard, never as a WCAG criterion.
    const mappings =
      (r.meta && Array.isArray(r.meta.normativeMappings) && r.meta.normativeMappings) || [];
    const mapping =
      mappings.find((m) => m && (m.standard == null || m.standard === 'WCAG')) ||
      mappings.find((m) => m && m.requirement) ||
      null;
    const wcag = !!mapping && (mapping.standard == null || mapping.standard === 'WCAG');
    const level = (wcag && mapping.level) || 'other';
    (byLevel[level] || byLevel.other).push({ rule: r, mapping });
  }

  const sections = ['A', 'AA', 'AAA', 'other']
    .filter((level) => byLevel[level].length)
    .map((level) => {
      const rows = byLevel[level]
        .sort((a, b) =>
          (a.mapping ? a.mapping.requirement : '').localeCompare(
            b.mapping ? b.mapping.requirement : '',
            'en',
            { numeric: true }
          )
        )
        .map(({ rule, mapping }) => {
          const info = OUTCOME_INFO[rule.outcome] || OUTCOME_INFO.notApplicable;
          const metrics = (rule.data && rule.data.details && rule.data.details.metrics) || {};
          const checksIds = idList(rule.data && rule.data.details && rule.data.details.checksIds);
          const chip = `<span class="chip" style="background:${info.bg};color:${info.color}">${esc(info.label)}</span>`;
          const scLabel = !mapping
            ? esc(ui.tr('report_rollup_unmapped'))
            : mapping.standard == null || mapping.standard === 'WCAG'
              ? `WCAG ${esc(mapping.requirement)}`
              : `${esc(mapping.standard)} ${esc(mapping.requirement)}`;
          // One line per standard the row carries, in registry order
          // (standardsOf). A requirement numbered the same in two versions (as
          // EN 301 549 clauses are) is listed once.
          const ruleMappings = (rule.meta && rule.meta.normativeMappings) || [];
          const enLabel = standards
            .map((standard) => {
              const requirements = [
                ...new Set(
                  ruleMappings
                    .filter((m) => standardOfEntryIn(standards, m) === standard)
                    .map((m) => m.requirement)
                )
              ];
              return requirements.length
                ? `<br><span class="note">${esc(standard.standard)} ${requirements.map(esc).join(', ')}</span>`
                : '';
            })
            .join('');
          const metricsLabel = ui.tr('report_rollup_breakdown', {
            pass: ui.num(metrics.passCount),
            fail: ui.num(metrics.failCount),
            review: ui.num(metrics.cantTellCount),
            na: ui.num(metrics.notApplicableCount)
          });
          return `<tr>
            <td class="sc-cell">${scLabel}${enLabel}</td>
            <td${langAttr(textLang(ui, rule.title, rule.i18n && rule.i18n.titleKey))}>${esc(rule.title || rule.ruleId)}</td>
            <td>${chip}</td>
            <td class="note">${esc(metricsLabel)}${partlyCheckedNote(rule.data && rule.data.details, ui)}</td>
            <td class="note">${esc(checksIds.join(', '))}</td>
          </tr>`;
        })
        .join('\n');

      const levelHeading =
        level === 'other'
          ? ui.tr('report_rollup_levelUnmapped')
          : ui.tr('report_rollup_level', { level });
      const headingId = `wcag-level-${level}`;
      return `<h3 id="${headingId}" class="wcag-level-heading">${esc(levelHeading)}</h3>
      ${scrollingTable(
        headingId,
        `<table class="wcag-table">
        <thead><tr><th>${esc(ui.tr('report_rollup_col_sc'))}</th><th>${esc(ui.tr('report_rollup_col_requirement'))}</th><th>${esc(ui.tr('report_col_outcome'))}</th><th>${esc(ui.tr('report_rollup_col_breakdown'))}</th><th>${esc(ui.tr('report_rollup_col_contributing'))}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
      )}`;
    })
    .join('\n');

  return sections;
}

// A table wider than a narrow window scrolls in a box of its own, so the page
// still reflows at 320 CSS px (1.4.10) and only the table scrolls. The box
// takes focus, so it can be scrolled from the keyboard, and is a region
// named by the heading over the table.
function scrollingTable(headingId, table) {
  return `<div class="table-scroll" role="region" tabindex="0" aria-labelledby="${esc(headingId)}">
      ${table}
      </div>`;
}

// A standard's own rollups (one per requirement, say), present only when the
// scan produced them. The standard (standardsOf) gives the note above the
// table and the language of the titles when it is not the scan's.
// The WCAG levels the scan reported: A and AA, and AAA where a criterion of
// that level is among its results.
function reportedLevels(rulesResults) {
  const aaa = rulesResults.some((r) =>
    ((r.meta && r.meta.normativeMappings) || []).some(
      (m) => isWcagCriterion(m) && m.level === 'AAA'
    )
  );
  return aaa ? ['A', 'AA', 'AAA'] : ['A', 'AA'];
}

// Each requirement's outcome in the scan, by standard: WCAG's from its
// rollups, a pack's from the rollups its standard defines.
function scanOutcomes(rollups, left) {
  const out = new Map();
  for (const r of rollups) {
    const mappings = (r.meta && r.meta.normativeMappings) || [];
    const own = left.standard === 'wcag' ? mappings.find(isWcagCriterion) : null;
    const theirs =
      left.standard !== 'wcag' && r.meta && r.meta.standard === left.name
        ? mappings.find(
            (m) => m && m.standard === left.name && (!m.version || m.version === left.version)
          )
        : null;
    const m = own || theirs;
    if (m && m.requirement && !out.has(String(m.requirement))) {
      out.set(String(m.requirement), getCardOutcome(r));
    }
  }
  return out;
}

// "What's left for a person": for each requirement of each standard and
// version scanned, the checks no rule decides in full, with their steps,
// closed until asked for, and the requirement's outcome in the scan beside
// it. A requirement whose rules all pass is not met until these are done.
function renderManualChecks(lefts, rollups, standards, ui) {
  const sections = lefts
    .filter((left) => left && left.requirements.length)
    .map((left) =>
      renderManualSection(left, rollups, standards.find((s) => s.key === left.standard) || null, ui)
    );
  if (!sections.length) return '';
  return `<h2 id="manual-checks-heading">${esc(ui.tr('report_heading_manualChecks'))}</h2>
  ${sections.join('\n  ')}
  <p class="note">${esc(ui.tr('report_manualChecks_worksheet'))}</p>`;
}

// One standard's and version's part of it: how many checks it leaves, and
// the list of them by requirement.
function renderManualSection(left, rollups, standard, ui) {
  const OUTCOME_INFO = ui.outcomeInfo;
  // Each text says its language: marked where it isn't the report's (a text
  // the locale lacks, or a pack's standard read in its own language).
  const base = (tag) =>
    String(tag || '')
      .toLowerCase()
      .split('-')[0];
  const langAttr = (lang) =>
    lang && base(lang) !== base(ui.uiLocale) ? ` lang="${esc(lang)}"` : '';
  // A pack's titles are in the language its standard reads in, or else the
  // one its report.titleLang gives.
  const titleLang = (standard && standard.titleLang) || null;
  const titleAttr = (r) => langAttr(r.titleLang || (left.standard === 'wcag' ? null : titleLang));
  const outcomes = scanOutcomes(rollups, left);
  const checks = left.requirements.reduce((n, r) => n + r.facets.length, 0);
  const name =
    left.standard === 'wcag'
      ? `WCAG ${left.version}${left.levels ? ` (${left.levels.join(', ')})` : ''}`
      : `${left.name} ${left.version}`;
  // The sentence's numbers in bold and the standard's name, put in after
  // it is escaped: dictionaries hold plain text.
  const intro = esc(
    ui.tr('report_manualChecks_intro', {
      checks: '\uE000c',
      requirements: '\uE000r',
      standard: '\uE000s'
    })
  )
    .replace('\uE000c', `<strong>${ui.num(checks)}</strong>`)
    .replace('\uE000r', `<strong>${ui.num(left.requirements.length)}</strong>`)
    .replace('\uE000s', esc(name));
  const items = left.requirements.map((r) => {
    const outcome = outcomes.get(r.id);
    const info = outcome ? OUTCOME_INFO[outcome] || OUTCOME_INFO.notApplicable : null;
    const scan = info
      ? `<span class="chip" style="background:${info.bg};color:${info.color}">${esc(
          ui.tr('report_manualChecks_scan', { outcome: info.label })
        )}</span>`
      : `<span class="chip" style="background:${STATUS.neutral.bg};color:${STATUS.neutral.color}">${esc(
          ui.tr('report_manualChecks_notScanned')
        )}</span>`;
    const facets = r.facets.map((f) => {
      const tools = f.tools.length
        ? f.tools.map((t) => `<span${langAttr(t.lang)}>${esc(t.label)}</span>`).join(', ')
        : esc(ui.tr('report_manualChecks_toolsBrowser'));
      const steps = f.procedure.steps.map((x) => `<li>${esc(x)}</li>`).join('');
      return `<div class="manual-facet">
          <p class="manual-label"><strong${langAttr(f.labelLang)}>${esc(f.label)}</strong></p>
          <p class="manual-meta">${esc(ui.tr(`report_manualChecks_automation_${f.automation}`))} · ${esc(
            ui.tr('report_manualChecks_tools', { tools: '' })
          ).replace('', tools)}</p>
          <ol${langAttr(f.procedureLang)}>${steps}</ol>
          <p><strong>${esc(ui.tr('report_manualChecks_passWhen'))}</strong> <span${langAttr(f.procedureLang)}>${esc(f.procedure.passWhen)}</span></p>
          <p><strong>${esc(ui.tr('report_manualChecks_failWhen'))}</strong> <span${langAttr(f.procedureLang)}>${esc(f.procedure.failWhen)}</span></p>
        </div>`;
    });
    return `<details class="manual-req">
      <summary><span class="sc-cell">${esc(r.id)}</span> <span${titleAttr(r)}>${esc(
        r.title || ''
      )}</span> ${scan} <span class="card-count">${esc(
        ui.tr('report_manualChecks_count', { count: ui.num(r.facets.length) })
      )}</span></summary>
      <div class="manual-body">${facets.join('')}</div>
    </details>`;
  });
  return `<p class="manual-intro">${intro}</p>
  <div class="manual-list">${items.join('')}</div>`;
}

// `version` names the standard's version in each row, for a table that is
// one of several versions of it.
function renderStandardRollup(standard, results, ui, headingId, version) {
  const OUTCOME_INFO = ui.outcomeInfo;
  const titleLang = standard.titleLang ? ` lang="${esc(standard.titleLang)}"` : '';
  const byCriterion = (r) =>
    String((r.data && r.data.details && r.data.details.criterion) || r.ruleId || '');
  const rows = results
    .slice()
    .sort((a, b) => byCriterion(a).localeCompare(byCriterion(b), 'en', { numeric: true }))
    .map((rule) => {
      const info = OUTCOME_INFO[rule.outcome] || OUTCOME_INFO.notApplicable;
      const details = (rule.data && rule.data.details) || {};
      const metrics = details.metrics || {};
      const checksIds = idList(details.checksIds);
      const tests = [
        ...new Set(
          ((rule.meta && rule.meta.normativeMappings) || [])
            .filter((m) => standardOfEntryIn([standard], m) === standard)
            .map((m) => m.requirement)
        )
      ];
      const chip = `<span class="chip" style="background:${info.bg};color:${info.color}">${esc(info.label)}</span>`;
      const metricsLabel = ui.tr('report_rollup_breakdown', {
        pass: ui.num(metrics.passCount),
        fail: ui.num(metrics.failCount),
        review: ui.num(metrics.cantTellCount),
        na: ui.num(metrics.notApplicableCount)
      });
      return `<tr>
            <td class="sc-cell">${esc(standard.standard)}${version ? ` ${esc(version)}` : ''} ${esc(byCriterion(rule))}${tests.length ? `<br><span class="note">${tests.map(esc).join(', ')}</span>` : ''}</td>
            <td${titleLang}>${esc(rule.title || rule.ruleId)}</td>
            <td>${chip}</td>
            <td class="note">${esc(metricsLabel)}${partlyCheckedNote(details, ui)}</td>
            <td class="note">${esc(checksIds.join(', '))}</td>
          </tr>`;
    })
    .join('\n');
  const note = standard.note ? `<p class="note">${esc(standard.note)}</p>\n      ` : '';
  return `${note}${scrollingTable(
    headingId,
    `<table class="wcag-table">
        <thead><tr><th>${esc(ui.tr('report_standardRollup_col_criterion'))}</th><th>${esc(ui.tr('report_rollup_col_requirement'))}</th><th>${esc(ui.tr('report_col_outcome'))}</th><th>${esc(ui.tr('report_rollup_col_breakdown'))}</th><th>${esc(ui.tr('report_rollup_col_contributing'))}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
  )}`;
}

// How close each measuring rule's closest passing element came to its
// threshold (the results' `margin`), for the "Closest to the limit" table.
// The data keeps one decimal for pixels and the ratio unrounded; people get
// whole pixels, "less than 1 px" under one, and ratios to two decimals.
function renderMargins(result, ui) {
  // Loaded with the translator: src/core/ is not published, core.js is.
  const margins = require('./core.js').getMargins(result);
  if (!margins.length) return '';
  const fixed = (n, digits) => {
    try {
      return new Intl.NumberFormat(ui.uiLocale, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      }).format(n);
    } catch {
      return Number(n).toFixed(digits);
    }
  };
  const amount = (m, n) => (m.unit === 'px' ? `${ui.num(Math.round(n))} px` : `${fixed(n, 2)}:1`);
  const room = (m) => {
    const smallest = m.unit === 'px' ? 1 : 0.01;
    return m.headroom < smallest
      ? ui.tr('report_margins_room_lessThan', {
          amount: m.unit === 'px' ? `${ui.num(1)} px` : fixed(0.01, 2)
        })
      : m.unit === 'px'
        ? amount(m, m.headroom)
        : fixed(Math.floor(m.headroom * 100) / 100, 2);
  };
  const rows = margins
    .map((m) => {
      const threshold = m.unit === 'px' ? `${ui.num(m.threshold)} px` : `${ui.num(m.threshold)}:1`;
      const limit = ui.tr(
        m.limit === 'max' ? 'report_margins_limit_max' : 'report_margins_limit_min',
        {
          threshold
        }
      );
      return `<tr>
            <td><strong>${esc(m.ruleId)}</strong></td>
            <td>${esc(amount(m, m.value))}</td>
            <td>${esc(limit)}</td>
            <td>${esc(room(m))}</td>
            <td>${m.selector ? `<code>${esc(truncateForCard(locationText(m)))}</code>` : ''}</td>
          </tr>`;
    })
    .join('\n');
  return `<h2 id="margins-heading">${esc(ui.tr('report_heading_margins'))}</h2>
  <p class="note">${esc(ui.tr('report_margins_intro'))}</p>
  ${scrollingTable(
    'margins-heading',
    `<table class="wcag-table">
        <thead><tr><th>${esc(ui.tr('report_col_rule'))}</th><th>${esc(ui.tr('report_margins_col_closest'))}</th><th>${esc(ui.tr('report_margins_col_limit'))}</th><th>${esc(ui.tr('report_margins_col_room'))}</th><th>${esc(ui.tr('report_margins_col_element'))}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
  )}`;
}

// Collapse internal whitespace/newlines and cap length for card display --
// the findings table below shows the untruncated selector and summary. The
// hint is left whole: it is the fix advice, and the table does not repeat it.
const CARD_SNIPPET_MAX = 220;
function truncateForCard(s) {
  const collapsed = String(s || '')
    .replace(/\s+/g, ' ')
    .trim();
  return collapsed.length > CARD_SNIPPET_MAX
    ? `${collapsed.slice(0, CARD_SNIPPET_MAX)}…`
    : collapsed;
}

// The child frames of a cross-frame result, each with the cards of its own
// findings, or why it was not scanned.
function renderFrames(frames, ui) {
  if (!frames.length) return '';
  const sections = frames.map(({ frame, result, error }) => {
    const about = [frame.title, frame.url].filter(Boolean).map(esc).join(' — ');
    const body = result
      ? renderIncomplete([result], ui) +
        renderCards(Array.isArray(result.checksResults) ? result.checksResults : [], ui)
      : `<p class="note">${esc(ui.tr('report_frame_notScanned', { error }))}</p>`;
    return `<h3 class="frame-heading">${esc(ui.tr('report_frame_heading', { path: framePathText(frame.path) }))}</h3>
  ${about ? `<p class="note">${about}</p>` : ''}
  ${body}`;
  });
  return `<h2>${esc(ui.tr('report_heading_frames'))}</h2>
  ${sections.join('\n  ')}`;
}

// Where to read more: the rule's own help, or the Understanding document of
// the criterion it checks, each said for what it is.
// The criterion is named in the report's language (round 9, A9-6), and a
// title left in English in a report in another language is marked so.
function helpLink(r, ui) {
  const link = helpLinkOf(r);
  if (!link) return '';
  if (link.kind === 'rule') {
    const text = ui.tr('report_card_help', { rule: r.ruleId });
    return `<p class="card-help"><a href="${esc(link.url)}">${esc(text.trim())}</a></p>`;
  }
  const { title, lang } = ui.criterionTitle(link.sc, link.title);
  const named =
    title && lang && lang.toLowerCase() !== String(ui.uiLocale).toLowerCase()
      ? `<span lang="${esc(lang)}">${esc(title)}</span>`
      : esc(title);
  const text = esc(ui.tr('report_card_understanding', { sc: link.sc, title: '\uE000' }))
    .replace('\uE000', () => named)
    .trim();
  return `<p class="card-help"><a href="${esc(link.url)}">${text}</a></p>`;
}

// One card per rule (not per occurrence) -- a rule with many occurrences of
// the same underlying issue is one thing worth a person's attention, not N.
const MAX_CARDS = 24;
// Cards go most severe first, as the CLI's summary lists failing rules.
const SEVERITY_RANK = { critical: 0, serious: 1, moderate: 2, minor: 3 };
function severityRank(severity) {
  return Object.prototype.hasOwnProperty.call(SEVERITY_RANK, severity)
    ? SEVERITY_RANK[severity]
    : 4;
}

// Which way an undecided finding points: 'fail', 'pass', or null when only a
// person can judge.
function leanOf(occ) {
  const t = occ && occ.lean && occ.lean.toward;
  return t === 'fail' || t === 'pass' ? t : null;
}

// The cards come in four groups: rules that fail, then the undecided
// findings that likely fail, those that likely pass, and those only a person
// can judge. A rule whose undecided findings lean different ways has a card
// in each group they fall in.
// `group` is the occurrence's reviewGroupOf, `key` the lean a card shows.
const REVIEW_GROUPS = [
  { group: 'leanFail', key: 'fail', headingKey: 'report_cards_group_leanFail' },
  { group: 'leanPass', key: 'pass', headingKey: 'report_cards_group_leanPass' },
  { group: 'open', key: null, headingKey: 'report_cards_group_open' }
];

// The questions a review card asks, largest first, when some of its elements
// share one: '' where each element is a question of its own.
const MAX_CARD_QUESTIONS = 10;
function renderQuestions(r, occs, ui) {
  const groups = questionsOf(r, occs);
  if (groups.length === occs.length) return '';
  const count = ui.num(occs.length);
  if (groups.length === 1) {
    return `<p class="card-note">${esc(ui.tr('report_card_questions_one', { count }))}</p>`;
  }
  groups.sort((a, b) => b.occurrences.length - a.occurrences.length);
  const items = groups.slice(0, MAX_CARD_QUESTIONS).map(({ occurrences }) => {
    const [first] = occurrences;
    const example = [first.html, first.selector ? locationText(first) : '']
      .filter(Boolean)
      .map((text) => `<code>${esc(truncateForCard(text))}</code>`)
      .join(' ');
    return `<li>${example || esc(truncateForCard(first.summary))} <span class="card-count">× ${ui.num(occurrences.length)}</span></li>`;
  });
  const more = groups.length - items.length;
  const moreLine = more
    ? `<p>${esc(ui.tr(more === 1 ? 'report_card_moreQuestions_one' : 'report_card_moreQuestions', { count: ui.num(more) }))}</p>`
    : '';
  return `<details class="card-how"><summary>${esc(ui.tr('report_card_questions', { questions: ui.num(groups.length), count }))}</summary><ul>${items.join('')}</ul>${moreLine}</details>`;
}

// The steps to answer a question, collapsed.
function renderHowToCheck(how, label, ui) {
  if (!how || !Array.isArray(how.steps) || !how.steps.length) return '';
  return `<details class="card-how"><summary>${esc(label)}</summary><ol>${how.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${how.passWhen ? `<p>${esc(ui.tr('report_card_howToCheck_pass', { text: how.passWhen }))}</p>` : ''}${how.failWhen ? `<p>${esc(ui.tr('report_card_howToCheck_fail', { text: how.failWhen }))}</p>` : ''}</details>`;
}

function wcagChipsOf(checks) {
  const numbers = checks.flatMap((r) =>
    ((r.meta && r.meta.normativeMappings) || []).filter(isWcagCriterion).map((m) => m.requirement)
  );
  return [...new Set(numbers)]
    .map(
      (number) =>
        `<span class="chip" style="background:${STATUS.neutral.bg};color:${STATUS.neutral.color}">WCAG ${esc(number)}</span>`
    )
    .join('');
}

const TASK_TEXTS = {
  'images-hidden': 'report_task_hidden',
  'images-described': 'report_task_described',
  'images-in-controls': 'report_task_controls',
  'text-over-image': 'report_task_overImage',
  'text-over-element': 'report_task_overElement',
  'text-with-effect': 'report_task_effect'
};
const MAX_TASK_ITEMS = 100;

// The description a finding asks about: long markup is cut before it.
function descriptionOf({ data, i18n }) {
  const details = (data && data.details) || {};
  const params = (i18n && i18n.params) || {};
  return [details.name, details.alt, params.name].find((text) => typeof text === 'string' && text);
}

// What stops a text's contrast from being measured, as CSS or as the element
// painted under it.
function blockerOf({ data }) {
  const details = (data && data.details) || {};
  const { blockerProperty: property, blockerValue: value, blockerElement: element } = details;
  if (!property) return '';
  return property === 'element' ? String(element || value || '') : `${property}: ${value || ''}`;
}

// The steps of a task: one set for each rule or, where one rule asks for
// several causes, for each cause.
function renderTaskSteps(entries, ui) {
  const sets = new Map();
  for (const { r, q } of entries) {
    const key = `${r.ruleId} ${q.reasonCode}`;
    if (!sets.has(key))
      sets.set(key, { r, how: q.occurrences[0].howToCheck, properties: new Set() });
    const { blockerProperty } = (q.occurrences[0].data && q.occurrences[0].data.details) || {};
    if (blockerProperty) sets.get(key).properties.add(blockerProperty);
  }
  const label = ui.tr('report_card_howToCheck');
  return [...sets.values()].map(({ r, how, properties }) => {
    const about = [...properties].join(', ') || r.ruleId;
    return renderHowToCheck(how, sets.size > 1 ? `${label} (${about})` : label, ui);
  });
}

// The card of one task of reviewTasks: its question, then its elements, copies
// of one image on one line.
function renderTaskCard({ task, entries, occs, complete, severity }, ui) {
  const info = ui.outcomeInfo.cantTell;
  const checks = [...new Set(entries.map((e) => e.r))];
  const shown = entries.slice(0, MAX_TASK_ITEMS);
  const items = shown.map(({ q: { occurrences } }) => {
    const [first] = occurrences;
    const element = [first.html, first.selector ? locationText(first) : '']
      .filter(Boolean)
      .map((text) => `<code>${esc(truncateForCard(text))}</code>`)
      .join(' ');
    const copies =
      occurrences.length > 1
        ? ` <span class="card-count">× ${ui.num(occurrences.length)}</span>`
        : '';
    const description = task === 'images-hidden' ? '' : descriptionOf(first);
    const blocker = blockerOf(first);
    const behind = blocker ? ` — <code>${esc(truncateForCard(blocker))}</code>` : '';
    const said = description ? `<strong>${esc(truncateForCard(description))}</strong> ` : '';
    return `<li>${said}${element || esc(truncateForCard(first.summary))}${behind}${copies}</li>`;
  });
  const unlisted = entries.slice(MAX_TASK_ITEMS).reduce((n, { q }) => n + q.occurrences.length, 0);
  const how = renderTaskSteps(entries, ui);
  const text = TASK_TEXTS[task];
  const note = (key, params) => `<p class="card-note">${esc(ui.tr(key, params))}</p>`;
  return `<div class="card">
      <div class="card-head">
        <span class="hero-legend-swatch" style="background:${info.color}">${info.icon}</span>
        <span class="card-title"><strong>${esc(ui.tr(`${text}_title`))}</strong> ${esc(ui.tr('report_card_status', { outcome: info.label, severity: ui.severity(severity) }))} <span class="card-count">× ${ui.num(occs.length)}</span></span>
      </div>
      <div class="card-body">
        <div class="card-meta">${wcagChipsOf(checks)}</div>
        <div class="card-snippet">${esc(ui.tr(`${text}_question`))}</div>
        ${how.join('\n        ')}
        <details class="card-how"><summary>${esc(ui.tr('report_task_list', { count: ui.num(occs.length) }))}</summary><ul>${items.join('')}</ul>${unlisted ? `<p>${esc(ui.tr('report_task_more', { count: ui.num(unlisted) }))}</p>` : ''}</details>
        ${note('report_task_note')}
        ${complete ? '' : note('report_task_incomplete')}
        ${note('report_task_rules', { rules: checks.map((r) => r.ruleId).join(', ') })}
        ${helpLink(checks[0], ui)}
      </div>
    </div>`;
}

// Takes the findings that belong to a task out of the undecided findings of
// `checks`: { cards, taken }, one card per task and the findings on them.
function gatherTasks(checks) {
  const byTask = new Map(TASKS.map((task) => [task, []]));
  for (const r of checks) {
    for (const q of questionsOf(r, r.occurrences)) {
      const task = taskOf(q);
      if (task) byTask.get(task).push({ r, q });
    }
  }
  const incomplete = incompleteTasks(checks);
  const cards = [];
  const taken = new Set();
  for (const [task, entries] of byTask) {
    if (!entries.length) continue;
    const occs = entries.flatMap(({ q }) => q.occurrences);
    occs.forEach((occ) => taken.add(occ));
    const [severity] = entries
      .map(({ r }) => r.severity)
      .sort((a, b) => severityRank(a) - severityRank(b));
    cards.push({
      task,
      entries,
      occs,
      severity,
      complete: !incomplete.has(task),
      r: { severity }
    });
  }
  return { cards, taken };
}

function renderCards(checksResults, ui) {
  const OUTCOME_INFO = ui.outcomeInfo;
  // A rule that did not complete has no occurrence to show, but is worth a
  // card: the page was not checked against it.
  const withIssues = checksResults.filter(
    (r) =>
      Array.isArray(r.occurrences) &&
      (ruleErrorOf(r) ||
        r.occurrences.some((occ) => {
          const outcome = occurrenceOutcome(r, occ);
          return outcome === 'fail' || outcome === 'cantTell';
        }))
  );
  if (!withIssues.length) {
    return `<p class="note">${esc(ui.tr('report_cards_none'))}</p>`;
  }

  const bySeverity = (a, b) =>
    severityRank(a.r.severity) - severityRank(b.r.severity) || b.occs.length - a.occs.length;
  const failing = [];
  const review = REVIEW_GROUPS.map(() => []);
  const isFailing = (r) => getCardOutcome(r) === 'fail' || !!ruleErrorOf(r);
  const tasks = gatherTasks(withIssues.filter((r) => !isFailing(r)));
  for (const r of withIssues) {
    if (isFailing(r)) {
      failing.push({ r, occs: r.occurrences, outcome: getCardOutcome(r) });
      continue;
    }
    REVIEW_GROUPS.forEach((g, i) => {
      const occs = r.occurrences.filter(
        (occ) => !tasks.taken.has(occ) && reviewGroupOf(r, occ) === g.group
      );
      if (occs.length) review[i].push({ r, occs, outcome: 'cantTell', lean: g.key });
    });
  }
  review[REVIEW_GROUPS.findIndex((g) => g.group === 'open')].push(...tasks.cards);
  failing.sort(bySeverity);
  review.forEach((list) => list.sort(bySeverity));

  const total = failing.length + review.reduce((n, list) => n + list.length, 0);
  let budget = MAX_CARDS;
  const take = (list) => {
    const shown = list.slice(0, Math.max(budget, 0));
    budget -= shown.length;
    return shown;
  };

  const noteOmitted = new Set();
  const renderCard = (card) => {
    if (card.task) return renderTaskCard(card, ui);
    const { r, occs, outcome: cardOutcome, lean } = card;
    const info = OUTCOME_INFO[cardOutcome] || OUTCOME_INFO.notApplicable;
    const occurrenceCounts = { fail: 0, cantTell: 0 };
    for (const occ of occs) {
      const outcome = occurrenceOutcome(r, occ);
      if (outcome === 'fail' || outcome === 'cantTell') occurrenceCounts[outcome] += 1;
    }
    const ruleError = ruleErrorOf(r);
    // The card's finding: its most severe one of the card's outcome.
    const representative = ruleError
      ? { summary: ui.tr('report_card_ruleError', { error: ruleError }) }
      : occs
          .filter((occ) => occurrenceOutcome(r, occ) === cardOutcome)
          .reduce(
            (best, occ) =>
              !best || severityRank(occ.severity) < severityRank(best.severity) ? occ : best,
            null
          ) || occs[0];
    const occI18n = representative.i18n || {};
    const wcagChips = wcagChipsOf([r]);
    // In a scan of several profiles, what each profile makes of the finding
    // ("wai-aria-1.2: Fail" beside "wcag22-aa: Needs review"), so a failure of
    // one standard isn't read as a failure of the WCAG criterion beside it.
    const verdicts = (representative && representative.verdicts) || r.verdicts || null;
    const verdictChips = verdicts
      ? Object.entries(verdicts)
          .filter(([, v]) => OUTCOME_INFO[v])
          .map(([profile, v]) => {
            const o = OUTCOME_INFO[v];
            return `<span class="chip" style="background:${o.bg};color:${o.color}">${esc(profile)}: ${esc(o.label)}</span>`;
          })
          .join('')
      : '';
    // What output.maxOccurrencesPerRule left out of the result is counted
    // on the rule's first card, with a line saying it is not listed.
    const omitted = noteOmitted.has(r.ruleId) ? { total: 0, fail: 0, cantTell: 0 } : omittedOf(r);
    if (omitted.total) noteOmitted.add(r.ruleId);
    occurrenceCounts.fail += omitted.fail;
    occurrenceCounts.cantTell += omitted.cantTell;
    const hasMixedOutcomes = occurrenceCounts.fail > 0 && occurrenceCounts.cantTell > 0;
    // The elements found: a passing occurrence of a failing rule is no finding.
    const found = occurrenceCounts.fail + occurrenceCounts.cantTell || occs.length;
    const omittedLine = omitted.total
      ? `<p class="card-note">${esc(ui.tr(r.occurrences.length === 1 ? 'report_card_moreOmitted_one' : 'report_card_moreOmitted', { count: ui.num(omitted.total), kept: ui.num(r.occurrences.length) }))}</p>`
      : '';
    const countLabel =
      found > 1
        ? ` <span class="card-count">× ${ui.num(found)}${hasMixedOutcomes ? ` ${esc(ui.tr('report_card_mixed', { fail: ui.num(occurrenceCounts.fail), review: ui.num(occurrenceCounts.cantTell) }))}` : ''}</span>`
        : '';
    // How to answer the question, for an undecided finding.
    const howBlock =
      cardOutcome === 'cantTell'
        ? renderHowToCheck(representative.howToCheck, ui.tr('report_card_howToCheck'), ui)
        : '';
    const basis = representative.severityBasis;
    const severityLine =
      basis && basis.why && representative.severity
        ? `<p class="card-note">${esc(ui.tr('report_card_severityBasis', { severity: ui.severity(representative.severity), why: basis.why }))}</p>`
        : '';
    const leanInfo = lean && representative.lean;
    const leanLine = leanInfo
      ? `<p class="card-lean">${esc(ui.tr(lean === 'fail' ? 'report_card_leanFail' : 'report_card_leanPass', { why: leanInfo.why }))}${leanInfo.caution ? ` ${esc(ui.tr('report_card_leanCaution', { caution: leanInfo.caution }))}` : ''}</p>`
      : '';

    return `<div class="card">
      <div class="card-head">
        <span class="hero-legend-swatch" style="background:${info.color}">${info.icon}</span>
        <span class="card-title"><strong>${esc(r.ruleId)}</strong> ${esc(ui.tr('report_card_status', { outcome: info.label, severity: ui.severity(r.severity) }))}${countLabel}</span>
      </div>
      <div class="card-body">
        <div class="card-meta">${wcagChips}${verdictChips}</div>
        <div class="card-selector"><span class="card-selector-label">${esc(ui.tr('report_card_selector'))}</span> <code>${esc(representative.selector ? truncateForCard(locationText(representative)) : ui.tr('report_card_noSelector'))}</code></div>
        <div class="card-snippet">${snippetPart(ui, truncateForCard(representative.summary), representative.summary, occI18n.summaryKey, occI18n.params)}${representative.hint ? ` — ${snippetPart(ui, representative.hint, representative.hint, occI18n.hintKey, occI18n.params)}` : ''}</div>
        ${severityLine}
        ${leanLine}
        ${howBlock}
        ${occs.length > 1 ? `<p class="card-note">${esc(ui.tr('report_card_representative', { count: ui.num(occs.length) }))}</p>` : ''}
        ${cardOutcome === 'cantTell' && !ruleError ? renderQuestions(r, occs, ui) : ''}
        ${omittedLine}
        ${helpLink(r, ui)}
      </div>
    </div>`;
  };

  const parts = [];
  // What a person has to answer, as reviewTasks counts it: a task is one.
  const questions = withIssues.flatMap((r) => questionsOf(r, r.occurrences));
  if (questions.length) {
    const inTasks = tasks.cards.reduce((n, card) => n + card.entries.length, 0);
    parts.push(
      `<p class="note">${esc(
        ui.tr('report_cards_questions', {
          questions: ui.num(questions.length - inTasks + tasks.cards.length),
          count: ui.num(questions.reduce((n, q) => n + q.occurrences.length, 0))
        })
      )}</p>`
    );
  }
  const shownFailing = take(failing);
  if (shownFailing.length)
    parts.push(`<div class="cards">${shownFailing.map(renderCard).join('\n')}</div>`);
  REVIEW_GROUPS.forEach((g, i) => {
    const shown = take(review[i]);
    if (!shown.length) return;
    parts.push(
      `<h3 class="cards-group">${esc(ui.tr(g.headingKey))}</h3><div class="cards">${shown.map(renderCard).join('\n')}</div>`
    );
  });

  const overflow =
    total > MAX_CARDS
      ? `<p class="note">${esc(ui.tr('report_cards_overflow', { shown: ui.num(MAX_CARDS), total: ui.num(total) }))}</p>`
      : '';

  return `${parts.join('\n')}${overflow}`;
}

// A summary or hint for a card, wrapped in its language when that is not the
// page's. `full` is the untruncated text the key rendered to.
function snippetPart(ui, shown, full, key, params) {
  const lang = textLang(ui, full, key, params);
  return lang ? `<span lang="${esc(lang)}">${esc(shown)}</span>` : esc(shown);
}

// Flatten every occurrence across every rule into one row per occurrence --
// the searchable/filterable/paginated detail view. Rules with zero
// occurrences (pass/notApplicable) have nothing to show at this granularity.
function flattenOccurrences(checksResults, ui) {
  const rows = [];
  for (const r of checksResults) {
    if (!Array.isArray(r.occurrences)) continue;
    for (const occ of r.occurrences) {
      const tier = occurrenceOutcome(r, occ);
      rows.push({
        ruleId: r.ruleId,
        outcome: tier || r.outcome,
        severity: occ.severity || r.severity,
        severityLabel: ui.severity(occ.severity || r.severity),
        severityWhy: (occ.severityBasis && occ.severityBasis.why) || '',
        selector: locationText(occ),
        html: occ.html || '',
        summary: occ.summary || '',
        summaryLang: textLang(
          ui,
          occ.summary,
          occ.i18n && occ.i18n.summaryKey,
          occ.i18n && occ.i18n.params
        ),
        hint: occ.hint || '',
        lean:
          tier === 'cantTell' && leanOf(occ)
            ? ui.tr(leanOf(occ) === 'fail' ? 'report_card_leanFail' : 'report_card_leanPass', {
                why: occ.lean.why
              })
            : ''
      });
    }
  }
  return rows;
}

// A result as the report reads it: checks, their occurrences and rollups
// that are not objects (null, which a sparse array also becomes once saved
// as JSON) are left out, as SARIF, JUnit, EARL and the baseline leave them.
const isEntry = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
function readableResult(result) {
  if (!isEntry(result)) return result;
  const read = { ...result };
  if (Array.isArray(result.checksResults)) {
    read.checksResults = result.checksResults
      .filter(isEntry)
      .map((check) =>
        Array.isArray(check.occurrences)
          ? { ...check, occurrences: check.occurrences.filter(isEntry) }
          : check
      );
  }
  if (Array.isArray(result.rulesResults)) read.rulesResults = result.rulesResults.filter(isEntry);
  return read;
}

function renderHtmlReport(input, given) {
  const options = reporterOptions('renderHtmlReport', given, [
    'title',
    'packs',
    'manualChecks',
    'strictOptions'
  ]);
  // A cross-frame result: the page is the top frame's report, and its child
  // frames follow in a section of their own.
  const frames = framesOf(input, 'renderHtmlReport').map((f) =>
    f.result
      ? { ...f, result: withHowToCheck(readableResult(f.result), options && options.packs) }
      : f
  );
  const result = frames[0].result;
  const checksResults = Array.isArray(result && result.checksResults) ? result.checksResults : [];
  const allRollups = Array.isArray(result && result.rulesResults) ? result.rulesResults : [];
  const byOutcome = countByOutcome(checksResults);
  const engine = result && result.engine;
  const ui = createUi(engine);
  // The standards the result names besides WCAG (result.standards). A rollup
  // a standard defines for itself carries that standard's name in
  // meta.standard and gets a section of its own after the WCAG one.
  const { standards, unreadable: standardsUnreadable } = standardsInfoOf(result, (key) =>
    ui.tr(key)
  );
  const ownStandard = (r) =>
    (r && r.meta && standards.find((s) => s.standard === r.meta.standard)) || null;
  const rulesResults = allRollups.filter((r) => !ownStandard(r));
  // One table per standard, and per version of it where the scan judged
  // the page by several (a scan of two of its profiles): each version's
  // clauses are the same numbers, and one table would list each twice with
  // nothing to tell them apart.
  const versionOfRollup = (r) => {
    const details = r && r.data && r.data.details;
    if (details && typeof details.version === 'string' && details.version) return details.version;
    const mapping = ((r && r.meta && r.meta.normativeMappings) || []).find(
      (m) => m && typeof m.version === 'string' && m.version
    );
    return mapping ? mapping.version : '';
  };
  const standardRollups = standards.flatMap((standard) => {
    const results = allRollups.filter((r) => ownStandard(r) === standard);
    const versions = [...new Set(results.map(versionOfRollup))];
    if (versions.length < 2) return results.length ? [{ standard, results }] : [];
    const known = Array.isArray(standard.versions) ? standard.versions : [];
    const at = (v) => (known.includes(v) ? known.indexOf(v) : known.length);
    versions.sort((a, b) => at(a) - at(b) || a.localeCompare(b, 'en', { numeric: true }));
    return versions.map((version) => ({
      standard,
      version,
      results: results.filter((r) => versionOfRollup(r) === version)
    }));
  });
  const OUTCOME_INFO = ui.outcomeInfo;
  // What the scan leaves to a person, in Node, unless asked not to.
  // One part per standard and version a profile of the scan judged by.
  // manualChecks is true or false, read as the reporters' other switches
  // are.
  const strict = reporterStrict(options);
  const manualChecks = reporterSwitch(
    'renderHtmlReport',
    'manualChecks',
    options ? options.manualChecks : undefined,
    strict
  );
  const lefts =
    manualChecks === false
      ? []
      : leftToAPerson(result, {
          packs: options && options.packs,
          locale: ui.uiLocale,
          levels: reportedLevels(allRollups)
        });
  // The scan's own timestamp when it has one (engineOptions.timestamp), so
  // the same result always renders the same page; the time of rendering
  // only for a result without one. In UTC either way, so the page does not
  // depend on the machine's time zone.
  const stamped =
    result && typeof result.timestamp === 'string' ? new Date(result.timestamp) : null;
  const when = stamped && !Number.isNaN(stamped.getTime()) ? stamped : new Date();
  const dateFormat = { dateStyle: 'medium', timeStyle: 'long', timeZone: 'UTC' };
  let generatedAtLabel;
  try {
    generatedAtLabel = when.toLocaleString(ui.uiLocale, dateFormat);
  } catch {
    generatedAtLabel = when.toLocaleString('en-US', dateFormat);
  }
  // title is a string; a number is written as text, with a warning, as 1.17
  // wrote it.
  const givenTitle = reporterText(
    'renderHtmlReport',
    'title',
    options ? options.title : undefined,
    strict
  );
  const title = givenTitle || ui.tr('report_title_default');

  const defaultOnList = OUTCOME_ORDER.filter((c) => OUTCOME_INFO[c].defaultOn);
  const rows = flattenOccurrences(checksResults, ui);
  // Occurrences output.maxOccurrencesPerRule left out of the result: counted
  // in the total, though not listed.
  const omittedTotal = checksResults.reduce((n, c) => n + omittedOf(c).total, 0);
  const pageLang = LANG_TAG.test(ui.uiLocale) ? ui.uiLocale : 'en';
  // Strings the in-page script needs; it cannot call the translator.
  const clientText = {
    none: ui.tr('report_pager_none'),
    empty: ui.tr('report_occurrences_none'),
    info: ui.tr('report_pager_info')
  };
  // A table with no row leaves its headers heading no cell, which fails
  // 1.3.1, so when no occurrence is shown one cell across the columns says
  // why: the scan recorded none, or the filters hide them all. The page
  // renders it too, so it is there before the script runs.
  const emptyRow = (text) =>
    `<tr><td colspan="${FINDINGS_COLUMNS}" class="empty-row">${esc(text)}</td></tr>`;

  return `<!doctype html>
<html lang="${esc(pageLang)}">
<head>
<meta charset="utf-8">
<title>${esc(title)} — ${esc(generatedAtLabel)}</title>
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 0 0 48px; background: #fafafa; color: #1a1a1a; }
  @media (prefers-color-scheme: dark) {
    body { background: #16181c; color: #e6e6e6; }
    .wcag-table, .findings-table, .hero, .card, details { background: #1f2227 !important; border-color: #3a3d44 !important; }
    main h2 { color: #b0b4ba; }
    input::placeholder { color: #9aa0a6; }
    .wcag-table th, .findings-table th { background: #262a30 !important; color: #e6e6e6 !important; }
    a { color: #7db6ff; }
    input, select { background: #1f2227; color: #e6e6e6; border-color: #3a3d44; }
    .meta-bar { background: #1f2227 !important; border-color: #3a3d44 !important; }
    .hero-bar { background: #2a2d33; }
    summary { color: #e6e6e6 !important; }
    .table-scroll:focus-visible { outline-color: #7db6ff; }
  }
  header { padding: 24px 32px; background: #202531; color: #fff; }
  header h1 { margin: 0 0 4px; font-size: 22px; }
  header .sub { opacity: 0.8; font-size: 13px; overflow-wrap: anywhere; }
  .meta-bar { display: flex; flex-wrap: wrap; gap: 24px; padding: 12px 32px; background: #fff; border-bottom: 1px solid #ddd; font-size: 13px; }
  .meta-bar b { display: block; font-size: 15px; }
  main { padding: 24px 32px; max-width: 1400px; margin: 0 auto; }
  h2 { font-size: 16px; text-transform: uppercase; letter-spacing: 0.04em; color: #555; margin: 32px 0 12px; }
  h3.wcag-level-heading { font-size: 14px; margin: 20px 0 8px; }
  h3.frame-heading { font-size: 14px; margin: 20px 0 4px; font-family: ui-monospace, monospace; }

  .hero { background: #fff; border: 1px solid #e0e0e0; border-radius: 10px; padding: 20px 24px; margin-bottom: 28px; }
  .hero-headline { font-size: 17px; margin: 0 0 16px; line-height: 1.5; }
  .hero-note { margin: -8px 0 16px; line-height: 1.5; }
  .hero-bar { display: flex; height: 22px; border-radius: 6px; overflow: hidden; background: #eee; }
  .hero-bar-seg { height: 100%; }
  .hero-bar-seg:not(:last-child) { border-right: 2px solid #fff; }
  @media (prefers-color-scheme: dark) { .hero-bar-seg:not(:last-child) { border-right-color: #16181c; } }
  .hero-legend { display: flex; flex-wrap: wrap; gap: 14px 24px; margin-top: 16px; }
  .hero-legend-item { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  .hero-legend-swatch { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 5px; color: #fff; font-size: 11px; font-weight: 700; flex-shrink: 0; }
  .hero-legend-count { opacity: 0.65; font-variant-numeric: tabular-nums; }

  .cards { display: grid; gap: 10px; margin-bottom: 8px; }
  .card { border: 1px solid #e0e0e0; border-radius: 8px; padding: 12px 14px; background: #fff; }
  .card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .card-title { font-size: 13.5px; }
  .card-count { font-weight: 700; opacity: 0.65; font-variant-numeric: tabular-nums; }
  .card-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
  .card-selector { font-size: 12px; margin-bottom: 6px; word-break: break-all; }
  .card-selector-label { opacity: 0.65; margin-right: 4px; }
  .card-selector code { font-family: ui-monospace, monospace; background: #f0f0f2; border-radius: 4px; padding: 1px 5px; user-select: all; }
  @media (prefers-color-scheme: dark) { .card-selector code { background: #2a2d33 !important; } }
  .card-snippet { font-family: ui-monospace, monospace; font-size: 11.5px; background: #f7f7f8; border-radius: 5px; padding: 6px 8px; overflow-x: auto; white-space: pre-wrap; word-break: break-word; }
  @media (prefers-color-scheme: dark) { .card-snippet { background: #262a30 !important; } }
  .card-note { font-size: 11px; opacity: 0.6; margin: 6px 0 0; }
  .card-lean { font-size: 12px; margin: 6px 0 0; }
  .cards-group { font-size: 14px; margin: 16px 0 8px; }
  .row-lean { display: block; font-size: 11px; margin-top: 4px; }
  .card-how { font-size: 12px; margin: 6px 0 0; }
  .card-how > summary { min-height: 24px; cursor: pointer; display: flex; align-items: center; gap: 6px; list-style: none; }
  .card-how > summary::-webkit-details-marker { display: none; }
  .card-how > summary::before { content: '▶'; font-size: 9px; transition: transform 0.15s; }
  .card-how[open] > summary::before { transform: rotate(90deg); }
  .card-how ol, .card-how ul { margin: 4px 0 4px 18px; padding: 0; }
  .card-how code { overflow-wrap: anywhere; }
  .card-how p { margin: 2px 0; }
  .card-help { font-size: 12.5px; margin: 6px 0 0; }

  .manual-intro { margin: 0 0 12px; line-height: 1.5; }
  .manual-list { display: grid; gap: 8px; margin-bottom: 8px; }
  details.manual-req { border: 1px solid #e0e0e0; border-radius: 8px; background: #fff; }
  details.manual-req > summary { padding: 10px 14px; cursor: pointer; font-size: 13.5px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; list-style: none; }
  details.manual-req > summary::-webkit-details-marker { display: none; }
  details.manual-req > summary::before { content: '▶'; font-size: 11px; transition: transform 0.15s; }
  details.manual-req[open] > summary::before { transform: rotate(90deg); }
  details.manual-req .manual-body { padding: 0 14px 12px; }
  .manual-facet { border-top: 1px solid #eee; padding-top: 10px; margin-top: 10px; font-size: 13px; line-height: 1.5; }
  .manual-facet p { margin: 4px 0; }
  .manual-facet ol { margin: 4px 0 6px 20px; padding: 0; }
  .manual-meta { opacity: 0.8; font-size: 12.5px; }
  @media (prefers-color-scheme: dark) { details.manual-req { background: #1f2227 !important; border-color: #3a3d44 !important; } .manual-facet { border-color: #3a3d44; } }

  details.tech-details { border: 1px solid #e0e0e0; border-radius: 8px; margin-top: 8px; }
  details.tech-details summary { padding: 14px 18px; cursor: pointer; font-weight: 600; font-size: 14px; color: #333; list-style: none; }
  details.tech-details summary::-webkit-details-marker { display: none; }
  details.tech-details summary::before { content: '▶'; display: inline-block; margin-right: 8px; font-size: 11px; transition: transform 0.15s; }
  details.tech-details[open] summary::before { transform: rotate(90deg); }
  details.tech-details > .tech-body { padding: 0 18px 20px; }

  .scorecard { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
  .tile { border: 1.5px solid; border-radius: 8px; padding: 12px 14px; color: #1a1a1a; }
  .tile-num { font-size: 24px; font-weight: 700; line-height: 1.1; }
  .tile-pct { font-size: 12px; opacity: 0.75; }
  .tile-label { font-size: 12.5px; margin-top: 4px; font-weight: 600; }
  table { border-collapse: collapse; width: 100%; font-size: 12.5px; }
  .wcag-table, .findings-table { background: #fff; border: 1px solid #e0e0e0; border-radius: 6px; overflow: hidden; margin-bottom: 8px; }
  .wcag-table th, .wcag-table td, .findings-table th, .findings-table td { padding: 5px 8px; border-bottom: 1px solid #eee; text-align: left; }
  .wcag-table th, .findings-table th { background: #f2f2f4; position: sticky; top: 0; font-size: 11px; }
  .table-scroll { overflow-x: auto; margin-bottom: 8px; }
  .table-scroll > table { margin-bottom: 0; }
  .table-scroll:focus-visible { outline: 2px solid #1a5fb4; outline-offset: 2px; }
  .sc-cell { font-family: ui-monospace, monospace; font-size: 11.5px; white-space: nowrap; }
  .filters { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; margin-bottom: 12px; }
  .filters label { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; cursor: pointer; user-select: none; }
  .chip { display: inline-block; padding: 1px 7px; border-radius: 10px; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
  .findings-table td.empty-row { font-style: italic; }
  .findings-table td.snippet { font-family: ui-monospace, monospace; font-size: 11px; max-width: 320px; overflow-x: auto; white-space: pre; }
  .pager { display: flex; gap: 10px; align-items: center; margin-top: 10px; font-size: 13px; }
  .pager button { padding: 5px 12px; border: 1px solid #ccc; background: #fff; border-radius: 5px; cursor: pointer; }
  .pager button:disabled { opacity: 0.4; cursor: default; }
  .note { font-size: 12.5px; opacity: 0.75; margin-top: 6px; }
  .incomplete { border: 2px solid #a30000; border-radius: 8px; padding: 10px 14px; margin: 0 0 16px; font-weight: 600; line-height: 1.5; }
  @media (prefers-color-scheme: dark) { .incomplete { border-color: #ff8a80 !important; } }
</style>
</head>
<body>

<header>
  <h1>${esc(title)}</h1>
  <div class="sub">${esc(result && result.url ? result.url : ui.tr('report_noUrl'))} — ${esc(ui.tr('report_generated', { date: generatedAtLabel }))}</div>
</header>

<div class="meta-bar">
  <div><b>${ui.num(checksResults.length)}</b>${esc(ui.tr('report_meta_rulesRun'))}</div>
  <div><b>${ui.num(rows.length + omittedTotal)}</b>${esc(ui.tr('report_meta_totalOccurrences'))}</div>
  ${omittedTotal ? `<div><b>${ui.num(omittedTotal)}</b>${esc(ui.tr('report_meta_occurrencesOmitted'))}</div>` : ''}
  <div><b>${esc((engine && engine.tag) || '?')}</b>${esc(ui.tr('report_meta_engine'))}</div>
  <div><b>${esc((engine && engine.schemaVersion) || '?')}</b>${esc(ui.tr('report_meta_schemaVersion'))}</div>
  ${renderPacksChip(result, ui)}
  ${renderTargetChips(engine, ui, result && result.profiles, result)}
  ${renderEnvironmentChips(engine, ui)}
  ${renderLocaleChip(engine, ui)}
</div>

<main>
  ${renderIncomplete(
    frames.map((f) => f.result),
    ui
  )}
  ${renderHeroBar(byOutcome, ui)}

  <h2>${esc(ui.tr('report_heading_worthReviewing'))}</h2>
  ${renderCards(checksResults, ui)}
  ${renderMargins(result, ui)}
  ${renderFrames(frames.slice(1), ui)}

  <h2>${esc(ui.tr('report_heading_wcagRollup'))}</h2>
  ${standardsUnreadable ? `<p class="note">${esc(ui.tr('report_standards_unreadable'))}</p>` : ''}
  ${renderWcagRollup(rulesResults, standards, ui)}
${standardRollups
  .map(
    ({ standard, version, results }, i) => `
  <h2 id="standard-rollup-${i}">${esc(ui.tr('report_heading_standardRollup', { standard: version ? `${standard.standard} ${version}` : standard.standard }))}</h2>
  ${renderStandardRollup(standard, results, ui, `standard-rollup-${i}`, version)}
`
  )
  .join('')}
  ${renderManualChecks(lefts, allRollups, standards, ui)}
  <details class="tech-details">
    <summary>${esc(ui.tr('report_techDetails'))}</summary>
    <div class="tech-body">
      <h2>${esc(ui.tr('report_heading_scorecard'))}</h2>
      ${renderScorecard(byOutcome, ui)}

      <h2 id="occurrences-heading">${esc(ui.tr('report_heading_occurrences'))}</h2>
      <div class="filters" id="filters"></div>
      <input type="search" id="search" aria-label="${esc(ui.tr('report_search_placeholder'))}" placeholder="${esc(ui.tr('report_search_placeholder'))}" style="margin-bottom:10px; padding:6px 10px; border:1px solid #ccc; border-radius:5px; font-size:13px; width:100%; max-width:480px;">
      <div class="table-scroll" role="region" tabindex="0" aria-labelledby="occurrences-heading">
        <table class="findings-table" id="findings-table">
          <thead>
            <tr>
              <th>${esc(ui.tr('report_col_rule'))}</th>
              <th>${esc(ui.tr('report_col_outcome'))}</th>
              <th>${esc(ui.tr('report_col_severity'))}</th>
              <th>${esc(ui.tr('report_col_selector'))}</th>
              <th>${esc(ui.tr('report_col_summary'))}</th>
            </tr>
          </thead>
          <tbody id="findings-body">${rows.length ? '' : emptyRow(clientText.empty)}</tbody>
        </table>
      </div>
      <div class="pager">
        <button id="prev-page">&larr; ${esc(ui.tr('report_pager_prev'))}</button>
        <span id="page-info"></span>
        <button id="next-page">${esc(ui.tr('report_pager_next'))} &rarr;</button>
      </div>
    </div>
  </details>
</main>

<script type="application/json" id="report-data">${jsonForScript(rows)}</script>
<script>
(function () {
  var OUTCOME_INFO = ${jsonForScript(OUTCOME_INFO)};
  var ORDER = ${jsonForScript(OUTCOME_ORDER)};
  var DEFAULT_ON = ${jsonForScript(defaultOnList)};
  var rows = JSON.parse(document.getElementById('report-data').textContent);

  var PAGE_SIZE = 100;
  var TEXT = ${jsonForScript(clientText)};
  var COLUMNS = ${FINDINGS_COLUMNS};
  var numberFormat = new Intl.NumberFormat(${jsonForScript(ui.uiLocale)});
  function fill(template, values) {
    return template.replace(/\\{\\{(\\w+)\\}\\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(values, k) ? String(values[k]) : m;
    });
  }
  var page = 0;
  var active = {};
  DEFAULT_ON.forEach(function (c) { active[c] = true; });

  var filtersEl = document.getElementById('filters');
  ORDER.forEach(function (c) {
    var info = OUTCOME_INFO[c];
    var id = 'chk-' + c;
    var label = document.createElement('label');
    var checked = DEFAULT_ON.indexOf(c) !== -1;
    label.innerHTML = '<input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') + '> ' +
      '<span class="chip" style="background:' + info.bg + ';color:' + info.color + '">' + c + '</span>';
    filtersEl.appendChild(label);
    label.querySelector('input').addEventListener('change', function (e) {
      active[c] = e.target.checked;
      page = 0;
      render();
    });
  });

  var searchEl = document.getElementById('search');
  var bodyEl = document.getElementById('findings-body');
  var pageInfoEl = document.getElementById('page-info');
  var prevBtn = document.getElementById('prev-page');
  var nextBtn = document.getElementById('next-page');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function matches(r, q) {
    if (!active[r.outcome]) return false;
    if (!q) return true;
    var hay = (r.ruleId + ' ' + r.selector + ' ' + r.html + ' ' + r.summary + ' ' + (r.lean || '') + ' ' + (r.severityWhy || '')).toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function render() {
    var q = searchEl.value.trim().toLowerCase();
    var filtered = rows.filter(function (r) { return matches(r, q); });
    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;

    var slice = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    if (!slice.length) {
      bodyEl.innerHTML = '<tr><td colspan="' + COLUMNS + '" class="empty-row">' +
        esc(rows.length ? TEXT.none : TEXT.empty) + '</td></tr>';
    } else bodyEl.innerHTML = slice.map(function (r) {
      var info = OUTCOME_INFO[r.outcome];
      var chip = '<span class="chip" style="background:' + info.bg + ';color:' + info.color + '">' + r.outcome + '</span>';
      return '<tr>' +
        '<td class="snippet">' + esc(r.ruleId) + '</td>' +
        '<td>' + chip + '</td>' +
        '<td>' + esc(r.severityLabel) + (r.severityWhy ? '<span class="row-lean">' + esc(r.severityWhy) + '</span>' : '') + '</td>' +
        '<td class="snippet" title="' + esc(r.html) + '">' + esc(r.selector) + '</td>' +
        '<td class="snippet"' + (r.summaryLang ? ' lang="' + esc(r.summaryLang) + '"' : '') + '>' + esc(r.summary) + (r.lean ? '<span class="row-lean">' + esc(r.lean) + '</span>' : '') + '</td>' +
        '</tr>';
    }).join('');

    pageInfoEl.textContent = filtered.length === 0
      ? TEXT.none
      : fill(TEXT.info, {
          page: numberFormat.format(page + 1),
          pages: numberFormat.format(totalPages),
          matching: numberFormat.format(filtered.length),
          total: numberFormat.format(rows.length)
        });
    prevBtn.disabled = page <= 0;
    nextBtn.disabled = page >= totalPages - 1;
  }

  searchEl.addEventListener('input', function () { page = 0; render(); });
  prevBtn.addEventListener('click', function () { page--; render(); });
  nextBtn.addEventListener('click', function () { page++; render(); });

  render();
})();
</script>
</body>
</html>`;
}

module.exports = { renderHtmlReport };
