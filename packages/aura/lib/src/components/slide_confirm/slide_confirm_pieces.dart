// The slide confirm's colours and its pieces: the warning strip, the label, the thumb and the
// record caption (slide-confirm.md, Anatomy). The track and the travel live in slide_confirm.dart.
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../spinner/spinner.dart';
import '../value_primitives/value_primitives.dart';

/// Snap back, settle at the end, colour and tone change, label and caption swap, check pop
/// (slide-confirm.md, Motion). No motion token holds 240 ms.
const Duration slideConfirmSettle = Duration(milliseconds: 240);

/// Track border and warning border (slide-confirm.md, Anatomy 2; Sizes / Dimensions: Warning).
const double _border = 1;

/// The track's border width, for the glass form's painted border.
const double slideConfirmBorderWidth = _border;

/// The brand track's border is `brand.primary` at this alpha (Variants).
const double _brandBorderAlpha = 0.22;

/// The danger and success tracks' border is the status colour at this alpha (Variants).
const double _statusBorderAlpha = 0.3;

/// The warning's border is `warning.color` at this alpha (Sizes / Dimensions: Warning).
const double _warningBorderAlpha = 0.25;

/// The thumb's coloured shadow: the tone colour at 40%, offset (0, 3), blur 10 (Variants).
const double _shadowAlpha = 0.4;
const Offset _shadowOffset = Offset(0, 3);
const double _shadowBlur = 10;

/// The chevron and the check (Sizes / Dimensions: Glyph).
const double _glyph = 22;

/// The processing spinner's stroke; its size is `s5` (Sizes / Dimensions).
const double _spinnerStroke = 2;

/// The check pops from 0.6 to 1.15 over the first 60% of its time, then settles to 1 (Motion).
const double _popFrom = 0.6, _popPeak = 1.15, _popRise = 60, _popFall = 40;

/// The label's size: the `body` size step 15, not a role (Sizes / Dimensions; Reconciliation
/// notes).
const double _labelSize = 15;

/// Line height of the label, the caption and the warning: the `snug` line-height primitive
/// (typography.md, Size ladder and line-height primitives), not generated as a token.
const double _snug = 1.2;

/// The warning's padding above and below its text; its sides are `s3` (Sizes / Dimensions).
const double _warningPadY = 9;

/// The warning's clock icon (Sizes / Dimensions: Warning).
const double _warningIcon = 20;

/// What the thumb holds.
enum SlideConfirmGlyph { chevron, spinner, check }

/// The colours of the track, the thumb and the label in one state (slide-confirm.md, Variants;
/// States: Disabled).
@immutable
class SlideConfirmLook {
  const SlideConfirmLook({
    required this.track,
    required this.border,
    required this.thumb,
    required this.glyph,
    required this.shadow,
    required this.label,
  });

  factory SlideConfirmLook.resolve(
    AuraColors colors, {
    required bool danger,
    required bool success,
    required bool unavailable,
  }) {
    final Color tone = danger ? colors.negative.color : colors.brand.primary;
    if (unavailable) {
      // Outlined and flat: a control that cannot be used does not lift.
      return SlideConfirmLook(
        track: colors.surfaces.surface2,
        border: colors.hairlines.line,
        thumb: colors.ink.quaternary,
        glyph: colors.surfaces.paper,
        shadow: tone.withValues(alpha: 0),
        label: colors.ink.quaternary,
      );
    }
    // The shadow keeps the tone colour in every phase, success included.
    final Color shadow = _fade(tone, _shadowAlpha);
    final Color label = danger ? colors.negative.color : colors.brand.press;
    if (success) {
      return SlideConfirmLook(
        track: colors.positive.soft,
        border: _fade(colors.positive.color, _statusBorderAlpha),
        thumb: colors.positive.color,
        glyph: colors.surfaces.paper,
        shadow: shadow,
        label: label,
      );
    }
    return danger
        ? SlideConfirmLook(
            track: colors.negative.soft,
            border: _fade(colors.negative.color, _statusBorderAlpha),
            thumb: colors.negative.color,
            glyph: colors.surfaces.paper,
            shadow: shadow,
            label: label,
          )
        : SlideConfirmLook(
            track: colors.brand.soft,
            border: _fade(colors.brand.primary, _brandBorderAlpha),
            thumb: colors.brand.primary,
            glyph: colors.brand.ink,
            shadow: shadow,
            label: label,
          );
  }

  final Color track;

  /// The track's 1 px border, its alpha applied.
  final Color border;
  final Color thumb;

  /// The chevron, the spinner and the check.
  final Color glyph;

  /// The thumb's shadow colour, its alpha applied.
  final Color shadow;
  final Color label;

  static Color _fade(Color color, double alpha) => color.withValues(alpha: color.a * alpha);

  static SlideConfirmLook lerp(SlideConfirmLook a, SlideConfirmLook b, double t) => SlideConfirmLook(
    track: Color.lerp(a.track, b.track, t)!,
    border: Color.lerp(a.border, b.border, t)!,
    thumb: Color.lerp(a.thumb, b.thumb, t)!,
    glyph: Color.lerp(a.glyph, b.glyph, t)!,
    shadow: Color.lerp(a.shadow, b.shadow, t)!,
    label: Color.lerp(a.label, b.label, t)!,
  );

  @override
  bool operator ==(Object other) =>
      other is SlideConfirmLook &&
      other.track == track &&
      other.border == border &&
      other.thumb == thumb &&
      other.glyph == glyph &&
      other.shadow == shadow &&
      other.label == label;

  @override
  int get hashCode => Object.hash(track, border, thumb, glyph, shadow, label);
}

class SlideConfirmLookTween extends Tween<SlideConfirmLook> {
  SlideConfirmLookTween({super.end});

  @override
  SlideConfirmLook lerp(double t) => SlideConfirmLook.lerp(begin!, end!, t);
}

/// The track's border, drawn over what the track holds so the thumb's shadow never covers it.
BoxDecoration slideConfirmBorder(Color color, BorderRadius corners) => BoxDecoration(
  border: Border.all(color: color, width: _border),
  borderRadius: corners,
);

/// The thumb's coloured shadow in [color] (Variants: Thumb shadow).
BoxShadow slideConfirmThumbShadow(Color color) =>
    BoxShadow(color: color, offset: _shadowOffset, blurRadius: _shadowBlur);

/// The label's type in [color] (Sizes / Dimensions: Label type).
TextStyle slideConfirmLabelStyle(AuraThemeData aura, Color color) => aura.typography.label.copyWith(
  fontSize: _labelSize,
  height: _snug,
  fontWeight: aura.typography.family.weights['bold'],
  color: color,
);

/// The advisory strip above the track (slide-confirm.md, Anatomy 1; Sizes / Dimensions: Warning).
class SlideConfirmWarning extends StatelessWidget {
  const SlideConfirmWarning({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = aura.colors.warning.color;
    final TextStyle style = aura.typography.legal.copyWith(
      height: _snug,
      fontWeight: aura.typography.family.weights['bold'],
      color: ink,
    );
    return AuraPart(
      id: 'warning',
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: aura.colors.warning.soft,
          border: Border.all(color: SlideConfirmLook._fade(ink, _warningBorderAlpha), width: _border),
          borderRadius: BorderRadius.circular(aura.radii.md),
        ),
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.s3, vertical: _warningPadY),
          child: Row(
            children: <Widget>[
              AuraIcon(name: AuraIconName.clock, size: _warningIcon, color: ink),
              SizedBox(width: aura.spacing.s2),
              Expanded(child: Text(text, style: style)),
            ],
          ),
        ),
      ),
    );
  }
}

/// The prompt in the track: one line, centred, fading with the thumb's travel and cross-fading
/// when its text changes (slide-confirm.md, Anatomy 3; Motion).
class SlideConfirmLabel extends StatelessWidget {
  const SlideConfirmLabel({super.key, required this.text, required this.color, required this.opacity});

  final String text;
  final Color color;
  final double opacity;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final TextStyle style = slideConfirmLabelStyle(aura, color);
    return AnimatedOpacity(
      opacity: opacity,
      duration: still ? Duration.zero : aura.affordance.durFast,
      child: AnimatedSwitcher(
        duration: still ? Duration.zero : slideConfirmSettle,
        layoutBuilder: (Widget? current, List<Widget> previous) =>
            Stack(alignment: Alignment.center, children: <Widget>[...previous, ?current]),
        child: Text(
          text,
          key: ValueKey<String>(text),
          style: style,
          textAlign: TextAlign.center,
          maxLines: 1,
          softWrap: false,
          overflow: TextOverflow.ellipsis,
        ),
      ),
    );
  }
}

/// The draggable circle: its fill and coloured shadow, and the chevron, spinner or check it
/// holds (slide-confirm.md, Anatomy 4). It fills the box its parent gives it.
class SlideConfirmThumb extends StatelessWidget {
  const SlideConfirmThumb({super.key, required this.look, required this.glyph});

  final SlideConfirmLook look;
  final SlideConfirmGlyph glyph;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final Curve ease = aura.affordance.easeOut;
    final Animatable<double> pop = TweenSequence<double>(<TweenSequenceItem<double>>[
      TweenSequenceItem<double>(
        tween: Tween<double>(begin: _popFrom, end: _popPeak).chain(CurveTween(curve: ease)),
        weight: _popRise,
      ),
      TweenSequenceItem<double>(
        tween: Tween<double>(begin: _popPeak, end: 1).chain(CurveTween(curve: ease)),
        weight: _popFall,
      ),
    ]);

    return AuraPart.around(
      id: 'thumb',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                color: look.thumb,
                shape: BoxShape.circle,
                boxShadow: <BoxShadow>[slideConfirmThumbShadow(look.shadow)],
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: SizedBox.expand(
        child: Center(
          child: AnimatedSwitcher(
            duration: still ? Duration.zero : slideConfirmSettle,
            transitionBuilder: (Widget child, Animation<double> t) {
              final bool check = child.key == const ValueKey<SlideConfirmGlyph>(SlideConfirmGlyph.check);
              if (!check) return FadeTransition(opacity: t, child: child);
              // The check pops on its way in only; leaving, it just fades.
              return FadeTransition(
                opacity: t,
                child: AnimatedBuilder(
                  animation: t,
                  child: child,
                  builder: (BuildContext context, Widget? child) => Transform.scale(
                    scale: t.status == AnimationStatus.reverse ? 1 : pop.transform(t.value),
                    child: child,
                  ),
                ),
              );
            },
            child: switch (glyph) {
              SlideConfirmGlyph.spinner => AuraPart(
                key: const ValueKey<SlideConfirmGlyph>(SlideConfirmGlyph.spinner),
                id: 'spinner',
                child: AuraSpinner(size: aura.spacing.s5, stroke: _spinnerStroke, color: look.glyph),
              ),
              SlideConfirmGlyph.check => AuraPart(
                key: const ValueKey<SlideConfirmGlyph>(SlideConfirmGlyph.check),
                id: 'glyph',
                child: AuraIcon(name: AuraIconName.check, size: _glyph, color: look.glyph),
              ),
              SlideConfirmGlyph.chevron => AuraPart(
                key: const ValueKey<SlideConfirmGlyph>(SlideConfirmGlyph.chevron),
                id: 'glyph',
                // Points the way the thumb travels; it mirrors in right to left.
                child: AuraIcon(name: AuraIconName.chevron, size: _glyph, color: look.glyph),
              ),
            },
          ),
        ),
      ),
    );
  }
}

/// The receipt line under the track, cross-fading in place when it changes (slide-confirm.md,
/// Anatomy 5; Motion).
class SlideConfirmCaption extends StatelessWidget {
  const SlideConfirmCaption({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    // `metadata` is tabular; tabularSpan keeps that to the digits.
    final TextStyle style = aura.typography.metadata.copyWith(
      height: _snug,
      fontWeight: aura.typography.family.weights['semibold'],
      color: aura.colors.ink.secondary,
    );
    return AuraPart(
      id: 'record-caption',
      child: AnimatedSwitcher(
        duration: still ? Duration.zero : slideConfirmSettle,
        switchInCurve: aura.motion.easeOut,
        // The outgoing line runs the curve backwards; flipped, it leaves on `easeOut` too.
        switchOutCurve: aura.motion.easeOut.flipped,
        layoutBuilder: (Widget? current, List<Widget> previous) =>
            Stack(alignment: Alignment.center, children: <Widget>[...previous, ?current]),
        child: Text.rich(
          aura.typography.tabularSpan(text, style),
          key: ValueKey<String>(text),
          textAlign: TextAlign.center,
        ),
      ),
    );
  }
}
