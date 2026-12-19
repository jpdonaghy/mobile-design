import 'dart:convert';
import 'dart:js_interop';

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

import 'component_types.g.dart';

/// Scope inspection to the specimen. Widgets elsewhere in its scene (and
/// other phones in the same Flutter engine) must not appear in this list.
class ComponentBounds extends StatefulWidget {
  const ComponentBounds({super.key, required this.host, required this.child});

  final web.Element host;
  final Widget child;

  @override
  State<ComponentBounds> createState() => _ComponentBoundsState();
}

class _ComponentBoundsState extends State<ComponentBounds> {
  late final JSFunction _refresh = ((web.Event _) => _measure()).toJS;

  @override
  void initState() {
    super.initState();
    widget.host.addEventListener('aura:inspect-component', _refresh);
  }

  @override
  void dispose() {
    widget.host.removeEventListener('aura:inspect-component', _refresh);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // One snapshot per configuration, never a frame loop. The gallery
    // requests another snapshot when a visitor switches to inspection.
    WidgetsBinding.instance.addPostFrameCallback((_) => _measure());
    return widget.child;
  }

  void _measure() {
    if (!mounted || !widget.host.isConnected) return;
    final root = context.findRenderObject();
    if (root is! RenderBox || !root.attached || !root.hasSize) return;
    final wanted = widget.host.getAttribute('data-children')?.split(' ').toSet();
    if (wanted == null || wanted.isEmpty) return;
    RenderBox view = root;
    while (view.parent is RenderBox) {
      view = view.parent! as RenderBox;
    }
    if (!view.hasSize || view.size.isEmpty) return;
    final size = view.size;
    final rects = <List<Object>>[];
    Rect bounds(RenderObject box) => MatrixUtils.transformRect(box.getTransformTo(view), box.paintBounds);

    void visit(Element element) {
      final child = element.widget;
      if (child is Offstage && child.offstage || child is Opacity && child.opacity == 0) return;
      if (child is StatelessWidget || child is StatefulWidget) {
        final id = componentId(child);
        if (id != null && wanted.contains(id)) {
          final box = element.findRenderObject();
          if (box is RenderBox && box.attached && box.hasSize && !box.size.isEmpty) {
            Rect rect = bounds(box).intersect(Offset.zero & size);
            final viewport = RenderAbstractViewport.maybeOf(box);
            if (viewport != null && viewport.attached) rect = rect.intersect(bounds(viewport));
            if (rect.isFinite && rect.width >= 4 && rect.height >= 4) {
              rects.add([
                id,
                rect.left / size.width,
                rect.top / size.height,
                rect.width / size.width,
                rect.height / size.height,
              ]);
            }
          }
        }
      }
      element.visitChildren(visit);
    }

    context.visitChildElements(visit);
    final data = jsonEncode(rects);
    if (widget.host.getAttribute('data-child-boxes') != data) {
      widget.host.setAttribute('data-child-boxes', data);
    }
  }
}
