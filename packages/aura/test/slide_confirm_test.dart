import 'package:flutter/rendering.dart' show RenderParagraph, SemanticsAction, SemanticsNode;
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';
import 'support/glass_shot.dart' show pumpGlass;

const double _width = 320;

/// The thumb travels the track's width less 60.
const double _travel = _width - 60;

AuraSlideConfirmModel<int> _model({
  int value = 1,
  AuraPunchCommitPhase phase = AuraPunchCommitPhase.ready,
  AuraSlideConfirmTone tone = AuraSlideConfirmTone.brand,
  String? warning,
}) => AuraSlideConfirmModel<int>(
  value: value,
  slideLabel: tone == AuraSlideConfirmTone.danger ? 'Slide to delete entry' : 'Slide to clock out',
  recordLabel: tone == AuraSlideConfirmTone.danger ? 'Removes 8 hours from Tuesday' : 'Records 5:02 PM',
  confirmationLabel: tone == AuraSlideConfirmTone.danger
      ? 'Removed 8 hours from Tuesday'
      : 'Recorded 5:02 PM',
  processingLabel: tone == AuraSlideConfirmTone.danger ? 'Deleting' : 'Clocking out',
  warningLabel: warning,
  semanticLabel: 'Clock out at 5:02 PM',
  tone: tone,
  phase: phase,
);

void _noop(int _) {}

Widget _sized(Widget child) => SizedBox(width: _width, child: child);

/// One slide confirm, its parts reported to [parts]. Pumping again with the same [parts] updates
/// the same control.
Future<void> _pump(
  WidgetTester tester,
  AuraPartRegistry parts,
  AuraSlideConfirmModel<int> model, {
  ValueChanged<int>? onConfirm = _noop,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) => pumpAura(
  tester,
  AuraPartScope(
    registry: parts,
    child: _sized(AuraSlideConfirm<int>(model: model, onConfirm: onConfirm)),
  ),
  textScale: textScale,
  direction: direction,
);

AuraPartRegistry _registry() {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  return parts;
}

extension on AuraPartRegistry {
  /// How far the thumb has travelled from its start, in reading direction.
  double moved(TextDirection direction) => direction == TextDirection.ltr
      ? this['thumb'].left - this['track'].left - 5
      : this['track'].right - this['thumb'].right - 5;
}

/// Drags the thumb by [dx] and lets go.
Future<void> _slide(WidgetTester tester, AuraPartRegistry parts, double dx) async {
  await tester.dragFrom(parts['thumb'].center, Offset(dx, 0));
  await tester.pump();
}

/// Records the haptics fired.
List<String> _haptics(WidgetTester tester) {
  final List<String> fired = <String>[];
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
    MethodCall call,
  ) async {
    if (call.method == 'HapticFeedback.vibrate') fired.add(call.arguments as String);
    return null;
  });
  addTearDown(
    () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null),
  );
  return fired;
}

SemanticsNode _button(WidgetTester tester) =>
    tester.getSemantics(find.bySemanticsLabel('Clock out at 5:02 PM'));

double _labelOpacity(WidgetTester tester) =>
    tester.widget<AnimatedOpacity>(find.byType(AnimatedOpacity)).opacity;

void main() {
  goldens('slide_confirm', () {
    Widget one(AuraSlideConfirmTone tone, {AuraPunchCommitPhase? phase, String? warning, bool off = false}) =>
        _sized(
          AuraSlideConfirm<int>(
            model: _model(tone: tone, phase: phase ?? AuraPunchCommitPhase.ready, warning: warning),
            onConfirm: off ? null : _noop,
          ),
        );
    List<Widget> row(Widget Function(AuraSlideConfirmTone tone) build) => <Widget>[
      for (final AuraSlideConfirmTone tone in AuraSlideConfirmTone.values) build(tone),
    ];
    // Brand on the left, danger on the right: ready, with a warning, focused, sending, done,
    // failed, disabled.
    return sheet(<List<Widget>>[
      row((AuraSlideConfirmTone t) => one(t)),
      row((AuraSlideConfirmTone t) => one(t, warning: 'Your shift starts at 9:00 AM')),
      row((AuraSlideConfirmTone t) => AuraShownState(focused: true, child: one(t))),
      row((AuraSlideConfirmTone t) => one(t, phase: AuraPunchCommitPhase.submitting)),
      row((AuraSlideConfirmTone t) => one(t, phase: AuraPunchCommitPhase.success)),
      row((AuraSlideConfirmTone t) => one(t, phase: AuraPunchCommitPhase.failure)),
      row((AuraSlideConfirmTone t) => one(t, off: true)),
    ]);
  }, size: const Size(712, 900));

  group('dimensions', () {
    testWidgets('track, thumb, glyph, label room and caption gap', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model());
      final Rect track = parts['track'], thumb = parts['thumb'], glyph = parts['glyph'];
      final Rect label = parts['label'], caption = parts['record-caption'];
      expect(track.size, const Size(_width, 60), reason: '60 tall, the full width');
      expect(thumb.size, const Size.square(50));
      expect(thumb.left - track.left, 5, reason: 'inset from the start');
      expect(thumb.top - track.top, 5, reason: 'inset from the top');
      expect(glyph.size, const Size.square(22));
      expect(glyph.center, thumb.center);
      expect(label.left - track.left, 60, reason: 'label room, start');
      expect(track.right - label.right, 60, reason: 'label room, end');
      expect(caption.top - track.bottom, 9);
      expect(caption.center.dx, track.center.dx, reason: 'the caption is centred');
    });

    testWidgets('the warning: padding, icon, gap to the track', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model(warning: 'Your shift starts at 9:00 AM'));
      final Rect warning = parts['warning'], track = parts['track'];
      expect(track.top - warning.bottom, 10);
      expect(warning.width, _width);
      final Rect icon = tester.getRect(
        find.descendant(of: find.byType(AuraSlideConfirm<int>), matching: find.byType(AuraIcon)).first,
      );
      expect(icon.size, const Size.square(20));
      expect(icon.left - warning.left, 12, reason: 'side padding');
      expect(warning.height, 20 + 2 * 9, reason: 'one line: the icon and 9 above and below');
      final Rect text = tester.getRect(find.text('Your shift starts at 9:00 AM'));
      expect(text.left - icon.right, 8);
    });

    testWidgets('processing: the spinner is 20, centred in the thumb at the end', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model(phase: AuraPunchCommitPhase.submitting));
      expect(parts['spinner'].size, const Size.square(20));
      expect(parts['spinner'].center, parts['thumb'].center);
      expect(parts.moved(TextDirection.ltr), _travel, reason: 'built processing, it starts at the end');
      expect(find.text('Clocking out'), findsOneWidget);
    });

    testWidgets('right to left: the thumb starts at the right', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model(), direction: TextDirection.rtl);
      expect(parts['track'].right - parts['thumb'].right, 5);
      expect(parts['thumb'].top - parts['track'].top, 5);
    });

    testWidgets('at 200% text nothing clips or overlaps', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model(warning: 'Your shift starts at 9:00 AM'), textScale: 2);
      expect(tester.takeException(), isNull);
      final Rect track = parts['track'], label = parts['label'], warning = parts['warning'];
      expect(track.height, 60, reason: 'the track keeps its height');
      final RenderParagraph prompt = tester.renderObject(find.text('Slide to clock out'));
      expect(prompt.size.height, lessThanOrEqualTo(track.height));
      expect(prompt.size.width, lessThanOrEqualTo(label.width), reason: 'one line, ellipsised in its room');
      final Rect text = tester.getRect(find.text('Your shift starts at 9:00 AM'));
      expect(
        warning.contains(text.topLeft) && warning.contains(text.bottomRight - const Offset(1, 1)),
        isTrue,
      );
      final RenderParagraph caption = tester.renderObject(find.text('Records 5:02 PM'));
      expect(caption.didExceedMaxLines, isFalse);
      expect(parts['record-caption'].top - track.bottom, 9);
    });
  });

  group('the slide', () {
    testWidgets('dragging moves the thumb one to one and fades the label by 60%', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model());
      final TestGesture gesture = await tester.startGesture(parts['thumb'].center);
      await gesture.moveBy(Offset(_travel * 0.3, 0));
      await tester.pump();
      expect(parts.moved(TextDirection.ltr), closeTo(_travel * 0.3, 0.01));
      expect(_labelOpacity(tester), closeTo(0.5, 0.001));
      await gesture.moveBy(Offset(_travel * 0.3, 0));
      await tester.pump();
      expect(_labelOpacity(tester), 0);
      await gesture.moveBy(const Offset(_width, 0));
      await tester.pump();
      expect(parts.moved(TextDirection.ltr), _travel, reason: 'it stops at the end');
      await gesture.cancel();
      await tester.pumpAndSettle();
    });

    testWidgets('let go before 78%: it snaps back and nothing is confirmed', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      final List<String> haptics = _haptics(tester);
      await _pump(tester, parts, _model(), onConfirm: confirmed.add);
      await _slide(tester, parts, _travel * 0.77);
      expect(parts.moved(TextDirection.ltr), greaterThan(0), reason: 'it eases back');
      await tester.pump(const Duration(milliseconds: 240));
      expect(parts.moved(TextDirection.ltr), 0);
      expect(confirmed, isEmpty);
      expect(haptics, isEmpty);
      expect(_labelOpacity(tester), 1);
    });

    testWidgets('let go at 78% or more: it settles at the end, then confirms once', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      final List<String> haptics = _haptics(tester);
      await _pump(tester, parts, _model(value: 7), onConfirm: confirmed.add);
      await _slide(tester, parts, _travel * 0.79);
      expect(confirmed, isEmpty, reason: 'the callback waits for the snap');
      // The snap is 240 ms; it reports finishing on the frame after.
      await tester.pump(const Duration(milliseconds: 241));
      expect(parts.moved(TextDirection.ltr), _travel);
      expect(confirmed, <int>[7]);
      expect(haptics, <String>['HapticFeedbackType.mediumImpact']);
      expect(_button(tester), isSemantics(hasEnabledState: true, isEnabled: false));

      // Spent: it ignores another drag until the phase or the value moves on.
      await _slide(tester, parts, -_travel);
      await tester.pumpAndSettle();
      expect(parts.moved(TextDirection.ltr), _travel);
      expect(confirmed, <int>[7]);
    });

    testWidgets('right to left: dragging toward the left confirms', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      await _pump(tester, parts, _model(), onConfirm: confirmed.add, direction: TextDirection.rtl);
      await _slide(tester, parts, _travel * 0.5);
      expect(parts.moved(TextDirection.rtl), 0, reason: 'rightward is backward');
      await _slide(tester, parts, -_travel * 0.8);
      await tester.pumpAndSettle();
      expect(parts.moved(TextDirection.rtl), _travel);
      expect(confirmed, <int>[1]);
    });

    testWidgets('the phases: processing, failure, then a fresh ready', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      await _pump(tester, parts, _model(), onConfirm: confirmed.add);
      await _slide(tester, parts, _travel);
      await tester.pumpAndSettle();
      expect(confirmed, <int>[1]);

      await _pump(tester, parts, _model(phase: AuraPunchCommitPhase.submitting), onConfirm: confirmed.add);
      await tester.pump(const Duration(milliseconds: 300));
      expect(parts.rectOf('spinner'), isNotNull);
      expect(find.text('Clocking out'), findsOneWidget);
      expect(_labelOpacity(tester), 1, reason: 'the processing label shows in full');
      expect(parts.moved(TextDirection.ltr), _travel);

      await _pump(tester, parts, _model(phase: AuraPunchCommitPhase.failure), onConfirm: confirmed.add);
      await tester.pumpAndSettle();
      expect(parts.moved(TextDirection.ltr), 0, reason: 'failure sends it home');
      await _slide(tester, parts, _travel);
      await tester.pumpAndSettle();
      expect(parts.moved(TextDirection.ltr), 0, reason: 'and it stays off');
      expect(_button(tester), isSemantics(hasEnabledState: true, isEnabled: false));

      await _pump(tester, parts, _model(), onConfirm: confirmed.add);
      await tester.pumpAndSettle();
      await _slide(tester, parts, _travel);
      await tester.pumpAndSettle();
      expect(confirmed, <int>[1, 1], reason: 'a fresh ready takes another slide');
    });

    testWidgets('success: the check, the confirmation caption, no label', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model());
      await _slide(tester, parts, _travel);
      await tester.pumpAndSettle();
      await _pump(tester, parts, _model(phase: AuraPunchCommitPhase.success));
      await tester.pumpAndSettle();
      expect(find.text('Recorded 5:02 PM'), findsOneWidget);
      expect(find.text('Records 5:02 PM'), findsNothing);
      expect(_labelOpacity(tester), 0);
      expect(parts['glyph'].size, const Size.square(22));
      expect(parts.rectOf('spinner'), isNull);
      expect(parts.moved(TextDirection.ltr), _travel);
    });

    testWidgets('a new value resets a spent control', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      await _pump(tester, parts, _model(), onConfirm: confirmed.add);
      await _slide(tester, parts, _travel);
      await tester.pumpAndSettle();
      await _pump(tester, parts, _model(value: 2), onConfirm: confirmed.add);
      await tester.pumpAndSettle();
      expect(parts.moved(TextDirection.ltr), 0);
      await _slide(tester, parts, _travel);
      await tester.pumpAndSettle();
      expect(confirmed, <int>[1, 2]);
    });

    testWidgets('disabled: no drag, a disabled button', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      await _pump(tester, parts, _model(), onConfirm: null);
      await _slide(tester, parts, _travel);
      await tester.pumpAndSettle();
      expect(parts.moved(TextDirection.ltr), 0);
      expect(
        _button(tester),
        isSemantics(isButton: true, hasEnabledState: true, isEnabled: false, hasTapAction: false),
      );
    });

    testWidgets('a screen reader gets one button whose tap is the whole slide', (WidgetTester tester) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      await _pump(tester, parts, _model(), onConfirm: confirmed.add);
      final SemanticsNode node = _button(tester);
      expect(
        node,
        isSemantics(label: 'Clock out at 5:02 PM', isButton: true, isEnabled: true, hasTapAction: true),
      );
      expect(
        find.bySemanticsLabel('Slide to clock out'),
        findsNothing,
        reason: 'the prompt is not read twice',
      );
      node.owner!.performAction(node.id, SemanticsAction.tap);
      await tester.pumpAndSettle();
      expect(confirmed, <int>[1]);
      expect(parts.moved(TextDirection.ltr), _travel);
      semantics.dispose();
    });

    testWidgets('the keyboard: Enter on the focused control is the whole slide', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      await _pump(tester, parts, _model(), onConfirm: confirmed.add);
      Focus.of(tester.element(find.text('Slide to clock out'))).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(confirmed, <int>[1]);
    });

    testWidgets('reduced motion: it jumps and confirms at once', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      await pumpAura(
        tester,
        AuraPartScope(
          registry: parts,
          child: _sized(AuraSlideConfirm<int>(model: _model(), onConfirm: confirmed.add)),
        ),
        reduceMotion: true,
      );
      await _slide(tester, parts, _travel * 0.5);
      expect(parts.moved(TextDirection.ltr), 0);
      await _slide(tester, parts, _travel * 0.8);
      expect(parts.moved(TextDirection.ltr), _travel);
      expect(confirmed, <int>[1]);
    });
  });

  group('glass', () {
    /// Glass moves on frames: many short ones.
    Future<void> frames(WidgetTester tester) async {
      for (int i = 0; i < 90; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
    }

    testWidgets('it builds in light and dark, the size of the flat control', (WidgetTester tester) async {
      await _pump(tester, _registry(), _model());
      final Size flat = tester.getSize(find.byType(AuraSlideConfirm<int>));
      for (final Brightness brightness in Brightness.values) {
        await pumpGlass(
          tester,
          _sized(
            AuraSlideConfirm<int>(key: ValueKey<Brightness>(brightness), model: _model(), onConfirm: _noop),
          ),
          brightness: brightness,
        );
        await frames(tester);
        expect(tester.takeException(), isNull);
        expect(find.byType(AuraLensField), findsOneWidget);
        expect(tester.getSize(find.byType(AuraSlideConfirm<int>)), flat);
      }
    });

    testWidgets('let go short of 78% and nothing is confirmed; past it, once', (WidgetTester tester) async {
      final AuraPartRegistry parts = _registry();
      final List<int> confirmed = <int>[];
      await pumpGlass(
        tester,
        AuraPartScope(
          registry: parts,
          child: _sized(AuraSlideConfirm<int>(model: _model(), onConfirm: confirmed.add)),
        ),
      );
      await tester.dragFrom(parts['thumb'].center, const Offset(_travel * 0.77, 0));
      await frames(tester);
      expect(confirmed, isEmpty);
      expect(parts.moved(TextDirection.ltr), 0, reason: 'it glides back');
      await tester.dragFrom(parts['thumb'].center, const Offset(_travel * 0.79, 0));
      await frames(tester);
      expect(confirmed, <int>[1]);
      expect(parts.moved(TextDirection.ltr), _travel);
    });

    testWidgets('disabled, it is the flat control', (WidgetTester tester) async {
      await pumpGlass(tester, _sized(AuraSlideConfirm<int>(model: _model(), onConfirm: null)));
      expect(find.byType(AuraLensField), findsNothing);
    });
  });
}
