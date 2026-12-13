/** A request for time off at its third step, as the Time off scene has it. */
export const request = [
  { name: 'Dates', words: 'Dec 21, 2026', state: 'done' },
  { name: 'Request type', words: 'Vacation', state: 'done' },
  { name: 'How much of each day?', words: 'Choose how it applies to each day.', state: 'now' },
  { name: 'Comment', state: 'next' },
  { name: 'Confirm', state: 'next' },
] as const;

/** An afternoon shift at 5:38 PM, as the Clock scenes have it. */
export const punches = [
  { name: 'In', words: '2:02 PM', state: 'done' },
  { name: 'Now', words: '5:38 PM', state: 'now' },
  { name: 'Meal 30m', words: '6:30 – 7:00 PM', state: 'next' },
  { name: 'Out', words: '10:30 PM', state: 'next' },
] as const;
