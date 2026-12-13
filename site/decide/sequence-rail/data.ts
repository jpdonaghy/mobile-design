// What the cells on the Sequence rail cards say.
export interface Cell {
  kicker: string;
  label: string;
  amount?: string;
}

export const weeks: Cell[] = [
  { kicker: '2 weeks ago', label: 'Nov 22 – 28' },
  { kicker: 'Last week', label: 'Nov 29 – Dec 5' },
  { kicker: 'This week', label: 'Dec 6 – 12' },
  { kicker: 'Next week', label: 'Dec 13 – 19' },
  { kicker: 'In 2 weeks', label: 'Dec 20 – 26' },
];

export const periods: Cell[] = [
  { kicker: '2 periods ago', label: 'Oct 30 – Nov 12', amount: '80:00 hours' },
  { kicker: 'Last period', label: 'Nov 13 – 26', amount: '80:00 hours' },
  { kicker: 'Current period', label: 'Nov 27 – Dec 10', amount: '64:00 hours' },
  { kicker: 'Next period', label: 'Dec 11 – 24' },
];
