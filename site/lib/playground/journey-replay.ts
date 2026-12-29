import { mismatch, type Checkpoint } from './journey-contract.ts';

// The action list can change on a wider layout, for example when a list
// stays visible next to the detail. Keep the difference. Only advance
// when every other observation, including all committed changes, agrees.
export function journeyReplay(steps: Checkpoint[]) {
  let index = 0;
  let stopped = false;
  let differences = 0;
  return {
    get step() { return Math.min(index + 1, steps.length); },
    observe(actual: Checkpoint | null) {
      if (actual === null) {
        stopped = false;
        index = differences = 0;
      }
      const expected = steps[index];
      if (stopped || !expected) return;
      const previous = steps[index - 1];
      const issue = actual && mismatch(expected, actual);
      const number = index + 1;
      if (issue) {
        differences++;
        stopped = issue !== 'available actions';
      }
      if (actual && !stopped) index++;
      const status = stopped ? 'Replay stopped at step ' + number :
        index < steps.length ? 'Step ' + (index + 1) + ' of ' + steps.length :
        differences ? index + ' steps checked · ' + differences + (differences === 1 ? ' difference' : ' differences') :
        'All ' + index + ' steps matched';
      return { number, status, issue, expected, previous, next: steps[index], stopped };
    },
  };
}
