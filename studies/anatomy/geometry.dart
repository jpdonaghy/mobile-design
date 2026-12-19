// Included only in the isolated review build. Measure slots after a frame
// Flutter was already painting. Idle views never schedule an inspection tick.
part of 'scene.dart';

class _Anatomy {
  final Map<String, BuildContext> slots = {};
  final ValueChanged<Map<String, List<double>>> send;
  String _last = '';
  _Anatomy(this.send);

  void measure(RenderBox? root) {
    if (root == null || !root.attached || !root.hasSize) return;
    RenderObject top = root;
    while (top.parent is RenderBox) {
      top = top.parent!;
    }
    final view = top as RenderBox;
    if (!view.hasSize || view.size.isEmpty) return;
    final bounds = Offset.zero & view.size;
    final screen = MatrixUtils.transformRect(root.getTransformTo(view), Offset.zero & root.size);
    final boxes = <String, List<double>>{};
    slots.removeWhere((_, context) => !context.mounted);
    for (final entry in slots.entries) {
      final box = entry.value.findRenderObject();
      if (box is! RenderBox || !box.attached || !box.hasSize || box.size.isEmpty) continue;
      Rect rect = MatrixUtils.transformRect(box.getTransformTo(view), Offset.zero & box.size);
      final viewport = RenderAbstractViewport.maybeOf(box);
      if (viewport != null && viewport.attached) {
        rect = rect.intersect(MatrixUtils.transformRect(viewport.getTransformTo(view), viewport.paintBounds));
      }
      rect = rect.intersect(screen).intersect(bounds);
      if (!rect.isFinite || rect.isEmpty) continue;
      boxes[entry.key] = [
        rect.left / bounds.width, rect.top / bounds.height,
        rect.width / bounds.width, rect.height / bounds.height,
      ];
    }
    final key = boxes.toString();
    if (key == _last) return;
    _last = key;
    send(boxes);
  }
}
