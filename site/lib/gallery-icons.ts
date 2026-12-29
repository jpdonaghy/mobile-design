import icons from './icons.g.json' with { type: 'json' };

// Resolve by Aura name at build time. The site and retained player each
// serve the same subset from their own Flutter assets.
export function galleryIcons(font: string) {
  const names = ['info', 'check', 'warning', 'checkCircle', 'cancelCircle', 'link', 'chatBubble', 'timeline', 'swapHoriz'];
  const variables = names.map(name => {
    const icon = icons.find(item => item.name === name);
    if (!icon) throw Error('Unknown Aura glyph ' + name);
    return '--glyph-' + name + ':"' + icon.glyph + '"';
  });
  return '@font-face{font-family:AuraGlyphs;src:url("' + font + '") format("opentype");font-display:block}' +
    ':root{' + variables.join(';') + '}';
}
