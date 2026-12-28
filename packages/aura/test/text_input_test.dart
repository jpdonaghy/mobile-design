import 'package:aura/src/components/text_input/text_input_format.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

/// A controller holding [text], disposed when the test ends.
TextEditingController _text(String text) {
  final TextEditingController c = TextEditingController(text: text);
  addTearDown(c.dispose);
  return c;
}

/// The specimen's forms, in its order, each in one state.
List<Widget> _forms({bool empty = false, bool enabled = true, bool pending = false}) {
  AuraField field(String label, Widget input, {String? required, String? help, bool grows = false}) =>
      AuraField(
        label: label,
        requiredLabel: required,
        helpText: help,
        enabled: enabled,
        dependentPending: pending,
        fixedHeight: !grows,
        child: input,
      );
  TextEditingController value(String text) => _text(empty ? '' : text);
  return <Widget>[
    field(
      'Full name',
      AuraTextInput(
        contentType: AuraTextInputContentType.name,
        controller: value('Sam Rivera'),
        enabled: enabled,
      ),
      required: 'Required',
    ),
    field(
      'Email',
      AuraTextInput(
        contentType: AuraTextInputContentType.email,
        controller: value('sam.rivera@example.com'),
        showClearButton: true,
        clearSemanticLabel: 'Clear email',
        enabled: enabled,
      ),
      help: 'Your receipt goes here.',
    ),
    field(
      'Hours',
      AuraTextInput(
        contentType: AuraTextInputContentType.amount,
        controller: value('7.5'),
        placeholder: '0.0',
        unit: 'HOURS',
        fractionDigits: 1,
        enabled: enabled,
      ),
      required: 'Required',
      help: 'Available: 16 hours',
    ),
    field(
      'Password',
      AuraTextInput(
        contentType: AuraTextInputContentType.credentialPassword,
        controller: value('maple-river-42'),
        revealSemanticLabel: 'Show password',
        hideSemanticLabel: 'Hide password',
        enabled: enabled,
      ),
    ),
    field(
      'Note for your manager',
      AuraTextInput(
        contentType: AuraTextInputContentType.prose,
        controller: value('Away from Thursday to Monday.\nAna will cover the morning deliveries.'),
        maxLines: 4,
        enabled: enabled,
      ),
      help: 'Your manager sees this with the request.',
      grows: true,
    ),
    field(
      'Mobile phone',
      AuraTextInput(
        contentType: AuraTextInputContentType.phone,
        controller: _text(''),
        placeholder: '(555) 555-0100',
        enabled: enabled,
      ),
    ),
    field(
      'Time worked',
      AuraTextInput(
        contentType: AuraTextInputContentType.duration,
        controller: value('7:45'),
        placeholder: '0:00',
        enabled: enabled,
      ),
      help: 'Scheduled: 8:00',
    ),
  ];
}

/// Pumps [child] at [width] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  double width = 320,
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: width, child: child),
    density: density,
    textScale: textScale,
    direction: direction,
  );
}

AuraField _hours() => AuraField(
  label: 'Hours',
  helpText: 'Available: 16 hours',
  child: AuraTextInput(contentType: AuraTextInputContentType.amount, controller: _text('7.5'), unit: 'HOURS'),
);

AuraField _password() => AuraField(
  label: 'Password',
  child: AuraTextInput(
    contentType: AuraTextInputContentType.credentialPassword,
    controller: _text('maple-river-42'),
    revealSemanticLabel: 'Show password',
    hideSemanticLabel: 'Hide password',
  ),
);

/// The value with its caret at [caret] (null: at the end).
TextEditingValue _at(String text, [int? caret]) => TextEditingValue(
  text: text,
  selection: TextSelection.collapsed(offset: caret ?? text.length),
);

/// [keys] typed over the selection, as a keyboard sends them.
TextEditingValue _type(TextInputFormatter f, TextEditingValue old, String keys) {
  final TextSelection s = old.selection;
  return f.formatEditUpdate(old, _at(old.text.replaceRange(s.start, s.end, keys), s.start + keys.length));
}

TextEditingValue _backspace(TextInputFormatter f, TextEditingValue old) {
  final int c = old.selection.baseOffset;
  return f.formatEditUpdate(old, _at(old.text.replaceRange(c - 1, c, ''), c - 1));
}

TextEditingValue _forwardDelete(TextInputFormatter f, TextEditingValue old) {
  final int c = old.selection.baseOffset;
  return f.formatEditUpdate(old, _at(old.text.replaceRange(c, c + 1, ''), c));
}

/// [keys] typed one by one into an empty field.
String _typed(TextInputFormatter f, String keys) =>
    keys.split('').fold(_at(''), (TextEditingValue v, String k) => _type(f, v, k)).text;

EditableText _editable(WidgetTester tester) => tester.widget(find.byType(EditableText));

void main() {
  goldens('text_input', () {
    Widget sized(Widget field) => SizedBox(width: 240, child: field);
    Widget focused(Widget field) => AuraShownState(focused: true, child: field);
    final List<List<Widget>> columns = <List<Widget>>[
      _forms(),
      <Widget>[for (final Widget f in _forms()) focused(f)],
      _forms(empty: true),
      _forms(enabled: false),
      _forms(pending: true),
    ];
    // One row per form: filled, focused, empty, disabled, waiting on an earlier answer.
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++)
        <Widget>[for (final List<Widget> c in columns) sized(c[v])],
    ]);
  }, size: const Size(1344, 960));

  group('the row, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: row 48, typing area 44, unit gap 8', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(tester, _hours(), density: density);
        final Rect row = parts['tenant'], region = parts['editable-region'], unit = parts['unit'];
        final Rect box = parts['enclosure'];
        expect(row.height, 48, reason: 'the row is standardTapTarget tall');
        expect(region.height, 44, reason: 'the typing area is touchTarget tall');
        expect(region.center.dy, row.center.dy, reason: 'one line is centred');
        expect(unit.left - region.right, 8, reason: 'unit gap s2');
        expect(unit.right, row.right, reason: 'the unit ends the row');
        expect(unit.center.dy, row.center.dy);
        expect(unit.height, 16, reason: 'metadata 12/16');
        // The 48 row is the floor even where the Field's own floor, controlH, is lower.
        final double controlH = AuraSpacing.of(density).controlH;
        expect(box.height, controlH > 48 ? controlH : 48);
      });
    }
  });

  testWidgets('the eye toggle: 48 square at the end, a 20 glyph at its end', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _password());
    final Rect row = parts['tenant'], eye = parts['eye-toggle'], region = parts['editable-region'];
    final Rect glyph = tester.getRect(find.byType(AuraIcon));
    expect(eye.size, const Size(48, 48));
    expect(eye.right, row.right);
    expect(region.right, eye.left, reason: 'the typing area runs up to the toggle');
    expect(glyph.size, const Size(20, 20));
    expect(glyph.right, eye.right, reason: 'the glyph sits at the logical end');
    expect(glyph.center.dy, eye.center.dy);
  });

  testWidgets('the clear button: 48 square, only while focused and not empty', (WidgetTester tester) async {
    final TextEditingController c = _text('sam@example.com');
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraField(
        label: 'Email',
        child: AuraTextInput(
          contentType: AuraTextInputContentType.email,
          controller: c,
          showClearButton: true,
          clearSemanticLabel: 'Clear email',
        ),
      ),
    );
    expect(parts.rectOf('clear-button'), isNull, reason: 'not focused');
    await tester.tap(find.byType(EditableText));
    await tester.pump();
    final Rect clear = parts['clear-button'];
    expect(clear.size, const Size(48, 48));
    expect(clear.right, parts['tenant'].right);
    expect(tester.getSize(find.byType(AuraIcon)), const Size(20, 20));
    c.clear();
    await tester.pump();
    expect(parts.rectOf('clear-button'), isNull, reason: 'empty');
  });

  testWidgets('multiline: top-aligned, 12 inside the Field\'s box, 1 to 4 lines', (
    WidgetTester tester,
  ) async {
    final TextEditingController c = _text('One');
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraField(
        label: 'Note',
        fixedHeight: false,
        child: AuraTextInput(contentType: AuraTextInputContentType.prose, controller: c, maxLines: 4),
      ),
    );
    Rect region = parts['editable-region'];
    final Rect row = parts['tenant'], box = parts['enclosure'];
    expect(region.top, row.top, reason: 'the typing area starts at the top of the row');
    expect(row.top - box.top, 12);
    expect(row.height, 48);
    c.text = 'One\nTwo\nThree\nFour\nFive\nSix';
    await tester.pump();
    region = parts['editable-region'];
    expect(region.height, 96, reason: 'four lines of 24, then it scrolls');
  });

  testWidgets('empty reserved lines belong to the editor and receive the first tap', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraField(
        label: 'Reply',
        fixedHeight: false,
        child: AuraTextInput(contentType: AuraTextInputContentType.prose, minLines: 4, maxLines: 4),
      ),
    );
    final Rect region = parts['editable-region'];
    expect(region.height, 96);
    expect(tester.getRect(find.byType(EditableText)).height, region.height);
    await tester.tapAt(region.bottomCenter - const Offset(0, 8));
    await tester.pump();
    expect(_editable(tester).focusNode.hasFocus, isTrue);
    expect(
      () => AuraTextInput(contentType: AuraTextInputContentType.prose, minLines: 2),
      throwsAssertionError,
    );
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    for (final Widget form in <Widget>[_hours(), _password()]) {
      final AuraPartRegistry parts = await _pump(tester, form, width: 300, textScale: 2);
      final Rect row = parts['tenant'], region = parts['editable-region'];
      expect(row.height, greaterThanOrEqualTo(48));
      expect(region.height, greaterThanOrEqualTo(48), reason: 'a 48 line at 32');
      expect(parts['enclosure'].height, greaterThanOrEqualTo(row.height));
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('right to left: the trailing piece sits at the logical end', (WidgetTester tester) async {
    AuraPartRegistry parts = await _pump(tester, _hours(), direction: TextDirection.rtl);
    expect(parts['unit'].left, parts['tenant'].left);
    expect(parts['editable-region'].left - parts['unit'].right, 8);
    parts = await _pump(tester, _password(), direction: TextDirection.rtl);
    final Rect eye = parts['eye-toggle'];
    expect(eye.left, parts['tenant'].left);
    expect(tester.getRect(find.byType(AuraIcon)).left, eye.left);
  });

  group('the content type sets the keyboard', () {
    const Map<AuraTextInputContentType, (String, TextCapitalization, bool, bool, List<String>?)> table =
        <AuraTextInputContentType, (String, TextCapitalization, bool, bool, List<String>?)>{
          AuraTextInputContentType.prose: ('text', TextCapitalization.sentences, true, true, null),
          AuraTextInputContentType.name: (
            'name',
            TextCapitalization.words,
            false,
            true,
            <String>[AutofillHints.name],
          ),
          AuraTextInputContentType.email: (
            'emailAddress',
            TextCapitalization.none,
            false,
            true,
            <String>[AutofillHints.email],
          ),
          AuraTextInputContentType.phone: (
            'phone',
            TextCapitalization.none,
            false,
            true,
            <String>[AutofillHints.telephoneNumber],
          ),
          AuraTextInputContentType.oneTimeCode: (
            'number',
            TextCapitalization.none,
            false,
            true,
            <String>[AutofillHints.oneTimeCode],
          ),
          AuraTextInputContentType.amount: ('number', TextCapitalization.none, false, true, null),
          AuraTextInputContentType.duration: ('datetime', TextCapitalization.none, false, true, null),
          AuraTextInputContentType.identifier: ('number', TextCapitalization.none, false, true, null),
          AuraTextInputContentType.credentialUsername: (
            'text',
            TextCapitalization.none,
            false,
            false,
            <String>[AutofillHints.username],
          ),
          AuraTextInputContentType.credentialPassword: (
            'visiblePassword',
            TextCapitalization.none,
            false,
            false,
            <String>[AutofillHints.password],
          ),
        };
    for (final MapEntry<AuraTextInputContentType, (String, TextCapitalization, bool, bool, List<String>?)> row
        in table.entries) {
      testWidgets(row.key.name, (WidgetTester tester) async {
        final (
          String keyboard,
          TextCapitalization capitals,
          bool autocorrect,
          bool suggestions,
          List<String>? hints,
        ) = row.value;
        await pumpAura(
          tester,
          SizedBox(
            width: 300,
            child: AuraTextInput(
              contentType: row.key,
              revealSemanticLabel: 'Show',
              hideSemanticLabel: 'Hide',
            ),
          ),
        );
        final EditableText e = _editable(tester);
        expect(e.keyboardType.toJson()['name'], 'TextInputType.$keyboard');
        expect(e.textCapitalization, capitals);
        expect(e.autocorrect, autocorrect);
        expect(e.enableSuggestions, suggestions);
        expect(e.autofillHints?.toList(), hints);
        expect(e.obscureText, row.key == AuraTextInputContentType.credentialPassword);
      });
    }

    testWidgets('prose over several lines asks for the multiline keyboard', (WidgetTester tester) async {
      await pumpAura(
        tester,
        const SizedBox(
          width: 300,
          child: AuraTextInput(contentType: AuraTextInputContentType.prose, maxLines: 3),
        ),
      );
      expect(_editable(tester).keyboardType, TextInputType.multiline);
    });

    testWidgets('a signed amount asks for the signed keyboard', (WidgetTester tester) async {
      await pumpAura(
        tester,
        const SizedBox(
          width: 300,
          child: AuraTextInput(contentType: AuraTextInputContentType.amount, signed: true),
        ),
      );
      expect(
        _editable(tester).keyboardType,
        const TextInputType.numberWithOptions(decimal: true, signed: true),
      );
    });
  });

  group('keys', () {
    Future<TextEditingController> typeInto(
      WidgetTester tester,
      AuraTextInputContentType type,
      String text, {
      int? maxLength,
    }) async {
      final TextEditingController c = _text('');
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          child: AuraTextInput(contentType: type, controller: c, maxLength: maxLength),
        ),
      );
      await tester.enterText(find.byType(EditableText), text);
      return c;
    }

    testWidgets('email and username take no whitespace; a paste keeps the rest', (WidgetTester tester) async {
      expect(
        (await typeInto(tester, AuraTextInputContentType.email, ' sam @example.com ')).text,
        'sam@example.com',
      );
      expect(
        (await typeInto(tester, AuraTextInputContentType.credentialUsername, 'sam rivera')).text,
        'samrivera',
      );
    });

    testWidgets('phone, code and identifier take digits only', (WidgetTester tester) async {
      expect((await typeInto(tester, AuraTextInputContentType.phone, '(555) 555-0100')).text, '5555550100');
      expect((await typeInto(tester, AuraTextInputContentType.oneTimeCode, '12 34a56')).text, '123456');
      expect((await typeInto(tester, AuraTextInputContentType.identifier, '00-1234')).text, '001234');
    });

    testWidgets('maxLength caps silently', (WidgetTester tester) async {
      expect(
        (await typeInto(tester, AuraTextInputContentType.oneTimeCode, '1234567', maxLength: 6)).text,
        '123456',
      );
    });
  });

  group('amount', () {
    const AmountEntryFormatter plain = AmountEntryFormatter(signed: false);
    const AmountEntryFormatter signed = AmountEntryFormatter(signed: true);

    test('digits and one point; a second point leaves the value as it was', () {
      expect(_typed(plain, '12.5.0'), '12.50');
      final TextEditingValue v = _at('1.5', 0);
      expect(_type(plain, v, '.'), v);
      expect(_typed(plain, '-4a,2'), '42');
    });

    test('signed: one minus, only first', () {
      expect(_typed(signed, '-12.5'), '-12.5');
      expect(_typed(signed, '1-2'), '12');
      expect(_typed(signed, '--1'), '-1');
      expect(_type(signed, _at('5', 0), '-').text, '-5');
    });

    test('a paste keeps what fits', () {
      expect(_type(plain, _at(''), '1.2.3').text, '1.23');
      expect(_type(signed, _at(''), '-1-2').text, '-12');
    });

    test('commit pads to fractionDigits and never rounds', () {
      const Map<(String, int), String> cases = <(String, int), String>{
        ('7.5', 2): '7.50',
        ('7', 2): '7.00',
        ('.5', 2): '0.50',
        ('-.5', 1): '-0.5',
        ('7.', 0): '7',
        ('7.5', 0): '7.5',
        ('7.125', 2): '7.125',
        ('', 2): '',
        ('.', 2): '.',
        ('-', 2): '-',
        ('-.', 2): '-.',
      };
      cases.forEach(((String, int) input, String out) => expect(commitAmount(input.$1, input.$2), out));
      expect(commitAmount('7.5', null), '7.5');
    });

    testWidgets('commits on focus loss and on submit, and says so', (WidgetTester tester) async {
      final TextEditingController c = _text('');
      final List<String> changed = <String>[], submitted = <String>[];
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          child: AuraTextInput(
            contentType: AuraTextInputContentType.amount,
            controller: c,
            fractionDigits: 2,
            onChanged: changed.add,
            onSubmitted: submitted.add,
          ),
        ),
      );
      await tester.enterText(find.byType(EditableText), '7.5');
      expect(c.text, '7.5', reason: 'nothing changes while typing');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(c.text, '7.50');
      expect(submitted, <String>['7.50']);
      expect(changed, <String>['7.5', '7.50']);

      await tester.enterText(find.byType(EditableText), '3');
      _editable(tester).focusNode.unfocus();
      await tester.pump();
      expect(c.text, '3.00');
      expect(changed.last, '3.00');
    });
  });

  group('duration', () {
    const DurationEntryFormatter f = DurationEntryFormatter();

    test('four bare digits take a colon; fewer stay bare; a fifth is refused', () {
      expect(_typed(f, '083'), '083');
      expect(_typed(f, '0830'), '08:30');
      expect(_typed(f, '08305'), '08:30');
      expect(_type(f, _at('083'), '0').selection.baseOffset, 5);
    });

    test('a typed H:MM is kept, a slash is a colon, anything else is refused', () {
      expect(_typed(f, '8:30'), '8:30');
      expect(_typed(f, '8/30'), '8:30');
      expect(_typed(f, '8:305'), '8:30');
      expect(_typed(f, '8h'), '8');
      expect(_typed(f, ':8'), '8');
      expect(_typed(f, '123:'), '123');
    });

    test('decimal hours are kept as typed', () {
      expect(_typed(f, '8.5'), '8.5');
      expect(_typed(f, '1234.5'), '12:34');
      expect(_typed(f, '8.5.'), '8.5');
      expect(_typed(f, '.'), '.');
    });

    test('a paste is cleaned to what fits', () {
      expect(_type(f, _at(''), '0830').text, '08:30');
      expect(_type(f, _at(''), '8:30 h').text, '8:30');
      expect(_type(f, _at(''), '083045').text, '08:30');
    });

    test('selection-aware replace works', () {
      const TextEditingValue all = TextEditingValue(
        text: '08:30',
        selection: TextSelection(baseOffset: 0, extentOffset: 5),
      );
      expect(_type(f, all, '9').text, '9');
      const TextEditingValue minutes = TextEditingValue(
        text: '08:30',
        selection: TextSelection(baseOffset: 3, extentOffset: 5),
      );
      expect(_type(f, minutes, '4').text, '08:4');
    });

    test('deleting: no stranded colon, the digit beside a colon goes, the caret stays', () {
      TextEditingValue v = _at('08:30');
      v = _backspace(f, v);
      expect(v, _at('08:3'));
      v = _backspace(f, v);
      expect(v, _at('08'), reason: 'no stranded colon');
      expect(_backspace(f, _at('8:3')), _at('8'));
      expect(_backspace(f, _at('08:30', 3)), _at('030', 1), reason: 'backspace after the colon');
      expect(_forwardDelete(f, _at('08:30', 2)), _at('080', 2), reason: 'delete before the colon');
      expect(_backspace(f, _at('8:30', 1)), _at('30', 0), reason: 'no hours left: bare');
      expect(_backspace(f, _at('8:30', 2)), _at('830', 1));
      v = _backspace(f, _backspace(f, _at('8:')));
      expect(v.text, '', reason: 'clearing every digit empties the field');
    });

    test('commit as H:MM', () {
      const Map<String, String> cases = <String, String>{
        '8': '8:00',
        '85': '85:00',
        '830': '8:30',
        '0830': '08:30',
        '8:': '8:00',
        '8:3': '8:30',
        '8:305': '8:30',
        '08:30': '08:30',
        '8.5': '8:30',
        '8.25': '8:15',
        '8.991': '8:59',
        '8.999': '9:00',
        '08.5': '08:30',
        '09.9999': '10:00',
        '.5': '0:30',
        '8.': '8:00',
        '.': '.',
        ':30': ':30',
        '': '',
      };
      cases.forEach((String input, String out) => expect(commitDuration(input), out, reason: input));
    });

    testWidgets('four digits given at mount show as HH:MM', (WidgetTester tester) async {
      final TextEditingController c = _text('0830');
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          child: AuraTextInput(contentType: AuraTextInputContentType.duration, controller: c),
        ),
      );
      await tester.pump();
      expect(c.text, '08:30');
    });

    testWidgets('commits when done', (WidgetTester tester) async {
      final TextEditingController c = _text('');
      final List<String> changed = <String>[];
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          child: AuraTextInput(
            contentType: AuraTextInputContentType.duration,
            controller: c,
            onChanged: changed.add,
            onEditingComplete: () {},
          ),
        ),
      );
      await tester.enterText(find.byType(EditableText), '830');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(c.text, '8:30');
      expect(changed, <String>['830', '8:30']);
    });
  });

  group('secure', () {
    testWidgets('the eye shows the value, keeps focus, and hides it again when focus leaves', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, SizedBox(width: 300, child: _password()));
      expect(_editable(tester).obscureText, isTrue);
      await tester.tap(find.bySemanticsLabel('Show password'));
      await tester.pump();
      expect(_editable(tester).obscureText, isFalse);
      expect(_editable(tester).focusNode.hasFocus, isTrue, reason: 'the toggle focuses the field');
      expect(find.bySemanticsLabel('Hide password'), findsOneWidget);
      _editable(tester).focusNode.unfocus();
      await tester.pump();
      expect(_editable(tester).obscureText, isTrue);
    });

    testWidgets('held by the host', (WidgetTester tester) async {
      final List<bool> asked = <bool>[];
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          child: AuraTextInput(
            contentType: AuraTextInputContentType.identifier,
            secure: true,
            obscureText: false,
            onObscureTextChanged: asked.add,
            revealSemanticLabel: 'Show number',
            hideSemanticLabel: 'Hide number',
          ),
        ),
      );
      expect(_editable(tester).obscureText, isFalse);
      await tester.tap(find.bySemanticsLabel('Hide number'));
      await tester.pump();
      expect(asked, <bool>[true]);
    });
  });

  testWidgets('clear empties, says so with an empty string, and keeps focus', (WidgetTester tester) async {
    final TextEditingController c = _text('sam@example.com');
    final List<String> changed = <String>[];
    await pumpAura(
      tester,
      SizedBox(
        width: 300,
        child: AuraTextInput(
          contentType: AuraTextInputContentType.email,
          controller: c,
          showClearButton: true,
          clearSemanticLabel: 'Clear email',
          onChanged: changed.add,
        ),
      ),
    );
    await tester.tap(find.byType(EditableText));
    await tester.pump();
    await tester.tap(find.bySemanticsLabel('Clear email'));
    await tester.pump();
    expect(c.text, '');
    expect(changed, <String>['']);
    expect(_editable(tester).focusNode.hasFocus, isTrue);
  });

  testWidgets('disabled and waiting: no focus, no typing', (WidgetTester tester) async {
    for (final (bool enabled, bool pending) in <(bool, bool)>[(false, false), (true, true)]) {
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          child: AuraField(
            label: 'Hours',
            enabled: enabled,
            dependentPending: pending,
            child: AuraTextInput(contentType: AuraTextInputContentType.amount, enabled: enabled),
          ),
        ),
      );
      await tester.tap(find.byType(AuraTextInput), warnIfMissed: false);
      await tester.pump();
      expect(_editable(tester).focusNode.hasFocus, isFalse);
      expect(_editable(tester).readOnly, isTrue);
    }
  });

  testWidgets('a tap anywhere in the row focuses it', (WidgetTester tester) async {
    await pumpAura(tester, SizedBox(width: 300, child: _hours()));
    await tester.tap(find.text('HOURS'));
    await tester.pump();
    expect(_editable(tester).focusNode.hasFocus, isTrue);
  });
}
