import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The list people pick one from: plain, with facts on each row, in sections, and in a sheet with
/// a search box, with nothing found, and with a button that saves the pick. A live one opens the
/// real sheet from a page. The lists keep their own pick, so a tap or an arrow key moves it.
/// `disabled` shows a list that takes no pick; the gallery holds the other states on the row
/// Tab reaches first. In a scene's overlay it stands as the sheet it fills, open on its scrim, with
/// the list of its variant in it; the live one rests with the rich list there.
final Specimen specimen = Specimen(
  id: 'select-panel',
  variants: const <String>['plain', 'rich', 'sections', 'search', 'no-results', 'apply', 'live'],
  captions: const <String, String>{
    'plain': 'Pick one from a short list.',
    'rich': 'A fact that helps the choice sits on each row.',
    'sections': 'Headings group the options.',
    'search': 'Above ten options a search box narrows the list.',
    'no-results': 'What shows when nothing matches.',
    'apply': 'Pick, then save with the button.',
    'live': 'Open it and pick.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'scrim', label: 'Scrim'),
    (id: 'surface', label: 'Sheet'),
    (id: 'grabber', label: 'Grabber'),
    (id: 'title', label: 'Title'),
    (id: 'subtitle', label: 'Subtitle'),
    (id: 'close', label: 'Close'),
    (id: 'search-field', label: 'Search'),
    (id: 'section-header', label: 'Heading'),
    (id: 'option-row', label: 'Row'),
    (id: 'fill', label: 'Fill'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'text-column', label: 'Text'),
    (id: 'label', label: 'Label'),
    (id: 'description', label: 'Description'),
    (id: 'supporting-line', label: 'Extra line'),
    (id: 'trailing-column', label: 'End column'),
    (id: 'trailing', label: 'Value'),
    (id: 'trailing-label', label: 'Value note'),
    (id: 'check', label: 'Check'),
    (id: 'empty-results-message', label: 'No results'),
    (id: 'status-line', label: 'Message'),
    (id: 'primary', label: 'Save button'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'row-height',
      label: 'Row height',
      part: 'option-row',
      token: 'spacing.rowH',
      // Where the first row holds a label alone.
      variants: <String>['plain', 'sections', 'apply'],
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Row inset',
      part: 'fill',
      within: 'option-row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen - spacing.s1',
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Padding',
      part: 'text-column',
      within: 'option-row',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
      // Where the first row has a second line.
      variants: <String>['rich'],
    ),
    const SpecimenMeasure.gap(
      id: 'line-gap',
      label: 'Line gap',
      from: 'label',
      to: 'description',
      axis: Axis.vertical,
      token: 'spacing.listRowLineGap',
      variants: <String>['rich'],
    ),
    const SpecimenMeasure.width(id: 'check-size', label: 'Check', part: 'check', token: 'spacing.s5'),
    const SpecimenMeasure.gap(
      id: 'end-gap',
      label: 'Gap',
      from: 'text-column',
      to: 'trailing-column',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.gap(
      id: 'heading-gap',
      label: 'Under heading',
      from: 'section-header',
      to: 'option-row',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.gap(
      id: 'search-gap',
      label: 'Under search',
      from: 'search-field',
      to: 'option-row',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'message-gap',
      label: 'Over button',
      from: 'status-line',
      to: 'primary',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => args.slot == Scene.overlay
      ? _Open(key: ValueKey<String>(args.variant), variant: args.variant)
      : _alone(args),
);

Widget _alone(SpecimenArgs args) => switch (args.variant) {
  'search' || 'no-results' || 'apply' => _Screen(
      key: ValueKey<String>(args.variant),
      page: _InPlace(variant: args.variant),
    ),
    'live' => const _Screen(page: _Request(), scrim: false),
    _ => SizedBox(
      width: 360,
      child: _Demo(variant: args.variant, disabled: args.state == 'disabled'),
    ),
};

// ---------------------------------------------------------------------------------------------
// Options

const List<AuraSelectOption<String>> _plain = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'vacation', label: 'Vacation'),
  AuraSelectOption<String>(value: 'sick', label: 'Sick leave'),
  AuraSelectOption<String>(value: 'personal', label: 'Personal day'),
  AuraSelectOption<String>(value: 'bereavement', label: 'Bereavement'),
  AuraSelectOption<String>(value: 'jury', label: 'Jury duty'),
];

const List<AuraSelectOption<String>> _rich = <AuraSelectOption<String>>[
  AuraSelectOption<String>(
    value: 'vacation',
    label: 'Vacation',
    description: 'Paid time away from work.',
    trailing: '16 hours',
    trailingLabel: 'Available',
  ),
  AuraSelectOption<String>(
    value: 'sick',
    label: 'Sick leave',
    description: 'When you or your family are unwell.',
    trailing: '40 hours',
    trailingLabel: 'Available',
  ),
  AuraSelectOption<String>(
    value: 'personal',
    label: 'Personal day',
    description: 'Use it for anything.',
    supportingLines: <String>['Ask a week ahead.'],
    trailing: '1 day',
    trailingLabel: 'Left',
  ),
  AuraSelectOption<String>(value: 'unpaid', label: 'Unpaid leave', description: 'Your manager approves it first.'),
];

const List<AuraSelectOption<String>> _sections = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'tills', label: 'Front tills', sectionLabel: 'Available'),
  AuraSelectOption<String>(value: 'stock', label: 'Stock room', sectionLabel: 'Available'),
  AuraSelectOption<String>(value: 'desk', label: 'Customer desk', sectionLabel: 'Available'),
  AuraSelectOption<String>(
    value: 'bakery',
    label: 'Bakery',
    description: 'Full until Friday.',
    sectionLabel: 'Other',
    enabled: false,
  ),
  AuraSelectOption<String>(
    value: 'garden',
    label: 'Garden centre',
    description: 'Closed for the winter.',
    sectionLabel: 'Other',
    enabled: false,
  ),
];

const List<(String, String)> _cities = <(String, String)>[
  ('Amsterdam', 'Netherlands'),
  ('Athens', 'Greece'),
  ('Berlin', 'Germany'),
  ('Brussels', 'Belgium'),
  ('Copenhagen', 'Denmark'),
  ('Dublin', 'Ireland'),
  ('Helsinki', 'Finland'),
  ('Lisbon', 'Portugal'),
  ('Madrid', 'Spain'),
  ('Oslo', 'Norway'),
  ('Paris', 'France'),
  ('Porto', 'Portugal'),
  ('Prague', 'Czechia'),
  ('Rome', 'Italy'),
  ('Stockholm', 'Sweden'),
  ('Vienna', 'Austria'),
  ('Warsaw', 'Poland'),
  ('Zurich', 'Switzerland'),
];

final List<AuraSelectOption<String>> _places = <AuraSelectOption<String>>[
  for (final (String city, String country) in _cities)
    AuraSelectOption<String>(value: city, label: city, description: country),
];

const AuraSelectSearchCopy _search = AuraSelectSearchCopy(
  placeholder: 'Search places',
  semanticLabel: 'Search places',
  clearSemanticLabel: 'Clear search',
  emptyResultsLabel: 'No places match your search.',
);

const List<AuraSelectOption<String>> _teams = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'front', label: 'Front of house'),
  AuraSelectOption<String>(value: 'kitchen', label: 'Kitchen'),
  AuraSelectOption<String>(value: 'deliveries', label: 'Deliveries'),
  AuraSelectOption<String>(value: 'office', label: 'Office'),
];

// ---------------------------------------------------------------------------------------------
// The panel on its own, keeping its own pick.

class _Demo extends StatefulWidget {
  const _Demo({required this.variant, required this.disabled});

  final String variant;
  final bool disabled;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late String _value = _first(widget.variant);

  static String _first(String variant) => switch (variant) {
    'rich' => 'vacation',
    'sections' => 'tills',
    _ => 'sick',
  };

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _value = _first(widget.variant);
  }

  @override
  Widget build(BuildContext context) => AuraSelectPanel<String>(
    options: switch (widget.variant) {
      'rich' => _rich,
      'sections' => _sections,
      _ => _plain,
    },
    value: _value,
    semanticLabel: 'Time off policy',
    onChanged: widget.disabled ? null : (String v) => setState(() => _value = v),
  );
}

// ---------------------------------------------------------------------------------------------
// A box that stands for the screen: paper, a navigator (so a toast has somewhere to go), and
// what the page holds.

class _Screen extends StatelessWidget {
  const _Screen({super.key, required this.page, this.scrim = true});

  final Widget page;

  /// Draws the scrim behind a sheet drawn in place; a live page opens its own.
  final bool scrim;

  @override
  Widget build(BuildContext context) => PhoneScreen(
    child: LocalOverlay(
      page: (BuildContext context) => !scrim
          ? page
          : Stack(fit: StackFit.expand, children: <Widget>[const Scrim(AuraSheet.scrimOf), page]),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// The sheet drawn in place: the layer the sheet stack opens, as its first layer. A pick builds it
// again from the new value, so the list keeps working in place.

class _InPlace extends StatefulWidget {
  const _InPlace({required this.variant});

  final String variant;

  @override
  State<_InPlace> createState() => _InPlaceState();
}

class _InPlaceState extends State<_InPlace> {
  late String? _value = switch (widget.variant) {
    'apply' => null,
    'plain' => 'sick',
    'rich' || 'live' => 'vacation',
    'sections' => 'tills',
    _ => 'Lisbon',
  };
  late AuraSheetLayer _layer = _build();

  bool get _apply => widget.variant == 'apply';

  @override
  void initState() {
    super.initState();
    if (widget.variant == 'no-results') {
      // Types a search that finds nothing, once the list is up.
      WidgetsBinding.instance.addPostFrameCallback((Duration _) {
        if (!mounted) return;
        void find(Element e) {
          final Widget w = e.widget;
          if (w is EditableText) {
            w.controller.text = 'Tokyo';
          } else {
            e.visitChildElements(find);
          }
        }

        context.visitChildElements(find);
      });
    }
  }

  @override
  void dispose() {
    _layer.onDispose?.call();
    super.dispose();
  }

  bool get _searching => widget.variant == 'search' || widget.variant == 'no-results';

  AuraSheetLayer _build() => auraSelectLayer<String>(
    title: switch (widget.variant) {
      'apply' => 'Choose a team',
      'plain' || 'rich' || 'live' => 'Time off policy',
      'sections' => 'Choose an area',
      _ => 'Choose a place',
    },
    subtitle: switch (widget.variant) {
      'apply' => 'You can change it later',
      'plain' || 'rich' || 'sections' || 'live' => null,
      _ => 'Where you work',
    },
    closeSemanticLabel: 'Close',
    options: switch (widget.variant) {
      'apply' => _teams,
      'plain' => _plain,
      'rich' || 'live' => _rich,
      'sections' => _sections,
      _ => _places,
    },
    commitMode: _apply ? AuraSelectCommitMode.explicit : AuraSelectCommitMode.immediate,
    initialValue: _value,
    applyLabel: _apply ? 'Save team' : null,
    requiredSelectionMessage: _apply ? 'Choose a team to continue.' : null,
    search: _searching ? _search : null,
    onCommit: _commit,
  )(noop);

  void _commit(String value) {
    final AuraSheetLayer old = _layer;
    setState(() {
      _value = value;
      _layer = _build();
    });
    WidgetsBinding.instance.addPostFrameCallback((Duration _) => old.onDispose?.call());
  }

  @override
  Widget build(BuildContext context) =>
      AuraSheetStack<void>(primaryBuilder: (BuildContext context, void Function([void]) dismiss) => _layer);
}

/// In a scene's overlay: the scrim a sheet brings, and the sheet with the list in it, at rest.
class _Open extends StatelessWidget {
  const _Open({super.key, required this.variant});

  final String variant;

  @override
  Widget build(BuildContext context) => AuraOverlayScope.local(
    Stack(
      fit: StackFit.expand,
      children: <Widget>[
        const Scrim(AuraSheet.scrimOf),
        _InPlace(variant: variant),
      ],
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Live: a request with two choices; each opens its list in a sheet over the page.

class _Request extends StatefulWidget {
  const _Request();

  @override
  State<_Request> createState() => _RequestState();
}

class _RequestState extends State<_Request> {
  String _policy = 'vacation';
  String? _place;

  @override
  void initState() {
    super.initState();
    // The first list opens as the view does; its sheet rises over the page.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) _choosePolicy();
    });
  }

  Future<void> _choosePolicy() async {
    final String? picked = await showAuraSelect<String>(
      context,
      title: 'Time off policy',
      barrierLabel: 'Close policies',
      closeSemanticLabel: 'Close',
      options: _rich,
      commitMode: AuraSelectCommitMode.immediate,
      initialValue: _policy,
    );
    if (picked != null && mounted) setState(() => _policy = picked);
  }

  Future<void> _choosePlace() async {
    final String? picked = await showAuraSelect<String>(
      context,
      title: 'Choose a place',
      subtitle: 'Where you work',
      barrierLabel: 'Close places',
      closeSemanticLabel: 'Close',
      options: _places,
      commitMode: AuraSelectCommitMode.explicit,
      initialValue: _place,
      applyLabel: 'Use this place',
      requiredSelectionMessage: 'Choose a place first.',
      search: _search,
    );
    if (picked != null && mounted) setState(() => _place = picked);
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final String policy = _rich.firstWhere((AuraSelectOption<String> o) => o.value == _policy).label;
    return ColoredBox(
      color: aura.colors.surfaces.paper,
      child: ListView(
        padding: EdgeInsets.symmetric(vertical: spacing.s3),
        children: <Widget>[
          Padding(
            padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s3, spacing.padScreen, spacing.s4),
            child: Text('New request', style: aura.typography.headlineSmall(color: aura.colors.ink.primary)),
          ),
          AuraDefinitionRow(term: 'Policy', value: policy, onTap: _choosePolicy),
          AuraDefinitionRow(term: 'Place', value: _place ?? 'Choose one', onTap: _choosePlace, last: true),
        ],
      ),
    );
  }
}
