import 'package:flutter/semantics.dart' show SemanticsData, SemanticsNode, SemanticsRole;
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

/// A phone's page, a little short, so four fit on one golden sheet.
const Size _page = Size(320, 568);

const AuraFullScreenModalDiscard _discard = AuraFullScreenModalDiscard(
  title: 'Discard this request?',
  message: 'The dates you picked won\'t be saved.',
  confirmLabel: 'Discard',
  cancelLabel: 'Keep editing',
);

Widget _send({bool busy = false}) => AuraPageFooter(
  child: AuraButton(label: 'Send request', full: true, loading: busy, onPressed: noop),
);

List<Widget> _requestBody() => <Widget>[
  const AuraDefinitionRow(term: 'Type', value: 'Vacation', onTap: noop).fullBleed(),
  const AuraDefinitionRow(term: 'From', value: 'Mon 15 Dec', onTap: noop).fullBleed(),
  const AuraDefinitionRow(term: 'To', value: 'Fri 19 Dec', onTap: noop).fullBleed(),
  const AuraDefinitionRow(term: 'Days', value: '5').fullBleed(),
  AuraSwitch(
    label: 'Tell my team',
    supportingText: 'They see the dates on the team calendar.',
    value: true,
    onChanged: (bool _) {},
  ).fullBleed(),
];

AuraFullScreenModal _request({
  bool busy = false,
  bool dirty = false,
  AuraFullScreenModalDiscard? discard = _discard,
  VoidCallback? onClose,
}) => AuraFullScreenModal(
  title: 'Request time off',
  closeSemanticLabel: 'Close',
  busy: busy,
  dirty: dirty,
  discard: discard,
  onClose: onClose,
  padTop: 0,
  body: _requestBody(),
  footer: _send(busy: busy),
);

AuraFullScreenModal _deposit() => AuraFullScreenModal(
  title: 'Direct deposit',
  subtitle: 'Two accounts',
  badgeLabel: 'Pending',
  badgeTone: AuraBadgeTone.warning,
  closeSemanticLabel: 'Close',
  body: <Widget>[
    Builder(
      builder: (BuildContext context) => Padding(
        padding: EdgeInsets.only(bottom: context.aura.spacing.s3),
        child: const AuraInlineAlert(message: 'Changes take one pay period to apply.'),
      ),
    ),
    const AuraDefinitionRow(term: 'Main account', value: 'Ending 4821', onTap: noop).fullBleed(),
    const AuraDefinitionRow(term: 'Savings', value: 'Ending 0367', onTap: noop).fullBleed(),
    const AuraDefinitionRow(term: 'Split', value: '80% and 20%', onTap: noop).fullBleed(),
  ],
  footer: AuraPageFooter(
    child: AuraButton(label: 'Save changes', full: true, onPressed: noop),
  ),
);

AuraFullScreenModal _reminders() => AuraFullScreenModal(
  title: 'Reminders',
  closeSemanticLabel: 'Close',
  body: <Widget>[
    for (final (String label, bool on) in <(String, bool)>[
      ('Bills due', true),
      ('Payday', true),
      ('Time off approved', false),
      ('Weekly summary', true),
    ])
      AuraSwitch(label: label, value: on, onChanged: (bool _) {}).fullBleed(),
  ],
);

/// The page at its fixed size, inside a hairline so it reads against the ground it shares.
Widget _framed(Widget modal) => Builder(
  builder: (BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(border: Border.all(color: context.aura.colors.hairlines.line)),
    child: Padding(
      padding: const EdgeInsets.all(1),
      child: SizedBox.fromSize(size: _page, child: modal),
    ),
  ),
);

/// Pumps [modal] in place at [size], with [padding] as the device's safe area.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget modal, {
  AuraDensity density = auraDefaultDensity,
  EdgeInsets padding = EdgeInsets.zero,
  Size size = const Size(360, 640),
}) async {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  await pumpAura(
    tester,
    Builder(
      builder: (BuildContext context) => MediaQuery(
        data: MediaQuery.of(context).copyWith(padding: padding),
        child: SizedBox.fromSize(
          size: size,
          child: AuraPartScope(registry: parts, child: modal),
        ),
      ),
    ),
    density: density,
    size: size,
  );
  return parts;
}

const Key _first = ValueKey<String>('first'), _second = ValueKey<String>('second');
const Key _wide = ValueKey<String>('wide'), _last = ValueKey<String>('last');

/// Tall plain blocks, so the body scrolls: two in the gutter, one full bleed, one last.
List<Widget> _blocks() => const <Widget>[
  SizedBox(key: _first, height: 120),
  SizedBox(key: _second, height: 160),
  AuraFullBleed(child: SizedBox(key: _wide, height: 200)),
  SizedBox(key: _last, height: 240),
];

final Finder _close = find.byWidgetPredicate((Widget w) => w is AuraPressable && w.semanticLabel == 'Close');
const Key _open = ValueKey<String>('open');

/// A small app: a page with a target that opens the page [modal] builds, and reports what it
/// closed with.
Widget _host(WidgetBuilder modal, {ValueSetter<Object?>? onResult}) => Navigator(
  onGenerateRoute: (RouteSettings s) => PageRouteBuilder<void>(
    pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) => Center(
      child: GestureDetector(
        key: _open,
        behavior: HitTestBehavior.opaque,
        onTap: () async {
          final Object? result = await pushAuraFullScreenModal<Object?>(context, builder: modal);
          onResult?.call(result);
        },
        child: const SizedBox(width: 80, height: 80),
      ),
    ),
  ),
);

Future<void> _openHost(WidgetTester tester, WidgetBuilder modal, {ValueSetter<Object?>? onResult}) async {
  await pumpAura(tester, _host(modal, onResult: onResult), size: const Size(390, 800));
  await tester.tap(find.byKey(_open));
  await tester.pumpAndSettle();
  expect(find.byType(AuraFullScreenModal), findsOneWidget);
}

Future<void> _back(WidgetTester tester) async {
  await tester.state<NavigatorState>(find.byType(Navigator).first).maybePop();
  await tester.pumpAndSettle();
}

Future<void> _esc(WidgetTester tester) async {
  await tester.sendKeyEvent(LogicalKeyboardKey.escape);
  await tester.pumpAndSettle();
}

void main() {
  goldens('full-screen-modal', () {
    return sheet(<List<Widget>>[
      <Widget>[
        _framed(_request()),
        _framed(_request(busy: true)),
        _framed(_deposit()),
        _framed(_reminders()),
      ],
    ]);
  }, size: const Size(1424, 620));

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);

      testWidgets('header, body and footer, ${density.name}', (WidgetTester tester) async {
        final AuraPartRegistry p = await _pump(
          tester,
          AuraFullScreenModal(
            title: 'Direct deposit',
            subtitle: 'Paid into two accounts',
            badgeLabel: 'Pending',
            closeSemanticLabel: 'Close',
            body: _blocks(),
            footer: _send(),
          ),
          density: density,
        );
        final Rect page = p['page'], header = p['header'], identity = p['identity'], close = p['close'];
        final Rect body = p['body'], footer = p['footer'];
        // Header: padScreen at the sides, s3 above and below.
        expect(identity.left - header.left, spacing.padScreen);
        expect(header.right - close.right, spacing.padScreen);
        expect(identity.top - header.top, 12);
        expect(header.bottom - identity.bottom, 12);
        expect(header.top, page.top);
        // Body under the header; the footer full width under the body, at the bottom.
        expect(body.top, header.bottom);
        expect(footer.top, body.bottom);
        expect(footer.bottom, page.bottom);
        expect(footer.width, page.width);
        // Blocks: the first 20 under the head's line, no gap between, a gutter unless full bleed.
        final Rect first = tester.getRect(find.byKey(_first)), second = tester.getRect(find.byKey(_second));
        final Rect wide = tester.getRect(find.byKey(_wide));
        expect(first.top - header.bottom, 20);
        expect(second.top, first.bottom);
        expect(first.left - body.left, spacing.padScreen);
        expect(body.right - first.right, spacing.padScreen);
        expect(wide.width, body.width);
        // At the end of the scroll, 40 under the last block.
        await tester.drag(find.byKey(_first), const Offset(0, -2000));
        await tester.pumpAndSettle();
        expect(body.bottom - tester.getRect(find.byKey(_last)).bottom, 40);
      });
    }
  });

  testWidgets('padTop sets the space above the first block', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(
      tester,
      AuraFullScreenModal(title: 'Reminders', closeSemanticLabel: 'Close', padTop: 16, body: _blocks()),
    );
    expect(tester.getRect(find.byKey(_first)).top - p['body'].top, 16);

    // 0 puts a full bleed row's top on the head's line.
    final AuraPartRegistry flush = await _pump(
      tester,
      AuraFullScreenModal(title: 'Reminders', closeSemanticLabel: 'Close', padTop: 0, body: _blocks()),
    );
    expect(tester.getRect(find.byKey(_first)).top - flush['body'].top, 0);
  });

  group('safe areas', () {
    const EdgeInsets device = EdgeInsets.only(top: 44, bottom: 34);

    testWidgets('the header takes the top; with no footer the body clears the bottom', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry p = await _pump(
        tester,
        AuraFullScreenModal(
          title: 'Reminders',
          closeSemanticLabel: 'Close',
          subtitle: 'Four on',
          body: _blocks(),
        ),
        padding: device,
      );
      expect(p['identity'].top - p['header'].top, 44 + 12);
      expect(p['body'].bottom, p['page'].bottom);
      await tester.drag(find.byKey(_first), const Offset(0, -2000));
      await tester.pumpAndSettle();
      expect(p['body'].bottom - tester.getRect(find.byKey(_last)).bottom, 40 + 34);
    });

    testWidgets('with a footer the footer owns the bottom', (WidgetTester tester) async {
      final AuraPartRegistry p = await _pump(
        tester,
        AuraFullScreenModal(
          title: 'Reminders',
          closeSemanticLabel: 'Close',
          body: _blocks(),
          footer: _send(),
        ),
        padding: device,
      );
      await tester.drag(find.byKey(_first), const Offset(0, -2000));
      await tester.pumpAndSettle();
      expect(p['body'].bottom - tester.getRect(find.byKey(_last)).bottom, 40);
      // The footer's own room: 34 under its button, the device's inset.
      final Rect button = tester.getRect(find.byType(AuraButton).last);
      expect(p['footer'].bottom - button.bottom, 34);
    });
  });

  group('logic: one way out', () {
    testWidgets('clean: Close, Esc and Back each leave at once', (WidgetTester tester) async {
      int closed = 0;
      await _openHost(tester, (_) => _request(), onResult: (Object? _) => closed++);
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(find.byType(AuraFullScreenModal), findsNothing);

      await tester.tap(find.byKey(_open));
      await tester.pumpAndSettle();
      await _esc(tester);
      expect(find.byType(AuraFullScreenModal), findsNothing);

      await tester.tap(find.byKey(_open));
      await tester.pumpAndSettle();
      await _back(tester);
      expect(find.byType(AuraFullScreenModal), findsNothing);
      expect(closed, 3);
      expect(find.byType(AuraConfirmDialog), findsNothing);
    });

    testWidgets('dirty with a question: each way out asks, and only Discard leaves', (
      WidgetTester tester,
    ) async {
      await _openHost(tester, (_) => _request(dirty: true));
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(find.byType(AuraConfirmDialog), findsOneWidget);
      expect(find.text('Discard this request?'), findsOneWidget);
      await tester.tap(find.text('Keep editing'));
      await tester.pumpAndSettle();
      expect(find.byType(AuraConfirmDialog), findsNothing);
      expect(find.byType(AuraFullScreenModal), findsOneWidget);

      // Back asks too; Back again answers the question with "stay".
      await _back(tester);
      expect(find.byType(AuraConfirmDialog), findsOneWidget);
      await _back(tester);
      expect(find.byType(AuraConfirmDialog), findsNothing);
      expect(find.byType(AuraFullScreenModal), findsOneWidget);

      // Focus is back on the page: Esc asks, and Discard leaves.
      await tester.tap(_close);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Keep editing'));
      await tester.pumpAndSettle();
      await _esc(tester);
      expect(find.byType(AuraConfirmDialog), findsOneWidget);
      await tester.tap(find.text('Discard'));
      await tester.pumpAndSettle();
      expect(find.byType(AuraConfirmDialog), findsNothing);
      expect(find.byType(AuraFullScreenModal), findsNothing);
    });

    testWidgets('a second Close before the question is up does not ask again', (WidgetTester tester) async {
      await _openHost(tester, (_) => _request(dirty: true));
      await tester.tap(_close);
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(find.byType(AuraConfirmDialog), findsOneWidget);
    });

    testWidgets('dirty with no question, or a question with nothing dirty, leaves at once', (
      WidgetTester tester,
    ) async {
      await _openHost(tester, (_) => _request(dirty: true, discard: null));
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(find.byType(AuraConfirmDialog), findsNothing);
      expect(find.byType(AuraFullScreenModal), findsNothing);

      await pumpAura(tester, const SizedBox());
      await _openHost(tester, (_) => _request());
      await _back(tester);
      expect(find.byType(AuraFullScreenModal), findsNothing);
    });

    testWidgets('busy: Close is unavailable, and Back and Esc do nothing', (WidgetTester tester) async {
      // No footer: a busy footer's spinner never settles.
      await _openHost(
        tester,
        (_) => AuraFullScreenModal(
          title: 'Request time off',
          closeSemanticLabel: 'Close',
          busy: true,
          dirty: true,
          discard: _discard,
          body: _requestBody(),
        ),
      );
      expect(tester.widget<AuraPressable>(_close).onTap, isNull);
      await _back(tester);
      await _esc(tester);
      expect(find.byType(AuraConfirmDialog), findsNothing);
      expect(find.byType(AuraFullScreenModal), findsOneWidget);
    });

    testWidgets('onClose replaces the pop, after the question, and Back cannot skip it', (
      WidgetTester tester,
    ) async {
      int calls = 0;
      Object? result = 'unset';
      await _openHost(
        tester,
        (BuildContext context) => _request(
          dirty: true,
          onClose: () {
            calls++;
            Navigator.of(context).pop('left');
          },
        ),
        onResult: (Object? r) => result = r,
      );
      await _back(tester);
      expect(find.byType(AuraConfirmDialog), findsOneWidget);
      expect(calls, 0);
      await tester.tap(find.text('Discard'));
      await tester.pumpAndSettle();
      expect(calls, 1);
      expect(result, 'left');
      expect(find.byType(AuraFullScreenModal), findsNothing);
    });

    testWidgets('onClose with nothing to ask is called once per request, and the route stays', (
      WidgetTester tester,
    ) async {
      int calls = 0;
      await _openHost(tester, (_) => _request(onClose: () => calls++));
      await _back(tester);
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(calls, 2);
      expect(find.byType(AuraFullScreenModal), findsOneWidget);
    });

    testWidgets('focus starts on Close', (WidgetTester tester) async {
      await _openHost(tester, (_) => _request());
      final FocusNode? focus = FocusManager.instance.primaryFocus;
      expect(focus, isNotNull);
      expect(tester.getRect(_close).contains(focus!.rect.center), isTrue);
    });

    testWidgets('a modal drawn in a host route leaves focus and navigation with the host', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await _openHost(tester, (_) => AuraOverlayInPlace(child: _request()));
      expect(
        find.byWidgetPredicate((Widget w) => w is Semantics && w.properties.role == SemanticsRole.dialog),
        findsNothing,
      );
      final SemanticsData group = tester
          .getSemantics(
            find.byWidgetPredicate(
              (Widget w) =>
                  w is Semantics && w.properties.label == 'Request time off' && w.explicitChildNodes,
            ),
          )
          .getSemanticsData();
      expect(group.flagsCollection.scopesRoute, isFalse);
      expect(group.flagsCollection.namesRoute, isFalse);
      final FocusNode? focus = FocusManager.instance.primaryFocus;
      if (focus != null) expect(tester.getRect(_close).contains(focus.rect.center), isFalse);
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(find.byType(AuraFullScreenModal), findsOneWidget);
      semantics.dispose();
    });

    testWidgets('a dialog that scopes and names its route by the title', (WidgetTester tester) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await _openHost(tester, (_) => _request());
      final SemanticsNode node = tester.getSemantics(
        find.byWidgetPredicate((Widget w) => w is Semantics && w.properties.role == SemanticsRole.dialog),
      );
      final SemanticsData data = node.getSemanticsData();
      expect(data.role, SemanticsRole.dialog);
      expect(data.label, 'Request time off');
      expect(data.flagsCollection.scopesRoute, isTrue);
      expect(data.flagsCollection.namesRoute, isTrue);
      semantics.dispose();
    });
  });

  group('logic: motion', () {
    testWidgets('rises over durSlow on decelerate, leaves over durMedium on accelerate', (
      WidgetTester tester,
    ) async {
      const AuraMotion motion = AuraMotion();
      const double height = 800;
      await pumpAura(tester, _host((_) => _request()), size: const Size(390, height));
      await tester.tap(find.byKey(_open));
      await tester.pump();
      double top() => tester.getTopLeft(find.byType(AuraFullScreenModal)).dy;
      expect(top(), height);
      await tester.pump(motion.durSlow ~/ 2);
      expect(top(), closeTo(height * (1 - motion.decelerate.transform(0.5)), 0.5));
      await tester.pump(motion.durSlow ~/ 2);
      expect(top(), 0);
      // The arrival is reported on the frame after its last.
      await tester.pumpAndSettle();

      await tester.tap(_close);
      await tester.pump();
      await tester.pump(motion.durMedium ~/ 2);
      expect(top(), closeTo(height * motion.accelerate.transform(0.5), 0.5));
      await tester.pump(motion.durMedium ~/ 2);
      // Gone on the frame after its last.
      await tester.pump(const Duration(milliseconds: 1));
      expect(find.byType(AuraFullScreenModal), findsNothing);
    });

    testWidgets('reduced motion: no travel, a fade in over durReveal and out over durMedium', (
      WidgetTester tester,
    ) async {
      const AuraMotion motion = AuraMotion();
      await pumpAura(tester, _host((_) => _request()), size: const Size(390, 800), reduceMotion: true);
      await tester.tap(find.byKey(_open));
      await tester.pump();
      double opacity() => tester
          .widget<FadeTransition>(
            find.ancestor(of: find.byType(AuraFullScreenModal), matching: find.byType(FadeTransition)).first,
          )
          .opacity
          .value;
      await tester.pump(motion.durReveal ~/ 2);
      expect(tester.getTopLeft(find.byType(AuraFullScreenModal)).dy, 0);
      expect(opacity(), closeTo(0.5, 0.01));
      await tester.pump(motion.durReveal ~/ 2);
      expect(opacity(), 1);

      await tester.pumpAndSettle();
      await tester.tap(_close);
      await tester.pump();
      await tester.pump(motion.durMedium ~/ 2);
      expect(opacity(), closeTo(0.5, 0.01));
      expect(tester.getTopLeft(find.byType(AuraFullScreenModal)).dy, 0);
    });
  });
}
