import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const double _room = 300;

const List<AuraStep> _steps = <AuraStep>[
  AuraStep(label: 'Details'),
  AuraStep(label: 'Tax', error: true),
  AuraStep(label: 'Bank'),
  AuraStep(label: 'Documents'),
  AuraStep(label: 'Review'),
];

const List<AuraStep> _three = <AuraStep>[
  AuraStep(label: 'Details'),
  AuraStep(label: 'Bank'),
  AuraStep(label: 'Review'),
];

const List<AuraStep> _long = <AuraStep>[
  AuraStep(label: 'Confirm who you are and where you live'),
  AuraStep(label: 'Tell us how you are paid and taxed'),
  AuraStep(label: 'Add the bank account that receives your pay'),
];

Widget _seg(int at, [List<AuraStep> steps = _steps]) => SizedBox(
  width: _room,
  child: AuraStepIndicator(semanticLabel: 'Set-up steps', currentIndex: at, steps: steps),
);

Widget _list(int at, [List<AuraStep> steps = _steps]) => SizedBox(
  width: _room,
  child: AuraStepIndicator(semanticLabel: 'Set-up steps', layout: AuraStepLayout.list, currentIndex: at, steps: steps),
);

void main() {
  goldens('step_indicator', () {
    return sheet(<List<Widget>>[
      <Widget>[_seg(2), _seg(0, _three)],
      <Widget>[_list(2), _list(2, _long)],
    ]);
  }, size: const Size(740, 640));

  testWidgets('segments: 6 tall, 4 apart, the track 10 under the name; the node is 24, the connector 2', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _seg(2), textScale: 2);
    final Rect seg = parts.rectOf('segment')!;
    final Rect track = parts.rectOf('track')!;
    expect(seg.height, 6);
    // Five equal segments and four gaps of 4 fill the track.
    expect(seg.width * 5 + 4 * 4, closeTo(track.width, 0.01));
    expect(track.top - parts.rectOf('step-name')!.bottom, 10);
    expect(parts.rectOf('step-name')!.top - parts.rectOf('position-label')!.bottom, 2);

    final AuraPartRegistry list = await pumpAuraParts(tester, _list(2), textScale: 2);
    final Rect node = list.rectOf('node')!;
    final Rect line = list.rectOf('connector')!;
    expect(node.size, const Size(24, 24));
    expect(line.width, 2);
    expect(line.top - node.bottom, 2);
    // The next row's words start 2 under its node, so the node is 2 under the connector.
    expect(tester.getTopLeft(find.text('Tax')).dy - 2 - line.bottom, 2);
  });

  testWidgets('a body stands 12 under its step words, as wide as them, 16 over the next row, and takes touch', (tester) async {
    int taps = 0;
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      SizedBox(
        width: _room,
        child: AuraStepIndicator(
          semanticLabel: 'Request steps',
          layout: AuraStepLayout.list,
          currentIndex: 1,
          steps: <AuraStep>[
            const AuraStep(label: 'Dates'),
            AuraStep(
              label: 'Duration',
              body: GestureDetector(
                key: const Key('answers'),
                behavior: HitTestBehavior.opaque,
                onTap: () => taps++,
                child: const SizedBox(height: 80),
              ),
            ),
            const AuraStep(label: 'Confirm'),
          ],
        ),
      ),
    );
    final Rect body = parts['body'];
    expect(body.top - tester.getRect(find.text('Current')).bottom, 12);
    expect(body.width, _room - 24 - 12);
    expect(tester.getTopLeft(find.text('Confirm')).dy - 2 - body.bottom, 16);
    await tester.tap(find.byKey(const Key('answers')));
    expect(taps, 1);
    // The step is still one node, and its body is not swallowed by it.
    expect(find.bySemanticsLabel('Step 2 of 3, Duration, current'), findsOneWidget);
  });

  testWidgets('a body opens and closes on one clock; reduced motion changes at once', (tester) async {
    Widget at(int current) => SizedBox(
      width: _room,
      child: AuraStepIndicator(
        semanticLabel: 'Request steps',
        layout: AuraStepLayout.list,
        currentIndex: current,
        steps: <AuraStep>[
          for (int i = 0; i < 3; i++)
            AuraStep(
              label: const <String>['Dates', 'Duration', 'Confirm'][i],
              body: i == current ? const _Holds() : null,
            ),
        ],
      ),
    );
    await pumpAura(tester, at(0));
    // The list stands in the middle, so rows are measured from the first.
    double duration() => tester.getRect(find.text('Duration')).top - tester.getRect(find.text('Dates')).top;
    final double before = duration();
    // Nothing moved on the first build.
    expect(find.byType(_Holds), findsOneWidget);

    await pumpAura(tester, at(1));
    await tester.pump(const Duration(milliseconds: 160));
    // What the opening body holds survives to the end of the clock and past it.
    tester.state<_HoldsState>(find.byType(_Holds).last).count = 7;
    // Part way: the old body is still there, shorter, and the new one is growing.
    expect(find.byType(_Holds), findsNWidgets(2));
    expect(duration(), lessThan(before));
    await tester.pump(const Duration(milliseconds: 400));
    // At the end only the new one is there, and the row stands 92 (12 and 80) higher.
    expect(find.byType(_Holds), findsOneWidget);
    expect(duration(), before - 92);
    expect(tester.state<_HoldsState>(find.byType(_Holds)).count, 7);

    await pumpAura(tester, at(2), reduceMotion: true);
    expect(find.byType(_Holds), findsOneWidget);
    expect(tester.hasRunningAnimations, isFalse);
  });

  testWidgets('step 1 starts at the right in right to left, in both layouts', (tester) async {
    AuraPartRegistry parts = await pumpAuraParts(tester, _seg(2), direction: TextDirection.rtl);
    expect(parts.rectOf('segment')!.right, parts.rectOf('track')!.right);
    parts = await pumpAuraParts(tester, _list(2), direction: TextDirection.rtl);
    expect(parts.rectOf('node')!.right, closeTo((sheetSize.width + _room) / 2, 0.01));
  });

  testWidgets('states come from the current step and each step error', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, _list(2));
    expect(find.text('Complete'), findsOneWidget);
    expect(find.text('Needs attention'), findsOneWidget);
    expect(find.text('Current'), findsOneWidget);
    expect(find.bySemanticsLabel('Step 1 of 5, Details, complete'), findsOneWidget);
    expect(find.bySemanticsLabel('Step 2 of 5, Tax, needs attention'), findsOneWidget);
    expect(find.bySemanticsLabel('Step 3 of 5, Bank, current'), findsOneWidget);
    expect(find.bySemanticsLabel('Step 4 of 5, Documents, not started'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    handle.dispose();
  });

  testWidgets('a list can return to a plan with no step started', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, _list(0, _three));
    await pumpAura(tester, _list(-1, _three));
    await tester.pumpAndSettle();
    expect(find.text('Current'), findsNothing);
    expect(find.text('1'), findsOneWidget);
    expect(find.bySemanticsLabel('Step 1 of 3, Details, not started'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    handle.dispose();
  });

  testWidgets('stopped segments can hide the position and still speak it', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(
      tester,
      const AuraStepIndicator(
        semanticLabel: 'Set-up steps',
        currentIndex: 1,
        showPosition: false,
        steps: _steps,
      ),
    );
    expect(find.text('Tax'), findsOneWidget);
    expect(find.text('Step 2 of 5'), findsNothing);
    expect(find.bySemanticsLabel('Step 2 of 5, Tax'), findsOneWidget);
    expect(find.bySemanticsLabel('Step 2 of 5, Tax, needs attention'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    handle.dispose();
  });

  testWidgets('in list, a current step one past the last makes every step complete', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, _list(3, _three));
    expect(find.text('Complete'), findsNWidgets(3));
    expect(find.text('Current'), findsNothing);
    expect(find.bySemanticsLabel('Step 3 of 3, Review, complete'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    handle.dispose();
  });

  testWidgets('segments semantics: the place and name, then a track with a node for each step', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, _seg(2));
    expect(find.bySemanticsLabel('Step 3 of 5, Bank'), findsOneWidget);
    expect(find.bySemanticsLabel('Set-up steps'), findsOneWidget);
    expect(find.bySemanticsLabel('Step 3 of 5, Bank, current'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    handle.dispose();
  });

  testWidgets('a change of step announces the new position; announce false is silent', (tester) async {
    final List<String> said = <String>[];
    final TestDefaultBinaryMessenger messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockDecodedMessageHandler<Object?>(SystemChannels.accessibility, (Object? message) async {
      if (message is Map && message['type'] == 'announce') {
        said.add((message['data'] as Map)['message'] as String);
      }
      return null;
    });
    addTearDown(() => messenger.setMockDecodedMessageHandler<Object?>(SystemChannels.accessibility, null));

    await pumpAura(tester, _seg(1));
    await pumpAura(tester, _seg(2));
    await tester.pump();
    expect(said, <String>['Step 3 of 5, Bank']);

    await pumpAura(
      tester,
      const SizedBox(
        width: _room,
        child: AuraStepIndicator(semanticLabel: 'Set-up steps', currentIndex: 3, announce: false, steps: _steps),
      ),
    );
    await tester.pump();
    expect(said.length, 1);
  });
}

/// An 80 tall body with a state of its own, to show the body is never rebuilt from nothing.
class _Holds extends StatefulWidget {
  const _Holds();

  @override
  State<_Holds> createState() => _HoldsState();
}

class _HoldsState extends State<_Holds> {
  int count = 0;

  @override
  Widget build(BuildContext context) => const SizedBox(height: 80);
}
