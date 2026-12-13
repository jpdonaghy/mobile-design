import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The small list that drops under a select field in a sheet. Four variants draw it open in
/// place, so it shows without a tap: a tap on a value picks it and closes the menu, a tap on the
/// field opens it again. `live` is the real thing: a tap opens the menu, a pick lands in the
/// field, and the field's arrow points up while it is open.
final Specimen specimen = Specimen(
  id: 'select-menu',
  variants: const <String>['open', 'live', 'above', 'eight', 'disabled-value'],
  captions: const <String, String>{
    'open': 'Drops under the field, as wide as its box.',
    'live': 'Tap the field and pick a value.',
    'above': 'Opens above the field when there is no room below.',
    'eight': 'Holds up to eight values with no scrolling.',
    'disabled-value': 'A value that cannot be picked right now.',
  },
  // Back to front: the field the menu hangs from, then the menu's own pieces.
  parts: const <SpecimenPart>[
    (id: 'field', label: 'Field'),
    (id: 'catcher', label: 'Catcher'),
    (id: 'panel', label: 'Panel'),
    (id: 'row', label: 'Row'),
    (id: 'fill', label: 'Fill'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'label', label: 'Label'),
    (id: 'check', label: 'Check'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.width(id: 'width', label: 'Width', part: 'panel'),
    const SpecimenMeasure.gap(
      id: 'drop',
      label: 'Gap',
      from: 'field',
      to: 'panel',
      axis: Axis.vertical,
      // Under the field's box, or over its label.
      variants: _held,
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Padding',
      part: 'row',
      within: 'panel',
      edge: MeasureEdge.top,
    ),
    const SpecimenMeasure.inset(
      id: 'fill-inset',
      label: 'Fill inset',
      part: 'fill',
      within: 'panel',
      edge: MeasureEdge.start,
      token: 'spacing.s3',
      // The chosen row is the first one only where the menu is drawn in place.
      variants: _held,
    ),
    const SpecimenMeasure.height(id: 'row-height', label: 'Row height', part: 'row', token: 'spacing.rowH'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.s4',
    ),
    const SpecimenMeasure.inset(
      id: 'end-padding',
      label: 'Side padding',
      part: 'check',
      within: 'row',
      edge: MeasureEdge.end,
      token: 'spacing.s4',
    ),
    const SpecimenMeasure.gap(
      id: 'check-gap',
      label: 'Gap',
      from: 'label',
      to: 'check',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      // The first row is the chosen one only where the menu is drawn in place.
      variants: _held,
    ),
    const SpecimenMeasure.width(id: 'check-size', label: 'Check', part: 'check', token: 'spacing.s5'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'panel',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => math.min(theme.radii.md, _mostCorner),
      token: 'radius.md',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => args.variant == 'live'
      ? const _Live(key: ValueKey<String>('live'))
      : _Held(key: ValueKey<String>(args.variant), variant: args.variant),
);

const List<String> _held = <String>['open', 'above', 'eight', 'disabled-value'];

/// A list's corner stops at the soft scale's (select-menu.md, Sizes / Dimensions: Panel).
const double _mostCorner = 14;

/// The width the field is shown at, as a field in a sheet on a phone.
const double _width = 320;

/// The live box: the field at the top, with room under it for its menu of four rows at every
/// density (the field, 6, and four rows of `rowH` with 6 above and below: 352 when spacious).
const double _liveHeight = 360;

enum _Sort { soonest, latest, mostHours, fewestHours, nameUp, nameDown, newest, oldest, nearest }

const List<AuraSelectOption<_Sort>> _four = <AuraSelectOption<_Sort>>[
  AuraSelectOption<_Sort>(value: _Sort.soonest, label: 'Soonest first'),
  AuraSelectOption<_Sort>(value: _Sort.latest, label: 'Latest first'),
  AuraSelectOption<_Sort>(value: _Sort.mostHours, label: 'Most hours'),
  AuraSelectOption<_Sort>(value: _Sort.fewestHours, label: 'Fewest hours'),
];

const List<AuraSelectOption<_Sort>> _eight = <AuraSelectOption<_Sort>>[
  ..._four,
  AuraSelectOption<_Sort>(value: _Sort.nameUp, label: 'Name A to Z'),
  AuraSelectOption<_Sort>(value: _Sort.nameDown, label: 'Name Z to A'),
  AuraSelectOption<_Sort>(value: _Sort.newest, label: 'Newest request'),
  AuraSelectOption<_Sort>(value: _Sort.oldest, label: 'Oldest request'),
];

const List<AuraSelectOption<_Sort>> _oneUnavailable = <AuraSelectOption<_Sort>>[
  AuraSelectOption<_Sort>(value: _Sort.soonest, label: 'Soonest first'),
  AuraSelectOption<_Sort>(value: _Sort.latest, label: 'Latest first'),
  AuraSelectOption<_Sort>(value: _Sort.nearest, label: 'Nearest first', enabled: false),
  AuraSelectOption<_Sort>(value: _Sort.mostHours, label: 'Most hours'),
];

/// The Field the menu hangs from: "Sort by", with the chosen order. [onPressed] gets the select
/// field's context, inside the Field, which the menu hangs from.
Widget _field({
  required List<AuraSelectOption<_Sort>> options,
  required _Sort sort,
  required bool open,
  required ValueSetter<BuildContext> onPressed,
}) => AuraField(
  label: 'Sort by',
  collapseEmptyFoot: true,
  child: Builder(
    builder: (BuildContext context) => AuraSelectField<_Sort>(
      placeholder: 'Choose an order',
      selectedOption: options.firstWhere((AuraSelectOption<_Sort> o) => o.value == sort),
      expanded: open,
      onPressed: () => onPressed(context),
    ),
  ),
);

/// The menu drawn open in place. A pick closes it; a tap on the field opens it again.
class _Held extends StatefulWidget {
  const _Held({super.key, required this.variant});

  final String variant;

  @override
  State<_Held> createState() => _HeldState();
}

class _HeldState extends State<_Held> {
  _Sort _sort = _Sort.soonest;
  bool _open = true;

  List<AuraSelectOption<_Sort>> get _options => switch (widget.variant) {
    'eight' => _eight,
    'disabled-value' => _oneUnavailable,
    _ => _four,
  };

  @override
  Widget build(BuildContext context) => SizedBox(
    width: _width,
    child: AuraSelectMenuInPlace<_Sort>(
      field: _field(
        options: _options,
        sort: _sort,
        open: _open,
        onPressed: (BuildContext _) => setState(() => _open = true),
      ),
      options: _options,
      value: _sort,
      semanticLabel: 'Sort by',
      open: _open,
      above: widget.variant == 'above',
      onClosed: (_Sort? picked) => setState(() {
        _open = false;
        _sort = picked ?? _sort;
      }),
    ),
  );
}

/// The field with a navigator of its own, so the real menu opens inside the specimen.
class _Live extends StatelessWidget {
  const _Live({super.key});

  @override
  Widget build(BuildContext context) => SizedBox(
    width: _width,
    height: _liveHeight,
    child: LocalOverlay(
      page: (BuildContext context) =>
          const Align(alignment: AlignmentDirectional.topStart, child: _LiveField()),
    ),
  );
}

class _LiveField extends StatefulWidget {
  const _LiveField();

  @override
  State<_LiveField> createState() => _LiveFieldState();
}

class _LiveFieldState extends State<_LiveField> {
  _Sort _sort = _Sort.soonest;
  bool _open = false;

  Future<void> _choose(BuildContext field) async {
    setState(() => _open = true);
    final _Sort? picked = await showAuraSelectMenu<_Sort>(
      context: field,
      options: _four,
      value: _sort,
      semanticLabel: 'Sort by',
    );
    if (!mounted) return;
    setState(() {
      _open = false;
      _sort = picked ?? _sort;
    });
  }

  // The field keeps its own parts to itself: the menu's are named in the route.
  @override
  Widget build(BuildContext context) => AuraPart(
    id: 'field',
    child: _field(options: _four, sort: _sort, open: _open, onPressed: _choose),
  );
}
