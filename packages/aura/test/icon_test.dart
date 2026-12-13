import 'dart:io';

import 'package:aura/src/components/icon/icon_names.g.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

/// The few the size rows repeat, as in the specimen.
const List<AuraIconName> sampler = <AuraIconName>[
  AuraIconName.home,
  AuraIconName.search,
  AuraIconName.bell,
  AuraIconName.calendar,
  AuraIconName.spark,
  AuraIconName.chevron,
];

const List<AuraIconName> pairs = <AuraIconName>[
  AuraIconName.home,
  AuraIconName.chat,
  AuraIconName.bell,
  AuraIconName.me,
  AuraIconName.heart,
  AuraIconName.settings,
];

/// The names the table marks as mirroring, then `northEast`, which never does.
const List<AuraIconName> directional = <AuraIconName>[
  AuraIconName.chevron,
  AuraIconName.chevronLeft,
  AuraIconName.arrowRight,
  AuraIconName.externalLink,
  AuraIconName.send,
  AuraIconName.help,
  AuraIconName.questionMark,
  AuraIconName.eventNote,
  AuraIconName.timesheet,
  AuraIconName.lineChart,
  AuraIconName.lineChartRounded,
  AuraIconName.trendingUp,
  AuraIconName.assignment,
  AuraIconName.dvr,
  AuraIconName.northEast,
];

const double gap = 12;

Widget line(List<Widget> icons) => Row(mainAxisSize: MainAxisSize.min, spacing: gap, children: icons);

/// Every name, 19 to a row (152 = 19 x 8): a missing glyph would show as a box in the golden.
Widget all() => Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.start,
  spacing: gap,
  children: <Widget>[
    for (int start = 0; start < AuraIconName.values.length; start += 19)
      line(<Widget>[for (final name in AuraIconName.values.skip(start).take(19)) AuraIcon(name: name)]),
  ],
);

/// The rows of the foundation's name tables.
int tableRows() {
  final String text = File('../../specs/foundations/iconography.md').readAsStringSync();
  final String names = text.substring(text.indexOf('\n## Glyph names'), text.indexOf('\n## Reaction color'));
  return RegExp(r'^\| `[a-z][A-Za-z0-9]*` \|', multiLine: true).allMatches(names).length;
}

void main() {
  // The test engine registers only the test face; the icon font is in the bundle
  // (`uses-material-design: true`) but has to be loaded by hand.
  setUpAll(
    () => (FontLoader('MaterialIcons')..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'))).load(),
  );

  goldens(
    'icon',
    () => sheet(<List<Widget>>[
      for (final double size in <double>[22, 24, 20, 16, 14])
        <Widget>[
          line(<Widget>[for (final name in sampler) AuraIcon(name: name, size: size)]),
        ],
      <Widget>[
        for (final name in pairs) line(<Widget>[AuraIcon(name: name), AuraIcon(name: name, filled: true)]),
      ],
      <Widget>[
        line(<Widget>[for (final name in directional) AuraIcon(name: name)]),
      ],
      <Widget>[
        Directionality(
          textDirection: TextDirection.rtl,
          child: line(<Widget>[for (final name in directional) AuraIcon(name: name)]),
        ),
      ],
      <Widget>[all()],
    ], gap: 16),
    size: const Size(704, 640),
  );

  testWidgets('the box is size x size, whatever the glyph and the text scale', (WidgetTester tester) async {
    for (final double? size in <double?>[null, 14, 16, 20, 24]) {
      for (final name in <AuraIconName>[AuraIconName.home, AuraIconName.folderOpen, AuraIconName.northEast]) {
        await pumpAura(
          tester,
          size == null ? AuraIcon(name: name) : AuraIcon(name: name, size: size),
          textScale: 2,
        );
        expect(tester.getSize(find.byType(AuraIcon)), Size.square(size ?? 22), reason: '$name at $size');
      }
    }
  });

  test('every name has a glyph, one name per row of the foundation tables', () {
    expect(auraIconGlyphs.keys.toSet(), AuraIconName.values.toSet());
    expect(AuraIconName.values.length, tableRows());
  });
}
