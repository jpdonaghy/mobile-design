import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../kicker/kicker.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// A chip's border (time-picker.md, Sizes / Dimensions: Suggestions).
const double _borderWidth = 1;

/// One suggestion as the block draws it: what it says and what a tap does.
typedef TimePickerSuggestionChipData = ({String source, String label, VoidCallback onTap});

/// The optional block under the segments: a kicker label and a wrapping row of chips, each a
/// whole answer one tap away (time-picker.md, Anatomy 5).
class TimePickerSuggestions extends StatelessWidget {
  const TimePickerSuggestions({super.key, required this.label, required this.chips, required this.live});

  final String? label;
  final List<TimePickerSuggestionChipData> chips;
  final bool live;

  @override
  Widget build(BuildContext context) {
    final spacing = context.aura.spacing;
    final String? label = this.label;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        if (label != null) ...<Widget>[
          ExcludeSemantics(
            child: AuraPart(id: 'suggestions-label', child: AuraKicker(text: label)),
          ),
          SizedBox(height: spacing.s1),
        ],
        Wrap(
          spacing: spacing.s2,
          runSpacing: spacing.s2,
          children: <Widget>[
            for (final TimePickerSuggestionChipData chip in chips)
              _Chip(source: chip.source, label: chip.label, live: live, onTap: chip.onTap),
          ],
        ),
      ],
    );
  }
}

/// A pill naming where an answer came from and the time it fills in.
class _Chip extends StatelessWidget {
  const _Chip({required this.source, required this.label, required this.live, required this.onTap});

  final String source;
  final String label;
  final bool live;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final AuraTypography type = aura.typography;
    final double minSide = aura.affordance.standardTapTarget;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    final Color ink = live ? colors.ink.secondary : colors.ink.quaternary;
    final VoidCallback? tap = live ? onTap : null;

    // The gallery holds the hour focused, not these.
    Widget chip(bool focusVisible) {
      final Color border = !live
          ? colors.hairlines.line
          : focusVisible
          ? colors.brand.primary
          : colors.hairlines.lineStrong;
      return ExcludeSemantics(
        child: AuraPart.around(
          id: 'suggestion-chip',
          builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
            decoration: drawn
                ? BoxDecoration(
                    color: live ? colors.surfaces.surface : colors.surfaces.surface2,
                    border: Border.all(color: border, width: _borderWidth),
                    borderRadius: corners,
                  )
                : const BoxDecoration(),
            child: child,
          ),
          child: ConstrainedBox(
            constraints: BoxConstraints(minWidth: minSide, minHeight: minSide),
            child: Center(
              widthFactor: 1,
              heightFactor: 1,
              child: Padding(
                padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.s3, vertical: spacing.s1),
                // One row, centred; when scaled text runs out of width the time goes
                // under its source rather than splitting a word.
                child: Wrap(
                  spacing: spacing.s1,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: <Widget>[
                    AuraPart(
                      id: 'chip-source',
                      child: Text(source, style: type.tabular(type.kicker)(color: ink)),
                    ),
                    AuraPart(
                      id: 'chip-label',
                      child: Text(label, style: type.metadata(color: ink)),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    }

    return AuraShownState(
      child: AuraPressable(
        onTap: tap,
        disabled: !live,
        treatment: AuraPressTreatment.tint,
        borderRadius: corners,
        contentColor: ink,
        semanticLabel: '$source $label',
        // The chip's own border is its focus look, so it draws the whole chip.
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) => chip(focusVisible),
        child: const SizedBox.shrink(),
      ),
    );
  }
}
