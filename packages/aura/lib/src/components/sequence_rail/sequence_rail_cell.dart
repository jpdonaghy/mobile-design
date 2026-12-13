part of 'sequence_rail.dart';

/// One cell: a card as wide as its widest line, its kicker, label and amount, the press layer and
/// the focus ring (sequence-rail.md, Anatomy 3 to 6 and 8; States).
///
/// Folding by [p], the kicker and the amount line fold away in height and width and fade, and
/// the chosen cell's amount comes in beside its label (Folded). Choosing changes colours only:
/// every line keeps its type role, and the border is kept in the fill's colour.
class _Cell extends StatelessWidget {
  const _Cell({
    required this.item,
    required this.chosen,
    required this.p,
    required this.spoken,
    required this.focusNode,
    required this.tabStop,
    required this.onChoose,
    required this.onFocusChange,
    required this.onKicker,
    required this.onLabel,
    required this.onAmount,
  });

  final AuraSequenceItem<Object?> item;
  final bool chosen;

  /// The host's fold: 0 open, 1 folded.
  final double p;

  /// The cell's words aloud, with its place.
  final String spoken;
  final FocusNode focusNode;

  /// The rail's one Tab stop.
  final bool tabStop;
  final VoidCallback onChoose;
  final ValueChanged<bool> onFocusChange;

  /// The natural heights of the kicker line, the label line and the amount line, as laid out.
  final ValueChanged<double> onKicker, onLabel, onAmount;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final AuraColors colors = aura.colors;
    final AuraTypography type = aura.typography;
    final BorderRadius corners = BorderRadius.circular(aura.radii.md);
    final double open = 1 - p;

    // Chosen: the action colour's fill and border, and its ink; the quiet lines at 88% of it.
    final Color fill = chosen ? colors.brand.primary : colors.surfaces.surface;
    final Color edge = chosen ? colors.brand.primary : colors.hairlines.line;
    final Color ink = chosen ? colors.brand.ink : colors.ink.primary;
    final Color quiet = chosen
        ? colors.brand.ink.withValues(alpha: colors.brand.ink.a * _chosenQuietAlpha)
        : colors.ink.secondary;

    final String? kicker = item.kicker, amount = item.amount;
    // Only the chosen cell's amount comes in beside its label as the rail folds.
    final double beside = chosen ? p : 0;

    // Drawn bottom up, so the amount line comes before the label's amount in the tree and is the
    // piece a reader is shown first; the lines still start at the top of the cell.
    final Widget lines = Column(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.end,
      verticalDirection: VerticalDirection.up,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        if (amount != null) ...<Widget>[
          AuraPart(
            id: 'amount',
            child: AuraFold(
              factor: open,
              foldsWidth: true,
              child: AuraMeasureSize(
                onSize: (Size size) => onAmount(size.height),
                child: Opacity(opacity: open, child: _line(amount, type.metadata(color: quiet))),
              ),
            ),
          ),
          SizedBox(height: s.s1 * open),
        ],
        AuraMeasureSize(
          onSize: (Size size) => onLabel(size.height),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: <Widget>[
              Flexible(
                child: AuraPart(id: 'label', child: _line(item.label, type.label(color: ink))),
              ),
              if (amount != null)
                AuraPart(
                  id: 'amount',
                  child: AuraFold(
                    axis: Axis.horizontal,
                    factor: beside,
                    child: Opacity(
                      opacity: beside,
                      child: Padding(
                        padding: EdgeInsetsDirectional.only(start: s.s2),
                        child: _line(amount, type.metadata(color: quiet)),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        if (kicker != null) ...<Widget>[
          SizedBox(height: s.s1 * open),
          AuraPart(
            id: 'kicker',
            child: AuraFold(
              factor: open,
              foldsWidth: true,
              child: AuraMeasureSize(
                onSize: (Size size) => onKicker(size.height),
                child: Opacity(opacity: open, child: _line(kicker, type.kicker(color: quiet))),
              ),
            ),
          ),
        ],
      ],
    );

    final Widget card = AuraPart.around(
      id: 'cell',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                color: fill,
                border: Border.all(color: edge, width: _cellBorder),
                borderRadius: corners,
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: Padding(
        // The border is inside the box: the padding starts past it.
        padding: EdgeInsets.symmetric(
          horizontal: _cellBorder + s.s4,
          vertical: _cellBorder + s.s3 + (s.s2 - s.s3) * p,
        ),
        child: lines,
      ),
    );

    // One button per cell, chosen or not: the chosen one does nothing when pressed, so it takes
    // no press wash, no hover and no tap, and is still the rail's Tab stop.
    final VoidCallback? choose = chosen ? null : onChoose;
    return Semantics(
      container: true,
      button: true,
      enabled: true,
      selected: chosen,
      focusable: true,
      focused: focusNode.hasPrimaryFocus,
      label: spoken,
      onTap: choose,
      onFocus: defaultTargetPlatform != TargetPlatform.iOS ? focusNode.requestFocus : null,
      child: AuraFocusable(
        focusNode: focusNode,
        enabled: true,
        skipTraversal: !tabStop,
        onActivate: choose,
        onFocusChange: onFocusChange,
        includeSemantics: false,
        builder: (BuildContext context, bool focusVisible) => AuraFocusRing(
          visible: focusVisible,
          borderRadius: corners,
          child: ExcludeSemantics(
            child: AuraPressable(
              focusable: false,
              onTap: choose,
              borderRadius: corners,
              // A folded cell is under 44 tall: the strip gives it the strip's height to tap.
              enforceMinTapTarget: false,
              child: card,
            ),
          ),
        ),
      ),
    );
  }

  /// One line in its role and ink, with a fresh style so nothing round the rail limits or cuts
  /// it. A wrapped line is as wide as its longest line.
  static Widget _line(String text, TextStyle style) => DefaultTextStyle(
    style: style,
    child: Text(text, textWidthBasis: TextWidthBasis.longestLine),
  );
}
