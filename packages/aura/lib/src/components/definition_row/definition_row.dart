import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../divider/divider.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../section_header_scope/section_header_scope.dart';
import '../value_primitives/value_primitives.dart';

/// The chevron's size (definition-row.md, Sizes / Dimensions: Chevron).
const double _chevronSize = 26;

/// The height the chevron takes in layout: one text line (definition-row.md, Typography: 16/24).
const double _chevronSlot = 24;

/// The hairline's thickness (definition-row.md, Sizes / Dimensions: Hairline).
const double _hairlineWidth = 1;

/// The gap between the value and the `sub` line below it: `s1/4` (definition-row.md, Sizes /
/// Dimensions). Held here because no spacing token is that small.
const double _subGap = 1;

/// First-strong isolate marks (definition-row.md, Variants: `valueDirection`).
final String _isolateStart = String.fromCharCode(0x2068), _isolateEnd = String.fromCharCode(0x2069);

/// How the value is typeset (definition-row.md, Variants: `format`).
enum AuraDefinitionRowFormat {
  /// One line, ellipsized unless the value may wrap.
  text,

  /// Tabular digits; the value never truncates.
  amount,
}

/// The colour of the value (definition-row.md, Variants: `valueTone`).
enum AuraDefinitionRowValueTone { neutral, positive, negative }

/// Whether a text keeps its own order inside the row (definition-row.md, Variants).
enum AuraDefinitionRowDirection {
  /// As written.
  contextual,

  /// Wrapped in first-strong isolates, so dates, ranges and times keep their order in RTL.
  isolated,
}

/// One fact about a record: a name at the start and its value at the end, with a hairline below
/// (definition-row.md).
///
/// With [onTap] the whole row is a button and shows a chevron. With only [onLongPress] it is
/// pressable and shows none. With neither it is inert.
class AuraDefinitionRow extends StatelessWidget implements AuraTopInsetMarker {
  const AuraDefinitionRow({
    super.key,
    required this.term,
    required this.value,
    this.sub,
    this.format = AuraDefinitionRowFormat.text,
    this.valueTone = AuraDefinitionRowValueTone.neutral,
    this.valueDirection = AuraDefinitionRowDirection.contextual,
    this.valueSemanticLabel,
    this.trailing,
    this.trailingSemanticLabel,
    this.trailingDirection = AuraDefinitionRowDirection.contextual,
    this.wrapValue = false,
    this.semanticLabel,
    this.insetDivider = false,
    this.contained = false,
    this.emphasized = false,
    this.onTap,
    this.onLongPress,
    this.last = false,
  });

  final String term;
  final String value;

  /// A one-line qualifier under the value.
  final String? sub;

  final AuraDefinitionRowFormat format;
  final AuraDefinitionRowValueTone valueTone;
  final AuraDefinitionRowDirection valueDirection;

  /// Spoken in place of [value].
  final String? valueSemanticLabel;

  /// A compact figure after the value.
  final String? trailing;

  /// Spoken in place of [trailing].
  final String? trailingSemanticLabel;

  final AuraDefinitionRowDirection trailingDirection;

  /// Lets a `text` value wrap instead of ending in an ellipsis.
  final bool wrapValue;

  /// Spoken for the whole row; null joins term, value, sub and trailing.
  final String? semanticLabel;

  /// Pads the hairline by the gutter on each side.
  final bool insetDivider;

  /// Takes no gutter of its own.
  final bool contained;

  /// Promotes the term, for a total row.
  final bool emphasized;

  /// Makes the row a button and shows the chevron.
  final VoidCallback? onTap;

  /// Makes the row pressable, with no chevron.
  final VoidCallback? onLongPress;

  /// Draws no hairline.
  final bool last;

  bool get _pressable => onTap != null || onLongPress != null;

  /// A row leaves `s3` above its first line (section-header-scope.md, Contract 1).
  @override
  double topInset(AuraThemeData aura) => aura.spacing.s3;

  String get _spoken =>
      semanticLabel ??
      <String>[
        term,
        valueSemanticLabel ?? value,
        ?sub,
        if (trailing != null) trailingSemanticLabel ?? trailing!,
      ].join(', ');

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final double padX = contained ? 0 : spacing.padScreen;
    final bool stacked = MediaQuery.textScalerOf(context).scale(1) >= spacing.rowStackTextScale;

    final Widget content = ConstrainedBox(
      constraints: BoxConstraints(minHeight: spacing.rowH),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: padX, vertical: spacing.s3),
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints constraints) => _body(aura, constraints, stacked),
        ),
      ),
    );

    final Widget line = PositionedDirectional(
      start: insetDivider ? padX : 0,
      end: insetDivider ? padX : 0,
      bottom: 0,
      height: _hairlineWidth,
      child: AuraPart(
        id: 'hairline',
        child: const AuraDivider(y: 0),
      ),
    );
    final Widget row = Stack(children: <Widget>[content, if (!last) line]);

    final Widget result = _pressable
        ? AuraPressable(
            onTap: onTap,
            onLongPress: onLongPress,
            treatment: AuraPressTreatment.tint,
            haptic: AuraPressHaptic.selection,
            semanticLabel: _spoken,
            excludeChildSemantics: true,
            // A row is at least 48 tall.
            enforceMinTapTarget: false,
            focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
                AuraRowFocus(visible: focusVisible, contained: contained, child: child),
            child: row,
          )
        : Semantics(container: true, label: _spoken, excludeSemantics: true, child: row);
    return result;
  }

  Widget _body(AuraThemeData aura, BoxConstraints constraints, bool stacked) {
    final AuraSpacing spacing = aura.spacing;
    final AuraTypography type = aura.typography;
    final colors = aura.colors;

    final Color valueInk = switch (valueTone) {
      AuraDefinitionRowValueTone.neutral => colors.ink.primary,
      AuraDefinitionRowValueTone.positive => colors.positive.color,
      AuraDefinitionRowValueTone.negative => colors.negative.color,
    };
    final bool amount = format == AuraDefinitionRowFormat.amount;
    final bool wraps = amount || wrapValue;

    final Widget termText = AuraPart(
      id: 'term',
      child: Text(
        term,
        style: emphasized
            ? type.emphasis(color: colors.ink.primary)
            : type.pairLabel(color: colors.ink.secondary),
        maxLines: stacked ? null : 2,
        overflow: stacked ? TextOverflow.clip : TextOverflow.ellipsis,
      ),
    );

    final TextStyle valueStyle = amount
        ? type.tabular(type.label(color: valueInk))
        : type.label(color: valueInk);
    final CrossAxisAlignment edge = stacked ? CrossAxisAlignment.start : CrossAxisAlignment.end;
    final TextAlign align = stacked ? TextAlign.start : TextAlign.end;

    final Widget valueText = AuraPart(
      id: 'value',
      child: Text.rich(
        type.tabularSpan(_isolate(value, valueDirection), valueStyle),
        textAlign: align,
        maxLines: wraps ? null : 1,
        overflow: wraps ? TextOverflow.clip : TextOverflow.ellipsis,
      ),
    );
    final Widget? trailingText = trailing == null
        ? null
        : AuraPart(
            id: 'trailing',
            child: Text.rich(
              type.tabularSpan(
                _isolate(trailing!, trailingDirection),
                type.metadata(color: colors.ink.primary),
              ),
              textAlign: align,
            ),
          );

    final Widget block = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: edge,
      children: <Widget>[
        Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: <Widget>[
            Flexible(child: valueText),
            if (trailingText != null) ...<Widget>[SizedBox(width: spacing.s3), trailingText],
          ],
        ),
        if (sub != null) ...<Widget>[
          const SizedBox(height: _subGap),
          AuraPart(
            id: 'sub',
            child: Text(
              sub!,
              style: type.bodySmall(color: colors.ink.secondary),
              textAlign: align,
            ),
          ),
        ],
      ],
    );

    final Widget? chevron = onTap == null
        ? null
        : Padding(
            padding: EdgeInsetsDirectional.only(start: spacing.s2),
            // The glyph is taller than a line; it overflows its slot so a compact row stays 48.
            child: SizedBox(
              width: _chevronSize,
              height: _chevronSlot,
              child: OverflowBox(
                maxHeight: _chevronSize,
                child: AuraPart(
                  id: 'chevron',
                  child: AuraIcon(
                    name: AuraIconName.chevron,
                    size: _chevronSize,
                    color: colors.ink.quaternary,
                  ),
                ),
              ),
            ),
          );

    if (stacked) {
      // Term, a small gap, then the value block, all at the start; the chevron stays at the end.
      final Widget stack = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          termText,
          SizedBox(height: spacing.s1),
          block,
        ],
      );
      return Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: <Widget>[
          Expanded(
            child: Align(alignment: AlignmentDirectional.centerStart, child: stack),
          ),
          ?chevron,
        ],
      );
    }

    final bool bounded = constraints.hasBoundedWidth;
    final Widget capped = bounded
        ? ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: constraints.maxWidth * spacing.definitionRowValueMaxWidthFraction,
            ),
            child: block,
          )
        : block;
    return Row(
      mainAxisSize: bounded ? MainAxisSize.max : MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: <Widget>[
        bounded ? Expanded(child: termText) : Flexible(child: termText),
        SizedBox(width: spacing.s2),
        capped,
        ?chevron,
      ],
    );
  }

  static String _isolate(String text, AuraDefinitionRowDirection direction) =>
      direction == AuraDefinitionRowDirection.isolated ? '$_isolateStart$text$_isolateEnd' : text;
}
