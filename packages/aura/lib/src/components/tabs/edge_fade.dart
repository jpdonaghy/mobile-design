import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// The alpha mask over a scrolling row's two gutters (tabs.md, Layout & behaviour:
/// Fade). Paint only: it never changes layout or hit testing.
///
/// Across the logical start gutter the content's alpha runs from `1 - start` at the outer edge
/// to 1 at the gutter's inner edge, and the same across the end gutter; between them the
/// content is untouched. The fades are read from [controller] when painting, so a scroll only
/// repaints. While [active] is false (everything fits, or the gallery leaves the piece out) no
/// layer is pushed at all.
class TabsEdgeFade extends SingleChildRenderObjectWidget {
  const TabsEdgeFade({
    super.key,
    required this.controller,
    required this.gutter,
    required this.maxOffset,
    required this.active,
    required this.ink,
    required this.textDirection,
    required super.child,
  });

  final ScrollController controller;
  final double gutter;

  /// The furthest the row scrolls, from the tabs' own geometry.
  final double maxOffset;
  final bool active;

  /// Any opaque colour: only its alpha reaches the content.
  final Color ink;
  final TextDirection textDirection;

  @override
  RenderTabsEdgeFade createRenderObject(BuildContext context) => RenderTabsEdgeFade(
    controller: controller,
    gutter: gutter,
    maxOffset: maxOffset,
    active: active,
    ink: ink,
    textDirection: textDirection,
  );

  @override
  void updateRenderObject(BuildContext context, RenderTabsEdgeFade renderObject) {
    renderObject
      ..controller = controller
      ..gutter = gutter
      ..maxOffset = maxOffset
      ..active = active
      ..ink = ink
      ..textDirection = textDirection;
  }
}

class RenderTabsEdgeFade extends RenderProxyBox {
  RenderTabsEdgeFade({
    required this._controller,
    required this._gutter,
    required this._maxOffset,
    required this._active,
    required this._ink,
    required this._textDirection,
  });

  ScrollController _controller;
  set controller(ScrollController value) {
    if (identical(value, _controller)) return;
    if (attached) _controller.removeListener(markNeedsPaint);
    _controller = value;
    if (attached) _controller.addListener(markNeedsPaint);
    markNeedsPaint();
  }

  double _gutter;
  set gutter(double value) {
    if (value == _gutter) return;
    _gutter = value;
    markNeedsPaint();
  }

  double _maxOffset;
  set maxOffset(double value) {
    if (value == _maxOffset) return;
    _maxOffset = value;
    markNeedsPaint();
  }

  bool _active;
  set active(bool value) {
    if (value == _active) return;
    _active = value;
    markNeedsCompositingBitsUpdate();
    markNeedsPaint();
  }

  Color _ink;
  set ink(Color value) {
    if (value == _ink) return;
    _ink = value;
    markNeedsPaint();
  }

  TextDirection _textDirection;
  set textDirection(TextDirection value) {
    if (value == _textDirection) return;
    _textDirection = value;
    markNeedsPaint();
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _controller.addListener(markNeedsPaint);
  }

  @override
  void detach() {
    _controller.removeListener(markNeedsPaint);
    super.detach();
  }

  // Whether a layer is pushed must be known before painting, so ancestors clip it properly: it
  // follows [active], never the scroll offset.
  @override
  bool get alwaysNeedsCompositing => child != null && _active;

  double get _offset {
    if (!_controller.hasClients) return 0;
    final ScrollPosition position = _controller.position;
    return position.hasPixels ? position.pixels : 0;
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    if (child == null) return;
    if (!_active || _gutter <= 0 || size.width <= 0) {
      layer = null;
      super.paint(context, offset);
      return;
    }
    final double scrolled = _offset;
    final double startFade = (scrolled / _gutter).clamp(0.0, 1.0);
    final double endFade = ((_maxOffset - scrolled) / _gutter).clamp(0.0, 1.0);
    final double stop = (_gutter / size.width).clamp(0.0, 0.5);
    final Color opaque = _ink.withValues(alpha: 1);
    final Shader shader = LinearGradient(
      begin: AlignmentDirectional.centerStart,
      end: AlignmentDirectional.centerEnd,
      colors: <Color>[
        opaque.withValues(alpha: 1 - startFade),
        opaque,
        opaque,
        opaque.withValues(alpha: 1 - endFade),
      ],
      stops: <double>[0, stop, 1 - stop, 1],
    ).createShader(Offset.zero & size, textDirection: _textDirection);
    final ShaderMaskLayer mask = (layer as ShaderMaskLayer?) ?? ShaderMaskLayer();
    mask
      ..shader = shader
      ..maskRect = offset & size
      ..blendMode = BlendMode.dstIn;
    layer = mask;
    context.pushLayer(mask, super.paint, offset);
  }
}
