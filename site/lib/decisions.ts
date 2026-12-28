// Board and Decide count the same decisions, including the custom dot picker.
import type { Decision } from '../decide/types.ts';
import { DOT_DECISION } from './dot-pick.ts';

const files = import.meta.glob<{ default: { decisions?: Decision[] } }>('../../specs/decisions.json', { eager: true });
const all = Object.values(files)[0]?.default.decisions ?? [];

// Only Decide imports the card templates and their styles. Board needs just the names.
const renders = import.meta.glob('../decide/*.astro', { query: '?raw', import: 'default' });

const drawable = all.filter((d) => (d.status === 'open' || d.status === 'decided') && (d.options?.length ?? 0) > 0);
// One decision is composed, not chosen from renders: the dots' colours. It has a card of its
// own kind, first on the page, for as long as it is in the record.
export const dots = drawable.find((d) => d.id === DOT_DECISION);
export const dotOrder = dots ? all.indexOf(dots) : -1;
const shaped = drawable.filter((d) => d !== dots);
const batchOf = (d: Decision): number => d.batch ?? 0;
const pickOf = (d: Decision): string | null =>
  d.status === 'decided' && d.options?.some((o) => o.id === d.pick) ? (d.pick ?? null) : null;

// A batch is drawn while anything in it is open, and the newest batch always is, so what was
// just picked stays where it was picked.
const live = new Set([...shaped.filter((d) => d.status === 'open').map(batchOf), Math.max(0, ...shaped.map(batchOf))]);
export const queue = shaped
  .filter((d) => live.has(batchOf(d)) && `../decide/${d.id}.astro` in renders)
  .sort((a, b) => batchOf(a) - batchOf(b))
  .map((d) => ({
    d,
    options: d.options ?? [],
    number: String(shaped.filter((e) => batchOf(e) === batchOf(d)).indexOf(d) + 1).padStart(2, '0'),
    pick: pickOf(d),
    order: all.indexOf(d),
  }));
export const open = queue.filter((c) => !c.pick).length + (dots?.status === 'open' ? 1 : 0);
export const settled = all.flatMap((d, order) => {
  const pick = pickOf(d);
  const option = d.options?.find((o) => o.id === pick);
  return option && d.decided ? [{ id: d.id, order, topic: d.topic ?? d.id, label: option.label, decided: d.decided }] : [];
});
