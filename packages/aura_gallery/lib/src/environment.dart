import 'dart:js_interop';

import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

/// The page-wide environment, read from attributes on `<html>`.
///
/// The page owns these attributes; Dart only reads them. Unknown or missing
/// values fall back to the first value of each set.
@immutable
class AuraEnvironment {
  const AuraEnvironment({
    this.theme = 'light',
    this.direction = TextDirection.ltr,
    this.palette = 'cool',
    this.density = 'comfortable',
    this.radius = 'soft',
    this.card = 'soft',
    this.material = 'flat',
    this.textScale = 1,
    this.reducedMotion = false,
    this.fontFamily,
  });

  /// `data-theme`: `light` or `dark`.
  final String theme;

  /// `dir`: `ltr` or `rtl`.
  final TextDirection direction;

  /// `data-palette`: `cool` or `black`.
  final String palette;

  /// `data-density`: `compact`, `comfortable` or `spacious`.
  final String density;

  /// `data-radius`: `sharp`, `soft` or `pill`.
  final String radius;

  /// `data-card`: `flat`, `soft` or `elevated`.
  final String card;

  /// `data-material`: `flat` or `glass`.
  final String material;

  /// `data-text-scale`: a positive number, 1 by default.
  final double textScale;

  /// `data-motion="reduced"`.
  final bool reducedMotion;

  /// The family the page handed over at start (see `auraGalleryConfig`), or
  /// null for the engine's default.
  final String? fontFamily;

  Brightness get brightness => theme == 'dark' ? Brightness.dark : Brightness.light;

  /// The attributes this class reads. The observer watches exactly these.
  static const List<String> attributes = <String>[
    'data-theme',
    'dir',
    'data-palette',
    'data-density',
    'data-radius',
    'data-card',
    'data-material',
    'data-text-scale',
    'data-motion',
  ];

  static AuraEnvironment fromElement(web.Element root, {String? fontFamily}) {
    String pick(String name, List<String> allowed) {
      final String? value = root.getAttribute(name);
      return value != null && allowed.contains(value) ? value : allowed.first;
    }

    final double scale = double.tryParse(root.getAttribute('data-text-scale') ?? '') ?? 1;
    return AuraEnvironment(
      theme: pick('data-theme', const <String>['light', 'dark']),
      direction: pick('dir', const <String>['ltr', 'rtl']) == 'rtl' ? TextDirection.rtl : TextDirection.ltr,
      palette: pick('data-palette', const <String>['cool', 'black']),
      density: pick('data-density', const <String>['comfortable', 'compact', 'spacious']),
      radius: pick('data-radius', const <String>['soft', 'sharp', 'pill']),
      card: pick('data-card', const <String>['soft', 'flat', 'elevated']),
      material: pick('data-material', const <String>['flat', 'glass']),
      textScale: scale.isFinite && scale > 0 ? scale.clamp(0.5, 4.0) : 1,
      reducedMotion: root.getAttribute('data-motion') == 'reduced',
      fontFamily: fontFamily,
    );
  }

  @override
  bool operator ==(Object other) =>
      other is AuraEnvironment &&
      other.theme == theme &&
      other.direction == direction &&
      other.palette == palette &&
      other.density == density &&
      other.radius == radius &&
      other.card == card &&
      other.material == material &&
      other.textScale == textScale &&
      other.reducedMotion == reducedMotion &&
      other.fontFamily == fontFamily;

  @override
  int get hashCode =>
      Object.hash(theme, direction, palette, density, radius, card, material, textScale, reducedMotion, fontFamily);

  /// The values as the page wrote them, for the probe.
  Map<String, String> describe() => <String, String>{
    'theme': theme,
    'dir': direction == TextDirection.rtl ? 'rtl' : 'ltr',
    'palette': palette,
    'density': density,
    'radius': radius,
    'card': card,
    'material': material,
    'text-scale': '$textScale',
    'motion': reducedMotion ? 'reduced' : 'full',
    'font': fontFamily ?? '(engine default)',
  };
}

/// Follows `<html>` with one MutationObserver and republishes the environment.
///
/// Astro's ClientRouter rewrites every attribute on `<html>` during a swap
/// (remove all, then set all). The observer's records arrive as one batch, so
/// the views see a single change, and only if the resolved values differ.
class EnvironmentController extends ValueNotifier<AuraEnvironment> {
  EnvironmentController({String? fontFamily})
    : _fontFamily = fontFamily,
      super(AuraEnvironment.fromElement(web.document.documentElement!, fontFamily: fontFamily)) {
    _observer = web.MutationObserver(_onMutations.toJS);
    _observer.observe(
      web.document.documentElement!,
      web.MutationObserverInit(
        attributes: true,
        attributeFilter: AuraEnvironment.attributes.map((String a) => a.toJS).toList().toJS,
      ),
    );
  }

  final String? _fontFamily;
  late final web.MutationObserver _observer;
  int? _pending;

  void _onMutations(JSArray<web.MutationRecord> records, web.MutationObserver observer) {
    final next = AuraEnvironment.fromElement(web.document.documentElement!, fontFamily: _fontFamily);
    // Let the compositor start the dock's fold before Flutter schedules a
    // frame that can include first-use material compilation. The root and
    // radio state already hold the choice. Reduced motion has no fold.
    if (next.material != value.material &&
        web.document.querySelector('[data-dock-moving] [data-dock-dial="material"] [data-dock-leaving]') != null) {
      _pending ??= web.window.requestAnimationFrame(_apply.toJS);
    } else {
      value = next;
    }
  }

  void _apply(num _) {
    _pending = null;
    // The choice, other axes or even the page may have changed meanwhile.
    value = AuraEnvironment.fromElement(web.document.documentElement!, fontFamily: _fontFamily);
  }

  @override
  void dispose() {
    _observer.disconnect();
    if (_pending != null) web.window.cancelAnimationFrame(_pending!);
    super.dispose();
  }
}

/// Makes the environment available to every view's subtree.
class AuraEnvironmentScope extends InheritedWidget {
  const AuraEnvironmentScope({super.key, required this.environment, required super.child});

  final AuraEnvironment environment;

  static AuraEnvironment of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraEnvironmentScope>()?.environment ??
      const AuraEnvironment();

  @override
  bool updateShouldNotify(AuraEnvironmentScope oldWidget) => environment != oldWidget.environment;
}
