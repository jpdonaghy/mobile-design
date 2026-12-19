// Logical layout sizes for the preview, independent of browser scale.
export const profiles = {
  iphone:   { width: 360, height: 720 },
  duo:      { width: 890, height: 626, action: 'Fold', alternate: 'cover' },
  cover:    { width: 466, height: 678, action: 'Unfold', alternate: 'duo' },
  ipad:     { width: 1152, height: 864, action: 'Rotate', alternate: 'portrait' },
  portrait: { width: 864, height: 1152, action: 'Rotate', alternate: 'ipad' },
};
