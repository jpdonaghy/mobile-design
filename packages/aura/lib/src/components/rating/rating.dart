import 'package:flutter/widgets.dart';

import '../../theme/aura_theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The glyph's default side (rating.md, Sizes / Dimensions: `starSize`).
const double _defaultStarSize = 48;

/// The default number of stars (rating.md, Sizes / Dimensions: Count).
const int _defaultCount = 5;

/// A row of stars people tap to rate, or that shows a fixed rating (rating.md).
///
/// Controlled: the caller owns [value]. With [onChanged] each star is a tap target; without it
/// the row is display only and inert. Tapping the star that equals [value] does nothing, so a
/// rating cannot be cleared to 0 by tapping.
class AuraRating extends StatelessWidget {
  const AuraRating({
    super.key,
    required this.value,
    this.onChanged,
    this.count = _defaultCount,
    this.starSize = _defaultStarSize,
    this.groupLabel,
    this.valueLabel,
    this.requiredHint,
  }) : assert(count > 0, 'count must be positive'),
       assert(value >= 0 && value <= count, 'value must be within 0..count');

  /// The current rating, 0..[count].
  final int value;

  /// Reports the 1-based position of the tapped star. Null: display only.
  final ValueChanged<int>? onChanged;

  final int count;

  /// The glyph's side.
  final double starSize;

  /// The accessible name.
  final String? groupLabel;

  /// The spoken value for a rating; null speaks "N of count stars".
  final String Function(int value)? valueLabel;

  /// Spoken only, for a mandatory input; the visual marker is the caller's.
  final String? requiredHint;

  String _spoken(int v) => valueLabel?.call(v) ?? '$v of $count stars';

  void _set(int v) {
    if (v == value || v < 0 || v > count) return;
    onChanged?.call(v);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final bool input = onChanged != null;

    Widget cell(int index) {
      final bool rated = index < value;
      Widget glyph = Padding(
        padding: EdgeInsets.all(aura.spacing.s1),
        child: AuraIcon(
          name: AuraIconName.sparkle,
          size: starSize,
          filled: rated,
          color: rated ? colors.rating.star : colors.ink.quaternary,
        ),
      );
      if (input) {
        glyph = AuraPressable(
          // The row is the one Tab stop, so a star is not its own.
          focusable: false,
          onTap: () => _set(index + 1),
          treatment: AuraPressTreatment.tint,
          haptic: AuraPressHaptic.selection,
          borderRadius: BorderRadius.circular(aura.radii.sm),
          excludeChildSemantics: false,
          child: glyph,
        );
      }
      return AuraPart(id: 'cell', child: glyph);
    }

    final Widget row = LayoutBuilder(
      builder: (BuildContext context, BoxConstraints box) => Row(
        // Unbounded width (a Wrap, a scroller): the cells sit together.
        mainAxisSize: box.hasBoundedWidth ? MainAxisSize.max : MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: <Widget>[for (int i = 0; i < count; i++) cell(i)],
      ),
    );

    // Input: one Tab stop for the row, the keys read by the group primitive (value layout).
    final Widget keyed = !input
        ? row
        : AuraGroupKeys(
            layout: AuraGroupLayout.value,
            onMove: (AuraGroupMove move) {
              final int? to = auraGroupTarget(from: value, move: move, count: count + 1);
              if (to != null) _set(to);
            },
            child: AuraFocusable(
              enabled: true,
              builder: (BuildContext context, bool focusVisible) => AuraFocusRing(
                visible: focusVisible,
                borderRadius: BorderRadius.circular(aura.radii.sm),
                child: row,
              ),
            ),
          );

    final String label = <String>[?groupLabel, ?requiredHint].join(', ');
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: label.isEmpty ? null : label,
      hint: input ? requiredHint : null,
      value: _spoken(value),
      increasedValue: input && value < count ? _spoken(value + 1) : null,
      decreasedValue: input && value > 0 ? _spoken(value - 1) : null,
      onIncrease: input && value < count ? () => _set(value + 1) : null,
      onDecrease: input && value > 0 ? () => _set(value - 1) : null,
      child: AuraPart(id: 'row', child: keyed),
    );
  }
}
