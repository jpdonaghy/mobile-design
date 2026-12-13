import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const String _label = 'Contribution';
const String _help = 'Currency: USD';
const String _limit = 'Enter a contribution within your plan limit';
const Locale _german = Locale('de', 'DE');

/// Every answer the picker reported, in order.
typedef _Log = List<AuraAmountValue>;

/// A form that keeps the picker's answer and hands it back, as an app does. A new [value] from
/// the test replaces the answer.
class _Host extends StatefulWidget {
  const _Host({
    required this.log,
    this.value = const AuraAmountValue(),
    this.currencyCode = 'USD',
    this.percentDecimalDigits = 2,
    this.enabled = true,
    this.pending = false,
    this.requiredLabel,
    this.currencySemanticLabel,
  });

  final _Log log;
  final AuraAmountValue value;
  final String currencyCode;
  final int percentDecimalDigits;
  final bool enabled;
  final bool pending;
  final String? requiredLabel;
  final String? currencySemanticLabel;

  @override
  State<_Host> createState() => _HostState();
}

class _HostState extends State<_Host> {
  late AuraAmountValue _value = widget.value;

  @override
  void didUpdateWidget(_Host old) {
    super.didUpdateWidget(old);
    if (old.value != widget.value) _value = widget.value;
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 320,
    child: AuraField(
      label: _label,
      helpText: _help,
      requiredLabel: widget.requiredLabel,
      enabled: widget.enabled,
      dependentPending: widget.pending,
      child: AuraFixedPercentPicker(
        currencyCode: widget.currencyCode,
        currencySemanticLabel: widget.currencySemanticLabel,
        percentDecimalDigits: widget.percentDecimalDigits,
        enabled: widget.enabled,
        value: _value,
        onChanged: (AuraAmountValue v) {
          widget.log.add(v);
          setState(() => _value = v);
        },
      ),
    ),
  );
}

/// A Field round a picker that holds [value], for the sheet.
Widget _cell(
  AuraAmountValue value, {
  String label = _label,
  String help = _help,
  String currencyCode = 'USD',
  String? error,
  bool enabled = true,
  bool pending = false,
  FocusNode? focusNode,
  Key? key,
}) => SizedBox(
  key: key,
  width: 300,
  child: AuraField(
    label: label,
    helpText: help,
    errorText: error,
    enabled: enabled,
    dependentPending: pending,
    child: AuraFixedPercentPicker(
      currencyCode: currencyCode,
      value: value,
      enabled: enabled,
      focusNode: focusNode,
      onChanged: (AuraAmountValue _) {},
    ),
  ),
);

const Key _pressedCell = ValueKey<String>('pressed');

/// Money, a percent, empty; no cents, German, negative; error, unavailable, waiting; editing,
/// a unit button held down, right to left.
Widget _sheet(FocusNode editing) => sheet(<List<Widget>>[
  <Widget>[
    _cell(const AuraAmountValue(amount: 1250)),
    _cell(const AuraAmountValue(amount: 6, unit: AuraAmountUnit.percent)),
    _cell(const AuraAmountValue()),
  ],
  <Widget>[
    _cell(const AuraAmountValue(amount: 30000), label: 'Gift', help: 'Currency: JPY', currencyCode: 'JPY'),
    Localizations(
      locale: _german,
      delegates: const <LocalizationsDelegate<Object?>>[DefaultWidgetsLocalizations.delegate],
      child: _cell(
        const AuraAmountValue(amount: 1250),
        label: 'Beitrag',
        help: 'Währung: EUR',
        currencyCode: 'EUR',
      ),
    ),
    _cell(const AuraAmountValue(amount: -40), label: 'Adjustment', help: 'Taken off the next payment'),
  ],
  <Widget>[
    _cell(const AuraAmountValue(amount: 2500), error: _limit),
    _cell(const AuraAmountValue(amount: 250), enabled: false),
    _cell(const AuraAmountValue(amount: 6, unit: AuraAmountUnit.percent), pending: true),
  ],
  <Widget>[
    _cell(const AuraAmountValue(amount: 1250), focusNode: editing),
    _cell(const AuraAmountValue(amount: 250), key: _pressedCell),
    Directionality(
      textDirection: TextDirection.rtl,
      child: _cell(const AuraAmountValue(amount: 1250)),
    ),
  ],
]);

/// Pumps [child] under a part scope and returns where its parts landed.
final Finder _editable = find.byType(EditableText);

String _text(WidgetTester tester) => tester.widget<EditableText>(_editable).controller.text;

TextSelection _selection(WidgetTester tester) => tester.widget<EditableText>(_editable).controller.selection;

Future<void> _blur(WidgetTester tester) async {
  FocusManager.instance.primaryFocus?.unfocus();
  await tester.pump();
}

void main() {
  for (final Brightness brightness in Brightness.values) {
    testWidgets('fixed-percent-picker golden, ${brightness.name}', (WidgetTester tester) async {
      final FocusNode editing = FocusNode();
      addTearDown(editing.dispose);
      await withRealShadows(() async {
        await pumpAura(tester, _sheet(editing), brightness: brightness, size: const Size(1020, 640));
        // Held down before the editor takes focus, so the press is not a tap outside it.
        final TestGesture press = await tester.startGesture(
          tester.getCenter(find.descendant(of: find.byKey(_pressedCell), matching: find.text('%'))),
        );
        editing.requestFocus();
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));
        await expectGolden('fixed-percent-picker', brightness);
        await press.up();
      });
    });
  }

  group('sizes', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: a 56 row, a 48 editor, 8 apart, a 96 x 48 track', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(
          tester,
          _Host(log: <AuraAmountValue>[], value: const AuraAmountValue(amount: 250)),
          density: density,
        );
        final Rect box = parts['enclosure'], editor = parts['amount-editor'], toggle = parts['unit-toggle'];
        expect(box.height, 56, reason: 'the row is 48 plus 4 above and below; the Field grows to it');
        expect(toggle.top - box.top, 4);
        expect(box.bottom - toggle.bottom, 4);
        expect(editor.height, 48);
        expect(editor.center.dy, toggle.center.dy);
        expect(editor.left - box.left, 16, reason: 'the Field pads its control 16 at each side');
        expect(box.right - toggle.right, 16);
        expect(toggle.left - editor.right, 8);
        expect(toggle.size, const Size(96, 48));
        expect(parts['unit-button'].size, const Size(48, 48));
      });
    }

    testWidgets('the thumb is half the track, inset 3, and slides to the chosen unit', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _Host(log: <AuraAmountValue>[], value: const AuraAmountValue(amount: 250)),
      );
      final Rect toggle = parts['unit-toggle'];
      expect(parts['thumb'], Rect.fromLTWH(toggle.left + 3, toggle.top + 3, 42, 42));
      await tester.tap(find.text('%'));
      await tester.pumpAndSettle();
      expect(parts['thumb'], Rect.fromLTWH(toggle.left + 48 + 3, toggle.top + 3, 42, 42));
    });

    testWidgets('right to left: the toggle at the start side, currency at its start', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _Host(log: <AuraAmountValue>[], value: const AuraAmountValue(amount: 250)),
        direction: TextDirection.rtl,
      );
      final Rect box = parts['enclosure'], editor = parts['amount-editor'], toggle = parts['unit-toggle'];
      expect(toggle.left - box.left, 16);
      expect(editor.left - toggle.right, 8);
      expect(parts['thumb'].right, toggle.right - 3, reason: 'currency is at the logical start');
      expect(tester.getCenter(find.text(r'$')).dx, greaterThan(tester.getCenter(find.text('%')).dx));
    });

    testWidgets('both buttons take the wider label, 8 each side', (WidgetTester tester) async {
      // A code with no symbol is drawn as itself.
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _Host(log: <AuraAmountValue>[], currencyCode: 'XAU', value: const AuraAmountValue(amount: 2)),
        textScale: 2,
      );
      final double label = tester.getSize(find.text('XAU')).width;
      final Rect toggle = parts['unit-toggle'];
      expect(parts['unit-button'].width, (label + 16).ceilToDouble());
      expect(toggle.width, 2 * parts['unit-button'].width);
    });

    testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _Host(log: <AuraAmountValue>[], value: const AuraAmountValue(amount: 1250)),
        textScale: 2,
      );
      final Rect toggle = parts['unit-toggle'], box = parts['enclosure'];
      expect(toggle.height, 40 + 16, reason: 'a 40 line and 8 above and below');
      expect(box.height, toggle.height + 8);
      for (final String glyph in <String>[r'$', '%']) {
        final RenderParagraph p = tester.renderObject(find.text(glyph));
        expect(p.didExceedMaxLines, isFalse);
        final Rect r = tester.getRect(find.text(glyph));
        expect(toggle.contains(r.topLeft) && toggle.contains(r.bottomRight - const Offset(1, 1)), isTrue);
      }
      expect(tester.takeException(), isNull);
    });
  });

  group('the answer', () {
    testWidgets('typed: read as a number, shown in full when left, editable when back', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log));
      expect(_text(tester), '');
      await tester.enterText(_editable, '1234.5');
      expect(log.last, const AuraAmountValue(amount: 1234.5));
      await _blur(tester);
      expect(_text(tester), r'$1,234.50');
      await tester.showKeyboard(_editable);
      await tester.pump();
      expect(_text(tester), '1234.5');
      expect(_selection(tester), const TextSelection(baseOffset: 0, extentOffset: 6), reason: 'all of it selected');
    });

    testWidgets('a percent rests at its places with the sign', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(amount: 12.5, unit: AuraAmountUnit.percent)));
      expect(_text(tester), '12.50%');
      await pumpAura(
        tester,
        Localizations(
          locale: _german,
          delegates: const <LocalizationsDelegate<Object?>>[DefaultWidgetsLocalizations.delegate],
          child: _Host(log: log, value: const AuraAmountValue(amount: 1250.5, unit: AuraAmountUnit.percent)),
        ),
      );
      expect(_text(tester), '1.250,50\u00A0%');
    });

    testWidgets('money in its own form: no cents, German, negative', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log, currencyCode: 'JPY', value: const AuraAmountValue(amount: 30000)));
      expect(_text(tester), '¥30,000');
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(amount: -40)));
      expect(_text(tester), '\u2212\$40.00', reason: 'a true minus');
      await pumpAura(
        tester,
        Localizations(
          locale: _german,
          delegates: const <LocalizationsDelegate<Object?>>[DefaultWidgetsLocalizations.delegate],
          child: _Host(log: log, currencyCode: 'EUR', value: const AuraAmountValue(amount: 1250)),
        ),
      );
      expect(_text(tester), '1.250,00\u00A0€');
      expect(log, isEmpty);
    });

    testWidgets('the placeholder is zero at the active places', (WidgetTester tester) async {
      await pumpAura(tester, _Host(log: <AuraAmountValue>[]));
      expect(find.text('0.00', findRichText: true), findsOneWidget);
      await pumpAura(tester, _Host(log: <AuraAmountValue>[], currencyCode: 'JPY'));
      expect(find.text('0', findRichText: true), findsOneWidget);
      await pumpAura(
        tester,
        _Host(log: <AuraAmountValue>[], percentDecimalDigits: 3, value: const AuraAmountValue(unit: AuraAmountUnit.percent)),
      );
      expect(find.text('0.000', findRichText: true), findsOneWidget);
    });

    testWidgets('anything but digits, one separator and a leading minus is refused', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log));
      await tester.enterText(_editable, '12');
      for (final String bad in <String>['12a', '1-2', '1.2.3', '12e3']) {
        await tester.enterText(_editable, bad);
        expect(_text(tester), '12', reason: bad);
      }
      expect(log, const <AuraAmountValue>[AuraAmountValue(amount: 12)]);
    });

    testWidgets('symbols, codes, grouping, spaces and marks are dropped; other digits and minus signs mapped', (
      WidgetTester tester,
    ) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log));
      await tester.enterText(_editable, r'$1,234.56');
      expect(_text(tester), '1234.56');
      await tester.enterText(_editable, 'USD 1 000\u200E');
      expect(_text(tester), '1000');
      await tester.enterText(_editable, '\uFF11\uFF12.\u0665');
      expect(_text(tester), '12.5', reason: 'fullwidth and Arabic-Indic digits');
      await tester.enterText(_editable, '\u22127');
      expect(_text(tester), '-7');
      expect(log.last, const AuraAmountValue(amount: -7));
    });

    testWidgets('a German keyboard: comma for the decimal, dot for grouping', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(
        tester,
        Localizations(
          locale: _german,
          delegates: const <LocalizationsDelegate<Object?>>[DefaultWidgetsLocalizations.delegate],
          child: _Host(log: log, currencyCode: 'EUR'),
        ),
      );
      await tester.enterText(_editable, '1.234,5');
      expect(_text(tester), '1234,5');
      expect(log.last, const AuraAmountValue(amount: 1234.5));
      await _blur(tester);
      expect(_text(tester), '1.234,50\u00A0€');
    });

    testWidgets('excess places are rounded on entry, half away from zero, exactly', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log));
      await tester.enterText(_editable, '1.005');
      expect(_text(tester), '1.01');
      expect(log.last, const AuraAmountValue(amount: 1.01));
      await tester.enterText(_editable, '-2.675');
      expect(_text(tester), '-2.68');
      await tester.enterText(_editable, '9.999');
      expect(_text(tester), '10.00');
      expect(log.last.amount, 10);
    });

    testWidgets('a partial entry is no amount yet; the unit stays', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(unit: AuraAmountUnit.percent)));
      await tester.enterText(_editable, '12');
      expect(log.last, const AuraAmountValue(amount: 12, unit: AuraAmountUnit.percent));
      for (final String partial in <String>['12.', '-', '']) {
        await tester.enterText(_editable, partial);
        expect(log.last, const AuraAmountValue(unit: AuraAmountUnit.percent), reason: partial);
        expect(_text(tester), partial, reason: 'the echoed answer keeps the text');
      }
    });

    testWidgets('leaving with a trailing separator keeps the number', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log));
      await tester.enterText(_editable, '12.');
      expect(log, isEmpty, reason: 'still no amount');
      await _blur(tester);
      expect(log.last, const AuraAmountValue(amount: 12));
      expect(_text(tester), r'$12.00');
    });

    testWidgets('text under composition is left alone until it ends', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log));
      await tester.showKeyboard(_editable);
      tester.testTextInput.updateEditingValue(
        const TextEditingValue(
          text: '5\uFF58',
          selection: TextSelection.collapsed(offset: 2),
          composing: TextRange(start: 1, end: 2),
        ),
      );
      await tester.pump();
      expect(_text(tester), '5\uFF58');
      expect(log, isEmpty);
      tester.testTextInput.updateEditingValue(
        const TextEditingValue(text: '5\uFF15', selection: TextSelection.collapsed(offset: 2)),
      );
      await tester.pump();
      expect(_text(tester), '55');
      expect(log.last, const AuraAmountValue(amount: 55));
    });

    testWidgets('a different answer from the parent replaces the text', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(amount: 1)));
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(amount: 40)));
      expect(_text(tester), r'$40.00');
      await tester.enterText(_editable, '12.');
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(amount: 7, unit: AuraAmountUnit.percent)));
      expect(_text(tester), '7', reason: 'while editing, in the editing form');
    });
  });

  group('rounding to the unit', () {
    testWidgets('an initial or new answer is rounded and reported after the frame', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(amount: 1.005)));
      expect(log, const <AuraAmountValue>[AuraAmountValue(amount: 1.01)]);
      expect(_text(tester), r'$1.01');
      await pumpAura(tester, _Host(log: log, value: const AuraAmountValue(amount: -12.5), currencyCode: 'JPY'));
      expect(log.last, const AuraAmountValue(amount: -13));
    });

    testWidgets('a new currency or precision rounds the answer held', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      const AuraAmountValue start = AuraAmountValue(amount: 12.75, unit: AuraAmountUnit.percent);
      await pumpAura(tester, _Host(log: log, value: start));
      expect(log, isEmpty);
      await pumpAura(tester, _Host(log: log, value: start, percentDecimalDigits: 1));
      expect(log.last, const AuraAmountValue(amount: 12.8, unit: AuraAmountUnit.percent));
      expect(_text(tester), '12.8%');
      const AuraAmountValue money = AuraAmountValue(amount: 12.75);
      await pumpAura(tester, _Host(log: log, value: money));
      await pumpAura(tester, _Host(log: log, value: money, currencyCode: 'JPY'));
      expect(log.last, const AuraAmountValue(amount: 13));
      expect(_text(tester), '¥13');
    });

    testWidgets('switching keeps the number at the new places; lost digits never return', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(
        tester,
        _Host(log: log, currencyCode: 'JPY', value: const AuraAmountValue(amount: 12.75, unit: AuraAmountUnit.percent)),
      );
      await tester.tap(find.text('¥'));
      await tester.pump();
      expect(log.last, const AuraAmountValue(amount: 13));
      expect(_text(tester), '¥13');
      await tester.tap(find.text('%'));
      await tester.pump();
      expect(log.last, const AuraAmountValue(amount: 13, unit: AuraAmountUnit.percent));
      expect(_text(tester), '13.00%');
      final int reported = log.length;
      await tester.tap(find.text('%'));
      await tester.pump();
      expect(log.length, reported, reason: 'the chosen unit again does nothing');
    });

    testWidgets('switching while typing keeps the editor and shows the rounded number', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      await pumpAura(tester, _Host(log: log, currencyCode: 'JPY', value: const AuraAmountValue(unit: AuraAmountUnit.percent)));
      await tester.enterText(_editable, '12.5');
      await tester.tap(find.text('¥'));
      await tester.pump();
      expect(FocusManager.instance.primaryFocus, tester.widget<EditableText>(_editable).focusNode);
      expect(_text(tester), '13');
      expect(log.last, const AuraAmountValue(amount: 13));
    });
  });

  group('input', () {
    testWidgets('Enter and Space choose a unit; Done and a tap outside leave the editor', (WidgetTester tester) async {
      final _Log log = <AuraAmountValue>[];
      // An app's key bindings, and its root as the surface a tap outside is measured on.
      await pumpAura(
        tester,
        Shortcuts(
          shortcuts: WidgetsApp.defaultShortcuts,
          child: Actions(
            actions: WidgetsApp.defaultActions,
            child: TapRegionSurface(
              child: Listener(
                behavior: HitTestBehavior.opaque,
                child: SizedBox.expand(child: Center(child: _Host(log: log))),
              ),
            ),
          ),
        ),
      );
      await tester.enterText(_editable, '5');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(FocusManager.instance.primaryFocus?.context?.widget, isNot(isA<EditableText>()));
      expect(_text(tester), r'$5.00');

      await tester.showKeyboard(_editable);
      await tester.pump();
      await tester.tapAt(const Offset(4, 4));
      await tester.pump();
      expect(tester.widget<EditableText>(_editable).focusNode.hasFocus, isFalse);

      await tester.showKeyboard(_editable);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(log.last, const AuraAmountValue(amount: 5, unit: AuraAmountUnit.percent));
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shift);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shift);
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pump();
      expect(log.last, const AuraAmountValue(amount: 5));
    });

    testWidgets('unavailable or waiting: no typing and no switching', (WidgetTester tester) async {
      for (final (bool enabled, bool pending) in <(bool, bool)>[(false, false), (true, true)]) {
        final _Log log = <AuraAmountValue>[];
        await pumpAura(
          tester,
          _Host(log: log, enabled: enabled, pending: pending, value: const AuraAmountValue(amount: 250)),
        );
        await tester.tap(_editable, warnIfMissed: false);
        await tester.tap(find.text('%'), warnIfMissed: false);
        await tester.pump();
        expect(tester.widget<EditableText>(_editable).focusNode.hasFocus, isFalse);
        expect(log, isEmpty);
        expect(_text(tester), r'$250.00');
      }
    });

    testWidgets('the thumb jumps under reduced motion', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, _Host(log: <AuraAmountValue>[]), reduceMotion: true);
      await tester.tap(find.text('%'));
      await tester.pump();
      await tester.pump();
      expect(parts['thumb'].left, parts['unit-toggle'].left + 48 + 3);
    });
  });

  testWidgets('semantics: the editor and each unit speak the label and the unit', (WidgetTester tester) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    await pumpAura(
      tester,
      _Host(
        log: <AuraAmountValue>[],
        requiredLabel: 'Required',
        currencySemanticLabel: 'US dollars',
        value: const AuraAmountValue(amount: 250),
      ),
    );
    expect(
      tester.getSemantics(_editable),
      matchesSemantics(
        label: 'Contribution US dollars',
        hint: 'Required',
        value: r'$250.00',
        isTextField: true,
        isEnabled: true,
        hasEnabledState: true,
        isFocusable: true,
        hasTapAction: true,
        hasFocusAction: true,
        textDirection: TextDirection.ltr,
      ),
    );
    expect(
      find.bySemanticsLabel('Contribution US dollars'),
      findsNWidgets(2),
      reason: 'the editor and the currency button',
    );
    expect(
      tester.getSemantics(find.bySemanticsLabel('Contribution %')),
      matchesSemantics(
        label: 'Contribution %',
        isButton: true,
        hasEnabledState: true,
        isEnabled: true,
        hasTapAction: true,
        isInMutuallyExclusiveGroup: true,
        hasSelectedState: true,
        isSelected: false,
        isFocusable: true,
        hasFocusAction: true,
      ),
    );
    semantics.dispose();
  });
}
