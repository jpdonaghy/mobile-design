import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../divider/divider.dart';
import '../part/part.dart';

/// Which body padding the container uses (section-container.md, Variants).
enum AuraSectionContainerVariant {
  /// `padCard` on every side.
  content,

  /// `padCard` at the sides and `s1` above and below, for rows that pad themselves.
  rows,
}

/// A plain surface for one bounded module about what the page is showing (section-container.md).
///
/// It is styled like a card, is never tapped as a whole and never nests. With [footer] it adds a
/// gap, an inset rule and the footer slot after the body.
class AuraSectionContainer extends StatelessWidget {
  const AuraSectionContainer({
    super.key,
    required this.child,
    this.footer,
    this.variant = AuraSectionContainerVariant.content,
  });

  /// The module body.
  final Widget child;

  /// The footer slot, expected to be an `AuraSectionFooter`.
  final Widget? footer;

  /// The body padding.
  final AuraSectionContainerVariant variant;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final tokens = aura.card;
    final spacing = aura.spacing;
    final BorderRadius corners = BorderRadius.circular(aura.radii.lg);

    final double pad = spacing.padCard;
    final double vertical = variant == AuraSectionContainerVariant.rows ? spacing.s1 : pad;
    final bool hasFooter = footer != null;
    final EdgeInsetsDirectional bodyPadding = EdgeInsetsDirectional.fromSTEB(
      pad,
      vertical,
      pad,
      hasFooter ? 0 : vertical,
    );

    final Widget body = AuraPart(
      id: 'body',
      child: Padding(padding: bodyPadding, child: child),
    );

    final Widget content = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        body,
        if (hasFooter) ...<Widget>[
          SizedBox(height: spacing.sectionFooterBeforeRule),
          Padding(
            padding: EdgeInsetsDirectional.symmetric(horizontal: pad),
            child: const AuraPart(id: 'divider', child: AuraDivider(y: 0)),
          ),
          SizedBox(height: spacing.sectionFooterAfterRule),
          Padding(
            padding: EdgeInsetsDirectional.only(
              start: pad,
              end: pad,
              bottom: spacing.sectionFooterBottomInset,
            ),
            child: AuraPart(id: 'footer', child: footer!),
          ),
        ],
      ],
    );

    // The surface paints outside the clip so the shadow is not cut; the border paints over the
    // clipped content, inside the box.
    return Semantics(
      container: true,
      child: AuraPart.around(
        id: 'surface',
        builder: (BuildContext context, bool drawn, Widget inner) => DecoratedBox(
          decoration: drawn
              ? BoxDecoration(color: tokens.background, borderRadius: corners, boxShadow: tokens.shadow)
              : const BoxDecoration(),
          child: DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: drawn
                ? BoxDecoration(
                    borderRadius: corners,
                    border: Border.all(color: tokens.borderColor, width: tokens.borderWidth),
                  )
                : const BoxDecoration(),
            child: inner,
          ),
        ),
        child: ClipRRect(borderRadius: corners, child: content),
      ),
    );
  }
}
