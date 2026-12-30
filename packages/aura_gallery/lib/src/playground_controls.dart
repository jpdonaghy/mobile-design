part of 'playground.dart';

extension _Flow on _CanvasState {
  void _resetAnswers({int examples = 0}) {
    _values.clear();
    _forms.begin(_form, restart: true);
    _ends = _missed = _announce = false;
    _note.clear();
    _values['duration'] = 'full';
    // Only fill the answers belonging to earlier steps when opening a
    // particular step in the editor. The order is part of the design.
    for (final input in _walk(_steps.take(examples).toList())) {
      if (input['key'] == 'from') _values['from'] = _values['to'] = Persona.away;
      if (input['key'] == 'kind') _values['kind'] = _options(input).firstOrNull?.value;
    }
  }

  _Data get _choices =>
      _walk(_layers).where((n) => n['type'] == 'choice-group').firstOrNull ?? const {'full': 'Full day'};

  String _answer(String key) {
    final value = _values[key];
    if (value is DateTime) return Persona.dated(value);
    if (key == 'duration') return _choices[value] ?? '';
    if (key == 'comment') return _note.text.trim().isEmpty ? 'Skipped' : _note.text.trim();
    return value?.toString() ?? '';
  }

  String _status(_Data step) {
    final keys = _walk(_children(step)).map((e) => e['key']).whereType<String>().toList();
    if (keys.isEmpty) {
      return _children(step)
          .where((q) => q['type'] == 'question' && _forms.visible(q))
          .map((q) => _forms.display(q['id']))
          .where((s) => s.isNotEmpty)
          .join(' · ');
    }
    if (keys.first == 'from' && _values['from'] != null) {
      final DateTime start = _values['from'], end = _values['to'] ?? start;
      return end == start ? Persona.dated(start) : '${Persona.range([start, end])}, ${end.year}';
    }
    return _answer(keys.first);
  }

  void _act(String action, [_Data? button]) {
    if (action == 'open' && (!_preview || _doc['focus'] != '')) {
      widget.host.dispatchEvent(web.CustomEvent('aura:open-modal'));
      return;
    }
    if (!_preview || action == 'none') return;
    FocusManager.instance.primaryFocus?.unfocus();
    _update(() {
      if (_custom) {
        _formAction(action, button);
        return;
      }
      if (action == 'back') {
        if (_step > 0) _step--;
        _missed = false;
        return;
      }
      if (action == 'open' || action == 'restart') {
        _step = 0;
        _resetAnswers();
        _open = true;
        return;
      }
      if (action == 'close') {
        _open = false;
        return;
      }
      if (action == 'skip') {
        _note.clear();
        _values.remove('comment');
      }
      _missed = !_valid(_steps[_step]);
      if (_missed) return;
      if (action == 'submit') {
        if (button == null || ['source', 'writeDate', 'writeName'].any((k) => button[k] == '')) {
          _notice('Choose a destination table, date and option field for Submit in Design.');
          return;
        }
        if (_values['from'] != null && _values['kind'] != null) {
          final issue = _model.submit(_doc, _values, button, _answer('duration'));
          if (issue != null) {
            _notice(issue);
            return;
          }
          _forms.finish(_form, apply: true);
          _newest = GlobalKey();
          _announce = true;
          _open = false;
        } else {
          final key = _values['from'] == null ? 'from' : 'kind';
          final target = _steps.indexWhere((s) => _walk(_children(s)).any((n) => n['key'] == key));
          if (target == -1) {
            _notice(
              key == 'from'
                  ? 'Add a start date field to the request.'
                  : 'Add a request type field to the request.',
            );
          } else {
            _step = target;
            _missed = true;
          }
        }
      } else if (_step + 1 < _steps.length) {
        _step++;
      } else {
        _notice('Choose a final action for this button in Design.');
      }
    });
  }

  void _notice(String message) => showAuraToast(context, message: message, tone: AuraBannerTone.warning);

  Widget _modal(BuildContext context, {bool inPane = false}) {
    final page = _form;
    final record = _picks[page['id']];
    // A create form can name its parent without using it to seed the new
    // row or sending the parent to controls bound to the child table.
    final heading = _optional(page['parentSource']) == null ? record : _formParent(page);
    final title = _optional(_readout(heading, page['titleColumn'] ?? '')) ?? page['label'];
    final indicator = _children(page).first;
    final steps = _steps;
    final current = steps[_step];
    final body = _children(current);
    // A form occupying the detail pane has phone-sized content space.
    final wide = !inPane && MediaQuery.sizeOf(context).width >= 700;
    final separate = wide || steps.length < 3;
    final formItems = body.take(body.length - 1).where(_forms.visible).toList();
    final space = _gap(context.aura.spacing, current['gap']);
    // The standard Field already owns a caption line and its gap. Preserve
    // room for validation, but don't stack another full gutter below it.
    double after(_Data item) {
      if (item['type'] != 'question') return space;
      final kind = item['kind'];
      final options = kind == 'choices' ? _optionsFor(item).length : 0;
      final isSelect =
          kind == 'select' || kind == 'attachment' || (kind == 'choices' && (options < 2 || options > 6));
      if (isSelect && item['help'] == '') return space;
      return math.max(0, space - context.aura.spacing.related);
    }

    final fields = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (index, item) in formItems.indexed) ...[
          if (index > 0) SizedBox(height: after(formItems[index - 1])),
          _layer(context, item, record: record, contained: true),
        ],
      ],
    );
    final labels = steps.length < 3
        ? const SizedBox.shrink()
        : AuraStepIndicator(
            layout: AuraStepLayout.list,
            semanticLabel: indicator['label'],
            announce: false,
            currentIndex: _step,
            steps: [
              for (final (i, step) in steps.indexed)
                AuraStep(
                  label: i == _step && !separate ? step['ask'] : step['label'],
                  status: i == _step
                      ? separate
                            ? null
                            : step['help']
                      : i < _step
                      ? _status(step)
                      : null,
                  body: i != _step || separate ? null : fields,
                ),
            ],
          );
    final s = context.aura.spacing;
    final content = _Handle(
      id: current['id'],
      edit: !_preview,
      selected: _selected == indicator['id'],
      allowChildTaps: true,
      onSelect: () => _select(current['id']),
      child: labels,
    );
    final questions = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: s.related,
      children: [
        if (steps.length != 1 || current['ask'] != title)
          Text(current['ask'], style: context.aura.typography.title(color: context.aura.colors.ink.primary)),
        if (current['help'] != '')
          Text(
            current['help'],
            style: context.aura.typography.body(color: context.aura.colors.ink.secondary),
          ),
        fields,
      ],
    );
    return AuraFullScreenModal(
      key: ValueKey(page['id']),
      title: title,
      subtitle:
          _optional(_readout(heading, page['subtitleColumn'] ?? '')) ??
          (steps.length == 1 ? null : current['label']),
      closeSemanticLabel: 'Close',
      onClose: () => _preview ? _act('close') : _select(_layers.first['id']),
      body: [
        if (!separate)
          content
        else if (steps.length < 3)
          _measure(questions)
        else
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: s.s9,
            children: [
              Expanded(flex: 2, child: content),
              Expanded(flex: 3, child: questions),
            ],
          ),
      ],
      footer: wide
          ? Align(
              alignment: AlignmentDirectional.centerEnd,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: _layer(context, body.last),
              ),
            )
          : _layer(context, body.last),
    );
  }

  Widget _field(BuildContext context, _Data item) {
    final input = _children(item).first;
    final key = input['key'] as String;
    final value = _values[key];
    final label = item['label'] as String;
    final state = _state(item);
    final disabled = state == 'disabled' || _state(input) == 'disabled';
    final wait =
        state == 'pending' ||
        (state.isEmpty && _state(input).isEmpty && input['after'] != null && _values[input['after']] == null);
    final options = input['type'] == 'select-field' ? _options(input) : const <AuraSelectOption<String>>[];
    final child = switch (input['type']) {
      'date-picker' => _date(label, input, disabled),
      'select-field' => AuraSelectField<String>(
        placeholder: input['prompt'],
        selectedOption: value == null ? null : AuraSelectOption(value: value, label: value),
        expanded: _values['choosing'] == true,
        loading: state == 'loading' || _state(input) == 'loading',
        loadingLabel: 'Loading',
        onPressed: options.isEmpty || disabled ? null : () => _chooseKind(context, label, key, options),
      ),
      'choice-group' => AuraChoiceGroup<String>(
        contained: true,
        options: [
          for (final option in ['full', 'half', 'hours'])
            AuraSelectionOption(value: option, label: input[option]),
        ],
        value: value,
        onChanged: disabled
            ? null
            : (v) {
                if (v != null) _update(() => _values[key] = v);
              },
      ),
      _ => AuraTextInput(
        contentType: AuraTextInputContentType.prose,
        controller: _note,
        enabled: !disabled,
        maxLines: input['lines'],
        placeholder: input['placeholder'],
        onChanged: (v) => _values[key] = v.trim().isEmpty ? null : v,
      ),
    };
    final help = wait ? (input['waiting'] ?? 'Waiting for input') : item['help'];
    return AuraField(
      label: label,
      enabled: !disabled,
      requiredLabel: item['required'] == true ? 'Required' : null,
      helpText: help == '' ? null : help,
      dependentPending: wait || _state(input) == 'pending',
      errorText: _state(item) == 'error' || (_missed && value == null && !wait && item['required'] == true)
          ? (item['error'] == '' ? 'Required' : item['error'])
          : null,
      fixedHeight: input['type'] != 'choice-group' && (input['type'] != 'text-input' || input['lines'] == 1),
      child: _Handle(
        id: input['id'],
        edit: !_preview,
        selected: input['id'] == _selected,
        allowChildTaps: false,
        onSelect: () => _select(input['id']),
        child: _held(input, child),
      ),
    );
  }

  // Both form questions and standalone selects offer each non-empty label
  // once. Only standalone selects have a trailing field, suffix and label.
  Iterable<(String, _Data)> _optionRows(_Data input) sync* {
    final seen = <String>{};
    for (final row in _rows(input['source'])) {
      final name = _cell(row, input['option']);
      if (name.isEmpty || !seen.add(name)) continue;
      yield (name, row);
    }
  }

  List<AuraSelectOption<String>> _options(_Data input) {
    final options = <AuraSelectOption<String>>[];
    for (final (name, row) in _optionRows(input)) {
      final detail = _suffix(_cell(row, input['detail']), input['suffix']);
      options.add(
        AuraSelectOption(
          value: name,
          label: name,
          trailing: detail.isEmpty ? null : detail,
          trailingLabel: detail.isEmpty || input['detailLabel'] == '' ? null : input['detailLabel'],
        ),
      );
    }
    return options;
  }

  Future<void> _chooseKind(
    BuildContext context,
    String label,
    String key,
    List<AuraSelectOption<String>> options,
  ) async {
    if (_values['choosing'] == true) return;
    _update(() => _values['choosing'] = true);
    final choice = await showAuraSelect<String>(
      context,
      title: label,
      barrierLabel: 'Close list',
      closeSemanticLabel: 'Close',
      options: options,
      commitMode: AuraSelectCommitMode.immediate,
      initialValue: _values[key],
    );
    if (!mounted || !_preview) return;
    _update(() {
      _values.remove('choosing');
      if (choice != null) _values[key] = choice;
    });
  }

  Widget _date(String label, _Data input, bool disabled) {
    final name = input['key'];
    final DateTime? value = _values[name];
    final DateTime? after = _values[input['after']];
    final min = after ?? _after(Persona.today, 1);
    final until = after == null ? null : _after(after, 13);
    final max = until != null && until.isBefore(_lastDay) ? until : _lastDay;
    return _singleDate(
      label: label,
      enabled: !disabled,
      value: value,
      prompt: input['prompt'],
      months: _months,
      min: min,
      max: max,
      onChanged: (picked) {
        final date = picked.start;
        if (date == null) return;
        _update(() {
          _values[name] = date;
          if (input['after'] != null) {
            _ends = true;
            return;
          }
          final DateTime? end = _values['to'];
          if (!_ends || end == null || end.isBefore(date) || end.isAfter(_after(date, 13))) {
            _values['to'] = date;
            _ends = false;
          }
        });
      },
    );
  }
}

// Calendar chrome and accessibility are shared by the leave flow and
// ordinary record fields. Only leave applies the dependent date window.
Widget _singleDate({
  required String label,
  required bool enabled,
  required DateTime? value,
  required String prompt,
  required List<AuraDatePickerMonth> months,
  required ValueChanged<AuraDatePickerValue> onChanged,
  DateTime? min,
  DateTime? max,
  bool optional = false,
  bool includeYear = false,
}) => AuraDatePicker(
  mode: AuraDatePickerMode.single,
  enabled: enabled,
  value: value == null ? AuraDatePickerValue.empty : AuraDatePickerValue(start: value),
  onChanged: onChanged,
  months: months,
  weekdayLabels: const ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  dayLabel: Persona.day,
  dayAccessibilityLabel: _spoken,
  copyBuilder: (mode, selection) => optional && selection.start == null
      ? const AuraDatePickerCopy(footerLabel: 'Use no date', complete: true)
      : _copy(mode, selection),
  clearLabel: 'Clear',
  rangeCrossesBlackoutPrefix: 'Your dates cross',
  unavailableSemanticLabel: 'Unavailable',
  blackoutSemanticLabel: 'Blocked',
  selectedSemanticLabel: 'Selected',
  rangeStartSemanticLabel: 'Start date',
  rangeEndSemanticLabel: 'End date',
  rangeSpanSemanticLabel: 'In range',
  todaySemanticLabel: 'Today',
  minDate: min,
  maxDate: max,
  displayText: value == null
      ? null
      : includeYear
      ? Persona.dated(value)
      : Persona.day(value),
  placeholderText: prompt,
  sheetTitle: label,
  today: Persona.today,
);

DateTime _after(DateTime date, int days) => DateTime(date.year, date.month, date.day + days);

const Locale _en = Locale('en', 'US');

List<AuraDatePickerMonth> _monthWindow(DateTime anchor, int first, int last) => [
  for (int i = first; i <= last; i++)
    AuraDatePickerMonth(
      month: DateTime(anchor.year, anchor.month + i),
      label: Persona.month(DateTime(anchor.year, anchor.month + i)),
    ),
];
final _months = _monthWindow(Persona.today, 0, 5);
final _recordMonths = _monthWindow(Persona.today, -12, 12);

/// The last day of the calendar's last month.
final DateTime _lastDay = DateTime(Persona.today.year, Persona.today.month + 6, 0);

String _spoken(DateTime day) =>
    AuraDateRangeFormat.fullSpoken(day, day, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

AuraDatePickerCopy _copy(AuraDatePickerMode mode, AuraDatePickerValue value) {
  final DateTime? day = value.start;
  if (day == null) {
    return const AuraDatePickerCopy(
      footerLabel: 'Use date',
      complete: false,
      selectionStatus: 'Choose a day',
      incompleteMessage: 'Choose a day',
    );
  }
  return AuraDatePickerCopy(
    footerLabel: Persona.day(day),
    footerSemanticLabel: 'Use ${Persona.day(day)}',
    complete: true,
    selectionStatus: _spoken(day),
  );
}
