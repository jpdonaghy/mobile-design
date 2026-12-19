// Logical layout sizes for the preview, independent of browser scale.
export const profiles = {
  iphone:   { width: 360, height: 720 },
  duo:      { width: 890, height: 626, action: 'Fold', alternate: 'cover' },
  cover:    { width: 466, height: 678, action: 'Unfold', alternate: 'duo' },
  ipad:     { width: 1152, height: 864, action: 'Rotate', alternate: 'portrait' },
  portrait: { width: 864, height: 1152, action: 'Rotate', alternate: 'ipad' },
};

// Key by the existing feature page scene, then the desired display profile.
// A scene ID uses the same Flutter host as the phone. Map multiple source
// scenes to one ID to combine them into a single adaptive view.
export const scenes = {
  // 'timecard-period': { duo: 'timecard-period-wide', ipad: 'timecard-calendar' },
};
