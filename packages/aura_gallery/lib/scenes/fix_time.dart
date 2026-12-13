import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// A task page that has slid up over the app: someone puts right a clock-out they forgot. It
/// covers the app, so there is no navigation bar. The day and the time scroll; the footer holds
/// the one button that saves.
final Scene scene = Scene(
  id: 'fix-time',
  name: 'Fix a missed time',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'day-heading', component: 'section-header'),
    (id: 'day', component: 'date-picker-panel'),
    (id: 'time-heading', component: 'section-header'),
    (id: 'time', component: 'time-picker'),
    (id: 'note', component: 'inline-alert'),
    (id: 'footer', component: 'page-footer'),
    (id: 'save', component: 'button'),
  ],
  builder: (BuildContext context) => const _FixTime(),
);

void _none() {}

void _picked(AuraDatePickerValue _) {}

void _timed(AuraTimeOfDay? _) {}

const List<String> _weekdays = <String>['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const List<String> _names = <String>[
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', //
];

String _short(DateTime d) => '${_names[d.month - 1]} ${d.day}';

String _full(DateTime d) => '${_names[d.month - 1]} ${d.day}, ${d.year}';

AuraDatePickerCopy _copy(AuraDatePickerMode mode, AuraDatePickerValue v) =>
    AuraDatePickerCopy(footerLabel: 'Use day', complete: v.start != null);

class _FixTime extends StatelessWidget {
  const _FixTime();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return SceneSlot(
      id: 'page',
      child: AuraFullScreenModal(
        title: 'Fix a missed time',
        closeSemanticLabel: 'Close',
        onClose: _none,
        body: <Widget>[
          // The clock-out is required, so the form starts by saying what the asterisk means. The
          // heading below owns the `grouped` air above it.
          const AuraRequiredLegend(label: 'Required'),
          AuraGroup(
            header: const SceneSlot(
              id: 'day-heading',
              child: AuraSectionHeader(label: 'Which day?'),
            ),
            children: <Widget>[
              SceneSlot(
                id: 'day',
                child: AuraDatePickerPanel(
                  mode: AuraDatePickerMode.single,
                  value: AuraDatePickerValue(start: DateTime(2026, 12, 10)),
                  onChanged: _picked,
                  months: <AuraDatePickerMonth>[
                    AuraDatePickerMonth(month: DateTime(2026, 12), label: 'December 2026'),
                  ],
                  weekdayLabels: _weekdays,
                  dayLabel: _short,
                  dayAccessibilityLabel: _full,
                  copyBuilder: _copy,
                  rangeCrossesBlackoutPrefix: 'Your days cross',
                  unavailableSemanticLabel: 'Unavailable',
                  blackoutSemanticLabel: 'Blocked',
                  selectedSemanticLabel: 'Selected',
                  rangeStartSemanticLabel: 'Start',
                  rangeEndSemanticLabel: 'End',
                  rangeSpanSemanticLabel: 'In range',
                  todaySemanticLabel: 'Today',
                  maxDate: DateTime(2026, 12, 11),
                  today: DateTime(2026, 12, 11),
                ),
              ).fullBleed(),
            ],
          ).fullBleed(),
          AuraGroup(
            header: const SceneSlot(
              id: 'time-heading',
              child: AuraSectionHeader(label: 'What time?'),
            ),
            children: <Widget>[
              SceneSlot(
                id: 'time',
                child: AuraField(
                  label: 'Clock out',
                  requiredLabel: 'Required',
                  helpText: 'Your shift ended at 4:30 PM.',
                  containerless: true,
                  child: AuraTimePicker(
                    use24HourFormat: false,
                    value: const AuraTimeOfDay(hour: 16, minute: 30),
                    onChanged: _timed,
                  ),
                ),
              ),
            ],
          ).fullBleed(),
          Padding(
            padding: EdgeInsets.symmetric(vertical: aura.spacing.s3),
            child: const SceneSlot(
              id: 'note',
              child: AuraInlineAlert(message: 'Your manager will see this change.'),
            ),
          ),
        ],
        footer: const SceneSlot(
          id: 'footer',
          child: AuraPageFooter(
            child: SceneSlot(
              id: 'save',
              child: AuraButton(label: 'Save time', full: true, onPressed: _none),
            ),
          ),
        ),
      ),
    );
  }
}
