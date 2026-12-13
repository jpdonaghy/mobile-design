import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/aura_glass.dart';
import '../../theme/aura_theme.dart';
import '../../theme/aura_theme_data.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import 'backdrop.dart';
import 'follow.dart';
import 'lens.dart';
import 'lens_scene.dart';
import 'motion.dart';
import 'pane.dart';

export 'lens_scene.dart' show AuraLensTrackLook;

/// A rail of equal slots whose selection is a lens of glass (the glass primitive, Anatomy:
/// `AuraLensTrack`). It is the part the glass controls share: a segmented control and a nav pill
/// are each this track with their own sizes, colours and options.
///
/// At rest the selection is its thumb; when it travels, is pressed or is dragged, it swells into
/// clear glass that bends and magnifies the options it passes, and settles into the thumb again.
/// An option is drawn in its selected look wherever the lens covers it.
///
/// The behaviour is a port of `GlassLens` in Liquid Glass UI (MIT,
/// https://github.com/bilalgursen/liquid-glass): the same springs, swell, optics and press
/// rules. Two things are added, for the native control's feel: the lens lengthens along its
/// travel with its speed, and a finger past the track's end pulls it a little way after it.
/// One thing is changed: the lens always travels to where it is sent. A press on another option
/// calls it over, on the spring it travels on, however long the press is held (glass.md, Tokens
/// > Motion). An arrow key sends it travelling too.
///
/// The glass reads a picture of what lies beneath it. The track paints that picture itself (its
/// own rail and options, and the [AuraGlassBackdrop] around it when there is one), so the lens
/// works wherever Flutter draws, the web included, where a shader cannot read the screen.

/// A lens called over by a press travels on its own spring; dragged, it comes onto the finger's
/// spring over this long, in seconds, so it never snaps to the finger.
const double _catchTime = 0.25;

/// The lens stays open while it is further than this share of a slot's width from its goal.
const double _arrived = 0.06;

/// A press moves this far, in logical pixels, before it is a drag (focus-and-keyboard.md: a tap
/// that wanders a little is still a tap).
const double _dragSlop = 4;

/// How the stretch of a thrown lens follows its speed: quickly and without bounce.
const AuraGlassSpring _stretchSpring = (omega: 26, zeta: 1);

/// How fast the rim leans to a pointer that comes near, a share a second.
const double _leanSpeed = 6;

/// The three looks an option is painted in.
enum AuraLensLayer {
  /// On the track, away from the lens.
  rest,

  /// Beneath the clear lens: what the glass bends and magnifies.
  through,

  /// Under the lens at rest, and cut to its shape as it travels.
  selected,
}

/// Paints the option at [index] in [layer]'s look, in the track's own box.
typedef AuraLensPainter = void Function(
  Canvas canvas,
  AuraLensTrackGeometry geometry,
  int index,
  AuraLensLayer layer,
);

/// The lens track. The component gives the rail's sizes ([inset], [trackHeight], [frameHeight],
/// [trackRadius], [thumbRadius], [edge], [slotInset]), its colours ([look]), how far the lens
/// grows open ([swellWidth], [swellHeight]) and what is written on the rail ([paintOption]).
/// Without a backdrop, or where the shader cannot load, the rail and thumb are flat.
class AuraLensTrack extends StatefulWidget {
  const AuraLensTrack({
    super.key,
    required this.count,
    required this.selected,
    required this.onSelect,
    required this.labels,
    required this.paintOption,
    required this.look,
    required this.inset,
    required this.trackHeight,
    required this.frameHeight,
    required this.trackRadius,
    required this.thumbRadius,
    this.edge,
    this.slotInset = 0,
    this.semanticLabel,
    this.motion,
    this.glassTrack = false,
    this.restFrost = 1,
    this.restStrength = 0,
    this.landLight = 1,
    this.swellWidth = 0.12,
    this.swellHeight = 0.35,
    this.swell = false,
    this.bendTrack = false,
    this.onOpen,
    this.layer = 0,
    this.timeScale = 1,
  });

  final int count;

  /// The selected option, or -1 for none: no lens is drawn then.
  final int selected;

  /// Null: disabled, the lens does not open and nothing is chosen.
  final ValueChanged<int>? onSelect;

  /// What each option is called, for people who do not see it.
  final List<String> labels;
  final AuraLensPainter paintOption;
  final AuraLensTrackLook look;

  /// The thumb's distance from the track's top and bottom.
  final double inset;
  final double trackHeight;

  /// The height the track is centred in: its touch target.
  final double frameHeight;
  final double trackRadius;
  final double thumbRadius;

  /// The room at each end of the track before the first slot; [inset] unless given.
  final double? edge;

  /// The thumb's distance from the sides of its slot.
  final double slotInset;
  final String? semanticLabel;

  /// How the lens moves; the theme's glass springs unless given.
  final AuraLensMotion? motion;

  /// The track as a pane of glass over the [AuraGlassBackdrop] rather than a flat fill.
  final bool glassTrack;

  /// How much of its own colour the thumb has at rest: 1 is the flat thumb, less lets what is
  /// behind show through it.
  final double restFrost;

  /// How much of the glass's light and shadow the thumb keeps at rest: 0 is the flat thumb.
  final double restStrength;

  /// x the soft light of a lens that lands. 1 is the reference's, made for grey interfaces; over
  /// strong colour that much light is a glare.
  final double landLight;

  /// How much the lens grows while it is pressed or travels, as shares of its width and of its
  /// height. The defaults are the reference's, made for a thumb much wider than it is tall: a
  /// thumb that is nearly square gets tall and thin with them. The component states its own.
  final double swellWidth;
  final double swellHeight;

  /// Whether the track grows by the theme's `trackSwell` while the lens is open. Its ends grow
  /// by what keeps the open lens concentric with them, so the lens stands out past the track by
  /// the same margin all round.
  final bool swell;

  /// Whether the open lens bends the track behind it: the track's edge turns in sharply at the
  /// lens's wall and runs level inside, with the page showing between the two.
  final bool bendTrack;

  /// Called when the lens opens, under a press or to travel.
  final VoidCallback? onOpen;

  /// Where a glass track is drawn among other glass it may join: the higher is over.
  final int layer;

  /// 1 is real time; 0.25 plays every motion four times slower, to look at it.
  final double timeScale;

  @override
  State<AuraLensTrack> createState() => _AuraLensTrackState();
}

/// An option's centre and size in the track; [r] is its corner radius, null for a pill.
@immutable
class LensBox {
  const LensBox(this.x, this.y, this.w, this.h, this.r);

  final double x;
  final double y;
  final double w;
  final double h;
  final double? r;

  bool same(LensBox o) =>
      (x - o.x).abs() < 0.5 &&
      (y - o.y).abs() < 0.5 &&
      (w - o.w).abs() < 0.5 &&
      (h - o.h).abs() < 0.5 &&
      r == o.r;
}

/// Where everything is, in the track's own box (origin: its top left).
@immutable
class AuraLensTrackGeometry {
  const AuraLensTrackGeometry({
    required this.width,
    required this.count,
    required this.inset,
    required this.trackHeight,
    required this.frameHeight,
    required this.trackRadius,
    required this.thumbRadius,
    required this.rtl,
    double? edge,
    this.slotInset = 0,
  }) : edge = edge ?? inset;

  final double width;
  final int count;

  /// The thumb's distance from the track's top and bottom.
  final double inset;
  final double trackHeight;
  final double frameHeight;
  final double trackRadius;
  final double thumbRadius;
  final bool rtl;

  /// The room at each end of the track before the first slot; [inset] unless given.
  final double edge;

  /// The thumb's distance from the sides of its slot.
  final double slotInset;

  double get trackTop => (frameHeight - trackHeight) / 2;
  double get share => (width - 2 * edge) / count;
  double get thumbHeight => trackHeight - 2 * inset;

  /// The slot of the option at [index] in reading order.
  int slot(int index) => rtl ? count - 1 - index : index;

  /// The whole slot of the option at [index]: what an option is drawn in the middle of.
  Rect slotRect(int index) => Rect.fromLTWH(edge + slot(index) * share, 0, share, trackHeight);

  /// The thumb's place on the option at [index].
  Rect segment(int index) =>
      Rect.fromLTWH(edge + slot(index) * share + slotInset, inset, share - 2 * slotInset, thumbHeight);

  LensBox box(int index) {
    final Rect r = segment(index);
    final double corner = math.min(thumbRadius, math.min(r.width, r.height) / 2);
    return LensBox(
      r.center.dx,
      r.center.dy,
      r.width,
      r.height,
      corner >= math.min(r.width, r.height) / 2 - 0.5 ? null : corner,
    );
  }

  /// The option whose slot holds [x].
  int at(double x) {
    final int s = ((x - edge) / share).floor().clamp(0, count - 1);
    return rtl ? count - 1 - s : s;
  }

  double get padTop => (thumbHeight * kLensPadTopShare + kLensPadTopRoom).roundToDouble();
  double get padBottom => (thumbHeight * kLensPadBottomShare + kLensPadBottomRoom).roundToDouble();

  /// The quad the glass is drawn on, from the track's top left.
  Rect get quad => Rect.fromLTRB(-kLensPadX, -padTop, width + kLensPadX, trackHeight + padBottom);

  /// How far the track grows with the lens fully open, at each end and at each side, for a rail
  /// that swells by [swell] of its height while a lens grows by [swellWidth] and [swellHeight]
  /// of its own: by the same amount all round, and at the ends by more where the lens's own
  /// growth needs it to stay concentric with the rail's round ends (glass.md, Tokens > Press).
  Offset fullSwell({required double swell, required double swellWidth, required double swellHeight}) {
    if (swell <= 0) return Offset.zero;
    final double y = trackHeight * swell / 2;
    final double growX = (share - 2 * slotInset) * swellWidth / 2;
    final double growY = thumbHeight * swellHeight / 2;
    return Offset(math.max(0, growX - growY) + y, y);
  }

  @override
  bool operator ==(Object other) =>
      other is AuraLensTrackGeometry &&
      other.width == width &&
      other.count == count &&
      other.inset == inset &&
      other.trackHeight == trackHeight &&
      other.frameHeight == frameHeight &&
      other.trackRadius == trackRadius &&
      other.thumbRadius == thumbRadius &&
      other.rtl == rtl &&
      other.edge == edge &&
      other.slotInset == slotInset;

  @override
  int get hashCode => Object.hash(
    width,
    count,
    inset,
    trackHeight,
    frameHeight,
    trackRadius,
    thumbRadius,
    rtl,
    edge,
    slotInset,
  );
}

class _AuraLensTrackState extends State<AuraLensTrack> with SingleTickerProviderStateMixin {
  LiquidGlass? _glass;

  /// The shader is neither here nor known to be missing: nothing flat is drawn in its place yet.
  bool _loading = true;
  ui.FragmentShader? _lensShader;
  ui.FragmentShader? _trackShader;
  late final Ticker _ticker = createTicker(_tick);
  Duration? _last;
  final ValueNotifier<int> _frame = ValueNotifier<int>(0);
  final FocusNode _focus = FocusNode(debugLabel: 'AuraLensTrack');
  bool _showFocus = false;
  AuraGlassTokens _tokens = AuraGlassTokens.light;

  /// Whether the gallery draws the lens (its part); the rail's is the painter's own.
  bool _lensDrawn = true;

  AuraLensTrackGeometry? _geometry;
  bool _reduced = false;
  PaneStandIn? _standIn;

  // The pictures the glass reads, and what they were painted from.
  final LensSceneCache _scene = LensSceneCache();

  // The lens (the reference's GlassLens, name for name).
  LensBox? _target;
  bool _active = false;
  bool _pressed = false;
  int _finger = -1;
  double? _dragX;

  /// Held open by the gallery's shown state.
  bool _shown = false;

  /// The option a press away from the lens calls it to, until the press is dragged or let go.
  int _called = -1;

  /// 1 while the lens is on its way to a press that called it; falls to 0 once it is dragged.
  double _catch = 0;
  double _downX = 0;
  bool _moved = false;
  bool _wasTraveling = false;
  final Spring _mx = Spring();
  final Spring _my = Spring();
  final Spring _mw = Spring();
  final Spring _mh = Spring();
  final Spring _mr = Spring();
  final Spring _press = Spring();
  final Spring _stretch = Spring();

  // The light of a press, and of a landing.
  final Spring _light = Spring();
  bool _lightHeld = false;
  double _lightX = 0;
  double _lightY = 0;
  final Spring _flash = Spring();
  final Spring _flashSpread = Spring();
  double _flashHold = 0;
  double _flashLevel = 0;
  bool _flashOn = false;

  // The pointer, in the track's box, and how far the rim leans to it.
  Offset? _pointer;
  bool _hovering = false;
  double _pointerMix = 0;

  int get _selected => widget.selected >= 0 && widget.selected < widget.count ? widget.selected : -1;
  AuraLensMotion get _motion => widget.motion ?? AuraLensMotion.of(_tokens);
  bool get _enabled => widget.onSelect != null;

  /// Whether the lens is glass now: not under reduced motion, a stand-in, or without the shader.
  bool get _glassy => !_reduced && _glass != null && _standIn == null;

  void _use(LiquidGlass? glass) {
    _loading = false;
    if (glass == null) return;
    _glass = glass;
    _lensShader = glass.newShader();
    _trackShader = glass.newShader();
  }

  @override
  void initState() {
    super.initState();
    // Loaded already, the track is glass on its first frame; the lens is held open once it has a
    // place ([_sync]).
    if (LiquidGlass.settled) {
      _use(LiquidGlass.loaded);
    } else {
      LiquidGlass.load().then((LiquidGlass? glass) {
        if (!mounted) return;
        setState(() => _use(glass));
        _holdOpen();
      });
    }
    _focus.addListener(_focusChanged);
    AuraKeyboardFocus.addListener(_focusChanged);
  }

  // The focus ring is drawn only after a key. A click anywhere in a web view hands the view's
  // focus to its first control, and a ring that came up for that would be an answer to nothing.
  void _focusChanged() {
    if (!mounted) return;
    final bool show = _focus.hasFocus && AuraKeyboardFocus.shown;
    if (show != _showFocus) setState(() => _showFocus = show);
  }

  AuraGlassBackdropState? _backdrop;
  bool _wasOpen = false;

  /// How far the bar's glass has grown on this frame, at each end and at each side.
  Offset get _swell {
    final AuraLensTrackGeometry? g = _geometry;
    return g == null ? Offset.zero : _fullSwell(g) * clampD(_press.x, 0, 1.15);
  }

  /// How far the track grows with the lens fully open, at each end and at each side.
  Offset _fullSwell(AuraLensTrackGeometry g) => g.fullSwell(
    swell: widget.swell && !_reduced ? _tokens.trackSwell : 0,
    swellWidth: widget.swellWidth,
    swellHeight: widget.swellHeight,
  );

  late final GlassFollow _follow = GlassFollow(where: _where, moved: _standsElsewhere);

  /// Where the rail's top left stands in its backdrop, once laid out.
  GlassPlace? _where() {
    final AuraLensTrackGeometry? g = _geometry;
    if (!mounted || g == null) return null;
    return _backdrop?.place(context.findRenderObject() as RenderBox?, Offset(0, g.trackTop));
  }

  /// The bar has moved without being painted again: it is painted where it stands, and glass
  /// near it is told where it now is.
  void _standsElsewhere() {
    _placeBody();
    _frame.value++;
  }

  /// Tells the backdrop where the bar's glass is and how it looks. Under reduced motion nothing
  /// joins.
  void _placeBody() {
    if (!mounted) return;
    final AuraGlassBackdropState? backdrop = _backdrop;
    final AuraLensTrackGeometry? g = _geometry;
    if (backdrop == null || g == null) return;
    if (!widget.glassTrack || _glass == null || _reduced) {
      backdrop.setBody(this, null);
      return;
    }
    final Offset? at = backdrop.locate(context.findRenderObject() as RenderBox?, Offset(0, g.trackTop));
    if (at == null) return;
    final Offset swell = _swell;
    final Size size = Size(g.width + 2 * swell.dx, g.trackHeight + 2 * swell.dy);
    final AuraLensTrackLook look = widget.look.grounded(context.aura.colors.surfaces.paper);
    final LensFrame pane = glassPaneFrame(
      quad: size,
      pane: Offset.zero & size,
      radius: g.trackRadius + swell.dy,
      tint: look.track,
      surface: look.surface!,
      glass: _tokens,
      frost: look.paneFrost,
      opticsHeight: grownOpticsHeight(g.trackHeight, size.height, _tokens),
    );
    backdrop.setBody(
      this,
      GlassBody(
        box: (at - swell) & size,
        radius: math.min(g.trackRadius + swell.dy, size.height / 2),
        look: pane,
        layer: widget.layer,
      ),
    );
  }

  @override
  void dispose() {
    _backdrop?.leave(this);
    AuraKeyboardFocus.removeListener(_focusChanged);
    _ticker.dispose();
    _focus
      ..removeListener(_focusChanged)
      ..dispose();
    _scene.dispose();
    _follow.dispose();
    _lensShader?.dispose();
    _trackShader?.dispose();
    _frame.dispose();
    super.dispose();
  }

  // ---- The lens --------------------------------------------------------------------------

  void _wake() {
    if (!_ticker.isActive) {
      _last = null;
      _ticker.start();
    }
    _frame.value++;
  }

  void _place(LensBox b) {
    _mx.rest(b.x);
    _my.rest(b.y);
    _mw.rest(b.w);
    _mh.rest(b.h);
    _mr.rest(b.r ?? math.min(b.w, b.h) / 2);
  }

  void _stop() {
    _active = false;
    _press.rest(0);
    _stretch.rest(0);
    _called = -1;
    _catch = 0;
    final LensBox? target = _target;
    if (target != null) _place(target);
    _frame.value++;
  }

  void _start() {
    final LensBox? target = _target;
    if (_active || target == null) return;
    _place(target);
    _active = true;
  }

  /// Opens the lens on the selected slot while the gallery holds it pressed, once there is glass
  /// and a slot to open on: whichever of the three comes last calls this.
  void _holdOpen() {
    if (!_shown || !_glassy || _target == null) return;
    _start();
    _wake();
  }

  /// Takes the selection's box again; with [slide] the lens travels to it.
  void _sync({required bool slide}) {
    final AuraLensTrackGeometry? g = _geometry;
    if (g == null) return;
    final int index = _selected;
    final LensBox? old = _target;
    final LensBox? next = index < 0 ? null : g.box(index);
    if (next != null && old != null && next.same(old)) return;
    if (!slide || next == null || old == null || !_glassy) {
      _target = next;
      if (_active && !_pressed && !_shown) _stop();
      if (!_active && next != null) _place(next);
      _frame.value++;
      _holdOpen();
      return;
    }
    _start();
    _target = next;
    _wake();
  }

  LensBox _clampGoal(double x, AuraLensTrackGeometry g, int near, double? r) {
    final LensBox first = g.box(g.rtl ? g.count - 1 : 0);
    final LensBox last = g.box(g.rtl ? 0 : g.count - 1);
    final LensBox n = g.box(near);
    final double held = clampD(x, first.x, last.x);
    // Past the end the lens follows a little way, through a rubber band.
    final double past = rubberBand(x - held, _motion.endReach);
    return LensBox(held + past, n.y, n.w, n.h, r);
  }

  /// Lights the lens softly at its centre: one that has landed by itself.
  void _land() {
    if (_flash.x < 0.08) _flashSpread.rest(0);
    _flashLevel = math.min(math.max(_flash.x, 0) + LandLight.select, 3);
    _flashHold = LandLight.hold;
    _flashOn = true;
  }

  bool get _lit => _flash.x > 0.004 || _flashHold > 0 || _light.x > 0.004;

  void _tick(Duration now) {
    final Duration? last = _last;
    _last = now;
    final double dt = glassStep(last, now, widget.timeScale);
    final bool moving = _step(dt);
    final bool lit = _stepLights(dt);
    if (widget.swell) _placeBody();
    _frame.value++;
    if (!moving && !lit) _ticker.stop();
  }

  /// Advances the springs; true while anything still moves (the reference's `view.step`).
  bool _step(double dt) {
    final AuraLensTrackGeometry? g = _geometry;
    final LensBox? target = _target;
    final AuraLensMotion motion = _motion;
    if (!_active || target == null || g == null) return false;
    if (_reduced) {
      _stop();
      return false;
    }
    LensBox goal = target;
    final double? dragX = _dragX;
    final bool dragging = dragX != null;
    if (dragging) {
      goal = _clampGoal(dragX, g, g.at(dragX), target.r);
    } else if (_called >= 0 && _called < g.count) {
      // Called over by a press: to that option's own place, as a choice of it would send it.
      final LensBox b = g.box(_called);
      goal = LensBox(b.x, b.y, b.w, b.h, target.r);
    }
    // A lens that was called over keeps the spring it travels on until it has caught the
    // finger, or the drag is a moment old; from there it follows the finger closely.
    if (_catch > 0 && dragging) {
      final bool caught = (_mx.x - goal.x).abs() <= target.w * _arrived;
      _catch = caught ? 0 : math.max(0, _catch - dt / _catchTime);
    }
    final AuraGlassSpring spring = !dragging
        ? motion.slide
        : (
            omega: lerpD(motion.drag.omega, motion.slide.omega, _catch),
            zeta: lerpD(motion.drag.zeta, motion.slide.zeta, _catch),
          );
    final bool a = stepSpring(_mx, goal.x, spring, dt);
    final bool b = stepSpring(_my, goal.y, spring, dt);
    final bool c = stepSpring(_mw, goal.w, spring, dt);
    final bool d = stepSpring(_mh, goal.h, spring, dt);
    final bool f = goal.r != null && stepSpring(_mr, goal.r!, spring, dt);
    // The lens stays clear until it is near its target.
    final bool traveling =
        !dragging && (Offset(_mx.x - goal.x, _my.x - goal.y)).distance > target.w * _arrived;
    // A lens that arrives by itself is lit softly as it lands.
    if (_wasTraveling && !traveling && !_pressed) _land();
    _wasTraveling = traveling;
    final bool open = _pressed || traveling || _shown;
    if (open && !_wasOpen) widget.onOpen?.call();
    _wasOpen = open;
    final bool e = stepSpring(_press, open ? 1 : 0, motion.press, dt);
    // Thrown, the lens lengthens along its travel.
    final double pull = math.min(motion.stretchMax, motion.stretchPerSpeed * _mx.v.abs());
    final bool s = stepSpring(_stretch, pull, _stretchSpring, dt);
    final bool moving = a || b || c || d || e || f || s;
    // The lens has landed, and stays for as long as its light does.
    if (!moving && !_pressed && !_shown && !_lit) _stop();
    return moving;
  }

  /// Advances the light of a press and of a landing; true while either still changes.
  bool _stepLights(double dt) {
    // A held pointer lights the glass it is on, or comes onto, until it lets go. The light
    // stays at the point of the glass it began at.
    final Offset? p = _pointer;
    if (_finger != -1 && !_lightHeld && _active && p != null) {
      final double hx = _mw.x / 2 * (1 + widget.swellWidth * clampD(_press.x));
      final double hy = _mh.x / 2 * (1 + widget.swellHeight * clampD(_press.x));
      if ((p.dx - _mx.x).abs() <= hx && (p.dy - _my.x).abs() <= hy) {
        _lightHeld = true;
        _lightX = p.dx - _mx.x;
        _lightY = p.dy - _my.x;
      }
    }
    if (_finger == -1) _lightHeld = false;
    bool moving;
    if (_reduced) {
      moving = _light.x != 0 || _flash.x != 0;
      _light.rest(0);
      _flash.rest(0);
      _flashSpread.rest(0);
      _flashHold = 0;
      _flashOn = false;
    } else {
      moving = stepSpring(
        _light,
        _lightHeld ? 1 : 0,
        _lightHeld
            ? (omega: 2 * math.pi / PressLight.rise, zeta: 1 - PressLight.riseBounce)
            : (omega: 2 * math.pi / PressLight.fade, zeta: 1),
        dt,
      );
      final bool holding = _flashHold > 0;
      _flashHold = math.max(0, _flashHold - dt);
      final bool on = _flashOn && _flashHold > 0;
      if (!on) _flashOn = false;
      final bool a = stepSpring(_flash, on ? _flashLevel : 0, (
        omega: on ? LandLight.riseSpeed : LandLight.fadeSpeed,
        zeta: 1,
      ), dt);
      final bool b = stepSpring(_flashSpread, on || _flash.x > 0.004 ? 1 : 0, (
        omega: LandLight.spreadSpeed,
        zeta: 1,
      ), dt);
      moving = moving || holding || a || (b && _flash.x > 0.004);
    }
    // The rim's lean towards a pointer that is near.
    final double mixGoal = _hovering && !_reduced ? 1 : 0;
    if (_pointerMix != mixGoal) {
      _pointerMix += (mixGoal - _pointerMix) * math.min(1, dt * _leanSpeed);
      if ((_pointerMix - mixGoal).abs() < 0.002) _pointerMix = mixGoal;
      moving = true;
    }
    return moving;
  }

  // ---- Press, drag, release --------------------------------------------------------------

  Offset _local(Offset inFrame) => inFrame - Offset(0, _geometry?.trackTop ?? 0);

  void _choose(int index) => widget.onSelect?.call(index);

  void _onDown(PointerDownEvent e) {
    final AuraLensTrackGeometry? g = _geometry;
    if (g == null || _finger != -1 || _target == null || !_enabled) return;
    if (e.kind == PointerDeviceKind.mouse && e.buttons != kPrimaryButton) return;
    final Offset p = _local(e.localPosition);
    _pointer = p;
    if (!_glassy) {
      // No glass: a press is a plain tap.
      _finger = e.pointer;
      _downX = p.dx;
      _moved = false;
      return;
    }
    _pressed = true;
    _finger = e.pointer;
    _moved = false;
    _downX = p.dx;
    _dragX = null;
    // The glass opens under a press on it, in place. A press anywhere else calls it over: it
    // opens where it is and glides to the pressed option, the same way however long the press
    // is held. Nothing is chosen until the press is let go.
    _start();
    final bool onLens = (p.dx - _mx.x).abs() <= _mw.x / 2;
    _called = onLens ? -1 : g.at(p.dx);
    _catch = onLens ? 0 : 1;
    HapticFeedback.selectionClick();
    _wake();
  }

  void _onMove(PointerMoveEvent e) {
    if (e.pointer != _finger) return;
    final Offset p = _local(e.localPosition);
    _pointer = p;
    if (!_pressed) return;
    if (!_moved && (p.dx - _downX).abs() < _dragSlop) return;
    _moved = true;
    _dragX = p.dx;
    _wake();
  }

  void _onUp(PointerEvent e) {
    if (e.pointer != _finger) return;
    final AuraLensTrackGeometry? g = _geometry;
    _finger = -1;
    final bool wasPressed = _pressed;
    _pressed = false;
    final bool up = e is PointerUpEvent;
    final Offset p = _local(e.localPosition);
    if (g != null && up) {
      final double? dragX = _dragX;
      if (_moved && dragX != null) {
        final int near = g.at(clampD(dragX, 0, g.width));
        if (near != _selected) _choose(near);
      } else if (!_moved || !wasPressed) {
        // Let go where it was pressed: a tap chooses that option, also when it is selected.
        // Let go off the control (its own height above or below it counts as on), it chooses
        // nothing, and a lens the press called over glides back.
        final bool on =
            p.dx >= 0 && p.dx <= g.width && p.dy >= -g.frameHeight && p.dy <= g.trackHeight + g.frameHeight;
        if (on) _choose(g.at(_downX));
      }
    }
    // A press that is cancelled, or one no choice follows, chooses nothing: the lens glides back.
    _dragX = null;
    _called = -1;
    _catch = 0;
    _wake();
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is KeyUpEvent || !_enabled) return KeyEventResult.ignored;
    final AuraLensTrackGeometry? g = _geometry;
    if (g == null) return KeyEventResult.ignored;
    final LogicalKeyboardKey key = event.logicalKey;
    final int n = widget.count;
    // Home and End go to the ends, in reading order.
    if (key == LogicalKeyboardKey.home || key == LogicalKeyboardKey.end) {
      final int to = key == LogicalKeyboardKey.home ? 0 : n - 1;
      if (to != _selected) _choose(to);
      return KeyEventResult.handled;
    }
    int step = 0;
    if (key == LogicalKeyboardKey.arrowRight || key == LogicalKeyboardKey.arrowDown) step = g.rtl ? -1 : 1;
    if (key == LogicalKeyboardKey.arrowLeft || key == LogicalKeyboardKey.arrowUp) step = g.rtl ? 1 : -1;
    if (key == LogicalKeyboardKey.arrowDown) step = 1;
    if (key == LogicalKeyboardKey.arrowUp) step = -1;
    if (step == 0) return KeyEventResult.ignored;
    // A key sends the lens travelling as a click does. Held down, each repeat gives the lens
    // a new place to go, and it turns towards it without stopping.
    final int next = (_selected + step + n) % n;
    _choose(next);
    return KeyEventResult.handled;
  }

  // ---- Build -----------------------------------------------------------------------------

  @override
  void didUpdateWidget(AuraLensTrack old) {
    super.didUpdateWidget(old);
    if (old.selected != widget.selected || old.count != widget.count) {
      // Laid out already: the same geometry holds, the selection's box is new.
      _sync(slide: true);
    }
  }

  /// The gallery's part filter for the lens: the painter reads it at paint time.
  void _lensPart(bool drawn) {
    if (drawn == _lensDrawn) return;
    _lensDrawn = drawn;
    _frame.value++;
  }

  @override
  Widget build(BuildContext context) {
    assert(
      widget.count >= 1 && widget.labels.length == widget.count,
      'a lens track needs a label for each option',
    );
    final AuraThemeData aura = context.aura;
    _tokens = aura.glass;
    // Still when the page asks for it, and when the system does: a gallery page states its own
    // setting over the system's, and either one is a person asking for less motion.
    final bool reduced =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        View.of(context).platformDispatcher.accessibilityFeatures.disableAnimations;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final AuraLensTrackLook look = widget.look.grounded(aura.colors.surfaces.paper);
    final PaneStandIn? standIn = paneStandInOf(context);
    _standIn = standIn;
    final AuraGlassBackdropState? backdrop = glassBackdropOf(context);
    if (!identical(backdrop, _backdrop)) {
      _backdrop?.leave(this);
      _backdrop = backdrop;
    }
    backdrop?.enter(this);
    // With no ground given and nothing declared behind, the open lens is clear where nothing lies
    // beneath it.
    final bool clear = !widget.look.knowsGround && backdrop == null;
    // Where the bar is, once it is laid out: glass that comes near it joins it.
    SchedulerBinding.instance.addPostFrameCallback((Duration _) => _placeBody());
    final double frameHeight = widget.frameHeight;
    // The gallery holds the lens open on the selected slot.
    final bool shown = (AuraShownState.maybeOf(context)?.pressed ?? false) && _enabled;
    if (shown != _shown) {
      _shown = shown;
      if (shown) {
        _holdOpen();
      } else {
        _wake();
      }
    }

    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: widget.semanticLabel,
      child: Focus(
        focusNode: _focus,
        canRequestFocus: _enabled,
        onKeyEvent: _onKey,
        child: SizedBox(
          height: frameHeight,
          child: LayoutBuilder(
            builder: (BuildContext context, BoxConstraints constraints) {
              final AuraLensTrackGeometry geometry = AuraLensTrackGeometry(
                width: constraints.maxWidth,
                count: widget.count,
                inset: widget.inset,
                trackHeight: widget.trackHeight,
                frameHeight: frameHeight,
                trackRadius: widget.trackRadius,
                thumbRadius: widget.thumbRadius,
                rtl: rtl,
                edge: widget.edge,
                slotInset: widget.slotInset,
              );
              final bool first = _geometry == null;
              if (_geometry != geometry || _reduced != reduced) {
                _geometry = geometry;
                _reduced = reduced;
                // A new layout is taken at once: nothing slides because the window changed.
                _sync(slide: false);
                if (first && _target != null) _place(_target!);
              }
              final int selected = _selected;
              return MouseRegion(
                onEnter: (PointerEnterEvent e) {
                  _hovering = true;
                  _pointer = _local(e.localPosition);
                  _wake();
                },
                onHover: (PointerHoverEvent e) {
                  _pointer = _local(e.localPosition);
                  if (_active || _pointerMix > 0) _frame.value++;
                },
                onExit: (PointerExitEvent e) {
                  _hovering = false;
                  _wake();
                },
                child: Listener(
                  behavior: HitTestBehavior.opaque,
                  onPointerDown: _onDown,
                  onPointerMove: _onMove,
                  onPointerUp: _onUp,
                  onPointerCancel: _onUp,
                  child: AuraPart.around(
                    id: 'glass-rail',
                    builder: (BuildContext context, bool drawn, Widget child) {
                      return CustomPaint(
                        painter: _TrackPainter(
                          state: this,
                          geometry: geometry,
                          look: look,
                          clear: clear,
                          paintOption: widget.paintOption,
                          backdropToken: backdrop?.token,
                          selected: selected,
                          backdrop: backdrop,
                          glassTrack: widget.glassTrack && backdrop != null,
                          devicePixelRatio: MediaQuery.devicePixelRatioOf(context),
                          showFocus: _showFocus,
                          ring: aura.spacing.s1 / 2,
                          ready: _glass != null,
                          loading: _loading,
                          restFrost: widget.restFrost,
                          restStrength: widget.restStrength,
                          landLight: widget.landLight,
                          glass: aura.glass,
                          swell: widget.swell,
                          bendTrack: widget.bendTrack,
                          swellWidth: widget.swellWidth,
                          swellHeight: widget.swellHeight,
                          reduced: _reduced,
                          standIn: standIn,
                          paper: aura.colors.surfaces.paper,
                          outline: aura.colors.hairlines.lineStrong,
                          railDrawn: drawn,
                          focus: look.focus ?? aura.colors.wayfinding.focus,
                        ),
                        child: child,
                      );
                    },
                    // What is laid on the track stands on glass: nothing is declared behind it.
                    child: onGlass(
                      Stack(
                        fit: StackFit.expand,
                        children: <Widget>[
                          Row(
                            textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
                            children: <Widget>[
                              for (int i = 0; i < widget.count; i++)
                                Expanded(
                                  child: Semantics(
                                    button: true,
                                    enabled: _enabled,
                                    selected: i == selected,
                                    inMutuallyExclusiveGroup: true,
                                    label: widget.labels[i],
                                    onTap: _enabled ? () => _choose(i) : null,
                                    child: const SizedBox.expand(),
                                  ),
                                ),
                            ],
                          ),
                          // The lens's own part: the box of the selection at rest.
                          if (selected >= 0)
                            Positioned.fromRect(
                              rect: geometry.segment(selected).shift(Offset(0, geometry.trackTop)),
                              child: AuraPart.around(
                                id: 'glass-lens',
                                builder: (BuildContext context, bool drawn, Widget child) {
                                  _lensPart(drawn);
                                  return child;
                                },
                                child: const SizedBox.expand(),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

class _TrackPainter extends CustomPainter {
  _TrackPainter({
    required this.state,
    required this.geometry,
    required this.look,
    required this.clear,
    required this.paintOption,
    required this.backdropToken,
    required this.selected,
    required this.backdrop,
    required this.glassTrack,
    required this.devicePixelRatio,
    required this.showFocus,
    required this.ring,
    required this.ready,
    required this.loading,
    required this.restFrost,
    required this.restStrength,
    required this.landLight,
    required this.glass,
    required this.swell,
    required this.bendTrack,
    required this.swellWidth,
    required this.swellHeight,
    required this.reduced,
    required this.standIn,
    required this.paper,
    required this.outline,
    required this.railDrawn,
    required this.focus,
  }) : super(
         repaint: backdrop == null
             ? state._frame
             : Listenable.merge(<Listenable>[state._frame, backdrop.bodies]),
       );

  final _AuraLensTrackState state;
  final AuraLensTrackGeometry geometry;
  final AuraLensTrackLook look;
  final bool clear;
  final AuraLensPainter paintOption;
  final Object? backdropToken;
  final int selected;
  final AuraGlassBackdropState? backdrop;
  final bool glassTrack;
  final double devicePixelRatio;
  final bool showFocus;

  /// The focus ring's width and its gap from the track (focus-and-keyboard.md: `spacing.s1 / 2`).
  final double ring;
  final bool ready;
  final bool loading;
  final double restFrost;
  final double restStrength;
  final double landLight;
  final AuraGlassTokens glass;
  final bool swell;
  final bool bendTrack;
  final double swellWidth;
  final double swellHeight;
  final bool reduced;
  final PaneStandIn? standIn;
  final Color paper;
  final Color outline;
  final bool railDrawn;

  /// The focus ring's colour.
  final Color focus;

  bool get _lensDrawn => state._lensDrawn;

  void _paintOptions(Canvas canvas, AuraLensLayer layer, {int? only}) {
    for (int i = 0; i < geometry.count; i++) {
      if (only != null && i != only) continue;
      paintOption(canvas, geometry, i, layer);
    }
  }

  /// The options as the lens sees them beneath itself.
  ///
  /// The selected one is left out while the lens rests on it. The lens softens what is behind
  /// it, and that option already lies on the lens in its selected look: a soft copy of it
  /// underneath is a blur round a sharp shape. It comes back as the lens is pressed or leaves.
  void _paintThrough(Canvas canvas, int step) {
    for (int i = 0; i < geometry.count; i++) {
      if (i != selected || step >= kThroughSteps) {
        paintOption(canvas, geometry, i, AuraLensLayer.through);
      } else if (step > 0) {
        canvas.saveLayer(
          geometry.slotRect(i).inflate(geometry.trackHeight / 2),
          Paint()..color = Color.fromRGBO(0, 0, 0, step / kThroughSteps),
        );
        paintOption(canvas, geometry, i, AuraLensLayer.through);
        canvas.restore();
      }
    }
  }

  RRect get _track => RRect.fromRectAndRadius(
    Rect.fromLTWH(0, 0, geometry.width, geometry.trackHeight),
    Radius.circular(math.min(geometry.trackRadius, geometry.trackHeight / 2)),
  );

  /// The rail in its own box.
  Rect get _rail => Rect.fromLTWH(0, 0, geometry.width, geometry.trackHeight);

  /// How far the track grows with the lens fully open.
  Offset get _fullSwell => state._fullSwell(geometry);

  /// Where the track's top left stands in the backdrop's box, or null when there is no backdrop.
  GlassPlace? _inBackdrop() =>
      backdrop?.place(state.context.findRenderObject() as RenderBox?, Offset(0, geometry.trackTop));

  void _ensurePictures(Rect quad, GlassPlace? place) {
    // How much of the selected option the lens sees beneath itself, in steps: none at rest.
    final int through = (clampD(state._press.x) * kThroughSteps).round();
    state._scene.ensure(
      key: Object.hash(
        geometry,
        look,
        devicePixelRatio,
        glassTrack,
        place,
        backdropToken,
        selected,
        through,
        glass,
        railDrawn,
      ),
      quad: quad,
      devicePixelRatio: devicePixelRatio,
      glass: glass,
      lens: state._glass,
      railShader: state._trackShader,
      rail: _rail,
      railRadius: geometry.trackRadius,
      glassRail: glassTrack,
      railDrawn: railDrawn,
      swell: stepSwell(_fullSwell, through),
      look: look,
      behind: (Canvas c) {
        if (place != null) backdrop?.paintBehind(c, place.at, place.scale);
      },
      beneath: (Canvas c) => _paintThrough(c, through),
    );
  }

  /// The lens on this frame (the reference's `view.lens`).
  LensFrame? _lensFrame(Rect quad) {
    final _AuraLensTrackState s = state;
    final LensBox? target = s._target;
    if (target == null) return null;
    final Offset? pointer = s._pointer;
    return openLensFrame(
      quad: quad,
      cx: s._mx.x,
      cy: s._my.x,
      w: s._mw.x,
      h: s._mh.x,
      r: s._mr.x,
      pill: target.r == null,
      press: s._press.x,
      stretch: s._stretch.x,
      restHeight: target.h,
      swellWidth: swellWidth,
      swellHeight: swellHeight,
      look: look,
      restFrost: restFrost,
      restStrength: restStrength,
      glass: glass,
      lightAngle: pointer == null || s._pointerMix <= 0
          ? -math.pi / 2
          : math.atan2(pointer.dy - s._my.x, pointer.dx - s._mx.x),
      lightMix: s._pointerMix,
      flash: s._flash.x,
      flashSpread: s._flashSpread.x,
      landLight: landLight,
      shine: s._light.x,
      lightX: s._lightX,
      lightY: s._lightY,
      clear: clear,
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    final _AuraLensTrackState s = state;
    final LiquidGlass? lens = s._glass;
    final Rect quad = geometry.quad;
    canvas.save();
    canvas.translate(0, geometry.trackTop);

    if (lens == null || standIn != null) {
      s._follow.paintedAt(null);
      // No shader (yet, or at all), or glass turned down: the flat control. While the shader
      // loads, a track that will be glass is not drawn flat first. Turned down, a glass track is
      // its opaque stand-in (glass.md, What stands in).
      if (railDrawn) {
        if (standIn != null && glassTrack) {
          paintOpaquePane(
            canvas,
            _track,
            look.track,
            paper,
            standIn == PaneStandIn.outlined ? outline : null,
          );
        } else {
          final bool wait = loading && glassTrack;
          canvas.drawRRect(_track, Paint()..color = look.track.withValues(alpha: wait ? 0.5 : 1));
        }
      }
      final LensBox? t = s._target;
      if (t != null && _lensDrawn) {
        final RRect thumb = RRect.fromRectAndRadius(
          Rect.fromCenter(center: Offset(s._mx.x, s._my.x), width: s._mw.x, height: s._mh.x),
          Radius.circular(t.r ?? t.h / 2),
        );
        canvas.drawRRect(thumb, Paint()..color = look.thumb);
        canvas.drawRRect(
          thumb.deflate(look.lineWidth / 2),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = look.lineWidth
            ..color = look.line,
        );
      }
      for (int i = 0; i < geometry.count; i++) {
        _paintOptions(canvas, i == selected ? AuraLensLayer.selected : AuraLensLayer.rest, only: i);
      }
      _paintFocus(canvas);
      canvas.restore();
      return;
    }

    // Where the bar stands: a transition or a drag can move it without painting it, and it is
    // then painted again where it stands (the glass primitive, Moving).
    final GlassPlace? place = _inBackdrop();
    _ensurePictures(quad, place);
    s._follow.paintedAt(place);
    final LensPictures pictures = s._scene.pictures!;

    final LensFrame? frame = _lensFrame(quad);

    paintUnderLenses(
      canvas,
      <(LensFrame, Offset)>[if (frame != null && _lensDrawn) (frame, Offset(s._mx.x, s._my.x))],
      quad.expandToInclude(Rect.fromLTWH(0, -geometry.trackTop, size.width, size.height)),
      devicePixelRatio,
      () {
        // The track, flat or glass. Taken away by the gallery, only the lens and the options are
        // drawn. Glass that has come near the bar joins it; under reduced motion nothing joins.
        if (railDrawn) {
          final Offset? at = s._scene.railPictures == null ? null : place?.at;
          paintRail(
            canvas,
            cache: s._scene,
            quad: quad,
            lens: lens,
            shader: s._trackShader,
            rail: _rail,
            radius: geometry.trackRadius,
            swell: s._swell,
            look: look,
            glass: glass,
            devicePixelRatio: devicePixelRatio,
            near: at == null || reduced ? null : backdrop?.near(s, at + quad.topLeft, glass),
          );
        }

        // Every label in its own colour: the lens brings the selected colour where it covers one.
        _paintOptions(canvas, AuraLensLayer.rest);
      },
    );

    if (frame != null && _lensDrawn) {
      paintLens(
        canvas,
        quad: quad,
        lens: lens,
        shader: s._lensShader!,
        frame: frame,
        pictures: pictures,
        devicePixelRatio: devicePixelRatio,
        // The bar behind the lens, where the lens's picture has it.
        behind: bendTrack && railDrawn
            ? railBehind(
                quad: quad,
                rail: _rail,
                radius: geometry.trackRadius,
                fullSwell: _fullSwell,
                pc: clampD(s._press.x),
                frame: frame,
                look: look,
                glass: glass,
              )
            : null,
      );
      // The options in their selected look, laid on the lens and cut to it.
      paintOnLens(
        canvas,
        frame,
        Offset(s._mx.x, s._my.x),
        (Canvas c) => _paintOptions(c, AuraLensLayer.selected),
      );
    }
    _paintFocus(canvas);
    canvas.restore();
  }

  void _paintFocus(Canvas canvas) {
    if (!showFocus) return;
    canvas.drawRRect(
      _track.inflate(ring + ring / 2),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = ring
        ..color = focus,
    );
  }

  @override
  bool shouldRepaint(_TrackPainter old) =>
      old.geometry != geometry ||
      old.look != look ||
      old.clear != clear ||
      old.selected != selected ||
      old.glassTrack != glassTrack ||
      old.devicePixelRatio != devicePixelRatio ||
      old.showFocus != showFocus ||
      old.ring != ring ||
      old.ready != ready ||
      old.loading != loading ||
      old.restFrost != restFrost ||
      old.restStrength != restStrength ||
      old.landLight != landLight ||
      old.backdrop != backdrop ||
      old.backdropToken != backdropToken ||
      old.glass != glass ||
      old.swell != swell ||
      old.bendTrack != bendTrack ||
      old.swellWidth != swellWidth ||
      old.swellHeight != swellHeight ||
      old.reduced != reduced ||
      old.standIn != standIn ||
      old.paper != paper ||
      old.outline != outline ||
      old.railDrawn != railDrawn ||
      old.focus != focus;
}
