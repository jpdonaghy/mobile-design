// All the plates share a 300 × 180 optical frame. No filters or embedded fonts.
export const tau = Math.PI * 2;
export const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
export const at = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)];
export const group = (transform, body, opacity = 1) =>
  '<g transform="' + transform + '" opacity="' + opacity + '">' + body + '</g>';
export const path = (d, fill = 'none', stroke = 'none', width = 1, alpha = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${alpha}"/>`;
export const line = (d, ink, width = 1, alpha = 1) => path(d, 'none', ink, width, alpha);
export const rect = (x, y, w, h, r, fill = 'none', stroke = 'none', sw = 1, a = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${a}"/>`;
export const circle = (x, y, r, fill = 'none', stroke = 'none', sw = 1, a = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${a}"/>`;
export const arc = (x, y, r, a, b) =>
  'M' + at(x, y, r, a) + 'A' + r + ',' + r + ' 0 ' + (b - a > Math.PI ? 1 : 0) + ' 1 ' + at(x, y, r, b);
export const star = (x, y, r, ratio = 0.5) =>
  'M' + Array.from({ length: 10 }, (_, i) => at(x, y, i % 2 ? r * ratio : r, (i / 10 - 0.25) * tau)).join('L') + 'Z';
export const upperA = 'M63 138 103 41H127L166 138H144L135 114H94L85 138ZM100 97H129L115 59Z';
export const lowerA =
  'M173 87C174 70 188 61 206 61C226 61 236 71 236 90V138H218V129C213 137 204 140 194 140C179 140 169 131 169 118C169 104 180 96 197 94L213 92Q218 91 218 86C218 79 212 76 204 76Q191 76 190 90ZM218 104 200 107C192 108 188 111 188 117C188 122 192 125 199 125C211 125 218 118 218 108Z';
export const arrow = 'M136 90H164 M153 79L164 90 153 101';
export const cal = (fn) => seq(28, (i) => fn(95 + (i % 7) * 18.4, 74 + Math.floor(i / 7) * 17, i));
export function svg(body, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 180" width="300" height="180" fill="none" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${body}</svg>`;
}
export function random(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export const dots = (count, seed, ink) => {
  const r = random(seed);
  return seq(count, () =>
    circle(15 + r() * 270, 12 + r() * 156, 0.25 + r() ** 3 * 0.82, ink, 'none', 0, 0.12 + r() * 0.55),
  );
};
