import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
import { collection } from './collection.mjs';
import { afterlight } from '../../tools/art/afterlight.mjs';
import { draft } from '../../tools/art/draft.mjs';
import { lustre } from './lustre.mjs';

const items = collection(await readFile(new URL('../../dist/index.html', import.meta.url), 'utf8'));
test('each study subject has one real page and a short caption', () => {
  assert.equal(items.length, 20);
  assert.equal(new Set(items.map((item) => item.href)).size, items.length);
  for (const item of items) assert.ok(item.note.length <= 36 && item.summary && item.terms, item.id);
});
for (const draw of [lustre, draft, afterlight]) {
  test(draw.name + ' has a distinct, decodable print for every subject', async () => {
    const images = new Set();
    for (const { id } of items) {
      const pixels = await sharp(Buffer.from(await draw(id)))
        .resize(150, 90)
        .ensureAlpha()
        .raw()
        .toBuffer();
      const alpha = pixels.filter((a, i) => i % 4 === 3 && a > 128);
      assert.ok(alpha.length > 100, id + ' should have a visible drawing');
      images.add(pixels.toString('base64'));
    }
    assert.equal(images.size, items.length);
  });
}
test('the particle exposure is repeatable', async () => {
  assert.deepEqual(await afterlight('glass-material'), await afterlight('glass-material'));
});
