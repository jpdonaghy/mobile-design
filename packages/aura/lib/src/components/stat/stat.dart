import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../value_primitives/value_primitives.dart';

/// The chevron's size (stat.md, Typography and ink: Chevron "icon 22").
const double _chevronSize = 22;

/// The tile's top and bottom padding is `s3` plus this (stat.md, Variants: "s3 + 2 = 14").
const double _tileExtraPadY = 2;

/// The flat kind's leading hairline (stat.md, Variants).
const double _hairlineWidth = 1;

/// What an empty value shows (stat.md, Typography and ink: Empty value).
const String _emptyValue = '—';

/// The two surface treatments (stat.md, Variants).
enum AuraStatVariant {
  /// A tinted rounded tile with no border or shadow.
  tile,

  /// No fill, for a row of figures; optionally a hairline at its start edge.
  flat,
}

/// How the stack of label, value and sub is aligned (stat.md, Variants).
enum AuraStatAlignment {
  /// At the logical start.
  start,

  /// Centred.
  center,
}

/// One labelled figure (stat.md): a label over a large value, with an optional sub line.
///
/// Give it [value] (already formatted) or [numericValue] (animated in place on change), not
/// both. With neither, or an empty [value], it shows an em dash. A tile with [onTap] is one
/// button with a chevron; a flat stat never takes a press.
class AuraStat extends StatelessWidget {
  const AuraStat({
    super.key,
    required this.label,
    this.value,
    this.numericValue,
    this.valueFormatter,
    this.tweenValue = true,
    this.sub,
    this.tint,
    this.onTap,
    this.variant = AuraStatVariant.tile,
    this.divider = false,
    this.alignment = AuraStatAlignment.start,
    this.semanticsLabel,
  }) : assert(value == null || numericValue == null, 'value and numericValue are exclusive');

  /// The caption over the figure.
  final String label;

  /// A pre-formatted figure. Null or empty shows an em dash.
  final String? value;

  /// A raw figure that counts to a new value when it changes.
  final num? numericValue;

  /// Formats [numericValue]; null prints a whole value as an integer, else the plain double.
  final AuraNumberFormatter? valueFormatter;

  /// Whether [numericValue] counts to a change instead of jumping.
  final bool tweenValue;

  /// The short line under the figure.
  final String? sub;

  /// The colour of [sub] alone, for a genuine judgment.
  final Color? tint;

  /// Tile only: makes the whole tile a button with a chevron.
  final VoidCallback? onTap;

  final AuraStatVariant variant;

  /// Flat only: a hairline at the start edge.
  final bool divider;

  final AuraStatAlignment alignment;

  /// What a screen reader says for a tappable tile; null is "label, value".
  final String? semanticsLabel;

  bool get _tile => variant == AuraStatVariant.tile;
  bool get _tappable => _tile && onTap != null;
  bool get _centered => alignment == AuraStatAlignment.center;

  String _plain(num v) => v.isFinite && v == v.truncate() ? v.truncate().toString() : v.toString();

  /// The figure as written, for the spoken label; null when empty.
  String? get _written {
    final num? n = numericValue;
    if (n != null) return (valueFormatter ?? _plain)(n);
    final String? v = value;
    return v == null || v.isEmpty ? null : v;
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final BorderRadius corners = BorderRadius.circular(aura.radii.md);
    final bool tappable = _tappable;

    final Widget body = LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final bool bounded = constraints.hasBoundedWidth;
        final Widget stack = _Stack(
          label: label,
          written: _written,
          numericValue: numericValue,
          valueFormatter: valueFormatter,
          tween: tweenValue,
          sub: sub,
          tint: tint,
          centered: _centered,
          bounded: bounded,
        );
        final Widget content = tappable
            ? Row(
                mainAxisSize: bounded ? MainAxisSize.max : MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: <Widget>[
                  bounded ? Expanded(child: stack) : stack,
                  SizedBox(width: aura.spacing.s2),
                  AuraPart(
                    id: 'chevron',
                    child: AuraIcon(
                      name: AuraIconName.chevron,
                      size: _chevronSize,
                      color: aura.colors.ink.tertiary,
                    ),
                  ),
                ],
              )
            : stack;
        return _tile ? _tilePadding(aura, content) : _flatPadding(aura, content);
      },
    );

    final Widget surface = _tile
        ? AuraPart.around(
            id: 'container',
            builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
              decoration: drawn
                  ? BoxDecoration(color: aura.colors.surfaces.surface2, borderRadius: corners)
                  : const BoxDecoration(),
              child: child,
            ),
            child: body,
          )
        : AuraPart.around(
            id: 'container',
            builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
              decoration: drawn && divider
                  ? BoxDecoration(
                      border: BorderDirectional(
                        start: BorderSide(color: aura.colors.hairlines.line, width: _hairlineWidth),
                      ),
                    )
                  : const BoxDecoration(),
              child: child,
            ),
            child: body,
          );

    if (!tappable) return surface;
    return AuraPressable(
      onTap: onTap,
      treatment: AuraPressTreatment.tint,
      borderRadius: corners,
      semanticLabel: semanticsLabel ?? '$label, ${_written ?? _emptyValue}',
      excludeChildSemantics: true,
      child: surface,
    );
  }

  Widget _tilePadding(AuraThemeData aura, Widget child) => Padding(
    padding: EdgeInsetsDirectional.symmetric(
      horizontal: aura.spacing.s3,
      vertical: aura.spacing.s3 + _tileExtraPadY,
    ),
    child: child,
  );

  Widget _flatPadding(AuraThemeData aura, Widget child) => Padding(
    padding: divider || _centered
        ? EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.s2)
        : EdgeInsetsDirectional.only(end: aura.spacing.s2),
    child: child,
  );
}

/// Label, value and sub, one above the other (stat.md, Anatomy 2 to 4; Sizes / Dimensions).
class _Stack extends StatelessWidget {
  const _Stack({
    required this.label,
    required this.written,
    required this.numericValue,
    required this.valueFormatter,
    required this.tween,
    required this.sub,
    required this.tint,
    required this.centered,
    required this.bounded,
  });

  final String label;
  final String? written;
  final num? numericValue;
  final AuraNumberFormatter? valueFormatter;
  final bool tween;
  final String? sub;
  final Color? tint;
  final bool centered;
  final bool bounded;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraTypography type = aura.typography;
    final ink = aura.colors.ink;
    final TextAlign align = centered ? TextAlign.center : TextAlign.start;
    final double gap = aura.spacing.s1;
    final bool empty = numericValue == null && written == null;

    final Widget figure = empty
        ? Text.rich(
            type.tabularSpan(_emptyValue, type.figure.copyWith(color: ink.secondary)),
            textAlign: align,
          )
        : numericValue != null
        ? AuraTweenNumber(
            value: numericValue!,
            formatter: valueFormatter,
            style: type.figure.copyWith(color: ink.primary),
            textAlign: align,
            tween: tween,
          )
        : Text.rich(type.tabularSpan(written!, type.figure.copyWith(color: ink.primary)), textAlign: align);

    final String? line = sub == null || sub!.isEmpty ? null : sub;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: !bounded
          ? (centered ? CrossAxisAlignment.center : CrossAxisAlignment.start)
          : CrossAxisAlignment.stretch,
      children: <Widget>[
        AuraPart(
          id: 'label',
          child: Text(
            label,
            textAlign: align,
            style: type.kicker.copyWith(color: ink.secondary),
          ),
        ),
        SizedBox(height: gap),
        AuraPart(id: 'value', child: figure),
        if (line != null) ...<Widget>[
          SizedBox(height: gap),
          AuraPart(
            id: 'sub',
            child: Text(
              line,
              textAlign: align,
              style: type.bodySmall.copyWith(color: tint ?? ink.secondary),
            ),
          ),
        ],
      ],
    );
  }
}
