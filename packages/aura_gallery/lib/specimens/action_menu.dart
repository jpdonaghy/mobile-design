import 'package:aura/aura.dart';
// The gallery shows menus held open in place; the hold is not part of the package's API.
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';

const List<String> _anchored = <String>[
  'three-dots',
  'text',
  'no-icons',
  'links-out',
  'one-unavailable',
  'in-a-header',
];

/// The menu held open in place: from three dots, from a few words, from a long press, and in
/// four everyday shapes. Tapping its trigger closes and opens it with the real motion.
final Specimen specimen = Specimen(
  id: 'action-menu',
  variants: const <String>[
    'three-dots',
    'text',
    'long-press',
    'no-icons',
    'links-out',
    'one-unavailable',
    'in-a-header',
  ],
  captions: const <String, String>{
    'three-dots': 'Two to four actions for one item.',
    'text': 'A few words that open it, such as “Not you?”.',
    'long-press': 'Press and hold an item to lift it and see its actions.',
    'no-icons': 'Words alone when icons add nothing.',
    'links-out': 'A mark for actions that open somewhere else.',
    'one-unavailable': 'An action that cannot be used right now.',
    'in-a-header': 'A smaller button beside a section title.',
  },
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'trigger', label: 'Trigger'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'trigger-icon', label: 'Trigger icon'),
    (id: 'trigger-label', label: 'Trigger text'),
    (id: 'backdrop', label: 'Backdrop'),
    (id: 'preview', label: 'Preview'),
    (id: 'panel', label: 'Panel'),
    // In glass, over a page, the panel holds a pane.
    (id: 'glass-pane', label: 'Glass'),
    (id: 'row', label: 'Row'),
    (id: 'divider', label: 'Divider'),
    (id: 'glyph-slot', label: 'Icon'),
    (id: 'label', label: 'Label'),
    (id: 'meta', label: 'Detail'),
    (id: 'external-link-indicator', label: 'Opens elsewhere'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.width(id: 'width', label: 'Width', part: 'panel', token: 'spacing.actionMenuWidth'),
    const SpecimenMeasure.height(id: 'row-height', label: 'Row height', part: 'row', token: 'spacing.rowH'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'glyph-slot',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.s6',
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding-words',
      label: 'Side padding',
      part: 'label',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.s6',
      variants: <String>['no-icons', 'links-out'],
    ),
    const SpecimenMeasure.gap(
      id: 'icon-gap',
      label: 'Gap',
      from: 'glyph-slot',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.gap(
      id: 'detail-gap',
      label: 'Gap',
      from: 'label',
      to: 'meta',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      // Where the first row has no detail, the first detail drawn belongs to a later row.
      variants: <String>['three-dots'],
    ),
    const SpecimenMeasure.inset(
      id: 'divider-inset',
      label: 'Divider inset',
      part: 'divider',
      within: 'panel',
      edge: MeasureEdge.start,
      token: 'spacing.s6',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'panel',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
    const SpecimenMeasure.gap(
      id: 'panel-gap',
      label: 'Gap',
      from: 'trigger',
      to: 'panel',
      axis: Axis.vertical,
      token: 'spacing.s1',
      variants: _anchored,
    ),
    const SpecimenMeasure.inset(
      id: 'preview-inset',
      label: 'Preview inset',
      part: 'preview',
      within: 'trigger',
      edge: MeasureEdge.start,
      token: 'spacing.s2',
      variants: <String>['long-press'],
    ),
    const SpecimenMeasure.gap(
      id: 'preview-gap',
      label: 'Gap',
      from: 'preview',
      to: 'panel',
      axis: Axis.vertical,
      token: 'spacing.s2',
      variants: <String>['long-press'],
    ),
    const SpecimenMeasure.height(
      id: 'tap-area',
      label: 'Tap area',
      part: 'trigger',
      token: 'affordance.standardTapTarget',
      variants: <String>['three-dots', 'text', 'no-icons', 'links-out', 'one-unavailable'],
    ),
    const SpecimenMeasure.height(
      id: 'tap-area-header',
      label: 'Tap area',
      part: 'trigger',
      token: 'affordance.touchTarget',
      variants: <String>['in-a-header'],
    ),
    const SpecimenMeasure.width(
      id: 'dots',
      label: 'Icon',
      part: 'trigger-icon',
      token: 'spacing.s5',
      variants: <String>['three-dots', 'no-icons', 'links-out', 'one-unavailable', 'in-a-header'],
    ),
    const SpecimenMeasure.width(
      id: 'arrow',
      label: 'Arrow',
      part: 'trigger-icon',
      token: 'spacing.s4',
      variants: <String>['text'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => args.slot == Scene.overlay
      ? _OverPage(variant: args.variant)
      : AuraOverlayInPlace(child: _menu(args.variant)),
);

/// In a scene's overlay: the menu open from its trigger, the trigger standing where a real page
/// puts it, against the slot the pick anchors it to ([Scene.anchorOf]), so it stays there at any
/// text size, density or reading direction. It brings no scrim, as a menu has none; the page
/// stays lit around it. The contextual one lifts its item over a dim.
///
/// The picks put it in a section heading's row (`three-dots` and `in-a-header` on pay period's
/// "By week", `links-out` on home's "Updates", `one-unavailable` on timecard's "This week"), as
/// the heading's own action: centred on the row, its end `padScreen` in from the row's end, the
/// heading's padding; or at the end of preferences' top bar (`text`), centred on the bar's row
/// and ending where the row does, in the clear space after the title. With no anchor
/// (`long-press` and `no-icons` are not picked) it stands halfway down at the page's margin.
class _OverPage extends StatelessWidget {
  const _OverPage({required this.variant});

  final String variant;

  /// The piece of the anchored component the trigger stands in: a heading's row, the top bar's.
  String? get _part => switch (variant) {
    'text' => 'content-row',
    'three-dots' || 'in-a-header' || 'links-out' || 'one-unavailable' => 'row',
    _ => null,
  };

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final Rect? at = Scene.anchorOf(context, part: _part);
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    return AuraOverlayScope.local(
      AuraOverlayInPlace(
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints box) {
            final double side = aura.spacing.padScreen;
            final double width = box.maxWidth;
            final double middle = at?.center.dy ?? box.maxHeight / 2;
            // How far the anchor's end edge is from the overlay's end edge, and where the
            // trigger's end stands: inside a heading's padding, at the end of the bar's row.
            final double edge = at == null ? 0 : (rtl ? at.left : width - at.right);
            final double end = at == null ? side : (_part == 'content-row' ? edge : edge + side);
            final double tap = variant == 'in-a-header'
                ? aura.affordance.touchTarget
                : aura.affordance.standardTapTarget;
            final Widget placed = switch (variant) {
              // The held contextual menu dims only its own box, so over a page it cannot stand
              // (the pick is null): drawn here for the record, from the anchor's start.
              'long-press' => PositionedDirectional(
                top: at?.top ?? middle,
                start: at == null ? side : (rtl ? width - at.right : at.left),
                child: _menu(variant),
              ),
              // Among a heading's own actions, as a real heading holds it: centred on the row.
              'in-a-header' => PositionedDirectional(
                top: middle - tap / 2,
                end: end,
                child: AuraSectionHeaderCenteredActionsScope(child: _menu(variant)),
              ),
              _ => PositionedDirectional(top: middle - tap / 2, end: end, child: _menu(variant)),
            };
            return Stack(fit: StackFit.expand, children: <Widget>[placed]);
          },
        ),
      ),
    );
  }
}

void _none(String _) {}

Widget _menu(String variant) => switch (variant) {
  'text' => const AuraActionMenu<String>.labeled(
    triggerLabel: 'Not you?',
    semanticLabel: 'Account actions',
    items: <AuraActionMenuEntry<String>>[
      AuraActionMenuEntry<String>(id: 'switch', icon: AuraIconName.cycle, label: 'Switch account'),
      AuraActionMenuEntry<String>(id: 'add', icon: AuraIconName.groupAdd, label: 'Add another account'),
    ],
    onSelected: _none,
  ),
  'long-press' => const AuraActionMenu<String>.contextual(
    semanticLabel: 'Conversation actions',
    dismissSemanticLabel: 'Close conversation actions',
    items: <AuraActionMenuEntry<String>>[
      AuraActionMenuEntry<String>(id: 'reply', icon: AuraIconName.send, label: 'Reply'),
      AuraActionMenuEntry<String>(id: 'unread', icon: AuraIconName.chatBubble, label: 'Mark as unread'),
      AuraActionMenuEntry<String>(id: 'pin', icon: AuraIconName.pin, label: 'Pin to top'),
    ],
    onSelected: _none,
    child: _Conversation(),
  ),
  'no-icons' => const AuraActionMenu<String>.overflow(
    semanticLabel: 'File actions',
    items: <AuraActionMenuEntry<String>>[
      AuraActionMenuEntry<String>(id: 'rename', label: 'Rename'),
      AuraActionMenuEntry<String>(id: 'move', label: 'Move to folder'),
      AuraActionMenuEntry<String>(id: 'copy', label: 'Make a copy'),
    ],
    onSelected: _none,
  ),
  'links-out' => const AuraActionMenu<String>.overflow(
    semanticLabel: 'Help',
    items: <AuraActionMenuEntry<String>>[
      AuraActionMenuEntry<String>(id: 'guide', label: 'Read the guide', external: true),
      AuraActionMenuEntry<String>(id: 'call', label: 'Call us', meta: '9 to 5', external: true),
    ],
    onSelected: _none,
  ),
  'one-unavailable' => const AuraActionMenu<String>.overflow(
    semanticLabel: 'Document actions',
    items: <AuraActionMenuEntry<String>>[
      AuraActionMenuEntry<String>(id: 'edit', icon: AuraIconName.pencil, label: 'Edit'),
      AuraActionMenuEntry<String>(id: 'link', icon: AuraIconName.link, label: 'Copy link'),
      AuraActionMenuEntry<String>(
        id: 'download',
        icon: AuraIconName.download,
        label: 'Download',
        meta: 'Not ready',
        enabled: false,
      ),
    ],
    onSelected: _none,
  ),
  'in-a-header' => const AuraActionMenu<String>.overflow(
    semanticLabel: 'Pay actions',
    inSectionHeader: true,
    items: <AuraActionMenuEntry<String>>[
      AuraActionMenuEntry<String>(id: 'history', icon: AuraIconName.clock, label: 'Pay history'),
      AuraActionMenuEntry<String>(id: 'tax', icon: AuraIconName.tax, label: 'Tax forms', meta: '2 new'),
    ],
    onSelected: _none,
  ),
  _ => const AuraActionMenu<String>.overflow(
    semanticLabel: 'Statement actions',
    items: <AuraActionMenuEntry<String>>[
      AuraActionMenuEntry<String>(
        id: 'compare',
        icon: AuraIconName.compare,
        label: 'Compare',
        meta: 'vs Jul 31',
      ),
      AuraActionMenuEntry<String>(id: 'open', icon: AuraIconName.doc, label: 'View full statement'),
      AuraActionMenuEntry<String>(id: 'download', icon: AuraIconName.download, label: 'Download PDF'),
      AuraActionMenuEntry<String>(id: 'share', icon: AuraIconName.share, label: 'Share'),
    ],
    onSelected: _none,
  ),
};

/// The item a long press lifts: one conversation in a list.
class _Conversation extends StatelessWidget {
  const _Conversation();

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    return ColoredBox(
      color: colors.surfaces.surface,
      child: SizedBox(
        width: 320,
        child: Padding(
          padding: EdgeInsets.all(aura.spacing.s4),
          child: Row(
            children: <Widget>[
              const AuraAvatar(semanticLabel: null, initials: 'MC'),
              SizedBox(width: aura.spacing.s3),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text('Maya Chen', style: aura.typography.bodyStrong(color: colors.ink.primary)),
                    Text(
                      'Thursday works for me',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: aura.typography.bodySmall(color: colors.ink.secondary),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
