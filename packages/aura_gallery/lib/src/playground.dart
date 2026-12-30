/// One phone, one editable document. The feature scenes are only used by the
/// separate reference view. Design and Preview walk the same layer tree.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';
import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

import 'persona.dart';
import 'scene.dart';
import 'stage.dart';
import 'trim_bottom.dart';
import 'playground_data.dart';
import 'playground_preview.dart';

part 'playground_activity.dart';
part 'playground_controls.dart';
part 'playground_forms.dart';
part 'playground_records.dart';
part 'playground_review.dart';
part 'playground_actions.dart';
part 'playground_layout.dart';
part 'playground_screens.dart';
part 'playground_intervals.dart';

Scene playgroundScene(web.Element host) => Scene(
  id: 'playground',
  name: 'Playground',
  slots: const <SceneSlotInfo>[(id: 'canvas', component: 'screen')],
  live: const ['canvas'],
  // Include actions above the page (for example Undo) in the same live
  // focus and semantics tree as the preview that opened them.
  builder: (_) => SceneSlot(
    id: 'canvas',
    child: LocalOverlay(page: (_) => _Canvas(host)),
  ),
);

typedef _Data = Map<String, dynamic>;
List<_Data> _children(_Data node) => (node['children'] as List? ?? []).cast<_Data>();
Iterable<_Data> _walk(List<_Data> items) sync* {
  for (final item in items) {
    yield item;
    yield* _walk(_children(item));
  }
}

String _cell(_Data? record, dynamic field) => record?[field]?.toString().trim() ?? '';
String _suffix(String value, String suffix) => value.isEmpty ? '' : '$value $suffix'.trim();
void _noop() {}
void _pick(String _) {}

// Overlays drawn in place keep the screen underneath mounted. While it is
// covered, keep its controls out of all three interaction paths, as a route
// would. Keep the wrappers mounted so reopening a layer preserves its state.
Widget _modalLayer({required bool active, required Widget child}) => ExcludeSemantics(
  excluding: !active,
  child: ExcludeFocus(
    excluding: !active,
    child: IgnorePointer(ignoring: !active, child: child),
  ),
);

class _Canvas extends StatefulWidget {
  const _Canvas(this.host);
  final web.Element host;
  @override
  State<_Canvas> createState() => _CanvasState();
}

// A participant keeps their own navigation, input and decision drafts.
// The preview's records stay shared. There is only one mounted canvas.
class _Visit {
  final values = <String, dynamic>{};
  final spans = <String, (double, double)>{};
  final forms = _FormState();
  final records = _RecordState();
  final activity = _Activity();
  final history = <({String id, _Data? pick, int step})>[];
  final picks = <String, _Data>{};
  final draftEntities = <String, String>{};
  final decisions = <(String?, int?), _Decision>{};
  String? base, sheet, previousSheet;
  int step = 0;
  bool raised = false, missed = false;
  void dispose() {
    records.reset();
    activity.dispose();
    forms.dispose();
  }
}

class _CanvasState extends State<_Canvas> {
  final _previewActions = PlaygroundActions();
  _Data? _pendingStep;

  // Only a journey player requests checkpoints. Never export draft fields
  // or keystrokes. Compare committed rows and the real next enabled actions.
  void _journeyStep(
    _Data item,
    String outcome, {
    _Data? row,
    bool inSheet = false,
    Iterable<Map<String, String>>? issues,
  }) {
    if (!_actionBridge || _doc['traceJourney'] != true) return;
    if (inSheet && outcome == 'invalid') {
      issues = [
        {'field': item['historyReason'], 'rule': 'required'},
      ];
    }
    _pendingStep = {
      'run': _doc['run'],
      'action': item['id'],
      'actor': _doc['participant'] ?? '',
      'outcome': outcome,
      'issues': ?issues?.toList(),
      'row': ?row?['@row'],
      'changes': _model.reviewChanges(_doc),
    };
    if (inSheet) _finishStep(const []);
  }

  void _finishStep(List<Map<String, String>> actions) {
    final step = _pendingStep;
    _pendingStep = null;
    if (step == null || step['run'] != _doc['run'] || step['actor'] != (_doc['participant'] ?? '')) return;
    step['offered'] = [
      for (final a in actions) {'id': a['id'], 'row': ?a['row']},
    ];
    step['page'] = _raised ? _sheetId : _baseId;
    widget.host.dispatchEvent(
      web.CustomEvent('aura:journey-step', web.CustomEventInit(detail: jsonEncode(step).toJS)),
    );
  }

  bool get _actionBridge => _preview && _custom && _doc['actionBridge'] == true;
  void _update(VoidCallback change) {
    _previewActions.invalidate();
    setState(change);
  }

  final _keys = <String, GlobalKey>{};
  final _comparisonOffsets = <ScrollableState, double>{};
  late final web.MutationObserver _observer;
  final _visits = <String, _Visit>{};
  _Visit _visit = _Visit();
  Map<String, dynamic> get _values => _visit.values;
  String? _lastRoute;
  bool _confirmingSheet = false;
  final _note = TextEditingController();
  final _model = PlaygroundData();
  _Activity get _activity => _visit.activity;
  var _newest = GlobalKey();
  ({String timeline, int row, GlobalKey key})? _submitted;
  _Data _doc = {};
  List<_Data> _availability = [];
  Map<(String, String), _Data> _timeRanges = {};
  Set<(String, String)> _dateColumns = {};
  Set<(String, String)> _moneyColumns = {};
  Set<(String, String)> _recordLinks = {};
  Map<(String, String), Set<String>> _states = {};
  bool _open = false, _ends = false, _announce = false;
  bool get _missed => _visit.missed;
  set _missed(bool value) => _visit.missed = value;
  int get _step => _visit.step;
  set _step(int value) => _visit.step = value;
  bool get _custom => _layers.isNotEmpty && _layers.first['type'] != 'screen';
  String? get _baseId => _visit.base;
  set _baseId(String? value) => _visit.base = value;
  String? get _sheetId => _visit.sheet;
  set _sheetId(String? value) => _visit.sheet = value;
  List<({String id, _Data? pick, int step})> get _history => _visit.history;
  _FormState get _forms => _visit.forms;
  _RecordState get _records => _visit.records;
  bool get _raised => _visit.raised;
  set _raised(bool value) => _visit.raised = value;
  Map<String, _Data> get _picks => _visit.picks;
  Map<(String?, int?), _Decision> get _decisions => _visit.decisions;
  bool get _preview => _doc['preview'] == true;
  String? _pickedOnCanvas;
  String? get _selected => _doc['selected'] as String?;
  List<_Data> get _layers => (_doc['layers'] as List? ?? []).cast<_Data>();
  _Data get _form => _custom ? _node(_baseId)! : _layers.last;
  List<_Data> get _steps => _forms.steps(_form);
  List<_Data> _rows(dynamic table, [dynamic scope]) {
    final rows = _model.rows(_doc, table);
    if (rows.isEmpty || (scope != 'first' && scope != 'last')) return rows;
    return [
      {...(scope == 'last' ? rows.last : rows.first), 'single': true},
    ];
  }

  Map<String, (double, double)> get _spans => _visit.spans;
  String _state(_Data item) {
    if (_preview) return '';
    if (item['id'] == _selected && _doc['state'] != '') return _doc['state'] ?? '';
    return _doc['states']?[item['id']] ?? '';
  }

  Widget _held(_Data item, Widget child) {
    final state = _state(item);
    if (state.isEmpty) return child;
    return AuraShownState(
      hovered: state == 'hovered',
      pressed: state == 'pressed',
      focused: state == 'focused',
      child: child,
    );
  }

  // Timeline uses typed slots rather than a separate widget for each string.
  bool _active(_Data item) =>
      item['id'] == _selected ||
      (const ['timeline', 'milestones', 'quick-links', 'activity-list'].contains(item['type']) &&
          _walk(_children(item)).any((n) => n['id'] == _selected));

  @override
  void initState() {
    super.initState();
    widget.host.addEventListener('aura:probe', _probe);
    widget.host.addEventListener('aura:request-point', _requestPoint);
    widget.host.addEventListener('aura:invoke-preview-action', _invokeAction);
    widget.host.setAttribute('data-samples', jsonEncode(PlaygroundData.samples));
    _read();
    _observer = web.MutationObserver(_changed.toJS)
      ..observe(
        widget.host,
        web.MutationObserverInit(attributes: true, attributeFilter: ['data-playground'.toJS].toJS),
      );
  }

  // Ask Flutter for the actual hit path at the pointer. This also handles
  // nested scroll views, repeated rows, transformed views and pinned chrome.
  // There is no frame callback or tree scan when the pointer is idle.
  late final JSFunction _probe = ((web.CustomEvent event) {
    if (!mounted || _preview) return;
    final root = context.findRenderObject();
    if (root is! RenderBox || !root.attached || !root.hasSize) return;
    RenderBox view = root;
    while (view.parent is RenderBox) {
      view = view.parent! as RenderBox;
    }
    if (!view.hasSize || view.size.isEmpty) return;
    final size = view.size;
    final point = jsonDecode((event.detail as JSString).toDart);
    final hit = BoxHitTestResult();
    view.hitTest(hit, position: Offset(point[0] * size.width, point[1] * size.height));
    final result = <List<Object>>[];
    for (final target in hit.path.map((e) => e.target).whereType<_LayerBox>()) {
      final bounds = MatrixUtils.transformRect(target.getTransformTo(view), target.paintBounds);
      final rect = bounds.intersect(Offset.zero & size);
      if (!rect.isFinite || rect.isEmpty) continue;
      result.add([
        target.id,
        rect.left / size.width,
        rect.top / size.height,
        rect.width / size.width,
        rect.height / size.height,
      ]);
    }
    widget.host.dispatchEvent(
      web.CustomEvent('aura:hit', web.CustomEventInit(detail: jsonEncode(result).toJS)),
    );
  }).toJS;

  late final JSFunction _requestPoint = ((web.Event _) {
    if (!mounted || !_preview || !_custom) return;
    widget.host.dispatchEvent(
      web.CustomEvent('aura:current-point', web.CustomEventInit(detail: jsonEncode(_reviewVisit()).toJS)),
    );
  }).toJS;

  late final JSFunction _invokeAction = ((web.CustomEvent event) {
    if (!mounted || !_actionBridge || !event.detail.isA<JSString>()) return;
    if (!_previewActions.invoke((event.detail as JSString).toDart)) return;
    event.preventDefault();
    if (mounted) _update(_noop);
  }).toJS;

  void _changed(JSArray<web.MutationRecord> _, web.MutationObserver observer) {
    if (!mounted) return;
    final incoming = jsonDecode(widget.host.getAttribute('data-playground')!) as _Data;
    if (_preview &&
        (incoming['preview'] != true ||
            incoming['participant'] != _doc['participant'] ||
            incoming['run'] != _doc['run'] ||
            incoming['projection'] != _doc['projection'])) {
      _confirmingSheet = false;
      Navigator.of(context).popUntil((route) => route.isFirst);
    }
    _update(() => _read(incoming));
  }

  void _read([_Data? incoming]) {
    final old = _doc;
    final oldSelection = _selected;
    final wasPreview = _preview;
    final oldIndex = _walk(_layers).toList().indexWhere((n) => n['id'] == oldSelection);
    _doc = incoming ?? jsonDecode(widget.host.getAttribute('data-playground') ?? '{}') as _Data;
    if (_layers.isEmpty) return;
    _studioFrame(old);
    _states = {
      for (final t in (_doc['tables'] as List? ?? []).cast<_Data>())
        for (final field in (t['fields'] as List).cast<_Data>())
          if (field['states'] case final List choices)
            (t['id'] as String, field['id'] as String): {
              for (final choice in choices) choice['name'] as String,
            },
    };
    _timeRanges = {
      for (final t in (_doc['tables'] as List? ?? []).cast<_Data>())
        for (final field in (t['fields'] as List).cast<_Data>())
          if (field['timeRange'] case final _Data range) (t['id'] as String, field['id'] as String): range,
    };
    _dateColumns = {
      for (final t in (_doc['tables'] as List? ?? []).cast<_Data>())
        for (final field in (t['fields'] as List).cast<_Data>())
          if (field['type'] == 'date') (t['id'] as String, field['id'] as String),
    };
    _moneyColumns = {
      for (final t in (_doc['tables'] as List? ?? []).cast<_Data>())
        for (final field in (t['fields'] as List).cast<_Data>())
          if (field['money'] == true) (t['id'] as String, field['id'] as String),
    };
    final nodes = _walk(_layers).toList();
    _recordLinks = {
      for (final t in (_doc['tables'] as List? ?? []).cast<_Data>())
        for (final field in (t['fields'] as List).cast<_Data>())
          if (field['parentRule'] != null) (t['id'] as String, field['id'] as String),
      for (final t in (_doc['tables'] as List? ?? []).cast<_Data>())
        for (final field in (t['fields'] as List).cast<_Data>())
          if (field['derived'] case {'table': final String child, 'relation': final String relation})
            (child, relation),
      for (final n in nodes)
        if (n['type'] == 'record-action' &&
            _optional(n['historyTable']) != null &&
            _optional(n['historyParent']) != null)
          (n['historyTable'] as String, n['historyParent'] as String),
      for (final n in nodes)
        if (n['parentKey'] == '@row' && n['source'] is String && _optional(n['relation']) != null)
          (n['source'] as String, n['relation'] as String),
    };
    _availability = [
      if (_preview)
        for (final n in nodes)
          if (n['type'] == 'record-action' &&
              n['scope'] == 'row' &&
              n['checkOverlap'] == true &&
              _optional(n['overlapLabel']) != null)
            n,
    ];
    final ids = {for (final n in nodes) n['id']};
    _keys.removeWhere((id, _) => !ids.contains(id));
    final reset = !_preview || !wasPreview || old['focus'] != _doc['focus'] || old['run'] != _doc['run'];
    final switching = !reset && old['participant'] != _doc['participant'];
    final review = reset && _preview ? _doc['review'] as _Data? : null;
    if (reset) {
      _visit.draftEntities.clear();
      _lastRoute = null;
      for (final prior in _visits.values) {
        prior.dispose();
      }
      _visits.clear();
      _records.reset();
      _model.reset();
      if (review != null) {
        _model.restoreChanges(_doc, (review['changes'] as List).cast<_Data>());
      }
    } else if (switching) {
      _records.cancelAction(keepFailure: true);
      _records.toast?.dismiss();
      _visits[old['participant']] = _visit;
      final prior = _visits.remove(_doc['participant']);
      _visit = prior ?? _Visit();
      _lastRoute = null;
      if (prior != null && _doc['dismissVisit'] != true) {
        _bindDraft();
        return;
      }
    }
    if (old['boardRevision'] != _doc['boardRevision']) {
      _records.toast?.dismiss();
      _submitted = null;
    }
    final renew = !switching && _doc['visit'] != null && _doc['visit'] != old['visit'];
    if (renew || _doc['dismissVisit'] == true) {
      _lastRoute = null;
      _records.reset();
    }
    if (reset || switching || renew || _doc['dismissVisit'] == true) {
      _spans.clear();
      _open = _doc['page'] == 1;
      _step = _doc['step'] ?? 0;
      _activity.reset();
      _forms.reset(nodes, _preview, _selected, {
        for (final page in _layers)
          for (final q in _walk([page]))
            if (q['type'] == 'question' &&
                (q['format'] == 'usd' || _moneyColumns.contains((page['source'], q['writeField']))))
              q['id'] as String,
      });
      if (_preview && _doc['initialAnswers'] is _Data) {
        _forms.seed((_doc['initialAnswers'] as _Data).cast<String, String>());
      }
      if (_custom) {
        _values.clear();
        _spans.clear();
        _picks.clear();
        _decisions.clear();
        _missed = false;
        final page = _layers[_doc['dismissVisit'] == true ? 0 : _doc['page']];
        // The host resolves a saved row ID in the current table on every run.
        // Use the same live row pick as a tap so later changes still project.
        final index = _doc['pointRow'];
        if (index is int) {
          final row = _rows(page['source']).where((r) => r['index'] == index).firstOrNull;
          if (row != null) _picks[page['id']] = {...row, 'single': true};
        }
        _raised = page['type'] == 'sheet';
        _visit.previousSheet = null;
        _sheetId = _raised ? page['id'] : null;
        _baseId = _raised ? page['under'] : page['id'];
        _history.clear();
        if (review != null) _restoreVisit(review);
        if (page['type'] == 'modal') _startForm(page, at: _step);
        if (!_preview && page['type'] == 'board') _activity.inspect(page, _record(page), _selected);
        if (_raised && _children(page).any((n) => n['behavior'] == 'confirm')) _decision.confirmed = false;
      } else {
        _resetAnswers(examples: _step);
      }
    }
    _bindDraft();
    // A mouse selection is already in view. Never move the action under
    // the pointer when the user picks the face of a row to edit it.
    final clicked = _pickedOnCanvas == _selected;
    _pickedOnCanvas = null;
    if (!_preview &&
        !clicked &&
        (oldSelection != _selected ||
            wasPreview ||
            oldIndex != nodes.indexWhere((n) => n['id'] == _selected) ||
            old['focus'] != _doc['focus'])) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _reveal(_keys[nodes.where(_active).firstOrNull?['id']]);
      });
    }
  }

  // Two requests can occupy the same source row at different times.
  // Reopen a partial reply only for the same participant and request.
  void _bindDraft() {
    final entity = _doc['entity'];
    final id = _doc['entityPage'];
    if (entity is! String || id is! String || _doc['dismissVisit'] == true) return;
    final prior = _visit.draftEntities[id];
    final page = _node(id);
    if (prior != null && prior != entity && page != null) _forms.discardFields(page);
    _visit.draftEntities[id] = entity;
  }

  void _studioFrame(_Data old) {
    // A shorter baseline can clamp the position of the sheet, screen or
    // isolated composition. Only inspect scrollables on the initial hold.
    if (_doc['comparing'] == true) {
      if (old['comparing'] != true) {
        _comparisonOffsets.clear();
        for (final key in _keys.values) {
          final target = key.currentContext;
          if (target == null) continue;
          final scroll = Scrollable.maybeOf(target, axis: Axis.vertical);
          if (scroll != null && scroll.position.hasPixels) {
            _comparisonOffsets[scroll] = scroll.position.pixels;
          }
        }
      }
      return;
    }
    if (_doc['states'] == null) {
      _comparisonOffsets.clear();
      return;
    }
    final current = _doc;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !identical(current, _doc)) return;
      for (final entry in _comparisonOffsets.entries) {
        if (!entry.key.mounted) continue;
        final pos = entry.key.position;
        if (!pos.hasContentDimensions) continue;
        final offset = entry.value.clamp(pos.minScrollExtent, pos.maxScrollExtent);
        if (pos.pixels != offset) pos.jumpTo(offset);
      }
      _comparisonOffsets.clear();
      if (current['reveal'] != null) _reveal(_keys[current['reveal']]);
      // Visibility depends on form answers, selected records and the active
      // action stack. Report the rendered handles instead of copying those rules.
      final ids = [
        for (final e in _keys.entries)
          if (e.value.currentContext != null) e.key,
      ];
      widget.host.dispatchEvent(
        web.CustomEvent('aura:studio-layers', web.CustomEventInit(detail: jsonEncode(ids).toJS)),
      );
    });
  }

  void _reveal(GlobalKey? key, {bool always = false, bool clearToast = false}) {
    final target = key?.currentContext;
    if (target == null || !target.mounted) return;
    final scroll = Scrollable.maybeOf(target, axis: Axis.vertical);
    if (scroll == null) return;
    final at = target.findRenderObject()! as RenderBox;
    final viewport = scroll.context.findRenderObject()! as RenderBox;
    final y = at.localToGlobal(Offset.zero, ancestor: viewport).dy;
    final margin = context.aura.spacing.s9 * (clearToast ? 3 : 2);
    if (always) {
      final nav = _keys[_children(_layers.first).first['id']]?.currentContext?.findRenderObject();
      if (nav is! RenderBox) return;
      final top = nav.localToGlobal(Offset(0, nav.size.height), ancestor: viewport).dy;
      final targetY = key == _newest ? top + (viewport.size.height - top) / 3 : top;
      final position = scroll.position;
      final to = (position.pixels + y - targetY).clamp(position.minScrollExtent, position.maxScrollExtent);
      final motion = context.aura.motion;
      if (MediaQuery.disableAnimationsOf(context)) {
        position.jumpTo(to);
      } else {
        position.animateTo(to, duration: motion.durSlow, curve: motion.decelerate);
      }
      return;
    }
    // Centering a collection taller than the usable viewport can hide its
    // filters underneath the fixed navigation. Reveal the start instead.
    if (at.size.height > viewport.size.height - 2 * margin) {
      if (y >= margin && y <= 2 * margin) return;
      final position = scroll.position;
      final to = (position.pixels + y - margin).clamp(position.minScrollExtent, position.maxScrollExtent);
      if (MediaQuery.disableAnimationsOf(target)) {
        position.jumpTo(to);
      } else {
        position.animateTo(to, duration: target.aura.motion.durBase, curve: target.aura.motion.easeOut);
      }
      return;
    }
    if (y >= 0 && y + at.size.height <= viewport.size.height - margin) return;
    Scrollable.ensureVisible(
      target,
      alignment: .45,
      duration: MediaQuery.disableAnimationsOf(target) ? Duration.zero : target.aura.motion.durBase,
      curve: target.aura.motion.easeOut,
    );
  }

  @override
  void dispose() {
    widget.host.removeEventListener('aura:probe', _probe);
    widget.host.removeEventListener('aura:request-point', _requestPoint);
    widget.host.removeEventListener('aura:invoke-preview-action', _invokeAction);
    _previewActions.reset();
    _visit.dispose();
    for (final prior in _visits.values) {
      prior.dispose();
    }
    _observer.disconnect();
    _note.dispose();
    super.dispose();
  }

  void _select(String id) {
    if (_selected != id) _pickedOnCanvas = id;
    widget.host.dispatchEvent(web.CustomEvent('aura:select-layer', web.CustomEventInit(detail: id.toJS)));
  }

  // Never reuse the same GlobalKey for two occurrences of a repeated template.
  Widget _layer(BuildContext context, _Data item, {_Data? record, bool last = true, bool contained = false}) {
    var child = _part(context, item, record: record, last: last, contained: contained);
    if (_actionBridge && (item['type'] == 'button' || item['type'] == 'record-action')) {
      child = PreviewActionLayer(id: item['id'], row: record?['@row'], child: child);
    }
    if (item['linked'] == true) return child;
    return _handle(item, child, record: record);
  }

  Widget _handle(_Data item, Widget child, {_Data? record}) {
    final id = item['id'] as String;
    final first =
        record == null ||
        (record['firstVisible'] as bool? ?? (record['index'] == 0 || record['single'] == true));
    return _Handle(
      id: id,
      key: first ? _keys.putIfAbsent(id, GlobalKey.new) : null,
      edit: !_preview,
      selected: _active(item),
      // The real action lane wins taps. The face still selects the layer.
      allowChildTaps: item['children'] != null || (item['type'] == 'action-row' && item['action'] == 'open'),
      onSelect: () => _select(id),
      child: first ? _held(item, child) : child,
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_actionBridge) {
      _previewActions.observe(
        context,
        run: _doc['run'],
        revision: _model.revision,
        observed: _pendingStep == null ? null : _finishStep,
        person: _doc['participant'],
        page: _raised ? _sheetId : _baseId,
        row: _doc['traceJourney'] == true ? (_picks[_raised ? _sheetId : _baseId]?['@row']) : null,
        publish: (detail) => widget.host.dispatchEvent(
          web.CustomEvent('aura:preview-actions', web.CustomEventInit(detail: detail.toJS)),
        ),
      );
    } else {
      _previewActions.reset();
    }
    if (_layers.isEmpty) return const SizedBox.shrink();
    final base = context.aura;
    final theme = _doc['compact'] == true
        ? AuraThemeData.compose(
            brightness: base.brightness,
            palette: base.palette,
            density: AuraDensity.compact,
            radius: base.radius,
            card: base.cardStyle,
            material: base.material,
            fontFamily: base.fontFamily,
            fontFamilyFallback: base.fontFamilyFallback,
          )
        : base;
    final canvas = Builder(builder: _canvas);
    return AuraTheme(
      data: theme,
      // Selecting a design surface should leave keyboard and screen reader
      // focus with the editor. Only Preview opens live modal routes.
      child: _preview ? canvas : AuraOverlayInPlace(open: false, child: canvas),
    );
  }

  Widget _canvas(BuildContext context) {
    final focus = _walk(_layers).where((n) => n['id'] == _doc['focus']).firstOrNull;
    if (focus != null) {
      final s = context.aura.spacing;
      return SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: EdgeInsets.all(s.padScreen),
            child: _layer(
              context,
              focus,
              record:
                  _rows(_doc['focusTable'], _doc['focusScope']).firstOrNull ??
                  (_custom ? _record(_layers[_doc['page']]) : null),
            ),
          ),
        ),
      );
    }
    if (_custom) return _screens(context);
    final page = _layers.first;
    final items = _children(page);
    final main = ScenePage(
      top: _layer(context, items.first),
      page: AuraScreen(
        children: [
          for (final item in items.skip(1).take(items.length - 2).where(_forms.visible))
            if (const ['sequence-rail', 'switch', 'timeline', 'definition-row'].contains(item['type']))
              _layer(context, item).fullBleed()
            else
              _layer(context, item),
        ],
      ),
      bar: _layer(context, items.last),
    );
    if (!_preview) return _open ? _modal(context) : main;
    return Stack(
      fit: StackFit.expand,
      children: [
        _modalLayer(active: !_open, child: main),
        RaisedInPlace.page(
          shown: _open,
          onGone: () {
            if (!_announce || !mounted) return;
            _announce = false;
            showAuraToast(context, message: _layers.last['toast'], tone: AuraBannerTone.success);
            final fallback = _children(_layers.first).where((e) => e['type'] == 'range-picker').firstOrNull;
            _reveal(_newest.currentContext != null ? _newest : _keys[fallback?['id']], always: true);
          },
          child: _modalLayer(active: _open, child: _modal(context)),
        ),
      ],
    );
  }
}

/// The selection outline is paint only, so turning it off never moves a pixel.
/// Preserve the layout markers consulted by AuraScreen.
class _Handle extends StatelessWidget implements AuraSectionHeaderMarker, AuraTopInsetMarker {
  const _Handle({
    super.key,
    required this.id,
    required this.edit,
    required this.selected,
    required this.allowChildTaps,
    required this.onSelect,
    required this.child,
  });
  final String id;
  final bool edit, selected, allowChildTaps;
  final VoidCallback onSelect;
  final Widget child;
  @override
  bool get isSectionHeader => auraIsSectionHeader(child);
  @override
  double topInset(AuraThemeData aura) => auraTopInsetOf(child, aura);
  @override
  Widget build(BuildContext context) {
    if (!edit) return child;
    return _LayerRegion(
      id: id,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onSelect,
          child: DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(context.aura.radii.sm),
              border: selected ? Border.all(color: context.aura.colors.info.color) : null,
            ),
            child: ExcludeFocus(
              child: IgnorePointer(ignoring: !allowChildTaps, child: child),
            ),
          ),
        ),
      ),
    );
  }
}

class _LayerRegion extends SingleChildRenderObjectWidget {
  const _LayerRegion({required this.id, required super.child});
  final String id;
  @override
  _LayerBox createRenderObject(BuildContext context) => _LayerBox(id);
  @override
  void updateRenderObject(BuildContext context, _LayerBox renderObject) => renderObject.id = id;
}

class _LayerBox extends RenderProxyBox {
  _LayerBox(this.id);
  String id;
}
