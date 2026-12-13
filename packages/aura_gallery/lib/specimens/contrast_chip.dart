import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The contrast chip's colours on the kind of chip that uses them: a floating button, and a time
/// clock chip whose dot shows where someone is in their day. The gallery's ground makes the
/// point: the chip is dark on a light page and light on a dark one.
final Specimen specimen = Specimen(
  id: 'contrast-chip',
  variants: const <String>['action', 'working', 'on-break', 'idle'],
  captions: const <String, String>{
    'action': 'One action that floats over the page.',
    'working': 'While someone is at work.',
    'on-break': 'During a meal or a break.',
    'idle': 'Before work starts and after it ends.',
  },
  // The gallery centres the chip and hands it loose constraints, so it keeps its natural size.
  builder: (BuildContext context, SpecimenArgs args) => _Chip(variant: args.variant),
);

/// A pill in the chip's fill: a leading glyph or status dot, then a label in the chip's ink. Its
/// size is the floating button's (fab.md): 56 tall, 16 to each side of a 24 px leading box.
class _Chip extends StatelessWidget {
  const _Chip({required this.variant});

  final String variant;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraContrastChip chip = auraContrastChip(aura);
    final (Color? dot, String label) = switch (variant) {
      'working' => (chip.positive, 'Working 2:14:05'),
      'on-break' => (chip.warning, 'On break 0:12:40'),
      'idle' => (chip.muted, 'Clocked out'),
      _ => (null, 'Clock in'),
    };
    final double lead = aura.spacing.s6;
    return DecoratedBox(
      decoration: BoxDecoration(color: chip.fill, borderRadius: BorderRadius.circular(aura.radii.pill)),
      child: Padding(
        padding: EdgeInsetsDirectional.all(aura.spacing.s4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: aura.spacing.s2,
          children: <Widget>[
            if (dot == null)
              AuraIcon(name: AuraIconName.clock, size: lead, color: chip.ink)
            else
              SizedBox.square(
                dimension: lead,
                child: Center(
                  child: DecoratedBox(
                    decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
                    child: SizedBox.square(dimension: aura.spacing.s3),
                  ),
                ),
              ),
            Text(label, style: aura.typography.tabular(aura.typography.label(color: chip.ink))),
          ],
        ),
      ),
    );
  }
}
