import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const String _dash = ' – ';

// The specimen's records.
const List<AuraSequenceItem<int>> _weeks = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, kicker: '2 weeks ago', label: 'Nov 17${_dash}23'),
  AuraSequenceItem<int>(id: 1, kicker: 'Last week', label: 'Nov 24${_dash}30'),
  AuraSequenceItem<int>(id: 2, kicker: 'This week', label: 'Dec 1${_dash}7'),
  AuraSequenceItem<int>(id: 3, kicker: 'Next week', label: 'Dec 8${_dash}14'),
  AuraSequenceItem<int>(id: 4, kicker: 'In 2 weeks', label: 'Dec 15${_dash}21'),
];

const List<AuraSequenceItem<int>> _periods = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, kicker: 'Past period', label: 'Oct 30${_dash}Nov 12', amount: '78:30 hours'),
  AuraSequenceItem<int>(id: 1, kicker: 'Last period', label: 'Nov 13${_dash}26', amount: '80:00 hours'),
  AuraSequenceItem<int>(id: 2, kicker: 'Current period', label: 'Nov 27${_dash}Dec 10', amount: '64:00 hours'),
  AuraSequenceItem<int>(id: 3, kicker: 'Next period', label: 'Dec 11${_dash}24'),
];

const List<AuraSequenceItem<int>> _months = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, label: 'August'),
  AuraSequenceItem<int>(id: 1, label: 'September'),
  AuraSequenceItem<int>(id: 2, label: 'October'),
  AuraSequenceItem<int>(id: 3, label: 'November'),
  AuraSequenceItem<int>(id: 4, label: 'December'),
];

const List<AuraSequenceItem<int>> _readings = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, label: 'Today', amount: '32:00 hours'),
  AuraSequenceItem<int>(id: 1, label: 'Year end', amount: '48:00 hours'),
  AuraSequenceItem<int>(id: 2, label: 'Custom'),
];

AuraSectionHeaderActions _allPeriods() => const AuraSectionHeaderActions(
  items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'All periods', onPressed: noop)],
);

AuraSequenceRail<int> _rail(
  List<AuraSequenceItem<int>> items,
  int selected, {
  ValueChanged<int>? onSelected,
  AuraSequenceRailVariant variant = AuraSequenceRailVariant.inline,
  bool actions = false,
}) => AuraSequenceRail<int>(
  items: items,
  selectedId: selected,
  onSelected: onSelected ?? (int _) {},
  semanticLabel: 'Pay periods',
  variant: variant,
  actions: actions ? _allPeriods() : null,
  positionLabelBuilder: (int index, int count) => '${index + 1} of $count',
);

/// A phone's width: the rail is full bleed.
const double _width = 360;

Widget _wide(Widget rail, {Key? key}) => SizedBox(key: key, width: _width, child: rail);

/// A pinned pay period rail on a screen of days that scroll under it.
Widget _screen(ScrollController controller, {double height = 260}) => SizedBox(
  width: _width,
  height: height,
  child: AuraScreen(
    controller: controller,
    pinned: _rail(_periods, 2, variant: AuraSequenceRailVariant.pinned, actions: true),
    children: <Widget>[
      for (final String day in <String>['Mon, Nov 27', 'Tue, Nov 28', 'Wed, Nov 29', 'Thu, Nov 30', 'Fri, Dec 1'])
        AuraListRow(title: day, subtitle: 'Office', right: '8:00').fullBleed(),
    ],
  ),
);

/// A cell's box, found by its label.
Rect _cell(WidgetTester tester, String label) =>
    tester.getRect(find.ancestor(of: find.text(label), matching: find.byType(AuraPressable)));

void main() {
  for (final Brightness brightness in Brightness.values) {
    testWidgets('sequence-rail golden, ${brightness.name}', (WidgetTester tester) async {
      final ScrollController open = ScrollController(), folded = ScrollController();
      addTearDown(open.dispose);
      addTearDown(folded.dispose);
      Widget held(Widget child, {bool hovered = false, bool pressed = false, bool focused = false}) =>
          AuraShownState(hovered: hovered, pressed: pressed, focused: focused, child: child);
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[_wide(_rail(_periods, 2, actions: true)), _screen(open)],
            <Widget>[_wide(_rail(_weeks, 2)), _wide(held(_rail(_weeks, 2), hovered: true))],
            <Widget>[_wide(held(_rail(_weeks, 2), pressed: true)), _wide(held(_rail(_weeks, 2), focused: true))],
            <Widget>[_wide(_rail(_months, 3)), _wide(_rail(_readings, 0))],
            <Widget>[_screen(folded)],
          ]),
          brightness: brightness,
          size: const Size(800, 1040),
        );
        // The screens measure their rails, then one scrolls its page under the folded rail.
        await tester.pump();
        folded.jumpTo(200);
        await tester.pump();
        await expectGolden('sequence-rail', brightness);
      });
    });
  }

  group('dimensions', () {
    testWidgets('cells 74, 94 and 50; open rails 98 and 130; 8 apart; one corner', (WidgetTester tester) async {
      Future<AuraPartRegistry> pump(AuraSequenceRail<int> rail) => pumpAuraParts(tester, _wide(rail));

      AuraPartRegistry parts = await pump(_rail(_weeks, 2));
      expect(parts['cell'].height, 74, reason: 'kicker and label');
      expect(tester.getSize(find.byType(AuraSequenceRail<int>)).height, 98, reason: '12 + 74 + 12');
      expect(parts['cell'].top - parts['strip'].top, 12);
      expect(parts['label'].top - parts['kicker'].bottom, 4);
      final Rect last = _cell(tester, 'Nov 24${_dash}30'), chosen = _cell(tester, 'Dec 1${_dash}7');
      expect(chosen.left - last.right, 8, reason: 'the gap');

      parts = await pump(_rail(_weeks, 2, actions: true));
      expect(tester.getSize(find.byType(AuraSequenceRail<int>)).height, 130, reason: '12 + 74 + 44');
      expect(parts['actions'].height, 44);
      expect(parts['actions'].top, parts['cell'].bottom, reason: 'directly under the cells');

      parts = await pump(_rail(_periods, 2));
      expect(parts['cell'].height, 94, reason: 'kicker, label and amount');
      expect(parts['amount'].top - parts['label'].bottom, 4);
      expect(_cell(tester, 'Dec 11${_dash}24').height, 94, reason: 'a cell with no amount keeps the room');

      parts = await pump(_rail(_months, 3));
      expect(parts['cell'].height, 50, reason: 'a label alone');
      expect(_cell(tester, 'August').width, greaterThanOrEqualTo(48));
    });

    testWidgets('pinned: pads the page by its open height and folds to 42 cells in a 58 rail', (
      WidgetTester tester,
    ) async {
      final ScrollController controller = ScrollController();
      addTearDown(controller.dispose);
      await pumpAuraParts(tester, _screen(controller, height: 640), size: const Size(_width, 640));
      await tester.pump();
      final Finder rail = find.byType(AuraSequenceRail<int>);
      expect(tester.getSize(rail).height, 150, reason: '12 + 94 + 44');
      expect(tester.getRect(find.byType(AuraListRow).first).top, 16 + 150, reason: 'the reported open height');

      controller.jumpTo(300);
      await tester.pump();
      expect(tester.getSize(rail).height, 58, reason: '8 + 42 + 8');
      final Rect chosen = _cell(tester, 'Nov 27${_dash}Dec 10');
      expect(chosen.height, 42);
      expect(chosen.center.dx, closeTo(_width / 2, 0.01), reason: 'still in the middle');
      expect(find.text('All periods').hitTestable(), findsNothing, reason: 'the actions folded away');
    });
  });

  group('the chosen cell in view', () {
    testWidgets('in the middle, held at the ends, mirrored right to left, from the first frame', (
      WidgetTester tester,
    ) async {
      // Each one mounted afresh: placed before its first frame, with no glide.
      Future<void> mount(AuraSequenceRail<int> rail, {TextDirection direction = TextDirection.ltr}) =>
          pumpAura(tester, _wide(rail, key: UniqueKey()), direction: direction);

      await mount(_rail(_weeks, 2));
      expect(_cell(tester, 'Dec 1${_dash}7').center.dx, closeTo(_rect(tester).center.dx, 0.01));

      await mount(_rail(_weeks, 0));
      expect(_cell(tester, 'Nov 17${_dash}23').left - _rect(tester).left, 20, reason: 'held at the start');

      await mount(_rail(_weeks, 4));
      expect(_rect(tester).right - _cell(tester, 'Dec 15${_dash}21').right, 20, reason: 'held at the end');

      await mount(_rail(_weeks, 0), direction: TextDirection.rtl);
      expect(_rect(tester).right - _cell(tester, 'Nov 17${_dash}23').right, 20, reason: 'the start is the right');

      await mount(_rail(_readings, 2));
      expect(_cell(tester, 'Today').left - _rect(tester).left, 20, reason: 'all fit: nothing scrolls');
    });

    testWidgets('a new choice glides there over 220 ms; under reduced motion it jumps', (
      WidgetTester tester,
    ) async {
      for (final bool reduced in <bool>[false, true]) {
        await pumpAura(tester, _wide(_rail(_weeks, 0)), reduceMotion: reduced);
        await pumpAura(tester, _wide(_rail(_weeks, 3)), reduceMotion: reduced);
        final double middle = _rect(tester).center.dx;
        await tester.pump();
        if (!reduced) {
          await tester.pump(const Duration(milliseconds: 110));
          expect(_cell(tester, 'Dec 8${_dash}14').center.dx, greaterThan(middle + 1), reason: 'on its way');
          await tester.pump(const Duration(milliseconds: 120));
        }
        expect(_cell(tester, 'Dec 8${_dash}14').center.dx, closeTo(middle, 0.01));
      }
    });

    testWidgets('choosing moves nothing', (WidgetTester tester) async {
      await expectSameParts(tester, _wide(_rail(_readings, 0)), _wide(_rail(_readings, 2)), <String>[
        'strip',
        'cell',
        'label',
        'amount',
      ]);
    });
  });

  group('logic', () {
    testWidgets('invalid input throws', (WidgetTester tester) async {
      AuraSequenceRail<int> rail(List<AuraSequenceItem<int>> items, {int selected = 0, String label = 'Weeks'}) =>
          AuraSequenceRail<int>(items: items, selectedId: selected, onSelected: (int _) {}, semanticLabel: label);
      expect(() => rail(const <AuraSequenceItem<int>>[]), throwsArgumentError, reason: 'no items');
      expect(
        () => rail(const <AuraSequenceItem<int>>[
          AuraSequenceItem<int>(id: 0, label: 'Dec 1'),
          AuraSequenceItem<int>(id: 0, label: 'Dec 8'),
        ]),
        throwsArgumentError,
        reason: 'duplicate ids',
      );
      expect(() => rail(const <AuraSequenceItem<int>>[AuraSequenceItem<int>(id: 0, label: ' ')]), throwsArgumentError);
      expect(
        () => rail(const <AuraSequenceItem<int>>[AuraSequenceItem<int>(id: 0, label: 'Dec 1', semanticLabel: '')]),
        throwsArgumentError,
      );
      expect(() => rail(_months, label: ''), throwsArgumentError, reason: 'a blank name');
      expect(() => rail(_months, selected: 9), throwsArgumentError, reason: 'an unknown selectedId');
    });

    testWidgets('the stepper steps one and stops at the ends; a drag steps a pinned strip', (
      WidgetTester tester,
    ) async {
      final ScrollController page = ScrollController();
      addTearDown(page.dispose);
      final _Host host = _Host(page);
      final List<int> chosen = <int>[];
      Widget pinned(int selected) => AuraPinnedScope(
        host: host,
        controller: page,
        child: _wide(
          _rail(_weeks, selected, variant: AuraSequenceRailVariant.pinned, onSelected: chosen.add),
        ),
      );

      await pumpAura(tester, pinned(2));
      final AuraPinnedStepper stepper = host.stepper!;
      expect(stepper.canStep(1) && stepper.canStep(-1), isTrue);
      stepper.step(1);
      expect(chosen, <int>[3]);

      await pumpAura(tester, pinned(4));
      expect(host.stepper!.canStep(1), isFalse);
      host.stepper!.step(1);
      expect(chosen, <int>[3], reason: 'nothing past the end');

      chosen.clear();
      await pumpAura(tester, pinned(2));
      await tester.timedDrag(find.text('Dec 1${_dash}7'), const Offset(-40, 0), const Duration(milliseconds: 400));
      expect(chosen, <int>[3], reason: 'toward the start is the next');
    });

    testWidgets('keys: one Tab stop on the chosen cell; arrows move the ring; Enter chooses', (
      WidgetTester tester,
    ) async {
      final List<int> chosen = <int>[];
      await pumpAura(tester, tabPage(_wide(_rail(_weeks, 2, onSelected: chosen.add))));
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(_focusedLabel(tester), 'This week, Dec 1${_dash}7, 3 of 5');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      expect(_focusedLabel(tester), 'Next week, Dec 8${_dash}14, 4 of 5');
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(chosen, <int>[3]);
    });

    testWidgets('a cell is spoken whole, with its place, and the chosen one is selected', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await pumpAura(tester, _wide(_rail(_periods, 2)));
      expect(
        tester.getSemantics(find.bySemanticsLabel('Current period, Nov 27${_dash}Dec 10, 64:00 hours, 3 of 4')),
        isSemantics(isButton: true, hasSelectedState: true, isSelected: true),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Next period, Dec 11${_dash}24, 4 of 4')),
        isSemantics(isButton: true, hasSelectedState: true, isSelected: false),
      );
      semantics.dispose();
    });
  });
}

Rect _rect(WidgetTester tester) => tester.getRect(find.byType(AuraSequenceRail<int>));

/// The spoken label of the cell holding focus.
String? _focusedLabel(WidgetTester tester) {
  final FocusNode? focus = FocusManager.instance.primaryFocus;
  final BuildContext? context = focus?.context;
  if (context == null) return null;
  return context.findAncestorWidgetOfExactType<Semantics>()?.properties.label;
}

/// A host that holds what the rail gives it.
class _Host implements AuraPinnedHost {
  _Host(this.controller);

  @override
  final ScrollController controller;

  AuraPinnedStepper? stepper;

  @override
  void reportExtents(double open, double compact) {}

  @override
  void attachStepper(AuraPinnedStepper s) => stepper = s;

  @override
  void detachStepper(AuraPinnedStepper s) {}

  @override
  void selectionChanged() {}
}
