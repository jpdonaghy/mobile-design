import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The dot's diameter and the ring round it (quick-links.md, Sizes / Dimensions).
const double _dotSize = 8;
const double _ringWidth = 2;

/// How far the dot's box rises above the icon's top and passes the icon's end edge
/// (quick-links.md, Sizes / Dimensions: "2 above" and "3 past").
const double _dotRise = 2;
const double _dotPast = 3;

/// The pulse copy grows to this many times the dot while it fades from [_pulseOpacity] to nothing
/// (quick-links.md, Motion).
const double _pulseScale = 2.6;
const double _pulseOpacity = 0.6;
const Curve _pulseCurve = Curves.easeOut;

/// The icon, with the unread dot on its top end corner and the pulse over both
/// (quick-links.md, Anatomy 4 to 6).
///
/// The dot adds no width: it hangs off the icon's box, and the pulse paints past it.
class QuickLinkIconWithDot extends StatefulWidget {
  const QuickLinkIconWithDot({super.key, required this.icon, required this.iconSize, required this.unread});

  final Widget icon;
  final double iconSize;
  final bool unread;

  @override
  State<QuickLinkIconWithDot> createState() => _QuickLinkIconWithDotState();
}

class _QuickLinkIconWithDotState extends State<QuickLinkIconWithDot> with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1),
  );

  bool get _wants => widget.unread && !(MediaQuery.maybeDisableAnimationsOf(context) ?? false);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(QuickLinkIconWithDot oldWidget) {
    super.didUpdateWidget(oldWidget);
    _sync();
  }

  void _sync() {
    _pulse.duration = context.aura.motion.badgePulse;
    if (_wants) {
      if (!_pulse.isAnimating) _pulse.repeat();
    } else {
      // It stops with the dot and under reduced motion, with nothing left drawn.
      _pulse
        ..stop()
        ..value = 0;
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color dotColor = aura.colors.info.color;
    final Color ringColor = aura.colors.surfaces.surface;
    final Widget icon = SizedBox.square(dimension: widget.iconSize, child: widget.icon);
    if (!widget.unread) return icon;
    return SizedBox.square(
      dimension: widget.iconSize,
      child: Stack(
        clipBehavior: Clip.none,
        children: <Widget>[
          Positioned.fill(child: widget.icon),
          PositionedDirectional(
            top: -_dotRise - _ringWidth,
            end: -_dotPast - _ringWidth,
            child: DecoratedBox(
              // The ring is drawn round the 8 box, in the pill's own fill.
              decoration: BoxDecoration(color: ringColor, shape: BoxShape.circle),
              child: Padding(
                padding: const EdgeInsets.all(_ringWidth),
                child: AuraPart(
                  id: 'unread-dot',
                  child: DecoratedBox(
                    decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
                    child: const SizedBox.square(dimension: _dotSize),
                  ),
                ),
              ),
            ),
          ),
          if (_wants)
            PositionedDirectional(
              top: -_dotRise,
              end: -_dotPast,
              width: _dotSize,
              height: _dotSize,
              child: IgnorePointer(
                child: AnimatedBuilder(
                  animation: _pulse,
                  builder: (BuildContext context, Widget? _) => CustomPaint(
                    painter: _PulsePainter(t: _pulseCurve.transform(_pulse.value), color: dotColor),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _PulsePainter extends CustomPainter {
  _PulsePainter({required this.t, required this.color});

  final double t;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    // At rest the copy is the dot itself, hidden under it; draw nothing.
    if (t == 0) return;
    final double radius = size.width / 2 * (1 + (_pulseScale - 1) * t);
    canvas.drawCircle(
      size.center(Offset.zero),
      radius,
      Paint()..color = color.withValues(alpha: _pulseOpacity * (1 - t)),
    );
  }

  @override
  bool shouldRepaint(_PulsePainter old) => old.t != t || old.color != color;
}
