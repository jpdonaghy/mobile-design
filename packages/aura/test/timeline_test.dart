import 'package:flutter/rendering.dart' show RenderParagraph;

import 'support/aura_tester.dart';

/// A clock time or range, isolated left to right, as the timeline wants temporal facts.
AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

const AuraSemanticValue _noTotal = AuraSemanticValue(
  visibleText: '\u2014',
  spokenText: 'No total',
  direction: AuraSemanticValueDirection.contextual,
  kind: AuraSemanticValueKind.absence,
);

// The specimen's variants, in its order.

AuraTimeline _timecard() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Mon',
      date: 18,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('8:58 AM\u20135:31 PM', '8:58 AM to 5:31 PM'),
          semanticValue: _time('8:33', '8 hours 33 minutes'),
          onTap: noop,
        ),
      ],
    ),
    AuraTimelineDay(
      dow: 'Tue',
      date: 19,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Morning shift',
          semanticSubtitle: _time('9:02 AM\u201312:30 PM', '9:02 AM to 12:30 PM'),
          semanticValue: _time('3:28', '3 hours 28 minutes'),
          onTap: noop,
        ),
        AuraTimelineEntry(
          title: 'Afternoon shift',
          semanticSubtitle: _time('1:15 PM\u20135:45 PM', '1:15 PM to 5:45 PM'),
          semanticValue: _time('4:30', '4 hours 30 minutes'),
          onTap: noop,
        ),
      ],
    ),
    AuraTimelineDay(
      dow: 'Wed',
      date: 20,
      time: AuraDateBlockTime.today,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('8:45 AM\u201312:00 PM', '8:45 AM to 12:00 PM'),
          semanticValue: _time('3:15', '3 hours 15 minutes'),
          onTap: noop,
        ),
      ],
    ),
    AuraTimelineDay(
      dow: 'Thu',
      date: 21,
      time: AuraDateBlockTime.future,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Scheduled',
          semanticSubtitle: _time('9:00 AM\u20135:00 PM', '9:00 AM to 5:00 PM'),
          semanticValue: _time('8:00', '8 hours'),
        ),
      ],
    ),
  ],
);

AuraTimeline _timeOff() => AuraTimeline(
  days: <AuraTimelineDay>[
    const AuraTimelineDay(
      dow: 'Mon',
      date: 1,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Vacation',
          badge: AuraBadge(label: 'Approved', tone: AuraBadgeTone.success),
          subtitle: 'All day',
          value: '8:00',
          onTap: noop,
        ),
      ],
    ),
    AuraTimelineDay(
      dow: 'Wed',
      date: 10,
      time: AuraDateBlockTime.future,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Doctor\'s visit',
          badge: const AuraBadge(label: 'Pending', tone: AuraBadgeTone.info),
          semanticSubtitle: _time('1:00 PM\u20133:00 PM', '1:00 PM to 3:00 PM'),
          semanticValue: _time('2:00', '2 hours'),
          onTap: noop,
        ),
      ],
    ),
    const AuraTimelineDay(
      dow: 'Fri',
      date: 19,
      time: AuraDateBlockTime.future,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Family day',
          badge: AuraBadge(label: 'Declined', tone: AuraBadgeTone.danger),
          subtitle: 'All day',
          value: '8:00',
          onTap: noop,
        ),
      ],
    ),
  ],
);

AuraTimeline _months() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Fri',
      date: 29,
      monthKicker: 'May 2026',
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('9:00 AM\u20135:00 PM', '9:00 AM to 5:00 PM'),
          semanticValue: _time('8:00', '8 hours'),
          onTap: noop,
        ),
      ],
    ),
    AuraTimelineDay(
      dow: 'Mon',
      date: 1,
      monthKicker: 'June 2026',
      time: AuraDateBlockTime.today,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('8:30 AM\u201312:40 PM', '8:30 AM to 12:40 PM'),
          semanticValue: _time('4:10', '4 hours 10 minutes'),
          onTap: noop,
        ),
      ],
    ),
  ],
);

AuraTimeline _band() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Wed',
      date: 20,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('8:00 AM\u20134:30 PM', '8:00 AM to 4:30 PM'),
          semanticValue: _time('8:30', '8 hours 30 minutes'),
          onTap: noop,
        ),
      ],
    ),
    AuraTimelineDay(
      dow: 'Mon',
      date: 25,
      time: AuraDateBlockTime.today,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('8:15 AM\u201312:00 PM', '8:15 AM to 12:00 PM'),
          semanticValue: _time('3:45', '3 hours 45 minutes'),
          onTap: noop,
        ),
      ],
    ),
  ],
  bands: const <AuraTimelineBand>[
    AuraTimelineBand(afterDayIndex: 0, title: 'Thu 21 to Fri 22', description: 'Two regular days, 8:00 each.'),
  ],
);

AuraTimeline _attention() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Thu',
      date: 21,
      attention: true,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          badge: const AuraBadge(label: 'Missing punch', tone: AuraBadgeTone.warning),
          semanticSubtitle: _time('8:02 AM\u20134:30 PM', '8:02 AM to 4:30 PM'),
          metadata: 'Lunch break not recorded',
          semanticValue: _noTotal,
          onTap: noop,
        ),
      ],
    ),
    AuraTimelineDay(
      dow: 'Fri',
      date: 22,
      time: AuraDateBlockTime.today,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('8:00 AM\u201312:15 PM', '8:00 AM to 12:15 PM'),
          semanticValue: _time('4:15', '4 hours 15 minutes'),
          onTap: noop,
        ),
      ],
    ),
  ],
);

AuraTimeline _add() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Thu',
      date: 14,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          semanticSubtitle: _time('9:00 AM\u20135:15 PM', '9:00 AM to 5:15 PM'),
          semanticValue: _time('8:15', '8 hours 15 minutes'),
          onTap: noop,
        ),
      ],
    ),
    const AuraTimelineDay(
      dow: 'Fri',
      date: 15,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'No time recorded',
          quiet: true,
          affordance: AuraTimelineEntryAffordance.add,
          actionHint: 'Add time',
          onTap: noop,
        ),
      ],
    ),
  ],
);

const AuraTimeline _empty = AuraTimeline(days: <AuraTimelineDay>[], emptyLabel: 'No hours this week');

/// A phone's width, so the timeline reads as full width.
const double _width = 360;

/// One plain day with one entry.
AuraTimelineDay _day(
  String title, {
  String dow = 'Mon',
  int date = 18,
  String? monthKicker,
  VoidCallback? onTap,
}) => AuraTimelineDay(
  dow: dow,
  date: date,
  monthKicker: monthKicker,
  entries: <AuraTimelineEntry>[AuraTimelineEntry(title: title, value: '8:00', onTap: onTap)],
);

/// Pumps [timeline] at a phone's width under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget timeline, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  await pumpAura(
    tester,
    SizedBox(
      width: _width,
      child: AuraPartScope(registry: parts, child: timeline),
    ),
    density: density,
    textScale: textScale,
    direction: direction,
    size: const Size(480, 900),
  );
  return parts;
}

/// The rectangle of the text drawn as [text].
Rect _textRect(WidgetTester tester, String text) => tester.getRect(find.text(text, findRichText: true));

/// The spans of every text drawn as [text]: the caller's span, under the one `Text.rich` wraps
/// it in.
Iterable<TextSpan> _spansOf(WidgetTester tester, String text) => tester
    .widgetList<RichText>(
      find.byWidgetPredicate((Widget w) => w is RichText && w.text.toPlainText() == text),
    )
    .map((RichText r) => (r.text as TextSpan).children!.single as TextSpan);

void main() {
  goldens('timeline', () {
    Widget at(Widget timeline) => SizedBox(width: _width, child: timeline);
    return sheet(<List<Widget>>[
      <Widget>[at(_timecard()), at(_timeOff()), at(_months())],
      <Widget>[at(_band()), at(_attention()), at(_add())],
      <Widget>[
        at(_empty),
        at(AuraShownState(pressed: true, child: _attention())),
        at(AuraShownState(focused: true, child: _attention())),
      ],
    ]);
  }, size: const Size(1200, 860));

  group('sizes, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      final double least = spacing.rowH + spacing.gapList < 48 ? 48 : spacing.rowH + spacing.gapList;

      testWidgets('${density.name}: anchor, gutters, paddings and gaps', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraTimeline(
            days: <AuraTimelineDay>[
              AuraTimelineDay(
                dow: 'Thu',
                date: 21,
                entries: <AuraTimelineEntry>[
                  AuraTimelineEntry(
                    title: 'Hours',
                    badge: const AuraBadge(label: 'Late', tone: AuraBadgeTone.warning),
                    semanticSubtitle: _time('8:02 AM\u20134:30 PM', '8:02 AM to 4:30 PM'),
                    metadata: 'Lunch not recorded',
                    value: '8:28',
                    onTap: noop,
                  ),
                  const AuraTimelineEntry(title: 'Scheduled', value: '8:00'),
                ],
              ),
            ],
          ),
          density: density,
        );
        final Rect row = parts['day-row'], anchor = parts['date-anchor'], column = parts['entry-column'];
        final Rect entry = parts['entry'], title = parts['title'], badge = parts['badge'];
        final Rect subtitle = parts['subtitle'], metadata = parts['metadata'], value = parts['value'];
        final Rect slot = parts['trailing-icon-slot'], icon = parts['trailing-icon'];
        final Rect hairline = parts['entry-hairline'];

        expect(row.width, _width, reason: 'full bleed');
        expect(anchor.left - row.left, spacing.padScreen, reason: 'start gutter');
        expect(row.right - column.right, spacing.padScreen, reason: 'end gutter');
        expect(anchor.size, const Size(48, 50));
        expect(anchor.top - row.top, (least - 50) / 2, reason: 'the anchor centres on one entry\'s least height');
        expect(column.left - anchor.right, 12, reason: 'anchor to entries');

        expect(entry.left, column.left);
        expect(entry.right, column.right);
        expect(title.top - entry.top, spacing.gapList, reason: 'entry top padding');
        expect(entry.bottom - metadata.bottom, spacing.gapList, reason: 'entry bottom padding');
        expect(subtitle.top - title.bottom, 2, reason: 'subtitle under the title');
        expect(metadata.top - subtitle.bottom, 4, reason: 'metadata under the subtitle');
        expect(badge.left - title.right, 8, reason: 'badge after the title');
        expect(badge.center.dy, title.center.dy, reason: 'the badge centres on the title');

        expect(slot.size, const Size(12, 26));
        expect(slot.right, entry.right, reason: 'the slot ends at the gutter');
        expect(slot.left - value.right, 12, reason: 'value to slot');
        expect(icon.size, const Size.square(26));
        expect(icon.right, slot.right, reason: 'the icon is end-aligned and spills toward the start');
        expect(icon.center.dy, entry.center.dy, reason: 'the icon centres on the entry');
        expect(value.center.dy, entry.center.dy, reason: 'the value centres on the entry');

        expect(hairline.height, 1);
        expect(hairline.left, column.left, reason: 'never under the anchor');
        expect(hairline.right, column.right, reason: 'ends at the gutter');
        expect(hairline.top, entry.bottom);
      });

      testWidgets('${density.name}: a one-line entry is its least height, on the anchor\'s line', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraTimeline(days: <AuraTimelineDay>[_day('Hours worked', onTap: noop)]),
          density: density,
        );
        final Rect anchor = parts['date-anchor'], entry = parts['entry'];
        expect(entry.height, least);
        expect(entry.height, greaterThanOrEqualTo(48), reason: 'a tappable entry is at least 48 tall');
        expect(parts['title'].center.dy, anchor.center.dy);
        expect(parts['value'].center.dy, anchor.center.dy);
        expect(parts['trailing-icon'].center.dy, anchor.center.dy);
        final Rect timeline = tester.getRect(find.byType(AuraTimeline));
        expect(timeline.bottom - parts['day-row'].bottom, 8, reason: 'bottom padding');
        expect(parts['day-row'].top, timeline.top, reason: 'the first entry brings its own top padding');
      });

      testWidgets('${density.name}: band', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(tester, _band(), density: density);
        final Rect band = parts['band'], title = parts['band-title'], description = parts['band-description'];
        expect(band.left, tester.getRect(find.byType(AuraTimeline)).left);
        expect(band.width, _width, reason: 'full width, no side inset');
        expect(title.left - band.left, spacing.padScreen);
        expect(title.top - band.top, 12);
        expect(description.top - title.bottom, 4);
        expect(band.bottom - description.bottom, 12);
      });
    }
  });

  testWidgets('empty: the label, centred, with 16 above and below', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _empty);
    final Rect label = parts['empty-label'];
    final Rect timeline = tester.getRect(find.byType(AuraTimeline));
    expect(find.text('No hours this week'), findsOneWidget);
    expect(label.center.dx, timeline.center.dx);
    expect(label.top - timeline.top, 16);
    expect(timeline.bottom - label.bottom, 16);
  });

  group('days, bands and headings', () {
    testWidgets('a hairline follows each day but the last, and none before a heading or a band', (
      WidgetTester tester,
    ) async {
      final Finder lines = find.byType(AuraDivider);
      await _pump(tester, AuraTimeline(days: <AuraTimelineDay>[_day('A'), _day('B'), _day('C')]));
      expect(lines, findsNWidgets(2));

      await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[_day('A'), _day('B'), _day('C')],
          bands: const <AuraTimelineBand>[AuraTimelineBand(afterDayIndex: 0, title: 'T', description: 'D')],
        ),
      );
      expect(lines, findsNWidgets(1), reason: 'the band takes the first day\'s hairline');

      await _pump(
        tester,
        AuraTimeline(days: <AuraTimelineDay>[_day('A'), _day('B'), _day('C', monthKicker: 'June 2026')]),
      );
      expect(lines, findsNWidgets(1), reason: 'the day above a month heading drops its hairline');

      await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[
            const AuraTimelineDay(
              dow: 'Tue',
              date: 19,
              entries: <AuraTimelineEntry>[
                AuraTimelineEntry(title: 'A1'),
                AuraTimelineEntry(title: 'A2'),
                AuraTimelineEntry(title: 'A3'),
              ],
            ),
            _day('B'),
          ],
        ),
      );
      expect(lines, findsNWidgets(3), reason: 'two between the entries, one after the day');
    });

    testWidgets('days keep their order and bands sit after the day they name', (WidgetTester tester) async {
      await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[_day('First day', date: 18), _day('Second day', date: 19)],
          bands: const <AuraTimelineBand>[
            AuraTimelineBand(afterDayIndex: 1, title: 'Last band', description: 'After the second day.'),
            AuraTimelineBand(afterDayIndex: 0, title: 'Band A', description: 'After the first day.'),
            AuraTimelineBand(afterDayIndex: -1, title: 'Opening band', description: 'Before every day.'),
            AuraTimelineBand(afterDayIndex: 0, title: 'Band B', description: 'Also after the first day.'),
          ],
        ),
      );
      final List<String> order = <String>['Opening band', 'First day', 'Band A', 'Band B', 'Second day', 'Last band'];
      final List<double> tops = <double>[for (final String t in order) _textRect(tester, t).top];
      for (int i = 1; i < tops.length; i++) {
        expect(tops[i], greaterThan(tops[i - 1]), reason: '${order[i]} comes after ${order[i - 1]}');
      }
    });

    testWidgets('the opening month heading opens the timeline; a later one keeps its gap', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _months());
      final Rect timeline = tester.getRect(find.byType(AuraTimeline));
      final Rect heading = parts['month-heading'];
      expect(heading.top, timeline.top, reason: 'first: no gap above');
      expect(heading.height, 44, reason: 'the first entry\'s padding is the heading\'s gap below');
      expect(parts['day-row'].top, heading.bottom);
      // The second heading: the related gap above it, measured from the first day.
      final Rect june = _textRect(tester, 'June 2026');
      final Rect firstDay = parts['day-row'];
      final double rowTop = june.top - (44 - june.height) / 2;
      expect(rowTop - firstDay.bottom, AuraSpacing.of(auraDefaultDensity).grouped);
    });

    testWidgets('after an opening band, the first heading is not first', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[_day('Hours worked', monthKicker: 'May 2026')],
          bands: const <AuraTimelineBand>[
            AuraTimelineBand(afterDayIndex: -1, title: 'Fri 1 to Fri 15', description: 'Ten regular days.'),
          ],
        ),
      );
      // The heading pads itself: its label sits the grouped gap below the band, then centred in
      // its 44 row.
      final double label = _textRect(tester, 'May 2026').top;
      expect(parts['month-heading'].top, parts['band'].bottom);
      expect(label - parts['band'].bottom, AuraSpacing.of(auraDefaultDensity).grouped + (44 - 24) / 2);
    });

    testWidgets('inside a page, the opening heading takes the page\'s place', (WidgetTester tester) async {
      final AuraSpacing spacing = AuraSpacing.of(auraDefaultDensity);
      for (final ({bool first, double above, double gap}) slot in <({bool first, double above, double gap})>[
        (first: true, above: 0, gap: 0),
        (first: false, above: spacing.gapList, gap: spacing.grouped - spacing.gapList),
      ]) {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraSectionHeaderSlotScope(
            first: slot.first,
            above: slot.above,
            child: AuraTimeline(days: <AuraTimelineDay>[_day('Hours worked', monthKicker: 'May 2026')]),
          ),
        );
        final Rect timeline = tester.getRect(find.byType(AuraTimeline));
        expect(parts['month-heading'].top, timeline.top);
        expect(_textRect(tester, 'May 2026').top - timeline.top, slot.gap + (44 - 24) / 2, reason: '$slot');
      }
    });

    test('top inset: the first entry\'s padding, or none', () {
      final AuraThemeData aura = AuraThemeData.compose();
      final double gap = aura.spacing.gapList;
      expect(AuraTimeline(days: <AuraTimelineDay>[_day('A')]).topInset(aura), gap);
      expect(
        AuraTimeline(
          days: <AuraTimelineDay>[_day('A')],
          bands: const <AuraTimelineBand>[AuraTimelineBand(afterDayIndex: 0, title: 'T', description: 'D')],
        ).topInset(aura),
        gap,
        reason: 'a band after the first day does not change the top',
      );
      expect(AuraTimeline(days: <AuraTimelineDay>[_day('A', monthKicker: 'May 2026')]).topInset(aura), 0);
      expect(
        AuraTimeline(
          days: <AuraTimelineDay>[_day('A')],
          bands: const <AuraTimelineBand>[AuraTimelineBand(afterDayIndex: -1, title: 'T', description: 'D')],
        ).topInset(aura),
        0,
      );
      expect(_empty.topInset(aura), 0);
    });
  });

  group('entries', () {
    testWidgets('each entry speaks once, with its day; the date block says nothing', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[
            _attention().days.first,
            AuraTimelineDay(
              dow: 'Fri',
              date: 22,
              dateSemanticLabel: 'Friday, May 22',
              entries: <AuraTimelineEntry>[
                const AuraTimelineEntry(title: 'Scheduled', subtitle: 'Front desk', value: '\u2014'),
                AuraTimelineEntry(title: 'Overtime', semanticValue: _time('1:30', '1 hour 30 minutes')),
              ],
            ),
            _add().days.last,
          ],
          bands: const <AuraTimelineBand>[
            AuraTimelineBand(afterDayIndex: 0, title: 'Thu 21', description: 'One regular day.'),
          ],
        ),
      );
      expect(
        tester.getSemantics(
          find.bySemanticsLabel(
            'Thu 21, Hours worked, Missing punch, 8:02 AM to 4:30 PM, Lunch break not recorded, No total',
          ),
        ),
        isSemantics(isButton: true, hasTapAction: true, isFocusable: true),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Friday, May 22, Scheduled, Front desk')),
        isSemantics(isButton: false, hasTapAction: false),
        reason: 'a static entry; a plain dash is not spoken',
      );
      expect(find.bySemanticsLabel('Friday, May 22, Overtime, 1 hour 30 minutes'), findsOneWidget);
      expect(
        find.bySemanticsLabel('Fri 15, No time recorded, Add time'),
        findsOneWidget,
        reason: 'an add entry ends with its action',
      );
      expect(find.bySemanticsLabel('Thu 21. One regular day.'), findsOneWidget, reason: 'the band');
      expect(find.bySemanticsLabel('Fri 22'), findsNothing, reason: 'the date block is excluded');
      expect(find.bySemanticsLabel('Fri 15'), findsNothing);
      handle.dispose();
    });

    testWidgets('typed values draw their display text; plain prose is drawn as written', (
      WidgetTester tester,
    ) async {
      await _pump(tester, _timecard());
      expect(find.text('\u20668:58 AM\u20135:31 PM\u2069', findRichText: true), findsOneWidget);
      expect(find.text('\u20668:33\u2069', findRichText: true), findsOneWidget);
      await _pump(tester, _timeOff());
      expect(find.text('All day', findRichText: true), findsNWidgets(2));
    });

    testWidgets('weights and inks: title, quiet title, value and absent value', (WidgetTester tester) async {
      final AuraThemeData aura = AuraThemeData.compose();
      final AuraInkColors ink = aura.colors.ink;
      await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[
            const AuraTimelineDay(
              dow: 'Thu',
              date: 21,
              entries: <AuraTimelineEntry>[
                AuraTimelineEntry(title: 'Hours worked', value: '8:30'),
                AuraTimelineEntry(title: 'Break', value: '\u2014'),
                AuraTimelineEntry(title: 'Overtime', semanticValue: _noTotal),
              ],
            ),
            const AuraTimelineDay(
              dow: 'Fri',
              date: 22,
              entries: <AuraTimelineEntry>[AuraTimelineEntry(title: 'No time recorded', quiet: true)],
            ),
          ],
        ),
      );
      final TextStyle title = tester.widget<Text>(find.text('Hours worked')).style!;
      expect(title.fontWeight, FontWeight.w700);
      expect(title.fontSize, 16);
      expect(title.letterSpacing, closeTo(-0.16, 1e-9));
      expect(title.color, ink.primary);
      final TextStyle quiet = tester.widget<Text>(find.text('No time recorded')).style!;
      expect(quiet.fontWeight, FontWeight.w400);
      expect(quiet.color, ink.secondary);

      final TextSpan value = _spansOf(tester, '8:30').single;
      expect(value.style!.fontWeight, FontWeight.w700);
      expect(value.style!.fontSize, 16);
      expect(value.style!.color, ink.primary);
      expect(value.style!.fontFeatures, contains(const FontFeature.liningFigures()));
      expect(
        value.children!.whereType<TextSpan>().first.style!.fontFeatures,
        contains(const FontFeature.tabularFigures()),
        reason: 'tabular on the digits',
      );
      final List<TextSpan> absent = _spansOf(tester, '\u2014').toList();
      expect(absent, hasLength(2), reason: 'a plain dash and a typed absence');
      for (final TextSpan dash in absent) {
        expect(dash.style!.fontWeight, FontWeight.w500);
        expect(dash.style!.color, ink.secondary);
      }
    });

    testWidgets('the trailing icon: a chevron to open, a plus to add, an empty slot when static', (
      WidgetTester tester,
    ) async {
      await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[
            AuraTimelineDay(
              dow: 'Thu',
              date: 14,
              entries: <AuraTimelineEntry>[
                const AuraTimelineEntry(title: 'Hours worked', value: '8:15', onTap: noop),
                const AuraTimelineEntry(title: 'Scheduled', value: '8:00'),
                AuraTimelineEntry(
                  title: 'Overtime',
                  value: '1:00',
                  affordance: AuraTimelineEntryAffordance.add,
                  actionHint: 'Add time',
                  onTap: () {},
                ),
              ],
            ),
          ],
        ),
      );
      final List<AuraIconName> icons = tester
          .widgetList<AuraIcon>(find.byType(AuraIcon))
          .map((AuraIcon i) => i.name)
          .toList();
      expect(icons, <AuraIconName>[AuraIconName.chevron, AuraIconName.plus]);
      final double end = _styleRight(tester, '8:15');
      expect(_styleRight(tester, '8:00'), end, reason: 'a static entry keeps the slot, so values line up');
      expect(_styleRight(tester, '1:00'), end);
    });

    testWidgets('a tap runs the entry\'s action; the date block takes none', (WidgetTester tester) async {
      int taps = 0;
      await _pump(
        tester,
        AuraTimeline(days: <AuraTimelineDay>[_day('Hours worked', onTap: () => taps++)]),
      );
      await tester.tap(find.text('Hours worked'));
      expect(taps, 1);
      await tester.tap(find.byType(AuraDateBlock));
      expect(taps, 1);
    });

    testWidgets('right to left: the anchor at the right, the icon at the left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[_day('Hours worked', onTap: noop)],
          bands: const <AuraTimelineBand>[AuraTimelineBand(afterDayIndex: 0, title: 'T', description: 'D')],
        ),
        direction: TextDirection.rtl,
      );
      final Rect row = parts['day-row'], anchor = parts['date-anchor'], column = parts['entry-column'];
      expect(row.right - anchor.right, 20);
      expect(anchor.left - column.right, 12);
      expect(column.left - row.left, 20);
      expect(parts['trailing-icon-slot'].left, column.left);
      expect(parts['trailing-icon'].left, column.left, reason: 'end-aligned, spilling toward the start');
      expect(parts['band'].right - parts['band-title'].right, 20);
    });

    testWidgets('at 200% text nothing clips and the entry grows', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _attention(), textScale: 2);
      expect(tester.takeException(), isNull);
      for (final String text in <String>['Hours worked', 'Lunch break not recorded']) {
        final RenderParagraph p = tester.renderObject(find.text(text, findRichText: true).first);
        expect(p.didExceedMaxLines, isFalse);
      }
      final Rect entry = parts['entry'];
      expect(parts['title'].top - entry.top, 12);
      expect(entry.bottom - parts['metadata'].bottom, 12);
      expect(parts['value'].right, lessThanOrEqualTo(parts['trailing-icon-slot'].left - 12));
    });
  });

  group('what the spec rules out', () {
    test('an add entry needs an action and its words', () {
      expect(
        () => AuraTimelineEntry(title: 'Add', affordance: AuraTimelineEntryAffordance.add, onTap: () {}),
        throwsAssertionError,
      );
      expect(
        () => AuraTimelineEntry(title: 'Add', affordance: AuraTimelineEntryAffordance.add, actionHint: 'Add time'),
        throwsAssertionError,
      );
      expect(() => AuraTimelineEntry(title: 'Open', actionHint: 'Add time', onTap: () {}), throwsAssertionError);
    });

    test('a quiet entry carries no value or badge; typed and plain lines are exclusive', () {
      expect(() => AuraTimelineEntry(title: 'Nothing', quiet: true, value: '0:00'), throwsAssertionError);
      expect(
        () => AuraTimelineEntry(
          title: 'Nothing',
          quiet: true,
          badge: AuraBadge(label: 'Late'),
        ),
        throwsAssertionError,
      );
      expect(
        () => AuraTimelineEntry(title: 'Hours', subtitle: '9 to 5', semanticSubtitle: _time('9\u20135', '9 to 5')),
        throwsAssertionError,
      );
    });

    testWidgets('a band must sit after a day that exists', (WidgetTester tester) async {
      await _pump(
        tester,
        AuraTimeline(
          days: <AuraTimelineDay>[_day('A')],
          bands: const <AuraTimelineBand>[AuraTimelineBand(afterDayIndex: 1, title: 'T', description: 'D')],
        ),
      );
      expect(tester.takeException(), isAssertionError);
    });

    testWidgets('a day has at least one entry', (WidgetTester tester) async {
      await _pump(
        tester,
        const AuraTimeline(
          days: <AuraTimelineDay>[AuraTimelineDay(dow: 'Mon', date: 18, entries: <AuraTimelineEntry>[])],
        ),
      );
      expect(tester.takeException(), isAssertionError);
    });
  });
}

/// The right edge of the value drawn as [text].
double _styleRight(WidgetTester tester, String text) => _textRect(tester, text).right;
