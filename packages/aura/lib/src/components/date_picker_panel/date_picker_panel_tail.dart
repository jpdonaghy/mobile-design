// The panel's optional tail under the months: the voice line, then the fact row
// (date-picker-panel.md, Anatomy 3; Layout & behaviour). The picker's sheet draws the same two
// lines in its footer, beside its commit button, so they are drawn again here without it.
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../date_picker/date_picker_policy.dart';
import '../part/part.dart';
import '../value_primitives/value_primitives.dart';

/// The voice line and the fact row, padded start and end by `padScreen` and 8 from the last
/// month, with 8 between them when both are there.
class DatePickerPanelTail extends StatelessWidget {
  const DatePickerPanelTail({super.key, required this.voice, required this.fact})
    : assert(voice != null || fact != null, 'a tail holds a voice line, a fact, or both');

  /// The idle policy line, or the refusal that has replaced it.
  final String? voice;

  final AuraDatePickerFact? fact;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final typography = aura.typography;
    final colors = aura.colors;
    final String? voice = this.voice;
    final AuraDatePickerFact? fact = this.fact;

    return AuraPart.around(
      id: 'tail',
      child: Padding(
        padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s2, spacing.padScreen, 0),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            if (voice != null)
              AuraPart(
                id: 'voice-line',
                // Polite: a refusal is spoken when it replaces the idle line.
                child: Semantics(
                  container: true,
                  liveRegion: true,
                  label: voice,
                  child: ExcludeSemantics(
                    child: Text(voice, style: typography.bodySmall(color: colors.ink.secondary)),
                  ),
                ),
              ),
            if (voice != null && fact != null) SizedBox(height: spacing.s2),
            if (fact != null)
              AuraPart.around(
                id: 'fact-row',
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.baseline,
                  textBaseline: TextBaseline.alphabetic,
                  children: <Widget>[
                    // The term gives way and wraps; the value keeps its one line.
                    Flexible(
                      child: AuraPart(
                        id: 'term',
                        child: Text(fact.term, style: typography.labelSmall(color: colors.ink.secondary)),
                      ),
                    ),
                    SizedBox(width: spacing.s2),
                    AuraPart(
                      id: 'value',
                      child: Text.rich(
                        typography.tabularSpan(
                          fact.value,
                          typography.tabular(typography.label)(
                            color: fact.isNegative ? colors.negative.color : colors.ink.primary,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
