import { ink } from './ink.js';
import { letterOrigins, signature } from './signature.js';
import { moonJelly, totality, wish, eventHorizon } from './sky.js';
import { shorebreak, passage, fluidShore } from './coast.js';
import { willow, northernLights, mountainProfile } from './trees.js';

// The seeds are part of the artwork. Changing the order of the rotation
// must never move an individual star, feather or branch.
const drawings = {
  shorebreak: [shorebreak, 13, 177000],
  passage: [passage, 14, 163000],
  willow: [willow, 11, 195000],
  'northern-lights': [northernLights, 19, 192000],
  'event-horizon': [eventHorizon, 8, 151000],
  'moon-jelly': [moonJelly, 0, 100000],
  totality: [totality, 1, 72000],
  wish: [wish, 6, 53000],
  signature: [signature, 7, 61000],
};

/** @param {keyof typeof drawings} name */
export function draw(name, transition = false) {
  const [paint, seed, capacity] = drawings[name];
  const brush = ink(seed, capacity);
  paint(brush);
  const points = brush.readPoints();
  const from = transition ? letterOrigins(points) : null;
  const profile = name === 'shorebreak' ? fluidShore() : name === 'northern-lights' ? mountainProfile() : null;
  return { name, points, from, profile };
}
