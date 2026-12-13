import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../chip/chip.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../text_button/text_button.dart';

/// The Filters icon, as a compact chip's glyph (filter-bar.md, Sizes / Dimensions: Filters icon).
const double _glyph = 14;

/// The Filters button's edge, painted inside the pill (filter-bar.md, Filters button, pill).
const double _edge = 1;

/// The count's digits stand on a line box as tall as the type: the `badge` line of 12 (filter-bar.md,
/// Filters count; badge.md, Sizes / Dimensions).
const double _countLineHeight = 1;

/// The Filters button: an outlined pill with the `filter` icon, a word and, when any filter is
/// on, a count. One look whatever is on (filter-bar.md, Anatomy 2.1; Sizes / Dimensions).
///
/// It is a compact chip's size: a 32 pill in a 44 tap area. It opens a surface, so it holds the
/// tap beat; it takes focus and draws the ring round its pill.
class FilterBarFiltersButton extends StatelessWidget {
  const FilterBarFiltersButton({
    super.key,
    required this.label,
    required this.count,
    required this.semanticLabel,
    required this.onTap,
    this.focusNode,
  });

  final String label;

  /// Shown when above 0.
  final int count;

  final String semanticLabel;
  final VoidCallback onTap;
  final FocusNode? focusNode;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final Color ink = colors.ink.primary;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    final double minSide = aura.affordance.minimumTapTarget;

    final Widget pill = AuraPart.around(
      id: 'filters-button',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                color: colors.surfaces.surface,
                // Painted inside the box, so the edge never changes the pill's size.
                border: Border.all(color: colors.hairlines.lineControl, width: _edge),
                borderRadius: corners,
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: ConstrainedBox(
        constraints: BoxConstraints(minWidth: minSide, minHeight: minSide),
        child: Padding(
          // The icon's box starts where a chip's check starts: `s3 - s1/2`. The end is `s3`.
          padding: EdgeInsetsDirectional.only(
            start: spacing.s3 - spacing.s1 / 2,
            end: spacing.s3,
            top: spacing.s1,
            bottom: spacing.s1,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              AuraPart(
                id: 'filters-icon',
                child: AuraIcon(name: AuraIconName.filter, size: _glyph, color: ink),
              ),
              SizedBox(width: spacing.s1 / 2),
              Flexible(
                child: AuraPart(
                  id: 'filters-label',
                  child: Text(
                    label,
                    style: aura.typography.chip(color: ink),
                    maxLines: 1,
                    softWrap: false,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
              if (count > 0) ...<Widget>[
                SizedBox(width: spacing.s1),
                AuraPart(
                  id: 'filters-count',
                  child: _Count(count: count),
                ),
              ],
            ],
          ),
        ),
      ),
    );

    return AuraPressable(
      onTap: onTap,
      focusNode: focusNode,
      treatment: AuraPressTreatment.tint,
      borderRadius: corners,
      contentColor: ink,
      tapTarget: AuraTapTarget.minimum,
      // It opens the sheet: the touch-down tick lands alone before the sheet moves.
      beatBeforeTap: true,
      semanticLabel: semanticLabel,
      // The pressable's node carries the spoken name; the word and the count are not read.
      child: ExcludeSemantics(child: pill),
    );
  }
}

/// The count on the Filters button: a pill 18 tall at the default text size, never narrower than
/// it is tall, its digits centred (filter-bar.md, Filters count).
class _Count extends StatelessWidget {
  const _Count({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final TextStyle type = aura.typography.badge;
    final double line = MediaQuery.textScalerOf(context).scale(type.fontSize!) * _countLineHeight;
    final double side = line + 2 * spacing.badgePadSmY;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.brand.primary,
        borderRadius: BorderRadius.circular(aura.radii.pill),
      ),
      child: ConstrainedBox(
        constraints: BoxConstraints(minWidth: side, minHeight: side),
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.s1, vertical: spacing.badgePadSmY),
          child: Center(
            widthFactor: 1,
            heightFactor: 1,
            child: Text(
              '$count',
              style: type.copyWith(
                color: colors.brand.ink,
                height: _countLineHeight,
                leadingDistribution: TextLeadingDistribution.even,
              ),
              textHeightBehavior: const TextHeightBehavior(leadingDistribution: TextLeadingDistribution.even),
              maxLines: 1,
              softWrap: false,
            ),
          ),
        ),
      ),
    );
  }
}

/// An option: a choice chip that the bar puts in the focus order. The chip draws the pill; the
/// press, the tap area, the ring round the pill and the one button node are added here, as the
/// chip adds them to itself (chip.md, Layout & behaviour, Keys; focus-and-keyboard.md).
class FilterBarOptionChip extends StatelessWidget {
  const FilterBarOptionChip({
    super.key,
    required this.label,
    required this.icon,
    required this.on,
    required this.onTap,
    this.focusNode,
    this.onFocusChange,
  });

  final String label;
  final AuraIconName? icon;
  final bool on;
  final VoidCallback onTap;
  final FocusNode? focusNode;
  final ValueChanged<bool>? onFocusChange;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    return AuraPressable(
      onTap: onTap,
      focusNode: focusNode,
      onFocusChange: onFocusChange,
      treatment: AuraPressTreatment.tint,
      borderRadius: corners,
      contentColor: on ? colors.selection.onIndicator : colors.ink.secondary,
      // On the selection pair `ink.primary` is the fill's own colour (chip.md, States, Pressed).
      washColor: on ? colors.selection.onIndicator : null,
      tapTarget: AuraTapTarget.minimum,
      semanticLabel: label,
      child: Semantics(
        selected: on,
        child: ExcludeSemantics(
          child: AuraChip(label: label, icon: icon, active: on),
        ),
      ),
    );
  }
}

/// The more text and the empty text: plain words, one line, centred in a 44 tall box with `s1` at
/// each side, in the flow like a chip (filter-bar.md, Sizes / Dimensions).
class FilterBarText extends StatelessWidget {
  const FilterBarText({super.key, required this.part, required this.text});

  /// `more` or `empty`.
  final String part;
  final String text;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    return ConstrainedBox(
      constraints: BoxConstraints(minHeight: aura.affordance.touchTarget),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.s1),
        child: Center(
          widthFactor: 1,
          heightFactor: 1,
          child: AuraPart(
            id: part,
            child: Text(
              text,
              style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
              maxLines: 1,
              softWrap: false,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ),
      ),
    );
  }
}

/// Clear: a brand text button at the minimum tap area (filter-bar.md, Sizes / Dimensions: Clear).
class FilterBarClear extends StatelessWidget {
  const FilterBarClear({super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) =>
      AuraTextButton(label: label, onPressed: onPressed, tapTarget: AuraTapTarget.minimum);
}

/// The status line: the result count at the start, Clear at the end, on a lane at least 44 tall
/// (filter-bar.md, Sizes / Dimensions: Status line).
class FilterBarStatusLine extends StatelessWidget {
  const FilterBarStatusLine({super.key, required this.status, required this.clear});

  final String? status;

  /// Clear, or null when it is not shown.
  final Widget? clear;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final String? text = status;
    final Widget? end = clear;
    return AuraPart.around(
      id: 'status',
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: aura.affordance.touchTarget),
        child: Row(
          children: <Widget>[
            Expanded(
              child: text == null
                  ? const SizedBox.shrink()
                  // A new count is read out when the filters change.
                  : Semantics(
                      container: true,
                      liveRegion: true,
                      child: Text(text, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
                    ),
            ),
            if (end != null) ...<Widget>[SizedBox(width: spacing.s2), AuraPart(id: 'clear', child: end)],
          ],
        ),
      ),
    );
  }
}
