import 'dart:math' as math;
import 'dart:ui' show PointerDeviceKind;

import 'package:aura/aura.dart';
// ignore: implementation_imports
import 'package:aura/src/components/nav_pill/nav_pill_geometry.dart';
import 'package:flutter/widgets.dart';

import 'glass_nav_pill.dart';

/// A study, not part of package:aura: the liquid glass nav pill on a phone's screen.
///
/// Glass shows what is behind it, and what is behind this bar scrolls. So the stage is a screen
/// of content that can be dragged or wheeled: pictures in flat colour with fine lines, which a
/// lens can be seen to bend, and rows of words, which it must not make hard to read. The bar
/// floats over it at the bottom. The content is painted, so the glass can be given the same
/// picture, moved as far as the screen has scrolled.
class GlassNavStage extends StatefulWidget {
  const GlassNavStage({
    super.key,
    this.motion,
    this.screen = const Size(360, 720),
    this.fade = 0.5,
    this.count = 5,
    this.timeScale = 1,
  });

  /// How the glass moves; the theme's glass springs unless given.
  final AuraLensMotion? motion;

  /// The phone's screen the stage draws: its own size, whatever the view's.
  final Size screen;

  /// How much of the spec's fade of page colour lies under the bar: 0 none, 1 the spec's. Half
  /// is the owner's pick for the glass bar.
  final double fade;

  /// Five workspaces and the settings circle, or three workspaces alone.
  final int count;
  final double timeScale;

  @override
  State<GlassNavStage> createState() => _GlassNavStageState();
}

const List<AuraNavDestination> _workspaces = <AuraNavDestination>[
  AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
  AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
  AuraNavDestination(key: 'savings', icon: AuraIconName.retire, label: 'Savings'),
  AuraNavDestination(key: 'time', icon: AuraIconName.clock, label: 'Time'),
  AuraNavDestination(key: 'team', icon: AuraIconName.team, label: 'Team'),
];

class _GlassNavStageState extends State<GlassNavStage> {
  final ScrollController _scroll = ScrollController();
  String _active = 'home';
  _Feed? _feed;
  bool _opened = false;

  @override
  void dispose() {
    _scroll.dispose();
    _feed?.dispose();
    super.dispose();
  }

  /// The screen opens with the content moving a little way up under the bar, once.
  void _open(bool reduced) {
    if (_opened) return;
    _opened = true;
    if (reduced) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scroll.hasClients) return;
      _scroll.animateTo(
        math.min(150, _scroll.position.maxScrollExtent),
        duration: Duration(milliseconds: (1400 / widget.timeScale).round()),
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData theme = context.aura;
    // Still when the page asks for it, and when the system does.
    final bool reduced =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        View.of(context).platformDispatcher.accessibilityFeatures.disableAnimations;
    final List<AuraNavDestination> destinations = widget.count >= 5
        ? _workspaces
        : _workspaces.sublist(0, widget.count);
    final String active = destinations.any((AuraNavDestination d) => d.key == _active)
        ? _active
        : destinations.first.key;

    return Builder(
      builder: (BuildContext context) {
        final Size screen = widget.screen;
        final Object feedKey = Object.hash(theme, screen.width, MediaQuery.textScalerOf(context));
        if (_feed?.key != feedKey) {
          _feed?.dispose();
          _feed = _Feed(theme, screen.width, MediaQuery.textScalerOf(context), feedKey);
        }
        final _Feed feed = _feed!;
        _open(reduced);

        final Widget over = Stack(
          children: <Widget>[
            // What takes the drag and the wheel: as tall as the content, and clear. The content
            // itself is the backdrop's picture.
            Positioned.fill(
              child: ScrollConfiguration(
                behavior: const _DragToScroll(),
                child: SingleChildScrollView(
                  controller: _scroll,
                  physics: const BouncingScrollPhysics(),
                  child: SizedBox(width: screen.width, height: feed.height + navDockHeight(0)),
                ),
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: GlassNavPill(
                destinations: destinations,
                active: active,
                onSelect: (String key) => setState(() => _active = key),
                onConfigTap: widget.count >= 5 ? () {} : null,
                badges: widget.count >= 5
                    ? const <String, String>{'pay': 'New payslip'}
                    : const <String, String>{},
                motion: widget.motion,
                timeScale: widget.timeScale,
              ),
            ),
          ],
        );

        return SizedBox.fromSize(
          size: screen,
          child: ClipRect(
            child: AnimatedBuilder(
              animation: _scroll,
              child: over,
              builder: (BuildContext context, Widget? child) {
                final double offset = _scroll.hasClients ? _scroll.offset : 0;
                return AuraGlassBackdrop(
                  token: Object.hash(feedKey, offset, widget.fade, screen.height),
                  painter: (Canvas canvas, Size size) {
                    feed.paint(canvas, size, offset);
                    if (widget.fade > 0) _paintFade(canvas, size, theme.colors.surfaces.paper, widget.fade);
                  },
                  child: child!,
                );
              },
            ),
          ),
        );
      },
    );
  }
}

/// The glass bar where a scene's bar stands (`lib/src/scene.dart`, `ScenePage.bar`): on a real
/// screen, built of components, in place of the nav pill as it ships.
///
/// Glass cannot see the screen, and a scene is widgets, with no painter to hand it. So the scene
/// takes a picture of its page and declares it behind its bar ([AuraGlassBackdrop.picture]); this
/// lays the fade over it ([AuraGlassBackdrop.over]) and the glass bends the two. The bar is as
/// tall as the nav pill's dock and shows the same workspaces as its specimen, so only the
/// material changes when one is put in place of the other.
class GlassNavInScene extends StatefulWidget {
  const GlassNavInScene({super.key, this.motion, this.count = 5, this.fade = 0.5, this.timeScale = 1});

  /// How the glass moves; the theme's glass springs unless given.
  final AuraLensMotion? motion;

  /// Five workspaces and the settings circle, or fewer workspaces alone.
  final int count;

  /// As [GlassNavStage.fade].
  final double fade;
  final double timeScale;

  @override
  State<GlassNavInScene> createState() => _GlassNavInSceneState();
}

class _GlassNavInSceneState extends State<GlassNavInScene> {
  // The nav pill specimen's own (`lib/specimens/nav_pill.dart`).
  static const List<AuraNavDestination> _shipped = <AuraNavDestination>[
    AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
    AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
    AuraNavDestination(key: 'savings', icon: AuraIconName.retire, label: 'Savings'),
    AuraNavDestination(key: 'time', icon: AuraIconName.clock, label: 'Time'),
    AuraNavDestination(key: 'team', icon: AuraIconName.team, label: 'Team'),
  ];

  String _active = 'home';

  @override
  Widget build(BuildContext context) {
    final AuraThemeData theme = context.aura;
    final Color paper = theme.colors.surfaces.paper;
    final int count = widget.count.clamp(1, _shipped.length);
    final List<AuraNavDestination> destinations = _shipped.sublist(0, count);
    final String active = destinations.any((AuraNavDestination d) => d.key == _active)
        ? _active
        : destinations.first.key;
    return SizedBox(
      height: navDockHeight(0),
      // What glass reads: the page as it stands behind the dock, and the fade over it. The page
      // is on screen already: only the fade is painted.
      child: AuraGlassBackdrop.over(
        token: Object.hash(theme, widget.fade),
        painter: (Canvas canvas, Size size) {
          if (widget.fade > 0) _paintFade(canvas, size, paper, widget.fade);
        },
        child: Align(
          alignment: Alignment.bottomCenter,
          child: GlassNavPill(
            destinations: destinations,
            active: active,
            onSelect: (String key) => setState(() => _active = key),
            onConfigTap: count >= 5 ? () {} : null,
            badges: count >= 5 ? const <String, String>{'pay': 'New payslip'} : const <String, String>{},
            motion: widget.motion,
            timeScale: widget.timeScale,
          ),
        ),
      ),
    );
  }
}

/// The spec's soft scroll edge (nav-pill.md): the page's colour over the whole dock, 96 % of it
/// from the bottom to three tenths of the way up, gone at the top.
void _paintFade(Canvas canvas, Size size, Color paper, double amount) {
  final Rect dock = Rect.fromLTWH(0, size.height - navDockHeight(0), size.width, navDockHeight(0));
  canvas.drawRect(
    dock,
    Paint()
      ..shader = LinearGradient(
        begin: Alignment.bottomCenter,
        end: Alignment.topCenter,
        colors: <Color>[
          paper.withValues(alpha: 0.96 * amount),
          paper.withValues(alpha: 0.96 * amount),
          paper.withValues(alpha: 0),
        ],
        stops: const <double>[0, 0.3, 1],
      ).createShader(dock),
  );
}

/// A mouse drags the screen as a finger does: the stage is a phone's.
class _DragToScroll extends ScrollBehavior {
  const _DragToScroll();

  @override
  Set<PointerDeviceKind> get dragDevices => PointerDeviceKind.values.toSet();

  @override
  Widget buildScrollbar(BuildContext context, Widget child, ScrollableDetails details) => child;

  @override
  Widget buildOverscrollIndicator(BuildContext context, Widget child, ScrollableDetails details) => child;
}

/// The screen's content, laid out once for a theme and a width, and painted at any scroll
/// offset. Only what is inside the canvas's clip is painted, so the glass's small pictures are
/// cheap to take on every frame of a scroll.
class _Feed {
  _Feed(AuraThemeData theme, this.width, TextScaler scaler, this.key) {
    final colors = theme.colors;
    final bool dark = theme.brightness == Brightness.dark;
    _ground = colors.surfaces.paper;
    _line = colors.hairlines.line;
    _ink = (dark ? AuraRamp.coolNeutral100 : AuraRamp.coolNeutral950).withValues(alpha: dark ? 0.55 : 0.5);
    _cardRadius = theme.radii.xl;
    const double side = 20;
    double y = 56;

    TextPainter text(String words, TextStyle style) => TextPainter(
      text: TextSpan(text: words, style: style),
      textDirection: TextDirection.ltr,
      textScaler: scaler,
      maxLines: 1,
      ellipsis: '…',
    )..layout(maxWidth: width - 2 * side - 56);

    final TextPainter title = text('This week', theme.typography.headline(color: colors.ink.primary));
    _words.add((painter: title, at: Offset(side, y)));
    y += title.height + 20;

    const List<List<(String, String)>> days = <List<(String, String)>>[
      <(String, String)>[
        ('Morning shift', 'Monday, 8:00 to 4:00'),
        ('Team lunch', 'Wednesday, 12:30'),
        ('Payslip ready', 'Thursday'),
      ],
      <(String, String)>[
        ('Fire drill', 'Friday, 10:00'),
        ('Site visit', 'Next Tuesday'),
        ('First aid course', 'Next Thursday, 9:00'),
      ],
      <(String, String)>[
        ('Late shift', 'Next Friday, 2:00 to 10:00'),
        ('Time off', 'Two days approved'),
        ('Review', 'In three weeks'),
      ],
      <(String, String)>[
        ('New starter', 'Joins the team on Monday'),
        ('Stock count', 'End of the month'),
        ('Team day', 'Save the date'),
      ],
    ];
    const List<List<Color>> posters = <List<Color>>[
      <Color>[AuraRamp.blue400, AuraRamp.amber400, AuraRamp.red400],
      <Color>[AuraRamp.green400, AuraRamp.blue400, AuraRamp.amber400],
      <Color>[AuraRamp.amber400, AuraRamp.red400, AuraRamp.green400],
      <Color>[AuraRamp.red400, AuraRamp.green400, AuraRamp.blue400],
    ];
    for (int d = 0; d < days.length; d++) {
      _posters.add((box: Rect.fromLTWH(side, y, width - 2 * side, 188), colours: posters[d], turn: d));
      y += 188 + 12;
      for (int r = 0; r < days[d].length; r++) {
        const double row = 68;
        final TextPainter name = text(days[d][r].$1, theme.typography.bodyStrong(color: colors.ink.primary));
        final TextPainter when = text(days[d][r].$2, theme.typography.bodySmall(color: colors.ink.secondary));
        final double top = y + (row - name.height - when.height - 2) / 2;
        _dots.add((at: Offset(side + 20, y + row / 2), colour: posters[d][(r + 1) % 3]));
        _words.add((painter: name, at: Offset(side + 56, top)));
        _words.add((painter: when, at: Offset(side + 56, top + name.height + 2)));
        if (r < days[d].length - 1) {
          _rules.add(Rect.fromLTWH(side + 56, y + row - 0.5, width - 2 * side - 56, 1));
        }
        y += row;
      }
      y += 20;
    }
    height = y;
  }

  final double width;
  final Object key;
  late final double height;
  late final Color _ground;
  late final Color _line;
  late final Color _ink;
  late final double _cardRadius;
  final List<({TextPainter painter, Offset at})> _words = <({TextPainter painter, Offset at})>[];
  final List<({Rect box, List<Color> colours, int turn})> _posters =
      <({Rect box, List<Color> colours, int turn})>[];
  final List<({Offset at, Color colour})> _dots = <({Offset at, Color colour})>[];
  final List<Rect> _rules = <Rect>[];

  void dispose() {
    for (final ({TextPainter painter, Offset at}) w in _words) {
      w.painter.dispose();
    }
  }

  void paint(Canvas canvas, Size size, double offset) {
    canvas.drawRect(Offset.zero & size, Paint()..color = _ground);
    // What the canvas can show, in the content's own coordinates.
    final Rect seen = canvas.getLocalClipBounds().intersect(Offset.zero & size).shift(Offset(0, offset));
    if (seen.isEmpty) return;
    canvas.save();
    canvas.translate(0, -offset);
    for (final ({Rect box, List<Color> colours, int turn}) p in _posters) {
      if (p.box.overlaps(seen)) _paintPoster(canvas, p.box, p.colours, p.turn);
    }
    for (final ({Offset at, Color colour}) d in _dots) {
      if (Rect.fromCircle(center: d.at, radius: 20).overlaps(seen)) {
        canvas.drawCircle(d.at, 20, Paint()..color = d.colour);
      }
    }
    for (final Rect r in _rules) {
      if (r.overlaps(seen)) canvas.drawRect(r, Paint()..color = _line);
    }
    for (final ({TextPainter painter, Offset at}) w in _words) {
      if ((w.at & w.painter.size).overlaps(seen)) w.painter.paint(canvas, w.at);
    }
    canvas.restore();
  }

  /// A picture in flat colour: a ground, two discs and fine leaning lines. Its shapes are shares
  /// of its box, turned from one picture to the next so no two are alike.
  void _paintPoster(Canvas canvas, Rect box, List<Color> colours, int turn) {
    canvas.save();
    canvas.clipRRect(RRect.fromRectAndRadius(box, Radius.circular(_cardRadius)));
    canvas.drawRect(box, Paint()..color = colours[0]);
    final double w = box.width;
    final double h = box.height;
    final bool flip = turn.isOdd;
    Offset at(double x, double y) => box.topLeft + Offset(w * (flip ? 1 - x : x), h * y);
    canvas.drawCircle(at(0.26, 0.62), h * 0.46, Paint()..color = colours[1]);
    canvas.drawCircle(at(0.74, 0.3), h * 0.3, Paint()..color = colours[2]);
    canvas.drawCircle(at(0.56, 0.84), h * 0.16, Paint()..color = colours[0]);
    final Paint line = Paint()
      ..color = _ink
      ..strokeWidth = 1.5;
    for (double x = 14; x < w - 8; x += 14) {
      final double lean = 9 * math.sin((x + turn * 40) / 60);
      canvas.drawLine(box.topLeft + Offset(x, h * 0.18), box.topLeft + Offset(x + lean, h * 0.82), line);
    }
    canvas.restore();
  }
}
