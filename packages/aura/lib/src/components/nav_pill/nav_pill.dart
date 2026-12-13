import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../glass/glass.dart';
import '../icon/icon.dart';
import '../icon/icon_glyph.dart';
import '../icon/icon_names.g.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import '../toast/toast_obstruction.dart';
import 'nav_pill_geometry.dart';
import 'nav_pill_glass.dart';


part 'nav_pill_liquid.dart';

/// The bar and the satellite grow to this while pressed (nav-pill.md, Sizes / Dimensions: Press
/// scale).
const double _pressScale = 1.04;

/// What is under the selector is magnified this much while it is dragged (nav-pill.md, Sizes /
/// Dimensions: Drag magnification).
const double _dragMagnification = 1.10;

/// How far the dragged selector reaches past its resting slot on each side (nav-pill.md,
/// Selection-indicator recipe: Expansion beyond slot).
const double _lensGrowX = 16;
const double _lensGrowY = 10;

/// The badge dot reaches this far past the icon box's top-end corner (nav-pill.md, States: Badge).
const double _badgeOutset = 3;

/// The badge dot's paper ring (nav-pill.md, States: Badge).
const double _badgeRing = 1;

/// The soft scrim's paper alpha, held from the bottom to this stop, then fading to nothing at the
/// top (nav-pill.md, Scroll-edge effect: soft; radii-elevation-surfaces.md, navigation material
/// constants).
const double _scrimPaperOpacity = 0.96;
const double _scrimOpaqueStop = 0.3;

/// The hard scrim's top separator (nav-pill.md, Scroll-edge effect: hard).
const double _hardEdgeWidth = 1;

/// How the dock region meets the content scrolling under it (nav-pill.md, Scroll-edge effect).
enum AuraNavScrollEdgeEffect {
  /// The page colour fades in toward the bottom. The default.
  soft,

  /// Solid page colour under a 1 px line.
  hard,
}

/// One pinned workspace (nav-pill.md, API).
@immutable
class AuraNavDestination {
  const AuraNavDestination({required this.key, required this.icon, required this.label, this.builder});

  /// Unique; what `onSelect` hands back and what `active` and `badges` name.
  final String key;

  /// Its outline glyph; the selected slot draws the filled glyph where the set has one.
  final AuraIconName icon;

  /// Read aloud, never drawn.
  final String label;

  /// Wraps the destination's semantics and hit item; its slot keeps its size.
  final Widget Function(BuildContext, Widget)? builder;
}

/// The floating bar at the bottom of the app that switches between one to five workspaces
/// (nav-pill.md).
///
/// A glass capsule of equal slots, a glass selector behind the open one that can be dragged, and
/// an optional settings circle at the start. It fills its parent's width and is as tall as the
/// dock region (112, more over a home indicator); the host lays it at the bottom, over the
/// content, which scrolls under the fade it draws. Controlled: [active] names the open workspace
/// and a tap or a drag reports through [onSelect].
class AuraNavPill extends StatefulWidget {
  const AuraNavPill({
    super.key,
    required this.destinations,
    required this.active,
    required this.onSelect,
    this.onConfigTap,
    this.configSemanticsLabel = 'Configure workspaces',
    this.configBadgeLabel,
    this.configBuilder,
    this.badges = const <String, String>{},
    this.scrollEdgeEffect = AuraNavScrollEdgeEffect.soft,
    this.fluid = false,
  });

  /// One to five, with unique keys.
  final List<AuraNavDestination> destinations;

  /// The open workspace's key. Null or a key no destination has hides the selector.
  final String? active;

  /// The key of the destination tapped, or dropped on after a drag.
  final ValueChanged<String> onSelect;

  /// Non-null shows the settings circle.
  final VoidCallback? onConfigTap;

  /// The settings circle's spoken name.
  final String configSemanticsLabel;

  /// Non-null puts a dot on the settings circle and is read as its value.
  final String? configBadgeLabel;

  /// Wraps the settings circle's item.
  final Widget Function(BuildContext, Widget)? configBuilder;

  /// Destination key to an unread-status label: a mapped key shows a dot and reads the label.
  final Map<String, String> badges;

  final AuraNavScrollEdgeEffect scrollEdgeEffect;

  /// Hugs `count x 70` and centres, instead of filling the width.
  final bool fluid;

  @override
  State<AuraNavPill> createState() => _AuraNavPillState();
}

class _AuraNavPillState extends State<AuraNavPill> with TickerProviderStateMixin {
  // 0 at rest, 1 pressed: press-in jumps, release eases.
  late final AnimationController _barPress = AnimationController(vsync: this);
  late final AnimationController _satellitePress = AnimationController(vsync: this);
  // 0 at rest, 1 while dragged: the selector grows into a lens.
  late final AnimationController _lens = AnimationController(vsync: this);
  // The selector's slide from [_from] to the active slot, 0 to 1.
  late final AnimationController _slide = AnimationController(vsync: this, value: 1);
  late final Listenable _motion = Listenable.merge(<Listenable>[_barPress, _lens, _slide]);

  /// Where the slide starts, in logical slots (0 is the first destination).
  double _from = 0;

  /// Where the selector is while dragged, in logical slots; null when not dragged.
  double? _drag;

  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  int? _indexOf(AuraNavPill w) {
    final int i = w.destinations.indexWhere((AuraNavDestination d) => d.key == w.active);
    return i < 0 ? null : i;
  }

  bool _valid() {
    final int n = widget.destinations.length;
    assert(n >= 1 && n <= navMaxDestinations, 'a nav pill holds one to five destinations, not $n');
    final Set<String> keys = <String>{for (final AuraNavDestination d in widget.destinations) d.key};
    assert(keys.length == n, 'nav pill destination keys must be unique');
    return true;
  }

  @override
  void didUpdateWidget(AuraNavPill old) {
    super.didUpdateWidget(old);
    final int? was = _indexOf(old), now = _indexOf(widget);
    final bool sameCount = old.destinations.length == widget.destinations.length;
    if (was == now && sameCount) return;
    if (!sameCount) _drag = null;
    if (_drag != null) return; // The drag owns the selector; its release slides it home.
    if (was == null || now == null || !sameCount) {
      // Appearing or vanishing: no slide from a place it never was.
      _slide.value = 1;
      return;
    }
    _from = _shownAt(was.toDouble());
    _startSlide();
  }

  @override
  void dispose() {
    _barPress.dispose();
    _satellitePress.dispose();
    _lens.dispose();
    _slide.dispose();
    super.dispose();
  }

  /// Where the resting selector is shown now, sliding toward [target].
  double _shownAt(double target) =>
      lerpDouble(_from, target, context.aura.motion.decelerate.transform(_slide.value))!;

  void _startSlide() {
    if (_reduceMotion) {
      _slide.value = 1;
      return;
    }
    _slide
      ..duration = context.aura.motion.durMedium
      ..forward(from: 0);
  }

  void _tick() => unawaited(HapticFeedback.selectionClick());

  // Press-in is on the frame the touch lands; only the release eases (motion.md, asymmetry rule).
  void _pressIn(AnimationController press) {
    press.value = 1;
    _tick();
  }

  void _release(AnimationController press) {
    final affordance = context.aura.affordance;
    if (_reduceMotion) {
      press.value = 0;
    } else {
      press.animateTo(0, duration: affordance.durFast, curve: affordance.easeOut);
    }
  }

  void _lensTo(double target) {
    final motion = context.aura.motion;
    if (_reduceMotion) {
      _lens.value = target;
    } else {
      _lens.animateTo(target, duration: motion.durFast, curve: motion.easeOut);
    }
  }

  void _select(int index) => widget.onSelect(widget.destinations[index].key);

  /// The logical slot for a visual one (0 at the capsule's left).
  int _logical(int visual, {required bool rtl}) => rtl ? widget.destinations.length - 1 - visual : visual;

  double _dragAt(double x, NavPillGeometry g, {required bool rtl}) {
    final int n = widget.destinations.length;
    final double visual = navSelectorAt(x, slotWidth: g.slotWidth, count: n);
    return rtl ? n - 1 - visual : visual;
  }

  void _dragStart(DragStartDetails d, NavPillGeometry g, {required bool rtl}) {
    setState(() => _drag = _dragAt(d.localPosition.dx, g, rtl: rtl));
    _lensTo(1);
  }

  void _dragUpdate(DragUpdateDetails d, NavPillGeometry g, {required bool rtl}) {
    setState(() => _drag = _dragAt(d.localPosition.dx, g, rtl: rtl));
  }

  void _dragEnd({required bool commit}) {
    final double? at = _drag;
    if (at == null) return;
    final int landing = navSnap(at, count: widget.destinations.length);
    setState(() {
      _from = at;
      _drag = null;
    });
    _startSlide();
    _lensTo(0);
    if (commit && landing != _indexOf(widget)) {
      _tick();
      _select(landing);
    }
  }

  @override
  Widget build(BuildContext context) {
    assert(_valid());
    // Liquid glass only where the page is declared behind the bar; every other answer, the
    // opaque stand-ins included, is the bar below (nav-pill.md, Glass).
    if (AuraGlass.of(context) == AuraGlassForm.full) return _LiquidNavPill(pill: widget);
    final aura = context.aura;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final double safeBottom = MediaQuery.maybePaddingOf(context)?.bottom ?? 0;
    final NavGlassLook look = NavGlassLook.resolve(
      aura,
      reduceTransparency: AuraReduceTransparency.enabledOf(context),
      highContrast: MediaQuery.maybeHighContrastOf(context) ?? false,
    );
    final bool shownPressed = AuraShownState.maybeOf(context)?.pressed ?? false;

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        assert(constraints.hasBoundedWidth, 'a nav pill spans its parent: give it a bounded width');
        final double width = constraints.maxWidth;
        final NavPillGeometry g = resolveNavPillGeometry(
          maxWidth: width,
          destinationCount: widget.destinations.length,
          hasSatellite: widget.onConfigTap != null,
          fluid: widget.fluid,
        );
        final double capsuleLeft = g.capsuleLeft(rtl: rtl);
        final double rowInset = (navHeight - navBarExtent) / 2;

        return SizedBox(
          width: width,
          height: navDockHeight(safeBottom),
          child: Stack(
            clipBehavior: Clip.none,
            children: <Widget>[
              Positioned.fill(
                child: IgnorePointer(
                  child: AuraPart(
                    id: 'scroll-edge-backdrop',
                    child: _Scrim(effect: widget.scrollEdgeEffect),
                  ),
                ),
              ),
              Positioned(
                left: 0,
                right: 0,
                bottom: navBarBottom(safeBottom) + navHorizontalInset,
                height: navHeight,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: <Widget>[
                    Positioned(
                      left: capsuleLeft,
                      top: rowInset,
                      width: g.destinationWidth,
                      height: navBarExtent,
                      // The visible bar is what toasts rest above, not the dock's box (toast.md).
                      child: AuraToastObstruction(
                        child: ExcludeSemantics(
                          child: AnimatedBuilder(
                            animation: _motion,
                            builder: (BuildContext context, Widget? _) =>
                                _capsule(context, g, look, rtl: rtl, pressed: shownPressed),
                          ),
                        ),
                      ),
                    ),
                    if (widget.onConfigTap != null)
                      Positioned(
                        left: g.satelliteLeft(rtl: rtl),
                        top: rowInset,
                        width: navBarExtent,
                        height: navBarExtent,
                        child: _satellite(context, look, pressed: shownPressed),
                      ),
                    Positioned(
                      left: capsuleLeft,
                      top: 0,
                      width: g.destinationWidth,
                      height: navHeight,
                      child: _overlay(context, g, rtl: rtl),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  /// The capsule, the selector and the icons, in the capsule's own box (left to right).
  Widget _capsule(
    BuildContext context,
    NavPillGeometry g,
    NavGlassLook look, {
    required bool rtl,
    required bool pressed,
  }) {
    final aura = context.aura;
    final colors = aura.colors;
    final int n = widget.destinations.length;
    final int? active = _indexOf(widget);
    final double press = pressed ? 1 : _barPress.value;
    final double lens = _lens.value;
    final double? drag = _drag;

    // The selector's place in logical slots, then across the capsule.
    final double at = drag ?? _shownAt((active ?? 0).toDouble());
    final double visualAt = rtl ? n - 1 - at : at;
    final double inset = aura.spacing.s1;
    final Rect rest = Rect.fromCenter(
      center: Offset((visualAt + 0.5) * g.slotWidth, navBarExtent / 2),
      width: g.slotWidth - 2 * inset,
      height: navBarExtent - 2 * inset,
    );
    final Rect selector = Rect.fromLTRB(
      rest.left - _lensGrowX * lens,
      rest.top - _lensGrowY * lens,
      rest.right + _lensGrowX * lens,
      rest.bottom + _lensGrowY * lens,
    );
    // Hidden when nothing is open; a drag still shows the lens under the finger.
    final double selectorOpacity = active != null ? 1 : lens;
    final int? shownSelected = drag != null ? navSnap(drag, count: n) : active;

    final Color restInk = aura.brightness == Brightness.light ? colors.ink.tertiary : colors.ink.secondary;
    final Color selectedInk = colors.wayfinding.active;

    return Transform.scale(
      scale: 1 + (_pressScale - 1) * press,
      child: Stack(
        clipBehavior: Clip.none,
        children: <Widget>[
          Positioned.fill(
            child: AuraPart(
              id: 'destination-capsule',
              child: NavGlass(
                fill: look.capsule,
                blur: look.blur,
                rims: look.rims,
                outline: look.outline,
                shadow: BoxShadow.lerpList(look.resting, look.lifted, press)!,
              ),
            ),
          ),
          if (selectorOpacity > 0)
            Positioned.fromRect(
              rect: selector,
              child: Opacity(
                opacity: selectorOpacity,
                child: AuraPart(
                  id: 'selection-indicator',
                  child: NavGlass(fill: look.indicator, extraFill: look.indicatorExtra, rims: look.rims),
                ),
              ),
            ),
          for (int visual = 0; visual < n; visual++)
            _icon(
              context,
              g,
              visual: visual,
              index: _logical(visual, rtl: rtl),
              selected: _logical(visual, rtl: rtl) == shownSelected,
              magnify: 1 + (_dragMagnification - 1) * lens * math.max(0, 1 - (visual - visualAt).abs()),
              restInk: restInk,
              selectedInk: selectedInk,
            ),
        ],
      ),
    );
  }

  Widget _icon(
    BuildContext context,
    NavPillGeometry g, {
    required int visual,
    required int index,
    required bool selected,
    required double magnify,
    required Color restInk,
    required Color selectedInk,
  }) {
    final motion = context.aura.motion;
    final AuraNavDestination d = widget.destinations[index];
    return Positioned(
      left: visual * g.slotWidth + (g.slotWidth - navIcon) / 2,
      top: (navBarExtent - navIcon) / 2,
      width: navIcon,
      height: navIcon,
      child: Transform.scale(
        scale: magnify,
        child: Stack(
          clipBehavior: Clip.none,
          children: <Widget>[
            AuraPart(
              id: 'destination-icon',
              child: _Glyph(
                icon: d.icon,
                selected: selected,
                restInk: restInk,
                selectedInk: selectedInk,
                duration: _reduceMotion ? Duration.zero : motion.navTint,
                curve: motion.standard,
              ),
            ),
            if (widget.badges.containsKey(d.key)) const _BadgeDot(),
          ],
        ),
      ),
    );
  }

  /// The settings circle: glass, grid glyph and dot, with its own press, focus and semantics.
  Widget _satellite(BuildContext context, NavGlassLook look, {required bool pressed}) {
    final aura = context.aura;
    final VoidCallback onTap = widget.onConfigTap!;
    final Widget item = Semantics(
      container: true,
      button: true,
      label: widget.configSemanticsLabel,
      value: widget.configBadgeLabel,
      onTap: onTap,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        child: Listener(
          onPointerDown: (_) => _pressIn(_satellitePress),
          onPointerUp: (_) => _release(_satellitePress),
          onPointerCancel: (_) => _release(_satellitePress),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            excludeFromSemantics: true,
            onTap: onTap,
            child: AuraFocusable(
              onActivate: onTap,
              builder: (BuildContext context, bool focusVisible) => AuraFocusRing(
                visible: focusVisible,
                borderRadius: BorderRadius.circular(aura.radii.pill),
                child: ExcludeSemantics(
                  child: AnimatedBuilder(
                    animation: _satellitePress,
                    builder: (BuildContext context, Widget? _) {
                      final double press = pressed ? 1 : _satellitePress.value;
                      return Transform.scale(
                        scale: 1 + (_pressScale - 1) * press,
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: <Widget>[
                            Positioned.fill(
                              child: AuraPart(
                                id: 'config-satellite',
                                child: Stack(
                                  children: <Widget>[
                                    Positioned.fill(
                                      child: NavGlass(
                                        fill: look.capsule,
                                        blur: look.blur,
                                        rims: look.rims,
                                        outline: look.outline,
                                        glow: look.glow,
                                        glowStrength: press,
                                        shadow: BoxShadow.lerpList(look.resting, look.lifted, press)!,
                                      ),
                                    ),
                                    Center(
                                      child: AuraIcon(
                                        name: AuraIconName.grid,
                                        size: navSatelliteIcon,
                                        color: aura.colors.ink.tertiary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            if (widget.configBadgeLabel != null)
                              // Anchored to the 22 glyph box centred in the circle.
                              const Center(
                                child: SizedBox.square(
                                  dimension: navSatelliteIcon,
                                  child: Stack(clipBehavior: Clip.none, children: <Widget>[_BadgeDot()]),
                                ),
                              ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return widget.configBuilder?.call(context, item) ?? item;
  }

  /// The transparent layer over the capsule: one spoken, focusable button per slot, and the bar's
  /// taps, press and drag.
  Widget _overlay(BuildContext context, NavPillGeometry g, {required bool rtl}) {
    final aura = context.aura;
    final int n = widget.destinations.length;
    final int? active = _indexOf(widget);
    final double inset = aura.spacing.s1;
    final bool draggable = n > 1;

    return MouseRegion(
      cursor: SystemMouseCursors.click,
      child: Listener(
        onPointerDown: (_) => _pressIn(_barPress),
        onPointerUp: (_) => _release(_barPress),
        onPointerCancel: (_) => _release(_barPress),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          excludeFromSemantics: true,
          onTapUp: (TapUpDetails d) => _select(
            _logical(
              navSlotAt(d.localPosition.dx, slotWidth: g.slotWidth, count: n),
              rtl: rtl,
            ),
          ),
          // One destination has no selector to drag.
          onHorizontalDragStart: draggable ? (DragStartDetails d) => _dragStart(d, g, rtl: rtl) : null,
          onHorizontalDragUpdate: draggable ? (DragUpdateDetails d) => _dragUpdate(d, g, rtl: rtl) : null,
          onHorizontalDragEnd: draggable ? (_) => _dragEnd(commit: true) : null,
          onHorizontalDragCancel: draggable ? () => _dragEnd(commit: false) : null,
          child: Stack(
            children: <Widget>[
              for (int visual = 0; visual < n; visual++)
                Positioned(
                  left: visual * g.slotWidth,
                  top: 0,
                  width: g.slotWidth,
                  height: navHeight,
                  child: _slot(
                    context,
                    _logical(visual, rtl: rtl),
                    active: active,
                    focusSize: Size(g.slotWidth - 2 * inset, navBarExtent - 2 * inset),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _slot(BuildContext context, int index, {required int? active, required Size focusSize}) {
    final aura = context.aura;
    final AuraNavDestination d = widget.destinations[index];
    final Widget item = AuraPart.around(
      id: 'semantics-hit-overlay',
      child: Semantics(
        container: true,
        button: true,
        selected: index == active,
        label: d.label,
        value: widget.badges[d.key],
        onTap: () => _select(index),
        child: AuraFocusable(
          onActivate: () => _select(index),
          builder: (BuildContext context, bool focusVisible) => Center(
            // The ring goes round the selector's resting shape in this slot.
            child: AuraFocusRing(
              visible: focusVisible,
              borderRadius: BorderRadius.circular(aura.radii.pill),
              child: SizedBox.fromSize(size: focusSize),
            ),
          ),
        ),
      ),
    );
    return SizedBox.expand(child: d.builder?.call(context, item) ?? item);
  }
}

/// A destination's glyph: the outline at rest, the filled glyph when selected, cross-faded on
/// `navTint`.
class _Glyph extends StatelessWidget {
  const _Glyph({
    required this.icon,
    required this.selected,
    required this.restInk,
    required this.selectedInk,
    required this.duration,
    required this.curve,
  });

  final AuraIconName icon;
  final bool selected;
  final Color restInk;
  final Color selectedInk;
  final Duration duration;
  final Curve curve;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween<double>(end: selected ? 1 : 0),
    duration: duration,
    curve: curve,
    builder: (BuildContext context, double t, Widget? _) => Stack(
      children: <Widget>[
        if (t < 1)
          Opacity(
            opacity: 1 - t,
            child: AuraIcon(name: icon, size: navIcon, color: restInk),
          ),
        if (t > 0)
          Opacity(
            opacity: t,
            child: AuraIcon(name: icon, size: navIcon, color: selectedInk, filled: true),
          ),
      ],
    ),
  );
}

/// The quiet unread dot at the glyph box's top-end corner, ringed in paper (nav-pill.md, States:
/// Badge). Mirrors in right to left.
class _BadgeDot extends StatelessWidget {
  const _BadgeDot();

  @override
  Widget build(BuildContext context) {
    final colors = context.aura.colors;
    return PositionedDirectional(
      top: -_badgeOutset,
      end: -_badgeOutset,
      width: navBadgeDot,
      height: navBadgeDot,
      child: AuraPart(
        id: 'badge-dot',
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: colors.negative.color,
            shape: BoxShape.circle,
            border: Border.all(
              color: colors.surfaces.paper,
              width: _badgeRing,
              strokeAlign: BorderSide.strokeAlignOutside,
            ),
          ),
        ),
      ),
    );
  }
}

/// The scroll-edge backdrop over the whole dock region (nav-pill.md, Scroll-edge effect).
class _Scrim extends StatelessWidget {
  const _Scrim({required this.effect});

  final AuraNavScrollEdgeEffect effect;

  @override
  Widget build(BuildContext context) {
    final colors = context.aura.colors;
    final Color paper = colors.surfaces.paper;
    final Color held = paper.withValues(alpha: paper.a * _scrimPaperOpacity);
    return DecoratedBox(
      decoration: switch (effect) {
        AuraNavScrollEdgeEffect.soft => BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.bottomCenter,
            end: Alignment.topCenter,
            colors: <Color>[held, held, paper.withValues(alpha: 0)],
            stops: const <double>[0, _scrimOpaqueStop, 1],
          ),
        ),
        AuraNavScrollEdgeEffect.hard => BoxDecoration(
          color: paper,
          border: Border(
            top: BorderSide(color: colors.ink.quaternary, width: _hardEdgeWidth),
          ),
        ),
      },
      child: const SizedBox.expand(),
    );
  }
}
