import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// How a page tells a section header where it sits. Each variant is a short page column whose
/// headings take their air from the scope: after other content, over rows or a card, under a
/// section line, right after another heading, at the top of a group.
///
/// The headings, groups, rows and cards are the real components. Only the page column is a small
/// stand-in: the stacker the screen runs, without its scrolling, so a variant stays one short box.
final Specimen specimen = Specimen(
  id: 'section-header-scope',
  variants: const <String>[
    'after-content',
    'over-a-card',
    'new-topic',
    'section-line',
    'heading-after-heading',
    'top-of-a-group',
  ],
  captions: const <String, String>{
    'after-content': 'After other content, a heading adds only the air it is missing.',
    'over-a-card': 'A card sits as close to its heading as rows do.',
    'new-topic': 'A main heading opens a new topic with more air above.',
    'section-line': 'Under a section line, the line already gives the air.',
    'heading-after-heading': 'A heading right under another adds no air above it.',
    'top-of-a-group': 'A heading at the top of a group gets the same air.',
  },
  // Back to front, top to bottom of the page.
  parts: const <SpecimenPart>[
    (id: 'above', label: 'Content above'),
    (id: 'rule', label: 'Section line'),
    (id: 'outer-spacing', label: 'Air round header'),
    (id: 'row', label: 'Header'),
    (id: 'label', label: 'Label'),
    (id: 'below', label: 'Content below'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.gap(
      id: 'air-above',
      label: 'Air above',
      from: 'above',
      to: 'row',
      axis: Axis.vertical,
      token: 'grouped',
      variants: <String>['after-content', 'top-of-a-group'],
    ),
    SpecimenMeasure.gap(
      id: 'air-above-topic',
      label: 'Air above',
      from: 'above',
      to: 'row',
      axis: Axis.vertical,
      token: 'sectioned',
      variants: <String>['new-topic'],
    ),
    // The first heading owns the air between the two: its row's distance to the bottom of its box.
    SpecimenMeasure.inset(
      id: 'air-above-heading',
      label: 'Air above',
      part: 'row',
      within: 'outer-spacing',
      edge: MeasureEdge.bottom,
      token: 'related',
      variants: <String>['heading-after-heading'],
    ),
    SpecimenMeasure.gap(
      id: 'above-the-line',
      label: 'Above the line',
      from: 'above',
      to: 'rule',
      axis: Axis.vertical,
      variants: <String>['section-line'],
    ),
    SpecimenMeasure.gap(
      id: 'under-the-line',
      label: 'Under the line',
      from: 'rule',
      to: 'row',
      axis: Axis.vertical,
      token: 'related',
      variants: <String>['section-line'],
    ),
    SpecimenMeasure.gap(
      id: 'air-below-card',
      label: 'Air below',
      from: 'row',
      to: 'below',
      axis: Axis.vertical,
      token: 'related',
      variants: <String>['over-a-card'],
    ),
    // Over rows the header adds only what the rows' own top padding leaves of `related`.
    SpecimenMeasure.gap(
      id: 'air-below-rows',
      label: 'Air below',
      from: 'row',
      to: 'below',
      axis: Axis.vertical,
      variants: <String>[
        'after-content',
        'new-topic',
        'section-line',
        'heading-after-heading',
        'top-of-a-group',
      ],
    ),
    SpecimenMeasure.height(
      id: 'header-height',
      label: 'Height',
      part: 'row',
      token: 'affordance.touchTarget',
    ),
    SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _variant(args.variant),
);

Widget _variant(String variant) => switch (variant) {
  'over-a-card' => _Page(<Widget>[
    _heading('Reminders'),
    _card('Car service', 'Booked for Thursday at 9:00.', part: 'below'),
  ]),
  'new-topic' => _Page(<Widget>[
    _card('This week', 'Four things planned, one still to book.', part: 'above'),
    _heading('Next week', main: true),
    _rows(_nextWeek, part: 'below'),
  ]),
  'section-line' => _Page(sectioned: true, <Widget>[
    AuraGroup(
      header: _heading('Today', main: true),
      children: <Widget>[_rows(_today)],
    ).inPart('above').fullBleed(),
    AuraGroup(
      header: _heading('Tomorrow', main: true),
      children: <Widget>[_rows(_tomorrow, part: 'below')],
    ).fullBleed(),
  ]),
  'heading-after-heading' => _Page(<Widget>[
    _heading('This month', main: true),
    _heading('Bills'),
    _rows(_bills, part: 'below'),
  ]),
  'top-of-a-group' => _Page(<Widget>[
    _card('Spending', 'You are on track this month.', part: 'above'),
    AuraGroup(
      header: _heading('Recent activity'),
      children: <Widget>[_rows(_activity, part: 'below')],
    ).fullBleed(),
  ]),
  _ => _Page(<Widget>[
    _card('Spending', 'You are on track this month.', part: 'above'),
    _heading('Recent activity'),
    _rows(_activity, part: 'below'),
  ]),
};

const List<_Item> _activity = <_Item>[('Groceries', 'Today', '42.10'), ('Bus pass', 'Monday', '25.00')];
const List<_Item> _bills = <_Item>[('Rent', 'Due on the 1st', '950.00'), ('Phone', 'Paid', '30.00')];
const List<_Item> _today = <_Item>[
  ('Dentist', 'Main Street clinic', '9:30'),
  ('Yoga', 'Community hall', '18:00'),
];
const List<_Item> _tomorrow = <_Item>[
  ('Car service', 'City garage', '8:00'),
  ('Call the bank', 'About the new card', '11:00'),
];
const List<_Item> _nextWeek = <_Item>[
  ('Book club', 'Library, room 2', 'Tue'),
  ('Swimming', 'Leisure centre', 'Thu'),
];

/// A row's title, second line and trailing value.
typedef _Item = (String, String, String);

/// The page column's width: a phone's, since rows and the section line run edge to edge.
const double _pageWidth = 360;

/// The section line (screen.md, Vertical spacing: sectioned).
const double _ruleWidth = 1;

AuraSectionHeader _heading(String label, {bool main = false}) =>
    AuraSectionHeader(label: label, level: main ? AuraSectionHeaderLevel.h2 : AuraSectionHeaderLevel.h3);

Widget _card(String title, String line, {String? part}) {
  final Widget card = AuraCard(child: _CardText(title, line));
  return part == null ? card : AuraPart(id: part, child: card);
}

/// Full-bleed rows. A named list still tells its header the top inset of the rows under it.
Widget _rows(List<_Item> items, {String? part}) {
  final Widget list = Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: <Widget>[
      for (final (int i, (String t, String sub, String v)) in items.indexed)
        AuraListRow(title: t, subtitle: sub, right: v, last: i == items.length - 1),
    ],
  );
  return AuraFullBleed(child: part == null ? list : _NamedList(part, list));
}

/// Names the list as one part and forwards its top inset, which a plain part would hide.
class _NamedList extends StatelessWidget implements AuraTopInsetMarker {
  const _NamedList(this.part, this.list);

  final String part;
  final Widget list;

  @override
  double topInset(AuraThemeData aura) => auraTopInsetOf(list, aura);

  @override
  Widget build(BuildContext context) => AuraPart(id: part, child: list);
}

extension on Widget {
  /// Names the widget's whole box as one part; what is inside it is not reported.
  Widget inPart(String id) => AuraPart(id: id, child: this);
}

class _CardText extends StatelessWidget {
  const _CardText(this.title, this.line);

  final String title;
  final String line;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      spacing: aura.spacing.s1,
      children: <Widget>[
        Text(title, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
        Text(line, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
      ],
    );
  }
}

/// The gutter a stacker gives a child: `padScreen` at both sides, unless it pads itself (full
/// bleed) or is a bare header.
Widget Function(Widget, Widget) _gutter(AuraSpacing s) =>
    (Widget scoped, Widget child) => child is AuraFullBleed || auraIsBareSectionHeader(child)
    ? scoped
    : Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
        child: scoped,
      );

/// The page: the stacker the screen is, without scrolling. Plain, it puts `related` between
/// children; sectioned, a full-width line with `sectioned` air round it.
class _Page extends StatelessWidget {
  const _Page(this.children, {this.sectioned = false});

  final List<Widget> children;
  final bool sectioned;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    AuraStackGap gap(int _) => sectioned
        ? (
            widget: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                SizedBox(height: s.sectioned - s.related),
                AuraPart(
                  id: 'rule',
                  child: SizedBox(
                    height: _ruleWidth,
                    child: ColoredBox(color: aura.colors.hairlines.lineStrong),
                  ),
                ),
                SizedBox(height: s.related),
              ],
            ),
            height: s.sectioned + _ruleWidth,
          )
        : (widget: SizedBox(height: s.related), height: s.related);
    return SizedBox(
      width: _pageWidth,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: auraStackWithSectionHeaders(
          children: children,
          aura: aura,
          opener: (first: true, above: 0),
          gapAfter: gap,
          wrap: _gutter(s),
        ),
      ),
    );
  }
}
