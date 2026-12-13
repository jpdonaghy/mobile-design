import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:flutter/scheduler.dart';
import 'package:web/web.dart' as web;

/// Fires a bubbling `CustomEvent` on the view's host: the only way the Layers view speaks to the
/// page.
void tellPage(web.Element? host, String type, Map<String, Object?> detail) {
  host?.dispatchEvent(web.CustomEvent(type, web.CustomEventInit(bubbles: true, detail: detail.jsify())));
}

bool _hooked = false;

/// `window.auraGallery.timeDilation(factor)`: slows every animation in the engine by [factor],
/// so a harness can photograph the middle of a motion. 1 is real time.
void exposeTimeDilation() {
  if (_hooked) return;
  _hooked = true;
  final JSObject? gallery = web.window.getProperty<JSObject?>('auraGallery'.toJS);
  gallery?.setProperty(
    'timeDilation'.toJS,
    ((JSNumber factor) {
      timeDilation = factor.toDartDouble.clamp(0.01, 1000);
    }).toJS,
  );
}
