// Logical layout sizes for the preview, independent of browser scale.
export const profiles = {
  iphone:   { width: 360, height: 720 },
  duo:      { width: 890, height: 626, action: 'Fold', alternate: 'cover' },
  cover:    { width: 466, height: 678, action: 'Unfold', alternate: 'duo' },
  ipad:     { width: 1152, height: 864, action: 'Rotate', alternate: 'portrait' },
  portrait: { width: 864, height: 1152, action: 'Rotate', alternate: 'ipad' },
};

// A feature screen keeps the same proportions in both directions of the journey.
export function fitDevice(canvas, shell, profile) {
  const { width, height } = profiles[profile];
  const tablet = profile === 'ipad' || profile === 'portrait';
  const bezel = tablet ? 28 : profile === 'duo' ? 12 : 11;
  const corners = Math.min(width, height) * (tablet ? .047 : profile === 'duo' ? .073 : profile === 'cover' ? .112 : .153);
  const scale = Math.min(canvas.clientWidth / (width + 2 * bezel), canvas.clientHeight / (height + 2 * bezel), 1.18);
  shell.style.setProperty('--reel-bezel', bezel * scale + 'px');
  shell.style.setProperty('--reel-r', corners * scale + 'px');
  shell.style.setProperty('--reel-well-h', height * scale + 'px');
  shell.style.width = (width + 2 * bezel) * scale + 'px';
  return scale;
}
