import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The ring's stroke (badge.md, States: Pulse).
const double _ringStroke = 1;

/// The ring grows to this many times the dot (badge.md, States: Pulse).
const double _ringScale = 2;

/// The ring's curve, as the spec names it (badge.md, Motion).
const Curve _ringCurve = Curves.easeOut;

/// A status dot, with an optional expanding ring behind it (badge.md, States: Pulse).
///
/// It takes [extent] of room: the pulse box when [pulse] is true and [boxed] says the dot stands
/// alone, else the dot's own diameter (the ring then paints past its box).
class BadgeDot extends StatefulWidget {
  const BadgeDot({
    super.key,
    required this.diameter,
    required this.pulseExtent,
    required this.color,
    required this.pulse,
    required this.boxed,
  });

  final double diameter;
  final double pulseExtent;
  final Color color;
  final bool pulse;

  /// True when the dot is the whole badge and holds the pulse box while pulsing.
  final bool boxed;

  @override
  State<BadgeDot> createState() => _BadgeDotState();
}

class _BadgeDotState extends State<BadgeDot> with SingleTickerProviderStateMixin {
  late final AnimationController _ring = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1),
  );
  bool _running = false;

  bool get _wants => widget.pulse && !(MediaQuery.maybeDisableAnimationsOf(context) ?? false);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(BadgeDot oldWidget) {
    super.didUpdateWidget(oldWidget);
    _sync();
  }

  void _sync() {
    _ring.duration = context.aura.motion.badgePulse;
    final bool wants = _wants;
    if (wants && !_running) {
      _running = true;
      _ring.repeat();
    } else if (!wants && _running) {
      _running = false;
      // The ring in flight finishes and fades; then the dot holds still.
      if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
        _ring.value = 0;
        _ring.stop();
      } else {
        _ring.forward();
      }
    }
  }

  @override
  void dispose() {
    _ring.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final double d = widget.diameter;
    final double extent = widget.boxed && widget.pulse ? widget.pulseExtent : d;
    final Widget dot = AuraPart(
      id: 'dot',
      child: DecoratedBox(
        decoration: BoxDecoration(color: widget.color, shape: BoxShape.circle),
        child: SizedBox.square(dimension: d),
      ),
    );
    return SizedBox.square(
      dimension: extent,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: <Widget>[
          if (widget.pulse)
            // Behind the solid dot; the ring never takes layout room.
            Positioned.fill(
              child: IgnorePointer(
                child: AnimatedBuilder(
                  animation: _ring,
                  builder: (BuildContext context, Widget? _) => CustomPaint(
                    painter: _RingPainter(
                      t: _ringCurve.transform(_ring.value),
                      still: !_running && !_ring.isAnimating,
                      diameter: d,
                      color: widget.color,
                    ),
                  ),
                ),
              ),
            ),
          dot,
        ],
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter({required this.t, required this.still, required this.diameter, required this.color});

  final double t;
  final bool still;
  final double diameter;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (still) return;
    final double radius = diameter / 2 * (1 + (_ringScale - 1) * t);
    canvas.drawCircle(
      size.center(Offset.zero),
      radius - _ringStroke / 2,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = _ringStroke
        ..color = color.withValues(alpha: 1 - t),
    );
  }

  @override
  bool shouldRepaint(_RingPainter old) =>
      old.t != t || old.still != still || old.diameter != diameter || old.color != color;
}
