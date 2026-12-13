import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/aura_theme.dart';
import '../part/part.dart';
import 'icon_glyph.dart';
import 'icon_names.g.dart';

export 'icon_names.g.dart' show AuraIconName;

/// The box side when the caller gives none (icon.md, Sizes / Dimensions: default size).
const double _defaultSize = 22;

/// The nominal stroke the API carries and ignores (icon.md, Sizes / Dimensions: stroke).
const double _nominalStroke = 1.8;

/// The grid every glyph is authored on (iconography.md, Canvas / viewBox).
const double _grid = 24;

/// One icon from the closed set, in one flat colour, in a `size` x `size` box (icon.md).
///
/// Decorative: it adds nothing to semantics. The control around it, or the text beside it,
/// carries the label.
class AuraIcon extends StatelessWidget {
  const AuraIcon({
    super.key,
    required this.name,
    this.size = _defaultSize,
    this.color,
    this.filled = false,
    this.strokeWidth = _nominalStroke,
  });

  final AuraIconName name;

  /// The box side in logical pixels. The glyph scales with it, stroke included.
  final double size;

  /// A theme colour; null draws in `ink.primary`.
  final Color? color;

  /// Draws the solid glyph where the set maps one; otherwise the outline stays.
  final bool filled;

  /// Reserved. The glyphs carry their own stroke; this has no effect.
  final double strokeWidth;

  @override
  Widget build(BuildContext context) {
    final Color tint = color ?? context.aura.colors.ink.primary;
    final AuraIconGlyph glyph = auraIconGlyphs[name]!;

    Widget drawn = switch (glyph) {
      AuraFontGlyph(:final IconData outline, :final IconData? solid) => _FontGlyph(
        data: filled && solid != null ? solid : outline,
        size: size,
        color: tint,
      ),
      AuraPathGlyph(:final void Function(Path) trace) => CustomPaint(
        size: Size.square(size),
        painter: _TracedGlyphPainter(trace, tint),
      ),
    };
    if (glyph.mirrors && Directionality.maybeOf(context) == TextDirection.rtl) {
      drawn = Transform.flip(flipX: true, child: drawn);
    }
    if (glyph case AuraFontGlyph(:final double degrees) when degrees != 0) {
      drawn = Transform.rotate(angle: degrees * math.pi / 180, child: drawn);
    }

    return ExcludeSemantics(
      child: AuraPart(
        id: 'glyph',
        child: SizedBox.square(
          dimension: size,
          child: Center(child: drawn),
        ),
      ),
    );
  }
}

/// One character of the icon font, its em square laid exactly on the box.
class _FontGlyph extends StatelessWidget {
  const _FontGlyph({required this.data, required this.size, required this.color});

  final IconData data;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    // The font's em square is the 24-unit grid: a font size of `size` with a line exactly one em
    // tall puts the grid on the box. No inherited style, no text scaling: the box is `size`.
    return RichText(
      overflow: TextOverflow.visible,
      textDirection: TextDirection.ltr,
      text: TextSpan(
        text: String.fromCharCode(data.codePoint),
        style: TextStyle(
          inherit: false,
          color: color,
          fontSize: size,
          fontFamily: data.fontFamily,
          package: data.fontPackage,
          height: 1,
          leadingDistribution: TextLeadingDistribution.even,
        ),
      ),
    );
  }
}

/// Fills a vendored outline, traced on the 24-unit grid, scaled to the box.
class _TracedGlyphPainter extends CustomPainter {
  _TracedGlyphPainter(this.trace, this.color);

  final void Function(Path path) trace;
  final Color color;

  // The outlines never change: trace each once.
  static final Map<void Function(Path path), Path> _traced = <void Function(Path path), Path>{};

  @override
  void paint(Canvas canvas, Size size) {
    final Path path = _traced.putIfAbsent(trace, () {
      final Path path = Path();
      trace(path);
      return path;
    });
    canvas
      ..save()
      ..scale(size.width / _grid, size.height / _grid)
      ..drawPath(path, Paint()..color = color)
      ..restore();
  }

  @override
  bool shouldRepaint(_TracedGlyphPainter oldDelegate) =>
      oldDelegate.trace != trace || oldDelegate.color != color;
}
