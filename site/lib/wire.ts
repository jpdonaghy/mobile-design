/**
 * Draws a feature design's screen (features/kit.ts) on a phone: a wire, in the system's own
 * tokens, 360 by 720 like every phone in the gallery. It remembers what each drawn piece said
 * about itself (its binding, its rules, its requirements), so a page can ask (`saysOf`), and it
 * can pin a number on every piece a rule lets show (`pinsOf`), for a page to call out.
 *
 * A wire is a sketch of a flow, sized and set as the system's specs say its components are. It
 * is not a render of them, and the styles say so: styles/wire.css.
 */
import type { Bit, Day, Layer, Piece, Says, Screen, Tone } from '../../features/kit.ts';

type AnyPiece = Piece<unknown, unknown>;
type AnyBit = Bit<unknown, unknown>;
type AnySays = Says<unknown, unknown>;

/** What a page tells the wire about a binding, so pieces can be marked by how they stand. */
export interface WireOptions {
  /** `mapped`, `derived`, `gap`, `none`: written on each bound piece as `data-standing`. */
  standing?: (bind: unknown) => string;
  /** Nothing on it answers: a picture for a storyboard. */
  still?: boolean;
  /** Number every piece a rule lets show. Given a rule, says which family it is of, for the pin's colour. */
  pins?: (rule: string) => string;
}

/** A numbered piece, and the rules that let it show. */
export interface Pin {
  n: number;
  gate: readonly string[];
}

const told = new WeakMap<Element, AnySays>();
const pinned = new WeakMap<Element, Pin[]>();

/** What the piece under an element said about itself: its own, or the nearest around it. */
export function saysOf(target: Element | null, within: Element): { el: Element; says: AnySays } | null {
  for (let el = target; el && within.contains(el); el = el.parentElement) {
    if (el.classList.contains('w-pin')) continue;
    const says = told.get(el);
    if (says && (says.bind !== undefined || says.gate || says.fr || says.why)) return { el, says };
  }
  return null;
}

/** The pins on a drawn wire, in the order they stand. */
export const pinsOf = (wire: Element): readonly Pin[] => pinned.get(wire) ?? [];

const ICON: Record<string, string> = {
  go: 'M6 3.5 10.5 8 6 12.5',
  back: 'M10 3.5 5.5 8 10 12.5',
  down: 'M3.5 6 8 10.5 12.5 6',
  close: 'M4 4l8 8M12 4l-8 8',
  remove: 'M4 4l8 8M12 4l-8 8',
  add: 'M8 3v10M3 8h10',
  check: 'M3.5 8.5 6.5 11.5 12.5 4.5',
  search: 'M7 2.75a4.25 4.25 0 1 0 0 8.5 4.25 4.25 0 0 0 0-8.5zM10.25 10.25 13.25 13.25',
  swap: 'M2.75 5.5h10M10.25 3l2.5 2.5-2.5 2.5M13.25 10.5h-10M5.75 8l-2.5 2.5 2.5 2.5',
  cover: 'M8 2.5a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5zM3.5 13.25c.4-2.4 2.2-3.75 4.5-3.75s4.1 1.35 4.5 3.75',
  info: 'M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM8 7.25v3.5M8 5.1v.05',
  positive: 'M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM5.25 8.25l2 2 3.5-4.25',
  warning: 'M8 2.25 14.25 13H1.75zM8 6.5v3M8 11.1v.05',
  negative: 'M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2',
  neutral: 'M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM8 7.25v3.5M8 5.1v.05',
  bell: 'M4 11.25V7.5a4 4 0 0 1 8 0v3.75l1.25 1.25H2.75zM6.75 13.75a1.3 1.3 0 0 0 2.5 0',
  // Quick links.
  incoming: 'M8 2.25v5.5M5.75 5.5 8 7.75l2.25-2.25M2.5 9.25h3.25l.75 1.5h3l.75-1.5h3.25v3.5h-11z',
  past: 'M2.5 3.5h11v3h-11zM3.5 6.5v6h9v-6M6.5 9.25h3',
  pending: 'M4.5 2.5h7M4.5 13.5h7M5.5 2.5c0 3 2.5 3.4 2.5 5.5s-2.5 2.5-2.5 5.5M10.5 2.5c0 3-2.5 3.4-2.5 5.5s2.5 2.5 2.5 5.5',
  // The top nav's tools.
  filter: 'M2.5 4.5h11M4.5 8h7M6.5 11.5h3',
  // The two slider mixer, horizontal: a page's own preferences, in the top nav's place before the rule.
  preferences: 'M2.5 5h6.25M12.75 5h.75M10.75 3.25a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5zM2.5 11h.75M7.25 11h6.25M5.25 9.25a1.75 1.75 0 1 0 0 3.5a1.75 1.75 0 1 0 0-3.5z',
  todo: 'M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM5.25 8.25l2 2 3.5-4.25',
  assistant: 'M8 1.75 9.5 6.5 14.25 8 9.5 9.5 8 14.25 6.5 9.5 1.75 8 6.5 6.5z',
  // The nav pill's places, and the button before them.
  grid: 'M2.75 2.75h4v4h-4zM9.25 2.75h4v4h-4zM2.75 9.25h4v4h-4zM9.25 9.25h4v4h-4z',
  home: 'M2.75 7.25 8 2.75l5.25 4.5v6h-3.5v-3.5h-3.5v3.5h-3.5z',
  pay: 'M2.25 4.25h9.5v6h-9.5zM7 6.15a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM4.25 12.25h9.5v-6',
  savings: 'M3 8.2c0-2 1.9-3.5 4.6-3.5 1 0 1.9.2 2.6.6l1.6-.9v1.9c.5.5.9 1.1 1 1.8h.9v2h-1.2c-.3.5-.7.9-1.2 1.2v1.2H9.6v-.7H6.4v.7H4.7v-1.4C3.6 10.5 3 9.4 3 8.2zM10.6 7.6v.05',
  clock: 'M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM8 4.5V8l2.25 1.75',
  team: 'M8 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM3.4 5.2a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3zM12.6 5.2a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3zM4.75 12.25c.3-2 1.5-3.25 3.25-3.25s2.95 1.25 3.25 3.25zM1.25 11.5c.2-1.3.95-2.2 2.15-2.2M14.75 11.5c-.2-1.3-.95-2.2-2.15-2.2',
};

/** The current place in the nav pill is drawn solid: its outline filled, and what is inside it cut out. */
const SOLID: Record<string, [shape: string, cut: string]> = {
  clock: ['M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5z', 'M8 4.5V8l2.25 1.75'],
};

/** The app's main places, in the nav pill's order. A wire stands on Time: the Schedule is there. */
const PLACES: readonly [name: string, icon: string][] = [
  ['Home', 'home'],
  ['Pay', 'pay'],
  ['Savings', 'savings'],
  ['Time', 'clock'],
  ['Team', 'team'],
];
const HERE = 'Time';

function icon(name: string, cls = 'w-icon'): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(stroke(ICON[name] ?? ''));
  return svg;
}

function stroke(d: string, cls?: string): SVGElement {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  if (cls) path.setAttribute('class', cls);
  return path;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const HUES = ['indigo', 'violet', 'blue-teal', 'berry', 'rose', 'gold', 'slate'] as const;

/** An avatar's colour, from its two letters, as the system picks it: people with the same initials share one. */
function hueOf(initials: string): string {
  let hash = 0;
  for (const letter of initials.toUpperCase()) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) | 0;
  return HUES[Math.abs(hash) % HUES.length]!;
}

function face(initials: string, cls = 'w-face'): HTMLElement {
  const node = el('span', cls, initials);
  const hue = hueOf(initials);
  node.style.setProperty('--w-face-fill', `var(--aura-avatar-${hue}-fill)`);
  node.style.setProperty('--w-face-ink', `var(--aura-avatar-${hue}-ink)`);
  return node;
}

export function drawScreen(screen: Screen<unknown, unknown>, options: WireOptions = {}): HTMLElement {
  const pins: Pin[] = [];
  const numbers = new Map<string, number>();

  const mark = <T extends Element>(node: T, says: AnySays | undefined): T => {
    if (!says) return node;
    told.set(node, says);
    if (says.bind !== undefined) node.setAttribute('data-standing', options.standing?.(says.bind) ?? 'none');
    else if (says.gate || says.fr || says.why) node.setAttribute('data-standing', 'said');
    if (says.gate?.length) {
      const gate = says.gate.map(String);
      node.setAttribute('data-gate', gate.join(' '));
      if (options.pins) {
        const key = gate.join(' ');
        let n = numbers.get(key);
        if (!n) {
          n = numbers.size + 1;
          numbers.set(key, n);
          pins.push({ n, gate });
        }
        const families = new Set(gate.map(options.pins));
        const pin = el('span', `w-pin w-pin--${families.size > 1 ? 'both' : [...families][0]}`, String(n));
        pin.setAttribute('data-pin', String(n));
        pin.setAttribute('aria-hidden', 'true');
        node.classList.add('w-pinned');
        node.append(pin);
      }
    }
    return node;
  };
  const press = (node: HTMLElement, act: (() => void) | undefined) => {
    if (act && !options.still) node.addEventListener('click', act);
  };
  const bit = (b: AnyBit | undefined, cls: string): HTMLElement | null => {
    if (b === undefined) return null;
    const node = el('span', cls, typeof b === 'string' ? b : b.text);
    return typeof b === 'string' ? node : mark(node, b);
  };
  const badge = (text: string, tone: Tone = 'neutral', dot = false): HTMLElement => {
    const node = el('span', `w-badge w-badge--${tone}`);
    if (dot) node.append(el('span', 'w-badge__dot'));
    node.append(text);
    return node;
  };
  const button = (tag: 'button', cls: string): HTMLButtonElement => {
    const node = el(tag, cls);
    node.type = 'button';
    if (options.still) node.tabIndex = -1;
    return node;
  };

  const day = (d: Day): HTMLElement => {
    const live = !!d.act && !d.dead;
    const cell = live ? button('button', 'w-day') : el('span', 'w-day');
    const state = d.on ? 'on' : d.change ?? (d.has ? 'has' : 'plain');
    cell.classList.add(`w-day--${state}`);
    if (d.dead) cell.classList.add('w-day--dead');
    if (d.today) cell.classList.add('w-day--today');
    const shape = el('span', 'w-day__shape', String(d.day));
    // A shift on the day is a short bar under its number: whole when it is worked, an outline
    // when it would be given up.
    if (d.has || d.change) shape.append(el('span', `w-day__tick${d.change === 'lose' ? ' w-day__tick--lose' : ''}`));
    if (d.count && !d.on) shape.append(el('span', 'w-day__dot'));
    cell.append(shape);
    if (d.change === 'gain' && !d.on) cell.append(el('span', 'w-day__sign w-day__sign--gain', '+'));
    if (d.change === 'lose' && !d.on) cell.append(el('span', 'w-day__sign w-day__sign--lose', '\u2212'));
    if (live) press(cell, d.act);
    return cell;
  };

  const piece = (p: AnyPiece): HTMLElement => {
    switch (p.t) {
      case 'text': {
        const node = el('p', `w-text w-text--${p.look ?? 'body'}`, p.text);
        if (p.must) node.append(el('span', 'w-field__must', '*'));
        return mark(node, p);
      }
      case 'badge':
        return mark(badge(p.text, p.tone), p);
      case 'note': {
        const node = el('div', `w-note w-note--${p.tone}${p.inline ? ' w-note--inline' : ''}`);
        node.append(icon(p.tone, 'w-icon w-note__icon'));
        const words = el('div', 'w-note__words');
        if (p.title) words.append(el('strong', 'w-note__title', p.title));
        words.append(el('p', `w-note__text${p.title ? '' : ' w-note__text--alone'}`, p.text));
        node.append(words);
        return mark(node, p);
      }
      case 'row': {
        const dated = !!p.lead && 'date' in p.lead;
        const node = p.act ? button('button', 'w-row w-row--press') : el('div', 'w-row');
        if (dated) node.classList.add('w-row--day');
        if (p.off) node.classList.add('w-row--off');
        if (p.quiet) node.classList.add('w-row--quiet');
        if (p.keep) node.setAttribute('data-keep', '');
        if (p.mark === 'on' || p.mark === 'off') {
          const box = el('span', `w-check${p.mark === 'on' ? ' w-check--on' : ''}`);
          if (p.mark === 'on') box.append(icon('check'));
          node.append(box);
        }
        if (p.lead && 'date' in p.lead) {
          // A day of December; 0 and below run back into November.
          const lead = el('span', `w-date${p.lead.time && p.lead.time !== 'past' ? ` w-date--${p.lead.time}` : ''}${p.lead.again ? ' w-date--again' : ''}`);
          lead.append(el('span', 'w-date__dow', DOW[(p.lead.date + 1) % 7]), el('span', 'w-date__day', String(p.lead.date >= 1 ? p.lead.date : 30 + p.lead.date)));
          if (p.lead.time === 'future') {
            // A day to come: a dashed line inside the block's edge, two thick, four on and four off.
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'w-date__outline');
            svg.setAttribute('aria-hidden', 'true');
            svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'rect'));
            lead.append(svg);
          }
          if (p.lead.again) {
            lead.setAttribute('aria-hidden', 'true');
            node.classList.add('w-row--again');
          }
          node.append(lead);
        } else if (p.lead && 'initials' in p.lead) {
          node.append(face(p.lead.initials));
        } else if (p.lead) {
          const tile = el('span', 'w-tile');
          tile.append(icon(p.lead.icon));
          node.append(tile);
        }
        const rest = el('span', 'w-row__rest');
        const main = el('span', 'w-row__main');
        const head = el('span', 'w-row__head');
        const title = bit(p.title, 'w-row__title');
        if (title) head.append(title);
        if (p.badge) head.append(mark(badge(p.badge.text, p.badge.tone), p.badge));
        main.append(head);
        const sub = bit(p.sub, 'w-row__sub');
        if (sub) main.append(sub);
        for (const more of Array.isArray(p.more) ? p.more : [p.more]) {
          const line = bit(more as AnyBit | undefined, 'w-row__more');
          if (line) main.append(line);
        }
        // Three lines or more: what leads the row stands by the first of them.
        if (main.childElementCount > 2) node.classList.add('w-row--tall');
        rest.append(main);
        const end = bit(p.end, 'w-row__end');
        if (end) rest.append(end);
        if (p.mark && p.mark !== 'on' && p.mark !== 'off') rest.append(icon(p.mark, `w-icon w-row__mark w-row__mark--${p.mark}`));
        node.append(rest);
        if (!p.off) press(node, p.act);
        return mark(node, p);
      }
      case 'pair': {
        const node = el('div', `w-pair${p.line ? ' w-pair--line' : ''}`);
        node.append(el('span', 'w-pair__term', p.term));
        const value = bit(p.value, 'w-pair__value');
        if (value) node.append(value);
        return mark(node, p);
      }
      case 'steps': {
        const node = el('ol', 'w-steps');
        p.steps.forEach((step, i) => {
          const item = el('li', 'w-step');
          item.append(el('span', 'w-step__node', String(i + 1)));
          const words = el('span', 'w-step__words');
          words.append(el('span', 'w-step__name', step.label));
          if (step.status) words.append(el('span', 'w-step__status', step.status));
          item.append(words);
          node.append(item);
        });
        return mark(node, p);
      }
      case 'days': {
        const node = el('div', 'w-days');
        const band = el('div', 'w-days__band');
        for (const letter of p.band ?? DOW.map((name) => name[0]!)) band.append(el('span', 'w-days__dow', letter));
        node.append(band);
        for (const week of p.weeks) {
          const line = el('div', 'w-days__week');
          line.append(...week.map(day));
          node.append(line);
        }
        if (p.key?.length) {
          const key = el('div', 'w-days__key');
          for (const entry of p.key) {
            const one = el('span', 'w-days__entry');
            one.append(el('span', `w-days__swatch w-days__swatch--${entry.mark}`), entry.text);
            key.append(one);
          }
          node.append(key);
        }
        return mark(node, p);
      }
      case 'figures': {
        const node = el('div', `w-figures${p.stack ? ' w-figures--stack' : ''}`);
        for (const item of p.items) {
          const tile = el('div', 'w-figure');
          tile.append(el('span', 'w-figure__label', item.label));
          const value = bit(item.value, 'w-figure__value');
          if (value) tile.append(value);
          if (item.sub) tile.append(el('span', 'w-figure__sub', item.sub));
          node.append(tile);
        }
        return mark(node, p);
      }
      case 'track': {
        const node = el('div', `w-track${p.over ? ` w-track--${p.over}` : ''}`);
        if (!p.over) node.append(el('span', 'w-track__place', `Step ${p.at} of ${p.of}`));
        node.append(el('strong', 'w-track__name', p.name));
        const line = el('div', 'w-track__line');
        for (let i = 1; i <= p.of; i++) {
          const state = p.over === 'done' || i < p.at ? 'done' : i === p.at ? (p.over === 'stopped' ? 'stopped' : 'now') : 'next';
          line.append(el('span', `w-track__part w-track__part--${state}`));
        }
        node.append(line);
        return mark(node, p);
      }
      case 'quote': {
        const node = el('div', 'w-quote');
        node.append(face(p.initials, 'w-face w-face--small'));
        const words = el('div', 'w-quote__words');
        words.append(el('span', 'w-quote__name', p.name));
        const text = bit(p.text, 'w-quote__text');
        if (text) words.append(text);
        node.append(words);
        return mark(node, p);
      }
      case 'field': {
        const node = el('label', `w-field w-field--${p.kind ?? 'text'}`);
        const label = el('span', 'w-field__label', p.label);
        if (p.must) label.append(el('span', 'w-field__must', '*'));
        node.append(label);
        if (p.kind === 'pick') {
          const box = button('button', `w-field__box w-field__box--pick${p.value ? '' : ' w-field__box--ghost'}${p.error ? ' w-field__box--error' : ''}`);
          box.append(el('span', 'w-field__value', p.value ?? p.ghost ?? ''), icon('down', 'w-icon w-field__chevron'));
          press(box, p.act);
          node.append(box);
        } else {
          const box = p.kind === 'area' ? el('textarea', 'w-field__box w-field__box--area') : el('input', 'w-field__box');
          if (p.kind === 'area') (box as HTMLTextAreaElement).rows = 3;
          box.value = p.value ?? '';
          box.placeholder = p.ghost ?? '';
          box.setAttribute('data-key', p.label);
          if (p.max !== undefined) box.maxLength = p.max;
          if (options.still) box.tabIndex = -1;
          box.addEventListener('input', () => {
            if (!options.still) p.set?.(box.value);
          });
          if (p.kind === 'search') {
            const wrap = el('span', 'w-field__search');
            wrap.append(icon('search', 'w-icon w-field__glass'), box);
            if (p.value && !options.still) {
              const clear = button('button', 'w-field__clear');
              clear.setAttribute('aria-label', 'Clear');
              clear.append(icon('close'));
              clear.addEventListener('click', (event) => {
                event.preventDefault();
                p.set?.('');
              });
              wrap.append(clear);
            }
            node.append(wrap);
          } else {
            node.append(box);
          }
        }
        if (p.error) {
          const error = el('span', 'w-field__under w-field__under--error');
          error.append(icon('negative'), el('span', '', p.error));
          node.append(error);
        } else {
          const hint = bit(p.hint, 'w-field__under');
          if (hint) node.append(hint);
        }
        return mark(node, p);
      }
      case 'button': {
        const node = button('button', `w-button w-button--${p.kind ?? 'secondary'}`);
        node.append(p.label);
        node.disabled = !!p.off;
        press(node, p.act);
        return mark(node, p);
      }
      case 'links': {
        const node = el('ul', 'w-links');
        node.setAttribute('aria-label', p.name);
        for (const link of p.items) {
          const item = el('li', 'w-links__item');
          const target = button('button', 'w-link');
          if (link.spoken) target.setAttribute('aria-label', link.spoken);
          const pill = el('span', 'w-link__pill');
          const glyph = icon(link.icon);
          if (link.unread) {
            const holder = el('span', 'w-link__icon');
            holder.append(glyph, el('span', 'w-link__dot'));
            pill.append(holder);
          } else pill.append(glyph);
          pill.append(el('span', 'w-link__label', link.label));
          if (link.count) pill.append(el('span', 'w-link__count', link.count > 99 ? '99+' : String(link.count)));
          target.append(pill);
          press(target, link.act);
          item.append(mark(target, link));
          node.append(item);
        }
        return mark(node, p);
      }
      case 'buttons': {
        const node = el('div', 'w-buttons');
        node.append(...p.kids.map(piece));
        return mark(node, p);
      }
      case 'choice': {
        const node = el('div', 'w-choice');
        for (const option of p.options) {
          const one = button('button', `w-choice__one${option.on ? ' w-choice__one--on' : ''}`);
          one.append(option.label);
          press(one, option.act);
          node.append(one);
        }
        return mark(node, p);
      }
      case 'rail': {
        const node = el('div', 'w-rail');
        node.setAttribute('role', 'group');
        node.setAttribute('aria-label', p.name);
        const strip = el('div', 'w-rail__strip');
        for (const item of p.items) {
          const cell = button('button', `w-rail__cell${item.on ? ' w-rail__cell--on' : ''}`);
          if (item.kicker) cell.append(el('span', 'w-rail__kicker', item.kicker));
          cell.append(el('span', 'w-rail__label', item.label));
          if (item.on) cell.setAttribute('aria-current', 'true');
          // The chosen cell does nothing when pressed.
          press(cell, item.on ? undefined : item.act);
          strip.append(cell);
        }
        node.append(strip);
        return mark(node, p);
      }
      case 'card': {
        const node = el('div', 'w-card');
        node.append(...p.kids.map(piece));
        return mark(node, p);
      }
      case 'group': {
        const node = el('section', 'w-group');
        const title = bit(p.title, 'w-group__title');
        if (title) node.append(title);
        const rows = el('div', 'w-group__kids');
        rows.append(...p.kids.map(piece));
        node.append(rows);
        return mark(node, p);
      }
      case 'wait': {
        const node = el('div', 'w-wait');
        for (let i = 0; i < (p.lines ?? 2); i++) node.append(el('span', 'w-wait__line'));
        return mark(node, p);
      }
      case 'empty': {
        const node = el('div', 'w-empty');
        node.append(el('strong', 'w-empty__title', p.title));
        if (p.text) node.append(el('p', 'w-empty__text', p.text));
        return mark(node, p);
      }
    }
  };

  /** A large title, a line under it, a badge, and a round Close: a sheet's head, and a task page's. */
  const head = (cls: string, title: string, sub: AnyBit | undefined, mark_: HTMLElement | null, close: (() => void) | undefined): HTMLElement => {
    const node = el('div', cls);
    const words = el('div', 'wire__head-words');
    words.append(el('strong', 'wire__head-title', title));
    if (sub || mark_) {
      const line = bit(sub ?? '', 'wire__head-sub')!;
      if (mark_) line.append(mark_);
      words.append(line);
    }
    node.append(words);
    if (close) {
      const out = button('button', 'wire__close');
      out.setAttribute('aria-label', 'Close');
      out.append(icon('close'));
      press(out, close);
      node.append(out);
    }
    return node;
  };

  const foot = (pieces: AnyPiece[], cls: string): HTMLElement => {
    const node = el('div', cls);
    node.append(...pieces.map(piece));
    return node;
  };

  const surface = (sheet: Layer<unknown, unknown>, cls: string, scroll: string): HTMLElement => {
    const node = el('div', cls);
    node.append(el('span', 'wire__grab'));
    const status = sheet.badge ? mark(badge(sheet.badge.text, sheet.badge.tone, true), sheet.badge) : null;
    node.append(head('wire__sheet-head', sheet.title, sheet.sub, status, sheet.close));
    const body = el('div', 'wire__sheet-body');
    body.setAttribute('data-scroll', scroll);
    body.append(...sheet.body.map(piece));
    node.append(body);
    if (sheet.foot?.length) node.append(foot(sheet.foot, 'wire__foot wire__foot--sheet'));
    return node;
  };

  // One sheet, or two under one dim: the first stands back and answers nothing, the second is the floor.
  const layer = (sheet: Layer<unknown, unknown>): HTMLElement[] => {
    const scrim = el('div', 'wire__scrim');
    press(scrim, sheet.close);
    if (!sheet.under) return [scrim, surface(sheet, 'wire__sheet', 'sheet')];
    const back = surface(sheet.under, 'wire__sheet wire__sheet--under', 'under');
    back.inert = true;
    return [scrim, back, surface(sheet, 'wire__sheet wire__sheet--second', 'sheet')];
  };

  const root = el('div', 'wire');
  root.setAttribute('data-screen-id', screen.id);
  if (options.still) root.setAttribute('data-still', '');
  if (screen.fr) mark(root, { fr: screen.fr });

  const status = el('div', 'wire__status');
  status.append(el('span', 'wire__clock', '9:02'), el('span', 'wire__island'), el('span', 'wire__signal'));

  const { bar } = screen;
  let band: HTMLElement | null = null;
  if (bar?.close || !bar) {
    root.append(status);
    if (bar?.close) root.append(head('wire__task', bar.title, bar.sub, null, bar.close));
  } else {
    // The top nav: the account, the title, the page's own tools, a rule, then the tools every page has.
    const node = el('div', 'wire__bar');
    const tool = (label: string, glyph: string, cls = ''): HTMLElement => {
      const one = el('span', `wire__tool${cls}`);
      one.title = label;
      one.append(icon(glyph));
      return one;
    };
    if (bar.back) {
      const back = button('button', 'wire__back');
      back.setAttribute('aria-label', 'Back');
      back.append(icon('back'));
      press(back, bar.back);
      node.append(back);
    } else if (bar.lead) {
      const account = el('span', 'wire__account');
      account.append(face(bar.lead, 'w-face w-face--bar'));
      node.append(account);
    }
    node.append(el('strong', 'wire__title', bar.title));
    if (bar.lead) {
      for (const own of bar.tools ?? []) node.append(tool(own.label, own.icon));
      if (bar.tools?.length) node.append(el('span', 'wire__rule'));
      node.append(tool('Search', 'search'), tool('To-dos', 'todo'), tool('Ask the assistant', 'assistant', ' wire__tool--assistant'));
    }
    // A rail that leads a main page is pinned: a band under the bar, which the page passes under.
    // It folds to one line once the page has moved.
    if (screen.body[0]?.t === 'rail') {
      band = el('div', 'wire__band');
      band.append(piece(screen.body[0]));
      root.append(band);
    }
    // In glass the bar is a pane over the page, safe area included: the page starts under it.
    const top = el('div', 'wire__top');
    top.append(status, node);
    root.append(top);
  }

  const body = el('div', 'wire__body');
  body.setAttribute('data-scroll', 'page');
  body.append(...(band ? screen.body.slice(1) : screen.body).map(piece));
  root.append(body);
  if (band) {
    const pinned = band;
    body.addEventListener('scroll', () => pinned.toggleAttribute('data-folded', body.scrollTop > 8), { passive: true });
  }

  if (screen.foot?.length) root.append(foot(screen.foot, 'wire__foot'));
  // One of the app's main pages stands over the nav pill: a round button, then a capsule of the
  // app's places, the current one under a marker. They float on a fade of the page's colour.
  if (bar?.lead && !bar.close) {
    root.classList.add('wire--main');
    const dock = el('div', 'wire__dock');
    const satellite = el('span', 'wire__satellite');
    satellite.title = 'Workspaces';
    satellite.append(icon('grid'));
    const capsule = el('span', 'wire__capsule');
    for (const [name, glyph] of PLACES) {
      const on = name === HERE;
      const place = el('span', `wire__place${on ? ' wire__place--on' : ''}`);
      place.title = name;
      const mark_ = icon(glyph);
      const solid = on ? SOLID[glyph] : undefined;
      if (solid) mark_.replaceChildren(stroke(solid[0], 'wire__solid'), stroke(solid[1], 'wire__cut'));
      place.append(mark_);
      capsule.append(place);
    }
    dock.append(satellite, capsule);
    root.append(dock);
  }
  if (screen.sheet) root.append(...layer(screen.sheet));
  if (screen.dialog) {
    const scrim = el('div', 'wire__scrim wire__scrim--dialog');
    const node = el('div', 'wire__dialog');
    node.append(el('strong', 'wire__dialog-title', screen.dialog.title));
    if (screen.dialog.text) node.append(el('p', 'wire__dialog-text', screen.dialog.text));
    if (screen.dialog.body) node.append(...screen.dialog.body.map(piece));
    // Side by side, the one that confirms last. Stacked, with the one that confirms on top,
    // when a label runs past twelve letters.
    const long = screen.dialog.actions.some((action) => action.t === 'button' && action.label.length > 12);
    const actions = el('div', `wire__dialog-actions${long ? ' wire__dialog-actions--stacked' : ''}`);
    actions.append(...screen.dialog.actions.map(piece));
    node.append(actions);
    root.append(scrim, node);
  }
  if (screen.toast) {
    const where = screen.foot?.length ? ' wire__toast--over-foot' : bar?.lead && !bar.close && !screen.sheet ? ' wire__toast--over-dock' : '';
    const toast = el('div', `wire__toast${where}`);
    const quiet = screen.toast.tone === 'neutral';
    toast.append(icon(quiet ? 'bell' : 'check', `w-icon wire__toast-mark${quiet ? ' wire__toast-mark--neutral' : ''}`), el('span', '', screen.toast.text));
    root.append(toast);
  }
  // Under a sheet or a dialog nothing can be reached, so only what lies on top keeps its pins,
  // numbered from one.
  const top = root.querySelector('.wire__dialog') ?? root.querySelector('.wire__sheet:not(.wire__sheet--under)');
  if (top && pins.length) {
    const kept: Pin[] = [];
    const renumbered = new Map<string, number>();
    for (const pin of root.querySelectorAll<HTMLElement>('.w-pin')) {
      if (!top.contains(pin)) {
        pin.parentElement?.classList.remove('w-pinned');
        pin.remove();
        continue;
      }
      const was = pin.getAttribute('data-pin')!;
      let n = renumbered.get(was);
      if (!n) {
        n = renumbered.size + 1;
        renumbered.set(was, n);
        kept.push({ n, gate: pins.find((one) => String(one.n) === was)!.gate });
      }
      pin.textContent = String(n);
      pin.setAttribute('data-pin', String(n));
    }
    pins.length = 0;
    pins.push(...kept);
  }
  pinned.set(root, pins);
  return root;
}

/**
 * Stands every pin in the margin of its screen, level with the part it numbers, so the numbers
 * run down one edge and lie on nothing. A pin stays a child of its part and scrolls with it.
 * Call it once the drawing is in the page.
 */
export function placePins(wire: HTMLElement): void {
  const scale = wire.offsetWidth ? wire.getBoundingClientRect().width / wire.offsetWidth : 0;
  if (!scale) return;
  const SIZE = 18;
  let last: { layer: Element; y: number; n: string } | null = null;
  for (const pin of wire.querySelectorAll<HTMLElement>('.w-pin')) {
    const part = pin.parentElement!;
    const layer = part.closest('.wire__dialog, .wire__sheet') ?? wire;
    const edge = layer.getBoundingClientRect();
    const box = part.getBoundingClientRect();
    const margin = layer.classList.contains('wire__dialog') ? parseFloat(getComputedStyle(layer).paddingInlineEnd) : parseFloat(getComputedStyle(wire).getPropertyValue('--w-pad')) || 20;
    const gap = (edge.right - box.right) / scale;
    const height = box.height / scale;
    let top = height <= 72 ? (height - SIZE) / 2 : 8;
    let y = (box.top - edge.top) / scale + top;
    // Two numbers that would land on each other: the later one steps down.
    if (last && last.layer === layer && last.n !== pin.dataset.pin && Math.abs(y - last.y) < SIZE + 2) {
      const step = last.y + SIZE + 2 - y;
      top += step;
      y += step;
    }
    pin.style.insetBlockStart = `${top}px`;
    pin.style.insetInlineEnd = `${-(gap - margin / 2 + SIZE / 2 + 4)}px`;
    last = { layer, y, n: pin.dataset.pin ?? '' };
  }
}

/**
 * Puts a new drawing of a phone's screen in place of the old one, keeping what the hand had:
 * how far each part was scrolled while the screen is the same one, and the caret in a field
 * that is still there. Parts that were not there before arrive: a sheet rises, a dialog and a
 * toast come in.
 */
/**
 * Brings what a press just said into view: an error that lands under the fold says nothing.
 * `seen` holds the errors already on the screen before the press.
 */
/**
 * Once a wire is on the page: a rail brings its chosen cell to the middle of its window, held at
 * the ends. Again when the typeface is in, since the cells are as wide as their words.
 */
export function settle(wire: HTMLElement): void {
  const centre = (): void => {
    for (const strip of wire.querySelectorAll<HTMLElement>('.w-rail__strip')) {
      const on = strip.querySelector<HTMLElement>('.w-rail__cell--on');
      if (on) strip.scrollLeft = on.offsetLeft + on.offsetWidth / 2 - strip.clientWidth / 2;
    }
  };
  // A page that comes back from a flow stands where it was left: the row the flow set out from is
  // in view, clear of the nav pill and of a toast over it.
  const stand = (): void => {
    const page = wire.querySelector<HTMLElement>(':scope > .wire__body');
    const kept = page?.querySelector<HTMLElement>('[data-keep]');
    if (!page || !kept || !page.offsetHeight) return;
    // The phone may be drawn smaller than its points: measure, then count in points.
    const scale = page.getBoundingClientRect().height / page.offsetHeight || 1;
    const toast = wire.querySelector<HTMLElement>(':scope > .wire__toast');
    const floor = (toast ? toast.offsetTop : wire.offsetHeight - 96) - 8;
    const bottom = (kept.getBoundingClientRect().bottom - wire.getBoundingClientRect().top) / scale;
    if (bottom > floor) page.scrollTop += bottom - floor;
  };
  centre();
  stand();
  void document.fonts?.ready.then(() => {
    centre();
    stand();
  });
}

export function reveal(wire: HTMLElement, seen: ReadonlySet<string> = new Set(), smooth = false): void {
  settle(wire);
  const note = [...wire.querySelectorAll<HTMLElement>('.w-note--negative')].find((one) => !seen.has(one.textContent ?? ''));
  const scroller = note?.closest<HTMLElement>('[data-scroll]');
  if (!note || !scroller || !scroller.offsetHeight) return;
  // The phone may be drawn smaller than its points: measure, then count in points.
  const scale = scroller.getBoundingClientRect().height / scroller.offsetHeight || 1;
  const top = (note.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / scale;
  // A page runs under its top nav: what lies behind the bar is not in view.
  const lid = scroller.dataset.scroll === 'page' ? (wire.querySelector<HTMLElement>('.wire__top')?.offsetHeight ?? 0) : 0;
  if (top >= lid && top + note.offsetHeight <= scroller.clientHeight - 24) return;
  const to = Math.max(0, scroller.scrollTop + top - lid - (scroller.clientHeight - lid) / 3);
  if (smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches) scroller.scrollTo({ top: to, behavior: 'smooth' });
  else scroller.scrollTop = to;
}

export function redraw(host: HTMLElement, screen: Screen<unknown, unknown>, options: WireOptions = {}): HTMLElement {
  const old = host.querySelector<HTMLElement>(':scope > .wire');
  const same = old?.getAttribute('data-screen-id') === screen.id;
  const scrolls = new Map<string, number>();
  if (old && same) {
    for (const part of old.querySelectorAll<HTMLElement>('[data-scroll]')) scrolls.set(part.dataset.scroll!, part.scrollTop);
  }
  const had = (selector: string): boolean => !!old?.querySelector(selector);
  const said = new Set([...(old && same ? old.querySelectorAll('.w-note--negative') : [])].map((one) => one.textContent ?? ''));
  const active = document.activeElement;
  const key = old && active instanceof HTMLElement && old.contains(active) ? active.getAttribute('data-key') : null;
  const caret = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? active.selectionStart : null;

  const next = drawScreen(screen, options);
  if (old && !options.still) {
    for (const part of ['.wire__sheet', '.wire__dialog', '.wire__toast', '.wire__scrim']) {
      if (!had(part)) for (const node of next.querySelectorAll(part)) node.classList.add('is-arriving');
    }
    if (!same && !had('.wire__sheet') && !next.querySelector('.wire__sheet')) next.classList.add('is-arriving');
  }
  if (old) old.replaceWith(next);
  else host.append(next);
  placePins(next);
  settle(next);
  for (const part of next.querySelectorAll<HTMLElement>('[data-scroll]')) {
    const top = scrolls.get(part.dataset.scroll!);
    if (top) part.scrollTop = top;
  }
  if (old && same && !options.still) reveal(next, said, true);
  if (key) {
    const field = [...next.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-key]')].find((f) => f.getAttribute('data-key') === key);
    if (field) {
      field.focus({ preventScroll: true });
      if (caret !== null) field.setSelectionRange(caret, caret);
    }
  }
  return next;
}
