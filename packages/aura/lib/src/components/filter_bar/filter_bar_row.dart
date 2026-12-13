import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../part/part.dart';
import 'filter_bar_fit.dart';

/// Fits the row from the laid-out widths of the stand-ins, in their order, and the row's width.
typedef FilterBarFitter = FilterBarFit Function(List<double> widths, double width);

/// The row of a filter bar, fitted from real widths (filter-bar.md, Layout & behaviour: "rows are
/// counted as they are drawn").
///
/// Every item the row may hold is first laid out as a stand-in, at the row's width, under the
/// same text size, density and reading direction as the row, so its width is the drawn width to
/// the pixel. The stand-ins are only laid out: never painted, never hit, never read, and out of
/// the focus order. From their widths [fit] decides what is in view, and [builder] builds the row
/// of just those, during the same layout. So no frame ever shows the wrong set, and what is not
/// in view is not in the tree at all: not in the focus order, not in the semantics, not a part.
class FilterBarRow extends StatelessWidget {
  const FilterBarRow({super.key, required this.standIns, required this.fit, required this.builder});

  /// One widget per item to measure, keyed, laid out loosely at the row's width.
  final List<Widget> standIns;

  final FilterBarFitter fit;

  /// The row itself, from the fit; it is laid out at the row's width.
  final Widget Function(BuildContext context, FilterBarFit fit) builder;

  @override
  Widget build(BuildContext context) {
    // Under the gallery's scope the stand-ins report no parts: a nearer scope with nowhere to
    // report silences them.
    final bool scoped = AuraPartScope.maybeOf(context) != null;
    Widget silent(Widget child) => scoped ? AuraPartScope(child: child) : child;
    return _FitHost(
      fit: fit,
      children: <Widget>[
        for (final Widget standIn in standIns)
          KeyedSubtree(
            key: standIn.key,
            child: ExcludeFocus(child: TickerMode(enabled: false, child: silent(standIn))),
          ),
        LayoutBuilder(
          key: const ValueKey<String>('row'),
          builder: (BuildContext context, BoxConstraints constraints) =>
              builder(context, (constraints as _FitConstraints).fit),
        ),
      ],
    );
  }
}

/// The row's constraints, carrying the fit, so the row is built again exactly when the fit
/// changes.
class _FitConstraints extends BoxConstraints {
  const _FitConstraints({required double width, required this.fit}) : super(minWidth: width, maxWidth: width);

  final FilterBarFit fit;

  @override
  bool operator ==(Object other) => super == other && other is _FitConstraints && other.fit == fit;

  @override
  int get hashCode => Object.hash(super.hashCode, fit);
}

class _FitHost extends MultiChildRenderObjectWidget {
  const _FitHost({required this.fit, required super.children});

  final FilterBarFitter fit;

  @override
  MultiChildRenderObjectElement createElement() => _FitHostElement(this);

  @override
  _RenderFitHost createRenderObject(BuildContext context) => _RenderFitHost(fit);

  @override
  void updateRenderObject(BuildContext context, _RenderFitHost renderObject) => renderObject.fit = fit;
}

class _FitHostElement extends MultiChildRenderObjectElement {
  _FitHostElement(_FitHost super.widget);

  // The stand-ins are offstage, as an Offstage child is: only the row is on stage.
  @override
  void debugVisitOnstageChildren(ElementVisitor visitor) {
    Element? row;
    visitChildren((Element child) => row = child);
    if (row != null) visitor(row!);
  }
}

class _FitParentData extends ContainerBoxParentData<RenderBox> {}

/// Lays out every child but the last as a stand-in, then the last, the row, with the fit. Only
/// the row paints, takes hits and has semantics.
class _RenderFitHost extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _FitParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _FitParentData> {
  _RenderFitHost(this._fit);

  FilterBarFitter _fit;
  set fit(FilterBarFitter value) {
    if (identical(value, _fit)) return;
    _fit = value;
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _FitParentData) child.parentData = _FitParentData();
  }

  @override
  void performLayout() {
    assert(
      constraints.hasBoundedWidth,
      'A filter bar needs a bounded width (filter-bar.md, Layout & behaviour).',
    );
    final double width = constraints.maxWidth;
    final RenderBox row = lastChild!;
    // The constraints the row's `Wrap` gives each of its items.
    final BoxConstraints loose = BoxConstraints(maxWidth: width);
    final List<double> widths = <double>[];
    for (RenderBox? child = firstChild; child != null && child != row; child = childAfter(child)) {
      child.layout(loose, parentUsesSize: true);
      widths.add(child.size.width);
    }
    row.layout(_FitConstraints(width: width, fit: _fit(widths, width)), parentUsesSize: true);
    size = constraints.constrain(row.size);
  }

  // Like a LayoutBuilder, the row only exists once it is laid out: there is nothing to ask ahead.
  @override
  double computeMinIntrinsicWidth(double height) => _noIntrinsics();

  @override
  double computeMaxIntrinsicWidth(double height) => _noIntrinsics();

  @override
  double computeMinIntrinsicHeight(double width) => _noIntrinsics();

  @override
  double computeMaxIntrinsicHeight(double width) => _noIntrinsics();

  double _noIntrinsics() {
    assert(
      RenderObject.debugCheckingIntrinsics,
      'A filter bar builds its row during layout, so it has no intrinsic size.',
    );
    return 0;
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    assert(debugCannotComputeDryLayout(reason: 'A filter bar builds its row during layout.'));
    return Size.zero;
  }

  @override
  double? computeDistanceToActualBaseline(TextBaseline baseline) =>
      lastChild?.getDistanceToActualBaseline(baseline);

  @override
  void paint(PaintingContext context, Offset offset) {
    final RenderBox? row = lastChild;
    if (row != null) context.paintChild(row, offset);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    final RenderBox? row = lastChild;
    return row != null && row.hitTest(result, position: position);
  }

  @override
  void visitChildrenForSemantics(RenderObjectVisitor visitor) {
    final RenderBox? row = lastChild;
    if (row != null) visitor(row);
  }
}
