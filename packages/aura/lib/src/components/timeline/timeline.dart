import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../badge/badge.dart';
import '../date_block/date_block.dart';
import '../divider/divider.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../section_header/section_header.dart';
import '../section_header_scope/section_header_scope.dart';
import '../value_primitives/value_primitives.dart';

/// The trailing icon, and the height of the slot it sits in (timeline.md, Sizes / Dimensions:
/// Trailing icon slot). No token holds it.
const double _iconSize = 26;

/// A value written as this alone means nothing is there: it is drawn quieter and never spoken
/// (timeline.md, Typography and ink; Accessibility).
const String _absent = '\u2014';

/// What a tappable entry's trailing icon says it does (timeline.md, Variants).
enum AuraTimelineEntryAffordance {
  /// A chevron: the entry opens.
  open,

  /// A plus: something is added to the day. Needs `onTap` and `actionHint`.
  add,
}

/// One entry beside a day's date (timeline.md, API).
///
/// Every string is the caller's, formatted and localised. Times, statuses and missing values go
/// in the `semantic` fields, which carry what is drawn and what is spoken; the plain fields are
/// for prose that is not a time.
@immutable
class AuraTimelineEntry {
  const AuraTimelineEntry({
    required this.title,
    this.subtitle,
    this.semanticSubtitle,
    this.metadata,
    this.semanticMetadata,
    this.value,
    this.semanticValue,
    this.badge,
    this.onTap,
    this.quiet = false,
    this.affordance = AuraTimelineEntryAffordance.open,
    this.actionHint,
  }) : assert(subtitle == null || semanticSubtitle == null, 'subtitle and semanticSubtitle are exclusive'),
       assert(metadata == null || semanticMetadata == null, 'metadata and semanticMetadata are exclusive'),
       assert(value == null || semanticValue == null, 'value and semanticValue are exclusive'),
       assert(
         !quiet || (value == null && semanticValue == null && badge == null),
         'a quiet entry carries no value and no badge',
       ),
       assert(
         affordance != AuraTimelineEntryAffordance.add || (onTap != null && actionHint != null),
         'an add entry needs onTap and actionHint',
       ),
       assert(
         actionHint == null || affordance == AuraTimelineEntryAffordance.add,
         'actionHint belongs to an add entry only',
       );

  /// The entry's name, drawn as written.
  final String title;

  /// The second line, as plain prose.
  final String? subtitle;

  /// The second line, as a typed value.
  final AuraSemanticValue? semanticSubtitle;

  /// The third line, as plain prose.
  final String? metadata;

  /// The third line, as a typed value.
  final AuraSemanticValue? semanticMetadata;

  /// The end value, as plain prose. A lone em dash is drawn quieter and not spoken.
  final String? value;

  /// The end value, as a typed value.
  final AuraSemanticValue? semanticValue;

  /// A worded status after the title. Size `sm`.
  final AuraBadge? badge;

  /// Makes the entry a button, with the trailing icon. Null: a static entry.
  final VoidCallback? onTap;

  /// For a day with nothing on it: the title at regular weight in `ink.secondary`.
  final bool quiet;

  /// The trailing icon a tappable entry shows.
  final AuraTimelineEntryAffordance affordance;

  /// The localised action an add entry speaks after its label ("Add time").
  final String? actionHint;
}

/// One day: a date and the entries beside it (timeline.md, API).
@immutable
class AuraTimelineDay {
  const AuraTimelineDay({
    required this.dow,
    required this.date,
    required this.entries,
    this.dateSemanticLabel,
    this.monthKicker,
    this.time = AuraDateBlockTime.past,
    this.attention = false,
  }) : assert(date >= 1 && date <= 31, 'date must be 1 to 31');

  /// The short localised weekday, drawn as written.
  final String dow;

  /// The day of the month, 1 to 31.
  final int date;

  /// At least one.
  final List<AuraTimelineEntry> entries;

  /// What each entry speaks for the day. Null: [dow] and [date], as `Wed 22`.
  final String? dateSemanticLabel;

  /// A month heading above the day.
  final String? monthKicker;

  /// Past, today or future.
  final AuraDateBlockTime time;

  /// The date block's warning dot. Pair it with a worded badge.
  final bool attention;
}

/// A full-width strip between days that sums up days left out (timeline.md, API).
@immutable
class AuraTimelineBand {
  const AuraTimelineBand({required this.afterDayIndex, required this.title, required this.description});

  /// The day it follows; -1 puts it before the first day.
  final int afterDayIndex;

  final String title;
  final String description;
}

/// A list grouped by day: each day has its date on the left and its entries beside it
/// (timeline.md).
///
/// Days are drawn in the order given. A day may open a month with a heading; bands sit between
/// days and take the place of the hairline after the day they follow. Place it full-bleed: it
/// pads its own sides by `padScreen`, and bands reach both edges.
class AuraTimeline extends StatelessWidget implements AuraTopInsetMarker {
  const AuraTimeline({
    super.key,
    required this.days,
    this.bands = const <AuraTimelineBand>[],
    this.emptyLabel = 'Nothing to show',
  });

  /// The days, in order.
  final List<AuraTimelineDay> days;

  /// Strips between days, each after the day its index names; several after one day keep their
  /// order.
  final List<AuraTimelineBand> bands;

  /// Shown when [days] is empty.
  final String emptyLabel;

  /// The first entry's top padding, `gapList`; nothing when the timeline opens on a month heading
  /// or a band, or is empty (timeline.md, Sizes / Dimensions: Top inset reported).
  @override
  double topInset(AuraThemeData aura) {
    if (days.isEmpty || days.first.monthKicker != null) return 0;
    if (bands.any((AuraTimelineBand b) => b.afterDayIndex == -1)) return 0;
    return aura.spacing.gapList;
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    assert(
      bands.every((AuraTimelineBand b) => b.afterDayIndex >= -1 && b.afterDayIndex < days.length),
      'a band sits after a day: -1 <= afterDayIndex < days.length',
    );
    assert(days.every((AuraTimelineDay d) => d.entries.isNotEmpty), 'every day has at least one entry');
    // A fresh text style: nothing from the surroundings (a line limit, an ellipsis) reaches the
    // timeline's text.
    return DefaultTextStyle(
      style: aura.typography.body(color: aura.colors.ink.primary),
      child: days.isEmpty ? _Empty(label: emptyLabel) : _laid(context, aura),
    );
  }

  Widget _laid(BuildContext context, AuraThemeData aura) {
    // With a page or group around it, the opening heading asks that for its place; alone, it
    // opens its container.
    final bool hosted = auraSectionHeaderSlotOf(context) != null;
    final List<Widget> children = <Widget>[
      for (final AuraTimelineBand band in bands)
        if (band.afterDayIndex == -1) _Band(band: band),
    ];
    final bool opensOnBand = children.isNotEmpty;
    for (int i = 0; i < days.length; i++) {
      final List<AuraTimelineBand> after = <AuraTimelineBand>[
        for (final AuraTimelineBand band in bands)
          if (band.afterDayIndex == i) band,
      ];
      final bool last = i == days.length - 1;
      children.add(
        _Day(
          day: days[i],
          // A heading or a band below the day does the separating.
          hairline: !last && after.isEmpty && days[i + 1].monthKicker == null,
          headingFirst: i == 0 && !opensOnBand ? (hosted ? null : true) : false,
        ),
      );
      for (final AuraTimelineBand band in after) {
        children.add(_Band(band: band));
      }
    }
    return Padding(
      padding: EdgeInsets.only(bottom: aura.spacing.s2),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: children,
      ),
    );
  }
}

/// An entry's least height: a row and its list gap, and never under the standard tap target
/// (timeline.md, Sizes / Dimensions: Entry min height).
double _entryMinHeight(AuraThemeData aura) =>
    math.max(aura.spacing.rowH + aura.spacing.gapList, aura.affordance.standardTapTarget);

/// One day: its month heading, if any, then the date anchor beside the entry column
/// (timeline.md, Anatomy 1 to 5).
class _Day extends StatelessWidget {
  const _Day({required this.day, required this.hairline, required this.headingFirst});

  final AuraTimelineDay day;

  /// Draws the hairline after the day.
  final bool hairline;

  /// The month heading's `first`.
  final bool? headingFirst;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final double entryMinHeight = _entryMinHeight(aura);
    final String dayLabel = day.dateSemanticLabel ?? '${day.dow} ${day.date}';

    final Widget row = AuraPart.around(
      id: 'day-row',
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            // Centred in one entry's least height: the block sits on the first entry's
            // centreline however tall that entry grows.
            SizedBox(
              height: entryMinHeight,
              child: Center(
                child: AuraPart(
                  id: 'date-anchor',
                  // Each entry speaks the day itself.
                  child: ExcludeSemantics(
                    child: AuraDateBlock(
                      dow: day.dow,
                      date: day.date,
                      time: day.time,
                      attention: day.attention,
                    ),
                  ),
                ),
              ),
            ),
            SizedBox(width: spacing.s3),
            Expanded(
              child: AuraPart.around(
                id: 'entry-column',
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[
                    for (int i = 0; i < day.entries.length; i++) ...<Widget>[
                      if (i > 0) const AuraPart(id: 'entry-hairline', child: AuraDivider(y: 0)),
                      _Entry(entry: day.entries[i], dayLabel: dayLabel, minHeight: entryMinHeight),
                    ],
                    if (hairline) const AuraPart(id: 'day-hairline', child: AuraDivider(y: 0)),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );

    final String? kicker = day.monthKicker;
    if (kicker == null) return row;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        // The first entry's top padding counts toward the heading's gap below.
        AuraSectionHeaderContentInsetScope(
          inset: spacing.gapList,
          child: AuraPart(
            id: 'month-heading',
            child: AuraSectionHeader(label: kicker, first: headingFirst),
          ),
        ),
        row,
      ],
    );
  }
}

/// One entry: title and badge, subtitle and metadata, then the value and the trailing icon slot
/// (timeline.md, Anatomy 4; Sizes / Dimensions; States).
class _Entry extends StatelessWidget {
  const _Entry({required this.entry, required this.dayLabel, required this.minHeight});

  final AuraTimelineEntry entry;
  final String dayLabel;
  final double minHeight;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final AuraColors colors = aura.colors;
    final AuraTypography typography = aura.typography;
    final AuraBadge? badge = entry.badge;
    assert(badge == null || badge.size == AuraBadgeSize.sm, 'an entry\'s badge is size sm');
    final bool tappable = entry.onTap != null;

    final TextStyle body = typography.body;
    final TextStyle titleStyle = entry.quiet
        ? body(color: colors.ink.secondary)
        : body.copyWith(
            fontWeight: _weight(typography, 'bold'),
            letterSpacing: typography.tracking.subtle * body.fontSize!,
            color: colors.ink.primary,
          );
    final Widget title = AuraPart(
      id: 'title',
      child: Text(entry.title, style: titleStyle),
    );
    final Widget titleLine = badge == null
        ? title
        : Wrap(
            spacing: spacing.s2,
            runSpacing: spacing.s1,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: <Widget>[
              title,
              AuraPart(id: 'badge', child: badge),
            ],
          );

    final String? subtitle = entry.semanticSubtitle?.displayText ?? entry.subtitle;
    final String? metadata = entry.semanticMetadata?.displayText ?? entry.metadata;
    final Color secondary = colors.ink.secondary;
    final Widget content = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        titleLine,
        if (subtitle != null) ...<Widget>[
          SizedBox(height: spacing.s1 / 2),
          AuraPart(
            id: 'subtitle',
            child: Text.rich(typography.tabularSpan(subtitle, typography.bodySmall(color: secondary))),
          ),
        ],
        if (metadata != null) ...<Widget>[
          SizedBox(height: subtitle == null ? spacing.s1 / 2 : spacing.s1),
          AuraPart(
            id: 'metadata',
            child: Text.rich(typography.tabularSpan(metadata, typography.metadata(color: secondary))),
          ),
        ],
      ],
    );

    final Widget? value = _value(aura);
    final AuraIconName? glyph = !tappable
        ? null
        : switch (entry.affordance) {
            AuraTimelineEntryAffordance.open => AuraIconName.chevron,
            AuraTimelineEntryAffordance.add => AuraIconName.plus,
          };
    // Static entries keep the empty slot, so values line up down the column.
    final Widget slot = AuraPart.around(
      id: 'trailing-icon-slot',
      child: SizedBox(
        width: spacing.s3,
        height: _iconSize,
        child: glyph == null
            ? null
            // End-aligned, spilling toward the start.
            : OverflowBox(
                minWidth: _iconSize,
                maxWidth: _iconSize,
                minHeight: _iconSize,
                maxHeight: _iconSize,
                alignment: AlignmentDirectional.centerEnd,
                child: AuraPart(
                  id: 'trailing-icon',
                  child: AuraIcon(name: glyph, size: _iconSize, color: colors.ink.quaternary),
                ),
              ),
      ),
    );

    final Widget box = ConstrainedBox(
      constraints: BoxConstraints(minHeight: minHeight),
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: spacing.gapList),
        // Centred on the whole entry: a one-line entry shares the date anchor's centreline.
        child: Row(
          children: <Widget>[
            Expanded(child: content),
            if (value != null) ...<Widget>[SizedBox(width: spacing.s3), value],
            SizedBox(width: spacing.s3),
            slot,
          ],
        ),
      ),
    );

    final String label = _spokenLabel(dayLabel, entry);
    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    final Widget shown = tappable
        ? AuraPressable(
            onTap: entry.onTap,
            borderRadius: corners,
            semanticLabel: label,
            // The entry is at least 56 tall and the column's full width.
            enforceMinTapTarget: false,
            // The pressable's node carries the label; the text inside is not read twice.
            child: ExcludeSemantics(child: box),
          )
        : Semantics(container: true, label: label, excludeSemantics: true, child: box);
    return AuraPart.around(id: 'entry', child: shown);
  }

  /// The end value: bold and tabular, or quieter when it stands for nothing there
  /// (timeline.md, Typography and ink: Value).
  Widget? _value(AuraThemeData aura) {
    final AuraSemanticValue? typed = entry.semanticValue;
    final String? text = typed?.displayText ?? entry.value;
    if (text == null) return null;
    final bool absent =
        typed?.kind == AuraSemanticValueKind.absence || (typed?.visibleText ?? text).trim() == _absent;
    final AuraTypography typography = aura.typography;
    final TextStyle style = typography
        .tabular(typography.body)
        .copyWith(
          fontWeight: _weight(typography, absent ? 'medium' : 'bold'),
          color: absent ? aura.colors.ink.secondary : aura.colors.ink.primary,
        );
    return AuraPart(
      id: 'value',
      child: Text.rich(typography.tabularSpan(text, style), textAlign: TextAlign.end),
    );
  }
}

/// A weight by its token name (typography.md, Family).
FontWeight _weight(AuraTypography typography, String name) => typography.family.weights[name]!;

/// What one entry speaks: the day, title, badge, subtitle, metadata, value and an add entry's
/// action, joined by ", ". Typed values speak their spoken form; a lone em dash and empty
/// strings say nothing (timeline.md, Accessibility).
String _spokenLabel(String dayLabel, AuraTimelineEntry entry) {
  String? said(String? text) {
    final String? t = text?.trim();
    return t == null || t.isEmpty || t == _absent ? null : text;
  }

  String? either(AuraSemanticValue? typed, String? plain) =>
      typed != null ? said(typed.spokenText) : said(plain);
  final AuraBadge? badge = entry.badge;
  return <String?>[
    said(dayLabel),
    said(entry.title),
    if (badge != null) said(badge.semanticLabel ?? badge.label),
    either(entry.semanticSubtitle, entry.subtitle),
    either(entry.semanticMetadata, entry.metadata),
    either(entry.semanticValue, entry.value),
    if (entry.affordance == AuraTimelineEntryAffordance.add) said(entry.actionHint),
  ].whereType<String>().join(', ');
}

/// The full-width neutral strip between days (timeline.md, Anatomy 6; Sizes / Dimensions: Band).
class _Band extends StatelessWidget {
  const _Band({required this.band});

  final AuraTimelineBand band;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final TextStyle text = aura.typography.bodySmall(color: aura.colors.ink.secondary);
    final Color fill = aura.colors.surfaces.surface2;
    return Semantics(
      container: true,
      label: '${band.title}. ${band.description}',
      excludeSemantics: true,
      child: AuraPart.around(
        id: 'band',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: BoxDecoration(color: drawn ? fill : null),
          child: child,
        ),
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen, vertical: spacing.s3),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              AuraPart(
                id: 'band-title',
                child: Text(band.title, style: text.copyWith(fontWeight: _weight(aura.typography, 'bold'))),
              ),
              SizedBox(height: spacing.s1),
              AuraPart(
                id: 'band-description',
                child: Text(band.description, style: text),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// No days: the label, centred, with `s4` above and below (timeline.md, Sizes / Dimensions:
/// Empty).
class _Empty extends StatelessWidget {
  const _Empty({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    return Padding(
      // The gutter keeps a long label off the screen's edges.
      padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen, vertical: spacing.s4),
      child: Center(
        heightFactor: 1,
        child: AuraPart(
          id: 'empty-label',
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
          ),
        ),
      ),
    );
  }
}
