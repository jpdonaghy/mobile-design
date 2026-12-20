import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

/// A phone's status bar, over the head of every scene ([SceneView]): the clock at the
/// left, the camera's housing in the middle, and signal, wifi and battery at the right.
///
/// It is the device's, not the design system's: it stands over everything on the screen, does
/// not scroll, takes no pointer, is not read out, keeps its size whatever the text size, and
/// keeps its sides whatever the reading direction. The scene's top inset is its height, so a top
/// bar leaves room for it as it would on a phone. Its measures are steps of the spacing ladder,
/// its ink the theme's, its housing black.
class SceneStatusBar extends StatelessWidget {
  const SceneStatusBar({super.key});

  /// The bar's height, and the screen's top inset under it.
  static double heightOf(AuraThemeData aura) => aura.spacing.s9;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final Color ink = aura.colors.ink.primary;
    final wide = MediaQuery.sizeOf(context).shortestSide >= 600;
    // The housing: a third of the screen wide, centred on the bar's middle line.
    final Size housing = Size(spacing.s9 * 2, spacing.s7);
    final double glyph = spacing.s3;
    return IgnorePointer(
      child: ExcludeSemantics(
        child: MediaQuery.withNoTextScaling(
          child: Directionality(
            textDirection: TextDirection.ltr,
            child: SizedBox(
              height: heightOf(aura),
              child: Row(
                children: <Widget>[
                  if (wide) SizedBox(width: spacing.s7),
                  Expanded(
                    child: Align(
                      alignment: wide ? Alignment.centerLeft : Alignment.center,
                      child: Text(
                        '9:41',
                        maxLines: 1,
                        style: aura.typography.tabular(aura.typography.label).copyWith(color: ink),
                      ),
                    ),
                  ),
                  if (!wide)
                    SizedBox.fromSize(
                      size: housing,
                      child: const DecoratedBox(
                        decoration: ShapeDecoration(color: AuraRamp.black, shape: StadiumBorder()),
                      ),
                    ),
                  Expanded(
                    child: Align(
                      alignment: wide ? Alignment.centerRight : Alignment.center,
                      child: CustomPaint(
                        size: _Indicators.sizeFor(glyph),
                        painter: _Indicators(ink: ink, quiet: aura.colors.ink.secondary),
                      ),
                    ),
                  ),
                  if (wide) SizedBox(width: spacing.s7),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Signal, wifi and battery, left to right, each as tall as the box. Every length is a share of
/// that height.
class _Indicators extends CustomPainter {
  const _Indicators({required this.ink, required this.quiet});

  final Color ink;

  /// The battery's case and its cap.
  final Color quiet;

  static const double _signal = 1.5;
  static const double _wifi = 1.34;
  static const double _battery = 2.2;
  static const double _gap = 0.5;

  static Size sizeFor(double height) => Size(height * (_signal + _wifi + _battery + 2 * _gap), height);

  @override
  void paint(Canvas canvas, Size size) {
    final double g = size.height;
    final Paint fill = Paint()..color = ink;

    // Signal: four bars, each taller than the last.
    final double bar = g * 0.25;
    final double step = (g * _signal - bar) / 3;
    for (int i = 0; i < 4; i++) {
      final double tall = g * (0.4 + 0.2 * i);
      canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromLTWH(step * i, g - tall, bar, tall), Radius.circular(bar / 3)),
        fill,
      );
    }

    // Wifi: a wedge and two arcs over it, opening upward from the foot of the box.
    final Offset foot = Offset(g * (_signal + _gap + _wifi / 2), g);
    const double start = -math.pi * 3 / 4;
    const double sweep = math.pi / 2;
    canvas.drawPath(
      Path()
        ..moveTo(foot.dx, foot.dy)
        ..arcTo(Rect.fromCircle(center: foot, radius: g * 0.34), start, sweep, false)
        ..close(),
      fill,
    );
    final Paint arc = Paint()
      ..color = ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = g * 0.2;
    for (final double radius in <double>[g * 0.6, g * 0.9]) {
      canvas.drawArc(Rect.fromCircle(center: foot, radius: radius), start, sweep, false, arc);
    }

    // Battery: a case, its charge, and the cap at its end.
    final double left = g * (_signal + _wifi + 2 * _gap);
    final double line = g / 12;
    final Rect body = Rect.fromLTWH(left + line / 2, line / 2, g * 2 - line, g - line);
    canvas.drawRRect(
      RRect.fromRectAndRadius(body, Radius.circular(g * 0.3)),
      Paint()
        ..color = quiet
        ..style = PaintingStyle.stroke
        ..strokeWidth = line,
    );
    canvas.drawRRect(RRect.fromRectAndRadius(body.deflate(line * 2), Radius.circular(g * 0.17)), fill);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(left + g * 2 + line, g / 3, g * 0.12, g / 3),
        Radius.circular(g * 0.06),
      ),
      Paint()..color = quiet,
    );
  }

  @override
  bool shouldRepaint(_Indicators old) => old.ink != ink || old.quiet != quiet;
}
