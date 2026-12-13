// The Select all row of the multi-select sheet: a checkbox, its label and the count of picks
// as one target, Clear at the end, a line under it (multi-select-sheet.md, Anatomy 3; Sizes /
// Dimensions: Select all row to Clear; States: Select all, Count, Clear; Accessibility).
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../selection_mark/selection_mark.dart';
import 'multi_select_row.dart';

/// The line under the row (multi-select-sheet.md, Sizes / Dimensions: Select all row).
const double _lineWidth = 1;

/// The first row of the scrolling body.
class MultiSelectAllRow extends StatelessWidget {
  const MultiSelectAllRow({
    super.key,
    required this.label,
    required this.countLabel,
    required this.clearLabel,
    required this.mark,
    required this.onSelectAll,
    required this.showClear,
    required this.onClear,
  });

  /// `selectAllLabel`, or the results label while a query is typed.
  final String label;

  /// How many are picked in all, such as "3 selected".
  final String countLabel;

  final String clearLabel;
  final AuraSelectionMarkValue mark;

  /// Null: no row in view can be toggled, or the sheet is committing.
  final VoidCallback? onSelectAll;

  /// False while there is nothing Clear could unpick: it takes no room, and the count may use it.
  final bool showClear;

  /// Null while the sheet is committing: Clear shows its disabled look.
  final VoidCallback? onClear;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool off = onSelectAll == null;
    final Color ink = off ? colors.ink.quaternary : colors.ink.primary;
    final Color quiet = off ? colors.ink.quaternary : colors.ink.secondary;
    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    final double box = AuraSelectionMark.sideOf(aura);
    // As tall as the rows under it (decision `row-height-switch-menu`).
    final double height = spacing.rowH;

    final Widget target = LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        // The label keeps its width while it can; the count gives way first.
        final double labelMax = math.max(0, constraints.maxWidth - box - spacing.s3 - spacing.s2);
        // Padded as Clear's text is: the tap floor makes the target at least 48 tall, centred
        // on the row, and the ring round the padded box stays inside the row, level with Clear's.
        final Widget content = Padding(
          padding: EdgeInsets.symmetric(vertical: spacing.s1),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              AuraPart(
                id: 'select-all-checkbox',
                child: AuraSelectionMark.box(value: mark, enabled: !off, part: null),
              ),
              SizedBox(width: spacing.s3),
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: labelMax),
                child: AuraPart(
                  id: 'select-all-label',
                  child: Text(
                    label,
                    style: aura.typography.label(color: ink),
                    maxLines: 1,
                    softWrap: false,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
              SizedBox(width: spacing.s2),
              Flexible(
                child: AuraPart(
                  id: 'count',
                  child: Text(
                    countLabel,
                    // Proportional figures: the count is a phrase, and tabular figures widen its space.
                    style: aura.typography.metadataStrong(color: quiet).copyWith(fontFeatures: const <FontFeature>[]),
                    maxLines: 1,
                    softWrap: false,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
            ],
          ),
        );
        // One checkbox node: its label, then the count (multi-select-sheet.md, Accessibility).
        return Align(
          alignment: AlignmentDirectional.centerStart,
          child: Semantics(
            container: true,
            excludeSemantics: true,
            label: '$label, $countLabel',
            checked: mark == AuraSelectionMarkValue.on,
            mixed: mark == AuraSelectionMarkValue.mixed,
            enabled: !off,
            focusable: !off,
            onTap: onSelectAll,
            child: AuraPressable(
              onTap: onSelectAll,
              disabled: off,
              treatment: AuraPressTreatment.tint,
              borderRadius: corners,
              haptic: AuraPressHaptic.selection,
              child: content,
            ),
          ),
        );
      },
    );

    return AuraPart.around(
      id: 'select-all',
      builder: (BuildContext context, bool drawn, Widget child) => Stack(
        children: <Widget>[
          child,
          PositionedDirectional(
            start: spacing.padScreen,
            end: spacing.padScreen,
            bottom: 0,
            height: _lineWidth,
            child: ColoredBox(
              color: drawn ? colors.hairlines.line : colors.hairlines.line.withValues(alpha: 0),
            ),
          ),
        ],
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: height),
          child: Row(
            children: <Widget>[
              Expanded(child: target),
              if (showClear) ...<Widget>[
                SizedBox(width: spacing.s2),
                AuraPart(
                  id: 'clear',
                  child: MultiSelectTextAction(label: clearLabel, onPressed: onClear),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
