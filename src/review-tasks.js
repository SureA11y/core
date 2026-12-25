/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * Gathers the routine image and contrast questions of a result into at most
 * six tasks, so a review lists "28 images to check" once and not 28 questions.
 */

const { framesOf, omittedOf } = require('./scan-result.js');
const { questionGroups } = require('./question-groups.js');

const DESCRIBED = 'images-described';
const CONTROL = 'images-in-controls';
const OVER_ELEMENT = 'text-over-element';
const EFFECT = 'text-with-effect';

// The task each rule's reason codes go to.
const TASK_OF = {
  'img-alt-decorative': { EXCLUDED_ELEMENT_REVIEW: 'images-hidden' },
  'img-alt-quality': { TEXT_ALTERNATIVE_REVIEW: DESCRIBED, IMAGE_ONLY_CONTROL_CONTENT: CONTROL },
  'svg-text-alternative-quality': {
    TEXT_ALTERNATIVE_REVIEW: DESCRIBED,
    IMAGE_ONLY_CONTROL_CONTENT: CONTROL
  },
  'canvas-text-alternative-quality': { TEXT_ALTERNATIVE_REVIEW: DESCRIBED },
  'area-alt-quality': { TEXT_ALTERNATIVE_REVIEW: CONTROL },
  'input-image-alt-quality': { TEXT_ALTERNATIVE_REVIEW: CONTROL },
  'contrast-computable': {
    BACKGROUND_IMAGE_OR_GRADIENT: 'text-over-image',
    BACKGROUND_OVERLAP: OVER_ELEMENT,
    ANCESTOR_OPACITY: EFFECT,
    BACKGROUND_FILTER_OR_BACKDROP_FILTER: EFFECT,
    ELEMENT_OPACITY: EFFECT,
    MIX_BLEND_MODE: EFFECT,
    TEXT_SHADOW: EFFECT,
    TEXT_STROKE: EFFECT
  }
};
const TASKS = ['images-hidden', DESCRIBED, CONTROL, 'text-over-image', OVER_ELEMENT, EFFECT];

const own = (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key) ? object[key] : undefined;

// An image with a sign of a problem, such as a file name as its text, is
// worth a question of its own.
function hasSign({ data }) {
  return !!(data && data.details && data.details.altSignal);
}

function taskOf({ ruleId, reasonCode, reviewGroup, occurrences }) {
  if (reviewGroup !== 'open' || occurrences.some(hasSign)) return null;
  return own(own(TASK_OF, ruleId) || {}, reasonCode) || null;
}

// The tasks a rule's own limit, or output.maxOccurrencesPerRule, may have
// left findings out of, in some check results.
function incompleteTasks(checks) {
  const out = new Set();
  for (const check of checks) {
    const codes = check && own(TASK_OF, check.ruleId);
    if (!codes) continue;
    const details = check.data && check.data.details;
    if (!(details && details.truncated) && !omittedOf(check).total) continue;
    Object.values(codes).forEach((task) => out.add(task));
  }
  return out;
}

// What a person has to review in a result (or in every frame of a
// cross-frame result): each question that is in no task, in the result's
// order, then the tasks: [{ task, reviewGroup, questions, complete }]. Every
// group questionGroups gives is in exactly one entry.
function reviewTasks(result) {
  const incomplete = incompleteTasks(
    framesOf(result, 'reviewTasks').flatMap((f) => (f.result && f.result.checksResults) || [])
  );
  const out = [];
  const tasks = new Map(TASKS.map((task) => [task, []]));
  for (const question of questionGroups(result)) {
    const task = taskOf(question);
    if (task) tasks.get(task).push(question);
    else {
      const { reviewGroup } = question;
      out.push({ task: null, reviewGroup, questions: [question], complete: true });
    }
  }
  for (const [task, questions] of tasks) {
    if (!questions.length) continue;
    out.push({ task, reviewGroup: 'open', questions, complete: !incomplete.has(task) });
  }
  return out;
}

module.exports = { TASKS, incompleteTasks, reviewTasks, taskOf };
