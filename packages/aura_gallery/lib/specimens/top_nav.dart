import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The top bar with its account picture, title and tools. The bar has one look; the variants
/// differ in which parts are supplied.
final Specimen specimen = Specimen(
  id: 'top-nav',
  variants: const <String>[
    'title-only',
    'with-search',
    'with-tools',
    'with-badge',
    'with-action',
    'long-title',
    'condensed',
  ],
  captions: const <String, String>{
    'title-only': 'The account picture and a title.',
    'with-search': 'Add search at the end.',
    'with-tools': 'Search, to-dos and assistant together.',
    'with-badge': 'A dot says something is waiting.',
    'with-action': 'Your own action sits before the tools.',
    'long-title': 'A long title shortens to one line.',
    'condensed': 'It hugs its content once the page scrolls.',
  },
  parts: const <SpecimenPart>[
    (id: 'surface', label: 'Surface'),
    (id: 'safe-area-spacer', label: 'Safe area'),
    (id: 'content-row', label: 'Row'),
    (id: 'account-target', label: 'Account'),
    (id: 'title', label: 'Title'),
    (id: 'search-tool', label: 'Search'),
    (id: 'todo-tool', label: 'To-do'),
    (id: 'badge', label: 'Badge'),
    (id: 'assistant-tool', label: 'Assistant'),
    (id: 'press-layer', label: 'Press feedback'),
    (id: 'focus-ring', label: 'Focus ring'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'row-height', label: 'Row', part: 'content-row'),
    SpecimenMeasure.height(id: 'account-size', label: 'Tap target', part: 'account-target'),
    SpecimenMeasure.width(id: 'badge-size', label: 'Badge', part: 'badge'),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      SizedBox(width: 390, child: _bar(context, args.variant)),
);

Widget _bar(BuildContext context, String variant) {
  // Every bar follows the page it stands over in a scene.
  final bool condensed = variant == 'condensed' || ScenePage.scrolledOf(context);
  return switch (variant == 'condensed' ? 'with-tools' : variant) {
    'with-search' => AuraTopNav(
      condensed: condensed,
      title: 'Planning',
      initials: 'JD',
      accountSemanticsLabel: 'Account',
      onAccountTap: noop,
      searchSemanticsLabel: 'Search',
      onSearchTap: noop,
    ),
    'with-tools' => AuraTopNav(
      condensed: condensed,
      title: 'Planning',
      initials: 'JD',
      accountSemanticsLabel: 'Account',
      onAccountTap: noop,
      searchSemanticsLabel: 'Search',
      onSearchTap: noop,
      todoSemanticsLabel: 'To-dos',
      onTodoTap: noop,
      assistantSemanticsLabel: 'Ask the assistant',
      onAssistantTap: noop,
    ),
    'with-badge' => AuraTopNav(
      condensed: condensed,
      title: 'Planning',
      initials: 'JD',
      accountSemanticsLabel: 'Account',
      onAccountTap: noop,
      searchSemanticsLabel: 'Search',
      onSearchTap: noop,
      todoSemanticsLabel: 'To-dos',
      onTodoTap: noop,
      showTodoBadge: true,
      assistantSemanticsLabel: 'Ask the assistant',
      onAssistantTap: noop,
    ),
    'with-action' => AuraTopNav(
      condensed: condensed,
      title: 'Planning',
      initials: 'JD',
      accountSemanticsLabel: 'Account',
      onAccountTap: noop,
      actions: const <Widget>[
        AuraButton.iconOnly(icon: AuraIconName.share, semanticsLabel: 'Share', onPressed: noop),
      ],
      searchSemanticsLabel: 'Search',
      onSearchTap: noop,
    ),
    'long-title' => AuraTopNav(
      condensed: condensed,
      title: 'Harbour Road community garden volunteers',
      initials: 'HR',
      accountSemanticsLabel: 'Account',
      onAccountTap: noop,
      searchSemanticsLabel: 'Search',
      onSearchTap: noop,
      todoSemanticsLabel: 'To-dos',
      onTodoTap: noop,
      assistantSemanticsLabel: 'Ask the assistant',
      onAssistantTap: noop,
    ),
    _ => AuraTopNav(
      condensed: condensed,
      title: 'Planning',
      initials: 'JD',
      accountSemanticsLabel: 'Account',
      onAccountTap: noop,
    ),
  };
}
