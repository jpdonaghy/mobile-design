import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'time_picker_logic.dart';
import 'time_picker_segment.dart';

/// The frame's edge, painted inside it, and the padding it sits in (time-picker.md, Sizes /
/// Dimensions: Meridiem pair).
const double _frameEdge = 1;
const double _framePad = 1;

/// A button's box in the form register (time-picker.md, Variants: Meridiem pair).
const Size _formButton = Size(40, 44);

/// A button's box in the hero register (time-picker.md, Variants: Meridiem pair).
const Size _heroButton = Size(66, 54);

/// The frame's corner is `radius.md` less this; the button's, less one more for the padding.
const double _frameCornerLess = 2;

/// The focus border, drawn inside the button (time-picker.md, Meridiem pair: Focus ring).
const double _focusBorder = 1;

/// AM and PM in a thin frame, the chosen side tinted (time-picker.md, Anatomy 4).
///
/// Two buttons in a mutually exclusive group. The tint changes sides at once, and nothing about
/// the sizes depends on which side, if any, is chosen.
class TimePickerMeridiemPair extends StatelessWidget {
  const TimePickerMeridiemPair({
    super.key,
    required this.amLabel,
    required this.pmLabel,
    required this.namePrefix,
    required this.semanticHint,
    required this.selected,
    required this.metrics,
    required this.hero,
    required this.live,
    required this.onSelect,
  });

  final String amLabel;
  final String pmLabel;

  /// Spoken before each label: the meridiem label or the Field's, or nothing.
  final String? namePrefix;
  final String? semanticHint;
  final AuraMeridiem? selected;
  final TimePickerMetrics metrics;
  final bool hero;
  final bool live;
  final ValueChanged<AuraMeridiem> onSelect;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final double gap = spacing.s1 / 2;
    final TextStyle labelStyle = metrics.meridiemLabel(color: colors.ink.secondary);

    // A label scaled past its button takes the room it needs, with `s2` clear each side.
    final Size unit = hero ? _heroButton : _formButton;
    final Size button = timePickerBox(
      context,
      texts: <String>[amLabel, pmLabel],
      style: labelStyle,
      unitWidth: unit.width,
      unitHeight: unit.height,
      pad: spacing.s2,
    );
    final double frameRadius = math.max(0, aura.radii.md - _frameCornerLess);
    final BorderRadius buttonCorners = BorderRadius.circular(math.max(0, frameRadius - _framePad));

    Widget half(AuraMeridiem m) {
      final bool on = selected == m;
      final String label = m == AuraMeridiem.am ? amLabel : pmLabel;
      final String? prefix = namePrefix;
      final VoidCallback? tap = live ? () => onSelect(m) : null;
      final Color ink = !live
          ? colors.ink.quaternary
          : on
              ? colors.ink.primary
              : colors.ink.secondary;
      Widget face = SizedBox(
        width: button.width,
        height: button.height,
        child: Center(
          child: AuraPart(
            id: 'meridiem-label',
            child: Text(label, style: labelStyle.copyWith(color: ink), maxLines: 1, softWrap: false),
          ),
        ),
      );
      if (on) {
        face = AuraPart.around(
          id: 'meridiem-fill',
          builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
            decoration: BoxDecoration(
              color: !drawn ? null : (live ? colors.neutral.soft : colors.surfaces.surface2),
              borderRadius: buttonCorners,
            ),
            child: child,
          ),
          child: face,
        );
      }
      // The gallery holds the hour focused, not these.
      return AuraShownState(
        child: AuraPressable(
          onTap: tap,
          disabled: !live,
          treatment: AuraPressTreatment.tint,
          // The hit area is the button itself (time-picker.md, Meridiem pair: Press).
          enforceMinTapTarget: false,
          borderRadius: buttonCorners,
          semanticLabel: prefix == null ? label : '$prefix $label',
          focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraFocusRing(
            visible: focusVisible,
            borderRadius: buttonCorners,
            color: colors.brand.primary,
            width: _focusBorder,
            // A border on the button: inside its box, not round it.
            gap: -_focusBorder,
            child: child,
          ),
          child: Semantics(
            selected: on,
            inMutuallyExclusiveGroup: true,
            hint: semanticHint,
            child: ExcludeSemantics(child: face),
          ),
        ),
      );
    }

    return AuraPart.around(
      id: 'meridiem-pair',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                border: Border.all(
                  color: live ? colors.hairlines.lineStrong : colors.hairlines.line,
                  width: _frameEdge,
                ),
                borderRadius: BorderRadius.circular(frameRadius),
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: Padding(
        padding: const EdgeInsets.all(_framePad),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[half(AuraMeridiem.am), SizedBox(width: gap), half(AuraMeridiem.pm)],
        ),
      ),
    );
  }
}
