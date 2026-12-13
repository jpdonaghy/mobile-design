import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The three press treatments, each on a plain shape, plus the full-bleed tint a list row takes.
/// `data-state="hovered"` holds each in its hover tint, as a mouse over it would;
/// `data-state="disabled"` shows each shape inert, in the outlined disabled look.
final Specimen specimen = Specimen(
  id: 'pressable',
  variants: const <String>['tint', 'darken', 'compress', 'tint-row'],
  builder: (BuildContext context, SpecimenArgs args) {
    final Widget shape = _Treatment(variant: args.variant, disabled: args.state == 'disabled');
    if (args.state != 'hovered') return shape;
    final AuraShownState? outer = AuraShownState.maybeOf(context);
    return AuraShownState(
      hovered: true,
      pressed: outer?.pressed ?? false,
      focused: outer?.focused ?? false,
      child: shape,
    );
  },
);

/// The row's width: a phone's, since a row runs edge to edge.
const double _rowWidth = 360;

class _Treatment extends StatelessWidget {
  const _Treatment({required this.variant, required this.disabled});

  final String variant;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final VoidCallback? onTap = disabled ? null : () {};
    final Color ink = disabled ? colors.ink.quaternary : colors.ink.primary;
    final BorderRadius md = BorderRadius.circular(aura.radii.md);
    final EdgeInsetsGeometry pad = EdgeInsets.symmetric(
      horizontal: aura.spacing.s5,
      vertical: aura.spacing.s3,
    );
    final Border? disabledBorder = disabled ? Border.all(color: colors.hairlines.line) : null;

    switch (variant) {
      case 'darken':
        return AuraPressable(
          onTap: onTap,
          treatment: AuraPressTreatment.darken,
          borderRadius: md,
          contentColor: colors.brand.ink,
          fillColor: disabled ? colors.surfaces.surface2 : null,
          child: DecoratedBox(
            decoration: BoxDecoration(borderRadius: md, border: disabledBorder),
            child: Padding(
              padding: pad,
              child: Text(
                'Save changes',
                style: aura.typography.label(color: disabled ? ink : colors.brand.ink),
              ),
            ),
          ),
        );
      case 'compress':
        return AuraPressable(
          onTap: onTap,
          treatment: AuraPressTreatment.compress,
          borderRadius: BorderRadius.circular(aura.radii.pill),
          semanticLabel: 'Add',
          excludeChildSemantics: true,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: colors.surfaces.surface2,
              shape: BoxShape.circle,
              border: disabledBorder,
            ),
            child: SizedBox.square(
              dimension: aura.spacing.s8,
              // A glyph standing in for an icon: icons do not grow with the text scale.
              child: Center(
                child: Text(
                  '+',
                  textScaler: TextScaler.noScaling,
                  style: aura.typography.title(color: ink),
                ),
              ),
            ),
          ),
        );
      case 'tint-row':
        return AuraPressable(
          onTap: onTap,
          enforceMinTapTarget: false,
          child: ColoredBox(
            color: disabled ? colors.surfaces.surface2 : colors.surfaces.surface,
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: aura.spacing.rowH),
              child: SizedBox(
                width: _rowWidth,
                child: Padding(
                  padding: EdgeInsetsDirectional.symmetric(
                    horizontal: aura.spacing.padScreen,
                    vertical: aura.spacing.s3,
                  ),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Text('Notifications', style: aura.typography.body(color: ink)),
                      ),
                      SizedBox(width: aura.spacing.s3),
                      Text(
                        'Daily',
                        style: aura.typography.body(color: disabled ? ink : colors.ink.secondary),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      default:
        return AuraPressable(
          onTap: onTap,
          borderRadius: md,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: disabled ? colors.surfaces.surface2 : colors.surfaces.surface,
              borderRadius: md,
              border: disabledBorder ?? Border.all(color: colors.hairlines.lineStrong),
            ),
            child: Padding(
              padding: pad,
              child: Text('Show details', style: aura.typography.label(color: ink)),
            ),
          ),
        );
    }
  }
}
