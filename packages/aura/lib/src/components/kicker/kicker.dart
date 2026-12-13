import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The letter spacing choices, kept for compatibility: every value renders the same
/// (kicker.md, Dimensions and type).
enum AuraKickerTracking { inline, normal, display }

/// The ink of a kicker (kicker.md, Variants). `primary` resolves like `muted`.
enum AuraKickerColor { muted, primary, brand }

/// A small label above a title, a number or a section (kicker.md).
///
/// One text run in the `kicker` role, drawn as written. It has no padding: the caller leaves the
/// gap above what it labels.
class AuraKicker extends StatelessWidget {
  const AuraKicker({
    super.key,
    required this.text,
    this.tracking = AuraKickerTracking.normal,
    this.color = AuraKickerColor.muted,
  });

  /// The label, shown with the case it is written in.
  final String text;

  /// Has no effect; every value renders identically.
  final AuraKickerTracking tracking;

  final AuraKickerColor color;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = switch (color) {
      AuraKickerColor.muted || AuraKickerColor.primary => aura.colors.ink.secondary,
      AuraKickerColor.brand => aura.colors.brand.primary,
    };
    return AuraPart(
      id: 'text',
      child: Text(text, style: aura.typography.kicker(color: ink)),
    );
  }
}
