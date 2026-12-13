import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The closing rule above the total row (table.md, Sizes / Dimensions: Total rule).
const double _totalRuleWidth = 1.5;

/// Every other rule (table.md, Sizes / Dimensions: Hairline).
const double _hairlineWidth = 1;

/// How a column's cells sit in the column (table.md, Variants: Column `align`).
enum AuraTableAlign {
  /// The reading start: left in left to right, right in right to left.
  start,

  /// The reading end; use with `mono` for numbers.
  end,

  /// Centred.
  center,
}

/// One column of an [AuraTable] (table.md, API).
@immutable
class AuraTableColumn {
  const AuraTableColumn({
    required this.key,
    required this.label,
    this.align = AuraTableAlign.start,
    this.mono = false,
  });

  /// The key that picks this column's value out of each row.
  final String key;

  /// The column's header text, drawn as written.
  final String label;

  final AuraTableAlign align;

  /// Body cells in primary ink with tabular digits.
  final bool mono;
}

/// A table that runs edge to edge, with aligned columns and even-width digits (table.md).
///
/// No card, shadow, border or corner: hairlines cross the whole width and the text sits inside
/// the side margin. Columns share the width equally. Static display only.
class AuraTable extends StatelessWidget {
  const AuraTable({
    super.key,
    required this.columns,
    required this.rows,
    this.dense = false,
    this.total,
  });

  final List<AuraTableColumn> columns;

  /// One map per record, keyed by column key. A missing key draws an empty cell.
  final List<Map<String, String>> rows;

  /// No minimum row height and tighter vertical padding, header and body alike.
  final bool dense;

  /// A summary row, keyed like [rows].
  final Map<String, String>? total;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final TextStyle labelSmall = aura.typography.labelSmall;
    final double vertical = dense ? spacing.s2 : spacing.s3;
    final double? minHeight = dense ? null : spacing.rowH;
    final EdgeInsetsDirectional padding = EdgeInsetsDirectional.symmetric(
      horizontal: spacing.padScreen,
      vertical: vertical,
    );

    Widget rule(String part, double width, Color color) => AuraPart(
      id: part,
      child: SizedBox(height: width, width: double.infinity, child: ColoredBox(color: color)),
    );

    Widget row({
      required Map<String, String> values,
      required TextStyle Function(AuraTableColumn) style,
      double? minHeight,
    }) {
      Widget line = Padding(
        padding: padding,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            for (final AuraTableColumn column in columns)
              Expanded(
                child: Text(
                  values[column.key] ?? '',
                  style: style(column),
                  textAlign: switch (column.align) {
                    AuraTableAlign.start => TextAlign.start,
                    AuraTableAlign.end => TextAlign.end,
                    AuraTableAlign.center => TextAlign.center,
                  },
                ),
              ),
          ],
        ),
      );
      if (minHeight != null) {
        line = ConstrainedBox(
          constraints: BoxConstraints(minHeight: minHeight),
          child: Align(alignment: AlignmentDirectional.centerStart, child: line),
        );
      }
      return line;
    }

    TextStyle bodyStyle(AuraTableColumn c) {
      final TextStyle base = labelSmall(color: c.mono ? colors.ink.primary : colors.ink.secondary);
      return c.mono ? aura.typography.tabular(base) : base;
    }

    TextStyle totalStyle(AuraTableColumn c) {
      final TextStyle base = labelSmall(color: colors.ink.primary);
      return c.mono ? aura.typography.tabular(base) : base;
    }

    final Map<String, String> headerValues = <String, String>{
      for (final AuraTableColumn c in columns) c.key: c.label,
    };

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        AuraPart(
          id: 'header-row',
          child: row(
            values: headerValues,
            style: (_) => aura.typography.kicker(color: colors.ink.secondary),
          ),
        ),
        rule('header-hairline', _hairlineWidth, colors.hairlines.line),
        for (int i = 0; i < rows.length; i++) ...<Widget>[
          AuraPart(
            id: 'body-row',
            child: row(values: rows[i], style: bodyStyle, minHeight: minHeight),
          ),
          // Lines fall between rows only: no closing line unless a total follows.
          if (i < rows.length - 1)
            rule('row-hairline', _hairlineWidth, colors.hairlines.line),
        ],
        if (total != null) ...<Widget>[
          rule('total-rule', _totalRuleWidth, colors.hairlines.lineStrong),
          AuraPart.around(
            id: 'total-row',
            builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
              decoration: drawn ? BoxDecoration(color: colors.surfaces.canvas) : const BoxDecoration(),
              child: child,
            ),
            child: row(values: total!, style: totalStyle, minHeight: minHeight),
          ),
          rule('closing-hairline', _hairlineWidth, colors.hairlines.line),
        ],
      ],
    );
  }
}
