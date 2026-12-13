import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The frame a form question sits in, round a typed answer, a longer note, a picker and a set of
/// choices. Each answer is live and checked as it changes, so an error comes and goes; the
/// `error` state starts each one with an answer that fails its check. The gallery holds `focused`
/// itself. `legend` is the top of a form: the line that says what the asterisk means, over a
/// required field and an optional one.
///
/// The answers are the real components: the text input, the select field and the choice picker,
/// each named `control` here. The picker cycles through three countries on each tap instead of
/// opening its sheet, so the variant stays a hugging block.
final Specimen specimen = Specimen(
  id: 'field',
  variants: const <String>[
    'default',
    'no-help',
    'multiline',
    'containerless',
    'picker',
    'no-label',
    'legend',
  ],
  captions: const <String, String>{
    'default': 'A question with a label, a required mark and a line of help.',
    'no-help': 'With nothing to say, the line below stays empty.',
    'multiline': 'For an answer that runs over several lines.',
    'containerless': 'For choices that draw their own boxes.',
    'picker': 'A picker with nothing below it ends at its box.',
    'no-label': 'When a heading above already asks the question.',
    'legend': 'The form says what the asterisk means, once.',
  },
  states: const <SpecimenState>[
    (id: 'focused', label: 'Focused'),
    (id: 'error', label: 'Error'),
    (id: 'disabled', label: 'Disabled'),
    (id: 'pending', label: 'Waiting'),
  ],
  // In paint order: the legend over a form, then the Field from top to foot; the box lies under
  // the control.
  parts: const <SpecimenPart>[
    (id: 'legend-mark', label: 'Legend mark'),
    (id: 'legend-word', label: 'Legend word'),
    (id: 'label', label: 'Label'),
    (id: 'required-mark', label: 'Required mark'),
    (id: 'enclosure', label: 'Box'),
    (id: 'control', label: 'Control'),
    (id: 'foot', label: 'Help line'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'height',
      label: 'Height',
      part: 'enclosure',
      token: 'spacing.controlH',
      variants: <String>['default', 'no-help', 'picker', 'no-label'],
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'control',
      within: 'enclosure',
      edge: MeasureEdge.start,
      token: 'spacing.s4',
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Top padding',
      part: 'control',
      within: 'enclosure',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
      variants: <String>['multiline'],
    ),
    const SpecimenMeasure.gap(
      id: 'label-gap',
      label: 'Gap',
      from: 'label',
      to: 'enclosure',
      axis: Axis.vertical,
    ),
    const SpecimenMeasure.gap(
      id: 'required-gap',
      label: 'Gap',
      from: 'label',
      to: 'required-mark',
      axis: Axis.horizontal,
    ),
    const SpecimenMeasure.height(id: 'required-height', label: 'Required mark', part: 'required-mark'),
    const SpecimenMeasure.gap(
      id: 'legend-gap',
      label: 'Gap',
      from: 'legend-word',
      to: 'label',
      axis: Axis.vertical,
      token: 'grouped',
      variants: <String>['legend'],
    ),
    const SpecimenMeasure.gap(
      id: 'foot-gap',
      label: 'Gap',
      from: 'enclosure',
      to: 'foot',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.height(id: 'foot-height', label: 'Help line', part: 'foot'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'enclosure',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
    ),
  ],
  // A Field fills its parent's width; the gallery hands loose constraints, so give it one.
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 320,
    child: _Demo(variant: args.variant, state: args.state),
  ),
);

const int _hourLimit = 16;
const int _noteLimit = 120;
const List<AuraSelectOption<String>> _countries = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'portugal', label: 'Portugal'),
  AuraSelectOption<String>(value: 'canada', label: 'Canada'),
  AuraSelectOption<String>(value: 'japan', label: 'Japan'),
];

/// The answers, kept across variants and states, and checked as they change.
class _Demo extends StatefulWidget {
  const _Demo({required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  final TextEditingController _hours = TextEditingController();
  final TextEditingController _name = TextEditingController();
  final TextEditingController _notes = TextEditingController();
  final TextEditingController _event = TextEditingController();
  final TextEditingController _first = TextEditingController();
  final TextEditingController _preferred = TextEditingController();
  String? _repeat;
  AuraSelectOption<String>? _country;

  @override
  void initState() {
    super.initState();
    _seed();
  }

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if ((old.state == 'error') != _failing) _seed();
  }

  @override
  void dispose() {
    for (final TextEditingController c in <TextEditingController>[
      _hours,
      _name,
      _notes,
      _event,
      _first,
      _preferred,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  bool get _failing => widget.state == 'error';

  /// Answers that pass their checks, or, in the error state, answers that fail them.
  void _seed() {
    _hours.text = _failing ? '24' : '12';
    _name.text = _failing ? '' : 'Sam Rivera';
    _notes.text = _failing
        ? 'Away from Thursday to Monday for my sister\'s wedding. Ana will cover the morning '
              'deliveries and Joe has the keys to the back office.'
        : 'Away from Thursday to Monday.\nAna will cover the morning deliveries.';
    _event.text = _failing ? '' : 'Team lunch';
    _first.text = _failing ? '' : 'Sam';
    _preferred.text = '';
    _repeat = _failing ? null : 'two-weeks';
    _country = _failing ? null : _countries.first;
  }

  void _changed(String _) => setState(() {});

  String? get _hoursError {
    final double? hours = double.tryParse(_hours.text);
    return hours != null && hours > _hourLimit ? 'Enter $_hourLimit hours or fewer.' : null;
  }

  String? get _notesError {
    final int length = _notes.text.characters.length;
    return length > _noteLimit
        ? 'Keep the note to $_noteLimit characters or fewer, so it fits on the request. This one '
              'has $length.'
        : null;
  }

  @override
  Widget build(BuildContext context) {
    final bool enabled = widget.state != 'disabled';
    final bool pending = widget.state == 'pending';

    return switch (widget.variant) {
      'no-help' => AuraField(
        label: 'Name on the card',
        requiredLabel: 'Required',
        errorText: _name.text.trim().isEmpty ? 'Enter the name as it is printed on the card.' : null,
        enabled: enabled,
        dependentPending: pending,
        child: _Control(
          child: AuraTextInput(
            contentType: AuraTextInputContentType.name,
            controller: _name,
            enabled: enabled,
            onChanged: _changed,
          ),
        ),
      ),
      'multiline' => AuraField(
        label: 'Note for your manager',
        helpText: 'Your manager sees this with the request.',
        errorText: _notesError,
        enabled: enabled,
        dependentPending: pending,
        fixedHeight: false,
        child: _Control(
          child: AuraTextInput(
            contentType: AuraTextInputContentType.prose,
            controller: _notes,
            maxLines: 4,
            enabled: enabled,
            onChanged: _changed,
          ),
        ),
      ),
      'containerless' => AuraField(
        label: 'Repeat',
        requiredLabel: 'Required',
        helpText: 'The first one goes out on Monday.',
        errorText: _repeat == null ? 'Choose how often it repeats.' : null,
        enabled: enabled,
        dependentPending: pending,
        containerless: true,
        child: _Control(
          // A held focus is the Field's to show, not each row's. The choice picker has no
          // disabled look of its own; here it only stops taking taps.
          child: AuraShownState(
            child: IgnorePointer(
              ignoring: !enabled,
              child: ExcludeFocus(
                excluding: !enabled,
                child: AuraChoicePicker<String?>(
                  options: const <AuraChoiceOption<String?>>[
                    AuraChoiceOption<String?>(id: 'week', label: 'Every week'),
                    AuraChoiceOption<String?>(id: 'two-weeks', label: 'Every two weeks'),
                    AuraChoiceOption<String?>(id: 'month', label: 'Every month'),
                  ],
                  value: _repeat,
                  dense: true,
                  onChange: (String? id) => setState(() => _repeat = id),
                ),
              ),
            ),
          ),
        ),
      ),
      'picker' => AuraField(
        label: 'Country',
        requiredLabel: 'Required',
        errorText: _country == null ? 'Choose a country.' : null,
        enabled: enabled,
        dependentPending: pending,
        collapseEmptyFoot: true,
        child: _Control(
          child: AuraSelectField<String>(
            placeholder: 'Choose a country',
            selectedOption: _country,
            onPressed: enabled
                ? () => setState(() {
                    final int at = _country == null ? -1 : _countries.indexOf(_country!);
                    _country = _countries[(at + 1) % _countries.length];
                  })
                : null,
          ),
        ),
      ),
      'legend' => _Legend(
        first: _first,
        preferred: _preferred,
        enabled: enabled,
        pending: pending,
        onChanged: _changed,
      ),
      'no-label' => AuraField(
        label: 'Event name',
        showLabel: false,
        helpText: 'Shown on the invite.',
        errorText: _event.text.trim().isEmpty ? 'Enter a name for the event.' : null,
        enabled: enabled,
        dependentPending: pending,
        child: _Control(
          child: AuraTextInput(
            contentType: AuraTextInputContentType.prose,
            controller: _event,
            enabled: enabled,
            onChanged: _changed,
          ),
        ),
      ),
      _ => AuraField(
        label: 'Hours',
        requiredLabel: 'Required',
        helpText: 'Available: $_hourLimit hours',
        errorText: _hoursError,
        enabled: enabled,
        dependentPending: pending,
        child: _Control(
          child: AuraTextInput(
            contentType: AuraTextInputContentType.amount,
            controller: _hours,
            enabled: enabled,
            onChanged: _changed,
          ),
        ),
      ),
    };
  }
}

/// The top of a form: the legend, then a required field and an optional one, a `grouped` gap
/// between blocks, as a form lays them.
class _Legend extends StatelessWidget {
  const _Legend({
    required this.first,
    required this.preferred,
    required this.enabled,
    required this.pending,
    required this.onChanged,
  });

  final TextEditingController first;
  final TextEditingController preferred;
  final bool enabled;
  final bool pending;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final double gap = context.aura.spacing.grouped;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        const AuraRequiredLegend(label: 'Required'),
        SizedBox(height: gap),
        AuraField(
          label: 'First name',
          requiredLabel: 'Required',
          errorText: first.text.trim().isEmpty ? 'Enter your first name.' : null,
          enabled: enabled,
          dependentPending: pending,
          child: _Control(
            child: AuraTextInput(
              contentType: AuraTextInputContentType.name,
              controller: first,
              enabled: enabled,
              onChanged: onChanged,
            ),
          ),
        ),
        SizedBox(height: gap),
        AuraField(
          label: 'Preferred name',
          helpText: 'Shown to your team.',
          enabled: enabled,
          dependentPending: pending,
          child: _Control(
            child: AuraTextInput(
              contentType: AuraTextInputContentType.name,
              controller: preferred,
              enabled: enabled,
              onChanged: onChanged,
            ),
          ),
        ),
      ],
    );
  }
}

/// Names the answer inside the box as one piece, whole.
class _Control extends StatelessWidget {
  const _Control({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => AuraPart(id: 'control', child: child);
}
