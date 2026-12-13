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
import '../pressable/shown_state.dart';
import 'backdrop.dart';
import 'follow.dart';
import 'lens.dart';
import 'motion.dart';
import 'pane.dart';

/// The content fades in beneath the glass as it opens, in this many steps: each is a new
/// picture, so they are few (the glass primitive, Layout & behaviour).
const int _throughSteps = 8;

/// A press holds the glass open for at least this much longer, in seconds: a quick tap opens it
/// as far as a slow one, so what a tap looks like does not depend on how long it is held
/// (glass.md, Tokens > Motion: a click always glides).
const double _dwellTime = 0.16;

/// Room round the quad past the grown, pulled and stretched glass and its shadow, logical pixels.
const double _quadRoom = 4;

/// What a pressed pane does (the glass primitive, Anatomy: `AuraGlassPress`), given to
/// [AuraGlassPane.press].
///
/// At rest the pane is still glass. Pressed, it opens into the lens a lens track's selection
/// becomes, on the same springs: clear, a little larger, bending and magnifying what is under it,
/// lit where the press landed. A pointer that holds it and drags away pulls it after itself a
/// little way, stretched like gel, and it swings back when let go. Let go on the pane, it is lit
/// softly, as a lens that lands is, and [onTap] is called. Near other glass in its backdrop it
/// joins it, and is drawn over it ([layer]).
///
/// What the pane shows is painted by [paintContent], in a box of the pane's size: it is drawn as
/// shapes on the glass at rest, and seen through the glass, magnified, while the glass is open.
///
/// The open glass clears of the pane's tint, unless it keeps [openFrost] of it: a tinted button
/// stays tinted under a press, and what it shows stays on it as much as the tint does.
@immutable
class AuraGlassPress {
  const AuraGlassPress({
    required this.onTap,
    required this.paintContent,
    required this.contentKey,
    required this.grow,
    this.pull = true,
    this.semanticLabel,
    this.focus,
    this.motion,
    this.landLight = 1,
    this.layer = 1,
    this.timeScale = 1,
    this.openFrost = 0,
  }) : assert(openFrost >= 0 && openFrost <= 1);

  /// Null: disabled, the pane is still and takes no press.
  final VoidCallback? onTap;

  /// Paints what the pane shows, in a box of the pane's size.
  final void Function(Canvas canvas, Size size) paintContent;

  /// Changes when what [paintContent] draws does.
  final Object contentKey;

  /// How far the glass grows past its box on every side while pressed: the component's.
  final double grow;

  /// Whether a held pointer that drags away pulls the pane after itself.
  final bool pull;

  /// What the pane is called, for people who do not see it: the component's.
  final String? semanticLabel;

  /// The focus ring's colour; `wayfinding.focus` unless given.
  final Color? focus;

  /// How the glass moves; the theme's glass springs unless given.
  final AuraLensMotion? motion;

  /// x the soft light of a press let go on the pane. 1 is the reference's, made for grey
  /// interfaces; over strong colour that much light is a glare.
  final double landLight;

  /// Where the pane is drawn among other glass it may join: the higher is over.
  final int layer;

  /// 1 is real time; 0.25 plays every motion four times slower, to look at it.
  final double timeScale;

  /// How much of the pane's tint the open glass keeps, as a share of its tint at rest: 0, the
  /// glass clears as it opens; 1, it keeps all its tint, and still grows, takes light where it
  /// is touched, is pulled and joins.
  final double openFrost;
}

/// [AuraGlassPane] with [AuraGlassPress]: built by the pane, not on its own.
class GlassPressPane extends StatefulWidget {
  const GlassPressPane({
    super.key,
    required this.pane,
    required this.press,
    required this.drawn,
    required this.child,
  });

  final AuraGlassPane pane;
  final AuraGlassPress press;
  final bool drawn;
  final Widget child;

  @override
  State<GlassPressPane> createState() => _GlassPressPaneState();
}

class _GlassPressPaneState extends State<GlassPressPane> with SingleTickerProviderStateMixin {
  LiquidGlass? _glass;
  ui.FragmentShader? _shader;
  final GlassBehindCache _behind = GlassBehindCache();
  late final GlassFollow _follow = GlassFollow(where: _where, moved: _standsElsewhere);

  late final Ticker _ticker = createTicker(_tick);
  Duration? _last;
  final ValueNotifier<int> _frame = ValueNotifier<int>(0);
  final FocusNode _focus = FocusNode(debugLabel: 'AuraGlassPress');

  /// The glass opening: 0 the pane, 1 the open lens.
  final Spring _press = Spring();

  /// How far the pull has moved it.
  final Spring _px = Spring();
  final Spring _py = Spring();

  /// The light of a press, where on the glass it began, and the soft light of a press let go.
  final Spring _light = Spring();
  bool _lightHeld = false;
  double _lightX = 0;
  double _lightY = 0;
  final Spring _flash = Spring();
  final Spring _flashSpread = Spring();
  double _flashHold = 0;
  double _flashLevel = 0;
  bool _flashOn = false;

  /// The rim's lean towards a pointer that is near.
  double _pointerMix = 0;
  bool _hovering = false;
  Offset? _pointer;

  int _finger = -1;
  Offset _down = Offset.zero;
  bool _pressed = false;

  /// Held open by the gallery's shown state.
  bool _shown = false;

  /// A press holds the glass open for at least [_dwellTime] longer.
  double _dwell = 0;

  AuraGlassBackdropState? _backdrop;
  bool _reduced = false;
  PaneStandIn? _standIn;
  Size _size = Size.zero;
  AuraGlassTokens _tokens = AuraGlassTokens.light;

  AuraGlassPress get _p => widget.press;
  AuraGlassPane get _pane => widget.pane;
  AuraLensMotion get _motion => _p.motion ?? AuraLensMotion.of(_tokens);
  bool get _enabled => _p.onTap != null;

  @override
  void initState() {
    super.initState();
    _focus.addListener(_redraw);
    // The focus ring is drawn only after a key.
    AuraKeyboardFocus.addListener(_redraw);
    // Loaded already, the pane is glass on its first frame.
    if (LiquidGlass.settled) return _use(LiquidGlass.loaded);
    LiquidGlass.load().then((LiquidGlass? glass) {
      if (!mounted || glass == null) return;
      setState(() => _use(glass));
    });
  }

  void _use(LiquidGlass? glass) {
    if (glass == null) return;
    _glass = glass;
    _shader = glass.newShader();
  }

  @override
  void dispose() {
    _backdrop?.leave(this);
    AuraKeyboardFocus.removeListener(_redraw);
    _ticker.dispose();
    _focus.dispose();
    _frame.dispose();
    _follow.dispose();
    _behind.dispose();
    _shader?.dispose();
    super.dispose();
  }

  GlassPlace? _where() => mounted ? _backdrop?.place(context.findRenderObject() as RenderBox?) : null;

  /// The pane has moved without being painted again: it is painted where it stands, and glass
  /// near it is told where it now is.
  void _standsElsewhere() {
    _placeBody();
    _frame.value++;
  }

  void _redraw() {
    if (mounted) setState(() {});
  }

  void _wake() {
    if (_ticker.isActive) return;
    _last = null;
    _ticker.start();
  }

  void _tick(Duration now) {
    final Duration? last = _last;
    _last = now;
    final bool moving = _step(glassStep(last, now, _p.timeScale));
    _placeBody();
    _frame.value++;
    if (!moving) {
      _ticker.stop();
      _last = null;
    }
  }

  Offset get _centre => _size.center(Offset.zero) + Offset(_px.x, _py.x);

  bool get _pill => _pane.radius >= _size.shortestSide / 2 - 0.5;

  /// The glass's half size on this frame: grown by the press, and, pulled, longer along the pull
  /// and thinner across it.
  Size get _half {
    final double p = clampD(_press.x, -0.12, 1.15);
    final double most = Pull.small(_size.longestSide) ? Pull.smallStretchMax : Pull.stretchMax;
    double along(Spring pull, double side) =>
        math.min(most, Pull.stretch * pull.x.abs() / math.max(side, 1) + Pull.stretchPerSpeed * pull.v.abs());
    final double kx = along(_px, _size.width);
    final double ky = along(_py, _size.height);
    return Size(
      (_size.width / 2 + _p.grow * p) * (1 + kx) / math.sqrt(1 + ky),
      (_size.height / 2 + _p.grow * p) * (1 + ky) / math.sqrt(1 + kx),
    );
  }

  /// Its corner radius on this frame.
  double get _corner {
    final Size half = _half;
    if (_pill) return half.shortestSide;
    final double p = clampD(_press.x, -0.12, 1.15);
    return math.min(_pane.radius * (1 + _p.grow * p / (_size.shortestSide / 2)), half.shortestSide);
  }

  /// The pane at rest, for what of its look the press takes away.
  LensFrame get _rest => glassPaneFrame(
    quad: _size,
    pane: Offset.zero & _size,
    radius: _pane.radius,
    tint: _pane.tint,
    surface: _pane.surface,
    glass: _tokens,
    frost: _pane.frost,
  );

  /// The glass on this frame: the pane at rest, the open lens under a press, and between the
  /// two every length, in pixels, part of the way from one to the other.
  LensFrame _lens(Rect quad) {
    final AuraGlassTokens glass = _tokens;
    final Size size = _size;
    final double pc = clampD(_press.x);
    final Rect pane = Rect.fromLTWH(-quad.left, -quad.top, size.width, size.height);
    final LensFrame rest = _rest;
    // The pane and the lens are designed at different sizes: the unit goes from one's to the
    // other's with the glass, so each end is exactly what it is elsewhere.
    final double openUnit = paneOpticsHeight(size.height, glass) / kOptionUnits;
    final double unit = lerpD(rest.unit, openUnit, pc);
    double length(double atRest, double open) => lerpD(atRest * rest.unit, open * openUnit, pc) / unit;

    final Size half = _half;
    final double hx = half.width;
    final double hy = half.height;
    final bool pill = _pill;
    final double corner = pill ? 999 : _corner;
    final double bevel = length(rest.bevel, glass.lensBevel);
    final Offset? pointer = _pointer;
    final Offset centre = _centre;
    final double flash = math.max(0, _flash.x);
    final double shine = clampD(_light.x);
    final Color surface = _pane.surface;
    final double pageL = 0.2126 * surface.r + 0.7152 * surface.g + 0.0722 * surface.b;
    return LensFrame(
      size: quad.size,
      unit: unit,
      cx: pane.center.dx + _px.x,
      cy: pane.center.dy + _py.x,
      hx: hx,
      hy: hy,
      radius: corner,
      bevel: pill ? bevel : math.min(bevel, (corner / unit) * kBevelPerRadius),
      band: length(rest.band, pill ? 0 : glass.lensBevel * ClosedLens.band),
      shadow: lerpD(rest.shadow, glass.lensShadow, pc),
      shadowSoftness: length(rest.shadowSoftness, glass.lensShadowSoftness),
      shadowOffset: length(rest.shadowOffset, glass.lensShadowOffset),
      strength: lerpD(rest.strength, 1, pc),
      color: _pane.tint,
      surface: surface,
      refract: length(rest.refract, glass.lensRefract),
      magnify: glass.lensMagnify * pc,
      dispersion: lerpD(rest.dispersion, glass.lensDispersion, pc),
      blurCenter: lerpD(rest.blurCenter, glass.lensBlurCenter, pc),
      blurEdge: lerpD(rest.blurEdge, glass.lensBlurEdge, pc),
      frost: rest.frost * (1 - pc * (1 - _p.openFrost)),
      softFloor: rest.softFloor * (1 - pc),
      saturation: lerpD(rest.saturation, 1, pc),
      restHeight: size.height,
      mirror: lerpD(rest.mirror, 1, pc),
      lightAngle: pointer == null || _pointerMix <= 0
          ? -math.pi / 2
          : math.atan2(pointer.dy - centre.dy, pointer.dx - centre.dx),
      lightMix: _pointerMix,
      glow: flash <= 0.004
          ? null
          : (
              x: 0,
              y: 0,
              r: size.height * (LandLight.reach + LandLight.spread * clampD(_flashSpread.x)),
              amount: flash * LandLight.amount * _p.landLight,
            ),
      light: shine <= 0
          ? null
          : (
              x: _lightX,
              y: _lightY,
              r: clampD(PressLight.size * 2 * math.max(hx, hy), PressLight.sizeMin, PressLight.sizeMax),
              white: shine * lerpD(PressLight.strengthDark, PressLight.strength, smoothD(0.25, 0.6, pageL)),
            ),
    );
  }

  /// Tells the backdrop where the pane's glass is and how it looks, so that glass it comes near
  /// joins it, and it that glass. Under reduced motion nothing joins.
  void _placeBody() {
    if (!mounted) return;
    final AuraGlassBackdropState? backdrop = _backdrop;
    if (backdrop == null || _size.isEmpty) return;
    if (_glass == null || _reduced) {
      backdrop.setBody(this, null);
      return;
    }
    final Offset? at = backdrop.locate(context.findRenderObject() as RenderBox?);
    if (at == null) return;
    final Size half = _half;
    backdrop.setBody(
      this,
      GlassBody(
        box: Rect.fromCenter(center: at + _centre, width: 2 * half.width, height: 2 * half.height),
        radius: _corner,
        look: _lens(Offset.zero & _size),
        layer: _p.layer,
      ),
    );
  }

  /// Advances the glass by [dt] seconds; true while anything still moves.
  bool _step(double dt) {
    if (_reduced) {
      for (final Spring s in <Spring>[_press, _px, _py, _light, _flash, _flashSpread]) {
        s.rest(0);
      }
      _flashHold = 0;
      _flashOn = false;
      _pointerMix = 0;
      _dwell = 0;
      return false;
    }
    final AuraLensMotion motion = _motion;
    final bool dwelling = _dwell > 0;
    _dwell = math.max(0, _dwell - dt);
    final bool a = stepSpring(_press, _pressed || _dwell > 0 || _shown ? 1 : 0, motion.press, dt);

    // Held, the glass follows the pointer a little way; let go, it swings back.
    final double size = _size.longestSide;
    final Offset? p = _pointer;
    final bool held = _pressed && p != null && _p.pull;
    double tx = 0;
    double ty = 0;
    if (held) {
      final bool small = Pull.small(size);
      final double dx = small ? p.dx - _down.dx : p.dx - clampD(p.dx, 0, _size.width);
      final double dy = small ? p.dy - _down.dy : p.dy - clampD(p.dy, 0, _size.height);
      tx = rubberBand(dx, Pull.limit(size), Pull.resistance);
      ty = rubberBand(dy, Pull.limit(size), Pull.resistance);
    }
    final AuraGlassSpring spring = held
        ? (omega: 2 * math.pi / (Pull.follow + Pull.followPerPx * size), zeta: 1)
        // A motion without bounce swings back without any.
        : (omega: 2 * math.pi / Pull.release, zeta: motion.press.zeta >= 1 ? 1 : 1 - Pull.releaseBounce);
    final bool b = stepSpring(_px, tx, spring, dt);
    final bool c = stepSpring(_py, ty, spring, dt);

    // The light of a press stays at the point of the glass it began at.
    final bool d = stepSpring(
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
    final bool e = stepSpring(_flash, on ? _flashLevel : 0, (
      omega: on ? LandLight.riseSpeed : LandLight.fadeSpeed,
      zeta: 1,
    ), dt);
    final bool f = stepSpring(_flashSpread, on || _flash.x > 0.004 ? 1 : 0, (
      omega: LandLight.spreadSpeed,
      zeta: 1,
    ), dt);

    bool g = false;
    final double mixGoal = _hovering ? 1 : 0;
    if (_pointerMix != mixGoal) {
      _pointerMix += (mixGoal - _pointerMix) * math.min(1, dt * _leanSpeed);
      if ((_pointerMix - mixGoal).abs() < 0.002) _pointerMix = mixGoal;
      g = true;
    }
    return a || b || c || d || dwelling || holding || e || (f && _flash.x > 0.004) || g;
  }

  /// Lights the glass softly at its centre: a press let go on it.
  void _land() {
    if (_flash.x < 0.08) _flashSpread.rest(0);
    _flashLevel = math.min(math.max(_flash.x, 0) + LandLight.select, 3);
    _flashHold = LandLight.hold;
    _flashOn = true;
  }

  bool get _glassy => !_reduced && _glass != null && _standIn == null;

  void _fire() {
    final VoidCallback? onTap = _p.onTap;
    if (onTap == null) return;
    if (_glassy) {
      // From the keyboard too, the glass opens for a moment.
      _dwell = math.max(_dwell, _dwellTime);
      _land();
      _wake();
    }
    onTap();
  }

  // ---- Press, pull, release ----------------------------------------------------------------

  void _onDown(PointerDownEvent e) {
    if (_finger != -1 || !_enabled) return;
    if (e.kind == PointerDeviceKind.mouse && e.buttons != kPrimaryButton) return;
    _finger = e.pointer;
    _down = e.localPosition;
    _pointer = e.localPosition;
    // No glass: a press is a plain tap.
    if (!_glassy) return;
    _pressed = true;
    _dwell = _dwellTime;
    _lightHeld = true;
    _lightX = e.localPosition.dx - _centre.dx;
    _lightY = e.localPosition.dy - _centre.dy;
    _wake();
  }

  void _onMove(PointerMoveEvent e) {
    if (e.pointer != _finger) return;
    _pointer = e.localPosition;
    if (_pressed) _wake();
  }

  void _onUp(PointerEvent e) {
    if (e.pointer != _finger) return;
    _finger = -1;
    _pressed = false;
    _lightHeld = false;
    // Let go on the pane, wherever the pull has taken it and as large as the press made it.
    final Rect on = Rect.fromCenter(
      center: _centre,
      width: _size.width + 2 * _p.grow,
      height: _size.height + 2 * _p.grow,
    );
    if (e is! PointerCancelEvent && on.contains(e.localPosition)) _fire();
    _wake();
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent || !_enabled) return KeyEventResult.ignored;
    final LogicalKeyboardKey key = event.logicalKey;
    if (key != LogicalKeyboardKey.enter &&
        key != LogicalKeyboardKey.space &&
        key != LogicalKeyboardKey.numpadEnter) {
      return KeyEventResult.ignored;
    }
    _fire();
    return KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    _tokens = aura.glass;
    final PaneStandIn? standIn = paneStandInOf(context);
    _standIn = standIn;
    final AuraGlassBackdropState? backdrop = standIn == null ? glassBackdropOf(context) : null;
    if (!identical(backdrop, _backdrop)) {
      _backdrop?.leave(this);
      _backdrop = backdrop;
    }
    backdrop?.enter(this);
    SchedulerBinding.instance.addPostFrameCallback((Duration _) => _placeBody());
    // Still when the page asks for it, and when the system does (glass.md, What stands in).
    final bool reduced =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        View.of(context).platformDispatcher.accessibilityFeatures.disableAnimations;
    if (reduced != _reduced) {
      _reduced = reduced;
      if (reduced) {
        _pressed = false;
        _lightHeld = false;
        _step(0);
      }
    }
    // The gallery holds the pane pressed: grown and open.
    final bool shown = (AuraShownState.maybeOf(context)?.pressed ?? false) && _glassy && _enabled;
    if (shown != _shown) {
      _shown = shown;
      _wake();
    }
    final double ring = aura.spacing.s1 / 2;
    return Semantics(
      button: true,
      enabled: _enabled,
      label: _p.semanticLabel,
      onTap: _enabled ? _fire : null,
      child: Focus(
        focusNode: _focus,
        canRequestFocus: _enabled,
        onKeyEvent: _onKey,
        child: MouseRegion(
          cursor: _enabled ? SystemMouseCursors.click : MouseCursor.defer,
          onEnter: (PointerEnterEvent e) {
            _hovering = true;
            _pointer = e.localPosition;
            if (!_reduced) _wake();
          },
          onHover: (PointerHoverEvent e) {
            _pointer = e.localPosition;
            if (_pointerMix > 0) _frame.value++;
          },
          onExit: (PointerExitEvent e) {
            _hovering = false;
            if (!_reduced) _wake();
          },
          child: Listener(
            behavior: HitTestBehavior.opaque,
            onPointerDown: _onDown,
            onPointerMove: _onMove,
            onPointerUp: _onUp,
            onPointerCancel: _onUp,
            child: CustomPaint(
              painter: widget.drawn
                  ? _PressPainter(
                      state: this,
                      backdrop: backdrop,
                      backdropToken: backdrop?.token,
                      devicePixelRatio: MediaQuery.devicePixelRatioOf(context),
                      paintContent: _p.paintContent,
                      contentKey: _p.contentKey,
                      radius: _pane.radius,
                      tint: _pane.tint,
                      surface: _pane.surface,
                      glass: aura.glass,
                      focus: _p.focus ?? aura.colors.wayfinding.focus,
                      ring: ring,
                      frost: _pane.frost,
                      grow: _p.grow,
                      landLight: _p.landLight,
                      showFocus: _focus.hasFocus && AuraKeyboardFocus.shown,
                      ready: _glass != null,
                      reduced: _reduced,
                      standIn: standIn,
                      paper: aura.colors.surfaces.paper,
                      outline: aura.colors.hairlines.lineStrong,
                    )
                  : null,
              child: widget.child,
            ),
          ),
        ),
      ),
    );
  }
}

/// How fast the rim leans to a pointer that comes near, a share a second.
const double _leanSpeed = 6;

class _PressPainter extends CustomPainter {
  _PressPainter({
    required this.state,
    required this.backdrop,
    required this.backdropToken,
    required this.devicePixelRatio,
    required this.paintContent,
    required this.contentKey,
    required this.radius,
    required this.tint,
    required this.surface,
    required this.glass,
    required this.focus,
    required this.ring,
    required this.frost,
    required this.grow,
    required this.landLight,
    required this.showFocus,
    required this.ready,
    required this.reduced,
    required this.standIn,
    required this.paper,
    required this.outline,
  }) : super(
         repaint: backdrop == null
             ? state._frame
             : Listenable.merge(<Listenable>[state._frame, backdrop.bodies]),
       );

  final _GlassPressPaneState state;
  final AuraGlassBackdropState? backdrop;
  final Object? backdropToken;
  final double devicePixelRatio;
  final void Function(Canvas canvas, Size size) paintContent;
  final Object contentKey;
  final double radius;
  final Color tint;
  final Color surface;
  final AuraGlassTokens glass;
  final Color focus;

  /// The focus ring's width and its gap from the pane (focus-and-keyboard.md: `spacing.s1 / 2`).
  final double ring;
  final double? frost;
  final double grow;
  final double landLight;
  final bool showFocus;
  final bool ready;
  final bool reduced;
  final PaneStandIn? standIn;
  final Color paper;
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    final _GlassPressPaneState s = state;
    s._size = size;
    final LiquidGlass? lens = s._glass;
    final GlassPlace? place = s._where();
    final RRect shape = RRect.fromRectAndRadius(
      Offset.zero & size,
      Radius.circular(math.min(radius, size.shortestSide / 2)),
    );
    if (standIn != null) {
      s._follow.paintedAt(null);
      paintOpaquePane(canvas, shape, tint, paper, standIn == PaneStandIn.outlined ? outline : null);
      paintContent(canvas, size);
      _paintFocus(canvas, shape);
      return;
    }
    if (lens == null || place == null) {
      s._follow.paintedAt(null);
      canvas.drawRRect(shape, Paint()..color = tint);
      paintContent(canvas, size);
      _paintFocus(canvas, shape);
      return;
    }

    // Room round the pane for the glass grown, pulled and stretched, and for its shadow.
    final double openUnit = paneOpticsHeight(size.height, glass) / kOptionUnits;
    final double pad =
        (grow +
                Pull.limit(size.longestSide) +
                Pull.smallStretchMax * (size.longestSide / 2 + grow) +
                glass.lensShadowSoftness * openUnit +
                _quadRoom)
            .ceilToDouble();
    final Rect quad = Rect.fromLTRB(
      -pad,
      -pad,
      size.width + pad,
      size.height + pad + (glass.lensShadowOffset * openUnit).ceilToDouble(),
    );

    // What the glass reads: what is behind the pane, and the pane's own content once the glass
    // has begun to open. At rest the content lies on the glass only: a soft copy under it would
    // blur it. Pulled, the content goes with the glass.
    final double pc = clampD(s._press.x);
    final Offset pull = Offset(s._px.x, s._py.x);
    final int through = (pc * _throughSteps).round();
    final Offset at = place.at;
    final GlassBehindCache behind = s._behind;
    behind.ensure(
      key: Object.hash(
        size,
        devicePixelRatio,
        backdropToken,
        contentKey,
        glass,
        through,
        through == 0 ? 0 : (pull.dx * 4).round(),
        through == 0 ? 0 : (pull.dy * 4).round(),
      ),
      place: place,
      last: s._follow.painted,
      quad: quad,
      devicePixelRatio: devicePixelRatio,
      glass: glass,
      // With the content in it, the picture goes where the pane goes.
      shiftable: through == 0,
      paint: (Canvas c, Rect covers) {
        c.translate(-covers.left, -covers.top);
        c.save();
        backdrop!.paintBehind(c, at, place.scale);
        c.restore();
        if (through == 0) return;
        c.translate(pull.dx, pull.dy);
        final bool whole = through >= _throughSteps;
        if (!whole) {
          c.saveLayer(
            (Offset.zero & size).inflate(grow),
            Paint()..color = Color.fromRGBO(0, 0, 0, through / _throughSteps),
          );
        }
        paintContent(c, size);
        if (!whole) c.restore();
      },
    );
    s._follow.paintedAt(place);

    final LensFrame frame = s._lens(quad);
    canvas.save();
    canvas.translate(quad.left, quad.top);
    // Near other glass, the two join into one body; under reduced motion nothing joins.
    lens.paint(
      canvas,
      s._shader!,
      frame,
      behind.pictures!,
      devicePixelRatio,
      near: reduced ? null : backdrop!.near(s, at + quad.topLeft, glass),
      back: behind.back,
    );
    canvas.restore();

    // The content on the glass, drawn as shapes, going as the glass opens and clears: what of
    // the tint the open glass keeps, it keeps of the content too, so a tinted button still reads.
    final double mix = 1 - pc * (1 - s._p.openFrost);
    if (mix > 0.004) {
      final Rect box = Rect.fromCenter(center: s._centre, width: 2 * frame.hx, height: 2 * frame.hy);
      canvas.save();
      canvas.clipRRect(
        RRect.fromRectAndRadius(box, Radius.circular(math.min(frame.radius, box.shortestSide / 2))),
      );
      if (mix < 0.996) canvas.saveLayer(box, Paint()..color = Color.fromRGBO(0, 0, 0, mix));
      canvas.translate(pull.dx, pull.dy);
      paintContent(canvas, size);
      if (mix < 0.996) canvas.restore();
      canvas.restore();
    }
    _paintFocus(canvas, shape);
  }

  void _paintFocus(Canvas canvas, RRect shape) {
    if (!showFocus) return;
    canvas.drawRRect(
      shape.inflate(ring + ring / 2),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = ring
        ..color = focus,
    );
  }

  @override
  bool shouldRepaint(_PressPainter old) =>
      old.backdrop != backdrop ||
      old.backdropToken != backdropToken ||
      old.devicePixelRatio != devicePixelRatio ||
      old.contentKey != contentKey ||
      old.radius != radius ||
      old.tint != tint ||
      old.surface != surface ||
      old.glass != glass ||
      old.focus != focus ||
      old.ring != ring ||
      old.frost != frost ||
      old.grow != grow ||
      old.landLight != landLight ||
      old.showFocus != showFocus ||
      old.ready != ready ||
      old.reduced != reduced ||
      old.standIn != standIn ||
      old.paper != paper ||
      old.outline != outline;
}
