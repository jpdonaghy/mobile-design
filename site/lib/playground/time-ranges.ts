import { cellIssue, type Field, type Table } from './model.ts';

export const timeBound = (field: Field) => field.type === 'time' || field.type === 'number';
type Row = Record<string, string>;

// Both the display and the overlap rules use local hours. Never interpret
// a time without a date as an instant in the browser's time zone.
export function localHour(field: Field | undefined, raw = '') {
  const value = raw.trim();
  if (!value || !field || !timeBound(field) || cellIssue(field, value)) return NaN;
  return field.type === 'number' ? Number(value) : Number(value.slice(0, 2)) + Number(value.slice(3)) / 60;
}

export function rangeIssue(fields: Field[], field: Field) {
  const pair = field.timeRange;
  if (!pair) return '';
  if (field.type !== 'text' || field.states || field.fact)
    return 'Choose a plain text field or disconnect the range in Time ranges.';
  if (pair.start === pair.end || ![pair.start, pair.end].every((id) =>
    fields.some((f) => f.id === id && timeBound(f))))
    return 'Choose different start and end fields in Time ranges.';
  return '';
}

// Keep both endpoints empty on a row without a time. A half-filled range
// or an invalid interval must never silently replace a real offered time.
export function rangeText(fields: Field[], field: Field, row: Row) {
  const pair = field.timeRange;
  const label = row[field.id]?.trim() ?? '';
  if (!pair || (!row[pair.start]?.trim() && !row[pair.end]?.trim())) return label;
  const minutes = (id: string) => 60 * localHour(fields.find((f) => f.id === id), row[id]);
  const start = minutes(pair.start), end = minutes(pair.end);
  if (!(start >= 0 && end > start && end <= 1440) ||
      [start, end].some((v) => Math.abs(v - Math.round(v)) >= 1e-8)) return null;
  const digits = (n: number) => String(n).padStart(2, '0');
  const clock = (n: number) => digits(Math.floor(Math.round(n) / 60)) + ':' + digits(Math.round(n) % 60);
  return [label, clock(start) + '–' + clock(end)].filter(Boolean).join(' · ');
}

export function editTimeRange(dialog: HTMLDialogElement, table: Table, choices: Field[], apply: () => void) {
  const form = dialog.querySelector('form')!;
  const display = form.querySelector<HTMLSelectElement>('[name=display]')!;
  const start = form.querySelector<HTMLSelectElement>('[name=start]')!;
  const end = form.querySelector<HTMLSelectElement>('[name=end]')!;
  const preview = form.querySelector('small')!;
  const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const option = (f: Field) => new Option(f.name, f.id);
  const bounds = table.fields.filter(timeBound);
  display.replaceChildren(...choices.map(option));
  display.value = (choices.find((f) => f.timeRange) ?? choices[0])!.id;
  start.replaceChildren(new Option('No time range', ''), ...bounds.map(option));
  end.replaceChildren(new Option('Choose a field', ''), ...bounds.map(option));
  const selected = () => choices.find((f) => f.id === display.value)!;
  function update() {
    end.disabled = !start.value;
    const field = { ...selected(), timeRange: start.value ? { start: start.value, end: end.value } : undefined };
    const problem = rangeIssue(table.fields, field);
    submit.disabled = !!problem;
    const sample = rangeText(table.fields, field, table.rows[0] ?? {});
    preview.textContent = problem || (sample === null ? 'Check the times on row 1.' : sample ? 'Row 1 · ' + sample : '');
  }
  function show() {
    const pair = selected().timeRange;
    start.value = pair?.start ?? '';
    end.value = pair?.end ?? '';
    update();
  }
  display.onchange = show;
  start.onchange = end.onchange = update;
  show();
  for (const close of dialog.querySelectorAll<HTMLButtonElement>('button[type=button]'))
    close.onclick = () => dialog.close();
  form.onsubmit = (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    if (start.value) selected().timeRange = { start: start.value, end: end.value };
    else delete selected().timeRange;
    dialog.close();
    apply();
  };
  dialog.showModal();
}
