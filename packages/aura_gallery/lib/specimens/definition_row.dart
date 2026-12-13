import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The definition row: a name and its value, as text, as an amount, in tones, as the total, and
/// tappable. The gallery holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'definition-row',
  variants: const <String>[
    'text',
    'amount',
    'positive',
    'negative',
    'emphasized',
    'with-sub',
    'trailing',
    'tappable',
  ],
  captions: const <String, String>{
    'text': 'A name and what it is.',
    'amount': 'Digits line up from row to row.',
    'positive': 'Green for a gain, with the sign kept.',
    'negative': 'Red for a loss, with the minus kept.',
    'emphasized': 'The total line of a list.',
    'with-sub': 'A short note under the value.',
    'trailing': 'A small figure after the value.',
    'tappable': 'An arrow shows the row can be opened.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front: the hairline lies under the text.
  parts: const <SpecimenPart>[
    (id: 'hairline', label: 'Hairline'),
    (id: 'term', label: 'Term'),
    (id: 'value', label: 'Value'),
    (id: 'trailing', label: 'Trailing figure'),
    (id: 'sub', label: 'Sub line'),
    (id: 'chevron', label: 'Chevron'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'term',
      within: 'hairline',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.height(id: 'hairline-weight', label: 'Hairline', part: 'hairline'),
    const SpecimenMeasure.gap(
      id: 'value-to-trailing',
      label: 'Gap',
      from: 'value',
      to: 'trailing',
      axis: Axis.horizontal,
      token: 'spacing.s3',
      variants: <String>['trailing'],
    ),
    const SpecimenMeasure.width(id: 'chevron-size', label: 'Chevron', part: 'chevron'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(width: 360, child: _row(args.variant)),
);

Widget _row(String variant) => switch (variant) {
  'amount' => const AuraDefinitionRow(
    term: 'Net year to date',
    value: r'$28,399.80',
    format: AuraDefinitionRowFormat.amount,
  ),
  'positive' => const AuraDefinitionRow(
    term: 'Refund',
    value: r'+$120.00',
    format: AuraDefinitionRowFormat.amount,
    valueTone: AuraDefinitionRowValueTone.positive,
  ),
  'negative' => const AuraDefinitionRow(
    term: 'Late fee',
    value: '−\$35.00',
    format: AuraDefinitionRowFormat.amount,
    valueTone: AuraDefinitionRowValueTone.negative,
  ),
  'emphasized' => const AuraDefinitionRow(
    term: 'Total due',
    value: r'$1,284.50',
    format: AuraDefinitionRowFormat.amount,
    emphasized: true,
  ),
  'with-sub' => const AuraDefinitionRow(
    term: 'Net year to date',
    value: r'$28,399.80',
    sub: 'through Jul 31',
    format: AuraDefinitionRowFormat.amount,
  ),
  'trailing' => const AuraDefinitionRow(term: 'Hours worked', value: '38.5', trailing: '+2.5'),
  'tappable' => AuraDefinitionRow(term: 'Payment method', value: 'Card ending 4417', onTap: () {}),
  _ => const AuraDefinitionRow(term: 'Account owner', value: 'Maria Lopez'),
};
