import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The typing area inside a Field, in the kinds of content people meet most. Every input is live:
/// the keys each kind allows, the colon a duration adds, the padding an amount takes when it
/// loses focus. `empty` shows each with nothing typed, so its hint shows; the gallery holds
/// `focused` itself.
final Specimen specimen = Specimen(
  id: 'text-input',
  variants: const <String>['name', 'email', 'amount', 'password', 'note', 'phone', 'duration'],
  captions: const <String, String>{
    'name': 'A name, with a capital letter for each word.',
    'email': 'An email address, with a button to clear it.',
    'amount': 'A number, with its unit at the end.',
    'password': 'Hidden as it is typed, with a button to show it.',
    'note': 'A longer note, up to four lines.',
    'phone': 'A phone number, with a hint at the format.',
    'duration': 'Hours and minutes, with the colon added for you.',
  },
  states: const <SpecimenState>[
    (id: 'focused', label: 'Focused'),
    (id: 'empty', label: 'Empty'),
    (id: 'disabled', label: 'Disabled'),
    (id: 'pending', label: 'Waiting'),
  ],
  // Back to front, the Field's pieces round the input's own: the hint lies under the typing area.
  parts: const <SpecimenPart>[
    (id: 'label', label: 'Label'),
    (id: 'required-mark', label: 'Required mark'),
    (id: 'enclosure', label: 'Box'),
    (id: 'placeholder', label: 'Hint'),
    (id: 'editable-region', label: 'Typing area'),
    (id: 'unit', label: 'Unit'),
    (id: 'eye-toggle', label: 'Show button'),
    (id: 'clear-button', label: 'Clear button'),
    (id: 'foot', label: 'Help line'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(
      id: 'typing-height',
      label: 'Height',
      part: 'editable-region',
      token: 'affordance.touchTarget',
      variants: <String>['name', 'email', 'amount', 'password', 'phone', 'duration'],
    ),
    SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'editable-region',
      within: 'enclosure',
      edge: MeasureEdge.start,
      token: 'spacing.s4',
    ),
    SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Top padding',
      part: 'editable-region',
      within: 'enclosure',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
      variants: <String>['note'],
    ),
    SpecimenMeasure.gap(
      id: 'unit-gap',
      label: 'Gap',
      from: 'editable-region',
      to: 'unit',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.width(
      id: 'eye-width',
      label: 'Tap area',
      part: 'eye-toggle',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.height(
      id: 'eye-height',
      label: 'Tap area',
      part: 'eye-toggle',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.width(
      id: 'clear-width',
      label: 'Tap area',
      part: 'clear-button',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.height(
      id: 'clear-height',
      label: 'Tap area',
      part: 'clear-button',
      token: 'affordance.standardTapTarget',
    ),
  ],
  // A Field fills its parent's width; the gallery hands loose constraints, so give it one.
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 320,
    child: _Demo(variant: args.variant, state: args.state),
  ),
);

/// What each input holds when it is not shown empty.
const Map<String, String> _filled = <String, String>{
  'name': 'Sam Rivera',
  'email': 'sam.rivera@example.com',
  'amount': '7.5',
  'password': 'maple-river-42',
  'note': 'Away from Thursday to Monday.\nAna will cover the morning deliveries.',
  'phone': '',
  'duration': '7:45',
};

/// The inputs, kept across variants and states.
class _Demo extends StatefulWidget {
  const _Demo({required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  final Map<String, TextEditingController> _text = <String, TextEditingController>{
    for (final MapEntry<String, String> e in _filled.entries) e.key: TextEditingController(text: e.value),
  };

  @override
  void initState() {
    super.initState();
    if (_empty) _clearAll();
  }

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if ((old.state == 'empty') == _empty) return;
    if (_empty) {
      _clearAll();
    } else {
      _filled.forEach((String id, String text) => _text[id]!.text = text);
    }
  }

  @override
  void dispose() {
    for (final TextEditingController c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  bool get _empty => widget.state == 'empty';

  void _clearAll() {
    for (final TextEditingController c in _text.values) {
      c.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final bool enabled = widget.state != 'disabled';
    final bool pending = widget.state == 'pending';
    final TextEditingController text = _text[widget.variant] ?? _text['name']!;

    AuraField field(String label, Widget input, {String? required, String? help, bool grows = false}) =>
        AuraField(
          label: label,
          requiredLabel: required,
          helpText: help,
          enabled: enabled,
          dependentPending: pending,
          fixedHeight: !grows,
          child: input,
        );

    // Each variant is its own input: nothing it holds (a shown password, focus) carries over.
    return KeyedSubtree(
      key: ValueKey<String>(widget.variant),
      child: switch (widget.variant) {
        'email' => field(
          'Email',
          AuraTextInput(
            contentType: AuraTextInputContentType.email,
            controller: text,
            showClearButton: true,
            clearSemanticLabel: 'Clear email',
            enabled: enabled,
          ),
          help: 'Your receipt goes here.',
        ),
        'amount' => field(
          'Hours',
          AuraTextInput(
            contentType: AuraTextInputContentType.amount,
            controller: text,
            placeholder: '0.0',
            unit: 'HOURS',
            fractionDigits: 1,
            enabled: enabled,
          ),
          required: 'Required',
          help: 'Available: 16 hours',
        ),
        'password' => field(
          'Password',
          AuraTextInput(
            contentType: AuraTextInputContentType.credentialPassword,
            controller: text,
            revealSemanticLabel: 'Show password',
            hideSemanticLabel: 'Hide password',
            enabled: enabled,
          ),
        ),
        'note' => field(
          'Note for your manager',
          AuraTextInput(
            contentType: AuraTextInputContentType.prose,
            controller: text,
            maxLines: 4,
            enabled: enabled,
          ),
          help: 'Your manager sees this with the request.',
          grows: true,
        ),
        'phone' => field(
          'Mobile phone',
          AuraTextInput(
            contentType: AuraTextInputContentType.phone,
            controller: text,
            placeholder: '(555) 555-0100',
            enabled: enabled,
          ),
        ),
        'duration' => field(
          'Time worked',
          AuraTextInput(
            contentType: AuraTextInputContentType.duration,
            controller: text,
            placeholder: '0:00',
            enabled: enabled,
          ),
          help: 'Scheduled: 8:00',
        ),
        _ => field(
          'Full name',
          AuraTextInput(contentType: AuraTextInputContentType.name, controller: text, enabled: enabled),
          required: 'Required',
        ),
      },
    );
  }
}
