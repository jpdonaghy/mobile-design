import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The closed form of a pick-one question, inside a Field, drawn at its own size. A tap moves
/// the pick on to the next answer, so the field answers the hand without a list. `live` is the
/// whole thing on a screen: a tap opens the real list in a sheet and the pick lands in the field.
/// `disabled` and `loading` show what the gallery cannot hold by hand; it holds the other states
/// itself.
final Specimen specimen = Specimen(
  id: 'select-field',
  variants: const <String>['chosen', 'placeholder', 'required', 'error', 'long', 'live', 'open', 'multi', 'multi-none'],
  captions: const <String, String>{
    'chosen': 'Shows the pick, with an arrow at the end.',
    'placeholder': 'Shows a hint until something is picked.',
    'required': 'The Field adds a required mark and a line of help.',
    'error': 'The Field shows what went wrong.',
    'long': 'A long answer wraps instead of being cut off.',
    'live': 'Tap it and pick from the list.',
    'open': 'While its list is open the arrow points up.',
    'multi': 'Shows the first two picks and a count. Tap to change how many.',
    'multi-none': 'Shows a hint and no count until something is picked.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
    (id: 'loading', label: 'Loading'),
  ],
  // Back to front: the Field's pieces round the select field's own.
  parts: const <SpecimenPart>[
    (id: 'label', label: 'Label'),
    (id: 'required-mark', label: 'Required mark'),
    (id: 'enclosure', label: 'Box'),
    (id: 'hit-area', label: 'Tap area'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'value-text', label: 'Value'),
    (id: 'count', label: 'Count'),
    (id: 'chevron', label: 'Arrow'),
    (id: 'spinner', label: 'Spinner'),
    (id: 'foot', label: 'Help line'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(
      id: 'row-height',
      label: 'Height',
      part: 'hit-area',
      token: 'affordance.standardTapTarget',
      variants: <String>['chosen', 'placeholder', 'required', 'error', 'open', 'multi', 'multi-none'],
    ),
    SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'hit-area',
      within: 'enclosure',
      edge: MeasureEdge.start,
      token: 'spacing.s4',
    ),
    SpecimenMeasure.width(id: 'arrow-size', label: 'Arrow', part: 'chevron', token: 'spacing.s5'),
    SpecimenMeasure.gap(
      id: 'count-gap-before',
      label: 'Gap before count',
      from: 'value-text',
      to: 'count',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      variants: <String>['multi'],
    ),
    SpecimenMeasure.gap(
      id: 'count-gap-after',
      label: 'Gap after count',
      from: 'count',
      to: 'chevron',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      variants: <String>['multi'],
    ),
    SpecimenMeasure.gap(
      id: 'arrow-gap',
      label: 'Gap',
      from: 'value-text',
      to: 'chevron',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => args.variant == 'live'
      ? _Scene(key: ValueKey<String>(args.variant), variant: args.variant, state: args.state)
      : SizedBox(
          width: _blockWidth,
          child: _Page(key: ValueKey<String>(args.variant), variant: args.variant, state: args.state),
        ),
);

/// The width a field is shown at on its own, as the Field's room shows its own.
const double _blockWidth = 320;

/// The stage the sheet opens in, standing for a screen.
const Size _sceneSize = Size(360, 640);

const List<AuraSelectOption<String>> _policies = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'vacation', label: 'Vacation', description: 'Paid time away from work.'),
  AuraSelectOption<String>(
    value: 'sick',
    label: 'Sick leave',
    description: 'When you or your family are unwell.',
  ),
  AuraSelectOption<String>(value: 'personal', label: 'Personal day', description: 'Use it for anything.'),
  AuraSelectOption<String>(
    value: 'unpaid',
    label: 'Unpaid leave',
    description: 'Your manager approves it first.',
  ),
  AuraSelectOption<String>(
    value: 'long',
    label: 'Parental leave for a child born or adopted this year',
    semanticLabel: 'Parental leave',
  ),
];

AuraSelectOption<String> _option(String value) =>
    _policies.firstWhere((AuraSelectOption<String> o) => o.value == value);

/// A screen-sized box with a navigator of its own, so the sheet opens inside the specimen.
class _Scene extends StatelessWidget {
  const _Scene({super.key, required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  Widget build(BuildContext context) => PhoneScreen(
    size: _sceneSize,
    child: LocalOverlay(
      page: (BuildContext context) => _Page(variant: variant, state: state),
    ),
  );
}

class _Page extends StatefulWidget {
  const _Page({super.key, required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  State<_Page> createState() => _PageState();
}

class _PageState extends State<_Page> {
  static const List<String> _days = <String>['Monday', 'Wednesday', 'Friday', 'Saturday', 'Sunday'];
  static const List<int> _steps = <int>[0, 1, 2, 3, 5];
  late int _picks = widget.variant == 'multi' ? 3 : 0;

  late String? _value = switch (widget.variant) {
    'placeholder' || 'error' || 'live' => null,
    'long' => 'long',
    _ => 'sick',
  };

  Future<void> _open() async {
    final String? picked = await showAuraSelect<String>(
      context,
      title: 'Time off policy',
      barrierLabel: 'Close policies',
      closeSemanticLabel: 'Close',
      options: _policies,
      commitMode: AuraSelectCommitMode.immediate,
      initialValue: _value,
    );
    if (picked != null && mounted) setState(() => _value = picked);
  }

  /// Without a screen to open a list on, a tap moves on to the next short answer.
  void _next() {
    const List<String> order = <String>['sick', 'vacation', 'personal', 'unpaid'];
    setState(() => _value = order[(order.indexOf(_value ?? '') + 1) % order.length]);
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final bool disabled = widget.state == 'disabled';
    final bool loading = widget.state == 'loading';
    final String variant = widget.variant;
    final String? error = variant == 'error' && _value == null ? 'Choose a policy to continue.' : null;
    final bool live = variant == 'live';
    if (variant.startsWith('multi')) {
      return Align(
        alignment: AlignmentDirectional.topStart,
        heightFactor: 1,
        child: AuraField(
          label: 'Days off',
          enabled: !disabled && !loading,
          collapseEmptyFoot: true,
          child: AuraSelectField<String>.multi(
            placeholder: 'None selected',
            selectedLabels: _days.take(_picks).toList(),
            moreLabelBuilder: (int more) => '+$more',
            countSemanticLabelBuilder: (int count) => '$count selected',
            // A tap steps the count; the real sheet is shown by the multi select sheet's page.
            onPressed: disabled
                ? null
                : () => setState(() => _picks = _steps[(_steps.indexOf(_picks) + 1) % _steps.length]),
            loading: loading,
            loadingLabel: 'Loading days',
          ),
        ),
      );
    }
    return Align(
      alignment: AlignmentDirectional.topStart,
      heightFactor: live ? null : 1,
      child: Padding(
        padding: live ? EdgeInsets.all(aura.spacing.padScreen) : EdgeInsets.zero,
        child: AuraField(
          label: 'Policy',
          requiredLabel: variant == 'required' || variant == 'error' ? 'Required' : null,
          helpText: variant == 'required' ? 'Your manager sees the policy with the request.' : null,
          errorText: error,
          enabled: !disabled && !loading,
          collapseEmptyFoot: variant != 'required' && variant != 'error',
          child: AuraSelectField<String>(
            placeholder: 'Choose a policy',
            selectedOption: _value == null ? null : _option(_value!),
            onPressed: disabled ? null : (live ? _open : _next),
            loading: loading,
            loadingLabel: 'Loading policies',
            expanded: variant == 'open' ? true : null,
          ),
        ),
      ),
    );
  }
}
