import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The width the indicator is given when it stands alone: it fills its parent.
const double _room = 300;

const List<AuraStep> _five = <AuraStep>[
  AuraStep(label: 'Details'),
  AuraStep(label: 'Tax'),
  AuraStep(label: 'Bank'),
  AuraStep(label: 'Documents'),
  AuraStep(label: 'Review'),
];

const List<AuraStep> _fiveWithError = <AuraStep>[
  AuraStep(label: 'Details'),
  AuraStep(label: 'Tax', error: true),
  AuraStep(label: 'Bank'),
  AuraStep(label: 'Documents'),
  AuraStep(label: 'Review'),
];

const List<AuraStep> _three = <AuraStep>[
  AuraStep(label: 'Details'),
  AuraStep(label: 'Bank'),
  AuraStep(label: 'Review'),
];

const List<AuraStep> _seven = <AuraStep>[
  AuraStep(label: 'Details'),
  AuraStep(label: 'Tax'),
  AuraStep(label: 'Bank'),
  AuraStep(label: 'Address'),
  AuraStep(label: 'Documents'),
  AuraStep(label: 'Terms'),
  AuraStep(label: 'Review'),
];

const List<AuraStep> _long = <AuraStep>[
  AuraStep(label: 'Confirm who you are and where you live'),
  AuraStep(label: 'Tell us how you are paid and taxed', error: true),
  AuraStep(label: 'Add the bank account that receives your pay'),
  AuraStep(label: 'Upload the documents we ask for'),
  AuraStep(label: 'Review everything and send it'),
];

void _chose(String? _) {}

/// The indicator in both layouts. It is not interactive, so no state is held.
final Specimen specimen = Specimen(
  id: 'step-indicator',
  variants: const <String>['step-three', 'error-earlier', 'first-and-last', 'list', 'list-long', 'list-answers', 'live', 'live-list'],
  labels: const <String, String>{
    'step-three': 'Step three of five',
    'error-earlier': 'A step needs attention',
    'first-and-last': 'First and last',
    'list': 'Every step',
    'list-long': 'Long names',
    'list-answers': 'With answers',
    'live': 'Step through',
    'live-list': 'Open and close',
  },
  captions: const <String, String>{
    'step-three': 'The place, the step, then one segment for each step.',
    'error-earlier': 'An earlier step needs the person again.',
    'first-and-last': 'The first of three, and the last of seven.',
    'list': 'Done, needs attention, current and not started, each in words.',
    'list-long': 'Long names wrap, and the line grows with them.',
    'list-answers': 'The open step holds its answers.',
    'live': 'Back and Next move the current step.',
    'live-list': 'Back and Next move the open step.',
  },
  parts: const <SpecimenPart>[
    (id: 'position-label', label: 'Position label'),
    (id: 'step-name', label: 'Step name'),
    (id: 'track', label: 'Track'),
    (id: 'segment', label: 'Segment'),
    (id: 'connector', label: 'Connector'),
    (id: 'node', label: 'Node'),
    (id: 'name', label: 'Name'),
    (id: 'status', label: 'Status words'),
    (id: 'body', label: 'Body'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'segment-height', label: 'Segment', part: 'segment', token: 'spacing.s1 + spacing.s1 / 2'),
    SpecimenMeasure.gap(
      id: 'track-gap',
      label: 'Name to track',
      from: 'step-name',
      to: 'track',
      axis: Axis.vertical,
      token: 'spacing.s2 + spacing.s1 / 2',
      variants: <String>['step-three', 'error-earlier', 'first-and-last', 'live'],
    ),
    SpecimenMeasure.width(id: 'node-size', label: 'Node', part: 'node', token: 'spacing.s6', variants: <String>['list', 'list-long']),
    SpecimenMeasure.width(
      id: 'connector-width',
      label: 'Connector',
      part: 'connector',
      token: 'spacing.s1 / 2',
      variants: <String>['list', 'list-long'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final Widget child = switch (args.variant) {
      'error-earlier' => const AuraStepIndicator(semanticLabel: 'Set-up steps', currentIndex: 2, steps: _fiveWithError),
      'first-and-last' => const _Pair(),
      'list' => const AuraStepIndicator(
        semanticLabel: 'Set-up steps',
        layout: AuraStepLayout.list,
        currentIndex: 2,
        steps: _fiveWithError,
      ),
      'list-long' => const AuraStepIndicator(
        semanticLabel: 'Set-up steps',
        layout: AuraStepLayout.list,
        currentIndex: 2,
        steps: _long,
      ),
      'list-answers' => AuraStepIndicator(
        semanticLabel: 'Request steps',
        layout: AuraStepLayout.list,
        currentIndex: 1,
        steps: <AuraStep>[
          const AuraStep(label: 'Dates', status: 'Dec 21, 2026'),
          AuraStep(
            label: 'How much of each day?',
            status: 'Choose how it applies to each day.',
            body: AuraChoiceGroup<String>(
              options: const <AuraSelectionOption<String>>[
                AuraSelectionOption<String>(value: 'full', label: 'Full day'),
                AuraSelectionOption<String>(value: 'half', label: 'Half day'),
                AuraSelectionOption<String>(value: 'hours', label: 'Hours'),
              ],
              value: 'full',
              onChanged: _chose,
              contained: true,
            ),
          ),
          const AuraStep(label: 'Confirm'),
        ],
      ),
      'live' => const _Live(),
      'live-list' => const _LiveList(),
      _ => const AuraStepIndicator(semanticLabel: 'Set-up steps', currentIndex: 2, steps: _five),
    };
    return SizedBox(width: args.slot == null ? _room : null, child: child);
  },
);

class _Pair extends StatelessWidget {
  const _Pair();

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: <Widget>[
      const AuraStepIndicator(semanticLabel: 'Account steps', currentIndex: 0, steps: _three),
      SizedBox(height: context.aura.spacing.s6),
      const AuraStepIndicator(semanticLabel: 'Set-up steps', currentIndex: 6, steps: _seven),
    ],
  );
}

/// The indicator with Back and Next under it.
class _Live extends StatefulWidget {
  const _Live();

  @override
  State<_Live> createState() => _LiveState();
}

class _LiveState extends State<_Live> {
  int _current = 1;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: <Widget>[
      AuraStepIndicator(semanticLabel: 'Set-up steps', currentIndex: _current, steps: _five),
      SizedBox(height: context.aura.spacing.s6),
      Row(
        children: <Widget>[
          Expanded(
            child: AuraButton(
              label: 'Back',
              variant: AuraButtonVariant.ghost,
              full: true,
              onPressed: _current == 0 ? null : () => setState(() => _current--),
            ),
          ),
          SizedBox(width: context.aura.spacing.s3),
          Expanded(
            child: AuraButton(
              label: 'Next',
              full: true,
              onPressed: _current == _five.length - 1 ? null : () => setState(() => _current++),
            ),
          ),
        ],
      ),
    ],
  );
}

/// The list with Back and Next under it: the open step holds its answers, and they fold away as
/// the next step opens.
class _LiveList extends StatefulWidget {
  const _LiveList();

  @override
  State<_LiveList> createState() => _LiveListState();
}

class _LiveListState extends State<_LiveList> {
  static const List<String> _names = <String>['Dates', 'Length', 'Cover', 'Confirm'];
  int _current = 1;

  Widget _answers() => AuraChoiceGroup<String>(
    options: const <AuraSelectionOption<String>>[
      AuraSelectionOption<String>(value: 'full', label: 'Full day'),
      AuraSelectionOption<String>(value: 'half', label: 'Half day'),
      AuraSelectionOption<String>(value: 'hours', label: 'Hours'),
    ],
    value: 'full',
    onChanged: _chose,
    contained: true,
  );

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: <Widget>[
      AuraStepIndicator(
        semanticLabel: 'Request steps',
        layout: AuraStepLayout.list,
        currentIndex: _current,
        steps: <AuraStep>[
          for (int i = 0; i < _names.length; i++)
            AuraStep(label: _names[i], body: i == _current && i < _names.length - 1 ? _answers() : null),
        ],
      ),
      SizedBox(height: context.aura.spacing.s6),
      Row(
        children: <Widget>[
          Expanded(
            child: AuraButton(
              label: 'Back',
              variant: AuraButtonVariant.ghost,
              full: true,
              onPressed: _current == 0 ? null : () => setState(() => _current--),
            ),
          ),
          SizedBox(width: context.aura.spacing.s3),
          Expanded(
            child: AuraButton(
              label: 'Next',
              full: true,
              onPressed: _current == _names.length ? null : () => setState(() => _current++),
            ),
          ),
        ],
      ),
    ],
  );
}
