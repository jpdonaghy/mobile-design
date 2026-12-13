import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The focus ring on the shapes it follows, held focused so it shows without a keyboard. Each
/// control is real: Tab reaches it, Enter and Space activate it. `data-state="disabled"` shows
/// the control out of the focus order, with no ring.
final Specimen specimen = Specimen(
  id: 'focus-and-keyboard',
  variants: const <String>['rounded', 'pill', 'circle', 'destructive', 'row'],
  builder: (BuildContext context, SpecimenArgs args) {
    final AuraShownState? outer = AuraShownState.maybeOf(context);
    final bool disabled = args.state == 'disabled';
    return AuraShownState(
      focused: true,
      pressed: outer?.pressed ?? false,
      hovered: outer?.hovered ?? false,
      child: args.variant == 'row'
          ? _Rows(disabled: disabled)
          : _Control(variant: args.variant, disabled: disabled),
    );
  },
);

/// The widest a phone shows the rows.
const double _phoneWidth = 390;

/// A row rings its box, not itself: full width, then the same row inside a card's padding.
class _Rows extends StatelessWidget {
  const _Rows({required this.disabled});

  final bool disabled;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: _phoneWidth),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s6,
        children: <Widget>[
          ColoredBox(
            color: aura.colors.surfaces.surface,
            child: _Row(disabled: disabled, contained: false),
          ),
          AuraCard(child: _Row(disabled: disabled, contained: true)),
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.disabled, required this.contained});

  final bool disabled;

  /// Inside a card, whose padding the row stands in.
  final bool contained;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = disabled ? aura.colors.ink.quaternary : aura.colors.ink.primary;
    return AuraPressable(
      onTap: disabled ? null : () {},
      treatment: AuraPressTreatment.tint,
      // The row is full height and full width: it clears every floor.
      enforceMinTapTarget: false,
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
          AuraRowFocus(visible: focusVisible, contained: contained, child: child),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: aura.spacing.rowH),
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: contained ? 0 : aura.spacing.padScreen),
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            heightFactor: 1,
            child: Text('Time off', style: aura.typography.body(color: ink)),
          ),
        ),
      ),
    );
  }
}

class _Control extends StatelessWidget {
  const _Control({required this.variant, required this.disabled});

  final String variant;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final bool destructive = variant == 'destructive';
    final bool circle = variant == 'circle';
    final BorderRadius corners = BorderRadius.circular(
      variant == 'pill' || circle ? aura.radii.pill : aura.radii.md,
    );
    final VoidCallback? onPressed = disabled ? null : () {};

    final Color fill = disabled
        ? colors.surfaces.surface2
        : destructive
        ? colors.priority.criticalFill
        : colors.surfaces.surface;
    final Color ink = disabled
        ? colors.ink.quaternary
        : destructive
        ? colors.priority.criticalInk
        : colors.ink.primary;
    final Border? border = disabled
        ? Border.all(color: colors.hairlines.line)
        : destructive
        ? null
        : Border.all(color: colors.hairlines.lineStrong);

    final String label = switch (variant) {
      'pill' => 'Filters',
      'circle' => '+',
      'destructive' => 'Delete draft',
      _ => 'Continue',
    };
    final Widget content = circle
        ? SizedBox.square(
            dimension: aura.affordance.standardTapTarget,
            // A glyph standing in for an icon: icons do not grow with the text scale.
            child: Center(
              child: Text(
                label,
                textScaler: TextScaler.noScaling,
                style: aura.typography.title(color: ink),
              ),
            ),
          )
        : Padding(
            padding: EdgeInsets.symmetric(horizontal: aura.spacing.s5, vertical: aura.spacing.s3),
            child: Text(label, style: aura.typography.label(color: ink)),
          );

    return AuraPressable(
      focusable: false,
      onTap: onPressed,
      borderRadius: corners,
      contentColor: ink,
      semanticLabel: circle ? 'Add' : null,
      excludeChildSemantics: circle,
      child: AuraFocusable(
        onActivate: onPressed,
        builder: (BuildContext context, bool focusVisible) => AuraFocusRing(
          visible: focusVisible,
          borderRadius: corners,
          destructive: destructive,
          child: DecoratedBox(
            decoration: BoxDecoration(color: fill, borderRadius: corners, border: border),
            child: content,
          ),
        ),
      ),
    );
  }
}
