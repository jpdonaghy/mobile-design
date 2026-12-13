import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// A question with Yes and No. Taps answer it, and a tap on the chosen answer clears it. The
/// gallery holds `hovered`, `pressed` and `focused` itself; `disabled` shows it unavailable.
final Specimen specimen = Specimen(
  id: 'binary-choice',
  variants: const <String>['unanswered', 'answered', 'required', 'error', 'control-only'],
  captions: const <String, String>{
    'unanswered': 'Two answers, and neither chosen yet.',
    'answered': 'One answer is chosen.',
    'required': 'An asterisk marks a question that needs an answer.',
    'error': 'A message says what is missing.',
    'control-only': 'The control alone, with the question kept for screen readers.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'row-container', label: 'Row'),
    (id: 'question', label: 'Question'),
    (id: 'required-mark', label: 'Required mark'),
    (id: 'segmented-control', label: 'Control'),
    (id: 'selection-pill', label: 'Selection pill'),
    (id: 'segment', label: 'Segment'),
    (id: 'message-lane', label: 'Message'),
    (id: 'focus-ring', label: 'Focus ring'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'segment-height', label: 'Segment', part: 'segment'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'segmented-control',
      within: 'row-container',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.gap(
      id: 'question-gap',
      label: 'Question gap',
      from: 'question',
      to: 'segmented-control',
      axis: Axis.vertical,
      token: 'spacing.s3',
      variants: <String>['unanswered', 'answered', 'required', 'error'],
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Control corner',
      part: 'segmented-control',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 360,
    child: _Demo(variant: args.variant, disabled: args.state == 'disabled'),
  ),
);

/// Holds the answer so a tap in the gallery changes it.
class _Demo extends StatefulWidget {
  const _Demo({required this.variant, required this.disabled});

  final String variant;
  final bool disabled;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  String? _answer;

  @override
  void initState() {
    super.initState();
    _answer = widget.variant == 'answered' ? 'no' : null;
  }

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _answer = widget.variant == 'answered' ? 'no' : null;
  }

  @override
  Widget build(BuildContext context) {
    final String v = widget.variant;
    return AuraBinaryChoice<String>(
      question: 'Did you work on a holiday?',
      firstOption: const AuraBinaryChoiceOption<String>(value: 'yes', label: 'Yes'),
      secondOption: const AuraBinaryChoiceOption<String>(value: 'no', label: 'No'),
      selectedValue: _answer,
      onChanged: widget.disabled ? null : (String? value) => setState(() => _answer = value),
      requiredLabel: v == 'required' || v == 'error' ? 'Required' : null,
      errorText: v == 'error' ? 'Choose an answer to continue.' : null,
      showQuestion: v != 'control-only',
      last: true,
    );
  }
}
