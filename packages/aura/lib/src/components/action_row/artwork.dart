// The Ribbon card's art slot: paper-cut scenes drawn with AuraPaperPainter, or the fallback disc
// (action-row.md, Variants: Artwork; Artwork reference).
import 'dart:typed_data';

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../paper/paper.dart';
import 'action_row.dart';
import 'shared.dart';

/// The side of the design box every scene path is written in (action-row.md, Artwork reference).
const double _designBox = 40;

/// Every scene the art slot draws: the caller's six, and the three the lifecycle puts there.
enum ActionRowScene { calendar, chart, check, clock, delivery, document, error, expense, working }

/// The scene for one of the caller's [AuraActionRowArt] values.
ActionRowScene actionRowSceneOf(AuraActionRowArt art) => switch (art) {
  AuraActionRowArt.calendar => ActionRowScene.calendar,
  AuraActionRowArt.chart => ActionRowScene.chart,
  AuraActionRowArt.clock => ActionRowScene.clock,
  AuraActionRowArt.document => ActionRowScene.document,
  AuraActionRowArt.delivery => ActionRowScene.delivery,
  AuraActionRowArt.expense => ActionRowScene.expense,
};

/// The 40 art slot: [scene], or with none a circle in `surfaces.surface2` holding [icon] (20,
/// `ink.secondary`). A new scene or icon cross-fades. Decorative, and never mirrored.
class ActionRowArtwork extends StatelessWidget {
  const ActionRowArtwork({super.key, required this.scene, required this.icon});

  final ActionRowScene? scene;
  final AuraIconName icon;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double side = aura.spacing.actionRowArt;
    final ActionRowScene? drawn = scene;
    final Widget art = drawn == null
        ? DecoratedBox(
            decoration: BoxDecoration(color: aura.colors.surfaces.surface2, shape: BoxShape.circle),
            child: Center(
              child: AuraIcon(name: icon, size: aura.spacing.s5, color: aura.colors.ink.secondary),
            ),
          )
        : CustomPaint(
            painter: _ScenePainter(
              scene: drawn,
              geometry: aura.shadows.paper,
              paper: aura.colors.charts.paper,
              cards: aura.colors.paperCards,
              tile: aura.colors.surfaces.surface2,
            ),
          );
    return ExcludeSemantics(
      child: SizedBox.square(
        dimension: side,
        child: ActionRowFade(
          id: drawn ?? icon,
          alignment: Alignment.center,
          child: SizedBox.square(dimension: side, child: art),
        ),
      ),
    );
  }
}

/// One sheet of a scene: its card (null is `tile`, which follows the theme), its lift, its
/// stroke width when it is a strip, and its outline in the design box.
typedef _Sheet = (PaperCardRole? role, double k, double? strip, String path);

/// A scene: its placement in the slot, `translate(tx ty) scale(s)`, and its sheets, back first.
typedef _Scene = (double tx, double ty, double s, List<_Sheet> sheets);

const PaperCardRole _paper = PaperCardRole.white;
const PaperCardRole _pale = PaperCardRole.pale;
const PaperCardRole _ink = PaperCardRole.ink;
const PaperCardRole _slate = PaperCardRole.slate;
const PaperCardRole _accent = PaperCardRole.accent;
const PaperCardRole _kraft = PaperCardRole.kraft;
const PaperCardRole? _tile = null;

/// The scenes, as action-row.md's Artwork reference writes them.
const Map<ActionRowScene, _Scene> _scenes = <ActionRowScene, _Scene>{
  ActionRowScene.calendar: (
    -2.89,
    -1.888,
    1.1445,
    <_Sheet>[
      (
        _pale,
        0.5,
        null,
        'M8.8 9L32.2 9Q34 9 34 10.8L34 32.2Q34 34 32.2 34L8.8 34Q7 34 7 32.2L7 10.8Q7 9 8.8 9Z',
      ),
      (
        _pale,
        0.4,
        null,
        'M7.8 8L31.2 8Q33 8 33 9.8L33 31.2Q33 33 31.2 33L7.8 33Q6 33 6 31.2L6 9.8Q6 8 7.8 8Z',
      ),
      (
        _accent,
        0.25,
        null,
        'M10.2 25.5L28.3 25.5Q29 25.5 29 26.2L29 29.8Q29 30.5 28.3 30.5L10.2 30.5Q9.5 30.5 9.5 29.8L9.5 26.2Q9.5 25.5 10.2 25.5Z',
      ),
      (
        _paper,
        1,
        null,
        'M7.8 8L31.2 8Q33 8 33 9.8L33 31.2Q33 33 31.2 33L7.8 33Q6 33 6 31.2L6 9.8Q6 8 7.8 8Z'
            'M10.6 19L13.9 19Q14.5 19 14.5 19.6L14.5 22.2Q14.5 22.8 13.9 22.8L10.6 22.8Q10 22.8 10 22.2L10 19.6Q10 19 10.6 19Z'
            'M17.6 19L20.9 19Q21.5 19 21.5 19.6L21.5 22.2Q21.5 22.8 20.9 22.8L17.6 22.8Q17 22.8 17 22.2L17 19.6Q17 19 17.6 19Z'
            'M24.6 19L27.9 19Q28.5 19 28.5 19.6L28.5 22.2Q28.5 22.8 27.9 22.8L24.6 22.8Q24 22.8 24 22.2L24 19.6Q24 19 24.6 19Z'
            'M10.6 26L13.9 26Q14.5 26 14.5 26.6L14.5 29.2Q14.5 29.8 13.9 29.8L10.6 29.8Q10 29.8 10 29.2L10 26.6Q10 26 10.6 26Z'
            'M17.6 26L20.9 26Q21.5 26 21.5 26.6L21.5 29.2Q21.5 29.8 20.9 29.8L17.6 29.8Q17 29.8 17 29.2L17 26.6Q17 26 17.6 26Z'
            'M24.6 26L27.9 26Q28.5 26 28.5 26.6L28.5 29.2Q28.5 29.8 27.9 29.8L24.6 29.8Q24 29.8 24 29.2L24 26.6Q24 26 24.6 26Z',
      ),
      (
        _accent,
        0.6,
        null,
        'M7.5 8L31.5 8Q33 8 33 9.5L33 13.5Q33 15 31.5 15L7.5 15Q6 15 6 13.5L6 9.5Q6 8 7.5 8Z',
      ),
      (_pale, 0.4, 2.5, 'M12 5.5L12 10.5M27 5.5L27 10.5'),
    ],
  ),
  ActionRowScene.chart: (
    -2.727,
    -2.727,
    1.1364,
    <_Sheet>[
      (_tile, 1, null, 'M6 8.5Q6 6 8.5 6L31.5 6Q34 6 34 8.5L34 31.5Q34 34 31.5 34L8.5 34Q6 34 6 31.5Z'),
      (
        PaperCardRole.series3,
        0.45,
        null,
        'M9.25 16.2Q9.25 15 10.45 15L13.55 15Q14.75 15 14.75 16.2L14.75 29L9.25 29Z',
      ),
      (
        PaperCardRole.series4,
        0.45,
        null,
        'M17.25 21.7Q17.25 20.5 18.45 20.5L21.55 20.5Q22.75 20.5 22.75 21.7L22.75 29L17.25 29Z',
      ),
      (
        PaperCardRole.series5,
        0.45,
        null,
        'M25.25 11.7Q25.25 10.5 26.45 10.5L29.55 10.5Q30.75 10.5 30.75 11.7L30.75 29L25.25 29Z',
      ),
    ],
  ),
  ActionRowScene.check: (
    -4.096,
    -3.494,
    1.2048,
    <_Sheet>[
      (_paper, 1, null, 'M7 19.5A13 13 0 1 0 33 19.5A13 13 0 1 0 7 19.5Z'),
      (
        PaperCardRole.positive,
        0.25,
        null,
        'M9 19.5A11 11 0 1 0 31 19.5A11 11 0 1 0 9 19.5Z'
            'M12.869 20.957Q12.59 20.67 12.873 20.387L14.413 18.847Q14.696 18.564 14.979 18.847L17.767 21.635'
            'Q18.05 21.918 18.326 21.629L24.482 15.187Q24.758 14.898 25.046 15.176L26.654 16.726'
            'Q26.942 17.004 26.665 17.293L18.327 25.997Q18.05 26.286 17.771 25.999Z',
      ),
    ],
  ),
  ActionRowScene.clock: (
    -3.392,
    -1.053,
    1.1696,
    <_Sheet>[
      (_ink, 1, null, 'M6.5 18A13.5 13.5 0 1 0 33.5 18A13.5 13.5 0 1 0 6.5 18Z'),
      (_paper, 0.6, null, 'M9.2 18A10.8 10.8 0 1 0 30.8 18A10.8 10.8 0 1 0 9.2 18Z'),
      (_ink, 0.3, 2.3, 'M20 10.8L20 18L23.464 20'),
    ],
  ),
  ActionRowScene.delivery: (
    -1.547,
    -1.547,
    1.1050,
    <_Sheet>[
      (_pale, 0.5, null, 'M5 18L18 6Q20 4 22 6L34 18L34 33L5 33Z'),
      (
        _pale,
        0.3,
        null,
        'M13.3 7L24.7 7Q26 7 26 8.3L26 24.7Q26 26 24.7 26L13.3 26Q12 26 12 24.7L12 8.3Q12 7 13.3 7Z',
      ),
      (
        _paper,
        0.8,
        null,
        'M13.3 7L24.7 7Q26 7 26 8.3L26 24.7Q26 26 24.7 26L13.3 26Q12 26 12 24.7L12 8.3Q12 7 13.3 7Z'
            'M15.5 11L22.5 11Q23 11 23 11.5L23 13.1Q23 13.6 22.5 13.6L15.5 13.6Q15 13.6 15 13.1L15 11.5Q15 11 15.5 11Z'
            'M15.5 16L22.5 16Q23 16 23 16.5L23 18.1Q23 18.6 22.5 18.6L15.5 18.6Q15 18.6 15 18.1L15 16.5Q15 16 15.5 16Z'
            'M15.5 21L19.5 21Q20 21 20 21.5L20 23.1Q20 23.6 19.5 23.6L15.5 23.6Q15 23.6 15 23.1L15 21.5Q15 21 15.5 21Z',
      ),
      (_paper, 1, null, 'M5 18L19 27Q20 27.7 21 27L34 18L34 32Q34 34 32 34L7 34Q5 34 5 32Z'),
      (_paper, 0.4, null, 'M6 33L18 24Q20 22.5 22 24L33 33Z'),
    ],
  ),
  ActionRowScene.document: (
    -1.253,
    -1.253,
    1.1186,
    <_Sheet>[
      (
        _paper,
        0.4,
        null,
        'M17.7 4L30.3 4Q33 4 33 6.7L33 29.3Q33 32 30.3 32L17.7 32Q15 32 15 29.3L15 6.7Q15 4 17.7 4Z',
      ),
      (
        _slate,
        1,
        null,
        'M17.7 4L30.3 4Q33 4 33 6.7L33 29.3Q33 32 30.3 32L17.7 32Q15 32 15 29.3L15 6.7Q15 4 17.7 4Z'
            'M18.8 8.5L29.2 8.5Q30.3 8.5 30.3 9.6L30.3 27.4Q30.3 28.5 29.2 28.5L18.8 28.5Q17.7 28.5 17.7 27.4L17.7 9.6'
            'Q17.7 8.5 18.8 8.5Z',
      ),
      (
        _ink,
        0.06,
        null,
        'M21.8 5.6L26.2 5.6Q27 5.6 27 6.4L27 6.6Q27 7.4 26.2 7.4L21.8 7.4Q21 7.4 21 6.6L21 6.4Q21 5.6 21.8 5.6Z',
      ),
      (
        _pale,
        0.06,
        null,
        'M20.5 13L27.5 13Q28 13 28 13.5L28 15.3Q28 15.8 27.5 15.8L20.5 15.8Q20 15.8 20 15.3L20 13.5Q20 13 20.5 13Z'
            'M20.5 18L24.5 18Q25 18 25 18.5L25 20.3Q25 20.8 24.5 20.8L20.5 20.8Q20 20.8 20 20.3L20 18.5Q20 18 20.5 18Z',
      ),
      (
        _accent,
        0.25,
        null,
        'M20.6 24L27.4 24Q28 24 28 24.6L28 26.2Q28 26.8 27.4 26.8L20.6 26.8Q20 26.8 20 26.2L20 24.6Q20 24 20.6 24Z',
      ),
      (
        _pale,
        0.3,
        null,
        'M6.3 15L17.7 15Q19 15 19 16.3L19 32.7Q19 34 17.7 34L6.3 34Q5 34 5 32.7L5 16.3Q5 15 6.3 15Z',
      ),
      (
        _paper,
        0.8,
        null,
        'M6.3 15L17.7 15Q19 15 19 16.3L19 32.7Q19 34 17.7 34L6.3 34Q5 34 5 32.7L5 16.3Q5 15 6.3 15Z'
            'M8.5 19L15.5 19Q16 19 16 19.5L16 21.1Q16 21.6 15.5 21.6L8.5 21.6Q8 21.6 8 21.1L8 19.5Q8 19 8.5 19Z'
            'M8.5 24L15.5 24Q16 24 16 24.5L16 26.1Q16 26.6 15.5 26.6L8.5 26.6Q8 26.6 8 26.1L8 24.5Q8 24 8.5 24Z'
            'M8.5 29L12.5 29Q13 29 13 29.5L13 31.1Q13 31.6 12.5 31.6L8.5 31.6Q8 31.6 8 31.1L8 29.5Q8 29 8.5 29Z',
      ),
    ],
  ),
  ActionRowScene.error: (
    -3.273,
    -1.208,
    1.1637,
    <_Sheet>[
      (
        _paper,
        0.4,
        null,
        'M19.1 5.7Q20 4.2 20.9 5.7L34.1 29.3Q35.3 31.5 32.8 31.5L7.2 31.5Q4.7 31.5 5.9 29.3Z',
      ),
      (
        PaperCardRole.negative,
        1,
        null,
        'M19.1 5.7Q20 4.2 20.9 5.7L34.1 29.3Q35.3 31.5 32.8 31.5L7.2 31.5Q4.7 31.5 5.9 29.3Z'
            'M19.3 13L20.7 13Q21.5 13 21.5 13.8L21.5 20.2Q21.5 21 20.7 21L19.3 21Q18.5 21 18.5 20.2L18.5 13.8'
            'Q18.5 13 19.3 13ZM18.2 26A1.8 1.8 0 1 0 21.8 26A1.8 1.8 0 1 0 18.2 26Z',
      ),
    ],
  ),
  ActionRowScene.expense: (
    -2.674,
    -3.256,
    1.1628,
    <_Sheet>[
      (_accent, 0.6, null, 'M5 14Q5 12 7 12L16 12L19 15L32 15Q34 15 34 17L34 31L5 31Z'),
      (_pale, 0.3, null, 'M9 7L21 7Q22 7 22 8L22 26L18.5 24L15 26L11.5 24L8 26L8 8Q8 7 9 7Z'),
      (
        _paper,
        0.8,
        null,
        'M9 7L21 7Q22 7 22 8L22 26L18.5 24L15 26L11.5 24L8 26L8 8Q8 7 9 7Z'
            'M11.5 11L18.5 11Q19 11 19 11.5L19 13.1Q19 13.6 18.5 13.6L11.5 13.6Q11 13.6 11 13.1L11 11.5Q11 11 11.5 11Z'
            'M11.5 16L18.5 16Q19 16 19 16.5L19 18.1Q19 18.6 18.5 18.6L11.5 18.6Q11 18.6 11 18.1L11 16.5Q11 16 11.5 16Z'
            'M11.5 21L15.5 21Q16 21 16 21.5L16 23.1Q16 23.6 15.5 23.6L11.5 23.6Q11 23.6 11 23.1L11 21.5Q11 21 11.5 21Z',
      ),
      (_pale, 0.3, null, 'M19 10L31 10Q32 10 32 11L32 29L28.5 27L25 29L21.5 27L18 29L18 11Q18 10 19 10Z'),
      (
        _paper,
        0.8,
        null,
        'M19 10L31 10Q32 10 32 11L32 29L28.5 27L25 29L21.5 27L18 29L18 11Q18 10 19 10Z'
            'M21.5 14L28.5 14Q29 14 29 14.5L29 16.1Q29 16.6 28.5 16.6L21.5 16.6Q21 16.6 21 16.1L21 14.5Q21 14 21.5 14Z'
            'M21.5 19L28.5 19Q29 19 29 19.5L29 21.1Q29 21.6 28.5 21.6L21.5 21.6Q21 21.6 21 21.1L21 19.5Q21 19 21.5 19Z'
            'M21.5 24L25.5 24Q26 24 26 24.5L26 26.1Q26 26.6 25.5 26.6L21.5 26.6Q21 26.6 21 26.1L21 24.5Q21 24 21.5 24Z',
      ),
      (_kraft, 1, null, 'M5 22Q5 20 7 20L15 20L18 23L32 23Q34 23 34 25L34 33L7 33Q5 33 5 31Z'),
    ],
  ),
  ActionRowScene.working: (
    -1.429,
    -1.429,
    1.0989,
    <_Sheet>[
      (_ink, 0.4, null, 'M8 19L31 19L35 28L4 28Z'),
      (
        _pale,
        0.3,
        null,
        'M14.3 5L25.7 5Q27 5 27 6.3L27 22.7Q27 24 25.7 24L14.3 24Q13 24 13 22.7L13 6.3Q13 5 14.3 5Z',
      ),
      (
        _paper,
        0.8,
        null,
        'M14.3 5L25.7 5Q27 5 27 6.3L27 22.7Q27 24 25.7 24L14.3 24Q13 24 13 22.7L13 6.3Q13 5 14.3 5Z'
            'M16.5 9L23.5 9Q24 9 24 9.5L24 11.1Q24 11.6 23.5 11.6L16.5 11.6Q16 11.6 16 11.1L16 9.5Q16 9 16.5 9Z'
            'M16.5 14L23.5 14Q24 14 24 14.5L24 16.1Q24 16.6 23.5 16.6L16.5 16.6Q16 16.6 16 16.1L16 14.5Q16 14 16.5 14Z'
            'M16.5 19L20.5 19Q21 19 21 19.5L21 21.1Q21 21.6 20.5 21.6L16.5 21.6Q16 21.6 16 21.1L16 19.5Q16 19 16.5 19Z',
      ),
      (_slate, 1, null, 'M4 26L13 26L15 30L24 30L26 26L35 26L35 32Q35 34 33 34L6 34Q4 34 4 32Z'),
    ],
  ),
};

/// A scene's sheets placed in the slot: the transform applied to outlines and strip widths.
final Map<ActionRowScene, List<(PaperCardRole?, double, double?, Path)>> _placed =
    <ActionRowScene, List<(PaperCardRole?, double, double?, Path)>>{};

List<(PaperCardRole?, double, double?, Path)> _place(ActionRowScene scene) => _placed.putIfAbsent(scene, () {
  final (double tx, double ty, double s, List<_Sheet> sheets) = _scenes[scene]!;
  // translate(tx ty) scale(s), column-major.
  final Float64List m = Float64List.fromList(<double>[s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, tx, ty, 0, 1]);
  return <(PaperCardRole?, double, double?, Path)>[
    for (final (PaperCardRole? role, double k, double? strip, String d) in sheets)
      (role, k, strip == null ? null : strip * s, _svgPath(d).transform(m)),
  ];
});

class _ScenePainter extends CustomPainter {
  const _ScenePainter({
    required this.scene,
    required this.geometry,
    required this.paper,
    required this.cards,
    required this.tile,
  });

  final ActionRowScene scene;
  final AuraPaperGeometry geometry;
  final AuraChartsPaperColors paper;
  final AuraPaperCardsColors cards;
  final Color tile;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    canvas.save();
    // The slot is the design box; a slot of another size scales the whole drawing.
    if (size.width != _designBox) canvas.scale(size.width / _designBox);
    final AuraPaperPainter painter = AuraPaperPainter(canvas, geometry: geometry, colors: paper);
    for (final (PaperCardRole? role, double k, double? strip, Path path) in _place(scene)) {
      final Color color = role?.resolve(cards) ?? tile;
      if (strip == null) {
        painter.sheet(path, color, k);
      } else {
        painter.strip(path, color, strip, k);
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_ScenePainter old) =>
      old.scene != scene ||
      old.tile != tile ||
      !identical(old.cards, cards) ||
      old.paper.shadow != paper.shadow ||
      old.paper.rim != paper.rim ||
      !identical(old.geometry, geometry);
}

final RegExp _svgToken = RegExp(r'[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?');
final RegExp _svgCommand = RegExp('^[A-Za-z]\$');

/// The absolute commands the scenes use (M, L, Q, C, A, Z) as a path, filled even-odd.
Path _svgPath(String d) {
  final Path path = Path()..fillType = PathFillType.evenOdd;
  final List<String> tokens = <String>[for (final Match m in _svgToken.allMatches(d)) m[0]!];
  int i = 0;
  String command = 'M';
  double next() => double.parse(tokens[i++]);
  while (i < tokens.length) {
    if (_svgCommand.hasMatch(tokens[i])) {
      command = tokens[i++];
      if (command == 'Z' || command == 'z') {
        path.close();
        continue;
      }
    }
    switch (command) {
      case 'M':
        path.moveTo(next(), next());
        // Further pairs after a move are lines.
        command = 'L';
      case 'L':
        path.lineTo(next(), next());
      case 'Q':
        path.quadraticBezierTo(next(), next(), next(), next());
      case 'C':
        path.cubicTo(next(), next(), next(), next(), next(), next());
      case 'A':
        final double rx = next(), ry = next(), rotation = next();
        final bool large = next() != 0, sweep = next() != 0;
        path.arcToPoint(
          Offset(next(), next()),
          radius: Radius.elliptical(rx, ry),
          rotation: rotation,
          largeArc: large,
          clockwise: sweep,
        );
      default:
        throw ArgumentError.value(command, 'd', 'Unsupported path command');
    }
  }
  return path;
}
