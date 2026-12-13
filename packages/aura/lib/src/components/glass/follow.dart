import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';

import '../../theme/aura_glass.dart';
import 'backdrop.dart';
import 'lens.dart';

/// Glass that moves (the glass primitive, Layout & behaviour: Moving).
///
/// A route's transition (a sheet rising, a dialog growing, a toast sliding in) and a drag can move
/// glass by moving a layer it is painted in, without painting it again: the glass would go on
/// reading the picture of where it was. [GlassFollow] looks after every frame that is drawn
/// anyway and has the glass painted again where it now stands. [GlassBehindCache] keeps a pane's
/// picture of what is behind it while it moves, so moving does not take new pictures every frame.

/// While a pane moves, its picture of what is behind it is taken this many frames ahead along
/// its path, at its speed (the glass primitive, Layout & behaviour: Moving).
const int _framesAhead = 8;

/// Keeps glass painted where it stands.
///
/// After each frame it compares where the glass stands in its backdrop with where it was painted,
/// and asks for paint ([moved]) when the two differ; and again when its last two paints were in
/// different places, since it may still be moving, and once still it takes its picture again
/// where it stands. It asks for no frame while nothing moves: one frame after the glass stops, it
/// only looks. The first frame of a move is drawn before it is seen, so the glass is a frame
/// behind as a move begins, and only then.
class GlassFollow {
  GlassFollow({required this.where, required this.moved});

  /// Where the glass stands now; null when it reads no backdrop or is not laid out.
  final GlassPlace? Function() where;

  /// Asks for the glass to be painted again.
  final VoidCallback moved;

  GlassPlace? _painted;
  GlassPlace? _before;
  bool _looking = false;
  bool _gone = false;

  /// Where the glass was last painted reading its backdrop; null when it was painted without.
  GlassPlace? get painted => _painted;

  /// The glass was painted at [place]; null: without reading a backdrop.
  void paintedAt(GlassPlace? place) {
    _before = _painted;
    _painted = place;
    if (place != null) _look();
  }

  void _look() {
    if (_looking || _gone) return;
    _looking = true;
    // A callback after the next frame asks for no frame: while nothing is drawn, nothing looks.
    SchedulerBinding.instance.addPostFrameCallback(_check, debugLabel: 'AuraGlass.follow');
  }

  void _check(Duration _) {
    _looking = false;
    final GlassPlace? painted = _painted;
    if (_gone || painted == null) return;
    final GlassPlace? now = where();
    if (now == null) return;
    final GlassPlace? before = _before;
    if (now != painted || (before != null && before != painted)) moved();
    _look();
  }

  void dispose() => _gone = true;
}

/// The pictures a pane reads of what is behind it, kept while it moves.
///
/// Still, the picture covers the pane's quad and is taken where the pane stands, as it always
/// was. Moving (it stands elsewhere than where it was last painted), the picture is taken over
/// the quad and the way ahead of it, [_framesAhead] frames at its speed and never more than the
/// quad again, and read where the pane now stands until the pane leaves it. Once still, it is
/// taken again where the pane stands, so a pane at rest looks exactly as before it moved.
class GlassBehindCache {
  LensPictures? pictures;

  /// Where the picture of what is behind lies in the quad, for [LiquidGlass.paint]: null when it
  /// is the quad itself.
  ui.Rect? back;

  Object? _key;
  GlassPlace? _place;
  ui.Rect _covers = ui.Rect.zero;
  bool _exact = false;

  /// Makes [pictures] fit a pane at [place], drawn on [quad] in its own box, that was last painted
  /// at [last]. [key] is all else they depend on. [paint] paints what is behind into a picture
  /// of [covers], a rect in the pane's box. Only a picture of the backdrop alone is [shiftable]:
  /// one with the pane's own content in it is taken again wherever the pane goes. [softBlur] is
  /// the pane's own blur where it asks for more than the theme's.
  void ensure({
    required Object key,
    required GlassPlace place,
    required GlassPlace? last,
    required ui.Rect quad,
    required double devicePixelRatio,
    required AuraGlassTokens glass,
    required bool shiftable,
    required void Function(ui.Canvas canvas, ui.Rect covers) paint,
    double? softBlur,
  }) {
    // Only a move at one scale can be read from a picture taken ahead; while the scale changes
    // (a dialog growing in) the picture is taken where the pane stands.
    final bool moving =
        shiftable && last != null && last.at != place.at && last.scale == place.scale && place.scale > 0;
    final GlassPlace? taken = _place;
    if (pictures != null && _key == key && taken != null) {
      if (_exact && taken == place) {
        back = null;
        return;
      }
      if (moving && taken.scale == place.scale) {
        // The quad as it lies in the pane's box where the picture was taken.
        final ui.Rect seen = quad.shift((place.at - taken.at) / place.scale);
        final ui.Rect c = _covers;
        if (c.left <= seen.left && c.top <= seen.top && c.right >= seen.right && c.bottom >= seen.bottom) {
          back = c.shift(-seen.topLeft);
          return;
        }
      }
    }
    final ui.Rect covers = moving ? _ahead(quad, (place.at - last.at) / place.scale) : quad;
    pictures?.dispose();
    pictures = LensPictures.record(
      covers.size,
      devicePixelRatio,
      glass,
      (ui.Canvas canvas) => paint(canvas, covers),
      softBlur: softBlur,
    );
    _key = key;
    _place = place;
    _covers = covers;
    _exact = !moving;
    back = moving ? covers.shift(-quad.topLeft) : null;
  }

  /// [quad] and the way ahead of it, a [step] a frame.
  static ui.Rect _ahead(ui.Rect quad, ui.Offset step) {
    final ui.Offset ahead = ui.Offset(
      clampD(step.dx * _framesAhead, -quad.width, quad.width).roundToDouble(),
      clampD(step.dy * _framesAhead, -quad.height, quad.height).roundToDouble(),
    );
    return quad.expandToInclude(quad.shift(ahead));
  }

  void dispose() {
    pictures?.dispose();
    pictures = null;
    _key = null;
    _place = null;
  }
}
