import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The list row in its common forms, at a phone's width: rows full width, each with its own
/// side padding and hairline. The gallery holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'list-row',
  variants: const <String>[
    'drill-down',
    'dated',
    'counting',
    'group',
    'badges',
    'search',
    'read-only',
  ],
  captions: const <String, String>{
    'drill-down': 'A row that opens a page.',
    'dated': 'A dated record, like a payment.',
    'counting': 'Tap it and the amount counts up.',
    'group': 'Rows tucked under a folder.',
    'badges': 'A status by the title and a tag at the end.',
    'search': 'The words you searched for stand out.',
    'read-only': 'A fact with nowhere to go.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'row-surface', label: 'Row'),
    (id: 'bottom-hairline', label: 'Hairline'),
    (id: 'rail', label: 'Rail'),
    (id: 'leading-slot', label: 'Leading'),
    (id: 'text-column', label: 'Text'),
    (id: 'title', label: 'Title'),
    (id: 'title-badge', label: 'Title badge'),
    (id: 'subtitle', label: 'Subtitle'),
    (id: 'badge', label: 'Badge'),
    (id: 'meta', label: 'Meta'),
    (id: 'right-column', label: 'End column'),
    (id: 'right-value', label: 'Value'),
    (id: 'right-sub', label: 'Under value'),
    (id: 'trailing', label: 'Trailing'),
    (id: 'chevron', label: 'Chevron'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'press-layer', label: 'Press layer'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'row-surface'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'leading-slot',
      within: 'row-surface',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
      variants: <String>['drill-down', 'dated', 'counting', 'group', 'badges', 'search', 'read-only'],
    ),
    const SpecimenMeasure.inset(
      id: 'end-padding',
      label: 'Side padding',
      part: 'chevron',
      within: 'row-surface',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Top padding',
      part: 'text-column',
      within: 'row-surface',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
      variants: <String>['drill-down', 'badges', 'search'],
    ),
    const SpecimenMeasure.width(
      id: 'well',
      label: 'Well',
      part: 'leading-slot',
      token: 'spacing.listRowWell',
      variants: <String>['drill-down', 'counting', 'badges', 'search', 'read-only'],
    ),
    const SpecimenMeasure.gap(
      id: 'leading-gap',
      label: 'Gap',
      from: 'leading-slot',
      to: 'text-column',
      axis: Axis.horizontal,
      token: 'spacing.s3',
      variants: <String>['drill-down', 'dated', 'counting', 'badges', 'search', 'read-only'],
    ),
    const SpecimenMeasure.gap(
      id: 'bare-gap',
      label: 'Gap',
      from: 'leading-slot',
      to: 'text-column',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      variants: <String>['group'],
    ),
    const SpecimenMeasure.gap(
      id: 'end-gap',
      label: 'Gap',
      from: 'text-column',
      to: 'right-column',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'chevron-gap',
      label: 'Gap',
      from: 'right-column',
      to: 'chevron',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'trailing-gap',
      label: 'Gap',
      from: 'trailing',
      to: 'chevron',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'line-gap',
      label: 'Line gap',
      from: 'title',
      to: 'subtitle',
      axis: Axis.vertical,
      token: 'spacing.listRowLineGap',
      // In a group the first subtitle drawn belongs to a later row than the first title.
      variants: <String>['drill-down', 'dated', 'counting', 'badges', 'search', 'read-only'],
    ),
    const SpecimenMeasure.gap(
      id: 'title-badge-gap',
      label: 'Gap',
      from: 'title',
      to: 'title-badge',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'meta-gap',
      label: 'Gap',
      from: 'subtitle',
      to: 'meta',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.width(id: 'chevron-size', label: 'Chevron', part: 'chevron'),
    const SpecimenMeasure.height(id: 'hairline', label: 'Hairline', part: 'bottom-hairline'),
    const SpecimenMeasure.width(id: 'rail-width', label: 'Rail', part: 'rail'),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      SizedBox(width: _phoneWidth, child: _rows(args.variant)),
);

/// A phone's width, so the rows read as full width.
const double _phoneWidth = 390;

void _open() {}

Widget _rows(String variant) => switch (variant) {
  'dated' => const AuraListRow(
    dateBlock: AuraDateBlock(dow: 'Fri', date: 12),
    title: 'Pay statement',
    subtitle: 'Mar 1 to Mar 15',
    right: r'$2,140.18',
    rightSub: 'Paid',
    onTap: _open,
    last: true,
  ),
  'counting' => const _CountingRow(),
  'group' => const Column(
    mainAxisSize: MainAxisSize.min,
    children: <Widget>[
      AuraListRow(icon: AuraIconName.folder, bareIcon: true, groupTitle: true, title: 'Tax documents'),
      AuraListRow(
        nested: true,
        rail: true,
        title: 'Year-end tax form',
        subtitle: 'Ready to download',
        onTap: _open,
      ),
      AuraListRow(
        nested: true,
        rail: true,
        title: 'Withholding choices',
        subtitle: 'Changed in January',
        onTap: _open,
        last: true,
      ),
    ],
  ),
  'badges' => const AuraListRow(
    icon: AuraIconName.doc,
    title: 'Year-end tax form',
    titleBadge: AuraBadge(label: 'Ready', tone: AuraBadgeTone.success),
    subtitle: 'For last year',
    meta: 'Added Jan 28',
    trailing: AuraBadge(label: 'PDF'),
    semanticLabel: 'Year-end tax form, ready, for last year, PDF',
    onTap: _open,
    last: true,
  ),
  'search' => const AuraListRow(
    icon: AuraIconName.search,
    title: 'Pay schedule and payslips',
    titleMatch: 'pay',
    subtitle: 'Settings',
    onTap: _open,
    last: true,
  ),
  'read-only' => const AuraListRow(
    icon: AuraIconName.receipt,
    title: 'Federal income tax',
    subtitle: 'This pay period',
    right: r'$412.50',
    last: true,
  ),
  _ => const AuraListRow(
    icon: AuraIconName.bank,
    title: 'Direct deposit',
    subtitle: 'Checking ••4821',
    right: r'$3,737.00',
    rightSub: 'May 12',
    onTap: _open,
    last: true,
  ),
};

/// A savings row whose amount counts up by one deposit each time it is tapped.
class _CountingRow extends StatefulWidget {
  const _CountingRow();

  @override
  State<_CountingRow> createState() => _CountingRowState();
}

class _CountingRowState extends State<_CountingRow> {
  static const double _deposit = 250;
  double _saved = 4280;

  @override
  Widget build(BuildContext context) => AuraListRow(
    icon: AuraIconName.wallet,
    title: 'Rainy day fund',
    subtitle: 'Tap to add a deposit',
    rightValue: _saved,
    rightFormatter: _dollars,
    rightSub: 'Saved',
    semanticLabel: 'Rainy day fund, ${_dollars(_saved)} saved. Add a deposit',
    showChevron: false,
    onTap: () => setState(() => _saved += _deposit),
    last: true,
  );
}

/// Dollars and cents with a comma every three digits: `$4,280.00`.
String _dollars(num value) {
  final String fixed = value.abs().toStringAsFixed(2);
  final String whole = fixed.substring(0, fixed.length - 3);
  final StringBuffer out = StringBuffer(value < 0 ? r'-$' : r'$');
  for (int i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 == 0) out.write(',');
    out.write(whole[i]);
  }
  return '$out${fixed.substring(fixed.length - 3)}';
}
