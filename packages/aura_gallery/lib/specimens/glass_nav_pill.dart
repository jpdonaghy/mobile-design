import 'package:flutter/widgets.dart';

import '../lab/liquid_glass/glass_nav_stage.dart';
import '../src/registry.dart';
import '../src/stage.dart';

/// A study, not a component of the system: the nav pill in liquid glass, on a phone's screen of
/// content that scrolls beneath it (`lib/lab/liquid_glass/`). Tap a workspace, drag the marker,
/// drag the screen. Half of the spec's fade of page colour lies under the bar. `slow` plays
/// every motion four times slower. In a scene's slot it is the bar alone, over the scene's page,
/// with the nav pill specimen's workspaces.
final Specimen specimen = Specimen(
  id: 'glass-nav-pill',
  variants: const <String>['workspaces', 'three', 'one'],
  labels: const <String, String>{
    'workspaces': 'Five workspaces',
    'three': 'Three workspaces',
    'one': 'One workspace',
  },
  states: const <SpecimenState>[(id: 'slow', label: 'Slow')],
  builder: (BuildContext context, SpecimenArgs args) {
    final int count = switch (args.variant) {
      'three' => 3,
      'one' => 1,
      _ => 5,
    };
    final double timeScale = args.state == 'slow' ? 0.25 : 1;
    if (args.slot != null) {
      return GlassNavInScene(key: ValueKey<int>(count), count: count, timeScale: timeScale);
    }
    return GlassNavStage(
      key: ValueKey<int>(count),
      screen: args.screen?.size ?? phoneScreen,
      count: count,
      timeScale: timeScale,
    );
  },
);
