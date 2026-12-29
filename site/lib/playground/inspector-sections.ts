import { components, type Layer } from './catalog.ts';

// Read the Inspector's scoped choices, never stored IDs or sample row values.
function describe(section: HTMLDetailsElement, fields: HTMLElement[], item: Layer) {
  const values: string[] = [];
  const props = components[item.type]!.props;
  for (const field of fields) {
    const key = field.dataset.prop!;
    const prop = props.find((p) => p.key === key)!;
    const value = item[key];
    if (value === '' || value == null || (value === prop.initial && key !== 'label')) continue;
    const label = prop.binding
      ? field.querySelector('select')?.selectedOptions[0]?.text
      : (prop.choices?.[String(value)] ??
        (typeof value === 'boolean' ? prop.name + (value ? ' on' : ' off') : String(value)));
    if (label) values.push(label);
  }
  const name = section.dataset.section!;
  if (values.length) return [...new Set(values)].join(' · ');
  if (name === 'Visibility') return 'Always';
  const first = props.find((p) => p.key === fields[0]!.dataset.prop);
  if (!first) return '';
  if (typeof first.initial === 'boolean') return first.name + (first.initial ? ' on' : ' off');
  return first.choices?.[String(first.initial)] ?? first.placeholder ?? first.name;
}

export function inspectorSections(root: HTMLElement, signal: AbortSignal) {
  const bar = root.querySelector<HTMLElement>('[data-sections]')!;
  const action = bar.querySelector('button')!;
  const count = bar.querySelector('span')!;
  let groups: HTMLDetailsElement[] = [];
  let expandAll: boolean | undefined;
  const sync = () => {
    action.textContent = groups.every((section) => section.open) ? 'Collapse all' : 'Expand all';
  };
  bar.parentElement!.addEventListener(
    'toggle',
    (e) => {
      if (groups.includes(e.target as HTMLDetailsElement)) sync();
    },
    { capture: true, signal },
  );
  action.onclick = () => {
    expandAll = !groups.every((section) => section.open);
    for (const section of groups) section.open = expandAll;
    sync();
  };
  return (form: HTMLElement, item: Layer, changed: boolean) => {
    const visible = Array.from(form.querySelectorAll<HTMLDetailsElement>('details'))
      .map((section) => ({
        section,
        fields: Array.from(section.querySelectorAll<HTMLElement>('[data-prop]:not([hidden])')),
      }))
      .filter(({ fields }) => fields.length);
    const size = visible.reduce((n, group) => n + group.fields.length, 0);
    const dense = visible.length >= 3 && size >= 8;
    bar.hidden = !dense;
    count.textContent = size + ' settings';
    groups = visible.map(({ section }) => section);
    for (const { section, fields } of visible) {
      const summary = section.querySelector('summary')!;
      const detail = summary.querySelector('small')!;
      const issues = fields.filter((field) => field.hasAttribute('data-concern')).length;
      const text = issues ? (issues === 1 ? '1 issue' : issues + ' issues') : describe(section, fields, item);
      if (detail.textContent !== text) detail.textContent = text;
      detail.title = text;
      section.toggleAttribute('data-issues', !!issues);
      // On first selection expose the name without making the designer search
      // for it. Respect explicit disclosure choices and keep focus through edits.
      if (changed) section.open = !dense || !!issues ||
        (expandAll ?? fields.some(field => field.dataset.prop === 'label'));
    }
    sync();
  };
}
