import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';

/// The glyph's height past `s2`: 10 in all (big-number.md, Variants: "20 x 10 (`s5` x `s2 + 2`)").
const double _heightPastS2 = 2;

/// The polyline's stroke (big-number.md, Variants: "stroke 1.5").
const double _stroke = 1.5;

/// The five points, low to high (big-number.md, Variants: ascending `2,3,2,4,5`; descending
/// `5,4,5,3,2`).
const List<double> _rising = <double>[2, 3, 2, 4, 5], _falling = <double>[5, 4, 5, 3, 2];

/// A small made-up trend line beside the change, rising or falling with it, in its colour.
///
/// Time runs with the reading direction, so it mirrors in right to left, as the trend icon
/// does (iconography.md, `trendingUp`).
class Sparkline extends StatelessWidget {
  const Sparkline({super.key, required this.rising, required this.color});

  final bool rising;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final AuraSpacing spacing = context.aura.spacing;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    return CustomPaint(
      size: Size(spacing.s5, spacing.s2 + _heightPastS2),
      painter: _SparklinePainter(points: rising ? _rising : _falling, color: color, mirrored: rtl),
    );
  }
}

class _SparklinePainter extends CustomPainter {
  _SparklinePainter({required this.points, required this.color, required this.mirrored});

  final List<double> points;
  final Color color;
  final bool mirrored;

  @override
  void paint(Canvas canvas, Size size) {
    // The stroke's round ends stay inside the box: the line runs half a stroke in from each edge.
    const double inset = _stroke / 2;
    final double low = points.reduce((double a, double b) => a < b ? a : b);
    final double high = points.reduce((double a, double b) => a > b ? a : b);
    final double width = size.width - _stroke, height = size.height - _stroke;
    final Path line = Path();
    for (int i = 0; i < points.length; i++) {
      final double along = width * i / (points.length - 1);
      final double x = inset + (mirrored ? width - along : along);
      final double y = inset + height * (1 - (points[i] - low) / (high - low));
      i == 0 ? line.moveTo(x, y) : line.lineTo(x, y);
    }
    canvas.drawPath(
      line,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = _stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..isAntiAlias = true,
    );
  }

  @override
  bool shouldRepaint(_SparklinePainter old) =>
      old.color != color || old.mirrored != mirrored || !identical(old.points, points);
}
