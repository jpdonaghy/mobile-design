import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
List<Widget> _variants({bool interactive = true}) {
  final VoidCallback? tap = interactive ? noop : null;
  return <Widget>[
    AuraChip(label: 'Benefits', active: false, onTap: tap),
    AuraChip(label: 'Benefits', active: true, onTap: tap),
    AuraChip(label: 'Location: Northeast regional distribution centre', active: false, onTap: tap),
    AuraChip(
      label: 'Why is my pay lower?',
      variant: AuraChipVariant.prompt,
      icon: AuraIconName.spark,
      onTap: tap,
    ),
    AuraChip(label: 'This week', icon: AuraIconName.calendar, active: true, onTap: tap),
    AuraChip(label: 'This week', icon: AuraIconName.calendar, onTap: tap),
    AuraChip(label: 'Team', trailingIcon: AuraIconName.chevronDown, onTap: tap),
    AuraChip(label: 'Plan time away', size: AuraChipSize.comfortable, onTap: tap),
    AuraChip(label: 'Monday', onDismiss: tap, dismissSemanticLabel: 'Monday, remove'),
    AuraChip(
      label: 'Friday',
      size: AuraChipSize.comfortable,
      active: true,
      onDismiss: tap,
      dismissSemanticLabel: 'Friday, remove',
    ),
    const AuraChip.dropdown(label: 'Year', onTap: noop),
    const AuraChip.dropdown(label: 'Sort', value: 'Newest first', onTap: noop),
  ];
}

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget chip, {
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  double? width,
  bool settle = true,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    width == null ? chip : SizedBox(width: width, child: chip),
    textScale: textScale,
    direction: direction,
  );
  // The same tree between pumps would otherwise still be travelling.
  if (settle) await tester.pumpAndSettle();
  return parts;
}

void main() {
  goldens('chip', () {
    Widget held(Widget child, {bool hovered = false, bool pressed = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, child: child);
    return sheet(<List<Widget>>[
      _variants(),
      <Widget>[for (final Widget c in _variants()) held(c, hovered: true)],
      <Widget>[for (final Widget c in _variants()) held(c, pressed: true)],
      _variants(interactive: false),
    ]);
  }, size: const Size(1400, 640));

  testWidgets('compact: 32 pill in a 44 tap area, padding, gaps, icons', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraChip(
        label: 'Team',
        icon: AuraIconName.spark,
        trailingIcon: AuraIconName.chevronDown,
        onTap: noop,
      ),
    );
    final Rect pill = parts['pill-container'], hit = parts['touch-target-padding'];
    final Rect lead = parts['leading-icon'], label = parts['label'], trail = parts['trailing-icon'];
    expect(pill.height, 32);
    expect(hit.height, 44);
    expect(hit.center, pill.center);
    expect(lead.left - pill.left, 12);
    expect(pill.right - trail.right, 12);
    expect(lead.size, const Size.square(14));
    expect(trail.size, const Size.square(14));
    expect(label.left - lead.right, 8);
    expect(trail.left - label.right, 4);
    expect(label.top - pill.top, 6, reason: '6 above the 20 line box');
    expect(pill.bottom - label.bottom, 6);
  });

  testWidgets('comfortable: 48 pill, its own tap area', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraChip(label: 'Plan', size: AuraChipSize.comfortable, onTap: noop),
    );
    expect(parts['pill-container'].height, 48);
    expect(parts['touch-target-padding'].height, 48);
    expect(parts['pill-container'].width, greaterThanOrEqualTo(48));
  });

  testWidgets('display-only: 32 tall, no tap area, at the start of a wide parent', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = await _pump(tester, const AuraChip(label: 'Draft'), width: 300);
    expect(parts['pill-container'].height, 32);
    expect(parts.rectOf('touch-target-padding'), isNull);
    expect(parts['pill-container'].width, lessThan(300), reason: 'never stretches');
    expect(parts['pill-container'].left, tester.getTopLeft(find.byType(AuraChip)).dx);
  });

  testWidgets('a one letter chip is at least 32 wide', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, const AuraChip(label: 'A', onTap: noop));
    expect(parts['pill-container'].width, greaterThanOrEqualTo(32));
  });

  testWidgets('RTL flips leading and trailing', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraChip(label: 'Team', icon: AuraIconName.spark, trailingIcon: AuraIconName.chevronDown),
      direction: TextDirection.rtl,
    );
    expect(parts['leading-icon'].left, greaterThan(parts['label'].left));
    expect(parts['trailing-icon'].right, lessThan(parts['label'].right));
  });

  testWidgets('taps reach onTap across the tap area; display-only has no button', (
    WidgetTester tester,
  ) async {
    int taps = 0;
    await pumpAura(tester, AuraChip(label: 'Pay', onTap: () => taps++));
    final Rect box = tester.getRect(find.byType(AuraChip));
    await tester.tapAt(box.topLeft + const Offset(1, 1));
    expect(taps, 1);
    final SemanticsHandle handle = tester.ensureSemantics();
    expect(
      tester.getSemantics(find.bySemanticsLabel('Pay')),
      matchesSemantics(
        label: 'Pay',
        isButton: true,
        isEnabled: true,
        hasEnabledState: true,
        hasTapAction: true,
        isFocusable: true,
        hasFocusAction: true,
      ),
    );
    handle.dispose();
  });

  testWidgets('active mirrors selected in the semantics', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, const AuraChip(label: 'Pay', active: true));
    expect(
      tester.getSemantics(find.bySemanticsLabel('Pay')),
      matchesSemantics(label: 'Pay', isSelected: true, hasSelectedState: true),
    );
    handle.dispose();
  });

  group('a choice', () {
    Widget choice({
      bool on = false,
      String label = 'Benefits',
      AuraChipSize size = AuraChipSize.compact,
      AuraIconName? icon,
      AuraIconName? trailing,
    }) => AuraChip(label: label, size: size, active: on, icon: icon, trailingIcon: trailing, onTap: noop);

    testWidgets('is as wide off as on, in every size, direction and text size', (WidgetTester tester) async {
      for (final AuraChipSize size in AuraChipSize.values) {
        for (final TextDirection dir in TextDirection.values) {
          for (final double scale in <double>[1, 2]) {
            for (final (AuraIconName?, AuraIconName?) icons in <(AuraIconName?, AuraIconName?)>[
              (null, null),
              (null, AuraIconName.chevronDown),
              (AuraIconName.calendar, null),
            ]) {
              final List<double> widths = <double>[];
              for (final bool on in <bool>[false, true]) {
                final AuraPartRegistry parts = await _pump(
                  tester,
                  choice(on: on, size: size, icon: icons.$1, trailing: icons.$2),
                  textScale: scale,
                  direction: dir,
                );
                widths.add(parts['pill-container'].width);
              }
              expect(widths[0], widths[1], reason: '$size $dir x$scale $icons');
            }
          }
        }
      }
    });

    testWidgets('off: the label is centred with 19 each side', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, choice());
      final Rect pill = parts['pill-container'], label = parts['label'];
      expect(label.left - pill.left, 19);
      expect(pill.right - label.right, 19);
      expect(parts.rectOf('check'), isNull, reason: 'no check while off');
    });

    for (final TextDirection dir in TextDirection.values) {
      testWidgets('on, $dir: the check is 10 from the start, the label 2 after it and 12 from the end', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pump(tester, choice(on: true), direction: dir);
        final Rect pill = parts['pill-container'], label = parts['label'], check = parts['check'];
        expect(check.size, const Size.square(14));
        expect(check.center.dy, pill.center.dy);
        if (dir == TextDirection.ltr) {
          expect(check.left - pill.left, 10);
          expect(label.left - check.right, 2);
          expect(pill.right - label.right, 12);
        } else {
          expect(pill.right - check.right, 10);
          expect(check.left - label.right, 2);
          expect(label.left - pill.left, 12);
        }
      });
    }

    testWidgets('with a leading icon: 12 each side, the check in the icon\'s place', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry off = await _pump(tester, choice(icon: AuraIconName.calendar));
      final Rect offLabel = off['label'], offIcon = off['leading-icon'];
      expect(offIcon.left - off['pill-container'].left, 12);
      final AuraPartRegistry on = await _pump(tester, choice(on: true, icon: AuraIconName.calendar));
      expect(on['check'], offIcon);
      expect(on.rectOf('leading-icon'), isNull);
      expect(on['label'], offLabel);
    });

    testWidgets('with a trailing icon: label and icon move together', (WidgetTester tester) async {
      final AuraPartRegistry off = await _pump(tester, choice(trailing: AuraIconName.chevronDown));
      final Rect label = off['label'], icon = off['trailing-icon'], pill = off['pill-container'];
      expect(label.left - pill.left, 19);
      expect(pill.right - icon.right, 19);
      final AuraPartRegistry on = await _pump(tester, choice(on: true, trailing: AuraIconName.chevronDown));
      expect(on['label'].left - label.left, 7);
      expect(on['trailing-icon'].left - icon.left, 7);
    });

    testWidgets('the pill never moves or resizes during the change; it settles in 120 ms', (
      WidgetTester tester,
    ) async {
      bool on = false;
      late StateSetter set;
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      await pumpAura(
        tester,
        AuraPartScope(
          registry: parts,
          child: StatefulBuilder(
            builder: (BuildContext context, StateSetter s) {
              set = s;
              return choice(on: on);
            },
          ),
        ),
      );
      final Rect before = parts['pill-container'];
      final double labelLeft = parts['label'].left;
      set(() => on = true);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 60));
      expect(parts['pill-container'], before);
      expect(parts['label'].left, greaterThan(labelLeft));
      expect(parts['label'].left, lessThan(labelLeft + 7));
      await tester.pump(const Duration(milliseconds: 80));
      expect(parts['pill-container'], before);
      expect(parts['label'].left, closeTo(labelLeft + 7, 1e-6));
    });

    testWidgets('reduced motion: the change is instant', (WidgetTester tester) async {
      bool on = false;
      late StateSetter set;
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      await pumpAura(
        tester,
        AuraPartScope(
          registry: parts,
          child: StatefulBuilder(
            builder: (BuildContext context, StateSetter s) {
              set = s;
              return choice(on: on);
            },
          ),
        ),
        reduceMotion: true,
      );
      final double labelLeft = parts['label'].left;
      set(() => on = true);
      await tester.pump();
      expect(parts['label'].left, closeTo(labelLeft + 7, 1e-6));
    });

    testWidgets('a chip first shown on is settled', (WidgetTester tester) async {
      await tester.pumpWidget(const SizedBox());
      final AuraPartRegistry parts = await _pump(tester, choice(on: true), settle: false);
      expect(parts['label'].left - parts['check'].right, 2);
      expect(parts['check'].size, const Size.square(14));
    });
  });

  group('one line', () {
    testWidgets('a 400 wide label is cut to 200, on one line, and the pill stays 32 tall', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraChip(label: 'Location: ${'Northeast regional distribution centre ' * 4}', active: false, onTap: noop),
      );
      expect(tester.takeException(), isNull);
      expect(parts['label'].width, 200);
      expect(parts['pill-container'].height, 32);
      expect(parts['pill-container'].width, 200 + 38);
    });

    testWidgets('the limit grows with the text size, and the chip fits a narrow parent', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry big = await _pump(
        tester,
        const AuraChip(label: 'Why is my pay lower this month than last month, again and again?', onTap: noop),
        textScale: 2,
      );
      expect(big['label'].width, 400);
      final AuraPartRegistry narrow = await _pump(
        tester,
        const AuraChip(label: 'Why is my pay lower this month than last month?', onTap: noop),
        textScale: 2,
        width: 150,
      );
      expect(tester.takeException(), isNull);
      expect(narrow['pill-container'].width, lessThanOrEqualTo(150));
      expect(narrow['pill-container'].height, 48, reason: 'one line of 40, and 4 each side');
    });

    testWidgets('the spoken name is the whole label', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      const String long = 'Location: Northeast regional distribution centre';
      await _pump(tester, const AuraChip(label: long, active: false, onTap: noop));
      expect(find.bySemanticsLabel(long), findsOneWidget);
      handle.dispose();
    });
  });

  testWidgets('selected is absent on a chip that is not a choice, and mirrors a choice', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    for (final VoidCallback? tap in <VoidCallback?>[noop, null]) {
      await _pump(tester, AuraChip(label: 'Pay', onTap: tap));
      expect(tester.getSemantics(find.bySemanticsLabel('Pay')), isNot(matchesSemantics(hasSelectedState: true)));
      await _pump(tester, AuraChip(label: 'Pay', active: false, onTap: tap));
      expect(
        tester.getSemantics(find.bySemanticsLabel('Pay')),
        matchesSemantics(
          label: 'Pay',
          hasSelectedState: true,
          isSelected: false,
          isButton: tap != null,
          isEnabled: tap != null,
          hasEnabledState: tap != null,
          hasTapAction: tap != null,
          isFocusable: tap != null,
          hasFocusAction: tap != null,
        ),
      );
    }
    handle.dispose();
  });

  testWidgets('prompt: neutral soft fill, no edge, primary ink', (WidgetTester tester) async {
    await _pump(
      tester,
      const AuraChip(label: 'Why is my pay lower?', variant: AuraChipVariant.prompt, onTap: noop),
    );
    final theme = tester.element(find.byType(AuraChip)).aura;
    final BoxDecoration pill = tester
        .widgetList<DecoratedBox>(find.byType(DecoratedBox))
        .map((DecoratedBox b) => b.decoration as BoxDecoration)
        .firstWhere((BoxDecoration d) => d.borderRadius != null);
    expect(pill.color, theme.colors.neutral.soft);
    expect(pill.border, isNull);
    expect(tester.widget<DefaultTextStyle>(find.byType(DefaultTextStyle).last).style.color, theme.colors.ink.primary);
  });

  group('a chip people can remove', () {
    Widget dismissable({
      AuraChipSize size = AuraChipSize.compact,
      VoidCallback? onDismiss = noop,
      String label = 'Monday',
    }) => AuraChip(label: label, size: size, onDismiss: onDismiss, dismissSemanticLabel: '$label, remove');

    Finder cross() => find.byWidgetPredicate((Widget w) => w is AuraIcon && w.name == AuraIconName.close);

    for (final (AuraChipSize size, double height) in <(AuraChipSize, double)>[
      (AuraChipSize.compact, 32),
      (AuraChipSize.comfortable, 48),
    ]) {
      testWidgets('${size.name}: the cross is 14, 6 from the label and 9 from the end', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pump(tester, dismissable(size: size));
        final Rect pill = parts['pill-container'], glyph = parts['remove-icon'], label = parts['label'];
        expect(pill.height, height);
        expect(glyph.size, const Size.square(14));
        expect(glyph.center.dy, pill.center.dy);
        expect(glyph.left - label.right, 6);
        // 9 to its box: the cross itself is then 12 from the end, as the label is from the start.
        expect(pill.right - glyph.right, 9);
        expect(label.left - pill.left, 12);
        expect(pill.width, 12 + label.width + 6 + 14 + 9);
      });
    }

    testWidgets('the whole chip is the button: 44 tall, and a tap anywhere on it dismisses', (
      WidgetTester tester,
    ) async {
      for (final (AuraChipSize size, double height) in <(AuraChipSize, double)>[
        (AuraChipSize.compact, 44),
        (AuraChipSize.comfortable, 48),
      ]) {
        int dismissed = 0;
        final AuraPartRegistry parts = await _pump(
          tester,
          dismissable(size: size, onDismiss: () => dismissed++),
        );
        final Rect box = tester.getRect(find.byType(AuraChip));
        expect(box.height, height);
        expect(box.width, parts['pill-container'].width);
        // The corners of the tap area, just inside; then the label and the cross.
        await tester.tapAt(box.topLeft + const Offset(1, 1));
        await tester.tapAt(box.bottomRight - const Offset(1, 1));
        await tester.tap(find.text('Monday'));
        await tester.tapAt(parts['remove-icon'].center);
        expect(dismissed, 4);
      }
    });

    testWidgets('semantics: one button, named by the caller, in the focus order', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(tester, dismissable());
      expect(find.bySemanticsLabel('Monday'), findsNothing);
      final Finder chip = find.bySemanticsLabel('Monday, remove');
      expect(
        tester.getSemantics(chip),
        matchesSemantics(
          label: 'Monday, remove',
          isButton: true,
          isEnabled: true,
          hasEnabledState: true,
          hasTapAction: true,
          isFocusable: true,
          hasFocusAction: true,
        ),
      );
      expect(tester.getSemantics(chip).rect.height, 44);
      handle.dispose();
    });

    testWidgets('Enter, Space, Backspace and Delete dismiss from the chip\'s focus', (WidgetTester tester) async {
      int dismissed = 0;
      await _pump(tester, dismissable(onDismiss: () => dismissed++));
      Focus.of(tester.element(cross())).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.sendKeyEvent(LogicalKeyboardKey.backspace);
      await tester.sendKeyEvent(LogicalKeyboardKey.delete);
      expect(dismissed, 4);
    });

    testWidgets('one focus stop, with the canonical ring round the pill', (WidgetTester tester) async {
      showKeyboardFocus();
      final AuraPartRegistry parts = await _pump(tester, dismissable());
      final List<FocusNode> stops = FocusScope.of(tester.element(find.byType(AuraChip)))
          .traversalDescendants
          .where((FocusNode node) => node.canRequestFocus && !node.skipTraversal)
          .toList();
      expect(stops, hasLength(1));
      AuraFocusRing ring() => tester.widget(find.byType(AuraFocusRing));
      expect(ring().visible, isFalse);
      stops.single.requestFocus();
      await tester.pump();
      await tester.pump();
      expect(ring().visible, isTrue);
      // The defaults: outside the pill, 2 wide, 2 clear of its edge.
      expect(<Object?>[ring().gap, ring().width, ring().color], <Object?>[null, null, null]);
      expect(tester.getRect(find.byType(AuraFocusRing)), parts['pill-container']);
    });

    testWidgets('right to left puts the cross at the left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, dismissable(), direction: TextDirection.rtl);
      final Rect pill = parts['pill-container'], glyph = parts['remove-icon'];
      expect(glyph.left - pill.left, 9);
      expect(parts['label'].left - glyph.right, 6);
      expect(pill.right - parts['label'].right, 12);
    });

    testWidgets('a long label is cut, the cross stays at the end, centred on the pill', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        dismissable(label: 'Why is my pay lower this month than last month?'),
        width: 200,
      );
      expect(tester.takeException(), isNull);
      final Rect pill = parts['pill-container'], glyph = parts['remove-icon'];
      expect(pill.height, 32);
      expect(pill.width, lessThanOrEqualTo(200));
      expect(glyph.size, const Size.square(14));
      expect(glyph.center.dy, pill.center.dy);
      expect(pill.right - glyph.right, 9);
    });

    test('the asserts', () {
      expect(() => AuraChip(label: 'A', onDismiss: noop), throwsAssertionError);
      expect(() => AuraChip(label: 'A', onDismiss: noop, dismissSemanticLabel: ''), throwsAssertionError);
      expect(
        () => AuraChip(
          label: 'A',
          trailingIcon: AuraIconName.chevronDown,
          onDismiss: noop,
          dismissSemanticLabel: 'A, remove',
        ),
        throwsAssertionError,
      );
      expect(
        () => AuraChip(label: 'A', onTap: noop, onDismiss: noop, dismissSemanticLabel: 'A, remove'),
        throwsAssertionError,
      );
    });

    testWidgets('it is drawn selected, and its press wash is the label\'s colour', (WidgetTester tester) async {
      // Neither `active` nor the variant: being removable alone puts it on the selection pair.
      await _pump(
        tester,
        const AuraShownState(
          pressed: true,
          child: AuraChip(
            label: 'Monday',
            variant: AuraChipVariant.prompt,
            onDismiss: noop,
            dismissSemanticLabel: 'Monday, remove',
          ),
        ),
      );
      final theme = tester.element(find.byType(AuraChip)).aura;
      final Color fill = theme.colors.selection.indicator, ink = theme.colors.selection.onIndicator;
      final List<DecoratedBox> boxes = tester.widgetList<DecoratedBox>(find.byType(DecoratedBox)).toList();
      BoxDecoration of(DecoratedBox box) => box.decoration as BoxDecoration;
      expect(
        boxes.where((DecoratedBox b) => of(b).color == fill && of(b).border == null),
        hasLength(1),
        reason: 'the pill: the selection fill, no border',
      );
      expect(tester.widget<AuraIcon>(cross()).color, ink);
      expect(tester.widget<DefaultTextStyle>(find.byType(DefaultTextStyle).last).style.color, ink);
      // Held pressed: `ink.primary` would not show on this fill.
      final Color wash = of(
        boxes.firstWhere((DecoratedBox b) => b.position == DecorationPosition.foreground),
      ).color!;
      expect(wash.withValues(alpha: 1), ink);
      expect(wash.a, closeTo(theme.affordance.tintOpacity, 1e-6));
    });

    testWidgets('a chip without onDismiss measures what it did', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraChip(label: 'Team', trailingIcon: AuraIconName.chevronDown, onTap: noop),
      );
      expect(parts.rectOf('remove-icon'), isNull);
      expect(parts['pill-container'].right - parts['trailing-icon'].right, 12);
      expect(parts['pill-container'].height, 32);
      expect(tester.getSize(find.byType(AuraChip)).height, 44);
    });
  });

  group('a dropdown chip', () {
    for (final String? value in <String?>[null, 'Newest first']) {
      testWidgets('${value ?? 'no value'}: arrow 14, 4 from the words, 8 from the end, 12 at the start', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraChip.dropdown(label: 'Sort', value: value, onTap: noop),
        );
        final Rect pill = parts['pill-container'], arrow = parts['arrow'], label = parts['label'];
        expect(pill.height, 32);
        expect(arrow.size, const Size.square(14));
        expect(arrow.center.dy, pill.center.dy);
        expect(arrow.left - label.right, 4);
        expect(pill.right - arrow.right, 8);
        expect(label.left - pill.left, 12);
        expect(pill.width, 12 + label.width + 4 + 14 + 8);
        expect(parts.rectOf('check'), isNull);
        expect(tester.getSize(find.byType(AuraChip)).height, 44);
      });
    }

    testWidgets('right to left puts the arrow at the left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraChip.dropdown(label: 'Sort', onTap: noop),
        direction: TextDirection.rtl,
      );
      expect(parts['arrow'].left - parts['pill-container'].left, 8);
    });

    testWidgets('the value takes the label\'s place, in the selection pair', (WidgetTester tester) async {
      await pumpAura(tester, const AuraChip.dropdown(label: 'Year', value: '2025', onTap: noop));
      await tester.pumpAndSettle();
      expect(find.text('2025'), findsOneWidget);
      expect(find.text('Year'), findsNothing);
    });

    testWidgets('semantics: one button, the label as its name and the value, no selection', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(tester, const AuraChip.dropdown(label: 'Year', value: '2025', onTap: noop));
      expect(
        tester.getSemantics(find.bySemanticsLabel('Year')),
        matchesSemantics(
          label: 'Year',
          value: '2025',
          isButton: true,
          hasTapAction: true,
          hasEnabledState: true,
          isEnabled: true,
          isFocusable: true,
          hasFocusAction: true,
        ),
      );
      handle.dispose();
    });
  });
}
