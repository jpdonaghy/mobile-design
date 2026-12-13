import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../spinner/spinner.dart';
import '../part/part.dart';

/// The track's outline (switch.md, Sizes / Dimensions: `s1/4`).
const double _outlineWidth = 1;

/// The loading spinner's stroke (switch.md, Sizes / Dimensions: `s1/2`).
const double _spinnerStroke = 2;

/// Space between the thumb's edge and the loading spinner (switch.md: `s1`).
const double _indicatorPad = 4;

/// The still dot shown instead of the spinner under reduced motion (switch.md: `s2`).
const double _dot = 8;

/// What the switch's colours are for one state (switch.md, States).
class SwitchLook {
  const SwitchLook({required this.fill, required this.outline, required this.thumb, required this.indicator});

  factory SwitchLook.resolve(AuraThemeData aura, {required bool on, required bool disabled}) {
    final colors = aura.colors;
    if (disabled) {
      return SwitchLook(
        fill: colors.surfaces.surface2,
        outline: colors.hairlines.line,
        thumb: colors.ink.quaternary,
        indicator: colors.ink.quaternary,
      );
    }
    return on
        ? SwitchLook(
            fill: colors.wayfinding.active,
            outline: colors.wayfinding.active,
            thumb: colors.wayfinding.onActive,
            indicator: colors.wayfinding.active,
          )
        : SwitchLook(
            fill: colors.surfaces.surface2,
            outline: colors.hairlines.lineControl,
            thumb: colors.surfaces.surface,
            indicator: colors.ink.primary,
          );
  }

  final Color fill;
  final Color outline;
  final Color thumb;

  /// The loading indicator's colour: `wayfinding.active` when on, `ink.primary` when off.
  final Color indicator;
}

/// The switch itself: outline, fill, thumb, and the loading indicator inside the thumb.
class SwitchTrack extends StatelessWidget {
  const SwitchTrack({super.key, required this.value, required this.look, required this.loading});

  final bool value;
  final SwitchLook look;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final Duration duration = still ? Duration.zero : aura.motion.durBase;
    final BorderRadius pill = BorderRadius.circular(aura.radii.pill);
    final double trackW = spacing.switchTrackWidth;
    final double trackH = spacing.switchTrackHeight;
    final double thumb = spacing.switchThumb;
    // The thumb sits `switchInset` from the outer edge; the fill is already inside the outline.
    final double inset = spacing.switchInset - _outlineWidth;
    final double travel = trackW - 2 * spacing.switchInset - thumb;
    final double innerH = trackH - 2 * _outlineWidth;

    final Widget indicator = loading
        ? Center(
            child: AuraPart(
              id: 'loading-indicator',
              child: still
                  ? DecoratedBox(
                      decoration: BoxDecoration(color: look.indicator, shape: BoxShape.circle),
                      child: SizedBox.square(dimension: _dot),
                    )
                  : AuraSpinner(
                      size: thumb - 2 * _indicatorPad,
                      stroke: _spinnerStroke,
                      color: look.indicator,
                    ),
            ),
          )
        : const SizedBox.shrink();

    return AuraPart.around(
      id: 'switch',
      builder: (BuildContext context, bool drawn, Widget child) => SizedBox(
        width: trackW,
        height: trackH,
        child: child,
      ),
      child: AuraPart.around(
        id: 'track-outline',
        builder: (BuildContext context, bool drawn, Widget child) => AnimatedContainer(
          duration: duration,
          curve: aura.motion.standard,
          decoration: BoxDecoration(
            borderRadius: pill,
            border: Border.all(color: drawn ? look.outline : const Color(0x00000000), width: _outlineWidth),
          ),
          child: child,
        ),
        child: AuraPart.around(
          id: 'track-fill',
          builder: (BuildContext context, bool drawn, Widget child) => AnimatedContainer(
            duration: duration,
            curve: aura.motion.standard,
            decoration: BoxDecoration(color: drawn ? look.fill : null, borderRadius: pill),
            child: child,
          ),
          child: Stack(
            clipBehavior: Clip.none,
            children: <Widget>[
              AnimatedPositionedDirectional(
                duration: duration,
                curve: aura.motion.decelerate,
                start: inset + (value ? travel : 0),
                top: (innerH - thumb) / 2,
                width: thumb,
                height: thumb,
                child: AuraPart.around(
                  id: 'thumb',
                  builder: (BuildContext context, bool drawn, Widget child) => AnimatedContainer(
                    duration: duration,
                    curve: aura.motion.standard,
                    decoration: BoxDecoration(color: drawn ? look.thumb : null, shape: BoxShape.circle),
                    child: child,
                  ),
                  child: indicator,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
