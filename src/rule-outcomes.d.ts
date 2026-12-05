// Types for @surea11y/core/rule-outcomes: the outcomes built-in rules are
// documented with.

export type RuleOutcome = 'fail' | 'cantTell' | 'pass' | 'notApplicable';

/** A copy of the outcomes a built-in rule's reason codes are documented with; null for a rule that documents none or isn't built in. */
export function documentedOutcomes(ruleId: string): RuleOutcome[] | null;

/**
 * Built-in rules documented with no fail outcome, less those the scan's packs and custom rules change
 * (an override, a custom rule with the id, a pack's standard that can make the rule fail). Pass the
 * scan's engine options; excluding the list then leaves that scan's fails unchanged.
 */
export function rulesWithoutFailOutcome(engineOptions?: {
  packs?: readonly unknown[];
  customRules?: readonly unknown[];
}): string[];
