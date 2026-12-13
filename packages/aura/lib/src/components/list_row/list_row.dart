import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../date_block/date_block.dart';
import '../divider/divider.dart';
import '../icon/icon.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../section_header_scope/section_header_scope.dart';
import '../value_primitives/value_primitives.dart';

/// The chevron's box (list-row.md, Sizes / Dimensions: Chevron 26). No token holds it.
const double _chevronSize = 26;

/// The rail's stroke (list-row.md, Variants: `rail`, 1 px).
const double _railWidth = 1;

/// The standard list row: a leading well, a title with up to three lines under it, and a value
/// at the end (list-row.md).
///
/// One row is one record. It pads its own sides by `padScreen` unless [contained], and draws a
/// full-width hairline under itself unless [last] or not [showDivider]. Give it [onTap] and the
/// whole row is one button, with a chevron at the end.
///
/// The leading slot shows one of, in this order: [dateBlock], [image], [svgAsset], [icon].
class AuraListRow extends StatelessWidget implements AuraTopInsetMarker {
  const AuraListRow({
    super.key,
    required this.title,
    this.titleMatch,
    this.titleBadge,
    this.badge,
    this.subtitle,
    this.meta,
    this.dateBlock,
    this.image,
    this.svgAsset,
    this.icon,
    this.iconBg,
    this.bareIcon = false,
    this.nested = false,
    this.rail = false,
    this.right,
    this.rightValue,
    this.rightFormatter,
    this.tweenRight = true,
    this.rightSub,
    this.trailing,
    this.onTap,
    this.semanticLabel,
    this.showChevron = true,
    this.reserveChevronSpace = false,
    this.titleMaxLines,
    this.quietTitle = false,
    this.groupTitle = false,
    this.contained = false,
    this.last = false,
    this.showDivider = true,
  }) : assert(right == null || rightValue == null, 'right and rightValue are exclusive'),
       assert(titleMaxLines == null || titleMaxLines > 0, 'titleMaxLines must be above 0'),
       assert(!(quietTitle && groupTitle), 'quietTitle and groupTitle are exclusive'),
       assert(!rail || nested, 'rail needs nested');

  /// The one primary fact, drawn as written.
  final String title;

  /// Every case-insensitive occurrence of this (trimmed) text in [title] takes `brand.primary`.
  final String? titleMatch;

  /// A chip after the title that wraps under it when the line is full.
  final Widget? titleBadge;

  /// A chip on its own line under the subtitle, or the title.
  final Widget? badge;

  /// The second line.
  final String? subtitle;

  /// The third line: where the record came from.
  final String? meta;

  /// A leading date block, as given.
  final AuraDateBlock? dateBlock;

  /// A leading picture, cut to a circle. Not read aloud.
  final ImageProvider? image;

  /// A one-colour SVG in a tile.
  final String? svgAsset;

  /// A line icon in a tile, or alone with [bareIcon].
  final AuraIconName? icon;

  /// The tile's fill; null is `surfaces.surface2`. Ignored by [image] and [dateBlock].
  final Color? iconBg;

  /// Draws [icon] without its tile, on the title's first line, 8 from the title.
  final bool bareIcon;

  /// Indents the row so its title sits under a bare-icon parent's title.
  final bool nested;

  /// A guide line down through the parent's glyph. Needs [nested].
  final bool rail;

  /// The end value. Exclusive with [rightValue].
  final String? right;

  /// The end value as a number that counts to each new value.
  final num? rightValue;

  /// Formats [rightValue] on every frame. Null: the plain number.
  final AuraNumberFormatter? rightFormatter;

  /// Counts [rightValue] to a new value; false shows it at once.
  final bool tweenRight;

  /// A line under the end value.
  final String? rightSub;

  /// A chip or cue pinned at the end, before the chevron.
  final Widget? trailing;

  /// Makes the whole row one button, with a chevron.
  final VoidCallback? onTap;

  /// What a tappable row says; null is [title]. Include what the badges and subtitle mean.
  final String? semanticLabel;

  /// Shows the chevron on a tappable row.
  final bool showChevron;

  /// Keeps a hidden chevron's space, so rows line up.
  final bool reserveChevronSpace;

  /// Caps the title's lines, with an ellipsis. Null: the title wraps freely.
  final int? titleMaxLines;

  /// The title at body weight, for dense indexes of peer rows.
  final bool quietTitle;

  /// A group row: a bare icon takes `ink.primary`.
  final bool groupTitle;

  /// The container owns the side inset: no padding of the row's own at the sides.
  final bool contained;

  /// The last row: no hairline, and a [rail] stops at the middle of the row.
  final bool last;

  /// Draws the hairline, wherever the row sits.
  final bool showDivider;

  /// A preceding section header counts the row's top padding as its own gap
  /// (section-header-scope.md, Contract 1).
  @override
  double topInset(AuraThemeData aura) => aura.spacing.s3;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final typography = aura.typography;
    final TextScaler scaler = MediaQuery.textScalerOf(context);

    final double gutter = contained ? 0 : spacing.padScreen;
    final double start = nested ? gutter + spacing.listRowIcon + spacing.s2 : gutter;
    final bool tappable = onTap != null;
    final bool chevron = tappable && showChevron;
    final TextStyle titleStyle = quietTitle ? typography.body : typography.label;
    final double titleSize = titleStyle.fontSize!;
    // Large text moves the end column under the text, so nothing is squeezed.
    final bool stacked = scaler.scale(titleSize) / titleSize >= spacing.rowStackTextScale;

    final Widget? leading = _leading(aura);
    final bool bare = leading == null && icon != null && bareIcon;

    final Widget textColumn = AuraPart.around(
      id: 'text-column',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          _titleLine(aura, titleStyle),
          if (subtitle != null) ...<Widget>[
            SizedBox(height: spacing.listRowLineGap),
            AuraPart(
              id: 'subtitle',
              child: Text(subtitle!, style: typography.bodySmall(color: colors.ink.secondary)),
            ),
          ],
          if (badge != null) ...<Widget>[SizedBox(height: spacing.s2), AuraPart(id: 'badge', child: badge!)],
          if (meta != null) ...<Widget>[
            SizedBox(height: spacing.s1),
            AuraPart(
              id: 'meta',
              child: Text(meta!, style: typography.bodySmall(color: colors.ink.secondary)),
            ),
          ],
        ],
      ),
    );

    final Widget? end = _rightColumn(aura, stacked: stacked);
    final Widget? trailingPart = trailing == null ? null : AuraPart(id: 'trailing', child: trailing!);

    Widget body = textColumn;
    if (stacked && (end != null || trailingPart != null)) {
      body = Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          textColumn,
          SizedBox(height: spacing.listRowLineGap),
          Wrap(
            spacing: spacing.s2,
            runSpacing: spacing.listRowLineGap,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: <Widget>[?end, ?trailingPart],
          ),
        ],
      );
    }
    if (bare) {
      // The glyph rides the title's first line, whatever the text column's height.
      body = Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          AuraPart(
            id: 'leading-slot',
            child: _BareGlyph(
              icon: icon!,
              color: groupTitle ? colors.ink.primary : colors.ink.secondary,
              line: math.max(scaler.scale(titleSize) * titleStyle.height!, spacing.listRowIcon),
            ),
          ),
          SizedBox(width: spacing.s2),
          Expanded(child: body),
        ],
      );
    }

    final Widget content = Row(
      children: <Widget>[
        if (leading != null) ...<Widget>[
          AuraPart(id: 'leading-slot', child: leading),
          SizedBox(width: spacing.s3),
        ],
        Expanded(child: body),
        if (!stacked && end != null) ...<Widget>[SizedBox(width: spacing.s2), end],
        if (!stacked && trailingPart != null) ...<Widget>[SizedBox(width: spacing.s2), trailingPart],
        if (chevron || reserveChevronSpace) ...<Widget>[
          SizedBox(width: spacing.s2),
          SizedBox(
            width: _chevronSize,
            // Centred on the row without adding to its height: 12 + 26 + 12 would pass a compact
            // row's 48.
            height: 0,
            child: chevron
                ? OverflowBox(
                    maxHeight: _chevronSize,
                    child: AuraPart(
                      id: 'chevron',
                      child: AuraIcon(
                        name: AuraIconName.chevron,
                        size: _chevronSize,
                        color: colors.ink.quaternary,
                      ),
                    ),
                  )
                : null,
          ),
        ],
      ],
    );

    // A fresh text style: nothing from the surroundings (a line limit, a decoration) reaches the
    // row's text.
    final Widget padded = DefaultTextStyle(
      style: typography.body(color: colors.ink.primary),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: spacing.rowH),
        child: Padding(
          padding: EdgeInsetsDirectional.fromSTEB(start, spacing.s3, gutter, spacing.s3),
          child: content,
        ),
      ),
    );

    final Widget row = tappable
        ? AuraPressable(
            onTap: onTap,
            treatment: AuraPressTreatment.tint,
            semanticLabel: semanticLabel ?? title,
            excludeChildSemantics: true,
            // The row is at least `rowH` tall and full width, so it clears every floor.
            enforceMinTapTarget: false,
            // The row ring (focus-and-keyboard.md, Rows).
            focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
                AuraRowFocus(visible: focusVisible, contained: contained, child: _Surface(child: child)),
            child: padded,
          )
        : Semantics(container: true, child: _Surface(child: padded));

    final bool divider = showDivider && !last;
    return Stack(
      children: <Widget>[
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            row,
            if (divider) const AuraPart(id: 'bottom-hairline', child: AuraDivider(y: 0)),
          ],
        ),
        if (rail)
          // Centred on the parent's glyph, over the fill and the hairline so the line runs on.
          PositionedDirectional(
            start: gutter + spacing.listRowIcon / 2 - _railWidth / 2,
            top: 0,
            bottom: 0,
            width: _railWidth,
            child: IgnorePointer(
              child: FractionallySizedBox(
                heightFactor: last ? 0.5 : 1,
                alignment: Alignment.topCenter,
                child: AuraPart(
                  id: 'rail',
                  child: ColoredBox(color: colors.hairlines.lineStrong),
                ),
              ),
            ),
          ),
      ],
    );
  }

  /// The leading well, by precedence; null for none or a bare icon (list-row.md, Variants).
  Widget? _leading(AuraThemeData aura) {
    final double well = aura.spacing.listRowWell;
    final Color tile = iconBg ?? aura.colors.surfaces.surface2;
    if (dateBlock != null) return dateBlock;
    if (image != null) {
      return ClipOval(
        child: Image(image: image!, width: well, height: well, fit: BoxFit.cover, excludeFromSemantics: true),
      );
    }
    if (svgAsset != null) {
      // The package has no SVG renderer yet: the tile keeps the glyph's 20 x 20 place empty.
      return _Tile(
        side: well,
        fill: tile,
        radius: aura.radii.md,
        child: SizedBox.square(dimension: aura.spacing.s5),
      );
    }
    if (icon != null && !bareIcon) {
      return _Tile(
        side: well,
        fill: tile,
        radius: aura.radii.md,
        child: AuraIcon(name: icon!, size: aura.spacing.listRowIcon, color: aura.colors.ink.secondary),
      );
    }
    return null;
  }

  /// The title, with its badge wrapping after it (list-row.md, Sizes / Dimensions: `titleBadge`).
  Widget _titleLine(AuraThemeData aura, TextStyle role) {
    final Widget text = AuraPart(
      id: 'title',
      child: Text.rich(
        _matched(
          title,
          titleMatch,
          role(color: nested ? aura.colors.ink.secondary : aura.colors.ink.primary),
          aura.colors.brand.primary,
        ),
        maxLines: titleMaxLines,
        overflow: titleMaxLines == null ? null : TextOverflow.ellipsis,
      ),
    );
    if (titleBadge == null) return text;
    return Wrap(
      spacing: aura.spacing.s2,
      runSpacing: aura.spacing.s1,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: <Widget>[
        text,
        AuraPart(id: 'title-badge', child: titleBadge!),
      ],
    );
  }

  /// The end value over its sub line; start-aligned when stacked under the text.
  Widget? _rightColumn(AuraThemeData aura, {required bool stacked}) {
    final bool value = right != null || rightValue != null;
    if (!value && rightSub == null) return null;
    final typography = aura.typography;
    final Color ink = aura.colors.ink.primary;
    final TextAlign align = stacked ? TextAlign.start : TextAlign.end;
    return AuraPart.around(
      id: 'right-column',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: stacked ? CrossAxisAlignment.start : CrossAxisAlignment.end,
        children: <Widget>[
          if (right != null)
            AuraPart(
              id: 'right-value',
              child: Text.rich(
                typography.tabularSpan(right!, typography.tabular(typography.label)(color: ink)),
                textAlign: align,
              ),
            ),
          if (rightValue != null)
            AuraPart(
              id: 'right-value',
              child: AuraTweenNumber(
                value: rightValue!,
                formatter: rightFormatter,
                style: typography.label(color: ink),
                textAlign: align,
                tween: tweenRight,
              ),
            ),
          if (rightSub != null) ...<Widget>[
            if (value) SizedBox(height: aura.spacing.listRowLineGap),
            AuraPart(
              id: 'right-sub',
              child: Text(
                rightSub!,
                style: typography.bodySmall(color: aura.colors.ink.secondary),
                textAlign: align,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// [text] with every case-insensitive occurrence of the trimmed [match] in [matchInk]; family,
/// size, weight and tracking unchanged (list-row.md, Variants: `titleMatch`).
TextSpan _matched(String text, String? match, TextStyle style, Color matchInk) {
  final String needle = match?.trim() ?? '';
  if (needle.isEmpty) return TextSpan(text: text, style: style);
  // Matching on the title itself keeps its casing and its indices.
  final List<RegExpMatch> found = RegExp(
    RegExp.escape(needle),
    caseSensitive: false,
  ).allMatches(text).toList();
  if (found.isEmpty) return TextSpan(text: text, style: style);
  final TextStyle emphasis = TextStyle(color: matchInk);
  final List<InlineSpan> spans = <InlineSpan>[];
  int at = 0;
  for (final RegExpMatch m in found) {
    if (m.start > at) spans.add(TextSpan(text: text.substring(at, m.start)));
    spans.add(TextSpan(text: text.substring(m.start, m.end), style: emphasis));
    at = m.end;
  }
  if (at < text.length) spans.add(TextSpan(text: text.substring(at)));
  return TextSpan(style: style, children: spans);
}

/// The row surface: the part the gallery names (list-row.md, Anatomy 1). Focus is the row ring,
/// handed to the pressable.
class _Surface extends StatelessWidget {
  const _Surface({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => AuraPart.around(id: 'row-surface', child: child);
}

/// The 40 x 40 tile behind an icon or SVG (list-row.md, Variants).
class _Tile extends StatelessWidget {
  const _Tile({required this.side, required this.fill, required this.radius, required this.child});

  final double side;
  final Color fill;
  final double radius;
  final Widget child;

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: side,
    child: DecoratedBox(
      decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(radius)),
      child: Center(child: child),
    ),
  );
}

/// A tile-less glyph in a box one title line tall, centred on that line; a new glyph
/// cross-fades in place (list-row.md, Variants: `bareIcon`; Motion).
class _BareGlyph extends StatelessWidget {
  const _BareGlyph({required this.icon, required this.color, required this.line});

  final AuraIconName icon;
  final Color color;
  final double line;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final motion = aura.motion;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final double glyph = aura.spacing.listRowIcon;
    return SizedBox(
      width: glyph,
      height: line,
      child: Center(
        child: AnimatedSwitcher(
          duration: reduceMotion ? Duration.zero : motion.durFast,
          switchInCurve: motion.easeOut,
          switchOutCurve: motion.easeOut,
          child: AuraIcon(key: ValueKey<AuraIconName>(icon), name: icon, size: glyph, color: color),
        ),
      ),
    );
  }
}
