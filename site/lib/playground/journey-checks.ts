import { deserialize, type Document } from './document.ts';
import { button, control, node } from './review-builder.ts';
import { expectationChoices, expectationLimit, expectationReport, validBoundary } from './journey-expectations.ts';
import type { Expectation } from './journey-contract.ts';

// Recorded findings stay fixed. A replay gets a separate report, always
// starting with an empty set of observations.
export function showChecks(title: string, report: ReturnType<typeof expectationReport>, remove?: (i: number) => void) {
  const panel = node('section', '', 'dr-expectations');
  const { findings, untested } = report;
  const rows = node('div', '', 'dr-results');
  if (!findings.length) rows.append(node('small', 'No expectations set.'));
  findings.forEach(({ state, label, observed, step }, i) => {
    const row = node('div');
    row.dataset.result = state;
    row.append(node('strong', state + (step ? ' · Step ' + step : '')), node('small', label));
    if (observed && state === 'Failed') row.append(node('small', 'Observed · ' + observed));
    if (remove) row.append(button('Remove', () => remove(i)));
    rows.append(row);
  });
  for (const gap of untested) rows.append(node('small', 'Untested boundary · ' + gap));
  panel.append(node('strong', title), rows);
  return panel;
}

// The editor only offers named results and numeric fields from the pinned
// design. It cannot read, copy or modify the checkpoint it will evaluate.
export function planEditor(doc: Document, plan: Expectation[], frame: HTMLElement, refresh: () => void) {
  const actions = expectationChoices(deserialize(doc).design);
  const element = node('div', '', 'dr-plan');
  const add = button('Add expectation', open);
  element.append(add);
  function open() {
    const form = node('form');
    const action = control(form, 'Action to check', node('select'));
    const result = control(form, 'Expected result', node('select'));
    const at = control(form, 'Check at', node('select'));
    const value = control(form, 'Boundary value', node('input'));
    value.inputMode = 'decimal';
    action.required = result.required = true;
    action.add(new Option('Choose action…', ''));
    for (const a of actions) action.add(new Option(a.label, a.action));
    const selected = () => actions.find(a => a.action === action.value);
    const showValue = () => {
      value.parentElement!.hidden = !at.value;
      value.required = !!at.value;
      value.value = '';
      value.setCustomValidity('');
    };
    value.oninput = () => value.setCustomValidity('');
    at.onchange = showValue;
    action.onchange = () => {
      const current = selected();
      result.replaceChildren(new Option('Choose result…', ''));
      current?.results.forEach((r, i) => result.add(new Option(r.label, String(i))));
      result.disabled = !current;
      at.replaceChildren(new Option('Any value', ''));
      for (const field of current?.numbers ?? []) at.add(new Option(field.name, field.id));
      at.parentElement!.hidden = !current?.numbers.length;
      showValue();
    };
    action.dispatchEvent(new Event('change'));
    const keep = node('button', 'Keep expectation', 'dr-primary');
    keep.type = 'submit';
    const bar = node('div', '', 'dr-bar');
    function close() {
      frame.inert = false;
      form.remove();
      add.hidden = false;
      add.focus();
    }
    bar.append(keep, button('Cancel', close));
    form.append(node('small', 'Checks use the next matching attempt. Exact values take priority.'), bar);
    form.onsubmit = event => {
      event.preventDefault();
      const current = selected();
      const expected = current?.results[Number(result.value)]?.spec;
      if (!current || !expected || !result.value) return;
      const entry: Expectation = { action: action.value, ...expected };
      if (at.value) {
        const field = current.numbers.find(f => f.id === at.value)!;
        if (!validBoundary(field, value.value.trim())) {
          value.setCustomValidity(field.money ? 'Use a dollar amount with up to two decimal places.' : 'Enter a number.');
          value.reportValidity();
          return;
        }
        entry.at = { field: at.value, value: value.value.trim() };
      }
      plan.push(entry);
      close();
      refresh();
    };
    frame.inert = true;
    add.hidden = true;
    element.append(form);
    action.focus();
  }
  return {
    element,
    update(started: boolean) {
      if (started && frame.inert) {
        frame.inert = false;
        element.replaceChildren(add);
        add.hidden = false;
      }
      element.hidden = started || !actions.length || plan.length >= expectationLimit;
    },
  };
}
