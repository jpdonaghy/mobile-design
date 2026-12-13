import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

/// The spacing tabs are laid out with, read from the theme (tabs.md, Sizes /
/// Dimensions).
@immutable
class TabsMetrics {
  const TabsMetrics({
    required this.gutter,
    required this.padding,
    required this.gap,
    required this.countGap,
    required this.clearance,
    required this.tapTarget,
    required this.bar,
  });

  /// `padScreen`, on each side of the viewport.
  final double gutter;

  /// `s4`, each side of a tab's content.
  final double padding;

  /// `s1`, between tabs.
  final double gap;

  /// `s2`, from a label to its count.
  final double countGap;

  /// `s1`, the least room above and below a tab's content.
  final double clearance;

  /// `standardTapTarget`: the floor of a tab's width and of the rail's height.
  final double tapTarget;

  /// `tabsBarThickness`: the bar's height, kept clear under every tab's content.
  final double bar;
}

/// Lays one label out by the spec's rule (tabs.md, Derived geometry): in both [style]
/// (at rest) and [chosenStyle] (chosen), at most [maxWidth], as wide as the wider of the two
/// rounded up; both are then laid out again at exactly that width, and the height is the taller
/// of the two line-box heights rounded up. So choosing a tab never changes its size.
Size measureTabsLabel(
  String text, {
  required TextStyle style,
  required TextStyle chosenStyle,
  required double maxWidth,
  required TextDirection textDirection,
  required TextScaler textScaler,
  Locale? locale,
  TextHeightBehavior? textHeightBehavior,
}) {
  final TextPainter painter = TextPainter(
    textAlign: TextAlign.center,
    textDirection: textDirection,
    textScaler: textScaler,
    locale: locale,
    textHeightBehavior: textHeightBehavior,
    textWidthBasis: TextWidthBasis.longestLine,
  );
  final List<TextStyle> styles = <TextStyle>[style, chosenStyle];
  try {
    double widest = 0;
    for (final TextStyle each in styles) {
      painter.text = TextSpan(text: text, style: each);
      painter.layout(maxWidth: maxWidth);
      widest = math.max(widest, painter.width);
    }
    final double width = math.min(maxWidth, widest.ceilToDouble());
    double tallest = 0;
    for (final TextStyle each in styles) {
      painter.text = TextSpan(text: text, style: each);
      painter.layout(minWidth: width, maxWidth: width);
      tallest = math.max(tallest, painter.height);
    }
    return Size(width, tallest.ceilToDouble());
  } finally {
    painter.dispose();
  }
}

/// The room a count takes (tabs.md, Derived geometry): its number [text] in the badge's
/// type, as the badge draws it, its width rounded up, with the badge's padding round it.
Size measureTabsCount(
  String text, {
  required TextStyle style,
  required double padX,
  required double padY,
  required TextDirection textDirection,
  required TextScaler textScaler,
  Locale? locale,
  TextHeightBehavior? textHeightBehavior,
}) {
  final TextPainter painter = TextPainter(
    text: TextSpan(text: text, style: style),
    maxLines: 1,
    textDirection: textDirection,
    textScaler: textScaler,
    locale: locale,
    textHeightBehavior: textHeightBehavior,
  );
  try {
    painter.layout();
    return Size(painter.width.ceilToDouble() + 2 * padX, painter.height + 2 * padY);
  } finally {
    painter.dispose();
  }
}

/// Where everything in a row of tabs sits, in the scroll content's logical coordinates: 0 is
/// the first tab's start edge, just inside the start gutter (tabs.md, Derived
/// geometry).
@immutable
class TabsGeometry {
  const TabsGeometry._({
    required this.metrics,
    required this.viewportWidth,
    required this.labels,
    required this.counts,
    required this.starts,
    required this.widths,
    required this.railHeight,
  });

  /// Places tabs whose labels measured [labels], and whose counts measured [counts] (null where a
  /// tab shows none), in a viewport [viewportWidth] wide.
  factory TabsGeometry.place({
    required double viewportWidth,
    required TabsMetrics metrics,
    required List<Size> labels,
    List<Size?>? counts,
  }) {
    final List<Size?> slots = counts ?? List<Size?>.filled(labels.length, null);
    assert(slots.length == labels.length, 'one count slot per label');
    final List<double> starts = <double>[];
    final List<double> widths = <double>[];
    double x = 0;
    double tallest = 0;
    for (int i = 0; i < labels.length; i++) {
      if (i > 0) x += metrics.gap;
      starts.add(x);
      final double content = labels[i].width + countRoom(slots[i], metrics);
      final double width = math.max(metrics.tapTarget, content + 2 * metrics.padding);
      widths.add(width);
      x += width;
      tallest = math.max(tallest, math.max(labels[i].height, slots[i]?.height ?? 0));
    }
    return TabsGeometry._(
      metrics: metrics,
      viewportWidth: viewportWidth,
      labels: List<Size>.unmodifiable(labels),
      counts: List<Size?>.unmodifiable(slots),
      starts: List<double>.unmodifiable(starts),
      widths: List<double>.unmodifiable(widths),
      railHeight: math.max(metrics.tapTarget, tallest + 2 * metrics.clearance + metrics.bar),
    );
  }

  /// The narrowest viewport tabs can be given: two gutters and one tap target.
  static double minViewportWidth(TabsMetrics metrics) => 2 * metrics.gutter + metrics.tapTarget;

  /// What a count of [count]'s size adds to a tab's content: the gap before it and its width.
  static double countRoom(Size? count, TabsMetrics metrics) =>
      count == null ? 0 : metrics.countGap + count.width;

  /// The widest a label may be in a viewport this wide, beside a count of [count]'s size.
  static double maxLabelWidthFor(double viewportWidth, TabsMetrics metrics, {Size? count}) =>
      math.max(0, viewportWidth - 2 * metrics.gutter - 2 * metrics.padding - countRoom(count, metrics));

  final TabsMetrics metrics;
  final double viewportWidth;

  /// Each label's laid-out size.
  final List<Size> labels;

  /// Each count's size; null where a tab shows none.
  final List<Size?> counts;

  /// Each tab's start edge.
  final List<double> starts;

  /// Each tab's width: its content and padding, at least a tap target. The bar under the chosen
  /// tab is as wide.
  final List<double> widths;

  /// Every tab's height, and the rail's.
  final double railHeight;

  int get length => starts.length;

  /// The viewport between the gutters.
  double get readingWidth => viewportWidth - 2 * metrics.gutter;

  /// The last tab's end edge.
  double get extent => starts.isEmpty ? 0 : starts.last + widths.last;

  /// The scroll content's width, gutters aside: the reading width when everything fits.
  double get contentWidth => math.max(readingWidth, extent);

  /// The furthest the row scrolls; 0 when everything fits.
  double get maxOffset => contentWidth - readingWidth;

  bool get overflows => maxOffset > 0;

  /// Where tab [index]'s label starts: its content, the label and any count, is centred in the
  /// tab.
  double labelStart(int index) =>
      starts[index] + (widths[index] - labels[index].width - countRoom(counts[index], metrics)) / 2;

  /// The scroll offset that puts tab [index]'s centre at the viewport's centre, as near as the
  /// row allows.
  double revealOffset(int index) =>
      (starts[index] + widths[index] / 2 - readingWidth / 2).clamp(0.0, maxOffset);

  /// How far each gutter has faded at scroll [offset]: 0 is no fade, 1 is fully faded at the
  /// outer edge.
  ({double start, double end}) fades(double offset) {
    final double gutter = metrics.gutter;
    if (gutter <= 0) return (start: 0, end: 0);
    return (start: (offset / gutter).clamp(0.0, 1.0), end: ((maxOffset - offset) / gutter).clamp(0.0, 1.0));
  }

  /// Equal when every tab sits in the same place in the same viewport.
  bool samePlaceAs(TabsGeometry? other) =>
      other != null &&
      other.viewportWidth == viewportWidth &&
      other.railHeight == railHeight &&
      _sameList(other.starts, starts) &&
      _sameList(other.widths, widths) &&
      listEquals(other.labels, labels) &&
      listEquals(other.counts, counts);

  static bool _sameList(List<double> a, List<double> b) {
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }
}
