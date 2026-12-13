import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../badge/badge.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'edge_fade.dart';
import 'tabs_layout.dart';

/// The rail's bottom hairline: the standard one (tabs.md, Sizes / Dimensions).
const double _hairline = 1;

/// One section of an [AuraTabs] (tabs.md, API).
@immutable
class AuraTabsItem {
  const AuraTabsItem({required this.id, required this.label, this.count});

  /// Stable, unique, and independent of order and locale: what `onChange` hands back.
  final String id;

  /// The visible and spoken text, drawn as written.
  final String label;

  /// How many things in the section want attention. Above zero it shows as a small badge after
  /// the label ("9+" above nine) and is spoken after it; null or zero shows nothing. Never
  /// negative.
  final int? count;

  /// Whether the tab shows its count.
  bool get _counted => (count ?? 0) > 0;
}

/// A row of section names over the content they switch, with a line under the chosen one
/// (tabs.md).
///
/// Full bleed: it spans its parent's width and pads itself by the screen gutter. The tabs sit
/// from the start edge; each takes its own width and its label may wrap, never into a second
/// row; when the tabs do not fit, the row scrolls and its gutters fade. The chosen label is bold,
/// and every label is measured bold, so choosing moves nothing. Always controlled: [value] names
/// the chosen section, and tapping (or Enter, Space, the assistive tap) on another one reports
/// its id through [onChange]. At least two items with unique non-blank ids, non-blank labels and
/// no negative count, a non-blank [semanticLabel] and a [value] that matches an item are
/// required; anything else throws an [ArgumentError] when the row is built.
class AuraTabs extends StatefulWidget {
  AuraTabs({
    super.key,
    required List<AuraTabsItem> items,
    required this.value,
    required this.onChange,
    required this.semanticLabel,
  }) : items = List<AuraTabsItem>.unmodifiable(items);

  /// The sections, in order; a copy of the list given.
  final List<AuraTabsItem> items;

  /// The chosen section's id.
  final String value;

  /// Asks for the section with this id to be chosen. Never called for the chosen one.
  final ValueChanged<String> onChange;

  /// The group's spoken name, localized.
  final String semanticLabel;

  void _validate() {
    if (items.length < 2) {
      throw ArgumentError.value(items.length, 'items', 'a row of tabs has at least two items');
    }
    final Set<String> ids = <String>{};
    for (final AuraTabsItem item in items) {
      if (item.id.trim().isEmpty) throw ArgumentError.value(item.id, 'items', 'an item id must not be blank');
      if (!ids.add(item.id)) throw ArgumentError.value(item.id, 'items', 'item ids must be unique');
      if (item.label.trim().isEmpty) {
        throw ArgumentError.value(item.label, 'items', 'an item label must not be blank');
      }
      if ((item.count ?? 0) < 0) throw ArgumentError.value(item.count, 'items', 'a count is never negative');
    }
    if (semanticLabel.trim().isEmpty) {
      throw ArgumentError.value(semanticLabel, 'semanticLabel', 'must not be blank');
    }
    if (!ids.contains(value)) throw ArgumentError.value(value, 'value', 'must match an item id');
  }

  @override
  State<AuraTabs> createState() => _AuraTabsState();
}

class _AuraTabsState extends State<AuraTabs> {
  final _RevealController _scroll = _RevealController();
  final Map<String, FocusNode> _nodes = <String, FocusNode>{};

  /// The item holding keyboard focus, if any: the group's one tab stop while it has focus.
  String? _focusedId;

  /// The layout last built, and what it was built for: a change to either re-reveals.
  TabsGeometry? _geometry;
  Object? _revealKey;
  bool _revealPending = false;

  /// A person is scrolling the row (a drag, and the fling after it).
  bool _userScrolling = false;

  @override
  void initState() {
    super.initState();
    // A face that arrives after the first frame changes every label's width.
    PaintingBinding.instance.systemFonts.addListener(_onFontsChanged);
  }

  @override
  void dispose() {
    PaintingBinding.instance.systemFonts.removeListener(_onFontsChanged);
    _scroll.dispose();
    for (final FocusNode node in _nodes.values) {
      node.dispose();
    }
    super.dispose();
  }

  void _onFontsChanged() {
    if (mounted) setState(() {});
  }

  FocusNode _nodeFor(String id) => _nodes.putIfAbsent(id, () => FocusNode(debugLabel: 'AuraTabs $id'));

  // Nodes of items that left are disposed after the frame that drops their widgets.
  void _pruneNodes() {
    final Set<String> ids = <String>{for (final AuraTabsItem item in widget.items) item.id};
    final List<String> gone = <String>[
      for (final String id in _nodes.keys)
        if (!ids.contains(id)) id,
    ];
    if (gone.isEmpty) return;
    if (gone.contains(_focusedId)) _focusedId = null;
    final List<FocusNode> dropped = <FocusNode>[for (final String id in gone) _nodes.remove(id)!];
    SchedulerBinding.instance.addPostFrameCallback((_) {
      for (final FocusNode node in dropped) {
        node.dispose();
      }
    });
  }

  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  int _indexOf(String id) => widget.items.indexWhere((AuraTabsItem item) => item.id == id);

  void _activate(String id) {
    if (id != widget.value) widget.onChange(id);
  }

  /// Scrolls item [index] to the viewport's centre, as near as the row allows.
  void _reveal(int index, {required bool animate}) {
    final TabsGeometry? geometry = _geometry;
    if (!mounted || geometry == null || index < 0 || index >= geometry.length || !_scroll.hasClients) return;
    final ScrollPosition position = _scroll.position;
    final double target = geometry.revealOffset(index);
    if (position.hasPixels && position.pixels == target) return;
    if (animate && !_reduceMotion) {
      final aura = context.aura;
      position.animateTo(target, duration: aura.motion.durMedium, curve: aura.affordance.easeOut);
    } else {
      position.jumpTo(target);
    }
  }

  void _onItemFocus(String id, bool focused) {
    if (focused) {
      setState(() => _focusedId = id);
      _revealPending = false;
      _reveal(_indexOf(id), animate: true);
    } else if (_focusedId == id) {
      setState(() => _focusedId = null);
    }
  }

  // Left and Right move focus in visual order, Home and End to the ends; none of them selects,
  // and none leaves the group (focus-and-keyboard.md, Arrow keys inside groups).
  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    final String? focused = _focusedId;
    if (focused == null) return KeyEventResult.ignored;
    final HardwareKeyboard keyboard = HardwareKeyboard.instance;
    if (keyboard.isControlPressed ||
        keyboard.isMetaPressed ||
        keyboard.isAltPressed ||
        keyboard.isShiftPressed) {
      return KeyEventResult.ignored;
    }
    final int last = widget.items.length - 1;
    final int at = _indexOf(focused);
    final int forward = Directionality.of(context) == TextDirection.rtl ? -1 : 1;
    final LogicalKeyboardKey key = event.logicalKey;
    final int? target = key == LogicalKeyboardKey.arrowRight
        ? at + forward
        : key == LogicalKeyboardKey.arrowLeft
        ? at - forward
        : key == LogicalKeyboardKey.home
        ? 0
        : key == LogicalKeyboardKey.end
        ? last
        : null;
    if (target == null) return KeyEventResult.ignored;
    final int clamped = target.clamp(0, last);
    if (clamped != at) _nodeFor(widget.items[clamped].id).requestFocus();
    return KeyEventResult.handled;
  }

  // The reveal waits for the frame being built, so the row has its new size when it scrolls.
  void _scheduleReveal() {
    if (_revealPending) return;
    _revealPending = true;
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (!_revealPending) return;
      _revealPending = false;
      if (mounted && !_userScrolling) _reveal(_indexOf(widget.value), animate: true);
    });
  }

  // A person scrolling takes over: a reveal not yet started is dropped.
  bool _onScroll(ScrollNotification notification) {
    if (notification is ScrollStartNotification && notification.dragDetails != null) {
      _userScrolling = true;
      _revealPending = false;
    } else if (notification is ScrollEndNotification) {
      _userScrolling = false;
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    widget._validate();
    _pruneNodes();
    final aura = context.aura;
    final TextDirection direction = Directionality.of(context);
    final AuraShownState? held = AuraShownState.maybeOf(context);
    final String tabStop = _focusedId ?? widget.value;

    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: widget.semanticLabel,
      child: FocusTraversalGroup(
        child: Focus(
          canRequestFocus: false,
          skipTraversal: true,
          includeSemantics: false,
          onKeyEvent: _onKey,
          child: LayoutBuilder(
            builder: (BuildContext context, BoxConstraints constraints) {
              final TabsGeometry geometry = _layout(context, constraints.maxWidth);
              final int selected = _indexOf(widget.value);
              _track(context, geometry);
              final double height = geometry.railHeight;
              final double bar = geometry.metrics.bar;
              final Duration slide = _reduceMotion ? Duration.zero : aura.motion.durMedium;

              final Widget content = SizedBox(
                width: geometry.contentWidth,
                height: height,
                child: Stack(
                  children: <Widget>[
                    for (int i = 0; i < geometry.length; i++)
                      PositionedDirectional(
                        key: ValueKey<String>(widget.items[i].id),
                        start: geometry.starts[i],
                        top: 0,
                        width: geometry.widths[i],
                        height: height,
                        child: _item(i, geometry, selected: i == selected, tabStop: tabStop, held: held),
                      ),
                    // The bar spans the whole chosen tab on the rail's bottom edge, over the
                    // hairline: round on top by its own thickness, square below.
                    AnimatedPositionedDirectional(
                      duration: slide,
                      curve: aura.affordance.easeOut,
                      start: geometry.starts[selected],
                      width: geometry.widths[selected],
                      bottom: 0,
                      height: bar,
                      // Touches pass through to the tab under it.
                      child: IgnorePointer(
                        child: AuraPart(
                          id: 'bar',
                          child: DecoratedBox(
                            decoration: BoxDecoration(
                              color: aura.colors.selection.indicator,
                              borderRadius: BorderRadius.vertical(top: Radius.circular(bar)),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              );

              return AuraPart.around(
                id: 'rail-surface',
                builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                  decoration: drawn
                      ? BoxDecoration(
                          color: aura.colors.surfaces.paper,
                          border: Border(
                            bottom: BorderSide(color: aura.colors.hairlines.line, width: _hairline),
                          ),
                        )
                      : const BoxDecoration(),
                  child: child,
                ),
                child: SizedBox(
                  width: geometry.viewportWidth,
                  height: height,
                  child: AuraPart.around(
                    id: 'edge-fades',
                    builder: (BuildContext context, bool drawn, Widget child) => TabsEdgeFade(
                      controller: _scroll,
                      gutter: geometry.metrics.gutter,
                      maxOffset: geometry.maxOffset,
                      active: drawn && geometry.overflows,
                      ink: aura.colors.ink.primary,
                      textDirection: direction,
                      child: child,
                    ),
                    child: AuraPart.around(
                      id: 'scroll-viewport',
                      child: ScrollConfiguration(
                        // No scrollbar and no overscroll glow; a mouse drags as a finger does.
                        behavior: ScrollConfiguration.of(context).copyWith(
                          scrollbars: false,
                          overscroll: false,
                          dragDevices: PointerDeviceKind.values.toSet(),
                        ),
                        child: NotificationListener<ScrollNotification>(
                          onNotification: _onScroll,
                          child: SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            controller: _scroll,
                            padding: EdgeInsetsDirectional.symmetric(horizontal: geometry.metrics.gutter),
                            child: content,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _item(
    int index,
    TabsGeometry geometry, {
    required bool selected,
    required String tabStop,
    required AuraShownState? held,
  }) {
    final AuraTabsItem item = widget.items[index];
    final bool isTabStop = item.id == tabStop;
    // The gallery holds a state on the one item a person would be on, never on all of them.
    return AuraShownState(
      pressed: isTabStop && (held?.pressed ?? false),
      hovered: isTabStop && (held?.hovered ?? false),
      focused: isTabStop && (held?.focused ?? false),
      child: _Item(
        item: item,
        selected: selected,
        height: geometry.railHeight,
        labelSize: geometry.labels[index],
        countSize: geometry.counts[index],
        metrics: geometry.metrics,
        focusNode: _nodeFor(item.id),
        tabStop: isTabStop,
        onActivate: () => _activate(item.id),
        onFocusChange: (bool focused) => _onItemFocus(item.id, focused),
        onAccessibilityFocus: () => _reveal(_indexOf(item.id), animate: true),
      ),
    );
  }

  /// Measures every label and places every item for a viewport [width] wide.
  TabsGeometry _layout(BuildContext context, double width) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final TabsMetrics metrics = TabsMetrics(
      gutter: spacing.padScreen,
      padding: spacing.s4,
      gap: spacing.s1,
      countGap: spacing.s2,
      clearance: spacing.s1,
      tapTarget: aura.affordance.standardTapTarget,
      bar: spacing.tabsBarThickness,
    );
    final double floor = TabsGeometry.minViewportWidth(metrics);
    if (!width.isFinite || width < floor) {
      throw FlutterError(
        'AuraTabs needs a finite width of at least $floor (two screen gutters and one tap '
        'target); it was given $width.',
      );
    }
    final _LabelText text = _LabelText.of(context);
    final List<Size?> counts = <Size?>[
      for (final AuraTabsItem item in widget.items)
        item._counted
            ? measureTabsCount(
                // The badge's own words for the count, "9+" above nine.
                AuraBadge.count(count: item.count!).label,
                style: text.count,
                padX: spacing.s2,
                padY: spacing.badgePadSmY,
                textDirection: text.direction,
                textScaler: text.scaler,
                locale: text.locale,
                textHeightBehavior: _countHeightBehavior,
              )
            : null,
    ];
    return TabsGeometry.place(
      viewportWidth: width,
      metrics: metrics,
      labels: <Size>[
        for (int i = 0; i < widget.items.length; i++)
          measureTabsLabel(
            widget.items[i].label,
            style: text.rest,
            chosenStyle: text.chosen,
            maxWidth: TabsGeometry.maxLabelWidthFor(width, metrics, count: counts[i]),
            textDirection: text.direction,
            textScaler: text.scaler,
            locale: text.locale,
            textHeightBehavior: text.heightBehavior,
          ),
      ],
      counts: counts,
    );
  }

  /// Keeps the chosen section in view: placed at the centre before the first frame, then scrolled
  /// there after any change to the choice, the items, their layout, the reading direction, the
  /// locale or the reduced-motion flag.
  void _track(BuildContext context, TabsGeometry geometry) {
    final Object key = Object.hash(
      widget.value,
      Directionality.of(context),
      Localizations.maybeLocaleOf(context),
      _reduceMotion,
      Object.hashAll(<String>[for (final AuraTabsItem item in widget.items) item.id]),
    );
    final bool moved = !geometry.samePlaceAs(_geometry);
    final bool first = _geometry == null;
    _geometry = geometry;
    if (first) {
      _scroll.startAt = geometry.revealOffset(_indexOf(widget.value));
      _revealKey = key;
      return;
    }
    if (key != _revealKey || moved) {
      _revealKey = key;
      _scheduleReveal();
    }
  }
}

/// How the badge lays its count's line out (badge.md, Sizes / Dimensions: the line box is the
/// font size), so the room measured for a count is the room the badge takes.
const TextHeightBehavior _countHeightBehavior = TextHeightBehavior(
  applyHeightToFirstAscent: true,
  applyHeightToLastDescent: true,
  leadingDistribution: TextLeadingDistribution.even,
);

/// How a tab's text is drawn: one description shared by the measuring and the drawing, so the
/// two always agree.
@immutable
class _LabelText {
  const _LabelText({
    required this.rest,
    required this.chosen,
    required this.count,
    required this.direction,
    required this.scaler,
    required this.locale,
    required this.heightBehavior,
  });

  factory _LabelText.of(BuildContext context) {
    final typography = context.aura.typography;
    TextStyle rest = typography.tab;
    TextStyle chosen = typography.tabSelected;
    // A count's number as the badge draws it: one line as tall as the type, lining figures, and
    // tabular ones, since it has no letters (badge.md, Sizes / Dimensions).
    TextStyle count = typography.badge.copyWith(
      height: 1,
      leadingDistribution: TextLeadingDistribution.even,
      fontFeatures: const <FontFeature>[FontFeature.tabularFigures(), FontFeature.liningFigures()],
    );
    // As a Text would: the platform's bold-text setting changes the weight, and so the width.
    if (MediaQuery.boldTextOf(context)) {
      const TextStyle bold = TextStyle(fontWeight: FontWeight.bold);
      rest = rest.merge(bold);
      chosen = chosen.merge(bold);
      count = count.merge(bold);
    }
    return _LabelText(
      rest: rest,
      chosen: chosen,
      count: count,
      direction: Directionality.of(context),
      scaler: MediaQuery.textScalerOf(context),
      locale: Localizations.maybeLocaleOf(context),
      heightBehavior: DefaultTextHeightBehavior.maybeOf(context),
    );
  }

  /// A label at rest: the `tab` slot.
  final TextStyle rest;

  /// The chosen label: the `tabSelected` slot, bold.
  final TextStyle chosen;

  /// A count's number, for measuring only: the badge draws its own.
  final TextStyle count;
  final TextDirection direction;
  final TextScaler scaler;
  final Locale? locale;
  final TextHeightBehavior? heightBehavior;
}

/// One section: a tab the full height of the rail that takes the touch, its label and any count
/// centred above the bar's room, with the press wash and the keyboard outline over that same box:
/// they stop at the bar's top (tabs.md, Anatomy 3 to 5; States).
class _Item extends StatelessWidget {
  const _Item({
    required this.item,
    required this.selected,
    required this.height,
    required this.labelSize,
    required this.countSize,
    required this.metrics,
    required this.focusNode,
    required this.tabStop,
    required this.onActivate,
    required this.onFocusChange,
    required this.onAccessibilityFocus,
  });

  final AuraTabsItem item;
  final bool selected;

  /// The rail's height, which every tab shares.
  final double height;
  final Size labelSize;

  /// The count's room; null when the tab shows none.
  final Size? countSize;
  final TabsMetrics metrics;
  final FocusNode focusNode;
  final bool tabStop;
  final VoidCallback onActivate;
  final ValueChanged<bool> onFocusChange;
  final VoidCallback onAccessibilityFocus;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = selected ? aura.colors.ink.primary : aura.colors.ink.secondary;
    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    final double ring = aura.spacing.s1 / 2;
    final _LabelText text = _LabelText.of(context);
    final Size? countSize = this.countSize;
    // The label, then the exact count, which the badge may show as "9+".
    final String spoken = countSize == null ? item.label : '${item.label}, ${item.count}';

    return AuraPart.around(
      id: 'item',
      child: _WholeTab(
        child: AuraPressable(
          focusable: false,
          onTap: onActivate,
          borderRadius: corners,
          contentColor: ink,
          semanticLabel: spoken,
          // The floor grows down over the bar's room, never above the tab.
          minTapTargetAlignment: Alignment.topCenter,
          child: AuraFocusable(
            focusNode: focusNode,
            skipTraversal: !tabStop,
            onActivate: onActivate,
            onFocusChange: onFocusChange,
            builder: (BuildContext context, bool focusVisible) => Semantics(
              // Joins the pressable's node: one tab, named by its label and count, that says
              // whether it is the chosen one.
              role: SemanticsRole.tab,
              selected: selected,
              inMutuallyExclusiveGroup: true,
              onDidGainAccessibilityFocus: onAccessibilityFocus,
              child: AuraFocusRing(
                visible: focusVisible,
                color: aura.colors.selection.outline,
                width: ring,
                // A border on the wash's edge, inside it, so the rail never clips it.
                gap: -ring,
                borderRadius: corners,
                child: ExcludeSemantics(
                  // The box above the bar's room: the wash and the ring are its size.
                  child: SizedBox(
                    width: double.infinity,
                    height: height - metrics.bar,
                    child: Center(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          AuraPart(
                            id: 'label',
                            child: SizedBox.fromSize(
                              size: labelSize,
                              // Centred both ways: a label measured at its other weight may be
                              // wider, or wrap onto more lines, than it draws.
                              child: Center(
                                child: Text(
                                  item.label,
                                  style: (selected ? text.chosen : text.rest).copyWith(color: ink),
                                  textAlign: TextAlign.center,
                                  textWidthBasis: TextWidthBasis.longestLine,
                                  textHeightBehavior: text.heightBehavior,
                                  textScaler: text.scaler,
                                  locale: text.locale,
                                ),
                              ),
                            ),
                          ),
                          if (countSize != null) ...<Widget>[
                            SizedBox(width: metrics.countGap),
                            SizedBox.fromSize(
                              size: countSize,
                              child: Align(
                                alignment: AlignmentDirectional.centerStart,
                                // A leaf part: the badge keeps its own pieces to itself.
                                child: AuraPart(
                                  id: 'count',
                                  child: AuraBadge.count(count: item.count!),
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The whole tab takes the touch, the bar's room included, though the pressable it holds stops
/// at the bar's top: lays its child out at its own top, as wide as itself and no taller, and
/// gives a touch below the child to the child (tabs.md, Accessibility).
class _WholeTab extends SingleChildRenderObjectWidget {
  const _WholeTab({required super.child});

  @override
  RenderBox createRenderObject(BuildContext context) => _RenderWholeTab();
}

class _RenderWholeTab extends RenderProxyBox {
  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  void performLayout() {
    size = constraints.biggest;
    child?.layout(constraints.copyWith(minHeight: 0), parentUsesSize: true);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    final RenderBox? child = this.child;
    if (child == null) return false;
    final double foot = child.size.height;
    return child.hitTest(result, position: position.dy < foot ? position : Offset(position.dx, foot / 2));
  }
}

/// A scroll controller whose first position starts at the chosen section, so the row mounts
/// already showing it, without a frame at the start of the row.
class _RevealController extends ScrollController {
  _RevealController() : super(keepScrollOffset: false);

  double startAt = 0;

  @override
  double get initialScrollOffset => startAt;
}
