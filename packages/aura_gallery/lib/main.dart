/// The Aura gallery's live renders: one Flutter web engine, many views.
///
/// The page boots this bundle once per visit with multi-view on, then calls
/// `app.addView({ hostElement, initialData })` for each host and
/// `app.removeView(id)` before the host leaves the DOM. State flows in through
/// attributes (`<html>` for the environment, the host for the view's own); what
/// flows out is bubbling `aura:*` events on the host. The whole contract is in
/// README.md.
library;

import 'dart:js_interop';
import 'dart:js_interop_unsafe';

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

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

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
