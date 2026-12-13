import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';

/// The search field as the filled box and as the floating dock form. The gallery holds `focused`
/// itself; `has-text` shows it with something typed, so the clear button is there.
final Specimen specimen = Specimen(
  id: 'search-field',
  variants: const <String>['default', 'floating'],
  captions: const <String, String>{
    'default': 'Narrows a list as people type.',
    'floating': 'For a search that sits at the bottom of the screen.',
  },
  states: const <SpecimenState>[
    (id: 'focused', label: 'Focused'),
    (id: 'has-text', label: 'With text'),
  ],
  // Back to front: the border lies over the fill.
  parts: const <SpecimenPart>[
    (id: 'surface', label: 'Surface'),
    (id: 'focus-border', label: 'Focus border'),
    (id: 'search-icon', label: 'Search icon'),
    (id: 'text-field', label: 'Text field'),
    (id: 'placeholder', label: 'Placeholder'),
    (id: 'clear-button', label: 'Clear button'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'surface'),
    const SpecimenMeasure.width(id: 'icon-slot', label: 'Icon slot', part: 'search-icon'),
    const SpecimenMeasure.width(id: 'clear-size', label: 'Clear button', part: 'clear-button'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'surface',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
      variants: const <String>['default'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final Widget demo = _Demo(floating: args.variant == 'floating', withText: args.state == 'has-text');
    if (args.slot != Scene.overlay) return SizedBox(width: 320, child: demo);
    // In a scene's overlay the field rests as a dock at the screen's foot.
    final AuraSpacing spacing = context.aura.spacing;
    final MediaQueryData media = MediaQuery.of(context);
    final double base = math.max(Scene.footOf(context), media.viewInsets.bottom + media.padding.bottom);
    return Stack(
      children: <Widget>[
        PositionedDirectional(start: spacing.s4, end: spacing.s4, bottom: base + spacing.s2, child: demo),
      ],
    );
  },
);

class _Demo extends StatefulWidget {
  const _Demo({required this.floating, required this.withText});

  final bool floating;
  final bool withText;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late final TextEditingController _controller = TextEditingController(
    text: widget.withText ? 'Trip to Lisbon' : '',
  );

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.withText != widget.withText) {
      _controller.text = widget.withText ? 'Trip to Lisbon' : '';
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AuraSearchField(
    controller: _controller,
    semanticLabel: 'Search conversations',
    placeholder: 'Search by conversation title',
    clearSemanticLabel: 'Clear search',
    floating: widget.floating,
  );
}
