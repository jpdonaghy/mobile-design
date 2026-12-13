import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The app's home page for someone at work today: a notice for the whole site, one task to see
/// to, a row of updates, the clock in a card, how the last shift went and the app's navigation.
final Scene scene = Scene(
  id: 'home',
  name: 'Home',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'banner', component: 'banner'),
    (id: 'task', component: 'card'),
    (id: 'updates-heading', component: 'section-header'),
    (id: 'update', component: 'card'),
    (id: 'dots', component: 'page-indicator'),
    (id: 'clock-heading', component: 'section-header'),
    (id: 'quick', component: 'section-container'),
    (id: 'clock', component: 'inline-fab'),
    (id: 'shift-heading', component: 'section-header'),
    (id: 'rating', component: 'rating'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _Home(),
);

void _none() {}

void _pick(String _) {}

void _stars(int _) {}

void _dot(int _) {}

class _Home extends StatelessWidget {
  const _Home();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Home',
        initials: 'RM',
        accountSemanticsLabel: 'Account',
        onAccountTap: _none,
        searchSemanticsLabel: 'Search',
        onSearchTap: _none,
        todoSemanticsLabel: 'To-dos',
        onTodoTap: _none,
      ),
    ),
    page: AuraScreen(
      children: <Widget>[
        SceneSlot(
          id: 'banner',
          child: AuraBanner(
            tone: AuraBannerTone.warning,
            title: 'Closing early today',
            message: 'The site shuts at 3 PM. Finish your tasks before then.',
            onDismiss: _none,
            dismissSemanticLabel: 'Dismiss',
          ),
        ),
        const SceneSlot(id: 'task', child: _Task()),
        const SceneSlot(
          id: 'updates-heading',
          child: AuraSectionHeader(label: 'Updates', level: AuraSectionHeaderLevel.h2),
        ),
        const _Updates().fullBleed(),
        const _Dots(),
        const SceneSlot(
          id: 'clock-heading',
          child: AuraSectionHeader(label: 'Quick clock', level: AuraSectionHeaderLevel.h2),
        ),
        const SceneSlot(id: 'quick', child: _Quick()),
        const SceneSlot(
          id: 'shift-heading',
          child: AuraSectionHeader(label: 'How was your last shift?', level: AuraSectionHeaderLevel.h2),
        ),
        const _Shift(),
      ],
    ),
    bar: const SceneSlot(
      id: 'bottom',
      child: AuraNavPill(
        destinations: <AuraNavDestination>[
          AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
          AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
          AuraNavDestination(key: 'savings', icon: AuraIconName.retire, label: 'Savings'),
          AuraNavDestination(key: 'time', icon: AuraIconName.clock, label: 'Time'),
          AuraNavDestination(key: 'team', icon: AuraIconName.team, label: 'Team'),
        ],
        active: 'home',
        onSelect: _pick,
        onConfigTap: _none,
      ),
    ),
  );
}

/// One task to see to, in a plain card.
class _Task extends StatelessWidget {
  const _Task();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return AuraCard(
      semanticLabel: 'Confirm your hours for last week',
      onTap: _none,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: aura.spacing.s1,
        children: <Widget>[
          Text('To do, due today', style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
          Text(
            'Confirm your hours for last week',
            style: aura.typography.bodyStrong(color: aura.colors.ink.primary),
          ),
        ],
      ),
    );
  }
}

/// Updates in a row that runs past the screen's edge. It stands on its first card.
class _Updates extends StatelessWidget {
  const _Updates();

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: s.s3,
          children: <Widget>[
            const SceneSlot(
              id: 'update',
              child: _Update(title: 'Safety walk on Friday', note: 'Meet at the loading bay at 9 AM.'),
            ),
            const _Update(title: 'Canteen menu', note: 'Soup and sandwiches all week.'),
            const _Update(title: 'Shift swaps', note: 'Ask on the team page before Thursday.'),
          ],
        ),
      ),
    );
  }
}

class _Update extends StatelessWidget {
  const _Update({required this.title, required this.note});

  final String title, note;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return SizedBox(
      width: 260,
      child: AuraCard(
        semanticLabel: title,
        onTap: _none,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: aura.spacing.s1,
          children: <Widget>[
            Text(title, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
            Text(note, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
          ],
        ),
      ),
    );
  }
}

/// The marks under the row, on the first card.
class _Dots extends StatelessWidget {
  const _Dots();

  @override
  Widget build(BuildContext context) => Center(
    child: SceneSlot(
      id: 'dots',
      child: AuraPageIndicator(
        currentIndex: 0,
        itemCount: 3,
        onSelected: _dot,
        semanticLabelBuilder: (int index, int total) => 'Go to update ${index + 1} of $total',
      ),
    ),
  );
}

/// The clock in a card, with the pill that clocks in.
class _Quick extends StatelessWidget {
  const _Quick();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return AuraSectionContainer(
      child: Row(
        spacing: aura.spacing.s3,
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: aura.spacing.s1,
              children: <Widget>[
                Text('Day shift', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
                Text('Starts at 8:00 AM', style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
              ],
            ),
          ),
          SceneSlot(
            id: 'clock',
            child: AuraInlineFab(
              leading: AuraIcon(
                name: AuraIconName.clock,
                size: AuraInlineFab.glyphOf(context),
                color: AuraInlineFab.foregroundOf(context),
              ),
              label: 'Clock in',
              onPressed: _none,
            ),
          ),
        ],
      ),
    );
  }
}

/// A short question about the last shift, answered with stars.
class _Shift extends StatelessWidget {
  const _Shift();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: aura.spacing.s2,
        children: <Widget>[
          Text(
            'Tuesday, loading bay, 8:02 AM to 4:30 PM',
            style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
          ),
          SceneSlot(
            id: 'rating',
            child: AuraRating(value: 4, onChanged: _stars, groupLabel: 'Rate your last shift'),
          ),
        ],
      ),
    );
  }
}
