/**
 * Demo only: the variants the room pages through, as the gallery's own data would hold
 * them. The page, the stub and the canvases all read this one list.
 */
export interface Act {
  label: string;
  /** How much the variant asks for attention: the line above the component's name. */
  context: string;
  caption: string;
  /** The button's fill and label colours. null: none, and the theme's accent. */
  fill: string | null;
  ink: string | null;
  rows: { label: string; value: string; token?: string; swatch?: string }[];
}

const size = [
  { label: 'Height', value: '56', token: 'control-lg' },
  { label: 'Radius', value: '28', token: 'radius-pill' },
  { label: 'Inset', value: '24', token: 'space-6' },
];

export const ACTS: Act[] = [
  {
    label: 'Primary',
    context: 'High emphasis',
    caption: 'The one thing you want done on this screen.',
    fill: '#2f6fed',
    ink: '#ffffff',
    rows: [...size, { label: 'Fill', value: '#2f6fed', token: 'accent', swatch: '#2f6fed' }],
  },
  {
    label: 'Tinted',
    context: 'Medium emphasis',
    caption: 'A second choice, when there is one.',
    fill: '#e4ebfd',
    ink: '#1f4fd1',
    rows: [...size, { label: 'Fill', value: '#e4ebfd', token: 'accent-tint', swatch: '#e4ebfd' }],
  },
  {
    label: 'Plain',
    context: 'Low emphasis',
    caption: 'For what can wait.',
    fill: null,
    ink: null,
    rows: [...size, { label: 'Fill', value: 'None' }],
  },
  {
    label: 'Danger',
    context: 'Destructive',
    caption: 'It cannot be undone.',
    fill: '#e5484d',
    ink: '#ffffff',
    rows: [...size, { label: 'Fill', value: '#e5484d', token: 'danger', swatch: '#e5484d' }],
  },
];
