import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The footer of a sheet: the pair, the main one alone, the pair under a status line, a status
/// that says what is wrong, and a fact over the button. `data-state` of `loading` shows the main
/// button busy and the quiet one waiting; the gallery holds the rest.
final Specimen specimen = Specimen(
  id: 'sheet-actions',
  variants: const <String>['both', 'primary-only', 'with-status', 'negative-status', 'with-detail'],
  labels: const <String, String>{
    'both': 'Pair',
    'primary-only': 'Main only',
    'negative-status': 'Problem',
    'with-detail': 'With a fact',
  },
  captions: const <String, String>{
    'both': 'The main action on top, a quiet one under it.',
    'primary-only': 'A lone main action fills the width.',
    'with-status': 'A line above says what is needed.',
    'negative-status': 'A line above says what is wrong.',
    'with-detail': 'A fact about the pick sits over the button.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'loading', label: 'Loading'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'status-line', label: 'Status line'),
    (id: 'detail', label: 'Detail'),
    (id: 'primary', label: 'Primary'),
    (id: 'secondary', label: 'Secondary'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'primary-height', label: 'Height', part: 'primary', token: 'spacing.controlH'),
    SpecimenMeasure.gap(
      id: 'actions-gap',
      label: 'Gap',
      from: 'primary',
      to: 'secondary',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.gap(
      id: 'status-gap',
      label: 'Gap',
      from: 'status-line',
      to: 'primary',
      axis: Axis.vertical,
      token: 'spacing.s2',
      variants: <String>['with-status', 'negative-status'],
    ),
    SpecimenMeasure.gap(
      id: 'detail-top-gap',
      label: 'Gap',
      from: 'status-line',
      to: 'detail',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.gap(
      id: 'detail-gap',
      label: 'Gap',
      from: 'detail',
      to: 'primary',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
  ],
  // The sheet gives its footer a width; the gallery supplies one of a phone sheet.
  builder: (BuildContext context, SpecimenArgs args) {
    final bool loading = args.state == 'loading';
    VoidCallback? quietTap() => loading ? null : noop;
    return SizedBox(
      width: 360,
      child: switch (args.variant) {
        'primary-only' => AuraSheetActions(
          primary: AuraSheetAction(label: 'Add to report', onPressed: noop, loading: loading),
        ),
        'with-status' => AuraSheetActions(
          status: 'Requires 7 days notice',
          primary: AuraSheetAction(label: 'Send request', onPressed: noop, loading: loading),
          secondary: AuraSheetAction(label: 'Back', onPressed: quietTap()),
        ),
        'negative-status' => AuraSheetActions(
          status: 'Choose a reason first',
          statusTone: AuraSheetStatusTone.negative,
          reserveStatus: true,
          primary: AuraSheetAction(label: 'Apply', onPressed: noop, loading: loading),
        ),
        'with-detail' => AuraSheetActions(
          status: 'Open through 30 November',
          detail: const _Fact(term: 'Balance after', value: '7 days'),
          primary: AuraSheetAction(label: 'Request 5 days', onPressed: noop, loading: loading),
        ),
        _ => AuraSheetActions(
          primary: AuraSheetAction(label: 'Edit dates', onPressed: noop, loading: loading),
          secondary: AuraSheetAction(label: 'Withdraw', onPressed: quietTap()),
        ),
      },
    );
  },
);

/// A caller's row: a term at the start and its value at the end, as the date sheet draws one.
class _Fact extends StatelessWidget {
  const _Fact({required this.term, required this.value});

  final String term;
  final String value;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      children: <Widget>[
        Expanded(child: Text(term, style: aura.typography.labelSmall(color: aura.colors.ink.secondary))),
        SizedBox(width: aura.spacing.s2),
        Text(value, style: aura.typography.label(color: aura.colors.ink.primary)),
      ],
    );
  }
}
