import 'dart:async';
import 'dart:js_interop';
import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

import '../registry.dart';
import 'clock.dart';
import 'frame.dart';
import 'measures.dart';
import 'page.dart';
import 'paint.dart';
import 'stage.dart';

/// The moment (pieces lifting apart, or coming home) lasts the theme's slowest duration times
/// this: about half a second.
const double _momentScale = 1.6;

/// The schematic's own marks, as shares of theme colours.
const double _plateFill = 0.025; // primary ink over each piece's plane
const double _railStrength = 0.7; // the strong hairline, for the dashed corner rails

/// The stack's shadow on the floor: the scrim colour at this share, this many gaps below the
/// base, blurred by this share of the component's longest side.
const double _floorStrength = 0.14;
const double _floorDrop = 0.9;
const double _floorBlur = 0.045;

/// A hovered piece's plate and label come this far toward the selected look.
const double _hoverLift = 0.5;

/// A specimen drawn as itself or, with `data-layers="on"`, with its pieces pulled apart in depth,
/// each labelled and selectable.
///
/// The page drives it through the host's attributes ([layers], [part]); it answers only with
/// bubbling events on the host: `aura:parts` with the pieces it found, `aura:measures` with their
/// measurements, and `aura:part` when the reader taps one (or nothing). It never selects a piece
/// itself.
class LayersView extends StatefulWidget {
  const LayersView({
    super.key,
    required this.specimen,
    required this.args,
    required this.host,
    required this.layers,
    required this.part,
  });

  final Specimen specimen;
  final SpecimenArgs args;
  final web.Element? host;

  /// `data-layers="on"`.
  final bool layers;

  /// `data-part`: the selected piece, or null.
  final String? part;

  @override
  State<LayersView> createState() => _LayersViewState();
}

class _LayersViewState extends State<LayersView> with SingleTickerProviderStateMixin {
  final AuraPartRegistry _registry = AuraPartRegistry();
  final GlobalKey _baseKey = GlobalKey(debugLabel: 'layers base');
  final LayerClock _clock = LayerClock();
  late final Ticker _ticker = createTicker(_tick);
  Duration _epoch = Duration.zero;

  /// The pieces this variant draws, back to front, and their rectangles in the view.
  List<SpecimenPart> _parts = const <SpecimenPart>[];
  Map<String, Rect> _rects = const <String, Rect>{};
  Rect? _bounds;
  String? _told;

  /// The copies are in the tree (the schematic, or on its way in or out).
  bool _built = false;

  /// Where the moment is headed.
  bool _open = false;

  /// Every piece's rectangle in the component's own pixels, and the variant and reading direction
  /// they were read under: until they are read again after either changes, a measure could be
  /// left in or out wrongly, or a start edge measured on the wrong side.
  Map<String, Rect> _component = const <String, Rect>{};
  (String, TextDirection?)? _readUnder;
  bool _rereading = false;
  String? _measuresTold;

  /// The margin round the specimen in its view, for this mode.
  double? _margin;

  final Map<String, Widget> _copies = <String, Widget>{};
  final Map<(String, TextStyle, TextScaler, TextDirection), Size> _labelSizes =
      <(String, TextStyle, TextScaler, TextDirection), Size>{};

  // The camera.
  Duration? _driftFrom;
  Timer? _idle;
  bool _dragging = false;
  String? _hovered;
  final Stopwatch _sinceTap = Stopwatch();
  Offset? _lastTap;

  // The last frame's geometry, for taps.
  StageGeometry? _stage;
  List<Matrix4> _matrices = const <Matrix4>[];
  List<Rect> _labelRects = const <Rect>[];

  bool get _reduced => MediaQuery.disableAnimationsOf(context);
  Duration get _moment => context.aura.motion.durSlow * _momentScale;

  @override
  void initState() {
    super.initState();
    exposeTimeDilation();
    _registry.addListener(_onParts);
    _open = widget.layers;
    // A specimen (or variant) that draws no parts never hears from the registry: say so.
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _registry.ids.isNotEmpty) return;
      _tellParts();
      _noteMeasures(const <MeasureData>[]);
    });
  }

  @override
  void didUpdateWidget(LayersView old) {
    super.didUpdateWidget(old);
    if (old.specimen != widget.specimen || !_sameArgs(old.args, widget.args)) _copies.clear();
    if (old.layers != widget.layers) widget.layers ? _openUp() : _closeDown();
    if (old.part != widget.part) _select();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_reduced) _settleNow();
  }

  @override
  void dispose() {
    _idle?.cancel();
    _ticker.dispose();
    _registry
      ..removeListener(_onParts)
      ..dispose();
    super.dispose();
  }

  // ---------------------------------------------------------------------------------------------
  // What the specimen draws.

  void _onParts() {
    if (!mounted) return;
    final List<String> ids = _registry.ids;
    final RenderObject? base = _baseKey.currentContext?.findRenderObject();
    // Every part in the component's own pixels, for its measurements.
    final RenderBox? component = _componentBox(base);
    final Map<String, Rect> inComponent = <String, Rect>{
      if (component != null)
        for (final String id in ids)
          if (_registry.rectOf(id, ancestor: component) case final Rect r when !r.isEmpty) id: r,
    };
    final List<SpecimenPart> parts = <SpecimenPart>[
      for (final SpecimenPart p in widget.specimen.parts)
        if (ids.contains(p.id)) p,
    ];
    final Map<String, Rect> rects = <String, Rect>{};
    Rect? bounds;
    for (final SpecimenPart p in parts) {
      final Rect? r = _registry.rectOf(p.id, ancestor: base);
      if (r == null || r.isEmpty) continue;
      rects[p.id] = r;
      bounds = bounds?.expandToInclude(r) ?? r;
    }
    assert(() {
      final List<String> declared = <String>[for (final SpecimenPart p in widget.specimen.parts) p.id];
      final List<String> stray = ids.where((String id) => !declared.contains(id)).toList();
      // The declared order against the paint order. A part that wraps another (a press layer
      // round its container) comes first in the tree yet paints over its child, so a pair whose
      // boxes hold one another is not compared: the list is right, and stays as it is.
      final List<String> painted = ids.where(declared.contains).toList();
      final List<String> swapped = <String>[
        for (var i = 0; i < painted.length; i++)
          for (var j = i + 1; j < painted.length; j++)
            if (declared.indexOf(painted[i]) > declared.indexOf(painted[j]) &&
                !_nested(inComponent[painted[i]], inComponent[painted[j]]))
              '${painted[j]} before ${painted[i]}',
      ];
      if (stray.isNotEmpty || swapped.isNotEmpty) {
        debugPrint(
          'Layers: ${widget.specimen.id} paints ${ids.join(', ')}; its parts list says '
          '${declared.join(', ')}${swapped.isEmpty ? '' : ' (${swapped.join('; ')})'}. '
          'List every part, back to front.',
        );
      }
      return true;
    }());
    final bool changed = !listEquals(
      <String>[for (final SpecimenPart p in parts) p.id],
      <String>[for (final SpecimenPart p in _parts) p.id],
    );
    setState(() {
      _parts = parts;
      _rects = rects;
      _bounds = bounds;
      _component = inComponent;
      _readUnder = (widget.args.variant, context.getInheritedWidgetOfExactType<Directionality>()?.textDirection);
      if (changed) _copies.removeWhere((String key, _) => !key.startsWith('#'));
    });
    _tellParts();
    if (changed) {
      _select();
      if (_built && _open) _reopen();
    }
    if (_open && !_built) _openUp();
  }

  /// The specimen's own render box, below its frame, so its coordinates are the component's.
  RenderBox? _componentBox(RenderObject? from) {
    RenderSpecimenFrame? found;
    void visit(RenderObject node) {
      if (found != null) return;
      if (node is RenderSpecimenFrame) {
        found = node;
        return;
      }
      node.visitChildren(visit);
    }

    if (from != null) visit(from);
    return found?.child;
  }

  /// Whether one box holds the other, to within half a pixel.
  static bool _nested(Rect? a, Rect? b) {
    if (a == null || b == null) return false;
    bool holds(Rect outer, Rect inner) => outer.inflate(0.5).contains(inner.topLeft) && outer.inflate(0.5).contains(inner.bottomRight);
    return holds(a, b) || holds(b, a);
  }

  /// Reads every measurement from the boxes last read, if they were read under this variant and
  /// reading direction; otherwise reads the boxes again after this frame (they may not have moved,
  /// so nothing else would).
  void _measure(AuraThemeData theme, TextDirection direction) {
    if (_readUnder == null) return; // The parts have not reported yet.
    if (_readUnder != (widget.args.variant, direction)) {
      if (_rereading) return;
      _rereading = true;
      SchedulerBinding.instance.addPostFrameCallback((_) {
        _rereading = false;
        _onParts();
      });
      return;
    }
    _noteMeasures(
      readMeasures(
        specimen: widget.specimen,
        variant: widget.args.variant,
        rects: _component,
        theme: theme,
        direction: direction,
      ),
    );
  }

  /// Tells the page every measurement of the pieces drawn, once known and whenever one changes.
  void _noteMeasures(List<MeasureData> list) {
    final List<Map<String, Object?>> measures = <Map<String, Object?>>[
      for (final MeasureData m in list)
        <String, Object?>{'id': m.id, 'label': m.label, 'value': m.value, 'token': m.token, 'part': m.part},
    ];
    final String said = measures.map((Map<String, Object?> m) => m.values.join('|')).join(';');
    if (said == _measuresTold) return;
    _measuresTold = said;
    // After the frame is on screen, and after `aura:parts`.
    SchedulerBinding.instance.addPostFrameCallback((_) {
      web.window.requestAnimationFrame(
        ((JSNumber _) => tellPage(widget.host, 'aura:measures', <String, Object?>{'measures': measures})).toJS,
      );
    });
  }

  void _tellParts() {
    final List<Map<String, Object?>> parts = <Map<String, Object?>>[
      for (final SpecimenPart p in _parts) <String, Object?>{'id': p.id, 'label': p.label},
    ];
    final String said = parts.map((Map<String, Object?> p) => '${p['id']}:${p['label']}').join('|');
    if (said == _told) return;
    _told = said;
    // After the frame is on screen, and after `aura:ready`.
    web.window.requestAnimationFrame(
      ((JSNumber _) => tellPage(widget.host, 'aura:parts', <String, Object?>{'parts': parts})).toJS,
    );
  }

  // ---------------------------------------------------------------------------------------------
  // The moment.

  void _openUp() {
    _open = true;
    if (_parts.isEmpty || _bounds == null) return; // Opens when the pieces are known.
    _select(now: !_built);
    if (!_built) {
      setState(() => _built = true);
      if (_reduced) return _settleNow();
      // The frame that builds the copies moves nothing; the moment starts on the next one, so
      // its first steps are never eaten by that frame's work.
      SchedulerBinding.instance.addPostFrameCallback((_) {
        if (mounted && _open) _playOpen();
      });
      return;
    }
    if (_reduced) return _settleNow();
    _playOpen();
  }

  void _closeDown() {
    _open = false;
    _stopDrift();
    if (!_built) return;
    if (_reduced) return _settleNow();
    _playClose();
  }

  void _playOpen() {
    final AuraMotion motion = context.aura.motion;
    final Duration d = _moment;
    final int n = _parts.length;
    _clock.animate('camera', 1, duration: d * 0.62, curve: motion.standard);
    for (var j = 1; j < n; j++) {
      // Bottom first: each gap opens in turn and carries everything above it.
      final double f = n > 2 ? (j - 1) / (n - 2) : 0;
      _clock.animate('gap:${_parts[j].id}', 1, delay: d * (0.12 + 0.3 * f), duration: d * 0.55, curve: motion.settle);
    }
    _clock.animate('chrome', 1, delay: d * 0.45, duration: d * 0.55, curve: motion.standard);
    _run();
  }

  void _playClose() {
    final AuraMotion motion = context.aura.motion;
    final Duration d = _moment;
    final int n = _parts.length;
    _clock.animate('chrome', 0, duration: d * 0.3, curve: motion.standard);
    for (var j = 1; j < n; j++) {
      // The reverse: the top gap closes first.
      final double f = n > 2 ? (n - 1 - j) / (n - 2) : 0;
      _clock.animate('gap:${_parts[j].id}', 0, delay: d * (0.05 + 0.3 * f), duration: d * 0.5, curve: motion.settle);
    }
    _clock.animate('camera', 0, delay: d * 0.38, duration: d * 0.62, curve: motion.standard);
    _run();
  }

  /// A variant with other pieces: every gap to its new place, together.
  void _reopen() {
    if (_reduced) return _settleNow();
    final AuraMotion motion = context.aura.motion;
    for (var j = 1; j < _parts.length; j++) {
      _clock.animate('gap:${_parts[j].id}', 1, duration: _moment * 0.6, curve: motion.settle);
    }
    _run();
  }

  /// Reduced motion: every value straight to where it is going, and nothing idles.
  void _settleNow() {
    final double to = _open ? 1 : 0;
    _clock.jump('camera', to);
    _clock.jump('chrome', to);
    for (final SpecimenPart p in _parts) {
      _clock.jump('gap:${p.id}', to);
    }
    _stopDrift();
    _clock
      ..jump('pitch', _clock.target('pitch', 0))
      ..jump('spin', _clock.target('spin', 0));
    _select(now: true);
    if (mounted) setState(() => _built = _open && _parts.isNotEmpty);
  }

  /// The selected piece steps out and the rest fall back.
  void _select({bool now = false}) {
    final String? selected = _parts.any((SpecimenPart p) => p.id == widget.part) ? widget.part : null;
    final double quiet = context.aura.shadows.paper.inactive;
    final AuraMotion motion = context.aura.motion;
    for (final SpecimenPart p in _parts) {
      final double step = p.id == selected ? 1 : 0;
      final double emphasis = selected == null || p.id == selected ? 1 : quiet;
      if (now || _reduced) {
        _clock
          ..jump('step:${p.id}', step)
          ..jump('emphasis:${p.id}', emphasis);
      } else {
        _clock
          ..animate('step:${p.id}', step, duration: _moment * 0.6, curve: motion.settle)
          ..animate('emphasis:${p.id}', emphasis, duration: _moment * 0.6, curve: motion.standard, from: 1);
      }
    }
    if (!now && !_reduced) _run();
    if (mounted) setState(() {});
  }

  void _run() {
    if (!_ticker.isActive) {
      _epoch = _clock.now;
      _ticker.start();
    }
  }

  void _tick(Duration elapsed) {
    _clock.now = _epoch + elapsed;
    if (!_clock.moving && _driftFrom == null) {
      _ticker.stop();
      _settled();
    }
    setState(() {});
  }

  void _settled() {
    if (!_open && _built && _clock['camera'] == 0) {
      // Home: back to the plain render, and the camera to rest for next time.
      _built = false;
      _clock
        ..jump('pitch', 0)
        ..jump('spin', 0);
    } else if (_open) {
      _armIdle();
    }
  }

  // ---------------------------------------------------------------------------------------------
  // The camera.

  double _clampPitch(double offset) =>
      offset.clamp(Camera.pitchMin - Camera.pitch, Camera.pitchMax - Camera.pitch).toDouble();
  double _clampSpin(double offset) => offset.clamp(-Camera.spinRange, Camera.spinRange).toDouble();

  void _armIdle() {
    _idle?.cancel();
    if (!_open || _reduced || _dragging || _driftFrom != null) return;
    _idle = Timer(Camera.idle, () {
      if (!mounted || !_open || _dragging || _reduced) return;
      _driftFrom = _clock.now;
      _run();
    });
  }

  /// The idle sway now, as (pitch, spin).
  (double, double) _drift() {
    final Duration? from = _driftFrom;
    if (from == null) return (0, 0);
    final double t = (_clock.now - from).inMicroseconds / 1e6;
    final double r = (t / Camera.driftRamp).clamp(0.0, 1.0);
    final double ramp = r * r * (3 - 2 * r);
    final double w = 2 * math.pi / Camera.driftPeriod;
    return (Camera.driftPitch * ramp * math.sin(w * t * 0.62), Camera.driftSpin * ramp * math.sin(w * t));
  }

  /// Any touch: the sway stops where it is, folded into the camera so nothing jumps.
  void _stopDrift() {
    _idle?.cancel();
    if (_driftFrom == null) return;
    final (double pitch, double spin) = _drift();
    _clock
      ..jump('pitch', _clampPitch(_clock['pitch'] + pitch))
      ..jump('spin', _clampSpin(_clock['spin'] + spin));
    _driftFrom = null;
  }

  void _onDown(PointerDownEvent event) => _stopDrift();

  void _onUp(PointerEvent event) => _armIdle();

  void _onPanStart(DragStartDetails details) {
    _stopDrift();
    _clock
      ..jump('pitch', _clock['pitch'])
      ..jump('spin', _clock['spin']);
    setState(() => _dragging = true);
  }

  void _onPanUpdate(DragUpdateDetails details) {
    _clock
      ..jump('spin', _clampSpin(_clock['spin'] - details.delta.dx * Camera.perPixel))
      ..jump('pitch', _clampPitch(_clock['pitch'] - details.delta.dy * Camera.perPixel));
    setState(() {});
  }

  void _onPanEnd(DragEndDetails details) {
    setState(() => _dragging = false);
    _armIdle();
  }

  void _onTapUp(TapUpDetails details) {
    final Offset at = details.localPosition;
    final Offset? last = _lastTap;
    if (last != null && _sinceTap.elapsed < kDoubleTapTimeout && (at - last).distance < kDoubleTapSlop) {
      _lastTap = null;
      return _restCamera();
    }
    _lastTap = at;
    _sinceTap
      ..reset()
      ..start();
    tellPage(widget.host, 'aura:part', <String, Object?>{'id': _pieceAt(at)});
  }

  /// Double tap: the camera back to its resting angle.
  void _restCamera() {
    _stopDrift();
    if (_reduced) {
      _clock
        ..jump('pitch', 0)
        ..jump('spin', 0);
      setState(() {});
      return;
    }
    final AuraMotion motion = context.aura.motion;
    _clock
      ..animate('pitch', 0, duration: _moment * 0.8, curve: motion.standard)
      ..animate('spin', 0, duration: _moment * 0.8, curve: motion.standard);
    _run();
  }

  void _onHover(PointerHoverEvent event) {
    final String? id = _pieceAt(event.localPosition);
    if (id != _hovered) setState(() => _hovered = id);
  }

  void _onExit(PointerExitEvent event) {
    if (_hovered != null) setState(() => _hovered = null);
  }

  /// The piece under [at]: a label, else the front-most piece whose painted area is there.
  String? _pieceAt(Offset at) {
    if (_stage == null) return null;
    for (var i = 0; i < _labelRects.length && i < _parts.length; i++) {
      if (_labelRects[i].inflate(4).contains(at)) return _parts[i].id;
    }
    for (var i = math.min(_matrices.length, _parts.length) - 1; i >= 0; i--) {
      final Rect? rect = _rects[_parts[i].id];
      final Matrix4? inverse = Matrix4.tryInvert(PointerEvent.removePerspectiveTransform(_matrices[i]));
      if (rect == null || inverse == null) continue;
      if (rect.contains(MatrixUtils.transformPoint(inverse, at))) return _parts[i].id;
    }
    return null;
  }

  // ---------------------------------------------------------------------------------------------
  // Drawing.

  /// The specimen, drawn once for one piece (or, plain, for all of them), placed in its view.
  Widget _copy(String? id, {required bool base}) {
    final String key = base ? '#${id ?? '*'}' : id!;
    return _copies[key] ??= AuraPartScope(
      only: id == null ? null : <String>{id},
      registry: base ? _registry : null,
      child: SpecimenFrame(
        margin: _margin ?? 0,
        screen: widget.args.screen?.size,
        child: Builder(builder: (BuildContext context) => widget.specimen.builder(context, widget.args)),
      ),
    );
  }

  Widget _layer({
    required Key key,
    required Matrix4 matrix,
    required double opacity,
    required CustomPainter? plate,
    required bool base,
    required bool silent,
    required Widget child,
  }) => Transform(
    key: key,
    transform: matrix,
    child: Opacity(
      opacity: opacity,
      child: CustomPaint(
        painter: plate,
        child: RepaintBoundary(
          key: base ? _baseKey : null,
          child: ExcludeSemantics(excluding: silent, child: child),
        ),
      ),
    ),
  );

  Size _labelSize(String text, TextStyle style, TextScaler scaler, TextDirection direction) =>
      _labelSizes.putIfAbsent((text, style, scaler, direction), () {
        final TextPainter painter = TextPainter(
          text: TextSpan(text: text, style: style),
          textDirection: direction,
          textScaler: scaler,
          maxLines: 1,
        )..layout();
        final Size size = painter.size;
        painter.dispose();
        return size;
      });

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    // In a view of fixed size the specimen keeps clear of the edges; inline, it fills the width.
    // On a phone's screen it keeps the screen's gutter, unless it draws the screen itself.
    final SpecimenScreen? screen = widget.args.screen;
    final double margin = screen != null
        ? (screen.full ? 0 : aura.spacing.s4)
        : switch (widget.args.mode) {
            SpecimenMode.inline => 0,
            SpecimenMode.tile => aura.spacing.s4,
            SpecimenMode.stage || SpecimenMode.loupe => aura.spacing.s6,
          };
    if (margin != _margin) {
      _margin = margin;
      _copies.clear();
    }
    if (widget.specimen.parts.isEmpty) {
      return SpecimenFrame(
        margin: margin,
        screen: screen?.size,
        child: Builder(builder: (BuildContext context) => widget.specimen.builder(context, widget.args)),
      );
    }
    _measure(aura, Directionality.of(context));
    return LayoutBuilder(builder: _build);
  }

  Widget _build(BuildContext context, BoxConstraints constraints) {
    final bool bounded = constraints.hasBoundedWidth && constraints.hasBoundedHeight;
    final Rect? bounds = _bounds;
    final bool schematic = _built && bounded && bounds != null && _parts.isNotEmpty;
    final List<Widget> layers = <Widget>[];
    Widget? overlay;

    if (!schematic) {
      _stage = null;
      layers.add(
        _layer(
          key: const ValueKey<String>('#base'),
          matrix: Matrix4.identity(),
          opacity: 1,
          plate: null,
          base: true,
          silent: false,
          child: _copy(null, base: true),
        ),
      );
    } else {
      final AuraThemeData aura = context.aura;
      final AuraColors colors = aura.colors;
      final TextDirection direction = Directionality.of(context);
      final TextScaler scaler = MediaQuery.textScalerOf(context);
      final TextStyle labelStyle = aura.typography.labelSmall;
      final Size view = constraints.biggest;
      final double pad = aura.spacing.s6;
      final bool rtl = direction == TextDirection.rtl;

      // The label column on the start side, and the stack beside it.
      final List<Size> sizes = <Size>[
        for (final SpecimenPart p in _parts) _labelSize(p.label, labelStyle, scaler, direction),
      ];
      final double column = sizes.fold(0, (double w, Size s) => math.max(w, s.width));
      final double gutter = aura.spacing.s9;
      StageGeometry? stage = _stage;
      if (stage == null ||
          stage.view != view ||
          stage.bounds != bounds ||
          stage.count != _parts.length ||
          stage.column != column ||
          stage.direction != direction) {
        stage = StageGeometry(
          view: view,
          bounds: bounds,
          count: _parts.length,
          column: column,
          gutter: gutter,
          pad: pad,
          direction: direction,
        );
      }
      _stage = stage;

      // This frame's camera.
      final double camera = _clock['camera'];
      final double chrome = _clock['chrome'];
      final (double driftPitch, double driftSpin) = _drift();
      final double pitch = (Camera.pitch + _clock['pitch'] + driftPitch).clamp(Camera.pitchMin, Camera.pitchMax);
      final double spin = stage.restingSpin + _clock['spin'] + driftSpin;

      // Each piece's height: the gaps below it, each widened where a neighbour is selected.
      final int n = _parts.length;
      final List<double> heights = List<double>.filled(n, 0);
      for (var i = 1; i < n; i++) {
        final double open = _clock['gap:${_parts[i].id}'];
        final double stepped = _clock['step:${_parts[i].id}'] + _clock['step:${_parts[i - 1].id}'];
        heights[i] = heights[i - 1] + open * stage.gap * (1 + Spread.step * stepped);
      }
      final List<Matrix4> matrices = <Matrix4>[
        for (var i = 0; i < n; i++)
          stage.matrix(
            camera: camera,
            pitch: pitch,
            spin: spin,
            height: heights[i],
            slide: _clock['step:${_parts[i].id}'] * Spread.slide * bounds.width * stage.startward * camera,
          ),
      ];
      _matrices = matrices;

      final double hairline = 1 / math.max(0.2, 1 + (stage.scale - 1) * camera);
      // The stack's shadow on the floor, below the base.
      layers.add(
        Transform(
          key: const ValueKey<String>('#floor'),
          transform: stage.matrix(camera: camera, pitch: pitch, spin: spin, height: -stage.gap * _floorDrop * camera),
          child: CustomPaint(
            size: view,
            painter: FloorPainter(
              rect: bounds,
              color: colors.surfaces.scrim,
              sigma: stage.longest * _floorBlur,
              strength: chrome * _floorStrength,
            ),
          ),
        ),
      );
      for (var i = 0; i < n; i++) {
        final String id = _parts[i].id;
        final double emphasis = _clock.value('emphasis:$id', 1);
        final double lit = math.max(_clock['step:$id'], _hovered == id ? _hoverLift : 0);
        layers.add(
          _layer(
            key: ValueKey<String>(i == 0 ? '#base' : id),
            matrix: matrices[i],
            opacity: (1 - (1 - emphasis) * chrome).clamp(0.0, 1.0),
            plate: PlatePainter(
              rect: bounds,
              fill: colors.ink.primary.withValues(alpha: _plateFill),
              edge: Color.lerp(colors.hairlines.lineStrong, colors.ink.tertiary, lit)!,
              edgeWidth: hairline,
              strength: chrome,
            ),
            base: i == 0,
            silent: true,
            child: _copy(id, base: i == 0),
          ),
        );
      }

      // Labels: each leader runs to its layer's start-top corner, so the dots stand on the
      // stack's start rail in stack order, like ticks on a rule; the labels sit in a column that
      // never overlaps or leaves the view.
      final List<Offset> anchors = <Offset>[
        for (var i = 0; i < n; i++)
          MatrixUtils.transformPoint(matrices[i], rtl ? bounds.topRight : bounds.topLeft),
      ];
      final List<Offset> spots = columnLabels(
        sizes: sizes,
        anchorsY: <double>[for (final Offset a in anchors) a.dy],
        x0: stage.columnX,
        columnWidth: column,
        top: pad,
        bottom: view.height - pad,
        spacing: aura.spacing.s2,
        direction: direction,
      );
      _labelRects = <Rect>[for (var i = 0; i < n; i++) spots[i] & sizes[i]];
      final List<PlacedLabel> placed = <PlacedLabel>[
        for (var i = 0; i < n; i++)
          PlacedLabel(
            id: _parts[i].id,
            topLeft: spots[i],
            size: sizes[i],
            anchor: anchors[i],
            leader: Color.lerp(
              colors.hairlines.lineStrong,
              colors.ink.primary,
              _clock['step:${_parts[i].id}'],
            )!,
          ),
      ];
      // The corner rails, from the back plane's corners to the front plane's.
      final List<(Offset, Offset)> rails = <(Offset, Offset)>[
        if (n > 1)
          for (final Offset c in <Offset>[bounds.topLeft, bounds.topRight, bounds.bottomLeft, bounds.bottomRight])
            (MatrixUtils.transformPoint(matrices.first, c), MatrixUtils.transformPoint(matrices.last, c)),
      ];
      final double gutterEdge = rtl ? stage.columnX - aura.spacing.s4 : stage.columnX + column + aura.spacing.s4;

      overlay = Positioned.fill(
        child: IgnorePointer(
          child: Opacity(
            opacity: chrome.clamp(0.0, 1.0),
            child: Stack(
              children: <Widget>[
                Positioned.fill(
                  child: CustomPaint(
                    painter: LabelsPainter(
                      labels: placed,
                      direction: direction,
                      gutterEdge: gutterEdge,
                      guides: rails,
                      guideColor: colors.hairlines.lineStrong.withValues(
                        alpha: colors.hairlines.lineStrong.a * _railStrength,
                      ),
                    ),
                  ),
                ),
                for (var i = 0; i < n; i++)
                  Positioned(
                    left: spots[i].dx,
                    top: spots[i].dy,
                    child: Text(
                      _parts[i].label,
                      maxLines: 1,
                      softWrap: false,
                      style: labelStyle.copyWith(
                        color: Color.lerp(
                          colors.ink.secondary,
                          colors.ink.primary,
                          math.max(_clock['step:${_parts[i].id}'], _hovered == _parts[i].id ? _hoverLift : 0),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      );
    }

    return Listener(
      onPointerDown: schematic ? _onDown : null,
      onPointerUp: schematic ? _onUp : null,
      onPointerCancel: schematic ? _onUp : null,
      child: MouseRegion(
        cursor: !schematic
            ? MouseCursor.defer
            : _dragging
            ? SystemMouseCursors.grabbing
            : _hovered != null
            ? SystemMouseCursors.click
            : SystemMouseCursors.grab,
        onHover: schematic ? _onHover : null,
        onExit: schematic ? _onExit : null,
        child: GestureDetector(
          behavior: schematic ? HitTestBehavior.opaque : HitTestBehavior.deferToChild,
          onTapUp: schematic ? _onTapUp : null,
          onPanStart: schematic ? _onPanStart : null,
          onPanUpdate: schematic ? _onPanUpdate : null,
          onPanEnd: schematic ? _onPanEnd : null,
          child: Stack(
            fit: StackFit.passthrough,
            children: <Widget>[
              // The component's own gestures never fire in the schematic.
              IgnorePointer(
                ignoring: schematic,
                child: Stack(fit: StackFit.passthrough, children: layers),
              ),
              ?overlay,
            ],
          ),
        ),
      ),
    );
  }
}

bool _sameArgs(SpecimenArgs a, SpecimenArgs b) =>
    a.variant == b.variant &&
    a.state == b.state &&
    a.mode == b.mode &&
    a.screen == b.screen &&
    a.slot == b.slot &&
    a.environment == b.environment;
