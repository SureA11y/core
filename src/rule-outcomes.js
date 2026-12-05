'use strict';

// The outcomes each built-in rule's reason codes are documented with
// (src/rule-outcomes.json, generated from the rules' @reason-codes).
const { rules } = require('./rule-outcomes.json');

// A copy of the documented outcomes, or null for a rule that documents none
// or isn't built in.
function documentedOutcomes(ruleId) {
  const list = Object.prototype.hasOwnProperty.call(rules, ruleId) ? rules[ruleId] : null;
  return list ? list.slice() : null;
}

const actOf = (a) => (a && typeof a === 'object' ? a.act : a);

// Ids the scan's packs and custom rules replace, and rules a pack's standard
// can make fail by their findings: their documented outcomes don't hold there.
function idsChangedBy(engineOptions) {
  const ids = new Set();
  const add = (id) => typeof id === 'string' && ids.add(id.toLowerCase());
  const opts = engineOptions && typeof engineOptions === 'object' ? engineOptions : {};
  for (const rule of Array.isArray(opts.customRules) ? opts.customRules : []) add(rule && rule.id);
  for (const pack of Array.isArray(opts.packs) ? opts.packs : []) {
    if (!pack || typeof pack !== 'object') continue;
    for (const id of Array.isArray(pack.overrides) ? pack.overrides : []) add(id);
    const standard = pack.standard;
    const rollups =
      standard && typeof standard.composites === 'function' ? standard.composites() || [] : [];
    for (const rollup of rollups) {
      const contributions = (rollup && rollup.meta && rollup.meta.contributions) || {};
      for (const [ruleId, c] of Object.entries(contributions)) {
        const acts = [
          actOf(c && c.default),
          ...Object.values((c && c.codes) || {}).map(actOf),
          ...((c && c.findings) || []).map((f) => actOf(f && f.act))
        ];
        if (acts.includes('fail')) add(ruleId);
      }
    }
  }
  return ids;
}

// Built-in rules whose reason codes are documented with no fail outcome, less
// those the scan's packs and custom rules change: excluding them leaves that
// scan's fails unchanged. A rule that documents no reason code is not listed.
function rulesWithoutFailOutcome(engineOptions) {
  const changed = idsChangedBy(engineOptions);
  return Object.keys(rules).filter(
    (id) => rules[id] && !rules[id].includes('fail') && !changed.has(id)
  );
}

module.exports = { documentedOutcomes, rulesWithoutFailOutcome };
