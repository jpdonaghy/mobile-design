// The pinned host: how a screen and the bar pinned over its content work together, and the two
// layout helpers the bar shrinks with (specs/components/00-primitives/pinned-host.md).
//
// Nothing here draws or moves on its own. The screen (the host) and the pinned rail (the bar)
// own every pixel and every animation; this is the contract between them, the shared thresholds,
// a clipping fold and a size reporter.
import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

/// Horizontal travel, in logical pixels, that commits a step (pinned-host.md, Step thresholds).
const double auraPinnedCommitDistance = 30;

/// A swipe faster than this, in logical pixels per second, commits a step whatever its travel
/// (pinned-host.md, Step thresholds: 400 px/s, 0.4 px/ms).
const double auraPinnedFlickVelocity = 400;

/// After a step from wheel or trackpad scroll events, further events in the same direction are
/// ignored until they pause this long (pinned-host.md, Step thresholds).
const Duration auraPinnedSignalQuietGap = Duration(milliseconds: 150);

/// How far past the collapse range the page must be before content counts as scrolled under the
/// compact bar (pinned-host.md, Collapse progress).
const double _underlapSlack = 0.5;

/// The step a horizontal travel of [dx] asks for: `+1` (the next item) when it moves toward the
/// start edge, `-1` (the previous item) toward the end edge, `0` when it does not move.
///
/// Left to right, `dx < 0` is `+1`; right to left, `dx > 0` is `+1` (pinned-host.md, Step
/// thresholds).
int auraPinnedStepFor(double dx, TextDirection direction) {
  if (dx == 0) return 0;
  final bool towardStart = direction == TextDirection.ltr ? dx < 0 : dx > 0;
  return towardStart ? 1 : -1;
}

/// Resistance past an end: `0` when [excess] is not positive, else
/// `limit * excess / (excess + limit)`, which approaches [limit] and never reaches it
/// (pinned-host.md, Step thresholds). The page swipe uses `affordance.touchTarget` as the limit.
double auraPinnedRubberBand(double excess, double limit) {
  assert(limit >= 0, 'auraPinnedRubberBand: limit must not be negative');
  if (excess <= 0) return 0;
  return limit * excess / (excess + limit);
}

/// The bar's collapse at a page offset: `0` open, `1` compact,
/// `clamp(pageOffset / (open - compact), 0, 1)` (pinned-host.md, Collapse progress).
///
/// A bar with no range to collapse (`open <= compact`) is open at the top and compact as soon as
/// the page moves, which is where the formula tends as the range shrinks to nothing.
double auraPinnedProgress(double pageOffset, double open, double compact) {
  final double range = open - compact;
  if (range <= 0) return pageOffset > 0 ? 1 : 0;
  return (pageOffset / range).clamp(0.0, 1.0);
}

/// Whether content has scrolled under the compact bar: the page is more than half a pixel past
/// the collapse range (pinned-host.md, Collapse progress).
bool auraPinnedUnderlap(double pageOffset, double open, double compact) =>
    pageOffset > (open - compact) + _underlapSlack;

/// What a screen offers the bar pinned over its content (pinned-host.md, Host interface).
///
/// The screen implements it and provides it through [AuraPinnedScope]; a pinned rail finds it
/// with [AuraPinnedScope.maybeOf].
abstract interface class AuraPinnedHost {
  /// The screen's scroll controller. Its offset drives the collapse.
  ScrollController get controller;

  /// The pinned widget's [open] and [compact] heights, as laid out. The screen pads its children
  /// by [open] and collapses over `open - compact`.
  void reportExtents(double open, double compact);

  /// The rail registers the stepper the page swipe drives.
  void attachStepper(AuraPinnedStepper stepper);

  /// The rail is leaving. The screen forgets the reported extents after the frame and measures
  /// whatever replaced it.
  void detachStepper(AuraPinnedStepper stepper);

  /// The rail's selection changed. A compact rail stays compact: a page scrolled past the
  /// collapse range jumps back to it.
  void selectionChanged();
}

/// What the page swipe steps: the pinned rail (pinned-host.md, Host interface).
///
/// A direction is `+1` for the next item and `-1` for the previous one, as [auraPinnedStepFor]
/// gives it.
abstract interface class AuraPinnedStepper {
  /// Whether there is a neighbour in [direction].
  bool canStep(int direction);

  /// Selects the neighbour in [direction] and plays the step haptic.
  void step(int direction);
}

/// Provides a screen's [AuraPinnedHost] to the bar pinned over it (pinned-host.md, Host
/// interface).
///
/// [controller] is the host's scroll controller, carried here as well so that a new controller
/// reaches the bar even when the host itself stays the same.
class AuraPinnedScope extends InheritedWidget {
  const AuraPinnedScope({super.key, required this.host, required this.controller, required super.child});

  final AuraPinnedHost host;
  final ScrollController controller;

  /// The nearest host, or null. A rail binds to it only when its variant is pinned.
  static AuraPinnedHost? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraPinnedScope>()?.host;

  @override
  bool updateShouldNotify(AuraPinnedScope oldWidget) =>
      host != oldWidget.host || controller != oldWidget.controller;
}

/// Marks actions that stand on their own row, under a pinned rail (pinned-host.md,
/// AuraStandaloneActionsScope).
///
/// Section header actions inside it centre in their touch target instead of sitting on a text
/// baseline. It carries nothing but its presence.
class AuraStandaloneActionsScope extends InheritedWidget {
  const AuraStandaloneActionsScope({super.key, required super.child});

  /// Whether [context] is inside one.
  static bool of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraStandaloneActionsScope>() != null;

  @override
  bool updateShouldNotify(AuraStandaloneActionsScope oldWidget) => false;
}

/// Lays its child out at full natural size, keeps [factor] of it along [axis] and clips the rest
/// (pinned-host.md, AuraFold).
///
/// The child never re-wraps while it folds, so content collapses smoothly in size and in layout.
/// It has no timing of its own: the caller drives [factor]. A region folded away is still in
/// the focus order and the semantics tree; the caller removes it.
class AuraFold extends SingleChildRenderObjectWidget {
  const AuraFold({
    super.key,
    required this.factor,
    this.axis = Axis.vertical,
    this.anchorEnd = false,
    this.foldsWidth = false,
    required Widget super.child,
  });

  /// How much of the child to keep, from 0 (nothing, nothing painted) to 1 (all of it, unclipped).
  /// Values outside are clamped.
  final double factor;

  /// The axis the fold works along.
  final Axis axis;

  /// Keeps the end of the child instead of its start: the bottom of a vertical fold, the
  /// reading-direction end of a horizontal one.
  final bool anchorEnd;

  /// A vertical fold also keeps [factor] of the child's width, so a folded line stops holding its
  /// parent wide. Ignored by a horizontal fold.
  final bool foldsWidth;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderFold(
    factor: factor,
    axis: axis,
    anchorEnd: anchorEnd,
    foldsWidth: foldsWidth,
    textDirection: Directionality.maybeOf(context) ?? TextDirection.ltr,
  );

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) {
    (renderObject as _RenderFold)
      ..factor = factor
      ..axis = axis
      ..anchorEnd = anchorEnd
      ..foldsWidth = foldsWidth
      ..textDirection = Directionality.maybeOf(context) ?? TextDirection.ltr;
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DoubleProperty('factor', factor))
      ..add(EnumProperty<Axis>('axis', axis, defaultValue: Axis.vertical))
      ..add(FlagProperty('anchorEnd', value: anchorEnd, ifTrue: 'keeps the end'))
      ..add(FlagProperty('foldsWidth', value: foldsWidth, ifTrue: 'folds width'));
  }
}

class _RenderFold extends RenderShiftedBox {
  _RenderFold({
    required double factor,
    required this._axis,
    required this._anchorEnd,
    required this._foldsWidth,
    required this._textDirection,
  }) : _factor = _clamp(factor),
       super(null);

  static double _clamp(double value) => value.isNaN ? 0 : value.clamp(0.0, 1.0);

  double get factor => _factor;
  double _factor;
  set factor(double value) {
    final double clamped = _clamp(value);
    if (clamped == _factor) return;
    _factor = clamped;
    markNeedsLayout();
  }

  Axis get axis => _axis;
  Axis _axis;
  set axis(Axis value) {
    if (value == _axis) return;
    _axis = value;
    markNeedsLayout();
  }

  bool get anchorEnd => _anchorEnd;
  bool _anchorEnd;
  set anchorEnd(bool value) {
    if (value == _anchorEnd) return;
    _anchorEnd = value;
    markNeedsLayout();
  }

  bool get foldsWidth => _foldsWidth;
  bool _foldsWidth;
  set foldsWidth(bool value) {
    if (value == _foldsWidth) return;
    _foldsWidth = value;
    markNeedsLayout();
  }

  TextDirection get textDirection => _textDirection;
  TextDirection _textDirection;
  set textDirection(TextDirection value) {
    if (value == _textDirection) return;
    _textDirection = value;
    markNeedsLayout();
  }

  bool get _vertical => _axis == Axis.vertical;

  /// What the fold keeps of the child's width.
  double get _widthFactor => !_vertical || _foldsWidth ? _factor : 1;

  /// What the fold keeps of the child's height.
  double get _heightFactor => _vertical ? _factor : 1;

  /// Unbounded along the fold, so the child keeps its natural size there. A narrowing fold gives
  /// the child the room it had unfolded: a parent as wide as the fold never makes text wrap.
  BoxConstraints _childConstraints(BoxConstraints constraints) => _vertical
      ? BoxConstraints(
          minWidth: _foldsWidth ? 0 : constraints.minWidth,
          maxWidth: _childWidthFor(constraints.maxWidth),
        )
      : BoxConstraints(minHeight: constraints.minHeight, maxHeight: constraints.maxHeight);

  Size _foldedSize(BoxConstraints constraints, Size child) =>
      constraints.constrain(Size(child.width * _widthFactor, child.height * _heightFactor));

  /// Where the child sits so the kept part shows: its start, or its end with [anchorEnd]. A fold
  /// that narrows keeps the reading-direction start of the line.
  Offset _childOffset(Size size, Size child) {
    final bool rtl = _textDirection == TextDirection.rtl;
    if (_vertical) {
      return Offset(rtl ? size.width - child.width : 0, _anchorEnd ? size.height - child.height : 0);
    }
    final bool keepRight = _anchorEnd != rtl;
    return Offset(keepRight ? size.width - child.width : 0, 0);
  }

  @override
  void performLayout() {
    final RenderBox? child = this.child;
    if (child == null) {
      size = constraints.smallest;
      return;
    }
    child.layout(_childConstraints(constraints), parentUsesSize: true);
    size = _foldedSize(constraints, child.size);
    (child.parentData! as BoxParentData).offset = _childOffset(size, child.size);
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final RenderBox? child = this.child;
    if (child == null) return constraints.smallest;
    return _foldedSize(constraints, child.getDryLayout(_childConstraints(constraints)));
  }

  @override
  double? computeDryBaseline(BoxConstraints constraints, TextBaseline baseline) {
    final RenderBox? child = this.child;
    if (child == null) return null;
    final BoxConstraints inner = _childConstraints(constraints);
    final double? distance = child.getDryBaseline(inner, baseline);
    if (distance == null) return null;
    final Size childSize = child.getDryLayout(inner);
    return distance + _childOffset(_foldedSize(constraints, childSize), childSize).dy;
  }

  // Intrinsics scale with the factor, so a fold inside an equal-height row shrinks the row too.
  // Along the fold the child is laid out unbounded, so it is asked at its natural extent; a
  // narrowing fold asks the child's height at the unfolded width, so a folded width never makes
  // text wrap.

  /// The width the child is laid out at when the fold is [width] wide.
  double _childWidthFor(double width) {
    if (!_vertical) return double.infinity;
    if (!_foldsWidth) return width;
    // Past the rounding of a width folded and unfolded again.
    return _factor > 0 ? width / _factor + precisionErrorTolerance : double.infinity;
  }

  @override
  double computeMinIntrinsicWidth(double height) {
    final RenderBox? child = this.child;
    if (child == null) return 0;
    // Along a horizontal fold the child never goes below its natural width.
    return _vertical
        ? child.getMinIntrinsicWidth(double.infinity) * _widthFactor
        : child.getMaxIntrinsicWidth(height) * _widthFactor;
  }

  @override
  double computeMaxIntrinsicWidth(double height) {
    final RenderBox? child = this.child;
    if (child == null) return 0;
    return child.getMaxIntrinsicWidth(_vertical ? double.infinity : height) * _widthFactor;
  }

  @override
  double computeMinIntrinsicHeight(double width) {
    final RenderBox? child = this.child;
    if (child == null) return 0;
    return child.getMinIntrinsicHeight(_childWidthFor(width)) * _heightFactor;
  }

  @override
  double computeMaxIntrinsicHeight(double width) {
    final RenderBox? child = this.child;
    if (child == null) return 0;
    return child.getMaxIntrinsicHeight(_childWidthFor(width)) * _heightFactor;
  }

  final LayerHandle<ClipRectLayer> _clip = LayerHandle<ClipRectLayer>();

  @override
  void paint(PaintingContext context, Offset offset) {
    if (child == null || _factor <= 0) {
      _clip.layer = null;
      return;
    }
    if (_factor >= 1) {
      _clip.layer = null;
      super.paint(context, offset);
      return;
    }
    _clip.layer = context.pushClipRect(
      needsCompositing,
      offset,
      Offset.zero & size,
      super.paint,
      oldLayer: _clip.layer,
    );
  }

  @override
  bool paintsChild(RenderBox child) => _factor > 0;

  @override
  Rect? describeApproximatePaintClip(RenderObject child) => _factor < 1 ? Offset.zero & size : null;

  // Hits land only inside the folded size: RenderBox.hitTest checks the size before asking here.
  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      _factor > 0 && super.hitTestChildren(result, position: position);

  @override
  void dispose() {
    _clip.layer = null;
    super.dispose();
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(DoubleProperty('factor', _factor))
      ..add(EnumProperty<Axis>('axis', _axis))
      ..add(FlagProperty('anchorEnd', value: _anchorEnd, ifTrue: 'keeps the end'))
      ..add(FlagProperty('foldsWidth', value: _foldsWidth, ifTrue: 'folds width'))
      ..add(EnumProperty<TextDirection>('textDirection', _textDirection));
  }
}

/// Reports its child's laid-out size through [onSize], after the frame, each time it changes
/// (pinned-host.md, AuraMeasureSize).
///
/// The first layout counts as a change; a layout at the same size does not.
class AuraMeasureSize extends SingleChildRenderObjectWidget {
  const AuraMeasureSize({super.key, required this.onSize, required Widget super.child});

  final ValueChanged<Size> onSize;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderMeasureSize(onSize);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) {
    (renderObject as _RenderMeasureSize).onSize = onSize;
  }
}

class _RenderMeasureSize extends RenderProxyBox {
  _RenderMeasureSize(this.onSize);

  ValueChanged<Size> onSize;

  /// The size last reported, and the size of the latest layout.
  Size? _reported, _latest;
  bool _pending = false;

  @override
  void performLayout() {
    super.performLayout();
    _latest = size;
    if (_pending || _latest == _reported) return;
    _pending = true;
    SchedulerBinding.instance.addPostFrameCallback(_report, debugLabel: 'AuraMeasureSize.report');
  }

  /// After the frame, so the listener may rebuild without touching a layout in progress. Several
  /// layouts in one frame report once, with the last size.
  void _report(Duration _) {
    _pending = false;
    final Size? now = _latest;
    if (!attached || now == null || now == _reported) return;
    _reported = now;
    onSize(now);
  }
}
