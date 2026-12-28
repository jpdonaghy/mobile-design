part of 'playground.dart';

// Transitions are authored layers, not enums. A log entry is a snapshot of
// the action that ran and its destination, at the time it was confirmed.
typedef _Event = ({_Data action, _Data state, Duration at});

class _Activity {
  final events = <_Event>[];
  final scroll = ScrollController();
  final list = GlobalKey();
  GlobalKey foot = GlobalKey();
  double? room;
  Timer? tick;
  AuraToastHandle? toast;
  _Data? choice;
  Duration total = Duration.zero;
  final since = Stopwatch();

  void choose(_Data? next) {
    choice = next;
    foot = GlobalKey();
  }

  // Fixed moments advance simulated time. Relative moments run from the last
  // event. Neither kind may send the user backwards if they waited longer.
  Duration when(_Data stack, _Data action, _Data? record) {
    Duration hours(dynamic key) =>
        Duration(minutes: ((_number(record, key) ?? 0).clamp(0, 1e6) * 60).round());
    final last = events.lastOrNull?.at ?? hours(stack['startHour']);
    final now = last + Duration(seconds: since.elapsed.inSeconds);
    final target = switch (action['timing']) {
      'planned' => hours(action['moment']),
      'after' => last + Duration(minutes: (_number(record, action['delay']) ?? 0).clamp(0, 1e6).round()),
      _ => now,
    };
    return target > now ? target : now;
  }

  Duration? get reading {
    final last = events.lastOrNull;
    if (last == null) return null;
    final elapsed = Duration(seconds: since.elapsed.inSeconds);
    return switch (last.state['timer']) {
      'running' => total + elapsed,
      'temporary' => elapsed,
      _ => total,
    };
  }

  // In Design, follow the shortest configured path to a selected state.
  // A disconnected state has no history. Never invent a transition or tick.
  void inspect(_Data page, _Data? record, String? selected) {
    final stack = _children(page).where((n) => n['type'] == 'action-stack').firstOrNull;
    if (stack == null) return;
    final states = {
      for (final n in _children(stack))
        if (n['type'] == 'action-state') n['id']: n,
    };
    if (states.isEmpty) return;
    final goal = states.values.where((s) => _walk([s]).any((n) => n['id'] == selected)).firstOrNull;
    final row = _children(page).where((n) => n['type'] == 'activity-list').firstOrNull;
    final showRow = row != null && _children(row).any((n) => n['id'] == selected);
    if (goal == null && !showRow) return;
    final queue = [states.values.first];
    final paths = <_Data, List<_Data>>{queue.first: []};
    for (int i = 0; i < queue.length; i++) {
      final current = queue[i];
      if (current == goal || (showRow && i == 1)) {
        for (final action in paths[current]!) {
          append((
            state: states[action['nextState']]!,
            action: action,
            at: when(stack, action, record),
          ), run: false);
        }
        return;
      }
      for (final action in _children(current)) {
        final next = states[action['nextState']];
        if (next == null || paths.containsKey(next)) continue;
        paths[next] = [...paths[current]!, action];
        queue.add(next);
      }
    }
  }

  void append(_Event event, {bool run = true}) {
    final last = events.lastOrNull;
    if (last != null && last.state['timer'] == 'running') total += event.at - last.at;
    events.add(event);
    since.reset();
    if (run) since.start();
    choose(null);
  }

  void reset() {
    tick?.cancel();
    toast?.dismiss();
    toast = null;
    events.clear();
    total = Duration.zero;
    since
      ..stop()
      ..reset();
    room = null;
    choose(null);
  }

  void dispose() {
    tick?.cancel();
    scroll.dispose();
  }
}

String _shortSpan(Duration d) => d.inHours > 0 ? '${d.inHours}h ${d.inMinutes % 60}m' : '${d.inMinutes}m';
String _spokenSpan(Duration d) {
  String units(int n, String name) => n == 1 ? '1 $name' : '$n ${name}s';
  final minutes = units(d.inMinutes % 60, 'minute');
  return d.inHours == 0 ? minutes : '${units(d.inHours, 'hour')} $minutes';
}

String _stamp(Duration at) => _clock(at.inMinutes / 60);

extension _Activities on _CanvasState {
  _Data? get _currentState {
    final page = _node(_baseId);
    if (page == null) return null;
    final stack = _children(page).where((n) => n['type'] == 'action-stack').firstOrNull;
    if (stack == null) return null;
    final states = _children(stack).where((n) => n['type'] == 'action-state');
    if (!_preview) {
      final editing = states.where((n) => _walk([n]).any((x) => x['id'] == _selected)).firstOrNull;
      if (editing != null) return editing;
    }
    return _activity.events.lastOrNull?.state ?? states.firstOrNull;
  }

  // A table-backed link represents one queue. A single match carries
  // its actual record into the destination just like a Collection row.
  List<_Data> _links(_Data item) {
    final links = <_Data>[];
    for (final n in _children(item)) {
      if (_optional(n['source']) == null) {
        links.add(n);
        continue;
      }
      final rows = _rows(n['source']).where((row) => _included(n, row)).toList();
      if (rows.isEmpty && (_preview || (_doc['sampled'] == true && _selected != n['id']))) continue;
      links.add({
        ...n,
        'count': n['countRows'] == true ? rows.length : 0,
        if (rows.length > 1 && _optional(n['manyTarget']) != null) 'target': n['manyTarget'],
        if (rows.length == 1) 'match': rows.first,
      });
    }
    return links;
  }

  Widget _shortcuts(BuildContext context, _Data item, _Data? record) {
    final links = _links(item);
    if (links.isEmpty) return _hint(context, 'Add a quick link');
    AuraQuickLink link(_Data n) {
      final source = _optional(n['source']);
      final fromColumn = source == null ? _number(record, n['column']) : null;
      final count = (fromColumn ?? n['count'] as int).clamp(0, 99999).toInt();
      return AuraQuickLink(
        label: n['label'],
        icon: AuraIconName.values.byName(n['glyph']),
        count: count,
        semanticLabel: count == 0 ? null : _suffix('${n['label']}, $count', n['notice']),
        onTap: () {
          if (!_preview) return _select(n['id']);
          if (source != null && _node(n['target'])?['source'] == source && n['match'] == null) {
            _notice('Open a list to choose among matching records.');
            return;
          }
          _go(n['target'], row: n['match'], source: source);
        },
      );
    }

    return AuraQuickLinks(semanticLabel: item['label'], links: links.map(link).toList());
  }

  Widget _pill(BuildContext context, _Data item, _Data? record) {
    final aura = context.aura;
    final minutes = _number(record, item['column']);
    final d = minutes == null ? null : Duration(minutes: minutes.clamp(0, 1e6).round());
    return AuraFab.pill(
      leading: item['tone'] == 'none'
          ? null
          : SizedBox.square(
              dimension: AuraFab.glyphOf(context),
              child: Center(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: item['tone'] == 'positive'
                        ? aura.colors.contrast.positive
                        : aura.colors.contrast.muted,
                    shape: BoxShape.circle,
                  ),
                  child: SizedBox.square(dimension: aura.spacing.s3),
                ),
              ),
            ),
      label: d == null ? item['label'] : _shortSpan(d),
      semanticLabel: d == null
          ? _optional(item['spoken'])
          : [if (item['spoken'] != '') item['spoken'], _spokenSpan(d)].join(', '),
      onPressed: () => _go(item['target']),
    );
  }

  Widget _bigValue(BuildContext context, _Data n, _Data? record) {
    final aura = context.aura;
    final timer = n['metric'] == 'elapsed';
    final from = _number(record, n['fromHour']), to = _number(record, n['toHour']);
    final d = timer
        ? _activity.reading
        : n['metric'] == 'difference' && from != null && to != null
        ? Duration(minutes: ((to - from) * 60 - (_number(record, n['subtract']) ?? 0)).clamp(0, 1e7).round())
        : null;
    final label = n['label'] as String;
    final big = AuraBigValue(
      value: AuraSemanticValue(
        visibleText: d == null ? label : _shortSpan(d),
        spokenText: d == null ? (label == '—' ? 'No time yet' : label) : _spokenSpan(d),
        direction: AuraSemanticValueDirection.isolated,
        kind: d == null ? AuraSemanticValueKind.absence : AuraSemanticValueKind.temporal,
        isolatedTextDirection: TextDirection.ltr,
      ),
    );
    if (!timer) return big;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      spacing: aura.spacing.s2,
      children: [
        Flexible(child: big),
        if (d != null &&
            n['seconds'] == true &&
            !MediaQuery.disableAnimationsOf(context) &&
            _currentState?['timer'] != 'stopped')
          Text(
            "${(d.inSeconds % 60).toString().padLeft(2, '0')}s",
            style: aura.typography
                .tabular(aura.typography.heroUnit)
                .copyWith(color: aura.colors.ink.secondary),
          ),
      ],
    );
  }

  Widget _latest(BuildContext context, _Data n) {
    final last = _activity.events.lastOrNull;
    final note = last == null
        ? n['label']
        : [if (n['prefix'] != '') n['prefix'], last.action['label'], _stamp(last.at)].join(' · ');
    return Text(note, style: context.aura.typography.note(color: context.aura.colors.ink.secondary));
  }

  void _measureLog(Duration _) {
    if (!mounted) return;
    final page = context.findRenderObject(),
        list = _activity.list.currentContext?.findRenderObject(),
        foot = _activity.foot.currentContext?.findRenderObject();
    if (page is! RenderBox || list is! RenderBox || foot is! RenderBox || !list.hasSize || !foot.hasSize) {
      return;
    }
    double top(RenderBox b) => b.localToGlobal(Offset.zero, ancestor: page).dy;
    final room = math.max(0.0, top(foot) - top(list) - context.aura.spacing.s3);
    if (_activity.room == null || (_activity.room! - room).abs() > .5) _update(() => _activity.room = room);
  }

  Widget _log(BuildContext context, _Data item) {
    final events = _activity.events;
    final row = _children(item).firstOrNull;
    if (row == null) return _hint(context, 'Add a list row');
    final still = !_preview || MediaQuery.disableAnimationsOf(context);
    final motion = context.aura.motion;
    if (_preview) WidgetsBinding.instance.addPostFrameCallback(_measureLog);
    return KeyedSubtree(
      key: _activity.list,
      child: events.isEmpty
          ? AuraList(groups: const [], emptyLabel: item['label'])
          : TweenAnimationBuilder<double>(
              tween: Tween(end: _activity.room ?? MediaQuery.sizeOf(context).height),
              duration: still ? Duration.zero : motion.durSlow,
              curve: motion.standard,
              builder: (context, room, child) => ConstrainedBox(
                constraints: BoxConstraints(maxHeight: room),
                child: child,
              ),
              child: SingleChildScrollView(
                controller: _activity.scroll,
                reverse: true,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final (i, event) in events.indexed)
                      TweenAnimationBuilder<double>(
                        key: ValueKey(i),
                        tween: Tween(begin: 0, end: 1),
                        duration: still ? Duration.zero : motion.durSlow,
                        curve: motion.decelerate,
                        builder: (context, t, child) => Align(
                          alignment: Alignment.topCenter,
                          heightFactor: t,
                          child: Opacity(opacity: t, child: child),
                        ),
                        child: AuraListRow(
                          title: (row['title'] == 'state' ? event.state : event.action)['label'],
                          right: row['timestamp'] == true ? _stamp(event.at) : null,
                          icon: row['leading'] == 'none'
                              ? null
                              : AuraIconName.values.byName(event.action['glyph']),
                          bareIcon: row['leading'] == 'bare',
                          last: i == events.length - 1,
                        ),
                      ),
                  ],
                ),
              ),
            ),
    );
  }

  void _take(BuildContext context, _Data stack, _Data action, _Data? record, int generation) {
    if (!mounted ||
        !_preview ||
        generation != _activity.events.length ||
        _currentState == null ||
        !_children(_currentState!).contains(action)) {
      return;
    }
    final next = _children(stack)
        .where((s) => s['id'] == action['nextState'] && s['type'] == 'action-state')
        .firstOrNull;
    if (next == null) return;
    final at = _activity.when(stack, action, record);
    final still = MediaQuery.disableAnimationsOf(context);
    final motion = context.aura.motion;
    _update(() => _activity.append((action: action, state: next, at: at)));
    final scroll = _activity.scroll;
    if (scroll.hasClients && scroll.offset != 0) {
      if (still) {
        scroll.jumpTo(0);
      } else {
        unawaited(scroll.animateTo(0, duration: motion.durMedium, curve: motion.standard));
      }
    }
    _activity.tick?.cancel();
    // The stopped clock only needs new paint when the next slide's minute changes.
    final slow = still || next['timer'] == 'stopped';
    final interval = slow ? const Duration(minutes: 1) : const Duration(seconds: 1);
    _activity.tick = Timer.periodic(interval, (_) {
      if (mounted) _update(() {});
    });
    _activity.toast?.dismiss();
    if (action['toast'] != '') {
      _activity.toast = showAuraToast(
        context,
        message: _suffix(action['toast'], _stamp(at)),
        tone: AuraBannerTone.success,
      );
    }
  }

  Widget _stack(BuildContext context, _Data stack, _Data? record) {
    final state = _currentState;
    if (state == null) return _hint(context, 'Add a state');
    final children = _children(stack);
    final options = _children(state);
    final slider = children.where((n) => n['type'] == 'slide-confirm').firstOrNull;
    final close = children.where((n) => n['type'] == 'close-action').firstOrNull;
    final single = options.length == 1;
    final sliding = slider == null
        ? null
        : single
        ? options.first
        : _activity.choice;
    final aura = context.aura;
    final motion = aura.motion;
    final inset = AuraFab.hitInsetOf(context);
    final gap = aura.spacing.s3 - 2 * inset;
    final generation = _activity.events.length;
    Widget editable(_Data node, Widget child) => _preview ? child : _handle(node, child);
    void choose(_Data? n) {
      if (_preview && _activity.events.length == generation) _update(() => _activity.choose(n));
    }

    Widget button(int index, _Data n) {
      final label = n['label'] as String;
      final icon = AuraIconName.values.byName(n['glyph']);
      void tap() {
        if (slider == null) {
          _take(context, stack, n, record, generation);
        } else {
          choose(n);
        }
      }

      return editable(
        n,
        Row(
          mainAxisSize: MainAxisSize.min,
          spacing: aura.spacing.s3 - inset,
          children: [
            ExcludeSemantics(
              child: Text(label, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
            ),
            if (index == 0)
              AuraFab.circle(icon: icon, semanticLabel: label, onPressed: tap)
            else
              Padding(
                padding: EdgeInsets.all(inset),
                child: AuraButton.iconOnly(
                  icon: icon,
                  semanticsLabel: label,
                  size: AuraButtonSize.lg,
                  onPressed: tap,
                ),
              ),
          ],
        ),
      );
    }

    Widget slide(_Data n, _Data config) {
      final label = n['label'] as String;
      final at = _activity.when(stack, n, record);
      return editable(
        config,
        Padding(
          padding: EdgeInsets.all(inset),
          child: SizedBox(
            width: MediaQuery.sizeOf(context).width - 2 * aura.spacing.padScreen,
            child: AuraSlideConfirm<String>(
              model: AuraSlideConfirmModel(
                value: "$generation/${n['id']}",
                slideLabel: _suffix(config['label'], label.toLowerCase()),
                recordLabel: _suffix(config['records'], _stamp(at)),
                semanticLabel: label,
              ),
              onConfirm: n['nextState'] == '' || _state(config) == 'disabled'
                  ? null
                  : (_) => _take(context, stack, n, record, generation),
            ),
          ),
        ),
      );
    }

    final content = sliding != null
        ? slide(sliding, slider!)
        : Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.end,
            spacing: gap,
            children: [
              if (options.isEmpty) _hint(context, 'Add an action'),
              for (final (i, n) in options.indexed) button(i, n),
            ],
          );
    final turn = KeyedSubtree(key: _activity.foot, child: content);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      spacing: gap,
      children: [
        if (!_preview)
          turn
        else
          AnimatedSwitcher(
            duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : motion.durSlow,
            switchInCurve: Interval(.5, 1, curve: motion.decelerate),
            switchOutCurve: Interval(.5, 1, curve: motion.accelerate.flipped),
            layoutBuilder: (current, previous) =>
                Stack(alignment: AlignmentDirectional.bottomEnd, children: [...previous, ?current]),
            child: KeyedSubtree(key: ValueKey((generation, sliding?['id'])), child: turn),
          ),
        if (close != null)
          SizedBox(
            width: AuraFab.extentOf(context) + 2 * inset,
            child: Center(
              child: editable(
                close,
                AuraButton.iconOnly(
                  icon: AuraIconName.close,
                  semanticsLabel: _activity.choice == null ? close['label'] : close['cancel'],
                  onPressed: () {
                    if (_activity.choice != null) {
                      choose(null);
                    } else if (_preview && _history.isNotEmpty) {
                      _update(() {
                        _activity.reset();
                        _popPage();
                      });
                    }
                  },
                ),
              ),
            ),
          ),
      ],
    );
  }
}
