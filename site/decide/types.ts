/** One way a decision can go. */
export interface DecisionOption {
  id: string;
  label: string;
  /** Where this option comes from, in a few words. */
  source: string;
}

/** An entry in specs/decisions.json. A candidate carries only id, status, components and question. */
export interface Decision {
  id: string;
  status: 'candidate' | 'open' | 'decided' | 'folded';
  batch?: number;
  topic?: string;
  question: string;
  options?: DecisionOption[];
  suggest?: string;
  reason?: string;
  folds?: string[];
  /** A folded entry: the decision whose pick settles it. A folded entry is never drawn. */
  into?: string;
  pick?: string | null;
  note?: string | null;
  decided?: string | null;
  components?: string[];
}

/** What an option's render is given. */
export interface RenderProps {
  option: DecisionOption;
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

/** The page's head: how many are still open. */
export function openCount(n: number): string {
  return n === 0 ? 'All settled' : `${WORDS[n] ?? n} open`;
}

/** 2026-12-09 as 9 Dec 2026. */
export function day(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] ?? '';
  return `${d} ${month} ${y}`;
}
