// Gallery order, optical centre and minimum visible width, in drawing units.
export const subjects = {
  shorebreak: [973, 459, 960],
  passage: [969, 400, 920],
  willow: [963, 405, 940],
  'northern-lights': [977, 402, 968],
  'event-horizon': [974, 384, 803],
  'moon-jelly': [965, 399, 755],
  totality: [965, 408, 760],
  wish: [902, 360, 779],
} as const;
export type Subject = keyof typeof subjects;
export type Backdrop = Subject | 'signature';
export const rotation = Object.keys(subjects) as Subject[];
export const names: readonly Backdrop[] = [...rotation, 'signature'];

/** Uniform among the other subjects, so a reload always feels fresh. */
export function randomSubject(previous?: string, draw = Math.random()): Subject {
  const choices = rotation.filter((name) => name !== previous);
  return choices[Math.floor(draw * choices.length)] ?? rotation[0]!;
}

// Preserve saved gallery links and the short names in the review collection.
const aliases = new Map<string, Subject>([
  ['water', 'shorebreak'],
  ['flight', 'passage'],
  ['maple', 'willow'],
  ['lights', 'northern-lights'],
  ['hole', 'event-horizon'],
  ['jelly', 'moon-jelly'],
  ['eclipse', 'totality'],
  ['seeds', 'wish'],
]);
export function backdrop(value?: string): Backdrop | undefined {
  if (!value) return;
  return names.find((name) => name === value) ?? aliases.get(value);
}

// The canopy, flock and foreground spruces fit inside this half-width.
export const landscapeCore = 440;

export function composition(name: Backdrop, width: number, height: number) {
  const narrow = width / height < 0.93;
  if (name === 'signature') {
    const zoom = narrow ? Math.min(width / 1160, height / 1270) : Math.min(width / 1500, height / 975);
    // On phones the search bar spans the entire name. Leave its baseline clear.
    const cy = narrow ? height * 0.5 - zoom * 203 - 18 : height * 0.477;
    return { x: 720, y: 408, cx: width * 0.5, cy, zoom, edgeScale: 0 };
  }
  if (name === 'willow' || name === 'passage' || name === 'northern-lights') {
    // Frame the whole landscape around its horizon. A single scale keeps the
    // moon round and the reflected branches aligned at every aspect ratio.
    const [x, y, span] = subjects[name];
    const depth = name === 'passage' ? 720 : 760;
    const zoom = Math.min(width / span, height / depth);
    const cy = height / 2 + Math.max(0, height - depth * zoom) * 0.14;
    // Beyond the authored panorama, open out only the outer banks and sky.
    // Leave a little overscan for the wind at either end of the 1920-unit scene.
    const halfSpan = 915;
    const edgeScale = Math.max(0, width / 2 - halfSpan * zoom) / (halfSpan - landscapeCore);
    return { x, y, cx: width / 2, cy, zoom, edgeScale };
  }
  if (narrow) {
    const [x, y, span] = subjects[name];
    const zoom = Math.min(width / span, height / 1270) * 0.95;
    return { x, y, cx: width * 0.74, cy: height * 0.68, zoom, edgeScale: 0 };
  }
  return {
    x: 960,
    y: 404,
    cx: width * 0.77,
    cy: height * 0.53,
    edgeScale: 0,
    zoom: Math.min(width / 1440, height / 883) * 1.07 * (name === 'wish' ? 0.92 : 1),
  };
}

// The still renderer uses the same projection as the vertex shader.
export function projectX(at: ReturnType<typeof composition>, x: number) {
  const dx = x - at.x;
  const extra = at.edgeScale ? dx - Math.max(-landscapeCore, Math.min(landscapeCore, dx)) : 0;
  return at.cx + dx * at.zoom + extra * at.edgeScale;
}
