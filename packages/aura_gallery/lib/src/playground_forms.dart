part of 'playground.dart';

// DateTime.tryParse normalises impossible dates, such as February 30.
DateTime? _dateValue(String value) {
  final day = DateTime.tryParse(value);
  return day != null && day.toIso8601String().split('T').first == value ? day : null;
}

// Values belong to stable field IDs. Drafts are local to a visit. Other
// screens only see the last applied values, and Design starts a new session.
class _FormState {
  final fields = <String, _Data>{};
  final _committed = <String, String>{};
  final _draft = <String, String>{};
  final _hidden = <String>{};
  final _controllers = <String, TextEditingController>{};
  Set<String> moneyQuestions = {};
  bool preview = false;
  String? selected;

  void dispose() {
    for (final control in _controllers.values) {
      control.dispose();
    }
    _controllers.clear();
  }

  void reset(List<_Data> nodes, bool live, String? selection, Set<String> dollars) {
    selected = selection;
    dispose();
    fields.clear();
    _committed.clear();
    _draft.clear();
    _hidden.clear();
    preview = live;
    moneyQuestions = dollars;
    for (final n in nodes.where((n) => n['type'] == 'question')) {
      fields[n['id']] = n;
    }
  }

  void seed(Map<String, String> answers) {
    // The host resolves answer IDs against the authored layers. A later
    // screen's inputs may still be hidden in the initial projection.
    _draft.addAll(answers);
  }

  String read(String id) => _hidden.contains(id)
      ? ''
      : _draft[id] ?? _committed[id] ?? (preview ? '' : (fields[id]?['initial'] ?? ''));
  String display(String id, {String fallback = ''}) {
    final raw = read(id).trim();
    if (raw.isEmpty) return fallback;
    final field = fields[id];
    if (field?['kind'] == 'date') {
      final day = _dateValue(raw);
      return day == null ? fallback : Persona.dated(day);
    }
    if (field?['kind'] != 'number') return raw;
    final dollars = moneyQuestions.contains(id);
    if (numberIssue(raw, money: dollars) != null) return fallback;
    if (dollars) return _money(double.parse(raw));
    return field?['format'] == 'percent' ? '$raw%' : raw;
  }

  TextEditingController control(String id) =>
      _controllers.putIfAbsent(id, () => TextEditingController(text: read(id)));

  bool visible(_Data node) {
    final id = node['showIf'];
    if (id == null || id == '') return true;
    // A conditional layer stays reachable through Layers even when its
    // starting values keep it hidden on the canvas.
    if (!preview && _walk([node]).any((n) => n['id'] == selected)) return true;
    final current = read(id).trim();
    final test = _cell(node, 'equals');
    return test.isEmpty ? current.isNotEmpty : current == test;
  }

  List<_Data> steps(_Data page) {
    final all = _children(_children(page).first);
    if (!preview) return all;
    return [
      for (final step in all)
        if (step == all.first || step == all.last || visible(step)) step,
    ];
  }

  // Each same-form condition points to an earlier field. One forward pass
  // prevents a hidden answer from activating any later questions.
  void _refresh(_Data page) {
    final shown = steps(page);
    for (final step in _children(_children(page).first)) {
      final active = step == shown.first || step == shown.last || visible(step);
      for (final field in _children(step).where((n) => n['type'] == 'question')) {
        if (active && visible(field)) {
          _hidden.remove(field['id']);
        } else {
          _hidden.add(field['id']);
        }
      }
    }
  }

  void begin(_Data page, {bool restart = false, _Data? row}) {
    for (final q in _walk([page]).where((n) => n['type'] == 'question')) {
      final id = q['id'] as String;
      _draft[id] = row != null && q['writeField'] != ''
          ? _cell(row, q['writeField'])
          : ((restart || page['source'] != '' ? null : _committed[id]) ?? q['initial']);
      _controllers.remove(id)?.dispose();
    }
    _refresh(page);
  }

  void set(_Data page, String id, String value) {
    _draft[id] = value;
    if (page['type'] == 'modal') _refresh(page);
  }

  void discardFields(_Data page) {
    for (final q in _children(page).where((n) => n['type'] == 'question')) {
      final id = q['id'] as String;
      _draft.remove(id);
      _controllers.remove(id)?.dispose();
    }
  }

  void finish(_Data page, {bool apply = false}) {
    for (final q in _walk([page]).where((n) => n['type'] == 'question')) {
      final id = q['id'] as String;
      if (apply) _committed[id] = read(id).trim();
      _hidden.remove(id);
      _draft.remove(id);
    }
  }
}

extension _Forms on _CanvasState {
  _Data? _formParent(_Data form) {
    final visit = _history.lastOrNull;
    if (visit == null || _node(visit.id)?['source'] != form['parentSource']) return null;
    final selected = visit.pick;
    if (selected == null) return _record(_node(visit.id));
    return _rows(form['parentSource']).where((r) => r['@row'] == selected['@row']).firstOrNull;
  }

  void _startForm(_Data page, {int at = 0, bool restart = false}) {
    // A create-only form must not prefill or overwrite a row passed by a link.
    if (page['writeMode'] == 'create') _picks.remove(page['id']);
    final row = restart ? null : _picks[page['id']];
    // Older forms may still point a question at an automatic relationship.
    // Never prefill the internal key or let the draft overwrite it.
    _forms.begin(
      page,
      restart: restart,
      row: row == null
          ? null
          : {
              for (final entry in row.entries)
                if (!_recordLinks.contains((page['source'], entry.key))) entry.key: entry.value,
            },
    );
    _missed = false;
    final all = _children(_children(page).first);
    final shown = _forms.steps(page);
    _step = math.max(0, shown.indexOf(all[at.clamp(0, all.length - 1)]));
  }

  List<String> _optionsFor(_Data n) => n['kind'] == 'select'
      ? [for (final (name, _) in _optionRows(n)) name]
      : (n['options'] as String).split('|').map((s) => s.trim()).where((s) => s.isNotEmpty).toSet().toList();

  bool _moneyQuestion(_Data q) => _forms.moneyQuestions.contains(q['id']);

  AnswerIssue? _dateIssue(_Data q) {
    final form = _form;
    if (form['type'] != 'modal' || _optional(form['source']) == null || _optional(q['writeField']) == null) {
      return null;
    }
    final fields = _model.fields(_doc, form['source']);
    if (!fields.any((f) => f['notBefore'] != null)) return null;
    final answers = {
      for (final item in _walk([form]))
        if (item['type'] == 'question' && item['kind'] == 'date' && _optional(item['writeField']) != null)
          item['writeField'] as String: _forms.read(item['id']).trim(),
    };
    final row = <String, dynamic>{
      for (final field in fields) field['id']: field['defaultValue'],
      if (_picks[form['id']] != null) ...?_record(form),
      ...answers,
    };
    final issue = dateOrderIssue(fields, row, answers.keys);
    if (issue == null || q['writeField'] != issue.field) return null;
    return (rule: 'comparison', message: issue.message);
  }

  AnswerIssue? _issue(_Data q) {
    final v = _forms.read(q['id']).trim();
    if (v.isEmpty) return q['required'] == true ? (rule: 'required', message: 'Required') : null;
    if (q['kind'] == 'date') {
      if (_dateValue(v) == null) return (rule: 'date', message: 'Choose a date');
      return _dateIssue(q);
    }
    if (q['kind'] == 'time' && _timeValue(v) == null) return (rule: 'time', message: 'Enter a time');
    if (q['kind'] == 'number') {
      final issue = numberIssue(v, money: _moneyQuestion(q));
      if (issue != null) return issue;
      final n = double.parse(v);
      final min = _number(q, 'minimum'), max = _number(q, 'maximum');
      if (min != null && n < min) return (rule: 'minimum', message: 'Enter at least $min');
      if (max != null && n > max) return (rule: 'maximum', message: 'Enter no more than $max');
    }
    if (['choices', 'select', 'attachment'].contains(q['kind']) && !_optionsFor(q).contains(v)) {
      return (rule: 'option', message: 'Choose an available option');
    }
    return null;
  }

  Iterable<Map<String, String>> _issues(_Data step) sync* {
    for (final q in _children(step).where(_forms.visible)) {
      if (q['type'] == 'question') {
        final issue = _issue(q);
        if (issue != null) yield {'field': q['id'], 'rule': issue.rule};
      } else if (q['type'] == 'field-shell' &&
          q['required'] == true &&
          _values[_children(q).first['key']] == null) {
        yield {'field': q['id'], 'rule': 'required'};
      }
    }
  }

  bool _valid(_Data step) => _issues(step).isEmpty;

  bool _canContinue(_Data button) {
    if (!_preview || (_custom && _node(_baseId)?['type'] != 'modal')) return true;
    final steps = _steps;
    return button['action'] == 'submit' ? steps.every(_valid) : _valid(steps[_step]);
  }

  void _formAction(String action, _Data? button) {
    final form = _form;
    if (action == 'close') {
      _forms.finish(form);
      _popPage();
      return;
    }
    if (action == 'restart') {
      _startForm(form, restart: true);
      return;
    }
    final steps = _steps;
    if (action == 'back') {
      _missed = false;
      if (_step > 0) _step--;
      return;
    }
    final submit = action == 'submit';
    final invalid = submit ? steps.indexWhere((s) => !_valid(s)) : (_valid(steps[_step]) ? -1 : _step);
    _missed = invalid != -1;
    if (_missed) {
      _step = invalid;
      _journeyStep(form, 'invalid', row: _picks[form['id']], issues: _issues(steps[invalid]));
      return;
    }
    if (submit) {
      if (!_formAllowed(form)) {
        _notice('This record can no longer be changed. Close the form to review it.');
        return;
      }
      if (form['source'] != '') {
        final changes = <String, dynamic>{
          for (final q in _walk([form]))
            if (q['type'] == 'question' && q['writeField'] != '')
              q['writeField'] as String: _forms.read(q['id']).trim(),
        };
        if (changes.keys.any((key) => _recordLinks.contains((form['source'], key))) ||
            _recordLinks.contains((form['parentSource'], form['parentProperty']))) {
          _notice('This form tries to edit an automatic record link. Check the form in Design.');
          return;
        }
        if (changes.isEmpty) {
          _notice('Bind a field to a column before saving.');
          return;
        }
        for (final entry in changes.entries) {
          if (entry.value != '' && !_validState(form['source'], entry.key, entry.value)) return;
        }
        if (!_validState(form['parentSource'], form['parentProperty'], form['parentValue'])) return;
        final index = _picks[form['id']]?['index'];
        if (form['writeMode'] == 'edit' && (index == null || _record(form) == null)) {
          _notice('Open this form from the record you want to edit.');
          return;
        }
        // Check the prospective row, including unchanged or defaulted bounds.
        // A failed check must leave the current record and the draft untouched.
        for (final range in _timeRanges.entries.where((e) => e.key.$1 == form['source'])) {
          final start = range.value['start'], end = range.value['end'];
          if (index != null && !changes.containsKey(start) && !changes.containsKey(end)) continue;
          final table = (_doc['tables'] as List).cast<_Data>().firstWhere((t) => t['id'] == form['source']);
          final fields = (table['fields'] as List).cast<_Data>();
          final row = <String, dynamic>{
            if (index == null)
              for (final f in fields) f['id']: f['defaultValue'],
            if (index != null) ...?_record(form),
            ...changes,
          };
          if (_cell(row, start).isEmpty && _cell(row, end).isEmpty) continue;
          if (!_validTimeRange(row, range.value)) {
            final name = fields.firstWhere((f) => f['id'] == range.key.$2)['name'];
            _journeyStep(
              form,
              'invalid',
              row: _picks[form['id']],
              issues: [
                {'field': range.key.$2, 'rule': 'timeRange'},
              ],
            );
            _notice('Choose a start and a later end on the same day for $name.');
            return;
          }
        }
        final issue = _optional(form['parentSource']) != null
            ? _model.insertRelated(_doc, form, _formParent(form), changes)
            : index == null
            ? _model.insert(_doc, form['source'], changes)
            : _model.save(_doc, form['source'], index, changes);
        if (issue != null) {
          _notice(issue);
          return;
        }
      }
      if (_optional(form['source']) != null && _doc['traceJourney'] == true) {
        final saved = _picks[form['id']] ?? _rows(form['source']).lastOrNull;
        _journeyStep(form, 'saved', row: saved);
      }
      _forms.finish(form, apply: true);
      final target = button?['target'];
      _popPage();
      if (_node(target) != null && target != _baseId) _go(target);
      _result(context, form['toast']);
    } else if (_step + 1 < steps.length) {
      _step++;
    } else {
      _notice('Choose Submit for the last step in Design.');
    }
  }

  Widget _question(BuildContext context, _Data q, _Data? record) {
    final multiline = q['kind'] == 'text' && q['multiline'] == true;
    final max = q['kind'] == 'text' ? int.tryParse(_cell(record, q['maxChars'])) : null;
    final id = q['id'] as String;
    final value = _forms.read(id);
    final kind = q['kind'];
    final enabled = _state(q) != 'disabled';
    final number = kind == 'number';
    final options = ['choices', 'select', 'attachment'].contains(kind) ? _optionsFor(q) : const <String>[];
    final issue = _issue(q);
    final error = _state(q) == 'error' || ((_missed || value.isNotEmpty) && issue != null);
    void change(String v) => _update(() => _forms.set(_form, id, v));
    final errorText = error ? (_optional(q['error']) ?? issue?.message ?? 'Required') : null;
    if (kind == 'choices' && options.length == 2) {
      AuraBinaryChoiceOption<String> choice(String option) =>
          AuraBinaryChoiceOption(value: option, label: option);
      final binary = AuraBinaryChoice<String>(
        question: q['label'],
        contained: true,
        firstOption: choice(options.first),
        secondOption: choice(options.last),
        selectedValue: _state(q) == 'error' ? null : _optional(value),
        onChanged: enabled ? (v) => change(v ?? '') : null,
        divider: false,
        requiredLabel: q['required'] == true ? 'Required' : null,
        errorText: errorText,
      );
      if (_optional(q['help']) == null) return binary;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          binary,
          Text(q['help'], style: context.aura.typography.body(color: context.aura.colors.ink.secondary)),
        ],
      );
    }
    final day = kind == 'date' ? _dateValue(value.trim()) : null;
    final control = switch (kind) {
      'date' => _singleDate(
        label: q['label'],
        enabled: enabled,
        value: day,
        prompt: _optional(q['prompt']) ?? 'Choose a date',
        optional: q['required'] != true,
        includeYear: true,
        months:
            day != null && (day.isBefore(_recordMonths.first.month) || day.isAfter(_recordMonths.last.month))
            ? _monthWindow(day, -12, 12)
            : _recordMonths,
        onChanged: (picked) => change(picked.start?.toIso8601String().split('T').first ?? ''),
      ),
      'time' => AuraTimePicker(
        key: ValueKey(id),
        enabled: enabled,
        use24HourFormat: true,
        value: _timeValue(value.trim()),
        onChanged: (time) => change(time == null ? '' : _hhmm(time.hour, time.minute)),
      ),
      'choices' when options.length >= 3 && options.length <= 6 => AuraChoiceGroup<String>(
        contained: true,
        options: [for (final label in options) AuraSelectionOption(value: label, label: label)],
        value: options.contains(value) ? value : null,
        onChanged: !enabled
            ? null
            : (v) {
                if (v != null) change(v);
              },
      ),
      'select' || 'choices' || 'attachment' => AuraSelectField<String>(
        placeholder:
            _optional(q['prompt']) ?? (kind == 'attachment' ? 'Attach a sample file' : 'Choose an option'),
        selectedOption: !options.contains(value) ? null : AuraSelectOption(value: value, label: value),
        expanded: _values['choosing'] == id,
        loadingLabel: 'Loading',
        onPressed: !enabled || options.isEmpty
            ? null
            : () async {
                if (_values['choosing'] != null) return;
                _update(() => _values['choosing'] = id);
                final choice = await showAuraSelect<String>(
                  context,
                  title: kind == 'attachment' ? 'Sample files' : q['label'],
                  barrierLabel: 'Close list',
                  closeSemanticLabel: 'Close',
                  options: [
                    for (final v in options) AuraSelectOption(value: v, label: v),
                    if (kind == 'attachment' && value.isNotEmpty)
                      const AuraSelectOption(value: '', label: 'Remove attachment'),
                  ],
                  commitMode: AuraSelectCommitMode.immediate,
                  initialValue: options.contains(value) ? value : null,
                );
                if (!mounted || !_preview || _values['choosing'] != id) return;
                _update(() {
                  _values.remove('choosing');
                  if (choice != null) _forms.set(_form, id, choice);
                });
              },
      ),
      _ => AuraTextInput(
        controller: _forms.control(id),
        minLines: multiline ? 4 : 1,
        maxLines: multiline ? 4 : 1,
        maxLength: max != null && max > 0 ? max : null,
        enabled: enabled,
        contentType: number ? AuraTextInputContentType.amount : AuraTextInputContentType.prose,
        signed: number && (_number(q, 'minimum') ?? -1) < 0,
        fractionDigits: number && _moneyQuestion(q) ? 2 : null,
        unit: !number
            ? null
            : _moneyQuestion(q)
            ? 'USD'
            : q['format'] == 'percent'
            ? '%'
            : null,
        placeholder: _optional(q['prompt']),
        onChanged: change,
      ),
    };
    return AuraField(
      label: q['label'],
      requiredLabel: q['required'] == true ? 'Required' : null,
      helpText: _optional(q['help']),
      errorText: errorText,
      fixedHeight: !multiline && control is! AuraChoiceGroup<String>,
      collapseEmptyFoot: multiline || control is AuraSelectField<String>,
      enabled: enabled,
      child: control,
    );
  }

  // Resolve the source at render time. Only declared ports accept overrides.
  // The instance owns selection, so repeated source subtrees need no GlobalKeys.
  _Data _linkedComposition(_Data item, _Data source) {
    final arguments = {for (final n in _children(item)) n['input']: n};
    final outside = _doc['outsideSource']?[item['id']] != null;
    _Data copy(_Data n, bool foreignRow) {
      // A repeat inside the original supplies its own records.
      final disconnected = foreignRow && _optional(n['repeat']) == null;
      final arg = arguments[n['id']];
      final label = _optional(arg?['label']);
      final value = _optional(arg?['value']);
      final column = _optional(arg?['column']);
      final answer = column == null ? _optional(arg?['answer']) : null;
      final content = n['type'] == 'text' || n['type'] == 'badge' || n['type'] == 'avatar';
      return {
        ...n,
        'id': "${item['id']}/${n['id']}",
        'linked': true,
        if (item['longLabels'] == true) 'longLabels': true,
        if (disconnected) ...{
          if (_optional(n['column']) != null) 'column': '',
          if (_optional(n['termColumn']) != null) 'termColumn': '',
          if (_optional(n['until']) != null) 'until': '',
        },
        'label': ?label,
        if (content && column == null && (answer != null || value != null))
          'label': _forms.display(answer ?? '', fallback: value ?? label ?? n['label']),
        'value': ?value,
        if (label != null && n['type'] == 'definition-row') 'termColumn': '',
        if (column != null)
          'column': column
        else if (arg != null && (value != null || answer != null || label != null && content))
          'column': '',
        if (n['type'] == 'badge' && arg != null) 'follow': false,
        if (answer != null || value != null || column != null) ...{'answer': answer ?? '', 'bind': 'literal'},
        if (n['children'] != null)
          'children': _children(n).map((child) => copy(child, disconnected)).toList(),
      };
    }

    return {...copy(source, outside), if (item['elevation'] != 'inherit') 'elevation': item['elevation']};
  }
}
