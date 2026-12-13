// Section header scope (specs/components/00-primitives/section-header-scope.md).
//
// A section header cannot see what is above or below it. The stackers (`AuraScreen`,
// `AuraGroup`) tell each child whether it opens the stack and how much space sits above it,
// and tell a header the top inset of the content under it. The header turns that into its own
// top and bottom padding, so headings never double their gap and rows sit as close to their
// header as a card does.
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';

/// "I am, or forward to, a section header" (Contract 1).
///
/// `AuraSectionHeader` answers true; `AuraFullBleed` forwards its child's answer.
abstract interface class AuraSectionHeaderMarker {
  bool get isSectionHeader;
}

/// The space this content leaves above its first visible line (Contract 1).
///
/// A list row, a definition row and a list answer `s3`; a timeline `gapList`, or 0 when it
/// opens on a month kicker or a band; `AuraFullBleed` forwards its child's answer.
abstract interface class AuraTopInsetMarker {
  double topInset(AuraThemeData aura);
}

/// Where a stacker placed a child: [first] when it opens the stack (it is the first child, or
/// sits directly after a section header), and [above], the space the stacker already put above
/// it (Contract 2).
typedef AuraSectionHeaderSlot = ({bool first, double above});

/// A gap a stacker lays between two children: the [widget] it places and the [height] it tells
/// the next child sits above it (Contract 3).
typedef AuraStackGap = ({Widget widget, double height});

/// Whether [widget] is a section header, looking through the wrappers that keep their child's
/// box and top edge (Contract 1).
bool auraIsSectionHeader(Widget widget) {
  final Widget? w = _throughWrappers(widget);
  return w is AuraSectionHeaderMarker && (w as AuraSectionHeaderMarker).isSectionHeader;
}

/// Whether [widget] itself is a section header. A header wrapped in other widgets is not bare:
/// it keeps the stacker's gutter as well as its own (Contract 1).
bool auraIsBareSectionHeader(Widget widget) =>
    widget is AuraSectionHeaderMarker && (widget as AuraSectionHeaderMarker).isSectionHeader;

/// The top inset [widget] declares, looking through the wrappers that keep their child's box and
/// top edge and into the first child of a column that stacks from the top; anything else is 0
/// (Contract 1).
double auraTopInsetOf(Widget widget, AuraThemeData aura) {
  final Widget? w = _throughWrappers(widget);
  if (w is AuraTopInsetMarker) return (w as AuraTopInsetMarker).topInset(aura);
  if (w is Flex && _stacksFromTop(w.direction, w.verticalDirection, w.mainAxisAlignment)) {
    return w.children.isEmpty ? 0 : auraTopInsetOf(w.children.first, aura);
  }
  return 0;
}

/// The first widget under [widget] that is not a transparent wrapper (semantics, merge and
/// exclude semantics, a keyed subtree, padding with no top inset). A marker answers for itself,
/// so it is never looked through. Null when a wrapper has no child.
Widget? _throughWrappers(Widget widget) {
  Widget? w = widget;
  while (w != null && w is! AuraSectionHeaderMarker && w is! AuraTopInsetMarker) {
    switch (w) {
      case Semantics(:final Widget? child) ||
          MergeSemantics(:final Widget? child) ||
          ExcludeSemantics(:final Widget? child) ||
          KeyedSubtree(:final Widget? child):
        w = child;
      case Padding(:final EdgeInsetsGeometry padding, :final Widget? child) when _top(padding) == 0:
        w = child;
      default:
        return w;
    }
  }
  return w;
}

/// The top of an inset. Reading direction moves only the sides, so either one resolves it.
double _top(EdgeInsetsGeometry padding) => padding.resolve(TextDirection.ltr).top;

/// A vertical flex whose first child sits at its top: laid top down, packed to the start.
bool _stacksFromTop(Axis direction, VerticalDirection vertical, MainAxisAlignment alignment) =>
    direction == Axis.vertical && vertical == VerticalDirection.down && alignment == MainAxisAlignment.start;

/// Wraps every child a stacker places, telling it where it sits (Contract 2).
///
/// Read it with [auraSectionHeaderSlotOf], which answers only at the top of the child.
class AuraSectionHeaderSlotScope extends InheritedWidget {
  const AuraSectionHeaderSlotScope({
    super.key,
    required this.first,
    required this.above,
    required super.child,
  });

  /// The child opens the stacker: it is the first child, or sits directly after a section header.
  final bool first;

  /// How much space the stacker has already put above the child.
  final double above;

  @override
  bool updateShouldNotify(AuraSectionHeaderSlotScope oldWidget) =>
      first != oldWidget.first || above != oldWidget.above;
}

/// The slot of the nearest stacker child, when [context] sits at that child's top; otherwise
/// null, so a header nested inside other content keeps its own defaults (Contract 2).
///
/// Between the scope and [context] only widgets that keep the top edge may sit: composed widgets,
/// proxy boxes (semantics, gesture, decoration, constraints), padding whose top is 0, and the
/// first child of a vertical flex that stacks from the top. Anything else (a card's padding, a
/// column below other content, a stack) answers null.
AuraSectionHeaderSlot? auraSectionHeaderSlotOf(BuildContext context) {
  InheritedElement? scope;
  Element below = context as Element;
  context.visitAncestorElements((Element element) {
    if (element.widget is AuraSectionHeaderSlotScope) {
      scope = element as InheritedElement;
      return false;
    }
    if (!_keepsTop(element, below)) return false;
    below = element;
    return true;
  });
  final InheritedElement? found = scope;
  if (found == null) return null;
  context.dependOnInheritedElement(found);
  final AuraSectionHeaderSlotScope slot = found.widget as AuraSectionHeaderSlotScope;
  return (first: slot.first, above: slot.above);
}

/// Whether [element] keeps the top edge of [child], its child on the way up.
bool _keepsTop(Element element, Element child) {
  // A composed widget has no box of its own.
  if (element is! RenderObjectElement) return true;
  final RenderObject box = element.renderObject;
  if (box is RenderPadding) return _top(box.padding) == 0;
  if (box is RenderFlex) {
    // A flex child's slot holds its index, set when it mounts, so this holds on the first build.
    final Object? slot = child.slot;
    return _stacksFromTop(box.direction, box.verticalDirection, box.mainAxisAlignment) &&
        slot is IndexedSlot &&
        slot.index == 0;
  }
  // A proxy box lays its child out at its own origin.
  return box is RenderProxyBoxMixin;
}

/// The stacking algorithm (Contract 3): the widgets a stacker lays in its column, in order.
///
/// - [opener] is the first child's slot: `AuraScreen` passes `(first: true, above: 0)`;
///   `AuraGroup` passes its own slot, or that when it has none.
/// - A child directly after a section header opens the stack again and gets no gap: the header
///   owns its bottom gap.
/// - Between other children, [gapAfter] gives the gap after the child at that index; the next
///   child is told its height.
/// - A section header with a child after it is told that child's top inset.
/// - [wrap] places each scoped child, given the child itself so it can choose the gutter
///   (`padScreen`, unless the child is full-bleed or a bare header).
List<Widget> auraStackWithSectionHeaders({
  required List<Widget> children,
  required AuraThemeData aura,
  required AuraSectionHeaderSlot opener,
  required AuraStackGap Function(int index) gapAfter,
  required Widget Function(Widget scoped, Widget child) wrap,
}) {
  final List<Widget> laid = <Widget>[];
  for (int i = 0; i < children.length; i++) {
    final Widget child = children[i];
    final AuraSectionHeaderSlot slot;
    if (i == 0) {
      slot = opener;
    } else if (auraIsSectionHeader(children[i - 1])) {
      slot = (first: true, above: 0);
    } else {
      final AuraStackGap gap = gapAfter(i - 1);
      laid.add(gap.widget);
      slot = (first: false, above: gap.height);
    }
    final Widget scoped = AuraSectionHeaderSlotScope(
      first: slot.first,
      above: slot.above,
      child: _contentInset(children, i, aura),
    );
    final Widget placed = wrap(scoped, child);
    // The wrappers carry the child's key, so a keyed child keeps its state when others come
    // and go around it.
    final Key? key = child.key;
    laid.add(key == null ? placed : KeyedSubtree(key: _StackedKey(key), child: placed));
  }
  return laid;
}

/// The child at [i], told the top inset of the child after it when it is a section header.
Widget _contentInset(List<Widget> children, int i, AuraThemeData aura) {
  final Widget child = children[i];
  if (i + 1 >= children.length || !auraIsSectionHeader(child)) return child;
  final double inset = auraTopInsetOf(children[i + 1], aura);
  return inset == 0 ? child : AuraSectionHeaderContentInsetScope(inset: inset, child: child);
}

/// The key a stacked child's wrappers carry: its own key, kept apart from the keys of the
/// stacker's other entries.
class _StackedKey extends ValueKey<Key> {
  const _StackedKey(super.value);
}

/// Tells a section header the top inset of the content directly below it (Contract 4).
///
/// The stackers set it from [AuraTopInsetMarker]; a component that places a header over its own
/// padded rows sets it too (`AuraTimeline`, `gapList` round each month heading).
class AuraSectionHeaderContentInsetScope extends InheritedWidget {
  const AuraSectionHeaderContentInsetScope({super.key, required this.inset, required super.child});

  final double inset;

  /// The inset, or 0 when no scope is above [context].
  static double of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraSectionHeaderContentInsetScope>()?.inset ?? 0;

  @override
  bool updateShouldNotify(AuraSectionHeaderContentInsetScope oldWidget) => inset != oldWidget.inset;
}

/// Present round a section header's actions: they centre on the label's row instead of aligning
/// to a text baseline (Contract 5).
class AuraSectionHeaderCenteredActionsScope extends InheritedWidget {
  const AuraSectionHeaderCenteredActionsScope({super.key, required super.child});

  /// Whether a scope is above [context].
  static bool of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraSectionHeaderCenteredActionsScope>() != null;

  @override
  bool updateShouldNotify(AuraSectionHeaderCenteredActionsScope oldWidget) => false;
}
