// One sheet on screen: its height (detent, fixed or fitted to content), the drag that moves it,
// the pull that dismisses it, and the slide that brings it in (sheet.md, Variants; States;
// Layout & behaviour). AuraSheet is one pane; the sheet stack is two.
import 'dart:math' as math;

import 'package:flutter/gestures.dart' show Drag;
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import 'sheet_frame.dart';
import 'sheet_logic.dart';

/// Takes the vertical drags a sheet answers: from its head and footer directly, and from its
/// body through [SheetScrollController] before the body scrolls.
abstract interface class SheetDragTarget {
  void dragStart();

  /// Moves the sheet by [delta] (down positive) as far as it goes, and returns what is left for
  /// the body. [bodyAtTop] says whether the body has nothing above to scroll back to.
  double dragUpdate(double delta, {required bool bodyAtTop});

  /// The finger left at [velocity] (logical pixels a second, down positive). True when the sheet
  /// took the release, so the body must not fling.
  bool dragEnd(double velocity);
}

/// The body's scroll controller: every drag on the body goes to the sheet first.
class SheetScrollController extends ScrollController {
  SheetScrollController(this.target, {super.debugLabel});

  final SheetDragTarget target;

  @override
  ScrollPosition createScrollPosition(ScrollPhysics physics, ScrollContext context, ScrollPosition? oldPosition) =>
      _SheetScrollPosition(
        physics: physics,
        context: context,
        oldPosition: oldPosition,
        initialPixels: initialScrollOffset,
        keepScrollOffset: keepScrollOffset,
        debugLabel: debugLabel,
        target: target,
      );
}

class _SheetScrollPosition extends ScrollPositionWithSingleContext {
  _SheetScrollPosition({
    required super.physics,
    required super.context,
    super.oldPosition,
    super.initialPixels,
    super.keepScrollOffset,
    super.debugLabel,
    required this.target,
  });

  final SheetDragTarget target;

  // Between a drag's start and its release. Layout also calls goBallistic, with no finger down.
  bool _dragging = false;

  @override
  Drag drag(DragStartDetails details, VoidCallback dragCancelCallback) {
    _dragging = true;
    target.dragStart();
    return super.drag(details, dragCancelCallback);
  }

  @override
  void applyUserOffset(double delta) {
    final double left = target.dragUpdate(delta, bodyAtTop: pixels <= minScrollExtent);
    if (left != 0) super.applyUserOffset(left);
  }

  @override
  void goBallistic(double velocity) {
    if (_dragging) {
      _dragging = false;
      // A scroll velocity is positive when the content moves up; the sheet counts down.
      if (target.dragEnd(-velocity)) {
        super.goBallistic(0);
        return;
      }
    }
    super.goBallistic(velocity);
  }
}

/// One sheet: an [AuraSheetFrame] sized, moved and dismissed.
class SheetPane extends StatefulWidget {
  const SheetPane({
    super.key,
    required this.head,
    this.body = const <Widget>[],
    this.bodySliver,
    this.pinnedSubject,
    this.belowHead,
    this.footer,
    this.initialDetent = AuraSheetDetent.half,
    this.fitContent = false,
    this.keepFitHeight = false,
    this.flushBody = false,
    this.inset = 0,
    this.fixedFraction,
    this.forceFull = false,
    this.interactive = true,
    this.onDismiss,
    this.entrance,
  });

  final Widget head;
  final List<Widget> body;
  final Widget? bodySliver;
  final Widget? pinnedSubject;
  final Widget? belowHead;
  final Widget? footer;
  final AuraSheetDetent initialDetent;
  final bool fitContent;

  /// Fitted, it never gets shorter while it is open (sheet.md, Layout & behaviour: A fitted sheet
  /// that keeps its height).
  final bool keepFitHeight;

  final bool flushBody;

  /// Padding round the frame; a change animates.
  final double inset;

  /// The one height a detented pane keeps (it cannot be dragged), and the cap of a fitted one,
  /// given the available height. Null: the three detents, and the `full` cap.
  final double Function(double available)? fixedFraction;

  /// Rises to the full detent and stays there while true.
  final bool forceFull;

  /// False: no touch, focus, semantics or scrolling reach it.
  final bool interactive;

  /// Leaves when pulled down far enough; completes with whether it is leaving. Null: a pull
  /// does not dismiss.
  final Future<bool> Function()? onDismiss;

  /// The clock it rises on as it arrives and falls on as it leaves; null: it is simply there.
  final Animation<double>? entrance;

  @override
  State<SheetPane> createState() => SheetPaneState();
}

class SheetPaneState extends State<SheetPane> with TickerProviderStateMixin implements SheetDragTarget {
  late final SheetScrollController _scroll = SheetScrollController(this, debugLabel: 'AuraSheet body');
  final _Tick _geometry = _Tick();

  /// What the frame's pinned parts took at its last layout.
  final SheetPinned _pinned = SheetPinned();

  /// The height as a share of the available height (detented panes only): where it was put. It
  /// stands higher where the pinned parts need it (see [_raise]).
  late double _extent = widget.initialDetent.fraction;

  /// How far the sheet has been drawn below its lowest rest, in logical pixels.
  double _pull = 0;

  /// The available height at the last layout.
  double _available = 0;

  late final AnimationController _settle = AnimationController(vsync: this)..addListener(_onSettle);
  double _fromExtent = 0, _toExtent = 0, _fromPull = 0, _toPull = 0;

  late final AnimationController _insetClock = AnimationController(vsync: this)..addListener(_onInset);
  late double _inset = widget.inset;
  double _fromInset = 0;

  /// The fitted pane's resize clock, run by its box.
  late final AnimationController _resize = AnimationController(vsync: this);

  CurvedAnimation? _slide;
  Curve? _slideCurve;
  bool _leaving = false;

  /// The motion tokens as of the last build, for the clocks' listeners.
  AuraMotion _motion = const AuraMotion();

  /// The height a detented pane has right now, for tests.
  double get extent {
    final double put = _currentFraction(_available);
    return widget.fitContent ? put : _raise(put);
  }

  /// How far it is pulled down, for tests.
  double get pull => _pull;

  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  bool get _draggable => !widget.fitContent && widget.fixedFraction == null && !widget.forceFull;

  bool get _canPull => widget.onDismiss != null && !_leaving;

  /// The height it is put at: the detent, the fixed height, or a fitted pane's cap.
  double _currentFraction(double available) {
    final double Function(double)? fixed = widget.fixedFraction;
    if (widget.fitContent) return fixed?.call(available) ?? AuraSheetDetent.full.fraction;
    return fixed?.call(available) ?? _extent;
  }

  /// Where a pane put at [fraction] stands, as its frame was last laid out: higher where its
  /// pinned parts and inset take more than that gives (sheet.md, Detents: A rest never hides what
  /// is pinned).
  double _raise(double fraction) =>
      sheetRaised(fraction, pinned: _pinned.height + 2 * _inset, row: _pinned.row, available: _available);

  /// Where [_extent] stands.
  double get _standing => _raise(_extent);

  /// The detent a rest stands for: of those that come out at [extent], the highest, so the pane
  /// moves least when its pinned parts stop raising it (the keyboard closes); [extent] itself
  /// when it stands for none.
  double _detentAt(double extent) {
    double at = extent;
    for (final AuraSheetDetent detent in AuraSheetDetent.values) {
      if ((_raise(detent.fraction) - extent).abs() < _restTolerance) at = detent.fraction;
    }
    return at;
  }

  @override
  void initState() {
    super.initState();
    if (widget.forceFull) _extent = AuraSheetDetent.full.fraction;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _motion = context.aura.motion;
    _followEntrance();
  }

  @override
  void didUpdateWidget(SheetPane oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.entrance != oldWidget.entrance) _followEntrance(force: true);
    if (widget.forceFull && !oldWidget.forceFull && !widget.fitContent) {
      _animateTo(extent: AuraSheetDetent.full.fraction, pull: _pull);
    }
    if (widget.inset != oldWidget.inset) {
      if (_reduceMotion) {
        _insetClock.stop();
        _inset = widget.inset;
      } else {
        _fromInset = _inset;
        _insetClock
          ..duration = _motion.durMedium
          ..forward(from: 0);
      }
    }
  }

  void _followEntrance({bool force = false}) {
    final Curve curve = _motion.decelerate;
    if (!force && curve == _slideCurve && (_slide == null) == (widget.entrance == null)) return;
    _slide?.dispose();
    _slideCurve = curve;
    final Animation<double>? entrance = widget.entrance;
    // The same curve both ways, as the action sheet does (sheet.md, Motion: enter and exit).
    _slide = entrance == null ? null : CurvedAnimation(parent: entrance, curve: curve, reverseCurve: curve);
  }

  @override
  void dispose() {
    _slide?.dispose();
    _settle.dispose();
    _insetClock.dispose();
    _resize.dispose();
    _scroll.dispose();
    _geometry.dispose();
    super.dispose();
  }

  // -------------------------------------------------------------------------------------------
  // Motion

  /// Moves to [extent] and [pull]; with no [extent] it stays where it was put.
  void _animateTo({double? extent, double pull = 0}) {
    // From where it stands, as long as it moves: what was put lower and raised keeps its detent.
    _fromExtent = extent == null ? _extent : _standing;
    _toExtent = extent ?? _extent;
    _fromPull = _pull;
    _toPull = pull;
    if (_reduceMotion) {
      _settle.stop();
      _extent = _detentAt(_toExtent);
      _pull = _toPull;
      _geometry.tick();
      return;
    }
    _settle
      ..duration = _motion.durMedium
      ..forward(from: 0);
  }

  void _onSettle() {
    final double t = _motion.decelerate.transform(_settle.value);
    // Exactly at rest when it lands, so a rest compares equal.
    _extent = t == 1 ? _detentAt(_toExtent) : _fromExtent + (_toExtent - _fromExtent) * t;
    _pull = t == 1 ? _toPull : _fromPull + (_toPull - _fromPull) * t;
    _geometry.tick();
  }

  void _onInset() {
    final double t = _motion.decelerate.transform(_insetClock.value);
    setState(() => _inset = _fromInset + (widget.inset - _fromInset) * t);
  }

  // -------------------------------------------------------------------------------------------
  // Dragging

  @override
  void dragStart() {
    if (_leaving) return;
    _settle.stop();
  }

  @override
  double dragUpdate(double delta, {required bool bodyAtTop}) {
    if (_leaving || !widget.interactive) return _leaving ? 0 : delta;
    final double available = _available;
    // The lowest rest as it comes out; it is where the sheet stops sinking and starts to pull.
    final double lowest = _rests.first, full = AuraSheetDetent.full.fraction;
    final double standing = _standing;
    double left = delta, extent = standing, pull = _pull;
    if (left < 0) {
      // Up: give back any pull, then rise toward full; the rest scrolls the body.
      final double back = math.min(pull, -left);
      pull -= back;
      left += back;
      if (left < 0 && _draggable && available > 0 && extent < full) {
        final double rise = math.min(full - extent, -left / available);
        extent += rise;
        left += rise * available;
      }
    } else if (left > 0 && bodyAtTop) {
      // Down with nothing above in the body: sink toward the lowest rest, then pull below it.
      if (_draggable && available > 0 && extent > lowest) {
        final double sink = math.min(extent - lowest, left / available);
        extent -= sink;
        left -= sink * available;
      }
      if (left > 0 && _canPull) {
        pull += left;
        left = 0;
      }
    }
    // Where it was put is kept until it moves, so a raised rest still knows its detent.
    final bool moved = extent != standing;
    if (moved || pull != _pull) {
      if (moved) _extent = extent;
      _pull = pull;
      _geometry.tick();
    }
    return left.abs() < 1e-9 ? 0 : left;
  }

  /// The heights it may rest at, lowest first, as they come out (sheet.md, Detents).
  List<double> get _rests => _draggable ? sheetRests(_raise) : <double>[extent];

  bool get _atRest {
    if (_pull != 0) return false;
    if (!_draggable) return true;
    final double standing = _standing;
    return _rests.any((double r) => (r - standing).abs() < _restTolerance);
  }

  @override
  bool dragEnd(double velocity) {
    if (_leaving) return true;
    if (_atRest) return false;
    final double? to = settleSheet(
      rests: _rests,
      extent: _draggable ? _standing : _rests.first,
      pull: _pull,
      velocity: velocity,
      canLeave: _canPull,
      dismissDistance: sheetDismissDistance(context.aura.spacing),
    );
    if (to == null) {
      _leave();
    } else {
      // Back at the raised rest it stood at, it keeps the detent it was put at.
      final bool keep = !_draggable || ((to - _standing).abs() < _restTolerance && _extent < to);
      _animateTo(extent: keep ? null : to);
    }
    return true;
  }

  Future<void> _leave() async {
    _leaving = true;
    final bool going = await widget.onDismiss!();
    if (!mounted) return;
    _leaving = false;
    // Held where it was let go, it leaves from there; refused, it returns.
    if (!going) _animateTo();
  }

  // -------------------------------------------------------------------------------------------
  // Layout

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    _motion = aura.motion;
    _resize.duration = _motion.sheetResize;

    Widget frame = SheetPinnedScope(
      pinned: _pinned,
      child: AuraSheetFrame(
        head: widget.head,
        body: widget.body,
        bodySliver: widget.bodySliver,
        pinnedSubject: widget.pinnedSubject,
        belowHead: widget.belowHead,
        footer: widget.footer,
        controller: _scroll,
        fitContent: widget.fitContent,
        flushBody: widget.flushBody,
        inset: _inset,
      ),
    );
    // The head and footer move the sheet directly; so does a body too short to scroll.
    frame = GestureDetector(
      onVerticalDragStart: (DragStartDetails _) => dragStart(),
      onVerticalDragUpdate: (DragUpdateDetails d) => dragUpdate(d.delta.dy, bodyAtTop: true),
      onVerticalDragEnd: (DragEndDetails d) => dragEnd(d.velocity.pixelsPerSecond.dy),
      onVerticalDragCancel: () => dragEnd(0),
      child: frame,
    );
    final bool inert = !widget.interactive;
    frame = IgnorePointer(
      ignoring: inert,
      child: ExcludeFocus(
        excluding: inert,
        child: ExcludeSemantics(excluding: inert, child: frame),
      ),
    );

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints box) {
        final double keyboard = MediaQuery.viewInsetsOf(context).bottom;
        // The fractions are of what the keyboard leaves; the frame rides above it.
        final double available = math.max(0, box.maxHeight - keyboard);
        _available = available;
        return ListenableBuilder(
          listenable: _geometry,
          child: frame,
          builder: (BuildContext context, Widget? frame) => _place(frame!, available, keyboard),
        );
      },
    );
  }

  Widget _place(Widget frame, double available, double keyboard) {
    final aura = context.aura;
    final double fraction = _currentFraction(available);
    Widget sized = widget.fitContent
        ? SheetFitBox(
            cap: sheetHeight(available, fraction) + keyboard,
            keep: widget.keepFitHeight,
            keyboard: keyboard,
            clock: _resize,
            curve: aura.motion.decelerate,
            reduceMotion: _reduceMotion,
            radius: aura.radii.lg,
            inset: _inset,
            child: frame,
          )
        // Put at its rest, it stands taller, up to full, where its pinned parts need it.
        : ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: sheetHeight(available, fraction) + keyboard,
              maxHeight: sheetHeight(available, math.max(fraction, AuraSheetDetent.full.fraction)) + keyboard,
            ),
            child: frame,
          );
    // Always the same wrappers, so a drag's detector is never rebuilt under the finger.
    sized = Transform.translate(
      offset: Offset(0, _pull),
      child: SizedBox(width: double.infinity, child: sized),
    );
    final Animation<double> slide = _slide ?? kAlwaysCompleteAnimation;
    // By its own height, so it travels exactly out of view.
    sized = AnimatedBuilder(
      animation: slide,
      child: sized,
      builder: (BuildContext context, Widget? child) =>
          FractionalTranslation(translation: Offset(0, 1 - slide.value), child: child),
    );
    return Align(alignment: Alignment.bottomCenter, child: sized);
  }
}

/// Two shares this close are the same rest.
const double _restTolerance = 1e-6;

class _Tick extends ChangeNotifier {
  void tick() => notifyListeners();
}

// ---------------------------------------------------------------------------------------------
// Content-fit resizing

/// Sizes a fitted frame to its content, up to [cap], and moves between heights over [clock]
/// (sheet.md, Layout & behaviour: Content-fit resizing).
///
/// Growing, the frame is laid out at its new height and shows beneath the rising top edge, its
/// top corners clipped there. Shrinking, it is laid out at the animated height, so everything
/// travels with the falling edge and the footer stays on the bottom. A change that follows one in
/// the frame before (a keyboard, a nested animation) is tracked directly; so is every change
/// under reduced motion.
///
/// Keeping its height ([keep]), it never stands shorter than the tallest the frame has needed
/// above the [keyboard], up to the cap as it is now; the frame is laid out at that height, the
/// room above its footer (sheet.md, Layout & behaviour: A fitted sheet that keeps its height).
class SheetFitBox extends SingleChildRenderObjectWidget {
  const SheetFitBox({
    super.key,
    required this.cap,
    this.keep = false,
    this.keyboard = 0,
    required this.clock,
    required this.curve,
    required this.reduceMotion,
    required this.radius,
    required this.inset,
    super.child,
  });

  final double cap;
  final bool keep;

  /// The part of the frame's height the keyboard takes, which a kept height does not hold.
  final double keyboard;

  final AnimationController clock;
  final Curve curve;
  final bool reduceMotion;

  /// The top corners' radius while revealing.
  final double radius;

  /// How far in from the box's edges the revealing clip sits.
  final double inset;

  @override
  RenderSheetFitBox createRenderObject(BuildContext context) => RenderSheetFitBox(
    cap: cap,
    keep: keep,
    keyboard: keyboard,
    clock: clock,
    curve: curve,
    reduceMotion: reduceMotion,
    radius: radius,
    inset: inset,
  );

  @override
  void updateRenderObject(BuildContext context, RenderSheetFitBox renderObject) {
    renderObject
      ..cap = cap
      ..keep = keep
      ..keyboard = keyboard
      ..clock = clock
      ..curve = curve
      ..reduceMotion = reduceMotion
      ..radius = radius
      ..inset = inset;
  }
}

/// Counts frames, so a box can tell a change in the frame before from an isolated one.
int _frames = 0;
bool _counting = false;

int _frameNumber() {
  if (!_counting) {
    _counting = true;
    SchedulerBinding.instance.addPersistentFrameCallback((Duration _) => _frames++);
  }
  return _frames;
}

class RenderSheetFitBox extends RenderProxyBox {
  RenderSheetFitBox({
    required this._cap,
    this._keep = false,
    this._keyboard = 0,
    required this._clock,
    required this._curve,
    required this.reduceMotion,
    required this._radius,
    required this._inset,
  });

  double get cap => _cap;
  double _cap;
  set cap(double value) {
    if (value == _cap) return;
    _cap = value;
    markNeedsLayout();
  }

  bool get keep => _keep;
  bool _keep;
  set keep(bool value) {
    if (value == _keep) return;
    _keep = value;
    _kept = 0;
    markNeedsLayout();
  }

  double get keyboard => _keyboard;
  double _keyboard;
  set keyboard(double value) {
    if (value == _keyboard) return;
    _keyboard = value;
    markNeedsLayout();
  }

  /// The tallest the frame has needed above the keyboard, while it keeps its height.
  double _kept = 0;

  AnimationController get clock => _clock;
  AnimationController _clock;
  set clock(AnimationController value) {
    if (identical(value, _clock)) return;
    if (attached) {
      _clock.removeListener(markNeedsLayout);
      value.addListener(markNeedsLayout);
    }
    _clock = value;
    markNeedsLayout();
  }

  Curve get curve => _curve;
  Curve _curve;
  set curve(Curve value) {
    if (value == _curve) return;
    _curve = value;
    markNeedsLayout();
  }

  /// Read at the next change; nothing to redo now.
  bool reduceMotion;

  double get radius => _radius;
  double _radius;
  set radius(double value) {
    if (value == _radius) return;
    _radius = value;
    markNeedsPaint();
  }

  double get inset => _inset;
  double _inset;
  set inset(double value) {
    if (value == _inset) return;
    _inset = value;
    markNeedsPaint();
  }

  /// The heights it moves from and to; null before the first layout, which does not animate.
  double? _from, _to;

  /// A resize waits for the end of the frame to start its clock; meanwhile it is at its start.
  bool _startPending = false;
  int _lastChange = -2;

  final LayerHandle<ClipRRectLayer> _clip = LayerHandle<ClipRRectLayer>();

  /// What starts at the rising edge rather than at the frame's top while it grows: a glass
  /// surface's pane (sheet.md, Glass).
  final Set<RenderObject> _followers = <RenderObject>{};
  double _reveal = 0;

  /// How much of the frame's top is above the box, unseen, while it grows; 0 otherwise.
  double get reveal => _reveal;

  /// [follower] is laid out again whenever [reveal] changes.
  void follow(RenderObject follower) => _followers.add(follower);
  void unfollow(RenderObject follower) => _followers.remove(follower);

  /// The height shown now.
  double get _shown {
    final double from = _from!, to = _to!;
    if (from == to) return to;
    final double t = _startPending ? 0 : _curve.transform(_clock.value);
    return from + (to - from) * t;
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _clock.addListener(markNeedsLayout);
  }

  @override
  void detach() {
    _clock.removeListener(markNeedsLayout);
    super.detach();
  }

  @override
  void dispose() {
    _clip.layer = null;
    super.dispose();
  }

  void _start() {
    if (_startPending) return;
    _startPending = true;
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (!_startPending) return;
      _startPending = false;
      if (attached) _clock.forward(from: 0);
    });
  }

  @override
  void performLayout() {
    final RenderBox child = this.child!;
    final double width = constraints.maxWidth;
    final double cap = math.min(_cap, constraints.maxHeight);
    BoxConstraints given = BoxConstraints(minWidth: width, maxWidth: width, maxHeight: cap);
    child.layout(given, parentUsesSize: true);
    final double natural = child.size.height;
    // Where it comes to rest: its content's height, or kept, the tallest that has been.
    double target = natural;
    if (_keep) {
      _kept = math.max(_kept, natural - _keyboard);
      target = math.max(natural, math.min(_kept + _keyboard, cap));
    }
    final int frame = _frameNumber();
    if (_to == null) {
      _from = _to = target;
    } else if (target != _to) {
      if (reduceMotion || frame == _lastChange + 1) {
        _from = _to = target;
        _startPending = false;
      } else {
        _from = _shown;
        _to = target;
        _start();
      }
      _lastChange = frame;
    } else if (_from != _to && !_startPending && _clock.isCompleted) {
      _from = _to;
    }
    final double shown = _shown;
    // Shrinking or kept: lay the frame out at the height shown, the spare room above the footer.
    // Its width stays loose (the frame takes the most it is given) so it is never laid out on its
    // own: a change inside it must reach this box to be measured again.
    if (shown > natural) {
      given = BoxConstraints(maxWidth: width, minHeight: shown, maxHeight: shown);
      child.layout(given, parentUsesSize: true);
    }
    size = constraints.constrain(Size(width, shown));
    final double reveal = math.max(0, child.size.height - size.height);
    if (reveal != _reveal) {
      _reveal = reveal;
      if (_followers.isNotEmpty) {
        // What follows the rising edge is laid out again for where the edge is on this frame.
        invokeLayoutCallback<BoxConstraints>((BoxConstraints _) {
          for (final RenderObject follower in _followers) {
            follower.markNeedsLayout();
          }
        });
        child.layout(given, parentUsesSize: true);
      }
    }
  }

  /// Where the child sits: on the bottom edge, above the box's top while it grows.
  double get _childTop => size.height - child!.size.height;

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) => result.addWithPaintOffset(
    offset: Offset(0, _childTop),
    position: position,
    hitTest: (BoxHitTestResult result, Offset position) => child!.hitTest(result, position: position),
  );

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    transform.translateByDouble(0, _childTop, 0, 1);
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final RenderBox child = this.child!;
    final double top = _childTop;
    if (top >= 0) {
      _clip.layer = null;
      context.paintChild(child, offset + Offset(0, top));
      return;
    }
    // Growing: the taller frame shows beneath the rising edge, which carries the top corners.
    final Radius corner = Radius.circular(_radius);
    final RRect clip = RRect.fromRectAndCorners(
      Rect.fromLTRB(_inset, _inset, size.width - _inset, size.height),
      topLeft: corner,
      topRight: corner,
    );
    _clip.layer = context.pushClipRRect(
      needsCompositing,
      offset,
      clip.outerRect,
      clip,
      (PaintingContext context, Offset offset) => context.paintChild(child, offset + Offset(0, top)),
      oldLayer: _clip.layer,
    );
  }
}
