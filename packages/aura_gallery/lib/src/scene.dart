/// Scenes: whole phone screens made of real components, with one of them in the light.
///
/// A component's page shows it in a phone. A scene fills that phone: a screen someone might use,
/// written once, with the page's component standing in its place among the rest, all of it
/// drawn as it is. The page names the scene and the place (`data-scene`, `data-slot`); the
/// component is its specimen's own variant, built where the scene had its own.
///
/// ## How to write a scene
///
/// One file, `lib/scenes/<scene_id>.dart` (hyphens in the id are underscores in the name), that
/// declares one top-level `scene`:
///
/// ```dart
/// final Scene scene = Scene(
///   id: 'time-home',
///   name: 'Time home',
///   slots: const <SceneSlotInfo>[
///     (id: 'top', component: 'top-nav'),
///     (id: 'status', component: 'badge'),
///   ],
///   builder: (BuildContext context) => Column(
///     crossAxisAlignment: CrossAxisAlignment.stretch,
///     children: <Widget>[
///       SceneSlot(id: 'top', child: AuraTopNav(...)),
///       ...
///     ],
///   ),
/// );
/// ```
///
/// `node tools/scenes.mjs` lists the file in `lib/scenes.g.dart` and the scene in
/// `site/lib/scenes.g.json`; whoever brings the scenes home runs it. Never edit either by hand.
///
/// 1. Build the screen from real `package:aura` components with their real APIs, and with plain,
///    believable content of your own. Read every colour, size, radius, duration and type style
///    from the theme (`context.aura`). Write none.
/// 2. Put each component a page could show here in a [SceneSlot] that holds the scene's own
///    widget for it, and list the slot in [Scene.slots] with the component's id (its spec's id,
///    the one its specimen has). Slot ids are short plain words: `top`, `chip`, `status`. A slot
///    can be anywhere, inside another component too: a count on a chip, a badge in a row.
/// 3. Lay each slot out as a real screen would lay out its component. A component that spans
///    the screen gets the width it spans (a full-bleed child of [AuraScreen], a stretched
///    column); one that sizes itself stands where it can be its own size (a row). A specimen
///    put in the slot gets the same constraints, so it is built to the slot's width.
/// 4. Every scene has one more slot, [Scene.overlay], over the whole screen and empty. Do not
///    add it. A sheet, dialog, menu or toast stands there, and brings its own scrim; a menu can
///    stand against one of your slots, and its panel is marked lit with [SceneLit]. How a
///    specimen draws itself there is in wiki/reference/gallery.md under Overlays.
/// 5. Draw the whole screen. [SceneView] lays the scene on the phone's screen and paints the
///    `paper` behind it; a page with a bar floating over its foot (a navigation pill) is a
///    [ScenePage], which keeps the page's floating button above the bar. The bar and the
///    [AuraScreen.fab] of a [ScenePage] float: they stay washed when a slot under them is lit.
///    The page's foot is taken care of: give [ScenePage] the [AuraScreen] itself, with no
///    padding of your own for the bar, and its last child scrolls clear of the bar. Give it
///    the top bar too ([ScenePage.top]) rather than stacking the two in a column: in glass the
///    top bar stands over the page's head. For glass, the bars stand over a picture of the
///    page, and the overlay over one of the whole screen ([AuraGlassBackdrop.picture]): glass
///    there bends what is under it.
/// 6. The scene is a picture. Nobody can tap it, focus it or hear it, apart from the one
///    component spotted in it, so give its controls callbacks only so they draw enabled. A
///    scene shown plain, with nothing spotted, can let a few of its slots answer: name them in
///    [Scene.live] and hold what they change in the scene (a week, a filter). What the scene
///    opens over itself on a navigator of its own (`LocalOverlay`: a sheet, a list, a calendar)
///    answers too. Start nothing that loops (a pulse, a ticking clock): it would pull the eye from the spotted one.
///    A page may ask for its scene to scroll by hand ([SceneView.scrolls]): then a drag off the
///    spotted component, or the wheel, moves the page, and still nothing else answers.
/// 7. Look at it, from your one file:
///    `node tools/scene-shot.mjs --file packages/aura_gallery/lib/scenes/<scene_id>.dart --out <folder>`
///    draws it to a picture. Add `:<slot>` to the file to light that slot, and
///    `:<slot>:<specimen id>[:<variant>]` to put a specimen's variant there; give `--file` again
///    for more pictures of the same run. It compiles your file and the specimen's own file and
///    nothing else, so other scenes, half written, do not stop it. Do not run
///    `node tools/scenes.mjs`: the scene is listed when every author is back.
/// 8. Pick where components stand on their pages in `site/lib/scene-picks/<component id>.json`.
///    The picks are checked when the scenes are listed.
library;

import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import 'status_bar.dart';

part 'geometry.dart';

/// One place in a scene: its id, and the id of the component that stands there.
typedef SceneSlotInfo = ({String id, String component});

/// One full phone screen, made of real components, with named places for them.
@immutable
class Scene {
  const Scene({
    required this.id,
    required this.name,
    required this.slots,
    this.live = const <String>[],
    required this.builder,
  });

  /// The slot every scene has, over the whole screen, empty: where a sheet or a dialog stands.
  static const String overlay = 'overlay';

  /// Lower case words joined by hyphens: `time-home`.
  final String id;

  /// What the study page calls it, in a few plain words: "Time home".
  final String name;

  /// Every [SceneSlot] the scene builds, in reading order. [overlay] is not listed.
  final List<SceneSlotInfo> slots;

  /// The slots that answer while the scene is shown plain, with no slot spotted: a control that
  /// changes what the scene shows, such as the week or a filter. They take the pointer, focus and
  /// a name of their own; the rest of the scene is still a picture. With a slot spotted, or under
  /// an overlay, only the spotted slot answers.
  final List<String> live;

  /// Builds the whole screen. It is laid out on the phone's screen, edge to edge.
  final WidgetBuilder builder;

  /// Whether a page can put a component in [slot]: a listed slot, or [overlay].
  bool has(String slot) => slot == overlay || slots.any((SceneSlotInfo s) => s.id == slot);

  /// The slot requested for inspection. A scene can open in the state that reveals a
  /// conditional control without changing its ordinary, interactive starting state.
  static String? targetOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_SceneScope>()?.slot;

  /// For what stands in [overlay]: how far up from the screen's foot a bar floating over the
  /// page is drawn (a [ScenePage]'s bar, to the top of its pill), or 0 when there is none. A
  /// toast stands above it, as it stands above an app's navigation pill.
  static double footOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_UnderOverlay>()?.foot ?? 0;

  /// For what stands in [overlay]: where the slot it is anchored to stands (the page's pick
  /// names it), in the overlay's own pixels, or null when it has no anchor. With [part], where
  /// that piece of the component in the slot stands, by its [AuraPart] id (a section header's
  /// `row`); the whole slot if it has no such part. It follows when the scene moves it: text
  /// size, density, reading direction, a scroll.
  static Rect? anchorOf(BuildContext context, {String? part}) {
    final _UnderOverlay? under = context.dependOnInheritedWidgetOfExactType<_UnderOverlay>();
    if (under == null) return null;
    final _SpotLink link = under.link;
    if (link.anchorPart == part) return under.anchor;
    // Asked for another piece: followed from now on, and measured once here meanwhile.
    link.anchorPart = part;
    return link.anchorNow();
  }
}

/// What the overlay knows of the scene under it: [Scene.footOf] and [Scene.anchorOf].
class _UnderOverlay extends InheritedWidget {
  const _UnderOverlay({required this.foot, required this.anchor, required this.link, required super.child});

  final double foot;
  final Rect? anchor;
  final _SpotLink link;

  @override
  bool updateShouldNotify(_UnderOverlay old) => foot != old.foot || anchor != old.anchor || link != old.link;
}

/// For what stands in [Scene.overlay]: marks what the page should count as lit, the panel that
/// stands out of the scrim (a sheet's surface, a dialog's card). An overlay covers the whole
/// screen, so without a mark nothing in it counts as lit. With [part], every [AuraPart] of that
/// id under [child], taken together; [child]'s own box otherwise. Anywhere else it is [child]
/// and nothing more.
class SceneLit extends StatefulWidget {
  const SceneLit({super.key, this.part, required this.child});

  /// An [AuraPart] id under [child]: a sheet's `surface`.
  final String? part;
  final Widget child;

  @override
  State<SceneLit> createState() => _SceneLitState();
}

class _SceneLitState extends State<SceneLit> {
  _SpotLink? _link;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final _SpotLink? link = context.getInheritedWidgetOfExactType<_UnderOverlay>()?.link;
    if (identical(link, _link)) return;
    if (identical(_link?.lit, this)) _link?.lit = null;
    _link = link?..lit = this;
  }

  @override
  void dispose() {
    if (identical(_link?.lit, this)) _link?.lit = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

/// Scenes by id.
class SceneRegistry {
  SceneRegistry(Iterable<Scene> scenes) : _byId = <String, Scene>{for (final Scene s in scenes) s.id: s};

  final Map<String, Scene> _byId;

  Scene? operator [](String? id) => id == null ? null : _byId[id];

  Iterable<String> get ids => _byId.keys;
}

/// A place in a scene where a component stands. It builds [child], the scene's own widget for
/// it, unless the page has spotted the slot: then it builds what the page put there (a
/// specimen's variant), or [child] when the page put nothing, and that is the one live thing on
/// the screen.
///
/// It answers for [child] as a section header and for its top inset, so [AuraScreen] spaces and
/// pads a slot as it would the component itself.
class SceneSlot extends StatelessWidget implements AuraSectionHeaderMarker, AuraTopInsetMarker {
  const SceneSlot({super.key, required this.id, required this.child});

  /// One of the scene's [Scene.slots].
  final String id;

  /// The scene's own widget for this place.
  final Widget child;

  @override
  bool get isSectionHeader => auraIsSectionHeader(child);

  @override
  double topInset(AuraThemeData aura) => auraTopInsetOf(child, aura);

  @override
  Widget build(BuildContext context) {
    final _SceneScope? scope = InheritedModel.inheritFrom<_SceneScope>(context, aspect: id);
    assert(
      scope == null || scope.scene.has(id),
      'Scene "${scope.scene.id}" builds a slot "$id" that its slots list does not have.',
    );
    if (scope == null) return child;
    scope.link.anatomy?.slots[id] = context;
    // The slot the overlay stands against carries the scene's key, so the scene can find it.
    if (scope.slot != id) {
      final Widget own = scope.anchor == id ? KeyedSubtree(key: scope.link.anchorKey, child: child) : child;
      // Plain, a live slot answers: its box is known to the scene's root, and its focus hangs
      // from the node outside the scene's exclusion, as the spotted slot's does.
      if (scope.slot != null || !scope.scene.live.contains(id)) return own;
      return _LiveBox(
        link: scope.link,
        child: Focus(
          parentNode: scope.live,
          canRequestFocus: false,
          skipTraversal: true,
          includeSemantics: false,
          child: own,
        ),
      );
    }
    final WidgetBuilder? spotted = scope.spotted;
    return _SlotBox(
      link: scope.link,
      // The slot's focus hangs from a node outside the scene's exclusion, so its controls take
      // focus and Tab while nothing else on the screen does.
      child: Focus(
        parentNode: scope.live,
        canRequestFocus: false,
        skipTraversal: true,
        includeSemantics: false,
        child: spotted == null ? child : Builder(builder: spotted),
      ),
    );
  }
}

/// A page with a bar floating over its foot, the way an app's shell lays a navigation pill over
/// the page: [page] fills the screen, [bar] stands at the bottom at its own height, the page's
/// floating button ([AuraScreen.fab]) rises above the bar, and an [AuraScreen] page ends above
/// it, so its last child scrolls clear of the bar.
///
/// [top] stands above the page. In glass (`material: glass`) it stands over the page's head
/// instead, as the bar stands over its foot: the page starts under it, its first child clear of
/// it, and scrolls beneath it. Only a page that scrolls and pins nothing of its own to its head
/// is laid under [top].
///
/// [top] can ask whether the page has scrolled off its top, [scrolledOf]: a top nav condenses
/// when it has. Under a top that stands over it the page keeps the room the top takes at rest,
/// so nothing under the top moves when the top changes height.
class ScenePage extends StatefulWidget {
  const ScenePage({super.key, this.top, required this.page, this.bar, this.maxBodyWidth});

  /// Limit reading width after accounting for floating chrome and scroll insets.
  final double? maxBodyWidth;

  /// Whether the page of the scene page above [context] has scrolled off its top. False where
  /// there is no scene page above: on a specimen's own sheet, say.
  static bool scrolledOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_PageScrolled>()?.notifier?.value ?? false;

  /// Usually a slot holding an [AuraTopNav].
  final Widget? top;

  /// Usually an [AuraScreen].
  final Widget page;

  /// Usually a slot holding an [AuraNavPill].
  final Widget? bar;

  @override
  State<ScenePage> createState() => _ScenePageState();
}

/// Tells [ScenePage.top] whether the page has scrolled off its top.
class _PageScrolled extends InheritedNotifier<ValueNotifier<bool>> {
  const _PageScrolled({required ValueNotifier<bool> super.notifier, required super.child});
}

class _ScenePageState extends State<ScenePage> {
  double _bar = 0;
  double _top = 0;

  /// Whether the page has scrolled off its top.
  final ValueNotifier<bool> _scrolled = ValueNotifier<bool>(false);

  /// What the top's height at rest follows, and whether [_top] was measured under it: then the
  /// top only shrinks because it has condensed, and the page keeps its room.
  Object? _topBasis;
  bool _topHeld = false;

  /// Whether [ScenePage.top] stands over the page's head.
  bool _over = false;
  _SpotLink? _link;

  // The page, the top and the bar keep their state when the top moves over the page.
  final GlobalKey _pageKey = GlobalKey(debugLabel: 'ScenePage.page');
  final GlobalKey _topKey = GlobalKey(debugLabel: 'ScenePage.top');
  final GlobalKey _barKey = GlobalKey(debugLabel: 'ScenePage.bar');

  void _measuredTop(Size size) {
    if (!mounted) return;
    final double height = _topHeld ? math.max(_top, size.height) : size.height;
    _topHeld = true;
    if (height == _top) return;
    setState(() => _top = height);
  }

  /// The page's own scroll, not one inside it or one that runs sideways.
  void _pageAt(int depth, ScrollMetrics metrics) {
    if (depth != 0 || metrics.axis != Axis.vertical) return;
    final bool scrolled = metrics.pixels > context.aura.spacing.s2;
    if (scrolled) _topHeld = true;
    _scrolled.value = scrolled;
  }

  void _measured(Size size) {
    if (!mounted || size.height == _bar) return;
    setState(() => _bar = size.height);
    _SceneScope.linkOf(context)?.foot = size.height;
  }

  /// What floats over the page, the bar and the page's floating button, found by the widgets
  /// the page was given and told to the scene, which keeps them washed.
  void _findFloats(Duration _) {
    if (!mounted) return;
    final _SpotLink? link = _SceneScope.linkOf(context);
    if (link == null) return;
    final Widget page = widget.page;
    final List<Element> found = <Element>[];
    Element? find(GlobalKey key, Widget? target) {
      if (target == null) return null;
      Element? match;
      void visit(Element element) {
        if (match != null) return;
        if (identical(target, element.widget)) {
          match = element;
          found.add(element);
        } else {
          element.visitChildElements(visit);
        }
      }

      key.currentContext?.visitChildElements(visit);
      return match;
    }

    if (page is AuraScreen) find(_pageKey, page.fab);
    if (_over) find(_topKey, widget.top);
    final Element? bar = find(_barKey, widget.bar);
    if (!identical(link, _link)) _link?.floatsOf(this, null);
    _link = link..floatsOf(this, found);
    // The bar's top edge, where it is drawn: a pill's top, not the top of the dock around it.
    final _RenderSceneRoot? root = link.root;
    final RenderObject? box = bar?.renderObject;
    if (root != null && root.attached && root.hasSize && box is RenderBox && box.attached && box.hasSize) {
      link.edge.value = math.max(0, root.size.height - root.topOf(box));
    }
  }

  @override
  void dispose() {
    _link?.floatsOf(this, null);
    _scrolled.dispose();
    super.dispose();
  }

  /// The same screen, ending above the bar: its last child clears the bar's height and then the
  /// room the screen gives a page above a fixed bottom nav, its `padBottom` (screen.md: `s7`
  /// unless the page sets its own). A page with a floating button clears the button already,
  /// which stands higher. Under a top that stands over it, its first child starts [head] lower.
  AuraScreen _aboveTheBar(AuraScreen page, AuraThemeData aura, {double head = 0}) => AuraScreen(
    key: page.key,
    gap: page.gap,
    padTop: head == 0 ? page.padTop : head + (page.padTop ?? aura.spacing.s4),
    padBottom: widget.bar == null ? page.padBottom : _bar + (page.padBottom ?? aura.spacing.s7),
    scrollable: page.scrollable,
    sectioned: page.sectioned,
    controller: page.controller,
    pinned: page.pinned,
    pageSwipe: page.pageSwipe,
    fab: page.fab,
    children: page.children,
  );

  @override
  Widget build(BuildContext context) {
    SchedulerBinding.instance.addPostFrameCallback(_findFloats, debugLabel: 'ScenePage.findFloats');
    final AuraThemeData aura = context.aura;
    final Widget page = widget.page;
    final Widget? top = widget.top;
    final Widget? foot = widget.bar;
    final AuraGlassPicture? picture = _SceneScope.linkOf(context)?.page;
    // In glass the top floats, over a page that scrolls beneath it.
    final bool over = _over =
        top != null &&
        picture != null &&
        aura.material == AuraMaterial.glass &&
        page is AuraScreen &&
        page.scrollable &&
        page.pinned == null;

    Widget under = page is AuraScreen && (foot != null || over)
        ? _aboveTheBar(page, aura, head: over ? _top : 0)
        : page;
    if (foot != null) under = AuraFabAnchor(bottom: _bar, child: under);
    if (widget.maxBodyWidth case final width?) {
      under = Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: width),
          child: under,
        ),
      );
    }
    under = KeyedSubtree(key: _pageKey, child: under);
    under = NotificationListener<ScrollMetricsNotification>(
      onNotification: (ScrollMetricsNotification note) {
        _pageAt(note.depth, note.metrics);
        return false;
      },
      child: NotificationListener<ScrollNotification>(
        onNotification: (ScrollNotification note) {
          _pageAt(note.depth, note.metrics);
          return false;
        },
        child: under,
      ),
    );
    final Object basis = Object.hash(
      aura.spacing.rowH,
      MediaQuery.paddingOf(context).top,
      MediaQuery.textScalerOf(context),
    );
    if (basis != _topBasis) {
      _topBasis = basis;
      _topHeld = false;
    }
    Widget? bar = foot == null
        ? null
        : KeyedSubtree(
            key: _barKey,
            child: AuraMeasureSize(onSize: _measured, child: foot),
          );
    Widget? head = top == null
        ? null
        : KeyedSubtree(
            key: _topKey,
            child: AuraMeasureSize(
              onSize: _measuredTop,
              child: _PageScrolled(notifier: _scrolled, child: top),
            ),
          );
    // The page is pictured, and what floats stands over the picture: glass there bends the
    // page, which is taken only while some glass reads it.
    if (picture != null) {
      under = AuraGlassPictured(picture: picture, child: under);
      if (bar != null) bar = AuraGlassBackdrop.picture(picture: picture, child: bar);
      if (head != null && over) head = AuraGlassBackdrop.picture(picture: picture, child: head);
    }
    final Widget body = Stack(
      fit: StackFit.expand,
      children: <Widget>[
        under,
        if (head != null && over) PositionedDirectional(start: 0, end: 0, top: 0, child: head),
        if (bar != null) PositionedDirectional(start: 0, end: 0, bottom: 0, child: bar),
      ],
    );
    if (head == null || over) return body;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        head,
        Expanded(child: body),
      ],
    );
  }
}

/// The gallery keeps live scenes mounted when their host leaves the viewport. Follow the host
/// separately from TickerMode, which a visible scene may also use to still a layer of its own.
class SceneActivity extends InheritedWidget {
  const SceneActivity({super.key, required this.paused, required super.child});

  final bool paused;

  @override
  bool updateShouldNotify(SceneActivity oldWidget) => paused != oldWidget.paused;
}

/// A scene on a phone's screen: plain, or with one slot spotted. The rest is drawn as it is
/// unless [wash] asks for it to be washed toward the screen's ground.
///
/// [spotted] builds what stands in [slot]; null keeps the scene's own widget there, lit. The
/// spotted slot is the only live thing: the rest takes no pointer and no focus, and the screen
/// reads as one label, [Scene.name], with the spotted component inside it. A slot below the
/// fold of the scroll body is brought into its upper half before the first frame shows.
///
/// What stands in [Scene.overlay] can be anchored to one of the scene's slots, [anchor]: a menu
/// opened from a control there. That slot is brought into view the same way, nothing is washed,
/// and the overlay reads where the slot is with [Scene.anchorOf].
///
/// The scene is held back for its first frames, while it measures itself and scrolls, and shown
/// when it is still; [onSettled] is told after the first frame it shows. Give a new key for a
/// new scene, slot or anchor: the view is made again and settles again.
///
/// The screen is a phone's: a status bar stands over its head ([SceneStatusBar]) and the scene's
/// top inset is the bar's height, so a top bar leaves room for it. Every scene has one.
///
/// With [scrolls], the page scrolls by hand: a drag that begins off the spotted slot, and the
/// wheel anywhere on the screen. What moves is what scrolls under the hand: a sheet's own
/// scrolling where a sheet stands, the page's elsewhere. Nothing else in the scene answers,
/// apart from its live slots while it is plain ([Scene.live]). A turn of the
/// wheel is the scene's from its first move to its last, if the page had room to go that way
/// when it began and [wheelMayBegin] agreed; any other turn is left to whatever the view stands
/// in, so a page the view is embedded in scrolls on when the scene has reached its end.
///
/// [onLit] is told where the lit thing stands, as shares of the view the scene is drawn in: the
/// spotted slot's box, or in the overlay what it marked with [SceneLit], cut to the screen. It is
/// told once the scene shows, and then each time that box has moved by more than half a pixel of
/// the view; null when nothing is lit (no slot, an overlay that marked nothing).
class SceneView extends StatefulWidget {
  const SceneView({
    super.key,
    required this.scene,
    required this.screen,
    this.slot,
    this.anchor,
    this.spotted,
    this.wash = defaultWash,
    this.scrolls = false,
    this.wheelMayBegin,
    this.onSettled,
    this.onLit,
    this.onAnatomy,
  });

  /// How far the rest of the scene is washed toward the ground when a slot is spotted: 0 not at
  /// all, 1 out of sight. The host's `data-wash` sets it. Not at all unless asked: scenes
  /// are shown unfaded.
  static const double defaultWash = 0;

  final Scene scene;

  /// The phone's screen, in the scene's own pixels.
  final Size screen;

  /// The spotted slot, or null for the scene plain. A slot the scene does not have is plain too.
  final String? slot;

  /// With [slot] the overlay, a listed slot it stands against; ignored otherwise.
  final String? anchor;
  final WidgetBuilder? spotted;
  final double wash;

  /// Whether the page scrolls by hand. The host's `data-scene-scroll` sets it.
  final bool scrolls;

  /// Asked as a turn of the wheel begins over the scene: whether it may be the scene's. Null:
  /// it may. The host says no to a turn that began elsewhere, and while its own page is moving.
  final bool Function()? wheelMayBegin;

  final VoidCallback? onSettled;

  /// The lit box as shares of the view, 0 to 1: left and right from the view's left edge, top
  /// and bottom from its top. Null: nothing lit.
  final ValueChanged<Rect?>? onLit;

  /// Visible slot bounds as fractions of the view, for the feature inspector.
  final ValueChanged<Map<String, List<double>>>? onAnatomy;

  @override
  State<SceneView> createState() => _SceneViewState();
}

/// The settling: frames drawn before the slot is brought into view. A scene measures itself in
/// its first frame (a bar's height, for the floating button) and lays that out in the second.
const int _settleFrames = 2;

/// Where a slot brought into view sits: its top this far down the visible scroll body.
const double _inViewAt = 0.25;

/// The room a lit slot keeps between its foot and the fold. A slot that ends nearer the fold than
/// this is brought up as one below the fold is, so a field's message never stands against the bar
/// at the screen's foot. It is the gap between a form's blocks at the widest density.
const double _foldRoom = 20;

/// A wheel still for this long has ended its turn.
const Duration _wheelPause = Duration(milliseconds: 140);

class _SceneViewState extends State<SceneView> {
  final FocusNode _live = FocusNode(
    debugLabel: 'scene: live slot',
    canRequestFocus: false,
    skipTraversal: true,
  );
  late final _SpotLink _link = _SpotLink()
    ..anatomy = widget.onAnatomy == null ? null : _Anatomy(widget.onAnatomy!);
  late final Widget _screen = Builder(builder: widget.scene.builder);
  late final Listenable _underOverlay = Listenable.merge(<Listenable>[_link.edge, _link.anchorRect]);
  int _frames = 0;
  int _showAt = _settleFrames;
  bool _shown = false;
  bool _measured = false;

  String? get _slot {
    final String? slot = widget.slot;
    return slot != null && widget.scene.has(slot) ? slot : null;
  }

  /// The slot the overlay stands against, when the overlay is spotted and the scene lists it.
  String? get _anchor {
    final String? anchor = widget.anchor;
    if (_slot != Scene.overlay || anchor == null) return null;
    return widget.scene.slots.any((SceneSlotInfo s) => s.id == anchor) ? anchor : null;
  }

  @override
  void initState() {
    super.initState();
    SchedulerBinding.instance
      ..addPostFrameCallback(_afterFrame)
      ..addPostFrameCallback(_follow);
  }

  void _afterFrame(Duration _) {
    if (!mounted) return;
    _frames++;
    // The overlay follows its anchor a frame after the anchor moves: when bringing it into view
    // scrolled the page, the scene shows once the overlay has caught up.
    if (_frames == _settleFrames && _bringIntoView() && _anchor != null) _showAt = _frames + 2;
    if (_frames < _showAt) {
      SchedulerBinding.instance
        ..addPostFrameCallback(_afterFrame)
        ..scheduleFrame();
      return;
    }
    setState(() => _shown = true);
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onSettled?.call();
    });
  }

  /// After every frame: where the anchor stands now, told to the overlay when it has moved, and
  /// where the lit box stands, told to [SceneView.onLit] the same way once the scene shows. It
  /// asks for no frame of its own, so a still screen costs nothing.
  void _follow(Duration _) {
    if (!mounted) return;
    SchedulerBinding.instance.addPostFrameCallback(_follow);
    // Read without subscribing: pausing must not rebuild the screen. Even an initially hidden
    // host settles and reports its first bounds. A returning host reports on this same frame.
    if (_measured) {
      final bool paused = context.getInheritedWidgetOfExactType<SceneActivity>()?.paused ?? false;
      _link.page.paused = paused;
      _link.screen.paused = paused;
      if (paused) return;
    }
    final Rect? now = _anchor == null ? null : _link.anchorNow();
    if (now != _link.anchorRect.value) _link.anchorRect.value = now;
    if (_shown) {
      _tellLit();
      _link.anatomy?.measure(_link.root);
      _measured = true;
    }
  }

  /// The lit box last told, in the view's pixels, and the view's size then; whether anything was
  /// told yet.
  Rect? _litTold;
  bool _litSaid = false;

  void _tellLit() {
    final ValueChanged<Rect?>? onLit = widget.onLit;
    if (onLit == null) return;
    final (Rect, Size)? lit = _litInView();
    final Rect? now = lit?.$1;
    final Rect? was = _litTold;
    // Half a pixel of the view: what a page drawing beside it could see.
    const double still = 0.5;
    bool near(double a, double b) => (a - b).abs() <= still;
    final bool same = now == null || was == null
        ? now == was
        : near(now.left, was.left) &&
              near(now.top, was.top) &&
              near(now.right, was.right) &&
              near(now.bottom, was.bottom);
    if (_litSaid && same) return;
    _litSaid = true;
    _litTold = now;
    if (lit == null) return onLit(null);
    final (Rect box, Size view) = lit;
    onLit(
      Rect.fromLTRB(
        box.left / view.width,
        box.top / view.height,
        box.right / view.width,
        box.bottom / view.height,
      ),
    );
  }

  /// The lit box in the view's pixels, cut to the screen, and the view's size; null when nothing
  /// is lit or it is off the screen.
  (Rect, Size)? _litInView() {
    final _RenderSceneRoot? root = _link.root;
    final String? slot = _slot;
    if (slot == null || root == null || !root.attached || !root.hasSize) return null;
    final Rect? lit = slot == Scene.overlay ? _link.litNow() : _link.slotNow();
    if (lit == null) return null;
    final Rect screen = Offset.zero & root.size;
    if (!lit.overlaps(screen)) return null;
    // The view's own box: the topmost box, which the view lays out at its size.
    RenderObject top = root;
    while (top.parent is RenderBox) {
      top = top.parent!;
    }
    final RenderBox view = top as RenderBox;
    if (!view.hasSize || view.size.isEmpty) return null;
    return (MatrixUtils.transformRect(root.getTransformTo(view), lit.intersect(screen)), view.size);
  }

  /// A slot below the fold or ending against it, the lit one or the one the overlay stands
  /// against, starts in the upper half of the scroll body, with no animation. Whether the page
  /// scrolled.
  bool _bringIntoView() {
    final bool anchored = _anchor != null;
    if (!anchored && _slot == Scene.overlay) return false;
    final BuildContext? at = anchored ? _link.anchorKey.currentContext : _link.context;
    final RenderObject? box = anchored ? at?.findRenderObject() : _link.box;
    if (box is! RenderBox || !box.attached || at == null || !at.mounted) return false;
    final ScrollableState? scrollable = Scrollable.maybeOf(at, axis: Axis.vertical);
    final RenderObject? viewport = scrollable?.context.findRenderObject();
    if (scrollable == null || viewport is! RenderBox || !viewport.hasSize) return false;
    final Rect rect = MatrixUtils.transformRect(box.getTransformTo(viewport), Offset.zero & box.size);
    // What of the body shows: the bar floating over the screen's foot covers the rest.
    final double fold = math.max(0, viewport.size.height - _link.foot);
    if (rect.bottom <= fold - _foldRoom) return false;
    final ScrollPosition position = scrollable.position;
    final double was = position.pixels;
    final double to = position.pixels + rect.top - fold * _inViewAt;
    position.jumpTo(to.clamp(position.minScrollExtent, position.maxScrollExtent));
    // The slot moved under ancestors the screen's semantics do not visit: tell it so.
    box.markNeedsSemanticsUpdate();
    return position.pixels != was;
  }

  /// Every scrolling in the scene that runs up and down and is inside no other, in the order
  /// they are drawn: the page's, and a sheet's over it.
  List<ScrollableState> _scrollers() {
    final List<ScrollableState> found = <ScrollableState>[];
    void visit(Element element) {
      if (element is StatefulElement && element.state is ScrollableState) {
        final ScrollableState state = element.state as ScrollableState;
        if (axisDirectionToAxis(state.axisDirection) == Axis.vertical) {
          if (state.position.hasContentDimensions) found.add(state);
          return;
        }
      }
      element.visitChildElements(visit);
    }

    context.visitChildElements(visit);
    return found;
  }

  /// The scrolling a hand at [at] moves: the one that shows there, so a sheet's own and not the
  /// page's under it. Off anything that scrolls (a bar, a sheet's head), the one drawn last in
  /// the nearest thing that holds one. With no place, the first down the screen.
  ScrollPosition? _pagePosition([Offset? at]) {
    final List<ScrollableState> all = _scrollers();
    if (all.isEmpty) return null;
    final List<RenderObject> hit = at == null
        ? const <RenderObject>[]
        : (_link.root?.hitsAt(at) ?? const <RenderObject>[]);
    if (hit.isEmpty || all.length == 1) return all.first.position;
    final Map<RenderObject, ScrollableState> boxes = <RenderObject, ScrollableState>{
      for (final ScrollableState state in all)
        if (state.context.findRenderObject() case final RenderObject box) box: state,
    };
    for (final RenderObject target in hit) {
      final ScrollableState? under = boxes[target];
      if (under != null) return under.position;
    }
    for (RenderObject? node = hit.first; node != null; node = node.parent) {
      ScrollableState? last;
      for (final MapEntry<RenderObject, ScrollableState> entry in boxes.entries) {
        if (_RenderSceneRoot._holds(node, entry.key)) last = entry.value;
      }
      if (last != null) return last.position;
    }
    return all.first.position;
  }

  /// A drag on the scene that moves its page ([SceneView.scrolls]).
  late final VerticalDragGestureRecognizer _pull = VerticalDragGestureRecognizer(debugOwner: this)
    ..onStart = (DragStartDetails details) {
      _held?.cancel();
      _held = _pagePosition(_pressedAt)?.drag(details, () => _held = null);
    }
    ..onUpdate = (DragUpdateDetails details) {
      _held?.update(details);
    }
    ..onEnd = (DragEndDetails details) {
      _held?.end(details);
    }
    ..onCancel = () {
      _held?.cancel();
    };
  Drag? _held;
  Offset? _pressedAt;

  /// A press off the spotted slot may become a pull on the page; one on it is the component's.
  void _pressed(PointerDownEvent event) {
    if (!_shown || (_link.root?.spotAt(event.localPosition) ?? false)) return;
    _pressedAt = event.localPosition;
    _pull.addPointer(event);
  }

  Duration _wheelSeen = Duration.zero;
  double _wheelWay = 0;
  bool _wheelMine = false;

  /// One move of the wheel. A turn is a run of moves one way with no pause; whose it is, is
  /// settled as it begins.
  void _wheeled(PointerSignalEvent event) {
    if (!_shown || event is! PointerScrollEvent) return;
    final double delta = event.scrollDelta.dy;
    if (delta == 0) return;
    final Offset at = event.localPosition;
    final ScrollPosition? position = _pagePosition(at);
    if (position == null) return;
    final bool fresh = event.timeStamp - _wheelSeen > _wheelPause || delta.sign != _wheelWay;
    _wheelSeen = event.timeStamp;
    _wheelWay = delta.sign;
    if (fresh) {
      final bool room = delta > 0
          ? position.pixels < position.maxScrollExtent
          : position.pixels > position.minScrollExtent;
      _wheelMine = room && (widget.wheelMayBegin?.call() ?? true);
    }
    if (!_wheelMine) return;
    GestureBinding.instance.pointerSignalResolver.register(event, (PointerSignalEvent event) {
      final ScrollPosition? page = _pagePosition(at);
      if (page != null && event is PointerScrollEvent) page.pointerScroll(event.scrollDelta.dy);
    });
  }

  @override
  void dispose() {
    _held?.cancel();
    _pull.dispose();
    _live.dispose();
    _link.edge.dispose();
    _link.anchorRect.dispose();
    _link.page.dispose();
    _link.screen.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final String? slot = _slot;
    // Under a status bar the screen's head is the device's.
    final EdgeInsets inset = EdgeInsets.only(top: SceneStatusBar.heightOf(aura));
    return MediaQuery(
      data: MediaQuery.of(context)
          .copyWith(size: widget.screen, padding: inset, viewPadding: inset, viewInsets: EdgeInsets.zero),
      child: _SceneScope(
        scene: widget.scene,
        slot: slot,
        anchor: _anchor,
        spotted: widget.spotted,
        link: _link,
        live: _live,
        child: Focus(
          focusNode: _live,
          includeSemantics: false,
          child: ExcludeFocus(
            child: _framed(
              _SceneRoot(
                link: _link,
                shown: _shown,
                lit: slot != null,
                wash: slot == null || slot == Scene.overlay ? 0 : widget.wash.clamp(0.0, 1.0),
                ground: aura.colors.surfaces.paper,
                reach: aura.spacing.s2,
                softness: aura.spacing.s3,
                corner: aura.radii.lg,
                label: widget.scene.name,
                direction: Directionality.of(context),
                child: ColoredBox(
                  color: aura.colors.surfaces.paper,
                  child: Stack(
                    fit: StackFit.expand,
                    children: <Widget>[
                      // The whole screen is pictured for what stands in the overlay, which reads
                      // it; nothing in the screen does.
                      AuraGlassPictured(picture: _link.screen, child: _screen),
                      Positioned.fill(
                        child: ListenableBuilder(
                          listenable: _underOverlay,
                          builder: (BuildContext context, Widget? slot) => _UnderOverlay(
                            foot: _link.edge.value,
                            anchor: _link.anchorRect.value,
                            link: _link,
                            child: slot!,
                          ),
                          child: AuraGlassBackdrop.picture(
                            picture: _link.screen,
                            child: const SceneSlot(id: Scene.overlay, child: SizedBox.shrink()),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// [scene] as the view asks for it: by hand, on a device.
  Widget _framed(Widget scene) => _onDevice(_byHand(scene));

  /// [scene] under the device's status bar. The bar is no part of the scene: it is not washed,
  /// not pictured for glass, and shows when the scene does.
  Widget _onDevice(Widget scene) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      scene,
      if (_shown) const Positioned(left: 0, right: 0, top: 0, child: SceneStatusBar()),
    ],
  );

  /// [scene], with its page answering a pull and the wheel where the view asks for it.
  Widget _byHand(Widget scene) => widget.scrolls
      ? Listener(
          behavior: HitTestBehavior.translucent,
          onPointerDown: _pressed,
          onPointerSignal: _wheeled,
          child: scene,
        )
      : scene;
}

/// What the spotted slot and the scene's root share: the slot's box, where its element is, how
/// much of the screen's foot a floating bar covers and how far up it is drawn, where the
/// overlay's anchor is, and what floats over the page.
class _SpotLink {
  _Anatomy? anatomy;
  _RenderSceneRoot? root;

  /// The boxes of the scene's live slots ([Scene.live]), while the scene is shown plain.
  final Set<RenderBox> lives = <RenderBox>{};
  BuildContext? context;
  double foot = 0;

  /// The page under a [ScenePage]'s bar, and the whole screen under the overlay, as pictures
  /// for glass. Each is taken only while some glass over it reads it.
  final AuraGlassPicture page = AuraGlassPicture();
  final AuraGlassPicture screen = AuraGlassPicture();

  /// How far up from the screen's foot the floating bar reaches where it is drawn: its top
  /// edge, for [Scene.footOf].
  final ValueNotifier<double> edge = ValueNotifier<double>(0);

  /// The slot the overlay stands against carries this key; where it stands in the overlay's
  /// pixels, or the part of it the overlay asked for ([anchorPart]), is [anchorRect], for
  /// [Scene.anchorOf].
  final GlobalKey anchorKey = GlobalKey(debugLabel: 'scene: anchor');
  final ValueNotifier<Rect?> anchorRect = ValueNotifier<Rect?>(null);
  String? anchorPart;

  /// Where the anchor, or its [anchorPart], stands now in the overlay's pixels; null before
  /// either is laid out.
  Rect? anchorNow() {
    final BuildContext? slot = anchorKey.currentContext;
    final RenderBox? overlay = box;
    if (slot is! Element || overlay == null || !overlay.attached || !overlay.hasSize) return null;
    final List<RenderBox> found = _boxesUnder(slot, anchorPart);
    return found.isEmpty ? null : _rectIn(found.first, overlay);
  }

  /// What the overlay marked as lit ([SceneLit]).
  State<SceneLit>? lit;

  /// Where the spotted slot's box stands now in the scene's pixels; null before it is laid out.
  Rect? slotNow() {
    final _RenderSceneRoot? root = this.root;
    final RenderBox? slot = box;
    if (root == null || slot == null || !root.attached || !slot.attached || !slot.hasSize) return null;
    return root.rectOf(slot);
  }

  /// Where what the overlay marked as lit stands now in the scene's pixels; null with no mark.
  Rect? litNow() {
    final State<SceneLit>? mark = lit;
    final _RenderSceneRoot? root = this.root;
    if (mark == null || !mark.mounted || root == null || !root.attached) return null;
    Rect? all;
    for (final RenderBox found in _boxesUnder(mark.context as Element, mark.widget.part)) {
      final Rect at = root.rectOf(found);
      all = all?.expandToInclude(at) ?? at;
    }
    return all;
  }

  /// The boxes of the [AuraPart]s called [part] under [from], outermost ones only; [from]'s own
  /// box when [part] is null or there is none.
  static List<RenderBox> _boxesUnder(Element from, String? part) {
    final List<RenderBox> found = <RenderBox>[];
    void keep(RenderObject? object) {
      if (object is RenderBox && object.attached && object.hasSize) found.add(object);
    }

    if (part != null) {
      void visit(Element element) {
        final Widget widget = element.widget;
        if (widget is AuraPart && widget.id == part) {
          keep(element.findRenderObject());
        } else {
          element.visitChildElements(visit);
        }
      }

      visit(from);
    }
    if (found.isEmpty) keep(from.findRenderObject());
    return found;
  }

  static Rect _rectIn(RenderBox box, RenderBox space) =>
      MatrixUtils.transformRect(box.getTransformTo(space), Offset.zero & box.size);

  /// What floats over the page (a [ScenePage]'s bar and floating button), by the page that
  /// holds them.
  final Map<Object, List<Element>> _floats = <Object, List<Element>>{};

  Iterable<Element> get floats => _floats.values.expand((List<Element> e) => e);

  void floatsOf(Object page, List<Element>? elements) {
    final List<Element>? was = _floats[page];
    if (elements == null ? was == null : (was != null && listEquals(was, elements))) return;
    if (elements == null) {
      _floats.remove(page);
    } else {
      _floats[page] = elements;
    }
    final _RenderSceneRoot? root = this.root;
    if (root != null && root.attached) root.markNeedsPaint();
  }

  RenderBox? get box => _box;
  RenderBox? _box;
  set box(RenderBox? value) {
    if (identical(value, _box)) return;
    _box = value;
    root?.spotChanged();
  }
}

/// The scene's spot, for its slots: each slot depends on its own id, so only the one spotted
/// or anchored (and the one that was) builds again when the spot, its anchor or what stands in
/// it changes.
class _SceneScope extends InheritedModel<String> {
  const _SceneScope({
    required this.scene,
    required this.slot,
    required this.anchor,
    required this.spotted,
    required this.link,
    required this.live,
    required super.child,
  });

  final Scene scene;
  final String? slot;
  final String? anchor;
  final WidgetBuilder? spotted;
  final _SpotLink link;
  final FocusNode live;

  static _SpotLink? linkOf(BuildContext context) =>
      context.getInheritedWidgetOfExactType<_SceneScope>()?.link;

  @override
  bool updateShouldNotify(_SceneScope old) =>
      slot != old.slot ||
      anchor != old.anchor ||
      spotted != old.spotted ||
      scene != old.scene ||
      link != old.link;

  @override
  bool updateShouldNotifyDependent(_SceneScope old, Set<String> dependencies) {
    if (scene != old.scene || link != old.link) return true;
    final bool spot =
        (slot != old.slot || spotted != old.spotted) &&
        (dependencies.contains(slot) || dependencies.contains(old.slot));
    final bool anchored =
        anchor != old.anchor && (dependencies.contains(anchor) || dependencies.contains(old.anchor));
    // A live slot answers only while nothing is spotted.
    final bool plain = (slot == null) != (old.slot == null) && scene.live.any(dependencies.contains);
    return spot || anchored || plain;
  }
}

/// The spotted slot's box: it tells the scene where it is, and is a node of its own for
/// assistive tech.
class _SlotBox extends SingleChildRenderObjectWidget {
  const _SlotBox({required this.link, required super.child});

  final _SpotLink link;

  @override
  SingleChildRenderObjectElement createElement() => _SlotBoxElement(this);

  @override
  _RenderSlotBox createRenderObject(BuildContext context) => _RenderSlotBox(link);

  @override
  void updateRenderObject(BuildContext context, _RenderSlotBox renderObject) => renderObject.link = link;
}

class _SlotBoxElement extends SingleChildRenderObjectElement {
  _SlotBoxElement(_SlotBox super.widget);

  @override
  void mount(Element? parent, Object? newSlot) {
    super.mount(parent, newSlot);
    (widget as _SlotBox).link.context = this;
  }

  @override
  void unmount() {
    final _SpotLink link = (widget as _SlotBox).link;
    if (identical(link.context, this)) link.context = null;
    super.unmount();
  }
}

/// Round a navigator of a scene's own, with [SceneRoutesPage] round the page it starts on, so
/// the scene's root can tell that page from what it opened over itself: a sheet, a list, a
/// calendar, a toast. While the scene is plain, what was opened takes the pointer wherever it
/// shows, in a live slot or not: a live slot opened it, or the scene did. `LocalOverlay` puts
/// both in.
class SceneRoutes extends SingleChildRenderObjectWidget {
  const SceneRoutes({super.key, required Widget super.child});

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderSceneRoutes();
}

class _RenderSceneRoutes extends RenderProxyBox {}

/// Round the first page of a navigator in [SceneRoutes]: what the rest stands over.
class SceneRoutesPage extends SingleChildRenderObjectWidget {
  const SceneRoutesPage({super.key, required Widget super.child});

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderSceneRoutesPage();
}

class _RenderSceneRoutesPage extends RenderProxyBox {}

/// A live slot's box in a plain scene ([Scene.live]): the scene's root lets the pointer through
/// to it, and it is a node of its own for assistive tech.
class _LiveBox extends SingleChildRenderObjectWidget {
  const _LiveBox({required this.link, required super.child});

  final _SpotLink link;

  @override
  _RenderLiveBox createRenderObject(BuildContext context) => _RenderLiveBox(link);

  @override
  void updateRenderObject(BuildContext context, _RenderLiveBox renderObject) => renderObject.link = link;
}

class _RenderLiveBox extends RenderProxyBox {
  _RenderLiveBox(this._link);

  _SpotLink _link;
  set link(_SpotLink value) {
    if (identical(value, _link)) return;
    if (attached) _leave();
    _link = value;
    if (attached) _join();
  }

  void _join() {
    if (_link.lives.add(this)) _link.root?.spotChanged();
  }

  void _leave() {
    if (_link.lives.remove(this)) _link.root?.spotChanged();
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _join();
  }

  @override
  void detach() {
    _leave();
    super.detach();
  }

  @override
  void describeSemanticsConfiguration(SemanticsConfiguration config) {
    super.describeSemanticsConfiguration(config);
    config.isSemanticBoundary = true;
  }
}

class _RenderSlotBox extends RenderProxyBox {
  _RenderSlotBox(this._link);

  _SpotLink get link => _link;
  _SpotLink _link;
  set link(_SpotLink value) {
    if (identical(value, _link)) return;
    if (identical(_link.box, this)) _link.box = null;
    _link = value;
    if (attached) _link.box = this;
  }

  /// Where the box was when the scene last drew its wash, in the scene's pixels.
  Rect? _drawnAt;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _link.box = this;
  }

  @override
  void detach() {
    if (identical(_link.box, this)) _link.box = null;
    super.detach();
  }

  @override
  void describeSemanticsConfiguration(SemanticsConfiguration config) {
    super.describeSemanticsConfiguration(config);
    config.isSemanticBoundary = true;
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    super.paint(context, offset);
    // The wash is drawn by the scene's root, which a move under a repaint boundary does not
    // repaint: when the box is not where the hole was cut, cut it again after this frame.
    final _RenderSceneRoot? root = _link.root;
    if (root == null || !root.attached || root._wash <= 0) {
      _drawnAt = null;
      return;
    }
    final Rect now = root.rectOf(this);
    if (now == _drawnAt) return;
    _drawnAt = now;
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (root.attached) root.markNeedsPaint();
    });
  }
}

/// The scene's root: it takes the screen's size, lets pointers through to the spotted slot
/// alone (or, plain, to the scene's live slots), reads to assistive tech as the scene's name
/// with those inside, and washes everything but the spotted slot toward the ground.
class _SceneRoot extends SingleChildRenderObjectWidget {
  const _SceneRoot({
    required this.link,
    required this.shown,
    required this.lit,
    required this.wash,
    required this.ground,
    required this.reach,
    required this.softness,
    required this.corner,
    required this.label,
    required this.direction,
    required super.child,
  });

  final _SpotLink link;
  final bool shown, lit;
  final double wash;
  final Color ground;

  /// How far the lit place reaches past the slot's box, how soft its edge is, and its corner.
  final double reach, softness, corner;
  final String label;
  final TextDirection direction;

  @override
  _RenderSceneRoot createRenderObject(BuildContext context) => _RenderSceneRoot(link)
    .._shown = shown
    .._lit = lit
    .._wash = wash
    .._ground = ground
    .._reach = reach
    .._softness = softness
    .._corner = corner
    .._label = label
    .._direction = direction;

  @override
  void updateRenderObject(BuildContext context, _RenderSceneRoot renderObject) => renderObject
    ..link = link
    ..set(
      shown: shown,
      lit: lit,
      wash: wash,
      ground: ground,
      reach: reach,
      softness: softness,
      corner: corner,
      label: label,
      direction: direction,
    );
}

class _RenderSceneRoot extends RenderProxyBox {
  _RenderSceneRoot(this._link) {
    _link.root = this;
  }

  _SpotLink get link => _link;
  _SpotLink _link;
  set link(_SpotLink value) {
    if (identical(value, _link)) return;
    if (identical(_link.root, this)) _link.root = null;
    _link = value..root = this;
    spotChanged();
  }

  bool _shown = false, _lit = false;
  double _wash = 0, _reach = 0, _softness = 0, _corner = 0;
  Color _ground = const Color(0x00000000);
  String _label = '';
  TextDirection _direction = TextDirection.ltr;

  void set({
    required bool shown,
    required bool lit,
    required double wash,
    required Color ground,
    required double reach,
    required double softness,
    required double corner,
    required String label,
    required TextDirection direction,
  }) {
    if (shown != _shown || lit != _lit) {
      _shown = shown;
      _lit = lit;
      markNeedsPaint();
      markNeedsSemanticsUpdate();
    }
    if (label != _label || direction != _direction) {
      _label = label;
      _direction = direction;
      markNeedsSemanticsUpdate();
    }
    if (wash != _wash || ground != _ground || reach != _reach || softness != _softness || corner != _corner) {
      _wash = wash;
      _ground = ground;
      _reach = reach;
      _softness = softness;
      _corner = corner;
      markNeedsPaint();
    }
  }

  /// The spotted slot came, went or changed: hit testing, semantics and the wash follow it.
  void spotChanged() {
    if (!attached) return;
    markNeedsPaint();
    markNeedsSemanticsUpdate();
  }

  /// The spotted slot's box, while it is in this scene.
  RenderBox? get _spot {
    final RenderBox? box = _link.box;
    if (box == null || !box.attached || !_lit) return null;
    for (RenderObject? node = box.parent; node != null; node = node.parent) {
      if (identical(node, this)) return box;
    }
    return null;
  }

  /// [box]'s rectangle in this box's pixels.
  Rect rectOf(RenderBox box) => MatrixUtils.transformRect(box.getTransformTo(this), Offset.zero & box.size);

  /// The live slots' boxes, while the scene is plain and they are in it ([Scene.live]).
  Iterable<RenderBox> get _lives sync* {
    if (_lit) return;
    for (final RenderBox box in _link.lives) {
      if (box.attached && box.hasSize && _holds(this, box)) yield box;
    }
  }

  /// The live slot that shows at [position]: the one an ordinary hit test reaches, so a slot
  /// that has scrolled under a bar, or is cut off by the page's edge, does not answer there.
  /// What the scene's page opened over itself ([SceneRoutes]) answers too, wherever it shows.
  RenderBox? _liveAt(Offset position) {
    final RenderBox? child = this.child;
    if (child == null || _lit) return null;
    final BoxHitTestResult probe = BoxHitTestResult();
    if (!child.hitTest(probe, position: position)) return null;
    final Set<RenderBox> lives = _lives.toSet();
    RenderBox? routes;
    // From what is nearest the eye back.
    for (final HitTestEntry entry in probe.path) {
      final Object target = entry.target;
      if (lives.contains(target)) return target as RenderBox;
      // The whole navigator can itself be inside a live slot. On a
      // partially interactive page, keep everything outside its slots inert.
      if (target is _RenderSceneRoutesPage) {
        return lives.where((box) => _holds(box, target)).firstOrNull;
      }
      if (target is _RenderSceneRoutes) routes = target;
    }
    return routes;
  }

  /// What shows at [position], in the screen's own pixels, from the nearest thing to the eye
  /// back: all that an ordinary press there would reach.
  List<RenderObject> hitsAt(Offset position) {
    final RenderBox? child = this.child;
    final BoxHitTestResult probe = BoxHitTestResult();
    if (child == null || !child.hitTest(probe, position: position)) return const <RenderObject>[];
    return <RenderObject>[
      for (final HitTestEntry entry in probe.path)
        if (entry.target case final RenderObject target) target,
    ];
  }

  /// Whether [position], in the screen's own pixels, is on the spotted slot, or on a live one.
  bool spotAt(Offset position) {
    final RenderBox? spot = _spot;
    if (spot != null) return spot.attached && spot.hasSize && rectOf(spot).contains(position);
    return _shown && _liveAt(position) != null;
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _link.root = this;
  }

  @override
  void detach() {
    if (identical(_link.root, this)) _link.root = null;
    super.detach();
  }

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  void performLayout() => child?.layout(BoxConstraints.tight(size));

  // The screen takes the room it is given; it asks for none.
  @override
  double computeMinIntrinsicWidth(double height) => 0;
  @override
  double computeMaxIntrinsicWidth(double height) => 0;
  @override
  double computeMinIntrinsicHeight(double width) => 0;
  @override
  double computeMaxIntrinsicHeight(double width) => 0;

  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (!_shown || !size.contains(position)) return false;
    // Plain, a live slot answers where it shows; lit, the spotted slot alone.
    final RenderBox? spot = _spot ?? _liveAt(position);
    if (spot == null) return false;
    return result.addWithPaintTransform(
      transform: spot.getTransformTo(this),
      position: position,
      hitTest: (BoxHitTestResult result, Offset position) => spot.hitTest(result, position: position),
    );
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final RenderBox? child = this.child;
    if (!_shown || child == null) return;
    context.paintChild(child, offset);
    final RenderBox? spot = _spot;
    if (spot == null || _wash <= 0) return;
    final Rect screen = offset & size;
    final Rect place = rectOf(spot).shift(offset).inflate(_reach);
    // A soft edge: the wash is blurred across the hole's rim, both ways.
    final double sigma = _softness / 2;
    final Path wash = Path()
      ..fillType = PathFillType.evenOdd
      ..addRect(screen.inflate(3 * sigma))
      ..addRRect(RRect.fromRectAndRadius(place, Radius.circular(_corner)));
    final Color ground = _ground.withValues(alpha: 1);
    // One layer, drawn solid and laid over the scene at the wash's strength: where the hole's
    // soft rim and a floating thing overlap, the wash is no stronger than anywhere else.
    final Canvas canvas = context.canvas
      ..save()
      ..clipRect(screen)
      ..saveLayer(screen, Paint()..color = Color.fromRGBO(0, 0, 0, _ground.a * _wash))
      ..drawPath(
        wash,
        Paint()
          ..color = ground
          ..maskFilter = sigma > 0 ? MaskFilter.blur(BlurStyle.normal, sigma) : null,
      );
    // What floats over the page stays washed where the hole lies under it, in its own outline,
    // unless it is the lit thing or holds it.
    final Paint solid = Paint()..color = ground;
    for (final Element element in _link.floats) {
      if (!element.mounted) continue;
      final RenderObject? float = element.renderObject;
      if (float is! RenderBox || !float.attached || !float.hasSize) continue;
      if (_holds(float, spot) || _holds(spot, float) || !_holds(this, float)) continue;
      _drawOutline(canvas, float, offset, solid);
    }
    canvas
      ..restore()
      ..restore();
  }

  /// Whether [outer] is [inner] or one of its ancestors.
  static bool _holds(RenderObject outer, RenderObject inner) {
    for (RenderObject? node = inner; node != null; node = node.parent) {
      if (identical(node, outer)) return true;
    }
    return false;
  }

  /// [float]'s outline: the outermost shapes it clips to (a button's pill or circle, a bar's
  /// capsules), each with the box that clips to it; none when it clips to none.
  static List<(RenderBox, Path)> _outlineOf(RenderBox float) {
    final List<(RenderBox, Path)> shapes = <(RenderBox, Path)>[];
    void visit(RenderObject node) {
      final Path? shape = node is RenderBox && node.hasSize ? _clipOf(node) : null;
      if (shape == null) {
        node.visitChildren(visit);
      } else {
        shapes.add((node as RenderBox, shape));
      }
    }

    visit(float);
    return shapes;
  }

  /// Fills [float]'s outline, or its whole box when it clips to nothing.
  void _drawOutline(Canvas canvas, RenderBox float, Offset offset, Paint paint) {
    final List<(RenderBox, Path)> shapes = _outlineOf(float);
    if (shapes.isEmpty) canvas.drawRect(rectOf(float).shift(offset), paint);
    for (final (RenderBox node, Path shape) in shapes) {
      canvas
        ..save()
        ..translate(offset.dx, offset.dy)
        ..transform(node.getTransformTo(this).storage)
        ..drawPath(shape, paint)
        ..restore();
    }
  }

  /// The top of [float]'s outline in this box's pixels, or of its box when it clips to nothing.
  double topOf(RenderBox float) {
    double top = double.infinity;
    for (final (RenderBox node, Path shape) in _outlineOf(float)) {
      top = math.min(top, MatrixUtils.transformRect(node.getTransformTo(this), shape.getBounds()).top);
    }
    return top.isFinite ? top : rectOf(float).top;
  }

  /// The shape [node] clips its child to, in its own pixels, or null if it does not clip.
  static Path? _clipOf(RenderBox node) {
    final Rect box = Offset.zero & node.size;
    return switch (node) {
      RenderClipRRect() =>
        Path()..addRRect(
          (node.clipper?.getClip(node.size) ?? node.borderRadius.resolve(node.textDirection).toRRect(box))
              .scaleRadii(),
        ),
      RenderClipOval() => Path()..addOval(node.clipper?.getClip(node.size) ?? box),
      RenderClipPath() => node.clipper?.getClip(node.size) ?? (Path()..addRect(box)),
      RenderPhysicalShape() => node.clipper?.getClip(node.size),
      _ => null,
    };
  }

  @override
  void describeSemanticsConfiguration(SemanticsConfiguration config) {
    super.describeSemanticsConfiguration(config);
    config
      ..isSemanticBoundary = true
      ..explicitChildNodes = true
      ..label = _label
      ..textDirection = _direction;
  }

  /// The screen is one label; the spotted slot is the only thing inside it. The slot is not
  /// this box's child, but every step between is a picture that says nothing.
  @override
  void visitChildrenForSemantics(RenderObjectVisitor visitor) {
    if (!_shown) return;
    final RenderBox? spot = _spot;
    if (spot != null) return visitor(spot);
    _lives.forEach(visitor);
  }
}
