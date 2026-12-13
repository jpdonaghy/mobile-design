// AuraSelectionMark: the box that holds a check and the circle that holds a dot
// (specs/components/00-primitives/selection-mark.md). Every checkbox and radio draws this one.
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';

/// What a box shows (selection-mark.md, API).
enum AuraSelectionMarkValue {
  /// Empty.
  off,

  /// A check.
  on,

  /// A dash: some of a set are picked (a Select all).
  mixed,
}

/// The box that holds a check and the circle that holds a dot. They say a row is picked.
///
/// Display only: it never takes a tap or focus, and screen readers do not see it. The row it
/// stands in does all three, and says checked, mixed or selected. It is its side by its side at
/// every text size.
class AuraSelectionMark extends StatelessWidget {
  /// The box: empty, a check, or a dash.
  const AuraSelectionMark.box({
    super.key,
    required this.value,
    this.enabled = true,
    this.error = false,
    this.part = 'indicator',
    this.glyphPart,
  }) : _radio = false;

  /// The circle: empty, or the dot.
  const AuraSelectionMark.radio({
    super.key,
    required bool selected,
    this.enabled = true,
    this.error = false,
    this.part = 'indicator',
  }) : value = selected ? AuraSelectionMarkValue.on : AuraSelectionMarkValue.off,
       glyphPart = null,
       _radio = true;

  /// What it shows. A circle is only ever off or on.
  final AuraSelectionMarkValue value;

  /// False draws the disabled look.
  final bool enabled;

  /// The empty mark's edge in the error colour; a mark that is on ignores it.
  final bool error;

  /// The name the outline reports as; null names nothing.
  final String? part;

  /// The name the box's glyph (its check or its dash) reports as; null names nothing.
  final String? glyphPart;

  final bool _radio;

  /// The mark's side, `s5 + s1/2`, for a row that lays out round it (selection-mark.md,
  /// Dimensions).
  static double sideOf(AuraThemeData aura) => aura.spacing.s5 + aura.spacing.s1 / 2;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final Duration base = still ? Duration.zero : aura.motion.durBase;
    final bool on = value != AuraSelectionMarkValue.off;

    // selection-mark.md, States: disabled before error, and on before both.
    final Color strong = enabled ? colors.selection.indicator : colors.ink.quaternary;
    final Color edge = on
        ? strong
        : !enabled
        ? colors.hairlines.line
        : error
        ? colors.negative.color
        : colors.hairlines.lineControl;
    // The empty box's fill is the strong colour made clear, so a fill fades in without a grey.
    final Color fill = on ? strong : strong.withValues(alpha: 0);

    final Widget glyph = _radio
        ? _Dot(selected: on, color: strong, duration: base)
        : _BoxGlyph(value: value, part: glyphPart, still: still);

    Widget outline(BuildContext context, bool drawn, Widget child) => AnimatedContainer(
      duration: base,
      curve: aura.motion.standard,
      width: sideOf(aura),
      height: sideOf(aura),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        // The circle has no fill in any state.
        color: _radio || !drawn ? null : fill,
        shape: _radio ? BoxShape.circle : BoxShape.rectangle,
        borderRadius: _radio ? null : BorderRadius.circular(aura.radii.xs),
        border: Border.all(color: drawn ? edge : edge.withValues(alpha: 0), width: spacing.s1 / 2),
      ),
      child: child,
    );

    final String? part = this.part;
    return ExcludeSemantics(
      child: part == null
          ? outline(context, true, glyph)
          : AuraPart.around(id: part, builder: outline, child: glyph),
    );
  }
}

/// The check and the dash, cross-fading in place (selection-mark.md, Motion).
class _BoxGlyph extends StatelessWidget {
  const _BoxGlyph({required this.value, required this.part, required this.still});

  final AuraSelectionMarkValue value;
  final String? part;
  final bool still;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final spacing = aura.spacing;
    final Color ink = aura.colors.selection.onIndicator;
    final Duration fast = still ? Duration.zero : aura.motion.durFast;
    final String? part = this.part;

    Widget named(Widget child) => part == null ? child : AuraPart(id: part, child: child);

    return Stack(
      alignment: Alignment.center,
      children: <Widget>[
        AnimatedOpacity(
          opacity: value == AuraSelectionMarkValue.on ? 1 : 0,
          duration: fast,
          child: named(AuraIcon(name: AuraIconName.check, size: spacing.s3, color: ink)),
        ),
        AnimatedOpacity(
          opacity: value == AuraSelectionMarkValue.mixed ? 1 : 0,
          duration: fast,
          child: named(
            SizedBox(
              width: spacing.s2 + spacing.s1 / 2,
              height: spacing.s1 / 2,
              child: ColoredBox(color: ink),
            ),
          ),
        ),
      ],
    );
  }
}

/// The circle's dot: it grows from nothing to `s3` and back (selection-mark.md, Motion).
class _Dot extends StatelessWidget {
  const _Dot({required this.selected, required this.color, required this.duration});

  final bool selected;
  final Color color;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final double side = selected ? context.aura.spacing.s3 : 0;
    return AnimatedContainer(
      duration: duration,
      curve: Curves.linear,
      width: side,
      height: side,
      decoration: BoxDecoration(shape: BoxShape.circle, color: color),
    );
  }
}
