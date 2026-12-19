import { backdrop, rotation } from './catalog.ts';

export const signatureHold = 5000;
export const sceneHold = 7000;
// The study's stagger and easing are already built into the particle shader.
export const travel = 3750;
const period = signatureHold + 2 * travel + sceneHold;

/** Start a review at a particular subject and keep the normal rotation order. */
export function startIndex(first?: string | null) {
  const scene = backdrop(first ?? '');
  return scene && scene !== 'signature' ? rotation.indexOf(scene) : 0;
}

/** One trip out and back per subject. Only visible time advances the clock. */
export class SearchCycle {
  private index: number;
  private elapsed = 0;
  private last: number | undefined;

  constructor(first?: string | null) {
    this.index = startIndex(first);
  }

  get subject() {
    return rotation[this.index]!;
  }

  // Let the renderer sleep until the first particle leaves the lettering.
  get rest() {
    return Math.max(0, signatureHold - this.elapsed);
  }

  // Frame each drawing's original pose halfway through its hold. In
  // particular the Shorebreak crest has time to rise, curl and fall.
  get sceneTime() {
    return (this.elapsed - signatureHold - travel - sceneHold / 2) / 1000;
  }

  private measure(now: number) {
    if (this.last !== undefined) this.elapsed += Math.max(0, now - this.last);
  }

  pause(now: number) {
    this.measure(now);
    this.last = undefined;
  }

  advance(now: number) {
    this.measure(now);
    this.last = now;
    if (this.elapsed >= period) {
      this.index = (this.index + 1) % rotation.length;
      this.elapsed = 0;
    }
    const moving = Math.min(this.elapsed - signatureHold, period - this.elapsed);
    return Math.max(0, Math.min(1, moving / travel));
  }
}
