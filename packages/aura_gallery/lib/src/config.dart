import 'dart:js_interop';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:web/web.dart' as web;

/// `window.auraGalleryConfig`, set by the page before the bundle boots.
///
/// ```js
/// window.auraGalleryConfig = {
///   fonts: [{ family: 'Circular', weight: 400, url: '/sub/path/fonts/Circular20-Book.otf' }],
///   fontFamily: 'Circular', // optional; defaults to the first font's family
///   semantics: true, // optional; builds the semantics tree from the start
/// };
/// ```
extension type _JsConfig._(JSObject _) implements JSObject {
  external JSArray<_JsFont>? get fonts;
  external String? get fontFamily;
  external bool? get semantics;
}

extension type _JsFont._(JSObject _) implements JSObject {
  external String? get family;
  external String? get url;
  external JSNumber? get weight;
}

@JS('auraGalleryConfig')
external _JsConfig? get _config;

/// One font file the page handed over.
@immutable
class FontSpec {
  const FontSpec(this.family, this.url, this.weight);
  final String family;
  final String url;
  final int? weight;
}

/// What the page configured, read once at start.
@immutable
class GalleryConfig {
  const GalleryConfig({this.fonts = const <FontSpec>[], this.fontFamily, this.semantics = false});

  final List<FontSpec> fonts;
  final String? fontFamily;

  /// Turn the semantics tree on at start, rather than waiting for the engine's
  /// "Enable accessibility" placeholder to be activated.
  final bool semantics;

  static GalleryConfig read() {
    final _JsConfig? config = _config;
    if (config == null) {
      return const GalleryConfig();
    }
    final fonts = <FontSpec>[];
    for (final _JsFont font in config.fonts?.toDart ?? const <_JsFont>[]) {
      final String? family = font.family;
      final String? url = font.url;
      if (family != null && family.isNotEmpty && url != null && url.isNotEmpty) {
        fonts.add(FontSpec(family, url, font.weight?.toDartInt));
      }
    }
    return GalleryConfig(
      fonts: fonts,
      fontFamily: config.fontFamily ?? (fonts.isEmpty ? null : fonts.first.family),
      semantics: config.semantics ?? false,
    );
  }

  /// Fetches every font and registers it with the engine, one family at a time.
  ///
  /// The engine reads each file's own weight and style tables, so a family can
  /// hold several files. `weight` in the config is informational. A font that
  /// fails to load is reported on the console and skipped: views still render
  /// in the engine's default family.
  Future<void> loadFonts() async {
    final byFamily = <String, FontLoader>{};
    for (final FontSpec font in fonts) {
      byFamily.putIfAbsent(font.family, () => FontLoader(font.family)).addFont(_fetch(font.url));
    }
    await Future.wait(
      byFamily.values.map((FontLoader loader) async {
        try {
          await loader.load();
        } catch (error) {
          web.console.warn('Aura gallery: a font for "${loader.family}" did not load: $error'.toJS);
        }
      }),
    );
  }

  static Future<ByteData> _fetch(String url) async {
    final web.Response response = await web.window.fetch(url.toJS).toDart;
    if (!response.ok) {
      throw StateError('${response.status} for $url');
    }
    final JSArrayBuffer buffer = await response.arrayBuffer().toDart;
    return ByteData.view(buffer.toDart);
  }
}
