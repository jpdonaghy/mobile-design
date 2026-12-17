/**
 * What a feature design's screens are written in: a few plain pieces, enough to say what is on a
 * phone's screen, where each fact on it comes from and what lets each control show. It is a
 * wire, drawn by the bench (site/lib/bench.ts) in the system's own tokens. The finished screens
 * are scenes of real components, made once the flow is agreed.
 *
 * Every piece can say:
 * - `bind`: where what it shows comes from (a feature's own `Bind`: a mapped fact, something
 *   worked out from mapped facts, a gap, or nothing from the domain);
 * - `gate`: the rules that let it show;
 * - `fr`: the requirements it answers;
 * - `why`: a word on the choice, for whoever inspects it.
 *
 * `B` and `G` are a feature's own binding and rule types, so a screen that names a fact or a
 * rule the feature does not have fails to compile.
 */

export type Tone = 'neutral' | 'info' | 'positive' | 'warning' | 'negative';

export interface Says<B, G> {
  bind?: B;
  gate?: readonly G[];
  fr?: readonly string[];
  why?: string;
}

/** A run of words: plain, or with its own source. */
export type Bit<B, G> = string | ({ text: string } & Says<B, G>);

export type Act = () => void;

/**
 * One day of a calendar. What the reader has on it, how it would change and what could be had
 * on it are each drawn in their own way, so a week can be read without a word.
 */
export interface Day {
  day: number;
  /** A shift of the reader's own stands on the day. */
  has?: boolean;
  /** How the day would change: a shift gained, or one given away. */
  change?: 'gain' | 'lose';
  /** How many could be had on the day. */
  count?: number;
  /** Chosen. */
  on?: boolean;
  /** Outside what may be chosen. */
  dead?: boolean;
  today?: boolean;
  act?: Act;
}

/** Something a rule keeps off the screen: named, so a page can say what is missing and why. */
export interface Withheld<G> {
  what: string;
  gate: readonly G[];
  /** It waits on something the data does not give yet: the gap's number. */
  gap?: number;
}

export type Piece<B, G> = Says<B, G> &
  (
    | { t: 'text'; text: string; look?: 'body' | 'small' | 'strong' | 'title' | 'label' | /** The label of something to fill in. */ 'field'; /** It names something that must be given: a star follows. */ must?: boolean }
    | { t: 'badge'; text: string; tone?: Tone }
    /** A message that stays on the page. */
    | { t: 'note'; tone: Tone; title?: string; text: string; /** About one thing, beside it: a mark and a line, no ground. */ inline?: boolean }
    | {
        t: 'row';
        title: Bit<B, G>;
        sub?: Bit<B, G>;
        /** A second line under the first, or a few. */
        more?: Bit<B, G> | readonly Bit<B, G>[];
        /** What leads the row: a date block (`Fri 18`), a person's initials, or nothing. */
        lead?: { date: number; /** Behind today, today, or ahead: the block's shade says which. */ time?: 'past' | 'today' | 'future'; /** The same day as the row above: its block is left out and its room kept. */ again?: boolean } | { initials: string } | { icon: 'swap' | 'cover' };
        /** Nothing is on it: said in the second ink, and not in bold. */
        quiet?: boolean;
        /** The row a flow set out from. Where the page comes back from that flow, it stands scrolled as it was left, with this row in view. */
        keep?: boolean;
        end?: Bit<B, G>;
        badge?: { text: string; tone?: Tone } & Says<B, G>;
        mark?: 'go' | 'on' | 'off' | 'remove' | 'add';
        /** Shown, and not to be had: a choice past the most that may be made. */
        off?: boolean;
        act?: Act;
      }
    | { t: 'pair'; term: string; value: Bit<B, G>; /** One line of a larger thing, with no air of its own. */ line?: boolean }
    /** Moments in order down a line: a day from its start to its end, with what falls between. */
    | { t: 'steps'; steps: readonly { label: string; status?: string; quiet?: boolean }[] }
    /** A calendar: weeks of seven days from Sunday, and a key to its marks. */
    | { t: 'days'; weeks: readonly (readonly Day[])[]; /** The letter over each column, when the rows do not start on a Sunday. */ band?: readonly string[]; key?: readonly { mark: 'has' | 'gain' | 'lose' | 'count'; text: string }[] }
    /** A few figures side by side: what a choice comes to. */
    | { t: 'figures'; /** One under the other, when a value is more than a number. */ stack?: boolean; items: readonly { label: string; value: Bit<B, G>; sub?: string }[] }
    /** Where something stands on its way: the step it is at, of how many. */
    | { t: 'track'; at: number; of: number; name: string; over?: 'done' | 'stopped' }
    /** What a person wrote. */
    | { t: 'quote'; initials: string; name: string; text: Bit<B, G> }
    | {
        t: 'field';
        label: string;
        value?: string;
        ghost?: string;
        hint?: Bit<B, G>;
        error?: string;
        kind?: 'pick' | 'area' | 'search';
        /** It must be given: marked with a star. */
        must?: boolean;
        /** The most characters it takes. The system's field stops there and draws no count. */
        max?: number;
        /** For a field that is typed in. */
        set?: (value: string) => void;
        /** For a field that opens something. */
        act?: Act;
      }
    /** `danger` is the filled red that confirms; `remove` is the same meaning as plain red words. */
    | { t: 'button'; label: string; kind?: 'primary' | 'secondary' | 'plain' | 'danger' | 'remove'; off?: boolean; busy?: boolean; act?: Act }
    | { t: 'buttons'; kids: Piece<B, G>[] }
    /**
     * Quick links: shortcuts to other places, in one row at the head of a page. A count says how
     * much waits there. A link with nowhere to go is left out, and a row with no link is not drawn.
     */
    | { t: 'links'; name: string; items: readonly ({ label: string; icon: 'incoming' | 'pending' | 'past'; count?: number; /** Something there is new: a dot on the icon. */ unread?: boolean; /** What is read aloud: the label, then what the count means. */ spoken?: string; act?: Act } & Says<B, G>)[] }
    | { t: 'choice'; options: { label: string; on: boolean; act?: Act }[] }
    /**
     * A rail of records in order, one chosen: weeks, pay periods. Each cell has a small line over
     * its name. First on a main page it is pinned under the top nav, and the page passes under it.
     */
    | { t: 'rail'; name: string; items: readonly { kicker?: string; label: string; on: boolean; act?: Act }[] }
    | { t: 'card'; kids: Piece<B, G>[] }
    | { t: 'group'; title?: Bit<B, G>; kids: Piece<B, G>[] }
    /** Something still loading: grey lines. */
    | { t: 'wait'; lines?: number }
    | { t: 'empty'; title: string; text?: string }
  );

export interface Layer<B, G> {
  title: string;
  sub?: Bit<B, G>;
  badge?: { text: string; tone?: Tone } & Says<B, G>;
  body: Piece<B, G>[];
  foot?: Piece<B, G>[];
  close?: Act;
  /** The sheet this one was opened from. It stands back behind it, and nothing on it answers. */
  under?: Layer<B, G>;
}

export interface Screen<B, G> {
  /** Which screen this is: `requester.compose`. */
  id: string;
  /** What the storyboard calls it. */
  name: string;
  /**
   * The head of the page. With `close` it is a task's page: a large title and a way out. With
   * `lead` it is one of the app's main pages: the top nav, with the account's initials, the
   * page's own `tools` (each a mark alone) and the tools every page has, and the nav pill at
   * its foot.
   */
  bar?: {
    title: string;
    sub?: string;
    back?: Act;
    close?: Act;
    lead?: string;
    /** The place before the rule: the page's own preferences, under the two slider mixer. */
    tools?: readonly { label: string; icon: 'preferences' }[];
  };
  body: Piece<B, G>[];
  foot?: Piece<B, G>[];
  /** A sheet over the page. */
  sheet?: Layer<B, G>;
  /** A dialog over everything. */
  dialog?: { title: string; text?: string; body?: Piece<B, G>[]; actions: Piece<B, G>[] };
  /** What was just done, said for a moment. `neutral` when it is no success: something declined or cancelled. */
  toast?: { text: string; tone?: 'neutral' | 'success' };
  /** What a rule keeps off this screen, as it stands. */
  withheld?: readonly Withheld<G>[];
  /** The requirements the screen as a whole answers. */
  fr?: readonly string[];
}

/** Every piece of a screen that says something about itself, the bits inside rows too. */
export function said<B, G>(screen: Screen<B, G>): Says<B, G>[] {
  const out: Says<B, G>[] = [];
  const bit = (b: Bit<B, G> | undefined) => {
    if (b && typeof b !== 'string') out.push(b);
  };
  const walk = (pieces: Piece<B, G>[] | undefined) => {
    for (const piece of pieces ?? []) {
      out.push(piece);
      if (piece.t === 'row') {
        bit(piece.title);
        bit(piece.sub);
        for (const more of Array.isArray(piece.more) ? piece.more : [piece.more]) bit(more);
        bit(piece.end);
        if (piece.badge) out.push(piece.badge);
      }
      if (piece.t === 'pair') bit(piece.value);
      if (piece.t === 'quote') bit(piece.text);
      if (piece.t === 'figures') for (const item of piece.items) bit(item.value);
      if (piece.t === 'field') bit(piece.hint);
      if (piece.t === 'group') bit(piece.title);
      if (piece.t === 'links') out.push(...piece.items);
      if (piece.t === 'card' || piece.t === 'group' || piece.t === 'buttons') walk(piece.kids);
    }
  };
  walk(screen.body);
  walk(screen.foot);
  if (screen.sheet) {
    bit(screen.sheet.sub);
    if (screen.sheet.badge) out.push(screen.sheet.badge);
    walk(screen.sheet.body);
    walk(screen.sheet.foot);
  }
  walk(screen.dialog?.body);
  walk(screen.dialog?.actions);
  if (screen.fr) out.push({ fr: screen.fr });
  return out;
}
