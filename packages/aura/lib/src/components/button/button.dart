import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../spinner/spinner.dart';

/// The small button's visible height (button.md, Sizes / Dimensions: `sm` min height).
const double _smallHeight = 36;

/// The end icon, the icon-only glyph and the spinner (button.md, Sizes / Dimensions).
const double _glyph = 18;

/// The spinner's stroke (button.md, Anatomy 4).
const double _spinnerStroke = 2;

/// The container's border, where it has one (button.md, Anatomy 1).
const double _borderWidth = 1;

/// Loading: label, icon and spinner take the label colour at this alpha (button.md, States).
const double _loadingContentAlpha = 0.45;

/// Loading: a filled kind's fill at this alpha (button.md, States).
const double _loadingFillAlpha = 0.6;

/// The icon-only glyph and spinner scale up from this as they fade in (button.md, Motion).
const double _swapScale = 0.97;

/// The four kinds of button (button.md, Variants).
enum AuraButtonVariant {
  /// The main outcome of a page or flow.
  primary,

  /// An action inside an emphasized content module.
  inverse,

  /// A supporting action: an edge and no fill.
  ghost,

  /// The confirming action that deletes, removes or discards.
  destructive,
}

/// The three sizes (button.md, Sizes / Dimensions).
enum AuraButtonSize {
  /// 36 tall, centred in a 48 tap area.
  sm,

  /// `controlH`: 40, 48 or 52 by density.
  md,

  /// 56 tall.
  lg,
}

/// The button people press to do something (button.md).
///
/// Four kinds, three sizes, an optional end icon or a spinner, and a round form that holds one
/// icon ([AuraButton.iconOnly]). Null [onPressed] makes it unavailable; [loading] makes it busy.
/// Either way it keeps its 48 x 48 tap area in layout, takes no press and no focus, and is
/// announced as a disabled button.
class AuraButton extends StatelessWidget {
  const AuraButton({
    super.key,
    required String this.label,
    this.variant = AuraButtonVariant.primary,
    this.size = AuraButtonSize.md,
    this.icon,
    this.full = false,
    this.loading = false,
    this.animateLabelChanges = false,
    this.autofocus = false,
    this.onPressed,
  }) : semanticsLabel = null;

  /// A circle holding one 18 px glyph, with no visible label. [semanticsLabel] is what screen
  /// readers announce.
  const AuraButton.iconOnly({
    super.key,
    required AuraIconName this.icon,
    required String this.semanticsLabel,
    this.variant = AuraButtonVariant.ghost,
    this.size = AuraButtonSize.md,
    this.loading = false,
    this.autofocus = false,
    this.onPressed,
  }) : label = null,
       full = false,
       animateLabelChanges = false;

  /// The action text, drawn as written. Null for an icon-only button.
  final String? label;

  /// An icon-only button's spoken name.
  final String? semanticsLabel;

  final AuraButtonVariant variant;
  final AuraButtonSize size;

  /// The glyph at the label's logical end; the only glyph of an icon-only button.
  final AuraIconName? icon;

  /// Stretches to the parent's width, with `padCard` side padding.
  final bool full;

  /// Shows the spinner and takes no input, with or without [onPressed].
  final bool loading;

  /// Cross-fades a new label in place instead of swapping it.
  final bool animateLabelChanges;

  /// Takes keyboard focus on first build; ignored when unavailable or loading.
  final bool autofocus;

  /// Null: unavailable.
  final VoidCallback? onPressed;

  bool get _iconOnly => label == null;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final VoidCallback? action = loading ? null : onPressed;
    final _Look look = _Look.resolve(
      aura.colors,
      variant,
      unavailable: onPressed == null && !loading,
      loading: loading,
      iconOnly: _iconOnly,
    );
    final double height = switch (size) {
      AuraButtonSize.sm => _smallHeight,
      AuraButtonSize.md => aura.spacing.controlH,
      AuraButtonSize.lg => aura.spacing.s9,
    };
    final bool filled = variant != AuraButtonVariant.ghost;
    final Color? border = look.border;
    final BorderRadius corners = BorderRadius.circular(_iconOnly ? aura.radii.pill : aura.radii.md);

    final Widget shape = _iconOnly
        ? _IconOnlyContainer(look: look, diameter: height, icon: icon!, loading: loading)
        : _LabelledContainer(
            look: look,
            label: label!,
            icon: icon,
            size: size,
            height: height,
            full: full,
            loading: loading,
            // A filled kind's container is the pressable's fill piece; a ghost draws its own.
            ownsContainer: !filled,
            corners: corners,
            animateLabel: animateLabelChanges,
          );

    return AuraPart.around(
      id: 'hit-area',
      child: AuraPressable(
        onTap: action,
        autofocus: autofocus,
        // Unavailable or busy: announced as a button that cannot be used now.
        disabled: action == null,
        treatment: _iconOnly
            ? AuraPressTreatment.compress
            : filled
            ? AuraPressTreatment.darken
            : AuraPressTreatment.tint,
        borderRadius: corners,
        fillColor: !_iconOnly && filled ? look.fill : null,
        pressedFillColor: !_iconOnly && filled ? look.pressedFill : null,
        fillPart: !_iconOnly && filled ? 'container' : null,
        // Only an unavailable filled button has one: its outline, drawn with the fill.
        border: !_iconOnly && filled && border != null
            ? Border.all(color: border, width: _borderWidth)
            : null,
        contentColor: look.ink,
        // Icon-only compresses for every kind, but the filled kinds keep their light tap.
        haptic: _iconOnly && filled ? AuraPressHaptic.light : null,
        semanticLabel: label ?? semanticsLabel,
        // The canonical ring, in `priority.criticalFill` for a destructive action, fading over
        // `durBase`: the pressable cannot know either.
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraFocusRing(
          visible: focusVisible,
          borderRadius: corners,
          destructive: variant == AuraButtonVariant.destructive,
          fade: aura.motion.durBase,
          child: child,
        ),
        // The pressable's node carries the label, so the text inside is not read twice.
        child: ExcludeSemantics(child: shape),
      ),
    );
  }
}

/// The labelled button's content: the label and the end icon or spinner, in the container's
/// padding; a ghost's container (its border and fill) too (button.md, Anatomy 1 to 4; Layout &
/// behaviour).
class _LabelledContainer extends StatelessWidget {
  const _LabelledContainer({
    required this.look,
    required this.label,
    required this.icon,
    required this.size,
    required this.height,
    required this.full,
    required this.loading,
    required this.ownsContainer,
    required this.corners,
    required this.animateLabel,
  });

  final _Look look;
  final String label;
  final AuraIconName? icon;
  final AuraButtonSize size;
  final double height;
  final bool full;
  final bool loading;
  final bool ownsContainer;
  final BorderRadius corners;
  final bool animateLabel;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final bool hasIcon = icon != null;
    final double padX = full
        ? spacing.padCard
        : switch (size) {
            AuraButtonSize.sm => spacing.s3,
            AuraButtonSize.md => spacing.s4,
            AuraButtonSize.lg => spacing.s5,
          };
    final TextStyle role = size == AuraButtonSize.sm ? aura.typography.buttonSmall : aura.typography.label;

    // Loading without an icon: the spinner takes the label's place.
    final Widget? labelPart = loading && !hasIcon
        ? null
        : AuraPart(
            id: 'label',
            child: _Label(
              text: label,
              style: role(color: look.ink),
              align: hasIcon ? TextAlign.start : TextAlign.center,
              animate: animateLabel,
            ),
          );
    final Widget? end = loading
        ? AuraPart(
            id: 'spinner',
            child: AuraSpinner(size: _glyph, stroke: _spinnerStroke, color: look.ink),
          )
        : hasIcon
        ? AuraPart(
            id: 'end-icon',
            child: AuraIcon(name: icon!, size: _glyph, color: look.ink),
          )
        : null;

    final Widget content = ConstrainedBox(
      constraints: BoxConstraints(minHeight: height),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: padX, vertical: spacing.s1),
        child: Row(
          mainAxisSize: full ? MainAxisSize.max : MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            if (labelPart != null)
              // Full with an icon splits the row: the label fills it and the icon sits at the end.
              full && hasIcon ? Expanded(child: labelPart) : Flexible(child: labelPart),
            if (labelPart != null && end != null) SizedBox(width: spacing.s2),
            ?end,
          ],
        ),
      ),
    );
    if (!ownsContainer) return content;
    final Color? fill = look.fill;
    final Color? border = look.border;
    return AuraPart.around(
      id: 'container',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn && (fill != null || border != null)
            ? BoxDecoration(
                color: fill,
                border: border == null ? null : Border.all(color: border, width: _borderWidth),
                borderRadius: corners,
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: content,
    );
  }
}

/// The label: wraps rather than overflows, never truncates, and optionally cross-fades a new
/// text in place (button.md, Layout & behaviour: Label changes).
class _Label extends StatelessWidget {
  const _Label({required this.text, required this.style, required this.align, required this.animate});

  final String text;
  final TextStyle style;
  final TextAlign align;
  final bool animate;

  @override
  Widget build(BuildContext context) {
    final Widget current = Text(text, key: ValueKey<String>(text));
    final motion = context.aura.motion;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    // A fresh text style: nothing from the surroundings (a line limit, an ellipsis) reaches it.
    // A wrapped label is as wide as its longest line, so the icon stays 8 from the text.
    return DefaultTextStyle(
      style: style,
      textAlign: align,
      textWidthBasis: TextWidthBasis.longestLine,
      child: !animate
          ? current
          : AnimatedSwitcher(
              duration: reduceMotion ? Duration.zero : motion.durBase,
              switchInCurve: motion.settle,
              // The outgoing label runs the curve backwards; flipped, it leaves on `accelerate`.
              switchOutCurve: motion.accelerate.flipped,
              layoutBuilder: (Widget? current, List<Widget> previous) => Stack(
                alignment: align == TextAlign.start ? AlignmentDirectional.centerStart : Alignment.center,
                children: <Widget>[...previous, ?current],
              ),
              child: current,
            ),
    );
  }
}

/// The icon-only circle: fill, border and glyph colour ease between states, and the glyph and
/// spinner cross-fade (button.md, Anatomy: Icon-only; Motion).
class _IconOnlyContainer extends StatelessWidget {
  const _IconOnlyContainer({
    required this.look,
    required this.diameter,
    required this.icon,
    required this.loading,
  });

  final _Look look;
  final double diameter;
  final AuraIconName icon;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final motion = context.aura.motion;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final Duration duration = reduceMotion ? Duration.zero : motion.durBase;

    return TweenAnimationBuilder<_Look>(
      tween: _LookTween(end: look),
      duration: duration,
      curve: motion.standard,
      builder: (BuildContext context, _Look shown, Widget? _) {
        final Color? border = shown.border;
        return AuraPart.around(
          id: 'container',
          builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
            decoration: drawn
                ? BoxDecoration(
                    color: shown.fill,
                    border: border == null ? null : Border.all(color: border, width: _borderWidth),
                    shape: BoxShape.circle,
                  )
                : const BoxDecoration(),
            child: child,
          ),
          child: SizedBox.square(
            dimension: diameter,
            child: Center(
              child: AnimatedSwitcher(
                duration: duration,
                switchInCurve: motion.settle,
                // The outgoing glyph runs the curve backwards; flipped, it leaves on `accelerate`.
                switchOutCurve: motion.accelerate.flipped,
                transitionBuilder: (Widget child, Animation<double> t) => FadeTransition(
                  opacity: t,
                  child: ScaleTransition(
                    scale: Tween<double>(begin: _swapScale, end: 1).animate(t),
                    child: child,
                  ),
                ),
                child: loading
                    ? AuraPart(
                        key: const ValueKey<String>('spinner'),
                        id: 'spinner',
                        child: AuraSpinner(size: _glyph, stroke: _spinnerStroke, color: shown.ink),
                      )
                    : AuraPart(
                        key: const ValueKey<String>('icon'),
                        id: 'icon',
                        child: AuraIcon(name: icon, size: _glyph, color: shown.ink),
                      ),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// The colours of one button in one state (button.md, Variants; States).
@immutable
class _Look {
  const _Look({required this.fill, required this.pressedFill, required this.border, required this.ink});

  /// Null: no fill (ghost).
  final Color? fill;
  final Color? pressedFill;

  /// Null: no border.
  final Color? border;

  /// The label, icon and spinner.
  final Color ink;

  static _Look resolve(
    AuraColors colors,
    AuraButtonVariant variant, {
    required bool unavailable,
    required bool loading,
    required bool iconOnly,
  }) {
    if (unavailable) {
      return _Look(
        fill: colors.surfaces.surface2,
        pressedFill: colors.surfaces.surface2,
        border: colors.hairlines.line,
        ink: colors.ink.quaternary,
      );
    }
    final _Look look = switch (variant) {
      AuraButtonVariant.primary => _Look(
        fill: colors.brand.primary,
        pressedFill: colors.brand.press,
        border: null,
        ink: colors.brand.ink,
      ),
      AuraButtonVariant.inverse => _Look(
        fill: colors.ink.primary,
        pressedFill: colors.surfaces.inkFillPress,
        border: null,
        ink: colors.surfaces.paper,
      ),
      AuraButtonVariant.ghost => _Look(
        fill: null,
        pressedFill: null,
        border: colors.hairlines.lineStrong,
        ink: colors.ink.primary,
      ),
      AuraButtonVariant.destructive => _Look(
        fill: colors.priority.criticalFill,
        pressedFill: colors.priority.criticalPress,
        border: null,
        ink: colors.priority.criticalInk,
      ),
    };
    if (!loading) return look;
    // Busy, not unavailable: the kind's colours stay, quieter. The icon-only circle keeps its
    // fill at full strength.
    final Color? fill = iconOnly ? look.fill : _fade(look.fill, _loadingFillAlpha);
    return _Look(
      fill: fill,
      pressedFill: fill,
      border: look.border,
      ink: _fade(look.ink, _loadingContentAlpha)!,
    );
  }

  static Color? _fade(Color? color, double alpha) => color?.withValues(alpha: color.a * alpha);

  static _Look lerp(_Look a, _Look b, double t) => _Look(
    fill: Color.lerp(a.fill, b.fill, t),
    pressedFill: Color.lerp(a.pressedFill, b.pressedFill, t),
    border: Color.lerp(a.border, b.border, t),
    ink: Color.lerp(a.ink, b.ink, t)!,
  );

  @override
  bool operator ==(Object other) =>
      other is _Look &&
      other.fill == fill &&
      other.pressedFill == pressedFill &&
      other.border == border &&
      other.ink == ink;

  @override
  int get hashCode => Object.hash(fill, pressedFill, border, ink);
}

class _LookTween extends Tween<_Look> {
  _LookTween({super.end});

  @override
  _Look lerp(double t) => _Look.lerp(begin!, end!, t);
}
