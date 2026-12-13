import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The group alone: a section header over its content, as a page would stack them.
final Specimen specimen = Specimen(
  id: 'group',
  variants: const <String>['rows', 'card-and-rows', 'two-groups', 'no-heading'],
  captions: const <String, String>{
    'rows': 'A heading sits close to its rows.',
    'card-and-rows': 'Blocks inside a group sit a step apart.',
    'two-groups': 'Each group opens its own section.',
    'no-heading': 'Without a heading, blocks keep the same step.',
  },
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'header', label: 'Header'),
    (id: 'gap', label: 'Gap'),
    (id: 'body-block', label: 'Body block'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(
      id: 'gap-height',
      label: 'Gap',
      part: 'gap',
      token: 'grouped',
      variants: <String>['card-and-rows', 'no-heading'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      SizedBox(width: _width, child: _variant(context, args.variant)),
);

/// A phone's width: rows run edge to edge.
const double _width = 360;

Widget _variant(BuildContext context, String variant) => switch (variant) {
  'card-and-rows' => AuraGroup(
    header: const AuraSectionHeader(label: 'Reminders'),
    children: <Widget>[
      const AuraCard(child: _CardText('Car service', 'Booked for Thursday at 9:00.')),
      _rows(const <(String, String)>[('Call the bank', '11:00'), ('Yoga', '18:00')]),
    ],
  ),
  'two-groups' => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: context.aura.spacing.sectioned,
    children: <Widget>[
      AuraGroup(
        header: const AuraSectionHeader(label: 'Today'),
        children: <Widget>[
          _rows(const <(String, String)>[('Dentist', '9:30'), ('Yoga', '18:00')]),
        ],
      ),
      AuraGroup(
        header: const AuraSectionHeader(label: 'Tomorrow'),
        children: <Widget>[
          _rows(const <(String, String)>[('Car service', '8:00')]),
        ],
      ),
    ],
  ),
  'no-heading' => AuraGroup(
    children: <Widget>[
      const AuraCard(child: _CardText('Spending', 'You are on track this month.')),
      const AuraCard(child: _CardText('Savings', 'Three weeks ahead of plan.')),
    ],
  ),
  _ => AuraGroup(
    header: const AuraSectionHeader(label: 'Recent activity'),
    children: <Widget>[
      _rows(const <(String, String)>[('Groceries', '42.10'), ('Bus pass', '25.00'), ('Coffee', '3.80')]),
    ],
  ),
};

/// A run of rows as one block. Rows pad their own sides, so the run reaches both edges and its
/// words line up with the heading's.
Widget _rows(List<(String, String)> items) => Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: <Widget>[
    for (final (int i, (String t, String v)) in items.indexed)
      AuraListRow(title: t, right: v, last: i == items.length - 1),
  ],
).fullBleed();

class _CardText extends StatelessWidget {
  const _CardText(this.title, this.line);

  final String title;
  final String line;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Text(title, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
        Text(line, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
      ],
    );
  }
}
