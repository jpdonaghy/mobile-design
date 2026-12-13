// The filter sheet's footer: Reset at the start and the results button filling the rest, or, when
// the two do not fit side by side, Reset centred under the button (filter-sheet.md, Sizes /
// Dimensions: Footer, Reset, Results button; Layout & behaviour; Accessibility).
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../button/button.dart';
import '../part/part.dart';
import '../text_button/text_button.dart';

/// The footer's row: Reset, then the results button. The sheet's footer slot pads it.
class FilterSheetFooter extends StatelessWidget {
  const FilterSheetFooter({
    super.key,
    required this.resetLabel,
    required this.onReset,
    required this.resultsLabel,
    required this.onResults,
  });

  final String resetLabel;

  /// Null: Reset shows its disabled look.
  final VoidCallback? onReset;

  final String resultsLabel;
  final VoidCallback onResults;

  @override
  Widget build(BuildContext context) {
    final spacing = context.aura.spacing;
    // Tab follows the drawing whatever the app's order: Reset then the button side by side, the
    // button then Reset when Reset stands under it (filter-sheet.md, Accessibility: Keys).
    return FocusTraversalGroup(
      policy: ReadingOrderTraversalPolicy(),
      child: FilterSheetFooterLayout(
        gap: spacing.s3,
        stackedGap: spacing.s2,
        // Reset's padding reaches into the footer's side padding, so its words start on the
        // body's column.
        pullOut: spacing.s2,
        reset: AuraPart(
          id: 'reset',
          child: FilterSheetReset(label: resetLabel, onPressed: onReset),
        ),
        results: AuraPart(
          id: 'results',
          // One node: the button, its label a polite live region, so a new count is read as the
          // filters change.
          child: MergeSemantics(
            child: Semantics(
              liveRegion: true,
              child: AuraButton(label: resultsLabel, full: true, onPressed: onResults),
            ),
          ),
        ),
      ),
    );
  }
}

/// Reset: a brand text button, unavailable when [onPressed] is null.
class FilterSheetReset extends StatelessWidget {
  const FilterSheetReset({super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => AuraTextButton(label: label, onPressed: onPressed);
}

/// Lays out [reset] and [results]. Side by side while Reset at its own width, [gap] and the
/// button with its label on one line fit: Reset standing [pullOut] past the logical start, the
/// button filling the rest, the two centred on one height. Otherwise the button takes the whole
/// width and Reset sits under it, centred, [stackedGap] below.
class FilterSheetFooterLayout extends MultiChildRenderObjectWidget {
  FilterSheetFooterLayout({
    super.key,
    required this.gap,
    required this.stackedGap,
    required this.pullOut,
    required Widget reset,
    required Widget results,
  }) : super(children: <Widget>[reset, results]);

  final double gap;
  final double stackedGap;
  final double pullOut;

  @override
  RenderFilterSheetFooter createRenderObject(BuildContext context) => RenderFilterSheetFooter(
    gap: gap,
    stackedGap: stackedGap,
    pullOut: pullOut,
    textDirection: Directionality.of(context),
  );

  @override
  void updateRenderObject(BuildContext context, RenderFilterSheetFooter renderObject) {
    renderObject
      ..gap = gap
      ..stackedGap = stackedGap
      ..pullOut = pullOut
      ..textDirection = Directionality.of(context);
  }
}

class _Slot extends ContainerBoxParentData<RenderBox> {}

class RenderFilterSheetFooter extends RenderBox
    with ContainerRenderObjectMixin<RenderBox, _Slot>, RenderBoxContainerDefaultsMixin<RenderBox, _Slot> {
  RenderFilterSheetFooter({
    required this._gap,
    required this._stackedGap,
    required this._pullOut,
    required this._textDirection,
  });

  double _gap;
  set gap(double value) {
    if (value == _gap) return;
    _gap = value;
    markNeedsLayout();
  }

  double _stackedGap;
  set stackedGap(double value) {
    if (value == _stackedGap) return;
    _stackedGap = value;
    markNeedsLayout();
  }

  double _pullOut;
  set pullOut(double value) {
    if (value == _pullOut) return;
    _pullOut = value;
    markNeedsLayout();
  }

  TextDirection _textDirection;
  set textDirection(TextDirection value) {
    if (value == _textDirection) return;
    _textDirection = value;
    markNeedsLayout();
  }

  RenderBox get _reset => firstChild!;
  RenderBox get _results => lastChild!;

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _Slot) child.parentData = _Slot();
  }

  double get _resetWidth => _reset.getMaxIntrinsicWidth(double.infinity);
  double get _resultsWidth => _results.getMaxIntrinsicWidth(double.infinity);

  /// Whether the two stand side by side in [width].
  bool _sideBySide(double width) => !width.isFinite || _resetWidth - _pullOut + _gap + _resultsWidth <= width;

  @override
  double computeMinIntrinsicWidth(double height) =>
      math.max(_reset.getMinIntrinsicWidth(height), _results.getMinIntrinsicWidth(height));

  @override
  double computeMaxIntrinsicWidth(double height) =>
      math.max(0, _reset.getMaxIntrinsicWidth(height) - _pullOut) +
      _gap +
      _results.getMaxIntrinsicWidth(height);

  @override
  double computeMinIntrinsicHeight(double width) => _heightAt(width, least: true);

  @override
  double computeMaxIntrinsicHeight(double width) => _heightAt(width, least: false);

  double _heightAt(double width, {required bool least}) {
    double tall(RenderBox box, double w) =>
        least ? box.getMinIntrinsicHeight(w) : box.getMaxIntrinsicHeight(w);
    if (_sideBySide(width)) {
      final double reset = math.min(_resetWidth, width + _pullOut);
      return math.max(tall(_reset, reset), tall(_results, math.max(0, width + _pullOut - reset - _gap)));
    }
    return tall(_results, width) + _stackedGap + tall(_reset, width);
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) => _layout(constraints, ChildLayoutHelper.dryLayoutChild);

  @override
  void performLayout() {
    size = _layout(constraints, ChildLayoutHelper.layoutChild, place: true);
  }

  Size _layout(BoxConstraints constraints, ChildLayouter layoutChild, {bool place = false}) {
    final double width = constraints.maxWidth;
    void at(RenderBox child, Offset offset) {
      if (place) (child.parentData! as _Slot).offset = offset;
    }

    if (_sideBySide(width)) {
      final Size reset = layoutChild(_reset, BoxConstraints(maxWidth: width + _pullOut));
      // How much of the row Reset takes: its box, less what stands past the start.
      final double taken = math.max(0, reset.width - _pullOut);
      // The button is told its width: it stretches to fill, so it must be given one.
      final double rest = width.isFinite ? math.max(0, width - taken - _gap) : _resultsWidth;
      final Size results = layoutChild(_results, BoxConstraints.tightFor(width: rest));
      final double tall = math.max(reset.height, results.height);
      final double wide = taken + _gap + results.width;
      final bool rtl = _textDirection == TextDirection.rtl;
      at(_reset, Offset(rtl ? wide - taken : -_pullOut, (tall - reset.height) / 2));
      at(_results, Offset(rtl ? 0 : wide - results.width, (tall - results.height) / 2));
      return constraints.constrain(Size(wide, tall));
    }

    final Size results = layoutChild(_results, BoxConstraints.tightFor(width: width));
    final Size reset = layoutChild(_reset, BoxConstraints(maxWidth: width));
    at(_results, Offset.zero);
    at(_reset, Offset((width - reset.width) / 2, results.height + _stackedGap));
    return constraints.constrain(Size(width, results.height + _stackedGap + reset.height));
  }

  // Reset can stand past the start of this box: test the children wherever they are.
  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (!hitTestChildren(result, position: position)) return false;
    result.add(BoxHitTestEntry(this, position));
    return true;
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);

  @override
  void paint(PaintingContext context, Offset offset) => defaultPaint(context, offset);
}
