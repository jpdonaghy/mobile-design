// The rail stack of AuraRangePicker (range-picker.md, Anatomy 2 and 3; Sizes / Dimensions): one
// box that lays its pieces out by the spec's arithmetic. The tags and ruler labels are measured
// first, because the rail's centre and the stack's height follow their heights, which grow with
// the reader's text size.
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import 'range_picker_logic.dart';

/// The pieces of the rail stack, in paint order (range-picker.md, Anatomy 2).
enum RangeRailPiece { track, divider, selection, anchor, ruler, lowThumb, highThumb, lowTag, highTag }

/// The numbers the rail is laid out by, resolved from the theme and the picker's state.
@immutable
class RangeRailMetrics {
  const RangeRailMetrics({
    required this.track,
    required this.gap,
    required this.dividerWidth,
    required this.dividerHeight,
    required this.dividerDrop,
    required this.anchorWidth,
    required this.hitBox,
    required this.tagGap,
    required this.stops,
    required this.low,
    required this.high,
    required this.ruler,
    this.lowX,
    this.highX,
  });

  /// The track's height, `T`.
  final double track;

  /// `s1`: from the tags down to the track, and from the track down to the ruler.
  final double gap;

  final double dividerWidth;
  final double dividerHeight;

  /// How far the dividers sit below the track's centre line: half the selection's shadow reach.
  final double dividerDrop;

  final double anchorWidth;

  /// The thumb's square hit box.
  final double hitBox;

  /// The least space between the two tags.
  final double tagGap;

  /// How many stops the rail keeps.
  final int stops;

  /// The low thumb's stop; null with one thumb, where the selection runs from the rail's start.
  final int? low;

  /// The high thumb's stop, or the one thumb's.
  final int high;

  /// Whether the stack keeps room for a ruler row.
  final bool ruler;

  /// In glass, where the thumbs stand on this frame, logical x from the start edge: between
  /// stops while one is dragged or glides (range-picker.md, Glass). Null: on their stops.
  final double? lowX;
  final double? highX;

  @override
  bool operator ==(Object other) =>
      other is RangeRailMetrics &&
      other.track == track &&
      other.gap == gap &&
      other.dividerWidth == dividerWidth &&
      other.dividerHeight == dividerHeight &&
      other.dividerDrop == dividerDrop &&
      other.anchorWidth == anchorWidth &&
      other.hitBox == hitBox &&
      other.tagGap == tagGap &&
      other.stops == stops &&
      other.low == low &&
      other.high == high &&
      other.ruler == ruler &&
      other.lowX == lowX &&
      other.highX == highX;

  @override
  int get hashCode => Object.hash(
    track,
    gap,
    dividerWidth,
    dividerHeight,
    dividerDrop,
    anchorWidth,
    hitBox,
    tagGap,
    stops,
    low,
    high,
    ruler,
    lowX,
    highX,
  );
}

/// Places [child] as one [piece] of the rail, at kept stop [stop] where the piece has one.
class RangeRailSlot extends ParentDataWidget<RangeRailParentData> {
  const RangeRailSlot({super.key, required this.piece, this.stop = 0, required super.child});

  final RangeRailPiece piece;
  final int stop;

  @override
  void applyParentData(RenderObject renderObject) {
    final RangeRailParentData data = renderObject.parentData! as RangeRailParentData;
    if (data.piece == piece && data.stop == stop) return;
    data
      ..piece = piece
      ..stop = stop;
    renderObject.parent?.markNeedsLayout();
  }

  @override
  Type get debugTypicalAncestorWidgetClass => RangeRailLayout;
}

class RangeRailParentData extends ContainerBoxParentData<RenderBox> {
  RangeRailPiece piece = RangeRailPiece.track;
  int stop = 0;
}

/// The rail stack: as wide as it is allowed, as tall as the spec's stack height. Its children
/// are [RangeRailSlot]s, painted in the order given.
class RangeRailLayout extends MultiChildRenderObjectWidget {
  const RangeRailLayout({super.key, required this.metrics, required this.textDirection, super.children});

  final RangeRailMetrics metrics;
  final TextDirection textDirection;

  @override
  RenderRangeRail createRenderObject(BuildContext context) => RenderRangeRail(metrics, textDirection);

  @override
  void updateRenderObject(BuildContext context, RenderRangeRail renderObject) {
    renderObject
      ..metrics = metrics
      ..textDirection = textDirection;
  }
}

class RenderRangeRail extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, RangeRailParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, RangeRailParentData> {
  RenderRangeRail(this._metrics, this._textDirection);

  RangeRailMetrics get metrics => _metrics;
  RangeRailMetrics _metrics;
  set metrics(RangeRailMetrics value) {
    if (value == _metrics) return;
    _metrics = value;
    markNeedsLayout();
  }

  TextDirection get textDirection => _textDirection;
  TextDirection _textDirection;
  set textDirection(TextDirection value) {
    if (value == _textDirection) return;
    _textDirection = value;
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! RangeRailParentData) child.parentData = RangeRailParentData();
  }

  @override
  void performLayout() {
    assert(constraints.hasBoundedWidth, 'AuraRangePicker fills its width, so it needs a bounded one.');
    final RangeRailMetrics m = _metrics;
    final double width = constraints.maxWidth;
    final double t = m.track;
    final double inset = t / 2;
    final double railWidth = math.max(0, width - t);
    double xOf(int i) => rangeStopX(i, m.stops, inset, railWidth);
    // The thumbs, and the tags over them, stand on their stops unless glass moves them between.
    final double lowAt = m.lowX ?? xOf(m.low ?? 0);
    final double highAt = m.highX ?? xOf(m.high);
    final BoxConstraints loose = BoxConstraints(maxWidth: width);

    // The text first: the tags set the rail's centre and the ruler labels the stack's foot.
    double tagHeight = 0, labelHeight = 0;
    RenderBox? lowTag, highTag;
    for (RenderBox? child = firstChild; child != null; child = childAfter(child)) {
      switch ((child.parentData! as RangeRailParentData).piece) {
        case RangeRailPiece.lowTag || RangeRailPiece.highTag:
          child.layout(loose, parentUsesSize: true);
          tagHeight = math.max(tagHeight, child.size.height);
          if ((child.parentData! as RangeRailParentData).piece == RangeRailPiece.lowTag) {
            lowTag = child;
          } else {
            highTag = child;
          }
        case RangeRailPiece.ruler:
          child.layout(loose, parentUsesSize: true);
          labelHeight = math.max(labelHeight, child.size.height);
        default:
          break;
      }
    }
    final double centre = math.max(tagHeight + m.gap + t / 2, m.hitBox / 2);
    final double trackTop = centre - t / 2;
    final double rulerTop = centre + t / 2 + m.gap;
    final double dividerTop = trackTop + m.gap + m.dividerDrop;
    size = constraints.constrain(
      Size(width, math.max(centre + m.hitBox / 2, m.ruler ? rulerTop + labelHeight : centre + t / 2)),
    );

    final ({double? low, double high}) tags = rangeTagLefts(
      lowCentre: m.low == null || lowTag == null ? null : lowAt,
      lowWidth: lowTag?.size.width,
      highCentre: highAt,
      highWidth: highTag?.size.width ?? 0,
      width: width,
      gap: m.tagGap,
    );

    for (RenderBox? child = firstChild; child != null; child = childAfter(child)) {
      final RangeRailParentData data = child.parentData! as RangeRailParentData;
      switch (data.piece) {
        case RangeRailPiece.track:
          _place(child, BoxConstraints.tight(Size(width, t)), 0, trackTop);
        case RangeRailPiece.divider:
          _place(
            child,
            BoxConstraints.tight(Size(m.dividerWidth, m.dividerHeight)),
            xOf(data.stop) - m.dividerWidth / 2,
            dividerTop,
          );
        case RangeRailPiece.selection:
          final double start = m.low == null ? 0 : xOf(m.low!) - t / 2;
          final double end = xOf(m.high) + t / 2;
          _place(child, BoxConstraints.tight(Size(math.max(0, end - start), t)), start, trackTop);
        case RangeRailPiece.anchor:
          _place(
            child,
            BoxConstraints.tight(Size(m.anchorWidth, m.dividerHeight)),
            xOf(data.stop) - m.anchorWidth / 2,
            dividerTop,
          );
        case RangeRailPiece.ruler:
          final double w = child.size.width;
          _position(child, (xOf(data.stop) - w / 2).clamp(0.0, math.max(0.0, width - w)), rulerTop);
        case RangeRailPiece.lowThumb || RangeRailPiece.highThumb:
          _place(
            child,
            BoxConstraints.tight(Size.square(m.hitBox)),
            (data.piece == RangeRailPiece.lowThumb ? lowAt : highAt) - m.hitBox / 2,
            centre - m.hitBox / 2,
          );
        case RangeRailPiece.lowTag:
          _position(child, tags.low ?? 0, trackTop - m.gap - child.size.height);
        case RangeRailPiece.highTag:
          _position(child, tags.high, trackTop - m.gap - child.size.height);
      }
    }
  }

  void _place(RenderBox child, BoxConstraints constraints, double start, double top) {
    child.layout(constraints, parentUsesSize: true);
    _position(child, start, top);
  }

  /// Sets [child]'s offset from its logical [start], mirrored for right to left.
  void _position(RenderBox child, double start, double top) {
    final double left = _textDirection == TextDirection.rtl ? size.width - start - child.size.width : start;
    (child.parentData! as RangeRailParentData).offset = Offset(left, top);
  }

  @override
  void paint(PaintingContext context, Offset offset) => defaultPaint(context, offset);

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);
}
