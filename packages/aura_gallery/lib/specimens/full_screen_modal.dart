import 'dart:async';

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The page as a reader meets it: a short task with its main action pinned below, one with a
/// worded status, one with no footer, and a live one that opens, asks before throwing work away,
/// and sends. `data-state` of `busy` shows something in flight.
final Specimen specimen = Specimen(
  id: 'full-screen-modal',
  variants: const <String>['form', 'with-status', 'no-footer', 'live'],
  labels: const <String, String>{'live': 'Try it'},
  captions: const <String, String>{
    'form': 'A task with a few fields, its main action pinned below.',
    'with-status': 'A subtitle and a worded status under the title.',
    'no-footer': 'No footer when each change saves itself.',
    'live': 'Open it, change something, then close it.',
  },
  states: const <SpecimenState>[(id: 'busy', label: 'Busy')],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'page', label: 'Page'),
    (id: 'header', label: 'Header'),
    (id: 'title', label: 'Title'),
    (id: 'subtitle', label: 'Subtitle'),
    (id: 'status-badge', label: 'Status'),
    (id: 'close', label: 'Close'),
    (id: 'body', label: 'Body'),
    (id: 'footer', label: 'Footer'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.inset(
      id: 'header-side',
      label: 'Side padding',
      part: 'title',
      within: 'header',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    SpecimenMeasure.inset(
      id: 'close-side',
      label: 'Side padding',
      part: 'close',
      within: 'header',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
    SpecimenMeasure.inset(
      id: 'header-top',
      label: 'Top',
      part: 'title',
      within: 'header',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
      variants: <String>['with-status'],
    ),
    SpecimenMeasure.height(id: 'footer-height', label: 'Footer', part: 'footer'),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final bool busy = args.state == 'busy';
    final bool over = args.slot == Scene.overlay;
    final Widget page = switch (args.variant) {
      'with-status' => _deposit(busy: busy),
      'no-footer' => _reminders(),
      // Over a page the live one rests as the request it opens.
      'live' when !over => const _Live(),
      _ => _request(busy: busy),
    };
    // It covers the whole page: opaque, no scrim, the screen's own size.
    if (over) return SizedBox.expand(child: page);
    // On a page of tiles the page scrolls, not the modal inside a tile.
    return IgnorePointer(
      ignoring: !args.byHand,
      child: _Frame(child: page),
    );
  },
);

/// A phone's width and a little less than its height, so the page reads as a page.
const Size _box = Size(360, 640);

/// How long the live page pretends to send.
const Duration _sending = Duration(milliseconds: 900);

/// The page at its fixed size, inside a hairline so it reads against the ground it shares.
class _Frame extends StatelessWidget {
  const _Frame({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(border: Border.all(color: context.aura.colors.hairlines.line)),
    child: Padding(
      padding: const EdgeInsets.all(1),
      child: SizedBox.fromSize(size: _box, child: child),
    ),
  );
}

const AuraFullScreenModalDiscard _discard = AuraFullScreenModalDiscard(
  title: 'Discard this request?',
  message: 'The dates you picked won\'t be saved.',
  confirmLabel: 'Discard',
  cancelLabel: 'Keep editing',
);

List<Widget> _dates({required String days, bool tellTeam = true, ValueChanged<bool>? onTellTeam}) => <Widget>[
  const AuraDefinitionRow(term: 'Type', value: 'Vacation', onTap: noop).fullBleed(),
  const AuraDefinitionRow(term: 'From', value: 'Mon 15 Dec', onTap: noop).fullBleed(),
  const AuraDefinitionRow(term: 'To', value: 'Fri 19 Dec', onTap: noop).fullBleed(),
  AuraDefinitionRow(term: 'Days', value: days).fullBleed(),
  AuraSwitch(
    label: 'Tell my team',
    supportingText: 'They see the dates on the team calendar.',
    value: tellTeam,
    onChanged: onTellTeam ?? (bool _) {},
  ).fullBleed(),
];

Widget _request({required bool busy}) => AuraFullScreenModal(
  title: 'Request time off',
  closeSemanticLabel: 'Close',
  busy: busy,
  padTop: 0, // opens with rows that draw lines edge to edge
  body: _dates(days: '5'),
  footer: AuraPageFooter(
    child: AuraButton(label: 'Send request', full: true, loading: busy, onPressed: noop),
  ),
);

Widget _deposit({required bool busy}) => AuraFullScreenModal(
  title: 'Direct deposit',
  subtitle: 'Two accounts',
  badgeLabel: 'Pending',
  badgeTone: AuraBadgeTone.warning,
  closeSemanticLabel: 'Close',
  busy: busy,
  body: <Widget>[
    Builder(
      builder: (BuildContext context) => Padding(
        // The page keeps 20 above its first block; the note keeps only its own room below.
        padding: EdgeInsets.only(bottom: context.aura.spacing.s3),
        child: const AuraInlineAlert(message: 'Changes take one pay period to apply.'),
      ),
    ),
    const AuraDefinitionRow(term: 'Main account', value: 'Ending 4821', onTap: noop).fullBleed(),
    const AuraDefinitionRow(term: 'Savings', value: 'Ending 0367', onTap: noop).fullBleed(),
    const AuraDefinitionRow(term: 'Split', value: '80% and 20%', onTap: noop).fullBleed(),
  ],
  footer: AuraPageFooter(
    child: AuraButton(label: 'Save changes', full: true, loading: busy, onPressed: noop),
  ),
);

Widget _reminders() => const _Reminders();

/// Settings that save as they change, so there is nothing to send.
class _Reminders extends StatefulWidget {
  const _Reminders();

  @override
  State<_Reminders> createState() => _RemindersState();
}

class _RemindersState extends State<_Reminders> {
  final Map<String, bool> _on = <String, bool>{
    'Bills due': true,
    'Payday': true,
    'Time off approved': false,
    'Weekly summary': true,
    'Birthdays on my team': false,
  };

  @override
  Widget build(BuildContext context) => AuraFullScreenModal(
    title: 'Reminders',
    closeSemanticLabel: 'Close',
    body: <Widget>[
      for (final MapEntry<String, bool> e in _on.entries)
        AuraSwitch(
          label: e.key,
          value: e.value,
          onChanged: (bool v) => setState(() => _on[e.key] = v),
        ).fullBleed(),
    ],
  );
}

// ---------------------------------------------------------------------------------------------
// Try it: a time-off page that opens the request over itself.

class _Live extends StatefulWidget {
  const _Live();

  @override
  State<_Live> createState() => _LiveState();
}

class _LiveState extends State<_Live> {
  // The page underneath is built once by its route, so it listens for the balance.
  final ValueNotifier<({double left, double booked})> _balance =
      ValueNotifier<({double left, double booked})>((left: 12, booked: 0));

  @override
  void dispose() {
    _balance.dispose();
    super.dispose();
  }

  Future<void> _open(BuildContext context) async {
    final double? days = await pushAuraFullScreenModal<double>(context, builder: (_) => const _RequestFlow());
    if (days == null) return;
    final ({double left, double booked}) now = _balance.value;
    _balance.value = (left: now.left - days, booked: now.booked + days);
  }

  @override
  Widget build(BuildContext context) => ClipRect(
    // Everything it opens stays inside the box.
    child: LocalOverlay(
      page: (BuildContext context) => ValueListenableBuilder<({double left, double booked})>(
        valueListenable: _balance,
        builder: (BuildContext context, ({double left, double booked}) b, Widget? _) =>
            _Balance(left: b.left, booked: b.booked, onRequest: () => unawaited(_open(context))),
      ),
    ),
  );
}

String _days(double d) => d == d.roundToDouble() ? d.toStringAsFixed(0) : d.toStringAsFixed(1);

/// The page underneath: the balance and the way into a request.
class _Balance extends StatelessWidget {
  const _Balance({required this.left, required this.booked, required this.onRequest});

  final double left;
  final double booked;
  final VoidCallback onRequest;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return ColoredBox(
      color: aura.colors.surfaces.paper,
      child: AuraScreen(
        children: <Widget>[
          Text('Time off', style: aura.typography.headlineSmall(color: aura.colors.ink.primary)),
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              AuraDefinitionRow(term: 'Days left', value: _days(left)),
              AuraDefinitionRow(term: 'Booked', value: _days(booked), last: true),
            ],
          ).fullBleed(),
          AuraButton(label: 'Request time off', full: true, onPressed: onRequest),
        ],
      ),
    );
  }
}

/// The request itself: any change makes it dirty, so leaving asks first; sending holds the page
/// busy for a moment, then closes with the days asked for.
class _RequestFlow extends StatefulWidget {
  const _RequestFlow();

  @override
  State<_RequestFlow> createState() => _RequestFlowState();
}

class _RequestFlowState extends State<_RequestFlow> {
  bool _tellTeam = false;
  bool _halfFriday = false;
  bool _dirty = false;
  bool _busy = false;
  Timer? _send;

  double get _total => _halfFriday ? 4.5 : 5;

  @override
  void dispose() {
    _send?.cancel();
    super.dispose();
  }

  void _sendNow() {
    setState(() => _busy = true);
    _send = Timer(_sending, () {
      if (mounted) Navigator.of(context).pop(_total);
    });
  }

  @override
  Widget build(BuildContext context) => AuraFullScreenModal(
    title: 'Request time off',
    closeSemanticLabel: 'Close',
    dirty: _dirty,
    busy: _busy,
    discard: _discard,
    padTop: 0,
    body: <Widget>[
      ..._dates(
        days: _days(_total),
        tellTeam: _tellTeam,
        onTellTeam: (bool v) => setState(() {
          _tellTeam = v;
          _dirty = true;
        }),
      ),
      AuraSwitch(
        label: 'Half day on Friday',
        value: _halfFriday,
        onChanged: (bool v) => setState(() {
          _halfFriday = v;
          _dirty = true;
        }),
      ).fullBleed(),
    ],
    footer: AuraPageFooter(
      child: AuraButton(label: 'Send request', full: true, loading: _busy, onPressed: _sendNow),
    ),
  );
}
