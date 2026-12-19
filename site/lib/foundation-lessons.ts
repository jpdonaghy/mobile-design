import type { Practice } from './authoring.ts';

// Editorial defaults for the custom exhibitions. A plain Foundation needs only its spec.
interface Lesson extends Practice {
  title: string;
  lead: string;
  exhibit?: 'Motion' | 'Icons' | 'Measure' | 'Materials' | 'Practice';
}
const lessons: Record<string, Lesson> = {
  motion: {
    title: 'Motion', exhibit: 'Motion',
    lead: 'A surface arrives quickly and settles softly. Try the same movement at different speeds.',
    rule: 'Press feedback starts immediately. Only the release eases back.',
    examples: ['switch', 'sheet', 'pressable'],
  },
  'spacing-and-layout': {
    title: 'Spacing and layout', exhibit: 'Measure',
    lead: 'Density changes the space around a control. Some measurements stay fixed.',
    rule: 'Keep the switch at its designed size. Give its row more room as density increases.',
    examples: ['switch', 'card', 'group'],
  },
  'composition-and-containment': {
    title: 'Composition', exhibit: 'Measure',
    lead: 'The closer two things belong together, the less space they need.',
    rule: 'Choose a relationship first. Aura calculates the distance for the current density.',
    examples: ['group', 'screen', 'section-header'],
  },
  iconography: {
    title: 'Iconography', exhibit: 'Icons',
    lead: 'One family of marks, drawn on a common grid. Pick a glyph to see its construction.',
    rule: 'Use a filled glyph for a selected destination when one exists. Only directional glyphs mirror.',
    examples: ['icon', 'nav-pill', 'button'],
  },
  'glass-material': {
    title: 'Glass', exhibit: 'Materials',
    lead: 'A pane lets the page show through. A lens follows your selection.',
    rule: 'Glass belongs on floating surfaces and moving selections. Keep reading surfaces solid.',
    examples: ['nav-pill', 'segmented-control', 'glass'],
  },
  'radii-elevation-surfaces': {
    title: 'Surface and depth', exhibit: 'Materials',
    lead: 'Corners describe the shape. A fine edge and a shadow describe where it sits.',
    rule: 'The card style controls its shadow and edge independently of its corner shape.',
    examples: ['card', 'sheet', 'toast'],
  },
  overlays: {
    title: 'Overlays', exhibit: 'Materials',
    lead: 'Follow the layers from the page to the surface that needs your attention.',
    rule: 'A scrim separates a modal surface from its page. A toast stays above both.',
    examples: ['sheet', 'confirm-dialog', 'toast'],
  },
  'interaction-and-accessibility': {
    title: 'Interaction and access', exhibit: 'Practice',
    lead: 'A small mark can have a generous target. Try the control with a pointer or the Tab key.',
    rule: 'A visible focus ring and a written state keep feedback clear without relying on color alone.',
    examples: ['focus-and-keyboard', 'pressable', 'switch'],
  },
  theming: {
    title: 'Theming', exhibit: 'Practice',
    lead: 'Change one setting at a time and watch the same screen respond.',
    rule: 'The component theme controls the example. Afterlight and Draft change how the gallery presents it.',
    examples: ['screen', 'card', 'segmented-control'],
  },
  typography: {
    title: 'Typography',
    lead: 'One family carries everything from a screen title to a shift time. Explore the shapes, then compare the roles at their actual size.',
    rule: 'Use a role for the meaning of the text. A component can give a specific part its own style, like the bold label on a selected tab.',
    examples: ['big-number', 'list-row', 'tabs'],
  },
};

export function lessonFor(id: string) {
  return Object.hasOwn(lessons, id) ? lessons[id] : undefined;
}
