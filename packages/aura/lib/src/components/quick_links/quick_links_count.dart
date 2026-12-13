import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The count's tone (quick-links.md, Variants).
enum AuraQuickLinkCountTone {
  /// A brand fill with brand ink.
  neutral,

  /// No fill, a 1 border and the digits in `warning.color`.
  warning,

  /// A `negative.color` fill with brand ink.
  danger,
}

/// The count's height and least width (quick-links.md, Sizes / Dimensions).
const double _countSide = 24;

/// The warning count's border (quick-links.md, Variants).
const double _countBorder = 1;

/// The count after a link's label (quick-links.md, Anatomy 7).
class QuickLinkCount extends StatelessWidget {
  const QuickLinkCount({super.key, required this.text, required this.tone});

  final String text;
  final AuraQuickLinkCountTone tone;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final (Color? fill, Color ink, Color? border) = switch (tone) {
      AuraQuickLinkCountTone.neutral => (colors.brand.primary, colors.brand.ink, null),
      AuraQuickLinkCountTone.warning => (null, colors.warning.color, colors.warning.color),
      AuraQuickLinkCountTone.danger => (colors.negative.color, colors.brand.ink, null),
    };
    return AuraPart(
      id: 'count',
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: fill,
          // Painted inside the box, so the edge never changes the count's size.
          border: border == null ? null : Border.all(color: border, width: _countBorder),
          borderRadius: BorderRadius.circular(aura.radii.pill),
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: _countSide, minHeight: _countSide),
          child: Padding(
            // 8 each side of the digits; the 4 above and below make the 16 line box 24 tall.
            padding: EdgeInsets.symmetric(horizontal: aura.spacing.s2, vertical: aura.spacing.s1),
            child: Center(
              widthFactor: 1,
              heightFactor: 1,
              child: Text(
                text,
                maxLines: 1,
                softWrap: false,
                style: aura.typography.quickLinkCount.copyWith(color: ink),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
