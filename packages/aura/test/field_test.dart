import 'dart:math' as math;

import 'package:flutter/rendering.dart' show RenderParagraph;

import 'support/aura_tester.dart';

/// A real typed answer holding [text].
Widget _answer(String text, {bool enabled = true, int maxLines = 1}) => AuraTextInput(
  contentType: maxLines > 1 ? AuraTextInputContentType.prose : AuraTextInputContentType.name,
  controller: TextEditingController(text: text),
  maxLines: maxLines,
  enabled: enabled,
);

/// The specimen's forms, in its order, each in one state.
List<Widget> _variants({bool error = false, bool enabled = true, bool pending = false}) => <Widget>[
  AuraField(
    label: 'Hours',
    requiredLabel: 'Required',
    helpText: 'Available: 16 hours',
    errorText: error ? 'Enter 16 hours or fewer.' : null,
    enabled: enabled,
    dependentPending: pending,
    child: _answer(error ? '24' : '12', enabled: enabled),
  ),
  AuraField(
    label: 'Name exactly as printed on the card',
    requiredLabel: 'Required',
    errorText: error ? 'Enter the name as it is printed on the card.' : null,
    enabled: enabled,
    dependentPending: pending,
    child: _answer(error ? '' : 'Sam Rivera', enabled: enabled),
  ),
  AuraField(
    label: 'Note for your manager',
    helpText: 'Your manager sees this with the request.',
    errorText: error ? 'Keep the note to 120 characters or fewer. This one has 132.' : null,
    enabled: enabled,
    dependentPending: pending,
    fixedHeight: false,
    child: _answer(
      'Away from Thursday to Monday.\nAna will cover the mornings.',
      enabled: enabled,
      maxLines: 4,
    ),
  ),
  AuraField(
    label: 'Repeat',
    requiredLabel: 'Required',
    helpText: 'The first one goes out on Monday.',
    errorText: error ? 'Choose how often it repeats.' : null,
    enabled: enabled,
    dependentPending: pending,
    containerless: true,
    // A held focus is the Field's to show, not each row's.
    child: AuraShownState(
      child: AuraChoicePicker<String?>(
        options: const <AuraChoiceOption<String?>>[
          AuraChoiceOption<String?>(id: 'week', label: 'Every week'),
          AuraChoiceOption<String?>(id: 'month', label: 'Every month'),
        ],
        value: error ? null : 'week',
        dense: true,
        onChange: (String? _) {},
      ),
    ),
  ),
  AuraField(
    label: 'Country',
    requiredLabel: 'Required',
    errorText: error ? 'Choose a country.' : null,
    enabled: enabled,
    dependentPending: pending,
    collapseEmptyFoot: true,
    child: AuraSelectField<String>(
      placeholder: 'Choose a country',
      selectedOption: error ? null : const AuraSelectOption<String>(value: 'portugal', label: 'Portugal'),
      onPressed: enabled ? () {} : null,
    ),
  ),
  AuraField(
    label: 'Event name',
    showLabel: false,
    helpText: 'Shown on the invite.',
    errorText: error ? 'Enter a name for the event.' : null,
    enabled: enabled,
    dependentPending: pending,
    child: _answer(error ? '' : 'Team lunch', enabled: enabled),
  ),
  // The legend over a required field and an optional one, as a form lays them.
  Builder(
    builder: (BuildContext context) {
      final double grouped = context.aura.spacing.grouped;
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          const AuraRequiredLegend(label: 'Required'),
          SizedBox(height: grouped),
          AuraField(
            label: 'First name',
            requiredLabel: 'Required',
            errorText: error ? 'Enter your first name.' : null,
            enabled: enabled,
            dependentPending: pending,
            child: _answer(error ? '' : 'Sam', enabled: enabled),
          ),
          SizedBox(height: grouped),
          AuraField(
            label: 'Preferred name',
            helpText: 'Shown to your team.',
            enabled: enabled,
            dependentPending: pending,
            child: _answer('', enabled: enabled),
          ),
        ],
      );
    },
  ),
];

/// Pumps [field] at [width] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget field, {
  double width = 320,
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: width, child: field),
    density: density,
    textScale: textScale,
    direction: direction,
  );
}

/// The whole Field's box.
Rect _field(WidgetTester tester) => tester.getRect(find.byType(AuraField));

/// The global y of [text]'s alphabetic baseline.
double _baseline(WidgetTester tester, String text) {
  final RenderParagraph p = tester.renderObject(find.text(text));
  // The paragraph answers only during layout; the same text laid out again gives its baseline.
  final TextPainter painter = TextPainter(
    text: p.text,
    textDirection: p.textDirection,
    textScaler: p.textScaler,
    textHeightBehavior: p.textHeightBehavior,
    strutStyle: p.strutStyle,
  )..layout();
  addTearDown(painter.dispose);
  return p.localToGlobal(Offset.zero).dy + painter.computeDistanceToActualBaseline(TextBaseline.alphabetic);
}

AuraField _hours({String? helpText = 'Available: 16 hours', String? errorText, bool collapse = false}) =>
    AuraField(
      label: 'Hours',
      requiredLabel: 'Required',
      helpText: helpText,
      errorText: errorText,
      collapseEmptyFoot: collapse,
      child: _answer('12'),
    );

void main() {
  goldens('field', () {
    Widget sized(Widget field) => SizedBox(width: 196, child: field);
    Widget focused(Widget field) => AuraShownState(focused: true, child: field);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget f in _variants()) focused(f)],
      _variants(error: true),
      _variants(enabled: false),
      _variants(pending: true),
    ];
    // One row per form: at rest, focused, error, disabled, waiting on an earlier answer.
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++)
        <Widget>[for (final List<Widget> c in columns) sized(c[v])],
    ]);
  }, size: const Size(1140, 1300));

  group('the stack, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: box height, side padding, gaps, required mark, help line', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pump(tester, _hours(), density: density);
        final Rect label = parts['label'], mark = parts['required-mark'], box = parts['enclosure'];
        final Rect tenant = parts['tenant'], foot = parts['foot'];
        final Rect field = _field(tester);
        // The text input's row is at least 48, so a compact box (controlH 40) grows to hold it.
        expect(
          box.height,
          math.max(AuraSpacing.of(density).controlH, 48),
          reason: 'the box is controlH tall, or the input\'s 48 floor',
        );
        expect(tenant.left - box.left, 16, reason: 'side padding, start');
        expect(box.right - tenant.right, 16, reason: 'side padding, end');
        expect(tenant.center.dy, box.center.dy, reason: 'a one-line control is centred');
        expect(label.top, field.top);
        expect(label.height, 20, reason: 'labelSmall 14/20');
        expect(box.top - label.bottom, 6, reason: 'label row to box');
        expect(mark.left - label.right, 2, reason: 'label to required mark, s1/2');
        expect(mark.top, label.top);
        expect(mark.height, 20, reason: 'the mark takes the label\'s line, not its own 24');
        expect(_baseline(tester, '*'), closeTo(_baseline(tester, 'Hours'), 0.01), reason: 'one baseline');
        expect(foot.top - box.bottom, 4, reason: 'box to help line');
        expect(foot.height, 20, reason: 'bodySmall 14/20');
        expect(foot.bottom, field.bottom, reason: 'no margin of its own');
        expect(box.width, field.width, reason: 'children stretch to the full width');
      });
    }
  });

  testWidgets('help, a one-line error and no copy at all take the same height', (WidgetTester tester) async {
    await _pump(tester, _hours());
    final double help = _field(tester).height;
    await _pump(tester, _hours(errorText: 'Enter 16 hours or fewer.'));
    final double error = _field(tester).height;
    await _pump(tester, _hours(helpText: null));
    final double empty = _field(tester).height;
    expect(error, help);
    expect(empty, help);
  });

  testWidgets('a long error wraps and grows the Field', (WidgetTester tester) async {
    await _pump(tester, _hours());
    final double oneLine = _field(tester).height;
    final AuraPartRegistry parts = await _pump(
      tester,
      _hours(errorText: 'Enter 16 hours or fewer. That is what is left of your time off this year.'),
      width: 240,
    );
    expect(parts['foot'].height, greaterThan(20));
    expect(_field(tester).height, oneLine + parts['foot'].height - 20);
  });

  testWidgets('collapseEmptyFoot ends at the box until there is copy', (WidgetTester tester) async {
    AuraPartRegistry parts = await _pump(tester, _hours(helpText: null, collapse: true));
    expect(parts.rectOf('foot'), isNull);
    expect(_field(tester).bottom, parts['enclosure'].bottom);
    parts = await _pump(tester, _hours(helpText: null, errorText: 'Choose a country.', collapse: true));
    expect(parts['foot'].top - parts['enclosure'].bottom, 4);
    expect(parts['foot'].height, 20);
    parts = await _pump(tester, _hours(helpText: '', collapse: true));
    expect(parts['foot'].height, 20, reason: 'an empty string counts as copy');
  });

  testWidgets('without the label row the box starts at the top', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraField(label: 'Event name', showLabel: false, child: _answer('Team lunch')),
    );
    expect(parts.rectOf('label'), isNull);
    expect(parts['enclosure'].top, _field(tester).top);
  });

  testWidgets('growing: 12 above and below, a controlH floor, and room for every line', (
    WidgetTester tester,
  ) async {
    AuraPartRegistry parts = await _pump(
      tester,
      const AuraField(label: 'Note', fixedHeight: false, child: SizedBox(height: 8)),
    );
    expect(parts['enclosure'].height, 48, reason: 'the floor');
    expect(parts['tenant'].top - parts['enclosure'].top, 12, reason: 'grows from the top');
    parts = await _pump(
      tester,
      AuraField(label: 'Note', fixedHeight: false, child: _answer('One\nTwo\nThree', maxLines: 4)),
    );
    final Rect box = parts['enclosure'], tenant = parts['tenant'];
    expect(tenant.height, greaterThanOrEqualTo(60), reason: 'room for three lines');
    expect(tenant.top - box.top, 12);
    expect(box.bottom - tenant.bottom, 12);
  });

  testWidgets('containerless: no box, the control at the start with a 48 floor', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraField(
        label: 'Repeat',
        helpText: 'The first one goes out on Monday.',
        containerless: true,
        child: SizedBox(width: 120, height: 20),
      ),
    );
    expect(parts.rectOf('enclosure'), isNull);
    final Rect label = parts['label'], tenant = parts['tenant'], foot = parts['foot'];
    expect(foot.top - 4 - (label.bottom + 6), 48, reason: 'the control row is at least 48');
    expect(tenant.left, _field(tester).left, reason: 'aligned to the start');
    expect(tenant.center.dy, (label.bottom + 6 + foot.top - 4) / 2);
  });

  testWidgets('a long label ends in an ellipsis and the mark stays beside it, either way round', (
    WidgetTester tester,
  ) async {
    const String long = 'Name exactly as it is printed on the front of the card';
    for (final TextDirection direction in TextDirection.values) {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraField(label: long, requiredLabel: 'Required', child: _answer('Sam Rivera')),
        width: 220,
        direction: direction,
      );
      final Rect label = parts['label'], mark = parts['required-mark'], field = _field(tester);
      expect(label.height, 20, reason: 'one line');
      expect(tester.renderObject<RenderParagraph>(find.text(long)).didExceedMaxLines, isTrue, reason: 'cut');
      expect(mark.width, greaterThan(0), reason: 'the mark never shrinks');
      if (direction == TextDirection.ltr) {
        expect(mark.left - label.right, 2);
        expect(mark.right, lessThanOrEqualTo(field.right));
      } else {
        expect(label.left - mark.right, 2);
        expect(mark.left, greaterThanOrEqualTo(field.left));
      }
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('the mark: the requiredMark slot in negative.color, in every state, only when required', (
    WidgetTester tester,
  ) async {
    await _pump(tester, _hours());
    final AuraThemeData aura = tester.element(find.byType(AuraField)).aura;
    final TextStyle expected = aura.typography.requiredMark(color: aura.colors.negative.color);
    for (final AuraField field in <AuraField>[
      _hours(errorText: 'Enter 16 hours or fewer.'),
      AuraField(
        label: 'Hours',
        requiredLabel: 'Required',
        enabled: false,
        child: _answer('12', enabled: false),
      ),
      AuraField(label: 'Hours', requiredLabel: 'Required', dependentPending: true, child: _answer('12')),
    ]) {
      await _pump(tester, field);
      expect(tester.widget<Text>(find.text('*')).style, expected);
    }
    final AuraPartRegistry parts = await _pump(tester, AuraField(label: 'Hours', child: _answer('12')));
    expect(find.text('*'), findsNothing);
    expect(parts.rectOf('required-mark'), isNull);
  });

  testWidgets('the word is not drawn; the control speaks it as its hint', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pump(tester, _hours());
    expect(find.text('Required'), findsNothing);
    expect(find.semantics.byHint('Required'), findsOne);
    expect(find.semantics.byLabel(RegExp(r'\*')), findsNothing, reason: 'the mark is not spoken');
    handle.dispose();
  });

  testWidgets('a required field and an optional one stand level, at 100% and 200% text', (
    WidgetTester tester,
  ) async {
    for (final double scale in <double>[1, 2]) {
      await _pump(
        tester,
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Expanded(child: _hours()),
            Expanded(
              child: AuraField(label: 'Note', helpText: 'Your manager sees this.', child: _answer('')),
            ),
          ],
        ),
        width: 600,
        textScale: scale,
      );
      final List<Rect> fields = <Rect>[
        for (final Element e in find.byType(AuraField).evaluate()) tester.getRect(find.byWidget(e.widget)),
      ];
      expect(fields[0].top, fields[1].top);
      expect(fields[0].height, fields[1].height, reason: 'at ${scale}x');
      expect(tester.getSize(find.text('*')).height, 20 * scale, reason: 'the label\'s line');
    }
  });

  testWidgets('at 200% text the help line is 40 and nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _hours(), width: 260, textScale: 2);
    final Rect label = parts['label'], mark = parts['required-mark'], box = parts['enclosure'];
    expect(label.height, 40);
    expect(box.top - label.bottom, 6);
    expect(mark.top, label.top, reason: 'the mark stays in the label\'s line');
    expect(mark.height, 40);
    expect(parts['foot'].height, greaterThanOrEqualTo(40));
    expect(box.height, greaterThanOrEqualTo(parts['tenant'].height));
    expect(tester.takeException(), isNull);

    // A one-line error still takes the help line's height.
    await _pump(tester, _hours(), width: 600, textScale: 2);
    final double help = _field(tester).height;
    await _pump(tester, _hours(errorText: 'Too many.'), width: 600, textScale: 2);
    expect(_field(tester).height, help);
  });

  testWidgets('right to left: the padding is logical', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _hours(), direction: TextDirection.rtl);
    final Rect box = parts['enclosure'], tenant = parts['tenant'], label = parts['label'];
    expect(box.right - tenant.right, 16);
    expect(label.right, box.right, reason: 'the label starts at the right');
    expect(label.left - parts['required-mark'].right, 2);
  });

  group('the legend', () {
    testWidgets('one line as tall as the word\'s, mark or no mark, at 100% and 200% text', (
      WidgetTester tester,
    ) async {
      for (final double scale in <double>[1, 2]) {
        final AuraPartRegistry parts = await _pump(
          tester,
          const AuraRequiredLegend(label: 'Required'),
          textScale: scale,
        );
        final Rect mark = parts['legend-mark'], word = parts['legend-word'];
        expect(tester.getSize(find.byType(AuraRequiredLegend)).height, 16 * scale, reason: 'metadata 12/16');
        expect(mark.top, word.top);
        expect(mark.height, word.height, reason: 'one line, one baseline');
        expect(word.left, greaterThan(mark.right), reason: 'a space between');
      }
    });

    testWidgets('the mark is the field\'s; the word is metadata, proportional, in ink.secondary', (
      WidgetTester tester,
    ) async {
      await _pump(tester, const AuraRequiredLegend(label: 'Required'));
      final AuraThemeData aura = tester.element(find.byType(AuraRequiredLegend)).aura;
      expect(
        tester.widget<Text>(find.text('*')).style,
        aura.typography.requiredMark(color: aura.colors.negative.color),
      );
      final TextStyle word = tester.widget<Text>(find.text('Required')).style!;
      expect(word.fontSize, aura.typography.metadata.fontSize);
      expect(word.height, aura.typography.metadata.height);
      expect(word.fontWeight, aura.typography.metadata.fontWeight);
      expect(word.color, aura.colors.ink.secondary);
      expect(word.fontFeatures, isEmpty, reason: 'proportional figures');
    });

    testWidgets('it starts at the reading start, wraps rather than cuts, and is not spoken', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      AuraPartRegistry parts = await _pump(
        tester,
        const AuraRequiredLegend(label: 'Required'),
        direction: TextDirection.rtl,
      );
      expect(parts['legend-mark'].right, tester.getRect(find.byType(AuraRequiredLegend)).right);
      expect(find.semantics.byLabel(RegExp('Required')), findsNothing);

      parts = await _pump(
        tester,
        const AuraRequiredLegend(label: 'Required on every page of this form'),
        width: 80,
      );
      expect(parts['legend-word'].height, greaterThan(16));
      expect(
        tester
            .renderObject<RenderParagraph>(find.text('Required on every page of this form'))
            .didExceedMaxLines,
        isFalse,
      );
      handle.dispose();
    });
  });
}
