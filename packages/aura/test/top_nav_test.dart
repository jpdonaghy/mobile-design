import 'dart:math' as math;
import 'dart:typed_data';

import 'package:aura/src/components/avatar/avatar_hue.dart';

import 'support/glass_shot.dart';

Widget _bar({
  String title = 'Planning',
  bool search = true,
  bool todo = true,
  bool assistant = true,
  bool badge = false,
  String initials = 'JD',
  bool condensed = false,
}) => SizedBox(
  width: 390,
  child: AuraTopNav(
    title: title,
    initials: initials,
    accountSemanticsLabel: 'Account',
    onAccountTap: noop,
    searchSemanticsLabel: search ? 'Search' : null,
    onSearchTap: search ? noop : null,
    todoSemanticsLabel: todo ? 'To-dos' : null,
    onTodoTap: todo ? noop : null,
    assistantSemanticsLabel: assistant ? 'Ask the assistant' : null,
    onAssistantTap: assistant ? noop : null,
    showTodoBadge: badge,
    condensed: condensed,
  ),
);

void main() {
  goldens('top_nav', () {
    return sheet(<List<Widget>>[
      <Widget>[_bar(search: false, todo: false, assistant: false)],
      <Widget>[_bar(todo: false, assistant: false)],
      <Widget>[_bar()],
      <Widget>[_bar(badge: true)],
      <Widget>[_bar(condensed: true)],
      <Widget>[_bar(title: 'Harbour Road community garden volunteers', initials: 'HR')],
    ]);
  }, size: const Size(460, 560));

  group('dimensions', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('bar height in ${density.name}', (WidgetTester tester) async {
        final AuraSpacing spacing = AuraSpacing.of(density);
        await pumpAuraParts(tester, _bar(), density: density);
        expect(tester.getSize(find.byType(AuraTopNav)).height, spacing.rowH + 10);
      });
    }

    testWidgets('tap targets are 48 x 48, row is rowH', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, _bar(badge: true));
      for (final String id in <String>['account-target', 'search-tool', 'todo-tool', 'assistant-tool']) {
        expect(parts.rectOf(id)!.size, const Size(48, 48), reason: id);
      }
      expect(parts.rectOf('content-row')!.height, AuraSpacing.of(auraDefaultDensity).rowH);
      expect(parts.rectOf('badge')!.width, 7 + 2 * 2, reason: "dot plus ring");
    });

    testWidgets('a page tool is a 48 target, then a 1 x 28 rule with 6 each side when a built-in tool follows', (
      WidgetTester tester,
    ) async {
      int taps = 0;
      Widget bar({required bool search}) => SizedBox(
        width: 390,
        child: AuraTopNav(
          title: 'Schedule',
          initials: 'MA',
          accountSemanticsLabel: 'Account',
          onAccountTap: noop,
          tools: <AuraTopNavTool>[
            AuraTopNavTool(icon: AuraIconName.filter, semanticsLabel: 'Filters', onTap: () => taps++),
          ],
          searchSemanticsLabel: search ? 'Search' : null,
          onSearchTap: search ? noop : null,
        ),
      );
      AuraPartRegistry parts = await pumpAuraParts(tester, bar(search: true));
      final Rect tool = parts['page-tool'];
      final Rect rule = parts['tool-rule'];
      expect(tool.size, const Size(48, 48));
      expect(rule.size, const Size(1, 28));
      expect(rule.left - tool.right, 6);
      expect(parts['search-tool'].left - rule.right, 6);
      await tester.tap(find.bySemanticsLabel('Filters'));
      expect(taps, 1);

      parts = await pumpAuraParts(tester, bar(search: false));
      expect(parts.rectOf('tool-rule'), isNull);
    });

    testWidgets('padding start 14, end 9, mirrored in RTL', (WidgetTester tester) async {
      var parts = await pumpAuraParts(tester, _bar());
      Rect bar = tester.getRect(find.byType(AuraTopNav));
      expect(parts.rectOf('account-target')!.left - bar.left, 14);
      expect(bar.right - parts.rectOf('assistant-tool')!.right, 9);
      parts = await pumpAuraParts(tester, _bar(), direction: TextDirection.rtl);
      bar = tester.getRect(find.byType(AuraTopNav));
      expect(bar.right - parts.rectOf('account-target')!.right, 14);
      expect(parts.rectOf('assistant-tool')!.left - bar.left, 9);
    });

    testWidgets('height does not grow with text scale', (WidgetTester tester) async {
      await pumpAuraParts(tester, _bar(title: 'Harbour Road community garden volunteers'), textScale: 2);
      expect(tester.getSize(find.byType(AuraTopNav)).height, 66);
    });
  });

  group('condensed', () {
    testWidgets('hugs its content at 36 and opens again, the avatar and title keeping their edges', (
      WidgetTester tester,
    ) async {
      var parts = await pumpAuraParts(tester, _bar());
      expect(tester.getSize(find.byType(AuraTopNav)), const Size(390, 66));
      Rect avatar() => tester.getRect(find.byType(AuraAvatar));
      double barLeft() => tester.getRect(find.byType(AuraTopNav)).left;
      expect(avatar().size, const Size(36, 36));
      expect(avatar().left - barLeft(), 20);
      expect(parts.rectOf('title')!.left - barLeft(), 66);
      expect(parts.rectOf('account-target')!.size, const Size(48, 48));

      parts = await pumpAuraParts(tester, _bar(condensed: true));
      await tester.pumpAndSettle();
      expect(tester.getSize(find.byType(AuraTopNav)), const Size(390, 36));
      expect(avatar().size, const Size(24, 24));
      expect(avatar().left - barLeft(), 20);
      expect(parts.rectOf('title')!.left - barLeft(), 54);
      expect(parts.rectOf('account-target')!.size, const Size(44, 36));
      expect(parts.rectOf('search-tool')!.size, const Size(48, 36));
      expect(parts.rectOf('content-row')!.height, 36);

      parts = await pumpAuraParts(tester, _bar());
      await tester.pumpAndSettle();
      expect(tester.getSize(find.byType(AuraTopNav)).height, 66);
    });

    testWidgets('moves between the two over 220 ms, with the avatar edge fixed all the way', (
      WidgetTester tester,
    ) async {
      await pumpAuraParts(tester, _bar());
      final AuraPartRegistry parts = await pumpAuraParts(tester, _bar(condensed: true));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 110));
      final double height = tester.getSize(find.byType(AuraTopNav)).height;
      expect(height, inInclusiveRange(37, 65));
      final double left = tester.getRect(find.byType(AuraTopNav)).left;
      expect(tester.getRect(find.byType(AuraAvatar)).left - left, closeTo(20, 0.001));
      expect(parts.rectOf('title')!.left - left, inExclusiveRange(54, 66));
      expect(tester.takeException(), isNull);
      await tester.pumpAndSettle();
      expect(tester.getSize(find.byType(AuraTopNav)).height, 36);
    });

    testWidgets('mirrors in right to left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, _bar(condensed: true), direction: TextDirection.rtl);
      await tester.pumpAndSettle();
      final double right = tester.getRect(find.byType(AuraTopNav)).right;
      expect(right - tester.getRect(find.byType(AuraAvatar)).right, 20);
      expect(right - parts.rectOf('title')!.right, 54);
    });

    testWidgets('under reduced motion one pump is enough', (WidgetTester tester) async {
      await pumpAuraParts(tester, _bar());
      await pumpAuraParts(tester, _bar(condensed: true), reduceMotion: true);
      expect(tester.getSize(find.byType(AuraTopNav)).height, 36);
    });

    testWidgets('in glass the pane is still there and the bar is 36 tall', (WidgetTester tester) async {
      await pumpGlass(tester, SizedBox(width: 390, child: _bar(condensed: true)), size: const Size(390, 200));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.byType(AuraGlassPane), findsOneWidget);
      expect(tester.getSize(find.byType(AuraTopNav)), const Size(390, 36));
    });
  });

  group('semantics', () {
    testWidgets('each tool is one button, title is a header', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAuraParts(tester, _bar());
      expect(find.bySemanticsLabel('Search'), findsOneWidget);
      expect(find.bySemanticsLabel('To-dos'), findsOneWidget);
      expect(find.bySemanticsLabel('Ask the assistant'), findsOneWidget);
      expect(find.bySemanticsLabel('Account'), findsOneWidget);
      expect(find.bySemanticsLabel('Planning'), findsOneWidget);
      handle.dispose();
    });
  });

  group('account hue', () {
    test('picks by the 31 hash over the trimmed, uppercased pair', () {
      // 'J' = 74, 'D' = 68: 74 * 31 + 68 = 2362; 2362 % 7 = 3 (berry).
      expect(avatarHueIndex('jd'), 3);
      expect(avatarHueIndex('JD'), avatarHueIndex('jdx'));
    });
  });

  group('glass', () {
    testWidgets('builds over a backdrop in light and dark at the flat size, and a tap fires', (
      WidgetTester tester,
    ) async {
      for (final Brightness brightness in Brightness.values) {
        int taps = 0;
        await pumpGlass(
          tester,
          SizedBox(
            width: 390,
            child: AuraTopNav(
              title: 'Planning',
              initials: 'JD',
              accountSemanticsLabel: 'Account',
              onAccountTap: noop,
              searchSemanticsLabel: 'Search',
              onSearchTap: () => taps++,
            ),
          ),
          brightness: brightness,
          size: const Size(390, 200),
        );
        expect(tester.takeException(), isNull);
        expect(tester.getSize(find.byType(AuraTopNav)), const Size(390, 66));
        expect(find.byType(AuraGlassPane), findsOneWidget);
        await tester.tap(find.bySemanticsLabel('Search'));
        expect(taps, 1);
      }
    });

    testWidgets('the page shows less behind the title than at the bar\'s bottom edge', (
      WidgetTester tester,
    ) async {
      const double ratio = 2;
      // Fine upright lines behind the bar, centred on a stage 200 tall: the bar's top is at 67.
      await pumpGlass(
        tester,
        SizedBox(width: 390, child: _bar()),
        size: const Size(390, 200),
        ratio: ratio,
        behind: (Canvas canvas, Size size) {
          canvas.drawRect(Offset.zero & size, Paint()..color = AuraRamp.blue400);
          for (double x = 0; x < size.width; x += 8) {
            canvas.drawRect(Rect.fromLTWH(x, 0, 4, size.height), Paint()..color = AuraRamp.amber400);
          }
        },
      );
      final ({ByteData bytes, int width}) shot = await readGlassShot(tester, ratio: ratio);
      // How far the red swings along the row [down] from the bar's top, across its middle.
      int swing(double down) {
        int least = 255;
        int most = 0;
        final int y = ((67 + down) * ratio).round();
        for (int x = (150 * ratio).round(); x < (240 * ratio).round(); x++) {
          final int red = shot.bytes.getUint8((y * shot.width + x) * 4);
          least = math.min(least, red);
          most = math.max(most, red);
        }
        return most - least;
      }

      final int edge = swing(62);
      expect(edge, greaterThan(8), reason: 'the page shows at the bottom edge');
      expect(swing(20), lessThan(edge ~/ 2), reason: 'the fade thins it behind the title');
    });

    testWidgets('with no backdrop declared it is the flat bar', (WidgetTester tester) async {
      await pumpAuraParts(tester, _bar());
      expect(find.byType(AuraGlassPane), findsNothing);
      expect(find.byType(DecoratedBox), findsWidgets);
    });
  });
}
