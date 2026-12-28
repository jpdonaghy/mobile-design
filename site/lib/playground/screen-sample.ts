import type { Layer } from './catalog.ts';
import type { Design } from './model.ts';
import { screenSample } from './points.ts';
import type { Domain, Simulation } from './provenance.ts';

export function sampleInspector(root: HTMLElement, change: (next: Design) => void) {
  const details = root.querySelector<HTMLDetailsElement>('[data-screen-sample]')!;
  const point = details.querySelector<HTMLSelectElement>('[data-sample-point]')!;
  const person = details.querySelector<HTMLSelectElement>('[data-sample-person]')!;
  const summary = details.querySelector('summary span')!;
  const note = details.querySelector('small')!;
  let design: Design, page: Layer, provider: Domain | undefined;
  let snapshot: Simulation | undefined;
  let problem = '';

  function update(pointId: string, actor?: string) {
    const layers = design.layers.map((layer) => {
      if (layer !== page) return layer;
      const next = { ...layer };
      if (pointId && actor) {
        next.samplePoint = pointId;
        next.samplePerson = actor;
      } else {
        delete next.samplePoint;
        delete next.samplePerson;
      }
      return next;
    });
    change({ ...design, layers });
  }
  point.onchange = () => {
    const start = design.points?.find((p) => p.id === point.value)?.start;
    const current = provider?.participants.find((p) => p.id === page.samplePerson);
    update(point.value, current?.id ?? start?.person);
  };
  person.onchange = () => update(point.value, person.value);

  return {
    reveal() {
      details.open = true;
      point.focus();
    },
    display(next: Design, screen: Layer, domain: Domain | undefined, editing: boolean) {
      const enabled = editing && ['board', 'sheet', 'full-page'].includes(screen.type);
      const available = domain?.open && next.points?.some((p) => p.conditions);
      if (page?.id !== screen.id) details.open = false;
      details.hidden =
        !enabled || (!screen.samplePoint && (!available || (screen.id !== next.selected && !details.open)));
      // Selecting a different layer, changing zoom and resizing the device
      // all reuse one read-only snapshot. An edit or point replacement replays it.
      const reuse =
        design?.layers === next.layers &&
        design.tables === next.tables &&
        design.points === next.points &&
        provider === domain &&
        page === screen;
      design = next;
      page = screen;
      provider = domain;
      if (!enabled) {
        snapshot = undefined;
        return;
      }
      if (reuse && (snapshot || !page.samplePoint || problem)) return snapshot;
      problem = '';
      snapshot = undefined;
      if (!available && !page.samplePoint) return;
      if (page.samplePoint) {
        try {
          snapshot = screenSample(design, domain, page);
        } catch (error) {
          problem = error instanceof Error ? error.message : 'Sample unavailable.';
        }
      }
      const points = design.points?.filter((p) => p.conditions) ?? [];
      const actors = domain?.participants ?? [];
      const saved = points.find((p) => p.id === page.samplePoint);
      const actor = actors.find((a) => a.id === page.samplePerson);
      point.replaceChildren(new Option('Table rows', ''), ...points.map((p) => new Option(p.name, p.id)));
      if (!saved && page.samplePoint) point.add(new Option('Unavailable point', String(page.samplePoint)));
      point.value = String(page.samplePoint ?? '');
      person.replaceChildren(...actors.map((p) => new Option(p.name, p.id)));
      person.parentElement!.hidden = !saved;
      if (saved && !actor) person.add(new Option('Unavailable participant', String(page.samplePerson)));
      person.value = String(page.samplePerson ?? '');
      details.toggleAttribute('data-error', !!problem);
      const row = snapshot?.sampleRecord;
      const label = snapshot?.actor ?? 'Table rows';
      summary.textContent = problem ? 'Check sample' : row ? label + ' · Row ' + (row.index + 1) : label;
      details.querySelector('summary')!.title = saved?.name ?? 'Use a saved review point on this screen';
      note.textContent = problem
        ? problem + ' Showing table rows.'
        : row
          ? 'Showing the record saved with this point. Choose Table rows to use the authored row.'
          : snapshot
            ? [snapshot.status, 'This screen only'].filter(Boolean).join(' · ')
            : 'Choose a review point to fill this screen. Preview starts separately.';
      return snapshot;
    },
  };
}
