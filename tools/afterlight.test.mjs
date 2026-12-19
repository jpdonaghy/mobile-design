// Run with node --test tools/afterlight.test.mjs from the project root.
import assert from 'node:assert/strict';
import test from 'node:test';
import { backdrop, composition, names, projectX, randomSubject, rotation } from '../site/lib/afterlight/catalog.ts';
import { draw } from '../site/lib/afterlight/drawings.js';
import { SearchCycle } from '../site/lib/afterlight/cycle.ts';

test('the gallery rotates the approved subjects and keeps old gallery links working', () => {
  assert.deepEqual(rotation, ['shorebreak', 'passage', 'willow', 'northern-lights', 'event-horizon', 'moon-jelly', 'totality', 'wish']);
  assert.equal(backdrop('water'), 'shorebreak');
  assert.equal(backdrop('maple'), 'willow');
  assert.equal(backdrop('hole'), 'event-horizon');
  assert.equal(backdrop('missing'), undefined);
  for (const name of names) assert.equal(backdrop(name), name);
});

test('every subject except the previous one has an equal share of the next draw', () => {
  for (const previous of [undefined, 'obsolete', ...names]) {
    const choices = rotation.filter(subject => subject !== previous);
    const draws = choices.map((_, i) => randomSubject(previous, (i + 0.5) / choices.length));
    assert.deepEqual(draws, choices);
    assert.equal(randomSubject(previous, 0), choices[0]);
    assert.equal(randomSubject(previous, 1 - Number.EPSILON), choices.at(-1));
  }
});

test('the main search screen holds Signature for 5s and each scene for 7s, reverses and loops through the whole gallery', () => {
  const cycle = new SearchCycle();
  let start = 1200;
  for (const subject of rotation) {
    assert.equal(cycle.subject, subject);
    assert.equal(cycle.advance(start), 0);
    assert.equal(cycle.rest, 5000);
    assert.equal(cycle.advance(start + 5000), 0);
    assert.equal(cycle.advance(start + 6875), 0.5);
    assert.equal(cycle.advance(start + 8750), 1);
    assert.equal(cycle.advance(start + 12250), 1);
    assert.equal(cycle.sceneTime, 0);
    assert.equal(cycle.advance(start + 15750), 1);
    assert.equal(cycle.advance(start + 17625), 0.5);
    start += 19500;
    assert.equal(cycle.advance(start), 0);
  }
  assert.equal(cycle.subject, rotation[0]);
});

test('a review link starts with Signature and continues past the requested subject', () => {
  for (const first of ['event-horizon', 'hole']) {
    const cycle = new SearchCycle(first);
    assert.equal(cycle.subject, 'event-horizon');
    assert.equal(cycle.advance(0), 0);
    assert.equal(cycle.advance(8750), 1);
    assert.equal(cycle.advance(19500), 0);
    assert.equal(cycle.subject, 'moon-jelly');
  }
  for (const invalid of ['signature', 'unknown', null]) assert.equal(new SearchCycle(invalid).subject, rotation[0]);
  const last = new SearchCycle('wish');
  last.advance(0);
  last.advance(19500);
  assert.equal(last.subject, rotation[0]);
});

test('pausing during a hold or a transition preserves the remaining visible time', () => {
  const cycle = new SearchCycle();
  cycle.advance(0);
  cycle.pause(2000);
  cycle.pause(5000);
  assert.equal(cycle.advance(32000), 0);
  assert.equal(cycle.rest, 3000);
  assert.equal(cycle.advance(36875), 0.5);
  cycle.pause(36875);
  assert.equal(cycle.advance(100000), 0.5);
  assert.equal(cycle.advance(101875), 1);
  assert.equal(cycle.subject, rotation[0]);
});

test('Signature clears the search control on portrait phones', () => {
  for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
    const { cy, zoom } = composition('signature', w, h);
    assert.ok(cy + 196 * zoom < h / 2);
  }
});

test('landscapes fill both edges without cropping or stretching the central subject', () => {
  for (const name of ['willow', 'passage', 'northern-lights']) {
    const { points } = draw(name);
    for (const [w, h] of [[390, 844], [1280, 800], [1920, 1080], [3440, 1440], [5120, 1440]]) {
      const at = composition(name, w, h);
      const label = `${name} at ${w}×${h}`;
      assert.equal(projectX(at, at.x), w / 2, label);
      assert.ok(Math.abs(projectX(at, at.x + 400) - w / 2 - 400 * at.zoom) < 1e-6, label);
      assert.ok(at.cy - 305 * at.zoom > 0 && at.cy + 285 * at.zoom < h, label);

      // Require a band of visible marks on both sides, beyond a stray star.
      let left = 0, right = 0;
      for (let i = 0; i < points.length; i += 12) {
        if (points[i + 3] < 0.1) continue;
        const y = at.cy + (points[i + 1] - at.y) * at.zoom;
        if (y < 0 || y > h) continue;
        const x = projectX(at, points[i]);
        if (x >= 0 && x < w * 0.03) left++;
        if (x <= w && x > w * 0.97) right++;
      }
      assert.ok(left > 80 && right > 80, label);
    }
  }
});

test('each point has a finite Signature origin and an unchanged destination on pages with a hero', () => {
  for (const name of rotation) {
    const { points, from, profile } = draw(name, true);
    assert.ok(points.length > 0 && points.length % 12 === 0, name);
    assert.equal(from.length, (points.length / 12) * 8, name);
    assert.ok(points.every(Number.isFinite) && from.every(Number.isFinite), name);
    const plain = draw(name);
    assert.equal(plain.from, null);
    assert.ok(Buffer.from(plain.points.buffer).equals(Buffer.from(points.buffer)), name);
    if (name === 'shorebreak' || name === 'northern-lights') {
      assert.equal(profile.length, 4 * (name === 'shorebreak' ? 192 : 2048));
      assert.ok(profile.every(Number.isFinite), name);
    } else assert.equal(profile, null);
  }
});
