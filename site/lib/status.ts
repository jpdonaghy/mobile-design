/** The same review state is shown on the board, live stage and written spec. */
export const statusLabels = {
  spec: 'Spec',
  built: 'Built',
  review: 'In review',
  certified: 'Certified',
} as const;

export type Status = keyof typeof statusLabels;
