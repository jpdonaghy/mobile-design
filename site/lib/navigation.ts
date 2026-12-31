/** The gallery's own pages. Search, the masthead and the Lab index share these names and routes. */
export const design = [
  { name: 'Playground', route: 'playground', summary: 'Compose screens and connect data.' },
  { name: 'Tutorials', route: 'playground/build-schedule', summary: 'Learn Playground with Build Schedule and Design a feature.' },
];

const reviewPages = [
  { name: 'Board', route: 'board', summary: 'What is built, and what is next.' },
  { name: 'Decide', route: 'decide', summary: 'The choices waiting on the owner.' },
  { name: 'Gallery quality', route: 'quality', summary: 'Review artwork, anatomy, usage, accessibility and performance.' },
];

const labPage = { name: 'Lab', route: 'lab', summary: 'Gallery studies and glass samples.' };
const studyPages = [
  { name: 'Room', route: 'room', summary: 'A component’s room.' },
  { name: 'Parts', route: 'parts', summary: 'The room’s parts, one by one.' },
  { name: 'Search field study', route: 'field', summary: 'Explore the search transition.' },
  { name: 'Logo', route: 'logo', summary: 'The logo, in studies.' },
  { name: 'Backdrops', route: 'lab/backdrops', summary: 'Glass on different backgrounds.' },
  { name: 'Liquid glass', route: 'lab/glass', summary: 'Compare glass components.' },
  { name: 'Exploded view', route: 'lab/exploded', summary: 'Take a component apart.' },
  { name: 'Scenes', route: 'lab/scenes', summary: 'Components on full screens.' },
  { name: 'Usage cards', route: 'lab/when', summary: 'Compare ways to show when a component fits.' },
  { name: 'Motion study', route: 'lab/motion', summary: 'Try the gallery’s motion.' },
  { name: 'Maple', route: 'lab/maple', summary: 'Grow a tree.' },
  { name: 'Black hole', route: 'lab/blackhole', summary: 'Explore the disk and its light.' },
];

/** Route registration and every gallery link use the same selection. */
export function navigation(hide = '') {
  const valid = [...reviewPages, labPage].map(page => page.route);
  const hidden = new Set(hide.split(',').map(name => name.trim()).filter(Boolean));
  for (const name of hidden) {
    if (!valid.includes(name)) throw Error(`Unknown SITE_HIDE section "${name}". Valid sections: ${valid.join(', ')}.`);
  }

  const review = reviewPages.filter(page => !hidden.has(page.route));
  const lab = hidden.has(labPage.route) ? undefined : labPage;
  const studies = lab ? studyPages : [];
  const optional = lab ? [...review, lab, ...studies] : review;
  const sections = [{ label: 'Design', pages: design }, { label: 'Review', pages: review }]
    .filter(section => section.pages.length);
  return { review, lab, studies, sections, optional, galleryPages: [...design, ...optional] };
}

export const { review, lab, studies, sections, galleryPages } = navigation(import.meta.env?.SITE_HIDE);
