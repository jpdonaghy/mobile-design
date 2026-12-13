import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../lab/liquid_glass/glass_stage.dart';
import '../src/registry.dart';

/// A study: the segmented control with its selection as a lens of liquid glass
/// (`lib/lab/liquid_glass/`). Tap an option, press and hold one, or drag the lens. `slow` plays
/// every motion four times slower. In a scene's slot it is the control alone on the page's
/// ground, with the views the segmented control's specimen shows for that variant.
final Specimen specimen = Specimen(
  id: 'glass-segmented-control',
  variants: const <String>['glass', 'plain', 'calm', 'two', 'three', 'last-selected'],
  labels: const <String, String>{
    'glass': 'Over colour',
    'plain': 'On the plain ground',
    'calm': 'Without bounce',
    'two': 'Two views',
    'three': 'Three views',
    'last-selected': 'The last view chosen',
  },
  states: const <SpecimenState>[(id: 'slow', label: 'Slow')],
  builder: (BuildContext context, SpecimenArgs args) {
    // In a scene the page is the ground, and the view chosen is the shipped specimen's.
    final bool placed = args.slot != null;
    return GlassSegmentedStage(
      key: ValueKey<String>('${args.variant}/$placed'),
      overColour: !placed && args.variant != 'plain',
      motion: args.variant == 'calm' ? AuraLensMotion.of(context.aura.glass).calm : null,
      timeScale: args.state == 'slow' ? 0.25 : 1,
      count: args.variant == 'two' ? 2 : 3,
      // On a phone's screen the colour is the whole screen.
      fill: args.screen != null,
      bare: placed,
      start: switch (args.variant) {
        'three' => 'list',
        'last-selected' => 'map',
        _ => null,
      },
    );
  },
);
