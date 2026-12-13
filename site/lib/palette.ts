/**
 * The sandbox's colours for the word on the backdrop and for the logo studies: an ink, and
 * five rings from the body outwards. One list, so the two cannot drift apart. Demo only.
 */

export const INK = { dark: '#ffffff', light: '#0b0c10' } as const;

/**
 * The logo's letters. On a light ground they are an indigo, towards the trail's blue, and
 * softer than the word's black, so the dots beside them are the strongest thing there. The owner's
 * pick from six. On a dark ground they are white.
 */
export const LETTER = { dark: '#ffffff', light: '#262b4f' } as const;

export const RINGS = {
  dark: ['#ff3d8b', '#ff6a2e', '#ffc21a', '#19c3a6', '#2f8fff'],
  light: ['#ff2d87', '#ff5a1f', '#ffab00', '#00a88f', '#2f6fed'],
} as const;

/**
 * The list above is the sandbox's own: none of it is in the design system's palette. These
 * are sets that are, each an ink and five rings named by token, so the word's dots can be
 * made of the palette (particles.ts reads them as the page has them, in its theme and
 * palette). A set is chosen with `data-dot-colours` on the root, which `?colours=<name>`
 * sets on any page and the motion study's chooser sets there, to try one. The dots' own
 * colours, and the logo's lines with them, are the five the owner picked on the Decide page
 * (lib/dot-pick.ts, from specs/decisions.json); the list above stands in while there is no pick.
 */
const series = (n: number): string => `--aura-charts-categorical-series${n}`;
export const DOT_SETS = {
  /** The chart colours in the order the sandbox's rings run: warm at the body, cool outside. */
  spectrum: { name: 'Warm to cool', ink: '--aura-ink-primary', rings: [series(7), series(6), series(4), series(3), series(1)] },
  /** The chart colours as charts use them: the first five series, in order. */
  series: { name: 'Chart order', ink: '--aura-ink-primary', rings: [series(1), series(2), series(3), series(4), series(5)] },
  /** One hue: the charts' ramp, low at the body to high outside. */
  blues: {
    name: 'Blues',
    ink: '--aura-ink-primary',
    rings: ['low', 'low-mid', 'mid', 'high-mid', 'high'].map((step) => `--aura-charts-sequential-${step}`),
  },
} as const;
export type DotSet = keyof typeof DOT_SETS;
