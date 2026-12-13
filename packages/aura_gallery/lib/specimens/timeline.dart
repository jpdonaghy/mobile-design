import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The timeline at a phone's width: a week of hours, time off, a change of month, a strip for
/// quiet days, a day that needs a fix, an empty day to fill, and nothing at all. The gallery
/// holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'timeline',
  variants: const <String>['timecard', 'time-off', 'months', 'band', 'attention', 'add', 'empty'],
  labels: const <String, String>{'band': 'Summary strip', 'attention': 'Needs a fix', 'add': 'Empty day'},
  captions: const <String, String>{
    'timecard': 'Hours for each day, with today filled in.',
    'time-off': 'Requests, with where each one stands.',
    'months': 'A new month opens with its own heading.',
    'band': 'A strip stands in for days with nothing new.',
    'attention': 'A day with something to fix.',
    'add': 'A day with nothing on it, ready to fill in.',
    'empty': 'What shows when there is nothing yet.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'band', label: 'Band'),
    (id: 'band-title', label: 'Band title'),
    (id: 'band-description', label: 'Band text'),
    (id: 'month-heading', label: 'Month'),
    (id: 'day-row', label: 'Day'),
    (id: 'date-anchor', label: 'Date'),
    (id: 'entry-column', label: 'Entries'),
    (id: 'entry', label: 'Entry'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'title', label: 'Title'),
    (id: 'badge', label: 'Badge'),
    (id: 'subtitle', label: 'Subtitle'),
    (id: 'metadata', label: 'Metadata'),
    (id: 'value', label: 'Value'),
    (id: 'trailing-icon-slot', label: 'Icon slot'),
    (id: 'trailing-icon', label: 'Icon'),
    (id: 'entry-hairline', label: 'Entry line'),
    (id: 'day-hairline', label: 'Day line'),
    (id: 'empty-label', label: 'Empty label'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'date-anchor',
      within: 'day-row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'end-padding',
      label: 'Side padding',
      part: 'trailing-icon-slot',
      within: 'day-row',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'anchor-top',
      label: 'Date top',
      part: 'date-anchor',
      within: 'day-row',
      edge: MeasureEdge.top,
    ),
    const SpecimenMeasure.width(id: 'anchor-width', label: 'Date', part: 'date-anchor'),
    const SpecimenMeasure.gap(
      id: 'anchor-gap',
      label: 'Gap',
      from: 'date-anchor',
      to: 'entry-column',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    // Only where the entry is taller than its least height; a shorter one centres its text.
    const SpecimenMeasure.inset(
      id: 'entry-padding',
      label: 'Top padding',
      part: 'title',
      within: 'entry',
      edge: MeasureEdge.top,
      token: 'spacing.gapList',
      variants: <String>['attention'],
    ),
    const SpecimenMeasure.gap(id: 'subtitle-gap', label: 'Gap', from: 'title', to: 'subtitle', axis: Axis.vertical),
    const SpecimenMeasure.gap(
      id: 'metadata-gap',
      label: 'Gap',
      from: 'subtitle',
      to: 'metadata',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.gap(
      id: 'badge-gap',
      label: 'Gap',
      from: 'title',
      to: 'badge',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'value-gap',
      label: 'Gap',
      from: 'value',
      to: 'trailing-icon-slot',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.width(id: 'slot', label: 'Slot', part: 'trailing-icon-slot', token: 'spacing.s3'),
    const SpecimenMeasure.width(id: 'icon', label: 'Icon', part: 'trailing-icon'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'press-layer',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.sm,
      token: 'radius.sm',
    ),
    const SpecimenMeasure.height(id: 'entry-line', label: 'Line', part: 'entry-hairline'),
    const SpecimenMeasure.height(id: 'day-line', label: 'Line', part: 'day-hairline'),
    const SpecimenMeasure.inset(
      id: 'band-padding',
      label: 'Side padding',
      part: 'band-title',
      within: 'band',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'band-top',
      label: 'Top padding',
      part: 'band-title',
      within: 'band',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.gap(
      id: 'band-gap',
      label: 'Gap',
      from: 'band-title',
      to: 'band-description',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      SizedBox(width: _phoneWidth, child: _timeline(args.variant)),
);

/// A phone's width, so the timeline reads as full width.
const double _phoneWidth = 390;

void _open() {}

/// A clock time, range or duration: drawn left to right whatever the reading direction, and
/// spoken in words.
AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

/// One worked span: the range under the title, the hours at the end.
AuraTimelineEntry _worked(
  String title,
  String from,
  String to,
  String hours,
  String spokenHours, {
  bool tappable = true,
}) => AuraTimelineEntry(
  title: title,
  semanticSubtitle: _time('$from\u2013$to', '$from to $to'),
  semanticValue: _time(hours, spokenHours),
  onTap: tappable ? _open : null,
);

Widget _timeline(String variant) => switch (variant) {
  'time-off' => AuraTimeline(
    days: <AuraTimelineDay>[
      const AuraTimelineDay(
        dow: 'Mon',
        date: 1,
        entries: <AuraTimelineEntry>[
          AuraTimelineEntry(
            title: 'Vacation',
            badge: AuraBadge(label: 'Approved', tone: AuraBadgeTone.success),
            subtitle: 'All day',
            value: '8:00',
            onTap: _open,
          ),
        ],
      ),
      AuraTimelineDay(
        dow: 'Wed',
        date: 10,
        time: AuraDateBlockTime.future,
        entries: <AuraTimelineEntry>[
          AuraTimelineEntry(
            title: 'Doctor\'s visit',
            badge: const AuraBadge(label: 'Pending', tone: AuraBadgeTone.info),
            semanticSubtitle: _time('1:00 PM\u20133:00 PM', '1:00 PM to 3:00 PM'),
            semanticValue: _time('2:00', '2 hours'),
            onTap: _open,
          ),
        ],
      ),
      const AuraTimelineDay(
        dow: 'Fri',
        date: 19,
        time: AuraDateBlockTime.future,
        entries: <AuraTimelineEntry>[
          AuraTimelineEntry(
            title: 'Family day',
            badge: AuraBadge(label: 'Declined', tone: AuraBadgeTone.danger),
            subtitle: 'All day',
            value: '8:00',
            onTap: _open,
          ),
        ],
      ),
    ],
  ),
  'months' => AuraTimeline(
    days: <AuraTimelineDay>[
      AuraTimelineDay(
        dow: 'Fri',
        date: 29,
        monthKicker: 'May 2026',
        entries: <AuraTimelineEntry>[_worked('Hours worked', '9:00 AM', '5:00 PM', '8:00', '8 hours')],
      ),
      AuraTimelineDay(
        dow: 'Mon',
        date: 1,
        monthKicker: 'June 2026',
        time: AuraDateBlockTime.today,
        entries: <AuraTimelineEntry>[
          _worked('Hours worked', '8:30 AM', '12:40 PM', '4:10', '4 hours 10 minutes'),
        ],
      ),
    ],
  ),
  'band' => AuraTimeline(
    days: <AuraTimelineDay>[
      AuraTimelineDay(
        dow: 'Wed',
        date: 20,
        entries: <AuraTimelineEntry>[
          _worked('Hours worked', '8:00 AM', '4:30 PM', '8:30', '8 hours 30 minutes'),
        ],
      ),
      AuraTimelineDay(
        dow: 'Mon',
        date: 25,
        time: AuraDateBlockTime.today,
        entries: <AuraTimelineEntry>[
          _worked('Hours worked', '8:15 AM', '12:00 PM', '3:45', '3 hours 45 minutes'),
        ],
      ),
    ],
    bands: const <AuraTimelineBand>[
      AuraTimelineBand(afterDayIndex: 0, title: 'Thu 21 to Fri 22', description: 'Two regular days, 8:00 each.'),
    ],
  ),
  'attention' => AuraTimeline(
    days: <AuraTimelineDay>[
      AuraTimelineDay(
        dow: 'Thu',
        date: 21,
        attention: true,
        entries: <AuraTimelineEntry>[
          AuraTimelineEntry(
            title: 'Hours worked',
            badge: const AuraBadge(label: 'Missing punch', tone: AuraBadgeTone.warning),
            semanticSubtitle: _time('8:02 AM\u20134:30 PM', '8:02 AM to 4:30 PM'),
            metadata: 'Lunch break not recorded',
            semanticValue: const AuraSemanticValue(
              visibleText: '\u2014',
              spokenText: 'No total',
              direction: AuraSemanticValueDirection.contextual,
              kind: AuraSemanticValueKind.absence,
            ),
            onTap: _open,
          ),
        ],
      ),
      AuraTimelineDay(
        dow: 'Fri',
        date: 22,
        time: AuraDateBlockTime.today,
        entries: <AuraTimelineEntry>[
          _worked('Hours worked', '8:00 AM', '12:15 PM', '4:15', '4 hours 15 minutes'),
        ],
      ),
    ],
  ),
  'add' => AuraTimeline(
    days: <AuraTimelineDay>[
      AuraTimelineDay(
        dow: 'Thu',
        date: 14,
        entries: <AuraTimelineEntry>[
          _worked('Hours worked', '9:00 AM', '5:15 PM', '8:15', '8 hours 15 minutes'),
        ],
      ),
      const AuraTimelineDay(
        dow: 'Fri',
        date: 15,
        entries: <AuraTimelineEntry>[
          AuraTimelineEntry(
            title: 'No time recorded',
            quiet: true,
            affordance: AuraTimelineEntryAffordance.add,
            actionHint: 'Add time',
            onTap: _open,
          ),
        ],
      ),
    ],
  ),
  'empty' => const AuraTimeline(days: <AuraTimelineDay>[], emptyLabel: 'No hours this week'),
  _ => AuraTimeline(
    days: <AuraTimelineDay>[
      AuraTimelineDay(
        dow: 'Mon',
        date: 18,
        entries: <AuraTimelineEntry>[
          _worked('Hours worked', '8:58 AM', '5:31 PM', '8:33', '8 hours 33 minutes'),
        ],
      ),
      AuraTimelineDay(
        dow: 'Tue',
        date: 19,
        entries: <AuraTimelineEntry>[
          _worked('Morning shift', '9:02 AM', '12:30 PM', '3:28', '3 hours 28 minutes'),
          _worked('Afternoon shift', '1:15 PM', '5:45 PM', '4:30', '4 hours 30 minutes'),
        ],
      ),
      AuraTimelineDay(
        dow: 'Wed',
        date: 20,
        time: AuraDateBlockTime.today,
        entries: <AuraTimelineEntry>[
          _worked('Hours worked', '8:45 AM', '12:00 PM', '3:15', '3 hours 15 minutes'),
        ],
      ),
      AuraTimelineDay(
        dow: 'Thu',
        date: 21,
        time: AuraDateBlockTime.future,
        entries: <AuraTimelineEntry>[
          _worked('Scheduled', '9:00 AM', '5:00 PM', '8:00', '8 hours', tappable: false),
        ],
      ),
    ],
  ),
};
