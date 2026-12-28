// Guidance is a projection of the current screen. There are no placeholder
// layers, separate drafts or guide-specific component types in a design.
import { components, layer, type Layer } from './catalog.ts';
import { canInsert, screenLimit, screenSize, type Design, type Entry } from './model.ts';

export const places = [
  { id: 'top', label: 'Top bar', type: 'top-nav' },
  { id: 'rail', label: 'Pinned rail', type: 'sequence-rail' },
  { id: 'switch', label: 'View switch', type: 'segments' },
  { id: 'content', label: 'Content', type: '' },
  { id: 'fab', label: 'Floating button', type: 'fab' },
  { id: 'nav', label: 'Navigation', type: 'nav-pill' },
] as const;

function placeOf(item: Layer) {
  if (item.type === 'action-stack') return 'fab';
  if (item.type === 'sequence-rail' && !item.pin) return 'content';
  return places.find((p) => p.type === item.type)?.id ?? 'content';
}
export const bodyPart = (item: Layer) => placeOf(item) === 'content';

// The guide proposes an insertion point without ever sorting the user's
// other layers. The renderer itself owns the fixed top, rail, FAB and bar.
export function screenIndex(page: Layer, part: Layer) {
  const rank = (n: Layer) => places.findIndex((p) => p.id === placeOf(n));
  const children = page.children!;
  const position = rank(part);
  const last = children.findLastIndex((n) => rank(n) <= position);
  if (placeOf(part) === 'switch') {
    const firstBody = children.findIndex(bodyPart);
    if (firstBody >= 0) return Math.min(last + 1, firstBody);
  }
  return last + 1;
}

export function screenGuide(design: Design, screen: Entry) {
  const children = screen.item.children!;
  const room = screenSize(screen) < screenLimit;
  return places.map(({ id, label, type }, i) => {
    const members = children.filter((n) => placeOf(n) === id);
    const existing = members[0];
    // An existing inline rail can be pinned in place, retaining all bindings.
    const inline = id === 'rail' && !existing && children.find((n) => n.type === type);
    const part = type ? layer(type, 'candidate', id === 'rail' ? { pin: true } : {}) : undefined;
    const disabled = !inline && (part ? !existing && !canInsert(design, screen, part) : !room);
    const name = existing && components[existing.type]!.name;
    const detail = !part
      ? (members.length ? members.length + ' added' : 'Add content')
      : inline ? 'Pin existing rail' : name ?? components[type]!.name;
    return { id, number: i + 1, label, detail, disabled, existing, inline, part, members };
  });
}
