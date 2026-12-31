import assert from 'node:assert/strict';
import test from 'node:test';
import { navigation } from '../site/lib/navigation.ts';

const routes = pages => pages.map(page => page.route);
const review = ['board', 'decide', 'quality'];
const all = navigation();

test('the default gallery includes Review, Lab and all its studies in search', () => {
  assert.deepEqual(navigation(''), all);
  assert.deepEqual(routes(all.review), review);
  assert.deepEqual(routes(all.studies).filter(route => !route.startsWith('lab/')), ['room', 'parts', 'field', 'logo']);
  assert.deepEqual(routes(all.galleryPages), ['playground', 'playground/build-schedule', 'playground/design-feature', ...review, 'lab', ...routes(all.studies)]);
  assert.deepEqual(all.sections[0].pages.map(page => page.name), ['Playground', 'Tutorials']);
});

for (const section of [...review, 'lab']) {
  test(`hiding ${section} removes just that section from navigation and search`, () => {
    const nav = navigation(section);
    assert.deepEqual(routes(nav.review), review.filter(route => route !== section));
    assert.equal(nav.lab?.route, section === 'lab' ? undefined : 'lab');
    assert.deepEqual(nav.studies, section === 'lab' ? [] : all.studies);
    const omitted = section === 'lab' ? ['lab', ...routes(all.studies)] : [section];
    assert.deepEqual(routes(nav.galleryPages), routes(all.galleryPages).filter(route => !omitted.includes(route)));
  });
}

test('empty groups disappear and unknown sections list the valid choices', () => {
  const nav = navigation('board, decide,quality,lab');
  assert.deepEqual(nav.sections.map(group => group.label), ['Design']);
  assert.deepEqual(nav.optional, []);
  assert.throws(() => navigation('board,room'), /SITE_HIDE.*room.*board, decide, quality, lab/);
});
