/**
 * The bench of the swap and cover design (pages/features/schedule/requests): a phone for each
 * person the design is for, all looking at one world. Whoever else has a hand in the request
 * (another coworker asked, the manager) acts from buttons under the phones. What is done on one
 * shows on the others. Beside each phone are its callouts: a number for every part a rule lets
 * show, with the rule and whether it is the role's or the service's setup, and what a rule is
 * hiding. At the side are the conditions the world runs under (what the role may do, what the
 * server offers and answers, which gaps are closed), and an inspector that says where anything
 * on a phone comes from. Under the bench, every screen stands still in a row.
 *
 * The design is in features/schedule/requests; nothing about it is decided here.
 * Bound on astro:page-load.
 */
import { said, type Says, type Screen } from '../../features/kit.ts';
import { gaps, mapped, standingOf, type Bind, type GapId, type Seat, type Standing } from '../../features/schedule/requests/catalog.ts';
import {
  answer,
  builtAll,
  builtToday,
  decide,
  envAsDesigned,
  holder,
  INELIGIBLE,
  people,
  start,
  worldAt,
  type Env,
  type Moment,
  type Result,
  type World,
} from '../../features/schedule/requests/model.ts';
import requirements from '../../features/schedule/requests/requirements.json';
import { familyOf, rules, type Kind, type RuleId } from '../../features/schedule/requests/rules.ts';
import { frames, inScope, navFor, screenOf, still, type Nav, type Phone } from '../../features/schedule/requests/screens.ts';
import { drawScreen, pinsOf, placePins, reveal, redraw, saysOf } from './wire.ts';

type Told = Says<Bind, RuleId>;

const SEATS: readonly Seat[] = inScope;
const standing = (bind: unknown): string => standingOf(bind as Bind);
const pins = (rule: string): string => familyOf(rule as RuleId);

/** The rules a callout can turn off and on, and the switch at the side that holds each. */
const SWITCH: Partial<Record<RuleId, string>> = {
  'may.read': 'may.read',
  'may.ask.swap': 'may.askSwap',
  'may.ask.cover': 'may.askCover',
  'may.cancel': 'may.cancel',
  'may.answer': 'may.answer',
  'may.see.history': 'may.seeHistory',
  'shift.offers.swap': 'shift.swap',
  'shift.offers.cover': 'shift.cover',
  'limit.search.team': 'limit.otherTeam',
};
const FAMILY: Record<string, string> = { role: 'Role', config: 'Config' };

/** Where each phone stands when the bench jumps to a moment. */
const PLACES: Record<Moment, Record<Seat, Partial<Nav>>> = {
  start: { requester: { at: 'week' }, coworker: { at: 'week' }, manager: { at: 'team' } },
  asked: { requester: { at: 'request' }, coworker: { at: 'week' }, manager: { at: 'team' } },
  accepted: { requester: { at: 'request' }, coworker: { at: 'week' }, manager: { at: 'review' } },
  taken: { requester: { at: 'request' }, coworker: { at: 'incoming' }, manager: { at: 'review' } },
  approved: { requester: { at: 'week' }, coworker: { at: 'week' }, manager: { at: 'review', did: 'approved' } },
  declined: { requester: { at: 'request' }, coworker: { at: 'week' }, manager: { at: 'team' } },
  rejected: { requester: { at: 'week' }, coworker: { at: 'week' }, manager: { at: 'review', did: 'rejected' } },
  cancelled: { requester: { at: 'week', toast: 'Request cancelled' }, coworker: { at: 'week' }, manager: { at: 'team' } },
  lapsed: { requester: { at: 'week' }, coworker: { at: 'week' }, manager: { at: 'list' } },
  withdrawn: { requester: { at: 'week' }, coworker: { at: 'incoming', error: INELIGIBLE }, manager: { at: 'team' } },
};

function momentOf(world: World): Moment {
  const request = world.request;
  if (request) {
    if (request.stage === 'onManager') return request.parties.some((party) => party.who === 'sam' && party.reply === 'accepted') ? 'accepted' : 'taken';
    return request.parties.every((party) => party.reply === 'declined') ? 'declined' : 'asked';
  }
  const last = world.closed[0];
  if (!last) return 'start';
  if (last.status === 'approved') return 'approved';
  if (last.status === 'rejected') return 'rejected';
  return last.ended === 'lapsed' ? 'lapsed' : last.ended === 'unfilled' ? 'withdrawn' : 'cancelled';
}

const LAYER: Record<string, string> = { permission: 'The role', shift: 'The shift', request: 'The request', limit: 'A rule', lane: 'The lane' };
const SEEN: Record<string, string> = { seen: 'seen in real data', unseen: 'never seen in real data', unchecked: 'not checked' };
const LANE: Record<string, string> = { new: 'New lane', old: 'Old lane' };
const SUPPORT: Record<string, string> = { supported: 'Can be built', partial: 'Partly', gap: 'Waits on a gap', 'n/a': 'Not ours' };
const STANDING: Record<Standing, string> = { mapped: 'Mapped', derived: 'Worked out', gap: 'Gap', none: 'Ours' };

const required = new Map(requirements.map((r) => [r.id, r]));

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setup(): void {
  const root = document.querySelector<HTMLElement>('[data-bench]');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = 'true';

  const env: Env = envAsDesigned();
  let world: World = start(env);
  let kind: Kind = 'swap';
  let inspecting = false;
  const navs = Object.fromEntries(SEATS.map((seat) => [seat, navFor(seat)])) as Record<Seat, Nav>;
  const toasts = new WeakSet<Nav>();
  const hosts = Object.fromEntries(SEATS.map((seat) => [seat, root.querySelector<HTMLElement>(`[data-phone="${seat}"]`)!])) as Record<Seat, HTMLElement>;

  const phone = (seat: Seat): Phone => ({
    seat,
    world,
    nav: navs[seat],
    go(patch) {
      Object.assign(navs[seat], patch);
      draw();
    },
    act(run) {
      const result: Result = run(world);
      // A write that came too late still leaves the world changed: by someone else.
      if (result.ok || 'world' in result) {
        world = { ...result.world, env };
        draw();
      }
      return result;
    },
  });

  // ------------------------------------------------------------------ the phones

  function draw(): void {
    const counts: Record<Standing, number> = { mapped: 0, derived: 0, gap: 0, none: 0 };
    for (const seat of SEATS) {
      const screen = screenOf(phone(seat));
      const wire = redraw(hosts[seat], screen, { standing, pins });
      drawCalls(seat, wire, screen);
      root!.querySelector(`[data-where="${seat}"]`)!.textContent = screen.name;
      for (const says of said(screen)) if (says.bind !== undefined) counts[standingOf(says.bind)]++;
    }
    for (const [key, count] of Object.entries(counts)) root!.querySelector(`[data-count="${key}"]`)!.textContent = String(count);

    const now = momentOf(world);
    for (const button of root!.querySelectorAll<HTMLElement>('[data-moment]')) button.setAttribute('aria-current', String(button.dataset.moment === now));
    if (world.request) kind = world.request.kind;
    for (const button of root!.querySelectorAll<HTMLElement>('[data-kind]')) button.setAttribute('aria-pressed', String(button.dataset.kind === kind));

    // Whose move it is.
    const turn: Seat | null = now === 'start' || now === 'declined' ? 'requester' : now === 'asked' ? 'coworker' : now === 'accepted' ? 'manager' : null;
    for (const card of root!.querySelectorAll<HTMLElement>('.bn-phone')) card.toggleAttribute('data-turn', card.dataset.seat === turn);

    drawOthers();

    // A toast goes by itself.
    for (const seat of SEATS) {
      const nav = navs[seat];
      if (!nav.toast || toasts.has(nav)) continue;
      toasts.add(nav);
      setTimeout(() => {
        toasts.delete(nav);
        if (navs[seat] === nav && nav.toast) {
          nav.toast = null;
          draw();
        }
      }, 2600);
    }
  }

  // ------------------------------------------------------------------ the callouts

  /** A rule, as a callout names it: a few words, and whose it is. One that has a switch can be turned from here. */
  function ruleLine(id: RuleId, on: boolean): HTMLElement {
    const path = SWITCH[id];
    const family = familyOf(id);
    const node = path ? h('button', 'bn-call__rule') : h('span', 'bn-call__rule');
    node.append(h('span', 'bn-call__name', rules[id].name), h('span', `bn-call__kind bn-call__kind--${family}`, FAMILY[family]));
    if (node instanceof HTMLButtonElement) {
      node.type = 'button';
      node.title = on ? 'Turn it off' : 'Turn it back on';
      node.role = 'switch';
      node.setAttribute('aria-checked', String(on));
      node.append(h('span', 'bn-call__switch'));
      node.addEventListener('click', () => root!.querySelector<HTMLInputElement>(`input[data-env="${path}"]`)?.click());
    }
    return node;
  }

  /** Beside a phone: each numbered part and the rules that let it show, then what a rule is hiding. */
  function drawCalls(seat: Seat, wire: HTMLElement, screen: Screen<Bind, RuleId>): void {
    const box = root!.querySelector<HTMLElement>(`[data-calls="${seat}"]`)!;
    const items: HTMLElement[] = [];
    for (const pin of pinsOf(wire)) {
      const families = new Set(pin.gate.map(pins));
      const node = h('div', 'bn-call');
      const list = h('div', 'bn-call__rules');
      for (const id of pin.gate) list.append(ruleLine(id as RuleId, true));
      node.append(h('span', `bn-call__n bn-call__n--${families.size > 1 ? 'both' : [...families][0]}`, String(pin.n)), list);
      const light = (on: boolean) => () => {
        for (const mark of wire.querySelectorAll(`[data-pin="${pin.n}"]`)) mark.toggleAttribute('data-lit', on);
      };
      node.addEventListener('pointerenter', light(true));
      node.addEventListener('pointerleave', light(false));
      items.push(node);
    }
    for (const hidden of screen.withheld ?? []) {
      const node = h('div', 'bn-call bn-call--hidden');
      const list = h('div', 'bn-call__rules');
      list.append(h('span', 'bn-call__what', hidden.what));
      for (const id of hidden.gate) list.append(ruleLine(id, false));
      if (hidden.gap !== undefined) {
        const line = h('span', 'bn-call__rule');
        line.append(h('span', 'bn-call__name', gaps[hidden.gap as GapId].name), h('span', 'bn-call__kind bn-call__kind--data', 'Data'));
        list.append(line);
      }
      node.append(h('span', 'bn-call__n bn-call__n--hidden', ''), list);
      items.push(node);
    }
    box.replaceChildren(...items);
  }

  /** Whoever has a hand in the request and no phone here: the other coworkers asked, the manager. */
  function drawOthers(): void {
    const strip = root!.querySelector<HTMLElement>('[data-others]')!;
    const request = world.request;
    const rows: HTMLElement[] = [];
    const row = (who: string, does: [label: string, run: (world: World) => Result][]): void => {
      const node = h('div', 'bn-other');
      node.append(h('span', 'bn-other__who', who));
      for (const [label, run] of does) {
        const button = h('button', 'bn-other__do', label);
        button.type = 'button';
        button.addEventListener('click', () => {
          const result = run(world);
          if (result.ok) {
            world = { ...result.world, env };
            draw();
          }
        });
        node.append(button);
      }
      rows.push(node);
    };
    if (request?.stage === 'onCoworkers') {
      for (const party of request.parties) {
        if (SEATS.some((seat) => holder[seat] === party.who) || party.reply !== 'pending' || party.ceased) continue;
        row(people[party.who].first, [
          ['Accepts', (w) => answer(w, party.who, true, '')],
          ['Declines', (w) => answer(w, party.who, false, '')],
        ]);
      }
    }
    if (request?.stage === 'onManager' && !SEATS.includes('manager')) {
      row('A manager', [
        ['Approves', (w) => decide(w, true, '')],
        ['Rejects', (w) => decide(w, false, '')],
      ]);
    }
    strip.replaceChildren(...rows);
    strip.hidden = rows.length === 0;
  }

  function jump(to: Moment): void {
    world = worldAt(to, kind, env);
    for (const seat of SEATS) navs[seat] = { ...navFor(seat), kind, ...PLACES[to][seat] };
    draw();
  }

  for (const button of root.querySelectorAll<HTMLElement>('[data-moment]')) {
    button.addEventListener('click', () => jump(button.dataset.moment as Moment));
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-kind]')) {
    button.addEventListener('click', () => {
      kind = button.dataset.kind as Kind;
      jump(momentOf(world));
    });
  }

  const sizes = new ResizeObserver((entries) => {
    for (const entry of entries) (entry.target as HTMLElement).style.setProperty('--wire-scale', String(entry.contentRect.width / 360));
  });
  for (const seat of SEATS) sizes.observe(hosts[seat]);

  // ------------------------------------------------------------------ every screen, still

  function drawBoard(): void {
    for (const seat of SEATS) {
      const row = root!.querySelector<HTMLElement>(`[data-board="${seat}"]`)!;
      const surfaces = new Map<HTMLElement, string>();
      row.replaceChildren(
        ...frames
          .filter((frame) => frame.seat === seat)
          .map((frame) => {
            const item = h('li', 'bn-still');
            const well = h('div', 'bn-still__well');
            const screen = still(frame, env);
            const wire = drawScreen(screen, { standing, still: true, pins });
            // Only the foreground surface of a still can be read or scrolled.
            const front = screen.dialog ? null : screen.sheet ? 'sheet' : 'page';
            for (const scroller of wire.querySelectorAll<HTMLElement>('[data-scroll]')) {
              if (scroller.dataset.scroll !== front) scroller.inert = true;
              else surfaces.set(scroller, people[holder[seat]].first + ' · ' + frame.label);
            }
            if (frame.foot) wire.setAttribute('data-foot', '');
            well.append(wire);
            item.append(well, h('span', 'bn-still__label', frame.label));
            for (const hidden of screen.withheld ?? []) {
              item.append(h('span', 'bn-still__hides', `Hides: ${hidden.what}`));
            }
            return item;
          }),
      );
      // Once they are in the page each can be measured, and its pins stood in its margin.
      for (const wire of row.querySelectorAll<HTMLElement>('.wire')) {
        if (wire.hasAttribute('data-foot')) {
          const scroller = [...wire.querySelectorAll<HTMLElement>('[data-scroll]')].pop();
          if (scroller) scroller.scrollTop = scroller.scrollHeight;
        }
        reveal(wire);
        placePins(wire);
      }
      // Stills have no interactive controls. Give keyboard users a scroll
      // target only where the fixed phone viewport actually clips content.
      void document.fonts.ready.then(() => {
        for (const [scroller, label] of surfaces) {
          if (scroller.scrollHeight <= scroller.clientHeight) continue;
          scroller.role = 'group';
          scroller.ariaLabel = label;
          scroller.tabIndex = 0;
        }
      });
    }
  }

  // ------------------------------------------------------------------ the conditions

  function readEnv(): void {
    for (const input of root!.querySelectorAll<HTMLInputElement>('input[data-env]')) {
      if (input.type === 'radio' && !input.checked) continue;
      const [group, key] = input.dataset.env!.split('.') as [string, string | undefined];
      const value = input.type === 'checkbox' ? input.checked : /^\d+$/.test(input.value) ? Number(input.value) : input.value;
      const bag = env as unknown as Record<string, unknown>;
      if (key === undefined) bag[group] = value;
      else (bag[group] as Record<string, unknown>)[key] = value;
    }
    // Counted over the gaps that have a switch here.
    const boxes = [...root!.querySelectorAll<HTMLInputElement>('input[data-env^="built."]')];
    const closed = boxes.filter((box) => box.checked).length;
    const total = boxes.length;
    root!.querySelector('[data-gaps-closed]')!.textContent = `${closed} of ${total}`;
    // Today: every gap open but the ones that need no new data.
    const today = builtToday();
    const asToday = boxes.every((box) => box.checked === today[Number(box.dataset.env!.split('.')[1]) as GapId]);
    for (const button of root!.querySelectorAll<HTMLElement>('[data-built-all]')) {
      button.setAttribute('aria-pressed', String(button.dataset.builtAll === 'true' ? closed === total : asToday));
    }
  }

  root.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.matches('[data-inspect]')) return inspect(input.checked);
    if (input.matches('[data-callouts]')) return void root.toggleAttribute('data-callouts', input.checked);
    if (!input.matches('[data-env]')) return;
    readEnv();
    draw();
    drawBoard();
  });

  for (const button of root.querySelectorAll<HTMLElement>('[data-built-all]')) {
    button.addEventListener('click', () => {
      const built = button.dataset.builtAll === 'true' ? builtAll(true) : builtToday();
      for (const input of root.querySelectorAll<HTMLInputElement>('input[data-env^="built."]')) {
        input.checked = built[Number(input.dataset.env!.split('.')[1]) as GapId];
      }
      Object.assign(env.built, built);
      readEnv();
      draw();
      drawBoard();
    });
  }

  // ------------------------------------------------------------------ the inspector

  const panel = root.querySelector<HTMLElement>('[data-inspector]')!;
  const legend = root.querySelector<HTMLElement>('[data-legend]')!;

  function inspect(on: boolean): void {
    inspecting = on;
    root!.toggleAttribute('data-inspecting', on);
    legend.hidden = !on;
    panel.hidden = !on;
    if (on && !panel.childElementCount) panel.append(h('p', 'bn-told__hint', 'Tap anything on a phone.'));
    if (!on) root!.querySelector('[data-picked]')?.removeAttribute('data-picked');
  }

  function line(term: string, text: string): HTMLElement {
    const row = h('p', 'bn-told__line');
    row.append(h('b', '', term), document.createTextNode(` ${text}`));
    return row;
  }

  function tell(el: Element, says: Told): void {
    root!.querySelector('[data-picked]')?.removeAttribute('data-picked');
    el.setAttribute('data-picked', '');
    // What it reads as: its own words and those of everything in it, in order, a callout's number left out.
    const own = (node: Element): string =>
      node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement
        ? node.value
        : [...node.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE).map((child) => child.textContent ?? '').join('');
    const words = [el, ...el.querySelectorAll('*')]
      .filter((node) => !node.classList.contains('w-pin'))
      .map((node) => own(node).trim())
      .filter(Boolean)
      .join(' · ');
    const out: HTMLElement[] = [h('strong', 'bn-told__what', words.length > 72 ? `${words.slice(0, 70)}…` : words || 'This part')];

    const bind = says.bind;
    if (bind !== undefined) {
      const how = standingOf(bind);
      const chip = h('span', 'bn-told__standing', how === 'gap' ? `Gap ${(bind as { gap: GapId }).gap}` : STANDING[how]);
      chip.dataset.standing = how;
      out.push(chip);
      const facts = typeof bind === 'string' ? [bind] : 'derived' in bind ? bind.derived : [];
      if (typeof bind === 'object' && 'derived' in bind) out.push(h('p', 'bn-told__text', bind.how));
      for (const id of facts) {
        const fact = mapped[id];
        const block = h('div', 'bn-told__fact');
        block.append(h('code', '', id), h('p', 'bn-told__text', fact.meaning));
        if (fact.sample !== null) block.append(line('Sample', fact.sample));
        const lanes = fact.lanes.map((lane) => `${LANE[lane]}: ${SEEN[(fact.seen as Record<string, string>)[lane] ?? 'unchecked']}`);
        if (lanes.length) block.append(h('p', 'bn-told__small', lanes.join('. ') + '.'));
        if ('note' in fact && fact.note) block.append(h('p', 'bn-told__small', fact.note));
        out.push(block);
      }
      if (typeof bind === 'object' && 'gap' in bind) {
        const gap = gaps[bind.gap];
        out.push(h('p', 'bn-told__text', gap.name));
        if (bind.how) out.push(h('p', 'bn-told__small', bind.how));
        out.push(line('Needs', gap.need), line('Today', gap.today), line('Until then', gap.fallback ?? 'Nothing honest to draw.'));
        out.push(h('p', 'bn-told__small', env.built[bind.gap] ? 'Closed on this bench.' : 'Open on this bench.'));
      }
      if (typeof bind === 'object' && 'none' in bind) out.push(h('p', 'bn-told__text', bind.none));
    }

    if (says.gate?.length) {
      out.push(h('h4', 'bn-told__head', 'Shows when'));
      for (const id of says.gate) {
        const rule = rules[id];
        const block = h('div', 'bn-told__fact');
        block.append(line(`${FAMILY[familyOf(id)]} · ${LAYER[rule.layer] ?? rule.layer}`, rule.says), h('p', 'bn-told__small', `Without it: ${rule.without}`), h('p', 'bn-told__small', `Real data: ${rule.real}`));
        if ('gap' in rule && rule.gap !== undefined) block.append(h('p', 'bn-told__small', `Waits on gap ${rule.gap}.`));
        out.push(block);
      }
    }
    if (says.why) out.push(h('h4', 'bn-told__head', 'Why'), h('p', 'bn-told__text', says.why));
    if (says.fr?.length) {
      out.push(h('h4', 'bn-told__head', 'Requirements'));
      for (const id of says.fr) {
        const need = required.get(id);
        const block = h('div', 'bn-told__fact');
        block.append(h('code', '', id));
        if (need) {
          block.append(h('p', 'bn-told__small', need.text));
          const tags = [SUPPORT[need.support] ?? need.support, ...(need.gaps.length ? [`gap ${need.gaps.join(', ')}`] : []), ...(need.proposed ? ['new here'] : [])];
          block.append(h('p', 'bn-told__small bn-told__tags', tags.join(' · ')));
        }
        out.push(block);
      }
    }
    panel.replaceChildren(...out);
    panel.scrollTop = 0;
  }

  // In a phone on the bench a tap is the phone's own unless the inspector is on. A still
  // phone does nothing of its own, so a tap on one always asks.
  root.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element;
      const wire = target.closest('.wire');
      if (!wire) return;
      const isStill = wire.hasAttribute('data-still');
      if (!inspecting && !isStill) return;
      event.preventDefault();
      event.stopPropagation();
      const found = saysOf(target, wire);
      if (!found) return;
      if (!inspecting) {
        const box = root!.querySelector<HTMLInputElement>('[data-inspect]')!;
        box.checked = true;
        inspect(true);
      }
      tell(found.el, found.says as Told);
    },
    true,
  );

  readEnv();
  draw();
  drawBoard();
}

document.addEventListener('astro:page-load', setup);
