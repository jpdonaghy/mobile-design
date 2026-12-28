part of 'playground.dart';

double _gap(AuraSpacing s, dynamic value) => switch (value) {
  'none' => 0,
  'bonded' => s.bonded,
  'close' => s.s2,
  'grouped' => s.grouped,
  _ => s.related,
};

extension _Layout on _CanvasState {
  double _avatarDiameter(AuraSpacing s, _Data avatar) => avatar['diameter'] == 'large' ? s.s8 : s.s7 + s.s1;

  Widget _symbol(BuildContext context, AuraIconName name, {required bool tile}) {
    final aura = context.aura;
    final icon = AuraIcon(name: name, color: aura.colors.ink.secondary);
    if (!tile) return icon;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: aura.colors.surfaces.surface2,
        borderRadius: BorderRadius.circular(aura.radii.md),
      ),
      child: Padding(padding: EdgeInsets.all(aura.spacing.s2), child: icon),
    );
  }

  // Stress the final display string. The same cell may also be an avatar,
  // a filter key or a relation, all of which must keep their original value.
  String _displayLabel(_Data item, String value) {
    if (_preview || item['longLabels'] != true || value.isEmpty || value.contains(RegExp(r'[\d@]'))) {
      return value;
    }
    if (item['type'] == 'entry-title') return '$value — North district operations';
    if (value.length >= 44 || value.endsWith('.')) return value;
    if (item['type'] == 'definition-row') return '$value for this assignment';
    final field = (item['port'] == '' ? item['column'] : item['port'])?.toString().toLowerCase();
    // A linked detail and its row should show the same longer name, even after sorting.
    String sample(List<String> choices) => choices[value.hashCode % choices.length];
    const names = ['Montgomery', 'Villanueva', 'Fitzgerald', 'Sutherland', 'Rodríguez', 'Harrington'];
    const teams = [
      'learning and development',
      'regional support',
      'workforce planning',
      'employee experience',
      'customer relations',
    ];
    return switch (field) {
      'name' || 'full name' || 'person' => '$value-${sample(names)}',
      'position' || 'role' || 'job title' => '$value, ${sample(teams)}',
      'merchant' || 'company' => '$value International Services',
      'policy' => '$value leave for part-time staff',
      _ => '$value — Community Services Division',
    };
  }

  void _navigate(_Data item, String key, String label) {
    if (!_preview) return;
    final target = _node(item['${key}Target']);
    if (target == null) {
      _notice('No screen linked to $label.');
    } else if (_custom) {
      _go(target['id']);
    } else if (target['type'] == 'modal') {
      _act('open');
    }
  }

  Iterable<_Data> _visibleParts(_Data item, _Data? record) => _children(item).where(
    (c) =>
        _forms.visible(c) &&
        !(_preview && c['action'] == 'remove' && _picks[_baseId] == null) &&
        _showAction(c, record) &&
        _hasContent(c, record, siblings: c['whenListsEmpty'] == true ? _children(item) : null),
  );

  Widget _arrange(BuildContext context, _Data item, _Data? record, {bool contained = false}) {
    final s = context.aura.spacing;
    final repeat = _optional(item['repeat']) != null;
    // Repeated fields read the current row, never the enclosing page's record.
    final children = repeat ? _children(item) : _visibleParts(item, record).toList();
    if (children.isEmpty) {
      if (_children(item).isNotEmpty) return const SizedBox.shrink();
      return ConstrainedBox(
        constraints: BoxConstraints(minHeight: s.s9),
        child: _preview
            ? const SizedBox.shrink()
            : Center(
                child: Text(
                  item['type'] == 'collection' ? 'Build this row with + Add in Inspector' : 'Add content',
                  textAlign: TextAlign.center,
                  style: context.aura.typography.label(color: context.aura.colors.ink.secondary),
                ),
              ),
      );
    }
    final records = repeat ? _rows(item['repeat'], item['scope']) : <_Data>[];
    if (repeat && records.isEmpty) return _hint(context, 'Add rows in Data');
    final row = item['direction'] == 'row' && (_records.selected[item['stackFor']]?.length ?? 0) < 2;
    // Only a run of marks shares the available width. Give repeated text
    // and nested layouts a readable measure and let the user pan between them.
    if (repeat && row && (children.length != 1 || children.first['type'] != 'shape')) {
      final template = {...item, 'repeat': ''};
      return LayoutBuilder(
        builder: (context, box) => SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            spacing: s.grouped,
            children: [
              for (final data in records.where((data) => _visibleParts(item, data).isNotEmpty))
                SizedBox(
                  width: math.max(box.maxWidth - s.grouped * 2, box.maxWidth * .8),
                  child: _arrange(context, template, data, contained: contained),
                ),
            ],
          ),
        ),
      );
    }
    final weighted = repeat && row && item['weight'] != '';
    final gap = weighted ? s.s1 / 2 : _gap(s, item['gap']);
    final padding = switch (item['inset']) {
      'sm' => s.s1,
      'md' => s.s2,
      _ => 0.0,
    };
    final childrenWithData = <(_Data, _Data?)>[
      if (repeat)
        for (final data in records)
          for (final child in _visibleParts(item, data)) (child, data)
      else
        for (final child in children) (child, record),
    ];
    // Keep the trailing label beside its value while it fits. Let the pair
    // wrap as a unit before a long badge can squeeze a name to one glyph.
    bool textStack(_Data node) =>
        node['type'] == 'layout' &&
        node['direction'] != 'row' &&
        node['repeat'] == '' &&
        _children(node).every((child) => child['type'] == 'text');
    final pair =
        record?['firstVisible'] != null &&
        row &&
        !repeat &&
        children.length == 2 &&
        (children.first['type'] == 'text' || textStack(children.first)) &&
        (children.last['type'] == 'badge' ||
            (children.last['type'] == 'text' && children.last['hug'] == true));
    final parts = <Widget>[];
    for (final (i, (child, data)) in childrenWithData.indexed) {
      final node = _layer(
        context,
        child,
        record: data,
        last: i == childrenWithData.length - 1,
        contained: contained,
      );
      final natural =
          child['hug'] == true ||
          child['type'] == 'icon' ||
          child['type'] == 'avatar' ||
          child['type'] == 'date-block' ||
          child['type'] == 'badge' ||
          (child['type'] == 'shape' && child['shape'] == 'dot') ||
          (child['type'] == 'button' && child['full'] == false);
      if (!row || pair) {
        parts.add(node);
      } else if (weighted) {
        final weight = double.tryParse(_cell(data, item['weight'])) ?? 0;
        if (weight.isFinite && weight > 0) {
          parts.add(Expanded(flex: (weight * 100).clamp(1, 1e9).round(), child: node));
        }
      } else if (natural) {
        parts.add(node);
      } else {
        parts.add(Expanded(child: node));
      }
    }
    return Padding(
      padding: EdgeInsets.symmetric(vertical: padding),
      child: pair
          ? Wrap(
              alignment: children.first['hug'] == true ? WrapAlignment.start : WrapAlignment.spaceBetween,
              crossAxisAlignment: item['alignTop'] == true
                  ? WrapCrossAlignment.start
                  : WrapCrossAlignment.center,
              spacing: gap,
              runSpacing: s.s1,
              children: parts,
            )
          : row
          ? Row(
              spacing: gap,
              crossAxisAlignment: item['alignTop'] == true
                  ? CrossAxisAlignment.start
                  : children.every((n) => n['type'] == 'record-action')
                  ? CrossAxisAlignment.end
                  : CrossAxisAlignment.center,
              children: parts,
            )
          : Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: textStack(item) && record?['firstVisible'] != null
                  ? CrossAxisAlignment.start
                  : CrossAxisAlignment.stretch,
              spacing: gap,
              children: parts,
            ),
    );
  }

  Widget _part(
    BuildContext context,
    _Data item, {
    _Data? record,
    required bool last,
    required bool contained,
  }) {
    final aura = context.aura;
    final s = aura.spacing;
    final ink = aura.colors.ink;
    final type = aura.typography;
    // Repeated controls share a template, but each instance owns its interaction state.
    final id = record == null || record['screenRecord'] == true
        ? item['id'] as String
        : "${item['id']}/${record['index']}";
    final label = item['label'] as String;
    final text = item['column'] == null || item['column'] == '' ? label : _cell(record, item['column']);
    switch (item['type']) {
      case 'collection':
        return _collection(context, item, record);
      case 'rollup':
        return _rollup(context, item);
      case 'record-action':
        return _recordAction(context, item, record);
      case 'date-block':
        final day = DateTime.tryParse(_cell(record, item['column']));
        if (day == null) {
          final fallback = _cell(record, item['fallbackSymbol']);
          final glyph = AuraIconName.values.where((v) => v.name == fallback).firstOrNull;
          if (glyph != null) return _symbol(context, glyph, tile: true);
          return _preview ? const SizedBox.shrink() : _hint(context, 'Choose a date');
        }
        return AuraDateBlock(
          dow: Persona.dow(day),
          date: day.day,
          time: item['appearance'] == 'quiet' ? AuraDateBlockTime.past : Persona.timeOf(day),
        );
      case 'avatar':
        final initials = text
            .trim()
            .split(RegExp(r'\s+'))
            .where((s) => s.isNotEmpty)
            .take(2)
            .map((s) => s.characters.first)
            .join();
        return AuraAvatar(semanticLabel: null, initials: initials, size: _avatarDiameter(s, item));
      case 'quick-links':
        return _shortcuts(context, item, record);
      case 'big-value':
        return _bigValue(context, item, record);
      case 'activity-note':
        return _latest(context, item);
      case 'activity-list':
        return _log(context, item);
      case 'action-stack':
        return _stack(context, item, record);
      case 'fab':
        return _pill(context, item, record);
      case 'sheet-header':
        return _header(item, record);
      case 'sheet-actions':
        return _actions(context, item, record);
      case 'binary-choice':
        return _questions(item);
      case 'week-strip':
        return _weekStrip(context, item, record);
      case 'milestones':
        return _milestones(context, item, record);
      case 'big-number':
        return _total(item);
      case 'section-container':
        final list = _children(item);
        return AuraSectionContainer(
          variant: AuraSectionContainerVariant.rows,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (i, row) in list.indexed)
                _layer(context, row, record: record, last: i == list.length - 1),
            ],
          ),
        );
      case 'list-row':
        return _listRow(item, last);
      case 'layout':
        Widget content = _arrange(context, item, record, contained: true);
        final rule = item['ruleAbove'];
        if (rule == 'full' || rule == 'inset') {
          final leading = _visibleParts(item, record).firstOrNull;
          final width = switch (leading?['type']) {
            'date-block' => s.s8 + s.s2,
            'avatar' => _avatarDiameter(s, leading!),
            _ => 0.0,
          };
          final offset = rule == 'inset' && item['direction'] == 'row' && width > 0
              ? width + _gap(s, item['gap'])
              : 0.0;
          content = Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: EdgeInsetsDirectional.only(start: offset),
                child: const AuraDivider(y: 0),
              ),
              content,
            ],
          );
        }
        if (item['tinted'] != true) return content;
        return DecoratedBox(
          decoration: BoxDecoration(
            color: aura.colors.surfaces.surface2,
            borderRadius: BorderRadius.circular(aura.radii.md),
          ),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: s.s3, vertical: s.s3 + s.s1 / 2),
            child: content,
          ),
        );
      case 'question':
        return _question(context, item, record);
      case 'instance':
        final source = _node(item['template']);
        if (source == null) {
          return _preview ? const SizedBox.shrink() : _hint(context, 'Choose an original composition');
        }
        return _part(
          context,
          _linkedComposition(item, source),
          record: record,
          last: last,
          contained: contained,
        );
      case 'card':
        final content = _arrange(context, item, record, contained: true);
        return AuraCard(
          semanticLabel: label,
          elevation: switch (item['elevation']) {
            'flat' => AuraCardElevation.level0,
            'raised' => AuraCardElevation.level2,
            _ => AuraCardElevation.level1,
          },
          child: record?['disclosureCard'] == item['id']
              ? Row(
                  spacing: s.related,
                  children: [
                    Expanded(child: content),
                    _disclosure(context, record?['activeDetail'] == true),
                  ],
                )
              : content,
        );
      case 'definition-row':
        final definition = AuraDefinitionRow(
          term: _displayLabel(item, item['termColumn'] == '' ? label : _cell(record, item['termColumn'])),
          value: item['column'] != ''
              ? text
              : item['answer'] != ''
              ? _forms.display(item['answer'], fallback: item['value'])
              : item['bind'] == 'literal'
              ? item['value']
              : _answer(item['bind']),
          contained: contained,
          last: last,
        );
        return contained && last && item['trim'] == true
            ? TrimBottom(by: s.s3, child: definition)
            : definition;
      case 'text':
        final start = _number(record, item['column']), end = _number(record, item['until']);
        final missing = switch (item['format']) {
          'plain' => item['column'] != '' && text.trim().isEmpty,
          'span' || 'duration' => start == null || end == null,
          _ => start == null,
        };
        final muted = missing && item['mutedFallback'] == true;
        final color = item['muted'] == true || muted ? ink.secondary : ink.primary;
        final value = item['column'] == ''
            ? _displayLabel(item, label)
            : switch (item['format']) {
                'hours' => start == null ? item['fallback'] : _suffix(_duration(start), item['suffix']),
                'usd' => start == null ? item['fallback'] : _money(start),
                'clock' => start == null ? item['fallback'] : _suffix(item['prefix'], _clock(start)),
                'span' =>
                  start == null
                      ? item['fallback']
                      : end == null
                      ? _suffix(item['fallback'], _clock(start))
                      : _interval(start, end),
                'duration' =>
                  start == null || end == null
                      ? item['fallback']
                      : _suffix(_duration(end - start), item['suffix']),
                _ => missing ? item['fallback'] : _suffix(_displayLabel(item, text), item['suffix']),
              };
        return Text(
          item['quote'] == true && item['format'] == 'plain' && item['column'] != '' && !missing
              ? '“$value”'
              : value,
          maxLines: item['style'] == 'label' ? 1 : null,
          overflow: item['style'] == 'label' ? TextOverflow.ellipsis : null,
          style: switch (muted ? 'body' : item['style']) {
            'label' => type.label(color: color),
            'strong' => type.bodyStrong(color: color),
            'kicker' => type.kicker(color: color),
            'figure' => type.figure(color: color),
            'small' => type.bodySmall(color: color),
            'title' => type.title(color: color),
            _ => type.body(color: color),
          },
        );
      case 'shape':
        final palette = aura.colors.charts.categorical;
        final colors = [palette.series1, palette.series2, palette.series3, palette.series4, palette.series5];
        final index = switch (item['color']) {
          'one' => 0,
          'two' => 1,
          'three' => 2,
          _ => record?['index'] as int? ?? 0,
        };
        final dot = item['shape'] == 'dot';
        final height = dot ? s.badgeDotLarge : s.progressBarTrackHeight;
        final mark = Container(
          height: height,
          width: dot ? height : null,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(height / 2),
            color: colors[index % colors.length],
          ),
        );
        return dot ? Align(widthFactor: 1, child: mark) : mark;
      case 'icon':
        final name = _cell(record, item['symbolColumn']);
        final glyph =
            AuraIconName.values.where((v) => v.name == name).firstOrNull ??
            AuraIconName.values.byName(item['glyph']);
        return _symbol(context, glyph, tile: item['tile'] == true);
      case 'badge':
        final status = item['follow'] == true ? _currentState : null;
        return Align(
          widthFactor: 1,
          alignment: AlignmentDirectional.centerStart,
          child: AuraBadge(
            label: status?['label'] ?? text,
            tone: status == null && text.isNotEmpty && text == item['positiveMatch']
                ? AuraBadgeTone.success
                : status == null && text.isNotEmpty && text == item['negativeMatch']
                ? AuraBadgeTone.danger
                : AuraBadgeTone.values.byName(status?['tone'] ?? item['tone']),
            dot: item['dot'] == true,
            size: AuraBadgeSize.values.byName(item['size'] ?? 'sm'),
          ),
        );
      case 'progress-ring':
        final value = item['column'] == ''
            ? item['value'] as int
            : num.tryParse(_cell(record, item['column'])) ?? 0;
        return Center(
          child: AuraProgressRing(
            value: (value * 100 / (item['total'] as int)).clamp(0, 100),
            size: s.s9 * 2,
            thickness: s.s2,
            semanticLabel: label,
            tone: AuraProgressTone.values.byName(item['tone']),
            child: item['number'] == true ? Text('$value', style: type.title(color: ink.primary)) : null,
          ),
        );
      case 'top-nav':
        final shell = item['showTools'] == true && MediaQuery.textScalerOf(context).scale(1) <= 1;
        bool show(String key) => shell || _optional(item['${key}Target']) != null;
        return AuraTopNav(
          title: label,
          initials: _optional(_doc['initials']) ?? Persona.initials,
          accountSemanticsLabel: 'Account',
          onAccountTap: () => _navigate(item, 'account', 'Account'),
          tools: [
            if (item['filter'] == true)
              AuraTopNavTool(
                icon: AuraIconName.filter,
                semanticsLabel: 'Filters',
                onTap: () => _navigate(item, 'filter', 'Filters'),
              ),
          ],
          searchSemanticsLabel: show('search') ? 'Search' : null,
          onSearchTap: show('search') ? () => _navigate(item, 'search', 'Search') : null,
          todoSemanticsLabel: show('todo') ? 'To-dos' : null,
          onTodoTap: show('todo') ? () => _navigate(item, 'todo', 'To-dos') : null,
          assistantSemanticsLabel: show('assistant') ? 'Ask the assistant' : null,
          onAssistantTap: show('assistant') ? () => _navigate(item, 'assistant', 'Assistant') : null,
        );
      case 'nav-pill':
        return AuraNavPill(
          destinations: const [
            AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
            AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
            AuraNavDestination(key: 'savings', icon: AuraIconName.retire, label: 'Savings'),
            AuraNavDestination(key: 'time', icon: AuraIconName.clock, label: 'Time'),
            AuraNavDestination(key: 'team', icon: AuraIconName.team, label: 'Team'),
          ],
          active: item['active'],
          onSelect: (key) => _navigate(item, key, key[0].toUpperCase() + key.substring(1)),
          onConfigTap: () => _navigate(item, 'settings', 'Settings'),
        );
      case 'section-header':
        return AuraSectionHeader(
          label: text,
          level: AuraSectionHeaderLevel.values.byName(item['level']),
          actions: _optional(item['tool']) == null
              ? null
              : AuraSectionHeaderActions(
                  items: [
                    AuraSectionHeaderAction(
                      label: item['tool'],
                      onPressed: () => _navigate(item, 'tool', item['tool']),
                    ),
                  ],
                ),
        );
      case 'sequence-rail':
        if (item['source'] != '') return _rail(context, item);
        if (item['firstValue'] == '' || item['secondValue'] == '') {
          return _hint(context, 'Choose a table or enter both values');
        }
        return AuraSequenceRail<String>(
          // Re-measure the natural width of each cell when the editor changes
          // type size in place. The selected record lives in the document.
          key: ValueKey(MediaQuery.textScalerOf(context)),
          items: [
            AuraSequenceItem(id: 'today', kicker: item['today'], label: item['firstValue']),
            AuraSequenceItem(id: 'year-end', kicker: item['end'], label: item['secondValue']),
            AuraSequenceItem(id: 'custom', kicker: item['custom'], label: item['prompt']),
          ],
          selectedId: _values[id] ?? 'today',
          semanticLabel: label,
          onSelected: (v) => _update(() => _values[id] = v),
        );
      case 'action-row':
        return _action(item);
      case 'range-picker':
        const names = {-12: '−1 year', -6: '−6 months', 6: '+6 months', 12: '+1 year'};
        return AuraRangePicker(
          stops: [for (int m = -12; m <= 12; m += 3) AuraRangeStop(value: m.toDouble(), label: names[m])],
          values: _range(item, id),
          anchor: AuraRangeAnchor(value: 0, label: label),
          format: (m) {
            final date = Persona.monthsOn(m.round());
            return date.year == Persona.today.year ? Persona.day(date) : Persona.dated(date);
          },
          startLabel: 'From',
          endLabel: 'To',
          showStopLabels: item['labels'],
          showReadouts: false,
          disabled: _state(item) == 'disabled',
          onChanged: (span) => _update(() => _spans[id] = span),
        );
      case 'timeline':
        return _timeline(context, item);
      case 'field-shell':
        return _field(context, item);
      case 'page-footer':
        return AuraPageFooter(child: _arrange(context, item, record));
      case 'segments':
        return AuraSegmentedControl(
          semanticLabel: label,
          segments: [
            AuraSegmentedControlSegment(id: 'first', label: item['first'] as String),
            AuraSegmentedControlSegment(id: 'second', label: item['second'] as String),
            if (item['third'] != '') AuraSegmentedControlSegment(id: 'third', label: item['third'] as String),
          ],
          value: (_values[id] ?? item['value']) as String,
          onChange: item['locked'] == true ? _pick : (value) => _update(() => _values[id] = value),
        );
      case 'field':
        final multiline = item['multi'] == true;
        return AuraField(
          label: label,
          fixedHeight: !multiline,
          dependentPending: _state(item) == 'pending',
          collapseEmptyFoot: true,
          helpText: item['help'] == '' ? null : item['help'] as String,
          child: _Input(
            key: ValueKey((id, _preview, item['text'], _state(item) == 'empty')),
            enabled: _state(item) != 'disabled',
            value: _state(item) == 'empty' ? '' : item['text'] as String,
            placeholder: item['placeholder'] as String,
            multiline: multiline,
          ),
        );
      case 'switch':
        return AuraSwitch(
          label: label,
          value: (_values[id] ?? item['on']) as bool,
          supportingText: item['detail'] == '' ? null : item['detail'] as String,
          loading: _state(item) == 'loading',
          loadingSemanticLabel: 'Loading',
          onChanged: _state(item) == 'disabled' ? null : (value) => _update(() => _values[id] = value),
        );
      case 'banner':
        if (item['operationError'] == true) {
          final messages = (item['messages'] as List?)?.whereType<String>().where((e) => e.trim().isNotEmpty);
          return Column(
            mainAxisSize: MainAxisSize.min,
            spacing: s.related,
            children: [
              for (final message in messages != null && messages.isNotEmpty ? messages : [label])
                AuraBanner(title: message, tone: AuraBannerTone.values.byName(item['tone'])),
            ],
          );
        }
        final title = _optional(_cell(record, item['titleColumn'])) ?? label;
        final message = item['column'] == '' ? item['message'] as String : text;
        final name = _cell(record, item['toneColumn']);
        final tone =
            AuraBannerTone.values.where((v) => v != AuraBannerTone.brand && v.name == name).firstOrNull ??
            AuraBannerTone.values.byName(item['tone']);
        return AuraBanner(
          title: title,
          message: _optional(message),
          tone: tone,
          icon: tone == AuraBannerTone.neutral ? AuraIconName.info : null,
        );
      case 'alert':
        return AuraInlineAlert(message: text, tone: AuraBannerTone.values.byName(item['tone'] as String));
      case 'button':
        final buttonState = _state(item).isEmpty ? item['state'] : _state(item);
        final VoidCallback? onPress =
            buttonState == 'disabled' ||
                _needsSelection(item) ||
                (_state(item).isEmpty && item['guard'] == true && !_canContinue(item))
            ? null
            : _preview && item['operation'] != null
            ? () => _operate(item, record)
            : _custom && item['action'] == 'remove' && _node(_baseId)?['type'] == 'modal'
            ? () => _deleteFormRow(context, item)
            : _custom && _node(_baseId)?['type'] != 'modal'
            ? () => item['navigation'] == 'back'
                  ? _update(_popPage)
                  : item['navigation'] == 'close'
                  ? _closePage(_form, record)
                  : _go(item['target'], row: record, source: _node(_sheetId ?? _baseId)?['source'])
            : () => _act(item['action'], item);
        if (item['variant'] == 'row') {
          return AuraListRow(
            title: label,
            subtitle: _optional(item['supporting']),
            icon: item['leading'] == 'none' ? null : AuraIconName.values.byName(item['leading']),
            contained: true,
            showChevron: true,
            onTap: buttonState == 'loading' ? null : onPress,
          );
        }
        if (item['variant'] == 'plain' && buttonState != 'loading') {
          return Center(
            child: AuraTextButton(label: _buttonTitle(item, label), onPressed: onPress),
          );
        }
        return Align(
          child: AuraButton(
            label: _buttonTitle(item, label),
            full: item['full'] == true,
            variant: item['variant'] == 'plain'
                ? AuraButtonVariant.ghost
                : AuraButtonVariant.values.byName(item['variant'] as String),
            size: AuraButtonSize.values.byName(item['size'] as String),
            icon: switch (item['icon']) {
              'arrow' => AuraIconName.arrowRight,
              'check' => AuraIconName.check,
              'send' => AuraIconName.send,
              _ => null,
            },
            loading: buttonState == 'loading',
            onPressed: onPress,
          ),
        );
      default:
        return const SizedBox.shrink();
    }
  }

  (double, double) _range(_Data item, [String? id]) =>
      _spans[id ?? item['id']] ?? (-(item['from'] as num).toDouble(), (item['to'] as num).toDouble());

  Widget _hint(BuildContext context, String text) => _preview
      ? const SizedBox.shrink()
      : Center(
          child: Text(text, style: context.aura.typography.label(color: context.aura.colors.ink.secondary)),
        );

  Widget _timeline(BuildContext context, _Data item) {
    final segments = _node(item['segments']);
    final alternate = segments != null && (_values[segments['id']] ?? segments['value']) == 'second';
    final rail = _node(item['rail']);
    final selected = _record(rail);
    final window = _window(rail, selected);
    bool flagged(_Data row) =>
        item['flag'] != '' && item['flagValue'] != '' && _cell(row, item['flag']) == item['flagValue'];
    Widget empty() => AuraList(groups: const [], emptyLabel: alternate ? item['alternate'] : item['label']);
    if (_state(item) == 'empty') return empty();
    final entry = _children(item).firstOrNull;
    final slots = {
      if (entry != null)
        for (final slot in _children(entry)) slot['type']: slot,
    };
    final title = slots['entry-title'];
    if (item['source'] == '' ||
        item['date'] == '' ||
        entry == null ||
        title == null ||
        title['column'] == '') {
      if (_preview) return empty();
      return _hint(
        context,
        item['source'] == ''
            ? 'Choose a table'
            : item['date'] == ''
            ? 'Choose a date field'
            : entry == null
            ? 'Add an entry'
            : title == null
            ? 'Add a title to the entry'
            : 'Choose a title field',
      );
    }
    final picker = _walk(_layers).where((e) => e['id'] == item['range']).firstOrNull;
    final span = picker == null ? null : _range(picker);
    if (rail != null && window == null) return empty();
    final entries = <DateTime, List<_Data>>{};
    for (final row in _rows(item['source'])) {
      final day = DateTime.tryParse(_cell(row, item['date']));
      if (day == null || _cell(row, title['column']).isEmpty) continue;
      if (window != null && !_inside(day, window)) continue;
      if (alternate && item['filterMode'] == 'match' && !flagged(row)) continue;
      final months = Persona.monthsFrom(day);
      if (span == null || (months >= span.$1 && months <= span.$2)) (entries[day] ??= []).add(row);
    }
    if (alternate && item['filterMode'] == 'empty') {
      if (window == null) return empty();
      // Materialize only bounded windows. Untrusted dates must not expand
      // into years of day widgets while an author is editing the range.
      if (window.to.difference(window.from).inDays > 366) {
        return _hint(context, 'Choose a shorter date range');
      }
      final occupied = entries.keys.toSet();
      entries.clear();
      for (var day = window.from; !day.isAfter(window.to); day = DateTime(day.year, day.month, day.day + 1)) {
        if (!occupied.contains(day)) entries[day] = [];
      }
    }
    final order = ((selected?['index'] as int? ?? 0) * 2 + (alternate ? 1 : 0)).toDouble();
    if (entries.isEmpty) {
      return AuraSwap(
        sortValue: order,
        child: KeyedSubtree(key: ValueKey(order), child: empty()),
      );
    }
    final days = entries.keys.toList()..sort();
    final primary =
        _walk(_children(_layers.first))
            .where((e) => e['type'] == 'timeline' && e['source'] == item['source'])
            .firstOrNull ==
        item;
    bool starts(int i) => i == 0 || days[i].month != days[i - 1].month || days[i].year != days[i - 1].year;
    AuraTimelineEntry buildEntry(_Data row) {
      final sub = slots['entry-subtitle'];
      var subtitle = _cell(row, sub?['column']);
      final start = _number(row, sub?['column']), end = _number(row, sub?['until']);
      final span = sub != null && sub['until'] != '' && start != null && end != null;
      if (sub != null && sub['until'] != '') {
        subtitle = span
            ? _interval(start, end)
            : start == null
            ? sub['fallback']
            : '${sub['prefix']} ${_clock(start)}'.trim();
        if (sub['hideFlagged'] == true && flagged(row)) subtitle = '';
      }
      final badge = slots['entry-badge'];
      final status = _cell(row, badge?['column']);
      final value = slots['entry-value'];
      var amount = _cell(row, value?['column']);
      final first = _number(row, value?['column']), last = _number(row, value?['until']);
      final interval = value?['format'] == 'duration';
      if (interval) {
        final hours = first != null && last != null ? last - first : _number(row, value?['otherwise']);
        amount = hours == null ? value!['fallback'] : _duration(hours);
      } else if (value?['format'] == 'hours' && first != null) {
        amount = _duration(first);
      }
      final target = flagged(row) && entry['alternateTarget'] != ''
          ? entry['alternateTarget']
          : entry['target'];
      AuraSemanticValue time(String shown, String spoken) => AuraSemanticValue(
        visibleText: shown,
        spokenText: spoken,
        direction: AuraSemanticValueDirection.isolated,
        kind: AuraSemanticValueKind.temporal,
        isolatedTextDirection: TextDirection.ltr,
      );
      final typed = interval && amount.contains(':');
      return AuraTimelineEntry(
        title: _displayLabel(title, _cell(row, title['column'])),
        subtitle: span ? null : _optional(subtitle),
        semanticSubtitle: span && subtitle.isNotEmpty
            ? time(subtitle, subtitle.replaceAll(' – ', ' to '))
            : null,
        badge: badge == null || status.isEmpty
            ? null
            : AuraBadge(
                key: _submitted?.timeline == item['id'] && _submitted?.row == row['index']
                    ? _submitted?.key
                    : row['newest'] == true && primary
                    ? _newest
                    : null,
                label: status,
                tone: AuraBadgeTone.values.byName(
                  status == badge['match'] ? badge['matchTone'] : badge['tone'],
                ),
              ),
        value: typed ? null : _optional(amount),
        semanticValue: typed ? time(amount, "${amount.replaceFirst(RegExp(r':00$'), '')} hours") : null,
        onTap:
            entry['tappable'] != true ||
                (entry['hideUnavailable'] == true &&
                    entry['requires'] != '' &&
                    _cell(row, entry['requires']).isEmpty)
            ? null
            : target == '' || (entry['requires'] != '' && _cell(row, entry['requires']).isEmpty)
            ? _noop
            : () => _go(target, row: row, source: item['source']),
      );
    }

    // An unfiltered timeline never swaps pages. Avoid an extra compositing
    // layer between its entries and any glass floating over them.
    final swaps = rail != null || segments != null || span != null;
    final timeline = AuraTimeline(
      key: swaps ? ValueKey((order, jsonEncode(entries.values.expand((v) => v).toList()))) : null,
      days: [
        for (final (i, day) in days.indexed)
          AuraTimelineDay(
            dow: Persona.dow(day),
            date: day.day,
            monthKicker: item['months'] == true && starts(i) ? Persona.month(day) : null,
            time: Persona.timeOf(day),
            attention: entries[day]!.any(flagged),
            entries: entries[day]!.isEmpty
                ? [AuraTimelineEntry(title: item['alternate'], quiet: true)]
                : entries[day]!.map(buildEntry).toList(),
          ),
      ],
    );
    if (!swaps) return timeline;
    return AuraSwap(
      sortValue: rail != null || segments != null
          ? order
          : (span?.$1 ?? 0) + (span?.$2 ?? 0) + entries.length / 100,
      child: timeline,
    );
  }
}

class _Input extends StatefulWidget {
  const _Input({
    super.key,
    required this.value,
    required this.placeholder,
    required this.multiline,
    required this.enabled,
  });
  final String value, placeholder;
  final bool multiline, enabled;

  @override
  State<_Input> createState() => _InputState();
}

class _InputState extends State<_Input> {
  late final TextEditingController _controller = TextEditingController(text: widget.value);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AuraTextInput(
    contentType: AuraTextInputContentType.prose,
    controller: _controller,
    enabled: widget.enabled,
    placeholder: widget.placeholder,
    maxLines: widget.multiline ? 2 : 1,
    onChanged: (_) {},
  );
}
