import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../divider/divider.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../section_header_scope/section_header_scope.dart';

/// One group of a list: an optional leading well beside a column of entries (list.md, API).
@immutable
class AuraListGroup {
  const AuraListGroup({
    required this.entries,
    this.leading,
    this.onTap,
    this.semanticLabel,
    this.beatBeforeTap = false,
  });

  /// Stacked rows. They pad their own trailing gutter.
  final List<Widget> entries;

  /// Shown once, top-aligned, with the size the caller gives it; null puts entries flush to the
  /// gutter.
  final Widget? leading;

  /// Makes the whole group one target. Entries inside must leave their own taps null.
  final VoidCallback? onTap;

  /// What a screen reader says for the group target. Include the leading well's meaning.
  final String? semanticLabel;

  /// Holds a still beat before [onTap], for taps that open a surface.
  final bool beatBeforeTap;
}

/// Groups of entries with thin lines between (list.md).
///
/// A vertical stack of groups, each with something at the start beside a column of entries the
/// caller supplies. It draws the lines and formats nothing. Place it full-bleed: content insets to
/// the gutter while the lines between groups reach both edges.
class AuraList extends StatelessWidget implements AuraTopInsetMarker {
  const AuraList({super.key, required this.groups, this.emptyLabel = 'Nothing to show'});

  /// Groups in order.
  final List<AuraListGroup> groups;

  /// Shown when [groups] is empty.
  final String emptyLabel;

  /// A list's first line sits `s3` below its top; an empty one has none (list.md, Dimensions).
  @override
  double topInset(AuraThemeData aura) => groups.isEmpty ? 0 : aura.spacing.s3;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    if (groups.isEmpty) {
      return Padding(
        padding: EdgeInsets.symmetric(vertical: aura.spacing.s4),
        child: Center(
          heightFactor: 1,
          child: AuraPart(
            id: 'empty-label',
            child: Text(
              emptyLabel,
              textAlign: TextAlign.center,
              style: aura.typography.bodySmall.copyWith(color: aura.colors.ink.secondary),
            ),
          ),
        ),
      );
    }
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (int i = 0; i < groups.length; i++) ...<Widget>[
          if (i > 0) const AuraPart(id: 'group-line', child: AuraDivider(y: 0)),
          _Group(group: groups[i]),
        ],
      ],
    );
  }
}

class _Group extends StatelessWidget {
  const _Group({required this.group});

  final AuraListGroup group;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double gap = aura.spacing.s3;
    final Widget? leading = group.leading;

    final Widget entries = AuraPart.around(
      id: 'entries',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          for (int i = 0; i < group.entries.length; i++) ...<Widget>[
            if (i > 0) const AuraPart(id: 'entry-line', child: AuraDivider(y: 0)),
            group.entries[i],
          ],
        ],
      ),
    );

    final Widget body = AuraPart.around(
      id: 'group',
      child: Padding(
        padding: EdgeInsetsDirectional.only(start: aura.spacing.padScreen),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            if (leading != null) ...<Widget>[
              // Its top lines up with the first entry's own top padding.
              Padding(
                padding: EdgeInsets.only(top: gap),
                child: AuraPart(id: 'leading', child: leading),
              ),
              SizedBox(width: gap),
            ],
            Expanded(child: entries),
          ],
        ),
      ),
    );

    if (group.onTap == null) return body;
    return AuraPressable(
      onTap: group.onTap,
      semanticLabel: group.semanticLabel,
      excludeChildSemantics: true,
      enforceMinTapTarget: false,
      beatBeforeTap: group.beatBeforeTap,
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
          AuraRowFocus(visible: focusVisible, child: child),
      child: body,
    );
  }
}
