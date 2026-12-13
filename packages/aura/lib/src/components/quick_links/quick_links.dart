import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'quick_links_clip.dart';
import 'quick_links_count.dart';
import 'quick_links_dot.dart';

export 'quick_links_count.dart' show AuraQuickLinkCountTone;

/// The icon's side (quick-links.md, Sizes / Dimensions).
const double _iconSize = 20;

/// The pill's least height, hairline included (quick-links.md, Sizes / Dimensions).
const double _pillMinHeight = 44;

/// The pill's hairline, drawn inside its edge (quick-links.md, Sizes / Dimensions).
const double _hairline = 1;

/// The largest count drawn as a number (quick-links.md, States).
const int _countCap = 99;

/// One shortcut to another place: a pill with an icon, a label, and optionally a count or an
/// unread dot (quick-links.md). It holds no state and can stand alone.
class AuraQuickLink extends StatelessWidget {
  const AuraQuickLink({
    super.key,
    required this.label,
    required this.icon,
    required this.onTap,
    this.count = 0,
    this.countTone = AuraQuickLinkCountTone.neutral,
    this.unread = false,
    this.iconOnly = false,
    this.semanticLabel,
  }) : assert(count >= 0, 'A count is never negative (quick-links.md, API).'),
       assert(
         semanticLabel != null || (count == 0 && !unread),
         'A link with a count or a dot needs a semanticLabel (quick-links.md, Accessibility).',
       );

  /// The destination's name, drawn as written.
  final String label;

  final AuraIconName icon;

  /// Opens the destination.
  final VoidCallback onTap;

  /// Things waiting there. Zero draws nothing.
  final int count;

  final AuraQuickLinkCountTone countTone;

  /// Draws the dot, which pulses.
  final bool unread;

  /// Hides the label; it is still spoken.
  final bool iconOnly;

  /// The spoken name; null speaks [label].
  final String? semanticLabel;

  /// The text of a count: null at zero, the number up to 99, "99+" above.
  static String? countLabel(int count) {
    if (count <= 0) return null;
    return count > _countCap ? '$_countCap+' : '$count';
  }

  @override
  Widget build(BuildContext context) {
    // Not in the constructor, which a const constructor cannot hold.
    assert(
      semanticLabel == null || semanticLabel!.startsWith(label),
      'The spoken name starts with the label people see (quick-links.md, Accessibility).',
    );
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    // The focus ring's gap and width, read where the ring takes them: room it needs each side.
    final double ringRoom = spacing.s1;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    final String? countText = countLabel(count);

    final Widget pill = AuraPart.around(
      id: 'pill',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                color: colors.surfaces.surface,
                // Inside the pill's edge, so the hairline never changes its size.
                border: Border.all(color: colors.hairlines.lineStrong, width: _hairline),
                borderRadius: corners,
                boxShadow: aura.shadows.level2,
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _pillMinHeight),
        child: Padding(
          // 16 inside the hairline; the vertical padding lets the pill grow with large text.
          padding: EdgeInsetsDirectional.symmetric(
            horizontal: spacing.s4 + _hairline,
            vertical: spacing.s2 + _hairline,
          ),
          child: Center(
            widthFactor: 1,
            heightFactor: 1,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.center,
              children: <Widget>[
                QuickLinkIconWithDot(
                  iconSize: _iconSize,
                  unread: unread,
                  icon: AuraPart(
                    id: 'icon',
                    child: AuraIcon(name: icon, size: _iconSize, color: colors.ink.tertiary),
                  ),
                ),
                if (!iconOnly) ...<Widget>[
                  SizedBox(width: spacing.s2),
                  AuraPart(
                    id: 'label',
                    child: Text(
                      label,
                      maxLines: 1,
                      softWrap: false,
                      overflow: TextOverflow.visible,
                      style: aura.typography.quickLink.copyWith(color: colors.ink.primary),
                    ),
                  ),
                ],
                if (countText != null) ...<Widget>[
                  SizedBox(width: spacing.s2),
                  QuickLinkCount(text: countText, tone: countTone),
                ],
              ],
            ),
          ),
        ),
      ),
    );

    return Align(
      alignment: AlignmentDirectional.centerStart,
      widthFactor: 1,
      heightFactor: 1,
      child: AuraPart.around(
        id: 'touch-target-padding',
        child: _RevealOnFocus(
          ringRoom: ringRoom,
          builder: (BuildContext context, Key pillKey, ValueChanged<bool> onFocusChange) => AuraPressable(
            onTap: onTap,
            treatment: AuraPressTreatment.compress,
            tapTarget: AuraTapTarget.standard,
            borderRadius: corners,
            semanticLabel: semanticLabel ?? label,
            onFocusChange: onFocusChange,
            child: ExcludeSemantics(
              child: KeyedSubtree(key: pillKey, child: pill),
            ),
          ),
        ),
      ),
    );
  }
}

/// Brings the pill wholly into view in its rail when its link takes focus.
class _RevealOnFocus extends StatefulWidget {
  const _RevealOnFocus({required this.ringRoom, required this.builder});

  final double ringRoom;
  final Widget Function(BuildContext context, Key pillKey, ValueChanged<bool> onFocusChange) builder;

  @override
  State<_RevealOnFocus> createState() => _RevealOnFocusState();
}

class _RevealOnFocusState extends State<_RevealOnFocus> {
  final GlobalKey _pill = GlobalKey();

  void _onFocusChange(bool focused) {
    if (!focused) return;
    final RenderObject? box = _pill.currentContext?.findRenderObject();
    if (box is! RenderBox || !box.hasSize) return;
    // Moves the rail only as far as the pill and its ring need; a link already in view with
    // that room stays put.
    box.showOnScreen(
      rect: Rect.fromLTRB(-widget.ringRoom, 0, box.size.width + widget.ringRoom, box.size.height),
      duration: Duration.zero,
    );
  }

  @override
  Widget build(BuildContext context) => widget.builder(context, _pill, _onFocusChange);
}

/// A row of shortcuts that scrolls sideways under a screen's hero (quick-links.md).
///
/// It pads itself with the screen gutter, so the pills pass under the edges. Links with a count
/// come first (see [ordered]).
class AuraQuickLinks extends StatelessWidget {
  const AuraQuickLinks({super.key, required this.links, required this.semanticLabel});

  /// The links, in their standing order.
  final List<AuraQuickLink> links;

  /// The spoken name of the rail.
  final String semanticLabel;

  /// The drawn order: links with a count above zero first, then the rest, each group in the
  /// order given. Nothing else moves a link.
  static List<AuraQuickLink> ordered(List<AuraQuickLink> links) => <AuraQuickLink>[
    for (final AuraQuickLink link in links)
      if (link.count > 0) link,
    for (final AuraQuickLink link in links)
      if (link.count <= 0) link,
  ];

  @override
  Widget build(BuildContext context) {
    // Not in the constructor, which a const constructor cannot hold for a list.
    assert(links.isNotEmpty, 'A rail has at least one link (quick-links.md, API).');
    final spacing = context.aura.spacing;
    final List<AuraQuickLink> drawn = ordered(links);
    final ScrollBehavior behavior = ScrollConfiguration.of(context).copyWith(
      scrollbars: false,
      dragDevices: <PointerDeviceKind>{
        PointerDeviceKind.touch,
        PointerDeviceKind.mouse,
        PointerDeviceKind.stylus,
        PointerDeviceKind.trackpad,
      },
    );
    return AuraPart.around(
      id: 'rail',
      child: ClipRect(
        clipper: const QuickLinksClipper(),
        child: ScrollConfiguration(
          behavior: behavior,
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            // The rail's own clip is off: the clipper above cuts at the ends only.
            clipBehavior: Clip.none,
            padding: EdgeInsetsDirectional.fromSTEB(
              spacing.padScreen,
              spacing.s1,
              spacing.padScreen,
              spacing.s3,
            ),
            // The list sits inside the scroll view so each item's parent is the list itself.
            child: Semantics(
              container: true,
              role: SemanticsRole.list,
              label: semanticLabel,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.center,
                spacing: spacing.s2,
                children: <Widget>[
                  for (final AuraQuickLink link in drawn)
                    Semantics(container: true, role: SemanticsRole.listItem, child: link),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
