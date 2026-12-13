import 'dart:math' as math;

import 'package:aura/aura.dart';
// ignore: implementation_imports
import 'package:aura/src/components/icon/icon_glyph.dart';
// ignore: implementation_imports
import 'package:aura/src/components/icon/icon_names.g.dart';
import 'package:flutter/widgets.dart';

/// The grid every glyph is drawn on.
const double _grid = 24;

final Map<void Function(Path path), Path> _traced = <void Function(Path path), Path>{};

/// Paints one icon of the set straight onto a canvas, as [AuraIcon] draws it: in a [size] box
/// centred on [centre]. Glass reads pictures, and a picture is painted, so the icons a lens
/// passes over are painted here.
void paintAuraIcon(
  Canvas canvas,
  AuraIconName name,
  Offset centre,
  double size,
  Color color, {
  bool filled = false,
  bool rtl = false,
}) {
  final AuraIconGlyph glyph = auraIconGlyphs[name]!;
  canvas.save();
  canvas.translate(centre.dx, centre.dy);
  if (glyph.mirrors && rtl) canvas.scale(-1, 1);
  switch (glyph) {
    case AuraFontGlyph(:final IconData outline, :final IconData? solid, :final double degrees):
      if (degrees != 0) canvas.rotate(degrees * math.pi / 180);
      final IconData data = filled && solid != null ? solid : outline;
      final TextPainter painter = TextPainter(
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
        textDirection: TextDirection.ltr,
      )..layout();
      painter.paint(canvas, Offset(-painter.width / 2, -painter.height / 2));
      painter.dispose();
    case AuraPathGlyph(:final void Function(Path) trace):
      final Path path = _traced.putIfAbsent(trace, () {
        final Path path = Path();
        trace(path);
        return path;
      });
      canvas
        ..translate(-size / 2, -size / 2)
        ..scale(size / _grid)
        ..drawPath(path, Paint()..color = color);
  }
  canvas.restore();
}
