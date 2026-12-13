import 'support/aura_tester.dart';

const double _room = 280;

Widget _bar(Widget bar) => SizedBox(width: _room, child: bar);

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget bar, {
  bool reduceMotion = false,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Brightness brightness = Brightness.light,
}) async {
  // A fresh tree each time, so a bar never animates from the previous one's value.
  await tester.pumpWidget(const SizedBox.shrink());
  return pumpAuraParts(
    tester,
    _bar(bar),
    reduceMotion: reduceMotion,
    textScale: textScale,
    direction: direction,
    brightness: brightness,
  );
}

void main() {
  goldens('progress_bar', () {
    return sheet(<List<Widget>>[
      <Widget>[
        _bar(const AuraProgressBar(value: 0.33, label: 'Vacation', valueText: '40 of 120 hrs')),
        _bar(
          const AuraProgressBar(value: 0.62, label: 'Uploading', labelPosition: AuraProgressLabelPosition.aboveFill),
        ),
        _bar(const AuraProgressBar(value: 0.5)),
        _bar(
          const AuraProgressBar(
            value: 0.33,
            size: AuraProgressBarSize.thin,
            label: 'Vacation',
            valueText: '40 of 120 hrs',
          ),
        ),
        _bar(
          const AuraProgressBar(
            value: 0.33,
            size: AuraProgressBarSize.thick,
            label: 'Vacation',
            valueText: '40 of 120 hrs',
          ),
        ),
        _bar(
          const AuraProgressBar(value: 0.4, tone: AuraProgressTone.neutral, label: 'Storage', valueText: '4 of 10 GB'),
        ),
        _bar(
          const AuraProgressBar(
            value: 0.88,
            tone: AuraProgressTone.warning,
            label: 'Vacation',
            valueText: 'Close to the limit',
          ),
        ),
        _bar(
          const AuraProgressBar(
            value: 1,
            overflowValue: 1.1,
            tone: AuraProgressTone.negative,
            label: 'Personal time',
            valueText: '18 of 16 hrs, 2 hrs over',
          ),
        ),
        _bar(const AuraProgressBar(value: 1, tone: AuraProgressTone.positive, label: 'Goal', valueText: 'Complete')),
        _bar(const AuraProgressBar(value: 0.01, label: 'Sick days')),
        _bar(const AuraProgressBar(label: 'Syncing your hours', semanticLabel: 'Syncing')),
      ],
    ]);
  }, size: const Size(660, 440));

  testWidgets('the three heights, as wide as the parent, no label means the track alone', (tester) async {
    for (final (AuraProgressBarSize size, double height) in <(AuraProgressBarSize, double)>[
      (AuraProgressBarSize.thin, 4),
      (AuraProgressBarSize.standard, 8),
      (AuraProgressBarSize.thick, 12),
    ]) {
      final AuraPartRegistry parts = await _pump(tester, AuraProgressBar(value: 0.4, size: size), textScale: 2);
      expect(parts.rectOf('track')!.size, Size(_room, height));
      expect(parts.rectOf('fill')!.width, closeTo(_room * 0.4, 0.01));
      expect(tester.getSize(find.byType(AuraProgressBar)).height, height);
      expect(parts.rectOf('label'), isNull);
    }
  });

  testWidgets('the fill starts at the right in right to left', (tester) async {
    final AuraPartRegistry parts = await _pump(tester, const AuraProgressBar(value: 0.4), direction: TextDirection.rtl);
    expect(parts.rectOf('fill')!.right, parts.rectOf('track')!.right);
  });

  testWidgets('a value is clamped, and any value above 0 draws at least a dot', (tester) async {
    AuraPartRegistry parts = await _pump(tester, const AuraProgressBar(value: 3));
    expect(parts.rectOf('fill')!.width, _room);
    parts = await _pump(tester, const AuraProgressBar(value: 0.01));
    expect(parts.rectOf('fill')!.width, 8);
    parts = await _pump(tester, const AuraProgressBar(value: 0));
    expect(parts.rectOf('fill'), isNull);
  });

  testWidgets('the tip is centred on the fill and held inside the track, both directions', (tester) async {
    const AuraProgressLabelPosition above = AuraProgressLabelPosition.aboveFill;
    for (final TextDirection dir in TextDirection.values) {
      final double sign = dir == TextDirection.ltr ? 1 : -1;
      for (final double v in <double>[0.02, 0.5, 0.98]) {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraProgressBar(value: v, label: 'Up', labelPosition: above),
          direction: dir,
        );
        final Rect tip = parts.rectOf('tip')!;
        final Rect track = parts.rectOf('track')!;
        expect(tip.left, greaterThanOrEqualTo(track.left - 0.01));
        expect(tip.right, lessThanOrEqualTo(track.right + 0.01));
        final double fillEnd = dir == TextDirection.ltr ? track.left + _room * v : track.right - _room * v;
        if (v == 0.5) {
          expect(tip.center.dx, closeTo(fillEnd, 0.5));
        } else {
          // Near an end the tip stops at the track's edge, on that end.
          final bool atStart = v < 0.5;
          expect(
            atStart == (sign > 0) ? tip.left : tip.right,
            closeTo(atStart == (sign > 0) ? track.left : track.right, 0.01),
          );
        }
        expect(tip.bottom + 2, closeTo(track.top, 0.01));
      }
    }
  });

  testWidgets('header: label and value text above the track, six apart; position none drops the value', (tester) async {
    AuraPartRegistry parts = await _pump(
      tester,
      const AuraProgressBar(value: 0.3, label: 'Vacation', valueText: '40 of 120 hrs'),
    );
    expect(parts.rectOf('label')!.left, parts.rectOf('track')!.left);
    expect(parts.rectOf('value-text')!.right, closeTo(parts.rectOf('track')!.right, 0.01));
    expect(parts.rectOf('label')!.bottom + 6, closeTo(parts.rectOf('track')!.top, 0.01));
    parts = await _pump(
      tester,
      const AuraProgressBar(value: 0.3, label: 'Vacation', labelPosition: AuraProgressLabelPosition.none),
    );
    expect(parts.rectOf('label'), isNotNull);
    expect(parts.rectOf('value-text'), isNull);
    expect(parts.rectOf('tip'), isNull);
  });

  testWidgets('at text scale 2 the tip form becomes the header, each on its own line', (tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraProgressBar(value: 0.5, label: 'Up', labelPosition: AuraProgressLabelPosition.aboveFill),
      textScale: 2,
    );
    expect(parts.rectOf('tip'), isNull);
    expect(parts.rectOf('value-text')!.top, greaterThanOrEqualTo(parts.rectOf('label')!.bottom));
  });

  testWidgets('the default tone paints the brand fill on the neutral track, light and dark', (tester) async {
    for (final Brightness brightness in Brightness.values) {
      await _pump(tester, const AuraProgressBar(value: 0.5), brightness: brightness);
      final AuraThemeData theme = AuraThemeData.compose(brightness: brightness);
      final AuraProgressToneColors colors = AuraProgressTone.brand.of(theme.colors);
      expect(colors.fill, theme.colors.brand.primary);
      expect(colors.track, theme.colors.neutral.soft);
      final Iterable<AuraPaperSheet> sheets = tester.widgetList<AuraPaperSheet>(find.byType(AuraPaperSheet));
      expect(sheets.map((AuraPaperSheet s) => s.color), <Color>[colors.track, colors.fill]);
    }
  });

  testWidgets('semantics: label and value, over the limit, and live for none', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, _bar(const AuraProgressBar(value: 0.66)));
    expect(tester.getSemantics(find.byType(AuraProgressBar)), matchesSemantics(label: 'Progress', value: '66%'));
    await pumpAura(tester, _bar(const AuraProgressBar(value: 0.33, label: 'Vacation', valueText: '40 of 120 hrs')));
    expect(
      tester.getSemantics(find.byType(AuraProgressBar)),
      matchesSemantics(label: 'Vacation', value: '40 of 120 hrs'),
    );
    await pumpAura(
      tester,
      _bar(const AuraProgressBar(value: 1, overflowValue: 1.1, label: 'Time', semanticValue: '2 hours over')),
    );
    expect(tester.getSemantics(find.byType(AuraProgressBar)), matchesSemantics(label: 'Time', value: '2 hours over'));
    await pumpAura(tester, _bar(const AuraProgressBar(value: 1, overflowValue: 1.1, label: 'Time')));
    expect(tester.getSemantics(find.byType(AuraProgressBar)), matchesSemantics(label: 'Time', value: '110%'));
    await pumpAura(tester, _bar(const AuraProgressBar(semanticLabel: 'Syncing')));
    expect(tester.getSemantics(find.byType(AuraProgressBar)), matchesSemantics(label: 'Syncing', isLiveRegion: true));
    await tester.pumpWidget(const SizedBox.shrink());
    handle.dispose();
  });

  testWidgets('the first value is drawn at once; a new value travels, or jumps under reduced motion', (tester) async {
    Future<AuraPartRegistry> at(double value, {bool reduce = false}) async {
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      await pumpAura(
        tester,
        AuraPartScope(
          registry: parts,
          child: _bar(AuraProgressBar(value: value)),
        ),
        reduceMotion: reduce,
      );
      return parts;
    }

    AuraPartRegistry parts = await at(0.2);
    expect(parts.rectOf('fill')!.width, closeTo(_room * 0.2, 0.01));
    parts = await at(0.8);
    await tester.pump(const Duration(milliseconds: 100));
    final double mid = parts.rectOf('fill')!.width;
    expect(mid, greaterThan(_room * 0.2));
    expect(mid, lessThan(_room * 0.8));
    await tester.pump(const Duration(milliseconds: 400));
    expect(parts.rectOf('fill')!.width, closeTo(_room * 0.8, 0.01));

    parts = await at(0.2, reduce: true);
    parts = await at(0.8, reduce: true);
    expect(parts.rectOf('fill')!.width, closeTo(_room * 0.8, 0.01));
  });

  testWidgets('the band loops, and is gone under reduced motion', (tester) async {
    AuraPartRegistry parts = await _pump(tester, const AuraProgressBar());
    expect(tester.binding.transientCallbackCount, greaterThan(0));
    final double before = parts.rectOf('band')!.left;
    await tester.pump(const Duration(milliseconds: 500));
    expect(parts.rectOf('band')!.left, greaterThan(before));
    expect(parts.rectOf('band')!.width, closeTo(_room * 0.3, 0.01));
    await tester.pumpWidget(const SizedBox.shrink());

    parts = await _pump(tester, const AuraProgressBar(), reduceMotion: true);
    expect(tester.binding.transientCallbackCount, 0);
    expect(parts.rectOf('band'), isNull);
    expect(parts.rectOf('track'), isNotNull);
  });
}
