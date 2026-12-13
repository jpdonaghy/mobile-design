part of 'sequence_rail.dart';

/// Where each cell was laid out along the strip, from its start edge: written by the row as it
/// lays out, read by the scroll position as the strip's extent is applied.
class _StripMetrics {
  List<double> starts = const <double>[], widths = const <double>[];

  /// The offset that puts cell [index]'s middle at the window's middle, held at the ends
  /// (sequence-rail.md, Layout & behaviour: In view): `start + width / 2 - viewport / 2`, clamped
  /// to the scroll extent. Null for a cell not laid out.
  double? target(int index, double viewport, double min, double max) {
    if (index < 0 || index >= starts.length) return null;
    return clampDouble(starts[index] + widths[index] / 2 - viewport / 2, min, math.max(min, max));
  }
}

/// The strip's scroll controller. It brings the [centre] cell to the middle as the strip is laid
/// out: once when [pending] (mount, a new window or text size), and at every layout while it
/// [hold]s (a pinned strip, whose cells change width as it folds), except while it is [gliding].
class _StripController extends ScrollController {
  _StripController() : super(keepScrollOffset: false);

  final _StripMetrics metrics = _StripMetrics();

  /// The cell kept in the middle.
  int centre = 0;

  bool hold = false;
  bool pending = true;
  bool gliding = false;

  /// Puts the centre cell in the middle now, outside layout.
  void holdNow() {
    final ScrollPosition position = this.position;
    final double? target = metrics.target(
      centre,
      position.viewportDimension,
      position.minScrollExtent,
      position.maxScrollExtent,
    );
    if (target != null && (position.pixels - target).abs() > precisionErrorTolerance) position.jumpTo(target);
  }

  @override
  ScrollPosition createScrollPosition(ScrollPhysics physics, ScrollContext context, ScrollPosition? oldPosition) =>
      _StripPosition(
        owner: this,
        physics: physics,
        context: context,
        initialPixels: initialScrollOffset,
        keepScrollOffset: keepScrollOffset,
        oldPosition: oldPosition,
        debugLabel: debugLabel,
      );
}

/// Corrects the offset while the strip is laid out, before it is painted, so the centre cell
/// lands in the middle on the frame its cells change: no frame shows it anywhere else.
class _StripPosition extends ScrollPositionWithSingleContext {
  _StripPosition({
    required this.owner,
    required super.physics,
    required super.context,
    super.initialPixels,
    super.keepScrollOffset,
    super.oldPosition,
    super.debugLabel,
  });

  final _StripController owner;
  bool _tellPending = false, _disposed = false;

  /// Glides to [to]. Unlike `animateTo`, the cells still take taps while it moves, so a second
  /// tap soon after the first is not lost.
  Future<void> glideTo(double to, {required Duration duration, required Curve curve}) {
    final _Glide glide = _Glide(this, from: pixels, to: to, duration: duration, curve: curve, vsync: context.vsync);
    beginActivity(glide);
    return glide.done;
  }

  @override
  bool applyContentDimensions(double minScrollExtent, double maxScrollExtent) {
    final _StripController o = owner;
    // Never against a hand on the strip, a fling, or a glide.
    if ((o.hold || o.pending) && !o.gliding && !(activity?.isScrolling ?? false)) {
      final double? target = o.metrics.target(o.centre, viewportDimension, minScrollExtent, maxScrollExtent);
      if (target != null) {
        o.pending = false;
        if ((pixels - target).abs() > precisionErrorTolerance) {
          correctPixels(target);
          _tellSoon();
        }
      }
    }
    return super.applyContentDimensions(minScrollExtent, maxScrollExtent);
  }

  /// A correction tells no one; after the frame, whoever follows the offset (the scroller's
  /// semantics) hears of it.
  void _tellSoon() {
    if (_tellPending) return;
    _tellPending = true;
    SchedulerBinding.instance.addPostFrameCallback((_) {
      _tellPending = false;
      if (!_disposed) notifyListeners();
    }, debugLabel: 'AuraSequenceRail.strip');
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

/// A glide that lets touches through to the cells.
class _Glide extends DrivenScrollActivity {
  _Glide(super.delegate, {required super.from, required super.to, required super.duration, required super.curve, required super.vsync});

  @override
  bool get shouldIgnorePointer => false;
}

/// Clips the strip at its two ends only, so the cells pass under the screen's edges and a focus
/// ring [reach] past a cell is never cut above or below.
class _EndsClip extends CustomClipper<Rect> {
  const _EndsClip({required this.reach});

  final double reach;

  @override
  Rect getClip(Size size) => Rect.fromLTRB(0, -reach, size.width, size.height + reach);

  @override
  bool shouldReclip(_EndsClip oldClipper) => oldClipper.reach != reach;
}

/// The row of cells (sequence-rail.md, Layout & behaviour: The row): from the start edge past a
/// gutter, each at its natural width between [minCell] and [maxCell], [gap] apart, every one as
/// tall as the tallest, with the strip's top and bottom padding round them.
class _StripRow extends MultiChildRenderObjectWidget {
  const _StripRow({
    required this.gutter,
    required this.gap,
    required this.padTop,
    required this.padBottom,
    required this.minCell,
    required this.maxCell,
    required this.metrics,
    required super.children,
  });

  final double gutter, gap, padTop, padBottom, minCell, maxCell;
  final _StripMetrics metrics;

  @override
  _RenderStripRow createRenderObject(BuildContext context) => _RenderStripRow(
    gutter: gutter,
    gap: gap,
    padTop: padTop,
    padBottom: padBottom,
    minCell: minCell,
    maxCell: maxCell,
    metrics: metrics,
    textDirection: Directionality.of(context),
  );

  @override
  void updateRenderObject(BuildContext context, _RenderStripRow renderObject) {
    renderObject
      ..gutter = gutter
      ..gap = gap
      ..padTop = padTop
      ..padBottom = padBottom
      ..minCell = minCell
      ..maxCell = maxCell
      ..metrics = metrics
      ..textDirection = Directionality.of(context);
  }
}

class _StripParentData extends ContainerBoxParentData<RenderBox> {}

class _RenderStripRow extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _StripParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _StripParentData> {
  _RenderStripRow({
    required this._gutter,
    required this._gap,
    required this._padTop,
    required this._padBottom,
    required this._minCell,
    required this._maxCell,
    required this.metrics,
    required this._textDirection,
  });

  _StripMetrics metrics;

  double _gutter;
  set gutter(double value) => _set(_gutter, value, () => _gutter = value);

  double _gap;
  set gap(double value) => _set(_gap, value, () => _gap = value);

  double _padTop;
  set padTop(double value) => _set(_padTop, value, () => _padTop = value);

  double _padBottom;
  set padBottom(double value) => _set(_padBottom, value, () => _padBottom = value);

  double _minCell;
  set minCell(double value) => _set(_minCell, value, () => _minCell = value);

  double _maxCell;
  set maxCell(double value) => _set(_maxCell, value, () => _maxCell = value);

  TextDirection _textDirection;
  set textDirection(TextDirection value) {
    if (value == _textDirection) return;
    _textDirection = value;
    markNeedsLayout();
  }

  void _set(double was, double now, VoidCallback assign) {
    if (was == now) return;
    assign();
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _StripParentData) child.parentData = _StripParentData();
  }

  BoxConstraints get _cellConstraints => BoxConstraints(minWidth: _minCell, maxWidth: math.max(_minCell, _maxCell));

  /// The strip's length for cells of these widths: a gutter at each end and a gap between.
  double _length(List<double> widths) =>
      widths.isEmpty ? 2 * _gutter : 2 * _gutter + widths.fold<double>(0, (double a, double w) => a + w) + _gap * (widths.length - 1);

  Size _sizeFor(BoxConstraints constraints, Size Function(RenderBox child, BoxConstraints c) measure) {
    final List<double> widths = <double>[];
    double tallest = 0;
    for (RenderBox? child = firstChild; child != null; child = childAfter(child)) {
      final Size size = measure(child, _cellConstraints);
      widths.add(size.width);
      tallest = math.max(tallest, size.height);
    }
    return constraints.constrain(Size(_length(widths), _padTop + tallest + _padBottom));
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      _sizeFor(constraints, (RenderBox child, BoxConstraints c) => child.getDryLayout(c));

  @override
  double computeMinIntrinsicWidth(double height) => computeMaxIntrinsicWidth(height);

  @override
  double computeMaxIntrinsicWidth(double height) => getDryLayout(const BoxConstraints()).width;

  @override
  double computeMinIntrinsicHeight(double width) => computeMaxIntrinsicHeight(width);

  @override
  double computeMaxIntrinsicHeight(double width) => getDryLayout(const BoxConstraints()).height;

  @override
  void performLayout() {
    // First at their natural sizes, to find each width and the tallest; then each again at its
    // width and that height, so every cell is as tall as the tallest, its lines at the top.
    final List<double> widths = <double>[];
    double tallest = 0;
    for (RenderBox? child = firstChild; child != null; child = childAfter(child)) {
      child.layout(_cellConstraints, parentUsesSize: true);
      widths.add(child.size.width);
      tallest = math.max(tallest, child.size.height);
    }
    size = constraints.constrain(Size(_length(widths), _padTop + tallest + _padBottom));
    final List<double> starts = <double>[];
    double start = _gutter;
    int i = 0;
    for (RenderBox? child = firstChild; child != null; child = childAfter(child), i++) {
      final double width = widths[i];
      child.layout(BoxConstraints.tightFor(width: width, height: tallest), parentUsesSize: true);
      starts.add(start);
      final double x = _textDirection == TextDirection.ltr ? start : size.width - start - width;
      (child.parentData! as _StripParentData).offset = Offset(x, _padTop);
      start += width + _gap;
    }
    metrics
      ..starts = starts
      ..widths = widths;
  }

  @override
  void paint(PaintingContext context, Offset offset) => defaultPaint(context, offset);

  /// A cell takes taps over the strip's whole height: folded, it is under 44 tall (sequence-rail.md,
  /// Folded). The gaps between cells take none.
  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    for (RenderBox? child = lastChild; child != null; child = childBefore(child)) {
      final RenderBox cell = child;
      final Offset at = (cell.parentData! as _StripParentData).offset;
      if (position.dx < at.dx || position.dx >= at.dx + cell.size.width) continue;
      final double bottom = at.dy + cell.size.height;
      final Offset inside = Offset(position.dx, clampDouble(position.dy, at.dy, math.max(at.dy, bottom - 0.5)));
      return result.addWithPaintOffset(
        offset: at,
        position: inside,
        hitTest: (BoxHitTestResult result, Offset transformed) => cell.hitTest(result, position: transformed),
      );
    }
    return false;
  }
}
