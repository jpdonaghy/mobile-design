import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The action sheet's rows in their common forms, and the whole of it as a page sees it: the
/// sheet with its title and Close, the rows under it. `data-state` of `disabled` turns the last
/// row off; the gallery holds `hovered`, `pressed` and `focused` itself, on the first row that
/// answers. In a scene's overlay every variant is the whole sheet, open over the screen on its
/// scrim, as it rests.
final Specimen specimen = Specimen(
  id: 'action-sheet',
  variants: const <String>['default', 'open', 'subtitles', 'destructive', 'swatches', 'trailing-icon'],
  captions: const <String, String>{
    'default': 'A list of actions, each with an icon.',
    'open': 'The rows in their sheet, under a title and Close.',
    'subtitles': 'A second line where a choice needs explaining.',
    'destructive': 'A risky action, last in the list.',
    'swatches': 'A coloured disc leads each row.',
    'trailing-icon': 'An icon at the end shows where a row leads.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front. The scrim, the surface, the grabber and the head are the sheet's.
  parts: const <SpecimenPart>[
    (id: 'row', label: 'Row'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'divider', label: 'Divider'),
    (id: 'leading', label: 'Leading'),
    (id: 'label', label: 'Label'),
    (id: 'subtitle', label: 'Subtitle'),
    (id: 'trailing', label: 'Trailing'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'row-height',
      label: 'Row',
      part: 'row',
      token: 'spacing.rowH',
      // A second line or a larger picture makes a row taller than its least height.
      variants: <String>['default', 'open', 'destructive', 'trailing-icon'],
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'leading',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen + s1',
      variants: <String>['default', 'open', 'subtitles', 'destructive', 'swatches'],
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding-label',
      label: 'Side padding',
      part: 'label',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen + s1',
      variants: <String>['trailing-icon'],
    ),
    const SpecimenMeasure.gap(
      id: 'icon-gap',
      label: 'Icon to label',
      from: 'leading',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s3 + s1/2',
      variants: <String>['default', 'open', 'subtitles', 'destructive', 'swatches'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final _Form form = _form(context, args.variant, disabled: args.state == 'disabled');
    if (args.slot == Scene.overlay) return _Open(form: form);
    if (args.variant == 'open') return PhoneScreen(child: _Open(form: form));
    return SizedBox(width: _phoneWidth, child: form.rows);
  },
);

/// A phone's width: the rows run the sheet's full width.
const double _phoneWidth = 390;

/// What a variant shows: the sheet's title and its rows.
typedef _Form = ({String title, AuraActionSheet<String> rows});

/// The sheet open over what is behind it, as `showAuraActionSheet` lays it out at rest: the
/// sheet's own scrim, and the sheet fitted to its title, Close and rows.
class _Open extends StatelessWidget {
  const _Open({required this.form});

  final _Form form;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      const Scrim(AuraSheet.scrimOf),
      // Over a scene, the sheet's surface is what the page counts as lit.
      SceneLit(
        part: 'surface',
        child: AuraSheet(
          fitContent: true,
          flushBody: true,
          // A held state is the first row's, not Close's as well.
          head: AuraShownState(
            child: AuraSheetHeader(title: form.title, closeSemanticLabel: 'Close', onClose: noop),
          ),
          body: <Widget>[form.rows],
        ),
      ),
    ],
  );
}

_Form _form(BuildContext context, String variant, {required bool disabled}) {
  // Colours a caller might offer. The one that carries a glyph keeps 3:1 against the label ink
  // in light and in dark.
  final AuraChartsCategoricalColors swatch = context.aura.colors.charts.categorical;
  _Form form(String title, List<AuraActionSheetItem<String>> items) => (
    title: title,
    rows: AuraActionSheet<String>(items: items, onSelected: (AuraActionSheetItem<String> _) {}),
  );
  AuraActionSheetItem<String> item(
    String label, {
    AuraIconName? icon,
    String? subtitle,
    Color? color,
    AuraIconName? trailing,
    bool destructive = false,
    bool last = false,
  }) => AuraActionSheetItem<String>(
    id: label,
    label: label,
    icon: icon,
    subtitle: subtitle,
    iconColor: color,
    trailingIcon: trailing,
    destructive: destructive,
    enabled: !(disabled && last),
  );

  return switch (variant) {
    'subtitles' => form('Your request', <AuraActionSheetItem<String>>[
      item('Save as draft', icon: AuraIconName.edit, subtitle: 'Finish it later from your drafts'),
      item('Send now', icon: AuraIconName.send, subtitle: 'Your manager sees it today'),
      item('Schedule', icon: AuraIconName.clock, subtitle: 'Pick a day and a time', last: true),
    ]),
    'destructive' => form('Team note', <AuraActionSheetItem<String>>[
      item('Rename', icon: AuraIconName.pencil),
      item('Duplicate', icon: AuraIconName.copy),
      item('Delete', icon: AuraIconName.close, destructive: true, last: true),
    ]),
    'swatches' => form('Folder colour', <AuraActionSheetItem<String>>[
      item('Blue folder', color: swatch.series1),
      item('Teal folder', color: swatch.series3, icon: AuraIconName.check),
      item('Gold folder', color: swatch.series4, last: true),
    ]),
    'trailing-icon' => form('Lunch receipt', <AuraActionSheetItem<String>>[
      item('Open in browser', trailing: AuraIconName.send),
      item('View receipt', trailing: AuraIconName.externalLink),
      item('Copy link', trailing: AuraIconName.link, last: true),
    ]),
    _ => form('Pay statement', <AuraActionSheetItem<String>>[
      item('Download PDF', icon: AuraIconName.download),
      item('Share statement', icon: AuraIconName.share),
      item('Copy link', icon: AuraIconName.link),
      item('Print', icon: AuraIconName.copy),
      item('Send by email', icon: AuraIconName.send, last: true),
    ]),
  };
}
