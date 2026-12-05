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

// Built-in rules whose reason codes are documented with no fail outcome:
// excluding them leaves a scan's fails unchanged. A rule that documents no
// reason code is not listed.
function rulesWithoutFailOutcome() {
  return Object.keys(rules).filter((id) => rules[id] && !rules[id].includes('fail'));
}

module.exports = { documentedOutcomes, rulesWithoutFailOutcome };
