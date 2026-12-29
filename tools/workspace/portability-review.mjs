// Seed a fixed comparison through the same store operations as the UI.
// One side uses captured Preview changes. The other uses an authored row.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { entries } from '../../site/lib/playground/model.ts';
import { designStore } from '../design-store.mjs';

// Standalone store tests must never create or change retained files in
// the designer's workspace. The full suite shares a disposable directory.
if (!process.env.AURA_TEST_PG_PORT || !process.env.AURA_WORKSPACE_RUNTIME) {
  const folder = mkdtempSync(join(tmpdir(), 'aura-player-'));
  process.env.AURA_WORKSPACE_RUNTIME = folder;
  after(() => rmSync(folder, { recursive: true, force: true }));
}

export async function fixedReview(connection) {
  const author = connection.forIdentity('local');
  const reviewer = connection.forIdentity('reviewer');
  const library = designStore();
  const feature = 'choice-' + randomUUID();
  await author.createFeature(feature, { name: 'Reopening', purpose: 'Compare repairs', brief: 'Choose a return path.' });
  const sides = [];
  for (const id of ['repair-desk', 'maintenance-log']) {
    const { document } = library.read('facilities-repairs', id);
    const { revision } = await author.save(feature, id, { document, revision: null, requestId: randomUUID() });
    const action = entries(document.layouts.phone).find(e => e.item.label === 'Reopen repair').item.id;
    const start = document.points?.length ? { point: document.points[0].id }
      : { row: document.tables[0].rows.find(row => Object.values(row.cells).includes('Loose handle')).id };
    sides.push({ feature, id, revision, action, ...start });
  }
  const id = randomUUID();
  const review = { title: randomUUID(), layout: 'tablet', scale: 1.5, sides };
  await author.createReview(id, review);
  const comment = { requestId: randomUUID(), side: 0, kind: 'comment', text: randomUUID() };
  const rejection = { requestId: randomUUID(), side: 1, kind: 'reject', seen: 1, text: randomUUID() };
  await reviewer.feedback(id, comment);
  await author.feedback(id, rejection);
  const fixed = await reviewer.review(id);
  const markers = [id, review.title, comment.text, comment.requestId, rejection.text, rejection.requestId];
  for (const text of [review.title, comment.text, rejection.text]) assert.ok(JSON.stringify(fixed).includes(text));
  return { id, feature, comment, fixed, markers };
}
