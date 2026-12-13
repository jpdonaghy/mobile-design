import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The arc's longest length, in turns: also the still frame under reduced motion
/// (motion.md, Reduced motion: `spinnerStillValue`).
const double _arc = 0.75;

/// The shortest the arc gets, in turns, so a dot always shows. Not in the spec.
const double _minArc = 0.02;

/// Cycles in one loop of the clock. Each cycle moves the arc on by [_arc] turns, so four cycles
/// end where the loop began (4 x 0.75 = 3 turns).
const int _cycles = 4;

/// Whole turns the arc drifts per loop on top of that, so its head never stands still.
const int _drift = 1;

/// The two sizes of the spinner on its own (spinner.md, On its own).
enum AuraSpinnerSize {
  /// A `spinnerSm` arc with the label after it on the same line: beside a line of words.
  sm,

  /// A `spinnerMd` arc with the label under it, centred: for a region.
  md,
}

/// A spinner: an indeterminate circular progress arc (spinner.md).
///
/// The bare form, inside a control, is the arc alone in one flat colour in a `size` x `size`
/// box. The arc shrinks to a dot and grows back to three quarters of a turn on `motion.standard`
/// while it turns. It starts at its longest, from the top, which is also the frame it holds still
/// on under reduced motion. It says nothing to a screen reader: whatever shows it says what is
/// busy.
///
/// [AuraSpinner.status] stands on its own, with words.
class AuraSpinner extends StatelessWidget {
  const AuraSpinner({super.key, required double this.size, required double this.stroke, required Color this.color})
    : label = null,
      _status = AuraSpinnerSize.sm,
      delay = null,
      liveRegion = false;

  /// The spinner on its own: the arc in `brand.primary` with [label] beside it ([AuraSpinnerSize.sm])
  /// or under it ([AuraSpinnerSize.md]).
  ///
  /// For [delay] (default `motion.waitDelay`) it draws nothing and says nothing but keeps its
  /// room, then fades in. Once shown it is one node, the label, announced as it appears unless
  /// [liveRegion] is false.
  const AuraSpinner.status({
    super.key,
    required String this.label,
    AuraSpinnerSize size = AuraSpinnerSize.sm,
    this.delay,
    this.liveRegion = true,
  }) : _status = size,
       size = null,
       stroke = null,
       color = null;

  /// The side of the bare form's square box, the stroke included. Null on its own, where the
  /// [AuraSpinnerSize] sets it.
  final double? size;

  /// The bare form's arc thickness. Null on its own.
  final double? stroke;

  /// The bare form's one flat colour. Null on its own.
  final Color? color;

  /// What is waiting, drawn as written. Null for the bare form.
  final String? label;

  /// How long it shows nothing before it appears; null is `motion.waitDelay`. On its own only.
  final Duration? delay;

  /// Whether the label is announced when it appears. On its own only.
  final bool liveRegion;

  final AuraSpinnerSize _status;

  @override
  Widget build(BuildContext context) {
    final String? words = label;
    if (words == null) {
      return AuraPart(
        id: 'arc',
        child: _Arc(size: size!, stroke: stroke!, color: color!),
      );
    }
    return _Status(label: words, size: _status, delay: delay, liveRegion: liveRegion);
  }
}

/// The spinner on its own: waits out its delay unseen, then fades in and speaks once.
class _Status extends StatefulWidget {
  const _Status({required this.label, required this.size, required this.delay, required this.liveRegion});

  final String label;
  final AuraSpinnerSize size;
  final Duration? delay;
  final bool liveRegion;

  @override
  State<_Status> createState() => _StatusState();
}

class _StatusState extends State<_Status> with SingleTickerProviderStateMixin {
  late final AnimationController _fade = AnimationController(vsync: this);
  late final CurvedAnimation _opacity = CurvedAnimation(parent: _fade, curve: context.aura.motion.easeOut);

  /// The frame the wait began on, so a new delay counts from there and not from the rebuild.
  Duration? _began;
  Timer? _timer;
  bool _shown = false;
  bool _still = false;

  static Duration get _now => SchedulerBinding.instance.currentSystemFrameTimeStamp;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final AuraMotion motion = context.aura.motion;
    _fade.duration = motion.durBase;
    _opacity.curve = motion.easeOut;
    _still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (_began == null) {
      _began = _now;
      _arm();
    } else if (_still && _shown) {
      _fade.value = 1;
    }
  }

  @override
  void didUpdateWidget(_Status old) {
    super.didUpdateWidget(old);
    // Once it shows it stays: a wait that is already on screen does not hide again.
    if (!_shown && widget.delay != old.delay) _arm();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _opacity.dispose();
    _fade.dispose();
    super.dispose();
  }

  /// Waits out what is left of the delay, or appears now if none is left. Called while building,
  /// so it changes state without asking for another build.
  void _arm() {
    _timer?.cancel();
    _timer = null;
    final Duration left = (widget.delay ?? context.aura.motion.waitDelay) - (_now - _began!);
    if (left <= Duration.zero) {
      _appear();
    } else {
      _timer = Timer(left, () => setState(_appear));
    }
  }

  void _appear() {
    _timer = null;
    _shown = true;
    if (_still) {
      _fade.value = 1;
    } else {
      _fade.forward();
    }
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final bool small = widget.size == AuraSpinnerSize.sm;
    final double side = small ? spacing.spinnerSm : spacing.spinnerMd;
    final double stroke = small ? spacing.spinnerStrokeSm : spacing.spinnerStrokeMd;
    final TextStyle style = aura.typography.bodySmall(color: aura.colors.ink.secondary);

    // Before it shows, an empty box of the same size holds the arc's place; the arc starts
    // turning, from its first frame, only when it appears.
    final Widget arc = AuraPart(
      id: 'arc',
      child: _shown
          ? _Arc(size: side, stroke: stroke, color: aura.colors.brand.primary)
          : SizedBox.square(dimension: side),
    );
    final Widget words = AuraPart(
      id: 'label',
      child: Text(widget.label, style: style, textAlign: small ? TextAlign.start : TextAlign.center),
    );

    final Widget body;
    if (small) {
      // The arc sits on the label's first line, centred on it, however large the text and
      // however many lines it wraps to.
      final double line = MediaQuery.textScalerOf(context).scale(style.fontSize!) * style.height!;
      body = Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: spacing.s2,
        children: <Widget>[
          SizedBox(
            width: side,
            height: math.max(line, side),
            child: Center(child: arc),
          ),
          Flexible(
            child: Padding(
              padding: EdgeInsetsDirectional.only(top: math.max(0, (side - line) / 2)),
              child: words,
            ),
          ),
        ],
      );
    } else {
      body = Column(mainAxisSize: MainAxisSize.min, spacing: spacing.s2, children: <Widget>[arc, words]);
    }

    // One node, the label, only once it shows; the arc and the drawn words are hidden behind it.
    return Semantics(
      container: _shown,
      label: _shown ? widget.label : null,
      liveRegion: _shown && widget.liveRegion,
      excludeSemantics: true,
      child: FadeTransition(opacity: _opacity, child: body),
    );
  }
}

/// The arc itself, turning on one clock of `motion.spinnerCycle` cycles.
class _Arc extends StatefulWidget {
  const _Arc({required this.size, required this.stroke, required this.color});

  final double size;
  final double stroke;
  final Color color;

  @override
  State<_Arc> createState() => _ArcState();
}

class _ArcState extends State<_Arc> with SingleTickerProviderStateMixin {
  late final AnimationController _clock = AnimationController(vsync: this);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _clock.duration = context.aura.motion.spinnerCycle * _cycles;
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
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
  Widget build(BuildContext context) => CustomPaint(
    size: Size.square(widget.size),
    painter: _ArcPainter(
      clock: _clock,
      color: widget.color,
      stroke: widget.stroke,
      ease: context.aura.motion.standard,
    ),
  );
}

class _ArcPainter extends CustomPainter {
  _ArcPainter({required this.clock, required this.color, required this.stroke, required this.ease})
    : super(repaint: clock);

  final Animation<double> clock;
  final Color color;
  final double stroke;
  final Curve ease;

  @override
  void paint(Canvas canvas, Size size) {
    final double loop = clock.value * _cycles;
    final int k = loop.floor() % _cycles;
    final double c = loop - loop.floor();
    // First half: the tail catches up with the head. Second half: the head runs on ahead.
    final double tail = c < 0.5 ? _arc * ease.transform(c * 2) : _arc;
    final double head = c < 0.5 ? _arc : _arc + _arc * ease.transform(c * 2 - 1);
    final double base = k * _arc + clock.value * _drift;
    final double sweep = math.max(head - tail, _minArc);
    const double turn = 2 * math.pi;
    canvas.drawArc(
      (Offset.zero & size).deflate(stroke / 2),
      -math.pi / 2 + (base + tail) * turn,
      sweep * turn,
      false,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(_ArcPainter old) =>
      old.clock != clock || old.color != color || old.stroke != stroke || old.ease != ease;
}
