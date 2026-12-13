import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import 'glass_segmented_control.dart';

/// A study, not part of package:aura: the liquid glass segmented control on a stage.
///
/// Glass only shows what is behind it, so the first stage puts colour and straight lines
/// behind the control: flat shapes in the palette's 400 steps, which a lens can be seen to bend.
/// The second is the control as it sits today, on the component's plain ground.
class GlassSegmentedStage extends StatefulWidget {
  const GlassSegmentedStage({
    super.key,
    required this.overColour,
    this.motion,
    this.timeScale = 1,
    this.count = 3,
    this.fill = false,
    this.bare = false,
    this.start,
  });

  /// Colour behind the control, a glass track and a capsule; otherwise the plain ground.
  final bool overColour;

  /// How the lens moves; the theme's glass springs unless given.
  final AuraLensMotion? motion;
  final double timeScale;
  final int count;

  /// The colour takes all the room it is given, as on a phone's screen, and keeps square corners.
  final bool fill;

  /// The control alone, as wide as it is let, with no room of its own round it: in a scene's
  /// slot, where the segmented control as it ships would stand.
  final bool bare;

  /// The view chosen at first; the middle one of three when null.
  final String? start;

  @override
  State<GlassSegmentedStage> createState() => _GlassSegmentedStageState();
}

class _GlassSegmentedStageState extends State<GlassSegmentedStage> {
  static const List<AuraSegmentedControlSegment> _three = <AuraSegmentedControlSegment>[
    AuraSegmentedControlSegment(id: 'list', label: 'List'),
    AuraSegmentedControlSegment(id: 'board', label: 'Board'),
    AuraSegmentedControlSegment(id: 'map', label: 'Map'),
  ];
  static const List<AuraSegmentedControlSegment> _two = <AuraSegmentedControlSegment>[
    AuraSegmentedControlSegment(id: 'planned', label: 'Planned'),
    AuraSegmentedControlSegment(id: 'clocked', label: 'Clocked'),
  ];

  late String _value = widget.start ?? 'board';

  List<AuraSegmentedControlSegment> get _segments => widget.count == 2 ? _two : _three;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData theme = context.aura;
    final List<AuraSegmentedControlSegment> segments = _segments;
    final String value = segments.any((AuraSegmentedControlSegment s) => s.id == _value)
        ? _value
        : segments.first.id;
    final Widget control = GlassSegmentedControl(
      segments: segments,
      value: value,
      onChange: (String id) => setState(() => _value = id),
      semanticLabel: 'Views',
      motion: widget.motion,
      glassTrack: widget.overColour,
      // Over colour the thumb at rest is glass too: it keeps its colour, part clear, and a rim.
      restFrost: widget.overColour ? (theme.brightness == Brightness.dark ? 0.62 : 0.72) : 1,
      restStrength: widget.overColour ? 0.45 : 0,
      landLight: widget.overColour ? 0.7 : 1,
      timeScale: widget.timeScale,
    );
    if (widget.bare) return control;
    if (!widget.overColour) {
      return SizedBox(
        width: 328,
        child: Padding(padding: const EdgeInsets.symmetric(vertical: 40), child: control),
      );
    }
    // Over colour the control is a capsule, as the native one is, whatever the page's corners.
    final AuraThemeData capsule = AuraThemeData.compose(
      brightness: theme.brightness,
      palette: theme.palette,
      density: theme.density,
      radius: AuraRadiusScale.pill,
      card: theme.cardStyle,
      fontFamily: theme.fontFamily,
      fontFamilyFallback: theme.fontFamilyFallback,
    );
    final bool dark = theme.brightness == Brightness.dark;
    // As much of the stage as it is given, up to a size that shows the control at its own.
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) => SizedBox(
        width: widget.fill ? constraints.maxWidth : math.min(constraints.maxWidth, 640),
        height: widget.fill ? constraints.maxHeight : math.min(constraints.maxHeight, 340),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(widget.fill ? 0 : 28),
          child: AuraGlassBackdrop(
            token: dark,
            painter: (Canvas canvas, Size size) => paintColourField(canvas, size, dark: dark),
            child: Center(
              child: SizedBox(
                width: 328,
                child: AuraTheme(data: capsule, child: control),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Flat colour and straight lines, for glass to bend: discs in the palette's 400 steps on a deep
/// ground, and a rule of fine lines through the middle where the control sits.
void paintColourField(Canvas canvas, Size size, {required bool dark}) {
  final Rect box = Offset.zero & size;
  canvas.drawRect(box, Paint()..color = dark ? AuraRamp.coolNeutral950 : AuraRamp.coolNeutral100);
  final double w = size.width;
  final double h = size.height;
  // Sizes are shares of the box's height, so the picture keeps its shape at any size. A box
  // taller than it is wide, a phone's screen, takes them from its width instead.
  final double u = h > w ? w * 0.53 : h;
  void disc(double x, double y, double r, Color color) =>
      canvas.drawCircle(Offset(w * x, h * y), u * r, Paint()..color = color);
  disc(0.22, 0.44, 0.30, AuraRamp.blue400);
  disc(0.47, 0.68, 0.20, AuraRamp.red400);
  disc(0.64, 0.36, 0.23, AuraRamp.amber400);
  disc(0.86, 0.62, 0.26, AuraRamp.green400);
  disc(0.37, 0.27, 0.08, AuraRamp.amber400);
  disc(0.575, 0.59, 0.05, AuraRamp.blue400);
  disc(0.755, 0.47, 0.045, AuraRamp.red400);
  // Fine upright lines across the middle: a lens shows in how it bends them.
  final Paint line = Paint()
    ..color = (dark ? AuraRamp.coolNeutral100 : AuraRamp.coolNeutral950).withValues(alpha: dark ? 0.55 : 0.5)
    ..strokeWidth = 1.5;
  final double top = h * 0.5 - 46;
  final double bottom = h * 0.5 + 46;
  for (double x = 20; x < w - 12; x += 16) {
    final double lean = 10 * math.sin(x / 70);
    canvas.drawLine(Offset(x, top), Offset(x + lean, bottom), line);
  }
}
