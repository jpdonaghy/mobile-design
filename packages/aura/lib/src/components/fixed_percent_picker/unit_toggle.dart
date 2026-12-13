import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The thumb's outline (fixed-percent-picker.md, Sizes / Dimensions: Thumb, "border 1 px").
const double _thumbBorder = 1;

/// The keyboard focus ring on a unit button: a 1 px line on the thumb's outline
/// (fixed-percent-picker.md, Sizes / Dimensions: Keyboard focus ring).
const double _ringWidth = 1;

/// The muted track with its sliding thumb and two equal unit buttons (fixed-percent-picker.md,
/// Anatomy 3). [selected] is 0 for the first button, at the logical start, and 1 for the second.
class UnitToggle extends StatelessWidget {
  const UnitToggle({
    super.key,
    required this.labels,
    required this.spokenLabels,
    required this.selected,
    required this.enabled,
    required this.onSelect,
  });

  /// The two glyphs drawn, start first: the currency symbol and the percent sign.
  final List<String> labels;

  /// What each button says.
  final List<String> spokenLabels;

  final int selected;
  final bool enabled;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final TextStyle role = aura.typography.labelSmall;

    // Both buttons take the wider label plus 8 at each side, never under the 48 tap target; the
    // track is the two of them.
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    double widest = 0, line = 0;
    for (final String label in labels) {
      final TextPainter p = TextPainter(
        text: TextSpan(text: label, style: role),
        textDirection: Directionality.of(context),
        textScaler: scaler,
        maxLines: 1,
      )..layout();
      widest = math.max(widest, p.width);
      line = math.max(line, p.height);
      p.dispose();
    }
    final double floor = aura.affordance.standardTapTarget;
    final double pad = spacing.s2;
    final double slotWidth = math.max(floor, (widest + 2 * pad).ceilToDouble());
    final double slotHeight = math.max(floor, (line + 2 * pad).ceilToDouble());
    final double inset = spacing.binaryChoiceInset;
    final BorderRadius thumbCorners = BorderRadius.circular(math.max(0, aura.radii.md - inset));

    Widget button(int i) {
      final bool on = selected == i;
      final Color ink = !enabled
          ? colors.ink.quaternary
          : on
          ? colors.ink.primary
          : colors.ink.secondary;
      void choose() => onSelect(i);
      return AuraPart.around(
        id: 'unit-button',
        child: SizedBox(
          width: slotWidth,
          height: slotHeight,
          child: Center(
            // The visible button lies on the thumb's footprint; the pressable's floor keeps the
            // tap area at 48 x 48 round it.
            child: AuraPressable(
              onTap: choose,
              disabled: !enabled,
              treatment: AuraPressTreatment.compress,
              borderRadius: thumbCorners,
              contentColor: ink,
              semanticLabel: spokenLabels[i],
              // The selection flags join the pressable's own node; the glyph is not read.
              focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraFocusRing(
                visible: focusVisible,
                color: colors.brand.primary,
                width: _ringWidth,
                // Inside the edge, on the thumb's outline: no room taken.
                gap: -_ringWidth,
                borderRadius: thumbCorners,
                child: child,
              ),
              child: Semantics(
                selected: on,
                inMutuallyExclusiveGroup: true,
                child: ExcludeSemantics(
                  child: SizedBox(
                    width: slotWidth - 2 * inset,
                    height: slotHeight - 2 * inset,
                    child: Center(
                      child: AnimatedDefaultTextStyle(
                        style: role(color: ink),
                        duration: reduceMotion ? Duration.zero : aura.motion.durBase,
                        curve: aura.motion.standard,
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        softWrap: false,
                        child: AuraPart(id: 'unit-label', child: Text(labels[i])),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    return AuraPart.around(
      id: 'unit-toggle',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(color: colors.surfaces.surface2, borderRadius: BorderRadius.circular(aura.radii.md))
            : const BoxDecoration(),
        child: child,
      ),
      child: SizedBox(
        width: 2 * slotWidth,
        height: slotHeight,
        child: Stack(
          children: <Widget>[
            // The thumb travels a whole button's width and lies inset inside it.
            AnimatedAlign(
              alignment: AlignmentDirectional(selected == 0 ? -1 : 1, 0),
              duration: reduceMotion ? Duration.zero : aura.motion.durBase,
              curve: aura.motion.decelerate,
              child: SizedBox(
                width: slotWidth,
                height: slotHeight,
                child: Padding(
                  padding: EdgeInsets.all(inset),
                  child: AuraPart.around(
                    id: 'thumb',
                    builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                      decoration: drawn
                          ? BoxDecoration(
                              color: colors.surfaces.surface,
                              border: Border.all(
                                color: enabled ? colors.ink.tertiary : colors.hairlines.line,
                                width: _thumbBorder,
                              ),
                              borderRadius: thumbCorners,
                              boxShadow: enabled ? aura.shadows.level1 : null,
                            )
                          : const BoxDecoration(),
                      child: child,
                    ),
                    child: const SizedBox.expand(),
                  ),
                ),
              ),
            ),
            Row(children: <Widget>[button(0), button(1)]),
          ],
        ),
      ),
    );
  }
}
