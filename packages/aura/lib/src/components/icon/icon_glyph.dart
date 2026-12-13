import 'package:flutter/widgets.dart';

/// What one `AuraIconName` draws. The table of them is generated (`icon_names.g.dart`).
@immutable
sealed class AuraIconGlyph {
  const AuraIconGlyph();

  /// Whether the glyph flips in a right-to-left layout (the foundation's "Mirrors in RTL" column).
  bool get mirrors;
}

/// A glyph of the MaterialIcons font, optionally with a solid form and a fixed turn.
final class AuraFontGlyph extends AuraIconGlyph {
  const AuraFontGlyph(this.outline, {this.solid, this.degrees = 0});

  /// Its `matchTextDirection` carries the table's mirroring, not the SDK's.
  final IconData outline;

  /// The glyph `filled: true` draws, when the set maps one.
  final IconData? solid;

  /// A fixed turn, clockwise positive. A turned glyph is never mirrored.
  final double degrees;

  @override
  bool get mirrors => outline.matchTextDirection;
}

/// A vendored outline traced on the font's 24-unit grid, for the glyphs the font lacks.
final class AuraPathGlyph extends AuraIconGlyph {
  const AuraPathGlyph(this.trace, {this.mirrors = false});

  /// Adds the outline to a path in grid units (0 to 24 on both axes), filled non-zero.
  final void Function(Path path) trace;

  @override
  final bool mirrors;
}
