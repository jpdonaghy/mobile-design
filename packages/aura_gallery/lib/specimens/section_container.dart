import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The container with a body of plain content, with rows, and with a footer slot.
final Specimen specimen = Specimen(
  id: 'section-container',
  variants: const <String>['content', 'rows', 'with-footer'],
  captions: const <String, String>{
    'content': 'A module read as one piece.',
    'rows': 'For rows that bring their own padding.',
    'with-footer': 'One local action sits below a rule.',
  },
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'surface', label: 'Surface'),
    (id: 'body', label: 'Body'),
    (id: 'divider', label: 'Divider'),
    (id: 'footer', label: 'Footer'),
  ],
  measures: <SpecimenMeasure>[
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'surface',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
    const SpecimenMeasure.inset(
      id: 'body-padding',
      label: 'Body padding',
      part: 'body',
      within: 'surface',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.gap(
      id: 'rule-gap',
      label: 'Body to rule',
      from: 'body',
      to: 'divider',
      axis: Axis.vertical,
      token: 'spacing.sectionFooterBeforeRule',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 360,
    child: switch (args.variant) {
      'rows' => AuraSectionContainer(variant: AuraSectionContainerVariant.rows, child: _rows(context)),
      'with-footer' => AuraSectionContainer(footer: _footer(context), child: _text(context)),
      _ => AuraSectionContainer(child: _text(context)),
    },
  ),
);

Widget _text(BuildContext context) => Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.start,
  children: const <Widget>[Text('Spending this month'), Text('Groceries, rent and travel in one place.')],
);

Widget _rows(BuildContext context) => Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: <Widget>[
    for (final String row in const <String>['Groceries', 'Rent', 'Travel'])
      Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Text(row)),
  ],
);

// The footer widget is built by another component; until it exists a plain row stands in.
Widget _footer(BuildContext context) =>
    const SizedBox(height: 48, child: Center(child: Text('Download statement')));
