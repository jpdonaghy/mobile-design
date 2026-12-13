// What both layouts of the action row share: resolved inputs, the cross-fade and the support
// line. Not exported: the package's public API is action_row.dart.
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../spinner/spinner.dart';
import 'action_row.dart';

/// The inline spinner's box after the support line (action-row.md, Sizes: Support).
const double _supportSpinner = 12;

/// What the row resolves from its inputs, shared by both layouts.
extension ActionRowResolve on AuraActionRow {
  bool get isValue => value != null;

  /// The kicker when it is drawn: never blank.
  String? get shownKicker => kicker == null || kicker!.trim().isEmpty ? null : kicker;

  /// The leading glyph (action-row.md, Variants: Tones, Default glyph).
  AuraIconName get glyph => switch (tone) {
    AuraActionRowTone.settled => AuraIconName.check,
    AuraActionRowTone.brand => icon ?? (isValue ? AuraIconName.doc : AuraIconName.spark),
    AuraActionRowTone.neutral => icon ?? (isValue ? AuraIconName.calendar : AuraIconName.spark),
  };

  /// The spoken action: `"<cta>, <title>"`, a value row `"<cta>, <kicker>"` (action-row.md,
  /// Accessibility).
  String get actionLabel => actionSemanticLabel ?? actionRowJoin(<String?>[cta, isValue ? kicker : title]);
}

/// Joins the parts that are not blank with ", " (action-row.md, Accessibility).
String actionRowJoin(List<String?> parts) => <String>[
  for (final String? p in parts)
    if (p != null && p.trim().isNotEmpty) p.trim(),
].join(', ');

/// [duration], or none under reduced motion (action-row.md, Motion).
Duration actionRowDuration(BuildContext context, Duration duration) =>
    (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ? Duration.zero : duration;

/// Cross-fades [child] in place over `durMedium` whenever [id] changes (action-row.md, Motion:
/// glyph, kicker, title, support text swap).
class ActionRowFade extends StatelessWidget {
  const ActionRowFade({
    super.key,
    required this.id,
    required this.child,
    this.alignment = AlignmentDirectional.topStart,
  });

  /// What [child] shows; a new value cross-fades.
  final Object id;
  final Widget child;
  final AlignmentGeometry alignment;

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
    duration: actionRowDuration(context, context.aura.motion.durMedium),
    layoutBuilder: (Widget? current, List<Widget> previous) =>
        Stack(alignment: alignment, children: <Widget>[...previous, ?current]),
    child: KeyedSubtree(key: ValueKey<Object>(id), child: child),
  );
}

/// The support line, with the inline spinner after it when [spinner] is given (action-row.md,
/// Sizes: Support). The spinner follows the text's last line end, not the row's end.
class ActionRowSupport extends StatelessWidget {
  const ActionRowSupport({
    super.key,
    required this.text,
    required this.color,
    required this.maxLines,
    this.spinner,
    this.spinnerTop = 0,
  });

  final String text;
  final Color color;

  /// Null: unlimited, with no ellipsis.
  final int? maxLines;

  /// The spinner's colour; null draws none.
  final Color? spinner;

  /// The spinner's inset from the top of the first line.
  final double spinnerTop;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Widget line = AuraPart(
      id: 'support',
      child: ActionRowFade(
        id: (text, color, maxLines),
        child: Text(
          text,
          style: aura.typography.bodySmall(color: color),
          maxLines: maxLines,
          overflow: maxLines == null ? null : TextOverflow.ellipsis,
          // A wrapped line is as wide as its longest line, so the spinner stays 8 from the text.
          textWidthBasis: TextWidthBasis.longestLine,
        ),
      ),
    );
    final Color? ink = spinner;
    if (ink == null) return line;
    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Flexible(child: line),
        SizedBox(width: aura.spacing.s2),
        Padding(
          padding: EdgeInsetsDirectional.only(top: spinnerTop),
          child: AuraPart(
            id: 'spinner',
            child: AuraSpinner(size: _supportSpinner, stroke: aura.spacing.s1 / 2, color: ink),
          ),
        ),
      ],
    );
  }
}
