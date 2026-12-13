part of 'nav_pill.dart';

// The bar in liquid glass (nav-pill.md, Glass), drawn when the page is declared behind it. The
// capsule is a lens track whose rail is a pane and whose marker is the lens; the satellite is a
// pressed pane; the fade lies over the page in the backdrop, so the glass bends the two. The
// geometry and the numbers below are those of the glass study the owner approved.

/// The marker's width to its height where the slots leave it less than that: a little wider than
/// tall (nav-pill.md, Glass: `selection-indicator`).
const double _markerAspect = 1.2;

/// How much of the flat fade lies under the glass (nav-pill.md, Glass: `scroll-edge-backdrop`).
const double _glassFadeShare = 0.5;

/// How much of the ink's colour the marker keeps at rest, in light and in dark, and how much of
/// the glass's light and shadow (nav-pill.md, Glass: at rest it is glass with the tint above).
const double _markerRestTintLight = 0.1;
const double _markerRestTintDark = 0.2;
const double _markerRestLight = 0.45;

/// The soft light of glass that lands, as a share of the primitive's: over strong colour all of
/// it is a glare.
const double _landLight = 0.7;

/// Where the capsule is drawn among the glass it joins: over the satellite when it was the last in
/// hand, under it otherwise. The satellite's press keeps the primitive's layer, 1, between the two
/// (nav-pill.md, Glass: Joining).
const int _capsuleOver = 2;
const int _capsuleUnder = 0;

/// The marker's size and its place in each slot, for a capsule [width] wide with [count] slots,
/// two or more, and [gap] (`s1`) round it (nav-pill.md, Glass: `selection-indicator`).
///
/// It is its share of the capsule when that is wider than [_markerAspect] x its height; otherwise
/// that wide, short of the icons next to it by half an icon and [gap], and never less than its
/// share. The first and the last marker stand [gap] from the capsule's ends, so their round ends
/// are concentric with the capsule's, and the icons stand evenly between them. [slotInset] is
/// negative where the marker is wider than its slot.
({double width, double height, double slotInset}) _markerFit(double width, int count, double gap) {
  final double room = width - 2 * gap;
  final double height = navBarExtent - 2 * gap;
  final double clear = (room - (count - 1) * (navIcon / 2 + gap)) / ((count + 1) / 2);
  final double marker = math.max(room / count, math.min(height * _markerAspect, clear));
  final double share = (room - marker) / (count - 1);
  return (width: marker, height: height, slotInset: (share - marker) / 2);
}

class _LiquidNavPill extends StatefulWidget {
  const _LiquidNavPill({required this.pill});

  final AuraNavPill pill;

  @override
  State<_LiquidNavPill> createState() => _LiquidNavPillState();
}

class _LiquidNavPillState extends State<_LiquidNavPill> {
  /// The capsule was the last glass in hand rather than the satellite: it is drawn over it, so
  /// the marker open on the first slot passes over the satellite, and the grown satellite over the
  /// capsule's end otherwise.
  bool _capsuleInHand = false;

  AuraNavPill get _pill => widget.pill;

  void _take({required bool capsule}) {
    if (capsule != _capsuleInHand && mounted) setState(() => _capsuleInHand = capsule);
  }

  void _select(int index) => _pill.onSelect(_pill.destinations[index].key);

  void _tick() => unawaited(HapticFeedback.selectionClick());

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final double safeBottom = MediaQuery.maybePaddingOf(context)?.bottom ?? 0;
    final bool shownFocused = AuraShownState.maybeOf(context)?.focused ?? false;
    final AuraNavScrollEdgeEffect effect = _pill.scrollEdgeEffect;
    final Color paper = colors.surfaces.paper;
    final Color line = colors.ink.quaternary;

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        assert(constraints.hasBoundedWidth, 'a nav pill spans its parent: give it a bounded width');
        final double width = constraints.maxWidth;
        final int n = _pill.destinations.length;
        final NavPillGeometry g = resolveNavPillGeometry(
          maxWidth: width,
          destinationCount: n,
          hasSatellite: _pill.onConfigTap != null,
          fluid: _pill.fluid,
        );
        final double rowInset = (navHeight - navBarExtent) / 2;
        final Widget capsule = Positioned(
          key: const ValueKey<String>('capsule'),
          left: g.capsuleLeft(rtl: rtl),
          top: 0,
          width: g.destinationWidth,
          height: navHeight,
          child: n == 1 ? _single(context, g) : _track(context, g, rtl: rtl, shownFocused: shownFocused),
        );
        final Widget? satellite = _pill.onConfigTap == null
            ? null
            : Positioned(
                key: const ValueKey<String>('satellite'),
                left: g.satelliteLeft(rtl: rtl),
                top: rowInset,
                width: navBarExtent,
                height: navBarExtent,
                child: _satellite(context, rtl: rtl, shownFocused: shownFocused),
              );

        return SizedBox(
          width: width,
          height: navDockHeight(safeBottom),
          child: AuraPart.around(
            id: 'scroll-edge-backdrop',
            // The fade lies over the page in what the glass reads, and is painted on screen.
            // What it paints takes no pointer: a tap on the fade reaches the page.
            builder: (BuildContext context, bool drawn, Widget child) => AuraGlassBackdrop.over(
              token: Object.hash(effect, paper, line, drawn),
              painter: (Canvas canvas, Size size) {
                if (drawn) _paintGlassFade(canvas, size, effect, paper: paper, line: line);
              },
              child: child,
            ),
            child: Stack(
              clipBehavior: Clip.none,
              children: <Widget>[
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: navBarBottom(safeBottom) + navHorizontalInset,
                  height: navHeight,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: <Widget>[
                      if (satellite != null && _capsuleInHand) satellite,
                      capsule,
                      if (satellite != null && !_capsuleInHand) satellite,
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  /// Two to five destinations: the capsule is a lens track, in a box the height of the hit row.
  Widget _track(BuildContext context, NavPillGeometry g, {required bool rtl, required bool shownFocused}) {
    final aura = context.aura;
    final colors = aura.colors;
    final List<AuraNavDestination> destinations = _pill.destinations;
    final Map<String, String> badges = _pill.badges;
    final int n = destinations.length;
    final int active = destinations.indexWhere((AuraNavDestination d) => d.key == _pill.active);
    final double gap = aura.spacing.s1;
    final bool dark = aura.brightness == Brightness.dark;
    final Color restInk = dark ? colors.ink.secondary : colors.ink.tertiary;
    final Color activeInk = colors.wayfinding.active;
    final Color dot = colors.negative.color;
    final Color paper = colors.surfaces.paper;
    final marker = _markerFit(g.destinationWidth, n, gap);
    // The track's own geometry, for the boxes the gallery measures and the slots read aloud.
    final AuraLensTrackGeometry track = AuraLensTrackGeometry(
      width: g.destinationWidth,
      count: n,
      inset: gap,
      edge: gap - marker.slotInset,
      slotInset: marker.slotInset,
      trackHeight: navBarExtent,
      frameHeight: navHeight,
      trackRadius: navBarExtent / 2,
      thumbRadius: navBarExtent / 2,
      rtl: rtl,
    );

    void paintDestination(Canvas canvas, AuraLensTrackGeometry geometry, int index, AuraLensLayer layer) {
      final AuraNavDestination d = destinations[index];
      final Offset centre = geometry.slotRect(index).center;
      // Outline beneath the lens; filled in the active ink wherever the lens covers it.
      final bool on = layer == AuraLensLayer.selected;
      _paintGlyph(canvas, d.icon, centre, navIcon, on ? activeInk : restInk, filled: on, rtl: rtl);
      if (badges.containsKey(d.key)) {
        _paintBadge(canvas, centre + Offset((rtl ? -1 : 1) * navIcon / 2, -navIcon / 2), dot, paper);
      }
    }

    final double top = track.trackTop;
    Rect iconBox(int index) => Rect.fromCenter(
      center: track.slotRect(index).center.translate(0, top),
      width: navIcon,
      height: navIcon,
    );

    // Visual slots, left to right: where a press chooses each destination, between the icons.
    final List<int> order = <int>[for (int v = 0; v < n; v++) rtl ? n - 1 - v : v];
    double boundary(int v) => v <= 0
        ? 0
        : v >= n
        ? g.destinationWidth
        : track.edge + v * track.share;

    return Stack(
      clipBehavior: Clip.none,
      children: <Widget>[
        // The track draws every piece in one picture: these boxes say where each one is, for the
        // gallery's measures and for toasts, which rest above the capsule.
        Positioned(
          left: 0,
          right: 0,
          top: top,
          height: navBarExtent,
          child: const AuraToastObstruction(
            child: AuraPart(id: 'destination-capsule', child: SizedBox.expand()),
          ),
        ),
        if (active >= 0)
          Positioned.fromRect(
            rect: track.segment(active).translate(0, top),
            child: const AuraPart(id: 'selection-indicator', child: SizedBox.expand()),
          ),
        for (final int index in order)
          Positioned.fromRect(
            rect: iconBox(index),
            child: Stack(
              clipBehavior: Clip.none,
              children: <Widget>[
                const AuraPart(id: 'destination-icon', child: SizedBox.expand()),
                if (badges.containsKey(destinations[index].key))
                  const PositionedDirectional(
                    top: -_badgeOutset,
                    end: -_badgeOutset,
                    width: navBadgeDot,
                    height: navBadgeDot,
                    child: AuraPart(id: 'badge-dot', child: SizedBox.expand()),
                  ),
              ],
            ),
          ),
        Positioned.fill(
          // Each destination is read aloud once, from the slots below (nav-pill.md, Accessibility:
          // child glass semantics are excluded).
          child: ExcludeSemantics(
            child: MouseRegion(
              cursor: SystemMouseCursors.click,
              child: AuraLensTrack(
                count: n,
                selected: active,
                onSelect: _select,
                labels: <String>[for (final AuraNavDestination d in destinations) d.label],
                paintOption: paintDestination,
                look: AuraLensTrackLook(
                  surface: paper,
                  track: colors.surfaces.surface2,
                  // The marker is a little of the ink's colour on the glass.
                  thumb: colors.ink.primary,
                  line: colors.hairlines.line,
                  lineWidth: 0,
                  focus: colors.wayfinding.focus,
                  contentKey: Object.hash(
                    Object.hashAll(<Object>[for (final AuraNavDestination d in destinations) d.icon]),
                    Object.hashAll(<bool>[
                      for (final AuraNavDestination d in destinations) badges.containsKey(d.key),
                    ]),
                    restInk,
                    activeInk,
                    dot,
                    paper,
                    rtl,
                  ),
                ),
                inset: gap,
                edge: track.edge,
                slotInset: marker.slotInset,
                trackHeight: navBarExtent,
                frameHeight: navHeight,
                trackRadius: navBarExtent / 2,
                thumbRadius: navBarExtent / 2,
                glassTrack: true,
                restFrost: dark ? _markerRestTintDark : _markerRestTintLight,
                restStrength: _markerRestLight,
                landLight: _landLight,
                swellWidth: 2 * _lensGrowX / marker.width,
                swellHeight: 2 * _lensGrowY / marker.height,
                // Pressed, the capsule swells and the open marker stands off it by one gap all
                // round; through the marker the capsule's edge turns in at its wall.
                swell: true,
                bendTrack: true,
                layer: _capsuleInHand ? _capsuleOver : _capsuleUnder,
                onOpen: () => _take(capsule: true),
              ),
            ),
          ),
        ),
        for (int v = 0; v < n; v++)
          Positioned(
            left: boundary(v),
            top: 0,
            width: boundary(v + 1) - boundary(v),
            height: navHeight,
            child: _slot(context, order[v], active: active),
          ),
        // The gallery holds the bar focused: the ring the track draws round itself under the keys.
        Positioned(
          left: 0,
          right: 0,
          top: top,
          height: navBarExtent,
          child: AuraFocusRing(
            visible: shownFocused,
            borderRadius: BorderRadius.circular(aura.radii.pill),
            child: const SizedBox.expand(),
          ),
        ),
      ],
    );
  }

  /// One destination read aloud. It takes no pointer: the track under it does, unless nothing is
  /// open, when the track has no marker to press and the slot takes the tap itself.
  Widget _slot(BuildContext context, int index, {required int active}) {
    final AuraNavDestination d = _pill.destinations[index];
    final Widget item = AuraPart.around(
      id: 'semantics-hit-overlay',
      child: Semantics(
        container: true,
        button: true,
        selected: index == active,
        label: d.label,
        value: _pill.badges[d.key],
        onTap: () => _select(index),
        child: active < 0
            ? GestureDetector(
                behavior: HitTestBehavior.opaque,
                excludeFromSemantics: true,
                onTapDown: (_) => _tick(),
                onTap: () => _select(index),
                child: const SizedBox.expand(),
              )
            : const SizedBox.expand(),
      ),
    );
    return SizedBox.expand(child: d.builder?.call(context, item) ?? item);
  }

  /// One destination: a still pane with its icon, and no marker to press or drag (nav-pill.md,
  /// Glass: One destination).
  Widget _single(BuildContext context, NavPillGeometry g) {
    final aura = context.aura;
    final colors = aura.colors;
    final AuraNavDestination d = _pill.destinations.single;
    final bool selected = d.key == _pill.active;
    final Color restInk = aura.brightness == Brightness.dark ? colors.ink.secondary : colors.ink.tertiary;
    final double rowInset = (navHeight - navBarExtent) / 2;
    void select() => _select(0);

    final Widget item = AuraPart.around(
      id: 'semantics-hit-overlay',
      child: Semantics(
        container: true,
        button: true,
        selected: selected,
        label: d.label,
        value: _pill.badges[d.key],
        onTap: select,
        child: AuraFocusable(
          onActivate: select,
          builder: (BuildContext context, bool focusVisible) => MouseRegion(
            cursor: SystemMouseCursors.click,
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              excludeFromSemantics: true,
              onTapDown: (_) => _tick(),
              onTap: select,
              child: Center(
                // The capsule is the focus stop: the ring goes round it.
                child: AuraFocusRing(
                  visible: focusVisible,
                  borderRadius: BorderRadius.circular(aura.radii.pill),
                  child: SizedBox(width: g.destinationWidth, height: navBarExtent),
                ),
              ),
            ),
          ),
        ),
      ),
    );

    return Stack(
      clipBehavior: Clip.none,
      children: <Widget>[
        Positioned(
          left: 0,
          right: 0,
          top: rowInset,
          height: navBarExtent,
          child: AuraToastObstruction(
            child: AuraPart.around(
              id: 'destination-capsule',
              child: AuraGlassPane(
                radius: navBarExtent / 2,
                tint: colors.surfaces.surface2,
                surface: colors.surfaces.paper,
                child: Center(
                  child: SizedBox.square(
                    dimension: navIcon,
                    child: Stack(
                      clipBehavior: Clip.none,
                      children: <Widget>[
                        AuraPart(
                          id: 'destination-icon',
                          child: AuraIcon(
                            name: d.icon,
                            size: navIcon,
                            color: selected ? colors.wayfinding.active : restInk,
                            filled: selected,
                          ),
                        ),
                        if (_pill.badges.containsKey(d.key)) const _BadgeDot(),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        Positioned.fill(child: SizedBox.expand(child: d.builder?.call(context, item) ?? item)),
      ],
    );
  }

  /// The settings circle: a pane that opens under a press, grows until it is as tall as the open
  /// marker, and is pulled a little after a finger that drags away (nav-pill.md, Glass).
  Widget _satellite(BuildContext context, {required bool rtl, required bool shownFocused}) {
    final aura = context.aura;
    final colors = aura.colors;
    final Color ink = colors.ink.tertiary;
    final Color dot = colors.negative.color;
    final Color paper = colors.surfaces.paper;
    final bool badge = _pill.configBadgeLabel != null;
    final Widget item = Semantics(
      container: true,
      value: _pill.configBadgeLabel,
      child: Listener(
        onPointerDown: (_) {
          _take(capsule: false);
          _tick();
        },
        child: AuraFocusRing(
          visible: shownFocused,
          borderRadius: BorderRadius.circular(aura.radii.pill),
          child: Stack(
            clipBehavior: Clip.none,
            children: <Widget>[
              Positioned.fill(
                child: AuraPart.around(
                  id: 'config-satellite',
                  child: AuraGlassPane(
                    radius: navBarExtent / 2,
                    tint: colors.surfaces.surface2,
                    surface: paper,
                    press: AuraGlassPress(
                      onTap: _pill.onConfigTap,
                      semanticLabel: _pill.configSemanticsLabel,
                      grow: _lensGrowY - aura.spacing.s1,
                      landLight: _landLight,
                      contentKey: Object.hash(ink, dot, paper, rtl, badge),
                      paintContent: (Canvas canvas, Size size) {
                        final Offset centre = size.center(Offset.zero);
                        _paintGlyph(canvas, AuraIconName.grid, centre, navSatelliteIcon, ink, rtl: rtl);
                        if (badge) {
                          final double half = navSatelliteIcon / 2;
                          _paintBadge(canvas, centre + Offset(rtl ? -half : half, -half), dot, paper);
                        }
                      },
                    ),
                  ),
                ),
              ),
              if (badge)
                // Where the painted dot is, for the gallery: on the 22 glyph box's top-end corner.
                const Center(
                  child: SizedBox.square(
                    dimension: navSatelliteIcon,
                    child: Stack(
                      clipBehavior: Clip.none,
                      children: <Widget>[
                        PositionedDirectional(
                          top: -_badgeOutset,
                          end: -_badgeOutset,
                          width: navBadgeDot,
                          height: navBadgeDot,
                          child: AuraPart(id: 'badge-dot', child: SizedBox.expand()),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
    return _pill.configBuilder?.call(context, item) ?? item;
  }
}

/// The scroll edge under the glass (nav-pill.md, Glass: `scroll-edge-backdrop`): half of the soft
/// fade, or the hard edge unchanged.
void _paintGlassFade(
  Canvas canvas,
  Size size,
  AuraNavScrollEdgeEffect effect, {
  required Color paper,
  required Color line,
}) {
  final Rect dock = Offset.zero & size;
  switch (effect) {
    case AuraNavScrollEdgeEffect.soft:
      final Color held = paper.withValues(alpha: paper.a * _scrimPaperOpacity * _glassFadeShare);
      canvas.drawRect(
        dock,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.bottomCenter,
            end: Alignment.topCenter,
            colors: <Color>[held, held, paper.withValues(alpha: 0)],
            stops: const <double>[0, _scrimOpaqueStop, 1],
          ).createShader(dock),
      );
    case AuraNavScrollEdgeEffect.hard:
      canvas
        ..drawRect(dock, Paint()..color = paper)
        ..drawRect(Rect.fromLTWH(0, 0, size.width, _hardEdgeWidth), Paint()..color = line);
  }
}

/// The badge dot, ringed in [ring], centred on [centre] (nav-pill.md, States: Badge).
void _paintBadge(Canvas canvas, Offset centre, Color dot, Color ring) {
  canvas
    ..drawCircle(centre, navBadgeDot / 2 + _badgeRing, Paint()..color = ring)
    ..drawCircle(centre, navBadgeDot / 2, Paint()..color = dot);
}

/// The grid every glyph is drawn on (iconography.md, Canvas / viewBox).
const double _glyphGrid = 24;

final Map<void Function(Path path), Path> _tracedGlyphs = <void Function(Path path), Path>{};

/// Paints [name] as [AuraIcon] draws it, in a [size] box centred on [centre]. Glass reads pictures,
/// so what it bends is painted rather than built.
void _paintGlyph(
  Canvas canvas,
  AuraIconName name,
  Offset centre,
  double size,
  Color color, {
  bool filled = false,
  required bool rtl,
}) {
  final AuraIconGlyph glyph = auraIconGlyphs[name]!;
  canvas.save();
  canvas.translate(centre.dx, centre.dy);
  if (glyph.mirrors && rtl) canvas.scale(-1, 1);
  switch (glyph) {
    case AuraFontGlyph(:final IconData outline, :final IconData? solid, :final double degrees):
      if (degrees != 0) canvas.rotate(degrees * math.pi / 180);
      final IconData data = filled && solid != null ? solid : outline;
      // The font's em square is the glyph grid, as in [AuraIcon].
      final TextPainter painter = TextPainter(
        text: TextSpan(
          text: String.fromCharCode(data.codePoint),
          style: TextStyle(
            inherit: false,
            color: color,
            fontSize: size,
            fontFamily: data.fontFamily,
            package: data.fontPackage,
            height: 1,
            leadingDistribution: TextLeadingDistribution.even,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      painter.paint(canvas, Offset(-painter.width / 2, -painter.height / 2));
      painter.dispose();
    case AuraPathGlyph(:final void Function(Path) trace):
      final Path path = _tracedGlyphs.putIfAbsent(trace, () {
        final Path path = Path();
        trace(path);
        return path;
      });
      canvas
        ..translate(-size / 2, -size / 2)
        ..scale(size / _glyphGrid)
        ..drawPath(path, Paint()..color = color);
  }
  canvas.restore();
}
