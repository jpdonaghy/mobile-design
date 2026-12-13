import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The icon set: one row per size the components use, outline beside solid, the directional
/// glyphs (flip the page's direction to see them turn) and every name at once.
final Specimen specimen = Specimen(
  id: 'icon',
  variants: const <String>[
    'size-22',
    'size-24',
    'size-20',
    'size-16',
    'size-14',
    'filled',
    'mirrored',
    'all',
  ],
  builder: (BuildContext context, SpecimenArgs args) => IconSpecimen(variant: args.variant),
);

/// The few the size rows repeat: varied silhouettes, from a thin chevron to a dense calendar.
const List<AuraIconName> _sampler = <AuraIconName>[
  AuraIconName.home,
  AuraIconName.search,
  AuraIconName.bell,
  AuraIconName.calendar,
  AuraIconName.spark,
  AuraIconName.chevron,
];

/// Names with a solid form, for the `filled` pairs.
const List<AuraIconName> _pairs = <AuraIconName>[
  AuraIconName.home,
  AuraIconName.chat,
  AuraIconName.bell,
  AuraIconName.me,
  AuraIconName.heart,
  AuraIconName.settings,
];

/// Every name the table marks as mirroring in right-to-left.
const List<AuraIconName> _directional = <AuraIconName>[
  AuraIconName.chevron,
  AuraIconName.chevronLeft,
  AuraIconName.arrowRight,
  AuraIconName.externalLink,
  AuraIconName.send,
  AuraIconName.help,
  AuraIconName.questionMark,
  AuraIconName.eventNote,
  AuraIconName.timesheet,
  AuraIconName.lineChart,
  AuraIconName.lineChartRounded,
  AuraIconName.trendingUp,
  AuraIconName.assignment,
  AuraIconName.dvr,
];

class IconSpecimen extends StatelessWidget {
  const IconSpecimen({super.key, required this.variant});

  final String variant;

  @override
  Widget build(BuildContext context) {
    final AuraSpacing spacing = context.aura.spacing;
    final double gap = spacing.s3;

    Widget row(List<Widget> children) => Wrap(spacing: gap, runSpacing: gap, children: children);

    switch (variant) {
      case 'filled':
        return Wrap(
          spacing: spacing.s6,
          runSpacing: gap,
          children: <Widget>[
            for (final AuraIconName name in _pairs)
              Row(
                mainAxisSize: MainAxisSize.min,
                spacing: spacing.s2,
                children: <Widget>[
                  AuraIcon(name: name),
                  AuraIcon(name: name, filled: true),
                ],
              ),
          ],
        );
      case 'mirrored':
        return row(<Widget>[for (final AuraIconName name in _directional) AuraIcon(name: name)]);
      case 'all':
        const List<AuraIconName> names = AuraIconName.values;
        final int columns = _columnsFor(names.length);
        // A view too narrow for the block shrinks it rather than breaking the grid.
        return FittedBox(
          fit: BoxFit.scaleDown,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: gap,
            children: <Widget>[
              for (int start = 0; start < names.length; start += columns)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  spacing: gap,
                  children: <Widget>[
                    for (final AuraIconName name in names.skip(start).take(columns)) AuraIcon(name: name),
                  ],
                ),
            ],
          ),
        );
      default:
        final double size = double.parse(variant.replaceFirst('size-', ''));
        return row(<Widget>[for (final AuraIconName name in _sampler) AuraIcon(name: name, size: size)]);
    }
  }
}

/// A column count from 12 to 20 that fills every row, else 16.
int _columnsFor(int count) {
  for (int columns = 20; columns >= 12; columns--) {
    if (count % columns == 0) return columns;
  }
  return 16;
}
