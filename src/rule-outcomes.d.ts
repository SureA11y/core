// Types for @surea11y/core/rule-outcomes: the outcomes built-in rules are
// documented with.

export type RuleOutcome = 'fail' | 'cantTell' | 'pass' | 'notApplicable';

/** A copy of the outcomes a built-in rule's reason codes are documented with; null for a rule that documents none or isn't built in. */
export function documentedOutcomes(ruleId: string): RuleOutcome[] | null;

/** Built-in rules documented with no fail outcome. Excluding them leaves a scan's fails unchanged. */
export function rulesWithoutFailOutcome(): string[];
