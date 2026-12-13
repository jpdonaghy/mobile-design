import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The app's settings page: what to be told and when, the first day of the week, how often to
/// get a summary, and whether to stay signed in.
final Scene scene = Scene(
  id: 'preferences',
  name: 'Preferences',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'heading', component: 'section-header'),
    (id: 'reminders', component: 'switch'),
    (id: 'divider', component: 'divider'),
    (id: 'summary', component: 'switch'),
    (id: 'subheading', component: 'section-header'),
    (id: 'topics', component: 'checkbox-group'),
    (id: 'week-heading', component: 'section-header'),
    (id: 'week', component: 'choice-group'),
    (id: 'summary-heading', component: 'section-header'),
    (id: 'often', component: 'choice-picker'),
    (id: 'signed-in', component: 'checkbox'),
  ],
  builder: (BuildContext context) => const _Preferences(),
);

void _none() {}

void _flag(bool _) {}

void _topics(Set<String> _) {}

void _day(String? _) {}

void _often(String _) {}

class _Preferences extends StatelessWidget {
  const _Preferences();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Settings',
        initials: 'RM',
        accountSemanticsLabel: 'Account',
        onAccountTap: _none,
      ),
    ),
    page: AuraScreen(
      children: <Widget>[
        const SceneSlot(
          id: 'heading',
          child: AuraSectionHeader(label: 'Notifications', level: AuraSectionHeaderLevel.h2),
        ),
        const SceneSlot(
          id: 'reminders',
          child: AuraSwitch(
            label: 'Shift reminders',
            supportingText: 'A nudge before each shift starts.',
            value: true,
            onChanged: _flag,
          ),
        ).fullBleed(),
        const SceneSlot(id: 'divider', child: AuraDivider()).fullBleed(),
        const SceneSlot(
          id: 'summary',
          child: AuraSwitch(label: 'Weekly summary', value: false, onChanged: _flag),
        ).fullBleed(),
        const SceneSlot(
          id: 'subheading',
          child: AuraSectionHeader(label: 'Tell me about', level: AuraSectionHeaderLevel.h3),
        ),
        SceneSlot(
          id: 'topics',
          child: AuraCheckboxGroup<String>(
            semanticLabel: 'Tell me about',
            options: const <AuraSelectionOption<String>>[
              AuraSelectionOption<String>(value: 'changes', label: 'Schedule changes'),
              AuraSelectionOption<String>(value: 'swaps', label: 'Shift swaps'),
              AuraSelectionOption<String>(value: 'leave', label: 'Time off answers'),
              AuraSelectionOption<String>(value: 'pay', label: 'Pay day'),
            ],
            selectedValues: const <String>{'changes', 'pay'},
            maxSelections: 3,
            maximumReachedAnnouncement: 'You can pick up to 3.',
            onChanged: _topics,
          ),
        ).fullBleed(),
        const SceneSlot(
          id: 'week-heading',
          child: AuraSectionHeader(label: 'Week', level: AuraSectionHeaderLevel.h2),
        ),
        SceneSlot(
          id: 'week',
          child: AuraChoiceGroup<String>(
            semanticLabel: 'First day of the week',
            options: const <AuraSelectionOption<String>>[
              AuraSelectionOption<String>(value: 'sat', label: 'Saturday'),
              AuraSelectionOption<String>(value: 'sun', label: 'Sunday'),
              AuraSelectionOption<String>(value: 'mon', label: 'Monday'),
            ],
            value: 'mon',
            onChanged: _day,
          ),
        ).fullBleed(),
        const SceneSlot(
          id: 'summary-heading',
          child: AuraSectionHeader(label: 'Summary email', level: AuraSectionHeaderLevel.h2),
        ),
        const SceneSlot(
          id: 'often',
          child: AuraChoicePicker<String>(
            options: <AuraChoiceOption<String>>[
              AuraChoiceOption<String>(id: 'daily', label: 'Every day', sub: 'Each evening'),
              AuraChoiceOption<String>(id: 'weekly', label: 'Every week', sub: 'Sunday morning'),
              AuraChoiceOption<String>(id: 'monthly', label: 'Every month', sub: 'The first of the month'),
            ],
            value: 'weekly',
            onChange: _often,
          ),
        ),
        const SceneSlot(
          id: 'signed-in',
          child: AuraCheckbox(label: 'Keep me signed in on this phone', checked: true, onChanged: _flag),
        ).fullBleed(),
      ],
    ),
  );
}
