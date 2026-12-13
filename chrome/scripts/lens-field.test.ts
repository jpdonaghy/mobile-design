import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bezelProfile, lensCore, lensField } from './lens-field.ts';

const shape = { width: 120, height: 36, radius: 18, bezel: 6, depth: 8 };

function at(field: ReturnType<typeof lensField>, x: number, y: number) {
  const i = (y * field.width + x) * 4;
  return { r: field.data[i] ?? -1, g: field.data[i + 1] ?? -1, a: field.data[i + 3] ?? -1 };
}

test('the bezel profile peaks at 1 and dies away towards the flat', () => {
  const profile = bezelProfile(256);
  assert.equal(profile.length, 256);
  assert.ok(Math.abs(Math.max(...profile) - 1) < 1e-6);
  assert.ok(Math.min(...profile) >= 0);
  assert.ok((profile[255] ?? 1) < 0.01, 'no bend where the glass is flat');
  assert.ok((profile[0] ?? 0) > (profile[128] ?? 1), 'bends most near the edge');
});

test('the field is as large as the shape, and opaque', () => {
  const field = lensField({ ...shape, width: 119.4, height: 35.2 });
  assert.equal(field.width, 120);
  assert.equal(field.height, 36);
  assert.equal(field.data.length, 120 * 36 * 4);
  assert.equal(at(field, 60, 18).a, 255);
});

test('the flat middle does not bend', () => {
  const field = lensField(shape);
  assert.deepEqual(at(field, 60, 18), { r: 128, g: 128, a: 255 });
});

test('each edge samples towards the centre', () => {
  // Straight sides, so the normal at mid-side is exactly horizontal or vertical.
  const field = lensField({ width: 120, height: 60, radius: 12, bezel: 6, depth: 8 });
  const left = at(field, 1, 30);
  const right = at(field, 118, 30);
  const top = at(field, 60, 1);
  const bottom = at(field, 60, 58);
  assert.ok(left.r > 128 && left.g === 128, 'left edge looks right');
  assert.ok(right.r < 128 && right.g === 128, 'right edge looks left');
  assert.ok(top.g > 128 && top.r === 128, 'top edge looks down');
  assert.ok(bottom.g < 128 && bottom.r === 128, 'bottom edge looks up');
});

test('the field is mirror-symmetric', () => {
  const field = lensField(shape);
  for (const [x, y] of [[2, 5], [9, 30], [40, 2], [100, 33]] as const) {
    const here = at(field, x, y);
    const acrossX = at(field, field.width - 1 - x, y);
    const acrossY = at(field, x, field.height - 1 - y);
    assert.equal(here.r - 128, 128 - acrossX.r);
    assert.equal(here.g, acrossX.g);
    assert.equal(here.g - 128, 128 - acrossY.g);
  }
});

test('the blur is cut half its reach in from the edge', () => {
  assert.deepEqual(lensCore({ width: 320, height: 200, blur: 5, reach: 15 }), { inset: 7.5, blur: 5 });
  // No reach: the blur runs to the edge.
  assert.deepEqual(lensCore({ width: 320, height: 200, blur: 5, reach: 0 }), { inset: 0, blur: 5 });
});

test('less frost is a lighter blur, and none is no blur', () => {
  assert.deepEqual(lensCore({ width: 320, height: 200, blur: 5, frost: 0.5, reach: 15 }), { inset: 7.5, blur: 2.5 });
  assert.equal(lensCore({ width: 320, height: 200, blur: 5, frost: 0, reach: 15 }), undefined);
  assert.equal(lensCore({ width: 320, height: 200, blur: 0, reach: 15 }), undefined);
});

test('a small shape keeps half of itself as middle', () => {
  assert.deepEqual(lensCore({ width: 120, height: 20, blur: 2, reach: 40 }), { inset: 5, blur: 2 });
});

test('scale reproduces the requested depth', () => {
  const field = lensField(shape);
  // feDisplacementMap moves by scale * (channel / 255 - 0.5); the channel swings 127 either way.
  assert.ok(Math.abs((field.scale * 127) / 255 - shape.depth) < 1e-9);
});

test('no bezel means no lens', () => {
  const field = lensField({ ...shape, bezel: 0 });
  for (const [x, y] of [[0, 0], [1, 18], [60, 0], [119, 35]] as const) {
    assert.deepEqual(at(field, x, y), { r: 128, g: 128, a: 255 });
  }
});

test('a bezel wider than the shape is clamped, not broken', () => {
  const field = lensField({ width: 20, height: 12, radius: 6, bezel: 40, depth: 8 });
  assert.ok(at(field, 0, 6).r > 128);
  assert.ok(at(field, 19, 6).r < 128);
  for (const value of field.data) assert.ok(Number.isFinite(value));
});
