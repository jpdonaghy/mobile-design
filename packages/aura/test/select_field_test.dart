
import 'support/aura_tester.dart';

const List<AuraSelectOption<String>> _options = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'vacation', label: 'Vacation'),
  AuraSelectOption<String>(value: 'sick', label: 'Sick leave'),
  AuraSelectOption<String>(value: 'long', label: 'Parental leave for a child born or adopted this year'),
];

Widget _field(
  String label, {
  AuraSelectOption<String>? chosen,
  String? required,
  String? help,
  String? error,
  bool disabled = false,
  bool loading = false,
  bool? expanded,
}) => SizedBox(
  width: 300,
  child: AuraField(
    label: label,
    requiredLabel: required,
    helpText: help,
    errorText: error,
    enabled: !disabled && !loading,
    collapseEmptyFoot: help == null && error == null,
    child: AuraSelectField<String>(
      placeholder: 'Choose a policy',
      selectedOption: chosen,
      onPressed: disabled ? null : noop,
      loading: loading,
      loadingLabel: 'Loading policies',
      expanded: expanded,
    ),
  ),
);

const List<String> _days = <String>[
  'Monday',
  'Wednesday',
  'Friday',
  'Saturday',
  'Sunday',
  'Tuesday',
  'Thursday',
  'Weekend shifts',
  'Night cover',
  'Holiday cover',
  'Training',
  'Remote',
];

Widget _multi(int picks, {bool disabled = false, bool loading = false, double width = 300}) => SizedBox(
  width: width,
  child: AuraField(
    label: 'Days off',
    enabled: !disabled && !loading,
    collapseEmptyFoot: true,
    child: AuraSelectField<String>.multi(
      placeholder: 'None selected',
      selectedLabels: _days.take(picks).toList(),
      moreLabelBuilder: (int more) => '+$more',
      countSemanticLabelBuilder: (int count) => '$count selected',
      onPressed: disabled ? null : noop,
      loading: loading,
      loadingLabel: 'Loading days',
    ),
  ),
);

void main() {
  goldens(
    'select-field',
    () => sheet(<List<Widget>>[
      <Widget>[
        _field('Policy', chosen: _options[1]),
        _field('Policy', required: 'Required', help: 'Your manager sees this.'),
      ],
      <Widget>[
        _field('Policy', required: 'Required', error: 'Choose a policy to continue.'),
        _field('Policy', chosen: _options[2]),
      ],
      <Widget>[_field('Policy', chosen: _options[1], disabled: true), _field('Policy', loading: true)],
      <Widget>[_field('Policy', chosen: _options[1], expanded: true), _multi(2)],
      <Widget>[_multi(0), _multi(2)],
      <Widget>[_multi(3), _multi(12, width: 200)],
      <Widget>[_multi(3, disabled: true), _multi(3, loading: true)],
    ]),
    size: const Size(720, 960),
  );

  for (final AuraDensity density in AuraDensity.values) {
    testWidgets('${density.name}: row 48, arrow 20, gap 8, side padding 16', (WidgetTester tester) async {
      final AuraPartRegistry parts = AuraPartRegistry();
      addTearDown(parts.dispose);
      await pumpAura(
        tester,
        AuraPartScope(
          registry: parts,
          child: _field('Policy', chosen: _options[0]),
        ),
        density: density,
      );
      final Rect row = parts.rectOf('hit-area')!, value = parts.rectOf('value-text')!;
      final Rect arrow = parts.rectOf('chevron')!, box = parts.rectOf('enclosure')!;
      expect(row.height, 48, reason: 'standardTapTarget');
      expect(arrow.width, 20);
      expect(arrow.left - value.right, 8);
      expect(row.left - box.left, 16);
      expect(row.width, box.width - 32, reason: 'the row fills the box');
    });
  }

  testWidgets('multi: 8 either side of the count, one line', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(tester, AuraPartScope(registry: parts, child: _multi(12, width: 200)));
    final Rect text = parts.rectOf('value-text')!, count = parts.rectOf('count')!;
    final Rect arrow = parts.rectOf('chevron')!, row = parts.rectOf('hit-area')!;
    expect(count.left - text.right, 8);
    expect(arrow.left - count.right, 8);
    expect(count.height, 22);
    expect((count.center.dy - row.center.dy).abs(), lessThan(1));
    expect(tester.widget<Text>(find.text('Monday, Wednesday, +10')).maxLines, 1);
    expect(tester.getSize(find.text('Monday, Wednesday, +10')).height, lessThanOrEqualTo(24));
    expect(find.text('12'), findsOneWidget);
  });

  testWidgets('multi: no count while nothing is picked', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(tester, AuraPartScope(registry: parts, child: _multi(0)));
    expect(parts.rectOf('count'), isNull);
    expect(find.text('None selected'), findsOneWidget);
  });

  for (final (int, String) c in <(int, String)>[
    (1, 'Monday'),
    (2, 'Monday, Wednesday'),
    (3, 'Monday, Wednesday, +1'),
    (12, 'Monday, Wednesday, +10'),
  ]) {
    testWidgets('multi: ${c.$1} picks read "${c.$2}", spoken with the count', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(tester, _multi(c.$1));
      expect(find.text(c.$2), findsOneWidget);
      expect(find.text('${c.$1}'), findsOneWidget);
      expect(
        tester.getSemantics(find.byType(AuraSelectField<String>)),
        matchesSemantics(
          label: 'Days off',
          value: '${c.$1} selected, ${c.$2}',
          isButton: true,
          isEnabled: true,
          hasEnabledState: true,
          hasTapAction: true,
          hasFocusAction: true,
          isFocusable: true,
        ),
      );
      handle.dispose();
    });
  }

  testWidgets('expanded: the up chevron sits in the down chevron\'s box', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(
      tester,
      AuraPartScope(
        registry: parts,
        child: _field('Policy', chosen: _options[0]),
      ),
    );
    final Rect down = parts.rectOf('chevron')!;
    expect(tester.widget<AuraIcon>(find.byType(AuraIcon)).name, AuraIconName.chevronDown);
    await pumpAura(
      tester,
      AuraPartScope(
        registry: parts,
        child: _field('Policy', chosen: _options[0], expanded: true),
      ),
    );
    expect(tester.widget<AuraIcon>(find.byType(AuraIcon)).name, AuraIconName.chevronUp);
    expect(parts.rectOf('chevron'), down);
  });

  for (final bool? open in <bool?>[true, false, null]) {
    testWidgets('expanded $open: spoken only when set', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(tester, _field('Policy', chosen: _options[0], expanded: open));
      expect(
        tester.getSemantics(find.byType(AuraSelectField<String>)),
        matchesSemantics(
          label: 'Policy',
          value: 'Vacation',
          isButton: true,
          isEnabled: true,
          hasEnabledState: true,
          hasTapAction: true,
          hasFocusAction: true,
          isFocusable: true,
          hasExpandedState: open != null,
          isExpanded: open ?? false,
        ),
      );
      handle.dispose();
    });
  }
}
