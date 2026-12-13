import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../glass/glass.dart';
import '../pressable/pressable.dart';
import 'page_indicator_glass.dart';

/// The target's size (page-indicator.md, Variants: density).
enum AuraPageIndicatorDensity {
  /// 48 x 48 targets, a 48 pitch.
  standard,

  /// 44 x 44 targets, a 44 pitch.
  compact,
}

/// A row of dots that shows the current page and lets people jump to any page. The current page
/// is a longer pill; each mark is its own button. The caller owns the pager and updates
/// [currentIndex] on [onSelected] and on swipes.
class AuraPageIndicator extends StatelessWidget {
  const AuraPageIndicator({
    super.key,
    required this.currentIndex,
    required this.itemCount,
    required this.onSelected,
    required this.semanticLabelBuilder,
    this.enabled = true,
    this.density = AuraPageIndicatorDensity.standard,
  });

  /// Zero-based and controlled. Clamped to the marks for display only.
  final int currentIndex;

  /// The number of marks; nothing is drawn for 0.
  final int itemCount;

  /// Gets the source index of the target activated, the current one included.
  final ValueChanged<int> onSelected;

  /// The spoken name of a target; the index is zero-based, so add one for people.
  final String Function(int index, int itemCount) semanticLabelBuilder;

  /// False disables every target without dimming it.
  final bool enabled;

  final AuraPageIndicatorDensity density;

  @override
  Widget build(BuildContext context) {
    if (itemCount <= 0) return const SizedBox.shrink();
    final int current = currentIndex.clamp(0, itemCount - 1);
    if (AuraGlass.of(context).lenses) {
      final aura = context.aura;
      final double height = density == AuraPageIndicatorDensity.standard
          ? aura.affordance.standardTapTarget
          : aura.affordance.touchTarget;
      return AuraPageIndicatorGlassRow(
        current: current,
        itemCount: itemCount,
        slotWidth: math.max(
          height,
          aura.spacing.pageIndicatorActiveMarkWidth + 2 * aura.spacing.pageIndicatorVisualMargin,
        ),
        height: height,
        enabled: enabled,
        onSelected: onSelected,
        labels: <String>[for (int i = 0; i < itemCount; i++) semanticLabelBuilder(i, itemCount)],
      );
    }
    return AuraPart.around(
      id: 'row',
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          for (int i = 0; i < itemCount; i++)
            _Target(
              key: ValueKey<int>(i),
              selected: i == current,
              enabled: enabled,
              density: density,
              label: semanticLabelBuilder(i, itemCount),
              onTap: () => onSelected(i),
            ),
        ],
      ),
    );
  }
}

class _Target extends StatelessWidget {
  const _Target({
    super.key,
    required this.selected,
    required this.enabled,
    required this.density,
    required this.label,
    required this.onTap,
  });

  final bool selected;
  final bool enabled;
  final AuraPageIndicatorDensity density;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final bool standard = density == AuraPageIndicatorDensity.standard;
    final double height = standard ? aura.affordance.standardTapTarget : aura.affordance.touchTarget;
    // The target grows wider only if the current pill and its insets need it.
    final double width = math.max(
      height,
      spacing.pageIndicatorActiveMarkWidth + 2 * spacing.pageIndicatorVisualMargin,
    );
    final BorderRadius pill = BorderRadius.circular(aura.radii.pill);
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final Duration duration = reduceMotion ? Duration.zero : aura.motion.durMedium;
    final Curve curve = aura.motion.decelerate;

    return AuraPart.around(
      id: 'target',
      child: AuraPressable(
        onTap: enabled ? onTap : null,
        disabled: !enabled,
        treatment: AuraPressTreatment.tint,
        borderRadius: pill,
        tapTarget: standard ? AuraTapTarget.standard : AuraTapTarget.minimum,
        semanticLabel: label,
        // The mark's own look: a wash and a border on the whole target, not the canonical ring.
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) => Semantics(
          selected: selected,
          // The marks are drawn only; the pressable's node speaks for the target.
          child: ExcludeSemantics(
            child: AuraPart.around(
              id: 'focus-ring',
              builder: (BuildContext context, bool drawn, Widget child) => AnimatedContainer(
                width: width,
                height: height,
                duration: duration,
                curve: curve,
                decoration: BoxDecoration(
                  color: drawn && focusVisible ? aura.colors.brand.soft : null,
                  border: drawn && focusVisible
                      ? Border.all(color: aura.colors.brand.primary, width: spacing.s1 / 2)
                      : Border.all(width: spacing.s1 / 2, color: const Color(0x00000000)),
                  borderRadius: pill,
                ),
                child: child,
              ),
              child: child,
            ),
          ),
        ),
        child: Center(
          child: AuraPart(
            id: 'mark',
            child: AnimatedContainer(
              width: selected ? spacing.pageIndicatorActiveMarkWidth : spacing.pageIndicatorMarkExtent,
              height: spacing.pageIndicatorMarkExtent,
              duration: duration,
              curve: curve,
              decoration: BoxDecoration(
                color: selected ? aura.colors.brand.primary : aura.colors.hairlines.lineControl,
                borderRadius: pill,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
