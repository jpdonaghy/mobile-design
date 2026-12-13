import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  // overlays.md: resolved as `explicit ?? scope ?? true`.
  testWidgets('what the call says, else the scope, else the root', (WidgetTester tester) async {
    late BuildContext bare;
    late BuildContext local;
    await tester.pumpWidget(
      Column(
        children: <Widget>[
          Builder(builder: (BuildContext context) => (bare = context, const SizedBox()).$2),
          AuraOverlayScope.local(
            Builder(builder: (BuildContext context) => (local = context, const SizedBox()).$2),
          ),
        ],
      ),
    );
    expect(AuraOverlayScope.rootNavigator(bare), isTrue);
    expect(AuraOverlayScope.rootOverlay(bare), isTrue);
    expect(AuraOverlayScope.rootNavigator(local), isFalse);
    expect(AuraOverlayScope.rootOverlay(local), isFalse);
    expect(AuraOverlayScope.rootNavigator(local, true), isTrue);
    expect(AuraOverlayScope.rootOverlay(bare, false), isFalse);
  });
}
