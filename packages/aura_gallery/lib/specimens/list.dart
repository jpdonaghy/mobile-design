import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The list with a date beside each day's entries, with an icon well, with no well, as a
/// tappable group, and empty.
final Specimen specimen = Specimen(
  id: 'list',
  variants: const <String>['with-dates', 'with-icons', 'plain', 'tappable', 'empty'],
  captions: const <String, String>{
    'with-dates': 'Entries grouped under the day they belong to.',
    'with-icons': 'An icon marks what each group is.',
    'plain': 'Entries with nothing beside them.',
    'tappable': 'A whole group opens as one.',
    'empty': 'What shows when there is nothing yet.',
  },
  parts: const <SpecimenPart>[
    (id: 'group', label: 'Group'),
    (id: 'leading', label: 'Leading'),
    (id: 'entries', label: 'Entries'),
    (id: 'entry-line', label: 'Entry line'),
    (id: 'group-line', label: 'Group line'),
    (id: 'empty-label', label: 'Empty label'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'group-start',
      label: 'Start padding',
      part: 'leading',
      within: 'group',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'leading-top',
      label: 'Leading top',
      part: 'leading',
      within: 'group',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.gap(
      id: 'leading-gap',
      label: 'Gap',
      from: 'leading',
      to: 'entries',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.height(id: 'line', label: 'Line', part: 'group-line'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(width: 360, child: _list(args.variant)),
);

Widget _row(String title, String detail) => Padding(
  padding: const EdgeInsetsDirectional.symmetric(vertical: 12).copyWith(end: 16),
  child: Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: <Widget>[Text(title), Text(detail)],
  ),
);

Widget _list(String variant) => switch (variant) {
  'with-icons' => AuraList(
    groups: <AuraListGroup>[
      AuraListGroup(
        leading: const AuraIcon(name: AuraIconName.calendar),
        entries: <Widget>[_row('Dentist', '9:30'), _row('Pick up the parcel', '12:15')],
      ),
      AuraListGroup(
        leading: const AuraIcon(name: AuraIconName.share),
        entries: <Widget>[_row('Send the photos', 'Anna and Tom')],
      ),
    ],
  ),
  'plain' => AuraList(
    groups: <AuraListGroup>[
      AuraListGroup(entries: <Widget>[_row('Bread', '1 loaf'), _row('Oranges', '6'), _row('Milk', '2 litres')]),
    ],
  ),
  'tappable' => AuraList(
    groups: <AuraListGroup>[
      AuraListGroup(
        leading: const AuraDateBlock(dow: 'Wed', date: 17),
        semanticLabel: 'Wednesday 17, two entries',
        onTap: () {},
        entries: <Widget>[_row('Piano lesson', '16:00'), _row('Dinner at Maria\'s', '19:30')],
      ),
      AuraListGroup(
        leading: const AuraDateBlock(dow: 'Thu', date: 18),
        semanticLabel: 'Thursday 18, one entry',
        onTap: () {},
        entries: <Widget>[_row('Team lunch', '12:30')],
      ),
    ],
  ),
  'empty' => const AuraList(groups: <AuraListGroup>[]),
  _ => AuraList(
    groups: <AuraListGroup>[
      AuraListGroup(
        leading: const AuraDateBlock(dow: 'Mon', date: 14, time: AuraDateBlockTime.today),
        entries: <Widget>[_row('Morning run', '7:00'), _row('Call the plumber', '10:30')],
      ),
      AuraListGroup(
        leading: const AuraDateBlock(dow: 'Tue', date: 15, time: AuraDateBlockTime.future),
        entries: <Widget>[_row('Book club', '18:00')],
      ),
    ],
  ),
};
