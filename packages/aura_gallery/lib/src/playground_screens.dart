part of 'playground.dart';

// Keep reading order and the screen's own scroller. Chrome and split
// panes still use the whole viewport.
const _readingWidth = 720.0;
Widget _measure(Widget child) => Align(
  alignment: Alignment.topCenter,
  heightFactor: 1,
  child: SizedBox(width: _readingWidth, child: child),
);

class _Decision {
  bool? confirmed;
  bool missed = false;
  final answers = <String, bool>{};
}

// A sheet can be edited by itself or opened above another authored page.
// Preview owns the selected rows, edits and answers until returning to Design.
extension _Screens on _CanvasState {
  // Keep partial answers when the sheet closes. A different record has
  // its own decision and must never inherit a previous record's approval.
  _Decision get _decision =>
      _decisions.putIfAbsent((_baseId, _record(_node(_baseId))?['index'] as int?), _Decision.new);
  Map<String, bool> get _answers => _decision.answers;

  void _go(dynamic target, {_Data? row, dynamic source, bool replaceDetail = false}) {
    if (!_preview) return;
    final next = _node(target);
    if (next == null) return;
    _update(() {
      _records.cancelAction();
      if (replaceDetail) {
        while (_history.isNotEmpty && _history.last.id == target) {
          _history.removeLast();
        }
      }
      if (!replaceDetail && next['type'] != 'sheet' && _baseId != null) {
        _history.add((id: _baseId!, pick: _picks[_baseId], step: _step));
      }
      _picks.remove(target);
      if (row != null && source == next['source']) _picks[target] = {...row, 'single': true};
      if (next['type'] == 'sheet') {
        _sheetId = target;
        _raised = true;
      } else {
        if (next['type'] == 'board') _activity.reset();
        if (next['type'] == 'modal') _startForm(next);
        _baseId = target;
        _raised = false;
        _sheetId = null;
      }
    });
  }

  void _popPage() {
    _records.cancelAction();
    if (_history.isNotEmpty) {
      final prev = _history.removeLast();
      _baseId = prev.id;
      _step = prev.step;
      if (prev.pick != null) {
        _picks[prev.id] = prev.pick!;
      } else {
        _picks.remove(prev.id);
      }
    } else {
      _baseId = _layers.where((n) => n['type'] == 'board').firstOrNull?['id'] ?? _baseId;
    }
    _raised = false;
    _sheetId = null;
    _missed = false;
  }

  Widget _screens(BuildContext context) {
    final page = _node(_baseId);
    final sheet = _node(_sheetId);
    final wide = MediaQuery.sizeOf(context).width >= 700;
    final master = wide && page?['type'] == 'full-page'
        ? _history.reversed.map((h) => _node(h.id)).where((p) => p?['type'] == 'board').firstOrNull
        : page;
    final beside = wide && master?['type'] == 'board'
        ? _children(master!)
              .where(
                (c) =>
                    c['type'] == 'collection' &&
                    c['beside'] == true &&
                    c['interaction'] == 'open' &&
                    (page == master || c['target'] == page?['id']) &&
                    _node(c['target'])?['type'] == 'full-page',
              )
              .firstOrNull
        : null;
    final detail = _node(beside?['target']);
    final base = page == null
        ? const SizedBox.expand()
        : detail != null && master != null
        ? Row(
            children: [
              Expanded(flex: 5, child: _board(context, master)),
              Expanded(
                flex: 6,
                child: page == master
                    ? Center(
                        child: Text(
                          'Select a record',
                          style: context.aura.typography.body(color: context.aura.colors.ink.secondary),
                        ),
                      )
                    : _fullPage(context, detail),
              ),
            ],
          )
        : page['type'] == 'modal'
        ? _modal(context)
        : page['type'] == 'full-page'
        ? _fullPage(context, page)
        : _board(context, page);
    return Stack(
      fit: StackFit.expand,
      children: [
        IgnorePointer(ignoring: _raised, child: base),
        if (sheet != null) RaisedInPlace.sheet(shown: _raised, child: _sheet(context, sheet)),
      ],
    );
  }

  Widget _board(BuildContext context, _Data page) {
    final children = _children(page);
    final record = _record(page);
    final floating = children.where((n) => n['type'] == 'action-stack' || n['type'] == 'fab').firstOrNull;
    final top = children.where((n) => n['type'] == 'top-nav').firstOrNull;
    final bottom = children.where((n) => n['type'] == 'nav-pill').firstOrNull;
    final pinned = children
        .where((n) => n['type'] == 'sequence-rail' && n['source'] != '' && n['pin'] == true)
        .firstOrNull;
    final screen = ScenePage(
      // Design may have scrolled a conditional layer into view. A fresh
      // preview should always start at the top of the authored screen.
      key: ValueKey((page['id'], _preview)),
      top: top == null ? null : _layer(context, top),
      bar: bottom == null ? null : _layer(context, bottom),
      maxBodyWidth: _readingWidth,
      page: AuraScreen(
        // Top navigation already reserves the device's status area.
        padTop: top == null && page['underStatus'] == true
            ? MediaQuery.paddingOf(context).top + context.aura.spacing.s7
            : null,
        fab: floating == null ? null : _layer(context, floating, record: record),
        pinned: pinned == null ? null : _layer(context, pinned),
        children: [
          for (final item in children)
            if (item != top &&
                item != bottom &&
                item != pinned &&
                item != floating &&
                _forms.visible(item) &&
                _showAction(item, record))
              if (const [
                    'sequence-rail',
                    'switch',
                    'timeline',
                    'definition-row',
                    'activity-list',
                    'quick-links',
                  ].contains(item['type']) &&
                  item['inset'] != true)
                _layer(context, item, record: record).fullBleed()
              else
                _layer(context, item, record: record),
        ],
      ),
    );
    // Keep the desktop scrollbar out of the backdrop sampled by the
    // floating glass. The phone still responds to wheel, touch and keys.
    return floating == null
        ? screen
        : ScrollConfiguration(
            behavior: ScrollConfiguration.of(context).copyWith(scrollbars: false),
            child: screen,
          );
  }

  Widget _sheet(BuildContext context, _Data sheet) {
    final s = context.aura.spacing;
    final record = _record(sheet);
    final children = _children(sheet);
    final header = children.where((n) => n['type'] == 'sheet-header').firstOrNull;
    final footer = children.where((n) => n['type'] == 'sheet-actions').firstOrNull;
    final body = children.where((n) => n != header && n != footer);
    Widget inset(Widget child) => Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
      child: child,
    );
    Widget draw(_Data n) => _layer(context, n, record: record);
    return AuraSheet(
      key: ValueKey(sheet['id']),
      head: header == null ? _hint(context, 'Add a sheet header') : draw(header),
      fitContent: sheet['height'] == 'fit',
      initialDetent: sheet['height'] == 'full' ? AuraSheetDetent.full : AuraSheetDetent.half,
      body: [
        if (sheet['gutters'] == true)
          inset(
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: s.s3,
              children: body.map(draw).toList(),
            ),
          )
        else
          for (final item in body) item['type'] == 'big-number' ? inset(draw(item)) : draw(item),
      ],
      footer: footer == null ? null : draw(footer),
    );
  }

  Widget _fullPage(BuildContext context, _Data page) {
    final children = _children(page);
    final record = _record(page);
    final dates = _window(page, record);
    final footer = children.where((i) => i['type'] == 'action-row' && i['variant'] == 'footer').firstOrNull;
    final visible = children
        .where((n) => n != footer && _forms.visible(n) && _showAction(n, record))
        .toList();
    // The modal stacks blocks with zero gap. Headers and rows supply their
    // own spacing, but adjacent free-standing blocks need a separation.
    bool needsSpace(_Data n) => !const {
      'section-header',
      'definition-row',
      'section-container',
      'list-row',
      'switch',
    }.contains(n['type']);
    Widget block(_Data item) {
      final child = _layer(context, item, record: record, contained: true);
      return item['type'] == 'section-header' ? child : _measure(child);
    }

    return AuraFullScreenModal(
      key: ValueKey(page['id']),
      title: dates == null ? page['title'] : _rangeLabel(dates),
      subtitle: _optional(page['sub']),
      badgeLabel: _optional(page['badgeColumn'] == '' ? page['badge'] : _cell(record, page['badgeColumn'])),
      closeSemanticLabel: 'Close',
      onClose: () {
        if (_preview) _update(_popPage);
      },
      body: [
        for (final (index, item) in visible.indexed) ...[
          if (index > 0 && needsSpace(visible[index - 1]) && needsSpace(item))
            SizedBox(height: context.aura.spacing.grouped),
          block(item),
        ],
      ],
      footer: footer == null ? null : _layer(context, footer, record: record),
    );
  }

  Widget _header(_Data item, _Data? record) {
    final date = DateTime.tryParse(_cell(record, item['column']));
    return AuraSheetHeader(
      title: date == null ? item['label'] : Persona.title(date),
      subtitle: _optional(item['sub']),
      badgeLabel: _optional(item['badge']),
      badgeTone: item['tone'] == 'default'
          ? AuraBadgeTone.neutral
          : AuraBadgeTone.values.byName(item['tone']),
      closeSemanticLabel: 'Close',
      onClose: () {
        if (_preview && _node(_baseId) != null) _update(() => _raised = false);
      },
    );
  }

  Widget _questions(_Data item) {
    final id = item['id'];
    return AuraBinaryChoice<bool>(
      question: item['label'],
      firstOption: AuraBinaryChoiceOption(value: true, label: item['first']),
      secondOption: AuraBinaryChoiceOption(value: false, label: item['second']),
      selectedValue: _state(item) == 'error' ? null : _answers[id],
      onChanged: _state(item) == 'disabled'
          ? null
          : (answer) => _update(() {
              if (answer == null) {
                _answers.remove(id);
              } else {
                _answers[id] = answer;
              }
            }),
      divider: item['divider'],
      errorText: (_decision.missed && !_answers.containsKey(id)) || _state(item) == 'error'
          ? item['error']
          : null,
    );
  }

  Widget _actions(BuildContext context, _Data item, _Data? row) {
    final sheet = _node(_sheetId)!;
    final questions = _children(sheet).where((n) => n['type'] == 'binary-choice');
    final given = questions.where((n) => _answers.containsKey(n['id'])).length;
    final complete = given == questions.length;
    final confirm = item['behavior'] == 'confirm';
    final from = _number(row, item['copyFrom']);
    final hasCopy = item['copyFrom'] != '' && item['copyTo'] != '' && from != null && row != null;
    final value = from == null
        ? ''
        : item['clock'] == true
        ? _clock(from)
        : from.toString();
    return AuraSheetActions(
      status: confirm ? '$given of ${questions.length} ${item['counter']}' : null,
      statusTone: _decision.missed && !complete ? AuraSheetStatusTone.negative : AuraSheetStatusTone.neutral,
      primary: AuraSheetAction(
        loading: _state(item) == 'loading',
        label: item['label'],
        onPressed: () {
          if (!_preview || item['behavior'] == 'none') return;
          _update(() {
            if (confirm && !complete) {
              _decision.missed = true;
              return;
            }
            if (item['behavior'] == 'save') {
              if (!hasCopy || _cell(row, item['copyTo']).isEmpty) return;
              _model.save(sheet['source'], row['index'], {
                item['copyTo'] as String: _cell(row, item['copyTo']),
                if (item['clearField'] != '' && item['clearField'] != item['copyTo'])
                  item['clearField'] as String: '',
              });
            }
            if (confirm && _baseId != null) _decision.confirmed = true;
            if (_node(_baseId) != null) _raised = false;
          });
        },
      ),
      secondary: item['secondary'] == ''
          ? null
          : AuraSheetAction(
              label: _suffix(item['secondary'], value),
              onPressed: !hasCopy || _cell(row, item['copyTo']).isNotEmpty
                  ? null
                  : () {
                      _update(
                        () => _picks[sheet['id']] = {
                          ...row,
                          item['copyTo'] as String: _cell(row, item['copyFrom']),
                        },
                      );
                      if (item['toast'] != '') {
                        showAuraToast(
                          context,
                          message: _suffix(item['toast'], value),
                          tone: AuraBannerTone.success,
                        );
                      }
                    },
            ),
    );
  }

  Widget _action(_Data item) {
    final confirm = item['action'] == 'confirm';
    final footer = item['variant'] == 'footer';
    final rail = _node(item['rail']) ?? _node(_baseId);
    final row = _record(rail);
    final initial = item['settledField'] == ''
        ? item['settled'] == true
        : _cell(row, item['settledField']).isNotEmpty;
    final done = confirm && (_decision.confirmed ?? initial);
    final summary = item['sumSource'] != '';
    final title = summary ? _suffix(_amount(item, _boundsFor(item)), item['suffix']) : item['label'];
    final sub = item['railStatus'] != '' ? _cell(row, item['railStatus']) : item['sub'];
    return AuraActionRow(
      title: done ? item['doneTitle'] : title,
      sub: done ? item['doneSub'] : sub,
      cta: done ? item['undoLabel'] : item['cta'],
      icon: done
          ? null
          : confirm
          ? AuraIconName.pendingActions
          : AuraIconName.values.byName(item['art']),
      art: footer ? null : AuraActionRowArt.values.byName(item['art']),
      variant: footer ? AuraActionRowVariant.fullBleed : AuraActionRowVariant.values.byName(item['variant']),
      tone: done ? AuraActionRowTone.settled : AuraActionRowTone.brand,
      actionStyle: done ? AuraActionRowActionStyle.text : AuraActionRowActionStyle.solid,
      busy: _state(item) == 'busy',
      error: _state(item) == 'error',
      onPressed: () {
        if (!_custom) {
          _act(item['action']);
          return;
        }
        if (!_preview && item['action'] == 'open' && _node(item['target']) != null) {
          widget.host.dispatchEvent(
            web.CustomEvent('aura:open-modal', web.CustomEventInit(detail: (item['target'] as String).toJS)),
          );
          return;
        }
        if (!_preview || item['action'] == 'none') return;
        if (done) {
          _update(() {
            _decision.confirmed = false;
            _answers.clear();
            _decision.missed = false;
          });
        } else {
          _go(item['target'], row: row, source: rail?['source']);
        }
      },
    );
  }

  Widget _milestones(BuildContext context, _Data item, _Data? record) {
    final steps = _children(item);
    if (steps.length < 3) return _hint(context, 'Add ${3 - steps.length} more steps');
    AuraStep step(_Data n) {
      final value = _cell(record, n['column']);
      final hour = _number(record, n['column']);
      String time(num hour) {
        final at = hour + (_number(record, n['offset']) ?? 0) / 60;
        final length = _number(record, n['duration']);
        if (length == null) return _clock(at);
        final start = _clock(at), end = _clock(at + length / 60);
        return '${start.split(' ').last == end.split(' ').last ? start.split(' ').first : start} – $end';
      }

      final status = value.isEmpty
          ? n['status']
          : n['clock'] == true && hour != null
          ? time(hour)
          : value;
      final length = n['clock'] == true && n['appendLength'] == true ? _number(record, n['duration']) : null;
      return AuraStep(
        label: length == null ? n['label'] : "${n['label']} ${length.round()}m",
        status: _optional(status),
        error: n['required'] == true && value.isEmpty,
      );
    }

    return AuraStepIndicator(
      layout: AuraStepLayout.list,
      semanticLabel: item['label'],
      announce: false,
      currentIndex: (item['completed'] as int).clamp(0, steps.length),
      steps: steps.map(step).toList(),
    );
  }
}
