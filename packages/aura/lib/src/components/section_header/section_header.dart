import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../action_menu/action_menu.dart';
import '../action_sheet/action_sheet.dart';
import '../icon/icon.dart';
import '../kicker/kicker.dart';
import '../part/part.dart';
import '../pinned_host/pinned_host.dart';
import '../section_header_scope/section_header_scope.dart';
import 'triggers.dart';

// The spacing relationships a header opens and closes with (composition-and-containment.md,
// Spacing relationships).
double _related(AuraSpacing s) => s.gapList;
double _grouped(AuraSpacing s) => s.gapList + s.s1;
double _sectioned(AuraSpacing s) => s.gapList * 2 + s.s2;

/// The two heading levels a section can open with (section-header.md, Variants). Level 1 is the
/// page's own title, so sections start at [h2].
enum AuraSectionHeaderLevel {
  /// A page section: `heading2` in `ink.primary`, opening a `sectioned` gap.
  h2,

  /// A part of a section: `heading3` in `ink.secondary`, opening a `grouped` gap.
  h3,
}

/// How a header's only action is drawn (section-header.md, Actions).
enum AuraSectionHeaderSingleActionStyle {
  /// Its label, as a link.
  text,

  /// Its icon alone; the label is its spoken name.
  iconOnly,
}

/// The heading that opens a section of a page, with one optional action beside it
/// (section-header.md).
///
/// It pads itself to the screen gutter and owns the air above and below it: on top, what its
/// level's gap still needs after the space the page has already put there; below, `related`
/// less the top inset of the content under it. A page or group tells it both through the
/// section header scope; [first] can say it opens its container.
class AuraSectionHeader extends StatelessWidget implements AuraSectionHeaderMarker {
  const AuraSectionHeader({
    super.key,
    required this.label,
    this.actions,
    this.level = AuraSectionHeaderLevel.h3,
    this.first,
  });

  /// The heading, drawn as written; it wraps.
  final String label;

  /// The section's action, or its actions folded into a menu or a sheet.
  final AuraSectionHeaderActions? actions;

  final AuraSectionHeaderLevel level;

  /// True drops the top gap. Null asks the page or group it sits at the top of, and is false
  /// when there is none: at the top of a plain column, a sheet or a list, pass true.
  final bool? first;

  @override
  bool get isSectionHeader => true;

  /// Whether it opens its container, and the space already above it.
  ({bool first, double above}) _place(BuildContext context) {
    if (first ?? false) return (first: true, above: 0);
    final AuraSectionHeaderSlot? slot = auraSectionHeaderSlotOf(context);
    return (first: first ?? slot?.first ?? false, above: slot?.above ?? 0);
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final bool main = level == AuraSectionHeaderLevel.h2;
    final ({bool first, double above}) place = _place(context);
    final double gap = main ? _sectioned(s) : _grouped(s);
    final double top = place.first ? 0 : math.max(0, gap - place.above);
    final double bottom = math.max(0, _related(s) - AuraSectionHeaderContentInsetScope.of(context));
    final TextStyle style = main
        ? aura.typography.heading2(color: aura.colors.ink.primary)
        : aura.typography.heading3(color: aura.colors.ink.secondary);

    final Widget heading = AuraPart(
      id: 'label',
      child: Semantics(
        container: true,
        header: true,
        headingLevel: main ? 2 : 3,
        label: label,
        // The node carries the label; the text is not read twice.
        child: ExcludeSemantics(
          // A fresh style: nothing from the surroundings stops the label wrapping.
          child: DefaultTextStyle(style: style, child: Text(label)),
        ),
      ),
    );

    final AuraSectionHeaderActions? actions = this.actions;
    final Widget row = actions == null
        ? heading
        : LayoutBuilder(
            builder: (BuildContext context, BoxConstraints box) {
              // At most half the screen, and never more than the row leaves after the gap.
              final double cap = math.min(
                MediaQuery.sizeOf(context).width / 2,
                math.max(0, box.maxWidth - s.s3),
              );
              return Row(
                children: <Widget>[
                  Expanded(child: heading),
                  SizedBox(width: s.s3),
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: cap),
                    child: AuraSectionHeaderCenteredActionsScope(child: actions),
                  ),
                ],
              );
            },
          );

    return AuraPart.around(
      id: 'outer-spacing',
      child: Padding(
        padding: EdgeInsets.only(top: top, bottom: bottom),
        child: AuraPart.around(
          id: 'row',
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: aura.affordance.touchTarget),
            child: Padding(
              padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
              // Only as tall as the label or the action, and never less than the floor.
              child: Align(alignment: AlignmentDirectional.centerStart, heightFactor: 1, child: row),
            ),
          ),
        ),
      ),
    );
  }
}

/// One action a section header can carry (section-header.md, Actions).
@immutable
class AuraSectionHeaderAction {
  const AuraSectionHeaderAction({
    required this.label,
    required this.onPressed,
    this.semanticLabel,
    this.icon,
    this.trailingIcon,
    this.subtitle,
    this.meta,
    this.external = false,
    this.destructive = false,
    this.singleStyle = AuraSectionHeaderSingleActionStyle.text,
  }) : assert(label != '', 'label must not be empty');

  /// The visible text, and the row's title in a menu or a sheet.
  final String label;

  /// Null makes the action unavailable.
  final VoidCallback? onPressed;

  /// The spoken name: it replaces [label] for a text action, and must contain it; it names an
  /// icon-only action.
  final String? semanticLabel;

  /// The leading glyph in a menu or sheet row; the glyph of an icon-only action (`chevron` when
  /// null).
  final AuraIconName? icon;

  /// A glyph after an inline text action's label.
  final AuraIconName? trailingIcon;

  /// A sheet row's second line.
  final String? subtitle;

  /// Short context at a menu row's end; a sheet row's second line when [subtitle] is null.
  final String? meta;

  /// Leads somewhere outside: a sheet row ends in the external-link glyph, a menu row shows its
  /// indicator.
  final bool external;

  /// Removes or discards: the actions open in a sheet, where this row takes the negative tone.
  final bool destructive;

  /// How the action is drawn when it is the only one.
  final AuraSectionHeaderSingleActionStyle singleStyle;
}

/// How a set of actions is presented, chosen from the actions themselves (section-header.md,
/// Actions).
enum _Presentation { text, iconOnly, menu, sheet }

_Presentation _presentationOf(List<AuraSectionHeaderAction> items) {
  if (items.length >= 5 || items.any((AuraSectionHeaderAction a) => a.destructive)) {
    return _Presentation.sheet;
  }
  if (items.length > 1) return _Presentation.menu;
  return switch (items.single.singleStyle) {
    AuraSectionHeaderSingleActionStyle.text => _Presentation.text,
    AuraSectionHeaderSingleActionStyle.iconOnly => _Presentation.iconOnly,
  };
}

/// A section header's action slot, drawn from how many actions there are and what they do
/// (section-header.md, Actions): one is shown inline, as text or as an icon; two to four fold
/// into a menu behind a three-dot button; five or more, or any that removes, open a sheet.
///
/// Inside a header, or standing on its own row, it centres in its 44 hit area; anywhere else it
/// sits on the hit area's bottom, to line up with a text baseline.
class AuraSectionHeaderActions extends StatefulWidget {
  const AuraSectionHeaderActions({
    super.key,
    required this.items,
    this.menuSemanticLabel = 'More actions',
    this.sheetTitle,
    this.sheetCloseLabel = 'Close',
    this.sheetBarrierLabel = 'Close actions',
    this.useRootNavigator,
  });

  /// At least one; checked when it builds, as a list's length cannot be in a const constructor.
  final List<AuraSectionHeaderAction> items;

  /// The three-dot button's spoken name. Localise it.
  final String menuSemanticLabel;

  /// The sheet's title, in its head. Null takes [menuSemanticLabel].
  final String? sheetTitle;

  /// What the sheet's Close is called aloud. Localise it.
  final String sheetCloseLabel;

  /// What the barrier behind the sheet is called aloud. Localise it.
  final String sheetBarrierLabel;

  /// Opens the sheet on the root navigator. Null: what the overlay scope says, else the root.
  final bool? useRootNavigator;

  @override
  State<AuraSectionHeaderActions> createState() => _AuraSectionHeaderActionsState();
}

class _AuraSectionHeaderActionsState extends State<AuraSectionHeaderActions> {
  final FocusNode _sheetTrigger = FocusNode(debugLabel: 'section header actions');

  @override
  void dispose() {
    _sheetTrigger.dispose();
    super.dispose();
  }

  void _select(int index) => widget.items[index].onPressed?.call();

  /// The anchored menu, behind its compact 44 trigger.
  Widget _menu(List<AuraSectionHeaderAction> items) => AuraActionMenu<int>.overflow(
    semanticLabel: widget.menuSemanticLabel,
    // It centres its glyph among centred actions and pins it to the bottom otherwise.
    inSectionHeader: true,
    items: <AuraActionMenuEntry<int>>[
      for (int i = 0; i < items.length; i++)
        AuraActionMenuEntry<int>(
          id: i,
          label: items[i].label,
          icon: items[i].icon,
          meta: items[i].meta,
          semanticLabel: items[i].semanticLabel,
          external: items[i].external,
          enabled: items[i].onPressed != null,
        ),
    ],
    onSelected: _select,
  );

  Future<void> _openSheet() async {
    final List<AuraSectionHeaderAction> items = widget.items;
    final int? picked = await showAuraActionSheet<int>(
      context,
      items: <AuraActionSheetItem<int>>[
        for (int i = 0; i < items.length; i++)
          AuraActionSheetItem<int>(
            id: i,
            label: items[i].label,
            semanticLabel: items[i].semanticLabel,
            subtitle: items[i].subtitle ?? items[i].meta,
            icon: items[i].icon,
            trailingIcon: items[i].external ? AuraIconName.externalLink : null,
            destructive: items[i].destructive,
            enabled: items[i].onPressed != null,
          ),
      ],
      title: widget.sheetTitle ?? widget.menuSemanticLabel,
      closeSemanticLabel: widget.sheetCloseLabel,
      barrierLabel: widget.sheetBarrierLabel,
      useRootNavigator: widget.useRootNavigator,
    );
    if (!mounted) return;
    // The sheet has closed: focus comes back here before the action runs, so a dialog it opens
    // returns here too.
    _sheetTrigger.requestFocus();
    if (picked != null) items[picked].onPressed?.call();
  }

  @override
  Widget build(BuildContext context) {
    final List<AuraSectionHeaderAction> items = widget.items;
    assert(items.isNotEmpty, 'a section header\'s actions hold at least one item');
    final bool centred =
        AuraSectionHeaderCenteredActionsScope.of(context) || AuraStandaloneActionsScope.of(context);
    return switch (_presentationOf(items)) {
      _Presentation.text => SectionHeaderTextAction(
        label: items.single.label,
        semanticLabel: items.single.semanticLabel,
        trailingIcon: items.single.trailingIcon,
        onPressed: items.single.onPressed,
        centred: centred,
      ),
      _Presentation.iconOnly => SectionHeaderIconAction(
        icon: items.single.icon ?? AuraIconName.chevron,
        semanticLabel: items.single.semanticLabel ?? items.single.label,
        onPressed: items.single.onPressed,
        centred: centred,
      ),
      // Another component: it sits whole inside the slot, its own pieces its own.
      _Presentation.menu => AuraPart(id: 'action-slot', child: _menu(items)),
      _Presentation.sheet => SectionHeaderIconAction(
        icon: AuraIconName.more,
        semanticLabel: widget.menuSemanticLabel,
        onPressed: _openSheet,
        centred: centred,
        focusNode: _sheetTrigger,
      ),
    };
  }
}

/// A small label with an optional value or widget beside it, opening a group inside a card, a
/// band or a section container, where a section header does not belong (section-header.md,
/// AuraSubsectionHeader).
///
/// It adds no side padding and no space below: the host owns the gutter.
class AuraSubsectionHeader extends StatelessWidget {
  const AuraSubsectionHeader({
    super.key,
    required this.label,
    this.trailing,
    this.trailingText,
    this.tracking = AuraKickerTracking.inline,
    this.color = AuraKickerColor.muted,
    this.leadingGap,
  });

  /// The label, drawn as written.
  final String label;

  /// A companion widget right after the label, such as a badge; wins over [trailingText].
  final Widget? trailing;

  /// A plain muted value right after the label.
  final String? trailingText;

  /// Has no visible effect; kept for the kicker's API.
  final AuraKickerTracking tracking;

  final AuraKickerColor color;

  /// The space above the label; null is `s4`, 0 removes it.
  final double? leadingGap;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final String? text = trailingText;
    final Widget? end =
        trailing ??
        (text == null
            ? null
            : Text(text, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)));
    return Padding(
      padding: EdgeInsetsDirectional.only(top: leadingGap ?? s.s4),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: <Widget>[
          // The label gives way first; the value follows it rather than the far edge.
          Flexible(
            child: AuraPart(
              id: 'label',
              // A wrapped label is as wide as its longest line, so the value stays `s2` from it.
              child: DefaultTextStyle.merge(
                textWidthBasis: TextWidthBasis.longestLine,
                child: AuraKicker(text: label, tracking: tracking, color: color),
              ),
            ),
          ),
          if (end != null) ...<Widget>[SizedBox(width: s.s2), AuraPart(id: 'trailing', child: end)],
        ],
      ),
    );
  }
}
