import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The sheet on a box that stands for the screen, the scrim behind it: each resting height, one
/// that fits what it holds, rows that bring their own spacing, a pinned subject, two layers, and
/// a live one to open, drag and let go. Drawn in place, a sheet still drags between its heights.
/// `data-state` of `scrolled` starts the body scrolled, to show the top fade. In a scene's
/// overlay it stands open over the whole screen on its scrim, as it rests; the live one rests at
/// two thirds there, as it opens.
final Specimen specimen = Specimen(
  id: 'sheet',
  variants: const <String>[
    'half',
    'peek',
    'full',
    'fit-content',
    'flush-body',
    'pinned',
    'two-layers',
    'live',
  ],
  captions: const <String, String>{
    'half': 'Opens at two thirds of the screen.',
    'peek': 'The lowest rest, just under half.',
    'full': 'Drawn up nearly to the top.',
    'fit-content': 'As tall as what it holds.',
    'flush-body': 'Rows that bring their own spacing.',
    'pinned': 'A subject and a note stay put while the rows scroll.',
    'two-layers': 'A second sheet over the first.',
    'live': 'Open it, drag it, let it go.',
  },
  states: const <SpecimenState>[(id: 'scrolled', label: 'Scrolled')],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'scrim', label: 'Scrim'),
    (id: 'surface', label: 'Surface'),
    (id: 'grabber', label: 'Grabber'),
    (id: 'head', label: 'Head'),
    (id: 'pinned-subject', label: 'Subject'),
    (id: 'below-head', label: 'Below head'),
    (id: 'body', label: 'Body'),
    (id: 'footer', label: 'Footer'),
    (id: 'footer-line', label: 'Footer line'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'surface'),
    const SpecimenMeasure.width(id: 'grabber-width', label: 'Grabber', part: 'grabber', token: 'spacing.s7'),
    const SpecimenMeasure.height(
      id: 'grabber-height',
      label: 'Grabber',
      part: 'grabber',
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.inset(
      id: 'grabber-top',
      label: 'Above grabber',
      part: 'grabber',
      within: 'surface',
      edge: MeasureEdge.top,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.inset(
      id: 'head-side',
      label: 'Side padding',
      part: 'identity',
      within: 'head',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'head-top',
      label: 'Top padding',
      part: 'identity',
      within: 'head',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.inset(
      id: 'footer-top',
      label: 'Footer padding',
      part: 'primary',
      within: 'footer',
      edge: MeasureEdge.top,
      token: 'spacing.s5',
    ),
    // Under the last button: the quiet one where there are two.
    const SpecimenMeasure.inset(
      id: 'footer-bottom',
      label: 'Footer padding',
      part: 'secondary',
      within: 'footer',
      edge: MeasureEdge.bottom,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.inset(
      id: 'footer-bottom-alone',
      label: 'Footer padding',
      part: 'primary',
      within: 'footer',
      edge: MeasureEdge.bottom,
      token: 'spacing.s3',
      variants: <String>['fit-content', 'pinned', 'two-layers'],
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'surface',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final Widget sheet = _sheet(args.variant, scrolled: args.state == 'scrolled');
    if (args.slot == Scene.overlay) return _Open(sheet: sheet);
    return args.variant == 'live' ? const _Live() : PhoneScreen(child: _Open(sheet: sheet));
  },
);

/// The sheet open over what is behind it: the scrim, the sheet on it. The scrim is the sheet's
/// own: halved where the scene declares its screen behind and the sheet is glass.
class _Open extends StatelessWidget {
  const _Open({required this.sheet});

  final Widget sheet;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      const Scrim(AuraSheet.scrimOf),
      // Over a scene, the sheet's surface is what the page counts as lit.
      SceneLit(part: 'surface', child: sheet),
    ],
  );
}

Widget _sheet(String variant, {required bool scrolled}) => switch (variant) {
  'peek' => _request(AuraSheetDetent.peek, scrolled: scrolled),
  'full' => _request(AuraSheetDetent.full, scrolled: scrolled),
  'fit-content' => _receipt(),
  'flush-body' => _statement(),
  'pinned' => _shift(scrolled: scrolled),
  'two-layers' => const _TwoLayers(),
  _ => _request(AuraSheetDetent.half, scrolled: scrolled),
};

const List<(String, String)> _requestFacts = <(String, String)>[
  ('Type', 'Vacation'),
  ('Days', '5 days'),
  ('Approved by', 'Dana Ortiz'),
  ('Sent', '2 December'),
  ('Balance after', '7 days'),
  ('Covering', 'Sam Lee'),
  ('Calendar', 'Added'),
  ('Note', 'Back on the 22nd'),
];

List<Widget> _facts(List<(String, String)> facts, {bool scrolled = false}) => <Widget>[
  for (int i = 0; i < facts.length; i++)
    if (i == 0 && scrolled)
      _Scrolled(
        child: AuraDefinitionRow(term: facts[i].$1, value: facts[i].$2),
      )
    else
      AuraDefinitionRow(term: facts[i].$1, value: facts[i].$2, last: i == facts.length - 1),
];

AuraSheet _request(AuraSheetDetent detent, {required bool scrolled}) => AuraSheet(
  initialDetent: detent,
  head: const AuraSheetHeader(
    kicker: 'Time off',
    title: 'Family visit',
    subtitle: '15 to 19 December',
    badgeLabel: 'Approved',
    badgeTone: AuraBadgeTone.success,
    closeSemanticLabel: 'Close',
    onClose: noop,
  ),
  body: _facts(_requestFacts, scrolled: scrolled),
  footer: const AuraSheetActions(
    secondary: AuraSheetAction(label: 'Withdraw', onPressed: noop),
    primary: AuraSheetAction(label: 'Edit dates', onPressed: noop),
  ),
);

AuraSheet _receipt() => AuraSheet(
  fitContent: true,
  head: const AuraSheetHeader(
    title: 'Lunch receipt',
    subtitle: 'Paid 4 December',
    closeSemanticLabel: 'Close',
    onClose: noop,
  ),
  body: _facts(const <(String, String)>[('Amount', '18.40'), ('Category', 'Meals'), ('Card', 'Ending 4821')]),
  footer: const AuraSheetActions(
    primary: AuraSheetAction(label: 'Add to report', onPressed: noop),
  ),
);

AuraSheet _statement() => AuraSheet(
  fitContent: true,
  flushBody: true,
  head: const AuraSheetHeader(
    title: 'Pay statement',
    subtitle: 'November',
    closeSemanticLabel: 'Close',
    onClose: noop,
  ),
  body: <Widget>[
    AuraActionSheet<String>(
      onSelected: (AuraActionSheetItem<String> _) {},
      items: const <AuraActionSheetItem<String>>[
        AuraActionSheetItem<String>(id: 'pdf', label: 'Download PDF', icon: AuraIconName.download),
        AuraActionSheetItem<String>(id: 'share', label: 'Share statement', icon: AuraIconName.share),
        AuraActionSheetItem<String>(id: 'link', label: 'Copy link', icon: AuraIconName.link),
      ],
    ),
  ],
);

AuraSheet _shift({required bool scrolled}) => AuraSheet(
  head: const AuraSheetHeader(
    title: 'Shift details',
    subtitle: 'Store 12',
    closeSemanticLabel: 'Close',
    onClose: noop,
  ),
  pinnedSubject: const AuraListRow(
    title: 'Morning shift',
    subtitle: '7:00 to 15:00',
    dateBlock: AuraDateBlock(dow: 'Fri', date: 12, time: AuraDateBlockTime.future),
    showChevron: false,
    last: true,
  ),
  belowHead: const AuraInlineAlert(message: 'Swaps close on Thursday.'),
  body: _facts(const <(String, String)>[
    ('Role', 'Cashier'),
    ('Break', '30 minutes'),
    ('Team lead', 'Ana Ruiz'),
    ('Location', 'Front tills'),
    ('Uniform', 'Green apron'),
    ('Parking', 'Level 2'),
  ], scrolled: scrolled),
  footer: const AuraSheetActions(
    primary: AuraSheetAction(label: 'Offer a swap', onPressed: noop),
  ),
);

/// Scrolls the body it sits in once laid out, so the top fade shows.
class _Scrolled extends StatefulWidget {
  const _Scrolled({required this.child});

  final Widget child;

  @override
  State<_Scrolled> createState() => _ScrolledState();
}

class _ScrolledState extends State<_Scrolled> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      final ScrollPosition? body = mounted ? Scrollable.maybeOf(context)?.position : null;
      if (body != null && body.hasContentDimensions) body.jumpTo(body.maxScrollExtent.clamp(0, 72));
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

// ---------------------------------------------------------------------------------------------
// Two layers: a request, and the list of reasons over it. Choosing one closes the list.

const List<String> _reasons = <String>['Vacation', 'Family event', 'Moving house', 'Medical visit'];

class _TwoLayers extends StatefulWidget {
  const _TwoLayers();

  @override
  State<_TwoLayers> createState() => _TwoLayersState();
}

class _TwoLayersState extends State<_TwoLayers> {
  String _reason = _reasons[1];
  AuraSheetLayerOpener? _open;

  void _openReasons() => _open?.call(
    (VoidCallback close) => AuraSheetLayer(
      head: AuraSheetHeader(title: 'Choose a reason', closeSemanticLabel: 'Back', onClose: close),
      body: <Widget>[
        for (int i = 0; i < _reasons.length; i++)
          AuraListRow(
            title: _reasons[i],
            showChevron: false,
            last: i == _reasons.length - 1,
            trailing: _reasons[i] == _reason ? const AuraIcon(name: AuraIconName.check) : null,
            onTap: () {
              setState(() => _reason = _reasons[i]);
              close();
            },
          ),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) => AuraSheetStack<void>(
    registerLayerOpener: (AuraSheetLayerOpener open) {
      _open = open;
      WidgetsBinding.instance.addPostFrameCallback((Duration _) => _openReasons());
    },
    primaryBuilder: (BuildContext context, void Function([void]) dismiss) => AuraSheetLayer(
      head: AuraSheetHeader(
        title: 'New request',
        subtitle: 'Time off',
        closeSemanticLabel: 'Close',
        onClose: dismiss,
      ),
      body: <Widget>[
        AuraDefinitionRow(term: 'Reason', value: _reason, onTap: _openReasons),
        const AuraDefinitionRow(term: 'From', value: '15 December'),
        const AuraDefinitionRow(term: 'Until', value: '19 December'),
        const AuraDefinitionRow(term: 'Days', value: '5 days', last: true),
      ],
      footer: const AuraSheetActions(
        primary: AuraSheetAction(label: 'Send request', onPressed: noop),
      ),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Live: a page of requests in the box; each opens its sheet, which rises over the page.

typedef _Request = ({String title, String dates, String days, String status, AuraBadgeTone tone});

const List<_Request> _requests = <_Request>[
  (
    title: 'Family visit',
    dates: '15 to 19 December',
    days: '5 days',
    status: 'Approved',
    tone: AuraBadgeTone.success,
  ),
  (title: 'Dentist', dates: '8 January', days: 'Half a day', status: 'Waiting', tone: AuraBadgeTone.warning),
  (
    title: 'Moving house',
    dates: '2 to 3 February',
    days: '2 days',
    status: 'Draft',
    tone: AuraBadgeTone.neutral,
  ),
];

class _Live extends StatefulWidget {
  const _Live();

  @override
  State<_Live> createState() => _LiveState();
}

class _LiveState extends State<_Live> {
  @override
  Widget build(BuildContext context) =>
      PhoneScreen(paper: false, child: LocalOverlay(page: (BuildContext context) => const _Requests()));
}

class _Requests extends StatefulWidget {
  const _Requests();

  @override
  State<_Requests> createState() => _RequestsState();
}

class _RequestsState extends State<_Requests> {
  @override
  void initState() {
    super.initState();
    // The first request opens as the view does; its sheet rises over the page.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) _show(_requests.first);
    });
  }

  void _show(_Request request) => showAuraSheet<void>(
    context,
    barrierLabel: 'Close ${request.title}',
    builder: (BuildContext context) => AuraSheet(
      head: AuraSheetHeader(
        kicker: 'Time off',
        title: request.title,
        subtitle: request.dates,
        badgeLabel: request.status,
        badgeTone: request.tone,
        closeSemanticLabel: 'Close',
        onClose: () => Navigator.of(context).pop(),
      ),
      body: _facts(<(String, String)>[('Days', request.days), ..._requestFacts.skip(2)]),
      footer: AuraSheetActions(
        secondary: AuraSheetAction(label: 'Withdraw', onPressed: () => Navigator.of(context).pop()),
        primary: AuraSheetAction(label: 'Edit dates', onPressed: () => Navigator.of(context).pop()),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    return ColoredBox(
      color: aura.colors.surfaces.paper,
      child: ListView(
        padding: EdgeInsets.symmetric(vertical: spacing.s3),
        children: <Widget>[
          Padding(
            padding: EdgeInsetsDirectional.fromSTEB(
              spacing.padScreen,
              spacing.s3,
              spacing.padScreen,
              spacing.s4,
            ),
            child: Text('Time off', style: aura.typography.headlineSmall(color: aura.colors.ink.primary)),
          ),
          for (int i = 0; i < _requests.length; i++)
            AuraListRow(
              title: _requests[i].title,
              subtitle: _requests[i].dates,
              badge: AuraBadge(label: _requests[i].status, tone: _requests[i].tone, dot: true),
              last: i == _requests.length - 1,
              onTap: () => _show(_requests[i]),
            ),
        ],
      ),
    );
  }
}
