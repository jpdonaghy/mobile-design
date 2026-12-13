import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/look.dart';

/// Moves all the time, so glass over a moving canvas can be judged. Under
/// `data-motion="reduced"` it holds one still frame and schedules no more.
final Specimen specimen = Specimen(
  id: 'pulse',
  variants: const <String>['orbs', 'bars'],
  builder: (BuildContext context, SpecimenArgs args) => Pulse(args: args),
);

class Pulse extends StatefulWidget {
  const Pulse({super.key, required this.args});

  final SpecimenArgs args;

  @override
  State<Pulse> createState() => _PulseState();
}

class _PulseState extends State<Pulse> with SingleTickerProviderStateMixin {
  late final AnimationController _clock = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 6),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      // Stop ticking and settle on one canonical still frame.
      _clock
        ..stop()
        ..value = 0;
    } else if (!_clock.isAnimating) {
      _clock.repeat();
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final look = Look.of(widget.args.environment);
    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        RepaintBoundary(
          child: CustomPaint(
            painter: _PulsePainter(
              clock: _clock,
              bars: widget.args.variant == 'bars',
              colors: <Color>[
                look.accent,
                const Color(0xFF34C759),
                const Color(0xFFFF375F),
                const Color(0xFF0A84FF),
              ],
            ),
          ),
        ),
        PositionedDirectional(
          start: look.gap + 4,
          bottom: look.gap + 2,
          child: Text(
            'pulse · ${widget.args.variant}',
            style: DefaultTextStyle.of(context).style.copyWith(fontWeight: FontWeight.w500),
          ),
        ),
      ],
    );
  }
}

class _PulsePainter extends CustomPainter {
  _PulsePainter({required this.clock, required this.bars, required this.colors}) : super(repaint: clock);

  final Animation<double> clock;
  final bool bars;
  final List<Color> colors;

  @override
  void paint(Canvas canvas, Size size) {
    // Hold a still frame a quarter of the way in when the clock is stopped at 0.
    final double t = (clock.value == 0 ? 0.25 : clock.value) * 2 * math.pi;
    final paint = Paint();
    if (bars) {
      const n = 9;
      final double w = size.width / (n * 1.6);
      for (var i = 0; i < n; i++) {
        final double h = size.height * (0.25 + 0.55 * (0.5 + 0.5 * math.sin(t * 2 + i * 0.7)));
        paint.color = colors[i % colors.length];
        final double x = (i + 0.3) * size.width / n;
        canvas.drawRRect(
          RRect.fromRectAndRadius(Rect.fromLTWH(x, size.height - h - 8, w, h), Radius.circular(w / 2)),
          paint,
        );
      }
    } else {
      final double r = math.min(size.width, size.height) * 0.22;
      for (var i = 0; i < colors.length; i++) {
        final double a = t + i * math.pi / 2;
        final center = Offset(
          size.width / 2 + math.cos(a) * size.width * 0.28,
          size.height / 2 + math.sin(a * 1.3) * size.height * 0.24,
        );
        paint.color = colors[i];
        canvas.drawCircle(center, r, paint);
      }
    }
  }

  @override
  bool shouldRepaint(_PulsePainter oldDelegate) => oldDelegate.bars != bars || oldDelegate.colors != colors;
}
