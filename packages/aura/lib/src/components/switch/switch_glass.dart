import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/physics.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import 'switch_track.dart';

/// The track's outline (switch.md, Sizes / Dimensions: `s1/4`).
const double _outlineWidth = 1;

/// The open lens: a capsule this wide and this tall (switch.md, Glass: Press). Estimated; no
/// reference picture has been measured for the switch.
const double _lensOpenWidth = 38;
const double _lensOpenHeight = 31;

/// How far a finger travels along the track before it is a drag and not a tap or a hold. Not in
/// the spec: the track's whole travel is 19, so the usual touch slop would be most of a drag.
const double _dragSlop = 6;

/// A lens this near its place has landed (a share of the travel); it closes from here.
const double _landed = 0.01;

/// The switch's track and thumb in `lens` and `full` glass (switch.md, Glass): the track is the
/// rail of an [AuraLensField] and the thumb its one lens, between two places.
///
/// The row owns the tap, the label and the semantics; this owns the hold and the drag, and moves
/// the lens itself, on the theme's glass springs.
class SwitchGlassTrack extends StatefulWidget {
  const SwitchGlassTrack({super.key, required this.value, required this.onChanged});

  final bool value;

  /// Receives the value the thumb was let go over, when it is not the current one.
  final ValueChanged<bool> onChanged;

  @override
  State<SwitchGlassTrack> createState() => _SwitchGlassTrackState();
}

class _SwitchGlassTrackState extends State<SwitchGlassTrack> with TickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_tick);
  // The track's fill, outline and the closed thumb's fill: 0 is the off look, 1 the on look.
  late final AnimationController _hue = AnimationController(vsync: this, value: widget.value ? 1 : 0);

  // Where the thumb is, 0 at the off place and 1 at the on place (not mirrored in RTL), and how
  // open the lens is.
  late double _pos = widget.value ? 1 : 0;
  double _posV = 0;
  double _open = 0;
  double _openV = 0;

  // Where the thumb is heading when no finger holds it.
  late double _place = _pos;
  // The finger's place along the track while it drags, else null.
  double? _finger;
  bool _held = false;
  bool _shown = false;
  bool _reversed = false;
  bool _on = false;
  Duration _last = Duration.zero;
  AuraGlassTokens _glass = AuraGlassTokens.light;
  Duration _hueTime = Duration.zero;
  Curve _hueCurve = Curves.linear;

  // Whether the parts named `track-outline` and `track-fill` are drawn (the gallery hides them).
  bool _outlineDrawn = true;
  bool _fillDrawn = true;

  @override
  void initState() {
    super.initState();
    _on = _pos > 0.5;
    _hue.addListener(() {
      if (mounted) setState(() {});
    });
  }

  @override
  void didUpdateWidget(SwitchGlassTrack old) {
    super.didUpdateWidget(old);
    if (widget.value != old.value) {
      _place = widget.value ? 1 : 0;
      _wake();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _hue.dispose();
    super.dispose();
  }

  void _wake() {
    if (_ticker.isActive) return;
    _last = Duration.zero;
    _ticker.start();
  }

  void _note({bool? outline, bool? fill}) {
    if ((outline ?? _outlineDrawn) == _outlineDrawn && (fill ?? _fillDrawn) == _fillDrawn) return;
    _outlineDrawn = outline ?? _outlineDrawn;
    _fillDrawn = fill ?? _fillDrawn;
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) setState(() {});
    });
  }

  /// The theme's spring as a simulation, stepped from [x] and [v] by [dt] seconds.
  (double, double) _step(AuraGlassSpring tune, double x, double v, double target, double dt) {
    final SpringSimulation sim = SpringSimulation(
      SpringDescription(mass: 1, stiffness: tune.omega * tune.omega, damping: 2 * tune.zeta * tune.omega),
      x,
      target,
      v,
    );
    return (sim.x(dt), sim.dx(dt));
  }

  void _tick(Duration now) {
    // A ticker started during build already has elapsed time on its first
    // callback. A pointer starting it between frames can instead yield zero.
    final Duration elapsed = now - _last;
    _last = now;
    if (elapsed <= Duration.zero) return;
    final double dt = math.min(elapsed.inMicroseconds / 1e6, 1 / 20);

    final double target = _finger ?? _place;
    final bool dragging = _finger != null;
    final (double p, double pv) = _step(
      dragging ? _glass.springDrag : _glass.springSlide,
      _pos,
      _posV,
      target,
      dt,
    );
    _pos = p;
    _posV = pv;
    final bool posSettled = (_pos - target).abs() < 5e-4 && _posV.abs() < 0.005;
    if (posSettled) {
      _pos = target;
      _posV = 0;
    }

    final bool travelling = (_pos - _place).abs() > _landed;
    final double openTarget = (_held || _shown || dragging || travelling) ? 1 : 0;
    final (double o, double ov) = _step(_glass.springPress, _open, _openV, openTarget, dt);
    _open = o;
    _openV = ov;
    final bool openSettled = (_open - openTarget).abs() < 5e-4 && _openV.abs() < 0.005;
    if (openSettled) {
      _open = openTarget;
      _openV = 0;
    }

    // The track takes the other look as the lens crosses the middle.
    final bool on = _pos > 0.5;
    if (on != _on) {
      _on = on;
      _hue.animateTo(on ? 1 : 0, duration: _hueTime, curve: _hueCurve);
    }

    setState(() {});
    // A held lens can rest open. Movement, release and changes to the
    // requested value or shown state wake both springs again.
    if (posSettled && openSettled) _ticker.stop();
  }

  void _down(DragDownDetails _) {
    _held = true;
    _wake();
  }

  void _update(DragUpdateDetails details, double travel) {
    final double sign = _reversed ? -1 : 1;
    final double from = _finger ?? _pos;
    _finger = (from + sign * details.delta.dx / travel).clamp(0.0, 1.0);
    _wake();
  }

  void _end() {
    final double? finger = _finger;
    _held = false;
    _finger = null;
    if (finger != null) {
      final bool next = finger > 0.5;
      _place = next ? 1 : 0;
      if (next != widget.value) {
        widget.onChanged(next);
        // The caller owns the value: if it did not take it, the thumb goes back.
        SchedulerBinding.instance.addPostFrameCallback((Duration _) {
          if (!mounted) return;
          _place = widget.value ? 1 : 0;
          _wake();
        });
      }
    }
    _wake();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final spacing = aura.spacing;
    _glass = aura.glass;
    _hueTime = aura.motion.durBase;
    _hueCurve = aura.motion.standard;
    _reversed = Directionality.of(context) == TextDirection.rtl;
    final bool shown = AuraShownState.maybeOf(context)?.pressed ?? false;
    if (shown != _shown) {
      _shown = shown;
      _wake();
    }

    final SwitchLook off = SwitchLook.resolve(aura, on: false, disabled: false);
    final SwitchLook on = SwitchLook.resolve(aura, on: true, disabled: false);
    final double mix = _hue.value;
    final Color fill = Color.lerp(off.fill, on.fill, mix)!;
    final Color outline = Color.lerp(off.outline, on.outline, mix)!;
    final Color thumb = Color.lerp(off.thumb, on.thumb, mix)!;

    final double trackW = spacing.switchTrackWidth;
    final double trackH = spacing.switchTrackHeight;
    final double size = spacing.switchThumb;
    // The thumb sits `switchInset` from the outer edge, as the flat thumb does.
    final double travel = trackW - 2 * spacing.switchInset - size;
    final double along = spacing.switchInset + travel * (_reversed ? 1 - _pos : _pos);
    final Rect box = Rect.fromLTWH(along, (trackH - size) / 2, size, size);
    // The thumb sits closer to the track's end than to its top, so the arcs of the open lens and
    // the swollen track would be a pixel apart. The open lens leans that far toward the end it
    // is nearer, which puts both about one centre (switch.md, Glass: Press).
    final double lean = ((trackH - size) / 2 - spacing.switchInset) * (2 * _pos - 1);
    final Rect lensBox = box.shift(Offset((_reversed ? -lean : lean) * _clampUnit(_open), 0));
    final Rect rail = Rect.fromLTWH(0, 0, trackW, trackH);
    final double railRadius = math.min(aura.radii.pill, trackH / 2);
    final Offset grow = Offset((_lensOpenWidth - size) / 2, (_lensOpenHeight - size) / 2);

    // The rail swells while the lens is open, as the field does, so the outline can follow it.
    final double y = trackH * aura.glass.trackSwell / 2;
    final Offset fullSwell = Offset(grow.dx - grow.dy + y, y);

    void ring(Canvas canvas, Offset swell) {
      if (!_outlineDrawn) return;
      final RRect outer = RRect.fromRectAndRadius(
        Rect.fromLTRB(
          rail.left - swell.dx,
          rail.top - swell.dy,
          rail.right + swell.dx,
          rail.bottom + swell.dy,
        ),
        Radius.circular(math.min(railRadius + swell.dy, rail.height / 2 + swell.dy)),
      );
      canvas.drawDRRect(outer, outer.deflate(_outlineWidth), Paint()..color = outline);
    }

    final double open = _open;
    return AuraPart.around(
      id: 'switch',
      builder: (BuildContext context, bool drawn, Widget child) =>
          SizedBox(width: trackW, height: trackH, child: child),
      child: AuraPart.around(
        id: 'track-outline',
        builder: (BuildContext context, bool drawn, Widget child) {
          _note(outline: drawn);
          return child;
        },
        child: AuraPart.around(
          id: 'track-fill',
          builder: (BuildContext context, bool drawn, Widget child) {
            _note(fill: drawn);
            return child;
          },
          child: AuraLensField(
            rail: rail,
            railRadius: railRadius,
            look: AuraLensTrackLook(
              track: _fillDrawn ? fill : fill.withValues(alpha: 0),
              thumb: thumb,
              line: outline,
              lineWidth: 0,
              contentKey: Object.hash(outline, _outlineDrawn),
            ),
            lenses: <AuraFieldLens>[AuraFieldLens(box: lensBox, openness: open, grow: grow)],
            paintBeneath: (Canvas canvas, Size _, AuraLensLayer layer) {
              final Offset swell = layer == AuraLensLayer.rest
                  ? fullSwell * _clampOpen(open)
                  : fullSwell * ((_clampOpen(open) * 8).round() / 8);
              ring(canvas, swell);
            },
            child: Stack(
              fit: StackFit.expand,
              children: <Widget>[
                Positioned.fromRect(
                  rect: box,
                  child: const AuraPart(id: 'thumb', child: SizedBox.expand()),
                ),
                RawGestureDetector(
                  behavior: HitTestBehavior.opaque,
                  gestures: <Type, GestureRecognizerFactory>{
                    _TrackDrag: GestureRecognizerFactoryWithHandlers<_TrackDrag>(
                      () => _TrackDrag(),
                      (_TrackDrag drag) => drag
                        ..dragStartBehavior = DragStartBehavior.down
                        ..onDown = _down
                        ..onUpdate = ((DragUpdateDetails d) => _update(d, travel))
                        ..onEnd = ((DragEndDetails _) => _end())
                        ..onCancel = _end,
                    ),
                  },
                  child: const SizedBox.expand(),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

double _clampUnit(double x) => x.clamp(0.0, 1.0);

/// How open the lens counts as for the rail's swell: what the field clamps to.
double _clampOpen(double open) => open.clamp(0.0, 1.15);

/// A horizontal drag that starts a few pixels in, in place of the touch slop.
class _TrackDrag extends HorizontalDragGestureRecognizer {
  @override
  bool hasSufficientGlobalDistanceToAccept(PointerDeviceKind pointerDeviceKind, double? deviceTouchSlop) =>
      globalDistanceMoved.abs() > _dragSlop;
}
