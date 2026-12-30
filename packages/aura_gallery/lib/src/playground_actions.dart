part of 'playground.dart';

// Occupied intervals are half-open, so consecutive shifts can touch.
bool _overlaps(_Data n, _Data target, List<_Data> rows, [Set<int> reserving = const {}]) {
  if (n['statusField'] == '' || n['startField'] == n['endField'] || _optional(n['reserved']) == null) {
    return true;
  }
  final group = _optional(n['overlapGroup']);
  final key = group == null ? null : _cell(target, group);
  if (key != null && key.trim().isEmpty) return true;
  final start = _hour(target, n['startField']);
  final end = _hour(target, n['endField']);
  final day = _cell(target, n['dayField']);
  if (day.isEmpty || start == null || end == null || start >= end) return true;
  return rows.any((other) {
    if (other['index'] == target['index'] ||
        _cell(other, n['dayField']) != day ||
        (!reserving.contains(other['index']) && !_matches(_cell(other, n['statusField']), n['reserved']))) {
      return false;
    }
    if (group != null) {
      final otherKey = _cell(other, group);
      if (otherKey.trim().isEmpty) return true;
      if (otherKey != key) return false;
    }
    final from = _hour(other, n['startField']);
    final to = _hour(other, n['endField']);
    return from == null || to == null || from >= to || (from < end && start < to);
  });
}

// A batch can create a conflict between two previously available rows.
// Check all proposed reservations before enabling any part of the write.
bool _blocksIntervals(_Data n, List<_Data> targets, List<_Data> rows) {
  final reserving =
      targets.length > 1 &&
          n['effect'] == 'set' &&
          n['property'] == n['statusField'] &&
          _matches(n['setValue'], n['reserved'])
      ? targets.map((row) => row['index'] as int).toSet()
      : const <int>{};
  return targets.any((r) => _overlaps(n, r, rows, reserving));
}

extension _RecordActions on _CanvasState {
  // Keep filters and writes on the stored status. A readout can show a
  // temporary conflict using the very same rule that disables the action.
  String _readout(_Data? row, String column) {
    if (row != null) {
      // Internal record keys are for joins only, never content or search.
      if (_recordLinks.contains((row['tableId'], column))) return '';
      final range = _timeRanges[(row['tableId'], column)];
      if (range != null) return _rangeReadout(row, range, _cell(row, column));
      if (_dateColumns.contains((row['tableId'], column))) {
        final date = _dateValue(_cell(row, column));
        if (date != null) return Persona.dated(date);
      }
      if (_moneyColumns.contains((row['tableId'], column))) {
        final value = _number(row, column);
        if (value != null) return _money(value);
      }
      for (final rule in _availability) {
        if (rule['source'] == row['tableId'] &&
            rule['statusField'] == column &&
            _included(rule, row) &&
            _overlaps(rule, row, _rows(rule['source']))) {
          return rule['overlapLabel'];
        }
      }
    }
    return _cell(row, column);
  }

  void _result(BuildContext context, String message, [bool Function()? undo]) {
    _records.toast?.dismiss();
    if (message.isEmpty) return;
    _records.toast = showAuraToast(
      context,
      message: message,
      tone: AuraBannerTone.success,
      actionLabel: undo == null ? null : 'Undo',
      onAction: undo == null
          ? null
          : () {
              if (mounted && _preview && undo()) _update(() {});
            },
    );
  }

  Future<void> _deleteFormRow(BuildContext context, _Data button) async {
    final form = _form;
    final row = _picks[_baseId];
    if (row == null || form['source'] == '' || _records.busy != null) return;
    final session = _records.session;
    final yes = await showAuraConfirmDialog(
      context,
      title: 'Remove this record?',
      confirmLabel: button['label'],
      cancelLabel: 'Cancel',
      tone: AuraConfirmDialogTone.destructive,
    );
    if (!context.mounted || session != _records.session || yes != true || _baseId != form['id']) return;
    if (!_formAllowed(form)) {
      _notice('This record can no longer be changed. Close the form to review it.');
      return;
    }
    final result = _model.change(_doc, form['source'], {row['index']: null});
    if (result.issue != null) {
      _notice(result.issue!);
      return;
    }
    _update(() {
      _forms.finish(form);
      _records.selected[form['source']]?.remove(row['index']);
      _popPage();
    });
    _result(context, 'Record removed', result.undo);
  }

  // A guarded form can be reached through more than one route. Check the
  // selected record at entry and read it again before each write.
  bool _allows(_Data item, _Data? row) {
    if (!_availableToViewer(item)) return false;
    for (final pair in [('where', 'matches'), ('andWhere', 'andMatches')]) {
      final field = _optional(item[pair.$1]);
      if (field == null) continue;
      if (row == null || _optional(item[pair.$2]) == null || _cell(row, field).isEmpty) return false;
    }
    return row == null || _included(item, row);
  }

  bool _availableToViewer(_Data item) =>
      !_preview ||
      ((_doc['blockedWrites'] as List?)?.contains(item['id']) != true &&
          (_optional(item['availableTo']) == null || item['availableTo'] == _doc['participant']));

  bool _canOpenForm(_Data form, _Data? row) {
    final source = _optional(form['parentSource']) ?? form['source'];
    if (_optional(form['parentSource']) != null && row?['tableId'] != source) return false;
    final current = row?['tableId'] == source ? row : null;
    if (!_allows(form, current)) return false;
    if (!_preview || _optional(form['source']) == null) return true;
    final related = _optional(form['parentSource']) != null;
    final create = related || form['writeMode'] == 'create' || current == null;
    return _model.parentIssue(
          _doc,
          form['source'],
          related
              ? {form['relation'] as String: current?[form['parentKey']]}
              : create
              ? null
              : current,
          creating: create,
        ) ==
        null;
  }

  bool _formAllowed(_Data form) =>
      _canOpenForm(form, _optional(form['parentSource']) == null ? _record(form) : _formParent(form));

  bool _validState(dynamic table, dynamic field, dynamic value) {
    final choices = _states[(table, field)];
    if (choices == null || choices.contains(value)) return true;
    _notice('Choose a state defined in Data before saving.');
    return false;
  }

  // Show the same subset in Design and Preview. A selected hidden layer
  // can still be inspected from the tree without showing every alternative.
  bool _showAction(_Data n, _Data? row) {
    if (!_availableToViewer(n)) return false;
    if (n['type'] == 'button' && _preview) {
      if (!_allows(n, row)) return false;
      final target = n['navigation'] == 'open' ? _node(n['target']) : null;
      return target == null || target['type'] != 'modal' || _canOpenForm(target, row);
    }
    if (n['type'] != 'record-action' || n['scope'] != 'row') return true;
    if (!_preview && (_selected == n['id'] || row == null)) return true;
    if (_preview && n['effect'] != 'notice' && _model.parentIssue(_doc, n['source'], row) != null) {
      return false;
    }
    return row != null && row['tableId'] == n['source'] && _included(n, row);
  }

  Widget _recordAction(BuildContext context, _Data n, _Data? row) {
    if (!_availableToViewer(n)) return const SizedBox.shrink();
    final source = n['source'] as String;
    // A repeated button already has its row. Only materialize the full table
    // for operations that actually inspect sibling records.
    final pair = n['effect'] == 'set' && n['scope'] == 'row' ? n['pair'] : 'none';
    final single =
        n['scope'] == 'row' && n['effect'] != 'exclusive' && n['checkOverlap'] != true && pair == 'none';
    final rows = single ? <_Data>[?row] : _rows(source);
    final selected = _records.selected[source] ?? const <int>{};
    final scope = n['scope'];
    final targets = rows
        .where(
          (r) =>
              _included(n, r) &&
              switch (scope) {
                'selected' => selected.contains(r['index']),
                'row' => row?['tableId'] == source && row?['index'] == r['index'],
                _ => true,
              },
        )
        .toList();
    if (_preview && scope == 'row' && targets.isEmpty) return const SizedBox.shrink();
    final effect = n['effect'];
    final redundant =
        effect == 'set' &&
        pair == 'none' &&
        _optional(n['historyTable']) == null &&
        _optional(n['property']) != null &&
        targets.isNotEmpty &&
        targets.every((r) => _cell(r, n['property']) == (n['setValue'] as String).trim());
    final chosen =
        effect == 'exclusive' && targets.length == 1 && _cell(targets.first, n['property']) == n['setValue'];
    final candidates = pair != 'none' && targets.length == 1
        ? rows
              .where(
                (r) =>
                    _matches(_cell(r, n['pairField']), n['pairValue']) &&
                    r['index'] != targets.single['index'] &&
                    _cell(r, n['pairName']).isNotEmpty &&
                    (pair == 'choose' || _cell(r, n['pairName']) == _cell(targets.single, n['pairWrite'])),
              )
              .toList()
        : const <_Data>[];
    final needsRows = _optional(n['countTable']) != null;
    final limit = _number(n, 'ceiling');
    final blocked =
        targets.isNotEmpty &&
        ((n['limitField'] != '' &&
                (limit == null ||
                    targets.any((r) => _number(r, n['limitField']) == null) ||
                    targets.fold<num>(0, (sum, r) => sum + _number(r, n['limitField'])!) > limit)) ||
            (needsRows && targets.any((r) => !_model.hasRequiredRows(_doc, n, r))) ||
            (n['checkOverlap'] == true && _blocksIntervals(n, targets, rows)) ||
            (pair != 'none' &&
                (candidates.isEmpty ||
                    candidates.map((r) => _cell(r, n['pairName'])).toSet().length != candidates.length)));
    final id = (n['id'] as String) + (scope == 'row' ? '/${row?['index']}' : '');
    final failed = _records.failed == id;
    final disabled =
        blocked ||
        redundant ||
        chosen ||
        targets.isEmpty ||
        _records.busy != null ||
        (effect == 'exclusive' && targets.length != 1) ||
        (['set', 'exclusive'].contains(effect) && n['property'] == '') ||
        (pair != 'none' && (n['pairField'] == '' || n['pairWrite'] == '' || n['pairWrite'] == n['property']));
    final count = scope == 'selected' && targets.isNotEmpty ? ' (${targets.length})' : '';
    final label = failed
        ? 'Retry$count'
        : chosen
        ? 'Selected'
        : '${n['label']}$count';
    final button = AuraButton(
      label: label,
      variant: AuraButtonVariant.values.byName(n['variant']),
      full: true,
      loading: _records.busy == id,
      onPressed: disabled || _state(n) == 'disabled'
          ? null
          : !_preview
          ? _noop
          : () => _applyRecords(context, n, id, rows, targets, candidates, row?['rowLabel']),
    );
    if (!failed && (!blocked || n['blocked'] == '')) return button;
    final warning = failed
        ? (n['response'] == 'offline' ? 'Offline. Reconnect and retry.' : 'Update failed. Nothing changed.')
        : n['blocked'] as String;
    return Column(
      spacing: context.aura.spacing.s2,
      children: [
        AuraInlineAlert(message: warning, tone: AuraBannerTone.warning),
        button,
      ],
    );
  }

  Future<void> _applyRecords(
    BuildContext context,
    _Data n,
    String id,
    List<_Data> rows,
    List<_Data> targets,
    List<_Data> candidates,
    String? rowLabel,
  ) async {
    if (_records.busy != null || !_availableToViewer(n)) return;
    final session = _records.session;
    final page = _baseId;
    final revision = _model.revision;
    final visit = _visit;
    bool live() => mounted && visit == _visit && session == _records.session && _preview && page == _baseId;
    _Data? related;
    if (candidates.isNotEmpty && n['pair'] == 'linked') related = candidates.single;
    if (candidates.isNotEmpty && n['pair'] == 'choose') {
      final choice = await showAuraSelect<String>(
        context,
        title: n['label'],
        barrierLabel: 'Close list',
        closeSemanticLabel: 'Close',
        commitMode: AuraSelectCommitMode.immediate,
        options: [
          for (final r in candidates)
            AuraSelectOption(value: '${r['index']}', label: _cell(r, n['pairName'])),
        ],
      );
      if (!context.mounted || !live() || choice == null) return;
      related = candidates.firstWhere((r) => '${r['index']}' == choice);
    }
    final paired = related == null ? null : _cell(related, n['pairName']);
    final relatedIndex = related?['index'];
    final prompt = _optional(n['reasonLabel']);
    String answer = '';
    if (prompt != null) {
      final value = await showAuraSheet<String>(
        context,
        barrierLabel: 'Go back',
        builder: (_) => _DecisionSheet(
          title: _optional(n['confirm']) ?? n['label'],
          subtitle: rowLabel,
          label: prompt,
          commit: n['label'],
          invalid: () {
            if (live()) _journeyStep(n, 'invalid', row: targets.singleOrNull, inSheet: true);
          },
        ),
      );
      if (!context.mounted || !live() || value == null) return;
      answer = value;
    } else if (n['confirm'] != '') {
      final yes = await showAuraConfirmDialog(
        context,
        title: n['confirm'],
        message: paired ?? (n['scope'] == 'row' ? rowLabel : null),
        confirmLabel: n['label'],
        cancelLabel: 'Go back',
      );
      if (!context.mounted || !live() || yes != true) return;
    }
    void finish() {
      if (!live() || !context.mounted) return;
      _update(() {
        _records.busy = null;
        if (revision != _model.revision || !_availableToViewer(n)) {
          _notice('The record changed. Review it before deciding.');
          return;
        }
        if (['fail', 'offline'].contains(n['response']) && _records.retried.add(id)) {
          _records.failed = id;
          _journeyStep(n, n['response'], row: targets.singleOrNull);
          return;
        }
        final table = n['source'] as String;
        final effect = n['effect'];
        if (effect == 'set' || effect == 'exclusive') {
          if (_recordLinks.contains((table, n['property'])) ||
              (relatedIndex != null &&
                  (_recordLinks.contains((table, n['pairWrite'])) ||
                      (n['pairSet'] != '' && _recordLinks.contains((table, n['pairField'])))))) {
            _notice('This action tries to edit an automatic record link. Check the action in Design.');
            return;
          }
          if (!_validState(table, n['property'], n['setValue'])) return;
          if (effect == 'exclusive' && !_validState(table, n['property'], n['otherValue'])) return;
          if (relatedIndex != null &&
              n['pairSet'] != '' &&
              !_validState(table, n['pairField'], n['pairSet'])) {
            return;
          }
        }
        bool Function()? undo;
        final history = _optional(n['historyTable']) != null;
        if (history || prompt != null || _optional(n['historyParent']) != null) {
          if (_recordLinks.contains((n['historyTable'], n['historyActor'])) ||
              _recordLinks.contains((n['historyTable'], n['historyReason'])) ||
              _recordLinks.contains((n['historyTable'], n['historyResult']))) {
            _notice('Keep decision history separate from other record links.');
            return;
          }
          if (targets.length != 1) {
            _notice('Decide on one record at a time.');
            return;
          }
          final error = _model.decide(_doc, n, targets.single, answer);
          if (error != null) {
            _notice(error);
            return;
          }
        } else if (effect != 'notice') {
          final result = _model.change(_doc, table, {
            if (relatedIndex != null && n['pairSet'] != '')
              relatedIndex: {n['pairField'] as String: n['pairSet']},
            if (effect == 'exclusive')
              for (final r in rows)
                if (_included(n, r)) r['index']: {n['property'] as String: n['otherValue']},
            for (final r in targets)
              r['index']: effect == 'remove'
                  ? null
                  : {n['property'] as String: n['setValue'], n['pairWrite'] as String: ?paired},
          });
          if (result.issue != null) {
            _notice(result.issue!);
            return;
          }
          undo = result.undo;
          _records.selected.remove(table);
        }
        if (effect != 'notice') {
          _journeyStep(n, 'changed', row: targets.singleOrNull);
        }
        final message = effect == 'notice' ? _optional(_cell(targets.first, n['messageField'])) : null;
        _result(
          context,
          message ?? n['toast'],
          n['undoable'] == true && undo != null
              ? () {
                  if (!undo!()) return false;
                  _journeyStep(n, 'undo', row: targets.singleOrNull);
                  return true;
                }
              : null,
        );
        if (n['closeAfter'] == true) _popPage();
      });
    }

    _records.failed = null;
    _records.toast?.dismiss();
    if (n['response'] == 'instant') {
      finish();
      return;
    }
    _update(() => _records.busy = id);
    _records.pending = Timer(const Duration(milliseconds: 800), finish);
  }
}

// Keep the field local to the sheet. Cancel, changing participants and
// restarting Preview must never publish or reuse an unfinished answer.
class _DecisionSheet extends StatefulWidget {
  const _DecisionSheet({
    required this.title,
    required this.subtitle,
    required this.label,
    required this.commit,
    required this.invalid,
  });
  final String title, label, commit;
  final String? subtitle;
  final VoidCallback invalid;
  @override
  State<_DecisionSheet> createState() => _DecisionSheetState();
}

class _DecisionSheetState extends State<_DecisionSheet> {
  final answer = TextEditingController();
  bool missing = false;
  @override
  void dispose() {
    answer.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    void cancel() => Navigator.of(context).pop();
    void submit() {
      if (answer.text.trim().isEmpty) {
        setState(() => missing = true);
        widget.invalid();
        return;
      }
      Navigator.of(context).pop(answer.text.trim());
    }

    return AuraSheet(
      fitContent: true,
      head: AuraSheetHeader(
        title: widget.title,
        subtitle: widget.subtitle,
        closeSemanticLabel: 'Close',
        onClose: cancel,
      ),
      body: [
        AuraField(
          label: widget.label,
          requiredLabel: 'Required',
          fixedHeight: false,
          errorText: missing ? 'Enter an answer to continue.' : null,
          child: AuraTextInput(
            controller: answer,
            contentType: AuraTextInputContentType.prose,
            minLines: 2,
            maxLines: 4,
            maxLength: 500,
            onChanged: (value) {
              if (missing && value.trim().isNotEmpty) setState(() => missing = false);
            },
          ),
        ),
      ],
      footer: AuraSheetActions(
        secondary: AuraSheetAction(label: 'Go back', onPressed: cancel),
        primary: AuraSheetAction(label: widget.commit, onPressed: submit),
      ),
    );
  }
}

// Submit only the values on the current review screen. The host checks the
// ticket, bindings and current offer before acknowledging a navigation.
extension _Operations on _CanvasState {
  // An acknowledged operation can take the reader back to a long list.
  // Follow only its own row on a timeline using the same source table.
  Future<void> _revealSubmission(_Data page, _Data? record, bool clearToast) async {
    final index = record?['index'];
    final board = _node(_baseId);
    if (_raised || index is! int || board == null || board['type'] != 'board') return;
    final timeline = _children(board)
        .where(
          (node) =>
              node['type'] == 'timeline' &&
              node['source'] == page['source'] &&
              _walk(_children(node)).any((n) => n['type'] == 'entry-badge' && n['revealSubmitted'] == true),
        )
        .firstOrNull;
    if (timeline == null) return;
    final key = GlobalKey();
    _submitted = (timeline: timeline['id'] as String, row: index, key: key);
    final visit = _visit;
    final run = _doc['run'];
    // ScenePage measures its navigation and pinned rail on the first
    // layout. Scroll against the resulting viewport, before user input.
    await WidgetsBinding.instance.endOfFrame;
    await WidgetsBinding.instance.endOfFrame;
    if (!mounted || _submitted?.key != key) return;
    _submitted = null;
    if (_visit == visit && _doc['run'] == run && _baseId == board['id'] && !_raised) {
      _reveal(key, clearToast: clearToast);
    }
  }

  Future<void> _operate(_Data item, _Data? record) async {
    final page = _node(_raised ? _sheetId : _baseId);
    if (page == null) return;
    final questions = _children(page).where((n) => n['type'] == 'question' && _forms.visible(n));
    if (questions.any((n) => _issue(n) != null)) {
      _update(() => _missed = true);
      return;
    }
    final source = item['selection'];
    final picks = _records.selected[source]?.toList() ?? <int>[];
    if (source != null && picks.isEmpty) {
      _notice('Go back and make a selection first.');
      return;
    }
    final detail = jsonEncode([
      item['ticket'],
      item['id'],
      record?['index'],
      picks,
      {
        for (final n in questions)
          if (n['writeField'] != '') n['writeField']: _forms.read(n['id']),
      },
    ]);
    if (item['confirmation'] != null) {
      final sheet = _raised;
      final projection = _doc['projection'];
      if (sheet) _update(() => _confirmingSheet = true);
      final yes = await showAuraConfirmDialog(
        context,
        title: item['confirmation'],
        message: item['explanation'],
        confirmLabel: item['label'],
        cancelLabel: item['cancelLabel'] ?? 'Go back',
        tone: item['confirmDestructive'] == true || item['variant'] == 'destructive'
            ? AuraConfirmDialogTone.destructive
            : AuraConfirmDialogTone.neutral,
      );
      if (!mounted || projection != _doc['projection']) return;
      if (sheet) _update(() => _confirmingSheet = false);
      if (yes != true) return;
    }
    final handled = !widget.host.dispatchEvent(
      web.CustomEvent('aura:operation', web.CustomEventInit(detail: detail.toJS, cancelable: true)),
    );
    if (!handled || !mounted || item['renew'] != null) return;
    if (item['target'] != '') {
      // Acknowledged submissions consume only this task's draft. Back,
      // service errors and visits by other participants retain their input.
      if (source != null) _records.selected.remove(source);
      _forms.discardFields(page);
      _go(item['target'], row: record, source: page['source']);
      unawaited(_revealSubmission(page, record, _optional(item['toast']) != null));
      if (item['target'] == _layers.first['id']) _history.clear();
    }
    if (_optional(item['toast']) != null) {
      _records.toast?.dismiss();
      _records.toast = showAuraToast(
        context,
        message: item['toast'],
        tone: item['variant'] == 'primary' ? AuraBannerTone.success : AuraBannerTone.info,
      );
    }
  }
}
