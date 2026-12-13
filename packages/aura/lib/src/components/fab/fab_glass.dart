part of 'fab.dart';

// The glass form of the floating button (fab.md, Glass). Built only where AuraGlass.of says
// `full` and the button is enabled; every other case is the flat form in fab.dart.

/// The pane grows this far past its box on every side while pressed (fab.md, Glass: Press).
const double _glassGrow = 4;

/// The share of the tint over the picture (fab.md, Glass: the pane tinted with the fill at 0.7).
const double _glassFrost = 0.7;

/// The grid every glyph is drawn on (iconography.md, Canvas / viewBox).
const double _glyphGrid = 24;

/// Where a render box reports its size, read when the face is painted, after layout.
class _SizeBox {
  Size size = Size.zero;
}

class _SizeReporter extends SingleChildRenderObjectWidget {
  const _SizeReporter({required this.box, required super.child});

  final _SizeBox box;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderSizeReporter(box);

  @override
  void updateRenderObject(BuildContext context, _RenderSizeReporter renderObject) => renderObject.box = box;
}

class _RenderSizeReporter extends RenderProxyBox {
  _RenderSizeReporter(this.box);

  _SizeBox box;

  @override
  void performLayout() {
    super.performLayout();
    box.size = size;
  }
}

/// The traced glyphs never change: trace each once.
final Map<void Function(Path path), Path> _tracedGlyphs = <void Function(Path path), Path>{};

/// Paints one icon as [AuraIcon] draws it, in a [size] box centred on [centre], onto a canvas
/// (glass reads pictures, so what the pane shows is painted).
void _paintGlyph(Canvas canvas, AuraIconName name, Offset centre, double size, Color color, bool rtl) {
  final AuraIconGlyph glyph = auraIconGlyphs[name]!;
  canvas
    ..save()
    ..translate(centre.dx, centre.dy);
  if (glyph.mirrors && rtl) canvas.scale(-1, 1);
  switch (glyph) {
    case AuraFontGlyph(:final IconData outline, :final double degrees):
      if (degrees != 0) canvas.rotate(degrees * math.pi / 180);
      final TextPainter painter = TextPainter(
        text: TextSpan(
          text: String.fromCharCode(outline.codePoint),
          style: TextStyle(
            inherit: false,
            color: color,
            fontSize: size,
            fontFamily: outline.fontFamily,
            package: outline.fontPackage,
            height: 1,
            leadingDistribution: TextLeadingDistribution.even,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      painter.paint(canvas, Offset(-painter.width / 2, -painter.height / 2));
      painter.dispose();
    case AuraPathGlyph(:final void Function(Path) trace):
      final Path path = _tracedGlyphs.putIfAbsent(trace, () {
        final Path path = Path();
        trace(path);
        return path;
      });
      canvas
        ..translate(-size / 2, -size / 2)
        ..scale(size / _glyphGrid)
        ..drawPath(path, Paint()..color = color);
  }
  canvas.restore();
}

extension on _AuraFabState {
  Widget _buildGlass(BuildContext context) {
    final aura = context.aura;
    final AuraFab fab = widget;
    final Color fill = aura.colors.contrast.fill;
    final Color ink = aura.colors.contrast.ink;
    // The face is laid out as widgets, so the pill is the size it is in flat and its parts can be
    // measured; its own marks are invisible and painted on the pane instead, where the open lens
    // can bend them. A leading widget is any widget: it stays one, drawn over the pane.
    final Color unseen = ink.withValues(alpha: 0);
    final double extent = aura.spacing.s9;
    final double glyph = aura.spacing.s6;
    final double hit = aura.spacing.s1 / 2;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final TextStyle style = aura.typography.tabular(aura.typography.label)(color: ink);
    final bool circle = fab.variant == AuraFabVariant.circle;
    final _SizeBox faceSize = _faceSize;
    final _SizeBox leadingSize = _leadingSize;
    final double padding = (extent - glyph) / 2;
    // The words are painted as the face lays them out: the label shortened where the pill is at
    // its widest, the detail whole.
    final double detailRoom = _pillDetailRoom(_pillWidest(context, extent, style), extent);

    final Widget face = circle
        ? AuraPart.around(
            id: 'face',
            child: SizedBox.square(
              dimension: extent,
              child: Center(
                child: AuraPart(
                  id: 'icon',
                  child: AuraIcon(name: fab.icon!, size: glyph, color: unseen),
                ),
              ),
            ),
          )
        : _PillFace(
            leading: fab.leading == null ? null : _SizeReporter(box: leadingSize, child: fab.leading!),
            label: fab.label!,
            detail: fab.detail,
            ink: unseen,
            height: extent,
            padding: padding,
          );

    void paintFace(Canvas canvas, Size size) {
      final double faceWidth = faceSize.size.width > 0 ? faceSize.size.width : size.width;
      // The face is anchored at the end edge, as it is while the box resizes. u runs from the
      // start edge; x is the same place in the reading direction.
      final double faceStart = size.width - faceWidth;
      double x(double u, double width) => rtl ? size.width - u - width : u;
      canvas
        ..save()
        ..clipRRect(
          RRect.fromRectAndRadius(
            Offset.zero & size,
            Radius.circular(math.min(aura.radii.pill, size.shortestSide / 2)),
          ),
        );
      if (circle) {
        _paintGlyph(
          canvas,
          fab.icon!,
          Offset(x(faceStart + faceWidth / 2, 0), size.height / 2),
          glyph,
          ink,
          rtl,
        );
        canvas.restore();
        return;
      }
      final TextPainter? detail = fab.detail == null
          ? null
          : (TextPainter(
              text: TextSpan(text: fab.detail, style: style),
              textDirection: Directionality.of(context),
              textScaler: scaler,
              maxLines: 1,
              ellipsis: _ellipsis,
            )..layout(maxWidth: detailRoom));
      final double leadingWidth = fab.leading == null ? 0 : leadingSize.size.width + _gap;
      final double after = detail == null ? 0 : _gap + detail.width;
      final TextPainter label = TextPainter(
        text: TextSpan(text: fab.label, style: style),
        textDirection: Directionality.of(context),
        textScaler: scaler,
        maxLines: 1,
        ellipsis: _ellipsis,
      )..layout(maxWidth: math.max(0, faceWidth - padding * 2 - leadingWidth - after));
      final double content = leadingWidth + label.width + after;
      double u = faceStart + (faceWidth - content) / 2 + leadingWidth;
      label.paint(canvas, Offset(x(u, label.width), (size.height - label.height) / 2));
      if (detail != null) {
        u += label.width + _gap;
        detail.paint(canvas, Offset(x(u, detail.width), (size.height - detail.height) / 2));
        detail.dispose();
      }
      label.dispose();
      canvas.restore();
    }

    final Widget pane = AuraPart.around(
      id: 'surface',
      child: AuraGlassPane(
        radius: aura.radii.pill,
        tint: fill,
        surface: aura.colors.surfaces.paper,
        frost: _glassFrost,
        press: AuraGlassPress(
          onTap: fab.onPressed,
          semanticLabel: fab.semanticLabel ?? <String>[?fab.label, ?fab.detail].join(' '),
          grow: _glassGrow,
          // The ink is on the fill: open, the pane keeps its tint, so what it shows still reads.
          openFrost: 1,
          contentKey: Object.hash(
            fab.variant,
            fab.icon,
            fab.label,
            fab.detail,
            fab.leading == null,
            ink,
            rtl,
            scaler,
          ),
          paintContent: paintFace,
        ),
        // The pane follows the box as the face changes, so the resize is inside it.
        child: AnimatedSize(
          duration: _reduceMotion ? Duration.zero : _resize,
          curve: aura.motion.decelerate,
          alignment: AlignmentDirectional.centerEnd,
          child: _SizeReporter(box: faceSize, child: face),
        ),
      ),
    );

    final String name = fab.semanticLabel ?? <String>[?fab.label, ?fab.detail].join(' ');
    return AuraPart.around(
      id: 'hit-area',
      child: Semantics(
        container: true,
        button: true,
        enabled: true,
        label: name,
        excludeSemantics: true,
        onTap: fab.onPressed,
        // The pane takes the touches on itself; the transparent ring round it is the button's too.
        child: Builder(
          builder: (BuildContext context) {
            bool downInRing = false;
            bool inRing(PointerEvent e) {
              final Size size = (context.findRenderObject()! as RenderBox).size;
              return !(Offset(hit, hit) & Size(size.width - 2 * hit, size.height - 2 * hit)).contains(
                e.localPosition,
              );
            }

            return Listener(
              behavior: HitTestBehavior.opaque,
              onPointerDown: (PointerDownEvent e) => downInRing = inRing(e),
              onPointerUp: (PointerUpEvent e) {
                if (downInRing && inRing(e)) fab.onPressed?.call();
                downInRing = false;
              },
              child: Padding(padding: EdgeInsets.all(hit), child: pane),
            );
          },
        ),
      ),
    );
  }
}
