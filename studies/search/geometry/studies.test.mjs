import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { svg } from '../../../tools/art/drawing.mjs';
import { scenes, sheet, titles } from '../../../tools/art/geometry/scenes.mjs';
import { component, measuredSubjects } from '../../../tools/art/geometry/subjects.mjs';
import captures from '../../../tools/art/geometry/reference/measurements.json' with { type: 'json' };

const pixels = (input) =>
  sharp(Buffer.from(input)).resize(300, 180).flatten({ background: '#000' }).greyscale().raw().toBuffer();

test('every measured subject has three matching frames with visible ink', async () => {
  assert.deepEqual(measuredSubjects.map(({ id }) => id).sort(), Object.keys(captures).sort());
  for (const { id } of measuredSubjects) {
    const { reference, draft, afterlight, marks } = await component(id);
    assert.doesNotMatch(draft + marks, /NaN|Infinity|undefined/);
    for (const image of [reference, draft, afterlight]) {
      const { width, height } = await sharp(Buffer.from(image)).metadata();
      assert.equal(width * 3, height * 5);
      const ink = await pixels(image);
      assert.ok(ink.filter((v) => v > 90).length > 80, id);
    }
  }
});

test('switch and button outlines follow Flutter through the rounded corners', async () => {
  for (const id of ['switch', 'button']) {
    const { reference, marks, draft } = await component(id);
    const real = await pixels(reference),
      exposures = [await pixels(svg(marks)), await pixels(draft)];
    // Compare the edge in two dimensions. A horizontal scan alone amplifies
    // subpixel differences where the top and bottom round into the sides.
    const checkEdge = (index) => {
      for (const ink of exposures) {
        assert.ok(
          [-301, -300, -299, -1, 0, 1, 299, 300, 301].some((d) => ink[index + d] > 105),
          id + ' at ' + (index % 300) + ', ' + Math.floor(index / 300),
        );
      }
    };
    for (const horizontal of [true, false]) {
      const run = horizontal ? 300 : 180;
      for (let i = 0; i < real.length / run; i++) {
        const indices = Array.from({ length: run }, (_, j) => (horizontal ? 300 * i + j : 300 * j + i));
        const filled = indices.filter((at) => real[at] > 130);
        if (!filled.length) continue;
        checkEdge(filled[0]);
        checkEdge(filled.at(-1));
      }
    }
  }
});

test('Signature and every scene have a static Draft illustration', async () => {
  assert.deepEqual([...scenes].sort(), Object.keys(titles).sort());
  const distinct = new Set();
  for (const id of scenes) {
    const svg = sheet(id);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<animate|<script|<filter|<image/);
    const ink = await sharp(Buffer.from(svg)).resize(480, 300).extractChannel('alpha').raw().toBuffer();
    assert.ok(ink.filter((v) => v > 90).length > 360, id);
    distinct.add(ink.toString('base64'));
  }
  assert.equal(distinct.size, scenes.length);
});
