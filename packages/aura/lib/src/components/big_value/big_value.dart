import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../value_primitives/value_primitives.dart';

/// A large headline for a time, a span, a status or a missing value (big-value.md).
///
/// One text run in the `display` role. It wraps, never shrinks to fit, never clips and follows
/// the text size. Start-aligned in the reading direction. It does not animate.
class AuraBigValue extends StatelessWidget {
  const AuraBigValue({super.key, required this.value});

  final AuraSemanticValue value;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    // Absence reads quieter than a time or a status (big-value.md, Variants).
    final Color ink = value.kind == AuraSemanticValueKind.absence
        ? aura.colors.ink.secondary
        : aura.colors.ink.primary;
    final TextStyle style = aura.typography.tabular(aura.typography.display).copyWith(color: ink);
    return Semantics(
      container: true,
      label: value.spokenText,
      excludeSemantics: true,
      child: AuraPart(
        id: 'text',
        child: Text.rich(
          aura.typography.tabularSpan(value.displayText, style),
          softWrap: true,
          overflow: TextOverflow.visible,
          textAlign: TextAlign.start,
        ),
      ),
    );
  }
}
