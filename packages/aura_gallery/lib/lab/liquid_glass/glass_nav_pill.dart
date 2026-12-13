import 'dart:math' as math;

import 'package:aura/aura.dart';
// ignore: implementation_imports
import 'package:aura/src/components/nav_pill/nav_pill_geometry.dart';
import 'package:flutter/widgets.dart';

import 'icon_paint.dart';

/// How far the marker grows past its place while it is pressed or dragged, on each side
/// (nav-pill.md, Selection-indicator recipe: 16 across, 10 up and down).
const double _growX = 16;
const double _growY = 10;

/// The marker's width to its height where the icons leave it less: a little wider than tall.
const double _markerAspect = 1.2;

/// A study, not part of package:aura: the nav pill in liquid glass, built on the package's glass
/// primitive ([AuraLensTrack], and [AuraGlassPane] with [AuraGlassPress]).
///
/// The bar keeps [AuraNavPill]'s destinations, sizes and layout (nav-pill.md), but for the
/// marker, which the spec makes its slot less s1 a side: on a narrow screen that is taller than
/// it is wide. Here it is wider than tall and sits evenly in the bar's ends. What else changes is
/// the material. The capsule and the settings circle are panes of glass that bend what scrolls
/// beneath them at their rims, and the marker of the open workspace is a lens: it glides from
/// icon to icon, magnifies the ones it passes, and can be dragged. An icon is drawn filled, in
/// the active colour, wherever the lens covers it. The settings circle is a pressed pane: it opens
/// the same way under a press and is pulled after a pointer that drags away.
///
/// The glass reads the [AuraGlassBackdrop] the bar is in. The fade of page colour the spec puts
/// under the bar is the page's to paint into that backdrop, or to leave out: it covers most of
/// what the glass would bend.
///
/// Left for later: a focus stop on every slot (the track has one stop and arrow keys), the
/// opaque forms for people who turn see-through effects off, and part names.
class GlassNavPill extends StatelessWidget {
  const GlassNavPill({
    super.key,
    required this.destinations,
    required this.active,
    required this.onSelect,
    this.onConfigTap,
    this.configSemanticsLabel = 'Configure workspaces',
    this.badges = const <String, String>{},
    this.motion,
    this.timeScale = 1,
  });

  final List<AuraNavDestination> destinations;
  final String? active;
  final ValueChanged<String> onSelect;

  /// Draws the settings circle at the start when given.
  final VoidCallback? onConfigTap;
  final String configSemanticsLabel;

  /// Destination key to what is new there: a key in the map shows a dot.
  final Map<String, String> badges;

  /// How the glass moves; the theme's glass springs unless given.
  final AuraLensMotion? motion;
  final double timeScale;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final bool dark = aura.brightness == Brightness.dark;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final Color rest = dark ? colors.ink.secondary : colors.ink.tertiary;
    final Color activeInk = colors.wayfinding.active;
    final Color dot = colors.negative.color;
    final Color paper = colors.surfaces.paper;
    final Color tint = colors.surfaces.surface2;
    final bool satellite = onConfigTap != null;

    void paintDestination(Canvas canvas, AuraLensTrackGeometry geometry, int index, AuraLensLayer layer) {
      final AuraNavDestination destination = destinations[index];
      final Offset centre = geometry.slotRect(index).center;
      final bool on = layer == AuraLensLayer.selected;
      paintAuraIcon(canvas, destination.icon, centre, navIcon, on ? activeInk : rest, filled: on, rtl: rtl);
      if (badges.containsKey(destination.key)) {
        // On the icon box's top end corner, with a ring of the page's colour round it.
        final Offset at = centre + Offset((rtl ? -1 : 1) * navIcon / 2, -navIcon / 2);
        canvas.drawCircle(at, navBadgeDot / 2 + 1, Paint()..color = paper);
        canvas.drawCircle(at, navBadgeDot / 2, Paint()..color = dot);
      }
    }

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final NavPillGeometry g = resolveNavPillGeometry(
          maxWidth: constraints.maxWidth,
          destinationCount: destinations.length,
          hasSatellite: satellite,
          fluid: false,
        );
        // The marker is a capsule the same distance from the bar's top, its bottom and, on the
        // first and the last slot, its end: there its round end and the bar's are two arcs about
        // one centre. It is wider than it is tall. Where the icons stand too close for that it
        // is wider than its share of the bar, short of the icons next to it, and the icons stand
        // evenly between the two end places.
        final int count = destinations.length;
        final double gap = aura.spacing.s1;
        final double room = g.destinationWidth - 2 * gap;
        final double markerHeight = navBarExtent - 2 * gap;
        final double clear = (room - (count - 1) * (navIcon / 2 + gap)) / ((count + 1) / 2);
        final double markerWidth = count < 2
            ? room
            : math.max(room / count, math.min(markerHeight * _markerAspect, clear));
        final double share = count < 2 ? room : (room - markerWidth) / (count - 1);
        final double slotInset = (share - markerWidth) / 2;
        return SizedBox(
          height: navBarRegion,
          child: Center(
            child: _InHand(
              // The glass in hand is drawn over the other. The circle, grown or pulled, passes
              // over the bar's end; the bar's marker, open on the first icon, passes over the
              // circle and the join between them. The circle stands before the bar, so the row
              // is written back to front for one and front to back for the other.
              builder: (BuildContext context, bool bar, ValueChanged<bool> take) => Row(
                mainAxisSize: MainAxisSize.min,
                textDirection: rtl == bar ? TextDirection.rtl : TextDirection.ltr,
                children: _drawnLast(bar, <Widget>[
                  SizedBox(
                    key: const ValueKey<String>('bar'),
                    width: g.destinationWidth,
                    child: AuraLensTrack(
                      onOpen: () => take(true),
                      layer: bar ? 2 : 0,
                      count: destinations.length,
                      selected: destinations.indexWhere((AuraNavDestination d) => d.key == active),
                      onSelect: (int index) => onSelect(destinations[index].key),
                      labels: <String>[for (final AuraNavDestination d in destinations) d.label],
                      paintOption: paintDestination,
                      look: AuraLensTrackLook(
                        surface: paper,
                        track: tint,
                        // The marker is a tint of the ink on the glass: a little of it at rest.
                        thumb: colors.ink.primary,
                        line: colors.hairlines.line,
                        lineWidth: 0,
                        focus: colors.ink.primary,
                        contentKey: Object.hash(
                          Object.hashAll(<Object>[for (final AuraNavDestination d in destinations) d.icon]),
                          Object.hashAll(badges.keys),
                          rest,
                          activeInk,
                          dot,
                          paper,
                          rtl,
                        ),
                      ),
                      inset: gap,
                      edge: gap - slotInset,
                      slotInset: slotInset,
                      trackHeight: navBarExtent,
                      frameHeight: navHeight,
                      trackRadius: navBarExtent / 2,
                      thumbRadius: navBarExtent / 2,
                      semanticLabel: 'Workspaces',
                      motion: motion,
                      glassTrack: true,
                      restFrost: dark ? 0.2 : 0.1,
                      restStrength: 0.45,
                      landLight: 0.7,
                      swellWidth: 2 * _growX / markerWidth,
                      swellHeight: 2 * _growY / markerHeight,
                      // Pressed, the bar grows a little and the lens stands off it by the same
                      // margin above, below and past an end: the ends grow by what keeps the two
                      // concentric. Through the lens the bar's edge turns in at the wall.
                      swell: true,
                      bendTrack: true,
                      timeScale: timeScale,
                    ),
                  ),
                  if (satellite) ...<Widget>[
                    const SizedBox(width: navSatelliteGap),
                    // The settings circle is a button of the same glass. Pressed, it opens as the
                    // marker does and grows as tall as the marker grows.
                    SizedBox.square(
                      key: const ValueKey<String>('circle'),
                      dimension: navBarExtent,
                      child: Listener(
                        onPointerDown: (PointerDownEvent _) => take(false),
                        child: AuraGlassPane(
                          radius: navBarExtent / 2,
                          tint: tint,
                          surface: paper,
                          press: AuraGlassPress(
                            onTap: onConfigTap!,
                            semanticLabel: configSemanticsLabel,
                            focus: colors.ink.primary,
                            grow: _growY - gap,
                            motion: motion,
                            landLight: 0.7,
                            timeScale: timeScale,
                            contentKey: Object.hash(colors.ink.tertiary, rtl),
                            paintContent: (Canvas canvas, Size size) => paintAuraIcon(
                              canvas,
                              AuraIconName.grid,
                              size.center(Offset.zero),
                              navSatelliteIcon,
                              colors.ink.tertiary,
                              rtl: rtl,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ]),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// A row's children with the bar last when it is the one to draw over the rest.
List<Widget> _drawnLast(bool bar, List<Widget> backToFront) =>
    bar ? backToFront.reversed.toList() : backToFront;

/// Remembers which of the bar's two pieces of glass was last in hand, the bar or the circle.
class _InHand extends StatefulWidget {
  const _InHand({required this.builder});

  final Widget Function(BuildContext context, bool bar, ValueChanged<bool> take) builder;

  @override
  State<_InHand> createState() => _InHandState();
}

class _InHandState extends State<_InHand> {
  bool _bar = false;

  void _take(bool bar) {
    if (bar != _bar && mounted) setState(() => _bar = bar);
  }

  @override
  Widget build(BuildContext context) => widget.builder(context, _bar, _take);
}
