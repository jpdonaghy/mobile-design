/// The Aura gallery's live renders: one Flutter web engine, many views.
///
/// The gallery boots this bundle once per visit and lends each page a set
/// of reusable engine surfaces. State flows in through
/// attributes (`<html>` for the environment, the host for the view's own); what
/// flows out is bubbling `aura:*` events on the host. The whole contract is in
/// wiki/reference/gallery.md.
library;

import 'dart:async';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:ui_web' as ui_web;

import 'package:aura/aura.dart' show AuraGlass;
import 'package:flutter/rendering.dart' show RenderView;
import 'package:flutter/scheduler.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

import 'src/config.dart';
import 'src/environment.dart';
import 'src/gallery_app.dart';
import 'scenes.g.dart';
import 'src/registry.dart';
import 'src/scene.dart';
import 'specimens.g.dart';

// Held for the life of the page; dropping it would let semantics switch off.
SemanticsHandle? semanticsHandle;

final SpecimenRegistry specimens = SpecimenRegistry(allSpecimens);

final SceneRegistry scenes = SceneRegistry(allScenes);

// A frame in one phone normally submits every mounted RenderView to the
// GPU. TickerMode alone cannot prevent these submissions or the shared
// canvas resizing between phones. Keep every view registered for input,
// metrics and hot reload. Only skip the paused surfaces during a draw.
class _GalleryBinding extends WidgetsFlutterBinding {
  bool _drawing = false;

  @override
  void drawFrame() {
    _drawing = true;
    try {
      super.drawFrame();
    } finally {
      _drawing = false;
    }
  }

  @override
  Iterable<RenderView> get renderViews => _drawing ? super.renderViews.where(_active) : super.renderViews;

  bool _active(RenderView view) {
    final surface = ui_web.views.getHostElement(view.flutterView.viewId) as web.Element?;
    if (surface == null || !surface.hasAttribute('data-aura-surface')) return true;
    return surface.parentElement?.hasAttribute('data-aura-paused') != true;
  }
}

Future<void> main() async {
  _GalleryBinding();

  // A specimen that throws shows a quiet line instead of the red screen. The
  // error itself still reaches the console through FlutterError.onError.
  ErrorWidget.builder = (FlutterErrorDetails details) => Builder(
    builder: (BuildContext context) => Directionality(
      textDirection: Directionality.maybeOf(context) ?? TextDirection.ltr,
      child: const NoSpecimen(message: 'This specimen didn’t render.'),
    ),
  );

  final GalleryConfig config = GalleryConfig.read();
  if (config.semantics) {
    semanticsHandle = SemanticsBinding.instance.ensureSemantics();
  }
  // A live Stage starting in Glass can load its shader during font setup.
  // The view still renders its fallback if the asset is slow or unavailable.
  if (web.document.documentElement?.getAttribute('data-material') == 'glass' &&
      web.document.querySelector('[data-room-view="stage"][data-aura-view]') != null) {
    unawaited(AuraGlass.load());
  }
  await config.loadFonts();
  final environment = EnvironmentController(fontFamily: config.fontFamily);
  _exposeStats();

  runWidget(GalleryApp(environment: environment, registry: specimens, scenes: scenes));
}

/// `window.auraGallery.stats()`: read-only numbers for tools and tests.
void _exposeStats() {
  var frames = 0;
  SchedulerBinding.instance.addPersistentFrameCallback((_) => frames++);
  final JSObject? gallery = web.window.getProperty<JSObject?>('auraGallery'.toJS);
  gallery?.setProperty(
    'stats'.toJS,
    (() => <String, Object?>{
      'frames': frames,
      'views': WidgetsBinding.instance.platformDispatcher.views.length,
      'builds': SpecimenView.builds,
    }.jsify()).toJS,
  );
}
