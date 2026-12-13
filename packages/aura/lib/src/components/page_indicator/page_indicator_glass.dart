import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../part/part.dart';

/// The lens opened, as a width and a height (page-indicator.md, Glass: Moving).
const double _openLensWidth = 33;
const double _openLensHeight = 15;

/// The page indicator in glass (page-indicator.md, Glass): one lens track with a slot a page.
///
/// There is no rail: the track has no fill, every page keeps its dot beneath, and the current
/// mark is the lens, a flat pill at rest and clear glass while it is pressed or travels. The row
/// is as wide as the flat row and every dot stands where the flat form puts it.
class AuraPageIndicatorGlassRow extends StatelessWidget {
  const AuraPageIndicatorGlassRow({
    super.key,
    required this.current,
    required this.itemCount,
    required this.slotWidth,
    required this.height,
    required this.onSelected,
    required this.labels,
    required this.enabled,
  });

  final int current;
  final int itemCount;

  /// The width of a page's slot: today's target width.
  final double slotWidth;

  /// The target height, which the track is centred in.
  final double height;
  final ValueChanged<int> onSelected;
  final List<String> labels;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final double dot = spacing.pageIndicatorMarkExtent;
    final double active = spacing.pageIndicatorActiveMarkWidth;
    final Color rest = colors.hairlines.lineControl;
    final Color selected = colors.brand.primary;
    // The track has no fill and the thumb no hairline: a colour with nothing in it.
    final Color none = colors.surfaces.paper.withValues(alpha: 0);
    // Room round the marks inside the track, so the key focus ring stands off them evenly.
    final double inset = spacing.pageIndicatorVisualMargin;

    void paintDot(Canvas canvas, AuraLensTrackGeometry geometry, int index, AuraLensLayer layer) {
      final Rect slot = geometry.slotRect(index);
      canvas.drawCircle(
        slot.center,
        dot / 2,
        Paint()..color = layer == AuraLensLayer.selected ? selected : rest,
      );
    }

    return AuraPart.around(
      id: 'row',
      child: SizedBox(
        width: itemCount * slotWidth,
        height: height,
        child: AuraLensTrack(
          count: itemCount,
          selected: current,
          onSelect: enabled ? onSelected : null,
          labels: labels,
          paintOption: paintDot,
          look: AuraLensTrackLook(
            track: none,
            thumb: selected,
            line: none,
            lineWidth: 0,
            focus: selected,
            contentKey: Object.hash(rest, selected),
          ),
          inset: inset,
          edge: 0,
          trackHeight: dot + 2 * inset,
          frameHeight: height,
          trackRadius: aura.radii.pill,
          thumbRadius: aura.radii.pill,
          slotInset: math.max(0, (slotWidth - active) / 2),
          restFrost: 1,
          restStrength: 0,
          swellWidth: (_openLensWidth - active) / active,
          swellHeight: (_openLensHeight - dot) / dot,
        ),
      ),
    );
  }
}
