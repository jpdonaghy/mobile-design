import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The glass primitive, one piece at a time, each over a small page fragment the specimen
/// declares itself (glass bends what is behind it, so something must be). In the flat material
/// each piece draws its own stand-in.
///
/// `data-state="pressed"` holds the round pane and the lens open: both honour [AuraShownState].
final Specimen specimen = Specimen(
  id: 'glass',
  variants: const <String>['pane', 'press', 'track', 'sheet'],
  labels: const <String, String>{
    'pane': 'Pane',
    'press': 'Press',
    'track': 'Lens track',
    'sheet': 'Cut pane',
  },
  captions: const <String, String>{
    'pane': 'A still pane over the page.',
    'press': 'A pane that opens under a press.',
    'track': 'A lens that travels along a track.',
    'sheet': 'A pane cut at the screen’s edges.',
  },
  states: const <SpecimenState>[(id: 'pressed', label: 'Pressed')],
  builder: (BuildContext context, SpecimenArgs args) => _Stage(variant: args.variant),
);

/// How many of the spacing ladder's largest steps tall each stage is.
int _stageSteps(String variant) => variant == 'sheet' ? 5 : 3;

/// The stage's width: a phone's, since glass stands over a page.
const double _stageWidth = 360;

class _Stage extends StatelessWidget {
  const _Stage({required this.variant});

  final String variant;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double unit = aura.spacing.s9;
    final Widget piece = switch (variant) {
      'press' => const _Press(),
      'track' => const _Track(),
      'sheet' => const _Sheet(),
      _ => const _Pane(),
    };
    // A width of its own: a specimen never stretches to its stage.
    return SizedBox(
      width: _stageWidth,
      height: unit * _stageSteps(variant),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(aura.radii.lg),
        child: AuraGlassBackdrop(
          token: Object.hash(aura.brightness, aura.palette, variant),
          painter: (Canvas canvas, Size size) => _paintPage(canvas, size, aura, text: variant != 'sheet'),
          child: piece,
        ),
      ),
    );
  }
}

/// A quiet page fragment: the paper ground, a header of text lines, a brand block with a bar, a
/// positive block, a warning block with a negative bar and a few lines of text. Sizes are shares
/// of the box, so the fragment keeps its shape at any size.
void _paintPage(Canvas canvas, Size size, AuraThemeData aura, {required bool text}) {
  final colors = aura.colors;
  final double w = size.width;
  final double h = size.height;
  final double thin = aura.spacing.s2;
  canvas.drawRect(Offset.zero & size, Paint()..color = colors.surfaces.paper);

  void block(double l, double t, double r, double b, Color color, [double? radius]) {
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTRB(w * l, h * t, w * r, h * b),
        Radius.circular(radius ?? aura.radii.md),
      ),
      Paint()..color = color,
    );
  }

  void line(double l, double t, double r, Color color) =>
      block(l, t, r, t + thin / h, color, aura.radii.pill);

  // The header.
  line(0.06, 0.09, 0.34, colors.ink.tertiary);
  line(0.06, 0.15, 0.2, colors.ink.quaternary);
  // The brand block with a bar and two lines.
  block(0.06, 0.24, 0.5, 0.66, colors.brand.soft);
  block(0.1, 0.3, 0.38, 0.4, colors.brand.primary);
  line(0.1, 0.5, 0.44, colors.brand.ink);
  line(0.1, 0.58, 0.32, colors.brand.ink);
  // The positive block.
  block(0.54, 0.24, 0.94, 0.44, colors.positive.soft);
  block(0.58, 0.3, 0.74, 0.38, colors.positive.color);
  // The warning block, with a negative bar across it.
  block(0.54, 0.48, 0.94, 0.66, colors.warning.soft);
  block(0.58, 0.54, 0.9, 0.6, colors.negative.color);
  // Lines of text below, left out where a sheet's own text stands.
  if (!text) return;
  line(0.06, 0.76, 0.94, colors.ink.tertiary);
  line(0.06, 0.83, 0.82, colors.ink.quaternary);
  line(0.06, 0.9, 0.6, colors.ink.quaternary);
}

/// A still capsule about a bar's height, with a short label.
class _Pane extends StatelessWidget {
  const _Pane();

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    return Center(
      child: AuraGlassPane(
        radius: aura.radii.pill,
        tint: colors.surfaces.surface,
        surface: colors.surfaces.paper,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: aura.spacing.controlH),
          child: Padding(
            padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.s5, vertical: aura.spacing.s2),
            child: Center(
              widthFactor: 1,
              child: Text('Saved to list', style: aura.typography.label(color: colors.ink.primary)),
            ),
          ),
        ),
      ),
    );
  }
}

/// A round pane that opens under a press. What a pressed pane shows is painted, so the open
/// glass can bend it: a plus drawn from two strokes.
class _Press extends StatelessWidget {
  const _Press();

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final Color ink = colors.ink.primary;
    final double stroke = aura.spacing.s1 / 2;
    final double arm = aura.spacing.s3;

    void paintPlus(Canvas canvas, Size size) {
      final Offset c = size.center(Offset.zero);
      final Paint paint = Paint()
        ..color = ink
        ..strokeWidth = stroke
        ..strokeCap = StrokeCap.round;
      canvas
        ..drawLine(c - Offset(arm, 0), c + Offset(arm, 0), paint)
        ..drawLine(c - Offset(0, arm), c + Offset(0, arm), paint);
    }

    return Center(
      child: SizedBox.square(
        dimension: aura.spacing.s9,
        child: AuraGlassPane(
          radius: aura.radii.pill,
          tint: colors.surfaces.surface,
          surface: colors.surfaces.paper,
          press: AuraGlassPress(
            onTap: () {},
            semanticLabel: 'Add',
            grow: aura.spacing.s1,
            contentKey: Object.hash(ink, stroke, arm),
            paintContent: paintPlus,
          ),
        ),
      ),
    );
  }
}

/// A glass track with four short options. The value is its own: a tap or a drag moves the lens.
class _Track extends StatefulWidget {
  const _Track();

  @override
  State<_Track> createState() => _TrackState();
}

class _TrackState extends State<_Track> {
  static const List<String> _labels = <String>['Day', 'Week', 'Month', 'Year'];

  int _selected = 1;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final double inset = spacing.segmentedControlInset;
    final double height = spacing.segmentedControlTrackHeight;
    final Color own = colors.ink.secondary;
    final Color selected = colors.ink.primary;
    final TextStyle style = aura.typography.labelSmall(color: own);
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final double labelPad = spacing.s2;

    void paintLabel(Canvas canvas, AuraLensTrackGeometry geometry, int index, AuraLensLayer layer) {
      final Color color = layer == AuraLensLayer.rest ? own : selected;
      final TextPainter painter = TextPainter(
        text: TextSpan(
          text: _labels[index],
          style: style.copyWith(color: color),
        ),
        textDirection: geometry.rtl ? TextDirection.rtl : TextDirection.ltr,
        textScaler: scaler,
        maxLines: 1,
        ellipsis: '…',
      )..layout(maxWidth: math.max(0, geometry.share - 2 * labelPad));
      final Rect r = geometry.segment(index);
      painter.paint(canvas, Offset(r.center.dx - painter.width / 2, r.center.dy - painter.height / 2));
      painter.dispose();
    }

    return Center(
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: spacing.s5),
        child: AuraLensTrack(
          count: _labels.length,
          selected: _selected,
          onSelect: (int index) => setState(() => _selected = index),
          labels: _labels,
          paintOption: paintLabel,
          look: AuraLensTrackLook(
            surface: colors.surfaces.paper,
            track: colors.surfaces.surface2,
            thumb: colors.surfaces.paper,
            line: colors.hairlines.line,
            lineWidth: spacing.segmentedControlThumbBorder,
            focus: colors.ink.primary,
            contentKey: Object.hash(Object.hashAll(_labels), own, selected, style, scaler, labelPad),
          ),
          inset: inset,
          trackHeight: height,
          frameHeight: aura.affordance.standardTapTarget,
          // A capsule: the rail's ends are half its height, the lens's follow inside it.
          trackRadius: height / 2,
          thumbRadius: height / 2 - inset,
          semanticLabel: 'Range',
          glassTrack: true,
          swell: true,
          bendTrack: true,
        ),
      ),
    );
  }
}

/// A taller pane at the foot of the page, cut at both sides and the bottom, round at the top as
/// a sheet is, with two lines of text.
class _Sheet extends StatelessWidget {
  const _Sheet();

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    return Align(
      alignment: AlignmentDirectional.bottomCenter,
      child: SizedBox(
        width: double.infinity,
        child: AuraGlassPane(
          radius: aura.radii.xl,
          tint: colors.surfaces.surface,
          surface: colors.surfaces.paper,
          cut: const AuraGlassCut(left: true, right: true, bottom: true),
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: aura.spacing.s9 * 2),
            child: Padding(
              padding: EdgeInsetsDirectional.fromSTEB(
                aura.spacing.s5,
                aura.spacing.s5,
                aura.spacing.s5,
                aura.spacing.s5,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text('Move to a list', style: aura.typography.bodyStrong(color: colors.ink.primary)),
                  SizedBox(height: aura.spacing.s1),
                  Text(
                    'Choose where it should go.',
                    style: aura.typography.bodySmall(color: colors.ink.secondary),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
