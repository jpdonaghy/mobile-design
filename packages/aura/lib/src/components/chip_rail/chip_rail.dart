import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../chip/chip.dart';
import '../icon/icon.dart';
import '../kicker/kicker.dart';
import '../part/part.dart';

/// One prompt in a [AuraChipRail] (chip-rail.md, API).
@immutable
class AuraChipRailItem {
  const AuraChipRailItem({required this.label, this.icon});

  /// The chip's text, drawn as written.
  final String label;

  /// The glyph at the chip's logical start.
  final AuraIconName? icon;
}

/// A small label above a wrapped set of compact chips (chip-rail.md).
///
/// It pads itself with the screen gutter, so it keeps its margin even inside a full-bleed parent.
/// Chips flow from the logical start and wrap; the rail never scrolls sideways.
class AuraChipRail extends StatelessWidget {
  const AuraChipRail({
    super.key,
    required this.items,
    this.kicker,
    this.onTap,
    this.variant = AuraChipVariant.defaultStyle,
  });

  final List<AuraChipRailItem> items;

  /// The eyebrow above the chips.
  final String? kicker;

  /// Called with the tapped item. Null makes every chip display-only.
  final ValueChanged<AuraChipRailItem>? onTap;

  /// Applied to every chip.
  final AuraChipVariant variant;

  @override
  Widget build(BuildContext context) {
    final spacing = context.aura.spacing;
    final ValueChanged<AuraChipRailItem>? tap = onTap;
    return AuraPart.around(
      id: 'outer-padding',
      child: Padding(
        padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s2, spacing.padScreen, spacing.s2),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            if (kicker != null) ...<Widget>[
              AuraPart(
                id: 'kicker',
                child: AuraKicker(text: kicker!),
              ),
              SizedBox(height: spacing.s2),
            ],
            AuraPart.around(
              id: 'chips',
              // Full width, so the set wraps at the gutter and chips start at the logical start.
              child: SizedBox(
                width: double.infinity,
                child: Wrap(
                  spacing: spacing.s2,
                  // Rows of pills are 12 apart: tappable chips are 44 tall round a 32 pill, so their
                  // tap areas touch; display-only chips are the pill alone (chip-rail.md, Rows).
                  runSpacing: onTap == null ? spacing.s3 : 0,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: <Widget>[
                    for (final AuraChipRailItem item in items)
                      AuraChip(
                        label: item.label,
                        icon: item.icon,
                        variant: variant,
                        size: AuraChipSize.compact,
                        onTap: tap == null ? null : () => tap(item),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
