import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// Marks cut from card: a week of bars, a line with its forecast, a donut, the lift ladder, a
/// card with holes, a callout and the card colours. Bars and donut slices lift when tapped.
final Specimen specimen = Specimen(
  id: 'paper',
  variants: const <String>['bars', 'line', 'donut', 'lift', 'cut-out', 'callout', 'cards'],
  captions: const <String, String>{
    'bars': 'Tap a bar and it stands above the rest.',
    'line': 'Lines and dashes are strips of card.',
    'donut': 'Tap a slice and it lifts off the ring.',
    'lift': 'The higher a sheet sits, the longer its shadow.',
    'cut-out': 'Holes show the card behind.',
    'callout': 'A note on a chart, cut from dark card.',
    'cards': 'The card colours stay the same at night.',
  },
  // Back to front: every sheet throws its shadow, catches its rim of light at night, then lays
  // its card over both.
  parts: const <SpecimenPart>[
    (id: 'shadow', label: 'Shadow'),
    (id: 'rim', label: 'Night rim'),
    (id: 'face', label: 'Sheet'),
  ],
  measures: <SpecimenMeasure>[
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'face',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.xs,
      token: 'radius.xs',
      variants: const <String>['bars', 'cards'],
    ),
    SpecimenMeasure.corner(
      id: 'corner-small',
      label: 'Corner',
      part: 'face',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.sm,
      token: 'radius.sm',
      variants: const <String>['lift', 'callout'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => switch (args.variant) {
    'line' => const _Line(),
    'donut' => const _Donut(),
    'lift' => const _Ladder(),
    'cut-out' => const _CutOut(),
    'callout' => const _Callout(text: 'Up 12% on last week'),
    'cards' => const _Cards(),
    _ => const _Bars(),
  },
);

// The drawings' own sizes. They are the scene, not the system: a chart is as big as its page
// makes it.
const double _barsHeight = 144;
const Size _lineSize = Size(288, 144);
const double _lineWidth = 3;
const double _gridWidth = 2;
const double _dotRadius = 6;
const double _dash = 9;
const double _dashGap = 6;
const double _donutOuter = 84;
const double _donutInner = 54;
const Size _cutOutSize = Size(192, 140);
const double _holeRadius = 10;
const double _chipRadius = 6;

/// Clear: the face of a strip's lift drawn apart from its card, and the colour each lift piece
/// leaves out.
const Color _clear = Color(0x00000000);

/// A week of steps, one bar a day; the sixth day has no record. Bare figures read the same in
/// either reading direction.
const List<double?> _week = <double?>[6210, 8045, 4532, 9118, 7004, null, 3560];
const List<String> _weekLabels = <String>['6,210', '8,045', '4,532', '9,118', '7,004', '', '3,560'];
const double _weekMax = 10000;

/// Five shares of one whole, in series order.
const List<double> _shares = <double>[34, 26, 18, 13, 9];

/// A line of six readings and the forecast of two more, as shares of the plot's height.
const List<double> _readings = <double>[0.28, 0.44, 0.36, 0.58, 0.5, 0.7];
const List<double> _forecast = <double>[0.76, 0.86];

// ---------------------------------------------------------------------------------------------
// Bars

class _Bars extends StatefulWidget {
  const _Bars();

  @override
  State<_Bars> createState() => _BarsState();
}

class _BarsState extends State<_Bars> with SingleTickerProviderStateMixin {
  late final _Selection _selection = _Selection(this, _week.length);

  @override
  void dispose() {
    _selection.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraPaperLift lift = aura.shadows.paper.lift;
    final double inactive = aura.shadows.paper.inactive;
    final double barWidth = aura.spacing.s6;
    final double gap = aura.spacing.s3;
    final BorderRadius corners = BorderRadius.circular(aura.radii.xs);
    final Color series = aura.colors.charts.emphasis.primary;
    final Color track = aura.colors.surfaces.surface2;
    // An empty day: the series mixed into the card by `emptyShade`, barely lifted.
    final Color empty = Color.lerp(
      aura.colors.surfaces.surface,
      series,
      aura.colors.charts.paper.emptyShade,
    )!;
    final TextStyle text = aura.typography.labelSmall;
    final double calloutHeight =
        MediaQuery.textScalerOf(context).scale(text.fontSize!) * text.height! + 2 * aura.spacing.s1;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;

    return AnimatedBuilder(
      animation: _selection,
      builder: (BuildContext context, Widget? _) {
        double heightOf(int i) => _week[i] == null ? aura.spacing.s3 : _barsHeight * _week[i]! / _weekMax;
        return Padding(
          padding: EdgeInsets.only(top: calloutHeight + aura.spacing.s2),
          child: Stack(
            clipBehavior: Clip.none,
            children: <Widget>[
              Row(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.end,
                spacing: gap,
                children: <Widget>[
                  for (int i = 0; i < _week.length; i++)
                    _tappable(
                      onTap: _week[i] == null ? null : () => _choose(i),
                      child: SizedBox(
                        width: barWidth,
                        height: _barsHeight,
                        child: Stack(
                          alignment: Alignment.bottomCenter,
                          children: <Widget>[
                            Positioned.fill(
                              child: AuraPaperSheet(color: track, k: lift.printed, borderRadius: corners),
                            ),
                            SizedBox(
                              width: barWidth,
                              height: heightOf(i),
                              child: AuraPaperSheet(
                                color: _week[i] == null ? empty : series,
                                k: _week[i] == null
                                    ? lift.printed
                                    : lerpDouble(lift.datum, lift.selected, _selection.lift(i))!,
                                opacity: lerpDouble(1, inactive, _selection.shade(i))!,
                                borderRadius: corners,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
              for (int i = 0; i < _week.length; i++)
                if (_selection.lift(i) > 0)
                  PositionedDirectional(
                    start: i * (barWidth + gap) + barWidth / 2,
                    bottom: heightOf(i) + aura.spacing.s2,
                    child: FractionalTranslation(
                      translation: Offset(rtl ? 0.5 : -0.5, 0),
                      child: _Callout(text: _weekLabels[i], appear: _selection.lift(i)),
                    ),
                  ),
            ],
          ),
        );
      },
    );
  }

  void _choose(int i) => _selection.choose(_selection.chosen == i ? null : i, context);
}

// ---------------------------------------------------------------------------------------------
// Donut

class _Donut extends StatefulWidget {
  const _Donut();

  @override
  State<_Donut> createState() => _DonutState();
}

class _DonutState extends State<_Donut> with SingleTickerProviderStateMixin {
  late final _Selection _selection = _Selection(this, _shares.length);

  static const double _start = -math.pi / 2;
  static final double _total = _shares.fold(0, (double a, double b) => a + b);

  @override
  void dispose() {
    _selection.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraPaperGeometry paper = aura.shadows.paper;
    final List<Color> series = aura.colors.charts.categorical.values;
    final EdgeInsets reach = paper.reach(paper.lift.selected);
    final double side = 2 * _donutOuter + reach.right + reach.left;
    final Offset center = Offset(_donutOuter + reach.left, _donutOuter + reach.top);
    // The seam between slices: the same width all the way round at the ring's middle.
    final double seam = aura.spacing.s1 / ((_donutInner + _donutOuter) / 2);

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapUp: (TapUpDetails details) => _tap(details.localPosition - center),
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        child: AnimatedBuilder(
          animation: _selection,
          builder: (BuildContext context, Widget? _) {
            double from = _start;
            final List<_Mark> slices = <_Mark>[];
            for (int i = 0; i < _shares.length; i++) {
              final double sweep = _shares[i] / _total * 2 * math.pi;
              slices.add(
                _SheetMark(
                  auraPaperArc(
                    center,
                    _donutInner,
                    _donutOuter,
                    from + seam / 2,
                    sweep - seam,
                    aura.radii.xs,
                  ),
                  series[i],
                  lerpDouble(paper.lift.datum, paper.lift.selected, _selection.lift(i))!,
                  opacity: lerpDouble(1, paper.inactive, _selection.shade(i))!,
                ),
              );
              from += sweep;
            }
            final int? chosen = _selection.chosen;
            return Stack(
              children: <Widget>[
                _Scene(size: Size(side, side), marks: slices),
                if (chosen != null)
                  Positioned.fromRect(
                    rect: Rect.fromCircle(center: center, radius: _donutInner),
                    child: Center(
                      child: Text(
                        '${_shares[chosen].round()}%',
                        style: aura.typography.figure(
                          color: aura.colors.ink.primary.withValues(alpha: _selection.lift(chosen)),
                        ),
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }

  void _tap(Offset from) {
    final double distance = from.distance;
    if (distance < _donutInner || distance > _donutOuter) {
      _selection.choose(null, context);
      return;
    }
    final double turn = ((from.direction - _start) % (2 * math.pi)) / (2 * math.pi) * _total;
    double sum = 0;
    for (int i = 0; i < _shares.length; i++) {
      sum += _shares[i];
      if (turn < sum) {
        _selection.choose(_selection.chosen == i ? null : i, context);
        return;
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Line

class _Line extends StatelessWidget {
  const _Line();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraPaperLift lift = aura.shadows.paper.lift;
    final Color series = aura.colors.charts.emphasis.primary;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final EdgeInsets reach = aura.shadows.paper.reach(lift.chip);
    // Room for the dot and its shadow on every side.
    final Rect plot = Rect.fromLTRB(
      _dotRadius + reach.left,
      _dotRadius + reach.top,
      _lineSize.width - _dotRadius - reach.right,
      _lineSize.height - _dotRadius - reach.bottom,
    );
    final int steps = _readings.length + _forecast.length - 1;
    // Time runs with the reading direction.
    Offset point(int i, double value) {
      final double x = plot.width * i / steps;
      return Offset(rtl ? plot.right - x : plot.left + x, plot.bottom - plot.height * value);
    }

    final Path grid = Path();
    for (int row = 0; row < 4; row++) {
      final double y = plot.top + plot.height * row / 3;
      grid
        ..moveTo(plot.left, y)
        ..lineTo(plot.right, y);
    }
    final List<Offset> seen = <Offset>[for (int i = 0; i < _readings.length; i++) point(i, _readings[i])];
    final List<Offset> ahead = <Offset>[
      seen.last,
      for (int i = 0; i < _forecast.length; i++) point(_readings.length + i, _forecast[i]),
    ];

    return _Scene(
      size: _lineSize,
      marks: <_Mark>[
        _StripMark(grid, aura.colors.hairlines.line, _gridWidth, lift.printed),
        _DashMark(_smooth(ahead), series, _lineWidth, _dash, _dashGap, lift.strip),
        _StripMark(_smooth(seen), series, _lineWidth, lift.strip),
        _SheetMark(
          Path()..addOval(Rect.fromCircle(center: seen.last, radius: _dotRadius)),
          series,
          lift.chip,
        ),
      ],
    );
  }

  /// A curve through [points] that leaves and meets each one level.
  static Path _smooth(List<Offset> points) {
    final Path path = Path()..moveTo(points.first.dx, points.first.dy);
    for (int i = 1; i < points.length; i++) {
      final Offset a = points[i - 1], b = points[i];
      final double mid = (a.dx + b.dx) / 2;
      path.cubicTo(mid, a.dy, mid, b.dy, b.dx, b.dy);
    }
    return path;
  }
}

// ---------------------------------------------------------------------------------------------
// Lift ladder, cut-out, callout, cards

class _Ladder extends StatelessWidget {
  const _Ladder();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraPaperLift lift = aura.shadows.paper.lift;
    final List<double> ladder = <double>[
      lift.printed,
      lift.sleeve,
      lift.strip,
      lift.datum,
      lift.chip,
      lift.card,
      lift.selected,
    ];
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: aura.spacing.s5,
      children: <Widget>[
        for (final double k in ladder)
          SizedBox.square(
            dimension: aura.spacing.s8,
            child: AuraPaperSheet(
              color: aura.colors.paperCards.kraft,
              k: k,
              borderRadius: BorderRadius.circular(aura.radii.sm),
            ),
          ),
      ],
    );
  }
}

class _CutOut extends StatelessWidget {
  const _CutOut();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraPaperLift lift = aura.shadows.paper.lift;
    final AuraPaperCardsColors cards = aura.colors.paperCards;
    final double inset = aura.spacing.s1;
    // The card in front, with eight holes; the sheet behind shows through the ones over it.
    final Rect front = Rect.fromLTWH(inset, inset, 160, 104);
    final Rect back = Rect.fromLTWH(inset + 56, inset + 32, 124, 96);
    final Path holed = auraPaperRRect(front, aura.radii.md);
    final List<Offset> holes = <Offset>[
      for (int row = 0; row < 2; row++)
        for (int column = 0; column < 4; column++)
          front.topLeft + Offset(28 + column * 34.0, 34 + row * 36.0),
    ];
    for (final Offset hole in holes) {
      holed.addOval(Rect.fromCircle(center: hole, radius: _holeRadius));
    }
    return _Scene(
      size: _cutOutSize,
      marks: <_Mark>[
        _SheetMark(auraPaperRRect(back, aura.radii.md), cards.pale, lift.datum),
        _SheetMark(holed, cards.accent, lift.card),
        // A shape in a hole is its own sheet, laid back on.
        _SheetMark(
          Path()..addOval(Rect.fromCircle(center: holes[4], radius: _chipRadius)),
          cards.white,
          lift.chip,
        ),
      ],
    );
  }
}

/// A callout: a slip of dark card with a value on it. [appear] runs from nothing to landed.
class _Callout extends StatelessWidget {
  const _Callout({required this.text, this.appear = 1});

  final String text;
  final double appear;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return AuraPaperSheet(
      color: aura.colors.paperCards.ink,
      k: aura.shadows.paper.lift.card * appear,
      opacity: appear,
      borderRadius: BorderRadius.circular(aura.radii.sm),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.s3, vertical: aura.spacing.s1),
        child: Text(
          text,
          style: aura.typography.labelSmall(
            color: aura.colors.onInverse.inkPrimary.withValues(alpha: appear),
          ),
        ),
      ),
    );
  }
}

class _Cards extends StatelessWidget {
  const _Cards();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double gap = aura.spacing.s3;
    Widget card(PaperCardRole role) => SizedBox.square(
      dimension: aura.spacing.s7,
      child: AuraPaperSheet(
        color: role.resolve(aura.colors.paperCards),
        k: aura.shadows.paper.lift.chip,
        borderRadius: BorderRadius.circular(aura.radii.xs),
      ),
    );
    const List<PaperCardRole> roles = PaperCardRole.values;
    return Column(
      mainAxisSize: MainAxisSize.min,
      spacing: gap,
      children: <Widget>[
        for (int row = 0; row < 2; row++)
          Row(
            mainAxisSize: MainAxisSize.min,
            spacing: gap,
            children: <Widget>[for (int i = row * 6; i < row * 6 + 6; i++) card(roles[i])],
          ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Pieces

Widget _tappable({required VoidCallback? onTap, required Widget child}) => GestureDetector(
  behavior: HitTestBehavior.opaque,
  onTap: onTap,
  child: MouseRegion(cursor: onTap == null ? MouseCursor.defer : SystemMouseCursors.click, child: child),
);

/// Which datum is chosen, and how far each has come toward its look: its lift (0 resting, 1
/// standing highest) and its shade (0 whole, 1 at the inactive opacity). A new choice starts
/// from wherever the last one had got to.
class _Selection extends ChangeNotifier {
  _Selection(TickerProvider vsync, int count)
    : _from = List<(double, double)>.filled(count, (0, 0)),
      _to = List<(double, double)>.filled(count, (0, 0)) {
    _clock = AnimationController(vsync: vsync)..addListener(notifyListeners);
  }

  late final AnimationController _clock;
  Curve _curve = Curves.linear;
  final List<(double, double)> _from, _to;
  int? chosen;

  double get _t => _curve.transform(_clock.value);

  double lift(int i) => lerpDouble(_from[i].$1, _to[i].$1, _t)!;
  double shade(int i) => lerpDouble(_from[i].$2, _to[i].$2, _t)!;

  void choose(int? index, BuildContext context) {
    for (int i = 0; i < _from.length; i++) {
      _from[i] = (lift(i), shade(i));
      _to[i] = (i == index ? 1 : 0, index != null && i != index ? 1 : 0);
    }
    chosen = index;
    final AuraMotion motion = context.aura.motion;
    _curve = motion.standard;
    if (MediaQuery.disableAnimationsOf(context)) {
      _clock.value = 1;
    } else {
      _clock
        ..duration = motion.durMedium
        ..forward(from: 0);
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }
}

/// A drawing of several marks. Each mark is three pieces in paint order, as a sheet's are (its
/// shadow, its night rim, its card), so the gallery can pull them apart.
class _Scene extends StatelessWidget {
  const _Scene({required this.size, required this.marks});

  final Size size;
  final List<_Mark> marks;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraChartsPaperColors colors = aura.colors.charts.paper;
    // Each lift piece is the whole lift drawn with the other piece's colour clear.
    final AuraChartsPaperColors shadowOnly = AuraChartsPaperColors(
      shadow: colors.shadow,
      rim: _clear,
      emptyShade: colors.emptyShade,
    );
    final AuraChartsPaperColors rimOnly = AuraChartsPaperColors(
      shadow: _clear,
      rim: colors.rim,
      emptyShade: colors.emptyShade,
    );
    Widget piece(String id, _Mark mark, AuraChartsPaperColors colors, {required bool face}) =>
        Positioned.fill(
          child: AuraPart(
            id: id,
            child: CustomPaint(painter: _MarkPainter(mark, aura.shadows.paper, colors, face: face)),
          ),
        );
    return SizedBox.fromSize(
      size: size,
      child: Stack(
        children: <Widget>[
          for (final _Mark mark in marks) ...<Widget>[
            piece('shadow', mark, shadowOnly, face: false),
            piece('rim', mark, rimOnly, face: false),
            piece('face', mark, colors, face: true),
          ],
        ],
      ),
    );
  }
}

class _MarkPainter extends CustomPainter {
  const _MarkPainter(this.mark, this.geometry, this.colors, {required this.face});

  final _Mark mark;
  final AuraPaperGeometry geometry;
  final AuraChartsPaperColors colors;
  final bool face;

  @override
  void paint(Canvas canvas, Size size) => mark.paint(
    AuraPaperPainter(canvas, geometry: geometry, colors: colors),
    face: face,
  );

  // Marks are rebuilt only when what they draw changes.
  @override
  bool shouldRepaint(_MarkPainter old) => true;
}

/// One mark of a drawing, drawn as its lift (`face: false`) or its card (`face: true`).
sealed class _Mark {
  const _Mark();

  void paint(AuraPaperPainter paper, {required bool face});
}

class _SheetMark extends _Mark {
  const _SheetMark(this.path, this.color, this.k, {this.opacity = 1});

  final Path path;
  final Color color;
  final double k;
  final double opacity;

  @override
  void paint(AuraPaperPainter paper, {required bool face}) =>
      face ? paper.sheet(path, color, 0, opacity: opacity) : paper.liftOf(path, k, opacity: opacity);
}

class _StripMark extends _Mark {
  const _StripMark(this.path, this.color, this.width, this.k);

  final Path path;
  final Color color;
  final double width;
  final double k;

  @override
  void paint(AuraPaperPainter paper, {required bool face}) =>
      paper.strip(path, face ? color : _clear, width, face ? 0 : k);
}

class _DashMark extends _Mark {
  const _DashMark(this.path, this.color, this.width, this.dash, this.gap, this.k);

  final Path path;
  final Color color;
  final double width;
  final double dash;
  final double gap;
  final double k;

  @override
  void paint(AuraPaperPainter paper, {required bool face}) =>
      auraPaperDashes(paper, path, face ? color : _clear, width, dash, gap, face ? 0 : k);
}
