import 'dart:convert';

import 'package:aura/aura.dart';
import 'package:aura_gallery/src/playground_preview.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('only the mounted, enabled row and its follow-up can run, with fresh handles after reset', (
    tester,
  ) async {
    final bridge = PlaygroundActions();
    final visits = <Map<String, dynamic>>[];
    List<dynamic> actions() => visits.last['actions'];
    var run = 0, revision = 0;
    String? picked;
    late StateSetter refresh;
    await tester.pumpWidget(
      _host(
        StatefulBuilder(
          builder: (context, update) {
            refresh = update;
            bridge.observe(
              context,
              run: run,
              revision: revision,
              person: 'reviewer',
              page: 'board',
              publish: (value) => visits.add(jsonDecode(value)),
            );
            return Column(
              children: [
                for (final row in ['first', 'second', 'disabled', 'covered', 'loading'])
                  IgnorePointer(
                    ignoring: row == 'covered',
                    child: PreviewActionLayer(
                      id: row == picked ? 'finish' : 'start',
                      row: row,
                      child: AuraButton(
                        label: row == picked ? 'Finish' : 'Start',
                        loading: row == 'loading',
                        onPressed: row == 'disabled' ? null : () => update(() => picked = row),
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
    await tester.pump();
    expect(actions().map((a) => a['row']), ['first', 'second']);
    final second = actions().last['token'];
    expect(bridge.invoke('start'), isFalse);
    expect(bridge.invoke(second), isTrue);
    expect(bridge.invoke(second), isFalse);
    await tester.pump();
    expect(picked, 'second');
    expect(actions().map((a) => a['label']), ['Start', 'Finish']);
    expect(bridge.invoke(second), isFalse);
    final beforeWrite = actions().last['token'];
    refresh(() => revision++);
    await tester.pump();
    expect(actions().map((a) => a['label']), ['Start', 'Finish']);
    expect(bridge.invoke(beforeWrite), isFalse);
    final finish = actions().last['token'];
    refresh(() => run++);
    await tester.pump();
    expect(visits.last['run'], 1);
    expect(bridge.invoke(finish), isFalse);
    final current = actions().last['token'];
    bridge.reset();
    expect(bridge.invoke(current), isFalse);
  });

  testWidgets('a real confirmation route suspends the underlying controls and takes the normal result path', (
    tester,
  ) async {
    final bridge = PlaygroundActions();
    late Map<String, dynamic> visit;
    String token(String id) => (visit['actions'] as List).singleWhere((a) => a['id'] == id)['token'];
    bool? confirmed;
    await tester.pumpWidget(
      _host(
        Builder(
          builder: (context) {
            bridge.observe(
              context,
              run: 1,
              person: null,
              page: 'offer',
              publish: (value) => visit = jsonDecode(value),
            );
            return Center(
              child: PreviewActionLayer(
                id: 'approve',
                child: AuraTextButton(
                  label: 'Approve',
                  onPressed: () async {
                    confirmed = await showAuraConfirmDialog(
                      context,
                      title: 'Approve now?',
                      confirmLabel: 'Approve',
                      cancelLabel: 'Go back',
                    );
                  },
                ),
              ),
            );
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    final first = token('approve');
    expect(bridge.invoke(first), isTrue);
    await tester.pumpAndSettle();
    expect(visit['dialog'], 'Approve now?');
    expect(bridge.invoke(first), isFalse);
    final answer = token('@confirm');
    expect(bridge.invoke(token('@cancel')), isTrue);
    await tester.pumpAndSettle();
    expect(confirmed, false);
    expect(bridge.invoke(answer), isFalse);
    expect(bridge.invoke(token('approve')), isTrue);
    await tester.pumpAndSettle();
    expect(bridge.invoke(answer), isFalse);
    expect(bridge.invoke(token('@confirm')), isTrue);
    await tester.pumpAndSettle();
    expect(confirmed, true);
  });
}

Widget _host(Widget child) => WidgetsApp(
  color: const Color(0xFFFFFFFF),
  onGenerateRoute: (_) => PageRouteBuilder<void>(
    pageBuilder: (context, animation, secondary) => AuraTheme(data: AuraThemeData.compose(), child: child),
  ),
);
