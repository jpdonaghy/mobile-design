// Export only the enabled controls of the current visit. The host receives
// opaque handles, never a way to address a record or trigger a write by ID.
import 'dart:convert';

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

/// Identify repeats without relying on button labels or list positions.
class PreviewActionLayer extends StatelessWidget implements AuraTopInsetMarker {
  const PreviewActionLayer({super.key, required this.id, this.row, required this.child});

  final String id;
  final String? row;
  final Widget child;

  @override
  double topInset(AuraThemeData aura) => auraTopInsetOf(child, aura);

  @override
  Widget build(BuildContext context) => child;
}

class PlaygroundActions {
  static int _generation = 0;
  final _actions = <String, VoidCallback>{};
  String? _published;
  int _frame = 0;
  int _epoch = 0;
  ModalRoute<dynamic>? _route;

  void invalidate() {
    _frame++;
    _actions.clear();
  }

  void reset() {
    invalidate();
    _route = null;
    _published = null;
  }

  bool invoke(String token) {
    final press = _actions[token];
    if (press == null || _route?.isCurrent != true) return false;
    invalidate();
    press();
    return true;
  }

  // Called during build when the host requests keyboard controls. Listen to
  // the local route so opening or dismissing a dialog renews the offer even
  // if the underlying screen has not changed.
  void observe(
    BuildContext context, {
    required Object? run,
    int revision = 0,
    required String? page,
    required String? person,
    String? row,
    required ValueChanged<String> publish,
    ValueChanged<List<Map<String, String>>>? observed,
  }) {
    invalidate();
    final current = ModalRoute.of(context);
    final frame = _frame;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!context.mounted || frame != _frame || current == null) return;
      final entries = <Map<String, String>>[];
      final callbacks = <VoidCallback>[];
      String? dialog;
      void offer(String id, String? row, String? label, VoidCallback? callback) {
        if (label == null || label.isEmpty || callback == null) return;
        entries.add({'id': id, 'row': ?row, 'label': label});
        callbacks.add(callback);
      }

      void collect(Element element, [PreviewActionLayer? layer]) {
        final widget = element.widget;
        if (widget is IgnorePointer && widget.ignoring ||
            widget is AbsorbPointer && widget.absorbing ||
            widget is Offstage && widget.offstage ||
            widget is ExcludeFocus && widget.excluding) {
          return;
        }
        if (widget is PreviewActionLayer) layer = widget;
        if (layer != null) {
          switch (widget) {
            case AuraButton():
              if (!widget.loading) offer(layer.id, layer.row, widget.label, widget.onPressed);
              return;
            case AuraTextButton():
              offer(layer.id, layer.row, widget.label, widget.onPressed);
              return;
            case AuraListRow():
              offer(layer.id, layer.row, widget.title, widget.onTap);
              return;
          }
        }
        element.visitChildren((child) => collect(child, layer));
      }

      void findDialog(Element element) {
        if (element == context || dialog != null) return;
        final widget = element.widget;
        if (widget is AuraConfirmDialog) {
          final route = ModalRoute.of(element);
          if (route?.isCurrent != true) return;
          _route = route;
          dialog = widget.title;
          offer('@cancel', null, widget.cancelLabel, widget.onCancel);
          offer('@confirm', null, widget.confirmLabel, widget.onConfirm);
          return;
        }
        element.visitChildren(findDialog);
      }

      _route = current;
      if (current.isCurrent) {
        context.visitChildElements(collect);
      } else {
        // Only the top confirmation route can answer. A picker or another
        // overlay exposes no actions from behind it.
        current.navigator?.overlay?.context.visitChildElements(findDialog);
      }
      if (current.isCurrent) observed?.call(entries);
      final payload = {
        'run': run,
        'page': page,
        'row': ?row,
        'person': ?person,
        'dialog': ?dialog,
        'actions': entries,
      };
      // A write can leave exactly the same actions enabled. Refresh the
      // result and retire the old handles even when the labels did not move.
      final signature = jsonEncode([revision, payload]);
      final changed = signature != _published;
      if (changed) _epoch = ++_generation;
      for (final (index, entry) in entries.indexed) {
        final token = '$_epoch/$index';
        entry['token'] = token;
        _actions[token] = callbacks[index];
      }
      // A layout-only refresh replaces callbacks without disturbing focus.
      if (changed) {
        _published = signature;
        publish(jsonEncode(payload));
      }
    });
  }
}
