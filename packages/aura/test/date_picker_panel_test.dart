import 'support/aura_tester.dart';

// ---------------------------------------------------------------------------------------------
// A host: a time-off request, written in US English. Every date is passed in; nothing reads the
// clock.

const Locale _en = Locale('en', 'US');

DateTime _d(int month, int day, [int year = 2026]) => DateTime(year, month, day);

String _day(DateTime d) =>
    AuraDateRangeFormat.compactVisible(d, d, locale: _en, includeYearWithinSameYear: false);

String _spoken(DateTime d) =>
    AuraDateRangeFormat.fullSpoken(d, d, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

/// The panel draws none of these words; a host still writes them.
AuraDatePickerCopy _copy(AuraDatePickerMode mode, AuraDatePickerValue v) =>
    AuraDatePickerCopy(footerLabel: v.isEmpty ? 'Use dates' : 'Use these dates', complete: !v.isEmpty);

const List<String> _monthNames = <String>[
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const List<String> _sundayFirst = <String>['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const List<String> _mondayFirst = <String>['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/// [count] months from [month] of [year], with their headings.
List<AuraDatePickerMonth> _months(int year, int month, int count) => <AuraDatePickerMonth>[
  for (int i = 0; i < count; i++)
    AuraDatePickerMonth(
      month: DateTime(year, month + i),
      label: '${_monthNames[DateTime(year, month + i).month - 1]} ${DateTime(year, month + i).year}',
    ),
];

final List<AuraDatePickerBlackout> _inventoryWeek = <AuraDatePickerBlackout>[
  for (int day = 26; day <= 30; day++)
    AuraDatePickerBlackout(date: _d(10, day), label: 'Blackout · Inventory week'),
];

void _noop(AuraDatePickerValue _) {}

AuraDatePickerPanel _panel({
  required AuraDatePickerMode mode,
  required AuraDatePickerValue value,
  required List<AuraDatePickerMonth> months,
  List<String> weekdays = _sundayFirst,
  ValueChanged<AuraDatePickerValue> onChanged = _noop,
  String Function(DateTime) spoken = _spoken,
  int firstDayOfWeek = DateTime.sunday,
  DateTime? minDate,
  DateTime? maxDate,
  List<AuraDatePickerBlackout> blackouts = const <AuraDatePickerBlackout>[],
  String? voice,
  AuraDatePickerFactBuilder? fact,
  DateTime? today,
  bool asSliver = false,
}) => AuraDatePickerPanel(
  mode: mode,
  value: value,
  onChanged: onChanged,
  months: months,
  weekdayLabels: weekdays,
  firstDayOfWeek: firstDayOfWeek,
  dayLabel: _day,
  dayAccessibilityLabel: spoken,
  copyBuilder: _copy,
  rangeCrossesBlackoutPrefix: 'Your dates cross',
  unavailableSemanticLabel: 'Unavailable',
  blackoutSemanticLabel: 'Blocked',
  selectedSemanticLabel: 'Selected',
  rangeStartSemanticLabel: 'Start date',
  rangeEndSemanticLabel: 'End date',
  rangeSpanSemanticLabel: 'In range',
  todaySemanticLabel: 'Today',
  minDate: minDate,
  maxDate: maxDate,
  blackouts: blackouts,
  voiceIdleText: voice,
  derivedFact: fact,
  today: today,
  asSliver: asSliver,
);

/// A range with every kind of day: chosen 12 to 16 October, today before a window that opens on
/// the 8th, the inventory week barred, a policy line and a fact that has gone negative.
AuraDatePickerPanel _range({bool asSliver = false}) => _panel(
  mode: AuraDatePickerMode.range,
  value: AuraDatePickerValue(start: _d(10, 12), end: _d(10, 16)),
  months: _months(2026, 10, 2),
  minDate: _d(10, 8),
  maxDate: _d(11, 30),
  blackouts: _inventoryWeek,
  voice: 'Requires 7 days notice. Open through Nov 30.',
  fact: (AuraDatePickerValue v) =>
      const AuraDatePickerFact(term: 'Balance after', value: '−1 day', isNegative: true),
  today: _d(10, 1),
  asSliver: asSliver,
);

/// One day, weeks from Monday, today ringed.
AuraDatePickerPanel _oneDay() => _panel(
  mode: AuraDatePickerMode.single,
  value: AuraDatePickerValue(start: _d(10, 22)),
  months: _months(2026, 10, 2),
  weekdays: _mondayFirst,
  firstDayOfWeek: DateTime.monday,
  minDate: _d(10, 14),
  today: _d(10, 14),
);

/// Several days, with a barred day to refuse.
AuraDatePickerPanel _severalDays() => _panel(
  mode: AuraDatePickerMode.multi,
  value: AuraDatePickerValue(days: <DateTime>{_d(10, 6), _d(10, 7), _d(10, 13), _d(10, 20)}),
  months: _months(2026, 10, 2),
  weekdays: _mondayFirst,
  firstDayOfWeek: DateTime.monday,
  minDate: _d(10, 5),
  blackouts: <AuraDatePickerBlackout>[AuraDatePickerBlackout(date: _d(10, 16), label: 'Closed · Site visit')],
  voice: 'Pick each day you will attend.',
  today: _d(10, 1),
);

/// A year in a host's one custom scroll view, built as it scrolls, with today in January.
AuraDatePickerPanel _year() => _panel(
  mode: AuraDatePickerMode.single,
  value: AuraDatePickerValue(start: _d(1, 20, 2027)),
  months: _months(2026, 10, 12),
  minDate: _d(10, 1),
  today: _d(1, 15, 2027),
  asSliver: true,
);

/// The host's scrolling area, bounded so the hairline shows where it stops.
class _Host extends StatelessWidget {
  const _Host({required this.panel, this.size = const Size(360, 640)});

  final AuraDatePickerPanel panel;
  final Size size;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double inset = aura.spacing.s3;
    return SizedBox.fromSize(
      size: size,
      child: DecoratedBox(
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(border: Border.all(color: aura.colors.hairlines.line)),
        child: ClipRect(
          child: CustomScrollView(
            slivers: <Widget>[
              SliverPadding(
                padding: EdgeInsets.symmetric(vertical: inset),
                sliver: panel.asSliver ? panel : SliverToBoxAdapter(child: panel),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<AuraPartRegistry> _pumpParts(
  WidgetTester tester,
  Widget child, {
  Size size = const Size(480, 900),
  TextDirection direction = TextDirection.ltr,
  AuraDensity density = auraDefaultDensity,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    child,
    size: size,
    direction: direction,
    density: density,
  );
  await tester.pumpAndSettle();
  return parts;
}

Rect _cell(WidgetTester tester, DateTime day) => tester.getRect(find.byKey(ValueKey<DateTime>(day)));

void main() {
  testWidgets('only changed days rebuild their buttons and every tap reaches the current host', (
    WidgetTester tester,
  ) async {
    final changes = <AuraDatePickerValue>[];
    Widget panel({bool listening = false, String prefix = ''}) => SizedBox(
      width: 360,
      child: _panel(
        mode: AuraDatePickerMode.single,
        value: AuraDatePickerValue.empty,
        months: _months(2026, 10, 1),
        onChanged: listening ? changes.add : _noop,
        spoken: (date) => '$prefix${_spoken(date)}',
      ),
    );
    AuraPressable button(int day) => tester.widget<AuraPressable>(
      find.descendant(of: find.byKey(ValueKey<DateTime>(_d(10, day))), matching: find.byType(AuraPressable)),
    );
    await pumpAura(tester, panel());
    final untouched = button(22);
    await pumpAura(tester, panel(listening: true));
    await tester.tap(find.text('21'));
    await tester.pumpAndSettle();
    expect(changes.single.start, _d(10, 21));
    expect(button(21).semanticLabel, contains('Selected'));
    expect(button(22), same(untouched));
    await pumpAura(tester, panel(prefix: 'New '));
    expect(button(22).semanticLabel, startsWith('New '));

    Future<void> changeTheme(AuraMaterial material, Brightness brightness) => pumpAura(
      tester,
      AuraTheme(
        data: AuraThemeData.compose(material: material, brightness: brightness),
        child: panel(),
      ),
    );
    await changeTheme(AuraMaterial.flat, Brightness.light);
    final light = button(22);
    await changeTheme(AuraMaterial.glass, Brightness.light);
    expect(button(22), same(light));
    await changeTheme(AuraMaterial.glass, Brightness.dark);
    expect(button(22).contentColor, isNot(light.contentColor));
  });

  // -------------------------------------------------------------------------------------------
  // Golden: a range with every kind of day; one day with today ringed; several days with a
  // refused tap and a picked day focused from the keyboard; a year as a sliver, scrolled to today.

  for (final Brightness brightness in Brightness.values) {
    testWidgets('date-picker-panel golden, ${brightness.name}', (WidgetTester tester) async {
      showKeyboardFocus();
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[
              SizedBox(width: 360, child: _range()),
              SizedBox(width: 360, child: _oneDay()),
              SizedBox(width: 360, child: _severalDays()),
              _Host(panel: _year()),
            ],
          ]),
          brightness: brightness,
          size: const Size(1560, 830),
        );
        await tester.pumpAndSettle();
        // A barred day refuses, and says why in place of the policy line.
        await tester.tap(find.byKey(ValueKey<DateTime>(_d(10, 16))).at(2));
        await tester.pumpAndSettle();
        // A picked day, ringed in the circle's own ink.
        tester
            .widget<Focus>(
              find
                  .descendant(of: find.byKey(ValueKey<DateTime>(_d(10, 13))).at(2), matching: find.byType(Focus))
                  .first,
            )
            .focusNode!
            .requestFocus();
        await tester.pumpAndSettle();
        await expectGolden('date-picker-panel', brightness);
      });
    });
  }

  // -------------------------------------------------------------------------------------------
  // Dimensions the spec states.

  testWidgets('day cell: 52 tall, a 38 circle centred, a 48 tap area; the band 38 tall', (
    WidgetTester tester,
  ) async {
    // Wide enough that a column is at least 48.
    final AuraPartRegistry parts = await _pumpParts(tester, SizedBox(width: 400, child: _range()));
    // 1 October is the first day drawn, so its pieces are the ones the parts report.
    final Rect cell = _cell(tester, _d(10, 1));
    final Rect shape = parts['shape'];
    final Rect hit = tester.getRect(
      find.descendant(of: find.byKey(ValueKey<DateTime>(_d(10, 1))), matching: find.byType(AuraPressable)),
    );
    expect(parts['day-cell'].height, 52);
    expect(parts['week-row'].height, 52);
    expect(shape.size, const Size.square(38));
    expect(shape.center, cell.center);
    expect(hit.size, const Size.square(48));
    expect(hit.center, cell.center);
    final Rect band = parts['range-band'];
    expect(band.height, 38);
    expect(band.center.dy, _cell(tester, _d(10, 12)).center.dy);
    expect(band.left, closeTo(_cell(tester, _d(10, 12)).center.dx, 0.01));
    expect(band.right, closeTo(_cell(tester, _d(10, 16)).center.dx, 0.01));
  });

  for (final AuraDensity density in AuraDensity.values) {
    testWidgets('weekday band, months and tail, ${density.name}', (WidgetTester tester) async {
      final double pad = AuraSpacing.of(density).padScreen;
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        SizedBox(width: 360, child: _range()),
        density: density,
      );
      final Rect panel = tester.getRect(find.byType(AuraDatePickerPanel));
      final Rect band = parts['weekday-band'], heading = parts['month-heading'], row = parts['week-row'];
      final Rect block = parts['month-block'], divider = parts['divider'];
      final Rect tail = parts['tail'], voice = parts['voice-line'], fact = parts['fact-row'];

      expect(band.top - panel.top, 8, reason: 'the band sits 8 under the top');
      expect(band.left - panel.left, pad);
      expect(panel.right - band.right, pad);
      expect(band.width, panel.width - 2 * pad, reason: 'content width is the width less padScreen twice');
      expect(heading.top - band.bottom, 12, reason: '12 under the labels, and nothing more');
      expect(row.top - heading.bottom, 8, reason: 'heading to grid');
      expect(row.width, band.width, reason: 'labels and days share their columns');
      expect(heading.left - block.left, pad);

      expect(divider.height, 1);
      expect(divider.top - _cell(tester, _d(10, 31)).bottom, 16, reason: 'a block ends 16 under its last week');
      expect(
        tester.getRect(find.text('November 2026')).top - divider.bottom,
        20,
        reason: 'the divider is 20 above the next heading',
      );

      expect(tail.top - _cell(tester, _d(11, 30)).bottom, 16, reason: 'the tail starts where the last block ends');
      expect(voice.top - tail.top, 8, reason: 'the tail is padded 8 at the top');
      expect(voice.left - panel.left, pad);
      expect(fact.top - voice.bottom, 8, reason: 'voice line to fact');
      expect(panel.right - fact.right, pad);
      expect(panel.bottom, tail.bottom, reason: 'nothing under the tail');
    });
  }

  testWidgets('as a sliver: the same band, gaps and tail', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pumpParts(
      tester,
      _Host(panel: _range(asSliver: true), size: const Size(360, 1000)),
      size: const Size(480, 1100),
    );
    final Rect host = tester.getRect(find.byType(CustomScrollView));
    final Rect band = parts['weekday-band'], heading = parts['month-heading'];
    final double top = host.top + 12;
    expect(band.top - top, 8, reason: 'the band sits 8 under the top of the sliver');
    expect(band.left - host.left, 20);
    expect(host.right - band.right, 20);
    expect(heading.top - band.bottom, 12);
    expect(parts['tail'].top - _cell(tester, _d(11, 30)).bottom, 16);
    expect(parts['voice-line'].top - parts['tail'].top, 8);
  });

  testWidgets('right to left: the tail mirrors, term at the start, value at the end', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = await _pumpParts(
      tester,
      SizedBox(width: 360, child: _range()),
      direction: TextDirection.rtl,
    );
    final Rect panel = tester.getRect(find.byType(AuraDatePickerPanel));
    expect(panel.right - parts['term'].right, 20, reason: 'the term starts at the right');
    expect(parts['value'].left - panel.left, 20, reason: 'the value ends at the left');
    expect(panel.right - parts['voice-line'].right, 20);
    expect(_cell(tester, _d(10, 12)).center.dx, greaterThan(_cell(tester, _d(10, 16)).center.dx));
  });
}
