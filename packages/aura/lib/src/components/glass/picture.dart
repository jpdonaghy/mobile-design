import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import 'backdrop.dart';

/// A pictured page (glass.md, What is behind: Pictured).
///
/// A host with a page of widgets marks the page with [AuraGlassPictured]; glass that floats over
/// it reads an [AuraGlassPicture] of it, through [AuraGlassBackdrop.picture]. [AuraGlassHost] is
/// the two together. The page is on screen as itself; the picture is only what glass reads.

/// The picture's pixels to one of the page's, at most: past three a picture costs more than it
/// shows through glass that blurs it (glass.md, What is behind: the budget).
const double _maxRatio = 3;

/// Looks again this long after a picture, twice (glass.md, What is behind: Pictured): layers under
/// the page's own paint (a theme that fades in, a face that arrives) change without telling it.
const List<Duration> _lateTakes = <Duration>[Duration(milliseconds: 250), Duration(milliseconds: 700)];

/// A picture of a page ([AuraGlassPictured]), for glass that floats over it and cannot see the
/// screen.
///
/// It is taken only while something listens: after a frame in which the page was built, painted
/// or scrolled, and twice more a little later. Listeners are told of each new picture, and
/// [version] counts them. The picture before is disposed of when the next is taken.
class AuraGlassPicture extends ChangeNotifier {
  AuraGlassPicture();

  _RenderPictured? _box;
  ui.Image? _image;
  Size _size = Size.zero;
  bool _stale = true;
  bool _asked = false;
  bool _gone = false;
  bool _paused = false;
  int _version = 0;
  int _late = 0;
  Timer? _again;

  /// Counts the pictures taken.
  int get version => _version;

  /// A host keeping its page mounted out of view can pause picture taking. Remember a pending
  /// change or late check so the page is sampled again on return. A settled page needs no work.
  bool get paused => _paused;
  set paused(bool value) {
    if (_gone || value == _paused) return;
    _paused = value;
    if (value) {
      if (_again?.isActive ?? false) _stale = true;
      _again?.cancel();
    } else if (_stale) {
      // When a host resumes during its post-frame geometry check, the
      // new layer is already painted. Capture it before the next frame.
      _late = 0;
      if (hasListeners &&
          SchedulerBinding.instance.schedulerPhase == SchedulerPhase.postFrameCallbacks &&
          _takeNow(notify: true)) {
        return;
      }
      _ask();
    }
  }

  @override
  void addListener(VoidCallback listener) {
    final bool first = !hasListeners;
    super.addListener(listener);
    // Glass that starts to read the page reads it on its first frame, as glass over a painted
    // backdrop does: if the picture there is not of the page as last painted, one is taken now.
    // Glass asks while it builds, so nobody is told; it reads the new [version] itself.
    if (first && _stale && !_gone) {
      _late = 0;
      if (_takeNow(notify: false)) return;
    }
    touch();
  }

  /// The page changed, or may have: a new picture is taken after the frame.
  void touch() {
    _late = 0;
    _ask();
  }

  void _ask() {
    _stale = true;
    if (_gone || _paused || !hasListeners || _asked) return;
    _asked = true;
    final SchedulerBinding scheduler = SchedulerBinding.instance;
    scheduler.addPostFrameCallback(_take, debugLabel: 'AuraGlassPicture.take');
    // Between frames, and at a frame's end, the callback waits for a frame nobody has asked for.
    final SchedulerPhase phase = scheduler.schedulerPhase;
    if (phase == SchedulerPhase.idle || phase == SchedulerPhase.postFrameCallbacks) scheduler.scheduleFrame();
  }

  void _take(Duration _) {
    _asked = false;
    if (_gone || !_stale || !hasListeners) return;
    _takeNow(notify: true);
  }

  /// Takes a picture of the page as it was last painted; with [notify], tells the listeners.
  /// False when there is nothing to take yet.
  bool _takeNow({required bool notify}) {
    final _RenderPictured? box = _box;
    if (_paused || box == null || !box.attached || !box.hasSize || box.size.isEmpty) return false;
    final ui.Image? image = box.take();
    if (image == null) return false;
    _stale = false;
    _image?.dispose();
    _image = image;
    _size = box.size;
    _version++;
    if (notify) notifyListeners();
    if (_late < _lateTakes.length) {
      _again?.cancel();
      _again = Timer(_lateTakes[_late++], _ask);
    }
    return true;
  }

  /// Paints the page as it is seen from [viewer], a box on the same screen, onto a canvas whose
  /// origin is that box's top left. False while there is no picture, and then it paints nothing.
  bool paint(Canvas canvas, RenderBox? viewer) {
    final ui.Image? image = _image;
    final _RenderPictured? box = _box;
    if (image == null || box == null || viewer == null || !box.attached || !viewer.attached) return false;
    final Offset at = viewer.globalToLocal(box.localToGlobal(Offset.zero));
    canvas.drawImageRect(
      image,
      Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
      at & _size,
      Paint()..filterQuality = FilterQuality.medium,
    );
    return true;
  }

  @override
  void dispose() {
    _gone = true;
    _again?.cancel();
    _image?.dispose();
    _image = null;
    super.dispose();
  }
}

/// Marks [child] as a page [picture] is taken of: a layer of its own, which tells the picture
/// when it is built, painted or scrolled. It does not declare itself to what is inside it.
class AuraGlassPictured extends StatelessWidget {
  const AuraGlassPictured({super.key, required this.picture, this.ratio, required this.child});

  final AuraGlassPicture picture;

  /// The picture's pixels to one of the page's: the device's, three at most, unless given.
  final double? ratio;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    // Whatever builds this again may have changed how the page looks.
    MediaQuery.maybeTextScalerOf(context);
    Directionality.maybeOf(context);
    picture.touch();
    return NotificationListener<ScrollNotification>(
      onNotification: (ScrollNotification _) {
        picture.touch();
        return false;
      },
      child: _Pictured(
        picture: picture,
        ratio: ratio ?? math.min(View.of(context).devicePixelRatio, _maxRatio),
        child: child,
      ),
    );
  }
}

class _Pictured extends SingleChildRenderObjectWidget {
  const _Pictured({required this.picture, required this.ratio, super.child});

  final AuraGlassPicture picture;
  final double ratio;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderPictured(picture, ratio);

  @override
  void updateRenderObject(BuildContext context, _RenderPictured renderObject) => renderObject
    ..picture = picture
    ..ratio = ratio;
}

class _RenderPictured extends RenderRepaintBoundary {
  _RenderPictured(this._picture, this.ratio);

  AuraGlassPicture _picture;
  double ratio;

  set picture(AuraGlassPicture value) {
    if (identical(value, _picture)) return;
    if (identical(_picture._box, this)) _picture._box = null;
    _picture = value;
    if (attached) value._box = this;
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _picture._box = this;
  }

  @override
  void detach() {
    if (identical(_picture._box, this)) _picture._box = null;
    super.detach();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    super.paint(context, offset);
    _picture.touch();
  }

  /// The layer as it was last painted; null before it has been. Read from the layer itself: glass
  /// may ask while the page is building, before the page is painted again.
  ui.Image? take() => (layer as OffsetLayer?)?.toImageSync(Offset.zero & size, pixelRatio: ratio);
}

/// A page and what floats over it (glass.md, What is behind: Pictured). [page] fills the host and
/// is pictured; [floating] is laid over the whole of it and reads the picture: a bar placed at
/// its foot, a sheet, a toast. A host that lays the two out itself builds the same from
/// [AuraGlassPicture], [AuraGlassPictured] and [AuraGlassBackdrop.picture].
class AuraGlassHost extends StatefulWidget {
  const AuraGlassHost({super.key, required this.page, required this.floating});

  final Widget page;
  final Widget floating;

  @override
  State<AuraGlassHost> createState() => _AuraGlassHostState();
}

class _AuraGlassHostState extends State<AuraGlassHost> {
  final AuraGlassPicture _picture = AuraGlassPicture();

  @override
  void dispose() {
    _picture.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      AuraGlassPictured(picture: _picture, child: widget.page),
      AuraGlassBackdrop.picture(picture: _picture, child: widget.floating),
    ],
  );
}
