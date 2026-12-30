part of 'playground.dart';

// Keep reading order and the screen's own scroller. Chrome and split
// panes still use the whole viewport.
const _readingWidth = 720.0;

// Keep the time and day period together as header text wraps at larger sizes.
final _timeOfDay = RegExp(r'\b(\d{1,2}:\d{2}) (AM|PM)\b', caseSensitive: false);
String? _headerTimes(String? text) =>
    text?.replaceAllMapped(_timeOfDay, (match) => '${match[1]}\u00a0${match[2]}');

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
    if (next['type'] == 'modal' && !_canOpenForm(next, row)) {
      _notice('This form is unavailable for the current record.');
      return;
    }
    _update(() {
      _records.cancelAction();
      if (_doc['run'] != null) _records.toast?.dismiss();
      if (replaceDetail) {
        while (_history.isNotEmpty && _history.last.id == target) {
          _history.removeLast();
        }
      }
      if (!replaceDetail && next['type'] != 'sheet' && _baseId != null) {
        _history.add((id: _baseId!, pick: _picks[_baseId], step: _step));
      }
      // Reopening a flow on another record must not transfer its recipients or note.
      final prior = _picks[target];
      if (next['type'] == 'sheet' &&
          _doc['projection'] != null &&
          prior != null &&
          prior['index'] != row?['index']) {
        _forms.discardFields(next);
      }
      if (next['type'] == 'full-page' &&
          _optional(next['closeTarget']) != null &&
          prior != null &&
          row != null &&
          prior['index'] != row['index']) {
        final list = _choiceList(next);
        if (list != null) _records.selected.remove(list['source']);
        _forms.discardFields(next);
      }
      _picks.remove(target);
      if (row != null && source == next['source']) _picks[target] = {...row, 'single': true};
      if (next['type'] == 'sheet') {
        _visit.previousSheet = _raised && _sheetId != target ? _sheetId : null;
        _sheetId = target;
        _raised = true;
      } else {
        if (next['type'] == 'board') _activity.reset();
        if (next['type'] == 'modal') _startForm(next);
        _baseId = target;
        _raised = false;
        _visit.previousSheet = null;
        _sheetId = null;
      }
    });
  }

  // A dismissal can return to the sheet that launched a multi-page flow.
  // Pop its pages together, preserving the original board and selected row.
  void _closePage(_Data page, _Data? record) {
    if (!_preview) return;
    final target = _node(page['closeTarget']);
    if (target == null) {
      _update(_popPage);
      return;
    }
    final sheet = target['type'] == 'sheet';
    _update(() {
      do {
        final list = _choiceList(_node(_baseId));
        if (list != null) {
          final query = _records.queries[list['id']];
          query?.text.clear();
          query?.day = null;
        }
        _popPage();
      } while (_history.isNotEmpty && _node(_baseId)?['closeTarget'] == target['id']);
    });
    if (sheet || _baseId != target['id']) {
      _go(target['id'], row: record, source: page['source'], replaceDetail: !sheet);
    }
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
    final under = _node(_visit.previousSheet);
    final showSheet = _raised && !_confirmingSheet;
    final spacing = context.aura.spacing;
    if (_preview && _doc['run'] != null) {
      final current = _raised ? sheet : page;
      final review = current == null
          ? null
          : _walk([current])
                .where((n) => n['type'] == 'collection' && n['interaction'] == 'selected')
                .firstOrNull;
      final route = jsonEncode([
        _doc['run'],
        _doc['participant'],
        current?['id'],
        _record(current)?['index'],
        if (review != null) _records.selected[review['source']]?.toList() ?? <int>[],
      ]);
      if (route != _lastRoute) {
        _lastRoute = route;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted || _lastRoute != route) return;
          widget.host.dispatchEvent(
            web.CustomEvent('aura:preview-route', web.CustomEventInit(detail: route.toJS)),
          );
        });
      }
    }
    final wide = MediaQuery.sizeOf(context).width >= 700;
    // Keep a form in the detail pane only on an actual list → detail →
    // form visit. A direct link or a standalone form keeps its own screen.
    final form = page?['type'] == 'modal';
    final previous = form ? _history.lastOrNull : null;
    final origin = form ? _node(previous?.id) : page;
    final pick = form ? previous?.pick : _picks[_baseId];
    final master = wide && origin?['type'] == 'full-page'
        ? _history.reversed.map((h) => _node(h.id)).where((p) => p?['type'] == 'board').firstOrNull
        : page;
    final queues = wide && master?['type'] == 'board'
        ? _walk(_children(master!)).where(
            (c) =>
                c['type'] == 'collection' &&
                c['beside'] == true &&
                c['interaction'] == 'open' &&
                c['presentation'] != 'names' &&
                (page == master || c['target'] == origin?['id']) &&
                (page == master || pick?['@list'] == null || pick?['@list'] == c['id']) &&
                _node(c['target'])?['type'] == 'full-page',
          )
        : const <_Data>[];
    // A captured visit may lack a list ID. Match its row rather than
    // guessing the first of two differently filtered queues.
    final available = queues.where((c) => _offersRow(c, master!, page == master ? null : pick)).firstOrNull;
    final beside = available ?? queues.firstOrNull;
    final detail = _node(beside?['target']);
    // A write or an edit can remove the open row from a filtered master
    // just as a search can. Never leave its actions on an empty result.
    final lost =
        _preview &&
        !form &&
        !_raised &&
        beside != null &&
        master != null &&
        page != master &&
        pick != null &&
        available == null;
    if (lost) {
      final visit = _visit;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted &&
            _visit == visit &&
            _baseId == page?['id'] &&
            !_raised &&
            !_offersRow(beside, master, pick)) {
          _update(_popPage);
        }
      });
    }
    final base = page == null
        ? const SizedBox.expand()
        : detail != null && master != null
        ? Row(
            children: [
              Expanded(
                flex: 5,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    _modalLayer(active: !form, child: _board(context, master)),
                    if (form) ColoredBox(color: context.aura.pageDim()),
                  ],
                ),
              ),
              Expanded(
                flex: 6,
                child: form
                    ? _modal(context, inPane: true)
                    : available == null
                    ? const SizedBox.shrink()
                    : page == master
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
        _modalLayer(active: !_raised, child: base),
        if (sheet != null)
          RaisedInPlace.sheet(
            shown: showSheet,
            child: under == null
                ? _modalLayer(active: showSheet, child: _sheet(context, sheet))
                : Stack(
                    fit: StackFit.expand,
                    children: [
                      // Keep the preceding sheet as context under one scrim.
                      // Only the top sheet is interactive or announced.
                      Padding(
                        padding: EdgeInsets.all(spacing.s3),
                        child: _modalLayer(
                          active: false,
                          child: TickerMode(enabled: false, child: _sheet(context, under, behind: true)),
                        ),
                      ),
                      Padding(
                        padding: EdgeInsets.only(top: spacing.s5 + spacing.s1 / 2),
                        child: _modalLayer(active: showSheet, child: _sheet(context, sheet)),
                      ),
                    ],
                  ),
          ),
      ],
    );
  }

  Widget _board(BuildContext context, _Data page) {
    final record = _record(page);
    final children = _children(page);
    final floating = children.where((n) => n['type'] == 'action-stack' || n['type'] == 'fab').firstOrNull;
    final top = children.where((n) => n['type'] == 'top-nav').firstOrNull;
    final bottom = children.where((n) => n['type'] == 'nav-pill').firstOrNull;
    final pinned = children.where((n) => n['type'] == 'sequence-rail' && n['pin'] == true).firstOrNull;
    // The guide occupies actual screen slots in Design. Only available
    // insertion points arrive from the editor, never artificial layers.
    final guide = _preview ? null : _doc['guide'] as _Data?;
    Widget? target(String place) {
      if (guide == null || guide['screen'] != page['id'] || guide[place] == null) return null;
      final entry = guide[place] as _Data;
      return _GuideTarget(
        place: place,
        number: entry['number'],
        label: entry['label'],
        tall: entry['tall'] == true,
        onTap: () => widget.host.dispatchEvent(
          web.CustomEvent('aura:guide-place', web.CustomEventInit(detail: place.toJS)),
        ),
      );
    }

    final head = top == null ? target('top') : _layer(context, top);
    final fab = floating == null ? target('fab') : _layer(context, floating, record: record);
    final screen = ScenePage(
      // Design may have scrolled a conditional layer into view. A fresh
      // preview should always start at the top of the authored screen.
      key: ValueKey((page['id'], _preview, _doc['participant'], _doc['run'], _doc['boardRevision'])),
      top: head,
      bar: bottom == null ? target('nav') : _layer(context, bottom),
      maxBodyWidth: _readingWidth,
      page: AuraScreen(
        // Top navigation already reserves the device's status area.
        padTop: head == null && page['underStatus'] == true
            ? MediaQuery.paddingOf(context).top + context.aura.spacing.s7
            : null,
        fab: fab,
        pinned: pinned == null ? target('rail') : _layer(context, pinned),
        children: [
          ?target('switch'),
          for (final item in children)
            if (item != top &&
                item != bottom &&
                item != pinned &&
                item != floating &&
                _hasContent(item, record, siblings: children) &&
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
          ?target('content'),
        ],
      ),
    );
    // Keep the desktop scrollbar out of the backdrop sampled by the
    // floating glass. The phone still responds to wheel, touch and keys.
    return fab == null
        ? screen
        : ScrollConfiguration(
            behavior: ScrollConfiguration.of(context).copyWith(scrollbars: false),
            child: screen,
          );
  }

  Widget _sheet(BuildContext context, _Data sheet, {bool behind = false}) {
    final s = context.aura.spacing;
    final record = _record(sheet);
    final children = _children(sheet);
    final header = children.where((n) => n['type'] == 'sheet-header').firstOrNull;
    final footer = children.where((n) => n['type'] == 'sheet-actions').firstOrNull;
    // A sheet's connected actions stay at the foot as the body scrolls.
    final operations = children
        .where(
          (n) => n['type'] == 'button' && n['operation'] != null && n['variant'] != 'row' && footer == null,
        )
        .toList();
    final body = children.where(
      (n) =>
          n != header &&
          n != footer &&
          !operations.contains(n) &&
          _hasContent(n, record, siblings: children) &&
          _showAction(n, record),
    );
    Widget inset(Widget child) => Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
      child: child,
    );
    Widget draw(_Data n) => _layer(context, n, record: record);
    return AuraSheet(
      key: ValueKey(sheet['id']),
      head: header == null ? _hint(context, 'Add a sheet header') : draw(header),
      fitContent: !behind && sheet['height'] == 'fit',
      initialDetent: behind || sheet['height'] == 'full' ? AuraSheetDetent.full : AuraSheetDetent.half,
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
      footer: footer != null
          ? draw(footer)
          : operations.isEmpty
          ? null
          : Column(mainAxisSize: MainAxisSize.min, spacing: s.s2, children: operations.map(draw).toList()),
    );
  }

  Widget _fullPage(BuildContext context, _Data page) {
    final record = _record(page);
    // Preview receives only the currently offered actions. In Design the
    // author can select any recovery layer to inspect the entire response.
    final layers = _children(page);
    final refused = layers.any(
      (n) => _preview
          ? n['messages'] is List
          : n['id'] == _selected && (n['operationError'] == true || n['whenChosen'] == 'refused'),
    );
    final children = layers.where((n) {
      if (n['operationError'] == true) return refused;
      if (!_preview) {
        if (n['whenChosen'] == (refused ? 'ready' : 'refused')) return false;
      }
      return _showButton(page, n, record) && (n['type'] != 'button' || _showAction(n, record));
    }).toList();
    final dates = _window(page, record);
    final footer = children.where((i) => i['type'] == 'action-row' && i['variant'] == 'footer').firstOrNull;
    final actions = children
        .where(
          (n) =>
              footer == null &&
              n['type'] == 'button' &&
              n['placement'] != 'body' &&
              (n['placement'] == 'footer' || n['operation'] != null),
        )
        .toList();
    final visible = children
        .where(
          (n) =>
              n != footer &&
              !actions.contains(n) &&
              _hasContent(n, record, siblings: children) &&
              _forms.visible(n) &&
              _showAction(n, record),
        )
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

    final start = _hour(record, page['subStart']);
    final end = _hour(record, page['subEnd']);
    final sub = _optional(page['subtitleColumn']) == null
        ? _optional(page['sub'])
        : _optional(_readout(record, page['subtitleColumn']));
    final pair =
        actions.length == 2 && actions.first['placement'] == 'footer' && actions.first['full'] == false;
    return AuraFullScreenModal(
      // A refusal can arrive while the form is scrolled to its last field.
      // Reveal the first message while the visit retains its actual inputs.
      key: ValueKey((page['id'], refused)),
      title: dates == null
          ? _optional(_readout(record, page['titleColumn'] ?? '')) ?? page['title']
          : _rangeLabel(dates),
      subtitle: _headerTimes(start != null && end != null ? [?sub, _interval(start, end)].join(' · ') : sub),
      badgeLabel: _optional(
        page['badgeColumn'] == '' ? page['badge'] : _readout(record, page['badgeColumn']),
      ),
      closeSemanticLabel: 'Close',
      onClose: () => _closePage(page, record),
      body: [
        for (final (index, item) in visible.indexed) ...[
          if (index > 0 && needsSpace(visible[index - 1]) && needsSpace(item))
            SizedBox(height: context.aura.spacing.grouped),
          block(item),
        ],
      ],
      footer: footer != null
          ? _layer(context, footer, record: record)
          : actions.isEmpty
          ? null
          : AuraPageFooter(
              child: pair
                  ? Row(
                      spacing: context.aura.spacing.s2,
                      children: [
                        Padding(
                          padding: EdgeInsets.symmetric(
                            horizontal: actions.first['variant'] == 'plain'
                                ? context.aura.spacing.related
                                : 0,
                          ),
                          child: _layer(context, actions.first, record: record),
                        ),
                        Expanded(child: _layer(context, actions.last, record: record)),
                      ],
                    )
                  : Column(
                      mainAxisSize: MainAxisSize.min,
                      spacing: context.aura.spacing.s2,
                      children: actions.map((n) => _layer(context, n, record: record)).toList(),
                    ),
            ),
    );
  }

  Widget _header(_Data item, _Data? record) {
    final date = DateTime.tryParse(_cell(record, item['column']));
    final subtitle = _optional(item['subtitleColumn']) == null
        ? _optional(item['sub'])
        : _optional(_readout(record, item['subtitleColumn']));
    return AuraSheetHeader(
      title: date == null
          ? _optional(_readout(record, item['titleColumn'] ?? '')) ?? item['label']
          : Persona.title(date),
      subtitle: _headerTimes(subtitle),
      badgeLabel: _optional(_readout(record, item['badgeColumn'] ?? '')) ?? _optional(item['badge']),
      badgeTone: item['tone'] == 'default'
          ? AuraBadgeTone.neutral
          : AuraBadgeTone.values.byName(item['tone']),
      closeSemanticLabel: 'Close',
      onClose: () {
        if (!_preview || _node(_baseId) == null) return;
        _update(() {
          if (_visit.previousSheet == null) {
            _raised = false;
          } else {
            _sheetId = _visit.previousSheet;
            _visit.previousSheet = null;
          }
        });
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
              final issue = _model.save(_doc, sheet['source'], row['index'], {
                item['copyTo'] as String: _cell(row, item['copyTo']),
                if (item['clearField'] != '' && item['clearField'] != item['copyTo'])
                  item['clearField'] as String: '',
              });
              if (issue != null) {
                _notice(issue);
                return;
              }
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

  Widget _action(_Data item, _Data? record) {
    final confirm = item['action'] == 'confirm';
    final footer = item['variant'] == 'footer';
    // An action inside a sheet belongs to the picked row, even when
    // the board underneath it has no source or uses a different table.
    final rail = _node(item['rail']);
    final row = rail == null ? record : _record(rail);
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
          _go(item['target'], row: row, source: row?['tableId']);
        }
      },
    );
  }

  Widget _milestones(BuildContext context, _Data item, _Data? record) {
    final steps = _children(item).where((n) => _hasContent(n, record)).toList();
    if (steps.length < 3) return _hint(context, 'Add ${3 - steps.length} more steps');
    final stopped = item['layout'] == 'segments' ? _optional(_cell(record, item['stopColumn'])) : null;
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

    final segmented = item['layout'] == 'segments';
    final current = _number(record, item['stepColumn']);
    final index = current != null && current.isFinite ? current.toInt() - 1 : item['completed'] as int;
    final upcoming = !segmented && item['upcoming'] == true && _optional(item['stepColumn']) == null;
    final active = upcoming ? -1 : index.clamp(0, segmented ? steps.length - 1 : steps.length);
    return AuraStepIndicator(
      layout: segmented ? AuraStepLayout.segments : AuraStepLayout.list,
      semanticLabel: item['label'],
      announce: false,
      showPosition: stopped == null,
      currentIndex: active,
      steps: [
        for (final (i, n) in steps.indexed)
          if (i == active && stopped != null) AuraStep(label: stopped, error: true) else step(n),
      ],
    );
  }
}

// A numbered place from Compose, rendered with the screen's own tokens and
// tap targets. Populated places use the regular selectable Playground widget.
class _GuideTarget extends StatelessWidget {
  const _GuideTarget({
    required this.place,
    required this.number,
    required this.label,
    required this.tall,
    required this.onTap,
  });

  final String place;
  final int number;
  final String label;
  final bool tall;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final s = aura.spacing;
    final ink = aura.colors.ink.secondary;
    final round = place == 'fab';
    final radius = BorderRadius.circular(round ? s.s9 : aura.radii.md);
    final mark = Container(
      constraints: BoxConstraints(minWidth: s.s6, minHeight: s.s6),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: ink),
      ),
      child: Text('$number', style: aura.typography.labelSmall.copyWith(color: ink)),
    );
    final control = AuraPressable(
      semanticLabel: '$number · $label',
      excludeChildSemantics: true,
      borderRadius: radius,
      onTap: onTap,
      child: Container(
        constraints: BoxConstraints(
          minHeight: round
              ? s.s9
              : tall
              ? s.rowH * 3
              : s.controlH,
        ),
        width: round ? s.s9 : null,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: aura.colors.surfaces.paper,
          border: Border.all(color: aura.colors.hairlines.line),
          borderRadius: radius,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            mark,
            if (!round) ...[
              SizedBox(width: s.s2),
              Flexible(
                child: Text(label, style: aura.typography.labelSmall.copyWith(color: ink)),
              ),
            ],
          ],
        ),
      ),
    );
    if (place != 'top' && place != 'nav' && place != 'rail') return control;
    return ColoredBox(
      color: aura.colors.surfaces.paper,
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          s.padScreen,
          place == 'top' ? MediaQuery.paddingOf(context).top + s.s2 : s.s2,
          s.padScreen,
          place == 'nav' ? s.s4 : s.s2,
        ),
        child: control,
      ),
    );
  }
}
