import 'dart:convert' show jsonEncode;
import 'dart:js_interop';
import 'dart:ui' show FlutterView, ViewFocusDirection, ViewFocusEvent, ViewFocusState;
import 'dart:ui_web' as ui_web;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

import '../scenes/time_off_balances.dart' as balances;
import 'component_bounds.dart';
import 'environment.dart';
import 'layers/frame.dart';
import 'layers/layers_view.dart';
import 'playground.dart';
import 'registry.dart';
import 'scene.dart';
import 'stage.dart';

/// `initialData` as the page passes it to `app.addView`.
extension type _InitialData._(JSObject _) implements JSObject {
  external String? get specimen;
  external String? get variant;
  external String? get mode;
  external String? get screen;
  external String? get scene;
  external String? get slot;
  external String? get anchor;
  external String? get wash;
}

/// The root widget: one [View] per view the page has added.
///
/// The engine tells the framework about added and removed views through
/// `didChangeMetrics`; this widget keeps a [ViewCollection] in step with
/// `platformDispatcher.views`.
class GalleryApp extends StatefulWidget {
  const GalleryApp({super.key, required this.environment, required this.registry, required this.scenes});

  final EnvironmentController environment;
  final SpecimenRegistry registry;
  final SceneRegistry scenes;

  @override
  State<GalleryApp> createState() => _GalleryAppState();
}

class _GalleryAppState extends State<GalleryApp> with WidgetsBindingObserver {
  Map<int, View> _views = <int, View>{};
  late final JSFunction _syncHosts = ((web.Event _) => _updateViews()).toJS;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    web.document.addEventListener('aura:views-changed', _syncHosts);
    _updateViews();
  }

  @override
  void dispose() {
    web.document.removeEventListener('aura:views-changed', _syncHosts);
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeMetrics() => _updateViews();

  void _updateViews() {
    final next = <int, View>{};
    for (final FlutterView view in WidgetsBinding.instance.platformDispatcher.views) {
      final int id = view.viewId;
      final web.Element? surface = ui_web.views.getHostElement(id) as web.Element?;
      // Standalone embedders use the engine host directly. The gallery
      // moves an inner surface between page hosts. A parked surface has
      // no parent and no widget tree, observers, focus or running tickers.
      final bool pooled = surface?.hasAttribute('data-aura-surface') ?? false;
      final web.Element? host = pooled ? surface!.parentElement : surface;
      if (pooled && host == null) continue;
      final View? previous = _views[id];
      next[id] = previous != null && (previous.child as SpecimenView).host == host
          ? previous
          : _buildView(view, host);
    }
    if (next.length == _views.length && next.entries.every((entry) => _views[entry.key] == entry.value)) {
      return;
    }
    if (mounted) {
      setState(() => _views = next);
    } else {
      _views = next;
    }
  }

  View _buildView(FlutterView view, web.Element? host) => View(
    key: ValueKey<int>(view.viewId),
    view: view,
    // Replacement can happen within a frame. The engine id survives,
    // but focus, scroll position and the ready signal belong to the page.
    child: SpecimenView(
      key: UniqueKey(),
      viewId: view.viewId,
      host: host,
      registry: widget.registry,
      scenes: widget.scenes,
    ),
  );

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<AuraEnvironment>(
      valueListenable: widget.environment,
      builder: (BuildContext context, AuraEnvironment environment, Widget? _) => AuraEnvironmentScope(
        environment: environment,
        child: ViewCollection(views: _views.values.toList(growable: false)),
      ),
    );
  }
}

/// Whose a turn of the wheel is. A turn is a run of the wheel's moves one way with no pause, and
/// it belongs to what it began over: a page that is being wheeled along does not stop because
/// a view passed under the pointer. One listener on the window, ahead of the engine's own,
/// keeps where the turn in hand began.
abstract final class _WheelTurns {
  /// A wheel still for this long has ended its turn, in milliseconds: the page's own figure.
  static const double _pause = 140;

  static bool _watching = false;
  static double _seen = double.negativeInfinity;
  static double _way = 0;
  static web.Node? _from;

  static void watch() {
    if (_watching) return;
    _watching = true;
    web.window.addEventListener(
      'wheel',
      ((web.WheelEvent event) {
        final double way = event.deltaY.sign;
        final double now = event.timeStamp;
        if (now - _seen > _pause || (way != 0 && way != _way)) {
          final web.EventTarget? target = event.target;
          _from = target.isA<web.Node>() ? target as web.Node : null;
        }
        _seen = now;
        if (way != 0) _way = way;
      }).toJS,
      web.AddEventListenerOptions(capture: true, passive: true),
    );
  }

  /// Whether the turn in hand began over [host], with the page at rest: a page that is gliding
  /// to where its wheel sent it (`data-gliding` on the root) keeps the wheel.
  static bool beganOn(web.Element? host) {
    final web.Node? from = _from;
    if (host == null || from == null || !host.contains(from)) return false;
    return web.document.documentElement?.hasAttribute('data-gliding') != true;
  }
}

/// One view: reads its `initialData`, follows its host's `data-specimen`, `data-variant`,
/// `data-state`, `data-layers`, `data-part`, `data-screen`, `data-scene`, `data-slot`,
/// `data-anchor`, `data-wash` and `data-scene-scroll`, and tells the
/// page when its first frame is up.
///
/// With a scene it knows (`data-scene`), the view draws that scene on the phone's screen, with
/// the specimen's variant in `data-slot` and the rest as it is (`lib/src/scene.dart`). A
/// scene with no slot is drawn plain; a slot the scene does not have draws the specimen alone,
/// as a host with no scene does. A host may name a scene and no specimen: the slot then shows
/// the scene's own component, lit. With the overlay for a slot, `data-anchor` names the slot
/// the overlay stands against. It tells the page where the lit thing stands (`aura:lit`). With
/// `data-scene-scroll` the scene's page scrolls by hand: a drag, or a turn of the wheel that
/// began over this view while the page it is on was still ([_WheelTurns]). Every
/// scene is drawn on a phone, under a status bar.
class SpecimenView extends StatefulWidget {
  const SpecimenView({
    super.key,
    required this.viewId,
    required this.host,
    required this.registry,
    required this.scenes,
  });

  final int viewId;
  final web.Element? host;
  final SpecimenRegistry registry;
  final SceneRegistry scenes;

  /// How many times any view has built, for `auraGallery.stats()`.
  static int builds = 0;

  @override
  State<SpecimenView> createState() => _SpecimenViewState();
}

class _SpecimenViewState extends State<SpecimenView> with WidgetsBindingObserver {
  late final web.Element? _host;
  String? _specimenId;
  late final String? _initialVariant;
  late final String? _initialScreen;
  late final SpecimenMode _mode;
  web.MutationObserver? _observer;
  String? _variantAttribute;
  String? _stateAttribute;
  String? _layersAttribute;
  String? _partAttribute;
  String? _screenAttribute;
  String? _sceneId;
  String? _slotId;
  String? _anchorId;
  String? _washAttribute;
  String? _scrollAttribute;

  /// The host's own `data-material`; null leaves the page's.
  String? _materialAttribute;
  String? _textScaleAttribute;
  bool _told = false;

  // Preserve the live widget subtree, focus and scroll position when a
  // section leaves the viewport. Returning a surface to the pool resets it.
  bool _paused = false;
  Widget? _content;
  AuraEnvironment? _environment;
  MediaQueryData? _media;

  /// Whether the hand has put the keyboard in this view: a press in it, or Tab coming in from
  /// the page. Until then nothing in the view may take the keyboard. A page shows many views at
  /// once, and a component that asks for the keyboard as it opens (a sheet, a full screen page)
  /// would take it from the page, and from the phone the reader is on.
  bool _entered = false;

  /// The view has been entered and the browser's focus has not been heard of since: what the
  /// keyboard goes to first is still to be settled.
  bool _firstFocusOwed = false;

  /// The view's own scope (the one `View` makes).
  FocusScopeNode? _viewScope;

  /// Where the keyboard stands after a press: in the view, on no control. It stands below the
  /// shortcuts, so keys are heard there, and Tab never stops on it.
  final FocusNode _ground = FocusNode(debugLabel: 'view ground', skipTraversal: true);

  /// A pointer has gone down in the view since the browser's focus last came to it or left it:
  /// where that focus comes now, it came by the press. The engine tells of it after the pointer
  /// is up again, so the pointer being down says nothing.
  bool _pressed = false;
  FocusNode? _pressedEditor;

  // The view may have navigated by the time the browser sends focus. Resolve
  // the original input at pointer-down so a newly opened form cannot receive
  // the click that opened it.
  FocusNode? _editorAt(Offset position) {
    final scope = _viewScope;
    if (_sceneId != 'playground' || scope == null) return null;
    for (final node in _innermost(scope).traversalDescendants) {
      final element = node.context;
      if (element == null || !element.mounted) continue;
      final input = element.widget is EditableText
          ? element.widget as EditableText
          : element.findAncestorWidgetOfExactType<EditableText>();
      if (input == null || input.focusNode != node) continue;
      final box = element.findRenderObject();
      if (box is RenderBox && box.attached && box.hasSize && box.size.contains(box.globalToLocal(position))) {
        return node;
      }
    }
    return null;
  }

  /// What the page was last told of the lit box (`aura:lit`), as shares of the view; null:
  /// nothing lit, which is also what a page that was never told knows.
  Rect? _lit;

  /// The host attributes the view follows.
  static const List<String> _watched = <String>[
    'data-specimen',
    'data-variant',
    'data-state',
    'data-layers',
    'data-part',
    'data-screen',
    'data-scene',
    'data-slot',
    'data-anchor',
    'data-wash',
    'data-scene-scroll',
    'data-material',
    'data-text-scale',
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _host = widget.host;
    final JSAny? data = ui_web.views.getInitialData(widget.viewId);
    final _InitialData? initial = data.isA<JSObject>() ? data as _InitialData : null;
    _specimenId = initial?.specimen;
    _initialVariant = initial?.variant;
    _initialScreen = initial?.screen;
    _mode = SpecimenMode.parse(_host?.getAttribute('data-mode') ?? initial?.mode);
    // A scene, its slot, its anchor and the wash start as `initialData` gives them; from then on the
    // host's attributes are the truth, and one taken away is gone.
    _sceneId = initial?.scene;
    _slotId = initial?.slot;
    _anchorId = initial?.anchor;
    _washAttribute = initial?.wash;

    final web.Element? host = _host;
    _WheelTurns.watch();
    if (host != null) {
      _paused = host.hasAttribute('data-aura-paused');
      _readHost(host, first: true);
      _observer = web.MutationObserver(_onHostMutations.toJS)
        ..observe(
          host,
          web.MutationObserverInit(
            attributes: true,
            attributeFilter: <JSString>['data-aura-paused'.toJS, for (final String name in _watched) name.toJS].toJS,
          ),
        );
    }
    // A scene says when it has settled (SceneView.onSettled); anything else is up after its
    // first frame.
    if (_scene() == null) SchedulerBinding.instance.addPostFrameCallback((_) => _announceReady());
  }

  void _readHost(web.Element host, {bool first = false}) {
    // The specimen starts as `initialData` gives it; a page may then put another in its place.
    if (!first || host.hasAttribute('data-specimen')) _specimenId = host.getAttribute('data-specimen');
    _variantAttribute = host.getAttribute('data-variant');
    _stateAttribute = host.getAttribute('data-state');
    _layersAttribute = host.getAttribute('data-layers');
    _partAttribute = host.getAttribute('data-part');
    _screenAttribute = host.getAttribute('data-screen');
    if (!first || host.hasAttribute('data-scene')) _sceneId = host.getAttribute('data-scene');
    if (!first || host.hasAttribute('data-slot')) _slotId = host.getAttribute('data-slot');
    if (!first || host.hasAttribute('data-anchor')) _anchorId = host.getAttribute('data-anchor');
    if (!first || host.hasAttribute('data-wash')) _washAttribute = host.getAttribute('data-wash');
    _scrollAttribute = host.getAttribute('data-scene-scroll');
    _materialAttribute = host.getAttribute('data-material');
    _textScaleAttribute = host.getAttribute('data-text-scale');
  }

  void _onHostMutations(JSArray<web.MutationRecord> records, web.MutationObserver observer) {
    final web.Element? host = _host;
    if (host == null || !mounted) {
      return;
    }
    final bool paused = host.hasAttribute('data-aura-paused');
    if (paused != _paused) setState(() => _paused = paused);
    // Read all host changes together on resume.
    if (paused) return;
    bool changed = false;
    for (final String name in _watched) {
      final String? now = host.getAttribute(name);
      final String? was = switch (name) {
        'data-specimen' => _specimenId,
        'data-variant' => _variantAttribute,
        'data-state' => _stateAttribute,
        'data-layers' => _layersAttribute,
        'data-part' => _partAttribute,
        'data-screen' => _screenAttribute,
        'data-scene' => _sceneId,
        'data-slot' => _slotId,
        'data-anchor' => _anchorId,
        'data-wash' => _washAttribute,
        'data-material' => _materialAttribute,
        'data-text-scale' => _textScaleAttribute,
        _ => _scrollAttribute,
      };
      if (now != was) changed = true;
    }
    if (changed) {
      setState(() {
        _readHost(host);
        _content = null;
      });
    }
  }

  /// The scene this view draws, and the slot spotted in it (null: the scene plain); null when
  /// the view draws no scene.
  (Scene, String?)? _scene() {
    if (_sceneId == 'playground' && _host != null) return (playgroundScene(_host), null);
    final Scene? scene = widget.scenes[_sceneId];
    if (scene == null) return null;
    final host = _host;
    if (scene == balances.scene && host != null && host.hasAttribute('data-playground')) {
      return (balances.linkedBalances(() => host.dispatchEvent(web.CustomEvent('aura:open-modal'))), null);
    }
    final String? slot = _slotId == null || _slotId!.isEmpty ? null : _slotId;
    if (slot == null || scene.has(slot)) return (scene, slot);
    // A slot the scene does not have: the specimen alone, or the scene plain if there is none.
    return widget.registry[_specimenId] == null ? (scene, null) : null;
  }

  double get _wash {
    final double? value = double.tryParse(_washAttribute ?? '');
    return value == null || !value.isFinite ? SceneView.defaultWash : value.clamp(0.0, 1.0);
  }

  /// A browser animation frame can run while the raster worker is still
  /// compiling. On an isolated host, wait for this view's first bitmap.
  /// Engine-wide timing reports are batched and can miss a static view.
  void _announceReady() {
    final web.Element? host = _host;
    if (_told || host == null) return;
    _told = true;
    // Skwasm sets the backing dimensions on transfer. A pooled surface
    // already has a canvas and still follows its own scene-settled signal.
    final web.ShadowRoot? root = web.window.crossOriginIsolated
        ? host.querySelector('flt-glass-pane')?.shadowRoot
        : null;
    final double start = web.window.performance.now();
    void check(JSNumber _) {
      if (!mounted) return;
      // Keep the normal next-frame path for other renderers. Bound the
      // check in case a future engine changes how its canvas is sized.
      if (root != null &&
          root.querySelector('canvas[width][height]') == null &&
          web.window.performance.now() - start < 2000) {
        web.window.requestAnimationFrame(check.toJS);
        return;
      }
      final Specimen? specimen = widget.registry[_specimenId];
      final (Scene, String?)? scene = _scene();
      host.dispatchEvent(
        web.CustomEvent(
          'aura:ready',
          web.CustomEventInit(
            bubbles: true,
            detail: <String, Object?>{
              'specimen': _specimenId,
              'variant': _resolveVariant(specimen),
              'viewId': widget.viewId,
              'found': specimen != null || scene != null,
              'scene': scene?.$1.id,
              'slot': scene?.$2,
            }.jsify(),
          ),
        ),
      );
    }

    web.window.requestAnimationFrame(check.toJS);
  }

  /// Fires `aura:lit` on the host when the lit box is not what the page was last told: `detail`
  /// is `{ top, bottom, left, right }`, shares of the view's box, or null.
  void _tellLit(Rect? shares) {
    if (!mounted || shares == _lit) return;
    _lit = shares;
    _host?.dispatchEvent(
      web.CustomEvent(
        'aura:lit',
        web.CustomEventInit(
          bubbles: true,
          detail: shares == null
              ? null
              : <String, Object?>{
                  'top': shares.top,
                  'bottom': shares.bottom,
                  'left': shares.left,
                  'right': shares.right,
                }.jsify(),
        ),
      ),
    );
  }

  String _resolveVariant(Specimen? specimen) {
    final String? wanted = _variantAttribute ?? _initialVariant;
    if (specimen == null) {
      return wanted ?? '';
    }
    return wanted != null && specimen.variants.contains(wanted) ? wanted : specimen.variants.first;
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _observer?.disconnect();
    _observer = null;
    _ground.dispose();
    super.dispose();
  }

  void _enter() {
    if (_entered) return;
    _entered = true;
    _firstFocusOwed = true;
    _viewScope?.canRequestFocus = true;
  }

  /// The browser's focus has come to this view. `View` has heard of it too, and puts the keyboard
  /// on the first control, or on the last where Shift is held. Two cases are settled here.
  ///
  /// The first time, where the view was still closed to the keyboard as `View` looked: Tab from
  /// the page goes to the first control and Shift+Tab to the last.
  ///
  /// A press, every time. The engine calls a press "forward", as it does Tab, and the first
  /// control would take the keyboard unseen: the next Tab would go to the second, or out of a
  /// view that has one. So a press puts the keyboard on the view's ground, and Tab goes on from
  /// there to the first control. Where something in the view asked for the keyboard as it opened
  /// (a sheet does, so that Esc reaches it), the press gives it that; the first time it had been
  /// refused.
  @override
  void didChangeViewFocus(ViewFocusEvent event) {
    if (event.viewId != widget.viewId) return;
    final byPress = _pressed;
    final editor = _pressedEditor;
    _pressed = false;
    _pressedEditor = null;
    if (event.state != ViewFocusState.focused) return;
    _enter();
    final bool first = _firstFocusOwed;
    _firstFocusOwed = false;
    final FocusScopeNode? scope = _viewScope;
    if (scope == null) return;
    if (byPress) {
      final FocusScopeNode inner = _innermost(scope);
      if (editor != null && editor.context?.mounted == true && editor.canRequestFocus) {
        editor.requestFocus();
        return;
      }
      final FocusNode next = _askedFirst(inner) ?? (identical(inner, scope) ? _ground : inner);
      next.requestFocus();
      return;
    }
    if (!first) return;
    _edgeControl(scope, backward: event.direction == ViewFocusDirection.backward).requestFocus();
  }

  // A live navigator adds a route scope. Enter through its first or last
  // control without spending an extra Tab on the scope itself.
  FocusNode _edgeControl(FocusScopeNode scope, {required bool backward}) {
    final FocusTraversalPolicy policy = FocusTraversalGroup.maybeOf(context) ?? ReadingOrderTraversalPolicy();
    FocusNode node = scope;
    while (node is FocusScopeNode) {
      final FocusNode next = backward
          ? policy.findLastFocus(node, ignoreCurrentFocus: true)
          : policy.findFirstFocus(node, ignoreCurrentFocus: true) ?? node;
      if (next == node) break;
      node = next;
    }
    return node;
  }

  /// Tab from the ground goes to the first control and Shift+Tab to the last, as they do coming
  /// in from the page. With no control to go to the key is left alone, and the browser takes it
  /// on to the page.
  KeyEventResult _fromGround(FocusNode node, KeyEvent event) {
    if (!node.hasPrimaryFocus || event is KeyUpEvent || event.logicalKey != LogicalKeyboardKey.tab) {
      return KeyEventResult.ignored;
    }
    final FocusScopeNode? scope = _viewScope;
    if (scope == null) return KeyEventResult.ignored;
    final FocusNode next = _edgeControl(scope, backward: HardwareKeyboard.instance.isShiftPressed);
    if (next == scope || next == node) return KeyEventResult.ignored;
    next.requestFocus();
    return KeyEventResult.handled;
  }

  /// The scope the keyboard would go to in [scope]: the open route's, where routes are open.
  static FocusScopeNode _innermost(FocusScopeNode scope) {
    FocusScopeNode at = scope;
    for (FocusNode? child = at.focusedChild; child is FocusScopeNode; child = at.focusedChild) {
      at = child;
    }
    return at;
  }

  /// The first node under [from], in the order the tree was built, whose widget asks for the
  /// keyboard as it is built (`autofocus`) and may have it.
  static FocusNode? _askedFirst(FocusNode from) {
    for (final FocusNode child in from.children) {
      final bool asked = switch (child.context?.widget) {
        Focus(:final bool autofocus) => autofocus,
        EditableText(:final bool autofocus) => autofocus,
        _ => false,
      };
      if (asked && child.canRequestFocus) return child;
      final FocusNode? deeper = _askedFirst(child);
      if (deeper != null) return deeper;
    }
    return null;
  }

  /// What a keyboard can do in a view, as in any app: Tab and Shift+Tab move through the
  /// specimen's controls in reading order, Enter and Space activate, and Tab past the last
  /// control (or Shift+Tab before the first) leaves the view for the page.
  Widget _keyboard(Widget child) => Shortcuts(
    shortcuts: WidgetsApp.defaultShortcuts,
    // As an app's root has them: in a text field a key that types is the field's, so Space
    // writes a space where it would otherwise turn the page the field stands on.
    child: DefaultTextEditingShortcuts(
      child: Actions(
        actions: WidgetsApp.defaultActions,
        // As an app's root has one: a tap outside a text field can end its editing.
        child: TapRegionSurface(
          // A press anywhere in the view puts the keyboard here, before what was pressed asks for it.
          child: Listener(
            behavior: HitTestBehavior.translucent,
            onPointerDown: (event) {
              _enter();
              _pressed = true;
              _pressedEditor = _editorAt(event.position);
            },
            child: FocusTraversalGroup(
              policy: ReadingOrderTraversalPolicy(),
              child: Focus(
                focusNode: _ground,
                includeSemantics: false,
                onKeyEvent: _fromGround,
                child: child,
              ),
            ),
          ),
        ),
      ),
    ),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // The view's own scope (the one `View` makes) loops by default, which would trap Tab inside
    // the view. On the page, the edges hand focus back to the browser, as an app's routes do on
    // the web. A scope of our own below it would hide the controls from the view's first focus.
    final FocusScopeNode scope = FocusScope.of(context);
    _viewScope = scope;
    if (scope.traversalEdgeBehavior != TraversalEdgeBehavior.leaveFlutterView) {
      scope.traversalEdgeBehavior = TraversalEdgeBehavior.leaveFlutterView;
    }
    if (scope.canRequestFocus != _entered) scope.canRequestFocus = _entered;
  }

  @override
  Widget build(BuildContext context) {
    final AuraEnvironment environment = AuraEnvironmentScope.of(context);
    final MediaQueryData media = MediaQuery.of(context);
    if (_content == null || (!_paused && (environment != _environment || media != _media))) {
      _environment = environment;
      _media = media;
      _content = _buildContent(environment, media);
    }
    return SceneActivity(
      paused: _paused,
      child: TickerMode(enabled: !_paused, child: _content!),
    );
  }

  Widget _buildContent(AuraEnvironment environment, MediaQueryData media) {
    SpecimenView.builds++;
    final Specimen? specimen = widget.registry[_specimenId];
    // The page's attributes, composed into the design system's theme. A page that hands over
    // no typeface gets the system's default face.
    final AuraThemeData theme = AuraThemeData.compose(
      brightness: environment.brightness,
      palette: AuraThemeData.paletteFromId(environment.palette),
      density: _named(AuraDensity.values, environment.density, AuraDensity.comfortable),
      radius: _named(AuraRadiusScale.values, environment.radius, AuraRadiusScale.soft),
      card: _named(AuraCardStyle.values, environment.card, AuraCardStyle.soft),
      // A view's own material comes before the page's: a feature's screens are shown in glass.
      material: _named(AuraMaterial.values, _materialAttribute ?? environment.material, AuraMaterial.flat),
      fontFamily: environment.fontFamily,
    );

    final (Scene, String?)? scene = _scene();
    final SpecimenScreen? screen = SpecimenScreen.parse(_screenAttribute ?? _initialScreen);
    // No scene, nothing lit: a view that was lit says so once this frame is drawn.
    if (scene == null && _lit != null) {
      SchedulerBinding.instance.addPostFrameCallback((_) {
        if (mounted && _scene() == null) _tellLit(null);
      });
    }

    Widget inspect(Widget child) {
      final host = _host;
      if (host == null || !host.hasAttribute('data-children')) return child;
      return ComponentBounds(host: host, child: child);
    }

    final Widget content;
    if (scene != null) {
      final (Scene shown, String? slot) = scene;
      final SpecimenArgs? args = specimen == null || slot == null
          ? null
          : SpecimenArgs(
              variant: _resolveVariant(specimen),
              state: _stateAttribute,
              mode: _mode,
              environment: environment,
              slot: slot,
            );
      // The scene fills the phone's screen, whatever the host says of the component's own.
      final Size size = screen?.size ?? phoneScreen;
      content = _keyboard(
        SpecimenFrame(
          margin: 0,
          screen: size,
          child: SceneView(
            key: ValueKey<String>(
              '${shown.id}/${slot ?? ''}/${_anchorId ?? ''}/${_host?.hasAttribute('data-inspectable')}',
            ),
            scene: shown,
            screen: size,
            slot: slot,
            anchor: _anchorId,
            spotted: args == null
                ? null
                : (BuildContext context) => AuraShownState(
                    pressed: _stateAttribute == 'pressed',
                    hovered: _stateAttribute == 'hovered',
                    focused: _stateAttribute == 'focused',
                    child: inspect(
                      Builder(builder: (BuildContext context) => specimen!.builder(context, args)),
                    ),
                  ),
            wash: _wash,
            scrolls: _scrollAttribute != null,
            wheelMayBegin: () => _WheelTurns.beganOn(_host),
            onSettled: _announceReady,
            onLit: _tellLit,
            onAnatomy: _host?.hasAttribute('data-inspectable') != true
                ? null
                : (boxes) {
                    if (mounted && _host?.getAttribute('data-scene') == shown.id) {
                      _host?.setAttribute('data-part-boxes', jsonEncode({'scene': shown.id, 'boxes': boxes}));
                    }
                  },
          ),
        ),
      );
    } else if (specimen == null) {
      content = NoSpecimen(id: _specimenId);
    } else {
      content = _keyboard(
        // `pressed`, `hovered` and `focused` are held here, so every component in the specimen
        // shows them as real input would; other states are the builder's.
        AuraShownState(
          pressed: _stateAttribute == 'pressed',
          hovered: _stateAttribute == 'hovered',
          focused: _stateAttribute == 'focused',
          child: inspect(
            LayersView(
              specimen: specimen,
              args: SpecimenArgs(
                variant: _resolveVariant(specimen),
                state: _stateAttribute,
                mode: _mode,
                environment: environment,
                screen: screen,
              ),
              host: _host,
              layers: _layersAttribute == 'on',
              part: _partAttribute,
            ),
          ),
        ),
      );
    }

    // The host's text scale belongs above the local navigator so menus,
    // calendars and dialogs inherit the same setting as their opener.
    final localScale = double.tryParse(_textScaleAttribute ?? '');
    return ViewHost(
      host: _host,
      child: MediaQuery(
        data: media.copyWith(
          textScaler: TextScaler.linear(
            localScale != null && localScale.isFinite && localScale > 0
                ? localScale.clamp(0.5, 4.0)
                : environment.textScale,
          ),
          disableAnimations: environment.reducedMotion,
          platformBrightness: environment.brightness,
        ),
        child: Directionality(
          textDirection: environment.direction,
          child: AuraTheme(
            data: theme,
            child: DefaultTextStyle(
              style: theme.typography.bodySmall.copyWith(
                color: theme.colors.ink.primary,
                decoration: TextDecoration.none,
              ),
              child: content,
            ),
          ),
        ),
      ),
    );
  }
}

/// The value of an axis by its name on the page, or the default for a name it does not have.
T _named<T extends Enum>(List<T> values, String name, T otherwise) {
  for (final T value in values) {
    if (value.name == name) return value;
  }
  return otherwise;
}

/// The view's host element, for specimens that report back to the page.
class ViewHost extends InheritedWidget {
  const ViewHost({super.key, required this.host, required super.child});

  final web.Element? host;

  static web.Element? of(BuildContext context) => context.getInheritedWidgetOfExactType<ViewHost>()?.host;

  @override
  bool updateShouldNotify(ViewHost oldWidget) => host != oldWidget.host;
}

/// What a view shows for an id the registry doesn't know, and what replaces
/// Flutter's red error screen.
class NoSpecimen extends StatelessWidget {
  const NoSpecimen({super.key, this.id, this.message});

  final String? id;
  final String? message;

  @override
  Widget build(BuildContext context) {
    final TextStyle base = DefaultTextStyle.of(context).style;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Text(
          message ?? (id == null ? 'No specimen.' : 'No specimen “$id”.'),
          textAlign: TextAlign.center,
          // The message is English: keep its punctuation in place under dir="rtl".
          textDirection: TextDirection.ltr,
          style: base.copyWith(color: base.color?.withValues(alpha: 0.5)),
        ),
      ),
    );
  }
}
