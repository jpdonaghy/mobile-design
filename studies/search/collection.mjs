// Study captions fit a search tile. Keep the complete Aura summary and terms for search.
export const selection = [
  ['color', 'Swatches from light to dark.'],
  ['typography', 'One family, eleven styles.'],
  ['glass-material', 'Light, blur and translucency.'],
  ['motion', 'Timing and easing curves.'],
  ['switch', 'Turn a setting on or off.'],
  ['date-picker', 'Choose a day or a range.'],
  ['radii-elevation-surfaces', 'Corners, shadows and depth.', 'Radii, elevation and surfaces'],
  ['progress-ring', 'Show how much is complete.'],
  ['clock', 'Track a shift and its breaks.'],
  ['iconography', 'A common grid and stroke.'],
  ['spacing-and-layout', 'Margins, gaps and alignment.'],
  ['rating', 'Score a selection with stars.'],
  ['button', 'Start an action.'],
  ['theming', 'Set the look of every screen.'],
  ['composition-and-containment', 'How blocks fit together.'],
  ['range-picker', 'Set a lower and upper limit.'],
  ['overlays', 'Stack dialogs, sheets and menus.'],
  ['interaction-and-accessibility', 'Touch targets and focus.'],
  ['avatar', 'Identify a person by initials.'],
  ['schedule', 'Review shifts across a week.'],
];

export const styles = ['Lustre', 'Draft', 'Afterlight', 'Current'];
export function collection(html) {
  const all = JSON.parse(html.match(/data-search-items[^>]*>(.*?)<\/script>/s)[1]);
  return selection.map(([id, note, title]) => {
    const original = all.find((i) => i.href.endsWith('/' + id + '/index.html'));
    if (!original) throw Error('Missing study subject ' + id);
    return { ...original, id, note, title: title || original.name };
  });
}
