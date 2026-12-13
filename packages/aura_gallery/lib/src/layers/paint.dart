import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// The plane a piece rests on: a faint sheet the size of the whole component, drawn in the
/// piece's own plane, so a small piece reads as a sheet in space and not as loose paint.
class PlatePainter extends CustomPainter {
  PlatePainter({
    required this.rect,
    required this.fill,
    required this.edge,
    required this.edgeWidth,
    required this.strength,
  });

  final Rect rect;
  final Color fill;
  final Color edge;

  /// In the plane's own pixels; the caller divides by the camera's scale so it lands as a hairline.
  final double edgeWidth;

  /// 0 draws nothing.
  final double strength;

  @override
  void paint(Canvas canvas, Size size) {
    if (strength <= 0) return;
    canvas.drawRect(rect, Paint()..color = fill.withValues(alpha: fill.a * strength));
    canvas.drawRect(
      rect.deflate(edgeWidth / 2),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = edgeWidth
        ..color = edge.withValues(alpha: edge.a * strength),
    );
  }

  @override
  bool shouldRepaint(PlatePainter old) =>
      old.rect != rect ||
      old.fill != fill ||
      old.edge != edge ||
      old.edgeWidth != edgeWidth ||
      old.strength != strength;
}

/// The stack's shadow on the floor beneath it: one soft, blurred sheet the size of the
/// component, drawn in a plane below the base, so the exploded stack reads as an object in space.
class FloorPainter extends CustomPainter {
  FloorPainter({required this.rect, required this.color, required this.sigma, required this.strength});

  final Rect rect;
  final Color color;
  final double sigma;

  /// 0 draws nothing.
  final double strength;

  @override
  void paint(Canvas canvas, Size size) {
    if (strength <= 0) return;
    canvas.drawRect(
      rect,
      Paint()
        ..color = color.withValues(alpha: color.a * strength)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, sigma),
    );
  }

  @override
  bool shouldRepaint(FloorPainter old) =>
      old.rect != rect || old.color != color || old.sigma != sigma || old.strength != strength;
}

/// One label as it lands this frame.
@immutable
class PlacedLabel {
  const PlacedLabel({
    required this.id,
    required this.topLeft,
    required this.size,
    required this.anchor,
    required this.leader,
  });

  final String id;
  final Offset topLeft;
  final Size size;

  /// The point on the piece the leader runs to.
  final Offset anchor;
  final Color leader;

  Rect get rect => topLeft & size;
}

/// The leaders from the labels to their pieces, and the stack's corner rails, over the stack in
/// the view's own pixels. The labels themselves are text widgets above this.
class LabelsPainter extends CustomPainter {
  LabelsPainter({
    required this.labels,
    required this.direction,
    required this.gutterEdge,
    required this.guides,
    required this.guideColor,
  });

  final List<PlacedLabel> labels;
  final TextDirection direction;

  /// Where the leaders turn toward their pieces: the stack's side of the label column.
  final double gutterEdge;

  /// Pairs of points: the stack's corner rails, back corner to front corner.
  final List<(Offset, Offset)> guides;
  final Color guideColor;

  /// The gap between a label and its leader.
  static const double _clear = 8;

  /// The leader's dot on the piece.
  static const double _dot = 2.25;

  @override
  void paint(Canvas canvas, Size size) {
    final Paint rail = Paint()
      ..strokeWidth = 1
      ..color = guideColor;
    for (final (Offset a, Offset b) in guides) {
      _dashed(canvas, a, b, rail);
    }
    final bool rtl = direction == TextDirection.rtl;
    for (final PlacedLabel label in labels) {
      final Rect r = label.rect;
      final Offset start = Offset(rtl ? r.left - _clear : r.right + _clear, r.center.dy);
      final Offset elbow = Offset(gutterEdge, r.center.dy);
      final bool turns = rtl
          ? elbow.dx < start.dx && elbow.dx > label.anchor.dx
          : elbow.dx > start.dx && elbow.dx < label.anchor.dx;
      final Path path = Path()..moveTo(start.dx, start.dy);
      if (turns) path.lineTo(elbow.dx, elbow.dy);
      path.lineTo(label.anchor.dx, label.anchor.dy);
      canvas.drawPath(
        path,
        Paint()
          ..strokeWidth = 1
          ..style = PaintingStyle.stroke
          ..color = label.leader,
      );
      canvas.drawCircle(label.anchor, _dot, Paint()..color = label.leader);
    }
  }

  void _dashed(Canvas canvas, Offset a, Offset b, Paint paint) {
    const double dash = 3, gap = 4;
    final double length = (b - a).distance;
    if (length < 1) return;
    final Offset unit = (b - a) / length;
    for (double t = 0; t < length; t += dash + gap) {
      canvas.drawLine(a + unit * t, a + unit * math.min(t + dash, length), paint);
    }
  }

  @override
  bool shouldRepaint(LabelsPainter old) => true;
}
