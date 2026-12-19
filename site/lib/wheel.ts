/**
 * Demo only: a wheel with weight. The wheel says where the page is going, and the page
 * closes on that place, quickly at first and slowing to a stop, and never goes past it.
 *
 * It is for a wheel or a trackpad on a fine pointer. Someone who has asked for less motion
 * keeps the page's own scrolling. The keys, the scrollbar, a link and a finger move the page
 * as they always do, and take it over from a glide that is under way. A list or a panel
 * that scrolls by itself keeps its own wheel, and so does anything that has already answered
 * the wheel. `?wheel=off` gives the page's own scrolling back.
 *
 * A page may have a place that holds it: the exploded view's stage, which keeps to the window
 * while the page passes over its hold (exploded.ts marks the hold with data-scroll-hold). The
 * wheel treats the hold as one place the page is either on or off:
 *
 *   - Coming to it, a turn that would bring half the stage into the window, or carry the page
 *     past it, lands on it exactly. The rest of that turn is spent there: a flick does not run
 *     on through.
 *   - On it, a touch of the wheel does nothing. A turn that means it takes the page off in one
 *     move, to where the stage is wholly out of the window, and on from there if it asks.
 *
 * So the page never rests with the stage part way in, short of a first glimpse of it. The
 * browser's own lock (data-xv-snap on the root) is for scrolling without this glide, and
 * rests while a glide is under way (data-gliding on the root).
 *
 * A page may also have runs of stops: a row of phones (styles/reel.css, lib/reel.ts), whose
 * stage keeps to the window while the page passes down a track, a stop for each phone. The
 * track says how many with data-scroll-steps. On a run the wheel goes from stop to stop, so
 * the row is gone through before the page goes on:
 *
 *   - Coming to it, a turn that would bring half the stage into the window lands on the run's
 *     near end, and the rest of that turn is spent there.
 *   - On it, a touch of the wheel does nothing. A turn that means it goes to the next stop and
 *     no further, however hard: one push, one phone. A new push while the last is still dying
 *     away is the next stop. None goes past the run's last.
 *   - A turn that begins at rest on the run's last stop, heading out, is the page's again.
 *
 * A turn across the row, with the pointer on it, goes along the run as one down it does, and
 * never takes the page off it.
 */

/** How fast the page closes on where it is going, to the second. */
const WEIGHT = 6;
/** How much of the stage a turn must be bringing into the window to be caught by its hold, in window heights. */
const REACH = 1 / 2;
/** How far a turn must ask the page to go, on the hold, to take it off: less is a touch. In px. */
const INTENT = 40;
/** A wheel still for this long has ended its turn, in ms. */
const PAUSE = 140;
/** How near a stop the page must be to be at rest on it, in steps. */
const SETTLED = 0.12;
/** A push is past its height once the wheel turns this much less than it did at its most. */
const FALLEN = 0.6;

const still = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const root = document.documentElement;

/** Where the page is, where the wheel has sent it, where it is going, and what the browser last made of a step. */
const glide = { at: 0, asked: 0, to: 0, set: -1, request: 0, seen: 0 };

const clamp = (value: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, value));

/** Whether something between here and the page scrolls on its own: a list, a panel. */
function scrollsItself(from: EventTarget | null): boolean {
  for (let el = from instanceof Element ? from : null; el && el !== document.body && el !== root; el = el.parentElement) {
    const flow = getComputedStyle(el).overflowY;
    if ((flow === 'auto' || flow === 'scroll') && el.scrollHeight > el.clientHeight + 1) return true;
  }
  return false;
}

/** A place that holds the page: where it starts to, and where it stops. */
interface Hold {
  from: number;
  to: number;
}

function holdAt(): Hold | undefined {
  const place = document.querySelector<HTMLElement>('[data-scroll-hold]');
  if (!place) return undefined;
  const from = place.getBoundingClientRect().top + scrollY;
  return { from, to: from + Math.max(0, place.offsetHeight - innerHeight) };
}

/** A run of stops: its track, its first and last, how far apart they are, and the last one's number. */
interface Run {
  place: HTMLElement;
  from: number;
  to: number;
  step: number;
  last: number;
}

/** The page's runs, from the top down. */
function runsAt(): Run[] {
  const runs: Run[] = [];
  for (const place of document.querySelectorAll<HTMLElement>('[data-scroll-steps]')) {
    const last = Number(place.dataset.scrollSteps) - 1;
    const span = place.offsetHeight - innerHeight;
    if (!(last > 0) || span <= 0) continue;
    const from = place.getBoundingClientRect().top + scrollY;
    runs.push({ place, from, to: from + span, step: span / last, last });
  }
  return runs;
}

/**
 * One turn of the wheel: a run of its events with no pause, one way. A trackpad's turn runs on
 * after the fingers lift, each event smaller than the last, so an event much larger than the
 * one before it is a new turn too.
 */
const turn = {
  seen: 0,
  way: 0,
  size: 0,
  /** How far this turn has asked the page to go while it stood on a hold. */
  sum: 0,
  /** What a hold has made of this turn: it caught the page, or the page is leaving it this way. */
  caught: false,
  leaving: 0,
  /** On a run of stops: the stop this turn began from (none: -1), and whether the page was at rest on it. */
  origin: -1,
  settled: false,
  /** How far this turn has asked the page to go along the run. */
  along: 0,
  /** The most the wheel has turned at once in this turn, and whether it has slowed since. */
  peak: 0,
  falling: false,
  /** The run this turn began on the last stop of, and has left: the rest of the turn is the page's. */
  left: null as HTMLElement | null,
  /** The turn is across the row. */
  across: false,
};

/** Where a turn on or near a hold takes the page. `at` is where the page is now. */
function held(hold: Hold, at: number, delta: number, most: number): number {
  const tall = innerHeight;
  const way = Math.sign(delta);
  const off = (to: number): number => clamp(to > 0 ? hold.to + tall : hold.from - tall, 0, most);
  // Leaving: all the way off, and on from there if the turn asks.
  if (turn.leaving) {
    glide.asked = clamp(glide.asked + delta, 0, most);
    return turn.leaving > 0 ? Math.max(glide.asked, off(1)) : Math.min(glide.asked, off(-1));
  }
  if (at >= hold.from - 1 && at <= hold.to + 1) {
    turn.sum += delta;
    if (Math.abs(turn.sum) < INTENT) return at;
    turn.leaving = Math.sign(turn.sum);
    glide.asked = clamp(at + turn.sum, 0, most);
    return turn.leaving > 0 ? Math.max(glide.asked, off(1)) : Math.min(glide.asked, off(-1));
  }
  glide.asked = clamp(glide.asked + delta, 0, most);
  const above = at < hold.from;
  const edge = above ? hold.from : hold.to;
  // Coming to it: caught once half the stage would be in, and when the turn would pass it by.
  if ((above && way > 0 && glide.asked > edge - tall * REACH) || (!above && way < 0 && glide.asked < edge + tall * REACH)) {
    turn.caught = true;
    glide.asked = edge;
    return edge;
  }
  // Going from it with more than a glimpse of it still in the window: all the way off.
  if (way === (above ? -1 : 1) && Math.abs(at - edge) < tall * REACH) {
    turn.leaving = way;
    return turn.leaving > 0 ? Math.max(glide.asked, off(1)) : Math.min(glide.asked, off(-1));
  }
  return glide.asked;
}

/**
 * Where a turn on a run of stops takes the page. Nothing, when the turn is not the run's: the
 * page is off the run, or the turn has left it.
 */
function stepped(run: Run, at: number, delta: number, most: number): number | undefined {
  const stop = (index: number): number => run.from + index * run.step;
  if (turn.origin < 0) {
    // A new push while the page is still on its way: it starts from where the page was going.
    const heading = glide.request ? clamp(glide.to, run.from, run.to) : at;
    turn.origin = Math.round((heading - run.from) / run.step);
    turn.settled = Math.abs(at - stop(turn.origin)) < run.step * SETTLED;
    turn.along = 0;
  }
  turn.along += delta;
  if (Math.abs(turn.along) < INTENT) return (glide.asked = stop(turn.origin));
  // One stop a turn, however hard the push: the next stop is the next push. The carousels
  // were too sensitive to scroll a single step.
  const way = Math.sign(turn.along);
  const index = turn.origin + way;
  if (index >= 0 && index <= run.last) return (glide.asked = stop(index));
  // Past the end. From rest on the end itself the page goes on; from anywhere else the turn ends there.
  const end = way > 0 ? run.last : 0;
  if (turn.origin === end && turn.settled && !turn.across) {
    turn.left = run.place;
    glide.asked = clamp(stop(end) + turn.along - delta, 0, most);
    return undefined;
  }
  return (glide.asked = stop(end));
}

/** A turn that would end within reach of a run, coming to it, lands on the run's near end. */
function met(run: Run, at: number, to: number, way: number): number {
  const reach = innerHeight * REACH;
  if ((at < run.from - 1 && way > 0 && to > run.from - reach) || (at > run.to + 1 && way < 0 && to < run.to + reach)) {
    turn.caught = true;
    glide.asked = at < run.from ? run.from : run.to;
    return glide.asked;
  }
  return to;
}

/** Whether the page is on a run: at one of its stops, or between two. */
const onRun = (run: Run, at: number): boolean => at >= run.from - 1 && at <= run.to + 1;

/** Whether a turn across the page is a row's: the pointer is on it, and the page on its run. */
function across(target: EventTarget | null): boolean {
  const place = target instanceof Element ? target.closest<HTMLElement>('[data-scroll-steps]') : null;
  const run = place ? runsAt().find((one) => one.place === place) : undefined;
  return run !== undefined && onRun(run, scrollY);
}

function rest(): void {
  cancelAnimationFrame(glide.request);
  glide.request = 0;
  glide.set = -1;
  root.removeAttribute('data-gliding');
}

/** Give a section link control even if a trackpad glide is still settling. */
export function stopGlide(): void {
  rest();
  turn.way = 0;
}

function step(now: number): void {
  glide.request = 0;
  const passed = clamp((now - glide.seen) / 1000, 0, 0.05);
  glide.seen = now;
  // The keys, the scrollbar or a link moved the page: it is theirs.
  if (glide.set >= 0 && Math.abs(scrollY - glide.set) > 2) {
    rest();
    return;
  }
  glide.at += (glide.to - glide.at) * (1 - Math.exp(-WEIGHT * passed));
  if (Math.abs(glide.to - glide.at) < 0.4) glide.at = glide.to;
  scrollTo({ top: glide.at, behavior: 'instant' });
  glide.set = scrollY;
  if (glide.at !== glide.to) glide.request = requestAnimationFrame(step);
  else rest();
}

addEventListener(
  'wheel',
  (event) => {
    if (root.dataset.fxWheel === 'off' || !fine.matches || still.matches || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (sideways && !across(event.target)) return;
    if (document.querySelector('dialog[open]') || scrollsItself(event.target)) return;
    const most = root.scrollHeight - innerHeight;
    if (most <= 0) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1;
    const delta = (sideways ? event.deltaX : event.deltaY) * unit;
    if (!delta) return;
    // A new turn: after a pause, the other way, or a new push on the tail of the last. A push
    // is told from its own beginning by the wheel having slowed first: while it is still
    // gathering, each event is larger than the last, and all of that is one push.
    const way = Math.sign(delta);
    const size = Math.abs(delta);
    const fresh = event.timeStamp - turn.seen > PAUSE || way !== turn.way;
    if (fresh || (turn.falling && size > turn.size * 1.6 + 3)) {
      if (fresh) turn.sum = 0;
      turn.caught = false;
      turn.leaving = 0;
      turn.origin = -1;
      turn.left = null;
      turn.peak = 0;
      turn.falling = false;
    }
    turn.peak = Math.max(turn.peak, size);
    if (size < turn.peak * FALLEN) turn.falling = true;
    turn.across = sideways;
    turn.seen = event.timeStamp;
    turn.way = way;
    turn.size = size;
    const hold = holdAt();
    const runs = runsAt();
    // The rest of the turn that brought the page to a hold, or to a run of stops, is spent there.
    if (turn.caught) return;
    if (!glide.request) {
      glide.at = scrollY;
      glide.asked = scrollY;
      glide.seen = performance.now();
    }
    // The run the page is on, unless this turn has just left it.
    const run = runs.find((one) => one.place !== turn.left && onRun(one, glide.at));
    let to = run ? stepped(run, glide.at, delta, most) : undefined;
    // A turn across a row never moves the page down.
    if (to === undefined && sideways) return;
    if (to === undefined) {
      if (hold) to = held(hold, glide.at, delta, most);
      else {
        glide.asked = clamp(glide.asked + delta, 0, most);
        to = glide.asked;
      }
      for (const one of runs) {
        if (one.place === turn.left) continue;
        to = met(one, glide.at, to, way);
        if (turn.caught) break;
      }
    }
    glide.to = to;
    if (!glide.request && glide.to !== glide.at) {
      root.setAttribute('data-gliding', '');
      glide.request = requestAnimationFrame(step);
    }
  },
  { passive: false },
);

document.addEventListener('astro:before-swap', rest);

// A module, so its names are its own.
export {};
